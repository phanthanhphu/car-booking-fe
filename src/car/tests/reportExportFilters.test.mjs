import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterCarBookingRows } from '../carBookingFilters.js';
import { buildCarReportExcel, reportColumns, reportFileName } from '../carReportExcel.js';
import { paginate } from '../pagination.js';
import { formatDateTime } from '../../utils/date.js';
const rows = Array.from({length: 25}, (_, i) => ({
  id: String(i), requesterName: i < 17 ? 'Nguyễn Văn A' : 'Trần Văn B',
  status: i < 12 || i >= 17 ? 'COMPLETED' : 'ASSIGNED',
  pickupLocation: 'Office', destination: i < 17 ? 'Factory 1' : 'Factory 2',
  purpose: 'Work', assignedVehiclePlate: i < 17 ? '43A-12345' : '43A-99999',
  pickupAt: '2026-12-03T08:00:00', passengers: 1,
}));
assert.equal(filterCarBookingRows(rows).length, 25);
assert.equal(filterCarBookingRows(rows,{status:'ASSIGNED'}).length,5);
assert.equal(filterCarBookingRows(rows,{search:'  NGUYỄN VĂN A  '}).length,17);
assert.equal(filterCarBookingRows(rows,{search:'factory 2'}).length,8);
assert.equal(filterCarBookingRows(rows,{search:'43a-12345'}).length,17);
assert.equal(filterCarBookingRows(rows,{search:'nonexistent'}).length,0);
const filtered = filterCarBookingRows(rows,{search:'Nguyễn Văn A',status:'COMPLETED'});
assert.equal(filtered.length,12);
assert.equal(paginate(filtered,0,10).rows.length,10);
assert.equal(paginate(filtered,1,10).rows.length,2);
const blob=buildCarReportExcel(filtered,{search:'Nguyễn Văn A',statusLabel:'Completed',formatDateTime});
// The XLSX generator uses uncompressed ZIP entries, making sheet XML searchable.
const data=new TextDecoder().decode(await blob.arrayBuffer());
assert.equal((data.match(/<row r="\d+" ht=/g)||[]).length,14); // 2 header rows + 12 matching records
assert.equal((data.match(/<t xml:space="preserve">Nguyễn Văn A<\/t>/g)||[]).length,12);
assert.equal((data.match(/<t xml:space="preserve">COMPLETED<\/t>/g)||[]).length,12);
assert.ok(!data.includes('Trần Văn B'));
assert.ok(!data.includes('>ASSIGNED<'));
assert.ok(data.includes('Matching legs: 12'));
assert.ok(data.includes('Search: Nguyễn Văn A'));
assert.equal(reportColumns.length,19); // concise dispatcher-focused trip statistics columns
assert.ok(data.includes('<autoFilter ref="A2:S14"/>'));
assert.ok(data.includes('Actual start'));
assert.ok(data.includes('Actual end'));
assert.ok(data.includes('Notes / Reason'));
assert.ok(!data.includes('Approved by (ID)'));
assert.ok(!data.includes('Auto ended')); // backend never auto-finishes trips
const page=readFileSync(new URL('../CarReportsPage.jsx',import.meta.url),'utf8');
const table=readFileSync(new URL('../CarBookingTable.jsx',import.meta.url),'utf8');
assert.ok(page.includes('buildDriverSummaryExcel(allowanceRows,'));
assert.ok(page.includes('DriverSummaryTable'));
assert.ok(table.includes('localFilters?.filteredRows ?? filterCarBookingRows'));
assert.ok(table.includes('remote || localFilters || {}'));
assert.match(reportFileName('en'),/^BSL_Trip_Statistics_Report_\d{8}_\d{4}\.xlsx$/);
assert.match(reportFileName('vi'),/^BSL_Bao_Cao_Thong_Ke_Chuyen_Di_\d{8}_\d{4}\.xlsx$/);
console.log('Report filter + Excel regression passed');
