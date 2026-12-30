/* O formato dos dados da pessoa e a conferência de um arquivo importado. Sem acesso à página: serve também para os testes.
   Nada entra na carteira sem passar por aqui, nem o que veio do próprio armazenamento do navegador. */
import { moeda } from './catalogo.js';
import { validar } from './contas.js';

export const VERSAO = 1;
export const FORMATO = 'hashrate-web';
const LIMITES = { movs: 5000, alertas: 200, guardados: 100, maquinas: 200 };
const TIPOS = ['compra', 'venda', 'recebimento'];

export const vazio = () => ({ movs: [], alertas: [], guardados: [], maquinas: [], tarifa: 0.9 });

const finito = v => typeof v === 'number' && Number.isFinite(v);
const texto = (v, max = 80) => typeof v === 'string' && v.length <= max;
const id = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);

function erro(msg) { return { ok: false, erro: msg }; }

/** Confere um objeto de dados. Devolve { ok: true, dados } já limpo, ou { ok: false, erro }. Não corrige em silêncio. */
export function conferir(entrada) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return erro('O arquivo não tem o formato do Hashrate.');
  const d = vazio();
  const lista = (nome, pad = []) => { const l = entrada[nome] ?? pad; if (!Array.isArray(l)) throw new Error(`“${nome}” não é uma lista.`); if (l.length > LIMITES[nome]) throw new Error(`Há itens demais em “${nome}”.`); return l; };
  try {
    const ids = new Set();
    for (const m of lista('movs')) {
      if (!m || typeof m !== 'object') throw new Error('Um movimento está vazio.');
      if (!id(m.id) || ids.has(m.id)) throw new Error('Há movimentos repetidos ou sem identificação.');
      ids.add(m.id);
      if (!moeda(m.ativo)) throw new Error(`A moeda “${String(m.ativo).slice(0, 12)}” não é conhecida pela versão web.`);
      if (!TIPOS.includes(m.tipo)) throw new Error('Um movimento tem um tipo que não existe.');
      if (!finito(m.qtd) || m.qtd <= 0 || m.qtd > 1e15) throw new Error('Um movimento tem quantidade inválida.');
      if (!finito(m.preco) || m.preco < 0 || m.preco > 1e15) throw new Error('Um movimento tem preço inválido.');
      if (m.tipo !== 'recebimento' && !(m.preco > 0)) throw new Error('Compra e venda precisam de preço.');
      if (!finito(m.t) || m.t < Date.UTC(2009, 0, 1) || m.t > Date.now() + 864e5) throw new Error('Um movimento tem data inválida.');
      const novo = { id: m.id, t: Math.round(m.t), ativo: m.ativo, tipo: m.tipo, qtd: m.qtd, preco: m.preco };
      if (m.entrada && typeof m.entrada === 'object' && ['BRL', 'USD'].includes(m.entrada.moeda) && finito(m.entrada.preco) && finito(m.entrada.cambio)) novo.entrada = { moeda: m.entrada.moeda, preco: m.entrada.preco, cambio: m.entrada.cambio };
      if (m.nota !== undefined) { if (!texto(m.nota, 140)) throw new Error('Uma nota é longa demais.'); novo.nota = m.nota; }
      d.movs.push(novo);
    }
    const v = validar(d.movs);
    if (!v.ok) throw new Error(`Uma venda de ${v.movimento.ativo} passa do que havia na carteira naquele dia.`);
    for (const a of lista('alertas')) {
      if (!a || !id(a.id) || !moeda(a.ativo) || !finito(a.alvo) || a.alvo <= 0 || !['cima', 'baixo'].includes(a.dir) || !finito(a.de) || !finito(a.criado)) throw new Error('Um alerta está incompleto.');
      d.alertas.push({ id: a.id, ativo: a.ativo, alvo: a.alvo, dir: a.dir, de: a.de, criado: a.criado, disparado: finito(a.disparado) ? a.disparado : null });
    }
    for (const g of lista('guardados')) { if (!moeda(g)) throw new Error('Um guardado não é uma moeda conhecida.'); if (!d.guardados.includes(g)) d.guardados.push(g); }
    for (const m of lista('maquinas')) {
      if (!m || !id(m.id) || !texto(m.nome, 60) || !m.nome.trim() || !texto(m.modelo ?? '', 80) || !finito(m.watts) || m.watts <= 0 || m.watts > 1e6) throw new Error('Uma máquina está incompleta.');
      if (m.ganhoDia != null && (!finito(m.ganhoDia) || m.ganhoDia < 0)) throw new Error('Uma máquina tem ganho inválido.');
      const h = m.horas == null ? 24 : m.horas;
      if (!finito(h) || h <= 0 || h > 24) throw new Error('Uma máquina tem horas inválidas.');
      d.maquinas.push({ id: m.id, nome: m.nome.trim(), modelo: m.modelo ?? '', watts: m.watts, ganhoDia: m.ganhoDia ?? null, horas: h, ligada: m.ligada !== false });
    }
    if (entrada.tarifa !== undefined) { if (!finito(entrada.tarifa) || entrada.tarifa < 0 || entrada.tarifa > 20) throw new Error('A tarifa de luz é inválida.'); d.tarifa = entrada.tarifa; }
  } catch (e) { return erro(e.message); }
  return { ok: true, dados: d };
}

/** O arquivo de exportação: dados mais um cabeçalho. */
export function empacotar(dados, agora = Date.now()) {
  return JSON.stringify({ formato: FORMATO, versao: VERSAO, exportadoEm: new Date(agora).toISOString(), dados }, null, 1);
}
/** Lê o texto de um arquivo importado. */
export function desempacotar(textoArquivo) {
  if (typeof textoArquivo !== 'string' || textoArquivo.length > 8e6) return erro('O arquivo é grande demais ou não é um texto.');
  let j;
  try { j = JSON.parse(textoArquivo); } catch { return erro('O arquivo não é um JSON válido.'); }
  if (!j || j.formato !== FORMATO) return erro('Este arquivo não foi feito pelo Hashrate web.');
  if (!Number.isInteger(j.versao) || j.versao > VERSAO) return erro('Este arquivo é de uma versão mais nova do Hashrate web. Atualize a página e tente de novo.');
  return conferir(j.dados);
}
export const resumo = d => ({ movs: d.movs.length, ativos: new Set(d.movs.map(m => m.ativo)).size, alertas: d.alertas.length, guardados: d.guardados.length, maquinas: d.maquinas.length });
