/* A folha de registrar: o campo que entende frases e o formulário. Nada é gravado sem um toque de confirmação. */
import { ler as lerCampo } from '../parse.js';
import { app, preco, brlPorUsd } from '../estado.js';
import { registrar, criarAlerta, desfazer, salvarMaquina } from '../armazem.js';
import { sairDoExemplo } from '../exemplo.js';
import { moedas, moeda } from '../catalogo.js';
import { dinheiro, quantidade, num, lerNumero, moedaVigente, pct } from '../formato.js';
import { abrirFolha, fecharFolha, escolha, esc, aviso, $ } from '../ui.js';
import { luzDia, kwhDia, juros } from '../contas.js';

const ROTULO = { compra: 'Compra', venda: 'Venda', recebimento: 'Recebimento' };
const VERBO = { compra: 'Compra registrada', venda: 'Venda registrada', recebimento: 'Recebimento registrado' };
const EXEMPLOS = ['comprei 0,1 btc', 'vendi 2 eth a 9 mil', 'comprei 500 reais de sol', 'avisa se btc chegar a 300 mil', '0,5 btc em reais', '10 mil a 12% por 5 anos'];

const contexto = () => ({ preco, cambio: brlPorUsd(), aparelhos: aparelhos() });
let listaAparelhos = [];
export const definirAparelhos = l => { listaAparelhos = l; };
const aparelhos = () => listaAparelhos.map(a => ({ nomes: [a.nome.toLowerCase().replace(/^antminer /, ''), a.nome.toLowerCase()].filter(Boolean), nome: a.nome, watts: a.watts }));

function aposRegistro(ids, texto) {
  if (app.exemplo) sairDoExemplo();
  fecharFolha();
  aviso(texto, () => { desfazer(); });
}

/** Abre a folha. `ativo` e `tipo` já deixam o formulário pronto, `texto` preenche o campo. */
export function abrirRegistrar({ ativo = null, tipo = 'compra', texto = '', modo = null } = {}) {
  const corpo = `<div class="aba" id="aba"></div>
    <div id="painel-escrever"><label class="rotulo-campo" for="campo">O que aconteceu?</label><input id="campo" type="text" inputmode="text" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="go" placeholder="comprei 0,1 btc" value="${esc(texto)}">
      <div id="leituras" aria-live="polite"></div>
      <p class="dica" id="dica">Tente: ${EXEMPLOS.slice(0, 4).map(e => `<button type="button" class="exemplo-frase">${esc(e)}</button>`).join(' ')}</p></div>
    <form id="painel-preencher" novalidate hidden>
      <span class="rotulo-campo" style="margin-top:6px">O que foi</span><div id="f-tipo"></div>
      <label class="rotulo-campo" for="f-ativo">Moeda</label>
      <select id="f-ativo">${moedas.map(m => `<option value="${esc(m.id)}">${esc(m.id)}, ${esc(m.nome)}</option>`).join('')}</select>
      <label class="rotulo-campo" for="f-qtd">Quantidade</label>
      <input id="f-qtd" inputmode="decimal" autocomplete="off" placeholder="0,1">
      <div id="f-preco-bloco"><label class="rotulo-campo" for="f-preco">Preço de cada uma</label>
        <div class="linha-preco"><input id="f-preco" inputmode="decimal" autocomplete="off"><div id="f-moeda"></div></div>
        <p class="dica" id="f-dica"></p></div>
      <label class="rotulo-campo" for="f-quando">Quando</label>
      <input id="f-quando" type="datetime-local">
      <p class="total" id="f-total" aria-live="polite"></p>
      <p class="erro" id="f-erro" role="alert"></p>
      <button type="submit" class="slab" id="f-enviar">Registrar</button>
    </form>`;
  const d = abrirFolha('Registrar', corpo, { classe: 'folha-registrar' });
  const campo = $('#campo', d), leituras = $('#leituras', d);
  let atual = [];

  const trocar = v => { $('#painel-escrever', d).hidden = v !== 'escrever'; $('#painel-preencher', d).hidden = v !== 'preencher'; (v === 'escrever' ? campo : $('#f-qtd', d)).focus(); };
  escolha($('#aba', d), [['escrever', 'Escrever'], ['preencher', 'Preencher']], modo || (ativo ? 'preencher' : 'escrever'), trocar, 'Como registrar');
  $('#painel-escrever', d).hidden = (modo || (ativo ? 'preencher' : 'escrever')) !== 'escrever';
  $('#painel-preencher', d).hidden = !$('#painel-escrever', d).hidden;

  /* ---------- escrever ---------- */
  const descrever = r => {
    switch (r.kind) {
      case 'registro': {
        const linhas = r.itens.map(i => `<li><b>${esc(quantidade(i.qtd))} ${esc(i.a.id)}</b> ${i.preco != null ? `a ${esc(dinheiro(i.preco))}${i.origemPreco === 'mercado' ? ' <span class="soft">(preço de agora)</span>' : i.origemPreco === 'total' ? ' <span class="soft">(pelo total que você disse)</span>' : ''}` : '<span class="erro-txt">sem preço agora. Use Preencher e digite o preço.</span>'}${i.quandoHoras ? ` <span class="soft">${i.quandoHoras === 24 ? 'ontem' : 'anteontem'}</span>` : ''}</li>`).join('');
        const ok = r.itens.every(i => i.preco != null);
        return { html: `<h3>${ROTULO[r.como]}</h3><ul>${linhas}</ul>`, acao: ok ? `Registrar ${r.como === 'compra' ? 'a compra' : r.como === 'venda' ? 'a venda' : 'o recebimento'}` : null, fazer: () => confirmar(r), ajustar: r.itens.length === 1 ? () => preencher(r.itens[0], r.como) : null };
      }
      case 'alerta': {
        const p = preco(r.a.id);
        if (r.alvo == null) return { html: `<h3>Alerta de ${esc(r.a.id)}</h3><p class="soft">Sem o preço de ${esc(r.a.id)} agora, não dá para calcular o percentual. Escreva um valor, como “avisa se ${esc(r.a.id.toLowerCase())} chegar a 300 mil”.</p>` };
        const dist = p ? (r.alvo / p - 1) * 100 : null;
        return { html: `<h3>Alerta de ${esc(r.a.id)}</h3><p>Avisar quando ${esc(r.a.id)} ${r.dir === 'cima' ? 'subir' : 'cair'} para <b>${esc(dinheiro(r.alvo))}</b>${dist != null ? ` <span class="soft">(${esc(pct(dist))} em relação a agora)</span>` : ''}.</p><p class="dica">Na web, o alerta só vale com esta página aberta.</p>`, acao: 'Criar alerta', fazer: () => { criarAlerta({ ativo: r.a.id, alvo: r.alvo, dir: r.dir, de: p ?? r.alvo }); fecharFolha(); aviso(`Alerta criado para ${r.a.id}`, () => desfazer()); } };
      }
      case 'conversa': {
        const para = typeof r.para === 'object' ? r.para.id : r.para;
        const v = r.valor;
        return { html: `<h3>Conversa</h3><p>${esc(quantidade(r.qtd))} ${esc(r.a.id)} ${v == null ? 'não tem preço para converter agora.' : `valem <b>${para === 'USD' ? `US$ ${esc(num(v))}` : para === 'BRL' ? esc(dinheiro(v)) : `${esc(quantidade(v))} ${esc(para)}`}</b>.`}</p>${para === 'BRL' ? '<p class="dica">Com o preço de agora, em reais.</p>' : ''}` };
      }
      case 'juros': return { html: `<h3>Juros compostos</h3><p>${esc(dinheiro(r.capital))} a ${esc(num(r.taxa, 2))}% ao ano por ${esc(num(r.anos, r.anos % 1 ? 1 : 0))} ${r.anos === 1 ? 'ano' : 'anos'} viram <b>${esc(dinheiro(r.final))}</b>.</p>` };
      case 'aparelho': {
        const t = r.tarifa ?? 0.9, kwh = kwhDia(r.g.watts);
        return { html: `<h3>${esc(r.g.nome)}</h3><p>${esc(num(r.g.watts, 0))} W ligada o dia todo gasta ${esc(num(kwh, 1))} kWh. A ${esc(dinheiro(t, 2))} o kWh, são <b>${esc(dinheiro(luzDia(r.g.watts, t)))}</b> de luz por dia.</p>`, acao: 'Adicionar às máquinas', fazer: () => { salvarMaquina({ nome: r.g.nome, modelo: r.g.nome, watts: r.g.watts }); fecharFolha(); aviso(`${r.g.nome} adicionada às máquinas`, () => desfazer()); location.hash = '#/maquinas'; } };
      }
      case 'lugar': return { html: `<h3>${esc(r.nome)}</h3>`, acao: `Abrir ${r.nome}`, fazer: () => { fecharFolha(); location.hash = r.id === 'robos' || r.id === 'agi' || r.id === 'espaco' ? '#/futuro/' + r.id : '#/' + r.id; } };
      case 'abrir': return { html: `<h3>${esc(r.a.nome)} <span class="soft">${esc(r.a.id)}</span></h3>`, acao: 'Abrir a página', fazer: () => { fecharFolha(); location.hash = '#/ativo/' + r.a.id; } };
      case 'pergunta': return { html: `<h3>Isto parece uma pergunta</h3><p>O campo não responde perguntas abertas nem faz previsões. Ele registra o que você fez, cria alertas e faz contas. Tente uma destas: ${EXEMPLOS.slice(0, 3).map(e => `<button type="button" class="exemplo-frase">${esc(e)}</button>`).join(' ')}</p>` };
    }
    return { html: '' };
  };
  const confirmar = r => {
    const itens = r.itens.map(i => ({ t: Date.now() - (i.quandoHoras || 0) * 3600e3, ativo: i.a.id, tipo: r.como, qtd: i.qtd, preco: r.como === 'recebimento' ? (i.preco ?? 0) : i.preco }));
    if (app.exemplo) sairDoExemplo();
    const res = registrar(itens, `${VERBO[r.como]}`);
    if (!res.ok) { const e = $('.erro-leitura', leituras); if (e) e.textContent = res.erro; else leituras.insertAdjacentHTML('beforeend', `<p class="erro erro-leitura" role="alert">${esc(res.erro)}</p>`); return; }
    aposRegistro(res.ids, `${VERBO[r.como]}: ${r.itens.map(i => `${quantidade(i.qtd)} ${i.a.id}`).join(' e ')}`);
  };
  const mostrar = () => {
    atual = lerCampo(campo.value, contexto()).map(descrever).filter(x => x.html);
    $('#dica', d).hidden = atual.length > 0 || !!campo.value.trim();
    leituras.innerHTML = atual.map((x, i) => `<article class="leitura">${x.html}${x.acao || x.ajustar ? `<div class="acoes">${x.acao ? `<button type="button" class="slab" data-i="${i}" data-acao="1">${esc(x.acao)}</button>` : ''}${x.ajustar ? `<button type="button" class="slab quiet" data-i="${i}" data-ajustar="1">Ajustar</button>` : ''}</div>` : ''}</article>`).join('') || (campo.value.trim() ? '<p class="soft">Não entendi. Tente “comprei 0,1 btc” ou use Preencher.</p>' : '');
  };
  let espera;
  campo.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(mostrar, 90); });
  campo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(espera); mostrar(); atual.find(x => x.fazer)?.fazer?.(); } });
  $('.folha-corpo', d).addEventListener('click', e => {
    const ex = e.target.closest('.exemplo-frase');
    if (ex) { campo.value = ex.textContent; mostrar(); campo.focus(); return; }
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const x = atual[+b.dataset.i];
    if (b.dataset.acao) x.fazer(); else x.ajustar?.();
  });

  /* ---------- preencher ---------- */
  let tipoAtual = tipo, moedaPreco = moedaVigente();
  const form = $('#painel-preencher', d);
  const agoraLocal = () => { const t = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4); return t.toISOString().slice(0, 16); };
  const quando = $('#f-quando', d);
  quando.value = agoraLocal(); quando.max = agoraLocal();
  const atualizarTipo = () => { $('#f-preco-bloco', d).hidden = tipoAtual === 'recebimento'; $('#f-enviar', d).textContent = `Registrar ${tipoAtual === 'compra' ? 'a compra' : tipoAtual === 'venda' ? 'a venda' : 'o recebimento'}`; total(); };
  const setTipo = escolha($('#f-tipo', d), [['compra', 'Compra'], ['venda', 'Venda'], ['recebimento', 'Recebi']], tipoAtual, v => { tipoAtual = v; atualizarTipo(); }, 'Tipo de registro');
  if (brlPorUsd()) escolha($('#f-moeda', d), [['BRL', 'R$'], ['USD', 'US$']], moedaPreco, v => { moedaPreco = v; dica(); total(); }, 'Moeda do preço');
  else $('#f-moeda', d).hidden = true;
  const selAtivo = $('#f-ativo', d);
  if (ativo) selAtivo.value = ativo;
  const dica = () => {
    const p = preco(selAtivo.value);
    $('#f-dica', d).textContent = p == null ? 'Sem preço de mercado agora: digite o preço.' : `Em branco, vale o preço de agora: ${moedaPreco === 'USD' && brlPorUsd() ? `US$ ${num(p / brlPorUsd())}` : dinheiroReais(p)}.`;
  };
  const dinheiroReais = v => `R$ ${num(v)}`;
  const lido = () => {
    const q = lerNumero($('#f-qtd', d).value);
    const bruto = $('#f-preco', d).value.trim();
    let p = bruto ? lerNumero(bruto) : preco(selAtivo.value) ?? NaN;
    if (bruto && moedaPreco === 'USD') p = brlPorUsd() ? p * brlPorUsd() : NaN;
    return { q, p, t: quando.value ? new Date(quando.value).getTime() : Date.now(), manual: !!bruto };
  };
  const total = () => {
    const { q, p } = lido();
    $('#f-total', d).textContent = tipoAtual !== 'recebimento' && q > 0 && p > 0 ? `Total: ${dinheiro(q * p)}` : '';
  };
  for (const el of [$('#f-qtd', d), $('#f-preco', d), quando]) el.addEventListener('input', total);
  selAtivo.addEventListener('change', () => { dica(); total(); });
  dica();
  function preencher(item, como) {
    tipoAtual = como; setTipo(como); atualizarTipo();
    selAtivo.value = item.a.id; $('#f-qtd', d).value = String(+item.qtd.toPrecision(8)).replace('.', ',');
    $('#f-preco', d).value = item.preco != null && item.origemPreco !== 'mercado' ? String(+item.preco.toFixed(4)).replace('.', ',') : '';
    dica(); total();
    $('#aba', d).querySelector('[data-v=preencher]').click();
  }
  atualizarTipo();
  form.addEventListener('submit', e => {
    e.preventDefault();
    const erro = $('#f-erro', d); erro.textContent = '';
    const { q, p, t, manual } = lido();
    if (!(q > 0)) { erro.textContent = 'Digite uma quantidade maior que zero.'; $('#f-qtd', d).focus(); return; }
    if (tipoAtual !== 'recebimento' && !(p > 0)) { erro.textContent = manual ? 'Digite um preço válido, como 270000 ou 270 mil.' : 'Sem preço de mercado agora. Digite o preço.'; $('#f-preco', d).focus(); return; }
    if (!Number.isFinite(t) || t > Date.now() + 6e4) { erro.textContent = 'A data não pode estar no futuro.'; quando.focus(); return; }
    if (app.exemplo) sairDoExemplo();
    const mov = { t: Math.round(Math.min(t, Date.now())), ativo: selAtivo.value, tipo: tipoAtual, qtd: q, preco: tipoAtual === 'recebimento' ? (Number.isFinite(p) ? p : 0) : p };
    if (manual && moedaPreco === 'USD' && brlPorUsd()) mov.entrada = { moeda: 'USD', preco: lerNumero($('#f-preco', d).value), cambio: brlPorUsd() };
    const r = registrar([mov], VERBO[tipoAtual]);
    if (!r.ok) { erro.textContent = r.erro; return; }
    aposRegistro(r.ids, `${VERBO[tipoAtual]}: ${quantidade(q)} ${mov.ativo}`);
  });

  if (texto) mostrar();
  if (modo === 'preencher' || ativo) form.hidden = false;
  return d;
}

/** A folha de criar alerta: o preço e o percentual andam juntos, e o sentido sai de qual é maior que o preço de agora. */
export function abrirAlerta(ativo = 'BTC') {
  const corpo = `<form id="f-alerta" novalidate>
    <label class="rotulo-campo" for="a-ativo">Moeda</label>
    <select id="a-ativo">${moedas.map(m => `<option value="${esc(m.id)}">${esc(m.id)}, ${esc(m.nome)}</option>`).join('')}</select>
    <p class="dica" id="a-agora"></p>
    <div class="par"><div><label class="rotulo-campo" for="a-preco">Avisar quando chegar a</label><input id="a-preco" inputmode="decimal" autocomplete="off"></div>
    <div><label class="rotulo-campo" for="a-pct">Ou variar</label><input id="a-pct" inputmode="decimal" autocomplete="off" placeholder="+10"></div></div>
    <p class="total" id="a-texto" aria-live="polite"></p>
    <p class="dica">Na web, o alerta só vale com esta página aberta. Cada alerta avisa uma vez.</p>
    <p class="erro" id="a-erro" role="alert"></p>
    <button type="submit" class="slab" id="a-criar">Criar alerta</button></form>`;
  const d = abrirFolha('Novo alerta', corpo, { classe: 'folha-alerta' });
  const sel = $('#a-ativo', d), pr = $('#a-preco', d), pc = $('#a-pct', d);
  sel.value = ativo;
  const moedaPreco = () => moedaVigente();
  const emReais = v => (moedaPreco() === 'USD' ? v * brlPorUsd() : v);
  const deReais = v => (moedaPreco() === 'USD' ? v / brlPorUsd() : v);
  const fmt = v => String(+v.toPrecision(7)).replace('.', ',');
  const agora = () => {
    const p = preco(sel.value);
    $('#a-agora', d).textContent = p == null ? `Sem preço de ${sel.value} agora. Digite o valor que quer.` : `Agora: ${dinheiro(p)}.`;
    pr.placeholder = p == null ? '' : fmt(deReais(p));
    pr.setAttribute('aria-label', `Preço em ${moedaPreco() === 'USD' ? 'dólares' : 'reais'}`);
  };
  const texto = () => {
    const p = preco(sel.value), alvo = emReais(lerNumero(pr.value));
    $('#a-texto', d).textContent = alvo > 0 && p != null ? `Avisar quando ${sel.value} ${alvo >= p ? 'subir' : 'cair'} para ${dinheiro(alvo)} (${pct((alvo / p - 1) * 100)} em relação a agora).` : '';
  };
  pr.addEventListener('input', () => {
    const p = preco(sel.value), alvo = emReais(lerNumero(pr.value));
    pc.value = alvo > 0 && p != null ? fmt((alvo / p - 1) * 100) : '';
    texto();
  });
  pc.addEventListener('input', () => {
    const p = preco(sel.value), v = lerNumero(pc.value.replace(/^\+/, '').replace(/^-/, '').replace(/^−/, ''));
    if (!(v >= 0) || p == null) { pr.value = ''; texto(); return; }
    const neg = /^[-−]/.test(pc.value.trim());
    const alvo = p * (1 + (neg ? -v : v) / 100);
    pr.value = alvo > 0 ? fmt(deReais(alvo)) : '';
    texto();
  });
  sel.addEventListener('change', () => { agora(); pr.value = pc.value = ''; texto(); });
  agora();
  $('#f-alerta', d).addEventListener('submit', e => {
    e.preventDefault();
    const erro = $('#a-erro', d), p = preco(sel.value), alvo = emReais(lerNumero(pr.value));
    if (!(alvo > 0)) { erro.textContent = 'Digite o preço ou o percentual.'; pr.focus(); return; }
    if (p != null && Math.abs(alvo / p - 1) < 0.0005) { erro.textContent = 'Esse preço é o de agora. Escolha um valor diferente.'; pr.focus(); return; }
    criarAlerta({ ativo: sel.value, alvo, dir: p != null && alvo < p ? 'baixo' : 'cima', de: p ?? alvo });
    fecharFolha();
    aviso(`Alerta criado para ${sel.value}`, () => desfazer());
  });
  pr.focus();
}
