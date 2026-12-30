/* O palco: uma tela que projeta as três cenas do Futuro (AGI na Faixa, Robôs no Desenho, Espaço no Grão).
   Quem usa só diz em que cena está (0, 1 ou 2), quanto da tela a folha de notícias cobre e onde está o cursor.
   O palco só desenha enquanto está à vista e a aba está aberta, e com movimento reduzido pinta quadros parados. */
import { acts as cenas, dolly } from './scene.js';
import escolha from './sets/escolha.js';
import { calm, clamp } from './ink.js';

/** As cenas na ordem em que aparecem. */
export const acts = [cenas[1], cenas[0], cenas[2]];
const PAPER = '#f5f0e6', INK = '#07041a', GREEN = '#5dfa79', SKY = '#04030b';
/** Cor de fundo de cada cena e a do texto que fica sobre ela. */
export const cores = { fundo: [GREEN, acts[1].ground, SKY], texto: [INK, PAPER, PAPER] };

let pronto = null;
/** Começa a trazer a primeira cena. As outras chegam logo depois, sem travar a primeira. */
export function preparar() {
  pronto ??= escolha.load().catch(e => { pronto = null; console.warn('Futuro sem as cenas:', e.message); });
  return pronto;
}

/**
 * Liga um canvas ao palco.
 * opções: topo e pe (pontos cobertos em cima e embaixo), onFrame (primeira imagem pintada).
 */
export function palco(canvas, { topo = 100, pe = 64 } = {}) {
  const camera = dolly(0);
  const ctx = canvas.getContext('2d');
  const s = { alvo: 0, tempo: 0, antes: 0, pintado: 0, cursor: null, subida: 0, subidaAlvo: 0, livre: 0, chave: '', visivel: true, ligado: false, topo, pe, pronto: false };
  const io = new IntersectionObserver(e => { s.visivel = e[0].isIntersecting; if (s.visivel) acordar(); }, { threshold: 0.01 });
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => !document.hidden && acordar());
  new ResizeObserver(() => { s.chave = ''; acordar(); }).observe(canvas);
  calm.addEventListener?.('change', () => { s.chave = ''; acordar(); });
  preparar().then(() => { s.pronto = true; s.chave = ''; acordar(); });

  function acordar() { if (!s.ligado && s.visivel && !document.hidden) { s.ligado = true; s.antes = 0; requestAnimationFrame(roda); } }

  function roda(agora) {
    if (!s.visivel || document.hidden) { s.ligado = false; return; }
    requestAnimationFrame(roda);
    const dt = s.antes ? Math.min(0.05, (agora - s.antes) / 1000) : 0;
    s.antes = agora;
    if (!calm.matches) s.tempo += dt;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const aim = s.cursor && [(s.cursor[0] / w) * 2 - 1, (s.cursor[1] / h) * 2 - 1];
    const desde = camera.step(s.alvo, dt, s.tempo, aim, camera.at > 1 ? [40, 1.25] : [64, 2.2]);
    const falta = Math.abs(s.subidaAlvo - s.subida), subindo = falta > 0.4;
    s.subida = calm.matches || !subindo ? s.subidaAlvo : s.subida + (s.subidaAlvo - s.subida) * (1 - Math.exp(-dt * 17));
    if (calm.matches) { const k = `${camera.at},${w},${h},${s.subida},${s.pronto}`; if (k === s.chave) return; s.chave = k; }
    else if (!camera.busy && !subindo && agora - s.pintado < (Math.abs(camera.at - 1) < 0.5 ? 30 : 38)) return;
    s.pintado = agora;
    const d = Math.min(2, Math.max(1.5, devicePixelRatio || 1));
    const [pw, ph] = [Math.round(w * d), Math.round(h * d)];
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const ok = pintar(w, h, d, desde, aim);
    if (!ok) { s.tempo = 0; s.chave = ''; }
    else if (!s.primeira) { s.primeira = true; canvas.dispatchEvent(new Event('palco:pronto')); }
  }
  function pintar(w, h, d, desde, aim) {
    ctx.save();
    const r = escolha.draw(ctx, w, h, { hover: s.cursor, aim: aim || [0, 0], foot: s.pe, top: s.topo, since: desde, calm: calm.matches, at: camera.at, t: calm.matches ? 4 : s.tempo, rise: s.subida, clear: s.livre, ratio: d, base: ctx.getTransform() });
    ctx.restore();
    return r !== false;
  }
  return {
    /** Vai para a cena i (0, 1 ou 2), de forma suave. */
    ir(i, seco) { s.alvo = clamp(i, 0, 2); if (seco) camera.jump(s.alvo); acordar(); },
    /** Posição contínua da câmera, em cenas. Usado para acompanhar a rolagem lateral. */
    seguir(x) { s.alvo = clamp(x, 0, 2); acordar(); },
    get em() { return camera.at; },
    get assentada() { return Math.abs(camera.at - s.alvo) < 0.012; },
    get tempo() { return s.tempo; },
    /** Quanto a folha de notícias cobre, em pontos, e onde terminam as abas. */
    cobrir(subida, livre) { s.subidaAlvo = subida; s.livre = livre ?? s.livre; acordar(); },
    margens(t, p) { s.topo = t; s.pe = p; s.chave = ''; acordar(); },
    cursor(p) { s.cursor = p; acordar(); },
    redesenhar() { s.chave = ''; acordar(); }
  };
}
