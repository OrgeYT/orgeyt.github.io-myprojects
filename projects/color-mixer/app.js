const $ = id => document.getElementById(id);
const colors = [];

const hexOf = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/* ---------- color list ---------- */
function add(hex) { colors.push(hex.toUpperCase()); render(); }

function render() {
  const tray = $('tray');
  tray.innerHTML = '';
  if (!colors.length) tray.innerHTML = '<p class="empty">No colors yet. Add at least two.</p>';
  colors.forEach((hex, i) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.title = 'Remove ' + hex;
    b.innerHTML = `<i style="background:${hex}"></i>${hex}<b aria-hidden="true">✕</b>`;
    b.onclick = () => { colors.splice(i, 1); render(); };
    tray.append(b);
  });
  $('count').textContent = `(${colors.length})`;
  $('mixBtn').disabled = colors.length < 2;
}

function clearAll() {
  colors.length = 0;
  document.querySelectorAll('.dot').forEach(d => d.remove());
  $('result').hidden = true;
  render();
}

/* ---------- mixing ---------- */
function mix() {
  const sum = [0, 0, 0];
  colors.forEach(h => rgbOf(h).forEach((v, i) => sum[i] += v));
  const [r, g, b] = sum.map(v => Math.round(v / colors.length));
  const hex = hexOf(r, g, b);
  $('swatch').style.background = hex;
  $('outHex').textContent = hex;
  $('outRgb').textContent = `rgb(${r}, ${g}, ${b})`;
  $('result').hidden = false;
}

/* ---------- picker ---------- */
$('picker').oninput = e => $('pickerHex').textContent = e.target.value.toUpperCase();
$('addBtn').onclick = () => add($('picker').value);
$('mixBtn').onclick = mix;
$('clear').onclick = clearAll;
$('addResult').onclick = () => add($('outHex').textContent);
document.querySelectorAll('.copy').forEach(btn => btn.onclick = async () => {
  try { await navigator.clipboard.writeText($(btn.dataset.src).textContent); btn.textContent = 'Copied'; }
  catch { btn.textContent = 'Press Ctrl+C'; }
  setTimeout(() => btn.textContent = 'Copy', 1200);
});

document.querySelectorAll('.tab').forEach(t => t.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => {
    const on = x === t;
    x.classList.toggle('active', on);
    x.setAttribute('aria-selected', on);
    $('tab-' + x.dataset.tab).hidden = !on;
  });
});

/* ---------- image mode ---------- */
const canvas = $('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
let palette = [];

$('file').onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  const img = new Image();
  img.onload = () => {
    const s = Math.min(1, 1200 / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * s);
    canvas.height = Math.round(img.height * s);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    document.querySelectorAll('.dot').forEach(d => d.remove());
    $('imageArea').hidden = false;
    showPalette(extractPalette());
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(f);
};

canvas.onclick = e => {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) * canvas.width / r.width);
  const y = Math.floor((e.clientY - r.top) * canvas.height / r.height);
  // average a small patch so single noisy pixels don't win
  const x0 = Math.max(0, x - 2), y0 = Math.max(0, y - 2);
  const w = Math.min(5, canvas.width - x0), h = Math.min(5, canvas.height - y0);
  const d = ctx.getImageData(x0, y0, w, h).data;
  let R = 0, G = 0, B = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
  const hex = hexOf(Math.round(R / n), Math.round(G / n), Math.round(B / n));
  const dot = document.createElement('span');
  dot.className = 'dot';
  const cr = canvas.getBoundingClientRect(), wr = $('imgwrap').getBoundingClientRect();
  dot.style.left = (e.clientX - wr.left) + 'px';
  dot.style.top = (e.clientY - wr.top) + 'px';
  dot.style.background = hex;
  $('imgwrap').append(dot);
  add(hex);
};

// Lab conversion so "similar" means similar to the human eye
function toLab([r, g, b]) {
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const [R, G, B] = [r, g, b].map(lin);
  const X = (R * .4124 + G * .3576 + B * .1805) / .95047;
  const Y = R * .2126 + G * .7152 + B * .0722;
  const Z = (R * .0193 + G * .1192 + B * .9505) / 1.08883;
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function extractPalette(max = 8) {
  const s = Math.min(1, 100 / Math.max(canvas.width, canvas.height));
  const tmp = document.createElement('canvas');
  tmp.width = Math.max(1, Math.round(canvas.width * s));
  tmp.height = Math.max(1, Math.round(canvas.height * s));
  const t = tmp.getContext('2d');
  t.drawImage(canvas, 0, 0, tmp.width, tmp.height);
  const d = t.getImageData(0, 0, tmp.width, tmp.height).data;

  const bins = new Map();
  let total = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4;
    const b = bins.get(k) || { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
    bins.set(k, b);
    total++;
  }
  const sorted = [...bins.values()]
    .map(b => ({ n: b.n, rgb: [Math.round(b.r / b.n), Math.round(b.g / b.n), Math.round(b.b / b.n)] }))
    .sort((a, b) => b.n - a.n);

  const picks = [];
  for (const c of sorted) {
    c.lab = toLab(c.rgb);
    const near = picks.find(p => dist(p.lab, c.lab) < 24);   // visibly the same color: merge
    if (near) { near.n += c.n; continue; }
    if (picks.length < max) picks.push(c);
  }
  // drop colors too rare to notice (< 1.5% of the image)
  return picks.filter(p => p.n / total >= .015).sort((a, b) => b.n - a.n)
    .map(p => ({ hex: hexOf(...p.rgb), share: p.n / total }));
}

function showPalette(list) {
  palette = list;
  const el = $('palette');
  el.innerHTML = '';
  list.forEach(c => {
    const b = document.createElement('button');
    b.className = 'pal';
    b.title = `Add ${c.hex}`;
    b.innerHTML = `<i style="background:${c.hex}"></i><span>${c.hex}<br>${Math.round(c.share * 100)}%</span>`;
    b.onclick = () => add(c.hex);
    el.append(b);
  });
}
$('addAll').onclick = () => palette.forEach(c => add(c.hex));

render();
