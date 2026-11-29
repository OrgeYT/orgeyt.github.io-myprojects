/* Screens: menu, loading, game. */
(function () {
  'use strict';
  var C = window.ORGELESS_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var views = { home: $('view-home'), loading: $('view-loading'), game: $('view-game') };
  var ui = {
    bar: $('loadBar'), count: $('loadCount'), file: $('loadFile'), title: $('loadTitle'),
    err: $('loadError'), errText: $('loadErrorText'), working: $('loadWorking'), picker: $('zipPicker')
  };
  var wantedMode = 'normal';

  function show(name) {
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== name; });
    window.scrollTo(0, 0);
    if (name === 'home') updateHome();
  }

  function updateHome() {
    $('statsNormal').textContent = Store.summary('normal');
    $('statsTimer').textContent = Store.summary('timer');
    $('statsMix').textContent = Store.summary('mix');
    $('libraryNote').textContent = Loader.songs
      ? Loader.songs.length + ' songs unpacked and ready.'
      : 'Songs are unpacked from ' + C.zipPath + ' the first time you play.';
  }

  function onProgress(p) {
    var pct = p.phase === 'unpack' ? (p.done / p.total) * 100 : p.phase === 'read' ? 4 : 1;
    ui.bar.style.width = pct.toFixed(1) + '%';
    ui.bar.parentNode.setAttribute('aria-valuenow', Math.round(pct));
    if (p.phase === 'find') { ui.title.textContent = 'Finding the songs'; ui.count.textContent = ''; }
    else if (p.phase === 'read') { ui.title.textContent = 'Opening the archive'; ui.count.textContent = ''; }
    else { ui.title.textContent = 'Unpacking songs'; ui.count.textContent = p.done + ' of ' + p.total; }
    ui.file.textContent = p.name;
  }

  async function begin(mode, file) {
    wantedMode = mode;
    if (Loader.songs) { Game.start(mode, Loader.songs, function () { show('home'); }); show('game'); return; }
    ui.err.hidden = true; ui.working.hidden = false;
    onProgress({ phase: 'find', name: C.zipPath });
    show('loading');
    try {
      var songs = await Loader.load({ file: file, onProgress: onProgress });
      Game.start(mode, songs, function () { show('home'); });
      show('game');
    } catch (err) {
      ui.working.hidden = true; ui.err.hidden = false;
      ui.errText.textContent = err && err.message ? err.message : 'Something went wrong while unpacking the songs.';
    }
  }

  document.querySelectorAll('[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () { begin(b.getAttribute('data-mode')); });
  });
  $('brand').addEventListener('click', function () { Game.stop(); show('home'); });
  $('loadRetry').addEventListener('click', function () { begin(wantedMode); });
  $('loadBack').addEventListener('click', function () { show('home'); });
  $('loadPick').addEventListener('click', function () { ui.picker.click(); });
  ui.picker.addEventListener('change', function () {
    if (ui.picker.files && ui.picker.files[0]) begin(wantedMode, ui.picker.files[0]);
    ui.picker.value = '';
  });

  Game.init();
  show('home');
})();
