import { dateKey, formatDate, formatTime, toLocalInput, companyInstant } from './date.js';

// Convert user-entered DD/MM/YYYY and 24-hour time to the existing API contract.
export function parseDateField(date, time, type, seconds = false) {
  let day = '', clock = '';
  if (type !== 'time') {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
    if (!m || Number(m[3]) < 1000) return '';
    day = `${m[3]}-${m[2]}-${m[1]}`;
    const d = new Date(day + 'T00:00:00Z');
    if (!Number.isFinite(+d) || d.toISOString().slice(0,10) !== day) return '';
  }
  if (type !== 'date') {
    const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
    if (!m || (!seconds && m[3] !== undefined) || +m[1] > 23 || +m[2] > 59 || +(m[3] || 0) > 59) return '';
    clock = `${m[1]}:${m[2]}${seconds ? ':' + (m[3] || '00') : ''}`;
  }
  return type === 'date' ? day : type === 'time' ? clock : `${day}T${clock}`;
}
export function parseDirectDateField(raw, type, seconds = false) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (type === 'date') return parseDateField(trimmed, '', 'date');
  if (type === 'time') return parseDateField('', trimmed, 'time', seconds);
  const parts = trimmed.split(/\s+/);
  return parts.length === 2 ? parseDateField(parts[0], parts[1], 'datetime-local', seconds) : '';
}
export function fieldDisplay(value, type, seconds = false) {
  if (!value) return '';
  if (type === 'date') return formatDate(value);
  if (type === 'time') return formatTime(value);
  const local = toLocalInput(value, seconds);
  return local ? `${formatDate(local)} ${local.slice(11)}` : '';
}
export function fieldInBounds(value, type, min, max) {
  if (!value) return false;
  const key = v => type === 'datetime-local' ? companyInstant(v) : type === 'date' ? dateKey(v) : v;
  const v = key(value);
  return (!min || v >= key(min)) && (!max || v <= key(max));
}
