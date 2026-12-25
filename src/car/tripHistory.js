import {newestFirst} from './dispatchOrder.js';
import {passengerCount,tripWindow,displayPickup,displayArrival,journeyLegLabel,requestDisplayStatus} from './carTripUtils.js';

export function historySummary(entry,order){
  const members=newestFirst(entry.members,order);
  const first=members[0];
  const route=first.tripRoute||[];
  const same=field=>members.every(b=>b[field]===first[field]);
  const commonLeg=members.every(b=>journeyLegLabel(b)===journeyLegLabel(first));
  const useRoute=entry.trip&&route.length>1;
  const unique=field=>[...new Set(members.map(b=>b[field]).filter(Boolean))];
  return {
    id:(entry.trip?'trip:':'request:')+entry.key,members,
    pickup:useRoute?route[0].name:same('pickupLocation')?first.pickupLocation:null,
    destination:useRoute?route.at(-1).name:same('destination')?first.destination:null,
    via:useRoute?route.slice(1,-1).map(p=>p.name).join(' → '):'',
    times:entry.trip?tripWindow(members):{pickupAt:displayPickup(first),returnAt:displayArrival(first)},
    total:passengerCount(members),leg:commonLeg?journeyLegLabel(first):null,
    purposes:unique('purpose'),names:members.map(b=>b.requesterName||b.requesterEmail||'—'),
    states:[...new Set(members.map(b=>requestDisplayStatus(b,Date.now(),true)))]
  };
}
