/* Página de apresentação: a cena viva, o texto da loja conforme a config, o seletor de temas e os pedaços de exemplo da interface. */
import { APP_NOVO_NA_LOJA, LOJA } from '../config.js';
import { aplicar, ler, guardar, PALETTES } from './ajustes.js';
import { tones } from './tema.js';
import { letreiro } from './marca.js';
import { palco, acts } from './palco.js';
import { readInk, calm } from './ink.js';

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const fmt = (v, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

aplicar();
$('#logo').innerHTML = letreiro(128);

/* ---------- a loja: o texto segue a constante em config.js ---------- */
for (const a of $$('#loja, #loja2')) a.href = LOJA;
if (APP_NOVO_NA_LOJA) {
  $('#nota-loja').textContent = 'O app já está na App Store.';
  $('#via-loja').textContent = 'O app está na App Store, no iPhone, no iPad e no Apple Watch.';
  $('#loja').textContent = $('#loja2').textContent = 'Baixar na App Store';
}

/* ---------- escolha única com a barra que desliza ---------- */
function escolha(el, valor, aoMudar) {
  const barra = $('i', el), botoes = $$('button', el);
  const mostrar = v => {
    for (const b of botoes) b.setAttribute('aria-pressed', String(b.dataset.v === String(v) || b.dataset.i === String(v)));
    const b = botoes.find(x => x.getAttribute('aria-pressed') === 'true');
    if (b?.offsetWidth) { barra.style.width = b.offsetWidth + 'px'; barra.style.translate = b.offsetLeft + 'px 0'; }
  };
  new ResizeObserver(() => mostrar(valor)).observe(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    valor = b.dataset.v ?? b.dataset.i;
    mostrar(valor);
    aoMudar?.(valor);
  });
  mostrar(valor);
  return v => { valor = v; mostrar(v); };
}

/* ---------- a cena ---------- */
const tela = $('#cena'), folha = $('#folha');
const cena = palco(tela, { topo: 64, pe: 0 });
const larga = matchMedia('(min-width: 900px)');
const ajustarMargens = () => cena.margens(larga.matches ? 28 : 64, larga.matches ? 0 : Math.min(folha.offsetHeight, 360));
new ResizeObserver(ajustarMargens).observe(folha);
larga.addEventListener('change', ajustarMargens);
ajustarMargens();
tela.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const b = tela.getBoundingClientRect();
  cena.cursor([e.clientX - b.left, e.clientY - b.top]);
});
tela.addEventListener('pointerleave', () => cena.cursor(null));
const marcarCena = escolha($('#troca'), 0, v => ir(+v));
function ir(i, voltar) {
  cena.ir(i);
  marcarCena(i);
  tela.setAttribute('aria-label', acts[i].alt);
  if (voltar) scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
}
for (const b of $$('.cenas3 button')) b.addEventListener('click', () => ir(+b.dataset.i, true));
$('#ver-cenas').addEventListener('click', () => ir(0, true));

/* ---------- temas ---------- */
function temas() {
  const a = ler(), modo = document.documentElement.dataset.mode;
  $('#inks').innerHTML = PALETTES.map(p => {
    const t = tones(p.id, modo);
    return `<button type="button" data-id="${p.id}" aria-pressed="${p.id === a.tema}"><i style="--g:${t.ground};--a:${t.accent};--p:${t.paper}"></i><span>${p.name}</span></button>`;
  }).join('');
}
$('#inks').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  mudou(guardar({ tema: b.dataset.id }));
});
escolha($('#modo'), ler().modo, v => mudou(guardar({ modo: v })));
function mudou(a) {
  aplicar(a);
  readInk();
  temas();
  grafico?.paint();
}
temas();

/* ---------- pedaços de exemplo: tudo gerado aqui, e marcado como exemplo na página ---------- */
let grafico;
const exemplo = async () => {
  const [{ Signal, squarify }, { random }] = await Promise.all([import('./charts.js'), import('./ink.js')]);
  readInk();
  /* carteira: um mês de valores inventados, com uma queda no meio */
  const r = random(41);
  const serie = [];
  let v = 10400;
  for (let i = 0; i < 97; i++) {
    const t = i / 96;
    v += (r() - 0.46) * 150 + (t > 0.45 && t < 0.58 ? -70 : 0) + (t > 0.8 ? 36 : 6);
    serie.push(v);
  }
  const fim = serie[96], ini = serie[0];
  const soma = $('#ex-soma'), delta = $('#ex-delta');
  const dinheiro = x => `<small>R$</small>${fmt(x)}`;
  const mostrar = i => {
    const x = i == null ? fim : serie[i], d = x / ini - 1;
    soma.innerHTML = dinheiro(x);
    delta.innerHTML = `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${fmt(Math.abs(d) * 100, 1)}%</span> <span class="soft">${i == null ? 'em 1 mês' : 'até o dia ' + (1 + Math.round(i / 96 * 29))}</span>`;
  };
  grafico = new Signal($('#ex-grafico'), { onScrub: mostrar });
  grafico.set({ main: serie, base: serie.map(() => ini), labels: x => `R$ ${fmt(x)}` }, false);
  mostrar(null);

  /* mercado */
  const moedas = [
    ['BTC', 'Bitcoin', 55, -1.4, 272775], ['ETH', 'Ethereum', 20, -1.6, 8716], ['SOL', 'Solana', 9, 2.4, 335], ['XRP', 'XRP', 8, -2.1, 4.43],
    ['BNB', 'BNB', 7, -0.9, 2607], ['DOGE', 'Dogecoin', 4, 1.1, 0.27], ['KAS', 'Kaspa', 2.4, 3.2, 0.13]
  ];
  const caixas = squarify(moedas.map(m => ({ id: m[0], size: m[2], ch: m[3] })), 0, 0, 150, 100);
  $('#ex-mapa').innerHTML = caixas.map(c => {
    const wq = (c.w / 150) * 100, hq = (c.h / 100) * 66.7, f = Math.max(3.4, Math.min(wq * 0.34, hq * 0.46, 15));
    return `<div style="left:${(c.x / 1.5).toFixed(2)}%;top:${c.y.toFixed(2)}%;width:${(c.w / 1.5).toFixed(2)}%;height:${c.h.toFixed(2)}%;background:var(--${c.ch >= 0 ? 'up' : 'down'});--f:${f.toFixed(2)}cqw"><b>${c.id}</b>${hq > 9 && wq > 16 ? `<small>${c.ch > 0 ? '+' : '−'}${fmt(Math.abs(c.ch), 1)}%</small>` : ''}</div>`;
  }).join('');
  $('#ex-linhas').innerHTML = moedas.slice(0, 3).map(m => `<li><b>${m[0]}</b><span class="n">${m[1]}</span><span class="r">R$ ${fmt(m[4], m[4] < 10 ? 2 : 0)}<small class="${m[3] >= 0 ? 'up' : 'down'}">${m[3] >= 0 ? '+' : '−'}${fmt(Math.abs(m[3]), 1)}% hoje</small></span></li>`).join('');
};
const alvo = $('.faz');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); exemplo(); } }, { rootMargin: '120px 0px' });
  io.observe(alvo);
} else exemplo();
