import { companyInstant } from '../utils/date.js';
// Excel-compatible CSV. Treat all untrusted cells as text and neutralize formula prefixes.
export const csvCell=value=>{let s=String(value??'');if(/^[\s]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
export function csvText(headers,rows){return '\uFEFF'+[headers,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n');}
export function downloadCsv(name,headers,rows){const url=URL.createObjectURL(new Blob([csvText(headers,rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;try{document.body.appendChild(a);a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}}
export function vehicleReport(rows){return rows.map(v=>[v.plateNumber,v.name,v.seats,v.resourceStatus,v.active?'Active':'Inactive']);}
export function travelExpenseSource(rows){return rows.filter(b=>b.status==='COMPLETED'&&b.completedAt&&!b.adminDeletedAt).flatMap(b=>{
  const start=b.timelineActualPickupAt,end=b.timelineActualDropoffAt;
  const verified=b.timelineVerified===true&&Number.isFinite(companyInstant(start))&&Number.isFinite(companyInstant(end))&&companyInstant(end)>=companyInstant(start);
  const duration=verified?Math.floor((companyInstant(end)-companyInstant(start))/60000):'';
  const passengers=b.passengerDetails?.length?b.passengerDetails:[{fullName:b.requesterName,department:b.department}];
  return passengers.map(p=>[b.id,b.tripId||b.id,b.parentRequestId?'Return':'Outbound',p.employeeId,p.fullName,p.department||b.department,b.purpose,b.pickupLocation,(b.waypoints||[]).map(s=>s.name).join(' → '),b.destination,b.assignedVehiclePlate,start||'',end||'',duration,verified?'Dispatch-confirmed timeline':'Requires review — incomplete or unconfirmed timeline','']);
});}
