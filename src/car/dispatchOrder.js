import {companyInstant} from '../utils/date.js';
import {waitingForReturn} from './carTripUtils.js';

function timestamp(value){
  const t=companyInstant(value);
  return Number.isFinite(t)?t:-Infinity;
}

// Decorate a copy so sorting never changes trip membership or its action anchor.
export function newestFirst(items,order='activity'){
  return items.map(item=>{
    const trip=Array.isArray(item.members);
    const scheduled=trip?item.window.pickupAt:waitingForReturn(item)?
      (item.preferredReturnAt||item.waitingSince):item.pickupAt;
    const created=trip?item.members.reduce((max,m)=>Math.max(max,timestamp(m.createdAt)),-Infinity):timestamp(item.createdAt);
    const activity=(trip?item.members:[item]).reduce((max,m)=>
      Math.max(max,timestamp(m.lastActionAt??m.updatedAt??m.createdAt)),-Infinity);
    const priority=order==='activity'?activity:order==='schedule'?timestamp(scheduled):created;
    return {item,id:String(trip?item.key:item.id),priority,created};
  }).sort((a,b)=>b.priority-a.priority||b.created-a.created||
    (a.id===b.id?0:a.id>b.id?-1:1)).map(x=>x.item);
}
