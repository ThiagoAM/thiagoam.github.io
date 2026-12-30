/* Preços, históricos e câmbio, direto do navegador e só de serviços que aceitam isso sem chave:
   CoinGecko (principal), CoinPaprika e Coinbase (reservas) e Frankfurter e open.er-api.com (câmbio).
   Regras: um pedido por vez em cada serviço, com intervalo; 429 pausa o serviço pelo tempo que ele mandar;
   a última resposta boa fica guardada e volta marcada como velha; dado ausente fica ausente, nunca zero. */
import { moedas, moeda } from './catalogo.js';
import * as cache from './cache.js';

export const HORAS = { '1D': 24, '7D': 168, '1M': 720, '3M': 2160, '1A': 8760 };
const DIAS = { '1D': 1, '7D': 7, '1M': 30, '3M': 90, '1A': 365 };
/** Quanto tempo uma resposta vale antes de pedir outra, em minutos. */
const VALE = { mercado: 1.5, cambio: 360, '1D': 5, '7D': 15, '1M': 30, '3M': 60, '1A': 180 };
const MIN = 60e3;

const SERVICOS = {
  coingecko: { base: 'https://api.coingecko.com/api/v3', intervalo: 1300 },
  coinpaprika: { base: 'https://api.coinpaprika.com/v1', intervalo: 600 },
  coinbase: { base: 'https://api.exchange.coinbase.com', intervalo: 400 },
  frankfurter: { base: 'https://api.frankfurter.dev/v1', intervalo: 300 },
  eraapi: { base: 'https://open.er-api.com/v6', intervalo: 300 }
};
export const nomes = { coingecko: 'CoinGecko', coinpaprika: 'CoinPaprika', coinbase: 'Coinbase', frankfurter: 'Frankfurter', eraapi: 'open.er-api.com' };

export class ErroPreco extends Error {
  constructor(tipo, msg, extra = {}) { super(msg); this.tipo = tipo; Object.assign(this, extra); }
}

const estado = { pausa: {}, ultimo: {}, fila: {}, voando: new Map(), avisos: new Set() };
/** Quem quiser saber o que está acontecendo com os serviços (limite, fora do ar). */
export const saude = { pausadoAte: servico => estado.pausa[servico] || 0, aviso: fn => { estado.avisos.add(fn); return () => estado.avisos.delete(fn); } };
const avisar = () => estado.avisos.forEach(f => f());

/** Um pedido por vez em cada serviço, com intervalo mínimo entre eles. */
function esperar(servico) {
  const anterior = estado.fila[servico] || Promise.resolve();
  const proximo = anterior.then(async () => {
    const falta = (estado.ultimo[servico] || 0) + SERVICOS[servico].intervalo - Date.now();
    if (falta > 0) await new Promise(r => setTimeout(r, falta));
    estado.ultimo[servico] = Date.now();
  });
  estado.fila[servico] = proximo.catch(() => {});
  return proximo;
}

async function pedir(servico, caminho, { limite = 14000 } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ErroPreco('rede', 'Sem conexão');
  const ate = estado.pausa[servico] || 0;
  if (ate > Date.now()) throw new ErroPreco('limite', `${nomes[servico]} pediu uma pausa`, { ate, servico });
  await esperar(servico);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), limite);
  try {
    /* GET simples, sem cabeçalhos próprios: assim o navegador não faz o pedido de permissão prévio (preflight) */
    const r = await fetch(SERVICOS[servico].base + caminho, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 429) {
      const seg = Number(r.headers.get('retry-after'));
      estado.pausa[servico] = Date.now() + (Number.isFinite(seg) && seg > 0 ? Math.min(seg, 600) * 1000 : 60e3);
      avisar();
      throw new ErroPreco('limite', `${nomes[servico]} pediu uma pausa`, { ate: estado.pausa[servico], servico });
    }
    if (!r.ok) throw new ErroPreco('http', `${nomes[servico]} respondeu ${r.status}`, { servico });
    return await r.json();
  } catch (e) {
    if (e instanceof ErroPreco) throw e;
    /* resposta de erro sem permissão de leitura (o 429 de alguns serviços chega assim) ou queda de rede: dá um respiro ao serviço */
    estado.pausa[servico] = Date.now() + 15e3;
    avisar();
    throw new ErroPreco('rede', `${nomes[servico]} não respondeu`, { servico });
  } finally { clearTimeout(timer); }
}

/** Junta pedidos iguais que chegam ao mesmo tempo. */
function unico(chave, fn) {
  if (!estado.voando.has(chave)) estado.voando.set(chave, fn().finally(() => estado.voando.delete(chave)));
  return estado.voando.get(chave);
}

/**
 * Pede com cache: devolve a cópia fresca, ou busca. Se a busca falha e há cópia antiga, devolve a antiga marcada como `velho`.
 * `forcar` ignora a validade (o botão de atualizar), mas respeita pausas de limite.
 */
async function comCache(chave, valeMin, busca, { forcar = false } = {}) {
  const guardado = await cache.ler(chave);
  const agora = Date.now();
  if (guardado && !forcar && agora - guardado.em < valeMin * MIN) return { ...guardado, velho: false };
  try {
    const novo = await unico(chave, busca);
    const registro = { dados: novo.dados, fonte: novo.fonte, em: Date.now() };
    await cache.gravar(chave, registro);
    return { ...registro, velho: false };
  } catch (e) {
    if (guardado) return { ...guardado, velho: true, erro: e };
    throw e;
  }
}

/* ---------- câmbio ---------- */
export function cambio(opcoes) {
  return comCache('cambio', VALE.cambio, async () => {
    try {
      const j = await pedir('frankfurter', '/latest?base=USD&symbols=BRL');
      if (!(j?.rates?.BRL > 0)) throw new ErroPreco('http', 'Câmbio sem valor');
      return { dados: { brlPorUsd: j.rates.BRL, dia: j.date }, fonte: 'frankfurter' };
    } catch (e) {
      const j = await pedir('eraapi', '/latest/USD');
      if (!(j?.rates?.BRL > 0)) throw e;
      return { dados: { brlPorUsd: j.rates.BRL, dia: new Date((j.time_last_update_unix || 0) * 1000).toISOString().slice(0, 10) }, fonte: 'eraapi' };
    }
  }, opcoes);
}

/* ---------- mercado ---------- */
const numero = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function mercadoGecko() {
  const ids = moedas.map(m => m.gecko).join(',');
  const j = await pedir('coingecko', `/coins/markets?vs_currency=brl&ids=${ids}&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d,30d,1y`);
  if (!Array.isArray(j)) throw new ErroPreco('http', 'Resposta inesperada da CoinGecko');
  const itens = {};
  for (const x of j) {
    const m = moedas.find(c => c.gecko === x.id);
    if (!m || numero(x.current_price) == null) continue;
    const s = x.sparkline_in_7d?.price;
    itens[m.id] = {
      preco: x.current_price, v24: numero(x.price_change_percentage_24h_in_currency), v7: numero(x.price_change_percentage_7d_in_currency), v30: numero(x.price_change_percentage_30d_in_currency), v1a: numero(x.price_change_percentage_1y_in_currency),
      cap: numero(x.market_cap), max24: numero(x.high_24h), min24: numero(x.low_24h), mini: Array.isArray(s) && s.length > 10 ? s.filter(numero) : null,
      em: x.last_updated ? Date.parse(x.last_updated) || null : null
    };
  }
  if (!Object.keys(itens).length) throw new ErroPreco('http', 'CoinGecko sem preços');
  return { dados: itens, fonte: 'coingecko' };
}
async function mercadoPaprika() {
  const j = await pedir('coinpaprika', '/tickers?quotes=BRL&limit=300');
  if (!Array.isArray(j)) throw new ErroPreco('http', 'Resposta inesperada da CoinPaprika');
  const itens = {};
  for (const m of moedas) {
    const x = j.find(t => t.id === m.paprika);
    const q = x?.quotes?.BRL;
    if (!q || numero(q.price) == null) continue;
    itens[m.id] = { preco: q.price, v24: numero(q.percent_change_24h), v7: numero(q.percent_change_7d), v30: numero(q.percent_change_30d), v1a: numero(q.percent_change_1y), cap: numero(q.market_cap), max24: null, min24: null, mini: null, em: x.last_updated ? Date.parse(x.last_updated) || null : null };
  }
  if (!Object.keys(itens).length) throw new ErroPreco('http', 'CoinPaprika sem preços');
  return { dados: itens, fonte: 'coinpaprika' };
}
/** Preços de todas as moedas do catálogo, em reais. Reserva: CoinPaprika. */
export function mercado(opcoes) {
  return comCache('mercado', VALE.mercado, async () => { try { return await mercadoGecko(); } catch (e) { try { return await mercadoPaprika(); } catch { throw e; } } }, opcoes);
}

/* ---------- séries ---------- */
async function serieGecko(m, periodo) {
  const j = await pedir('coingecko', `/coins/${m.gecko}/market_chart?vs_currency=brl&days=${DIAS[periodo]}`);
  const p = j?.prices;
  if (!Array.isArray(p) || p.length < 5) throw new ErroPreco('http', 'Série vazia');
  return { dados: p.filter(([t, v]) => numero(t) != null && numero(v) != null), fonte: 'coingecko' };
}
const GRAO = { '1D': 300, '7D': 3600, '1M': 21600, '3M': 86400, '1A': 86400 };
async function serieCoinbase(m, periodo, brlPorUsd) {
  if (!m.coinbase) throw new ErroPreco('http', 'Sem par na Coinbase');
  if (!(brlPorUsd > 0)) throw new ErroPreco('http', 'Sem câmbio para converter');
  const fim = Date.now(), ini = fim - HORAS[periodo] * 3600e3, g = GRAO[periodo], salto = g * 300 * 1000;
  const faixas = [];
  for (let a = ini; a < fim; a += salto) faixas.push([a, Math.min(fim, a + salto)]);
  const pontos = [];
  for (const [a, b] of faixas) {
    const j = await pedir('coinbase', `/products/${m.id}-USD/candles?granularity=${g}&start=${new Date(a).toISOString()}&end=${new Date(b).toISOString()}`);
    if (!Array.isArray(j)) throw new ErroPreco('http', 'Resposta inesperada da Coinbase');
    for (const v of j) if (numero(v[0]) != null && numero(v[4]) != null) pontos.push([v[0] * 1000, v[4] * brlPorUsd]);
  }
  pontos.sort((x, y) => x[0] - y[0]);
  if (pontos.length < 5) throw new ErroPreco('http', 'Série vazia');
  return { dados: pontos, fonte: 'coinbase' };
}
/** Histórico de uma moeda: [[tempo em ms, preço em reais], ...]. Reserva: Coinbase em dólar, convertida pelo câmbio de hoje. */
export async function serie(id, periodo, opcoes = {}) {
  const m = moeda(id);
  if (!m) throw new ErroPreco('http', 'Moeda desconhecida');
  return comCache(`serie:${id}:${periodo}`, VALE[periodo], async () => {
    try { return await serieGecko(m, periodo); } catch (e) {
      let c = null;
      try { c = opcoes.brlPorUsd ?? (await cambio()).dados.brlPorUsd; } catch { /* sem câmbio não há reserva */ }
      try { return await serieCoinbase(m, periodo, c); } catch { throw e; }
    }
  }, opcoes);
}
