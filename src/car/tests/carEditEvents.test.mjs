import assert from 'node:assert/strict';
import {connectCarEvents} from '../carEditEvents.js';
const sockets=[], jobs=[], beats=new Map(), changes=[]; let tickets=0, valid=true, time=0, serial=0;
class FakeSocket { constructor(url){this.url=url;sockets.push(this);this.sent=[];} close(){this.onclose?.();} send(x){this.sent.push(x);} }
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const stop=connectCarEvents({url:'wss://example.test/ws/app-events', ticket:async()=>({ticket:`t${++tickets}`}), sessionValid:()=>valid,onChange:type=>changes.push(type),Socket:FakeSocket,schedule:fn=>{jobs.push(fn);return jobs.length;},cancel:()=>{},repeat:fn=>{beats.set(++serial,fn);return serial;},stopRepeat:id=>beats.delete(id),now:()=>time});
await flush(); assert.equal(sockets.length,1);assert.equal(new URL(sockets[0].url).searchParams.get('ticket'),'t1');
sockets[0].onopen();assert.deepEqual(changes,['DATA_CHANGED']);
const events=['CAR_REQUEST_EDITED','CAR_ASSIGNMENT_WITHDRAWN','CAR_APPROVAL_CHANGED','CAR_BOOKING_CHANGED','CAR_RESOURCE_CHANGED','CAR_LOCATION_CHANGED','CAR_SCHEDULE_CHANGED','MAIL_CONFIG_CHANGED','MAIL_OUTBOX_CHANGED','USER_CHANGED','NOTIFICATION_CHANGED'];
for(const type of events)sockets[0].onmessage({data:JSON.stringify({type})});
sockets[0].onmessage({data:'bad'});sockets[0].onmessage({data:'{"type":"UNKNOWN"}'});assert.deepEqual(changes,['DATA_CHANGED',...events]);
const beat=()=>[...beats.values()].forEach(fn=>fn());time=20000;beat();assert.deepEqual(sockets[0].sent,['ping']);
time=21000;sockets[0].onmessage({data:'pong'});time=60000;beat();assert.equal(jobs.length,0);
time=81000;beat();assert.equal(jobs.length,1);assert.equal(beats.size,0);
jobs.shift()();await flush();assert.equal(sockets.length,2);assert.equal(new URL(sockets[1].url).searchParams.get('ticket'),'t2');sockets[1].onopen();assert.equal(changes.at(-1),'DATA_CHANGED');
valid=false;const count=changes.length;sockets[1].onmessage({data:'{"type":"CAR_REQUEST_EDITED"}'});assert.equal(changes.length,count);stop();assert.equal(beats.size,0);assert.equal(jobs.length,0);
console.log('PASS: ticket, all events, heartbeat timeout, reconnect, catch-up, invalid session, cleanup');
