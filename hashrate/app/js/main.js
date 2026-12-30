/* Ponto de entrada do app web: monta o menu, liga as rotas (pelo # da página, então recarregar funciona em qualquer tela)
   e carrega cada tela só quando alguém vai a ela. */
import { iniciar, ouvir, app, situacaoPrecos, atualizarMercado } from './estado.js';
import { armazem } from './armazem.js';
import { letreiro } from '../../js/marca.js';
import { icone, $, $$, esc, aviso } from './ui.js';
import { abrirRegistrar } from './telas/registrar.js';
import { dinheiro } from './formato.js';
import { definirAparelhos } from './telas/registrar.js';

const PRINCIPAL = [['carteira', 'Carteira', icone.carteira], ['mercado', 'Mercado', icone.mercado], ['maquinas', 'Máquinas', icone.maquinas], ['futuro', 'Futuro', icone.futuro]];
const MAIS = [['atividade', 'Atividade'], ['alertas', 'Alertas'], ['guardados', 'Guardados'], ['app', 'O app'], ['ajustes', 'Ajustes']];
const TELAS = {
  carteira: () => import('./telas/carteira.js').then(m => m.carteira),
  mercado: () => import('./telas/mercado.js').then(m => m.mercado),
  ativo: () => import('./telas/ativo.js').then(m => m.ativo),
  maquinas: () => import('./telas/maquinas.js').then(m => m.maquinas),
  futuro: () => import('./telas/futuro.js').then(m => m.futuro),
  historia: () => import('./telas/futuro.js').then(m => m.historia),
  atividade: () => import('./telas/listas.js').then(m => m.atividade),
  alertas: () => import('./telas/listas.js').then(m => m.alertas),
  guardados: () => import('./telas/listas.js').then(m => m.guardados),
  app: () => import('./telas/sobre.js').then(m => m.sobre),
  ajustes: () => import('./telas/ajustes.js').then(m => m.ajustes)
};
const TITULOS = { carteira: 'Carteira', mercado: 'Mercado', ativo: 'Moeda', maquinas: 'Máquinas', futuro: 'Futuro', historia: 'Futuro', atividade: 'Atividade', alertas: 'Alertas', guardados: 'Guardados', app: 'O app', ajustes: 'Ajustes' };
const ABA_DE = { ativo: null, historia: 'futuro' };

let atual = null, seq = 0;
const largo = matchMedia('(min-width: 860px)');

function lerRota() {
  const [nome, ...resto] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return { nome: TELAS[nome] ? nome : 'carteira', args: TELAS[nome] ? resto : [] };
}

function montarMenu() {
  $('#marca').innerHTML = letreiro(168);
  $('#topo-letreiro').innerHTML = letreiro(112);
  $('#nav-principal').innerHTML = PRINCIPAL.map(([id, nome, ic]) => `<a href="#/${id}" data-rota="${id}">${ic}<span>${nome}</span></a>`).join('');
  $('#nav-mais').innerHTML = MAIS.map(([id, nome]) => `<a href="#/${id}" data-rota="${id}"><span>${nome}</span>${id === 'alertas' ? '<em id="n-alertas" hidden></em>' : ''}</a>`).join('');
  $('#barra').innerHTML = PRINCIPAL.map(([id, nome, ic]) => `<a class="aba-barra" href="#/${id}" data-rota="${id}">${ic}<span>${nome}</span></a>`).join('') + '<button type="button" class="novo" id="registrar-barra" aria-label="Registrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>';
  $('#registrar-barra').onclick = () => abrirRegistrar();
  $('#registrar-lateral').onclick = () => { fecharMenu(); abrirRegistrar(); };
}
function marcarAtual(nome) {
  const aba = nome in ABA_DE ? ABA_DE[nome] : nome;
  for (const a of $$('[data-rota]')) { if (a.dataset.rota === aba) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
}

/* ---------- menu lateral no celular ---------- */
function ajustarMenu() {
  const lateral = $('#lateral');
  const fechado = !largo.matches && !lateral.classList.contains('aberto');
  lateral.inert = fechado;
  lateral.toggleAttribute('aria-hidden', fechado);
  $('#abrir-menu').setAttribute('aria-expanded', String(!fechado || largo.matches));
}
function abrirMenu() { $('#lateral').classList.add('aberto'); $('#veu').hidden = false; ajustarMenu(); $('#nav-principal a').focus(); }
function fecharMenu() { const t = $('#lateral').classList.contains('aberto'); $('#lateral').classList.remove('aberto'); $('#veu').hidden = true; ajustarMenu(); if (t) $('#abrir-menu').focus(); }

/* ---------- faixa de estado dos preços ---------- */
function faixaPrecos() {
  const s = situacaoPrecos();
  const b = $('#estado-precos');
  b.hidden = s.tom === 'ok';
  b.className = 'faixa-estado ' + s.tom;
  b.textContent = s.tom === 'busca' ? 'Buscando preços…' : s.texto;
  b.title = 'Tocar para tentar de novo';
  $('#lateral-nota').innerHTML = `${esc(s.texto)}<br><button type="button" class="texto-link" id="atualizar-agora">Atualizar</button>`;
  $('#atualizar-agora').onclick = () => atualizarMercado(true);
  const n = armazem.dados.alertas.filter(a => !a.disparado).length;
  const e = $('#n-alertas');
  if (e) { e.hidden = !n; e.textContent = n; e.setAttribute('aria-label', `${n} ativos`); }
}

/* ---------- rotas ---------- */
async function abrir() {
  const { nome, args } = lerRota();
  const meu = ++seq;
  atual?.fechar?.();
  atual = null;
  marcarAtual(nome);
  document.body.dataset.tela = nome;
  const raiz = document.createElement('div');
  raiz.className = 'tela tela-' + nome;
  const palco = $('#conteudo');
  palco.replaceChildren(raiz);
  palco.scrollTop = 0; scrollTo(0, 0);
  $('#topo-titulo').textContent = TITULOS[nome];
  $('#topo-letreiro').hidden = nome === 'futuro';
  document.title = `${TITULOS[nome]} · Hashrate`;
  fecharMenu();
  try {
    const montar = await TELAS[nome]();
    if (meu !== seq) return;
    atual = montar(raiz, ...args) || null;
  } catch (e) {
    console.error(e);
    raiz.innerHTML = '<p class="vazio">Esta tela não abriu. Recarregue a página. Seus dados continuam guardados.</p>';
  }
  if (!document.activeElement || document.activeElement === document.body) palco.focus({ preventScroll: true });
}

function disparos() {
  const ultimo = app.disparos.at(-1);
  if (!ultimo) return;
  aviso(`Alerta: ${ultimo.ativo} chegou a ${dinheiro(ultimo.preco)}`);
  document.title = `● Alerta ${ultimo.ativo} · Hashrate`;
  faixaPrecos();
}

async function principal() {
  montarMenu();
  $('#abrir-menu').onclick = abrirMenu;
  $('#veu').onclick = fecharMenu;
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('#lateral').classList.contains('aberto')) fecharMenu(); });
  largo.addEventListener('change', () => { if (largo.matches) { $('#lateral').classList.remove('aberto'); $('#veu').hidden = true; } ajustarMenu(); });
  ajustarMenu();
  $('#estado-precos').onclick = () => atualizarMercado(true);
  addEventListener('hashchange', abrir);
  for (const ev of ['dados', 'precos', 'moeda', 'oculto', 'tema', 'edicao']) ouvir(ev, () => { faixaPrecos(); atual?.atualizar?.(ev); });
  ouvir('disparo', disparos);
  ouvir('edicao', () => { definirAparelhos(app.edicao?.maquinas || []); if (['futuro', 'historia'].includes(lerRota().nome) && !atual?.sem) abrir(); });
  await iniciar();
  faixaPrecos();
  await abrir();
  if (armazem.situacao === 'vazio-sem-gravar') aviso('Este navegador não deixa guardar dados. O que você registrar vale só até fechar a aba. Exporte antes de sair.');
  if (armazem.situacao === 'corrompido') aviso('Os dados guardados estavam ilegíveis e foram postos de lado. A carteira começa vazia.');
  setInterval(faixaPrecos, 30e3);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
principal();
