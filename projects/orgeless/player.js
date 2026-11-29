/* One shared audio element. Plays a range of a clip and reports progress. */
(function () {
  'use strict';
  var audio = new Audio();
  audio.preload = 'auto';

  var raf = 0, active = false, startAt = 0, stopAt = null, fadeLen = 0, onTick = null, onEnd = null;

  function loop() {
    if (!active) return;
    var t = audio.currentTime;
    if (fadeLen && stopAt !== null) audio.volume = Math.max(0, Math.min(1, (t - startAt) / fadeLen, (stopAt - t) / fadeLen));
    if (onTick) onTick(t);
    if (stopAt !== null && t >= stopAt) { finish(); return; }
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    audio.pause();
    var cb = onEnd;
    onTick = onEnd = null;
    if (cb) cb();
  }

  var ctx = null, analyser = null;
  function setupAnalyser() {
    if (analyser || ctx === false) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      var src = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.7;
      src.connect(analyser);
      analyser.connect(ctx.destination);
    } catch (e) { ctx = false; analyser = null; }
  }

  audio.addEventListener('ended', function () { if (active) finish(); });

  window.Player = {
    load: function (url) {
      return new Promise(function (resolve, reject) {
        Player.stop();
        function done() { cleanup(); resolve(audio.duration); }
        function bad() { cleanup(); reject(new Error('This clip could not be decoded.')); }
        function cleanup() {
          audio.removeEventListener('loadedmetadata', done);
          audio.removeEventListener('error', bad);
        }
        audio.addEventListener('loadedmetadata', done);
        audio.addEventListener('error', bad);
        audio.src = url;
        audio.load();
      });
    },

    /* Play from `from` to `to` seconds (to = null plays to the end of the clip). */
    play: function (from, to, tick, end, fade) {
      Player.stop();
      setupAnalyser();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      audio.currentTime = from;
      startAt = from;
      fadeLen = fade || 0;
      audio.volume = fadeLen ? 0 : 1;
      stopAt = to;
      onTick = tick || null;
      onEnd = end || null;
      active = true;
      var p = audio.play();
      if (p && p.catch) {
        p.catch(function () { if (active) finish(); });
      }
      raf = requestAnimationFrame(loop);
    },

    /* Stops quietly: does not call the end callback. */
    stop: function () {
      active = false;
      cancelAnimationFrame(raf);
      audio.pause();
      onTick = onEnd = null;
    },

    get analyser() { return analyser; },
    get playing() { return active; },
    get time() { return audio.currentTime; },
    get duration() { return audio.duration; }
  };
})();
