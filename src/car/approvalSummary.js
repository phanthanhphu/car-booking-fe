import { showPickup, showArrival, isReturnLeg, allowsSharedTrip, waitingForReturn } from './carTripUtils.js';

// A legacy request has no explicit trip type. Do not infer a round trip from returnAt:
// that field is the end of the current leg, not the departure of the return leg.
export const approvalTripType = b => b?.roundTrip === true || isReturnLeg(b) ? 'Round Trip' : b?.roundTrip === false ? 'One Way' : 'Legacy trip';
export const needsReturnLookup = b => Boolean(b?.id && b.roundTrip === true && !isReturnLeg(b) && (b.status === 'COMPLETED' || b.recurringScheduleId));
const arrival = b => showArrival(b) || b.requestedReturnAt || null;
export function approvalSummary(b, linkedReturn = null) {
  const returning = isReturnLeg(b);
  const round = b.roundTrip === true;
  // A linked return is optional and must belong to this exact request.
  const child = linkedReturn?.parentRequestId === b.id ? linkedReturn : null;
  const leg = (source, title) => ({ title, from: source.pickupLocation, to: source.destination,
    pickup: showPickup(source), arrival: arrival(source), selfReturn: Boolean(source.selfReturnAt) });
  const legs = [leg(b, returning ? 'Return leg' : 'Outbound leg')];
  if (round && !returning) {
    legs.push(child ? { ...leg(child, 'Return leg'), preferred: child.preferredReturnAt, preferredOnly: waitingForReturn(child),
      arrangement: child.selfReturnAt ? 'Self-arranged return' : null, selfReturn: Boolean(child.selfReturnAt) }
      : { title: 'Return leg', from: b.destination, to: b.pickupLocation,
        pickup: b.preferredReturnAt || null, arrival: null, preferredOnly: true,
        arrangement: b.selfReturnAt ? 'Self-arranged return' : null, selfReturn: Boolean(b.selfReturnAt) });
  }
  return { type: approvalTripType(b), legs, shared: !b.recurringScheduleId || typeof b.allowSharedTrip === 'boolean' ? allowsSharedTrip(b) : null };
}
