import {companyInstant,toLocalInput} from '../utils/date.js';
const key=s=>s.id?.trim()?'id:'+s.id.trim():'name:'+String(s.name||'').trim().toLowerCase();
const local=v=>toLocalInput(v,true);
export function suggestedEndpoint(members,stopKey,arrival){const selected=members.filter(b=>key(arrival?{id:b.destinationId,name:b.destination}:{id:b.pickupLocationId,name:b.pickupLocation})===stopKey);return bound(selected.map(b=>arrival?b.requestedReturnAt||b.returnAt:b.requestedPickupAt||b.pickupAt),arrival?Math.max:Math.min);}
const valid=v=>Number.isFinite(companyInstant(v));
function bound(values,fn){const times=values.map(companyInstant).filter(Number.isFinite);return times.length?local(fn(...times)):'';}
// Request times are suggestions, not geographic travel-time estimates. Missing waypoint times remain blank.
export function suggestPlannedStops(members,keys,start,end,existing=[],overrides={}){
 const saved=new Map((existing||[]).map(s=>[s.key,s]));
 return keys.map((k,i)=>{
  const first=i===0,last=i===keys.length-1;
  const picks=members.filter(b=>key({id:b.pickupLocationId,name:b.pickupLocation})===k);
  const drops=members.filter(b=>key({id:b.destinationId,name:b.destination})===k);
  const arrival=bound(drops.map(b=>b.requestedReturnAt||b.returnAt),Math.max);
  const departure=bound(picks.map(b=>b.requestedPickupAt||b.pickupAt),Math.min);
  const old=saved.get(k), edit=overrides[k]||{};
  return {key:k,arrivalAt:first?null:last?local(end):(edit.arrivalAt??(old?local(old.arrivalAt):arrival||departure)),departureAt:last?null:first?local(start):(edit.departureAt??(old?local(old.departureAt):departure||arrival))};
 });
}
export function plannedStopErrors(stops){
 const errors={}; let previous=null;
 if(stops.length<2)return {route:'route'};
 stops.forEach((s,i)=>{
  const check=(field,required,strict)=>{if(!required)return;const t=companyInstant(s[field]);const id=s.key+':'+field;
   if(!valid(s[field]))errors[id]='required';else{if(previous!==null&&(strict?t<=previous:t<previous))errors[id]='order';previous=t;}};
  check('arrivalAt',i>0,true);check('departureAt',i<stops.length-1,false);
 });return errors;
}
