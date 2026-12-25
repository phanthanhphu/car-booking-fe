import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fourTimeError,closeBlock,returnReview} from '../roundTripFinish.js';
import {canManageCars} from '../../auth/roles.js';
const out={id:'b',status:'IN_PROGRESS',roundTrip:true,vehicleId:'v1',driverId:'d1',pickupLocation:'ST',destination:'HCM',preferredReturnAt:'2030-01-20T09:00:00'};
const ret={id:'return-b',parentRequestId:'b',tripId:'return-trip-b',vehicleId:'v1',driverId:'d1',status:'ASSIGNED'};
const start='2030-01-18T06:00:00',arr='2030-01-18T10:00:00',dep='2030-01-20T09:00:00',end='2030-01-20T13:00:00',now=Date.parse(end+'+07:00');
test('Four local times preserve a multi-day wait',()=>{
 assert.equal(fourTimeError([out],start,arr,dep,end,now),'');
 assert.equal(fourTimeError([out],start,arr,dep,'',now),'');
 assert.equal(fourTimeError([out],start,arr,arr,end,now),'date');
});
test('Missing, inverted, malformed and future times cannot close both legs',()=>{
 assert.equal(fourTimeError([out],'',arr,dep,end,now),'missing');
 for(const values of [[arr,start,dep,end],[start,dep,arr,end],[start,arr,end,dep],[start,arr,dep,'2030-01-20T13:00:01'],['bad',arr,dep,end]])
  assert.equal(fourTimeError([out],...values,now),'order');
});
test('Separate crew, mixed legs, schedules and dates show distinct explanations',()=>{
 assert.equal(closeBlock([out],[ret]),'');
 assert.equal(closeBlock([out],[{...ret,vehicleId:'v2'}]),'');
 assert.equal(closeBlock([out],[{...ret,driverId:'d2'}]),'');
 assert.equal(closeBlock([out,{...out,id:'b2',roundTrip:false}],[]),'mixed');
 assert.equal(closeBlock([{...out,recurringScheduleId:'weekly'}],[]),'recurring');
 assert.equal(closeBlock([out,{...out,id:'b2',preferredReturnAt:'2030-01-21T09:00:00'}],[]),'dates');
});
test('Only authorized active fleet roles may access corrections',()=>{
 for(const role of ['CAR_DISPATCHER','CAR_MANAGER','ADMIN'])assert.equal(canManageCars({role}),true);
 for(const role of ['USER','VIEWER','ROOM_MANAGER'])assert.equal(canManageCars({role}),false);
 assert.equal(canManageCars({role:'CAR_DISPATCHER',enabled:false}),false);
});

test('Suggestions never override the outbound crew or return date',()=>{
 for(const status of ['APPROVED','PENDING_ASSIGNMENT']){
  const rows=[{...ret,status,tripId:null,vehicleId:'old',driverId:'old',version:5,pickupAt:start}];
  const r=returnReview([out],rows);
  assert.equal(closeBlock([out],rows),'');
  assert.equal(r.different,false);
  assert.equal(r.crew,out);
  assert.equal(fourTimeError(r.plan,start,arr,dep,end,now),'');
  assert.deepEqual(r.versions,{'return-b':5});
 }
});
test('Official assignment changes need fresh confirmation and separate plans stay protected',()=>{
 for(const change of [{driverId:'d2'},{vehicleId:'v2'}]){
  const leg={...ret,...change,version:1};
  const r=returnReview([out],[leg]);
  assert.ok(r.different);
  assert.equal(r.crew,leg);
  assert.notEqual(r.token,returnReview([out],[{...leg,version:2}]).token);
  assert.equal(closeBlock([out,{...out,id:'other',tripId:'b'}],[leg]),'separate');
 }
 for(const change of [{dispatchDraft:true},{dispatchApprovalPending:true},{status:'COMPLETED'},{status:'IN_PROGRESS'},{tripId:'other'},{proposedPickupAt:dep}])
  assert.equal(closeBlock([out],[{...ret,...change}]),'separate');
});
