import assert from 'node:assert/strict';
import {canCancelMyRequest,canCancelDispatchRequest} from '../myRequestState.js';
const owner={id:'u',role:'USER'},manager={id:'m',role:'ROOM_MANAGER'},fleet=['CAR_DISPATCHER','CAR_MANAGER','ADMIN'].map(role=>({id:'f',role}));
const pending={id:'r',requesterId:'u',status:'PENDING_APPROVAL',version:1};
assert.equal(canCancelMyRequest(pending,owner),true);
assert.equal(canCancelMyRequest(pending,manager),false);
for(const state of ['APPROVED','PENDING_ASSIGNMENT','ASSIGNED']) {
  const row={...pending,status:state,approvedAt:'2026-12-16T15:00:00',version:2};
  for(const variant of [row,{...row,dispatchApprovalPending:true},{...row,dispatchDraft:true},{...row,dispatchReviewNote:'Rejected plan'}]) {
    assert.equal(canCancelMyRequest(variant,owner),false);
    assert.equal(canCancelMyRequest(variant,{...owner,role:'ROOM_MANAGER'}),false);
    assert.equal(canCancelDispatchRequest(variant,manager),false);
    for(const actor of fleet){assert.equal(canCancelDispatchRequest(variant,actor),true);assert.equal(canCancelMyRequest(variant,{...actor,id:'u'}),true);}
  }
}
for(const state of ['REJECTED','CANCELLED','COMPLETED','IN_PROGRESS','UNABLE_TO_ASSIGN'])for(const actor of fleet)assert.equal(canCancelDispatchRequest({...pending,status:state},actor),false);
for(const row of [{...pending,startedAt:'now'},{...pending,parentRequestId:'p'},{...pending,adminDeletedAt:'now'},{...pending,sharedReadOnly:true}])assert.equal(canCancelDispatchRequest(row,fleet[0]),false);
assert.equal(canCancelDispatchRequest(pending,{...fleet[0],enabled:false}),false);
console.log('PASS: requester only before demand approval; fleet retains cancellation; terminal, return, started and disabled guards.');
