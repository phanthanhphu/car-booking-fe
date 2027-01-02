import test from 'node:test';
import assert from 'node:assert/strict';
import {accountMap,approvalAccountStatus,canAssignApprover} from './approverAccounts.js';
const e={email:' Manager@youngonevn.com ',designation:'Director'};
test('email matching is case insensitive; title does not assign',()=>{
 const accounts=accountMap([{email:'manager@YOUNGONEVN.COM',enabled:true,role:'USER'}]);
 assert.equal(approvalAccountStatus(e,accounts),'READY');assert.equal(canAssignApprover(e,accounts),true);
 assert.equal(canAssignApprover({...e,approvalGranted:true},accounts),false);
});
test('allow pending grants but reject disabled and VIEWER accounts',()=>{
 assert.equal(canAssignApprover(e,accountMap([])),true);
 for(const u of [{enabled:false,role:'USER'},{enabled:true,role:'VIEWER'},{enabled:true}]){
  assert.equal(approvalAccountStatus(e,accountMap([{...u,email:e.email}])),'UNAVAILABLE');
  assert.equal(canAssignApprover(e,accountMap([{...u,email:e.email}])),false);
 }
});
