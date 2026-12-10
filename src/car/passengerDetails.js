const clean = value => typeof value === 'string' ? value.trim() : '';
export function passengerRow(row) {
  return {fullName:clean(row?.fullName), employeeId:clean(row?.employeeId), department:clean(row?.department), email:clean(row?.email)};
}
export function defaultPassenger(user) {
  return passengerRow({...user,fullName:clean(user?.fullName)||clean(user?.name)||clean(user?.username)||clean(user?.email)});
}
export function resizePassengerDetails(rows,count) {
  const n=Number(count);
  if(!Number.isInteger(n)||n<1||n>100)return rows;
  // Keep text as typed while resizing; normalize only on submit.
  return Array.from({length:n},(_,i)=>({...passengerRow(null),...rows?.[i]}));
}
export function validPassengerEmail(value) {
  const email=clean(value);
  return !email||(email.length<=254&&email.indexOf('@')>0&&email.indexOf('@')<=64&&/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email));
}
export function normalizedPassengerDetails(rows,count) {
  if(!Number.isInteger(count)||count<1||count>100||!Array.isArray(rows)||rows.length!==count)return null;
  const result=rows.map(row=>{const p=passengerRow(row);return {...p,email:p.email.toLowerCase()};});
  return result.every(p=>p.fullName&&p.fullName.length<=150&&p.department.length<=250&&p.employeeId.length<=250&&validPassengerEmail(p.email))?result:null;
}
export function initialPassengerDetails(rows,count,requester) {
  const result=resizePassengerDetails(rows,count);
  if(!rows?.length&&result?.length)result[0]=defaultPassenger(requester);
  return result;
}
