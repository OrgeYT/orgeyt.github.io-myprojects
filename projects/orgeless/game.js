/* Both game modes. Normal = Songless rules. Timer = beat the clip. */
(function () {
  'use strict';
  var C = window.ORGELESS_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var el = {};

  var songs = [], deck = [], lastIdx = -1;
  var mode = 'normal', round = null, token = 0, session = { score: 0, rounds: 0 }, exitCb = null;
  var segs = [], barMode = 'normal', mixRun = 0, mixTimer = 0;

  /* ---------- helpers ---------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function draw() {
    if (!deck.length) {
      deck = shuffle(songs.map(function (_, i) { return i; }));
      if (deck.length > 1 && deck[deck.length - 1] === lastIdx) deck.unshift(deck.pop());
    }
    lastIdx = deck.pop();
    return songs[lastIdx];
  }
  function fmtSec(s) { return (Math.round(s * 10) / 10).toString().replace(/\.0$/, '') + 's'; }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  /* ---------- progress bar ---------- */
  function buildBar(ranges, kind) {
    barMode = kind;
    el.bar.textContent = '';
    segs = ranges.map(function (r) {
      var seg = document.createElement('div');
      seg.className = 'seg';
      seg.style.flex = (r.to - r.from) + ' 1 0';
      var track = document.createElement('div'); track.className = 'track';
      var fill = document.createElement('div'); fill.className = 'fill';
      track.appendChild(fill);
      var lbl = document.createElement('span'); lbl.className = 'lbl';
      lbl.textContent = (kind === 'drain' || kind === 'mix') ? '' : fmtSec(r.to);
      seg.appendChild(track); seg.appendChild(lbl);
      el.bar.appendChild(seg);
      return { from: r.from, to: r.to, seg: seg, fill: fill };
    });
    refreshBar();
    paintBar(0);
  }
  function refreshBar() {
    segs.forEach(function (s, i) {
      var unlocked = barMode !== 'normal' || (round && i <= round.stage);
      s.seg.classList.toggle('unlocked', !!unlocked);
    });
  }
  function paintBar(t) {
    segs.forEach(function (s, i) {
      var f = 0;
      if (barMode === 'normal') f = round && i <= round.stage ? clamp01((t - s.from) / (s.to - s.from)) : 0;
      else if (barMode === 'drain') f = clamp01(1 - t / s.to);
      else f = clamp01((t - s.from) / (s.to - s.from));
      s.fill.style.setProperty('--p', (f * 100).toFixed(2) + '%');
    });
  }

  /* ---------- play button ---------- */
  function setPlaying(on) {
    el.play.classList.toggle('is-playing', on);
    el.play.setAttribute('aria-label', on ? 'Stop clip' : ((mode === 'timer' || mode === 'mix') && round && round.phase === 'ready' ? 'Start the round' : 'Play clip'));
  }

  /* ---------- guess list ---------- */
  function addRow(cls, when, what) {
    var li = document.createElement('li');
    li.className = cls;
    var a = document.createElement('span'); a.className = 'when'; a.textContent = when;
    var b = document.createElement('span'); b.className = 'what'; b.textContent = what;
    li.appendChild(a); li.appendChild(b);
    el.list.appendChild(li);
  }
  function renderNormalList() {
    el.list.textContent = '';
    round.stages.forEach(function (secs, i) {
      var g = round.guesses[i];
      if (g) addRow(g.kind === 'right' ? 'right' : g.kind === 'skip' ? 'skip' : 'wrong', fmtSec(secs),
        g.kind === 'skip' ? 'Skipped' : g.song.title);
      else if (i === round.stage && !round.over) addRow('current', fmtSec(secs), 'Your guess');
      else addRow('empty', fmtSec(secs), '');
    });
  }
  function renderMeta() {
    if (mode === 'normal' || mode === 'mix') {
      var s = Store.get(mode);
      el.meta.textContent = 'Streak ' + s.streak;
    } else {
      el.meta.textContent = 'Round ' + Math.max(1, session.rounds) + '  |  Score ' + session.score.toLocaleString();
    }
  }
  function say(msg) { el.live.textContent = msg; }

  /* ---------- round lifecycle ---------- */
  async function startRound(retries) {
    var my = ++token;
    Player.stop(); setPlaying(false);
    el.result.hidden = true;
    el.controls.hidden = false;
    el.guessBox.hidden = mode === 'mix';
    el.options.hidden = true;
    el.options.textContent = '';
    stopMix();
    el.list.textContent = '';
    el.play.disabled = true;
    GuessInput.reset();
    GuessInput.enable(false, 'Loading clip');

    var song = draw(), duration;
    try { duration = await Player.load(song.url); }
    catch (e) {
      if (my !== token) return;
      if ((retries || 0) < 5) return startRound((retries || 0) + 1);
      el.hint.textContent = 'Could not play any clips. Go back to the menu and try again.';
      return;
    }
    if (my !== token) return;
    if (!isFinite(duration) || duration <= 0) duration = 30;

    round = { song: song, duration: duration, over: false, guesses: [], stage: 0, wrong: 0, phase: 'ready' };
    el.play.disabled = false;
    if (mode === 'normal') setupNormal(); else if (mode === 'mix') setupMix(); else setupTimer();
    renderMeta();
  }

  function setupNormal() {
    var last = 0;
    round.stages = [];
    C.stages.forEach(function (s) {
      s = Math.min(s, round.duration);
      if (s > last) { round.stages.push(s); last = s; }
    });
    var from = 0;
    buildBar(round.stages.map(function (to) { var r = { from: from, to: to }; from = to; return r; }), 'normal');
    renderNormalList();
    updateNormalHint();
    GuessInput.enable(true, 'Search for a song');
    GuessInput.focus();
  }
  function updateNormalHint() {
    var n = round.stage, len = round.stages[n];
    el.hint.textContent = 'Guess ' + (n + 1) + ' of ' + round.stages.length + ', ' + fmtSec(len) + ' unlocked';
    if (n < round.stages.length - 1) {
      el.skip.textContent = 'Skip, unlock +' + fmtSec(round.stages[n + 1] - len);
    } else {
      el.skip.textContent = 'Give up';
    }
  }

  function setupTimer() {
    buildBar([{ from: 0, to: round.duration }], 'drain');
    el.readout.textContent = round.duration.toFixed(1);
    el.readout.classList.remove('urgent');
    el.hint.textContent = 'Press play. The whole clip plays once and the countdown starts.';
    GuessInput.enable(false, 'Press play to start guessing');
    setPlaying(false);
  }

  /* ---------- normal mode ---------- */
  function playNormal() {
    setPlaying(true);
    Player.play(0, round.stages[round.stage], paintBar, function () { setPlaying(false); paintBar(0); });
  }
  function advance() {
    round.stage++;
    if (round.stage >= round.stages.length) return finish(false);
    refreshBar(); renderNormalList(); updateNormalHint();
    playNormal();
    GuessInput.focus();
  }
  function submitNormal(song) {
    if (round.over) return;
    if (song.id === round.song.id) {
      round.guesses.push({ kind: 'right', song: song });
      return finish(true);
    }
    round.guesses.push({ kind: 'wrong', song: song });
    say('Not ' + song.title);
    advance();
  }
  function skipNormal() {
    if (round.over) return;
    round.guesses.push({ kind: 'skip' });
    advance();
  }

  /* ---------- timer mode ---------- */
  function startTimer() {
    round.phase = 'running';
    el.play.disabled = true;
    setPlaying(true);
    el.hint.textContent = 'Name the song before the clip ends.';
    GuessInput.enable(true, 'Search for a song');
    GuessInput.focus();
    Player.play(0, null, tickTimer, function () { if (!round.over) finish(false); });
  }
  function tickTimer(t) {
    var rem = Math.max(0, round.duration - t);
    el.readout.textContent = rem.toFixed(1);
    el.readout.classList.toggle('urgent', rem <= 5);
    paintBar(t);
  }
  function submitTimer(song) {
    if (round.over || round.phase !== 'running') return;
    if (song.id === round.song.id) {
      var rem = Math.max(0, round.duration - Player.time);
      var pts = Math.round(C.maxPoints * rem / round.duration) - C.wrongPenalty * round.wrong;
      round.points = Math.max(C.minPoints, pts);
      round.remaining = rem;
      return finish(true);
    }
    round.wrong++;
    round.guesses.push({ kind: 'wrong', song: song });
    addRow('wrong', fmtSec(Player.time), song.title);
    say('Not ' + song.title);
    GuessInput.shake();
    GuessInput.focus();
  }

  /* ---------- mix up mode ---------- */
  function stopMix() { mixRun++; clearTimeout(mixTimer); }

  function planMix(duration) {
    var n = C.mixClips, len = Math.min(C.mixClipLen, duration / n * 0.8), out = [];
    for (var i = 0; i < n; i++) {
      var ws = duration / n * i, we = duration / n * (i + 1);
      var start = ws + Math.random() * Math.max(0, we - len - ws);
      out.push({ start: Math.min(start, duration - len - 0.05), len: len });
    }
    return C.mixShuffle ? shuffle(out) : out;
  }
  function setupMix() {
    round.snips = planMix(round.duration);
    var ranges = round.snips.map(function (_, i) { return { from: i, to: i + 1 }; });
    buildBar(ranges, 'mix');
    el.hint.textContent = 'Press play. You will hear ' + round.snips.length + ' tiny bits from across the song, then pick it from ' + C.mixOptions + ' options.';
    GuessInput.enable(false, '');
    setPlaying(false);
  }
  function startMix() {
    round.phase = 'listening';
    el.play.disabled = true;
    setPlaying(true);
    var run = ++mixRun, i = 0, snips = round.snips;
    function step() {
      if (run !== mixRun || round.over) return;
      if (i >= snips.length) { setPlaying(false); showOptions(); return; }
      var s = snips[i], idx = i;
      el.hint.textContent = 'Bit ' + (idx + 1) + ' of ' + snips.length;
      Player.play(s.start, s.start + s.len, function (t) {
        segs[idx].fill.style.setProperty('--p', (clamp01((t - s.start) / s.len) * 100).toFixed(1) + '%');
      }, function () {
        segs[idx].fill.style.setProperty('--p', '100%');
        i++;
        mixTimer = setTimeout(step, C.mixGap * 1000);
      }, 0.05);
    }
    step();
  }
  function showOptions() {
    round.phase = 'choosing';
    var others = shuffle(songs.filter(function (s) { return s.id !== round.song.id; })).slice(0, Math.max(0, C.mixOptions - 1));
    shuffle(others.concat([round.song])).forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.dataset.id = s.id;
      var k = document.createElement('span'); k.className = 'opt-key'; k.textContent = i + 1;
      var t = document.createElement('span'); t.textContent = s.title;
      b.appendChild(k); b.appendChild(t);
      b.addEventListener('click', function () { pickMix(s); });
      el.options.appendChild(b);
    });
    el.options.hidden = false;
    el.hint.textContent = 'Which song was that?';
  }
  function pickMix(s) {
    if (round.over || round.phase !== 'choosing') return;
    Array.prototype.forEach.call(el.options.children, function (b) {
      b.disabled = true;
      if (+b.dataset.id === round.song.id) b.classList.add('right');
      else if (+b.dataset.id === s.id) b.classList.add('wrong');
    });
    finish(s.id === round.song.id, 'You picked ' + s.title);
  }

  /* ---------- finishing ---------- */
  function finish(won, note) {
    if (round.over) return;
    round.over = true;
    Player.stop(); setPlaying(false);
    GuessInput.enable(false);

    Store.update(mode, function (s) {
      s.played++;
      if (won) { s.won++; s.streak++; if (s.streak > s.bestStreak) s.bestStreak = s.streak; }
      else s.streak = 0;
      if (mode === 'timer') {
        if (won) {
          session.score += round.points;
          if (round.points > s.bestRound) s.bestRound = round.points;
        }
        if (session.score > s.bestRun) s.bestRun = session.score;
      }
    });
    session.rounds++;

    var status;
    if (mode === 'normal') {
      status = won ? 'Got it in ' + plural(round.guesses.length, 'guess') : 'Out of guesses';
      renderNormalList();
    } else if (mode === 'mix') {
      status = won ? 'Nailed it' : (note || 'Not quite');
    } else {
      status = won ? '+' + round.points.toLocaleString() + ' points, ' + round.remaining.toFixed(1) + 's to spare' : 'Time is up';
    }
    el.result.className = 'result ' + (won ? 'won' : 'lost');
    el.status.textContent = status;
    el.rTitle.textContent = round.song.title;
    el.rArtist.textContent = 'by ' + round.song.artist;
    el.result.hidden = false;
    el.controls.hidden = true;
    el.guessBox.hidden = true;
    el.readout.classList.remove('urgent');
    buildBar([{ from: 0, to: round.duration }], 'solo');
    el.replayLabel.textContent = 'Play full clip';
    renderMeta();
    say(status + '. The song was ' + round.song.title);
    el.next.focus();
  }

  function replay() {
    if (Player.playing) { Player.stop(); el.replayLabel.textContent = 'Play full clip'; paintBar(0); return; }
    el.replayLabel.textContent = 'Stop';
    Player.play(0, null, paintBar, function () { el.replayLabel.textContent = 'Play full clip'; paintBar(0); });
  }

  /* ---------- public ---------- */
  window.Game = {
    init: function () {
      ['gameTitle:title', 'gameMeta:meta', 'timerReadout:readout', 'bar:bar', 'playBtn:play', 'skipBtn:skip',
        'controls:controls', 'hint:hint', 'guessBox:guessBox', 'guessList:list', 'result:result',
        'resultStatus:status', 'resultTitle:rTitle', 'resultArtist:rArtist', 'replayBtn:replay',
        'replayLabel:replayLabel', 'nextBtn:next', 'liveNote:live', 'gameMenu:menu', 'options:options'
      ].forEach(function (p) { var a = p.split(':'); el[a[1]] = $(a[0]); });

      GuessInput.init();
      Visualizer.init($('viz'));
      el.play.addEventListener('click', function () {
        if (!round || round.over) return;
        if (mode === 'timer') { if (round.phase === 'ready') startTimer(); return; }
        if (mode === 'mix') { if (round.phase === 'ready') startMix(); return; }
        if (Player.playing) { Player.stop(); setPlaying(false); paintBar(0); } else playNormal();
      });
      el.skip.addEventListener('click', skipNormal);
      el.replay.addEventListener('click', replay);
      el.next.addEventListener('click', function () { startRound(0); });
      document.addEventListener('keydown', function (e) {
        if (mode !== 'mix' || !round || round.over || round.phase !== 'choosing' || el.options.hidden) return;
        if (e.key >= '1' && e.key <= '9') { var b = el.options.children[+e.key - 1]; if (b) b.click(); }
      });
      el.menu.addEventListener('click', function () { Game.stop(); if (exitCb) exitCb(); });
    },

    start: function (m, list, exit) {
      mode = m; songs = list; deck = []; lastIdx = -1; exitCb = exit; round = null;
      session = { score: 0, rounds: 0 };
      el.title.textContent = { normal: 'Normal', timer: 'Timer', mix: 'Mix up' }[m];
      el.readout.hidden = m !== 'timer';
      el.skip.hidden = m !== 'normal';
      el.play.classList.toggle('big', m === 'timer');
      GuessInput.configure({
        songs: songs,
        autoSubmit: m === 'timer',
        isUsed: function (s) { return !!round && round.guesses.some(function (g) { return g.song && g.song.id === s.id; }); },
        onSubmit: function (s) { if (mode === 'normal') submitNormal(s); else submitTimer(s); }
      });
      renderMeta();
      Visualizer.start();
      startRound(0);
    },

    stop: function () { token++; stopMix(); Player.stop(); setPlaying(false); Visualizer.stop(); }
  };
})();
