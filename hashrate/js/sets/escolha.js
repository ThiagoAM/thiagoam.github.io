/* As cenas escolhidas, nesta ordem: AGI na Faixa, Robôs no Desenho e Espaço no Grão.
   Duas passagens costuram as linguagens. O cartaz perde o sinal, é cortado em fatias e volta como desenho.
   Depois a luz sai do visor do robô, e o desenho se desfaz em grãos que se assentam como céu. Voltar é o mesmo caminho ao contrário. */
import { acts, drawn, completo, plate, placed, sized } from '../scene.js';
import faixa, { bands, sight, strip, face, chip, CUT } from './faixa.js';
import { heaven, sats, GRAINS as N } from './grao.js';
import { fill, sheet, program, rng, dice, grainFor, clamp, lerp, part, mod, inn, out, smooth, on, GREEN, CORAL } from '../motor.js';

const SKY = '#04030b';
let extra, tried = 0, homes, G, paper;
/** O cartaz e o céu. Se a rede falhar, tenta de novo daí a pouco. */
function more() {
  if (extra && (extra.set || !extra.bad || performance.now() - tried < 3000)) return extra;
  tried = performance.now(); const p = (extra = Promise.all([completo(), faixa.load()]).then(() => { homes ??= sow(); p.set = true; })); p.catch(x => { p.bad = true; console.warn('Futuro sem AGI e Espaço:', x.message); }); return p;
}
export default {
  load: () => Promise.all([drawn(), more()]),
  /** `rise` é quanto a folha de notícias já cobriu, e `clear` onde terminam as abas, em pontos: as cenas se ajeitam no espaço que sobra. */
  draw(c, w, h, o) {
    const i = Math.min(2, Math.floor(o.at)), k = o.at - i, rise = o.rise ?? 0, clear = o.clear ?? 0, base = { ...o, top: o.top - Math.min(rise * 0.12, Math.max(0, o.top - clear + 4)), at: 0, t: o.t + 3 };
    if (i === 1 && !k) return sized(c, w, h, o.ratio, base);
    if (!more().set) { c.fillStyle = [GREEN, acts[0].ground, SKY][Math.round(o.at)]; c.fillRect(0, 0, w, h); return false; }
    grainFor(w, o.ratio);
    /* o chip fica no meio do que sobra entre as abas e a folha */
    const shift = rise ? Math.max(0, 770 * Math.max(w / 941, h / 1672) - (clear + h - rise) / 2) : 0, V = sight(w, h, { ...o, shift });
    if (!i) return k ? slip(c, w, h, V, base, 1 - k, o.ratio) : face(c, V);
    space(c, w, h, base, o, i === 1 ? k : 1, rise);
  }
};

/* ---------- entre AGI e Robôs: a imagem perde o sinal. k = 0 é o desenho, k = 1 é o cartaz ---------- */
function slip(c, w, h, V, o, k, ratio) {
  const small = w <= 300 ? w / 402 : 1, src = plate(w / small, h / small, ratio * small, { ...o, top: o.top / small, foot: o.foot / small, hover: null, at: 0 }), R = src ? src.height / h : 1;
  const cut = bands(5, h), r = rng(60), rank = cut.map((_, n) => n).sort((a, b) => dice(a * 3.1) - dice(b * 3.1));
  cut.forEach(([a, b], n) => {
    const d = rank.indexOf(n) / CUT, p = part(k, d * 0.5, d * 0.5 + 0.48), side = r.sign(), first = p < 0.5, go = first ? inn(p * 2) : out((p - 0.5) * 2) - 1, dx = go * side * w * 1.2, tall = b - a + 0.6;
    c.fillStyle = p > 0.3 && p < 0.7 ? CORAL : first ? acts[0].ground : GREEN; c.fillRect(0, a, w, tall);
    if (!first) return strip(c, V, 1, a, b, dx, p > 0.6 && p < 0.92 ? 1 + (n % 4) : 0, go < -0.3 && n % 3 === 0);
    if (!src) return;
    /* antes de soltar, a fatia treme fora do lugar, e algumas travam numa linha só */
    const shake = p > 0.02 && p < 0.42 ? (dice(Math.floor(k * 22) * 1.9 + n) - 0.5) * w * 0.07 : 0, stuck = p > 0.12 && n % 3 !== 1;
    c.drawImage(src, 0, (stuck ? (a + b) / 2 : a) * R, src.width, stuck ? 1 : (b - a) * R, dx + shake, a, w, tall);
  });
  const life = part(k, 0.74, 1); if (life > 0) { c.save(); c.translate(V.ox + 469 * V.s, 770 * V.s + V.oy); c.scale(V.s, V.s); chip(c, V, Math.ceil(life * 5) / 5); c.restore(); }
}

/* ---------- Robôs para Espaço: do visor para fora, o desenho vira grão ---------- */
/** Cada grão guarda a casa no céu, a mesma do conjunto Grão, e um ponto do desenho de onde sai. */
function sow() {
  const r = rng(4); for (let i = 0; i < N * 4; i++) r();
  const sky = heaven(r), q = rng(12), data = new Float32Array(N * 10);
  for (let n = 0; n < N; n++) { for (let i = 0; i < 4; i++) r(); data.set([...sky[n], r(), r(), r(), r(), q(), q()], n * 10); }
  return data;
}
/* a frente da explosão: em que momento ela passa por cada ponto da tela, e quanto a câmera já entrou no visor */
const FRONT = `uniform vec2 wh,eye;uniform float k,beat,dot,px;
float h(uint n){n=(n<<13u)^n;n=n*(n*n*15731u+789221u)+1376312589u;return float(n&0xffffffu)/16777215.;}
float when(vec2 p){float far=length(max(eye,wh-eye));return .02+.56*pow(length(p-eye)/far,.8);}
float zoom(float t){t=clamp(t,0.,1.);return 1.+1.5*t*t*(3.-2.*t);}`;
const VERT = `#version 300 es
precision highp float;layout(location=0)in vec4 c;layout(location=1)in vec4 r;layout(location=2)in vec2 b;
${FRONT}
uniform vec4 land;uniform vec3 hover;uniform vec2 aim;uniform sampler2D poster;out vec4 col;
vec3 tone(int n){return n==0?vec3(.97,.965,.95):n==1?vec3(.66,.76,1.):n==2?vec3(1.,.62,.74):n==3?vec3(1.,.23,.33):n==5?vec3(.42,.13,1.):vec3(.62,.45,1.);}
float arc(float x){return land.y+land.z-sqrt(land.z*land.z-(x-wh.x*.5)*(x-wh.x*.5));}
void main(){
 uint id=uint(gl_VertexID)*7u,now=uint(beat);float jit=h(id+now*7919u);bool limb=c.z>.5&&c.z<1.5;vec2 C;
 if(limb){float x=c.x*wh.x*1.04-wh.x*.02;C=vec2(x,arc(x)+c.y*wh.x*.34);}else C=vec2(c.x*wh.x,c.y*land.x-land.w*(c.z<.5?1.:.5))+aim*(c.z<.5?-9.:-4.);
 vec2 H=b*wh,p=C;float q=1.,fly=0.,t0=when(H)+(r.x-.5)*.09;
 int n=c.z<.5?(c.w<.16?(r.w<.5?0:2):c.w<.34?(r.w<.75?3:2):(r.w<.7?5:6)):limb?(c.y<.04?(r.w<.6?0:1):c.y<.22?(r.w<.5?1:0):(r.w<.6?1:5)):(r.w<.7?0:1);vec3 tint=tone(n);
 if(k<1.){
  q=clamp((k-t0)/.38,0.,1.);q=q*q*(3.-2.*q);fly=sin(3.1416*q);float a=r.y*6.2832;
  p=mix(H,C,q)+(normalize(H-eye+.01)*(.35+r.z)*.8+vec2(cos(a),sin(a))*.3)*fly*wh.x*.6;
  /* sai com a cor do desenho; o que era preto já nasce céu */
  vec3 t=textureLod(poster,(eye+(H-eye)/zoom(t0))/wh,0.).rgb;if(max(t.r,max(t.g,t.b))>.3&&q<.3+r.x*.45)tint=t;
 }
 p+=(vec2(jit,h(id+now*6151u+3u))-.5)*dot*1.3;
 vec2 e=p-hover.xy;float l=length(e);p+=e/max(l,1.)*pow(max(0.,1.-l/70.),2.)*hover.z*46.;
 bool show=k>=t0&&r.y<max(c.z<.5?.92:1.,fly*.8)&&h(id+now*389u+5u)>.1&&(limb||q<.8||p.y<arc(p.x)-1.);
 float big=c.z>1.5&&q>.5?1.+pow(r.z,9.)*1.6:r.z>.94?1.9:r.z>.7?1.25:.95;
 gl_Position=show?vec4(p.x/wh.x*2.-1.,1.-p.y/wh.y*2.,0.,1.):vec4(3.,3.,3.,1.);gl_PointSize=max(1.,dot*px*big);col=vec4(tint,1.);
}`;
const FRAG = `#version 300 es
precision mediump float;in vec4 col;out vec4 o;void main(){o=col;}`;
/* o desenho inteiro, furado grão a grão por onde a frente já passou */
const SHOW = `#version 300 es
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}`;
const HOLE = `#version 300 es
precision highp float;precision highp int;${FRONT}
uniform sampler2D poster;out vec4 o;
void main(){vec2 p=vec2(gl_FragCoord.x,wh.y*px-gl_FragCoord.y)/px;uvec2 g=uvec2(p/(dot*1.25));float n=h(g.x*1973u+g.y*9277u+uint(beat)*26699u);if(k>when(p)+(n-.5)*.12)discard;o=vec4(texture(poster,(eye+(p-eye)/zoom(k))/wh).rgb,1.);}`;
function motor() {
  if (G && !G.gl.isContextLost()) return G;
  const cv = sheet(2, 2), gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!gl) return null;
  const dots = program(gl, VERT, FRAG), wall = program(gl, SHOW, HOLE), set = gl.createVertexArray(), none = gl.createVertexArray(), tex = gl.createTexture();
  gl.bindVertexArray(set); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, homes, gl.STATIC_DRAW);
  [[4, 0], [4, 16], [2, 32]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, at); });
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
  return (G = { gl, cv, dots, wall, set, none, tex });
}
function space(c, w, h, base, o, k, rise) {
  const u = w / 402, still = o.calm, d = on(o.t), rest = h - o.foot - w * 0.17, up = 1 - smooth(part(k, 0.42, 1)), R = w * 2.7;
  /* o horizonte acompanha a borda da folha de notícias */
  const floor = h - Math.max(o.foot, rise), gy = floor - w * 0.17 + up * w * 0.55, arc = x => gy + R - Math.sqrt(R * R - (x - w / 2) ** 2);
  const land = Array.from({ length: 33 }, (_, i) => { const x = lerp(-10, w + 10, i / 32); return [x, arc(x)]; });
  c.fillStyle = SKY; c.fillRect(-9, -9, w + 18, h + 18);
  fill(c, [...land, [w + 10, h + 10], [-10, h + 10]], '#0a1c86'); fill(c, [...land.map(([x, y]) => [x, y + 16 * u + Math.abs(x - w * 0.3) * 0.16]), [w + 10, h + 10], [-10, h + 10]], '#050a33');
  const E = motor();
  if (E) {
    const { gl, cv, dots, wall } = E, W = Math.round(w * o.ratio), H = Math.round(h * o.ratio), dot = Math.max(1 / o.ratio, u * 1.12), [s, x, y] = placed(w, base.top, 0), eye = [x + 602 * s, y + 500 * s];
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const common = at => { gl.uniform2f(at.wh, w, h); gl.uniform2f(at.eye, ...eye); gl.uniform1f(at.k, k); gl.uniform1f(at.beat, still ? 1 : mod(d, 997)); gl.uniform1f(at.dot, dot); gl.uniform1f(at.px, o.ratio); };
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, E.tex);
    if (k < 1) {
      const z = Math.min(1.5, o.ratio), PW = Math.round(w * z), PH = Math.round(h * z); paper ??= sheet(2, 2); if (paper.width !== PW || paper.height !== PH) { paper.width = PW; paper.height = PH; }
      const g = paper.getContext('2d'); g.setTransform(z, 0, 0, z, 0, 0); sized(g, w, h, z, { ...base, hover: null }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
      gl.useProgram(wall.pr); gl.bindVertexArray(E.none); common(wall.at); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.useProgram(dots.pr); gl.bindVertexArray(E.set); common(dots.at); gl.uniform4f(dots.at.land, rest, gy, R, Math.max(0, rise - o.foot) * 0.3); gl.uniform3f(dots.at.hover, o.hover?.[0] ?? -999, o.hover?.[1] ?? -999, o.hover ? 1 : 0); gl.uniform2f(dots.at.aim, ...o.aim);
    gl.drawArrays(gl.POINTS, 0, N); c.drawImage(cv, 0, 0, w, h);
  }
  const life = part(k, 0.78, 1); if (life > 0) sats(c, { w, h, o, d, floor, arc }, life);
}
