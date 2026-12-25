import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historySummary} from '../tripHistory.js';

const a={id:'a',tripId:'t',requesterName:'A',roundTrip:true,status:'COMPLETED',passengers:2,
  pickupLocation:'ST',destination:'Q7',pickupAt:'2026-12-17T09:00:00',returnAt:'2026-12-17T11:00:00',lastActionAt:'2026-12-17T11:00:00'};
const b={...a,id:'b',requesterName:'B',passengers:3,lastActionAt:'2026-12-17T11:02:00'};
const trip=(members,key='t')=>historySummary({members,key,trip:true},'activity');
test('Shared history preserves request identities and orders members by action',()=>{
  const original=[a,b],r=trip(original);
  assert.equal(r.total,5);
  assert.deepEqual(r.members,[b,a]);
  assert.deepEqual(original,[a,b]);
  assert.deepEqual(r.states,['OUTBOUND_COMPLETED']);
});
test('Separate return trips with identical resources and schedules stay separate',()=>{
  const ra={...a,id:'ra',parentRequestId:'a',tripId:'r1'},rb={...b,id:'rb',parentRequestId:'b',tripId:'r2'};
  assert.notEqual(trip([ra],'r1').id,trip([rb],'r2').id);
  assert.deepEqual(trip([ra],'r1').states,['COMPLETED']);
  assert.notEqual(trip([a,b]).id,trip([ra,{...rb,tripId:'r1'}],'r1').id);
});
test('Entire route is shown even if latest passenger only travels part of it',()=>{
  const tripRoute=['ST','HCM','BD'].map(name=>({name}));
  const r=trip([{...a,tripRoute},{...b,tripRoute,pickupLocation:'HCM',destination:'BD',roundTrip:false}]);
  assert.deepEqual([r.pickup,r.via,r.destination],['ST','HCM','BD']);
  assert.equal(r.leg,null);
  assert.equal(r.members[0].pickupLocation,'HCM');
});
test('Cancelled passenger is independently addressable even with an old trip ID',()=>{
  const r=historySummary({key:'t',trip:false,members:[{...a,id:'t',status:'CANCELLED'}]});
  assert.notEqual(r.id,trip([b]).id);
  assert.deepEqual(r.states,['CANCELLED']);
});
test('Standalone rejected booking has no fabricated arrival',()=>{
  const r=historySummary({key:'r',trip:false,members:[{...a,status:'REJECTED',tripId:null,roundTrip:false}]});
  assert.equal(r.times.returnAt,null);
  assert.deepEqual(r.states,['REJECTED']);
});
test('Legacy shared routes do not display an arbitrary passenger destination',()=>{
  const r=trip([a,{...b,destination:'Other'}]);
  assert.equal(r.destination,null);
  assert.equal(r.pickup,'ST');
});
