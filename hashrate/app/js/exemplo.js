/* Os dados de exemplo: uma carteira inventada, para quem quer ver o app funcionando antes de registrar algo.
   Não vai para o armazenamento, não conta como carteira e a tela sempre diz que é exemplo.
   Só os preços de hoje e os históricos são reais: as quantidades e as datas das compras são inventadas. */
import { armazem } from './armazem.js';
import { app } from './estado.js';

/** Preços de referência em reais, só para dar um custo plausível às compras de exemplo. */
const REF = { BTC: 275000, ETH: 8800, SOL: 335, XRP: 4.4 };
const DIA = 864e5;
export function exemploMovs(agora = Date.now()) {
  const m = (n, d, ativo, qtd, fator, tipo = 'compra') => ({ id: `exemplo-${n}`, t: agora - d * DIA, ativo, tipo, qtd, preco: REF[ativo] * fator });
  return [m(1, 300, 'BTC', 0.12, 0.78), m(2, 240, 'ETH', 1.8, 0.92), m(3, 170, 'SOL', 24, 0.62), m(4, 95, 'BTC', 0.05, 1.04), m(5, 60, 'XRP', 1200, 0.85), m(6, 25, 'ETH', 0.6, 1.08), m(7, 8, 'BTC', 0.00041, 0, 'recebimento')];
}
let cache = null;
/** Os movimentos que as telas devem usar agora: os de exemplo ou os da pessoa. */
export function movsAtuais() {
  if (!app.exemplo) return armazem.dados.movs;
  cache ??= exemploMovs();
  return cache;
}
export function entrarNoExemplo() { cache = null; app.exemplo = true; }
export function sairDoExemplo() { app.exemplo = false; cache = null; }
