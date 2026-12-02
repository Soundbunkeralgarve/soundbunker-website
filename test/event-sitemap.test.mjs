import test from 'node:test';
import assert from 'node:assert/strict';
import {eventSitemapPage} from '../api/event-sitemap.js';

test('event sitemap pages read public event metadata without exposing internal or attendee fields',async()=>{
 const calls=[];
 const rows=Array.from({length:1000},(_,i)=>({id:'internal-'+i,slug:'event-'+i,status:'published',starts_at:'2026-12-10T21:00:00Z',ends_at:'2026-12-11T01:00:00Z',public_beta_test:false,internal_free_test:false,customer_email:'private@example.test'}));
 const query=new Proxy({}, {get:(_,name)=>(...args)=>{calls.push([name,...args]);return name==='range'?Promise.resolve({data:rows,error:null}):query;}});
 const result=await eventSitemapPage({from:name=>{assert.equal(name,'sb_events');return query;}},2,Date.parse('2026-11-30T12:00:00Z'));
 assert.deepEqual(calls.find(c=>c[0]==='range'),['range',2000,2999]);
 assert.ok(calls.some(c=>c[0]==='eq'&&c[1]==='status'&&c[2]==='published'));
 for(const field of ['public_beta_test','internal_free_test'])assert.ok(calls.some(c=>c[0]==='eq'&&c[1]===field&&c[2]===false));
 assert.match(calls.find(c=>c[0]==='or')[1],/ends_at\.gt\./);
 assert.equal(result.nextPage,3);assert.equal(result.events.length,1000);
 assert.doesNotMatch(JSON.stringify(result),/internal-0|private@example/);
 assert.deepEqual(Object.keys(result.events[0]),['slug','status','starts_at','ends_at','public_beta_test','internal_free_test']);
 assert.ok(!calls.some(c=>['update','insert','delete','rpc'].includes(c[0])));
});
test('event sitemap stops after the last page and propagates database errors',async()=>{
 const query=new Proxy({}, {get:(_,name)=>()=>name==='range'?Promise.resolve({data:[],error:null}):query});
 assert.deepEqual(await eventSitemapPage({from:()=>query},0),{events:[],nextPage:null});
 const broken=new Proxy({}, {get:(_,name)=>()=>name==='range'?Promise.resolve({data:null,error:new Error('offline')}):broken});
 await assert.rejects(eventSitemapPage({from:()=>broken},0),/offline/);
});
