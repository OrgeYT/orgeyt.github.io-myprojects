/* Search-as-you-type song picker. Guesses must be chosen from the song list. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var input, list, submitBtn;
  var songs = [], isUsed = function () { return false; }, onSubmit = function () {}, autoSubmit = false;
  var matches = [], active = -1, selected = null, enabled = true;

  function norm(s) { return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ''); }

  function findMatches(q) {
    var nq = norm(q);
    var out = songs.map(function (s) { return { song: s, key: norm(s.title) }; });
    if (nq) {
      out = out.filter(function (x) { return x.key.indexOf(nq) !== -1; });
      out.sort(function (a, b) {
        var as = a.key.indexOf(nq) === 0 ? 0 : 1, bs = b.key.indexOf(nq) === 0 ? 0 : 1;
        return as - bs || a.key.indexOf(nq) - b.key.indexOf(nq) || a.song.title.localeCompare(b.song.title);
      });
    }
    return out.map(function (x) { return x.song; });
  }

  function render() {
    list.textContent = '';
    if (!enabled || !norm(input.value)) { list.hidden = true; return; }
    if (!matches.length) {
      var none = document.createElement('li');
      none.className = 'none';
      none.textContent = 'No song matches that';
      list.appendChild(none);
    }
    matches.forEach(function (song, i) {
      var li = document.createElement('li');
      var used = isUsed(song);
      li.setAttribute('role', 'option');
      li.textContent = song.title;
      if (used) { li.classList.add('used'); li.setAttribute('aria-disabled', 'true'); li.title = 'Already guessed'; }
      if (i === active) { li.classList.add('active'); li.setAttribute('aria-selected', 'true'); }
      li.addEventListener('mousedown', function (e) { e.preventDefault(); if (!used) choose(song); });
      list.appendChild(li);
    });
    list.hidden = false;
    var act = list.querySelector('.active');
    if (act) act.scrollIntoView({ block: 'nearest' });
  }

  function refresh() {
    matches = norm(input.value) ? findMatches(input.value) : [];
    active = -1;
    render();
  }

  function choose(song) {
    if (autoSubmit) { submit(song); return; }
    selected = song;
    input.value = song.title;
    submitBtn.disabled = false;
    list.hidden = true;
  }

  function submit(song) {
    if (!enabled || !song || isUsed(song)) return;
    selected = null;
    input.value = '';
    submitBtn.disabled = true;
    list.hidden = true;
    onSubmit(song);
  }

  function step(dir) {
    var usable = matches.length;
    if (!usable) return;
    active = (active + dir + usable) % usable;
    var guard = 0;
    while (isUsed(matches[active]) && guard++ < usable) active = (active + dir + usable) % usable;
    render();
  }

  window.GuessInput = {
    init: function () {
      input = $('guessInput'); list = $('suggest'); submitBtn = $('submitBtn');
      input.addEventListener('input', function () { selected = null; submitBtn.disabled = true; refresh(); });
      input.addEventListener('focus', function () { if (enabled && !selected) refresh(); });
      input.addEventListener('blur', function () { setTimeout(function () { list.hidden = true; }, 120); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) refresh(); step(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
        else if (e.key === 'Escape') { list.hidden = true; }
        else if (e.key === 'Enter') {
          e.preventDefault();
          if (selected) { submit(selected); return; }
          var pick = active >= 0 ? matches[active] : (matches.length === 1 ? matches[0] : null);
          if (pick && !isUsed(pick)) choose(pick);
        }
      });
      submitBtn.addEventListener('click', function () { if (selected) submit(selected); });
    },

    configure: function (opts) {
      songs = opts.songs; isUsed = opts.isUsed; onSubmit = opts.onSubmit; autoSubmit = !!opts.autoSubmit;
      submitBtn.hidden = autoSubmit;
    },

    reset: function () { selected = null; input.value = ''; submitBtn.disabled = true; list.hidden = true; },

    enable: function (on, placeholder) {
      enabled = on;
      input.disabled = !on;
      input.placeholder = placeholder || (on ? 'Search for a song' : '');
      if (!on) { submitBtn.disabled = true; list.hidden = true; }
    },

    focus: function () { input.focus(); },

    shake: function () {
      var box = input.parentNode;
      box.classList.remove('shake');
      void box.offsetWidth;
      box.classList.add('shake');
    }
  };
})();
