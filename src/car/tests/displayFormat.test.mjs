// Run with node --experimental-default-type=module frontend/src/car/tests/displayFormat.test.mjs
import assert from 'node:assert/strict';
import { formatDateTime, formatDate, formatTime, dateKey, formatDateTimeInText } from '../../utils/date.js';
import { auditDisplay } from '../auditDisplay.js';
let n=0;
function eq(a,b){assert.equal(a,b);n++;}
const id='37612c26-23c9-4053-a289-a256c4fb4049', oid='6b0e23ffa911c53786a9df88';
eq(formatDateTime('2026-12-01T09:00'),'01/12/2026 09:00');
eq(formatDateTime('2026-12-01T07:51:14.544721200'),'01/12/2026 07:51');
eq(formatDateTime('2026-12-01T02:00:00Z'),'01/12/2026 09:00');
eq(formatDateTime('2026-11-30T20:00:00Z'),'01/12/2026 03:00');
eq(formatDateTime('2026-12-01T10:00:00+08:00'),'01/12/2026 09:00');
eq(formatDateTime('2026-12-01T00:00'),'01/12/2026 00:00');
eq(formatDate('2026-12-01'),'01/12/2026');eq(formatTime('9:00'),'09:00');
eq(formatTime('23:59:50'),'23:59');eq(formatDateTime(null),'-');eq(formatDateTime('not a date'),'-');
eq(dateKey('2026-12-01T09:00'),'2026-12-01');
eq(formatDateTimeInText('Departure: 2026-12-01T09:00; Arrival: 2026-12-01T10:00'),'Departure: 01/12/2026 09:00; Arrival: 01/12/2026 10:00');
eq(auditDisplay(`29A-12345 / Nguyễn Văn Hùng / Trip: ${id}; Schedule: 2026-12-01T09:00 – 2026-12-01T10:00`),'29A-12345 / Nguyễn Văn Hùng; Schedule: 01/12/2026 09:00 – 01/12/2026 10:00');
eq(auditDisplay('Driver reported completion at 2026-12-01T07:51:14.544721200. Recorded at 2026-12-01T07:51:14.544721200.'),'Driver reported completion at 01/12/2026 07:51. Recorded at 01/12/2026 07:51.');
eq(auditDisplay(`Before: Vehicle: 29A-12345 (${oid}); Driver: Nguyễn Văn Hùng (${id})`),'Before: Vehicle: 29A-12345; Driver: Nguyễn Văn Hùng');
eq(auditDisplay(`Trip: return-schedule-${id}-2026-12-13; Pickup: 2026-12-13T07:49`),'Pickup: 13/12/2026 07:49');
for(const label of ['Request ID','Trip ID','Vehicle ID','Driver ID','Schedule ID','Schedule','Reference','Outbound','Previous trip']) eq(auditDisplay(`${label}: ${oid}`),'');
eq(auditDisplay('Schedule: 2026-12-01T09:00 – 2026-12-01T10:00'),'Schedule: 01/12/2026 09:00 – 01/12/2026 10:00');
eq(auditDisplay('Manager: manager@example.com; Reason: Go'),'Manager: manager@example.com; Reason: Go');
eq(auditDisplay(`Before: Trip: ${id}; Vehicle: 29A-12345 (${id}); After: Trip: ${id}; Vehicle: 29A-56789 (${id})`),'Before: Vehicle: 29A-12345; After: Vehicle: 29A-56789');
eq(auditDisplay(''), '');
console.log(`${n} display assertions PASS (TZ=${process.env.TZ||'default'})`);
