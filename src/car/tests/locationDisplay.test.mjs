import assert from 'node:assert/strict';
import {splitLocation,compactSchedule} from '../locationDisplay.js';
assert.deepEqual(splitLocation('Văn Phòng Quận 7 — 115 Hoàng Trọng Mậu'),{name:'Văn Phòng Quận 7',address:'115 Hoàng Trọng Mậu'});
assert.deepEqual(splitLocation('Office - Building A'),{name:'Office - Building A',address:''});
assert.deepEqual(splitLocation({name:'Office',address:'Street'}),{name:'Office',address:'Street'});
assert.deepEqual(splitLocation('Office — A — B'),{name:'Office',address:'A — B'});
assert.equal(compactSchedule('11/12/2026 15:00','11/12/2026 16:00'),'11/12/2026 · 15:00 – 16:00');
assert.equal(compactSchedule('11/12/2026 23:00','12/12/2026 01:00'),'11/12/2026 23:00 → 12/12/2026 01:00');
console.log('PASS: location snapshots, legacy names, structured locations, same-day/overnight ranges');
