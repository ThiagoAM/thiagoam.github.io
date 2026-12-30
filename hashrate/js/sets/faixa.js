/* Faixa: um cartaz cortado em fatias que saem de sintonia. A barra passa, o canal troca de cor, e a imagem volta ao lugar. */
import { art, fill, line, stretch, spray, spans, piece, circle, orbit, rng, dice, grainFor, clamp, lerp, part, mod, inn, out, on, VIOLET, INK, WHITE, CORAL, BLUE, GREEN } from '../motor.js';

/* quem é quem em cada cartaz: chão, corpo, viseira, casco, aro, miolo, cabo, brilho */
const ROLES = { robo: ['chao', 'corpo', 'corpo', 'viseira', 'aro', 'casco', 'corpo', 'corpo', 'chao', 'corpo', 'miolo', 'corpo', 'chao', 'corpo', 'cabo', 'cabo', 'brilho'], agi: ['chao', 'corpo', 'corpo', 'casco', 'aro', 'cabo', 'cabo'] };
const P = [
  [{ chao: BLUE, corpo: INK, viseira: INK, casco: WHITE, aro: CORAL, miolo: WHITE, cabo: CORAL, brilho: WHITE },
    { chao: INK, corpo: BLUE, viseira: '#1a1550', casco: CORAL, aro: WHITE, miolo: CORAL, cabo: WHITE, brilho: CORAL },
    { chao: CORAL, corpo: INK, viseira: INK, casco: WHITE, aro: BLUE, miolo: WHITE, cabo: WHITE, brilho: CORAL },
    { chao: WHITE, corpo: BLUE, viseira: INK, casco: '#9db6ff', aro: CORAL, miolo: INK, cabo: CORAL, brilho: BLUE },
    { chao: '#0a1c86', corpo: '#9db6ff', viseira: INK, casco: BLUE, aro: INK, miolo: CORAL, cabo: INK, brilho: WHITE }],
  [{ chao: GREEN, corpo: INK, viseira: INK, casco: WHITE, aro: CORAL, cabo: CORAL },
    { chao: INK, corpo: '#064b2c', viseira: INK, casco: GREEN, aro: WHITE, cabo: GREEN },
    { chao: CORAL, corpo: INK, viseira: INK, casco: GREEN, aro: WHITE, cabo: GREEN },
    { chao: WHITE, corpo: '#0a7a45', viseira: INK, casco: CORAL, aro: GREEN, cabo: WHITE },
    { chao: '#064b2c', corpo: GREEN, viseira: INK, casco: INK, aro: WHITE, cabo: INK }],
  [{ chao: '#04030b', sol: CORAL, lua: WHITE, faixa: VIOLET, terra: '#0a1c86', borda: BLUE, noite: '#050a33' },
    { chao: CORAL, sol: INK, lua: INK, faixa: WHITE, terra: BLUE, borda: WHITE, noite: '#0a1c86' },
    { chao: '#12083a', sol: VIOLET, lua: CORAL, faixa: CORAL, terra: CORAL, borda: WHITE, noite: '#6b1026' },
    { chao: '#04030b', sol: WHITE, lua: CORAL, faixa: BLUE, terra: VIOLET, borda: CORAL, noite: '#240c66' },
    { chao: BLUE, sol: CORAL, lua: WHITE, faixa: INK, terra: INK, borda: CORAL, noite: '#04030b' }]
];
const CUT = 18, BEAT = 70;
let A, C = {};
export default {
  load: () => A ? Promise.resolve() : Promise.all([art('cartaz-robo'), art('cartaz-agi')]).then(both => {
    A = both.map((d, n) => ({ ...d, pecas: d.pecas.map((q, i) => { const xs = q.p.filter((_, k) => !(k % 2)), ys = q.p.filter((_, k) => k % 2); return { ...q, path: q.path, role: ROLES[n ? 'agi' : 'robo'][i], box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; }) }));
  }),
  draw(c, w, h, o) {
    grainFor(w, o.ratio);
    const i = Math.min(2, Math.floor(o.at)), k = o.at - i, V = view(w, h, o);
    if (k === 0) return i === 1 ? face(c, V) : rows(c, V, i);
    /* passagem: cada fatia sai para um lado e a do tema seguinte entra pelo mesmo trilho */
    const cut = cuts(5, h), r = rng(60 + i), rank = cut.map((_, n) => n).sort((a, b) => dice(a * 3.1 + i) - dice(b * 3.1 + i));
    cut.forEach(([a, b], n) => {
      const d = rank.indexOf(n) / CUT, p = part(k, d * 0.52, d * 0.52 + 0.46), side = r.sign(), first = p < 0.5, go = first ? inn(p * 2) : out((p - 0.5) * 2) - 1, m = first ? i : i + 1;
      const tone = p > 0.04 && p < 0.96 ? 1 + (n % 4) : 0; c.fillStyle = P[first ? i : i + 1][p > 0.3 && p < 0.7 ? 2 : 0].chao; c.fillRect(0, a, w, b - a + 0.6);
      strip(c, V, m, a, b, go * side * w * 1.2, p > 0.3 && p < 0.7 ? tone : 0, Math.abs(go) > 0.25 && n % 3 === 0);
    });
    /* o chip acende por último e apaga primeiro */
    const life = i ? 1 - part(k, 0, 0.26) : part(k, 0.72, 1); if (life > 0) { c.save(); c.translate(V.ox + 469 * V.s, 770 * V.s + V.oy); c.scale(V.s, V.s); chip(c, V, Math.ceil(life * 5) / 5); c.restore(); }
  }
};
/* o conjunto escolhido corta o desenho do robô com estas mesmas fatias */
export { cuts as bands, view as sight, strip, face, chip, P as TONES, CUT };
const cuts = (seed, size) => { const key = seed + ':' + size; if (C.key !== key) { const r = rng(seed), v = Array.from({ length: CUT }, () => r.in(0.35, 1.5) ** 1.4), sum = v.reduce((a, b) => a + b); let y = 0; C = { key, list: v.map(q => { const a = y; y += (q / sum) * size; return [a, y]; }) }; } return C.list; };
function view(w, h, o) {
  const s = Math.max(w / 941, h / 1672), floor = h - o.foot, gy = floor - w * 0.17, R = w * 2.7, arc = x => gy + R - Math.sqrt(R * R - (x - w / 2) ** 2);
  const land = (off, from = -10, to = w + 10) => Array.from({ length: 33 }, (_, i) => { const x = lerp(from, to, i / 32); return [x, arc(x) + off]; });
  const sky = [piece([[-900, -60], [w + 900, -60], [w + 900, h + 60], [-900, h + 60]], 'chao'), piece(circle(w * 0.78, o.top + w * 0.2, w * 0.46, 72), 'sol'), piece([[-20, o.top + w * 0.86], [w + 20, o.top + w * 0.5], [w + 20, o.top + w * 0.6], [-20, o.top + w * 1.0]], 'faixa'), piece(circle(w * 0.23, o.top + w * 0.36, w * 0.075, 40), 'lua'), piece([...land(-w * 0.012), [w + 10, h + 30], [-10, h + 30]], 'borda'), piece([...land(0), [w + 10, h + 30], [-10, h + 30]], 'terra'), piece([...land(w * 0.035, w * 0.1), [w + 10, h + 30], [w * 0.4, h + 30]], 'noite')];
  return { w, h, s, ox: w / 2 - 470.5 * s, oy: -(o.shift ?? 0), sky, arc, o, d: on(o.t) + 40, slow: Math.floor(o.t * 8), still: o.calm };
}
/** Uma fatia deitada: `smear` repete a linha do meio na altura toda, como sinal travado. */
function strip(c, V, n, a, b, dx, tone, smear, box = null) {
  const { s, w } = V, art_ = n < 2, k = art_ ? s : 1, ox = art_ ? V.ox : 0, oy = art_ ? V.oy : 0, list = art_ ? A[n].pecas : V.sky, pal = P[n][tone], ya = (a - oy) / k, yb = (b - oy) / k;
  c.save(); c.beginPath(); c.rect(0, a - 0.3, w, b - a + 0.6); c.clip(); c.fillStyle = pal.chao; c.fillRect(0, a - 1, w, b - a + 2);
  c.translate(ox + dx, oy); c.scale(k, k);
  for (const q of list) {
    if (q.role === 'chao' && q === list[0]) continue; if (q.box[1] > yb || q.box[3] < ya) continue; const col = pal[q.role]; c.fillStyle = col;
    if (smear) { const xs = spans(q.p, (ya + yb) / 2); for (let i = 0; i + 1 < xs.length; i += 2) c.fillRect(xs[i], ya - 1, xs[i + 1] - xs[i], yb - ya + 2); }
    else { c.fill(q.path); if (col === CORAL) spray(c, q.path, { k: k, x: q.box[0] - 20, y: q.box[1] - 20, angle: 0.95, length: Math.max(300, (q.box[2] - q.box[0]) * 1.1), boil: V.slow }); }
  }
  c.restore();
}
/** Quanto cada fatia está fora do lugar: perda de sinal de tempos em tempos, a barra que desce e um tremor pequeno. */
function tune(V, i, mid, size, bar) {
  if (V.still) return { off: i % 7 === 3 ? 0.05 : 0, tone: i % 9 === 4 ? 1 : 0, smear: false };
  const n = mod(V.d, BEAT), beat = [1, 0.62, 0.9, 0.4, 0.16, 0.05][n] ?? 0, near = clamp(1 - Math.abs(mid - bar) / (size * 0.07)), two = Math.floor(V.d / 2), z = dice(two * 1.7 + i * 9.1) - 0.5;
  const own = 14 + (i * 5) % 17, turn = Math.floor((V.d + i * 7) / own), small = dice(turn * 2.3 + i) > 0.72 ? (dice(turn + i * 4.4) - 0.5) * 0.09 : 0;
  return { off: z * (beat * 0.9 + near * 0.34) + small, tone: beat > 0.3 ? Math.floor(dice(two + i * 3) * 5) : near > 0.35 ? 1 + ((i + turn) % 4) : dice(Math.floor(V.d / 34) + i * 1.9) > 0.9 ? 1 + (i % 4) : 0, smear: beat > 0.3 ? dice(two + i) > 0.6 : near > 0.6 || dice(Math.floor(V.d / 26) + i * 5.3) > 0.93 };
}
function rows(c, V, n) {
  const { w, h, o } = V, bar = o.hover ? o.hover[1] : mod(V.d * h * 0.0095, h * 1.25) - h * 0.1, lean = o.aim[0] * 6;
  cuts(5, h).forEach(([a, b], i) => { const m = tune(V, i, (a + b) / 2, h, bar); strip(c, V, n, a, b, m.off * w + lean * (i % 2 ? 1 : -0.4), m.tone, m.smear); });
  if (n === 2) { stars(c, V); talk(c, V); }
}

/* ---------- AGI: fatias em pé, e o chip que nunca perde o sinal ---------- */
function face(c, V) {
  const { w, h, s, ox, o } = V, list = A[1].pecas, bar = o.hover ? o.hover[0] : mod(V.d * w * 0.011, w * 1.3) - w * 0.15;
  cuts(9, w).forEach(([a, b], i) => {
    const m = tune(V, i + 20, (a + b) / 2, w, bar), pal = P[1][m.tone], xa = (a - ox) / s, xb = (b - ox) / s;
    c.save(); c.beginPath(); c.rect(a - 0.3, 0, b - a + 0.6, h); c.clip(); c.fillStyle = pal.chao; c.fillRect(a - 1, 0, b - a + 2, h); c.translate(ox, V.oy + m.off * h * 0.42 + o.aim[1] * 5 * (i % 2 ? 1 : -0.4)); c.scale(s, s);
    for (const q of list) {
      if (q === list[0] || q.box[0] > xb || q.box[2] < xa) continue; const col = pal[q.role]; c.fillStyle = col;
      if (m.smear) { const ys = spans(q.p, (xa + xb) / 2, true); for (let j = 0; j + 1 < ys.length; j += 2) c.fillRect(xa - 1, ys[j], xb - xa + 2, ys[j + 1] - ys[j]); }
      else { c.fill(q.path); if (col === CORAL) spray(c, q.path, { k: s, x: q.box[2], y: q.box[1], angle: 2.1, length: 760, boil: V.slow }); }
    }
    c.restore();
  });
  c.save(); c.translate(ox + 469 * s + o.aim[0] * 5, 770 * s + V.oy + o.aim[1] * 4); c.scale(s, s); chip(c, V); c.restore();
}
/** O chip é a estação: as barras saem dele para os lados, cada uma repetindo o que a vizinha fez um instante antes. */
function chip(c, V, life = 1) {
  const q = V.still ? 30 : V.d, B = 27, reach = x => Math.sqrt(Math.max(0, 1 - (x / 372) ** 2)) * 372;
  if (life === 1) { c.fillStyle = INK; c.beginPath(); c.ellipse(0, 6, 358, 398, 0, 0, Math.PI * 2); c.fill(); } else c.scale(life, life);
  for (let i = -12; i <= 12; i++) {
    if (Math.abs(i) > 12 * life) continue; const m = Math.abs(i), x = i * B, when = q - m * 1.5, v = 0.24 + 0.76 * dice(Math.floor(when / 2.5) * 1.31 + 7) * (0.55 + 0.45 * Math.sin(when * 0.31)), top = reach(m * B) - 46, near = m < 4 ? 112 : 0, len = Math.max(0, (top - near) * v), col = m % 5 === 4 ? CORAL : m % 5 === 2 ? WHITE : GREEN;
    for (const y of [-1, 1]) { const L = y > 0 ? len * 0.86 : len; c.fillStyle = col; c.fillRect(x - 8, y > 0 ? near : -near - L, 16, L); c.fillStyle = WHITE; c.fillRect(x - 8, y > 0 ? near + L + 8 : -near - L - 15, 16, 7); }
    if (m >= 4) { c.fillStyle = col; c.fillRect(x - 8, -8, 16, 16); }
  }
  for (let i = -2; i <= 2; i++) { const hot = mod(Math.floor(q / 2) + i, 5) === 0; c.fillStyle = hot ? CORAL : WHITE; for (const [x, y, a, b] of [[i * 34 - 8, -112, 16, 22], [i * 34 - 8, 90, 16, 22], [-112, i * 34 - 8, 22, 16], [90, i * 34 - 8, 22, 16]]) c.fillRect(x, y, a, b); }
  c.fillStyle = GREEN; c.fillRect(-94, -94, 188, 188); c.fillStyle = INK; c.fillRect(-74, -74, 148, 148);
  for (let y = 0; y < 5; y++) { const z = dice(Math.floor((q + y * 3) / 7) * 2.1 + y), col = [WHITE, GREEN, CORAL, WHITE, GREEN][y], a = -56 + z * 40, b = 56 - dice(y * 7 + Math.floor((q + y * 5) / 9)) * 36; c.fillStyle = col; c.fillRect(a, -56 + y * 24, b - a, 16); }
}

/* ---------- Espaço: a fila é a única linha que atravessa todas as fatias sem quebrar ---------- */
function stars(c, V) { const r = rng(77), { w, o } = V, u = w / 402, base = V.arc(w / 2); for (let i = 0; i < 44; i++) { const x = r() * w, y = r() * (base - 20), big = r.odds(0.2), z = V.still ? 1 : dice(Math.floor(V.d / 5) + i) > 0.12; if (!z) continue; c.fillStyle = r.odds(0.2) ? '#b7a0ff' : WHITE; c.fillRect(x, y, (big ? 5 : 1.6) * u, 1.6 * u); } }
function talk(c, V) {
  const { w, h, o, d } = V, S = orbit(w, h, { top: o.top, floor: h - o.foot, since: o.since, ground: V.arc }), { u, train, home, hub, talk: T, point, total, dawn, clock } = S;
  /* antenas: barras em pé, da maior para a menor */
  for (const [[x, y], side] of [[home, 1], [hub, -1]]) for (let i = 0; i < 4; i++) { c.fillStyle = i ? WHITE : CORAL; c.fillRect(x + side * i * 5 * u - 1.6 * u, y - (15 - i * 3.6) * u, 3.2 * u, (16 - i * 3.6) * u); }
  if (T) {
    c.globalAlpha = T.fade; const dash = (from, to, col, wide) => { for (let s = from; s < Math.min(to, T.front); s += 7 * u) { const p = T.at(s), late = clamp(1 - (T.front - s) / (150 * u)), shift = (dice(Math.floor(d / 2) + s) - 0.5) * 60 * u * late ** 2; c.fillStyle = col; c.fillRect(p[0] + shift - wide * u, p[1] - 1.3 * u, wide * 2 * u, 2.6 * u); } };
    dash(0, T.up, GREEN, 8); dash(T.down, T.full, CORAL, 8);
    if (T.front > T.up) line(c, stretch(T.route.slice(1, -1), 0, (T.front - T.up) / (T.down - T.up)), 2.2 * u, WHITE);
    for (const q of T.packets) { c.fillStyle = WHITE; q.leg === 1 ? c.fillRect(q.p[0] - 9 * u, q.p[1] - 3 * u, 18 * u, 6 * u) : c.fillRect(q.p[0] - 13 * u, q.p[1] - 3 * u, 26 * u, 6 * u); }
    c.globalAlpha = 1;
  }
  for (const q of train) { const born = Math.floor(q.age * 12), [x, y] = q.p; c.fillStyle = WHITE; if (born < 5 && !V.still) c.fillRect(x - 1.2 * u, y - [60, 44, 28, 14, 7][born] * u, 2.4 * u, [120, 88, 56, 28, 14][born] * u); c.fillStyle = INK; c.fillRect(x - 4.2 * u, y - 4.2 * u, 8.4 * u, 8.4 * u); c.fillStyle = WHITE; c.fillRect(x - 2.8 * u, y - 2.8 * u, 5.6 * u, 5.6 * u); }
}
