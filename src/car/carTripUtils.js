import { hasUnverifiedLocations } from './routeNotes.js';
import { companyInstant, dateKey, toLocalInput as companyLocalInput } from '../utils/date.js';
export const tripKey = b => b?.tripId || b?.id;
const normalize = s => typeof s === 'string' && s.trim() ? s.trim().toLowerCase() : null;
const locationId = s => typeof s === 'string' && s.trim() ? s.trim() : null;
const sameLocation = (aId,aName,bId,bName) => normalize(aName)!==null && normalize(aName)===normalize(bName)
  && (!locationId(aId)||!locationId(bId)||locationId(aId)===locationId(bId));
export const sameRoute = (a,b) => Boolean(a && b && sameLocation(a.pickupLocationId,a.pickupLocation,b.pickupLocationId,b.pickupLocation) && sameLocation(a.destinationId,a.destination,b.destinationId,b.destination));
export const sameTripRoute = rows => rows.every((a,i)=>rows.slice(i+1).every(b=>sameRoute(a,b)&&JSON.stringify(a.waypoints||[])===JSON.stringify(b.waypoints||[])));
const stopKey=s=>s.id?.trim()?'id:'+s.id.trim():'name:'+String(s.name||'').trim().toLowerCase();
const requestStops=b=>[{id:b.pickupLocationId,name:b.pickupLocation},...(b.waypoints||[]),{id:b.destinationId,name:b.destination}];
export function planRoute(rows){
  const nodes=new Map(),edges=new Map();
  for(const b of rows){const stops=requestStops(b);if(stops.some(s=>!s.name?.trim()))return null;for(const s of stops){const k=stopKey(s);if(!nodes.has(k)){nodes.set(k,{...s,key:k});edges.set(k,new Set());}}
    for(let i=1;i<stops.length;i++)edges.get(stopKey(stops[i-1])).add(stopKey(stops[i]));}
  const result=[];const left=new Set(nodes.keys());
  while(left.size){const key=[...left].find(k=>![...left].some(p=>edges.get(p).has(k)));if(!key)return null;result.push(nodes.get(key));left.delete(key);}
  return result;
}
export function validRouteOrder(rows,keys){const plan=planRoute(rows);if(!plan||keys.length!==plan.length||new Set(keys).size!==keys.length||!plan.every(s=>keys.includes(s.key)))return false;return rows.every(b=>{let last=-1;return requestStops(b).every(s=>{const next=keys.indexOf(stopKey(s));if(next<=last)return false;last=next;return true;});});}
// Display-only passenger movements for the proposed route. A waypoint does not
// end a booking; the request's passengers stay on board until its destination.
// Do not use these counts to relax the existing assignment capacity policy.
export function routePassengerPreview(rows, keys){
  if(!rows.length || !validRouteOrder(rows,keys))return null;
  const plan=planRoute(rows);
  const stops=new Map(plan.map(s=>[s.key,{...s,pickups:[],dropoffs:[]}]));
  for(const b of rows){
    const count=Number(b.passengers);
    if(!Number.isInteger(count)||count<1)return null;
    const names=(Array.isArray(b.passengerDetails)?b.passengerDetails:[]).map(p=>String(p?.fullName||'').trim()).filter(Boolean);
    const request=requestStops(b), party={id:b.id,requester:b.requesterName||b.requesterEmail||'—',count,names:names.length===count?names:[]};
    stops.get(stopKey(request[0])).pickups.push(party);
    stops.get(stopKey(request[request.length-1])).dropoffs.push(party);
  }
  let onboard=0,peak=0;
  const ordered=keys.map(key=>{
    const stop=stops.get(key);
    onboard-=stop.dropoffs.reduce((n,p)=>n+p.count,0);
    onboard+=stop.pickups.reduce((n,p)=>n+p.count,0);
    peak=Math.max(peak,onboard);
    return {...stop,onboard};
  });
  return {stops:ordered,total:passengerCount(rows),peak};
}
export const multiStopRequired = rows=>!sameTripRoute(rows)||rows.some(b=>b.waypoints?.length);
export const compatible = (a,b) => Boolean(a && b && (a.id===b.id || (sameRoute(a,b) && companyInstant(a.pickupAt)===companyInstant(b.pickupAt) && companyInstant(a.returnAt)===companyInstant(b.returnAt))));
export const passengerCount = rows => rows.reduce((n,b)=>n+Number(b.passengers||0),0);
export const tripWindow = members => {
  if(!members.length)return null;
  return {pickupAt:members.reduce((a,b)=>companyInstant(b.pickupAt)<companyInstant(a)?b.pickupAt:a,members[0].pickupAt),returnAt:members.reduce((a,b)=>companyInstant(b.returnAt)>companyInstant(a)?b.returnAt:a,members[0].returnAt)};
};
// A confirmed departure replaces the requested pickup for every newly assigned member.
// Keep the latest return for resource reservation; reject if any member returns before departure.
export const assignmentWindow = (members,departureAt,now=Date.now()) => {
  const start=departureAt?companyInstant(departureAt):NaN;
  if(!members.length || !Number.isFinite(start) || start<now-60000 || members.some(b=>!b.returnAt || !(companyInstant(b.returnAt)>start)))return null;
  return {pickupAt:departureAt,returnAt:tripWindow(members).returnAt};
};
// Default confirmed return follows the original overall trip duration, including overnight trips.
export const suggestedAssignmentReturn = (members,departureAt) => {
  const requested=tripWindow(members), start=companyInstant(departureAt || 'invalid');
  const duration=members.some(b=>waitingForReturn(b)) ? Math.max(3600000,...members.map(b=>companyInstant(b.returnAt)-companyInstant(b.pickupAt)).filter(Number.isFinite)) : requested ? companyInstant(requested.returnAt)-companyInstant(requested.pickupAt) : NaN;
  if(!Number.isFinite(start)||!Number.isFinite(duration)||duration<=0)return '';
  const end=new Date(start+duration);
  if(!Number.isFinite(+end))return '';
  return companyLocalInput(end);
};
export const confirmedScheduleErrors = (departureAt,returnAt,now=Date.now()) => {
  const start=companyInstant(departureAt||'invalid'), end=companyInstant(returnAt||'invalid');
  return {
    departure:!Number.isFinite(start)?'Enter a valid departure date and time.':start<now-60000?'Pickup cannot be in the past.':'',
    return:!Number.isFinite(end)?'Enter a valid return date and time.':Number.isFinite(start)&&end<=start?'Return time must be later than pickup time.':''
  };
};
export const confirmedAssignmentWindow = (members,departureAt,returnAt,now=Date.now()) => {
  const errors=confirmedScheduleErrors(departureAt,returnAt,now);
  return members.length&&!errors.departure&&!errors.return&&assignmentDayAllowed(members,departureAt)&&sharedGroupAllowed(members)&&preservesSharedWindow(members,departureAt,returnAt)?{pickupAt:departureAt,returnAt}:null;
};
export const groupTrips = rows => {
  const groups=new Map(); for(const b of rows){const key=tripKey(b);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(b);}
  return [...groups].map(([key,members])=>({key,members,anchor:members[0],total:passengerCount(members),window:tripWindow(members)}));
};
export const capacityError = (total,seats) => !Number.isSafeInteger(total)||total<0||!Number.isSafeInteger(Number(seats))||Number(seats)<1||total>Number(seats)?`Not enough seats. This trip requires ${total} seats, but the selected car has only ${seats} seats. Please select a larger car.`:'';
// Actual occupation continues until Admin closes the trip, even after planned return.
export const isRunning = trip => trip.members.some(b=>b.status==='IN_PROGRESS');
export const isOverdue = (trip,now=Date.now()) => isRunning(trip) && companyInstant(trip.window.returnAt)<now;
export const actualWindow = (trip,now=Date.now()) => {
  const starts=trip.members.filter(b=>b.startedAt).map(b=>b.startedAt).sort((a,b)=>companyInstant(a)-companyInstant(b));
  if(!starts.length && !isRunning(trip))return null;
  const ends=trip.members.filter(b=>b.completedAt).map(b=>b.completedAt).sort((a,b)=>companyInstant(b)-companyInstant(a));
  return {pickupAt:starts[0]||trip.window.pickupAt,returnAt:isRunning(trip)?new Date(now):ends[0]||null};
};
// Lock a running or due trip until it leaves the active state; planned return never unlocks it.
const activeResourceRows = rows => rows.filter(b=>['ASSIGNED','IN_PROGRESS'].includes(b.status));
const tripAwaitingEnd = (trip,now) => trip.members.some(b=>b.status==='IN_PROGRESS' ||
  (b.status==='ASSIGNED' && b.pickupAt && companyInstant(b.pickupAt)<=now));
export const resourceAwaitingEnd = (rows,id,kind,excludedTrip=null,now=Date.now()) => Boolean(id && groupTrips(activeResourceRows(rows)).some(t=>
  t.key!==excludedTrip && t.members.some(b=>b[kind]===id) && tripAwaitingEnd(t,now)));
// Do not start a later trip while another trip is running or an earlier reservation is due.
export const resourceBlocksStart = (rows,trip,now=Date.now()) => {
  const departure=companyInstant(trip.window.pickupAt),b=trip.anchor;
  if(departure>now&&trip.members.some(m=>m.parentRequestId)&&!trip.members.some(m=>m.continuationOfTripId)){
    const duration=companyInstant(trip.window.returnAt)-departure;
    const earlyWindow={pickupAt:new Date(now),returnAt:new Date(now+duration)};
    return ['vehicleId','driverId'].some(kind=>resourceAvailability(rows,earlyWindow,b[kind],kind,trip.key,now).blocked);
  }
  const earlyRecurring=departure>now&&trip.members.some(m=>m.recurringScheduleId!=null);
  return activeResourceRows(rows).some(o=>tripKey(o)!==trip.key && !(b.runningJoinKind&&b.continuationOfTripId===tripKey(o)&&b.vehicleId===o.vehicleId&&b.driverId===o.driverId) &&
    ((b.vehicleId&&o.vehicleId===b.vehicleId)||(b.driverId&&o.driverId===b.driverId)) &&
    (o.status==='IN_PROGRESS'||(o.status==='ASSIGNED'&&o.pickupAt&&companyInstant(o.pickupAt)<departure&&
      (companyInstant(o.pickupAt)<=now||(earlyRecurring&&(!o.returnAt||companyInstant(o.returnAt)>now))))));
};
// One availability decision for selection, display and validation. Future
// reservations may coexist with an unfinished trip, but they are never "Available now".
export const pendingReturnWindow = b => b?.status==='ASSIGNED'&&(b.dispatchApprovalPending===true||b.dispatchDraft===true)&&b.sameReturnResources===true&&b.confirmedReturnPickupAt&&b.confirmedReturnArrivalAt?{pickupAt:b.confirmedReturnPickupAt,returnAt:b.confirmedReturnArrivalAt}:null;
const validResourceWindow = window => Boolean(window?.pickupAt && window?.returnAt &&
  Number.isFinite(companyInstant(window.pickupAt)) && Number.isFinite(companyInstant(window.returnAt)) &&
  companyInstant(window.pickupAt)<companyInstant(window.returnAt));
export const resourceAvailability = (rows,window,id,kind,excludedTrip=null,now=Date.now()) => {
  if(!id || !validResourceWindow(window))return {blocked:true,reason:'Invalid resource schedule'};
  const matching=groupTrips(activeResourceRows(rows)).filter(t=>t.key!==excludedTrip&&t.members.some(b=>b[kind]===id));
  const unfinished=matching.some(t=>tripAwaitingEnd(t,now));
  const futureAllowed=companyInstant(window.pickupAt)>now;
  if(unfinished&&!futureAllowed)return {blocked:true,reason:'Awaiting End Trip'};
  if(matching.some(t=>!validResourceWindow(t.window)||t.members.some(b=>!validResourceWindow(b))))return {blocked:true,reason:'Invalid resource schedule'};
  if(matching.some(t=>companyInstant(t.window.pickupAt)<companyInstant(window.returnAt)&&companyInstant(window.pickupAt)<companyInstant(t.window.returnAt))||matching.some(t=>t.members.some(b=>b[kind]===id&&pendingReturnWindow(b)&&windowsOverlap(window,pendingReturnWindow(b)))))return {blocked:true,reason:'Schedule conflict'};
  return {blocked:false,reason:unfinished?'Busy now — future reservation only':''};
};
// Keep the existing public conflict helper semantics for callers without a selected resource.
export const conflicts = (rows,window,id,kind,excludedTrip=null,now=Date.now()) => Boolean(id&&resourceAvailability(rows,window,id,kind,excludedTrip,now).blocked);
export const resourceStatus = (resource,rows,kind,now=Date.now()) => {
  if(!resource.active)return 'Inactive';
  const trips=groupTrips(rows.filter(b=>['ASSIGNED','IN_PROGRESS'].includes(b.status)));
  const matching=trips.filter(t=>t.members.some(b=>b[kind]===resource.id));
  if(matching.some(isRunning))return 'On trip';
  if(matching.some(t=>tripAwaitingEnd(t,now)))return 'Reserved';
  return 'Available now';
};
export const validCompletion = (members,confirmed,manual,time,now=Date.now()) => Boolean(confirmed && members.length && members.every(b=>b.status==='IN_PROGRESS') && (!manual || (time && Number.isFinite(companyInstant(time)) && companyInstant(time)<=now && members.every(b=>!b.startedAt || companyInstant(time)>=companyInstant(b.startedAt)))));


export const hasScheduleProposal = b => Boolean(b?.proposedPickupAt || b?.proposedReturnAt);
export const proposalExpired = (b,now=Date.now()) => hasScheduleProposal(b) && (!b.responseDeadline || !(companyInstant(b.responseDeadline)>now) || !(companyInstant(b.proposedPickupAt)>now));
export const canAssign = (b,now=Date.now(),allowReschedule=false) => Boolean(b && !b.adminDeletedAt && ['APPROVED','PENDING_ASSIGNMENT'].includes(b.status) && !hasUnverifiedLocations(b) && !hasScheduleProposal(b) && (allowReschedule || companyInstant(b.returnAt)>now));
export const isReturnLeg = b => Boolean(b?.parentRequestId);
export const waitingForReturn = b => isReturnLeg(b) && !b.adminDeletedAt && ['APPROVED','PENDING_ASSIGNMENT'].includes(b.status) && !(b.advanceScheduledReturn===true && b.requestedPickupAt && b.requestedReturnAt);
export const journeyKey = b => b.parentRequestId || b.id;
export const journeyTypeLabel = b => isReturnLeg(b)||b?.roundTrip===true?'Round Trip':b?.roundTrip===false?'One Way':'Legacy trip';
export const journeyLegLabel = b => isReturnLeg(b)?'Return leg':b.roundTrip===true?'Outbound leg':b.roundTrip===false?'One Way':'Legacy trip';
export const showPickup = b => waitingForReturn(b)?(b.requestedPickupAt || b.preferredReturnAt):b.pickupAt;
export function pickupSortTime(booking) {
  const time = companyInstant(displayPickup(booking));
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY;
}

export const displayPickup = b => (!b.dispatchDraft&&!b.dispatchApprovalPending&&b.plannedStops?.find(s=>s.key===stopKey({id:b.pickupLocationId,name:b.pickupLocation}))?.departureAt)||showPickup(b);
export const displayArrival = b => (!b.dispatchDraft&&!b.dispatchApprovalPending&&b.plannedStops?.find(s=>s.key===stopKey({id:b.destinationId,name:b.destination}))?.arrivalAt)||showArrival(b);
export const showArrival = b => waitingForReturn(b)|| (b.roundTrip!=null&&!b.assignedAt&&!['ASSIGNED','IN_PROGRESS','COMPLETED'].includes(b.status)&&!(b.advanceScheduledReturn===true&&b.requestedReturnAt))?null:b.returnAt;
export const completedJourneys = rows => new Set(rows.filter(b=>b.selfReturnAt || (b.status==='COMPLETED' && (isReturnLeg(b)||b.roundTrip!==true))).map(journeyKey)).size;
export const dispatchDisplayStatus = (b,internal=false) => b?.dispatchDraft===true && (b.status==='ASSIGNED'||b.status==='APPROVED') ? (internal?'DISPATCH_DRAFT':'APPROVED') : b?.status==='ASSIGNED'&&b.dispatchApprovalPending===true ? 'PENDING_DISPATCH_APPROVAL' : b?.status;
export const requestDisplayStatus = (b,now=Date.now(),internal=false) => dispatchDisplayStatus(b,internal)!==b?.status ? dispatchDisplayStatus(b,internal) : b?.selfReturnAt ? 'SELF_RETURN' : waitingForReturn(b) ? 'WAITING_FOR_RETURN' : b?.roundTrip===true&&!isReturnLeg(b)&&b.status==='COMPLETED' ? 'OUTBOUND_COMPLETED' : b?.adminDeletedAt ? 'ADMIN_DELETED' : b?.status==='PENDING_ASSIGNMENT' && hasScheduleProposal(b) ? (proposalExpired(b,now)?'PROPOSAL_EXPIRED':'AWAITING_USER_CONFIRMATION') : b?.status;

// Calendar day for dispatch: confirmed legs use the actual assigned day; flexible returns have no fixed day.
export const requestedDay = b => dateKey(b?.requestedPickupAt || b?.pickupAt);
const dayOf = value => dateKey(value)||null;
export const groupingDay = b => ['ASSIGNED','IN_PROGRESS','COMPLETED'].includes(b.status) ? dayOf(b.pickupAt) : isReturnLeg(b) ? (waitingForReturn(b)?null:dayOf(showPickup(b))) : dayOf(b.requestedPickupAt || b.pickupAt);
export const sameGroupingDay = rows => {const days=rows.map(groupingDay).filter(Boolean);return rows.every(b=>groupingDay(b)||waitingForReturn(b)) && new Set(days).size<=1;};
const afterArrival = (b,departureAt) => !isReturnLeg(b)||!b.waitingSince||companyInstant(departureAt)>=companyInstant(b.waitingSince);
export const assignmentDayAllowed = (members,departureAt) => Boolean(dayOf(departureAt) && sameGroupingDay(members) && members.every(b=>afterArrival(b,departureAt) && (!groupingDay(b)||((members.every(m=>!isReturnLeg(m)))||groupingDay(b)===dayOf(departureAt)))));
export const joinDayAllowed = (members,target,departureAt) => Boolean(target && dayOf(departureAt) && dayOf(departureAt)===dayOf(target.window.pickupAt) && (!target.members.some(fixedRecurringWindow)||sameTripRoute([...target.members,...members])) && sameGroupingRoute([...target.members,...members]) && [...target.members,...members].every(b=>afterArrival(b,departureAt) && (!groupingDay(b)||groupingDay(b)===dayOf(departureAt))));
export const defaultJoinArrival = target => target?.window?.returnAt || '';
export const allowsSharedTrip = b => !b?.recurringScheduleId || b.allowSharedTrip === true;
export const fixedRecurringWindow = b => Boolean(b?.recurringScheduleId && (!isReturnLeg(b)||b.status==='ASSIGNED'||(b.requestedPickupAt&&b.requestedReturnAt)));
const sameWindow = (a,b) => Boolean(a?.pickupAt&&a?.returnAt&&b?.pickupAt&&b?.returnAt&&companyInstant(a.pickupAt)===companyInstant(b.pickupAt)&&companyInstant(a.returnAt)===companyInstant(b.returnAt));
export const sharedGroupAllowed = rows => rows.length<=1 || rows.every(allowsSharedTrip);
export const protectedGroupWindow = rows => rows.length>1 ? rows.find(fixedRecurringWindow) : undefined;
export const preservesSharedWindow = (rows,pickupAt,returnAt) => rows.length<=1 || rows.filter(fixedRecurringWindow).every(b=>sameWindow(b,{pickupAt,returnAt}));
const compatibleRecurringWindows = rows => {const fixed=rows.filter(fixedRecurringWindow);return fixed.every(b=>sameWindow(b,fixed[0]));};
// Keep the candidate check consistent with the server's traveller identity policy.
const identityText = value => typeof value==='string' ? value.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase() : '';
const traveller = (row,legacyOwner='') => ({id:identityText(row.employeeId),email:identityText(row.email),name:identityText(row.fullName),department:identityText(row.department),legacyOwner:identityText(legacyOwner)});
const travellers = b => b.passengerDetails?.length ? b.passengerDetails.filter(Boolean).map(p=>traveller(p)) : [traveller({fullName:b.requesterName,email:b.requesterEmail,department:b.department},b.requesterId)];
const both = (a,b) => Boolean(a&&b);
const equalIdentity = (a,b) => both(a,b)&&a===b;
const sameTraveller = (a,b) => {
  if(both(a.legacyOwner,b.legacyOwner))return equalIdentity(a.legacyOwner,b.legacyOwner);
  if(equalIdentity(a.id,b.id)||equalIdentity(a.email,b.email))return true;
  if(both(a.id,b.id)||both(a.email,b.email))return false;
  return equalIdentity(a.name,b.name)&&(!both(a.department,b.department)||equalIdentity(a.department,b.department));
};
export const duplicatePassengers = rows => {const all=rows.flatMap(travellers);return all.some((p,i)=>all.slice(0,i).some(q=>sameTraveller(p,q)));};
export const passengerLegWindow = (b,window,stops=b.plannedStops) => ({
  pickupAt:stops?.find(s=>s.key===stopKey({id:b.pickupLocationId,name:b.pickupLocation}))?.departureAt||window?.pickupAt,
  returnAt:stops?.find(s=>s.key===stopKey({id:b.destinationId,name:b.destination}))?.arrivalAt||window?.returnAt
});
const windowsOverlap = (a,b) => companyInstant(a.pickupAt)<companyInstant(a.returnAt)&&companyInstant(b.pickupAt)<companyInstant(b.returnAt)&&companyInstant(a.pickupAt)<companyInstant(b.returnAt)&&companyInstant(b.pickupAt)<companyInstant(a.returnAt);
export const passengerScheduleConflict = (members,window,active,plannedStops=null) => {
  if(!window)return false;
  const ids=new Set(members.map(b=>b.id));
  return duplicatePassengers(members)||members.some(m=>{
    const leg=passengerLegWindow(m,window,plannedStops),people=travellers(m);
    // Unassigned requests contain preferences, not actual passenger reservations.
    return active.some(b=>!ids.has(b.id)&&['ASSIGNED','IN_PROGRESS'].includes(b.status)&&(windowsOverlap(leg,passengerLegWindow(b,b))||Boolean(pendingReturnWindow(b)&&windowsOverlap(leg,pendingReturnWindow(b))))&&travellers(b).some(q=>people.some(p=>sameTraveller(p,q))));
  });
};
export const sameGroupingRoute = rows => Boolean(planRoute(rows)) && sameGroupingDay(rows) && sharedGroupAllowed(rows) && compatibleRecurringWindows(rows);
export const groupPeers = (booking,ready) => ready.filter(b=>b.id!==booking.id && sameGroupingRoute([booking,b]));
// Predict the review outcome for the dispatcher; backend is authoritative.
export const canReuseJoinApproval = (members,target,pickupAt,returnAt,selectedKeys) => {
  if(!members.length||!target?.members?.length||members.some(b=>(b.specialRequest===true||b.operationalDispatchRequest===true)&&b.dispatchEverApproved!==true))return false;
  if(!target.members.every(b=>b.status==='ASSIGNED'&&!b.dispatchApprovalPending&&!b.dispatchDraft&&!b.startedAt&&!b.adminDeletedAt&&b.dispatchEverApproved===true&&b.dispatchReviewedAt&&String(b.dispatchReviewedById||'').trim()&&sameWindow(b,{pickupAt,returnAt})))return false;
  const combined=[...target.members,...members];
  const oldKeys=(target.anchor.tripRoute||requestStops(target.anchor)).map(stopKey);
  const keys=selectedKeys||oldKeys;
  return validRouteOrder(combined,keys)&&keys.length===oldKeys.length&&keys.every((key,i)=>key===oldKeys[i]);
};
export const joinWindow = (members,target,departureAt,returnAt,now=Date.now()) => {
  if(!members.length||!target||!target.members.every(b=>b.status==='ASSIGNED'&&!b.startedAt&&!b.continuationOfTripId&&(!b.dispatchApprovalPending||b.dispatchDraft===true))||!joinDayAllowed(members,target,departureAt))return null;
  const start=companyInstant(departureAt||'invalid'),end=companyInstant(returnAt||'invalid');
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end<=now)return null;
  const combined=[...target.members,...members];
  if(!preservesSharedWindow(combined,departureAt,returnAt))return null;
  if(combined.some(fixedRecurringWindow)&&!sameWindow(target.window,{pickupAt:departureAt,returnAt}))return null;
  if(start!==companyInstant(target.window.pickupAt)&&start<now-60000)return null;
  return {pickupAt:departureAt,returnAt};
};
// Moving a trip is atomic at the dispatch level: select every unstarted member.
export const joinSourceAllowed = (incoming,active) => {
  if(!incoming.length||incoming.some(b=>b.continuationOfTripId||b.dispatchApprovalPending&&b.dispatchDraft!==true))return false;
  if(!incoming.some(b=>b.status==='ASSIGNED'))return incoming.every(b=>canAssign(b,Date.now(),true));
  const key=tripKey(incoming[0]), ids=new Set(incoming.map(b=>b.id));
  const source=active.filter(b=>tripKey(b)===key);
  return source.length===ids.size&&incoming.every(b=>b.status==='ASSIGNED'&&!b.startedAt&&tripKey(b)===key&&!hasScheduleProposal(b))&&source.every(b=>ids.has(b.id)&&b.status==='ASSIGNED'&&!b.startedAt&&b.vehicleId===incoming[0].vehicleId&&b.driverId===incoming[0].driverId);
};
export const matchingTrips = (incoming,trips,vehicles,drivers,active,now=Date.now()) => {
  if(!joinSourceAllowed(incoming,active)||!sameGroupingRoute(incoming))return [];
  const ids=new Set(incoming.map(b=>b.id));
  const remaining=active.filter(b=>!ids.has(b.id));
  return trips.filter(t=>!t.members.some(b=>ids.has(b.id))&&Boolean(planRoute([...t.members,...incoming]))&&joinWindow(incoming,t,t.window.pickupAt,t.window.returnAt,now))
    .map(t=>{const v=vehicles.find(v=>v.id===t.anchor.vehicleId),d=drivers.find(d=>d.id===t.anchor.driverId);
      const total=t.total+passengerCount(incoming),window={pickupAt:t.window.pickupAt,returnAt:defaultJoinArrival(t)};
      const futureReservation=companyInstant(window.pickupAt)>now;
      const locked=!futureReservation&&(resourceAwaitingEnd(remaining,t.anchor.vehicleId,'vehicleId',t.key,now)||resourceAwaitingEnd(remaining,t.anchor.driverId,'driverId',t.key,now));
      const consistent=t.members.every(b=>b.vehicleId===t.anchor.vehicleId&&b.driverId===t.anchor.driverId);
      const fits=Boolean(v?.active&&d?.active&&consistent&&!locked&&!capacityError(total,v.seats));
      const resourceChecks=[resourceAvailability(remaining,window,t.anchor.vehicleId,'vehicleId',t.key,now),resourceAvailability(remaining,window,t.anchor.driverId,'driverId',t.key,now)];
      const scheduleConflict=resourceChecks.some(check=>check.blocked);
      const combined=[...t.members,...incoming];
      const passengerConflict=multiStopRequired(combined)?duplicatePassengers(combined):passengerScheduleConflict(combined,window,active);
      const resourceBlockReason=resourceChecks.find(check=>check.blocked)?.reason;
      const awaitingEnd=resourceAwaitingEnd(remaining,t.anchor.vehicleId,'vehicleId',t.key,now)||resourceAwaitingEnd(remaining,t.anchor.driverId,'driverId',t.key,now);
      return {trip:t,vehicle:v,total,fits:fits&&!scheduleConflict&&!passengerConflict,scheduleConflict,passengerConflict,awaitingEnd,resourceBlockReason};})
    .sort((a,b)=>Number(b.fits)-Number(a.fits)||Number(a.scheduleConflict)-Number(b.scheduleConflict)||Math.abs(companyInstant(a.trip.window.pickupAt)-companyInstant(incoming[0].pickupAt))-Math.abs(companyInstant(b.trip.window.pickupAt)-companyInstant(incoming[0].pickupAt)));
};

// The explicit confirmation belongs to this exact scheduled trip and passenger selection.
export const recurringJoinConfirmationKey = (incoming,target) => {
  if(!incoming.length||!target?.members?.some(b=>b.recurringScheduleId))return '';
  return JSON.stringify([target.key,target.window.pickupAt,target.window.returnAt,target.anchor.vehicleId,target.anchor.driverId,incoming.map(b=>[b.id,b.passengers,b.pickupAt,b.returnAt]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
};

// The same time acceptance is required for ordinary and recurring targets.
export const joinConfirmationKey = (incoming,target) => {
  if(!incoming.length||!target?.members?.length)return '';
  return JSON.stringify([target.key,target.window.pickupAt,target.window.returnAt,target.anchor.vehicleId,target.anchor.driverId,target.members.map(b=>[b.id,b.passengers,b.status,b.version]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),incoming.map(b=>[b.id,b.passengers,b.pickupAt,b.returnAt,b.status,b.tripId,b.vehicleId,b.driverId,b.version]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
};

// Running passengers have independent lifecycle records. Location order is a corridor, not GPS.
export function runningJoinKind(request,trip,locations=[]){
  const parent=(trip.anchor.tripRoute?.length?trip.anchor.tripRoute:requestStops(trip.anchor)).map(stopKey),child=requestStops(request).map(stopKey);
  if(parent.length<2||child.length<2||new Set(parent).size!==parent.length||new Set(child).size!==child.length)return null;
  const ranks=new Map(locations.filter(l=>l.active&&Number.isInteger(l.sortOrder)&&l.sortOrder>=1&&l.sortOrder<=999999).map(l=>['id:'+l.id,l.sortOrder]));
  const union=[...new Set([...parent,...child])], values=union.map(k=>ranks.get(k));
  const endpoint=parent.at(-1)===child[0];
  if(values.some(v=>v==null)||new Set(values).size!==values.length)return endpoint&&child.slice(1).every(k=>!parent.includes(k))?'ONWARD':null;
  const dir=keys=>{const d=Math.sign(ranks.get(keys[1])-ranks.get(keys[0]));return d&&keys.slice(1).every((k,i)=>Math.sign(ranks.get(k)-ranks.get(keys[i]))===d)?d:0;};
  const d=dir(parent), c=dir(child);if(!d||!c)return null;if(endpoint)return 'ONWARD';if(d!==c)return null;
  const start=ranks.get(parent[0])*d,last=ranks.get(parent.at(-1))*d,pickup=ranks.get(child[0])*d,end=ranks.get(child.at(-1))*d;
  return pickup>=start&&pickup<last?(end>last?'EXTENSION':'OVERLAP'):null;
}
export const continuationCandidates = (request,trips,active,locations=[]) => {
  if(!request||!canAssign(request,Date.now(),true)||request.startedAt||request.adminDeletedAt||request.recurringScheduleId||request.parentRequestId||request.roundTrip===true)return [];
  return trips.filter(t=>{
    if(!t.members.every(m=>m.status==='IN_PROGRESS'&&m.startedAt&&!m.dispatchDraft&&!m.dispatchApprovalPending&&!m.adminDeletedAt&&!m.runningJoinKind&&!m.recurringScheduleId&&!m.parentRequestId&&m.roundTrip!==true&&m.vehicleId===t.anchor.vehicleId&&m.driverId===t.anchor.driverId)||!t.anchor.vehicleId||!t.anchor.driverId||active.some(m=>m.continuationOfTripId===t.key))return false;
    const kind=runningJoinKind(request,t,locations);
    return Boolean(kind&&(kind==='ONWARD'||(requestedDay(request)===dateKey(t.window.pickupAt)&&companyInstant(t.window.returnAt)>Date.now())));
  }).map(t=>({...t,runningJoinKind:runningJoinKind(request,t,locations)}));
};
export const continuationWindowValid = (request,trip,pickup,end,now=Date.now()) => {
  if(!request||!trip||!pickup||!end)return false;
  const p=companyInstant(pickup),e=companyInstant(end),a=companyInstant(trip.window.pickupAt),b=companyInstant(trip.window.returnAt),kind=trip.runningJoinKind||'ONWARD';
  return p>now&&e>p&&dateKey(pickup)===requestedDay(request)&&(kind==='ONWARD'?p>=b:p>=a&&p<b&&dateKey(pickup)===dateKey(trip.window.pickupAt)&&(kind==='EXTENSION'?e>b:e<=b));
};
