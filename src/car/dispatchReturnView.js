import {companyInstant} from '../utils/date.js';

import {canAssign,isReturnLeg} from './carTripUtils.js';

// A fixed pickup changes scheduling constraints, not the return queue.
export function dispatchQueues(rows,now=Date.now()){
  const allPending=rows.filter(b=>canAssign(b,now,true));
  return {allPending,waiting:allPending.filter(isReturnLeg),outbound:allPending.filter(b=>!isReturnLeg(b))};
}

// Completed parents are absent from /admin/dispatch. waitingSince is set by
// ensureReturnLeg when the driver reports arrival, never by the planned clock.
export function returnPhase(leg, byId, now = Date.now()) {
  if (!leg?.parentRequestId || leg.status !== 'ASSIGNED' || leg.startedAt) return null;
  const parent = byId.get(leg.parentRequestId);
  if (parent?.status === 'IN_PROGRESS') return 'outboundRunning';
  if (parent && ['ASSIGNED','APPROVED','PENDING_ASSIGNMENT'].includes(parent.status)) return 'outboundPending';
  if (!leg.advanceScheduledReturn && !leg.waitingSince) return null;
  const arrived = companyInstant(leg.waitingSince);
  const pickup = companyInstant(leg.pickupAt);
  if (!leg.waitingSince || !Number.isFinite(arrived) || !Number.isFinite(pickup) ||
      arrived > now || arrived > pickup) return 'checkSchedule';
  return pickup > now ? 'beforePickup' : 'due';
}

export function dispatchReturnView(rows, groups, now = Date.now()) {
  const byId = new Map(rows.map(r=>[r.id,r]));
  const byParent = new Map();
  const phases = new Map();
  for (const row of rows) {
    if (!row.parentRequestId || row.adminDeletedAt) continue;
    if (row.status === 'ASSIGNED' && !row.startedAt) byParent.set(row.parentRequestId,row);
    phases.set(row.id,returnPhase(row,byId,now));
  }
  // Never split the membership of a shared trip or hide a pending review.
  // Resource and schedule checks must still receive every original row.
  const visible = groups.filter(g=>!g.members.every(m=>
    !m.dispatchDraft && !m.dispatchApprovalPending &&
    ['outboundPending','outboundRunning'].includes(phases.get(m.id)) &&
    ['ASSIGNED','IN_PROGRESS'].includes(byId.get(m.parentRequestId)?.status)
  ));
  return {visible, byParent, phases};
}

export function groupReturnPhase(members, phases) {
  const states = new Set(members.map(m=>phases.get(m.id)));
  return ['checkSchedule','outboundPending','outboundRunning','beforePickup','due'].find(s=>states.has(s));
}

export function canOfferEarlyReturn(trip, phase, now=Date.now()){
  return phase==='beforePickup' && companyInstant(trip.window.pickupAt)>now &&
    trip.members.some(m=>m.parentRequestId) && trip.members.every(m=>
      m.status==='ASSIGNED'&&!m.startedAt&&!m.dispatchApprovalPending&&!m.dispatchDraft&&
      !m.continuationOfTripId&&(!m.recurringScheduleId||m.parentRequestId)&&
      (!m.parentRequestId||(m.waitingSince&&companyInstant(m.waitingSince)<=now)));
}

export function earlyReturnPayload(trip){
  return {earlyReturnConfirmed:true,versions:Object.fromEntries(trip.members.map(m=>[m.id,m.version??null]))};
}
