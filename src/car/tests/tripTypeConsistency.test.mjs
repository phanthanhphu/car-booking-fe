import assert from 'node:assert/strict';
import fs from 'node:fs';
import { journeyTypeLabel, journeyLegLabel } from '../carTripUtils.js';
import { approvalTripType } from '../approvalSummary.js';
for (const [b,type,leg] of [[{roundTrip:false},'One Way','One Way'],[{roundTrip:true},'Round Trip','Outbound leg'],[{roundTrip:true,parentRequestId:'a'},'Round Trip','Return leg'],[{roundTrip:null},'Legacy trip','Legacy trip']]) {
  assert.equal(journeyTypeLabel(b),type);assert.equal(approvalTripType(b),type);assert.equal(journeyLegLabel(b),leg);
}
for (const name of ['MyCarBookingsPage.jsx','CarBookingTable.jsx','CarAssignmentsPage.jsx']) {
  const code=fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');assert.match(code,/['"]Trip type['"],uiText\(journeyTypeLabel\(/);assert.match(code,/['"]Trip leg['"],journeyTypeLabel\(/);assert.doesNotMatch(code,/['"]Trip type['"],uiText\(journeyLegLabel\(/);
}
console.log('PASS: trip type / trip leg consistent in requester, shared trips, dispatch and approval');
