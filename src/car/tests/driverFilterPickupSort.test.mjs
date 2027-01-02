import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterReportDrivers, optionsFor } from '../reportData.js';
import { buildDriverSummaryData, buildDriverSummaryExcel } from '../driverSummaryReport.js';
import { buildAllowanceExcel } from '../allowanceExcel.js';
import { pickupSortTime } from '../carTripUtils.js';

const fleet = [
  { id: 'a', fullName: 'Other A', leaveDates: [{ fromDate: '2026-12-01', toDate: '2026-12-02' }] },
  { id: 'b', fullName: 'Other B', leaveDates: [{ fromDate: '2026-12-03' }] },
  { id: 'c', fullName: 'UAT Driver 02', leaveDates: [] }
];
const trips = [{ driver: 'UAT Driver 02', province: 'HCM' }];
const [[key]] = optionsFor([{ driverId: 'c', assignedDriverName: 'UAT Driver 02' }], 'driver');
const fleetDrivers = filterReportDrivers(fleet, key);

test('driver selection excludes unrelated leave in UI and both XLSX summaries', async () => {
  const summary = buildDriverSummaryData(trips, [], { fleetDrivers });
  assert.equal(summary.leaveColTotals.AL, 0);
  assert.equal(summary.drivers.length, 1);
  for (const build of [buildDriverSummaryExcel, buildAllowanceExcel]) {
    const xml = new TextDecoder().decode(await build(trips, { fleetDrivers }).arrayBuffer());
    assert.match(xml, /UAT Driver 02/);
    assert.doesNotMatch(xml, /Other A|Other B/);
  }
});

test('all drivers, legacy name filter, duplicate names and leave-only days', () => {
  assert.equal(buildDriverSummaryData([], [], { fleetDrivers: filterReportDrivers(fleet, '') }).leaveColTotals.AL, 3);
  const selected = filterReportDrivers(fleet, 'label:Other A');
  assert.equal(buildDriverSummaryData([], [], { fleetDrivers: selected, from: '2026-12-02' }).leaveColTotals.AL, 1);
  assert.deepEqual(filterReportDrivers([...fleet, {id:'d',fullName:'UAT Driver 02'}], key), [fleet[2]]);
});

const at = hour => '2026-12-16T' + hour + ':00:00';
const leg = { pickupAt: at(13), pickupLocationId: 'stop', plannedStops: [{key:'id:stop', departureAt:at(15)}] };
test('sort by displayed stop departure in both directions without changing trip time', () => {
  const other = { pickupAt: at(14) };
  for (const sign of [1,-1]) {
    const rows = [leg,other].sort((a,b) => sign * (pickupSortTime(a)-pickupSortTime(b)));
    assert.equal(rows[0], sign === 1 ? other : leg);
  }
  assert.equal(leg.pickupAt, at(13));
});

test('draft, waiting return, missing time and explicit UTC offset', () => {
  assert.equal(pickupSortTime({...leg,dispatchDraft:true}), pickupSortTime({pickupAt:at(13)}));
  assert.equal(pickupSortTime({parentRequestId:'x',status:'APPROVED',preferredReturnAt:at(15)}),pickupSortTime(leg));
  assert.equal(pickupSortTime({}), -Infinity);
  assert.equal(pickupSortTime(leg), Date.parse('2026-12-16T08:00:00Z'));
});
