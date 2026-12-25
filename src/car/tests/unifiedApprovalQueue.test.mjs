import test from 'node:test';
import assert from 'node:assert/strict';
import { demandInbox, approvalQueue, filterApprovalQueue, isDispatchApprovalLink } from '../unifiedApprovalQueue.js';
import { canReviewBooking } from '../approvalPermissions.js';
const manager={id:'mgr',role:'CAR_MANAGER',email:'mgr@example.test',requestApprover:true};
const r={id:'1',requesterId:'employee',requesterName:'Employee A',managerId:'mgr',managerEmail:'MGR@example.test',status:'PENDING_APPROVAL',pickupLocation:'BSL',waypoints:[{name:'HCM'}],destination:'BSH',createdAt:'2026-12-17T08:00:00'};
const p={submissionId:'1',state:'PENDING',submittedAt:'2026-12-17T09:00:00',route:['BSL','HCM','BSH'],vehicle:'29A-56789',driver:'Driver A',members:[{id:'r1',requester:'Employee B',purpose:'Meeting'},{id:'r2',requester:'Employee C'}]};
test('dispatch manager sees only designated demand, not own/exempt/other requests',()=>{
 const rows=[r,{...r,id:'2',managerId:'other'},{...r,id:'3',managerEmail:'other@example.test'},{...r,id:'4',requesterId:'mgr'},{...r,id:'5',managerApprovalExempt:true}];
 assert.deepEqual(demandInbox(rows,manager).map(x=>x.id),['1']);
 assert.equal(demandInbox(rows,{...manager,requestApprover:false}).length,0);
 assert.equal(canReviewBooking(r,manager),true);
 assert.equal(canReviewBooking(rows[1],manager),false);
});
test('merge requests and group plans once per submission, with distinct keys and ordering',()=>{
 const items=approvalQueue([r],[p]);assert.equal(items.length,2);assert.deepEqual(items.map(x=>x.key),['dispatch:1','request:1']);assert.equal(items[0].data.members.length,2);assert.equal(items[1].state,'PENDING');
});
test('shared search and type filters include waypoints, member name, vehicle, purpose',()=>{
 const items=approvalQueue([r],[p]);
 assert.equal(filterApprovalQueue(items,{search:'hcm'}).length,2);
 assert.equal(filterApprovalQueue(items,{search:'employee c'})[0].kind,'dispatch');
 assert.equal(filterApprovalQueue(items,{search:'29a-56789'})[0].kind,'dispatch');
 assert.equal(filterApprovalQueue(items,{search:'meeting'})[0].kind,'dispatch');
 assert.equal(filterApprovalQueue(items,{kind:'request',search:'hcm'})[0].kind,'request');
 assert.equal(filterApprovalQueue(items,{kind:'dispatch',search:'employee a'}).length,0);
});
test('history uses actual approval outcome, not latest trip status, and date filters',()=>{
 const old={...r,status:'COMPLETED',approvedById:'mgr',approvedAt:'2026-12-16T09:00:00'};
 const rejected={...p,state:'REJECTED',reviewedAt:'2026-12-17T10:00:00'};
 const items=approvalQueue([old],[rejected],true);
 assert.deepEqual(items.map(x=>x.state),['REJECTED','APPROVED']);
 assert.equal(filterApprovalQueue(items,{state:'APPROVED'})[0].kind,'request');
 assert.equal(filterApprovalQueue(items,{from:'2026-12-17',to:'2026-12-17'})[0].kind,'dispatch');
 assert.equal(filterApprovalQueue(items,{from:'2026-12-18'}).length,0);
});
test('legacy dispatch and demand links are routed separately',()=>{
 assert.equal(isDispatchApprovalLink(new URLSearchParams('booking=r1')),false);
 assert.equal(isDispatchApprovalLink(new URLSearchParams('view=request&booking=r1')),false);
 assert.equal(isDispatchApprovalLink(new URLSearchParams('view=dispatch&booking=r1')),true);
 assert.equal(isDispatchApprovalLink(new URLSearchParams('submission=s1')),true);
});
