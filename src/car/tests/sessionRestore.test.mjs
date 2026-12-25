import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSessionRestorer } from '../../auth/sessionRestore.js';

function setup(loadUser) {
  let token = 'saved-token';
  let nextTimer = 0;
  const timers = new Map();
  const events = [];
  const restorer = createSessionRestorer({
    readToken: () => token,
    loadUser,
    onVerified: user => { events.push(['verified', user]); return user; },
    onEmpty: () => events.push(['empty']),
    onInvalid: () => { token = null; events.push(['invalid']); },
    schedule: cb => { timers.set(++nextTimer, cb); return nextTimer; },
    unschedule: id => timers.delete(id)
  });
  return { ...restorer, events, timers, token: () => token, setToken: value => {token=value;},
    async tick() { const entries=[...timers.values()];timers.clear(); for(const cb of entries)cb();await Promise.resolve();await Promise.resolve(); }
  };
}

test('session survives network failure and 503 while backend starts', async () => {
  let attempts = 0;
  const s=setup(async()=>{
    if(++attempts===1)throw new TypeError('Failed to fetch');
    if(attempts===2)throw Object.assign(new Error('Unavailable'),{status:503});
    return {id:'employee',role:'USER'};
  });
  await s.refresh();
  assert.equal(s.token(),'saved-token');assert.equal(s.timers.size,1);assert.deepEqual(s.events,[]);
  await s.tick();
  assert.equal(s.token(),'saved-token');assert.equal(s.timers.size,1);assert.deepEqual(s.events,[]);
  await s.tick();
  assert.deepEqual(s.events,[['verified',{id:'employee',role:'USER'}]]);assert.equal(s.timers.size,0);
});

test('restart with valid JWT restores verified user',async()=>{
  const s=setup(async()=>({id:'employee',role:'ROOM_MANAGER'}));
  assert.deepEqual(await s.refresh(),{id:'employee',role:'ROOM_MANAGER'});
  assert.equal(s.timers.size,0);
});

test('expired, revoked or forbidden JWT does not bypass authentication',async()=>{
  for(const status of [401,403]){
    const s=setup(async()=>{throw Object.assign(new Error('Denied'),{status});});
    await s.refresh();assert.equal(s.token(),null);assert.deepEqual(s.events,[['invalid']]);assert.equal(s.timers.size,0);
  }
});

test('logout cancels retry and a late response cannot restore old session',async()=>{
  let finish;
  const s=setup(()=>new Promise(resolve=>{finish=resolve;}));
  const pending=s.refresh();s.setToken(null);finish({id:'old'});await pending;
  assert.deepEqual(s.events,[]);
  const retry=setup(async()=>{throw new TypeError('offline');});
  await retry.refresh();retry.cancel();await retry.tick();assert.equal(retry.timers.size,0);
});

test('late response from previous account cannot replace new account',async()=>{
  let finish;
  const s=setup(()=>new Promise(resolve=>{finish=resolve;}));
  const pending=s.refresh();s.setToken('another-account');finish({id:'old'});await pending;
  assert.deepEqual(s.events,[]);
});

test('without a JWT no request is made',async()=>{
  const s=setup(async()=>{throw new Error('must not call');});s.setToken(null);await s.refresh();
  assert.deepEqual(s.events,[['empty']]);assert.equal(s.timers.size,0);
});
