import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canCloseTogether,roundTripError,roundTripPayload} from '../roundTripFinish.js';
import {sameGroupingRoute,confirmedAssignmentWindow,resourceAvailability} from '../carTripUtils.js';
const dt=(day,h)=>`2030-01-${day}T${h}:00`;
const a={id:'a',tripId:'trip',status:'IN_PROGRESS',roundTrip:true,driverId:'d',vehicleId:'v',
  pickupLocation:'ST',destination:'HCM',startedAt:dt(10,'06:00'),preferredReturnAt:dt(13,'14:00'),version:2};
const b={...a,id:'b',version:3};
const arrival=dt(10,'10:00'),departure=dt(13,'14:15'),end=dt(13,'18:15'),now=Date.parse(end+'+07:00');
const leg={...a,id:'return-a',tripId:'return-trip-trip',parentRequestId:'a',pickupLocation:'HCM',destination:'ST',startedAt:null,status:'ASSIGNED',pickupAt:departure,returnAt:end};
test('Same crew may close both legs. Mixed/shared and different return days stay separate',()=>{
  assert.ok(canCloseTogether([a,b],[leg]));
  for(const changes of [{roundTrip:false},{waypoints:[{}]},{parentRequestId:'z'},{recurringScheduleId:'s'},{preferredReturnAt:dt(14,'09:00')},{destination:'BD'}])
    assert.equal(canCloseTogether([a,{...b,...changes}]),false);
  assert.equal(canCloseTogether([a],[{...leg,driverId:'new'}]),false);
  assert.equal(canCloseTogether([a],[leg,{...leg,id:'c',parentRequestId:'other'}]),false);
});
test('Separate timestamps and booking versions',()=>{
  assert.equal(roundTripError([a],arrival,departure,end,now),'');
  assert.equal(roundTripError([a],arrival,'',end,now),'missing');
  assert.equal(roundTripError([a],arrival,dt(11,'09:00'),end,now),'date');
  assert.equal(roundTripError([a],arrival,end,departure,now),'order');
  assert.equal(roundTripError([a],end,departure,end,now),'order');
  assert.deepEqual(roundTripPayload([a,b],arrival,departure,end,' ok '),{outboundArrivalAt:arrival,returnDepartureAt:departure,completedAt:end,driverConfirmed:true,note:'ok',versions:{a:2,b:3}});
});
test('14:00 waiting return and 14:30 one-way can share 14:15',()=>{
  const ret={...leg,tripId:null,status:'APPROVED',waitingSince:arrival,pickupAt:dt(13,'14:00')};
  const out={id:'other',pickupLocation:'HCM',destination:'ST',status:'APPROVED',pickupAt:dt(13,'14:30'),returnAt:end};
  assert.ok(sameGroupingRoute([ret,out]));
  assert.ok(confirmedAssignmentWindow([ret,out],departure,end,Date.parse(arrival+'+07:00')));
});
test('Future return blocks its own time, leaves intervening dates free',()=>{
  const early=Date.parse(arrival+'+07:00');
  for(const key of ['vehicleId','driverId']){
    assert.equal(resourceAvailability([leg],{pickupAt:dt(11,'10:00'),returnAt:dt(11,'14:00')},leg[key],key,null,early).blocked,false);
    assert.equal(resourceAvailability([leg],leg,leg[key],key,null,early).blocked,true);
  }
});
