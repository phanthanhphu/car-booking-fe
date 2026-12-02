// CarBooking timestamps are LocalDateTime (company wall-clock time), not UTC.
export const USAGE_STATUSES = ['ASSIGNED', 'IN_PROGRESS', 'COMPLETED'];
export const DASHBOARD_STATUSES = [
  ['PENDING_APPROVAL', 'Pending approval', '#A86612'],
  ['APPROVED', 'Awaiting assignment', '#7296AD'],
  ['PENDING_ASSIGNMENT', 'Pending assignment', '#B7791F'],
  ['ASSIGNED', 'Assigned', '#5F8F6B'],
  ['IN_PROGRESS', 'In progress', '#2E5B7A'],
  ['COMPLETED', 'Completed', '#237A50'],
  ['REJECTED', 'Rejected', '#C0393F'],
  ['UNABLE_TO_ASSIGN', 'Unable to assign', '#9F4251'],
  ['CANCELLED', 'Cancelled', '#64748B']
];
export function companyToday(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function monthRange(today = companyToday()) {
  const [y, m] = today.split('-').map(Number);
  return { from: `${today.slice(0, 7)}-01`, to: `${today.slice(0, 7)}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}` };
}
export const pickupDay = row => /^\d{4}-\d{2}-\d{2}/.test(row.pickupAt || '') ? row.pickupAt.slice(0, 10) : '';
export function filterPeriod(rows, from, to) {
  if (from && to && from > to) return [];
  return rows.filter(row => { const d = pickupDay(row); return d && (!from || d >= from) && (!to || d <= to); });
}
export function mergeBookings(...groups) {
  return [...new Map(groups.flat().map(row => [row.id, row])).values()];
}
export function rankRows(rows, identity, name) {
  const counts = new Map();
  for (const row of rows) {
    const key = identity(row); if (!key) continue;
    const current = counts.get(key);
    if (current) current.count++;
    else counts.set(key, { key, label: name(row) || key, count: 1 });
  }
  return [...counts.values()].sort((a,b) => b.count - a.count || a.label.localeCompare(b.label));
}
export function summarize(rows) {
  const usage = rows.filter(row => USAGE_STATUSES.includes(row.status));
  const counts = rows.reduce((acc, row) => { acc[row.status] = (acc[row.status] || 0) + 1; return acc; }, Object.create(null));
  const vehicleRanking = rankRows(usage, r => r.vehicleId || r.assignedVehiclePlate, r => [r.assignedVehiclePlate, r.assignedVehicleName].filter(Boolean).join(' — '));
  const driverRanking = rankRows(usage, r => r.driverId || r.assignedDriverName, r => r.assignedDriverName);
  const requesterRanking = rankRows(rows, r => r.requesterId || r.requesterEmail || r.requesterName, r => r.requesterName || r.requesterEmail);
  const segments = DASHBOARD_STATUSES.map(([key,label,color]) => ({ key, label, color, count: counts[key] || 0 }));
  const other = rows.length - segments.reduce((sum,s) => sum+s.count,0);
  if (other) segments.push({ key:'OTHER', label:'Other', color:'#64748B', count:other });
  return { usage, counts, vehicleRanking, driverRanking, requesterRanking, segments };
}
export function trendDays(rows, from, to) {
  const last = to || rows.map(pickupDay).filter(Boolean).sort().at(-1) || companyToday();
  const end = new Date(`${last}T00:00:00Z`);
  if (Number.isNaN(end.getTime()) || (from && from > last)) return [];
  const counts = new Map();
  rows.forEach(row => { const d = pickupDay(row); counts.set(d, (counts.get(d)||0)+1); });
  return Array.from({length:14}, (_,i) => { const d = new Date(end); d.setUTCDate(d.getUTCDate()-13+i); const date = d.toISOString().slice(0,10); return {date, count:counts.get(date)||0}; }).filter(item => !from || item.date >= from);
}
