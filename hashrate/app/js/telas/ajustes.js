/* Ajustes: aparência, moeda, valores, dados (exportar, importar, apagar) e de onde vêm os preços. */
import { app, ajustar, brlPorUsd, atualizarMercado } from '../estado.js';
import { PALETTES, tones } from '../../../js/tema.js';
import { armazem, exportar, examinar, substituir, apagarTudo, desfazer } from '../armazem.js';
import { apagarTudo as apagarCache } from '../cache.js';
import { saude, nomes } from '../precos.js';
import { resumo } from '../dados.js';
import { esc, escolha, aviso, $ } from '../ui.js';
import { titulo } from '../componentes.js';
import { num, data, idade } from '../formato.js';

const FONTES = [
  ['coingecko', 'CoinGecko', 'preços, variações e históricos', 'https://www.coingecko.com/'],
  ['coinpaprika', 'CoinPaprika', 'reserva dos preços', 'https://coinpaprika.com/'],
  ['coinbase', 'Coinbase', 'reserva dos históricos', 'https://exchange.coinbase.com/'],
  ['frankfurter', 'Frankfurter', 'câmbio entre dólar e real', 'https://frankfurter.dev/'],
  ['eraapi', 'open.er-api.com', 'reserva do câmbio', 'https://www.exchangerate-api.com/']
];

export function ajustes(raiz) {
  const render = () => {
    const a = app.ajustes, r = resumo(armazem.dados), c = app.cambio;
    raiz.innerHTML = `${titulo('Ajustes')}
    <section class="grupo-ajustes"><h2>Aparência</h2><div id="modo"></div>
      <div class="inks" id="inks" role="group" aria-label="Tema de cor">${PALETTES.map(p => { const t = tones(p.id, document.documentElement.dataset.mode); return `<button type="button" data-id="${p.id}" aria-pressed="${a.tema === p.id}"><i style="--g:${t.ground};--a:${t.accent};--p:${t.paper}"></i><span>${esc(p.name)}</span></button>`; }).join('')}</div></section>
    <section class="grupo-ajustes"><h2>Moeda</h2><p>${c ? `Os preços vêm em reais. Em dólar, o app converte pelo câmbio de ${esc(data(Date.parse(c.dados.dia + 'T12:00:00')))}: R$ ${esc(num(c.dados.brlPorUsd, 4))} por dólar.` : 'Sem o câmbio de hoje só dá para mostrar em reais. Ele chega quando o serviço responder.'}</p><div id="moeda"></div></section>
    <section class="grupo-ajustes"><h2>Valores</h2><p>Esconder troca os valores em dinheiro por uma tarja nas telas. Os gráficos continuam mostrando a forma.</p><div id="oculto"></div></section>
    <section class="grupo-ajustes"><h2>Seus dados</h2>
      <p>${armazem.situacao === 'vazio-sem-gravar' ? 'Este navegador não deixa guardar dados. O que você registrar vale até fechar a aba.' : 'Tudo fica só neste navegador, sem conta e sem servidor. Se você limpar os dados do site, a carteira some. Exporte um arquivo para guardar uma cópia.'} Hoje: ${r.movs} registros em ${r.ativos} moedas, ${r.alertas} alertas, ${r.guardados} guardados e ${r.maquinas} máquinas.</p>
      <div class="acoes"><button type="button" class="slab" id="exportar">Exportar arquivo</button><label class="slab quiet" for="importar" tabindex="0" id="rotulo-importar">Importar arquivo</label><input id="importar" type="file" accept="application/json,.json" class="sr"></div>
      <div id="importacao" aria-live="polite"></div>
      <div class="acoes"><button type="button" class="slab quiet" id="apagar">Apagar todos os meus dados</button></div><div id="confirma-apagar" aria-live="polite"></div></section>
    <section class="grupo-ajustes"><h2>De onde vêm os preços</h2><p>O navegador pede direto a estes serviços, sem chave e sem passar por servidor nosso. Cada um vê o seu endereço de internet, como qualquer site.</p>
      <ul class="lista-fontes">${FONTES.map(([id, nome, para, url]) => { const ate = saude.pausadoAte(id); return `<li><b><a class="texto-link" href="${url}" target="_blank" rel="noopener noreferrer">${nome}</a></b> <span>${para}${ate > Date.now() ? '. Em pausa por limite de consultas' : ''}</span></li>`; }).join('')}</ul>
      <p style="margin-top:12px">${app.mercado ? `Último preço: ${esc(nomes[app.mercado.fonte] || app.mercado.fonte)}, ${esc(idade(app.mercado.em))}.` : 'Ainda sem preços.'} ${app.edicao ? `Histórias do Futuro: edição de ${esc(data(Date.parse(app.edicao.edicao + 'T12:00:00')))}${app.edicao.fonte === 'rede' ? '' : app.edicao.fonte === 'guardada' ? ' (cópia guardada)' : ' (a que vem com o site)'}.` : ''}</p>
      <div class="acoes"><button type="button" class="slab quiet" id="atualizar">Atualizar preços agora</button><button type="button" class="slab quiet" id="limpar-cache">Limpar cópias de preços</button></div></section>
    <section class="grupo-ajustes"><h2>Sobre</h2><p><a class="texto-link" href="../privacidade/">Privacidade</a> · <a class="texto-link" href="../suporte/">Suporte</a> · <a class="texto-link" href="#/app">O app</a></p></section>`;
    escolha($('#modo', raiz), [['auto', 'Automático'], ['dark', 'Escuro'], ['light', 'Claro']], a.modo, v => ajustar({ modo: v }), 'Aparência');
    escolha($('#moeda', raiz), [['BRL', 'Reais'], ['USD', 'Dólares']], a.moeda, v => ajustar({ moeda: v }), 'Moeda');
    escolha($('#oculto', raiz), [['nao', 'Mostrar'], ['sim', 'Esconder']], a.oculto ? 'sim' : 'nao', v => ajustar({ oculto: v === 'sim' }), 'Valores');
    $('#inks', raiz).onclick = e => { const b = e.target.closest('button'); if (b) ajustar({ tema: b.dataset.id }); };
    $('#exportar', raiz).onclick = baixar;
    $('#importar', raiz).onchange = importar;
    $('#rotulo-importar', raiz).onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#importar', raiz).click(); } };
    $('#apagar', raiz).onclick = pedirApagar;
    $('#atualizar', raiz).onclick = () => { atualizarMercado(true); aviso('Atualizando os preços'); };
    $('#limpar-cache', raiz).onclick = async () => { await apagarCache(); aviso('Cópias de preços apagadas. Elas voltam no próximo pedido.'); };
  };
  function baixar() {
    const blob = new Blob([exportar()], { type: 'application/json' });
    const url = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = url; l.download = `hashrate-web-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    aviso('Arquivo exportado');
  }
  async function importar(e) {
    const caixa = $('#importacao', raiz), f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 8e6) { caixa.innerHTML = '<p class="erro" role="alert">O arquivo é grande demais para ser do Hashrate.</p>'; return; }
    let texto;
    try { texto = await f.text(); } catch { caixa.innerHTML = '<p class="erro" role="alert">Não consegui ler o arquivo.</p>'; return; }
    const r = examinar(texto);
    if (!r.ok) { caixa.innerHTML = `<p class="erro" role="alert">Não importei nada. ${esc(r.erro)}</p>`; return; }
    const s = resumo(r.dados);
    caixa.innerHTML = `<div class="confirmar"><p>O arquivo tem ${s.movs} registros em ${s.ativos} moedas, ${s.alertas} alertas, ${s.guardados} guardados e ${s.maquinas} máquinas. Importar <b>troca</b> o que há agora neste navegador (${resumo(armazem.dados).movs} registros).</p><div class="acoes"><button type="button" class="slab" id="ok-imp">Trocar pelos dados do arquivo</button><button type="button" class="slab quiet" id="no-imp">Cancelar</button></div></div>`;
    $('#ok-imp', raiz).onclick = () => { const x = substituir(r.dados); if (!x.ok) { caixa.innerHTML = `<p class="erro" role="alert">${esc(x.erro)}</p>`; return; } caixa.innerHTML = ''; aviso('Dados importados', () => desfazer()); };
    $('#no-imp', raiz).onclick = () => { caixa.innerHTML = ''; };
    $('#ok-imp', raiz).focus();
  }
  function pedirApagar() {
    const caixa = $('#confirma-apagar', raiz);
    caixa.innerHTML = `<div class="confirmar"><p>Isto apaga os ${resumo(armazem.dados).movs} registros, os alertas, os guardados e as máquinas guardados neste navegador. Não dá para desfazer. Exporte antes, se quiser uma cópia.</p><div class="acoes"><button type="button" class="slab" id="ok-ap">Apagar tudo</button><button type="button" class="slab quiet" id="no-ap">Cancelar</button></div></div>`;
    $('#no-ap', raiz).onclick = () => { caixa.innerHTML = ''; $('#apagar', raiz).focus(); };
    $('#ok-ap', raiz).onclick = () => { apagarTudo(); aviso('Dados apagados'); };
    $('#no-ap', raiz).focus();
  }
  render();
  return { atualizar(ev) { if (ev === 'dados' || ev === 'moeda' || ev === 'tema' || ev === 'edicao') { const y = raiz.parentElement?.scrollTop, foco = document.activeElement?.id; render(); if (y) raiz.parentElement.scrollTop = y; if (foco) $('#' + foco, raiz)?.focus(); } } };
}
