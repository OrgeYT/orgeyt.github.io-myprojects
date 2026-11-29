/* Simple audio visualizer: orange frequency bars that follow whatever is playing. */
(function () {
  'use strict';
  var canvas, g, raf = 0, running = false;
  var COUNT = 40, levels = new Array(COUNT).fill(0), data = null;
  var w = 0, h = 0;

  function resize() {
    var dpr = window.devicePixelRatio || 1;
    var r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    canvas.width = w * dpr; canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function color(name, fallback) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (canvas.offsetParent === null) return; // hidden screen
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize();

    var an = Player.analyser;
    if (an) {
      if (!data) data = new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(data);
    }
    var usable = data ? Math.floor(data.length * 0.75) : 0;
    for (var i = 0; i < COUNT; i++) {
      var target = 0;
      if (data && Player.playing) {
        var a = Math.floor(Math.pow(i / COUNT, 1.6) * usable);
        var b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / COUNT, 1.6) * usable));
        var sum = 0;
        for (var k = a; k < b; k++) sum += data[k];
        target = sum / (b - a) / 255;
      }
      levels[i] += (target - levels[i]) * (target > levels[i] ? 0.55 : 0.12);
    }

    g.clearRect(0, 0, w, h);
    var gap = 4, bw = (w - gap * (COUNT - 1)) / COUNT;
    var hot = color('--orange', '#ff7b1c'), dim = color('--line', '#3b3128');
    for (var j = 0; j < COUNT; j++) {
      var bh = Math.max(3, levels[j] * h);
      var x = j * (bw + gap), y = (h - bh) / 2;
      g.fillStyle = levels[j] > 0.04 ? hot : dim;
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, bw, bh, Math.min(bw / 2, 3)); else g.rect(x, y, bw, bh);
      g.fill();
    }
  }

  window.Visualizer = {
    init: function (el) { canvas = el; g = canvas.getContext('2d'); },
    start: function () { if (running) return; running = true; resize(); raf = requestAnimationFrame(frame); },
    stop: function () { running = false; cancelAnimationFrame(raf); }
  };
})();
