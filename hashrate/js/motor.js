/* A linguagem dos conjuntos: planos chapados cortados na régua, grão de spray, fio violeta de um lado só e linha que corre em cotovelos.
   Tudo a 24 quadros por segundo, e cada desenho fica parado por dois ou três deles antes de trocar de golpe. */
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const part = (v, a, b) => clamp((v - a) / (b - a));
export const mod = (a, n) => ((a % n) + n) % n;
export const smooth = t => t * t * (3 - 2 * t);
export const out = t => 1 - (1 - t) ** 3;
export const inn = t => t ** 3;
export const back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
/** Quadro de cinema e o desenho em cartaz quando cada um dura n quadros. */
export const frame = t => Math.floor(t * 24 + 1e-4);
export const on = (t, n = 2) => Math.floor((t * 24) / n + 1e-4);
/** Golpe: salta para 1 e volta em poucos desenhos, passando um pouco do ponto. n = desenhos desde o golpe. */
export const HIT = [0.55, 1, 0.62, 0.3, 0.1, -0.05, 0.02];
export const hit = n => HIT[n] ?? 0;

export function rng(seed) {
  let a = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.in = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = list => list[Math.floor(r() * list.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.odds = p => r() < p;
  return r;
}

/* ---------- formas: cada uma devolve uma lista de [x, y] ---------- */

/** Tira ao longo de um eixo, com as duas bordas escorregando em pontos diferentes e farpas onde ele dobra. */
export function limb(r, axis, widths, o = {}) {
  const slip = o.slip ?? 0.6, spur = o.spur ?? 0.5, n = axis.length, dirs = [];
  for (let i = 0; i < n - 1; i++) { const dx = axis[i + 1][0] - axis[i][0], dy = axis[i + 1][1] - axis[i][1], l = Math.hypot(dx, dy) || 1e-6; dirs.push([dx / l, dy / l, l]); }
  const side = s => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = dirs[Math.max(0, i - 1)], b = dirs[Math.min(n - 2, i)];
      let nx = -(a[1] + b[1]), ny = a[0] + b[0]; const l = Math.hypot(nx, ny) || 1e-6; nx /= l; ny /= l;
      const half = (widths[i] / 2) * Math.min(1.7, 1 / Math.max(0.35, nx * -b[1] + ny * b[0])) * s, p = [axis[i][0] + nx * half, axis[i][1] + ny * half], turn = a[0] * b[1] - a[1] * b[0];
      if (i > 0 && i < n - 1 && turn * s < -0.12 && r.odds(spur)) { const k = widths[i] * r.in(0.25, 0.8); pts.push([p[0] + a[0] * k, p[1] + a[1] * k]); }
      pts.push(p);
      if (i < n - 1 && r.odds(slip)) {
        const at = r.in(0.18, 0.82), w = lerp(widths[i], widths[i + 1], at), q = [axis[i][0] + b[0] * b[2] * at, axis[i][1] + b[1] * b[2] * at], mx = -b[1] * s, my = b[0] * s;
        const step = w * r.in(0.1, 0.34) * r.sign(), run = Math.min(b[2] * 0.06, w * r.in(0.08, 0.5) + 1), e = w / 2;
        pts.push([q[0] + mx * e, q[1] + my * e]);
        if (r.odds(0.45)) pts.push([q[0] + b[0] * run * 0.4 + mx * (e + Math.abs(step) * 1.5), q[1] + b[1] * run * 0.4 + my * (e + Math.abs(step) * 1.5)]);
        pts.push([q[0] + b[0] * run + mx * (e + step), q[1] + b[1] * run + my * (e + step)]);
      }
    }
    return pts;
  };
  return side(1).concat(side(-1).reverse());
}
/** Lâmina reta de a até b. */
export const blade = (r, a, b, w0, w1, o) => limb(r, [a, mix(a, b, r.in(0.35, 0.65)), b], [w0, lerp(w0, w1, 0.5) * r.in(0.8, 1.2), w1], o);
/** Raio feito na régua: trechos longos e retos com pequenos cotovelos para o lado. */
export function bolt(r, a, b, o = {}) {
  const n = o.n ?? 4, amp = o.amp ?? 40, jog = o.jog ?? 8, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-6, nx = -dy / l, ny = dx / l, pts = [a];
  for (let i = 1; i <= n; i++) {
    const t = i === n ? 1 : (i + r.in(-0.32, 0.32)) / n, off = i === n ? 0 : r.in(-1, 1) * amp, p = [a[0] + dx * t + nx * off, a[1] + dy * t + ny * off], q = pts.at(-1);
    if (r.odds(0.7)) { const at = mix(q, p, r.in(0.25, 0.8)), sx = p[0] - q[0], sy = p[1] - q[1], sl = Math.hypot(sx, sy) || 1e-6, k = jog * r.in(0.5, 1.6) * r.sign(), z = jog * r.in(-0.5, 0.8); pts.push(at, [at[0] + (-sy / sl) * k + (sx / sl) * z, at[1] + (sx / sl) * k + (sy / sl) * z]); }
    pts.push(p);
  }
  return pts;
}
/** Estilhaço de três ou quatro lados. */
export function shard(r, x, y, size, angle, stretch = 2.4) {
  const c = Math.cos(angle), s = Math.sin(angle), at = (u, v) => [x + (u * c - v * s) * size, y + (u * s + v * c) * size], L = stretch;
  if (r.odds(0.4)) return [at(-L * r.in(0.5, 1), r.in(-0.2, 0.2)), at(r.in(-0.2, 0.4), -r.in(0.25, 0.6)), at(L * r.in(0.5, 1), r.in(-0.3, 0.3))];
  return [at(-L * r.in(0.5, 1), r.in(-0.25, 0.25)), at(r.in(-0.5, 0.2), -r.in(0.2, 0.6)), at(L * r.in(0.5, 1), r.in(-0.3, 0.3)), at(r.in(-0.2, 0.5), r.in(0.15, 0.6))];
}
/** Crescente: dois arcos que se encontram em pontas. */
export function claw(x, y, R, from, to, thick, lean = 0.5, n = 30) {
  const a = [], b = [];
  for (let i = 0; i <= n; i++) { const s = i / n, q = lerp(from, to, s), body = Math.sin(Math.PI * s ** lerp(1.6, 0.62, lean)) * thick; a.push([x + Math.cos(q) * R, y + Math.sin(q) * R]); b.push([x + Math.cos(q) * (R - body), y + Math.sin(q) * (R - body)]); }
  return a.concat(b.reverse());
}
export const circle = (x, y, R, n = 48) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * R, y + Math.sin((i / n) * TAU) * R]);
/** Cunhas que se abrem de um ponto. */
export function rays(r, x, y, count, near, far, width, from = 0, to = TAU) {
  return Array.from({ length: count }, (_, i) => { const a = lerp(from, to, (i + r.in(0.05, 0.95)) / count), w = width * r.in(0.15, 1), n = near * r.in(0.5, 2.2); return [[x + Math.cos(a) * n, y + Math.sin(a) * n], [x + Math.cos(a - w) * far, y + Math.sin(a - w) * far], [x + Math.cos(a + w) * far, y + Math.sin(a + w) * far]]; });
}
/** Olhar de personagem: vira, segura, vira de novo. Devolve [x, y] de -1 a 1, trocando de golpe em três desenhos. */
const die = n => { const x = Math.sin(n * 127.1 + 11.3) * 43758.5453; return x - Math.floor(x); };
export const dice = die;
export const glance = (t, hold = 4.2, seed = 0) => { const n = Math.floor(t / hold), k = clamp(Math.floor((t - n * hold) * 12) / 3), at = i => [die(i + seed) * 2 - 1, die(i + seed + 50) * 2 - 1]; return mix(at(n - 1), at(n), out(k)); };
/** Agulha: triângulo longuíssimo, com a ponta em b. */
export const needle = (a, b, w) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w / 2, ny = ((b[0] - a[0]) / l) * w / 2; return [[a[0] + nx, a[1] + ny], b, [a[0] - nx, a[1] - ny]]; };
/** Estrela de quatro pontas. */
export const star = (x, y, R, k = 0.16, a = 0) => Array.from({ length: 8 }, (_, i) => { const q = a + (i / 8) * TAU, d = i % 2 ? R * k : i % 4 ? R * 0.72 : R; return [x + Math.sin(q) * d, y - Math.cos(q) * d]; });
export const turn = (pts, a, x = 0, y = 0) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(p => [x + (p[0] - x) * c - (p[1] - y) * s, y + (p[0] - x) * s + (p[1] - y) * c]); };
export const move = (pts, dx, dy, k = 1, ky = k) => pts.map(p => [p[0] * k + dx, p[1] * ky + dy]);
export function path(polys) {
  const p = new Path2D(); if (polys.length && typeof polys[0][0] === 'number') polys = [polys];
  for (const q of polys) { if (!q?.length) continue; p.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) p.lineTo(q[i][0], q[i][1]); p.closePath(); }
  return p;
}
export const rect = (w, h, m = 60) => path([[-m, -m], [w + m, -m], [w + m, h + m], [-m, h + m]]);

/* ---------- tinta ---------- */

export const VIOLET = '#6a22ff', INK = '#07041a', WHITE = '#f8f6f3', CORAL = '#ff3b55', BLUE = '#0c42fd', GREEN = '#5dfa79';
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const blend = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };

/** Cor chapada. `rim` = [dx, dy, cor] desenha antes a mesma forma fora de registro. `spray` põe grão por cima. */
export function fill(c, shape, color, o = {}) {
  const p = shape instanceof Path2D ? shape : path(shape), rule = o.rule ?? 'nonzero';
  if (o.rim) { const [x, y, tint = VIOLET] = o.rim; c.save(); c.translate(x, y); c.fillStyle = tint; c.fill(p, rule); c.restore(); }
  if (color) { c.fillStyle = color; c.fill(p, rule); }
  if (o.spray) spray(c, p, { rule, ...o.spray });
  return p;
}
/** Linha de régua; `wedge` engrossa um dos trechos até virar lâmina. */
export function line(c, pts, width, color, o = {}) {
  if (pts.length < 2) return;
  c.strokeStyle = color; c.lineWidth = width; c.lineJoin = o.join ?? 'miter'; c.miterLimit = 5; c.lineCap = o.cap ?? 'butt';
  c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (o.close) c.closePath(); c.stroke();
  if (o.wedge !== undefined && pts.length > 2) { const i = Math.floor(clamp(o.wedge, 0, 0.999) * (pts.length - 1)), [a, b] = [pts[i], pts[i + 1]]; fill(c, needle(b, a, width * (o.swell ?? 5)), color); }
}
/** O trecho de uma linha entre dois pontos do percurso, de 0 a 1. */
export function stretch(pts, from, to) {
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len.at(-1), a = clamp(from) * L, b = clamp(to) * L; if (b <= a) return [];
  const at = s => { let k = 1; while (k < len.length - 1 && len[k] < s) k++; return mix(pts[k - 1], pts[k], (s - len[k - 1]) / (len[k] - len[k - 1] || 1)); }, r = [at(a)];
  len.forEach((s, i) => { if (s > a && s < b) r.push(pts[i]); }); r.push(at(b)); return r;
}

/* ---------- grão: a luz espirrada sobre a cor chapada ---------- */

const GRAIN = { quente: [['#ffffff', 0.62], ['#ffc2da', 0.24], ['#ff6aa2', 0.14]], papel: [['#f8f6f3', 1]], tinta: [['#07041a', 1]], azul: [['#c9d7ff', 0.6], ['#6d92ff', 0.4]], verde: [['#eafff0', 0.6], ['#9dffb0', 0.4]], coral: [['#ff3b55', 0.8], ['#ff8a9c', 0.2]], violeta: [['#6a22ff', 0.7], ['#b48cff', 0.3]] };
const tiles = new Map(), TW = 512, TH = [128, 256, 512];
/** Um azulejo de grão: denso no alto, ralo embaixo. Pontos de três tamanhos, em manchas, como tinta de aerossol. */
function tile(kind, H) {
  const key = kind + H; if (tiles.has(key)) return tiles.get(key);
  const cv = document.createElement('canvas'), h = H || 512; cv.width = TW; cv.height = h;
  const g = cv.getContext('2d'), r = rng(h * 7 + kind.length * 31 + kind.charCodeAt(0)), cw = 32, rows = Math.ceil(h / 16) + 2, cloud = Array.from({ length: cw * rows }, () => r());
  const soft = (x, y) => { const u = x / 16, v = y / 16, i = Math.floor(u), j = Math.floor(v), at = (a, b) => cloud[(a % cw) + Math.min(b, rows - 1) * cw]; return lerp(lerp(at(i, j), at(i + 1, j), u - i), lerp(at(i, j + 1), at(i + 1, j + 1), u - i), v - j); };
  const kinds = GRAIN[kind], tint = () => { let k = r(); for (const [col, share] of kinds) { k -= share; if (k <= 0) return col; } return kinds[0][0]; };
  for (let y = 0; y < h; y++) { const s = y / h, density = H ? 0.008 + 0.84 * (1 - s) ** 2.6 : 0.012; for (let x = 0; x < TW; x++) { if (r() * 0.8 + soft(x, y) * 0.4 - 0.08 > density) continue; const big = r(); g.fillStyle = tint(); g.fillRect(x, y, big > 0.93 ? 2 : 1, big > 0.96 ? 2 : 1); } }
  const made = { p: g.createPattern(cv, H ? 'repeat-x' : 'repeat'), h }; tiles.set(key, made); return made;
}
let DOT = 1.05;
/** Tamanho do grão em pontos: acompanha o tamanho da cena, sem ficar menor que um ponto da tela. */
export const grainFor = (w, ratio) => { DOT = Math.max(1 / ratio, (w / 402) * 1.05); };
/** Espirra pontos dentro da forma: densos em (x, y), rareando no rumo `angle` ao longo de `length`. */
export function spray(c, p, o) {
  const q = (o.dot ?? DOT) / (o.k ?? 1), drift = mod((o.boil ?? 0) * 197.3, TW), kind = o.kind ?? 'quente', was = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
  if (o.base !== false) { const t = tile(kind, 0); t.p.setTransform(new DOMMatrix().scale(q, q).translate(drift, drift * 0.37)); c.fillStyle = t.p; c.fill(p, o.rule ?? 'nonzero'); }
  if (o.length) { const H = TH.find(v => v >= (o.length / q) * 0.75) ?? TH.at(-1), t = tile(kind, H); t.p.setTransform(new DOMMatrix().translate(o.x, o.y).rotate(((o.angle ?? Math.PI / 2) * 180) / Math.PI - 90).scale(q, o.length / H).translate(drift, 0)); c.fillStyle = t.p; c.fill(p, o.rule ?? 'nonzero'); }
  c.imageSmoothingEnabled = was;
}

/* ---------- desenhos em peças ---------- */

const arts = new Map();
/** Carrega uma ilustração em peças. Cada peça sabe seu centro, seu rumo e quanto está longe do foco. */
export function art(name, o = {}) {
  if (!arts.has(name)) arts.set(name, import(`../arte/${name}.js`).then(m => dress(m.default, o)));
  return arts.get(name);
}
function dress(d, { seed = 1 }) {
  const focus = d.foco ?? [d.w / 2, d.h * 0.42], heart = new Set(d.core), r = rng(seed);
  d.pecas.forEach((q, n) => {
    const P = q.p, m = q.s.length, at = i => [P[mod(i, m) * 2], P[mod(i, m) * 2 + 1]], mid = i => mix(at(i), at(i + 1), 0.5), hard = i => q.s[mod(i, m)] === '0', p = new Path2D();
    let st = q.s.indexOf('0'); if (st < 0) { st = 0; p.moveTo(...mid(-1)); } else p.moveTo(...at(st));
    for (let k = hard(st) ? 1 : 0; k <= m - (hard(st) ? 0 : 1); k++) { const i = mod(st + k, m); if (hard(i)) { if (k < m) p.lineTo(...at(i)); continue; } if (k === m) break; p.quadraticCurveTo(...at(i), ...(hard(i + 1) ? at(i + 1) : mid(i))); }
    p.closePath(); q.path = p; q.n = n; q.core = heart.has(n); q.rand = r();
    /* centro e eixo mais longo, só com a parte que cabe no quadro */
    const X = [], Y = []; for (let i = 0; i < m; i++) { const [x, y] = at(i); X.push(clamp(x, 0, d.w)); Y.push(clamp(y, 0, d.h)); }
    let cx = 0, cy = 0, L = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m, l = Math.hypot(X[j] - X[i], Y[j] - Y[i]) || 1e-3; cx += (X[i] + X[j]) / 2 * l; cy += (Y[i] + Y[j]) / 2 * l; L += l; } cx /= L; cy /= L;
    let xx = 0, yy = 0, xy = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m, l = Math.hypot(X[j] - X[i], Y[j] - Y[i]), u = (X[i] + X[j]) / 2 - cx, v = (Y[i] + Y[j]) / 2 - cy; xx += u * u * l; yy += v * v * l; xy += u * v * l; }
    let a = 0.5 * Math.atan2(2 * xy, xx - yy), dx = cx - focus[0], dy = cy - focus[1]; if (Math.cos(a) * dx + Math.sin(a) * dy < 0) a += Math.PI;
    let lo = 1e9, hi = -1e9; for (let i = 0; i < m; i++) { const s = (X[i] - cx) * Math.cos(a) + (Y[i] - cy) * Math.sin(a); lo = Math.min(lo, s); hi = Math.max(hi, s); }
    Object.assign(q, { cx, cy, ang: a, len: hi - lo, tip: [cx + Math.cos(a) * hi, cy + Math.sin(a) * hi], far: Math.hypot(dx, dy) / d.w, dir: [Math.cos(a), Math.sin(a)] });
  });
  /* quem é fio de outra peça anda com ela */
  for (const [a, b] of Object.entries(d.liga ?? {})) { const p = d.pecas[a], q = d.pecas[b]; p.with = q; }
  const show = new Set(d.pinta); d.pecas.forEach(q => { q.skip = q.k === d.fundo && !show.has(q.n); });
  return Object.assign(d, { focus });
}
/** Pinta as peças. `place(q)` devolve [dx, dy, giro] ou null para pular; `tint(q)` a cor; `extra(q, path)` o que vier por cima. */
export function pieces(c, d, { place, tint, rim, extra, which, seam = 1.1 }) {
  c.lineJoin = 'round';
  for (const q of d.pecas) {
    if (q.skip || (which && !which(q))) continue;
    const m = place ? place(q.with ?? q) : [0, 0, 0]; if (!m) continue;
    const col = tint ? tint(q) : d.cores[q.k]; if (!col) continue;
    c.save(); if (m[0] || m[1] || m[2]) { c.translate(m[0], m[1]); if (m[2]) { const z = q.with ?? q; c.translate(z.cx, z.cy); c.rotate(m[2]); c.translate(-z.cx, -z.cy); } }
    const e = rim?.(q); if (e) { c.save(); c.translate(e[0], e[1]); c.fillStyle = e[2] ?? VIOLET; c.fill(q.path); c.restore(); }
    c.fillStyle = col; c.fill(q.path); if (seam) { c.strokeStyle = col; c.lineWidth = seam; c.stroke(q.path); }
    extra?.(q, q.path); c.restore();
  }
}

/* ---------- passagens ---------- */

/** Rasgo: a cena seguinte entra por trás de uma borda quebrada, com faixas de tinta, coral e papel na frente. k de 0 a 1, da direita para a esquerda. */
export function tear(c, w, h, k, seed, next, o = {}) {
  if (k <= 0) return; if (k >= 1) return next();
  const bands = o.bands ?? [[0.3, INK, 0], [0.2, CORAL, 1], [0.05, WHITE, 0]], reach = 1.7, x = lerp(w * 1.15, -w * reach + w * 0.6, k);
  const edge = (off, s) => { const r = rng(seed + s), n = 5, pts = []; for (let i = 0; i <= n; i++) { const y = lerp(-20, h + 20, i / n), lean = (0.5 - i / n) * w * 0.34, z = i % 2 ? r.in(0.02, 0.17) : -r.in(0, 0.1); pts.push([x + off * w + lean + z * w, y]); if (r.odds(0.55) && i < n) pts.push([x + off * w + lean + z * w - r.in(0.05, 0.16) * w, y + r.in(6, 26)]); } return pts; };
  let off = 0; const cuts = [edge(0, 0)]; bands.forEach(([share], i) => { off += share; cuts.push(edge(off, i + 1)); });
  bands.forEach(([, col, grain], i) => { const p = path([...cuts[i], [w * 3, h + 20], [w * 3, -20]]); fill(c, p, col, { rim: i ? null : [-3, 1.5], spray: grain ? { x: w * 0.5, y: -10, length: h * 1.05, boil: Math.round(k * 24) } : null }); });
  c.save(); c.clip(path([...cuts.at(-1), [w * 3, h + 20], [w * 3, -20]])); next(); c.restore();
}

/* ---------- a conversa dos satélites, sem o desenho ---------- */

/**
 * Trem recém-lançado: mesma órbita, espaçamento igual, e cada ponto só acende ao sair da sombra da Terra.
 * Uma antena no chão fala com um satélite alto sobre ela, o sinal salta por laser de vizinho em vizinho e desce em outra estação.
 * Devolve as posições; cada conjunto desenha do seu jeito. `ground(x)` dá a altura do chão.
 */
export function orbit(w, h, { top = 100, floor = h - 64, since = 0, ground = () => floor - 70, count = 24, gap = 15, pace = 21, homes = [0.17, 0.84], rise = [0.36, 0.1] } = {}) {
  const u = w / 402, G = gap * u, V = pace * u, base = ground(w / 2), y0 = lerp(top, base, rise[0]), y1 = lerp(top, base, rise[1]), A = [-w * 0.06, y0], D = [w * 1.06, y1], bow = (y0 - y1) * 0.16;
  const total = Math.hypot(D[0] - A[0], D[1] - A[1]), point = s => { const k = s / total; return [lerp(A[0], D[0], k), lerp(A[1], D[1], k) - Math.sin(k * Math.PI) * bow]; };
  const dawn = total * 0.13, loop = (count * G + total - dawn) / V + 4, clock = mod(since, loop), train = [];
  for (let i = 0; i < count; i++) { const s = dawn + clock * V - i * G; if (s >= dawn && s < total) train.push({ n: i, p: point(s), age: (s - dawn) / V }); }
  const home = [w * homes[0], ground(w * homes[0])], hub = [w * homes[1], ground(w * homes[1])], CYCLE = 11, turn_ = Math.floor((since - 6) / CYCLE), phase = mod(since - 6, CYCLE);
  let talk = null;
  if (since >= 6 && phase <= 8.6) {
    /* o par de satélites é o mesmo do começo ao fim da conversa */
    const t0 = 6 + turn_ * CYCLE, c0 = mod(t0, loop), then = Array.from({ length: count }, (_, i) => ({ n: i, s: dawn + c0 * V - i * G })).filter(q => q.s >= dawn && q.s < total).map(q => ({ ...q, p: point(q.s) }));
    const best = x => then.reduce((a, b) => (Math.abs(b.p[0] - x) < Math.abs(a.p[0] - x) ? b : a), { p: [1e6, 0], n: -1 }), i = best(home[0] - 8 * u), j = best(hub[0] - 70 * u);
    if (i.n >= 0 && Math.abs(i.p[0] - home[0]) < 40 * u && Math.abs(j.p[0] - hub[0]) < 110 * u && i.n - j.n >= 4) {
      const chain = train.filter(q => q.n <= i.n && q.n >= j.n).sort((a, b) => b.n - a.n);
      if (chain.length === i.n - j.n + 1) {
        const route = [home, ...chain.map(q => q.p), hub], len = [0]; for (let k = 1; k < route.length; k++) len.push(len[k - 1] + Math.hypot(route[k][0] - route[k - 1][0], route[k][1] - route[k - 1][1]));
        const full = len.at(-1), at = s => { let k = 1; while (k < len.length - 1 && len[k] < s) k++; return mix(route[k - 1], route[k], (s - len[k - 1]) / (len[k] - len[k - 1] || 1)); };
        const packets = [[2.2, 0], [2.75, 0], [3.3, 0], [4.7, 1], [5.1, 1], [5.5, 1], [5.9, 1]].map(([from, rev]) => { const s = (phase - from) * full / 1.9; return s < 0 || s > full ? null : { s: rev ? full - s : s, back: rev }; }).filter(Boolean).map(q => ({ ...q, p: at(q.s), leg: q.s < len[1] ? 0 : q.s > len.at(-2) ? 2 : 1 }));
        talk = { route, len, full, up: len[1], down: len.at(-2), front: part(phase, 0, 2.1) * full, fade: 1 - part(phase, 7.7, 8.5), phase, packets, at, first: chain[0], last: chain.at(-1), turn: turn_ };
      }
    }
  }
  return { u, train, home, hub, talk, point, total, dawn, clock };
}

/** Onde uma linha horizontal (ou vertical) corta um polígono, em pares. */
export function spans(p, at, vertical) { const a = vertical ? 0 : 1, b = 1 - a, xs = []; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) { const u = p[i + a], v = p[j + a]; if ((u > at) !== (v > at)) xs.push(p[i + b] + ((at - u) / (v - u)) * (p[j + b] - p[i + b])); } return xs.sort((x, y) => x - y); }
/** Peça feita em código, no mesmo formato das ilustrações. */
export const piece = (pts, role) => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { path: path(pts), p: pts.flat(), role, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };

/* ---------- imagens ---------- */

const pics = new Map();
/** Abre uma ilustração da pasta arte. */
export function picture(name) {
  const open = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(Error('não abriu ' + name)); i.src = src; }), src = new URL(`../arte/${name}.webp`, import.meta.url).href;
  /* dentro de uma moldura isolada a imagem só pode ser lida ponto a ponto se vier liberada, ou como dado próprio */
  if (!pics.has(name)) pics.set(name, open(src).catch(async () => { const r = await fetch(src); if (!r.ok) throw Error(name + ' ' + r.status); return open(URL.createObjectURL(await r.blob())); }).catch(e => { pics.delete(name); throw e; }));
  return pics.get(name);
}
export function sheet(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/** Silhueta chapada de um robô, tirada do canal de recorte da ilustração. 'a' é o perfil e 'b' é a frente. */
const cuts = new Map();
export async function shape(side, color) {
  const key = side + color; if (cuts.has(key)) return cuts.get(key);
  const m = await picture('mapa-' + side), c = sheet(941, 1672), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); const d = g.getImageData(0, 0, 941, 1672), v = hex(color);
  for (let i = 0; i < d.data.length; i += 4) { const a = d.data[i]; d.data[i] = v[0]; d.data[i + 1] = v[1]; d.data[i + 2] = v[2]; d.data[i + 3] = a; } g.putImageData(d, 0, 0); cuts.set(key, c); return c;
}
/** Programa de vídeo pequeno: devolve { gl, use, at } já compilado. */
export function program(gl, vert, frag) {
  const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const sh = gl.createShader(k); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh)); gl.attachShader(pr, sh); }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); const at = {}; for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(pr, i); at[u.name] = gl.getUniformLocation(pr, u.name); } return { pr, at };
}
