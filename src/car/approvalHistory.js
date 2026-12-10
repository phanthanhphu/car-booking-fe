import { dateKey, companyInstant } from '../utils/date.js';
import { filterCarBookingRows } from './carBookingFilters.js';

export const approvalHistoryLabels = Object.freeze({ APPROVED:'Approved decision', REJECTED:'Rejected decision', CANCELLED:'Cancelled', ADMIN_DELETED:'Deleted by dispatch team', EXEMPT:'Approval not required', UNKNOWN:'No recorded approval' });
export function approvalOutcome(b) {
  if (b.adminDeletedAt) return 'ADMIN_DELETED';
  if (b.status === 'CANCELLED') return 'CANCELLED';
  if (b.status === 'REJECTED') return 'REJECTED';
  if (b.status === 'PENDING_APPROVAL') return null;
  if (b.managerApprovalExempt && !b.approvedById) return 'EXEMPT';
  if (b.approvedAt || b.approvedById) return 'APPROVED';
  return 'UNKNOWN';
}
export function approvalOutcomeTime(b) {
  switch (approvalOutcome(b)) {
    case 'ADMIN_DELETED': return b.adminDeletedAt;
    case 'CANCELLED': return b.cancelledAt;
    case 'REJECTED': return b.rejectedAt;
    case 'APPROVED': case 'EXEMPT': return b.approvedAt;
    default: return null;
  }
}
export function filterApprovalHistory(rows, {search='',status='ALL',from='',to=''}={}) {
  return filterCarBookingRows(rows,{search}).filter(b=>{
    const outcome=approvalOutcome(b), day=dateKey(approvalOutcomeTime(b));
    return outcome && (status==='ALL'||outcome===status) && (!(from||to)||(day&&(!from||day>=from)&&(!to||day<=to)));
  }).sort((a,b)=>(companyInstant(approvalOutcomeTime(b))||0)-(companyInstant(approvalOutcomeTime(a))||0));
}
