import { dateKey } from '../utils/date.js';

export const LEAVE_TYPES = [
  { code: 'AL', en: 'Annual leave (AL)', vi: 'Nghỉ phép năm (AL)' },
  { code: 'COMP_OFF', en: 'Compensatory off', vi: 'Nghỉ bù' },
  { code: 'HOLIDAY', en: 'Public holiday', vi: 'Nghỉ lễ' },
  { code: 'SICK', en: 'Sick leave', vi: 'Nghỉ ốm' },
  { code: 'OTHER', en: 'Other leave', vi: 'Nghỉ khác' }
];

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
