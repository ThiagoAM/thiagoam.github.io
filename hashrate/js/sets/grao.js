/* Grão: sem contorno nenhum. O robô só existe onde o spray de duas luzes o toca, e o mesmo grão se solta para virar a cena seguinte. */
import { picture, shape, sheet, program, fill, path, line, orbit, rng, dice, grainFor, glance, clamp, lerp, part, mod, inn, out, smooth, on, TAU, VIOLET, INK, WHITE, CORAL, BLUE, GREEN } from '../motor.js';

const N = 52000, SKY = '#04030b';
let A, G;
export default {
  load: () => A ? Promise.resolve() : Promise.all([picture('luz-robo-a'), picture('luz-robo-b'), picture('luz-agi'), shape('a', INK), shape('b', INK), shape('a', VIOLET), shape('b', VIOLET)]).then(([a, b, f, ia, ib, va, vb]) => { A = { homes: sow(a, b, f), ink: [ia, ib], rim: [va, vb] }; }),
  draw(c, w, h, o) {
    grainFor(w, o.ratio);
    const i = Math.min(2, Math.floor(o.at)), k = o.at - i, s = Math.max(w / 941, h / 1672), V = { w, h, s, ox: w / 2 - 470.5 * s, o, d: on(o.t), slow: Math.floor(o.t * 8), still: o.calm, floor: h - o.foot };
    V.gy = V.floor - w * 0.17; V.arc = x => V.gy + w * 2.7 - Math.sqrt((w * 2.7) ** 2 - (x - w / 2) ** 2);
    flat(c, V, i, 0);
    if (k > 0) { const x = lerp(w * 1.25, -w * 0.5, smooth(part(k, 0.12, 0.8))), r = rng(8 + i), cut = [[x + w * 0.2, -10], [x + w * r.in(0.02, 0.06), h * 0.3], [x + w * 0.11, h * 0.33], [x - w * 0.02, h * 0.64], [x + w * 0.06, h * 0.67], [x - w * 0.16, h + 10]]; const P = path([...cut, [w * 2, h + 10], [w * 2, -10]]); fill(c, P, VIOLET); c.save(); c.translate(6, 0); c.clip(P); flat(c, V, i + 1, 1 - k); c.restore(); }
    grains(c, V, o);
    if (o.at > 0.6 && o.at < 1.4) chip(c, V, 1 - clamp(Math.abs(o.at - 1) / 0.4)); if (o.at > 1.7) sats(c, V, part(o.at, 1.7, 2));
  }
};

/* ---------- semear ---------- */
/** Sorteia a casa de cada grão nas três cenas: onde há mais luz, há mais grão. */
function sow(a, b, f) {
  const W = 941, H = 1672, read = img => { const c = sheet(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, W, H).data, v = new Float32Array(W * H); for (let i = 0; i < v.length; i++) v[i] = clamp((d[i * 4 + 1] - 9) / 236); return v; };
  const la = read(a), lb = read(b), fa = read(f), r = rng(4), data = new Float32Array(N * 16);
  const pick = (at, count) => { const sum = new Float64Array(W * H); let t = 0; for (let i = 0; i < sum.length; i++) { t += at(i); sum[i] = t; } const out_ = []; for (let n = 0; n < count; n++) { const v = ((n + r()) / count) * t; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; sum[m] < v ? (lo = m + 1) : (hi = m); } out_.push(lo); } return out_; };
  const flip = i => { const y = (i / W) | 0, x = i - y * W; return y * W + clamp(932 - x, 0, W - 1); };
  const order = (list, key) => list.map(i => [key(i) + r() * 260, i]).sort((p, q) => p[0] - q[0]).map(p => p[1]), rowOf = i => (i / W) | 0;
  const A_ = order(pick(i => Math.max(la[i], lb[i]) ** 1.35, N), rowOf), B_ = order(pick(i => Math.max(fa[i], fa[flip(i)] * 0.8) ** 1.35, N), rowOf);
  const C_ = heaven(r);
  for (let n = 0; n < N; n++) { const p = A_[n], q = B_[n], z = C_[n]; data.set([p % W + r(), rowOf(p) + r(), la[p], lb[p], q % W + r(), rowOf(q) + r(), fa[q], fa[flip(q)], ...z, r(), r(), r(), r()], n * 16); }
  return data;
}

/** As casas dos grãos no céu, de cima para baixo: [x, y, tipo, cor]. */
export function heaven(r) {
  /* céu: névoa em diagonal, a borda acesa da Terra e estrelas soltas. x e y de 0 a 1, com a Terra marcada à parte */
  const cloud = Array.from({ length: 40 * 60 }, () => r()), soft = (x, y) => { const u = clamp(x, 0, 0.999) * 14, v = clamp(y, 0, 0.999) * 22, p = Math.floor(u), q = Math.floor(v), at = (m, n) => cloud[(m % 40) + n * 40], g = smooth(u - p), z = smooth(v - q); return lerp(lerp(at(p, q), at(p + 1, q), g), lerp(at(p, q + 1), at(p + 1, q + 1), g), z); };
  const fog = (x, y) => soft(x, y) * 0.6 + soft(mod(x * 2.6 + 0.31, 1), mod(y * 2.6 + 0.17, 1)) * 0.27 + soft(mod(x * 6.1 + 0.7, 1), mod(y * 6.1 + 0.4, 1)) * 0.13;
  return Array.from({ length: N }, (_, n) => { const f_ = n / N; if (f_ < 0.52) for (;;) { const t = r(), g = (r() + r() + r() - 1.5) * 0.24, x = t * 1.1 - 0.05 + g * 0.5, y = lerp(0.8, 0.04, t) + g, m = fog(x, y); if (y > 0 && y < 0.97 && m > 0.44 && r() < ((m - 0.44) * 3.4) ** 1.5 * (1 - Math.abs(g) * 2)) return [x, y, 0, clamp(Math.abs(g) * 5 + (r() + r() - 1) * 0.17)]; } if (f_ < 0.985) return [r(), r() ** 3.4, 1, r()]; return [r(), r(), 2, r()]; }).sort((p, q) => p[1] - q[1]);
}
export { N as GRAINS, sats };

/* ---------- os grãos ---------- */
const VERT = `#version 300 es
precision highp float;layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in vec4 r;
uniform vec2 wh;uniform vec4 view,land;uniform vec4 lit;uniform vec3 hover;uniform float at,beat,dot,px;uniform vec2 aim,look;out vec4 col;
float h(uint n){n=(n<<13u)^n;n=n*(n*n*15731u+789221u)+1376312589u;return float(n&0xffffffu)/16777215.;}
vec3 tone(int k){return k==0?vec3(.97,.965,.95):k==1?vec3(.66,.76,1.):k==2?vec3(1.,.62,.74):k==3?vec3(1.,.23,.33):k==4?vec3(.85,1.,.88):k==5?vec3(.42,.13,1.):vec3(.62,.45,1.);}
void main(){
 uint id=uint(gl_VertexID)*7u,now=uint(beat);float jit=h(id+now*7919u),k1=clamp((at*1.0-r.x*.38)/.62,0.,1.),k2=clamp((at-1.-r.x*.38)/.62,0.,1.);k1=k1*k1*(3.-2.*k1);k2=k2*k2*(3.-2.*k2);
 vec2 A=vec2(a.x*view.x+view.y+look.x*step(a.y,800.),a.y*view.x+look.y*step(a.y,800.)),B=vec2(b.x*view.x+view.y+look.x*1.3*step(b.y,1160.),b.y*view.x+look.y*1.3*step(b.y,1160.)),C;
 if(c.z<.5)C=vec2(c.x*wh.x,c.y*land.y)+aim*-9.;else if(c.z<1.5){float x=c.x*wh.x*1.04-wh.x*.02;C=vec2(x,land.y+land.z-sqrt(land.z*land.z-(x-wh.x*.5)*(x-wh.x*.5))+c.y*wh.x*.34);}else C=vec2(c.x*wh.x,c.y*land.y)+aim*-4.;
 vec2 p=k2>0.?mix(B,C,k2):mix(A,B,k1);float fly=k2>0.?sin(3.1416*k2):sin(3.1416*k1);
 vec2 out_=normalize(p-vec2(wh.x*.5,view.w)+.01);float ang=r.y*6.2832;p+=(out_*(.35+r.z)*.5+vec2(cos(ang),sin(ang))*.34)*fly*wh.x*.62;
 p+=(vec2(jit,h(id+now*6151u+3u))-.5)*dot*1.3;
 vec2 e=p-hover.xy;float l=length(e);p+=e/max(l,1.)*pow(max(0.,1.-l/70.),2.)*hover.z*46.;
 float A0=max(a.z,a.w)+1e-3,B0=max(b.z,b.w)+1e-3,va=max(a.z*lit.x,a.w*lit.y)/A0,vb=max(b.z*lit.z,b.w*lit.w)/B0,vc=c.z<.5?.92:1.;
 float on=mix(mix(va,vb,k1),vc,k2);on=max(on,fly*.8);bool warmA=a.w*lit.y>a.z*lit.x,warmB=b.w*lit.w>b.z*lit.z;
 int ka=warmA?(r.w<.55?3:r.w<.85?2:0):(r.w<.62?0:r.w<.9?1:2),kb=warmB?(r.w<.55?3:r.w<.85?2:0):(r.w<.66?0:r.w<.94?4:2),kc=c.z<.5?(c.w<.16?(r.w<.5?0:2):c.w<.34?(r.w<.75?3:2):(r.w<.7?5:6)):c.z<1.5?(c.y<.04?(r.w<.6?0:1):c.y<.22?(r.w<.5?1:0):(r.w<.6?1:5)):(r.w<.7?0:1);
 float pickd=k2>0.?(k2>.5?float(kc):float(kb)):(k1>.5?float(kb):float(ka));
 bool show=r.y<on&&h(id+now*389u+5u)>.1;float big=c.z>1.5&&k2>.5?1.+pow(r.z,9.)*1.6:r.z>.94?1.9:r.z>.7?1.25:.95;
 gl_Position=show?vec4(p.x/wh.x*2.-1.,1.-p.y/wh.y*2.,0.,1.):vec4(3.,3.,3.,1.);gl_PointSize=max(1.,dot*px*big);col=vec4(tone(int(pickd+.5)),1.);
}`;
const FRAG = `#version 300 es
precision mediump float;in vec4 col;out vec4 o;void main(){o=col;}`;
function motor() {
  if (G && !G.gl.isContextLost()) return G;
  const cv = sheet(2, 2), gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!gl) return null;
  const { pr, at } = program(gl, VERT, FRAG); gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, A.homes, gl.STATIC_DRAW);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); } gl.useProgram(pr); return (G = { gl, cv, at });
}
function grains(c, V, o) {
  const E = motor(); if (!E) return; const { gl, cv, at } = E, { w, h, s, ox, d, still } = V, W = Math.round(w * o.ratio), H = Math.round(h * o.ratio), t = d / 12;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  /* duas luzes que se revezam: a branca de um lado e a coral do outro */
  const a = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 0.62), side = o.hover ? clamp(o.hover[0] / w) : a, key = lerp(1, 0.3, side), rim = lerp(0.3, 1, side), look = still ? [0, 0] : glance(o.t, 4.4, 3);
  gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(at.wh, w, h); gl.uniform4f(at.view, s, ox, 0, h * 0.4); gl.uniform4f(at.land, 0, V.gy, w * 2.7, 0); gl.uniform4f(at.lit, key, rim, key, rim);
  gl.uniform3f(at.hover, o.hover?.[0] ?? -999, o.hover?.[1] ?? -999, o.hover ? 1 : 0); gl.uniform1f(at.at, o.at); gl.uniform1f(at.beat, still ? 1 : mod(d, 997)); gl.uniform1f(at.dot, Math.max(1 / o.ratio, (w / 402) * 1.12)); gl.uniform1f(at.px, o.ratio); gl.uniform2f(at.aim, ...o.aim); gl.uniform2f(at.look, (look[0] * 2.4 + o.aim[0] * 3) * (w / 402), (look[1] * 2 + o.aim[1] * 2.4) * (w / 402));
  gl.drawArrays(gl.POINTS, 0, N); c.drawImage(cv, 0, 0, w, h); V.look = look;
}

/* ---------- o que é chapado: chão, dois planos enormes e a silhueta ---------- */
function flat(c, V, n, apart) {
  const { w, h, s, ox, slow, still, o } = V, u = w / 402, beat = still ? 0 : Math.floor(V.d / 5), r = rng(n * 5 + 3), sway = (i, a) => (still ? 0 : (dice(Math.floor((V.d + i * 9) / 17) + i * 3) - 0.5) * a * u) + o.aim[0] * (4 + i * 5);
  c.fillStyle = [BLUE, GREEN, SKY][n]; c.fillRect(-9, -9, w + 18, h + 18);
  if (n < 2) {
    const a = sway(1, 26), b = sway(2, 34), q = n ? [[[w * 0.62 + a, -10], [w * 1.2, -10], [w * 1.2, h * 0.5], [w * 0.8 + a, h * 0.39], [w * 0.88 + a, h * 0.31]], [[-20, h * 0.42], [w * 0.2 + b, h * 0.62], [w * 0.13 + b, h * 0.66], [w * 0.34 + b, h * 1.05], [-20, h * 1.05]]] : [[[-20, -10], [w * 0.36 + a, -10], [w * 0.2 + a, h * 0.17], [w * 0.31 + a, h * 0.19], [w * 0.02 + a, h * 0.6], [-20, h * 0.5]], [[w * 1.05, h * 0.3], [w * 0.86 + b, h * 0.52], [w * 0.95 + b, h * 0.54], [w * 0.6 + b, h * 1.05], [w * 1.05, h * 1.05]]];
    fill(c, q[0], CORAL, { rim: [5 * u, 3 * u], spray: { x: n ? w * 1.05 : -10, y: -10, angle: n ? 2.1 : 1.05, length: h * 0.62, boil: slow } }); fill(c, q[1], n ? '#024227' : INK, { rim: [-5 * u, -3 * u] });
    c.drawImage(A.rim[n], ox - 5 * u, 3 * u, 941 * s, 1672 * s); c.drawImage(A.ink[n], ox, 0, 941 * s, 1672 * s);
  } else { const land = Array.from({ length: 33 }, (_, i) => { const x = lerp(-10, w + 10, i / 32); return [x, V.arc(x)]; }); fill(c, [...land, [w + 10, h + 10], [-10, h + 10]], '#0a1c86'); fill(c, [...land.map(([x, y]) => [x, y + 16 * u + Math.abs(x - w * 0.3) * 0.16]), [w + 10, h + 10], [-10, h + 10]], '#050a33'); }
}

/* ---------- o chip: também é grão ---------- */
function chip(c, V, life) {
  const { w, s, ox, d, still } = V, q = still ? 22 : d, r = rng(31), g = V.look ?? [0, 0], dot = Math.max(1 / V.o.ratio, (w / 402) * 1.12); c.save(); c.translate(ox + 466 * s + V.o.aim[0] * 4 + g[0] * 2, 704 * s + V.o.aim[1] * 3 + g[1] * 2);
  const put = (x, y, col, k = 1) => { c.fillStyle = col; c.fillRect(x * s, y * s, dot * k, dot * k); }, seen = () => r() < life;
  /* trilhas em cotovelo: o grão corre, mais denso na frente do pulso */
  for (let i = 0; i < 28; i++) {
    const side = i % 4, lane = ((i >> 2) - 3) * 30, bend = 130 + r.in(0, 70), L = 330 - Math.abs(lane) * 0.25 + r.in(-26, 20), jog = lane * r.in(1.2, 2.1), hot = i % 5 === 2, speed = r.in(0.012, 0.022), seed = r();
    for (let n = 0; n < 170; n++) { const u = r(), keep = seen(), pulse = mod(u - q * speed - seed, 1), dense = pulse > 0.82 ? 1 : 0.24, a = 96 + u * (L - 96), k = clamp((a - bend) / Math.max(1, Math.abs(jog - lane))), x = lerp(lane, jog, k) + r.in(-3, 3) * (pulse > 0.82 ? 2 : 1), z = [[x, -a], [a, x], [x, a], [-a, x]][side]; if (keep && r() < dense && z[0] ** 2 / 322 ** 2 + z[1] ** 2 / 372 ** 2 < 1) put(z[0], z[1], hot ? CORAL : pulse > 0.94 ? WHITE : GREEN, pulse > 0.94 ? 1.7 : 1); }
  }
  /* corpo e miolo */
  const b = rng(mod(q, 991) + 5); for (let n = 0; n < 1500; n++) { const e = b() * 4 | 0, t = b.in(-84, 84), z = 84 - Math.abs(b() + b() - 1) * 15, p = [[t, -z], [z, t], [t, z], [-z, t]][e]; if (b() < life) put(p[0], p[1], b.odds(0.75) ? GREEN : WHITE); }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 0.25 + 0.75 * dice(Math.floor((q + x * 3 + y * 5) / 8) * 1.7 + x + y * 4), col = (x * 3 + y) % 7 === 2 ? CORAL : WHITE; for (let n = 0; n < 120; n++) { const px = b(), py = b(); if (b() < v * life) put(-50 + x * 26 + px * 21, -50 + y * 26 + py * 21, col, 1.1); } }
  c.restore();
}

/* ---------- satélites: cada um é um punhado de grãos, e a conversa é uma corrente deles ---------- */
function sats(c, V, life) {
  const { w, h, o, d } = V, S = orbit(w, h, { top: o.top, floor: V.floor, since: o.since, ground: V.arc }), { u, train, home, hub, talk: T } = S, dot = Math.max(1 / o.ratio, u * 1.12), b = rng(mod(d, 991)), put = (x, y, col, k = 1) => { c.fillStyle = col; c.fillRect(x, y, dot * k, dot * k); };
  const puff = (x, y, R, n, col) => { for (let i = 0; i < n; i++) { const a = b() * TAU, l = b() ** 1.7 * R; put(x + Math.cos(a) * l, y + Math.sin(a) * l, col, 1 + (l < R * 0.3)); } }; c.globalAlpha = 1;
  for (const [x, y] of [home, hub]) { fill(c, [[x - 6 * u, y + 2 * u], [x + 6 * u, y + 2 * u], [x + 1.4 * u, y - 11 * u], [x - 1.4 * u, y - 11 * u]], INK); for (let i = 0; i < 90; i++) { const t = b(); put(x + (b() - 0.5) * 11 * u * (1 - t) - 0.6 * u, y - t * 11 * u, WHITE); } }
  if (T && life === 1) { const reach = Math.min(T.front, T.full); for (let i = 0; i < 620; i++) { const s = b() * T.full; if (s > reach || b() > T.fade) continue; const p = T.at(s), leg = s < T.up ? 0 : s > T.down ? 2 : 1, wide = leg === 1 ? 1.2 : 1 + 4 * (leg ? (s - T.down) / (T.full - T.down) : 1 - s / T.up) * 0.8; if (leg === 1 && b() > 0.5) continue; put(p[0] + (b() + b() - 1) * wide * u, p[1] + (b() - 0.5) * wide * u, leg === 0 ? GREEN : leg === 2 ? CORAL : WHITE); } for (const q of T.packets) puff(q.p[0], q.p[1], 8 * u, 46, WHITE); }
  for (const q of train) { const flash = Math.max(0, 1 - q.age * 1.8); if (b() > life) continue; puff(q.p[0], q.p[1], (3.2 + flash * 20) * u, 16 + Math.round(flash * 90), WHITE); put(q.p[0] - 1.4 * u, q.p[1] - 1.4 * u, WHITE, 2.6); }
  if (o.hover) for (const q of train) { const l = Math.hypot(q.p[0] - o.hover[0], q.p[1] - o.hover[1]); if (l < 50 * u) puff(q.p[0], q.p[1], (1 - l / (50 * u)) * 16 * u, 60, l < 20 * u ? CORAL : WHITE); }
}
