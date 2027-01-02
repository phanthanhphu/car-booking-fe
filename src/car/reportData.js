import { dateKey, companyInstant } from '../utils/date.js';
import { dispatchDisplayStatus, tripKey } from './carTripUtils.js';
import { DEFAULT_POLICY_RATES, asciiName, findPolicyForDate, policyZoneRates, resolveTripZone } from './allowanceZones.js';

export const resetFilters = {search:'',status:'ALL',from:'',to:'',vehicle:'',driver:''};
const clean = v => String(v ?? '').trim();
const unique = values => [...new Set(values.map(clean).filter(Boolean))];
const join = values => unique(values).join('\n');
const resource = (b, kind) => kind === 'driver'
  ? [b.driverId, clean(b.assignedDriverName)]
  : [b.vehicleId, [b.assignedVehiclePlate,b.assignedVehicleName].filter(Boolean).join(' — ')];
function resourceKey(b, kind) {
  const [id,label] = resource(b,kind);
  return id ? 'id:'+id : label ? 'label:'+label : '';
}
export function filterReportDrivers(fleetDrivers, driver) {
  if (!driver) return fleetDrivers;
  return fleetDrivers.filter(({ id, fullName }) =>
    driver.startsWith('id:') ? driver === 'id:' + id : driver === 'label:' + clean(fullName)
  );
}

export function optionsFor(rows,kind) {
  const options = new Map();
  for (const b of rows) {
    const key = resourceKey(b,kind), label = resource(b,kind)[1];
    if (key && label) options.set(key,label);
  }
  return [...options].sort((a,b)=>a[1].localeCompare(b[1],'vi'));
}
const normalize = text => clean(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
export function filterReport(rows,filters) {
  const {search,status,from,to,vehicle,driver}={...resetFilters,...filters};
  const q=normalize(search);
  return rows.filter(b=>{
    if(status!=='ALL' && dispatchDisplayStatus(b,true)!==status) return false;
    if(vehicle && resourceKey(b,'vehicle')!==vehicle) return false;
    if(driver && resourceKey(b,'driver')!==driver) return false;
    if(from || to) {
      const day=dateKey(b.pickupAt);
      if(!day || (from && day<from) || (to && day>to)) return false;
    }
    return !q || normalize([b.pickupLocation,b.destination,b.requesterName,b.requesterEmail,
      b.managerEmail,b.purpose,b.assignedDriverName,b.assignedVehicleName,b.assignedVehiclePlate,
      ...(b.tripRoute||[]).map(x=>x.name),...(b.waypoints||[]).map(x=>x.name)].join(' ')).includes(q);
  });
}
export const eligible = b => b.status==='COMPLETED' && !!b.completedAt && !b.adminDeletedAt;
const shortStop = label => clean(label).split(/\s+—\s+/)[0].trim();
function route(b){
  const stops=(b.tripRoute||[]).map(x=>x.name).filter(Boolean);
  return (stops.length ? stops : [b.pickupLocation,...(b.waypoints||[]).map(x=>x.name),b.destination])
    .map(shortStop).filter(Boolean).join(' → ');
}
export function allowanceTrips(rows, locations = [], policies = []) {
  const groups=new Map();
  for(const b of rows.filter(eligible)){
    const key=tripKey(b) || b;
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(b);
  }
  return [...groups.values()].map(group=>{
    const field=k=>join(group.map(b=>b[k]));
    const edge=(keys,op)=>{
      const times=group.map(b=>{
        for(const k of keys){const v=companyInstant(b[k]);if(Number.isFinite(v))return v;}
        return NaN;
      }).filter(Number.isFinite);
      return times.length ? new Date(op(...times)) : null;
    };
    // A requester is not necessarily a passenger. Never substitute their name.
    const people=new Map();
    for(const b of group) (b.passengerDetails||[]).forEach((p,i)=>{
      const name=clean(p?.fullName);
      if(!name) return;
      const employee=clean(p.employeeId).toLowerCase(),email=clean(p.email).toLowerCase();
      const key=employee ? 'id:'+employee : email ? 'email:'+email : [b,i];
      if(!people.has(key)) people.set(key,name);
    });
    const start=edge(['timelineActualPickupAt','startedAt'],Math.min);
    const end=edge(['timelineActualDropoffAt','completedAt'],Math.max);
    const hasPolicies = Array.isArray(policies) && policies.length > 0;
    const policy=findPolicyForDate(start||end,policies);
    const outOfPolicy = hasPolicies && !policy;
    const driver=field('assignedDriverName');
    const {province,zone}=resolveTripZone(group,locations,policy);
    const expenses=group.find(b=>b.expenses)?.expenses || null;
    return {
      id:group[0].id, anchor:group[0], tripKey:tripKey(group[0])||group[0].id,
      checkMark:clean(expenses?.checkMark),
      start, end,
      driver, driverPlain:asciiName(driver),
      plate:field('assignedVehiclePlate'),
      route:join(group.map(route)),
      people:[...people.values()].join('\n'),
      detail:field('purpose'),
      remarks:join(group.flatMap(b=>[b.assignmentNote,b.completionNote])),
      province, zone, expenses,
      policyName:policy?.name || '',
      hasPolicy:!outOfPolicy,
      blockHours:policy?.blockHours ?? DEFAULT_POLICY_RATES.blockHours,
      zone1Rate:outOfPolicy ? 0 : (policy?.zone1Rate ?? DEFAULT_POLICY_RATES.zone1Rate),
      zone2Rate:outOfPolicy ? 0 : (policy?.zone2Rate ?? DEFAULT_POLICY_RATES.zone2Rate),
      zone3Rate:outOfPolicy ? 0 : (policy?.zone3Rate ?? DEFAULT_POLICY_RATES.zone3Rate),
      zoneRates:outOfPolicy ? [] : policyZoneRates(policy)
    };
  }).sort((a,b)=>(a.start||a.end)-(b.start||b.end));
}
