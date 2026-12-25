import assert from 'node:assert/strict';
import {myRequestDisplayStatus,canCancelMyRequest,canEditMyRequest,sameRequestVersion} from '../myRequestState.js';
const user={id:'u',role:'USER',enabled:true};
const dispatcher={id:'u',role:'CAR_DISPATCHER',enabled:true};
const pending={id:'r',requesterId:'u',status:'PENDING_APPROVAL',version:1};
const rejected={...pending,status:'REJECTED',version:2,rejectedAt:'2026-12-16T14:00:00',managerNote:'Not approved'};
const planRejected={...pending,status:'APPROVED',version:3,dispatchReviewedAt:'2026-12-16T14:00:00',dispatchReviewNote:'Change vehicle',dispatchApprovalPending:false};
assert.equal(myRequestDisplayStatus(pending),'PENDING_APPROVAL');
assert.equal(canCancelMyRequest(pending,user),true);assert.equal(canEditMyRequest(pending,user),true);
for(const actor of [user,dispatcher,{...user,role:'ADMIN'}]){assert.equal(myRequestDisplayStatus(rejected),'REJECTED');assert.equal(canCancelMyRequest(rejected,actor),false);assert.equal(canEditMyRequest(rejected,actor),false);}
assert.equal(myRequestDisplayStatus({...rejected,dispatchDraft:true,dispatchApprovalPending:true}),'REJECTED');
assert.equal(sameRequestVersion(pending,rejected),false);assert.equal(sameRequestVersion(pending,{...pending}),true);assert.equal(sameRequestVersion(pending,{...pending,version:2}),false);
assert.equal(myRequestDisplayStatus(planRejected),'DISPATCH_REASSIGNMENT_REQUIRED');assert.equal(canCancelMyRequest(planRejected,user),false);
assert.equal(myRequestDisplayStatus({...planRejected,dispatchDraft:true}),'APPROVED');
assert.equal(myRequestDisplayStatus({...planRejected,status:'ASSIGNED',dispatchApprovalPending:true}),'PENDING_DISPATCH_APPROVAL');
assert.equal(myRequestDisplayStatus({...planRejected,status:'ASSIGNED',assignedAt:'2026-12-16T15:00:00'}),'ASSIGNED');
for(const row of [{...pending,adminDeletedAt:'now'}, {...pending,sharedReadOnly:true}, {...pending,parentRequestId:'p'}, {...pending,startedAt:'now'}, {...pending,status:'COMPLETED'}, {...pending,status:'CANCELLED'}]){assert.equal(canCancelMyRequest(row,user),false);assert.equal(canEditMyRequest(row,user),false);}
assert.equal(canCancelMyRequest(pending,{...user,id:'other'}),false);assert.equal(canCancelMyRequest(pending,{...user,enabled:false}),false);
console.log('PASS: demand rejection, plan rejection vs reassignment, terminal actions, stale version, ownership, shared/return/started/cancelled/completed guards.');
