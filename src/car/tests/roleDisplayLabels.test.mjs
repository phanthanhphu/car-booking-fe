import assert from 'node:assert/strict';
import { ROLE_OPTIONS, roleDisplayLabel, CAR_MANAGEMENT_ROLES, CAR_DISPATCH_REVIEW_ROLES, CAR_APPROVAL_ROLES } from '../../constants/access.js';
const expected=[['USER','Employee','Nhân viên'],['VIEWER','Viewer','Chỉ xem'],['ROOM_MANAGER','Department Manager','Trưởng phòng'],['CAR_DISPATCHER','Car Dispatcher','Nhân viên điều xe'],['CAR_MANAGER','Car Dispatch Manager','Trưởng bộ phận điều phối'],['ADMIN','Administrator','Quản trị viên']];
assert.deepEqual(ROLE_OPTIONS.map(x=>[x.value,x.label,x.labelVi]),expected);
for(const [role,en,vi] of expected){ assert.equal(roleDisplayLabel(role,'en'),en); assert.equal(roleDisplayLabel(role,'vi'),vi); }
assert.equal(roleDisplayLabel('MANAGER'),'Department Manager');
assert.equal(roleDisplayLabel('UNKNOWN'),'UNKNOWN');
assert.ok(CAR_MANAGEMENT_ROLES.includes('CAR_DISPATCHER'));
assert.ok(!CAR_DISPATCH_REVIEW_ROLES.includes('CAR_DISPATCHER'));
assert.ok(CAR_DISPATCH_REVIEW_ROLES.includes('CAR_MANAGER'));
assert.ok(CAR_APPROVAL_ROLES.includes('ROOM_MANAGER'));
