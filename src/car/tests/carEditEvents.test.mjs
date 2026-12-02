import assert from 'node:assert/strict';
import {connectCarEvents} from '../carEditEvents.js';
const sockets=[], jobs=[]; let count=0, tickets=0, valid=true;
class FakeSocket { constructor(url){this.url=url;sockets.push(this);} close(){this.onclose?.();} }
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const stop=connectCarEvents({url:'wss://example.test/ws/app-events', ticket:async()=>({ticket:`t${++tickets}`}), sessionValid:()=>valid,onChange:()=>count++,Socket:FakeSocket,schedule:fn=>{jobs.push(fn);return jobs.length;},cancel:()=>{}});
await flush(); assert.equal(sockets.length,1);assert.equal(new URL(sockets[0].url).searchParams.get('ticket'),'t1');
sockets[0].onopen();assert.equal(count,1);
sockets[0].onmessage({data:'{"type":"CAR_REQUEST_EDITED"}'});assert.equal(count,2);
sockets[0].onmessage({data:'{"type":"CAR_ASSIGNMENT_WITHDRAWN"}'});assert.equal(count,3);
sockets[0].onmessage({data:'{"type":"CAR_APPROVAL_CHANGED"}'});assert.equal(count,4);
sockets[0].onmessage({data:'{"type":"NOTIFICATION_CHANGED"}'});sockets[0].onmessage({data:'bad'});assert.equal(count,4);
sockets[0].close();assert.equal(jobs.length,1);jobs.shift()();await flush();assert.equal(sockets.length,2);assert.equal(new URL(sockets[1].url).searchParams.get('ticket'),'t2');sockets[1].onopen();assert.equal(count,5);
valid=false;sockets[1].onmessage({data:'{"type":"CAR_REQUEST_EDITED"}'});assert.equal(count,5);stop();assert.equal(jobs.length,0);
console.log('WebSocket client mock: PASS (ticket, event, reconnect, invalid session, cleanup)');
