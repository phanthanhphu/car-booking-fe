import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canEndCarTrip,canManageUsers} from '../../auth/roles.js';
for (const role of ['ADMIN','CAR_MANAGER','USER','ROOM_MANAGER','VIEWER']) {
  const user={role,enabled:true,active:true,requestApprover:true};
  assert.equal(canEndCarTrip(user),['ADMIN','CAR_MANAGER'].includes(role),role);
  assert.equal(canManageUsers(user),role==='ADMIN',role);
  assert.equal(canEndCarTrip({...user,enabled:false}),false);
  assert.equal(canEndCarTrip({...user,active:false}),false);
}
assert.equal(canEndCarTrip(null),false);
const page=readFileSync(new URL('../CarAssignmentsPage.jsx',import.meta.url),'utf8');
assert.match(page,/const canEnd=canEndCarTrip\(user\)/);
assert.match(page,/const canReset=canManageUsers\(user\) && dispatch\?\.testResetEnabled===true/);
assert.match(page,/canEnd\?<Button[^>]+/);
assert.match(page,/trip=\{canEnd\?trips\.find/);
console.log('Dispatch END role and reset separation assertions PASS');
