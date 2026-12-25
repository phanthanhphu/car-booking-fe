import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newestFirst} from '../dispatchOrder.js';
import {groupTrips} from '../carTripUtils.js';
import {paginate} from '../pagination.js';
const at=(day,time='10:00')=>'2026-12-'+String(day).padStart(2,'0')+'T'+time+':00';
const row=(id,day,created=day)=>({id,pickupAt:at(day),createdAt:at(created),returnAt:at(day,'11:00')});
const ids=rows=>rows.map(r=>r.id);
test('Schedule and creation date can have different orders',()=>{
 const rows=[row('a',16,15),row('b',17,14),row('c',12,11),row('d',10,9),row('e',9,8)];
 assert.deepEqual(ids(newestFirst(rows,"schedule")),['b','a','c','d','e']);
 assert.deepEqual(ids(newestFirst(rows,'created')),['a','b','c','d','e']);
 assert.equal(rows[0].id,'a');
});
test('Time then creation then descending ID, missing times last',()=>{
 const rows=[{id:'x'},row('a',16,15),row('c',16,15),row('b',16,16),{...row('early',16),pickupAt:at(16,'09:59')}];
 assert.deepEqual(ids(newestFirst(rows,"schedule")),['b','c','a','early','x']);
});
test('Waiting and reserved returns use displayed times together',()=>{
 const r={...row('wait',2),status:'APPROVED',parentRequestId:'a',preferredReturnAt:at(20),waitingSince:at(14)};
 const fixed={...row('held',18),status:'ASSIGNED',parentRequestId:'z'};
 assert.deepEqual(ids(newestFirst([fixed,r,{...r,id:'arrived',preferredReturnAt:null}],'schedule')),['wait','held','arrived']);
});
test('Grouped trips keep their anchor and use the most recent member for creation',()=>{
 const group=groupTrips([{...row('a',12,10),tripId:'group'},row('b',13,11),{...row('c',12,12),tripId:'group'}]);
 assert.equal(newestFirst(group,'schedule')[0].key,'b');
 assert.equal(newestFirst(group,'created')[0].anchor.id,'a');
});
test('Pagination is applied after ordering',()=>{
 const ordered=newestFirst(Array.from({length:21},(_,i)=>row(i+1,i+1)));
 assert.equal(paginate(ordered,0,10).rows[0].id,21);
 assert.equal(paginate(ordered,1,10).rows[0].id,11);
 assert.deepEqual(ids(paginate(ordered,2,10).rows),[1]);
});

test('Most recent action takes precedence over both schedule and creation',()=>{
 const old={...row('a',10,1),updatedAt:at(14),lastActionAt:at(17,'12:01')};
 const newer={...row('b',28,16),updatedAt:at(17,'12:00')};
 assert.deepEqual(ids(newestFirst([newer,old])),['a','b']);
 assert.deepEqual(ids(newestFirst([newer,old],'schedule')),['b','a']);
 assert.deepEqual(ids(newestFirst([newer,old],'created')),['b','a']);
});
test('Return activity and unmodified legacy bookings use action, update, creation in order',()=>{
 const first={...row('a',10,1),lastActionAt:at(15),preferredReturnAt:at(25),parentRequestId:'p'};
 assert.deepEqual(ids(newestFirst([first,row('c',17,17),{...row('b',9,2),updatedAt:at(16)}])),['c','b','a']);
});
test('Activity of any member moves a shared trip to the top without changing anchor',()=>{
 const group=groupTrips([row('other',16),{...row('a',10),tripId:'shared'},{...row('b',10),tripId:'shared',lastActionAt:at(17)}]);
 assert.equal(newestFirst(group)[0].anchor.id,'a');
 assert.equal(group[0].key,'other');
});
