import { designatedReviewer } from './approvalPermissions.js';
import { approvalOutcome, approvalOutcomeTime } from './approvalHistory.js';
import { companyInstant, dateKey } from '../utils/date.js';

// The manager endpoint returns fleet-wide rows for CAR_MANAGER. Only the
// designated demand inbox belongs in this combined approval workspace.
export function demandInbox(rows,user){
  return rows.filter(b=>designatedReviewer(b,user) && !b.managerApprovalExempt);
}
export function isDispatchApprovalLink(params){
  return Boolean(params.get('submission') || params.get('view')==='dispatch');
}
export function approvalQueue(requests,plans,history=false){
  const items=[...requests.map(data=>({kind:'request',key:`request:${data.id}`,data,state:approvalOutcome(data)||'PENDING',time:history?approvalOutcomeTime(data):data.createdAt})),
    ...plans.map(data=>({kind:'dispatch',key:`dispatch:${data.submissionId}`,data,state:data.state,time:history?data.reviewedAt:data.submittedAt}))];
  return items.sort((a,b)=>(companyInstant(b.time)||0)-(companyInstant(a.time)||0)||a.key.localeCompare(b.key));
}
export function filterApprovalQueue(items,{search='',kind='ALL',state='ALL',from='',to=''}={}){
  const q=search.trim().toLowerCase();
  return items.filter(item=>{
    if(kind!=='ALL'&&item.kind!==kind)return false;
    if(state!=='ALL'&&item.state!==state)return false;
    const day=dateKey(item.time);
    if((from||to)&&(!day||(from&&day<from)||(to&&day>to)))return false;
    const b=item.data;
    const text=item.kind==='request'?[b.pickupLocation,b.destination,...(b.waypoints||[]).map(s=>s.name),b.requesterName,b.requesterEmail,b.managerEmail,b.purpose,b.assignedVehiclePlate]:[...(b.route||[]),b.vehicle,b.driver,b.reviewer,...(b.members||[]).flatMap(m=>[m.requester,m.pickup,m.destination,m.purpose])];
    return !q||text.filter(Boolean).join(' ').toLowerCase().includes(q);
  });
}
