import {test} from 'node:test';
import assert from 'node:assert/strict';
import {correctionTimes} from '../completedTimes.js';
const at=t=>'2026-12-17T'+t;
const data={moments:[
  {key:'a',arrivalAt:null,departureAt:at('08:00:00.125')},
  {key:'b',arrivalAt:at('09:00:00'),departureAt:at('09:30:00')},
  {key:'c',arrivalAt:at('10:00:00'),departureAt:null}
]};
const check=edits=>correctionTimes(data,edits,Date.parse('2026-12-17T12:00:00+07:00'));
test('Resource and location changes alone do not overwrite actual times',()=>{
  const r=check({vehicleId:'v2',driverId:'d2',stop1:'new'});
  assert.equal(r.changed,false);assert.deepEqual(r.moments,data.moments);
});
test('Editing a stop and its time keeps original keys and untouched precision',()=>{
  const r=check({stop1:'new',arrivalAt1:at('09:15'),departureAt1:at('09:35:15')});
  assert.equal(r.changed,true);assert.deepEqual(r.errors,[]);
  assert.equal(r.moments[0].departureAt,data.moments[0].departureAt);
  assert.deepEqual(r.moments[1],{key:'b',arrivalAt:at('09:15:00'),departureAt:at('09:35:15')});
});
test('Restoring displayed seconds keeps original fractional seconds',()=>{
  assert.equal(check({departureAt0:at('08:00:00')}).changed,false);
});
test('Existing arrival cannot be erased',()=>{
  assert.equal(check({arrivalAt2:''}).errors[0].code,'missing');
});
test('Arrival cannot be before departure from previous stop',()=>{
  assert.equal(check({arrivalAt2:at('09:25')}).errors[0].code,'order');
});
test('Future actual times are rejected using Vietnam time',()=>{
  assert.equal(check({arrivalAt2:at('12:00:01')}).errors[0].code,'future');
});
test('Missing times may be supplied on a completed trip',()=>{
  const original={moments:[{key:'x'},{key:'y'}]};
  const r=correctionTimes(original,{departureAt0:at('09:00'),arrivalAt1:at('10:00')},at('11:00'));
  assert.equal(r.changed,true);assert.deepEqual(r.errors,[]);
});
