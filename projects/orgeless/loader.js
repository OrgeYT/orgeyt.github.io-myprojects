/* Finds Songs.zip, unpacks the songs in memory, and hands back playable song objects.
   Nothing is ever written to disk: each song becomes a temporary blob: URL. */
(function () {
  'use strict';
  var C = window.ORGELESS_CONFIG;
  var AUDIO = /\.(mp3|ogg|wav|m4a|flac|aac|opus)$/i;
  var MIME = { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', flac: 'audio/flac', aac: 'audio/aac', opus: 'audio/ogg' };

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function describe(path) {
    var base = path.split('/').pop();
    var ext = (base.match(/\.([a-z0-9]+)$/i) || [])[1] || 'mp3';
    var name = base.replace(/\.[a-z0-9]+$/i, '');
    var artist = C.defaultArtist;
    var by = name.match(/\(\s*by\s+([^)]+?)\s*\)/i);
    if (by) { artist = by[1]; name = name.replace(by[0], ''); }
    name = name.replace(/\s*\((?:mp3cut\.net|\d+)\)\s*$/i, '');
    var title = name.replace(/[\s.]+$/, '').replace(/\s{2,}/g, ' ').trim() || base;
    return { title: title, artist: artist, ext: ext.toLowerCase() };
  }

  function fail(code, message) { var e = new Error(message); e.code = code; return e; }

  async function readZip(opts) {
    if (opts.file) return opts.file.arrayBuffer();
    var res;
    try {
      res = await fetch(C.zipPath, { cache: 'no-cache' });
    } catch (err) {
      if (location.protocol === 'file:') {
        throw fail('BLOCKED', 'Your browser does not let a page opened straight from a folder read other files. Run serve.py (see README), or pick Songs.zip yourself.');
      }
      throw fail('FETCH', 'Could not reach ' + C.zipPath + '. Check your connection, or pick Songs.zip yourself.');
    }
    if (!res.ok) throw fail('MISSING', C.zipPath + ' was not found (error ' + res.status + '). Put Songs.zip there, or pick it yourself.');
    return res.arrayBuffer();
  }

  var Loader = {
    songs: null,

    async load(opts) {
      opts = opts || {};
      if (Loader.songs) return Loader.songs;
      var report = opts.onProgress || function () {};
      var t0 = performance.now();

      report({ phase: 'find', done: 0, total: 1, name: C.zipPath });
      var buffer = await readZip(opts);

      report({ phase: 'read', done: 0, total: 1, name: 'Reading the archive' });
      await sleep(0);
      var entries = ZipReader.readEntries(buffer).filter(function (e) {
        return !e.isDir && AUDIO.test(e.name) && !/(^|\/)(__MACOSX|\._)/.test(e.name);
      });

      var wanted = entries.map(function (e) { return { entry: e, meta: describe(e.name) }; }).filter(function (x) {
        return !C.excludeOtherArtists || x.meta.artist.toLowerCase() === C.defaultArtist.toLowerCase();
      });
      if (!wanted.length) throw fail('EMPTY', 'No playable songs were found in that zip.');

      var songs = [];
      for (var i = 0; i < wanted.length; i++) {
        var x = wanted[i];
        report({ phase: 'unpack', done: i, total: wanted.length, name: x.meta.title });
        await sleep(0);
        var bytes = await ZipReader.extract(buffer, x.entry);
        var blob = new Blob([bytes], { type: MIME[x.meta.ext] || 'audio/mpeg' });
        songs.push({ id: i, title: x.meta.title, artist: x.meta.artist, url: URL.createObjectURL(blob) });
      }
      report({ phase: 'unpack', done: wanted.length, total: wanted.length, name: 'Done' });

      var left = C.minLoadMs - (performance.now() - t0);
      if (left > 0) await sleep(left);

      songs.sort(function (a, b) { return a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }); });
      songs.forEach(function (s, idx) { s.id = idx; });
      Loader.songs = songs;
      return songs;
    }
  };

  window.Loader = Loader;
})();
