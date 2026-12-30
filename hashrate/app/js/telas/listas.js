/* Atividade (os registros), Alertas e Guardados. */
import { app, preco } from '../estado.js';
import { armazem, removerMov, removerAlerta, desfazer } from '../armazem.js';
import { movsAtuais } from '../exemplo.js';
import { moeda } from '../catalogo.js';
import { dinheiro, quantidade, data, num } from '../formato.js';
import { esc, aviso, $ } from '../ui.js';
import { din, titulo, linhaAtivo, pintarMinigraficos } from '../componentes.js';
import { abrirRegistrar, abrirAlerta } from './registrar.js';

const ROTULO = { compra: 'Compra', venda: 'Venda', recebimento: 'Recebimento' };

export function atividade(raiz) {
  const render = () => {
    const movs = [...movsAtuais()].sort((a, b) => b.t - a.t);
    raiz.innerHTML = `${titulo('Atividade')}${app.exemplo ? '<div class="faixa-exemplo" role="note"><b>Dados de exemplo.</b><span>Nada disso é seu e não dá para apagar daqui.</span></div>' : ''}
      ${movs.length ? `<div class="lista-mov">${movs.map(t => `<div class="mov"><span><b>${ROTULO[t.tipo]} de ${esc(quantidade(t.qtd))} ${esc(t.ativo)}</b><small>${esc(data(t.t, { hora: true }))}${t.tipo !== 'recebimento' ? `, a ${esc(dinheiro(t.preco))}` : ''}</small></span><span class="money">${t.tipo !== 'recebimento' ? esc(dinheiro(t.qtd * t.preco)) : ''}</span>${app.exemplo ? '<span></span>' : `<button type="button" class="x" data-id="${esc(t.id)}" aria-label="Apagar ${ROTULO[t.tipo].toLowerCase()} de ${esc(quantidade(t.qtd))} ${esc(t.ativo)}">Apagar</button>`}</div>`).join('')}</div>` : '<p class="vazio">Nada registrado ainda. O que você registrar aparece aqui, do mais novo para o mais antigo.</p>'}
      <div class="acoes"><button type="button" class="slab" id="novo">Registrar<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>
      <p class="fonte">Para guardar uma cópia ou levar a carteira a outro navegador, use Exportar nos <a class="texto-link" href="#/ajustes">Ajustes</a>.</p>`;
    $('#novo', raiz).onclick = () => abrirRegistrar();
    raiz.onclick = e => {
      const b = e.target.closest('.x'); if (!b) return;
      const r = removerMov(b.dataset.id);
      if (!r.ok) { aviso(r.erro); return; }
      aviso('Registro apagado', () => desfazer());
    };
  };
  render();
  return { atualizar(ev) { if (ev === 'dados' || ev === 'moeda' || ev === 'oculto') render(); } };
}

export function alertas(raiz) {
  const linha = a => {
    const p = preco(a.ativo), via = p && a.de !== a.alvo ? Math.min(0.98, Math.max(0.02, (p - a.de) / (a.alvo - a.de))) : 0.02, falta = p ? (a.alvo / p - 1) * 100 : null;
    return `<div class="alvo${a.disparado ? ' feito' : ''}"><span><a class="texto-link" href="#/ativo/${esc(a.ativo)}"><b>${esc(a.ativo)}</b></a> <b>${a.dir === 'cima' ? 'subir' : 'cair'} para ${din(a.alvo)}</b><br><small class="soft">${a.disparado ? `Disparou em ${esc(data(a.disparado, { hora: true }))}` : falta == null ? 'sem preço de agora' : `Faltam ${esc(num(Math.abs(falta), 1))}% (agora ${esc(dinheiro(p))})`}</small></span><button type="button" data-id="${esc(a.id)}" aria-label="Apagar alerta de ${esc(a.ativo)}">Apagar</button>${a.disparado ? '' : `<span class="via" aria-hidden="true"><i style="--w:${(via * 100).toFixed(1)}%"></i></span>`}</div>`;
  };
  const render = () => {
    const l = armazem.dados.alertas, ativos = l.filter(a => !a.disparado), feitos = l.filter(a => a.disparado);
    raiz.innerHTML = `${titulo('Alertas')}
      ${ativos.length ? ativos.map(linha).join('') : '<p class="vazio">Nenhum alerta ligado. O primeiro leva cinco segundos.</p>'}
      ${feitos.length ? `<div class="bloco"><h2>Já dispararam</h2>${feitos.map(linha).join('')}</div>` : ''}
      <div class="acoes"><button type="button" class="slab" id="novo">Novo alerta<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>
      <p class="fonte">Na web, o alerta só vale com esta página aberta: a checagem acontece a cada atualização de preços. Cada alerta avisa uma vez. Para ser avisado com o navegador fechado, use o app.</p>`;
    $('#novo', raiz).onclick = () => abrirAlerta($('[data-ativo]', raiz)?.dataset.ativo || 'BTC');
    raiz.onclick = e => { const b = e.target.closest('button[data-id]'); if (!b) return; removerAlerta(b.dataset.id); aviso('Alerta apagado', () => desfazer()); };
  };
  render();
  return { atualizar(ev) { if (ev === 'dados' || ev === 'precos' || ev === 'moeda' || ev === 'oculto') render(); } };
}

export function guardados(raiz) {
  const render = () => {
    const l = armazem.dados.guardados;
    raiz.innerHTML = `${titulo('Guardados')}
      ${l.length ? `<div class="linhas" id="lista">${l.map(id => linhaAtivo(id, { mini: true })).join('')}</div>` : `<p class="vazio">Você ainda não guardou nenhuma moeda. Abra uma moeda no <a class="texto-link" href="#/mercado">Mercado</a> e toque em Guardar.</p>`}`;
    pintarMinigraficos(raiz);
  };
  render();
  return { atualizar(ev) { if (['dados', 'precos', 'moeda', 'oculto', 'tema'].includes(ev)) render(); } };
}
