/* A página de uma moeda: preço, gráfico real, "E se fosse", o que a pessoa tem, alertas, manchetes e movimentos. */
import { app, preco, leitura, brlPorUsd } from '../estado.js';
import { armazem, alternarGuardado, removerAlerta, desfazer } from '../armazem.js';
import { movsAtuais } from '../exemplo.js';
import { posicao } from '../contas.js';
import { moeda } from '../catalogo.js';
import { serie, HORAS } from '../precos.js';
import { dinheiro, ganho, pct, quantidade, data, idade, tom, num } from '../formato.js';
import { esc, escolha, icone, aviso, anunciar, $, $$ } from '../ui.js';
import { din, manchete, periodoTexto } from '../componentes.js';
import { Signal } from '../../../js/charts.js';
import { abrirRegistrar, abrirAlerta } from './registrar.js';

let periodo = '7D';
const COMPARAR = ['ETH', 'BTC', 'SOL', 'XRP', 'BNB', 'DOGE'];
const ROTULO = { compra: 'Comprou', venda: 'Vendeu', recebimento: 'Recebeu' };

export function ativo(raiz, id) {
  const m = moeda(String(id || '').toUpperCase());
  if (!m) { raiz.innerHTML = `<div class="topo-ativo"><a class="voltar" href="#/mercado">${icone.voltar}Mercado</a></div><p class="vazio">Não conheço essa moeda na versão web. <a class="texto-link" href="#/mercado">Ver o mercado</a></p>`; return; }
  const ID = m.id;
  let sig = null, seq = 0, vivo = true, pontos = null, outro = null, pontosOutro = null, velho = null;

  const base = () => {
    const l = leitura(ID);
    raiz.innerHTML = `<div class="topo-ativo"><a class="voltar" href="#/mercado">${icone.voltar}Mercado</a><button type="button" class="texto-link" id="guardar"></button></div>
      <div class="col-a" style="container-type:inline-size">
      <h1 class="ativo-nome">${esc(m.nome)} <span>${esc(ID)}</span></h1>
      <div class="soma big" id="a-soma"></div><p class="delta" id="a-delta"></p>
      <div class="grafico" id="graf"><canvas aria-label="Preço de ${esc(m.nome)}. Use as setas para ler cada ponto"></canvas><p class="graf-msg" id="graf-msg" hidden></p></div>
      <div id="a-per"></div>
      <div class="chips" id="cmp" role="group" aria-label="E se fosse"><span>E se fosse</span>${COMPARAR.filter(x => x !== ID).slice(0, 5).map(x => `<button type="button" data-id="${x}" aria-pressed="false">${x}</button>`).join('')}</div>
      <p class="soft" id="a-diz" style="padding-top:10px" hidden></p>
      <div class="par"><button type="button" class="slab" id="comprei">Comprei</button><button type="button" class="slab quiet" id="avise">Me avise</button></div>
      </div>
      <div id="resto"></div>`;
    sig = new Signal($('canvas', raiz), { onScrub: i => figuras(i) });
    escolha($('#a-per', raiz), Object.keys(HORAS).map(p => [p, p]), periodo, p => { periodo = p; carregar(); }, 'Período do gráfico');
    $('#comprei', raiz).onclick = () => abrirRegistrar({ ativo: ID, tipo: 'compra', modo: 'preencher' });
    $('#avise', raiz).onclick = () => abrirAlerta(ID);
    $('#guardar', raiz).onclick = () => { alternarGuardado(ID); };
    $('#cmp', raiz).onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      outro = outro === b.dataset.id ? null : b.dataset.id;
      $$('#cmp button', raiz).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.id === outro)));
      carregar();
    };
    topo(); resto();
  };
  const topo = () => { const g = armazem.dados.guardados.includes(ID); const b = $('#guardar', raiz); b.textContent = g ? 'Guardado' : 'Guardar'; b.setAttribute('aria-pressed', String(g)); };

  const figuras = i => {
    const soma = $('#a-soma', raiz), delta = $('#a-delta', raiz);
    const p = preco(ID);
    if (i !== null && pontos) { soma.innerHTML = manchete(pontos[i][1]); anunciar(`${data(pontos[i][0], { hora: HORAS[periodo] <= 168, ano: HORAS[periodo] > 720 })}: ${dinheiro(pontos[i][1])}`); const d = pontos[i][1] / pontos[0][1] - 1; delta.innerHTML = `<span class="${tom(d)}">${esc(pct(d * 100))}</span> <span class="soft">até ${esc(data(pontos[i][0], { hora: HORAS[periodo] <= 168, ano: HORAS[periodo] > 720 }))}</span>`; return; }
    soma.innerHTML = manchete(p ?? pontos?.at(-1)?.[1] ?? null);
    if (pontos) { const d = pontos.at(-1)[1] / pontos[0][1] - 1; delta.innerHTML = `<span class="${tom(d)}">${esc(pct(d * 100))}</span> <span class="soft">${periodoTexto[periodo]}</span>`; }
    else { const v = leitura(ID)?.v24 ?? null; delta.innerHTML = v == null ? '<span class="soft">Sem variação disponível agora</span>' : `<span class="${tom(v)}">${esc(pct(v))}</span> <span class="soft">em 24 h</span>`; }
  };

  const carregar = async () => {
    const meu = ++seq, msg = $('#graf-msg', raiz), graf = $('#graf', raiz), diz = $('#a-diz', raiz);
    pontos = null; velho = null; pontosOutro = null; graf.classList.remove('sem');
    msg.hidden = false; msg.innerHTML = '<span>Buscando o histórico de preços…</span>'; graf.classList.add('busca'); diz.hidden = true;
    figuras(null);
    let r, ro = null;
    try { r = await serie(ID, periodo, { brlPorUsd: brlPorUsd() }); } catch (e) { r = null; }
    if (meu !== seq || !vivo) return;
    if (outro && r) { try { ro = await serie(outro, periodo, { brlPorUsd: brlPorUsd() }); } catch { ro = null; } if (meu !== seq || !vivo) return; }
    graf.classList.remove('busca');
    if (!r) {
      msg.innerHTML = '<span>O histórico não carregou agora. O preço de hoje continua certo.</span> <button type="button" class="texto-link" id="de-novo">Tentar de novo</button>';
      $('#de-novo', raiz).onclick = carregar;
      sig.data = null; graf.classList.add('sem');
      figuras(null); return;
    }
    pontos = r.dados; velho = r.velho ? r.em : null; const reserva = r.fonte === 'coinbase';
    const mov = movsAtuais().filter(t => t.ativo === ID && t.tipo === 'compra'), de = pontos[0][0], fim = pontos.at(-1)[0];
    const n = 97, grade = Array.from({ length: n }, (_, k) => de + ((fim - de) * k) / (n - 1));
    const interp = serieX => grade.map(t => { let lo = 0, hi = serieX.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (serieX[mid][0] <= t) lo = mid; else hi = mid; } const [t0, p0] = serieX[lo], [t1, p1] = serieX[hi]; return t <= t0 ? p0 : t >= t1 ? p1 : p0 + ((p1 - p0) * (t - t0)) / (t1 - t0); });
    const main = interp(pontos);
    const marks = mov.filter(t => t.t > de).map(t => ({ i: Math.min(n - 1, Math.max(0, Math.round(((t.t - de) / (fim - de)) * (n - 1)))) }));
    msg.hidden = !velho && !reserva && !(outro && !ro);
    msg.innerHTML = `<span>${velho ? `Histórico de ${esc(idade(velho))}, sem conexão com o serviço. ` : ''}${reserva ? 'Histórico da Coinbase, em dólar convertido pelo câmbio de hoje.' : ''}</span>`;
    if (outro && ro) {
      const o = interp(ro.dados);
      sig.set({ main: main.map(v => v / main[0]), base: main.map(() => 1), ghost: o.map(v => v / o[0]), compare: true });
      const x = main.at(-1) / main[0], y = o.at(-1) / o[0];
      diz.hidden = false;
      diz.innerHTML = `${esc(dinheiro(1000))} ${esc(periodoTexto[periodo].replace('em', 'há'))} seriam <b style="color:var(--paper)">${esc(dinheiro(1000 * x))}</b> em ${esc(ID)} ou <b style="color:var(--paper)">${esc(dinheiro(1000 * y))}</b> em ${esc(outro)}. A linha clara é ${esc(outro)}.`;
    } else {
      if (outro) { msg.hidden = false; msg.innerHTML = `<span>O histórico de ${esc(outro)} não carregou, então não dá para comparar agora.</span>`; }
      sig.set({ main, base: main.map(() => main[0]), marks, labels: v => dinheiro(v) });
    }
    /* no gráfico o eixo é o do período, e os pontos da série original servem à leitura com o dedo */
    pontos = grade.map((t, k) => [t, main[k]]);
    figuras(null);
  };

  const resto = () => {
    const movs = movsAtuais(), p = posicao(movs, ID, preco(ID)), l = leitura(ID);
    const meus = armazem.dados.alertas.filter(a => a.ativo === ID);
    const mans = (app.edicao?.manchetes || []).filter(x => x.sobre?.includes(ID));
    const hist = movs.filter(t => t.ativo === ID).sort((a, b) => b.t - a.t).slice(0, 6);
    $('#resto', raiz).innerHTML = `
      ${p.q > 0 ? `<div class="bloco"><h2>O que você tem</h2><dl class="facts"><div><dt>${esc(quantidade(p.q))} ${esc(ID)}</dt><dd>${din(p.valor)}</dd></div><div><dt>Preço médio pago</dt><dd>${din(p.medio)}</dd></div><div><dt>Resultado</dt><dd class="${tom(p.aberto)}">${p.aberto == null ? '—' : `<span class="money">${esc(ganho(p.aberto))}</span>${p.pct != null ? ` (${esc(pct(p.pct))})` : ''}`}</dd></div>${Math.abs(p.realizado) > 1e-9 ? `<div><dt>Resultado de vendas</dt><dd class="${tom(p.realizado)}"><span class="money">${esc(ganho(p.realizado))}</span></dd></div>` : ''}</dl></div>` : ''}
      <div class="bloco"><h2>Variação</h2><dl class="facts">${[['Em 24 h', l?.v24], ['Em 7 dias', l?.v7], ['Em 30 dias', l?.v30], ['Em 1 ano', l?.v1a]].map(([k, v]) => `<div><dt>${k}</dt><dd class="${tom(v)}">${esc(pct(v))}</dd></div>`).join('')}${l?.max24 != null ? `<div><dt>Máxima em 24 h</dt><dd>${din(l.max24)}</dd></div>` : ''}${l?.min24 != null ? `<div><dt>Mínima em 24 h</dt><dd>${din(l.min24)}</dd></div>` : ''}</dl></div>
      ${meus.length ? `<div class="bloco"><h2>Alertas</h2>${meus.map(a => { const p0 = preco(ID), via = p0 && a.de !== a.alvo ? Math.min(0.98, Math.max(0.02, (p0 - a.de) / (a.alvo - a.de))) : 0.02; const falta = p0 ? (a.alvo / p0 - 1) * 100 : null; return `<div class="alvo${a.disparado ? ' feito' : ''}"><span><b>${a.dir === 'cima' ? 'Subir' : 'Cair'} para ${din(a.alvo)}</b><br><small class="soft">${a.disparado ? `Disparou ${esc(data(a.disparado, { hora: true }))}` : falta == null ? 'sem preço de agora' : `Faltam ${esc(num(Math.abs(falta), 1))}%`}</small></span><button type="button" data-apagar="${esc(a.id)}">Apagar</button>${a.disparado ? '' : `<span class="via" aria-hidden="true"><i style="--w:${(via * 100).toFixed(1)}%"></i></span>`}</div>`; }).join('')}</div>` : ''}
      ${mans.length ? `<div class="bloco"><h2>Manchetes</h2>${mans.map(x => `<a class="manchete" href="${esc(x.url || '#')}" target="_blank" rel="noopener noreferrer"><b>${esc(x.titulo)}</b><small>${esc(x.fonte)}</small></a>`).join('')}</div>` : ''}
      ${hist.length ? `<div class="bloco"><h2>Movimentos</h2><dl class="facts">${hist.map(t => `<div><dt>${ROTULO[t.tipo]} <span class="money">${esc(quantidade(t.qtd))}</span></dt><dd>${esc(data(t.t))}</dd></div>`).join('')}</dl></div>` : ''}`;
    for (const b of $$('[data-apagar]', raiz)) b.onclick = () => { removerAlerta(b.dataset.apagar); aviso('Alerta apagado', () => desfazer()); };
  };

  base();
  carregar();
  return {
    atualizar(ev) {
      if (ev === 'dados') { topo(); resto(); carregar(); }
      else if (ev === 'precos') { figuras(null); resto(); }
      else if (ev === 'moeda' || ev === 'oculto') { figuras(null); resto(); sig?.paint(); }
      else if (ev === 'tema') sig?.paint();
    },
    fechar() { vivo = false; seq++; }
  };
}
