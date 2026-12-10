// Booking snapshots store the location label as name + em dash + address.
export function splitLocation(value) {
  if (value && typeof value === 'object') return {name: String(value.name || '—'), address: String(value.address || '')};
  const text = String(value || '—').trim();
  const index = text.indexOf(' — ');
  return index < 0 ? {name:text,address:''} : {name:text.slice(0,index).trim(),address:text.slice(index+3).trim()};
}
export const locationName = value => splitLocation(value).name;
// Dates are already formatted in company time zone. Only suppress a repeated date.
export function compactSchedule(start,end) {
  const a=String(start||'—'),b=String(end||'—');
  const pattern=/^(\d{2}\/\d{2}\/\d{4}) (\d{2}:\d{2})$/;
  const x=a.match(pattern),y=b.match(pattern);
  return x&&y&&x[1]===y[1]?`${x[1]} · ${x[2]} – ${y[2]}`:`${a} → ${b}`;
}
