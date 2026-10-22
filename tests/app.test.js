// Glass Hydration Nudge — pure-logic tests (node --test).
// Run from the app dir: node --test tests/app.test.js
const assert = require('assert');
const test = require('node:test');
const H = require('../app.js');

test('module exports expected surface', () => {
  assert.ok(H);
  assert.ok(Array.isArray(H.TIPS) && H.TIPS.length >= 4);
  assert.ok(H.QUIET_PRESETS);
  assert.strictEqual(typeof H.createScheduler, 'function');
  assert.strictEqual(typeof H.createLog, 'function');
  assert.strictEqual(typeof H.inQuietHours, 'function');
  assert.strictEqual(typeof H.formatGlasses, 'function');
});

test('default interval is 60 min and clamps to 5..180', () => {
  assert.strictEqual(H.DEFAULT_INTERVAL, 60);
  assert.strictEqual(H.clampInterval(0), 5);
  assert.strictEqual(H.clampInterval(-9), 5);
  assert.strictEqual(H.clampInterval(NaN), 5);
  assert.strictEqual(H.clampInterval(999), 180);
  assert.strictEqual(H.clampInterval(45), 45);
});

test('formatClock and formatGlasses', () => {
  assert.strictEqual(H.formatClock(0), '00:00');
  assert.strictEqual(H.formatClock(65), '01:05');
  assert.strictEqual(H.formatClock(3599), '59:59');
  assert.strictEqual(H.formatGlasses(0), '0 glasses');
  assert.strictEqual(H.formatGlasses(1), '1 glass');
  assert.strictEqual(H.formatGlasses(3), '3 glasses');
});

test('inQuietHours overnight (23:00-07:00)', () => {
  const q = H.QUIET_PRESETS.night;
  assert.strictEqual(H.inQuietHours(23 * 60, q), true);
  assert.strictEqual(H.inQuietHours(23 * 60 + 30, q), true);
  assert.strictEqual(H.inQuietHours(7 * 60, q), false);
  assert.strictEqual(H.inQuietHours(6 * 60 + 59, q), true);
  assert.strictEqual(H.inQuietHours(12 * 60, q), false);
  assert.strictEqual(H.inQuietHours(7 * 60 + 1, q), false);
});

test('inQuietHours off (start===end)', () => {
  assert.strictEqual(H.inQuietHours(12 * 60, H.QUIET_PRESETS.none), false);
  assert.strictEqual(H.inQuietHours(0, H.QUIET_PRESETS.none), false);
  assert.strictEqual(H.inQuietHours(23 * 60), false); // default quiet = off
});

test('scheduler initial state idle', () => {
  const s = H.createScheduler(60, 'night');
  assert.strictEqual(s.status, 'idle');
  assert.strictEqual(s.nextDue, 0);
  assert.strictEqual(s.lastTip, -1);
  assert.strictEqual(s.history.length, 0);
  assert.strictEqual(s.nextTip(), H.TIPS[0]);
  assert.strictEqual(s.currentTip(), null);
});

test('scheduler fires a tip at the interval boundary', () => {
  const clk = H.manualClock(0);
  const s = H.createScheduler(5, 'none', clk); // 300s
  s.start();
  assert.strictEqual(s.nextDue, 300);

  clk.advance(150);
  let r = s.tick();
  assert.strictEqual(r.fired, false);
  assert.ok(Math.abs(r.remaining - 150) < 1e-6);
  assert.ok(Math.abs(r.fraction - 0.5) < 1e-9);

  clk.advance(150); // due
  r = s.tick();
  assert.strictEqual(r.fired, true);
  assert.strictEqual(r.tip, H.TIPS[0]);
  assert.strictEqual(r.remaining, 0);
  assert.strictEqual(r.fraction, 1);
  assert.strictEqual(s.history.length, 1);
  assert.strictEqual(s.lastTip, 0);
  assert.strictEqual(s.nextDue, 600);
});

test('scheduler cycles tips and wraps', () => {
  const clk = H.manualClock(0);
  const s = H.createScheduler(5, 'none', clk);
  s.start();
  for (let i = 0; i < H.TIPS.length; i++) {
    clk.advance(300);
    const r = s.tick();
    assert.strictEqual(r.fired, true);
    assert.strictEqual(r.tip, H.TIPS[i % H.TIPS.length]);
  }
  clk.advance(300);
  assert.strictEqual(s.tick().tip, H.TIPS[0]); // wrap
});

test('scheduler suppresses during quiet and delays the fire', () => {
  const clk = H.manualClock(0);
  const wall = (e) => Math.floor((Number(e) || 0) / 60) % 1440;
  const s = H.createScheduler(5, 'none', clk, wall);
  s.setQuiet('none');
  s.quiet = { start: 540, end: 600 }; // 09:00-10:00
  s.start();
  assert.strictEqual(s.nextDue, 300);

  clk.advance(570 * 60); // 09:30 -> wall minute 570 (quiet), past due
  let r = s.tick();
  assert.strictEqual(r.fired, false);
  assert.strictEqual(r.suppressed, true);
  assert.strictEqual(r.quieted, true);
  assert.strictEqual(s.nextDue, 300); // due NOT rolled forward while quiet
  assert.strictEqual(s.history.length, 0);

  clk.advance(1200 * 60); // 20:00 -> wall 1200 (not quiet), still past overdue
  r = s.tick();
  assert.strictEqual(r.fired, true);
  assert.ok(r.tip.length > 0);
});

test('currentRest fraction and quiet flag; idle guard', () => {
  const clk = H.manualClock(0);
  const s = H.createScheduler(5, 'none', clk);
  let rest = s.currentRest(); // idle
  assert.strictEqual(rest.fraction, 0);
  assert.strictEqual(rest.remaining, 0);

  s.start();
  rest = s.currentRest();
  assert.strictEqual(rest.total, 300);
  assert.strictEqual(rest.remaining, 300);
  assert.strictEqual(rest.fraction, 0);
  assert.strictEqual(rest.quieted, false);

  clk.advance(75);
  rest = s.currentRest();
  assert.strictEqual(rest.remaining, 225);
  assert.ok(Math.abs(rest.fraction - 75 / 300) < 1e-9);
});

test('pause stops firing', () => {
  const clk = H.manualClock(0);
  const s = H.createScheduler(5, 'none', clk);
  s.start(); s.start(); // idempotent
  assert.strictEqual(s.status, 'active');
  s.pause();
  assert.strictEqual(s.status, 'paused');
  clk.advance(300);
  assert.strictEqual(s.tick().fired, false);
  assert.strictEqual(s.history.length, 0);
});

test('reset clears state', () => {
  const clk = H.manualClock(0);
  const s = H.createScheduler(5, 'none', clk);
  s.start();
  clk.advance(300); s.tick();
  clk.advance(300); s.tick();
  assert.strictEqual(s.history.length, 2);
  s.reset();
  assert.strictEqual(s.history.length, 0);
  assert.strictEqual(s.lastTip, -1);
  assert.strictEqual(s.nextDue, 0);
  assert.strictEqual(s.status, 'idle');
});

test('setQuiet toggles preset', () => {
  const s = H.createScheduler(60, 'night');
  assert.strictEqual(s.quietLabel, 'night');
  s.setQuiet('sleep');
  assert.strictEqual(s.quietLabel, 'sleep');
  assert.deepStrictEqual(s.quiet, H.QUIET_PRESETS.sleep);
  s.setQuiet('none');
  assert.strictEqual(s.quiet.start, 0);
  assert.strictEqual(s.quiet.end, 0);
});

test('setQuiet and toState/fromState round-trip config', () => {
  const clk = H.manualClock(0);
  const wall = () => 720;
  const s = H.createScheduler(5, 'night', clk, wall);
  s.start();
  clk.advance(300); s.tick();
  const snap = s.toState();
  assert.strictEqual(snap.history.length, 1);
  assert.strictEqual(snap.interval, 5);
  assert.strictEqual(snap.quietLabel, 'night');

  const s2 = H.createScheduler(60, 'none');
  s2.fromState(snap);
  assert.strictEqual(s2.history.length, 1);
  assert.strictEqual(s2.lastTip, 0);
  assert.strictEqual(s2.interval, 5);
  assert.strictEqual(s2.quietLabel, 'night');
  assert.deepStrictEqual(s2.toState(), snap);
});

test('water log: add increments and clamps negatives', () => {
  const clk = H.manualClock(0);
  const log = H.createLog(8, clk);
  assert.strictEqual(log.count, 0);
  assert.strictEqual(log.goal, 8);
  assert.strictEqual(log.fraction, 0);

  log.add();
  assert.strictEqual(log.count, 1);
  log.add(2);
  assert.strictEqual(log.count, 3);
  log.add();
  assert.strictEqual(log.count, 4);
  log.add(-10);
  assert.strictEqual(log.count, 0); // clamped
});

test('water log: day rollover resets count but keeps goal', () => {
  const clk = H.manualClock(0); // day 0
  const log = H.createLog(8, clk);
  log.add(5);
  assert.strictEqual(log.count, 5);
  assert.strictEqual(log.day, 0);

  clk.advance(86400); // day 1
  assert.strictEqual(H.dayOf(clk.now()), 1);
  log.add(); // new day -> reset then +1
  assert.strictEqual(log.count, 1);
  assert.strictEqual(log.day, 1);
  assert.strictEqual(log.goal, 8);
  assert.strictEqual(log.fraction, 1 / 8);
});

test('water log: reset and setGoal and toJSON/fromJSON round-trip', () => {
  const clk = H.manualClock(0);
  const log = H.createLog(8, clk);
  log.add(); log.add(2);
  assert.strictEqual(log.count, 3);
  log.reset();
  assert.strictEqual(log.count, 0);

  log.add(4);
  log.setGoal(4);
  assert.strictEqual(log.goal, 4);
  assert.strictEqual(log.fraction, 1); // 4/4

  const snap = log.toJSON();
  assert.deepStrictEqual(snap, { day: 0, count: 4, goal: 4 });

  const log2 = H.createLog(8, clk);
  log2.fromJSON(snap);
  assert.strictEqual(log2.count, 4);
  assert.strictEqual(log2.goal, 4);
  assert.strictEqual(log2.day, 0);
  assert.strictEqual(log2.fraction, 1);
  assert.deepStrictEqual(log2.toJSON(), snap);
});

test('privacy note present and non-medical', () => {
  assert.ok(/not medical advice/i.test(H.PRIVACY_NOTE));
});

test('changing interval after a fired nudge starts a fresh countdown', () => {
  const clk = H.manualClock(0);
  const s = H.createScheduler(5, 'none', clk).start();
  clk.advance(600); s.tick();
  clk.advance(60); s.setInterval(10);
  assert.strictEqual(s.currentRest().remaining, 600);
  assert.strictEqual(s.tick().fired, false);
});

test('daily count rolls over when read, saved or reset without an extra tap', () => {
  const clk = H.manualClock(0), log = H.createLog(8, clk);
  log.add(3); clk.advance(86400);
  assert.strictEqual(log.count, 0);
  assert.strictEqual(log.fraction, 0);
  assert.strictEqual(log.toJSON().day, H.dayOf(clk.now()));
  log.add(); clk.advance(86400); log.reset(); log.add();
  assert.strictEqual(log.count, 1);
});

test('daily rollover follows local midnight in non-UTC time zones', () => {
  const { spawnSync } = require('node:child_process');
  const script = `
    const assert = require('node:assert/strict');
    const H = require('./app.js');
    const start = new Date(2026, 9, 21, 23, 59).getTime() / 1000;
    const clk = H.manualClock(start), log = H.createLog(8, clk);
    log.add(2); clk.advance(120);
    assert.equal(log.count, 0);
    assert.equal(H.dayOf(start + 120) - H.dayOf(start), 1);
  `;
  for (const TZ of ['Europe/London', 'America/Los_Angeles', 'Asia/Tokyo']) {
    const result = spawnSync(process.execPath, ['-e', script], { cwd: require('node:path').join(__dirname, '..'), env: { ...process.env, TZ }, encoding: 'utf8' });
    assert.strictEqual(result.status, 0, result.stderr);
  }
});

test('invalid saved data and count adjustments cannot poison the log or scheduler', () => {
  const clk = H.manualClock(0), log = H.createLog(8, clk);
  log.fromJSON({day: H.dayOf(0), count: '3', goal: -5});
  assert.strictEqual(log.count, 0); assert.strictEqual(log.goal, 1);
  log.add(Infinity); assert.strictEqual(log.count, 0);
  log.add(2.8); assert.strictEqual(log.count, 2);
  const s = H.createScheduler(5, 'none', clk);
  s.fromState({status: 'broken', nextDue: 'bad', lastTip: 'bad', history: [null, {}], quietLabel: 'unknown'});
  assert.strictEqual(s.status, 'idle'); assert.strictEqual(s.nextDue, 0);
  assert.deepStrictEqual(s.history, []); assert.strictEqual(s.nextTip(), H.TIPS[0]);
});

test('overdue scheduler emits only one nudge after quiet hours', () => {
  const clk = H.manualClock(0);
  const s = H.createScheduler(5, 'none', clk).start();
  clk.advance(86400);
  assert.strictEqual(s.tick().fired, true);
  assert.strictEqual(s.tick().fired, false);
  assert.strictEqual(s.currentRest().remaining, 300);
});
