import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decisionPath,joinReasonText,isJoinPlan} from '../joinReview.js';
import {groupTrips,canReuseJoinApproval} from '../carTripUtils.js';
const start='2030-10-11T08:00:00',end='2030-10-11T10:00:00';
const a={id:'back',pickupLocation:'HCM',destination:'ST',parentRequestId:'out',status:'ASSIGNED',
  pickupAt:start,returnAt:end,dispatchReviewedById:'mgr',dispatchEverApproved:true,dispatchReviewedAt:start};
const b={...a,id:'new',status:'APPROVED',parentRequestId:null};
test('Approved return can receive ordinary one-way or return passengers',()=>{
 for(const parentRequestId of [null,'other'])assert.ok(canReuseJoinApproval([{...b,parentRequestId}],groupTrips([a])[0],start,end));
});
test('A draft or a changed route cannot use the existing approval',()=>{
 assert.equal(canReuseJoinApproval([b],groupTrips([{...a,dispatchDraft:true}])[0],start,end),false);
 assert.equal(canReuseJoinApproval([{...b,destination:'BD'}],groupTrips([a])[0],start,end),false);
});
test('Decisions target the separate proposal, never the live trip',()=>{
 const p={anchorId:'trip/1',submissionId:'join-123'};
 assert.ok(isJoinPlan(p));assert.equal(decisionPath(p),'/car-bookings/join-proposals/join-123/decision');
 assert.equal(decisionPath({...p,submissionId:'normal'}),'/car-bookings/trip%2F1/dispatch-decision');
});
test('Each reason has a distinct Vietnamese explanation',()=>{
 const reasons=['UNCHANGED','COST','ROUTE','TIME','STOPS','SPECIAL','UNREVIEWED'];
 assert.equal(new Set(reasons.map(r=>joinReasonText(r,(en,vi)=>vi))).size,reasons.length);
});
