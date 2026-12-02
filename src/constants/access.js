export const ROLES=Object.freeze({USER:'USER',VIEWER:'VIEWER',ROOM_MANAGER:'ROOM_MANAGER',CAR_MANAGER:'CAR_MANAGER',ADMIN:'ADMIN'});
export const ROLE_OPTIONS=Object.freeze([
 {value:'USER',label:'USER - Requester'},
 {value:'VIEWER',label:'VIEWER - Read Only'},
 {value:'ROOM_MANAGER',label:'MANAGER - Approver'},
 {value:'CAR_MANAGER',label:'Car Booking Manager'},
 {value:'ADMIN',label:'ADMIN - System Administrator'}
]);
export const CAR_MANAGEMENT_ROLES=Object.freeze([ROLES.ADMIN,ROLES.CAR_MANAGER]);
export const CAR_APPROVAL_ROLES=Object.freeze([...CAR_MANAGEMENT_ROLES,ROLES.ROOM_MANAGER]);
export const CAR_REQUESTER_ROLES=Object.freeze([ROLES.USER,...CAR_APPROVAL_ROLES]);
export const ACCESS_ROLES=Object.freeze({DASHBOARD:['ADMIN','ROOM_MANAGER'],MANAGEMENT:['VIEWER','ROOM_MANAGER','ADMIN'],USERS:['ADMIN']});
