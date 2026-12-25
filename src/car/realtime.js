// Invalidation messages contain only categories, never tokens, IDs or records.
export const DATA_EVENT = 'car-booking:request-edited';
export const SIGNAL_KEY = 'car-booking:realtime-invalidation';
export const ALL = 'DATA_CHANGED';
const known = new Set([ALL,'CAR_BOOKING_CHANGED','CAR_REQUEST_EDITED','CAR_ASSIGNMENT_WITHDRAWN','CAR_APPROVAL_CHANGED','CAR_RESOURCE_CHANGED','CAR_LOCATION_CHANGED','CAR_SCHEDULE_CHANGED','MAIL_CONFIG_CHANGED','MAIL_OUTBOX_CHANGED','USER_CHANGED','NOTIFICATION_CHANGED']);
export const isDataEvent = type => known.has(type);
export function mutationType(path, method='GET') {
  if (!['POST','PUT','PATCH','DELETE'].includes(method.toUpperCase())) return null;
  const p = path.split('?')[0];
  if (/\/(preview|review|connection-test)(\/|$)/.test(p) || p.startsWith('/api/auth/')) return null;
  if (p.startsWith('/api/car-bookings')) return 'CAR_BOOKING_CHANGED';
  if (p.startsWith('/api/car-resources')) return 'CAR_RESOURCE_CHANGED';
  if ((p.startsWith('/api/car-locations') || p.startsWith('/api/car-location-suggestions'))) return 'CAR_LOCATION_CHANGED';
  if (p.startsWith('/api/car-schedules')) return 'CAR_SCHEDULE_CHANGED';
  if (p.startsWith('/api/admin/users')) return 'USER_CHANGED';
  if (p.startsWith('/api/notifications')) return 'NOTIFICATION_CHANGED';
  if (p.startsWith('/api/admin/mail')) return /\/(outbox|test)(\/|$)/.test(p) ? 'MAIL_OUTBOX_CHANGED' : 'MAIL_CONFIG_CHANGED';
  return null;
}
export function signalMutation(type) {
  if (!isDataEvent(type) || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('car-booking:local-mutation', {detail:type}));
  try { window.localStorage.setItem(SIGNAL_KEY, JSON.stringify({type, nonce: `${Date.now()}-${Math.random()}`})); } catch { /* Storage may be disabled. Socket and focus remain available. */ }
}
export function relevant(event, types) {
  const changed = event?.detail;
  return !Array.isArray(changed) || changed.includes(ALL) || !types || changed.some(t=>types.includes(t));
}
export const BOOKING_EVENTS = ['CAR_BOOKING_CHANGED','CAR_REQUEST_EDITED','CAR_ASSIGNMENT_WITHDRAWN','CAR_APPROVAL_CHANGED','CAR_SCHEDULE_CHANGED','CAR_RESOURCE_CHANGED','CAR_LOCATION_CHANGED','USER_CHANGED'];
export function resourceEvents(key) {
  if ((key.startsWith('/car-locations') || key.startsWith('/car-location-suggestions'))) return ['CAR_LOCATION_CHANGED'];
  if (key.startsWith('/car-resources') || key.startsWith('directory:') || key === 'assignment-resources') return ['CAR_RESOURCE_CHANGED','CAR_BOOKING_CHANGED','CAR_REQUEST_EDITED','CAR_ASSIGNMENT_WITHDRAWN','CAR_APPROVAL_CHANGED','CAR_SCHEDULE_CHANGED'];
  if (key.startsWith('/admin/mail')) return ['MAIL_CONFIG_CHANGED','MAIL_OUTBOX_CHANGED'];
  return BOOKING_EVENTS;
}
// Fixed coalescing window, not an endlessly reset debounce under busy traffic.
export function createInvalidationBatch(emit, schedule=setTimeout, cancel=clearTimeout) {
  let timer=null; const pending=new Set();
  return { push(type=ALL) { if (!isDataEvent(type)) return; pending.add(type); if(timer===null) timer=schedule(()=>{timer=null;const types=[...pending];pending.clear();emit(types);},120); },
    dispose(){if(timer!==null)cancel(timer);timer=null;pending.clear();} };
}
