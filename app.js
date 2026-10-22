/**
 * Glass Hydration Nudge — core logic (nudge scheduler, quiet hours, one-tap
 * water-glass log with per-day rollover).
 *
 * Pure module: no DOM, no timers, no storage mutation. Safe to
 * `require('./app.js')` from Node tests. Browser exposes window.Hydrate (UMD).
 * Not medical advice — wellness coach only.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Hydrate = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // --- Nudge tips (hydration + screen-break; wellness, not medical) ------
  var TIPS = [
    'Time for a sip of water.',
    'Blink slowly and look away from the screen.',
    'Half a glass now — you are doing great.',
    'Stretch your arms and stand for a moment.',
    'Another glass? Your body thanks you.',
    '20-20-20: every 20 min, look 20 feet away for 20 seconds.'
  ];

  var QUIET_PRESETS = {
    'none':    { start: 0,            end: 0 },
    'night':   { start: 23 * 60,      end: 7 * 60 },   // 23:00 -> 07:00 (overnight)
    'sleep':   { start: 22 * 60,      end: 8 * 60 }     // 22:00 -> 08:00 (overnight)
  };

  var DEFAULT_INTERVAL = 60; // minutes between nudges
  var GOOGLE_GOAL = 8;       // default daily water-glass goal

  function wallMinutesFromLocal(epochSec) {
    var d = new Date(Math.floor(Number(epochSec) || 0) * 1000);
    return d.getHours() * 60 + d.getMinutes();
  }

  function inQuietHours(nowMinutes, quiet) {
    quiet = quiet || QUIET_PRESETS.none;
    var s = quiet.start, e = quiet.end;
    if (s === e) return false;
    nowMinutes = Number(nowMinutes) || 0;
    if (s < e) return nowMinutes >= s && nowMinutes < e;
    return nowMinutes >= s || nowMinutes < e;
  }

  function dayOf(nowSec) {
    var d = new Date((Number(nowSec) || 0) * 1000);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  }

  function formatHM(epochSec) {
    var d = new Date(Math.floor(Number(epochSec) || 0) * 1000);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function formatClock(seconds) {
    seconds = Math.max(0, Math.floor(Number(seconds) || 0));
    var mm = Math.floor(seconds / 60);
    var ss = seconds % 60;
    return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
  }

  function formatGlasses(count) {
    var n = Math.max(0, Math.floor(Number(count) || 0));
    return n + ' ' + (n === 1 ? 'glass' : 'glasses');
  }

  function clampInterval(min) {
    var n = parseInt(min, 10);
    if (isNaN(n) || n < 5) n = 5;
    if (n > 180) n = 180;
    return n;
  }

  function defaultClock() {
    return { now: function () { return Date.now() / 1000; } };
  }

  function manualClock(startSeconds) {
    var t = Number(startSeconds) || 0;
    return {
      now: function () { return t; },
      advance: function (secs) { t += Number(secs) || 0; return t; }
    };
  }

  // --- Nudge scheduler (interval + quiet hours + tip history) ------------
  function createScheduler(intervalMin, quietPreset, clock, wallFn) {
    var interval = clampInterval(intervalMin || DEFAULT_INTERVAL);
    var quiet = (quietPreset && QUIET_PRESETS[quietPreset]) ? QUIET_PRESETS[quietPreset] : QUIET_PRESETS.none;
    var quietLabel = (quietPreset && QUIET_PRESETS[quietPreset]) ? quietPreset : 'none';
    var clk = clock || defaultClock();
    var wall = wallFn || wallMinutesFromLocal;

    var st = {
      startedAt: 0, nextDue: 0, lastTip: -1, history: [], status: 'idle',
      intervalSec: interval * 60,
      cfg: { interval: interval, quiet: quiet, quietLabel: quietLabel }
    };

    function isQuiet(now) { return inQuietHours(wall(now), st.cfg.quiet); }

    var api = {
      tips: TIPS, clock: clk,
      get interval() { return st.cfg.interval; },
      get quiet() { return st.cfg.quiet; },
      set quiet(v) { st.cfg.quiet = v; },
      get quietLabel() { return st.cfg.quietLabel; },
      set quietLabel(v) { st.cfg.quietLabel = v; },
      get status() { return st.status; },
      get nextDue() { return st.nextDue; },
      get lastTip() { return st.lastTip; },
      get history() { return st.history; },
      get goal() { return GOOGLE_GOAL; },

      setInterval: function (min) {
        st.cfg.interval = clampInterval(min);
        st.intervalSec = st.cfg.interval * 60;
        if (st.status === 'active') { st.startedAt = clk.now(); st.nextDue = st.startedAt + st.intervalSec; }
        return api;
      },

      setQuiet: function (preset) {
        st.cfg.quietLabel = (preset && QUIET_PRESETS[preset]) ? preset : 'none';
        st.cfg.quiet = QUIET_PRESETS[st.cfg.quietLabel] || QUIET_PRESETS.none;
        return api;
      },

      start: function () {
        if (st.status === 'active') return api;
        if (st.status === 'idle' || st.status === 'paused') {
          st.startedAt = clk.now();
          st.nextDue = st.startedAt + st.intervalSec;
        }
        st.status = 'active';
        return api;
      },

      pause: function () {
        if (st.status !== 'active') return api;
        st.status = 'paused';
        return api;
      },

      reset: function () {
        st.startedAt = 0; st.nextDue = 0; st.lastTip = -1; st.history = []; st.status = 'idle';
        return api;
      },

      tick: function () {
        var now = clk.now();
        if (st.status !== 'active') return { fired: false, tip: null, suppressed: false, remaining: 0, fraction: 0, quieted: false };
        var quieted = isQuiet(now);
        var remaining = Math.max(0, st.nextDue - now);
        var fraction = st.intervalSec ? (st.intervalSec - remaining) / st.intervalSec : 0;
        if (quieted) {
          return { fired: false, tip: null, suppressed: true, remaining: remaining, fraction: fraction, quieted: true };
        }
        if (remaining <= 0) {
          st.lastTip = (st.lastTip + 1) % TIPS.length;
          var tip = TIPS[st.lastTip];
          st.history = st.history.concat([{ t: now, tip: tip, n: st.history.length + 1 }]).slice(-100);
          st.startedAt = now;
          st.nextDue = now + st.intervalSec;
          return { fired: true, tip: tip, suppressed: false, remaining: 0, fraction: 1, quieted: false, ts: now };
        }
        return { fired: false, tip: null, suppressed: false, remaining: remaining, fraction: fraction, quieted: false };
      },

      currentRest: function () {
        var now = clk.now();
        if (st.status !== 'active') return { remaining: 0, total: st.intervalSec, fraction: 0, quieted: isQuiet(now) };
        var remaining = Math.max(0, st.nextDue - now);
        var fraction = st.intervalSec ? (st.intervalSec - remaining) / st.intervalSec : 0;
        if (fraction > 1) fraction = 1;
        return { remaining: remaining, total: st.intervalSec, fraction: fraction, quieted: isQuiet(now) };
      },

      nextTip: function () { return TIPS[(st.lastTip + 1) % TIPS.length]; },
      currentTip: function () { return st.lastTip >= 0 ? TIPS[st.lastTip] : null; },

      toState: function () {
        return { startedAt: st.startedAt, nextDue: st.nextDue, lastTip: st.lastTip, history: st.history.slice(), status: st.status, interval: st.cfg.interval, quietLabel: st.cfg.quietLabel };
      },

      fromState: function (obj) {
        if (!obj) return api;
        st.startedAt = Number.isFinite(obj.startedAt) ? obj.startedAt : 0;
        st.nextDue = Number.isFinite(obj.nextDue) ? obj.nextDue : 0;
        st.lastTip = Number.isInteger(obj.lastTip) && obj.lastTip >= -1 && obj.lastTip < TIPS.length ? obj.lastTip : -1;
        st.history = Array.isArray(obj.history) ? obj.history.filter(function (item) { return item && Number.isFinite(item.t) && typeof item.tip === 'string'; }).slice(-100) : [];
        st.status = ['idle', 'paused', 'active'].indexOf(obj.status) >= 0 ? obj.status : 'idle';
        if (typeof obj.interval === 'number') { st.cfg.interval = clampInterval(obj.interval); st.intervalSec = st.cfg.interval * 60; }
        api.setQuiet(obj.quietLabel);
        return api;
      }
    };

    return api;
  }

  // --- One-tap water-glass log (per-day, day-rollover resets count) ------
  function createLog(dayGoal, clock) {
    var goal = (typeof dayGoal === 'number') ? (dayGoal | 0) : GOOGLE_GOAL;
    if (goal < 1) goal = 1;
    var clk = clock || defaultClock();
    var today = dayOf(clk.now());
    var count = 0;

    function rollover() {
      var day = dayOf(clk.now());
      if (day !== today) { today = day; count = 0; }
    }

    var api = {
      get goal() { return goal; },
      get count() { rollover(); return count; },
      get day() { rollover(); return today; },
      get fraction() { rollover(); return goal ? Math.min(1, count / goal) : 0; },

      add: function (n) {
        rollover();
        var delta = (typeof n === 'undefined') ? 1 : Number(n);
        if (!Number.isFinite(delta)) return count;
        delta = Math.trunc(delta);
        count += delta;
        if (count < 0) count = 0;
        return count;
      },

      reset: function () { today = dayOf(clk.now()); count = 0; return api; },

      setGoal: function (g) { goal = (Number(g) || goal) | 0; if (goal < 1) goal = 1; return api; },

      toJSON: function () { rollover(); return { day: today, count: count, goal: goal }; },

      fromJSON: function (o) {
        if (!o) return api;
        today = (typeof o.day === 'number') ? o.day : dayOf(clk.now());
        count = Number.isFinite(o.count) ? Math.max(0, Math.floor(o.count)) : 0;
        if (Number.isFinite(o.goal)) goal = Math.max(1, Math.floor(o.goal));
        rollover();
        return api;
      }
    };
    return api;
  }

  var PRIVACY_NOTE = 'Not medical advice. Wellness nudge only. No camera/mic in V1; no data leaves your device.';

  return {
    TIPS: TIPS,
    QUIET_PRESETS: QUIET_PRESETS,
    DEFAULT_INTERVAL: DEFAULT_INTERVAL,
    GOOGLE_GOAL: GOOGLE_GOAL,
    PRIVACY_NOTE: PRIVACY_NOTE,
    dayOf: dayOf,
    formatHM: formatHM,
    formatClock: formatClock,
    formatGlasses: formatGlasses,
    inQuietHours: inQuietHours,
    wallMinutesFromLocal: wallMinutesFromLocal,
    clampInterval: clampInterval,
    defaultClock: defaultClock,
    manualClock: manualClock,
    createScheduler: createScheduler,
    createLog: createLog
  };
});
