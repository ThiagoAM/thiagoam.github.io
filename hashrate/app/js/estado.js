/* O estado que as telas dividem: ajustes, preços, câmbio e a edição pública. Cada mudança avisa quem estiver ouvindo. */
import { ler as lerAjustes, guardar as guardarAjustes, aplicar } from '../../js/ajustes.js';
import { readInk } from '../../js/ink.js';
import * as precos from './precos.js';
import * as edicao from './edicao.js';
import { armazem, carregar as carregarDados, aoMudar, marcarDisparado } from './armazem.js';
import { definirMoeda } from './formato.js';
import { moeda } from './catalogo.js';

export const app = { ajustes: lerAjustes(), mercado: null, cambio: null, edicao: null, buscando: false, disparos: [], exemplo: false };
const ouvintes = new Map();
export const ouvir = (ev, fn) => { if (!ouvintes.has(ev)) ouvintes.set(ev, new Set()); ouvintes.get(ev).add(fn); return () => ouvintes.get(ev).delete(fn); };
export const emitir = ev => ouvintes.get(ev)?.forEach(f => { try { f(); } catch (e) { console.error(e); } });

/** Preço de uma moeda em reais, ou null se não há. Nunca devolve zero no lugar de "sem dado". */
export const preco = id => app.mercado?.dados?.[id]?.preco ?? null;
export const leitura = id => app.mercado?.dados?.[id] ?? null;
export const brlPorUsd = () => app.cambio?.dados?.brlPorUsd ?? null;
export const mapaDePrecos = () => Object.fromEntries(Object.entries(app.mercado?.dados || {}).map(([k, v]) => [k, v.preco]));

export function pintarTema() {
  aplicar(app.ajustes);
  document.documentElement.classList.toggle('oculto', !!app.ajustes.oculto);
  readInk();
  emitir('tema');
}
export function ajustar(parte) {
  app.ajustes = guardarAjustes(parte);
  if ('tema' in parte || 'modo' in parte) pintarTema();
  if ('moeda' in parte) { definirMoeda(app.ajustes.moeda, brlPorUsd()); emitir('moeda'); }
  if ('oculto' in parte) { document.documentElement.classList.toggle('oculto', !!app.ajustes.oculto); emitir('oculto'); }
}

/** Descreve o estado dos preços para a faixa do alto: tom, texto curto e a idade, quando já está velho. */
export function situacaoPrecos(agora = Date.now()) {
  const m = app.mercado;
  if (!m) return { tom: app.buscando ? 'busca' : 'sem', texto: app.buscando ? 'Buscando preços' : 'Sem preços', velho: true };
  const min = (agora - m.em) / 60000;
  const pausa = Math.max(...['coingecko', 'coinpaprika'].map(s => precos.saude.pausadoAte(s)));
  const limite = pausa > agora;
  const idade = min < 1 ? 'agora' : min < 60 ? `há ${Math.round(min)} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} dias`;
  if (m.velho || min > 6) return { tom: limite ? 'limite' : 'velho', texto: limite ? `Limite de consultas. Preços de ${idade}` : `Preços de ${idade}`, velho: true, idade, limite };
  return { tom: 'ok', texto: `Preços ${idade}`, velho: false, idade };
}

let timer = 0;
export async function atualizarMercado(forcar = false) {
  if (app.buscando && !forcar) return;
  app.buscando = true; emitir('precos');
  try {
    const m = await precos.mercado({ forcar });
    app.mercado = m;
    conferirAlertas();
  } catch (e) { app.erroMercado = e; }
  app.buscando = false;
  emitir('precos');
}
export async function atualizarCambio() {
  try { app.cambio = await precos.cambio(); definirMoeda(app.ajustes.moeda, brlPorUsd()); emitir('moeda'); } catch { /* sem câmbio: só reais */ }
}
export async function atualizarEdicao() {
  app.edicao = await edicao.carregar();
  emitir('edicao');
}

/** Alertas só valem com esta página aberta: a checagem roda a cada atualização de preços. */
function conferirAlertas() {
  for (const a of armazem.dados.alertas) {
    if (a.disparado) continue;
    const p = preco(a.ativo);
    if (p == null) continue;
    if ((a.dir === 'cima' && p >= a.alvo) || (a.dir === 'baixo' && p <= a.alvo)) {
      marcarDisparado(a.id);
      app.disparos.push({ ...a, preco: p, quando: Date.now() });
      emitir('disparo');
    }
  }
}

export async function iniciar() {
  pintarTema();
  carregarDados();
  aoMudar(() => emitir('dados'));
  const sinal = () => { if (document.visibilityState === 'visible' && (!app.mercado || Date.now() - app.mercado.em > 90e3)) atualizarMercado(); };
  document.addEventListener('visibilitychange', sinal);
  addEventListener('online', () => { atualizarMercado(true); atualizarCambio(); atualizarEdicao(); });
  timer = setInterval(sinal, 30e3);
  precos.saude.aviso(() => emitir('precos'));
  /* o primeiro quadro não espera pela rede: tudo chega depois e a tela se atualiza */
  atualizarCambio();
  atualizarMercado();
  atualizarEdicao();
}
export const moedaNome = id => moeda(id)?.nome ?? id;
