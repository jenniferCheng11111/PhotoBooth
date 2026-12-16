// themes.js — the frame themes, all drawn in code (no image files needed).
//
// Every theme works for 4, 3, 2 or 1 photos. A theme has:
//   box    — space around the photos: { pad (sides), top, bottom, gap (between photos) }
//   back   — draws the background
//   mount  — (optional) draws behind each photo
//   shape  — (optional) the photo's shape; a rectangle if left out
//   edge   — (optional) draws on top of each photo
//   front  — (optional) draws the decorations on top of everything
//
// To add a theme: copy one below, change it, and add it to THEMES at the bottom.

const FONTS = [
  '40px "Special Elite"',
  '40px "Archivo Black"',
  '40px "Abril Fatface"',
  'italic 700 40px "Playfair Display"',
  '40px "Great Vibes"',
  '40px "Titan One"',
];

const TAU = Math.PI * 2;
const INK = '#151011';

/* =====================  layout  ===================== */

// Photos are landscape (4:3) in strips, portrait (4:5) when there is only one.
function photoAspect(count) {
  return count === 1 ? 4 / 5 : 4 / 3;
}

function layout(theme, count) {
  const W = 1200;
  const { pad, top, bottom, gap } = theme.box;
  const w = W - pad * 2;
  const h = Math.round(w / photoAspect(count));
  const slots = [];
  for (let i = 0; i < count; i++) slots.push({ i, x: pad, y: top + i * (h + gap), w, h });
  return { W, H: top + count * h + (count - 1) * gap + bottom, count, slots };
}

// Draws a theme with photos in it. Empty slots are plain white.
function renderFrame(theme, count, photos = [], scale = 1) {
  const L = layout(theme, count);
  const canvas = makeCanvas(Math.round(L.W * scale), Math.round(L.H * scale));
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  theme.back(ctx, L);
  for (const s of L.slots) {
    if (theme.mount) theme.mount(ctx, s, L);
    ctx.save();
    if (theme.shape) theme.shape(ctx, s);
    else { ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); }
    ctx.clip();
    if (photos[s.i]) drawCover(ctx, photos[s.i], s);
    else { ctx.fillStyle = '#fff'; ctx.fillRect(s.x, s.y, s.w, s.h); }
    ctx.restore();
    if (theme.edge) theme.edge(ctx, s, L);
  }
  if (theme.front) theme.front(ctx, L);
  return canvas;
}

/* =====================  small helpers  ===================== */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Seeded random numbers, so decorations land in the same place every time.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function today() {
  return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Fill a box with an image, cropping the overflow (like CSS object-fit: cover).
function drawCover(ctx, img, s) {
  const k = Math.max(s.w / img.width, s.h / img.height);
  const sw = s.w / k;
  const sh = s.h / k;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, s.x, s.y, s.w, s.h);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// Largest font size (up to max) at which the text fits in maxWidth.
function fitSize(ctx, str, family, max, maxWidth) {
  ctx.font = `${max}px ${family}`;
  return Math.min(max, Math.floor((max * maxWidth) / ctx.measureText(str).width));
}

// Chunky cartoon letters with a dark outline.
function bubbleText(ctx, str, x, y, size, fill, stroke = INK) {
  ctx.font = `${size}px "Titan One"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = stroke;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

// Script text turned into square "cross-stitch" pixels.
function pixelScript(ctx, str, cx, cy, maxWidth, color, shade) {
  const size = 22; // smaller = chunkier stitches
  const t = makeCanvas(10, 10).getContext('2d');
  t.font = `${size}px "Great Vibes"`;
  const w = Math.ceil(t.measureText(str).width + size);
  const h = Math.ceil(size * 1.5);
  const small = makeCanvas(w, h);
  const g = small.getContext('2d');
  g.font = t.font;
  g.textBaseline = 'middle';
  g.fillText(str, size / 2, h / 2);
  g.lineWidth = 0.3; // thicken the thin script strokes so every stitch shows
  g.strokeText(str, size / 2, h / 2);
  const data = g.getImageData(0, 0, w, h).data;
  const px = maxWidth / w;
  const x0 = cx - (w * px) / 2;
  const y0 = cy - (h * px) / 2;
  for (const [col, off] of [[shade, px * 0.22], [color, 0]]) {
    ctx.fillStyle = col;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 100) {
          ctx.fillRect(x0 + x * px + off, y0 + y * px + off, px * 0.84, px * 0.84);
        }
      }
    }
  }
}

// Letters cut out of different papers, like a ransom note.
function ransomText(ctx, str, cx, cy, size) {
  const looks = [
    ['#f6efdf', INK, 'Abril Fatface'], [INK, '#f6efdf', 'Archivo Black'],
    ['#ffffff', '#b5121b', 'Playfair Display'], ['#e6dcc6', INK, 'Special Elite'],
  ];
  const r = rng(11);
  const chars = [...str];
  const cell = size * 0.82;
  let x = cx - (chars.length * cell) / 2 + cell / 2;
  chars.forEach((ch, i) => {
    if (ch !== ' ') {
      const [bg, fg, family] = looks[(i * 3) % looks.length];
      ctx.save();
      ctx.translate(x, cy);
      ctx.rotate((r() - 0.5) * 0.25);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-cell / 2 + 4, -size * 0.55 + 5, cell * 0.95, size * 1.1);
      ctx.fillStyle = bg;
      ctx.fillRect(-cell / 2, -size * 0.55, cell * 0.95, size * 1.1);
      const italic = family === 'Playfair Display' ? 'italic 700 ' : '';
      text(ctx, ch, -cell * 0.02, size * 0.32, `${italic}${size * 0.8}px "${family}"`, fg);
      ctx.restore();
    }
    x += cell;
  });
}

// Calls fn at evenly spaced points around a rectangle's edge.
function aroundRect(x, y, w, h, step, fn) {
  const per = 2 * (w + h);
  const n = Math.round(per / step);
  for (let k = 0; k < n; k++) {
    let d = (k * per) / n;
    if (d < w) fn(x + d, y, k);
    else if ((d -= w) < h) fn(x + w, y + d, k);
    else if ((d -= h) < w) fn(x + w - d, y + h, k);
    else fn(x, y + h - (d - w), k);
  }
}

/* =====================  textures  ===================== */

function stripes(ctx, x, y, w, h, colors, size) {
  for (let i = 0, px = x; px < x + w; px += size, i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(px, y, Math.min(size, x + w - px), h);
  }
}

// Fine streaks that make a flat colour look like velvet or paper.
function fibres(ctx, x, y, w, h, alpha = 0.07, seed = 7) {
  const r = rng(seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < (w * h) / 600; i++) {
    ctx.fillStyle = r() > 0.5 ? '#fff' : '#000';
    ctx.fillRect(x + r() * w, y + r() * h, 1.5, 8 + r() * 34);
  }
  ctx.restore();
}

function gingham(ctx, x, y, w, h, color, size) {
  ctx.fillStyle = '#efe8d6';
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = color;
  for (let px = x; px < x + w; px += size * 2) ctx.fillRect(px, y, size, h);
  for (let py = y; py < y + h; py += size * 2) ctx.fillRect(x, py, w, size);
  ctx.restore();
  fibres(ctx, x, y, w, h, 0.06, 3);
}

function corduroy(ctx, x, y, w, h, base) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  for (let px = x; px < x + w; px += 9) {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(px, y, 4, h);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(px + 6, y, 2, h);
  }
}

function polka(ctx, x, y, w, h, base, dot, gap, r) {
  ctx.save();
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = dot;
  for (let j = 0, py = y + gap / 2; py < y + h + gap; py += gap, j++) {
    for (let px = x + (j % 2 ? gap : gap / 2); px < x + w + gap; px += gap) {
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Comic-book dots that get bigger towards the edges.
function halftone(ctx, W, H, color, gap = 22) {
  ctx.fillStyle = color;
  for (let y = gap / 2; y < H; y += gap) {
    for (let x = gap / 2; x < W; x += gap) {
      const edge = Math.min(x, W - x, y, H - y) / 260;
      const r = gap * 0.42 * Math.max(0.12, 1 - edge);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }
}

function scallopPath(ctx, x, y, w, h, r) {
  const nx = Math.max(1, Math.round((w - 2 * r) / (2 * r)));
  const ny = Math.max(1, Math.round((h - 2 * r) / (2 * r)));
  const sx = (w - 2 * r) / nx;
  const sy = (h - 2 * r) / ny;
  const bump = (bx, by) => { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, TAU); };
  ctx.beginPath();
  ctx.rect(x + r, y + r, w - 2 * r, h - 2 * r);
  for (let i = 0; i <= nx; i++) { bump(x + r + i * sx, y + r); bump(x + r + i * sx, y + h - r); }
  for (let j = 1; j < ny; j++) { bump(x + r, y + r + j * sy); bump(x + w - r, y + r + j * sy); }
}

// A lace doily: scalloped edge, punched holes you can see through, stitching.
function lace(ctx, x, y, w, h, r, color, shade) {
  const layer = makeCanvas(w, h);
  const c = layer.getContext('2d');
  c.fillStyle = color;
  scallopPath(c, 0, 0, w, h, r);
  c.fill();
  c.strokeStyle = shade;
  c.lineWidth = 3;
  c.strokeRect(r * 3.2, r * 3.2, w - r * 6.4, h - r * 6.4);
  c.setLineDash([3, 9]);
  c.lineWidth = 2.5;
  c.strokeRect(r * 2.6, r * 2.6, w - r * 5.2, h - r * 5.2);
  c.setLineDash([]);
  c.globalCompositeOperation = 'destination-out';
  aroundRect(r * 1.7, r * 1.7, w - r * 3.4, h - r * 3.4, r * 1.5, (px, py) => {
    c.beginPath();
    c.arc(px, py, r * 0.26, 0, TAU);
    c.fill();
  });
  ctx.save();
  ctx.shadowColor = 'rgba(40,0,0,0.35)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(layer, x, y);
  ctx.restore();
}

/* =====================  little decorations  ===================== */

const FOIL = {
  gold: ['#fff3c4', '#e2bf68', '#9c7424'],
  silver: ['#ffffff', '#dcdce4', '#8f8d9c'],
};

// style: 'gold' | 'silver' (shiny foil) or any colour (flat). outline: only the edge.
function star(ctx, x, y, R, style = 'gold', { outline = false, glow = false, spin } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin ?? (((x * 7 + y * 3) % 40) - 20) * (Math.PI / 180));
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? R * 0.45 : R;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  const foil = FOIL[style];
  if (outline) {
    ctx.lineWidth = R * 0.14;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = foil ? foil[1] : style;
    ctx.stroke();
  } else {
    if (foil) {
      const g = ctx.createLinearGradient(-R, -R, R, R);
      foil.forEach((col, i) => g.addColorStop(i / 2, col));
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = style;
    }
    ctx.shadowColor = glow ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = glow ? R * 0.8 : R * 0.3;
    ctx.shadowOffsetY = glow ? 0 : R * 0.1;
    ctx.fill();
  }
  ctx.restore();
}

// Four-pointed twinkle.
function sparkle(ctx, x, y, R, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -R);
  ctx.quadraticCurveTo(0, 0, R, 0);
  ctx.quadraticCurveTo(0, 0, 0, R);
  ctx.quadraticCurveTo(0, 0, -R, 0);
  ctx.quadraticCurveTo(0, 0, 0, -R);
  ctx.fill();
  ctx.restore();
}

// A faceted stone in a gold setting.
function gem(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = r * 0.5;
  ctx.shadowOffsetY = r * 0.2;
  const rim = ctx.createLinearGradient(-r, -r, r, r);
  FOIL.gold.forEach((col, i) => rim.addColorStop(i / 2, col));
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.2, 0, TAU);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  const oct = (rr) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + Math.PI / 8;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
  };
  oct(r);
  ctx.fillStyle = color;
  ctx.fill();
  const depth = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  depth.addColorStop(0, 'rgba(255,255,255,0.55)');
  depth.addColorStop(0.5, 'rgba(255,255,255,0)');
  depth.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = depth;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, r * 0.05);
  oct(r * 0.55);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.38, r * 0.2, r * 0.11, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function flower(ctx, x, y, r, petal, middle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(x + y);
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = r * 0.3;
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.36, r * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = middle;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function smiley(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ffd83a';
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = r * 0.3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = INK;
  for (const ex of [-0.33, 0.33]) {
    ctx.beginPath();
    ctx.ellipse(ex * r, -0.25 * r, r * 0.09, r * 0.16, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0.02 * r, r * 0.55, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

// Felt star with little running stitches.
function feltStar(ctx, x, y, R, color, spin = 0.2) {
  star(ctx, x, y, R, color, { spin });
  ctx.save();
  ctx.setLineDash([R * 0.08, R * 0.08]);
  star(ctx, x, y, R * 0.78, 'rgba(255,240,220,0.6)', { outline: true, spin });
  ctx.restore();
}

/* =====================  the themes  ===================== */

const lace_ = {
  id: 'lace',
  name: 'Lace & Stripes',
  box: { pad: 220, top: 220, bottom: 260, gap: 40 },
  back(ctx, { W, H }) {
    stripes(ctx, 0, 0, W, H, ['#b5121b', '#f3b9c1'], 64);
    fibres(ctx, 0, 0, W, H);
    lace(ctx, 70, 70, W - 140, H - 140, 24, '#fbf6ec', '#e2d4b8');
    ctx.fillStyle = INK;
    ctx.fillRect(170, 170, W - 340, H - 340);
  },
  front(ctx, { W, H }) {
    text(ctx, `jen's photobooth · ${today()}`, W / 2, H - 205, '32px "Special Elite"', '#ece5d8');
    const r = rng(3);
    for (let y = 140; y < H - 100; y += 230 + r() * 120) {
      const left = r() > 0.5;
      star(ctx, left ? 24 + r() * 36 : W - 24 - r() * 36, y, 16 + r() * 16, r() > 0.5 ? 'gold' : 'silver');
      star(ctx, left ? W - 172 : 172, y + 120, 10 + r() * 6, 'silver');
    }
    [[122, 122, '#d0173a'], [W - 122, 122, '#3ab4c8'], [122, H - 122, '#f07aa2'], [W - 122, H - 122, '#e9ad2f']]
      .forEach(([x, y, c]) => gem(ctx, x, y, 22, c));
  },
};

const corduroy_ = {
  id: 'corduroy',
  name: 'Corduroy Doily',
  box: { pad: 250, top: 250, bottom: 250, gap: 130 },
  back(ctx, { W, H }) {
    gingham(ctx, 0, 0, W, H, '#7f9668', 30);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#5a1a22';
    ctx.fillRect(56, 56, W - 112, H - 112);
    ctx.restore();
    corduroy(ctx, 56, 56, W - 112, H - 112, '#5a1a22');
  },
  mount(ctx, s) {
    lace(ctx, s.x - 52, s.y - 52, s.w + 104, s.h + 104, 13, '#f2e9d6', '#d9c9aa');
  },
  front(ctx, L) {
    const { W, H, slots } = L;
    const gold = '#ead68f';
    star(ctx, W / 2, slots[0].y - 140, 30, gold, { outline: true });
    for (const s of slots) {
      const right = s.i % 2 === 1;
      star(ctx, right ? s.x + s.w + 92 : s.x - 92, s.y + s.h * (right ? 0.15 : 0.8), 32, gold, { outline: true });
      star(ctx, right ? s.x - 92 : s.x + s.w + 92, s.y + s.h * (right ? 0.9 : 0.1), 22, gold, { outline: true });
    }
    text(ctx, `jen's photobooth · ${today()}`, W / 2, H - 118, '30px "Special Elite"', '#efe3c8');
  },
};

const JEWELS = ['#d0173a', '#f07aa2', '#3ab4c8', '#e9ad2f', '#7b4fd6', '#3aa55a', '#ff7a3d', '#dfe9ff'];
const jewel_ = {
  id: 'jewel',
  name: 'Jewel Box',
  box: { pad: 240, top: 250, bottom: 330, gap: 90 },
  back(ctx, { W, H }) {
    polka(ctx, 0, 0, W, H, '#fbd9e1', '#fff3f6', 46, 4);
    ctx.save();
    ctx.shadowColor = 'rgba(80,0,20,0.35)';
    ctx.shadowBlur = 20;
    ctx.strokeStyle = '#e3bd6c';
    ctx.lineWidth = 160;
    ctx.strokeRect(104, 104, W - 208, H - 208);
    ctx.restore();
  },
  mount(ctx, s) {
    ctx.save();
    ctx.shadowColor = 'rgba(80,0,20,0.3)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(s.x - 20, s.y - 20, s.w + 40, s.h + 40);
    ctx.restore();
  },
  front(ctx, { W, H }) {
    const r = rng(21);
    aroundRect(104, 104, W - 208, H - 208, 62, (x, y, k) => {
      const jx = x + (r() - 0.5) * 70;
      const jy = y + (r() - 0.5) * 70;
      const col = JEWELS[Math.floor(r() * JEWELS.length)];
      const kind = r();
      if (k === 3) smiley(ctx, jx, jy, 34);
      else if (kind < 0.55) gem(ctx, jx, jy, 16 + r() * 16, col);
      else if (kind < 0.82) flower(ctx, jx, jy, 26 + r() * 14, col, '#ffe9a8');
      else star(ctx, jx, jy, 22 + r() * 12, r() > 0.5 ? 'gold' : 'silver');
    });
    text(ctx, "jen's photobooth", W / 2, H - 238, 'italic 700 50px "Playfair Display"', '#a0123a');
    text(ctx, today(), W / 2, H - 200, '24px "Special Elite"', '#9b6a76');
  },
};

const gallery_ = {
  id: 'gallery',
  name: 'Gallery Wall',
  box: { pad: 250, top: 250, bottom: 330, gap: 90 },
  back(ctx, { W, H }) {
    // tinsel curtain
    const r = rng(5);
    ctx.fillStyle = '#b8b7c0';
    ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 3) {
      ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.5})` : `rgba(60,60,80,${r() * 0.3})`;
      ctx.fillRect(x, 0, 2, H);
    }
    ctx.fillStyle = '#fff';
    for (let i = 0; i < (W * H) / 3000; i++) ctx.fillRect(r() * W, r() * H, 2, 2);
    // scalloped wooden frame
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    const wood = ctx.createLinearGradient(0, 0, W, H);
    wood.addColorStop(0, '#8a4a28');
    wood.addColorStop(0.5, '#6b3519');
    wood.addColorStop(1, '#4c220f');
    ctx.fillStyle = wood;
    scallopPath(ctx, 40, 40, W - 80, H - 80, 30);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(30,10,0,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      const y = r() * H;
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.bezierCurveTo(W / 3, y + (r() - 0.5) * 60, (2 * W) / 3, y + (r() - 0.5) * 60, W - 40, y);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#2e1409';
    ctx.fillRect(150, 150, W - 300, H - 300);
    polka(ctx, 162, 162, W - 324, H - 324, '#4a2a1f', '#efe3c8', 64, 9);
  },
  mount(ctx, s) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fbf8f1';
    ctx.fillRect(s.x - 18, s.y - 18, s.w + 36, s.h + 36);
    ctx.restore();
  },
  front(ctx, { W, H }) {
    star(ctx, W - 150, 150, 120, '#1d2340', { spin: 0.25 });
    feltStar(ctx, 120, H - 300, 80, '#a3161d', -0.2);
    feltStar(ctx, 96, 260, 48, '#a3161d', 0.3);
    ransomText(ctx, "jen's photobooth", W / 2, H - 238, 52);
  },
};

const young_ = {
  id: 'young',
  name: 'Forever Young',
  box: { pad: 160, top: 450, bottom: 330, gap: 46 },
  back(ctx, { W, H }) {
    ctx.fillStyle = '#f2e535';
    ctx.fillRect(0, 0, W, H);
    fibres(ctx, 0, 0, W, H, 0.05, 9);
    const r = rng(8);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const y = 400 + r() * (H - 400);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y + (r() - 0.5) * 40);
      ctx.stroke();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#466f2b';
    ctx.fillRect(0, 0, W, 390);
    ctx.restore();
    fibres(ctx, 0, 0, W, 390, 0.1, 4);
  },
  mount(ctx, s) {
    ctx.fillStyle = '#2c4a1c';
    ctx.fillRect(s.x - 12, s.y - 12, s.w + 24, s.h + 24);
  },
  front(ctx, { W, H, slots }) {
    pixelScript(ctx, 'Forever young', W / 2, 200, 980, '#f4ea3c', '#2c4a1c');
    [[110, 90, 30], [W - 120, 310, 24], [W / 2 + 400, 70, 20], [200, 330, 16]]
      .forEach(([x, y, R]) => star(ctx, x, y, R, '#f4ea3c'));
    pixelScript(ctx, "jen's photobooth", W / 2, H - 175, 720, '#24401a', '#cfc7de');
    const r = rng(14);
    const colors = ['#24401a', '#c9b3e6', '#e88fb3'];
    for (const s of slots) {
      star(ctx, r() > 0.5 ? 70 : W - 70, s.y + r() * s.h, 18 + r() * 10, colors[s.i % 3]);
    }
    star(ctx, W - 90, H - 80, 22, '#24401a');
    star(ctx, 90, H - 260, 20, '#c9b3e6');
  },
};

const card_ = {
  id: 'card',
  name: 'Trading Card',
  box: { pad: 180, top: 280, bottom: 560, gap: 50 },
  back(ctx, { W, H }) {
    ctx.fillStyle = '#3f76c9';
    ctx.fillRect(0, 0, W, H);
    const r = rng(2);
    ctx.fillStyle = '#2f5fae';
    for (let y = 40; y < H; y += 90) {
      for (let x = (y / 90) % 2 ? 40 : 85; x < W; x += 90) {
        const k = Math.floor(r() * 3);
        if (k === 0) star(ctx, x, y, 16, '#2f5fae', { spin: r() });
        else if (k === 1) text(ctx, '♥', x, y + 12, '34px "Archivo Black"', '#2f5fae');
        else text(ctx, '♪', x, y + 12, '38px "Archivo Black"', '#2f5fae');
      }
    }
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#e0362f';
    roundRect(ctx, 60, 60, W - 120, H - 120, 70);
    ctx.stroke();
    // name banner
    roundRect(ctx, W / 2 - 250, 110, 500, 100, 12);
    ctx.fillStyle = '#e0362f';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    text(ctx, "JEN'S BOOTH", W / 2, 180, '54px "Archivo Black"', '#fbf3e4');
    // camera badge
    ctx.save();
    ctx.translate(W - 150, 150);
    ctx.fillStyle = '#f39a6b';
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    roundRect(ctx, -50, -26, 100, 66, 12);
    ctx.stroke();
    ctx.strokeRect(-24, -40, 30, 14);
    ctx.beginPath();
    ctx.arc(0, 7, 20, 0, TAU);
    ctx.stroke();
    ctx.restore();
  },
  mount(ctx, s) {
    roundRect(ctx, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 10);
    ctx.fillStyle = '#e0362f';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK;
    ctx.stroke();
  },
  edge(ctx, s) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  },
  front(ctx, { W, H }) {
    const cream = '#fbf3e4';
    const x0 = this.box.pad;
    const w = W - x0 * 2;
    const panel = (x, y, pw, ph, r) => {
      roundRect(ctx, x, y, pw, ph, r);
      ctx.fillStyle = '#e0362f';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = INK;
      ctx.stroke();
    };
    const bar = (x, y, label, amount) => {
      text(ctx, label, x, y, '26px "Archivo Black"', cream, 'left');
      roundRect(ctx, x, y + 12, 190, 14, 7);
      ctx.fillStyle = cream;
      ctx.fill();
      roundRect(ctx, x, y + 12, 190 * amount, 14, 7);
      ctx.fillStyle = INK;
      ctx.fill();
    };
    const y0 = H - 520;
    panel(x0, y0, w, 170, 40);
    bar(x0 + 50, y0 + 62, 'CUTENESS', 0.95);
    bar(x0 + 50, y0 + 128, 'POSE', 0.7);
    bar(x0 + w - 240, y0 + 62, 'VIBES', 1);
    bar(x0 + w - 240, y0 + 128, 'SMILE', 0.85);
    text(ctx, 'STATS', W / 2, y0 + 108, '58px "Archivo Black"', cream);
    const rows = [['SAY CHEESE', 'ATK 300'], ['PEACE SIGN', 'ATK 250']];
    rows.forEach(([move, atk], i) => {
      const y = y0 + 200 + i * 100;
      panel(x0, y, w - 210, 80, 10);
      text(ctx, move, x0 + 30, y + 54, '34px "Archivo Black"', cream, 'left');
      text(ctx, atk, x0 + w - 240, y + 54, '34px "Archivo Black"', cream, 'right');
    });
    panel(x0 + w - 190, y0 + 200, 190, 180, 12);
    text(ctx, 'HP', x0 + w - 95, y0 + 252, '40px "Archivo Black"', cream);
    text(ctx, '999', x0 + w - 95, y0 + 296, '34px "Archivo Black"', cream);
    text(ctx, '♥', x0 + w - 95, y0 + 362, '62px "Archivo Black"', '#3f76c9');
    text(ctx, `jen's photobooth · ${today()}`, W / 2, H - 88, '24px "Special Elite"', cream);
  },
};

const pop_ = {
  id: 'pop',
  name: 'Kira Kira Pop',
  box: { pad: 170, top: 330, bottom: 270, gap: 70 },
  back(ctx, { W, H }) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, '#ffe680');
    g.addColorStop(1, '#f5b83a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (const [ox, oy, a0] of [[0, 0, 0], [W, H, Math.PI]]) {
      for (let k = 0; k < 4; k++) {
        const a = a0 + 0.12 + k * 0.38;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(a) * 3000, oy + Math.sin(a) * 3000);
        ctx.lineTo(ox + Math.cos(a + 0.12) * 3000, oy + Math.sin(a + 0.12) * 3000);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 0.5;
    halftone(ctx, W, H, '#c9821e');
    ctx.globalAlpha = 1;
  },
  mount(ctx, s) {
    ctx.fillStyle = '#3a73c4';
    ctx.fillRect(s.x - 24, s.y - 24, s.w + 48, s.h + 48);
    ctx.save();
    ctx.setLineDash([16, 10]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(s.x - 12, s.y - 12, s.w + 24, s.h + 24);
    ctx.restore();
  },
  front(ctx, { W, H, slots }) {
    text(ctx, "jen's photobooth", W / 2, 150, '96px "Great Vibes"', INK);
    [[W / 2 - 330, 80, 22], [W / 2 + 340, 120, 16], [W / 2 + 300, 60, 12]].forEach(([x, y, R]) => sparkle(ctx, x, y, R, INK));
    ctx.save();
    ctx.translate(slots[0].x + 210, slots[0].y - 30);
    ctx.rotate(-0.1);
    ctx.font = '96px "Titan One"';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#e02a74';
    ctx.fillText('KIRA KIRA!', 8, 10);
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#fff';
    ctx.strokeText('KIRA KIRA!', 0, 0);
    ctx.fillStyle = '#ff4f9a';
    ctx.fillText('KIRA KIRA!', 0, 0);
    ctx.restore();
    const last = slots[slots.length - 1];
    star(ctx, W - 120, slots[0].y + slots[0].h * 0.75, 74, '#ffe94d', { glow: true, spin: 0.2 });
    star(ctx, 96, last.y + last.h * 0.6, 56, '#ffe94d', { glow: true, spin: -0.3 });
    const r = rng(6);
    for (const s of slots) {
      star(ctx, s.i % 2 ? 60 : W - 60, s.y + r() * s.h * 0.5, 20 + r() * 10, '#ff6fae');
      sparkle(ctx, s.i % 2 ? W - 70 : 70, s.y + s.h * 0.4 + r() * s.h * 0.5, 22, '#fff');
    }
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fff';
    ctx.font = '46px "Titan One"';
    ctx.textAlign = 'center';
    ctx.strokeText('sparkle ★ shine ★ smile', W / 2, H - 140);
    text(ctx, 'sparkle ★ shine ★ smile', W / 2, H - 140, '46px "Titan One"', '#3a73c4');
    text(ctx, today(), W / 2, H - 84, '26px "Special Elite"', INK);
  },
};

const PANELS = ['#e3442f', '#3fa64a', '#e05aa0', '#f2d23a', '#f08a2c', '#5ab3e6'];
const TITLES = ['#f2d23a', '#5fd068', '#ff8a3d', '#ff5c8a', '#6cc6ff'];
const sports_ = {
  id: 'sports',
  name: 'Retro Sports Card',
  box: { pad: 170, top: 250, bottom: 200, gap: 300 },
  back(ctx, { W, H }) {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#c9c5bd');
    g.addColorStop(0.45, '#e2dfd8');
    g.addColorStop(1, '#c4c0b8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  },
  mount(ctx, s) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    roundRect(ctx, s.x - 50, s.y - 150, s.w + 100, s.h + 270, 16);
    ctx.fillStyle = '#f6f1e3';
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PANELS[s.i % PANELS.length];
    ctx.fillRect(s.x, s.y, s.w, s.h);
  },
  shape(ctx, s) {
    ctx.beginPath();
    ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, s.w * 0.42, s.h * 0.46, 0, 0, TAU);
  },
  edge(ctx, s, L) {
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#3d8fd6';
    ctx.beginPath();
    ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, s.w * 0.42, s.h * 0.46, 0, 0, TAU);
    ctx.stroke();
    const words = L.count === 1 ? ['SUPERSTAR'] : ['SMILE', 'SILLY', 'CUTE', 'COOL'];
    const title = words[s.i];
    bubbleText(ctx, title, s.x + s.w / 2, s.y - 34, fitSize(ctx, title, '"Titan One"', 116, s.w - 40), TITLES[s.i % TITLES.length]);
    text(ctx, "JEN'S", s.x, s.y + s.h + 52, '30px "Archivo Black"', INK, 'left');
    text(ctx, 'PHOTOBOOTH', s.x, s.y + s.h + 98, '46px "Archivo Black"', '#d8322a', 'left');
    text(ctx, `POSE #${s.i + 1}`, s.x + s.w, s.y + s.h + 98, '28px "Archivo Black"', INK, 'right');
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s.x + s.w - 64, s.y + s.h - 64, 52, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    star(ctx, s.x + s.w - 64, s.y + s.h - 62, 34, '#d8322a', { spin: 0 });
  },
};

const THEMES = [lace_, corduroy_, jewel_, gallery_, young_, card_, pop_, sports_];
