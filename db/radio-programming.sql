-- Apply after radio.sql. Private planning and explicit, opt-in AI reads.
begin;
create table if not exists public.radio_plan (
  singleton boolean primary key default true check(singleton),
  revision integer not null default 0,
  slots jsonb not null default '{}'::jsonb check(jsonb_typeof(slots)='object' and octet_length(slots::text)<=98304),
  updated_at timestamptz not null default now()
);
insert into public.radio_plan(singleton) values(true) on conflict do nothing;
alter table public.radio_plan enable row level security;
revoke all on table public.radio_plan from public,anon,authenticated;
grant select,update on table public.radio_plan to service_role;
alter table public.radio_messages add column if not exists air_status text
  check(air_status is null or (channel='studio' and kind='shoutout' and air_status in ('pending','approved','claimed'))),
  add column if not exists air_copy text check(length(air_copy) between 1 and 140),
  add column if not exists claimed_at timestamptz;
-- The server passes only validated, allow-listed values and keyed hashes here.
-- Every action is atomic, including the two shared rate buckets and live claim.
create or replace function public.radio_dispatch(op text, args jsonb)
returns jsonb language plpgsql security invoker set search_path = pg_catalog, public as $$
declare
  result jsonb;
  b text;
  n integer;
  m public.radio_messages%rowtype;
  signal public.radio_signal%rowtype;
  is_live boolean;
begin
  if op = 'chat-feed' then
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'text',body,
      'authorId',author_id,'createdAt',created_at) order by created_at,id),'[]') into result
    from (select id,name,body,author_id,created_at from public.radio_messages
      where channel='chat' and status='published' and created_at > now()-interval '24 hours'
      order by created_at desc,id desc limit 60) q;
    return jsonb_build_object('messages',result);
  elsif op='desk' then
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'text',body,
      'authorId',author_id,'channel',channel,'kind',kind,'contact',contact,'status',status,'airStatus',air_status,
      'createdAt',created_at) order by created_at desc),'[]') into result
    from (select * from public.radio_messages
      where (channel='studio' and created_at > now()-interval '7 days')
         or (channel='chat' and created_at > now()-interval '24 hours')
      order by (status='reported') desc,(status='published') asc,created_at desc limit 200) q;
    return jsonb_build_object('messages',result);
  elsif op='plan' then
    select jsonb_build_object('ok',true,'revision',revision,'slots',slots) into result from public.radio_plan where singleton;
    return result;
  elsif op='save-plan' then
    update public.radio_plan set slots=args->'slots',revision=revision+1,updated_at=now()
      where singleton and revision=(args->>'revision')::int
      returning jsonb_build_object('ok',true,'revision',revision,'slots',slots) into result;
    if not found then return '{"code":"conflict"}'; end if;
    return result;
  elsif op='air' then
    update public.radio_messages set air_status='approved',air_copy=args->>'text'
      where id=(args->>'id')::uuid and channel='studio' and kind='shoutout' and air_status='pending'
        and created_at > now()-interval '7 days';
    if not found then return '{"code":"conflict"}'; end if;
  elsif op='shoutouts' then
    -- At most one read per clock hour. Never export listener names, contacts or original bodies.
    perform pg_advisory_xact_lock(hashtext('soundbunker-fm-shoutout-clock'));
    if exists(select from public.radio_messages where claimed_at >= date_trunc('hour',now())) then
      return '{"ok":true,"segments":[]}';
    end if;
    with chosen as (
      select id from public.radio_messages where channel='studio' and kind='shoutout'
      and air_status='approved' and created_at > now()-interval '7 days'
      order by created_at,id limit 1 for update skip locked
    ), claimed as (
      update public.radio_messages m1 set air_status='claimed',claimed_at=now() from chosen c
      where c.id=m1.id returning m1.id,m1.air_copy
    )
    select coalesce(jsonb_agg(jsonb_build_object('id','shoutout-'||id,'text',air_copy)), '[]'::jsonb) into result from claimed;
    return jsonb_build_object('ok',true,'segments',result);
  elsif op='review' then
    select * into m from public.radio_messages where id=(args->>'id')::uuid;
    if not found then return '{"code":"missing"}'; end if;
    perform pg_advisory_xact_lock(hashtext(m.author_id));
    if args->>'decision'='approve' then
      update public.radio_messages set status='published'
       where id=m.id and channel='chat' and status in ('pending','reported');
      if not found then return '{"code":"conflict"}'; end if;
    elsif args->>'decision'='remove' then
      delete from public.radio_messages where id=m.id;
    elsif args->>'decision'='block' then
      insert into public.radio_blocks(author_id) values(m.author_id) on conflict do nothing;
      delete from public.radio_messages where author_id=m.author_id;
    else return '{"code":"conflict"}'; end if;
  elsif op='unsubscribe' then
    delete from public.radio_devices where token=args->>'token';
  elsif op in ('studio','chat','report','subscribe') then
    foreach b in array array['ip','authorId'] loop
      insert into public.radio_limits as l(bucket,hits,expires) values
        (b||':'||(args->>b),1,now()+interval '60 seconds')
      on conflict (bucket) do update set
        hits=case when l.expires<=now() then 1 else l.hits+1 end,
        expires=case when l.expires<=now() then now()+interval '60 seconds' else l.expires end
      returning hits into n;
      if n > (case when b='ip' then 24 else 6 end) then return '{"code":"rate"}'; end if;
    end loop;
    perform pg_advisory_xact_lock(hashtext(args->>'authorId'));
    if exists(select from public.radio_blocks where author_id=args->>'authorId') then
      return '{"code":"blocked"}';
    end if;
    if op='report' then
      update public.radio_messages set status='reported'
        where id=(args->>'id')::uuid and channel='chat' and status='published';
    elsif op='subscribe' then
      insert into public.radio_devices(token) values(args->>'token')
      on conflict(token) do update set opted_in=now();
    else
      insert into public.radio_messages(channel,kind,status,author_id,name,body,contact,air_status)
      values(op,args->>'kind',case when op='studio' then 'private' else 'pending' end,
        args->>'authorId',args->>'name',args->>'text',case when op='studio' then args->>'contact' end,
        case when op='studio' and args->>'kind'='shoutout' and args->'airConsent'='true'::jsonb then 'pending' end);
    end if;
  elsif op='signal' then
    select * into signal from public.radio_signal where singleton for update;
    is_live := (args->>'live')::boolean;
    update public.radio_signal set live=is_live where singleton;
    if not is_live then
      update public.radio_devices set alert_due=null where alert_due is not null;
      return '{"code":"offline"}';
    elsif signal.live or signal.alerted_at>now()-interval '15 minutes' then
      return '{"code":"duplicate"}';
    else
      update public.radio_signal set alerted_at=now() where singleton;
      update public.radio_devices set alert_due=now();
    end if;
  elsif op='claim' then
    with candidates as (
      select token from public.radio_devices where alert_due>now()-interval '10 minutes'
      order by token limit 100 for update skip locked
    ), claimed as (
      update public.radio_devices d set alert_due=null from candidates c where d.token=c.token returning d.token
    ) select coalesce(jsonb_agg(token),'[]') into result from claimed;
    return result;
  elsif op='tickets' then
    update public.radio_devices d set ticket=t.ticket, ticket_time=now()
      from jsonb_to_recordset(args->'tickets') as t(token text,ticket text)
      where d.token=t.token;
  elsif op='maintain' then
    delete from public.radio_limits where expires<=now();
    delete from public.radio_messages where (channel='studio' and created_at<now()-interval '7 days')
      or (channel='chat' and created_at<now()-interval '24 hours');
    delete from public.radio_blocks where created_at<now()-interval '90 days';
    update public.radio_devices set ticket=null,ticket_time=null where ticket_time<now()-interval '24 hours';
  else raise exception 'Unknown radio action';
  end if;
  return '{"ok":true}';
end $$;
revoke all on function public.radio_dispatch(text,jsonb) from public, anon, authenticated;
grant execute on function public.radio_dispatch(text,jsonb) to service_role;
commit;
