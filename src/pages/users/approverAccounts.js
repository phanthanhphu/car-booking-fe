export const normalizeEmail = value => String(value ?? '').trim().toLowerCase();
export function accountMap(users) {
  return new Map(users.filter(u=>normalizeEmail(u.email)).map(u=>[normalizeEmail(u.email),u]));
}
export function approvalAccountStatus(employee, accounts) {
  const u=accounts.get(normalizeEmail(employee.email));
  if(!u) return 'MISSING';
  return u.enabled===true && u.role && u.role!=='VIEWER' ? 'READY' : 'UNAVAILABLE';
}
export const canAssignApprover = (employee, accounts) => !employee.approvalGranted && accounts.get(normalizeEmail(employee.email))?.requestApprover!==true && Boolean(normalizeEmail(employee.email)) && approvalAccountStatus(employee,accounts)!=='UNAVAILABLE';

// Account-only Department Managers have no HR record to revoke; change their role instead.
export const canRevokeApprover = (employee, employees) => employees.some(e=>normalizeEmail(e.email)===normalizeEmail(employee.email));
