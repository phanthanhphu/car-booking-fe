import { ROLES, CAR_MANAGEMENT_ROLES, CAR_REQUESTER_ROLES } from '../constants/access.js';
export { ROLES, ROLE_OPTIONS } from '../constants/access.js';

export const hasRole = (user, ...roles) => Boolean(user?.role && user.enabled!==false && user.active!==false && roles.includes(user.role));
export const canViewAllBookings = (user) => hasRole(user, ROLES.VIEWER, ROLES.ROOM_MANAGER, ROLES.ADMIN);
export const canManageBookings = (user) => hasRole(user, ROLES.ROOM_MANAGER, ROLES.ADMIN);
export const canManageRooms = (user) => hasRole(user, ROLES.ROOM_MANAGER, ROLES.ADMIN);
export const canManageUsers = (user) => hasRole(user, ROLES.ADMIN);
export const canCreateBooking = user => hasRole(user, ...CAR_REQUESTER_ROLES);
export const canEndCarTrip = user => canManageCars(user);
export const canManageCars = user => hasRole(user, ...CAR_MANAGEMENT_ROLES);
export const isDefaultDashboardViewerRole = role => CAR_MANAGEMENT_ROLES.includes(role);
export const canViewAllDashboard = user => canManageCars(user) || (Boolean(user?.role && user.enabled!==false && user.active!==false) && user.canViewAllDashboard === true);
export const canManageSchedules = user => hasRole(user, ROLES.ADMIN) || (Boolean(user?.role && user.enabled!==false && user.active!==false) && user.canManageSchedules === true);
export const canReviewCars = user => hasRole(user, ROLES.ADMIN, ROLES.CAR_MANAGER) || (hasRole(user, ROLES.USER, ROLES.ROOM_MANAGER) && user.requestApprover === true);
export const isReadOnlyViewer = (user) => hasRole(user, ROLES.VIEWER);
