import {companyInstant} from '../utils/date.js';
export const hasTimeline=b=>Boolean(b&&!b.adminDeletedAt&&!b.dispatchDraft&&!b.dispatchApprovalPending&&['ASSIGNED','IN_PROGRESS','COMPLETED'].includes(b.status)&&b.vehicleId);
export function timelineErrors(stops,serverNow){
  let prev=-Infinity;const errors=[];const now=companyInstant(serverNow);
  stops.forEach((s,i)=>{
    for(const [field,value] of [['arrivalAt',s.arrivalAt],['departureAt',s.departureAt]]){
      if(!value)continue;const time=companyInstant(value);
      if(!Number.isFinite(time))errors.push({key:s.key,field,code:'invalid'});
      else if(Number.isFinite(now)&&time>now)errors.push({key:s.key,field,code:'future'});
      else if(time<prev)errors.push({key:s.key,field,code:'order'});
      if(Number.isFinite(time))prev=Math.max(prev,time);
    }
    if(i===0&&s.arrivalAt||i===stops.length-1&&s.departureAt)errors.push({key:s.key,code:'boundary'});
  });return errors;
}
export function timelineMinutes(departure,arrival){const a=companyInstant(departure),b=companyInstant(arrival);return Number.isFinite(a)&&Number.isFinite(b)&&b>=a?Math.floor((b-a)/60000):null;}
