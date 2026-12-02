// Run with node frontend/src/car/tests/sharedTripPolicy.test.mjs (no dependencies).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../carTripUtils.js',import.meta.url),'utf8');
const u=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const now=+new Date('2026-12-01T08:00:00');
const common={pickupLocation:'Office',destination:'HCM',pickupAt:'2026-12-07T07:30:00',returnAt:'2026-12-07T11:00:00',passengers:1};
const a={...common,id:'a',recurringScheduleId:'s',allowSharedTrip:true,status:'ASSIGNED',vehicleId:'v',driverId:'d'};
const b={...common,id:'b',status:'APPROVED',passengers:2,pickupAt:'2026-12-07T08:00:00'};
const v=[{id:'v',active:true,seats:7}],d=[{id:'d',active:true}];
const matches=(incoming,rows,vehicles=v)=>u.matchingTrips(incoming,u.groupTrips(rows),vehicles,d,rows,now).filter(c=>c.fits);
const [target]=u.groupTrips([a]);
assert.equal(matches([b],[a]).length,1); // reviewed time difference is permitted
assert.equal(matches([b],[{...a,allowSharedTrip:false}]).length,0);
assert.equal(matches([{...b,recurringScheduleId:'s2',allowSharedTrip:false}],[a]).length,0);
assert.equal(matches([b],[a],[{...v[0],seats:2}]).length,0);
assert.equal(matches([b],[{...a,status:'IN_PROGRESS'}]).length,0);
assert.equal(matches([{...b,destination:'Other'}],[a]).length,0);
assert.equal(matches([{...b,pickupAt:'2026-12-08T07:30:00'}],[a]).length,0);
assert.equal(u.joinWindow([b],target,a.pickupAt,a.returnAt,now).pickupAt,a.pickupAt);
assert.equal(u.joinWindow([b],target,a.pickupAt,'2026-12-07T12:00:00',now),null);
assert.equal(u.joinWindow([b],target,b.pickupAt,a.returnAt,now),null);
const pending={...a,status:'APPROVED'};
assert.equal(u.sameGroupingRoute([pending,b]),true);
assert.equal(u.sameGroupingRoute([{...pending,allowSharedTrip:false},b]),false);
assert.equal(u.sameGroupingRoute([{...pending,allowSharedTrip:false}]),true);
assert.equal(u.protectedGroupWindow([b,pending]).id,'a');
assert.equal(u.confirmedAssignmentWindow([b,pending],b.pickupAt,a.returnAt,now),null);
assert.ok(u.confirmedAssignmentWindow([b,pending],a.pickupAt,a.returnAt,now));
assert.equal(matches([{...b,recurringScheduleId:'s2',allowSharedTrip:true}],[a]).length,0);
assert.equal(matches([b],[a,{...a,id:'other',recurringScheduleId:null,status:'IN_PROGRESS',pickupAt:'2026-12-01T07:00:00',returnAt:'2026-12-01T07:30:00'}]).length,1); // future recurring reservation can coexist with an earlier running trip
assert.equal(matches([b],[{...a,recurringScheduleId:null}]).length,1);
// Seat totals include all existing bookings and all selected incoming requests.
const c={...b,id:'c',passengers:1};
const tripRows=[{...a,tripId:'t'},{...a,id:'a2',recurringScheduleId:null,tripId:'t',passengers:1}];
assert.equal(matches([b,c],tripRows,[{...v[0],seats:5}])[0].total,5);
assert.equal(matches([b,c],tripRows,[{...v[0],seats:4}]).length,0);
assert.equal(matches([b,c],tripRows,[{...v[0],seats:5}]).length,1);
assert.equal(matches([b],tripRows,[{...v[0],seats:undefined}]).length,0);
assert.equal(matches([b],[a,{...a,id:'overlap',recurringScheduleId:null,status:'IN_PROGRESS',pickupAt:'2026-12-07T08:00:00',returnAt:'2026-12-07T10:00:00'}]).length,0);
assert.equal(matches([{...b,pickupLocation:'HCM',destination:'Office'}],[a]).length,0);
const key=u.recurringJoinConfirmationKey([b],target);
assert.ok(key);
assert.notEqual(key,u.recurringJoinConfirmationKey([b,c],target));
assert.notEqual(key,u.recurringJoinConfirmationKey([{...b,pickupAt:'2026-12-07T09:00:00'}],target));
assert.notEqual(key,u.recurringJoinConfirmationKey([b],{...target,window:{...target.window,pickupAt:'2026-12-07T08:00:00'}}));
assert.notEqual(key,u.recurringJoinConfirmationKey([b],{...target,anchor:{...target.anchor,driverId:'other'}}));
assert.equal(u.recurringJoinConfirmationKey([b],{...target,members:[{...a,recurringScheduleId:null}]}),'');
assert.equal(u.recurringJoinConfirmationKey([b,c],target),u.recurringJoinConfirmationKey([c,b],target));
assert.equal(u.joinWindow([b],target,a.pickupAt,a.returnAt,+new Date(a.returnAt)),null);
console.log('Frontend shared-trip policy assertions passed');

// All assigned targets use the same explicit confirmation, including ordinary trips.
const ordinary={...a,recurringScheduleId:null,tripId:'target'};
const sourceTrip={...b,id:'sourceTrip',status:'ASSIGNED',tripId:'sourceTrip-trip',vehicleId:'old-v',driverId:'old-d'};
const source2={...sourceTrip,id:'source2',passengers:1};
const ordinaryTrip=u.groupTrips([ordinary])[0];
assert.ok(u.joinConfirmationKey([b],ordinaryTrip));
assert.notEqual(u.joinConfirmationKey([b],ordinaryTrip),u.joinConfirmationKey([c],ordinaryTrip));
assert.notEqual(u.joinConfirmationKey([b],ordinaryTrip),u.joinConfirmationKey([b],{...ordinaryTrip,members:[ordinary,{...ordinary,id:'extra'}]}));
assert.equal(matches([sourceTrip],[ordinary,sourceTrip]).length,1);
assert.equal(matches([sourceTrip],[ordinary,sourceTrip])[0].total,3);
assert.equal(matches([sourceTrip],[ordinary,sourceTrip,source2]).length,0); // cannot move partial sourceTrip
assert.equal(matches([sourceTrip,source2],[ordinary,sourceTrip,source2])[0].total,4);
assert.equal(matches([sourceTrip,source2],[ordinary,sourceTrip,source2],[{...v[0],seats:3}]).length,0);
assert.equal(matches([sourceTrip],[sourceTrip]).length,0); // no self-join
assert.equal(matches([{...sourceTrip,startedAt:sourceTrip.pickupAt}],[ordinary,{...sourceTrip,startedAt:sourceTrip.pickupAt}]).length,0);
assert.equal(matches([sourceTrip],[ordinary,sourceTrip,{...source2,status:'IN_PROGRESS'}]).length,0);
assert.equal(matches([sourceTrip],[{...ordinary,returnAt:'2026-12-01T07:00:00'},sourceTrip]).length,0);
// An old sourceTrip reservation is released by the merge; unrelated reservations still block.
const sharedResourceSource={...sourceTrip,vehicleId:'v',driverId:'d'};
assert.equal(matches([sharedResourceSource],[ordinary,sharedResourceSource]).length,1);
assert.equal(matches([sharedResourceSource],[ordinary,sharedResourceSource,{...ordinary,id:'third',tripId:'third'}]).length,0);
console.log('Ordinary-target / assigned-source merge assertions passed (14)');

const busyPrior={...ordinary,id:'busy-prior',tripId:'busy-prior',status:'IN_PROGRESS',pickupAt:'2026-12-01T07:00:00',returnAt:'2026-12-01T07:30:00'};
const busyCandidate=matches([b],[ordinary,busyPrior]);assert.equal(busyCandidate.length,1);assert.equal(busyCandidate[0].awaitingEnd,true);
assert.equal(matches([b],[ordinary,{...busyPrior,returnAt:'2026-12-07T09:00:00'}]).length,0);
console.log('PASS: future ordinary trip merge with busy resource; overlapping reservation blocked');
