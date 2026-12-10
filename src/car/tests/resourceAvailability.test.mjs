import assert from 'node:assert/strict';
import * as u from '../carTripUtils.js';
const now=+new Date('2026-12-01T10:00:00+07:00'),win={pickupAt:'2026-12-04T07:30:00',returnAt:'2026-12-04T08:30:00'};
const running={id:'a',tripId:'a',status:'IN_PROGRESS',vehicleId:'v',driverId:'d',pickupAt:'2026-12-01T08:00:00',returnAt:'2026-12-01T09:00:00'};
const reserved={...running,status:'ASSIGNED',...win};const current={...reserved,id:'b',tripId:'b'};
let n=0;
function check(rows,kind,id,excluded,blocked,reason,w=win){const got=u.resourceAvailability(rows,w,id,kind,excluded,now);assert.deepEqual(got,{blocked,reason});assert.equal(u.conflicts(rows,w,id,kind,excluded,now),blocked);n++;}
for(const [kind,id] of [['vehicleId','v'],['driverId','d']]){
 check([running],kind,id,null,false,'Busy now — future reservation only');
 check([{...running,recurringScheduleId:'weekly'}],kind,id,null,false,'Busy now — future reservation only');
 check([{...running,status:'ASSIGNED'}],kind,id,null,false,'Busy now — future reservation only');
 check([{...running,status:'ASSIGNED',recurringScheduleId:'weekly'}],kind,id,null,false,'Busy now — future reservation only');
 check([reserved],kind,id,null,true,'Schedule conflict');
 check([reserved],kind,id,null,true,'Schedule conflict');
 check([current],kind,id,'b',false,'');
 check([current,running],kind,id,'b',false,'Busy now — future reservation only');
 check([{...running,status:'COMPLETED'}],kind,id,null,false,'');
 check([{...running,status:'CANCELLED'}],kind,id,null,false,'');
 check([{...reserved,returnAt:null}],kind,id,null,true,'Invalid resource schedule');
 check([],kind,id,null,true,'Invalid resource schedule',null);
 check([{...reserved,pickupAt:'2026-12-04T06:30:00',returnAt:win.pickupAt}],kind,id,null,false,'');
 check([running,{...reserved,id:'c',tripId:'c'}],kind,id,null,true,'Schedule conflict');
 check([running],kind,id,null,true,'Awaiting End Trip',{pickupAt:'2026-12-01T10:00:00',returnAt:'2026-12-01T11:00:00'});
 check([{...running,returnAt:'2026-12-01T12:00:00'}],kind,id,null,true,'Schedule conflict',{pickupAt:'2026-12-01T10:30:00',returnAt:'2026-12-01T11:30:00'});
}
const next=u.groupTrips([current])[0];
for(const prior of [running,{...running,status:'ASSIGNED'}]){
 assert.equal(u.resourceBlocksStart([prior,current],next,now),true);n++;
 assert.equal(u.resourceBlocksStart([{...prior,status:'COMPLETED'},current],next,now),false);n++;
 assert.equal(u.resourceBlocksStart([{...prior,vehicleId:'other',driverId:'other'},current],next,now),false);n++;
}
assert.equal(u.resourceBlocksStart([current],next,now),false);n++;
assert.equal(u.resourceBlocksStart([{...running,status:'ASSIGNED',pickupAt:'2026-12-02T09:00:00'},current],next,now),false);n++;
console.log(`${n}/${n} resource availability / start scenarios PASS`);

const rec={...current,recurringScheduleId:'s1'};
const recTrip=u.groupTrips([rec])[0];
const before={...running,status:'ASSIGNED',pickupAt:'2026-12-03T09:00:00',returnAt:'2026-12-03T10:00:00'};
assert.equal(u.resourceBlocksStart([rec,before],recTrip,now),true);
assert.equal(u.resourceBlocksStart([rec,{...before,status:'COMPLETED'}],recTrip,now),false);
