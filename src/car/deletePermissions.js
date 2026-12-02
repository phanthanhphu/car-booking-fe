import { canManageCars } from '../auth/roles.js';
const deletable = new Set(['PENDING_APPROVAL','APPROVED','PENDING_ASSIGNMENT','ASSIGNED','REJECTED','CANCELLED','UNABLE_TO_ASSIGN']);
export const canDeleteRequest = (booking,user) => Boolean(canManageCars(user) && booking?.id && !booking.parentRequestId && !booking.adminDeletedAt && deletable.has(booking.status));
