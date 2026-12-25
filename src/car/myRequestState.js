import { requestDisplayStatus, isReturnLeg } from './carTripUtils.js';
import { canEditCarRequest } from './approvalPermissions.js';
import { canManageCars } from '../auth/roles.js';

// A rejected demand is terminal. A rejected dispatch plan is not: the fleet
// team must arrange the approved demand again, as in the existing workflow.
export function myRequestDisplayStatus(row, now=Date.now()) {
  if (row?.adminDeletedAt) return 'ADMIN_DELETED';
  if (['REJECTED','CANCELLED','UNABLE_TO_ASSIGN'].includes(row?.status)) return row.status;
  if (row?.status==='APPROVED' && !row.dispatchApprovalPending && !row.dispatchDraft &&
      !row.assignedAt && row.dispatchReviewedAt && String(row.dispatchReviewNote??'').trim()) {
    return 'DISPATCH_REASSIGNMENT_REQUIRED';
  }
  return requestDisplayStatus(row,now);
}
const cancellable = row => Boolean(row?.id && !row.sharedReadOnly && !row.adminDeletedAt && !row.startedAt && !isReturnLeg(row) && ['PENDING_APPROVAL','APPROVED','PENDING_ASSIGNMENT','ASSIGNED'].includes(row.status));
export function canCancelDispatchRequest(row,user) {
  return Boolean(cancellable(row) && canManageCars(user));
}
export function canCancelMyRequest(row,user) {
  return Boolean(cancellable(row) && user?.id && row.requesterId===user.id && user.role && user.role!=='VIEWER' &&
    user.enabled!==false && user.active!==false && (row.status==='PENDING_APPROVAL'||canCancelDispatchRequest(row,user)));
}
export function canEditMyRequest(row,user) {
  return Boolean(row && !row.sharedReadOnly && !row.adminDeletedAt && !row.startedAt && canEditCarRequest(row,user));
}
export function sameRequestVersion(before,after) {
  return Boolean(before?.id && before.id===after?.id && before.version===after.version && before.status===after.status);
}
