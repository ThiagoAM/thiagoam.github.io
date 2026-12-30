/* Números, dinheiro e datas em português do Brasil. Sem acesso à página: serve também para os testes. */

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Moeda de exibição. `brlPorUsd` é quantos reais valem um dólar; sem ele, só dá para mostrar em reais. */
export const exibicao = { moeda: 'BRL', brlPorUsd: null };
export function definirMoeda(moeda, brlPorUsd) { exibicao.moeda = moeda; if (brlPorUsd > 0) exibicao.brlPorUsd = brlPorUsd; }
/** A moeda que de fato aparece: pede dólar sem câmbio conhecido, aparece em reais. */
export const moedaVigente = () => (exibicao.moeda === 'USD' && exibicao.brlPorUsd ? 'USD' : 'BRL');
export const simbolo = () => (moedaVigente() === 'USD' ? 'US$' : 'R$');
export const daBase = brl => (moedaVigente() === 'USD' ? brl / exibicao.brlPorUsd : brl);
export const paraBase = v => (moedaVigente() === 'USD' ? v * exibicao.brlPorUsd : v);

export const casas = v => { const a = Math.abs(v); return a >= 1000 ? 0 : a >= 1 || a === 0 ? 2 : a >= 0.1 ? 4 : a >= 0.001 ? 5 : 8; };
export const num = (v, d = casas(v)) => (Object.is(v, -0) ? 0 : v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
/** Valor em reais (base) mostrado na moeda de exibição. Dado ausente vira travessão, nunca zero. */
export const dinheiro = (brl, d) => (brl == null || !Number.isFinite(brl) ? '—' : `${daBase(brl) < 0 ? '−' : ''}${simbolo()} ${num(Math.abs(daBase(brl)), d)}`);
export const quantidade = v => (v == null || !Number.isFinite(v) ? '—' : (+v.toPrecision(6)).toLocaleString('pt-BR', { maximumFractionDigits: 8 }));
export const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), Math.abs(v) >= 100 ? 0 : d)}%`);
export const ganho = brl => (brl == null || !Number.isFinite(brl) ? '—' : `${brl < 0 ? '−' : '+'}${simbolo()} ${num(Math.abs(daBase(brl)))}`);
export const tom = v => (v > 0 ? 'up' : v < 0 ? 'down' : 'soft');

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function data(t, { hora = false, ano = true } = {}) {
  const d = new Date(t);
  const base = `${d.getDate()} ${MESES[d.getMonth()]}${ano ? ' ' + d.getFullYear() : ''}`;
  return hora ? `${base}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : base;
}
/** "há 5 min", "há 3 h", "ontem", "há 12 dias". */
export function idade(t, agora = Date.now()) {
  const m = Math.max(0, (agora - t) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${Math.round(m)} min`;
  if (m < 60 * 24) return `há ${Math.round(m / 60)} h`;
  if (m < 60 * 48) return 'ontem';
  return `há ${Math.round(m / 1440)} dias`;
}
/** Entrada digitada por gente: "0,05", "1.000,50", "270 mil", "1,2 mi". Devolve NaN se não for número. */
export function lerNumero(texto) {
  const t = String(texto ?? '').toLowerCase().replace(/r\$|us\$|\s/g, '').replace(/milh(ão|ao|ões|oes)$/, 'mi');
  const m = t.match(/^(\d[\d.,]*)(mil|k|mi|m)?$/);
  if (!m) return NaN;
  let n = m[1].replace(/[.,]$/, '');
  if (n.includes(',')) n = n.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, '');
  return parseFloat(n) * ({ mil: 1e3, k: 1e3, mi: 1e6, m: 1e6 }[m[2]] || 1);
}
