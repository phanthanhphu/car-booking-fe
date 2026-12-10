import assert from 'node:assert/strict';
import {canEditCarRequest} from '../approvalPermissions.js';
const b={id:'r',requesterId:'owner',approvedById:'manager',managerId:'other'};
const actors=[{id:'owner',role:'USER'},{id:'manager',role:'ROOM_MANAGER',requestApprover:true},{id:'other',role:'ROOM_MANAGER'},{id:'admin',role:'ADMIN'},{id:'fleet',role:'CAR_MANAGER'},{id:'manager',role:'VIEWER'},{id:'manager',role:'ROOM_MANAGER',enabled:false}];
let count=0;
for(const status of ['PENDING_APPROVAL','APPROVED','PENDING_ASSIGNMENT','ASSIGNED','IN_PROGRESS','COMPLETED','CANCELLED','REJECTED','UNABLE_TO_ASSIGN']){
 const expected=status==='PENDING_APPROVAL'?[true,false,false,false,false,false,false]:['APPROVED','PENDING_ASSIGNMENT','ASSIGNED'].includes(status)?[false,true,false,true,true,false,false]:actors.map(()=>false);
 actors.forEach((u,i)=>{assert.equal(canEditCarRequest({...b,status},u),expected[i]);count++;});
}
for(const u of actors){assert.equal(canEditCarRequest({...b,status:'ASSIGNED',parentRequestId:'p'},u),false);assert.equal(canEditCarRequest({...b,status:'ASSIGNED',recurringScheduleId:'s'},u),false);count+=2;}
console.log(`${count} frontend edit permission assertions PASS`);
