import { json } from './lib/http.js';
import {ticketBunkerPaymentsEnabled} from './lib/ticketbunker-stripe.js';
import { eventsDatabase } from './lib/events.js';
import {safeListing} from '../ticketbunker-site/api/lib/listing-safety.js';
export default async function handler(req,res) {
  if(req.method!=='GET') return json(res,{error:'Method not allowed'},405);
  try {
    const db=eventsDatabase();
    const now=Date.now(),slug=typeof req.query?.slug==='string'?req.query.slug.trim():'';
    if(slug&&!/^[a-z0-9-]{1,160}$/.test(slug))return json(res,{error:'Invalid event link'},400);
    let query=db.from('sb_events').select('id,slug,title,description,organiser,venue,image_url,event_logo_url,headline_artist,venue_city,starts_at,ends_at,country_code,currency,venue_timezone,event_kind,status,public_beta_test,beta_test_expires_at,organiser_profile_id,vip_presale_until')
      .eq('internal_free_test',false)
      .or('status.eq.published,public_beta_test.eq.true')
      .or('starts_at.gt.'+new Date(now).toISOString()+',ends_at.gt.'+new Date(now).toISOString()).order('starts_at',{ascending:true});
    if(slug)query=query.eq('slug',slug);
    const event=await query.limit(slug?1:60);
    if(event.error) throw event.error;
    // Organisers' own events pass the same adult-content check as partner listings.
    const visible=event.data.filter(e=>safeListing({title:e.title,venue:e.venue,organiser:e.organiser,description:e.description})&&(
      (e.status==='published'&&Number.isFinite(Date.parse(e.starts_at))&&(Date.parse(e.starts_at)>now||(Date.parse(e.ends_at)>now&&Date.parse(e.ends_at)>Date.parse(e.starts_at))))||
      (e.status==='draft'&&e.public_beta_test&&Date.parse(e.beta_test_expires_at)>now)));
    const ids=visible.map(e=>e.id);
    const organiserIds=[...new Set(visible.map(e=>e.organiser_profile_id).filter(Boolean))];
    const logos=organiserIds.length?await db.from('sb_event_organisers').select('id,logo_url').in('id',organiserIds):{data:[],error:null};
    if(logos.error)throw logos.error;
    const logoMap=new Map((logos.data||[]).map(x=>[x.id,x.logo_url]));
    // Only paid Premium Placements are granted featured-position priority.
    const promotions=ids.length?await db.from('sb_event_showcase_requests')
      .select('event_id').in('event_id',ids).in('status',['paid','scheduled','live']).not('paid_at','is',null)
      :{data:[],error:null};
    if(promotions.error)throw promotions.error;
    const featured=new Set(promotions.data.map(p=>p.event_id));
    const tiers=ids.length?await db.from('sb_event_tiers').select('id,event_id,name,price_cents,door_price_cents,quantity_total').in('event_id',ids):{data:[],error:null};
    if(tiers.error) throw tiers.error;
    const inventory=await db.rpc('sb_event_inventory');
    if(inventory.error) throw inventory.error;
    const used=new Map((inventory.data||[]).map(row=>[row.tier_id,Number(row.used_count)]));
    return json(res,{events:visible.map(e=>({
      ...e,paymentsEnabled:ticketBunkerPaymentsEnabled()&&!e.public_beta_test&&Date.parse(e.starts_at)>now,event_logo_url:e.event_logo_url||logoMap.get(e.organiser_profile_id)||null,featured:featured.has(e.id),public_beta_test:e.public_beta_test===true,
      beta_test_expires_at:undefined,
      tiers:tiers.data.filter(t=>t.event_id===e.id).map(t=>({
       id:t.id,name:t.name,
       price_cents:e.public_beta_test?0:t.price_cents,
       door_price_cents:e.public_beta_test?null:t.door_price_cents??null,
       remaining:Math.max(0,(e.public_beta_test?Math.min(t.quantity_total,50):t.quantity_total)-(used.get(t.id)||0))
      }))
    }))});
  } catch(error){console.error('Events list failed',error);return json(res,{error:'Events are temporarily unavailable'},503);}
}
