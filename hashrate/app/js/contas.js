/* As contas da carteira. Tudo sai da lista de movimentos e dos preços, nada é digitado à parte.
   Movimento: { id, t (ms), ativo, tipo: 'compra' | 'venda' | 'recebimento', qtd, preco (em reais, por unidade) }.
   Preço médio: cada venda tira da posição na proporção do custo médio daquele momento.
   Recebimento (mineração, presente) entra com custo zero e baixa o preço médio.
   Dado ausente nunca vira zero: sem preço, o valor é `null`. */

const EPS = 1e-9;
export const ordem = movs => [...movs].sort((a, b) => a.t - b.t || String(a.id).localeCompare(String(b.id)));
const sinal = m => (m.tipo === 'venda' ? -1 : 1);

/** Quantidade de um ativo no instante t. */
export const qtdEm = (movs, ativo, t = Infinity) => movs.reduce((s, m) => s + (m.ativo === ativo && m.t <= t ? m.qtd * sinal(m) : 0), 0);

/** A carteira nunca pode ficar negativa. Devolve ok, ou o primeiro movimento que estoura. */
export function validar(movs) {
  const por = new Map();
  for (const m of ordem(movs)) {
    const q = (por.get(m.ativo) || 0) + m.qtd * sinal(m);
    if (q < -EPS) return { ok: false, movimento: m, tinha: q - m.qtd * sinal(m) };
    por.set(m.ativo, q);
  }
  return { ok: true };
}

/** Posição de um ativo: quantidade, custo, preço médio e resultado. `preco` é o preço de hoje, ou null se não há. */
export function posicao(movs, ativo, preco = null) {
  let q = 0, custo = 0, realizado = 0, recebido = 0, investido = 0, vendido = 0;
  for (const m of ordem(movs)) {
    if (m.ativo !== ativo) continue;
    if (m.tipo === 'compra') { q += m.qtd; custo += m.qtd * m.preco; investido += m.qtd * m.preco; }
    else if (m.tipo === 'recebimento') { q += m.qtd; recebido += m.qtd; }
    else {
      const medio = q > EPS ? custo / q : 0, tira = Math.min(m.qtd, q);
      realizado += m.qtd * m.preco - medio * tira;
      vendido += m.qtd * m.preco;
      custo -= medio * tira; q -= tira;
    }
  }
  if (q < EPS) { q = 0; custo = 0; }
  const valor = preco == null ? null : q * preco;
  const aberto = valor == null ? null : valor - custo;
  return { ativo, q, custo, medio: q > 0 ? custo / q : null, valor, aberto, realizado, recebido, investido, vendido, total: aberto == null ? null : aberto + realizado, pct: aberto != null && custo > 0 ? (aberto / custo) * 100 : null };
}

/** Todas as posições abertas, da maior para a menor. `precos` é { ATIVO: preçoEmReais }. */
export function carteira(movs, precos) {
  const ativos = [...new Set(movs.map(m => m.ativo))];
  const itens = ativos.map(a => posicao(movs, a, precos[a] ?? null)).filter(p => p.q > 0);
  const semPreco = itens.filter(p => p.valor == null).map(p => p.ativo);
  const completo = semPreco.length === 0;
  const total = completo ? itens.reduce((s, p) => s + p.valor, 0) : null;
  const custo = itens.reduce((s, p) => s + p.custo, 0);
  const ordenado = itens.sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1)).map(p => ({ ...p, fatia: total ? p.valor / total : null }));
  const todas = ativos.map(a => posicao(movs, a, precos[a] ?? null));
  const realizado = todas.reduce((s, p) => s + p.realizado, 0);
  return { itens: ordenado, total, custo, semPreco, completo, aberto: completo ? total - custo : null, realizado };
}

/** Preço de uma série [[t, preço], ...] em t, por reta entre os dois pontos vizinhos. Fora da série, null. */
export function precoEm(serie, t, folga = 0) {
  if (!serie?.length) return null;
  const n = serie.length;
  if (t < serie[0][0] - folga || t > serie[n - 1][0] + folga) return null;
  if (t <= serie[0][0]) return serie[0][1];
  if (t >= serie[n - 1][0]) return serie[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (serie[mid][0] <= t) lo = mid; else hi = mid; }
  const [t0, p0] = serie[lo], [t1, p1] = serie[hi];
  return p0 + ((p1 - p0) * (t - t0)) / (t1 - t0 || 1);
}

/**
 * Valor da carteira (ou de um só ativo) ao longo do tempo.
 * `series` é { ATIVO: [[t, preço], ...] }. Devolve main (valor), base (o que a pessoa colocou) e marcas das compras.
 * `lacunas` lista os ativos que tinham quantidade e não tinham preço: nesse caso `main` fica null, nunca um total parcial.
 */
export function historico(movs, series, de, ate, n = 97, so = null) {
  const meus = movs.filter(m => !so || m.ativo === so);
  const primeiro = meus.length ? Math.min(...meus.map(m => m.t)) : de;
  const inicio = Math.max(de, primeiro);
  const ativos = [...new Set(meus.map(m => m.ativo))];
  const tempos = Array.from({ length: n }, (_, i) => inicio + ((ate - inicio) * i) / (n - 1));
  const lacunas = new Set();
  const folga = Math.max(3600e3 * 3, (ate - inicio) / 40);
  const valorEm = t => {
    let v = 0;
    for (const a of ativos) {
      const q = qtdEm(meus, a, t);
      if (q <= EPS) continue;
      const p = precoEm(series[a], t, folga);
      if (p == null) { lacunas.add(a); return null; }
      v += q * p;
    }
    return v;
  };
  const main = tempos.map(valorEm);
  const v0 = main[0];
  const base = [], marcas = [];
  let colocado = 0;
  tempos.forEach((t, i) => {
    const anterior = i ? tempos[i - 1] : inicio;
    for (const m of meus) if (m.t > anterior && m.t <= t && m.tipo !== 'recebimento') {
      colocado += m.qtd * m.preco * sinal(m);
      if (m.tipo === 'compra' && i > 0) marcas.push({ i, m });
    }
    base.push(v0 == null ? null : v0 + colocado);
  });
  const completo = main.every(v => v != null);
  return { tempos, main: completo ? main : null, base: completo ? base : null, marcas, lacunas: [...lacunas], inicio, parcial: inicio > de };
}

/* ---------- máquinas ---------- */
export const kwhDia = (watts, horas = 24) => (watts * horas) / 1000;
/** Conta de luz por dia, em reais, com a tarifa em R$ por kWh. */
export const luzDia = (watts, tarifa, horas = 24) => kwhDia(watts, horas) * tarifa;
/** Lucro por dia. Sem ganho informado não há lucro a mostrar: null. */
export const lucroDia = (m, tarifa) => (m.ganhoDia == null || !m.ligada ? null : m.ganhoDia - luzDia(m.watts, tarifa, m.horas ?? 24));
export function frota(maquinas, tarifa) {
  const ligadas = maquinas.filter(m => m.ligada);
  const luz = ligadas.reduce((s, m) => s + luzDia(m.watts, tarifa, m.horas ?? 24), 0);
  const informadas = ligadas.filter(m => m.ganhoDia != null);
  const ganho = informadas.reduce((s, m) => s + m.ganhoDia, 0);
  return { ligadas: ligadas.length, todas: maquinas.length, luz, ganho, semGanho: ligadas.length - informadas.length, lucro: informadas.length ? ganho - informadas.reduce((s, m) => s + luzDia(m.watts, tarifa, m.horas ?? 24), 0) : null, emPerda: informadas.filter(m => m.ganhoDia < luzDia(m.watts, tarifa, m.horas ?? 24)).length };
}

/** Juros compostos: capital, taxa ao ano em %, anos. */
export const juros = (capital, taxa, anos) => capital * (1 + taxa / 100) ** anos;
