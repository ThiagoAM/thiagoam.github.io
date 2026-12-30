/* Mercado: mapa de áreas com a variação de cada moeda, lista com preços reais e as manchetes da edição. */
import { app, leitura, atualizarMercado, situacaoPrecos } from '../estado.js';
import { moedas } from '../catalogo.js';
import { pct, idade } from '../formato.js';
import { esc, escolha, $ } from '../ui.js';
import { linhaAtivo, pintarMinigraficos, titulo } from '../componentes.js';
import { squarify } from '../../../js/charts.js';
import { nomes } from '../precos.js';
import { mix, melhorTinta, contrast } from '../../../js/tema.js';
import { ink } from '../../../js/ink.js';

let periodo = '1D', filtro = '';
const CAMPO = { '1D': 'v24', '7D': 'v7', '1M': 'v30', '1A': 'v1a' };
const DEGRAU = { '1D': 0.5, '7D': 1.1, '1M': 1.9, '1A': 4.7 };
const ESTAVEIS = new Set(['USDT', 'USDC']);
/** A cor da área e a da letra: se o contraste não chega a 4,5, a mistura anda um pouco até chegar. */
function areaDe(cor, h) {
  for (const d of [0, -0.03, 0.03, -0.06, 0.06, -0.09, 0.09, -0.12, 0.12]) {
    const f = mix(ink.dim2, cor, Math.min(1, Math.max(0.1, h + d))), t = melhorTinta(f, ink.paper, ink.ground);
    if (contrast(t, f) >= 4.5) return [f, t];
  }
  const f = mix(ink.dim2, cor, h);
  return [f, melhorTinta(f, ink.paper, ink.ground)];
}
const medidas = new Map();
/** Maior tamanho de fonte (em px) em que o texto cabe na largura e na altura, na fonte dos números. */
function caber(texto, larg, alt) {
  let r = medidas.get(texto);
  if (!r) { const c = document.createElement('canvas').getContext('2d'); c.font = '900 100px "Big Shoulders", Impact, sans-serif'; r = c.measureText(texto).width / 100; medidas.set(texto, r); }
  return Math.max(12, Math.min(104, larg / r, alt / 0.92));
}

export function mercado(raiz) {
  let vivo = true, ro = null;
  raiz.innerHTML = `${titulo('Mercado')}<div id="msg-mercado"></div>
    <div class="grade-mercado"><div class="col-mural"><div class="barra-mercado"><div id="m-per"></div></div>
    <div class="mural" id="mural" role="group" aria-label="Variação das principais moedas"></div></div>
    <div class="col-lista"><div class="bloco"><h2>Preços</h2><label class="sr" for="busca">Buscar moeda</label><input id="busca" class="busca" type="search" placeholder="Buscar moeda" autocomplete="off" value="${esc(filtro)}"><div class="linhas" id="lista"></div></div></div></div>
    <p class="fonte" id="fonte"></p>
    <div class="bloco" id="bloco-manchetes" hidden><h2>Manchetes</h2><div id="manchetes"></div></div>
    <p class="fonte">Ações, ETFs e empresas de IA ficam no app: as fontes de preço delas não deixam o navegador ler direto, e esta versão só usa serviços que deixam.</p>`;
  escolha($('#m-per', raiz), Object.keys(CAMPO).map(p => [p, p]), periodo, p => { periodo = p; desenhar(); }, 'Período da variação');
  $('#busca', raiz).addEventListener('input', e => { filtro = e.target.value; lista(); });

  const comDados = () => moedas.filter(m => leitura(m.id));
  const mural = () => {
    const el = $('#mural', raiz);
    const l = comDados().filter(m => leitura(m.id).cap && !ESTAVEIS.has(m.id)).sort((a, b) => leitura(b.id).cap - leitura(a.id).cap).slice(0, 12);
    const w = el.clientWidth, h = el.clientHeight;
    if (!l.length || !w) { el.innerHTML = ''; return; }
    const campo = CAMPO[periodo];
    const itens = l.filter(m => leitura(m.id)[campo] != null || true);
    const tiles = squarify(itens.map(m => ({ m, size: leitura(m.id).cap ** 0.36 })), 0, 0, w + 3, h + 3);
    el.innerHTML = tiles.map(t => {
      const v = leitura(t.m.id)[campo], sem = v == null;
      const heat = sem ? 0 : Math.abs(v) < DEGRAU[periodo] ? 26 : Math.abs(v) < DEGRAU[periodo] * 3 ? 62 : 100;
      const [fundo, tinta] = sem ? [ink.dim2, ink.paper] : areaDe(v >= 0 ? ink.up : ink.down, heat / 100);
      const tam = Math.min(104, caber(t.m.id, t.w - 20, t.h > 60 ? t.h - 38 : t.h - 14));
      const mostra = t.h > 60 && !sem && t.w > 64;
      return `<a href="#/ativo/${esc(t.m.id)}" aria-label="${esc(t.m.nome)}, ${sem ? 'sem variação' : esc(pct(v))}" style="width:${t.w - 3}px;height:${t.h - 3}px;transform:translate(${t.x}px,${t.y}px);--f:${tam}px;--c:${Math.min(18, t.w * 0.16)}px;--fill:${fundo};--ink:${tinta}"><b>${esc(t.m.id)}</b><small>${mostra ? esc(pct(v)) : ''}</small></a>`;
    }).join('');
  };
  const lista = () => {
    const q = filtro.trim().toLowerCase();
    const todas = comDados().sort((a, b) => (leitura(b.id).cap ?? 0) - (leitura(a.id).cap ?? 0));
    const l = q ? todas.filter(m => m.id.toLowerCase().includes(q) || m.nome.toLowerCase().includes(q) || m.apelidos.some(a => a.includes(q))) : todas;
    $('#lista', raiz).innerHTML = l.map(m => linhaAtivo(m.id, { mini: true, com: CAMPO[periodo] })).join('') || `<p class="vazio">${q ? 'Nenhuma moeda com esse nome.' : app.buscando ? 'Buscando preços…' : ''}</p>`;
    pintarMinigraficos(raiz);
  };
  const estado = () => {
    const s = situacaoPrecos(), m = app.mercado;
    const msg = $('#msg-mercado', raiz);
    $('.grade-mercado', raiz).hidden = !m;
    if (!m) { msg.innerHTML = app.buscando ? '<p class="vazio">Buscando preços…</p>' : `<p class="vazio">Não consegui buscar os preços agora. <button type="button" class="texto-link" id="de-novo">Tentar de novo</button></p>`; $('#de-novo', raiz) && ($('#de-novo', raiz).onclick = () => atualizarMercado(true)); $('#fonte', raiz).textContent = ''; return; }
    msg.innerHTML = '';
    $('#fonte', raiz).innerHTML = `Preços da ${esc(nomes[m.fonte] || m.fonte)}, ${esc(s.idade === 'agora' ? 'agora' : s.idade)}${m.fonte === 'coinpaprika' ? '. A CoinGecko não respondeu, então não há mini gráficos' : ''}. A variação de 1 ano vem do mesmo serviço. <button type="button" class="texto-link" id="atualizar">Atualizar</button>`;
    $('#atualizar', raiz).onclick = () => atualizarMercado(true);
  };
  const manchetes = () => {
    const l = (app.edicao?.manchetes || []).filter(m => m.tema === 'mercado' || m.sobre?.length);
    $('#bloco-manchetes', raiz).hidden = !l.length;
    $('#manchetes', raiz).innerHTML = l.map(m => `<a class="manchete" href="${esc(m.url || '#')}" ${m.url ? 'target="_blank" rel="noopener noreferrer"' : ''}><b>${esc(m.titulo)}</b><small>${esc(m.fonte)}${m.quando ? ', ' + esc(idade(m.quando)) : ''}</small></a>`).join('');
  };
  const desenhar = () => { estado(); mural(); lista(); manchetes(); };
  document.fonts?.load('900 40px "Big Shoulders"').then(() => vivo && mural());
  ro = new ResizeObserver(() => vivo && mural());
  ro.observe($('#mural', raiz));
  desenhar();
  return {
    atualizar(ev) { if (ev === 'precos' || ev === 'moeda') { estado(); mural(); lista(); } else if (ev === 'edicao') manchetes(); else if (ev === 'tema') { mural(); lista(); } },
    fechar() { vivo = false; ro?.disconnect(); }
  };
}
