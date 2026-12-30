/* O gráfico (linha, linha de base, sombra de ontem e leitura com o dedo) e o mapa de áreas. */
import { ink, fit, run, clamp, lerp, random, toPath, grain, striate, calm } from './ink.js';

/** Transforma o ponteiro em coordenadas do próprio elemento, mesmo com a tela reduzida. */
export function spot(e, el) {
  const b = el.getBoundingClientRect();
  return [((e.clientX - b.left) / b.width) * el.clientWidth, ((e.clientY - b.top) / b.height) * el.clientHeight];
}

const LANDING = [0.16, -0.06, -0.06, 0.025, 0.025, 0];
const SLICES = (() => {
  const r = random(23);
  const hs = Array.from({ length: 15 }, () => 0.02 + r() ** 2 * 0.2);
  const sum = hs.reduce((a, b) => a + b);
  let y = 0;
  const cut = hs.map(h => { const s = { y, h: h / sum, side: r.sign() }; y += h / sum; return s; });
  cut.map(s => ({ s, k: r() })).sort((a, b) => a.k - b.k).forEach(({ s }, i) => (s.lock = 1 + Math.floor((i / cut.length) * 7)));
  return cut;
})();

/**
 * dados = { main, base, ghost, marks, target, from, unit(v), labels }
 * base ausente: massa cheia até o chão. base presente: a cor fica entre a linha e a base.
 */
export class Signal {
  constructor(canvas, { onScrub, pad = [34, 0.2], scrub = true, still = false } = {}) {
    Object.assign(this, { canvas, onScrub, pad, still, at: null, data: null });
    new ResizeObserver(() => this.paint()).observe(canvas);
    if (scrub) this.listen();
  }
  set(data, tune = true) {
    const old = this.data && tune && !calm.matches && this.canvas.width ? this.copy() : null;
    this.data = data;
    this.at = null;
    this.stop?.();
    if (!old) return this.paint();
    this.paint();
    const now = this.copy();
    this.stop = run(13, k => this.mix(old, now, k), () => this.paint());
  }
  copy() {
    const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    c.getContext('2d').drawImage(this.canvas, 0, 0);
    return c;
  }
  /** As fatias perdem a estação e travam uma a uma no desenho novo. */
  mix(a, b, k) {
    const { width: W, height: H } = this.canvas;
    const c = this.canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    for (const s of SLICES) {
      const y = Math.round(s.y * H), h = Math.round((s.y + s.h) * H) - y;
      const since = k - s.lock;
      const from = since < 0 ? a : b;
      const x = since < 0 ? s.side * W * 0.05 * k * (0.4 + s.h * 6) : W * (LANDING[Math.min(5, since)] * s.side);
      c.drawImage(from, 0, y, W, h, Math.round(x), y, W, h);
      if (since >= 0 && since < 2) { c.globalAlpha = 0.5; c.drawImage(from, 0, y, W, h, Math.round(x * 2), y, W, h); c.globalAlpha = 1; }
    }
  }
  scale(w, h) {
    const d = this.data;
    const all = [...d.main, ...(d.base || []), ...(d.ghost || []), ...(d.target ? [d.target] : [])];
    let lo = d.low ?? Math.min(...all), hi = d.high ?? Math.max(...all);
    const room = (hi - lo) * 0.02 || 1;
    lo -= room; hi += room;
    const top = this.pad[0], bottom = h * (1 - this.pad[1]);
    this.y = v => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
    this.v = y => lo + ((bottom - y) / (bottom - top)) * (hi - lo);
    this.x = i => (i / (d.main.length - 1)) * w;
  }
  paint(k = 1) {
    if (!this.data) return;
    const f = fit(this.canvas);
    if (!f) return;
    const { c, w, h } = f;
    const { main, base, ghost, marks = [], target, labels } = this.data;
    c.clearRect(0, 0, w, h);
    this.scale(w, h);
    const { x, y } = this;
    const pts = main.map((v, i) => [x(i), lerp(h * 0.78, y(v), k)]);
    if (ghost && !this.data.compare) {
      c.fillStyle = ink.ghost;
      c.fill(toPath([[...ghost.map((v, i) => [x(i), y(v)]), [w, h], [0, h]]]));
    }
    if (!base) {
      const mass = toPath([[...pts, [w, h], [0, h]]]);
      c.fillStyle = ink.accent;
      c.fill(mass);
      grain(c, mass, ink.ground, { y: Math.min(...pts.map(p => p[1])), length: h * 0.5, size: 1.5 });
    } else {
      const foot = base.map((v, i) => [x(i), y(v)]);
      const under = pts.map((p, i) => [p[0], Math.max(p[1], foot[i][1])]);
      const floor = toPath([[...under, [w, h], [0, h]]]);
      c.fillStyle = ink.dim2;
      c.fill(floor);
      /* a cor é o que o mercado fez; o degrau é o que você colocou */
      for (const [side, color] of target !== undefined ? [] : [[-1, ink.up], [1, ink.down]]) {
        const pieces = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const [a, b, m, n] = [pts[i], pts[i + 1], foot[i], foot[i + 1]];
          const [da, db] = [(a[1] - m[1]) * side, (b[1] - n[1]) * side];
          if (da <= 0 && db <= 0) continue;
          if (da > 0 && db > 0) pieces.push([a, b, n, m]);
          else {
            const t = da / (da - db);
            const o = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
            pieces.push(da > 0 ? [a, o, m] : [o, b, n]);
          }
        }
        if (!pieces.length) continue;
        const path = toPath(pieces);
        c.fillStyle = color; c.fill(path);
        c.strokeStyle = color; c.lineWidth = 0.8; c.stroke(path);
        const ys = pieces.flat().map(p => p[1]);
        const [a, b] = [Math.min(...ys), Math.max(...ys)];
        grain(c, path, ink.ground, side < 0 ? { y: a, length: Math.max(26, (b - a) * 0.55), size: 1.5 } : { y: b, angle: -90, length: Math.max(26, (b - a) * 0.55), size: 1.5 });
      }
    }
    if (ghost && this.data.compare) this.line(c, ghost.map((v, i) => [x(i), y(v)]), ink.wash, 3);
    this.line(c, pts, ink.paper, 3.2);
    for (const m of marks) {
      const [px, py] = [x(m.i), y(base ? base[Math.min(base.length - 1, m.i)] : main[m.i])];
      c.fillStyle = ink.paper;
      c.beginPath(); c.moveTo(px - 5, py + 5); c.lineTo(px, py - 6); c.lineTo(px + 5, py + 5); c.fill();
    }
    if (labels && this.at === null && k === 1) {
      const hi = main.indexOf(Math.max(...main)), lo = main.indexOf(Math.min(...main));
      c.font = '600 12px -apple-system,system-ui,Inter,sans-serif';
      for (const [i, dy] of [[hi, -12], [lo, 21]]) {
        const t = labels(main[i]);
        const tw = c.measureText(t).width;
        const tx = clamp(pts[i][0] - tw / 2, 20, w - 20 - tw), ty = clamp(pts[i][1] + dy, 14, h - 8);
        c.fillStyle = ink.ground; c.globalAlpha = 0.82; c.fillRect(tx - 5, ty - 12.5, tw + 10, 17); c.globalAlpha = 1;
        c.fillStyle = ink.paper; c.fillText(t, tx, ty);
      }
    }
    if (target !== undefined) {
      /* o vão até o alvo é distância, não perda: só riscos */
      const ty = y(target);
      c.save();
      c.clip(toPath([[...pts, [w, ty], [0, ty]]]), 'evenodd');
      striate(c, 0, 0, w, h, ink.accent, 6, 2);
      c.restore();
      this.line(c, pts, ink.paper, 3.2);
      c.fillStyle = ink.accent;
      c.fillRect(0, ty - 1.5, w, 3);
    }
    if (this.at !== null) {
      const [px, py] = pts[this.at];
      /* depois do dedo, a imagem ainda não chegou */
      c.save(); c.beginPath(); c.rect(px, 0, w - px, h); c.clip();
      striate(c, px, 0, w - px, h, ink.ground, 5, 3.4);
      c.restore();
      c.fillStyle = ink.paper; c.fillRect(px - 1.5, 0, 3, h);
      c.fillStyle = ink.ground; c.fillRect(px - 7, py - 7, 14, 14);
      c.fillStyle = ink.paper;
      c.beginPath(); c.moveTo(px - 5, py - 5); c.lineTo(px + 5, py - 5); c.lineTo(px + 5, py + 1); c.lineTo(px + 1, py + 5); c.lineTo(px - 5, py + 5); c.fill();
    }
  }
  line(c, pts, color, width) {
    c.beginPath();
    pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
    c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'miter'; c.miterLimit = 3; c.stroke();
  }
  listen() {
    const el = this.canvas;
    const n = () => this.data.main.length;
    const move = e => {
      const i = clamp(Math.round((spot(e, el)[0] / el.clientWidth) * (n() - 1)), 0, n() - 1);
      if (i === this.at) return;
      this.stop?.();
      this.at = i;
      this.paint();
      this.onScrub?.(i);
    };
    const end = () => { if (this.at === null) return; this.at = null; this.paint(); this.onScrub?.(null); };
    let down = false;
    el.addEventListener('pointerdown', e => { down = true; el.setPointerCapture(e.pointerId); move(e); });
    el.addEventListener('pointermove', e => { if (down || e.pointerType === 'mouse') move(e); });
    el.addEventListener('pointerup', e => { down = false; if (e.pointerType !== 'mouse') end(); });
    el.addEventListener('pointercancel', () => { down = false; end(); });
    el.addEventListener('pointerleave', () => { down = false; end(); });
    el.tabIndex = 0;
    el.addEventListener('keydown', e => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!d) return;
      e.preventDefault();
      this.at = clamp((this.at ?? n() - 1) + d * 2, 0, n() - 1);
      this.paint(); this.onScrub?.(this.at);
    });
    el.addEventListener('blur', end);
  }
}

/** Retângulos com área proporcional ao peso, o mais quadrados possível. */
export function squarify(items, x, y, w, h) {
  const out = [];
  const total = items.reduce((s, i) => s + i.size, 0);
  let rest = items.map(i => ({ ...i, area: (i.size / total) * w * h })).sort((a, b) => b.area - a.area);
  const worst = (row, side) => {
    const s = row.reduce((a, b) => a + b.area, 0);
    return Math.max(...row.map(r => Math.max((side * side * r.area) / (s * s), (s * s) / (side * side * r.area))));
  };
  while (rest.length) {
    const side = Math.min(w, h);
    let n = 1;
    while (n < rest.length && worst(rest.slice(0, n + 1), side) <= worst(rest.slice(0, n), side)) n++;
    const row = rest.slice(0, n);
    rest = rest.slice(n);
    const s = row.reduce((a, b) => a + b.area, 0);
    const thick = s / side;
    let at = 0;
    for (const r of row) {
      const len = r.area / thick;
      out.push(w >= h ? { ...r, x, y: y + at, w: thick, h: len } : { ...r, x: x + at, y, w: len, h: thick });
      at += len;
    }
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
  }
  return out;
}
