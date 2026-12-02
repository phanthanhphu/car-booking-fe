export function resizePassengerDetails(rows, count) {
  const n=Number(count);
  if(!Number.isInteger(n)||n<1||n>100)return rows;
  return Array.from({length:n},(_,i)=>({fullName:rows?.[i]?.fullName??'',department:rows?.[i]?.department??''}));
}
export function normalizedPassengerDetails(rows,count) {
  if(!Number.isInteger(count)||count<1||count>100||!Array.isArray(rows)||rows.length!==count)return null;
  const result=rows.map(row=>({fullName:typeof row?.fullName==='string'?row.fullName.trim():'',department:typeof row?.department==='string'?row.department.trim():''}));
  return result.every(r=>r.fullName&&r.department&&r.fullName.length<=150&&r.department.length<=150)?result:null;
}

// Passenger 1 is always the original requester; only companions need input.
export function requesterPassengerDetails(rows,count,requester) {
  if(!Number.isInteger(count)||count<1||count>100)return null;
  const clean=value=>typeof value==='string'?value.trim():'';
  const fullName=clean(requester?.fullName)||clean(requester?.name)||clean(requester?.username)||clean(requester?.email);
  if(!fullName)return null;
  const first={fullName,department:clean(requester?.department)};
  if(count===1)return [first];
  if(!Array.isArray(rows)||rows.length!==count)return null;
  const companions=normalizedPassengerDetails(rows.slice(1),count-1);
  return companions?[first,...companions]:null;
}
