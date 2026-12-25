import { hasUnverifiedLocations } from './routeNotes.js';
import { canManageCars } from '../auth/roles.js';
// UI eligibility mirrors the server; the server remains authoritative.
const normalized = value => String(value ?? '').trim().toLowerCase();
export function designatedReviewer(booking, user) {
  if (!booking || !user?.id || user.requestApprover !== true || !user.role || user.role === 'VIEWER' || user.enabled === false || user.active === false || booking.requesterId === user.id) return false;
  const email = normalized(user.email);
  return Boolean(email && email === normalized(booking.managerEmail) && (!String(booking.managerId ?? '').trim() || booking.managerId === user.id));
}
export function canReviewBooking(booking, user) {
  if (!booking?.id || booking.status !== 'PENDING_APPROVAL' || !user?.id || (user.enabled === false || user.active === false)) return false;
  if (booking.requesterId === user.id) return false;
  return user.role==='ADMIN' || designatedReviewer(booking, user);
}
export function isAdminOverride(booking, user) {
  return user?.role==='ADMIN' && !designatedReviewer(booking, user);
}

export function canEditCarRequest(booking,user) {
  if (!booking?.id || !user?.id || !user.role || user.enabled === false || user.active === false || user.role === 'VIEWER' || booking.parentRequestId || booking.recurringScheduleId || booking.continuationOfTripId) return false;
  if (booking.status === 'PENDING_APPROVAL') return booking.requesterId === user.id;
  if (booking.dispatchApprovalPending || !['APPROVED','PENDING_ASSIGNMENT','ASSIGNED'].includes(booking.status)) return false;
  if(hasUnverifiedLocations(booking))return user.role==='ADMIN';
  return canManageCars(user) || (user.requestApprover === true && booking.approvedById === user.id);
}
