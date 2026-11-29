/* Saves win/streak stats in this browser (localStorage), safely. */
(function () {
  'use strict';
  var KEY = 'orgeless.stats.v1';

  function fresh() {
    return {
      normal: { played: 0, won: 0, streak: 0, bestStreak: 0 },
      timer: { played: 0, won: 0, streak: 0, bestStreak: 0, bestRound: 0, bestRun: 0 },
      mix: { played: 0, won: 0, streak: 0, bestStreak: 0 }
    };
  }

  function read() {
    var base = fresh();
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved) {
        Object.keys(base).forEach(function (m) { Object.assign(base[m], saved[m] || {}); });
      }
    } catch (e) { /* storage unavailable: fall back to a fresh, unsaved set */ }
    return base;
  }

  var cache = read();

  window.Store = {
    get: function (mode) { return cache[mode]; },
    update: function (mode, fn) {
      fn(cache[mode]);
      try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* ignore */ }
    },
    summary: function (mode) {
      var s = cache[mode];
      if (!s.played) return 'No games yet';
      var line = s.won + ' of ' + s.played + ' won, best streak ' + s.bestStreak;
      if (mode === 'timer' && s.bestRun) line += ', best run ' + s.bestRun.toLocaleString() + ' pts';
      return line;
    }
  };
})();
