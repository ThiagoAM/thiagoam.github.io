
/* Futuro: três desenhos e uma viseira. Robôs é a planta azul, AGI é o mesmo robô de frente, e o céu nasce do que a viseira reflete. */
import { cel } from './cel.js';
import { clamp, lerp, smooth, mod, calm } from './ink.js';

export const acts = [
  { id: 'robos', name: 'Robôs', ground: '#02143f', related: ['NVDA', 'GOOGL'], alt: 'Desenho de um robô humanoide em planta azul, da cintura para cima, com motores, cabos e bateria à vista.' },
  { id: 'agi', name: 'AGI', ground: '#011d0f', related: ['ANT', 'MSFT', 'NVDA', 'TAO'], alt: 'O mesmo robô de frente, desenhado em verde. Atrás da viseira preta, um chip aceso espalha energia por trilhas finas.' },
  { id: 'espaco', name: 'Espaço', ground: '#030405', related: ['SPCX', 'NVDA'], alt: 'Céu preto e estrelado sobre a curva da Terra, com uma fila de satélites trocando sinais com o solo.' }
];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const part = (v, a, b) => clamp((v - a) / (b - a)), glide = (v, a, b) => smooth(part(v, a, b));

/* medidas de cada desenho, em pontos da ilustração (941 por 1672) */
const SIDE = {
  kind: 0, ground: rgb('#02143f'), soft: rgb('#06265f'), rule: rgb('#a9c6ff'), hot: rgb('#ff6a58'), flare: rgb('#ffeede'), shine: rgb('#93a6d8'), visor: rgb('#0b1223'),
  crown: 340, zoom: 1.06, shift: 6, door: [602, 500], room: 118, head: [262, 292, 500, 0], chest: [1560, 940, 0, 480], neck: [700, 862, 520, 800], face: [513, 545, 205, 0], big: 1,
  mark: [505, 560], disc: 392, ring: [235, 1010, 64, 1], ring2: [-999, 0, 0, 1], bars: [700, 1258, 30.6, 0.09], chip: [0, 0], back: [0.75, -0.66]
};
const FRONT = {
  kind: 1, ground: rgb('#011d0f'), soft: rgb('#033a23'), rule: rgb('#8dffc4'), hot: rgb('#9dff5c'), flare: rgb('#f7ffe2'), shine: rgb('#bfebc8'), visor: rgb('#010c07'),
  crown: 232, zoom: 1.02, shift: 4, door: [466, 700], room: 322, head: [0, 225, 940, 0], chest: [1700, 1490, 0, 466], neck: [1190, 1520, 466, 1440], face: [466, 700, 430, 0], big: 1.95,
  mark: [466, 700], disc: 520, ring: [-999, 0, 0, 1], ring2: [-999, 0, 0, 1], bars: [-9999, -9999, 30, 0], chip: [466, 700], back: [-0.8, -0.6]
};

let engine, tried = 0;
function motor() {
  /* o iPhone pode recolher a placa de vídeo com o app no fundo: na volta, monta de novo */
  if (tried && (!engine || engine.ok || performance.now() - tried < 3000)) return engine;
  tried = performance.now();
  try { engine = cel(document.createElement('canvas')); engine?.ready.then(() => { engine.set = true; }, e => { console.warn('Futuro sem desenho:', e.message); }); } catch (e) { console.warn('Futuro sem desenho:', e.message); engine = null; }
  return engine;
}
/** Resolve quando os desenhos já estão prontos para pintar. */
export const drawn = () => motor()?.ready ?? Promise.resolve();
/** Resolve quando todas as camadas, inclusive as de AGI e Espaço, chegaram. */
export const completo = () => motor()?.full ?? Promise.resolve();

/* olha para um lado, segura, olha para outro: gesto de personagem, não balanço de relógio */
const die = n => { const x = Math.sin(n * 127.1 + 11.3) * 43758.5453; return x - Math.floor(x); };
const glance = (t, hold, seed) => { const n = Math.floor(t / hold), k = smooth(clamp((t - n * hold) / 0.8)), at = i => [die(i + seed) * 2 - 1, die(i + seed + 50) * 2 - 1]; const a = at(n - 1), b = at(n); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };

/**
 * Pinta um quadro em `c`, de `w` por `h` pontos.
 * `at` vai de 0 (Robôs) a 2 (Espaço). `t` em segundos. `hover` é o cursor da versão web, em pontos; `aim` é ele de -1 a 1.
 * `foot` é a altura coberta embaixo; `top`, em cima. `zoom` afasta ou aproxima o desenho parado.
 * Devolve false enquanto os desenhos ainda não chegaram.
 */
export const shoot = (c, w, h, ratio, o = {}) => frame(c, w, h, ratio, o);
/** Só o robô, recortado, para viver em outros cenários. n = 0 de perfil, 1 de frente. Devolve o quadro pronto, ou null enquanto carrega. */
export const figure = (w, h, ratio, o) => (frame(null, w, h, ratio, { ...o, at: o.n, bare: true }) ? motor().canvas : null);
/** O quadro inteiro, pronto para ser cortado em outra cena. */
export const plate = (w, h, ratio, o) => (frame(null, w, h, ratio, o) ? motor().canvas : null);
/** A cena em qualquer tamanho: nas miniaturas, é a do telefone reduzida. */
export function sized(c, w, h, ratio, o) {
  if (w > 300) return shoot(c, w, h, ratio, o);
  const k = w / 402; c.save(); c.scale(k, k); const ok = shoot(c, 402, h / k, ratio * k, { ...o, top: (o.top ?? 100) / k, foot: (o.foot ?? 64) / k, hover: o.hover && o.hover.map(v => v / k) }); c.restore(); return ok;
}
/** Onde o desenho cai na tela: [escala, x, y]. */
export const placed = (w, top, n, zoom = 1) => { const D = n ? FRONT : SIDE, s = (w / 941) * D.zoom * zoom; return [s, w / 2 + (D.shift - 470.5) * s, top + 14 - D.crown * s]; };
function frame(c, w, h, ratio, { at = 0, t = 0, since = 99, hover = null, aim = [0, 0], foot = 64, top = 96, slide = 0, zoom = 1, bare = false }) {
  const E = motor(), q = clamp(at - 1), floor = h - foot, D = at < 0.5 ? SIDE : FRONT, still = calm.matches;
  if (!E?.set || !E.ok || (at > 0.002 && !E.whole)) { if (!c) return false; c.fillStyle = acts[Math.round(at)].ground; c.fillRect(0, 0, w, h); return false; }
  /* câmera: aproxima da viseira até ela tomar a tela. Do outro lado do escuro está o próximo desenho */
  const s0 = (w / 941) * D.zoom * zoom, deep = Math.hypot(w, h) / 2 / D.room * 1.04, dive = D.kind ? (at < 1 ? part(at, 1, 0.5) ** 1.5 : glide(q, 0.02, 0.8)) : part(at, 0, 0.5) ** 1.5;
  const s = Math.exp(lerp(Math.log(s0), Math.log(Math.max(deep, s0)), dive)), rest = [w / 2 + slide + (D.door[0] - 470.5 + D.shift) * s0, top + 14 + (D.door[1] - D.crown) * s0];
  const eye = [lerp(rest[0], w / 2, glide(dive, 0, 0.8)), lerp(rest[1], h / 2, glide(dive, 0, 0.8))], open = q >= 0.8;
  const calmly = 1 - dive, eyes = still ? [0.2, 0] : glance(t, 4.6, D.kind * 9), up = glide(q, 0, 0.36);
  const far = D.kind ? 1.7 : 1, look = [(eyes[0] * 8 + aim[0] * 11) * calmly * far, ((eyes[1] * 5 + aim[1] * 8) * calmly - up * 13) * far];
  const nod = [((D.kind ? eyes[0] * 0.006 : eyes[1] * 0.02) + aim[0] * 0.012 * (D.kind ? 1 : 0.4) + aim[1] * (D.kind ? 0 : 0.018)) * calmly, (eyes[0] * 2.4 + aim[0] * 3) * calmly, -up * 5 * (D.kind ? 1.7 : 1), up * 40];
  const breath = still ? 0 : (0.5 + 0.5 * Math.sin(t * 1.25)) * 4.2;
  /* tinta e linhas: o desenho entra riscado, ganha cor e volta a ser planta quando a câmera mergulha */
  let lines = -900, paint = -900, scan = [-2000, 0];
  if (!still) {
    if (!D.kind) {
      if (t < 3) { lines = lerp(1760, 180, glide(t, 0.1, 1.5)); paint = lerp(1760, 180, glide(t, 1, 2.8)); }
      paint = Math.max(paint, lerp(180, 1760, glide(at, 0.03, 0.34)));
      const beat = mod(t - 7, 13); if (t > 7 && beat < 5.2) scan = [lerp(1700, -120, smooth(beat / 5.2)), 330];
    } else if (at < 1) paint = lerp(1760, 180, glide(at, 0.6, 0.98));
    if (paint <= 181) paint = -900; if (lines <= 181) lines = -900;
  }
  const spotAt = hover && !open ? [D.door[0] + (hover[0] - eye[0]) / s, D.door[1] + (hover[1] - eye[1]) / s, 118 * (D.kind ? 1 : 1) * calmly] : [0, 0, 0];
  const k = (w / 941) * 1.16, rise = glide(q, 0.55, 1), ground = floor - 84 + (1 - rise) * 190, mirror = clamp((172 * s) / (w * 0.5), 0.3, 1);
  const gate = Math.hypot(w, h) / 2 / FRONT.room * 1.04, wake = D.kind ? lerp(0.62, 1, glide(at, 0.5, 0.66)) * (1 - glide(q, 0.1, 0.52)) : glide(at, 0.3, 0.5) * 0.62;
  E.draw({
    res: [Math.round(w * ratio), Math.round(h * ratio)], pt: [w, h], px: ratio, time: t % 3600, beat: still ? 0 : Math.floor(t * 8) % 97, open, kind: D.kind,
    cam: [...D.door, ...eye], s, head: D.head, chest: [D.chest[0], D.chest[1], breath, D.chest[3]], neck: D.neck, nod, face: D.face, look, mark: D.mark, chip: D.chip, back: D.back, ring: D.ring, ring2: D.ring2, bars: D.bars,
    reveal: [lines, paint, ...scan], lens: [...spotAt, D.disc], ground: D.ground, soft: D.soft, rule: D.rule, hot: D.hot, flare: D.flare, shine: D.shine, visor: D.visor,
    dark: D.kind ? (at < 1 ? 1 - glide(at, 0.56, 0.92) : glide(q, 0.12, 0.5)) : glide(at, 0.16, 0.44), wake, core: [w / 2, h / 2 + (FRONT.chip[1] - FRONT.door[1]) * gate, gate * FRONT.big * lerp(0.62, 1, glide(at, 0.28, 0.5)), 0], boil: still ? 0 : 1.1, big: D.big, bare: bare ? 1 : 0,
    skyAt: [eye[0], eye[1], mirror, glide(q, 0.1, 0.5)], land: [w / 2, ground, k, 0], drift: [aim[0] * -9 * q, aim[1] * -6 * q]
  });
  if (bare || !c) return true;
  c.drawImage(E.canvas, 0, 0, w, h);
  const show = part(q, 0.93, 1); if (show > 0) sky(c, w, h, [w * 0.5, ground, 2664.5 * k, 0], show, since, hover, top);
  return true;
}

/* ---------- satélites ---------- */
/*
 * A fila é um trem recém-lançado: mesma órbita, espaçamento igual, e cada ponto só acende ao sair da sombra da Terra,
 * por isso eles surgem um a um no mesmo lugar do céu. A conversa segue o caminho real: uma antena no chão fala com um
 * satélite alto sobre ela, o sinal salta por laser de vizinho em vizinho e desce em outra estação, longe dali.
 */
const GAP = 15, PACE = 21, COUNT = 26, REST = 4, UP = '#8dffc4', DOWN = '#ffd9a0', WHITE = '#f4f7ff';
function sky(c, w, h, limb, show, since, hover, top) {
  const [lx, ly, R] = limb, on = a => [lx + Math.sin(a) * R, ly + R - Math.cos(a) * R];
  const y0 = top + (ly - top) * 0.36, y1 = top + (ly - top) * 0.1, A = [-w * 0.06, y0], D = [w * 1.06, y1], bow = (y0 - y1) * 0.16;
  const total = Math.hypot(D[0] - A[0], D[1] - A[1]), point = s => { const u = s / total; return [lerp(A[0], D[0], u), lerp(A[1], D[1], u) - Math.sin(u * Math.PI) * bow]; };
  const dawn = total * 0.13, span = COUNT * GAP, loop = (span + total - dawn) / PACE + REST, clock = mod(since, loop), train = [];
  for (let i = 0; i < COUNT; i++) { const s = dawn + clock * PACE - i * GAP; if (s >= dawn && s < total) train.push({ s, p: point(s), age: (s - dawn) / PACE, n: i }); }
  c.save(); c.globalAlpha = show;
  const ha = Math.asin(clamp((w * 0.17 - lx) / R, -1, 1)), za = Math.asin(clamp((w * 0.84 - lx) / R, -1, 1)), home = on(ha), hub = on(za);
  dish(c, home, ha, 1); dish(c, hub, za, -1);
  talk(c, train, [home[0] + 3, home[1] - 9], [hub[0] - 3, hub[1] - 9], since, show);
  let near = null;
  if (hover) for (const s of train) { const d = Math.hypot(s.p[0] - hover[0], s.p[1] - hover[1]); if (d < 60 && (!near || d < near.d)) near = { ...s, d }; }
  for (const { p: [x, y], age, n } of train) {
    if (near?.n === n) continue;
    const born = clamp(age / 0.35), flash = Math.exp(-age * 2.6);
    spot(c, x, y, 5 + flash * 11, WHITE, (0.32 + flash * 0.5) * born * show);
    c.globalAlpha = born * show; c.fillStyle = WHITE; c.beginPath(); c.arc(x, y, 1.75, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = show;
  if (near) craft(c, near.p, Math.min(1, (60 - near.d) / 26));
  c.restore();
}
function spot(c, x, y, r, color, alpha) {
  if (alpha <= 0.003) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(0.3, color + '66'); g.addColorStop(1, color + '00');
  c.globalAlpha = alpha; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}
/** Perto do cursor, o ponto vira o satélite: corpo chato, uma asa solar e painéis de antena. */
function craft(c, [x, y], k) {
  spot(c, x, y, 40 * k, '#9fc6ff', 0.3 * k); c.globalAlpha = 1;
  c.save(); c.translate(x, y); c.scale(0.3 + k * 0.7, 0.3 + k * 0.7); c.rotate(-0.24); c.lineJoin = 'round';
  c.fillStyle = '#0d1c33'; c.strokeStyle = '#bcd6ff'; c.lineWidth = 1.1; c.beginPath(); c.roundRect(-7, -48, 14, 45, 1.5); c.fill(); c.stroke();
  c.lineWidth = 0.7; c.beginPath(); for (let i = 1; i < 7; i++) { c.moveTo(-7, -3 - i * 6.4); c.lineTo(7, -3 - i * 6.4); } c.moveTo(0, -48); c.lineTo(0, -3); c.stroke();
  c.fillStyle = '#e9f0fb'; c.beginPath(); c.roundRect(-17, -3, 34, 9, 3); c.fill(); c.fillStyle = '#8fa3c0'; for (const q of [-13, -4.5, 4]) { c.beginPath(); c.roundRect(q, -0.8, 6.5, 4.6, 1); c.fill(); }
  c.restore();
}
/** Estação de solo: base e um prato virado para o céu. */
function dish(c, [x, y], a, side) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(side, 1); c.strokeStyle = '#c9d6ea'; c.fillStyle = '#c9d6ea'; c.lineWidth = 1.3; c.lineCap = 'round';
  c.beginPath(); c.roundRect(-4, -2.5, 8, 3.5, 1); c.fill(); c.beginPath(); c.moveTo(0, -2); c.lineTo(0, -6); c.stroke();
  c.translate(0, -8); c.rotate(0.32); c.beginPath(); c.moveTo(-7, -2.5); c.quadraticCurveTo(0, 5.5, 7, -2.5); c.closePath(); c.fill(); c.lineWidth = 0.9; c.beginPath(); c.moveTo(0, 1); c.lineTo(0, -6); c.stroke();
  c.restore();
}
const CYCLE = 11;
let link = null;
function talk(c, train, home, hub, since, show) {
  const turn = Math.floor((since - 6) / CYCLE), phase = mod(since - 6, CYCLE);
  if (since < 6 || phase > 8.6) { link = null; return; }
  const best = g => train.reduce((a, b) => (Math.abs(b.p[0] - g[0]) < Math.abs(a.p[0] - g[0]) ? b : a), { p: [1e6, 0], n: -1 });
  /* cada conversa fica com o mesmo par de satélites até o fim, e o feixe os acompanha */
  if (!link || link.turn !== turn) { const [i, j] = [best([home[0] - 8, 0]), best([hub[0] - 70, 0])]; if (i.n < 0 || Math.abs(i.p[0] - home[0]) > 40 || Math.abs(j.p[0] - hub[0]) > 110 || i.n - j.n < 4) return; link = { turn, a: i.n, z: j.n }; }
  const chain = train.filter(s => s.n <= link.a && s.n >= link.z).sort((p, q) => q.n - p.n);
  if (chain.length < link.a - link.z + 1) return;
  const route = [home, ...chain.map(s => s.p), hub], len = [0];
  for (let k = 1; k < route.length; k++) len.push(len[k - 1] + Math.hypot(route[k][0] - route[k - 1][0], route[k][1] - route[k - 1][1]));
  const full = len.at(-1), up = len[1], down = len.at(-2), fade = (1 - part(phase, 7.7, 8.5)) * show, front = part(phase, 0, 2.1) * full;
  const spotAt = s => { let k = 1; while (k < len.length - 1 && len[k] < s) k++; const v = (s - len[k - 1]) / (len[k] - len[k - 1] || 1); return [lerp(route[k - 1][0], route[k][0], v), lerp(route[k - 1][1], route[k][1], v)]; };
  const tint = s => (s < up ? UP : s > down ? DOWN : WHITE);
  const beam = (from, to, color, thin) => {
    if (front <= from) return; const e = Math.min(front, to); c.beginPath(); c.moveTo(...spotAt(from)); for (const [k, s] of len.entries()) if (s > from && s < e) c.lineTo(...route[k]); c.lineTo(...spotAt(e));
    c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = 5; c.globalAlpha = 0.09 * fade; c.stroke(); c.lineWidth = thin; c.globalAlpha = 0.62 * fade; c.stroke();
  };
  beam(0, up, UP, 1); beam(up, down, WHITE, 0.9); beam(down, full, DOWN, 1);
  if (front < full) { const p = spotAt(front); spot(c, p[0], p[1], 9, tint(front), 0.9 * fade); }
  /* pacotes: pergunta sobe, resposta volta pelo mesmo caminho */
  for (const [from, back] of [[2.2, 0], [2.75, 0], [3.3, 0], [4.7, 1], [5.1, 1], [5.5, 1], [5.9, 1]]) {
    const s = (phase - from) * full / 1.9; if (s < 0 || s > full) continue; const u = back ? full - s : s, p = spotAt(u);
    spot(c, p[0], p[1], 7, tint(u), 0.85 * fade); c.globalAlpha = fade; c.fillStyle = '#fff'; c.beginPath(); c.arc(p[0], p[1], 1.5, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = show;
}

/* ---------- a câmera que segue o dedo ---------- */
/** Persegue a posição das páginas com inércia: arrastar controla, soltar deixa a cena terminar no próprio tempo. */
export function dolly(start = 0) {
  let at = start, v = 0, seen = -1, aim = [0, 0];
  return {
    get at() { return at; }, get aim() { return aim; }, get busy() { return Math.abs(v) > 0.002; },
    jump(x) { at = x; v = 0; seen = -1; },
    step(target, dt, now, point, quick) {
      if (calm.matches) { at = Math.round(target); v = 0; aim = [0, 0]; return at === 2 ? 14 : 0; }
      dt = Math.min(dt, 0.05);
      const [k, fast] = quick || [26], top = fast ?? (at > 1 || (at === 1 && target > 1) ? 0.42 : 0.62);
      v += (k * (target - at) - 2 * Math.sqrt(k) * v) * dt; v = clamp(v, -top, top); at = clamp(at + v * dt, 0, 2);
      if (Math.abs(target - at) < 0.0006 && Math.abs(v) < 0.004) { at = target; v = 0; }
      const e = 1 - Math.exp(-dt * 6); aim = aim.map((x, i) => x + ((point ? clamp(point[i], -1, 1) : 0) - x) * e);
      if (at < 1.9) seen = -1; else if (seen < 0 && at > 1.93) seen = now;
      return seen < 0 ? 0 : now - seen;
    }
  };
}
