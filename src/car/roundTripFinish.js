import { companyInstant } from '../utils/date.js';
import { completionError, completionPayload } from './endTripForm.js';
import { sameTripRoute, tripKey } from './carTripUtils.js';

export const outboundRound = m => m.roundTrip === true && !m.parentRequestId;
export function returnReview(members,rows=[]){
  const legs=rows.filter(r=>members.some(m=>m.id===r.parentRequestId));
  const assigned=legs.filter(l=>l.status==='ASSIGNED');
  const crew=assigned[0]||members[0];
  const different=assigned.some(l=>l.vehicleId!==members[0].vehicleId||l.driverId!==members[0].driverId);
  const versions=Object.fromEntries(legs.map(l=>[l.id,l.version??null]));
  const token=JSON.stringify([versions,crew?.vehicleId,crew?.driverId]);
  const plan=members.filter(outboundRound).map(m=>{
    const leg=assigned.find(l=>l.parentRequestId===m.id);
    return leg?{...m,confirmedReturnPickupAt:leg.pickupAt}:m;
  });
  return {crew,different,versions,token,plan,legs};
}

export function closeBlock(members,rows=[],review=returnReview(members,rows)){
  if(!members.length||members.some(m=>m.status!=='IN_PROGRESS'||m.dispatchDraft||m.dispatchApprovalPending))return 'separate';
  if(members.some(m=>!outboundRound(m)))return 'mixed';
  if(members.some(m=>m.recurringScheduleId))return 'recurring';
  if(members.some(m=>m.continuationOfTripId||m.waypoints?.length)||!sameTripRoute(members))return 'route';
  const {crew,plan,legs}=review;
  const key='return-trip-'+tripKey(members[0]);
  const days=dates=>new Set(dates.filter(Boolean).map(d=>d.slice(0,10))).size;
  if(days(members.map(m=>m.preferredReturnAt))>1||days(plan.map(m=>m.confirmedReturnPickupAt||m.preferredReturnAt))>1)return 'dates';
  if(rows.some(r=>tripKey(r)===key&&!legs.includes(r)))return 'separate';
  for(const m of members){
    const matches=legs.filter(l=>l.parentRequestId===m.id);
    const leg=matches[0],assigned=leg?.status==='ASSIGNED';
    if(matches.length>1||leg&&(leg.dispatchDraft||leg.dispatchApprovalPending||leg.startedAt||leg.adminDeletedAt||
        leg.continuationOfTripId||leg.recurringScheduleId||leg.waypoints?.length||leg.proposedPickupAt||leg.proposedReturnAt||
        (!assigned&&!['APPROVED','PENDING_ASSIGNMENT'].includes(leg.status))||
        ((assigned||leg.tripId)&&leg.tripId!==key)||(assigned&&(!leg.vehicleId||!leg.driverId))))return 'separate';
    const actual=assigned?leg:m;
    if(actual.vehicleId!==crew.vehicleId||actual.driverId!==crew.driverId)return 'separate';
  }
  return '';
}

// Eligibility without an additional crew confirmation.
export function canCloseTogether(members,rows=[]){
  const review=returnReview(members,rows);
  return !closeBlock(members,rows,review)&&!review.different;
}

export function roundTripError(members, arrival, departure, end, now = Date.now()) {
  if (!arrival || !departure) return 'missing';
  const a = companyInstant(arrival), d = companyInstant(departure);
  if (completionError(members,arrival,now) || completionError(members,departure,now)
    || members.some(m => companyInstant(m.startedAt) >= a)
    || a > d || d >= (end ? companyInstant(end) : now)) return 'order';
  if (members.some(m => {
    const planned = m.confirmedReturnPickupAt || m.preferredReturnAt;
    return planned && planned.slice(0,10) !== departure.slice(0,10);
  })) return 'date';
  return '';
}

export function roundTripPayload(members, arrival, departure, end, note) {
  return {...completionPayload(end,note),
    outboundArrivalAt:completionPayload(arrival,'').completedAt,
    returnDepartureAt:completionPayload(departure,'').completedAt,
    versions:Object.fromEntries(members.map(m => [m.id,m.version ?? null]))};
}

// Actual driver times are independent of the planned schedule and system start.
export function fourTimeError(plan,start,arrival,departure,end,now=Date.now()){
  if(!start||!arrival||!departure)return 'missing';
  const times=[start,arrival,departure,...(end?[end]:[])];
  if(times.some(t=>completionError([{status:'IN_PROGRESS'}],t,now)))return 'order';
  const [s,a,d,e=now]=times.map(t=>companyInstant(t));
  if(s>=a||a>d||d>=e)return 'order';
  return plan.some(m=>{
    const planned=m.confirmedReturnPickupAt||m.preferredReturnAt;
    return planned&&planned.slice(0,10)!==departure.slice(0,10);
  })?'date':'';
}
