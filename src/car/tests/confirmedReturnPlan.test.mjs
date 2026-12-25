import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pendingReturnWindow,resourceAvailability,passengerScheduleConflict} from '../carTripUtils.js';
const now=Date.parse('2030-01-03T06:00:00+07:00');
const t=h=>`2030-01-03T${String(h).padStart(2,'0')}:00:00`;
const parent={id:'a',tripId:'out',requesterId:'u1',requesterName:'QA A',passengers:1,status:'ASSIGNED',dispatchApprovalPending:true,dispatchDraft:true,roundTrip:true,pickupLocation:'A',destination:'B',pickupAt:t(8),returnAt:t(9),vehicleId:'v1',driverId:'d1',sameReturnResources:true,confirmedReturnPickupAt:t(14),confirmedReturnArrivalAt:t(15)};
const window={pickupAt:t(14),returnAt:t(15)};
test('pending return plan holds vehicle and driver, not the interval between trips',()=>{
 assert.deepEqual(pendingReturnWindow(parent),window);
 assert.equal(resourceAvailability([parent],window,'v1','vehicleId',null,now).blocked,true);
 assert.equal(resourceAvailability([parent],window,'d1','driverId',null,now).blocked,true);
 assert.equal(resourceAvailability([parent],window,'v2','vehicleId',null,now).blocked,false);
 assert.equal(resourceAvailability([parent],{pickupAt:t(10),returnAt:t(14)},'v1','vehicleId',null,now).blocked,false);
 assert.equal(resourceAvailability([parent],window,'v1','vehicleId','out',now).blocked,false);
});
test('return preference without times and approved parent snapshots are not extra reservations',()=>{
 for(const p of [{...parent,confirmedReturnPickupAt:null,confirmedReturnArrivalAt:null},{...parent,dispatchApprovalPending:false,dispatchDraft:false},{...parent,sameReturnResources:false}]){
  assert.equal(pendingReturnWindow(p),null);
  assert.equal(resourceAvailability([p],window,'v1','vehicleId',null,now).blocked,false);
 }
});
test('pending return detects same passenger, allows different passengers and adjacent times',()=>{
 const other={...parent,id:'b',status:'APPROVED',requesterId:'u1',requesterName:'QA A',pickupLocation:'B',destination:'A',sameReturnResources:false};
 assert.equal(passengerScheduleConflict([other],window,[parent]),true);
 assert.equal(passengerScheduleConflict([{...other,requesterId:'u2',requesterName:'QA B'}],window,[parent]),false);
 assert.equal(passengerScheduleConflict([other],{pickupAt:t(15),returnAt:t(16)},[parent]),false);
 assert.equal(passengerScheduleConflict([parent],window,[parent]),false);
});
