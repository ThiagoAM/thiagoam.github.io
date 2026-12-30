/* O app: o que existe só no app e onde baixar. O texto muda conforme a versão nova já esteja ou não na loja (config.js). */
import { APP_NOVO_NA_LOJA, LOJA } from '../../../config.js';
import { titulo } from '../componentes.js';

export function sobre(raiz) {
  raiz.innerHTML = `${titulo('O app')}
    <div class="duas-colunas"><div>
    <p class="lead">${APP_NOVO_NA_LOJA ? 'O Hashrate está na App Store, com tudo o que a versão web faz e mais.' : 'O app novo está chegando. A App Store ainda tem a versão 3.2.0, com o visual antigo.'}</p>
    <div class="acoes"><a class="slab" href="${LOJA}" target="_blank" rel="noopener noreferrer">${APP_NOVO_NA_LOJA ? 'Baixar na App Store' : 'Ver a versão atual na App Store'}</a></div>
    ${APP_NOVO_NA_LOJA ? '' : '<p class="nota" style="margin-top:12px">O link leva à versão atual da loja. O visual e os recursos desta versão web ainda não estão nela.</p>'}
    </div><div>
    <div class="bloco" style="padding-top:0"><h2>O que só o app faz</h2><ul class="lista-fontes">
      <li><b>Leitura automática de pools.</b> <span>Você conecta a pool e o app lê as máquinas. Na web, o cadastro é manual.</span></li>
      <li><b>Ações e ETFs.</b> <span>As fontes de preço delas não deixam o navegador ler direto.</span></li>
      <li><b>Alertas com o app fechado.</b> <span>Na web, o alerta só vale com a página aberta.</span></li>
      <li><b>Widgets e Apple Watch.</b></li>
      <li><b>Pro.</b> <span>Compra única, dentro do app. Libera o texto completo das histórias do Futuro e os limites maiores. Não há compra na web.</span></li>
    </ul></div></div></div>`;
}
