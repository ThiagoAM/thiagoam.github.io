/* A mão que desenha: acaso com semente, formas cortadas, retícula de grão e o relógio de 24 quadros. Nada aqui conhece as telas. */

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mod = (v, n) => ((v % n) + n) % n;
export const smooth = t => t * t * (3 - 2 * t);

export function random(seed) {
  let s = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    in: (a, b) => a + (b - a) * next(),
    int: (a, b) => Math.floor(a + (b - a + 1) * next()),
    pick: l => l[Math.floor(next() * l.length)],
    sign: () => (next() < 0.5 ? -1 : 1),
    odds: p => next() < p
  });
}

/* ---------- cores, lidas da folha de estilo ---------- */

export const ink = {};
export function readInk() {
  const css = getComputedStyle(document.documentElement);
  for (const k of ['ground', 'dim', 'dim2', 'paper', 'mass', 'wash', 'ghost', 'rim', 'accent', 'onaccent', 'up', 'down', 'mark', 'mark2'])
    ink[k] = css.getPropertyValue('--' + k).trim();
  return ink;
}

/* ---------- formas ---------- */

export function toPath(polys) {
  const p = new Path2D();
  for (const poly of polys) {
    poly.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
  }
  return p;
}

/* ---------- retícula ---------- */

const tiles = new Map();
/** Pontos que rareiam para baixo. A mesma cor e a mesma altura devolvem o mesmo desenho. */
function tile(color, height) {
  const key = color + height;
  if (tiles.has(key)) return tiles.get(key);
  const w = 256;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = height;
  const c = cv.getContext('2d');
  c.fillStyle = color;
  const r = random(height + 7);
  const cloud = Array.from({ length: 17 * 40 }, r);
  const at = (i, j) => cloud[(i % 16) + (j % 40) * 17];
  for (let y = 0; y < height; y++) for (let x = 0; x < w; x++) {
    const [u, v] = [x / 16, y / 16];
    const [i, j] = [u | 0, v | 0];
    const n = lerp(lerp(at(i, j), at(i + 1, j), u - i), lerp(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
    if (r() * 0.8 + n * 0.34 - 0.07 < 0.01 + 0.62 * (1 - y / height) ** 2.6) c.fillRect(x, y, 1, 1);
  }
  tiles.set(key, cv);
  return cv;
}
export function grain(c, path, color, { x = 0, y = 0, length = 120, angle = 90, size = 1.5, boil = 0 } = {}) {
  const h = [48, 96, 192, 384].find(n => n >= (length / size) * 0.8) || 384;
  const p = c.createPattern(tile(color, h), 'repeat-x');
  p.setTransform(new DOMMatrix().translate(x, y).rotate(angle - 90).scale(size, length / h).translate(boil * 61, 0));
  c.save();
  c.imageSmoothingEnabled = false;
  c.fillStyle = p;
  c.fill(path);
  c.restore();
}
/** Linhas paralelas: a imagem entre dois quadros. */
export function striate(c, x, y, w, h, color, gap = 5, thick = 2) {
  c.fillStyle = color;
  for (let k = y; k < y + h; k += gap) c.fillRect(x, k, w, thick);
}

/* ---------- relógio: 24 desenhos por segundo, só do que está à vista ---------- */

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const actors = new Set();
let raf = 0, t0 = 0, last = -1;
function beat(now) {
  raf = actors.size ? requestAnimationFrame(beat) : 0;
  t0 ||= now;
  const f = Math.floor(((now - t0) / 1000) * 24);
  if (f === last) return;
  last = f;
  for (const a of [...actors]) if (a(f) === false) actors.delete(a);
}
/** Chama `fn(quadro)` a 24 por segundo até que ela devolva false. */
export function act(fn) {
  actors.add(fn);
  raf ||= requestAnimationFrame(beat);
  return () => actors.delete(fn);
}
/** Conta de 0 a `n` quadros e chama `done` no fim. */
export function run(n, fn, done) {
  if (calm.matches) { fn(n); done?.(); return () => {}; }
  let start = -1;
  return act(f => {
    if (start < 0) start = f;
    const k = f - start;
    fn(Math.min(k, n));
    if (k < n) return true;
    done?.();
    return false;
  });
}
export function fit(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return null;
  const d = Math.min(3, Math.max(2, devicePixelRatio || 1));
  const [pw, ph] = [Math.round(w * d), Math.round(h * d)];
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const c = canvas.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  return { c, w, h, d };
}
