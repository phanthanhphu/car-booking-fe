import { formatDateTimeInText } from '../utils/date.js';

// Audit details are stored verbatim. Only redact their display representation.
// The existing service writes UUID/ObjectId keys, plus stable schedule/return keys.
const rawId = '(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24})';
const stableId = `(?:return-)*(?:schedule-${rawId}-\\d{4}-\\d{2}-\\d{2}|${rawId})`;
export function auditDisplay(details) {
  if (!details) return '';
  let text = String(details);
  // These labels identify IDs in the service's audit grammar, not business dates.
  text = text.replace(new RegExp(`(?: / |; )?(?:Previous trip|Trip(?: ID)?|Request ID|Booking ID|Schedule ID|Vehicle ID|Driver ID|Reference|Outbound|Schedule):\\s*${stableId}(?![\\w-])`, 'gi'), '');
  text = text.replace(new RegExp(`\\bremoved from trip\\s+${stableId}(?![\\w-])`, 'gi'), 'removed from trip');
  // Resource snapshots contain names/plates followed by their internal IDs.
  text = text.replace(new RegExp(`\\s*\\(${stableId}\\)`, 'gi'), '');
  // Recurring preference records contain only raw IDs, not names, for these fields.
  text = text.replace(new RegExp(`\\b(?:return vehicle|return driver|vehicle|driver):\\s*${stableId}(?![\\w-])`, 'gi'), '');
  return formatDateTimeInText(text).replace(/((?:Before|After):)\s*;\s*/g, '$1 ').replace(/(?:;\s*){2,}/g, '; ').replace(/(^|\n)\s*[; ]+/g, '$1').replace(/[; ]+$/g, '').replace(/;\s*\n/g, '\n').trim();
}
