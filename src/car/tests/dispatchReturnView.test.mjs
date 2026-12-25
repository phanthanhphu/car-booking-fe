import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dispatchReturnView,groupReturnPhase,canOfferEarlyReturn,earlyReturnPayload} from '../dispatchReturnView.js';
import {groupTrips,resourceAvailability,resourceBlocksStart} from '../carTripUtils.js';
import {companyInstant} from '../../utils/date.js';
const a={id:'a',status:'ASSIGNED',roundTrip:true,vehicleId:'v1',driverId:'d1',passengers:1,
 pickupAt:'2026-12-18T09:00:00',returnAt:'2026-12-18T10:00:00'};
const ret={...a,id:'ret-a',parentRequestId:'a',advanceScheduledReturn:true,vehicleId:'v2',driverId:'d2',
 pickupAt:'2026-12-20T09:00:00',returnAt:'2026-12-20T10:00:00'};
const tomorrow=companyInstant('2026-12-19T10:00:00'),due=companyInstant(ret.pickupAt);
const arrived={...ret,waitingSince:a.returnAt};
const view=(rows,now=tomorrow)=>dispatchReturnView(rows,groupTrips(rows.filter(b=>['ASSIGNED','IN_PROGRESS'].includes(b.status))),now);
test('Before start: show only outbound, retain the actual different return crew in details',()=>{
 const ui=view([ret,a],companyInstant('2026-12-17T12:00:00'));
 assert.deepEqual(ui.visible.map(t=>t.key),['a']);
 assert.equal(ui.phases.get(ret.id),'outboundPending');
 assert.equal(ui.byParent.get('a').driverId,'d2');
});
test('A running outbound does not expose the return, even past the scheduled pickup',()=>{
 const ui=view([{...a,status:'IN_PROGRESS',startedAt:a.pickupAt},ret],due+60000);
 assert.equal(ui.visible.length,1);assert.equal(ui.phases.get(ret.id),'outboundRunning');
});
test('Hidden return still reserves car and driver, including when different from outbound',()=>{
 const rows=[a,ret];view(rows);
 for(const key of ['vehicleId','driverId'])assert.ok(resourceAvailability(rows,ret,ret[key],key,null,tomorrow).blocked);
});
test('Parent leaves dispatch feed after completion. Show return before pickup and at due time',()=>{
 assert.equal(view([arrived]).visible[0].key,ret.id);
 assert.equal(view([arrived]).phases.get(ret.id),'beforePickup');
 assert.equal(view([arrived],due).phases.get(ret.id),'due');
 assert.equal(view([{...arrived,status:'IN_PROGRESS',startedAt:ret.pickupAt}],due).visible.length,1);
});
test('Mixed trip stays intact. Outstanding passengers prevent a ready status',()=>{
 const mixed=[a,{...ret,tripId:'shared'},{...arrived,tripId:'shared',parentRequestId:'other',id:'other-return'}];
 const ui=view(mixed,due),g=ui.visible.find(t=>t.key==='shared');
 assert.equal(g.members.length,2);assert.equal(groupReturnPhase(g.members,ui.phases),'outboundPending');
});
test('Missing or inconsistent times cannot display ready',()=>{
 for(const r of [ret,{...ret,waitingSince:ret.returnAt},{...ret,waitingSince:'bad'}])
  assert.equal(view([r],due).phases.get(ret.id),'checkSchedule');
});
test('An unrelated one-way, draft and recurring trip remain visible',()=>{
 const rows=[{...a,roundTrip:false},{...a,id:'draft',dispatchDraft:true},{...a,id:'schedule',recurringScheduleId:'s'}];
 assert.equal(view(rows).visible.length,3);
});

const offer=(rows,now=tomorrow)=>{
 const ui=view(rows,now),t=ui.visible.find(t=>t.members.some(m=>m.id===arrived.id));
 return !!t&&canOfferEarlyReturn(t,groupReturnPhase(t.members,ui.phases),now);
};
test('Show early confirmation after outbound completion, only before pickup',()=>{
 assert.equal(offer([arrived]),true);
 assert.equal(offer([arrived],due-1),true);
 assert.equal(offer([arrived],due),false);
 assert.equal(offer([arrived],due+60000),false);
 assert.equal(offer([{...arrived,advanceScheduledReturn:false}]),true);
 assert.equal(offer([{...arrived,recurringScheduleId:'weekly'}]),true);
 assert.equal(offer([a,ret]),false);
 assert.equal(offer([{...a,status:'IN_PROGRESS'},ret]),false);
});
test('Unready, pending and linked returns do not offer an early start',()=>{
 for(const patch of [{waitingSince:null},{waitingSince:ret.returnAt},{dispatchApprovalPending:true},
   {dispatchDraft:true},{continuationOfTripId:'x'},{status:'IN_PROGRESS',startedAt:a.pickupAt}])
   assert.equal(offer([{...arrived,...patch}]),false);
});
test('Confirm the entire group and keep all versions',()=>{
 const one={...arrived,tripId:'g',version:3},two={...one,id:'ret-b',parentRequestId:'b',version:8};
 assert.equal(offer([one,two]),true);
 assert.equal(offer([one,{...two,waitingSince:null}]),false);
 assert.equal(offer([one,{...two,parentRequestId:null,recurringScheduleId:'s'}]),false);
 assert.deepEqual(earlyReturnPayload(groupTrips([one,two])[0]),{earlyReturnConfirmed:true,versions:{'ret-a':3,'ret-b':8}});
});

test('Early return checks actual travel time, not the entire wait until the booking date',()=>{
 const t=groupTrips([arrived])[0];
 const other={...a,id:'other',driverId:arrived.driverId,pickupAt:'2026-12-19T10:30:00',returnAt:'2026-12-19T12:00:00'};
 const blocked=patch=>resourceBlocksStart([arrived,{...other,...patch}],t,tomorrow);
 assert.equal(blocked({}),true);
 assert.equal(blocked({pickupAt:'2026-12-19T11:00:00'}),false);
 assert.equal(blocked({driverId:'other',vehicleId:arrived.vehicleId}),true);
 assert.equal(blocked({driverId:'other'}),false);
 assert.equal(blocked({status:'IN_PROGRESS'}),true);
});
