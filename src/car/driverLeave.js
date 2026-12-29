import { dateKey } from '../utils/date.js';

export const LEAVE_TYPES = [
  { code: 'COMP_OFF', en: 'Compensatory off', vi: 'Nghỉ bù' },
  { code: 'AL', en: 'Annual leave (AL)', vi: 'Nghỉ AL' },
  { code: 'HOLIDAY', en: 'Public holiday', vi: 'Nghỉ Lễ' },
  { code: 'BEREAVEMENT', en: 'Bereavement leave', vi: 'Nghỉ phép tang' },
  { code: 'PATERNITY', en: 'Paternity leave', vi: 'Nghỉ phép thai sản (vợ)' },
  { code: 'SICK', en: 'Sick leave', vi: 'Nghỉ ốm' },
  { code: 'OTHER', en: 'Other leave', vi: 'Nghỉ khác' }
];

export const SUMMARY_LEAVE_COLUMNS = [
  { code: 'COMP_OFF', en: 'Comp. off', vi: 'Nghỉ bù' },
  { code: 'AL', en: 'Annual leave (AL)', vi: 'Nghỉ AL' },
  { code: 'HOLIDAY', en: 'Public holiday', vi: 'Nghỉ Lễ' },
  { code: 'BEREAVEMENT', en: 'Bereavement leave', vi: 'Nghỉ phép tang' },
  { code: 'PATERNITY', en: 'Paternity leave', vi: 'Nghỉ phép thai sản (vợ)' }
];

function daysBetweenInclusive(startIso, endIso) {
  const a = Date.parse(`${startIso}T00:00:00Z`);
  const b = Date.parse(`${endIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0;
  return Math.floor((b - a) / 86400000) + 1;
}

export function countLeaveDaysInRange(driver, from = '', to = '') {
  const counts = Object.create(null);
  for (const col of SUMMARY_LEAVE_COLUMNS) counts[col.code] = 0;
  const entries = driver?.leaveDates || [];
  if (!entries.length) return counts;
  const rangeFrom = String(from || '').slice(0, 10);
  const rangeTo = String(to || '').slice(0, 10);
  for (const entry of entries) {
    const lf = String(entry?.fromDate || '').slice(0, 10);
    const lt = String(entry?.toDate || entry?.fromDate || '').slice(0, 10);
    if (!lf || !lt) continue;
    const start = rangeFrom && rangeFrom > lf ? rangeFrom : lf;
    const end = rangeTo && rangeTo < lt ? rangeTo : lt;
    const days = daysBetweenInclusive(start, end);
    if (days <= 0) continue;
    const code = String(entry?.leaveType || 'AL').trim().toUpperCase();
    if (Object.prototype.hasOwnProperty.call(counts, code)) {
      counts[code] += days;
    }
  }
  return counts;
}

export function leaveTypeLabel(code, tr) {
  const found = LEAVE_TYPES.find((x) => x.code === code);
  return found ? tr(found.en, found.vi) : (code || 'AL');
}

export function driverLeaveForWindow(driver, window) {
  if (!driver?.leaveDates?.length || !window?.pickupAt) return null;
  const from = dateKey(window.pickupAt);
  const to = dateKey(window.returnAt || window.pickupAt) || from;
  if (!from) return null;
  for (const entry of driver.leaveDates) {
    const lf = String(entry?.fromDate || '').slice(0, 10);
    const lt = String(entry?.toDate || entry?.fromDate || '').slice(0, 10);
    if (lf && from <= lt && lf <= to) return entry;
  }
  return null;
}

export function driverLeaveToday(driver) {
  if (!driver?.leaveDates?.length) return null;
  const today = dateKey(new Date());
  for (const entry of driver.leaveDates) {
    const lf = String(entry?.fromDate || '').slice(0, 10);
    const lt = String(entry?.toDate || entry?.fromDate || '').slice(0, 10);
    if (lf && today >= lf && today <= lt) return entry;
  }
  return null;
}

export function upcomingLeaveCount(driver) {
  if (!driver?.leaveDates?.length) return 0;
  const today = dateKey(new Date());
  return driver.leaveDates.filter((e) => String(e?.toDate || e?.fromDate || '').slice(0, 10) >= today).length;
}
