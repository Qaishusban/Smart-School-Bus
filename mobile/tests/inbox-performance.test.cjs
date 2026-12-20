const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');

function load(file, deps = {}) {
  const source = fs.readFileSync(path.join(__dirname, '../src', file + '.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const result = {};
  Function('exports', 'require', outputText)(result, name => {
    if (!(name in deps)) throw new Error('Unexpected module ' + name);
    return deps[name];
  });
  return result;
}

test('inbox refreshes coalesce push/poll/manual requests without overlap', async () => {
  const { createInboxRefreshGate } = load('hooks/inboxRefreshGate');
  let release, started;
  const ready = new Promise(resolve => { started = resolve; });
  const calls = [];
  const gate = createInboxRefreshGate(async manual => {
    calls.push(manual);
    if (calls.length === 1) await new Promise(resolve => { release = resolve; started(); });
  }, () => true);
  const first = gate.refresh(false);
  await ready;
  const second = gate.refresh(false);
  const third = gate.refresh(true);
  assert.equal(first, second);
  assert.equal(second, third);
  assert.deepEqual(calls, [false]);
  release();
  await first;
  assert.deepEqual(calls, [false, true]);
});

test('inbox gate skips background, stops on blur and recovers from errors', async () => {
  const { createInboxRefreshGate } = load('hooks/inboxRefreshGate');
  let visible = false;
  let count = 0;
  const gate = createInboxRefreshGate(async () => {
    count++;
    if (count === 1) throw new Error('network');
  }, () => visible);
  await gate.refresh();
  assert.equal(count, 0);
  visible = true;
  await assert.rejects(gate.refresh(), /network/);
  await gate.refresh();
  assert.equal(count, 2);
  gate.stop();
  await gate.refresh();
  assert.equal(count, 2);
});

test('parent inbox scopes by one authenticated dashboard RPC and excludes foreign, inactive and duplicate students', async () => {
  const calls = [];
  const svc = load('services/parentNotificationService', {
    '../lib/supabase': { supabase: { rpc: async (name, args) => {
      calls.push([name, args]);
      return { data: { ok: true, parent: { id: 'p', school_id: 'school' }, students: [
        { id: 'a', school_id: 'school' }, { id: 'a', school_id: 'school' },
        { id: 'foreign', school_id: 'other' }, { id: 'inactive', school_id: 'school', is_active: false },
      ] } };
    } } },
    './liveSession': { pinFor: () => 'session' },
  });
  assert.deepEqual(await svc.getParentNotificationScope('p'), { studentIds: ['a'], schoolIds: ['school'] });
  assert.deepEqual(calls, [['parent_dashboard', { p_token: 'session' }]]);
});

test('parent inbox discards results after session change', async () => {
  let token = 'session';
  const svc = load('services/parentNotificationService', {
    '../lib/supabase': { supabase: { rpc: async () => {
      token = 'another';
      return { data: { ok: true, parent: { id: 'p', school_id: 'school' }, students: [] } };
    } } },
    './liveSession': { pinFor: () => token },
  });
  await assert.rejects(svc.getParentNotificationScope('p'), /Invalid parent session/);
});

test('parent notification queries run concurrently and retain de-duplication and ordering', async () => {
  let active = 0, peak = 0;
  const row = id => ({ id, created_at: '2026-12-20T12:00:00Z', title: 'Test' });
  const supabase = { from: () => ({
    select() { return this; },
    eq() { this.rows = [row('a')]; return this; },
    in() { this.rows = [row('a'), {...row('b'), created_at: '2026-12-20T13:00:00Z'}]; return this; },
    order() { return this; },
    limit() { active++; peak = Math.max(peak, active); return new Promise(resolve => setImmediate(() => {
      active--; resolve({ data: this.rows, error: null });
    })); },
  }) };
  const svc = load('services/parentNotificationService', { '../lib/supabase': { supabase }, './liveSession': { pinFor: () => 'session' } });
  assert.deepEqual((await svc.getParentBusNotifications('p', ['s'])).map(row => row.id), ['b', 'a']);
  assert.equal(peak, 2);
});
