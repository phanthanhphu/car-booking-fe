import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dispatchQueues,dispatchReturnView} from '../dispatchReturnView.js';
import {groupTrips} from '../carTripUtils.js';
import {newestFirst} from '../dispatchOrder.js';

const returns=['a','b'].map((id,i)=>({id,parentRequestId:'out-'+id,requesterId:'user-'+id,
  passengers:i+2,status:'APPROVED',waitingSince:'2026-12-17T09:00:00',
  pickupAt:'2026-12-17T13:00:00',returnAt:'2026-12-17T14:00:00'}));
const assigned=returns.map(b=>({...b,status:'ASSIGNED',tripId:'shared',vehicleId:'v',driverId:'d'}));
function trips(rows){
  const active=rows.filter(b=>['ASSIGNED','IN_PROGRESS'].includes(b.status));
  return dispatchReturnView(rows,groupTrips(active)).visible;
}
test('Flexible and fixed returns both wait separately, outbound stays in its queue',()=>{
  const fixed={...returns[1],advanceScheduledReturn:true,requestedPickupAt:returns[1].pickupAt,requestedReturnAt:returns[1].returnAt};
  const outbound={id:'out',status:'APPROVED'};
  const q=dispatchQueues([returns[0],fixed,outbound]);
  assert.deepEqual(q.waiting,[returns[0],fixed]);
  assert.deepEqual(q.outbound,[outbound]);
});
test('Two assigned returns share one row and retain both request and parent IDs',()=>{
  assert.equal(dispatchQueues(assigned).waiting.length,0);
  const rows=trips(assigned);
  assert.equal(rows.length,1);
  assert.equal(rows[0].total,5);
  assert.deepEqual(rows[0].members.map(b=>[b.id,b.parentRequestId,b.requesterId]),
    [['a','out-a','user-a'],['b','out-b','user-b']]);
});
test('Same time and resources never merge distinct trip IDs',()=>{
  assert.equal(trips([assigned[0],{...assigned[1],tripId:'other'}]).length,2);
});
test('Detaching the anchor only queues that return',()=>{
  const rows=[returns[0],assigned[1]];
  assert.deepEqual(dispatchQueues(rows).waiting,[returns[0]]);
  assert.deepEqual(trips(rows)[0].members,[assigned[1]]);
});
test('Running and completed returns never reappear as pending',()=>{
  for(const status of ['IN_PROGRESS','COMPLETED']){
    const rows=assigned.map(b=>({...b,status,startedAt:b.pickupAt}));
    assert.deepEqual(dispatchQueues(rows).allPending,[]);
    assert.equal(trips(rows).length,status==='IN_PROGRESS'?1:0);
  }
});
test('Latest member action promotes the entire trip',()=>{
  const rows=[{...assigned[0],id:'c',tripId:'other',lastActionAt:'2026-12-17T10:00:00'},
    assigned[0],{...assigned[1],lastActionAt:'2026-12-17T11:00:00'}];
  assert.deepEqual(newestFirst(trips(rows)).map(t=>t.key),['shared','other']);
});
