import {canManageCars} from '../auth/roles.js';
const mutable = new Set(['PENDING_APPROVAL','APPROVED','PENDING_ASSIGNMENT','ASSIGNED']);
export const canRemovePassenger = (booking,user) => Boolean(canManageCars(user)&&booking?.id&&booking.version!=null&&!booking.dispatchApprovalPending&&!booking.startedAt&&!booking.adminDeletedAt&&mutable.has(booking.status)&&Number.isInteger(booking.passengers)&&booking.passengers>1&&Array.isArray(booking.passengerDetails)&&booking.passengerDetails.length===booking.passengers&&booking.passengerDetails.every(p=>typeof p?.fullName==='string'&&p.fullName.trim()));
export function removalPayload(booking,index,reason){
  if(!Number.isInteger(index)||index<0||index>=booking.passengerDetails.length||booking.version==null||!reason.trim()||reason.trim().length>500)return null;
  return {passengerIndex:index,version:booking.version,reason:reason.trim()};
}
