/* Carteira: valor total, gráfico com o histórico real, composição e posições. Quem chega sem nada vê um convite. */
import { app, mapaDePrecos, ajustar, leitura } from '../estado.js';

import { movsAtuais, entrarNoExemplo, sairDoExemplo } from '../exemplo.js';
import { carteira as contaCarteira, historico, qtdEm } from '../contas.js';
import { serie, HORAS } from '../precos.js';
import { dinheiro, ganho, pct, quantidade, data, idade, tom, num } from '../formato.js';
import { esc, escolha, icone, anunciar, $ } from '../ui.js';
import { din, manchete, variacao, periodoTexto } from '../componentes.js';
import { Signal } from '../../../js/charts.js';
import { abrirRegistrar } from './registrar.js';
import { moeda } from '../catalogo.js';

let periodo = '1M';
const PERIODOS = [['1D', '1D'], ['7D', '7D'], ['1M', '1M'], ['3M', '3M'], ['1A', '1A']];

export function carteira(raiz) {
  let sig = null, seq = 0, vivo = true, hist = null, ultimoErro = null;

  const vazia = () => {
    raiz.innerHTML = `<section class="vazio-grande">
      <h1 class="big">Comece pelo que você tem.</h1>
      <p class="lead">Registre uma compra e a carteira ganha valor, gráfico e resultado. Tudo fica só neste navegador, sem conta.</p>
      <div class="acoes"><button type="button" class="slab" id="primeira">Registrar uma compra<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><button type="button" class="slab quiet" id="ver-exemplo">Ver com dados de exemplo</button></div>
      <p class="nota">Já tem um arquivo exportado? <button type="button" class="texto-link" id="importar-vazio">Importar</button>. Você também pode escrever no campo: “comprei 0,1 btc”.</p>
    </section>`;
    $('#primeira', raiz).onclick = () => abrirRegistrar();
    $('#ver-exemplo', raiz).onclick = () => { entrarNoExemplo(); render(); };
    $('#importar-vazio', raiz).onclick = () => { location.hash = '#/ajustes'; };
  };

  const cabecalhoExemplo = () => (app.exemplo ? `<div class="faixa-exemplo" role="note"><b>Dados de exemplo.</b><span>Nada disso é seu. Os preços e o histórico são reais, as compras são inventadas.</span><button type="button" class="texto-link" id="sair-exemplo">Sair do exemplo</button></div>` : '');

  const render = () => {
    if (!vivo) return;
    const movs = movsAtuais();
    if (!movs.length) { sig = null; return vazia(); }
    const c = contaCarteira(movs, mapaDePrecos());
    raiz.innerHTML = `${cabecalhoExemplo()}
      <div class="grade-carteira">
        <div class="col-a">
          <div class="hero"><h1 class="sr">Carteira</h1><div class="hero-linha"><span class="rotulo">Valor da carteira</span><button type="button" class="olho" id="olho" aria-pressed="${app.ajustes.oculto}" aria-label="${app.ajustes.oculto ? 'Mostrar valores' : 'Esconder valores'}">${app.ajustes.oculto ? icone.olhoFechado : icone.olho}</button></div>
            <div class="soma big" id="soma"></div><p class="delta" id="delta"></p></div>
          <div class="grafico" id="graf"><canvas aria-label="Valor da carteira ao longo do tempo. Use as setas para ler cada ponto"></canvas><p class="graf-msg" id="graf-msg" hidden></p></div>
          <div class="periodos" id="per"></div>
        </div>
        <div class="col-b">
          <div class="strip" id="tira" aria-hidden="true"></div>
          <div class="linhas" id="linhas"></div>
          <div class="bloco"><h2>Resultado</h2><dl class="facts" id="fatos"></dl></div>
          <div class="acoes sticky-acoes"><button type="button" class="slab" id="novo">Registrar<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><a class="slab quiet" href="#/atividade">Atividade</a></div>
        </div>
      </div>`;
    escolha($('#per', raiz), PERIODOS, periodo, p => { periodo = p; carregarGrafico(); }, 'Período do gráfico');
    $('#novo', raiz).onclick = () => abrirRegistrar();
    $('#sair-exemplo', raiz) && ($('#sair-exemplo', raiz).onclick = () => { sairDoExemplo(); render(); });
    $('#olho', raiz).onclick = () => ajustar({ oculto: !app.ajustes.oculto });
    sig = new Signal($('canvas', raiz), { onScrub: i => mostrarSoma(i) });
    valores();
    carregarGrafico();
  };

  /** Só os números: roda de novo quando os preços mudam, sem refazer o gráfico. */
  const valores = () => {
    const movs = movsAtuais();
    const c = contaCarteira(movs, mapaDePrecos());
    if (!$('#soma', raiz)) return;
    mostrarSoma(null);
    const tira = $('#tira', raiz), linhas = $('#linhas', raiz);
    const cores = ['k0', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7'];
    tira.innerHTML = c.completo ? c.itens.slice(0, 8).map((p, i) => `<span class="${cores[i]}" style="flex-grow:${Math.max(0.02, p.fatia).toFixed(4)}">${esc(p.ativo)}</span>`).join('') : '';
    tira.hidden = !c.completo;
    // O nome que não cabe inteiro some: a lista logo abaixo já diz qual é.
    for (const parte of tira.children) if (parte.scrollWidth > parte.clientWidth) parte.textContent = '';
    linhas.innerHTML = c.itens.map(p => {
      const m = moeda(p.ativo);
      return `<a class="linha" href="#/ativo/${esc(p.ativo)}"><b>${esc(p.ativo)}</b><span class="nome">${esc(m?.nome ?? p.ativo)}<small>${esc(quantidade(p.q))}${p.fatia != null ? `, ${esc(num(p.fatia * 100, 0))}%` : ''}</small></span><span class="dir">${p.valor == null ? '<span class="soft">sem preço agora</span>' : din(p.valor)}<small>${variacao(leitura(p.ativo)?.v24 ?? null)}${leitura(p.ativo)?.v24 != null ? ' <span class="soft">hoje</span>' : ''}</small></span></a>`;
    }).join('');
    const f = [];
    f.push(['Custo das posições', din(c.custo)]);
    f.push(['Resultado das posições', c.aberto == null ? '<span class="soft">sem preço de tudo</span>' : `<span class="${tom(c.aberto)}"><span class="money">${esc(ganho(c.aberto))}</span>${c.custo > 0 ? ` (${esc(pct((c.aberto / c.custo) * 100))})` : ''}</span>`]);
    if (Math.abs(c.realizado) > 1e-9) f.push(['Resultado de vendas', `<span class="${tom(c.realizado)}"><span class="money">${esc(ganho(c.realizado))}</span></span>`]);
    $('#fatos', raiz).innerHTML = f.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  };

  const mostrarSoma = i => {
    const c = contaCarteira(movsAtuais(), mapaDePrecos());
    const soma = $('#soma', raiz), delta = $('#delta', raiz);
    if (!soma) return;
    if (i !== null && hist?.main) {
      const v = hist.main[i], d = v - hist.base[i];
      soma.innerHTML = manchete(v);
      const quando = data(hist.tempos[i], { hora: HORAS[periodo] <= 168, ano: HORAS[periodo] > 720 });
      delta.innerHTML = `<span class="soft">${esc(quando)}</span>`;
      anunciar(app.ajustes.oculto ? quando : `${quando}: ${dinheiro(v)}`);
      return;
    }
    soma.innerHTML = c.completo ? manchete(c.total) : manchete(null);
    if (!c.completo) { delta.innerHTML = `<span class="soft">Falta o preço de ${esc(c.semPreco.join(', '))}. O total só aparece com todos.</span>`; return; }
    if (hist?.main) {
      const fim = hist.main.length - 1, d = hist.main[fim] - hist.base[fim], p = hist.base[fim] > 0 ? (d / hist.base[fim]) * 100 : null;
      delta.innerHTML = `<span class="${tom(d)}">${esc(pct(p))}</span> <span class="${tom(d)}"><span class="money">${esc(ganho(d))}</span></span> <span class="soft">${hist.parcial ? 'desde o primeiro registro' : periodoTexto[periodo]}</span>`;
    } else if (c.aberto != null) delta.innerHTML = `<span class="${tom(c.aberto)}"><span class="money">${esc(ganho(c.aberto))}</span></span> <span class="soft">de resultado nas posições</span>`;
    else delta.textContent = '';
  };

  const carregarGrafico = async () => {
    const meu = ++seq, movs = movsAtuais();
    const msg = $('#graf-msg', raiz), graf = $('#graf', raiz);
    if (!msg) return;
    hist = null; ultimoErro = null; graf.classList.remove('sem');
    msg.hidden = false; msg.innerHTML = '<span>Buscando o histórico de preços…</span>';
    graf.classList.add('busca');
    const agora = Date.now(), de = agora - HORAS[periodo] * 3600e3;
    const precisa = [...new Set(movs.map(m => m.ativo))].filter(a => qtdEm(movs, a) > 1e-9 || movs.some(m => m.ativo === a && m.t >= de));
    const series = {}, falhas = []; let velho = null, reserva = false;
    for (const a of precisa) {
      try { const r = await serie(a, periodo, { brlPorUsd: app.cambio?.dados?.brlPorUsd }); series[a] = r.dados; if (r.fonte === 'coinbase') reserva = true; if (r.velho) velho = Math.min(velho ?? Infinity, r.em); }
      catch (e) { falhas.push(a); ultimoErro = e; }
      if (meu !== seq || !vivo) return;
    }
    graf.classList.remove('busca');
    const h = historico(movs, series, de, agora, 97);
    if (falhas.length || !h.main) {
      msg.innerHTML = `<span>O histórico de ${esc((falhas.length ? falhas : h.lacunas).join(', '))} não carregou${ultimoErro?.tipo === 'limite' ? ' (limite de consultas do serviço)' : ''}. O valor de hoje continua certo.</span> <button type="button" class="texto-link" id="de-novo">Tentar de novo</button>`;
      $('#de-novo', raiz).onclick = carregarGrafico;
      sig.data = null; graf.classList.add('sem');
      mostrarSoma(null);
      return;
    }
    if (agora - h.inicio < 3 * 3600e3) {
      msg.innerHTML = '<span>Seu histórico começa agora. O gráfico ganha forma conforme o tempo passa.</span>';
      sig.data = null; graf.classList.add('sem');
      mostrarSoma(null);
      return;
    }
    hist = h;
    msg.hidden = !velho && !reserva;
    msg.innerHTML = `<span>${velho ? `Histórico de ${esc(idade(velho))}, sem conexão com o serviço. ` : ''}${reserva ? 'Parte do histórico veio da Coinbase, em dólar convertido pelo câmbio de hoje.' : ''}</span>`;
    sig.set({ main: h.main, base: h.base, marks: h.marcas.map(m => ({ i: m.i })), labels: app.ajustes.oculto ? null : v => dinheiro(v) });
    mostrarSoma(null);
  };

  render();
  return {
    atualizar(ev) {
      if (ev === 'dados' || ev === 'moeda' || ev === 'oculto' || ev === 'tema') { const y = raiz.parentElement?.scrollTop; render(); if (y) raiz.parentElement.scrollTop = y; }
      else if (ev === 'precos') valores();
    },
    fechar() { vivo = false; seq++; }
  };
}
