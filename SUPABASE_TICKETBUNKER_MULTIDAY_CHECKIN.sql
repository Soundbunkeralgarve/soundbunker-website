-- Keep the existing ordinary check-in window, extending it through a longer event.
-- A genuine three-day festival must not stop admitting unused paid tickets after 36 hours.
-- Apply after the existing offline-scanner and private-review migrations.
-- Private test expiry, staff scope, transfer generation and offline ownership remain unchanged.
BEGIN;
CREATE OR REPLACE FUNCTION public.sb_checkin_event_ticket(p_ticket uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE t record;
BEGIN
 IF p_actor IS NULL THEN RAISE EXCEPTION 'Scanner identity required'; END IF;
 SELECT tk.id,tk.event_id,tk.checked_in_at,e.title,e.starts_at,e.ends_at,e.status,
        e.public_beta_test,e.beta_test_expires_at,e.internal_free_test,e.test_expires_at,
        o.status order_status,o.guest_allocation_id,o.beta_test_order,tt.name tier_name
 INTO t FROM public.sb_event_tickets tk
 JOIN public.sb_events e ON e.id=tk.event_id
 JOIN public.sb_event_tiers tt ON tt.id=tk.tier_id
 JOIN public.sb_event_orders o ON o.id=tk.order_id
 WHERE tk.id=p_ticket FOR UPDATE OF tk;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','invalid'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_actor AND p.role='admin')
    AND NOT EXISTS(SELECT 1 FROM public.sb_event_staff_access s
     WHERE s.event_id=t.event_id AND s.user_id=p_actor AND s.revoked_at IS NULL)
    AND NOT EXISTS(SELECT 1 FROM public.sb_events e JOIN public.sb_event_organisers org
     ON org.id=e.organiser_profile_id WHERE e.id=t.event_id AND org.owner_user_id=p_actor)
 THEN RAISE EXCEPTION 'Staff access denied for this event'; END IF;
 IF t.order_status<>'paid' THEN RETURN jsonb_build_object('status','invalid','message','Ticket cancelled or refunded'); END IF;
 IF t.checked_in_at IS NOT NULL
 THEN RETURN jsonb_build_object('status','used','checked_in_at',t.checked_in_at,'event',t.title); END IF;
 IF t.beta_test_order AND NOT (t.public_beta_test AND t.status='draft'
   AND t.beta_test_expires_at>now())
 THEN RETURN jsonb_build_object('status','not_open','event',t.title,'message','Software test is no longer active'); END IF;
 IF NOT ((t.status='published' AND now()>=t.starts_at-interval '18 hours'
       AND now()<=greatest(t.starts_at+interval '36 hours',t.ends_at))
       OR (t.public_beta_test AND t.status='draft' AND t.beta_test_expires_at>now())
       OR (t.internal_free_test AND t.status='published' AND t.test_expires_at>now()))
 THEN RETURN jsonb_build_object('status','not_open','event',t.title,'message','Check-in is not open for this event'); END IF;
 UPDATE public.sb_event_tickets SET checked_in_at=now(),checked_in_by=p_actor
 WHERE id=p_ticket AND checked_in_at IS NULL;
 RETURN jsonb_build_object('status','valid','event',t.title,'tier',case when t.guest_allocation_id is not null then 'Guest list · '||t.tier_name else t.tier_name end,
  'beta_test',coalesce(t.public_beta_test,false));
END $function$;

-- The Hub uses the same extended event window; standalone phone permits remain at most 12 hours.
CREATE OR REPLACE FUNCTION public.tb_prepare_offline_scanner(p_event uuid, p_actor uuid, p_device text, p_resume uuid DEFAULT NULL::uuid, p_lanes integer DEFAULT 1, p_hub boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE ev record; claim public.tb_scanner_claims; payload jsonb; deadline timestamptz; locked_ids uuid[]; configured_lanes integer; next_lane integer; staff_ids uuid[]; staff_payload jsonb;
BEGIN
 IF p_lanes IS NULL OR p_lanes NOT BETWEEN 1 AND 16 THEN RAISE EXCEPTION 'Choose between 1 and 16 offline scanners'; END IF;
 IF p_actor IS NULL OR p_device IS NULL OR p_device !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid scanner identity'; END IF;
 SELECT * INTO ev FROM public.sb_events WHERE id=p_event FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND role='admin')
 AND NOT EXISTS(SELECT 1 FROM public.sb_event_staff_access WHERE event_id=p_event AND user_id=p_actor AND revoked_at IS NULL)
 AND NOT EXISTS(SELECT 1 FROM public.sb_event_organisers WHERE id=ev.organiser_profile_id AND owner_user_id=p_actor)
 THEN RAISE EXCEPTION 'Staff access denied' USING ERRCODE='42501'; END IF;
 IF p_hub AND (p_lanes<>1 OR (NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND role='admin')
 AND NOT EXISTS(SELECT 1 FROM public.sb_event_organisers WHERE id=ev.organiser_profile_id AND owner_user_id=p_actor)))
 THEN RAISE EXCEPTION 'Only the organiser or admin can prepare a shared check-in hub' USING ERRCODE='42501'; END IF;
 SELECT array_agg(DISTINCT member) INTO staff_ids FROM (
  SELECT p_actor member UNION SELECT user_id FROM public.sb_event_staff_access WHERE event_id=p_event AND revoked_at IS NULL
 ) members;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',coalesce(nullif(p.full_name,''),p.email,p.id::text))),'[]'::jsonb)
 INTO staff_payload FROM public.profiles p WHERE p.id=ANY(staff_ids);
 IF ev.status<>'published'
 OR (ev.internal_free_test AND (ev.public_beta_test OR ev.test_expires_at IS NULL OR ev.test_expires_at<=now()))
 OR (NOT coalesce(ev.internal_free_test,false) AND (now()<ev.starts_at-interval '18 hours' OR now()>greatest(ev.starts_at+interval '36 hours',ev.ends_at)))
 THEN RAISE EXCEPTION 'Event is not open for offline entry'; END IF;
 deadline:=CASE WHEN ev.internal_free_test THEN
  least(now()+CASE WHEN p_hub THEN interval '36 hours' ELSE interval '12 hours' END,ev.test_expires_at)
 ELSE least(CASE WHEN p_hub THEN greatest(ev.starts_at+interval '36 hours',ev.ends_at) ELSE now()+interval '12 hours' END,greatest(ev.starts_at+interval '36 hours',ev.ends_at)) END;
 SELECT lane_count INTO configured_lanes FROM public.tb_scanner_claims WHERE event_id=p_event AND released_at IS NULL LIMIT 1;
 IF FOUND AND configured_lanes<>p_lanes THEN
  RAISE EXCEPTION 'Event is configured for % offline lanes. Use the same scanner count on every phone.',configured_lanes USING ERRCODE='55000';
 END IF;
 SELECT * INTO claim FROM public.tb_scanner_claims WHERE event_id=p_event AND device_hash=p_device AND released_at IS NULL FOR UPDATE;
 IF FOUND AND claim.user_id<>p_actor THEN RAISE EXCEPTION 'This phone has another staff account assigned to offline entry' USING ERRCODE='55000'; END IF;
 IF claim.id IS NOT NULL AND claim.mode<>(CASE WHEN p_hub THEN 'hub' ELSE 'lane' END) THEN RAISE EXCEPTION 'Finish the current scanner mode before switching to a hub or lane' USING ERRCODE='55000'; END IF;
 IF claim.id IS NOT NULL AND p_resume IS DISTINCT FROM claim.id THEN
  RAISE EXCEPTION 'This event already has an offline download. Return to the original saved download; do not reset scanner data' USING ERRCODE='55000';
 END IF;
 IF claim.id IS NULL THEN
  SELECT n INTO next_lane FROM generate_series(1,p_lanes) n WHERE NOT EXISTS
   (SELECT 1 FROM public.tb_scanner_claims c WHERE c.event_id=p_event AND c.lane=n AND c.released_at IS NULL) ORDER BY n LIMIT 1;
  IF next_lane IS NULL THEN RAISE EXCEPTION 'All offline lanes already have a phone. Sync and finish on a phone before replacing it' USING ERRCODE='55000'; END IF;
  INSERT INTO public.tb_scanner_claims(id,event_id,user_id,device_hash,expires_at,lane,lane_count,mode,allowed_staff)
  VALUES(coalesce(p_resume,gen_random_uuid()),p_event,p_actor,p_device,deadline,next_lane,p_lanes,CASE WHEN p_hub THEN 'hub' ELSE 'lane' END,staff_ids) RETURNING * INTO claim;
 ELSE
  UPDATE public.tb_scanner_claims SET expires_at=deadline,allowed_staff=ARRAY(SELECT DISTINCT unnest(claim.allowed_staff||staff_ids)) WHERE id=claim.id RETURNING * INTO claim;
 END IF;
 -- Serialise against existing live scans and transfers. Already used tickets are excluded.
 SELECT array_agg(locked.id) INTO locked_ids FROM (SELECT t.id FROM public.sb_event_tickets t WHERE t.event_id=p_event ORDER BY t.id FOR UPDATE) locked;
 DELETE FROM public.tb_scanner_reservations r USING public.sb_event_tickets t,public.sb_event_orders o
 WHERE r.claim_id=claim.id AND r.admitted_at IS NULL AND t.id=r.ticket_id AND o.id=t.order_id AND o.status<>'paid';
 INSERT INTO public.tb_scanner_reservations(ticket_id,claim_id,version)
 SELECT t.id,claim.id,t.transfer_version FROM public.sb_event_tickets t
 JOIN public.sb_event_orders o ON o.id=t.order_id
 WHERE t.id=ANY(locked_ids) AND (('x'||substr(t.id::text,1,8))::bit(32)::bigint % p_lanes)+1=claim.lane AND t.checked_in_at IS NULL AND o.status='paid' AND NOT coalesce(o.beta_test_order,false)
 ON CONFLICT(ticket_id) DO NOTHING;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'version',r.version,'used',r.admitted_at IS NOT NULL,
  'tier',tt.name) ORDER BY t.id),'[]'::jsonb) INTO payload
 FROM public.tb_scanner_reservations r JOIN public.sb_event_tickets t ON t.id=r.ticket_id
 JOIN public.sb_event_tiers tt ON tt.id=t.tier_id WHERE r.claim_id=claim.id;
 PERFORM public.tb_refresh_offline_report(p_event);
 RETURN jsonb_build_object('claimId',claim.id,'eventId',p_event,'event',ev.title,'venue',ev.venue,
  'mode',claim.mode,'staff',CASE WHEN p_hub THEN staff_payload ELSE '[]'::jsonb END,'lane',claim.lane,'laneCount',claim.lane_count,'createdAt',claim.created_at,'expiresAt',claim.expires_at,'serverTime',now(),
  'test',coalesce(ev.internal_free_test,false) OR coalesce(ev.public_beta_test,false),'tickets',payload);
END $function$;

COMMIT;
