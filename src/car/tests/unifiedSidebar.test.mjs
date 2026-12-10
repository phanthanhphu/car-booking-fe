import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canManageCars,canReviewCars,canManageUsers} from '../../auth/roles.js';
const source=readFileSync(new URL('../../layout/DashboardLayout.jsx',import.meta.url),'utf8');
assert.match(source,/const canManageFleet = canManageCars\(user\)/);
assert.equal((source.match(/\bcanManageFleet\b/g)||[]).length,2,'fleet role must only determine menu grouping');
assert.match(source,/\{canManageFleet \? <>/);
assert.doesNotMatch(source,/\bisAdmin\b/);
assert.match(source,/bgcolor: '#1E3A52', backgroundImage: 'none'/);
assert.match(source,/color: selected \? '#FFFFFF' : '#E0EAF0'/);
assert.match(source,/bgcolor: '#35617D'/);
assert.match(source,/color: selected \? '#FFFFFF' : '#C3D6E2'/);
assert.match(source,/x\.section === 'Booking' && \(!x\.roles \|\| x\.roles\.includes\(user\?\.role\)\)/);
assert.match(source,/x\.path === '\/manager-approvals' \? canReviewCars\(user\) : x\.roles\?\.includes\(user\?\.role\)/);
assert.match(source,/x\.section === 'Admin' && x\.roles\?\.includes\(user\?\.role\)/);
for(const role of ['ADMIN','CAR_MANAGER','USER','ROOM_MANAGER','VIEWER']) {
 for(const requestApprover of [false,true]) {
  const user={role,requestApprover,enabled:true,active:true};
  const fleet=['ADMIN','CAR_MANAGER'].includes(role);
  assert.equal(canManageCars(user),fleet);
  assert.equal(canReviewCars(user),fleet||(requestApprover&&['USER','ROOM_MANAGER'].includes(role)));
  assert.equal(canManageUsers(user),role==='ADMIN');
 }
}
console.log('PASS: shared sidebar colors, selected/hover styling independent of role, unchanged navigation permission filters and fleet grouping');
