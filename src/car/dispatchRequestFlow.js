import { hasRole, ROLES } from '../auth/roles.js';
export const canCreateDispatchRequest = user => hasRole(user, ROLES.CAR_DISPATCHER);
export const isOperationalRequest = (user, editing, special) => !editing && !special && canCreateDispatchRequest(user);
export const requestCreatePath = special => special ? '/car-bookings/special' : '/car-bookings';
export const immediateAssignmentLink = id => `/car-assignments?booking=${encodeURIComponent(id)}&assign=1`;
export const dispatchSubmitIntent = (operational, submitter) => operational && submitter === 'assign' ? 'assign' : 'save';
