// app.js — what happens on each screen.
// Flow: home → theme → frame (4, 3, 2 or 1 photos) → booth → result

const app = {
  theme: THEMES[0],
  count: 4,
  filter: null,
  photos: [],
  stream: null,
  shooting: false,
};

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const fontsReady = Promise.all(FONTS.map((f) => document.fonts.load(f)));

/* =====================  moving between screens  ===================== */

async function go(screen) {
  if (app.shooting) return;
  document.querySelectorAll('.screen').forEach((s) => (s.hidden = s.id !== screen));
  window.scrollTo(0, 0);
  if (screen !== 'booth') stopCamera();
  await fontsReady;
  if (screen === 'theme') showThemes();
  if (screen === 'frame') showFrames();
  if (screen === 'booth') showBooth();
  if (screen === 'result') showResult();
}

// Any button with data-go="screen" moves to that screen.
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-go]');
  if (button) go(button.dataset.go);
});

/* =====================  theme + frame pickers  ===================== */

// Small previews of a theme with blank white photo slots.
const previews = {};
function preview(theme, count) {
  const key = theme.id + count;
  if (!previews[key]) previews[key] = renderFrame(theme, count, [], 0.3).toDataURL('image/jpeg', 0.85);
  return previews[key];
}

function card(image, label, onPick) {
  const button = document.createElement('button');
  button.className = 'card';
  button.innerHTML = `<img src="${image}" alt=""><span class="label">${label}</span>`;
  button.onclick = onPick;
  return button;
}

function showThemes() {
  $('theme-list').replaceChildren(
    ...THEMES.map((theme) =>
      card(preview(theme, 1), theme.name, () => { app.theme = theme; go('frame'); })
    )
  );
}

function showFrames() {
  $('frame-list').replaceChildren(
    ...[4, 3, 2, 1].map((n) =>
      card(preview(app.theme, n), `${n} photo${n > 1 ? 's' : ''}`, () => { app.count = n; go('booth'); })
    )
  );
}

/* =====================  booth  ===================== */

async function showBooth() {
  app.photos = [];
  drawFilm();
  $('status').textContent = 'your photos';
  $('snap').disabled = true;
  $('viewfinder').style.setProperty('--ar', photoAspect(app.count));
  drawFilters();

  if (!navigator.mediaDevices?.getUserMedia) return cameraError("This browser can't use a camera.");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    });
    if ($('booth').hidden) return stream.getTracks().forEach((t) => t.stop()); // left already
    app.stream = stream;
    $('cam-error').hidden = true;
    $('video').srcObject = stream;
    $('video').onloadedmetadata = () => ($('snap').disabled = false);
  } catch {
    cameraError('Please allow camera access, then reload the page.');
  }
}

function stopCamera() {
  if (app.stream) app.stream.getTracks().forEach((t) => t.stop());
  app.stream = null;
}

function cameraError(message) {
  $('cam-error').textContent = message;
  $('cam-error').hidden = false;
}

function drawFilters() {
  app.filter = app.filter || FILTERS[0];
  $('filters').replaceChildren(
    ...FILTERS.map((f) => {
      const chip = document.createElement('button');
      chip.className = 'chip' + (f === app.filter ? ' on' : '');
      chip.textContent = f.label;
      chip.onclick = () => { app.filter = f; drawFilters(); };
      return chip;
    })
  );
  $('video').style.filter = toCss(app.filter.fx);
}

// The little row of boxes that fills up as photos are taken.
function drawFilm() {
  $('film').replaceChildren(
    ...Array.from({ length: app.count }, (_, i) => {
      const cell = document.createElement('div');
      cell.className = 'film-cell';
      cell.style.setProperty('--ar', photoAspect(app.count));
      if (app.photos[i]) cell.append(Object.assign(new Image(), { src: app.photos[i].toDataURL('image/jpeg', 0.6) }));
      else cell.textContent = i + 1;
      return cell;
    })
  );
}

function showCount(n) {
  const el = $('count');
  el.textContent = n || '';
  el.classList.remove('pop');
  void el.offsetWidth; // restart the animation
  if (n) el.classList.add('pop');
}

function flash() {
  const el = $('flash');
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}

// 3, 2, 1, flash! — once for every photo.
async function shoot() {
  app.shooting = true;
  app.photos = [];
  drawFilm();
  document.querySelectorAll('#booth button').forEach((b) => (b.disabled = true));

  for (let i = 0; i < app.count; i++) {
    $('status').textContent = `photo ${i + 1} of ${app.count}`;
    for (let n = 3; n > 0; n--) {
      showCount(n);
      await wait(1000);
    }
    showCount(null);
    app.photos.push(capture($('video'), photoAspect(app.count), app.filter.fx));
    flash();
    drawFilm();
    $('status').textContent = `✓ photo ${i + 1} done!`;
    await wait(1100);
  }

  app.shooting = false;
  document.querySelectorAll('#booth button').forEach((b) => (b.disabled = false));
  go('result');
}
$('snap').onclick = shoot;

/* =====================  result  ===================== */

function showResult() {
  $('print').removeAttribute('src');
  $('download').classList.add('disabled');
  renderFrame(app.theme, app.count, app.photos).toBlob((blob) => {
    if ($('download').href) URL.revokeObjectURL($('download').href);
    const url = URL.createObjectURL(blob);
    $('print').src = url;
    $('download').href = url;
    $('download').classList.remove('disabled');
  }, 'image/png');
}

/* =====================  camera + filters  ===================== */

// Each filter is defined once: the live preview uses it as a CSS filter and the
// photo gets the exact same maths, so what you see is what you get.
const FILTERS = [
  { label: 'B&W', fx: [['grayscale', 1], ['contrast', 1.2], ['brightness', 1.05]] },
  { label: 'Sepia', fx: [['sepia', 0.8], ['contrast', 1.1]] },
  { label: 'Faded', fx: [['sepia', 0.25], ['saturate', 0.7], ['contrast', 0.9], ['brightness', 1.1]] },
  { label: 'Color', fx: [] },
];

function toCss(fx) {
  return fx.map(([name, v]) => `${name}(${v})`).join(' ') || 'none';
}

// Colour matrices from the CSS Filter Effects spec.
const MATRIX = {
  grayscale: (a, s = 1 - a) => [
    0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s,
    0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s,
    0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s,
  ],
  sepia: (a, s = 1 - a) => [
    0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s,
    0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s,
    0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s,
  ],
  saturate: (s) => [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
  ],
};

function applyFilter(ctx, w, h, fx) {
  if (!fx.length) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data; // values are clamped to 0–255 automatically
  for (const [name, v] of fx) {
    if (name === 'brightness') {
      for (let i = 0; i < d.length; i += 4) { d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; }
    } else if (name === 'contrast') {
      const k = 127.5 * (1 - v);
      for (let i = 0; i < d.length; i += 4) { d[i] = d[i] * v + k; d[i + 1] = d[i + 1] * v + k; d[i + 2] = d[i + 2] * v + k; }
    } else {
      const m = MATRIX[name](v);
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        d[i] = m[0] * r + m[1] * g + m[2] * b;
        d[i + 1] = m[3] * r + m[4] * g + m[5] * b;
        d[i + 2] = m[6] * r + m[7] * g + m[8] * b;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// One photo from the video: cropped to the frame's shape, mirrored like the preview, filtered.
function capture(video, aspect, fx) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  let sw = vw;
  let sh = vw / aspect;
  if (sh > vh) { sh = vh; sw = vh * aspect; }
  const w = Math.min(1200, Math.round(sw));
  const h = Math.round(w / aspect);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  applyFilter(ctx, w, h, fx);
  return canvas;
}

/* =====================  start-up  ===================== */

// Turn every heading marked data-ransom into cut-out letters.
document.querySelectorAll('[data-ransom]').forEach((el) => {
  const tilts = [-4, 3, -2, 5, -3, 2, -5, 4, 1];
  let n = 0;
  el.setAttribute('aria-label', el.textContent);
  el.classList.add('ransom');
  el.innerHTML = el.textContent
    .split(' ')
    .map((word, w) => `<span class="word" aria-hidden="true">${[...word]
      .map((ch) => { n++; return `<span class="cut cut-${(n * 3 + w) % 5}" style="--tilt:${tilts[n % 9]}deg">${ch}</span>`; })
      .join('')}</span>`)
    .join('');
});

// A few twinkling stars around the page.
[[6, 12, 26, 'gold'], [92, 8, 20, ''], [4, 78, 18, ''], [95, 70, 28, 'gold'], [14, 45, 12, ''],
 [86, 40, 14, 'gold'], [50, 4, 14, ''], [70, 92, 18, 'gold'], [28, 94, 14, '']].forEach(([x, y, s, c], i) => {
  const el = document.createElement('span');
  el.className = `spark ${c}`;
  el.style.cssText = `left:${x}%;top:${y}%;--s:${s}px;animation-delay:${i * 0.4}s`;
  document.querySelector('.page').append(el);
});

fontsReady.then(() => ($('home-strip').src = preview(THEMES[0], 4)));
