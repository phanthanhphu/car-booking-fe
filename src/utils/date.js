import { DATE_TIME } from '../constants/dateTime.js';

const DATE_HEAD = /^(\d{4})-(\d{2})-(\d{2})/;
const LOCAL_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;
const WALL_TIME = /^(\d{1,2}):(\d{2})(?::\d{2})?$/;

function explicitInstant(value) {
  const parsed = new Date(typeof value === 'string' && LOCAL_TIMESTAMP.test(value.trim()) ? value.trim().replace(' ', 'T') + '+07:00' : value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function zonedParts(value) {
  const instant = explicitInstant(value);
  if (!instant) return null;
  const items = new Intl.DateTimeFormat(DATE_TIME.locale, {
    timeZone: DATE_TIME.timeZone,
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(instant);
  return Object.fromEntries(items.map(({ type, value: part }) => [type, part]));
}

// For date-only strings and backend LocalDateTime, retain the original calendar day.
export function formatDate(value) {
  if (value == null || value === '') return '-';
  const text = String(value).trim();
  const local = LOCAL_TIMESTAMP.exec(text) || (DATE_HEAD.exec(text) && !/[T ]/.test(text) ? DATE_HEAD.exec(text) : null);
  if (local) return `${local[3]}/${local[2]}/${local[1]}`;
  const parts = zonedParts(value);
  return parts ? `${parts.day}/${parts.month}/${parts.year}` : '-';
}

// Always display 24-hour HH:mm (never browser-locale AM/PM).
export function formatTime(value) {
  if (value == null || value === '') return '-';
  const text = String(value).trim();
  const simple = WALL_TIME.exec(text);
  if (simple && Number(simple[1]) < 24 && Number(simple[2]) < 60) return `${simple[1].padStart(2, '0')}:${simple[2]}`;
  const local = LOCAL_TIMESTAMP.exec(text);
  if (local) return `${local[4]}:${local[5]}`;
  const parts = zonedParts(value);
  return parts ? `${parts.hour}:${parts.minute}` : '-';
}

export function formatDateTime(value) {
  if (value == null || value === '') return '-';
  const date = formatDate(value);
  const time = formatTime(value);
  return date === '-' || time === '-' ? '-' : `${date} ${time}`;
}

export function formatTimeRange(start, end) {
  return `${formatTime(start)} - ${formatTime(end)}`;
}

// API date filter values remain ISO calendar dates, regardless of UI formatting.
export function dateKey(value) {
  if (value == null || value === '') return '';
  const text = String(value).trim();
  const local = LOCAL_TIMESTAMP.exec(text);
  if (local) return `${local[1]}-${local[2]}-${local[3]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const parts = zonedParts(value);
  return parts ? `${parts.year}-${parts.month}-${parts.day}` : '';
}

// Human-readable text only; never use this on request payloads or URLs.
export function formatDateTimeInText(value) {
  if (value == null) return '';
  return String(value).replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?(?![\d:])/g, stamp => {
    const formatted = formatDateTime(stamp);
    return formatted === '-' ? stamp : formatted;
  }).replace(/(?<![\w/=?&-])\d{4}-\d{2}-\d{2}(?![\w:/?&=-])/g, day => {
    const formatted = formatDate(day);
    return formatted === '-' ? day : formatted;
  });
}

// Backend local timestamps represent the company wall clock, regardless of device TZ.
export function companyInstant(value) {
  if (value == null || value === '') return NaN;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) value += 'T00:00:00';
  const date = explicitInstant(value);
  return date ? date.getTime() : NaN;
}

// ISO wall-clock value for forms and API, not a display format.
export function toLocalInput(value, seconds = false) {
  if (value == null || value === '') return '';
  const parts = zonedParts(value);
  return parts ? `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}${seconds ? ':' + parts.second : ''}` : '';
}
