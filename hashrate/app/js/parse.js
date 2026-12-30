/* O campo do +. Regras fixas, sem rede e sem IA: a mesma frase dá sempre a mesma resposta.
   Ele nunca registra nada sozinho. Devolve leituras, da melhor para a pior, e a tela pede a confirmação.
   Perguntas abertas ("qual a previsão do eth para 2027") não viram registro: voltam como { kind: 'pergunta' }. */
import { moedas } from './catalogo.js';
import { lerNumero } from './formato.js';

export const simples = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[?!¿¡]/g, ' ? ').replace(/\s+/g, ' ').trim();

const UNIDADE = '(?:mil|k|mi|milhao|milhoes|m)';
const NUM = `(\\d[\\d.,]*)\\s*(${UNIDADE})?(?![a-z0-9])`;
/** "270 mil", "1.000,50", "0.05", "10k": o texto já vem sem acento e em minúsculas. */
export function numero(bruto, unidade) {
  const u = { mil: 'mil', k: 'k', mi: 'mi', m: 'm', milhao: 'mi', milhoes: 'mi' }[unidade] || '';
  return lerNumero(bruto + u);
}

const COMPRA = /(^| )(comprei|compra|comprar|comprado|aportei|aporte|adicionei|botei|coloquei)( |$)/;
const VENDA = /(^| )(vendi|venda|vender|vendido|resgatei|saquei)( |$)/;
const RECEBI = /(^| )(recebi|ganhei|minerei|recebido|mineracao|minerado|ganho)( |$)/;
const PERGUNTA = /^(qual|quais|quanto|quantos|quantas|quando|como|onde|por que|porque|o que|que |sera|devo|vale a pena|posso|sera que|me explica|explique|o btc|o eth)/;
const CONVERSA_PALAVRAS = /(vale|valem|custa|custam|equivale|em reais|em dolares|em real|em usd|em brl| para (reais|real|dolares?|usd|brl))/;
const LUGARES = [
  ['alertas', 'Alertas', 'alertas avisos'], ['ajustes', 'Ajustes', 'ajustes tema cores moeda configuracoes'], ['atividade', 'Atividade', 'atividade historico movimentos'],
  ['guardados', 'Guardados', 'guardados favoritos'], ['carteira', 'Carteira', 'carteira'], ['maquinas', 'Máquinas', 'maquinas mineracao miners rig'],
  ['mercado', 'Mercado', 'mercado cotacoes'], ['futuro', 'Futuro', 'futuro ia'], ['robos', 'Robôs', 'robo robos'], ['agi', 'AGI', 'agi agente agentes habilidade habilidades'],
  ['espaco', 'Espaço', 'espaco satelite orbita']
];
/** Palavras curtas que também são palavras comuns: só valem com número colado ou sozinhas. */
const AMBIGUAS = new Set(['OP', 'UNI', 'NEAR', 'LINK', 'DOT', 'SOL', 'ADA', 'ARB', 'FIL', 'ICP', 'ETC', 'SUI', 'M']);

function achar(q) {
  const achados = [];
  for (const a of moedas) for (const palavra of [a.id.toLowerCase(), ...a.apelidos]) {
    const re = new RegExp(`(^|[^a-z0-9])(${palavra.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![a-z0-9])`, 'g');
    for (const m of q.matchAll(re)) {
      const ini = m.index + m[1].length;
      if (achados.some(x => x.a === a && x.ini === ini)) continue;
      if (AMBIGUAS.has(a.id) && palavra === a.id.toLowerCase()) {
        const colado = new RegExp(`\\d\\s*(de\\s+)?$`).test(q.slice(0, ini)) || q === palavra;
        if (!colado) continue;
      }
      achados.push({ a, ini, fim: ini + palavra.length, palavra });
    }
  }
  /* "bitcoin cash" não é "bitcoin": a menção mais longa vence a que está dentro dela */
  return achados.filter(x => !achados.some(y => y !== x && y.ini <= x.ini && y.fim >= x.fim && y.fim - y.ini > x.fim - x.ini)).sort((x, y) => x.ini - y.ini);
}

function numerosDe(q) {
  return [...q.matchAll(new RegExp(NUM, 'g'))].map(m => ({ v: numero(m[1], m[2]), ini: m.index, fim: m.index + m[0].length, bruto: m[0].trim(), decimal: /[.,]\d/.test(m[1]) && !/^\d{1,3}(\.\d{3})+$/.test(m[1]) }));
}
const ehAno = (n, q) => !n.decimal && /^(19|20)\d\d$/.test(n.bruto) && /(^| )(em|para|ate|de|ano|ate o fim de|no fim de)\s*$/.test(q.slice(0, n.ini));
const decimalOuUnidade = n => n.decimal || !/^(19|20)\d\d$/.test(n.bruto);
const dolar = trecho => /(us\$|usd|dolar|dolares)/.test(trecho);

/** A quantidade logo antes da menção ("0,1 btc", "2 de eth"), ou o valor em dinheiro ("r$ 1000 de btc", "1000 reais em btc"). */
function antes(q, men, nums, limite) {
  const prefixo = q.slice(limite, men.ini);
  const sigla = prefixo.match(new RegExp(`(r\\$|us\\$)\\s*${NUM}\\s*(?:de|em|do|no)?\\s*$`));
  const palavra = prefixo.match(new RegExp(`${NUM}\\s*(reais|real|dolares|dolar|usd|brl)\\s*(?:de|em|do|no)?\\s*$`));
  if (sigla) return { n: { v: numero(sigla[2], sigla[3]) }, dinheiro: true, usd: sigla[1] === 'us$', ini: limite + sigla.index };
  if (palavra) return { n: { v: numero(palavra[1], palavra[2]) }, dinheiro: true, usd: /dolar|usd/.test(palavra[3]), ini: limite + palavra.index };
  const pel = nums.find(n => n.ini >= limite && n.fim <= men.ini && /^\s*(?:(?:de|em|do|da|no)\s+)?$/.test(q.slice(n.fim, men.ini)));
  return pel ? { n: pel, dinheiro: false, ini: pel.ini } : null;
}

/** Lê o campo. `ctx.preco(id)` devolve o preço em reais ou null, `ctx.cambio` os reais por dólar, `ctx.aparelhos` a lista de máquinas conhecidas. */
export function ler(texto, ctx = {}) {
  const q = simples(texto);
  if (!q) return [];
  const preco = id => ctx.preco?.(id) ?? null;
  const cambio = ctx.cambio || null;
  const saida = [];
  const achados = achar(q);
  const a = achados[0]?.a;
  const verboAntes = COMPRA.test(q) || VENDA.test(q) || RECEBI.test(q);
  /* sem verbo, um número que parece ano (eth 2027) não é quantidade nem preço */
  const nums = numerosDe(q).filter(n => !ehAno(n, q) && (verboAntes || decimalOuUnidade(n)));
  const tem = re => re.test(q);
  const compra = tem(COMPRA), venda = tem(VENDA), recebi = tem(RECEBI);
  const verbo = compra || venda || recebi;
  const pergunta = (q.includes('?') || PERGUNTA.test(q)) && !/(avis|alert)/.test(q);

  /* perguntas: só viram conta quando pedem um valor ("quanto vale 0,1 btc em reais") */
  if (pergunta) {
    const conv = a && nums.length && CONVERSA_PALAVRAS.test(q);
    if (!conv) {
      for (const [id, nome, palavras] of LUGARES) if (q.length > 2 && palavras.split(' ').includes(q.replace(/ \?$/, ''))) saida.push({ kind: 'lugar', id, nome });
      return saida.length ? saida : [{ kind: 'pergunta' }];
    }
  }

  const pct = q.match(/([+-])?\s*(\d[\d.,]*)\s*(%|por cento)/);
  const desce = /(^| )(cair|cai|caia|caindo|baixar|abaixo|queda|menos|desvalorizar)( |$)/.test(q) || /<|(^|\s)-\s*\d/.test(q);
  const sobe = /(^| )(subir|sobe|subindo|acima|alta|passar|chegar|bater|atingir|mais|valorizar)( |$)/.test(q) || />|\+\s*\d/.test(q);
  const pedeAviso = /(^| )(avisar|avisa|avise|avisem|alerta|alertar|aviso|quando|me chama|se)( |$)/.test(q);

  /* juros compostos: 10 mil a 12% por 5 anos */
  const anos = q.match(/(\d+)\s*(anos?|mes(?:es)?)(?![a-z])/);
  if (pct && anos && !a && nums.length) {
    const cap = nums.find(n => n.ini < pct.index && !/^\s*(anos?|mes)/.test(q.slice(n.fim)));
    if (cap) {
      const t = anos[2].startsWith('mes') ? +anos[1] / 12 : +anos[1];
      const taxa = numero(pct[2]);
      saida.push({ kind: 'juros', capital: cap.v, taxa, anos: t, final: cap.v * (1 + taxa / 100) ** t });
    }
  }
  /* aparelho: "s21 xp com luz a 0,32" */
  const g = ctx.aparelhos?.find(x => x.nomes.some(n => q.includes(n)));
  if (g) {
    const t = nums.find(n => n.v > 0 && n.v < 5 && n.decimal);
    saida.push({ kind: 'aparelho', g, tarifa: t?.v ?? null });
  }

  if (a && !verbo && (pedeAviso || pct || ((desce || sobe) && nums.length)) && (pct || nums.length)) {
    const p = preco(a.id);
    const dir = pct ? (pct[1] === '-' || desce ? 'baixo' : 'cima') : null;
    let alvo = null;
    if (pct) alvo = p == null ? null : p * (1 + ((dir === 'baixo' ? -1 : 1) * numero(pct[2])) / 100);
    else { const n = nums[nums.length - 1].v; alvo = dolar(q) ? (cambio ? n * cambio : null) : n; }
    const sentido = dir || (desce && !sobe ? 'baixo' : sobe && !desce ? 'cima' : p != null && alvo != null ? (alvo >= p ? 'cima' : 'baixo') : 'cima');
    if (alvo > 0) saida.push({ kind: 'alerta', a, alvo, dir: sentido });
    else if (pct) saida.push({ kind: 'alerta', a, alvo: null, dir: sentido, semPreco: true });
  } else if (achados.length && (nums.length || verbo)) {
    const itens = [];
    const quando = /anteontem/.test(q) ? 48 : /(^| )ontem( |$)/.test(q) ? 24 : 0;
    achados.forEach((men, k) => {
      const limite = k ? achados[k - 1].fim : 0;
      const qtd = antes(q, men, nums, limite);
      const seguinte = achados[k + 1];
      const fimClausula = seguinte ? (antes(q, seguinte, nums, men.fim)?.ini ?? seguinte.ini) : q.length;
      const clausula = q.slice(men.fim, fimClausula);
      const cp = clausula.match(new RegExp(`(?:^|\\s)(a|por|@|ao preco de|cotado a|cotacao de)\\s*(r\\$|us\\$)?\\s*${NUM}`));
      let unit = null, total = null;
      if (cp) {
        const v = numero(cp[3], cp[4]) * (dolar(cp[2] || '') || dolar(clausula) ? (cambio || NaN) : 1);
        if (cp[1] === 'por') total = v; else unit = v;
      } else {
        const solta = numerosDe(clausula).find(n => !ehAno(n, clausula));
        if (solta && qtd && !qtd.dinheiro) unit = solta.v * (dolar(clausula) ? (cambio || NaN) : 1);
      }
      const doMercado = preco(men.a.id);
      let qt = null, valorUnit = unit, origem = unit != null ? 'informado' : 'mercado';
      if (qtd?.dinheiro) {
        const din = qtd.n.v * (qtd.usd ? (cambio || NaN) : 1);
        const u = unit ?? doMercado;
        qt = u ? din / u : null; valorUnit = u; origem = unit != null ? 'informado' : 'mercado';
      } else if (qtd) {
        qt = qtd.n.v;
        if (total != null) { valorUnit = total / qt; origem = 'total'; }
        else if (valorUnit == null) valorUnit = doMercado;
      } else if (nums.length === 1 && achados.length === 1) {
        qt = nums[0].v; valorUnit = unit ?? doMercado;
      }
      if (qt > 0 && Number.isFinite(qt)) itens.push({ a: men.a, qtd: qt, preco: Number.isFinite(valorUnit) ? valorUnit : null, origemPreco: valorUnit == null || !Number.isFinite(valorUnit) ? 'falta' : origem, quandoHoras: quando });
    });
    const como = venda ? 'venda' : recebi ? 'recebimento' : 'compra';
    if (itens.length) saida.push({ kind: 'registro', como, itens, explicito: verbo });
    /* "0,5 btc em reais" ou "1 btc em eth" */
    const para = q.match(/(?:em|para|=)\s+(reais|real|brl|dolares?|usd|[a-z0-9]+)\s*$/);
    const outra = achados[1]?.a;
    const alvoMoeda = para && (/^(reais|real|brl|dolar|dolares|usd)$/.test(para[1]) ? (/^(dolar|dolares|usd)$/.test(para[1]) ? 'USD' : 'BRL') : null);
    const n1 = nums[0];
    if (n1 && (alvoMoeda || outra) && !verbo) {
      const p1 = preco(a.id);
      let valor = null;
      if (alvoMoeda && p1 != null) valor = alvoMoeda === 'USD' ? (cambio ? (n1.v * p1) / cambio : null) : n1.v * p1;
      else if (outra && p1 != null && preco(outra.id)) valor = (n1.v * p1) / preco(outra.id);
      saida.unshift({ kind: 'conversa', a, qtd: n1.v, para: outra ? outra : alvoMoeda, valor });
    } else if (!verbo && nums.length === 1 && achados.length === 1 && !pedeAviso) {
      const p1 = preco(a.id);
      saida.push({ kind: 'conversa', a, qtd: nums[0].v, para: 'BRL', valor: p1 == null ? null : nums[0].v * p1 });
    }
  } else if (a) saida.push({ kind: 'abrir', a });

  for (const [id, nome, palavras] of LUGARES) if (q.length > 2 && (palavras.split(' ').some(w => w.startsWith(q)) || palavras.split(' ').includes(q))) saida.push({ kind: 'lugar', id, nome });
  if (!saida.length) for (const m of moedas) if (q.length > 1 && (m.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').startsWith(q) || m.id.toLowerCase().startsWith(q))) saida.push({ kind: 'abrir', a: m });
  return saida.slice(0, 5);
}
