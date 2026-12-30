/* Pedaços de tela usados por mais de uma tela: valores, linhas de ativo, mini gráfico e blocos de aviso. */
import { dinheiro, pct, tom, num, simbolo, daBase } from './formato.js';
import { moeda } from './catalogo.js';
import { esc } from './ui.js';
import { leitura, preco } from './estado.js';
import { ink, fit, toPath } from '../../js/ink.js';

/** Um valor em dinheiro que some quando "esconder valores" está ligado. Recebe reais. */
export const din = (brl, d) => `<span class="money">${esc(dinheiro(brl, d))}</span>`;
/** O número grande das telas: símbolo pequeno e valor em Big Shoulders. */
export const manchete = brl => (brl == null ? '<span class="ausente">sem preço agora</span>' : `<span class="money"><small>${brl < 0 ? '−' : ''}${simbolo()}</small>${num(Math.abs(daBase(brl)), Math.abs(daBase(brl)) >= 1000 ? 0 : 2)}</span>`);
export const variacao = v => `<span class="${tom(v)}">${esc(pct(v))}</span>`;
export const titulo = (t, extra = '') => `<div class="titulo"><h1 class="big">${esc(t)}</h1>${extra}</div>`;

/** O mini gráfico de 7 dias: uma massa da cor da alta ou da queda. Sem série, não desenha nada. */
export function minigrafico(canvas, serie) {
  const f = fit(canvas);
  if (!f) return;
  const { c, w, h } = f;
  c.clearRect(0, 0, w, h);
  if (!serie || serie.length < 3) return;
  const lo = Math.min(...serie), hi = Math.max(...serie), span = hi - lo || 1;
  const pts = serie.map((v, i) => [(i / (serie.length - 1)) * w, h - 3 - ((v - lo) / span) * (h - 8)]);
  const sobe = serie.at(-1) >= serie[0];
  c.fillStyle = sobe ? ink.up : ink.down;
  c.fill(toPath([[...pts, [w, h], [0, h]]]));
}
export function pintarMinigraficos(raiz) {
  for (const cv of raiz.querySelectorAll('canvas[data-mini]')) minigrafico(cv, leitura(cv.dataset.mini)?.mini);
}

/** Linha de uma moeda, como link. `extra` entra sob o nome. */
export function linhaAtivo(id, { sub = '', direita = '', com = 'v24', mini = false } = {}) {
  const m = moeda(id);
  const l = leitura(id);
  const v = l?.[com] ?? null;
  return `<a class="linha${mini ? ' com-mini' : ''}" href="#/ativo/${esc(id)}"><b>${esc(id)}</b><span class="nome">${esc(m?.nome ?? id)}${sub ? `<small>${sub}</small>` : ''}</span>${mini ? `<canvas data-mini="${esc(id)}" aria-hidden="true"></canvas>` : ''}<span class="dir">${direita || din(preco(id))}<small>${variacao(v)}</small></span></a>`;
}
export const periodoTexto = { '1D': 'em 24 h', '7D': 'em 7 dias', '1M': 'em 1 mês', '3M': 'em 3 meses', '1A': 'em 1 ano' };

export const vazioMsg = (t, extra = '') => `<p class="vazio">${esc(t)}</p>${extra}`;
export { num };
