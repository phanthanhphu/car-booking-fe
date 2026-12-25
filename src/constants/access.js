export const ROLES=Object.freeze({USER:'USER',VIEWER:'VIEWER',ROOM_MANAGER:'ROOM_MANAGER',CAR_MANAGER:'CAR_MANAGER',CAR_DISPATCHER:'CAR_DISPATCHER',ADMIN:'ADMIN'});
// Display labels only. Persisted role values and permission checks remain unchanged.
export const ROLE_OPTIONS=Object.freeze([
 {value:'USER',label:'Employee',labelVi:'Nhân viên'},
 {value:'VIEWER',label:'Viewer',labelVi:'Chỉ xem'},
 {value:'ROOM_MANAGER',label:'Department Manager',labelVi:'Trưởng phòng'},
 {value:'CAR_DISPATCHER',label:'Car Dispatcher',labelVi:'Nhân viên điều xe'},
 {value:'CAR_MANAGER',label:'Car Dispatch Manager',labelVi:'Trưởng bộ phận điều phối'},
 {value:'ADMIN',label:'Administrator',labelVi:'Quản trị viên'}
]);
export function roleDisplayLabel(role, language='en') {
 const value=role==='MANAGER'?'ROOM_MANAGER':role;
 const option=ROLE_OPTIONS.find(item=>item.value===value);
 return option ? (language==='vi'?option.labelVi:option.label) : role;
}
export const CAR_MANAGEMENT_ROLES=Object.freeze([ROLES.ADMIN,ROLES.CAR_MANAGER,ROLES.CAR_DISPATCHER]);
export const CAR_DISPATCH_REVIEW_ROLES=Object.freeze([ROLES.ADMIN,ROLES.CAR_MANAGER]);
export const CAR_APPROVAL_ROLES=Object.freeze([ROLES.ADMIN,ROLES.CAR_MANAGER,ROLES.ROOM_MANAGER]);
export const CAR_REQUESTER_ROLES=Object.freeze([ROLES.USER,ROLES.CAR_DISPATCHER,...CAR_APPROVAL_ROLES]);
export const ACCESS_ROLES=Object.freeze({DASHBOARD:['ADMIN','ROOM_MANAGER'],MANAGEMENT:['VIEWER','ROOM_MANAGER','ADMIN'],USERS:['ADMIN']});
