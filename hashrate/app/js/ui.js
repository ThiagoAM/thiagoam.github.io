/* Peças de tela que se repetem: escolha única, folha (diálogo), aviso com desfazer e ícones. */
import { esc } from './formato.js';

export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export { esc };
export const nodo = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
/* Os desenhos das abas são os mesmos do app: contorno quando apagada, cheio quando escolhida. */
const aba = (linha, cheio) => `<svg viewBox="0 0 28 28" aria-hidden="true"><path class="linha" d="${linha}"/><path class="cheio" fill-rule="evenodd" d="${cheio}"/></svg>`;
export const icone = {
  carteira: aba('M4 9.5h17.5L25 13v11H4zM4 9.5 19.5 4v5.5M25 14.8h-6.5v4.4H25', 'M4 8.7 20 3v5.3h1.9L25.7 12v2H17.7v6h8V25H3V9z'),
  mercado: aba('M3 21.5 10.5 12l5 5L25 5.5M18.2 5.5H25v6.8', 'M3 25v-5.3L10.4 10l5.1 5L21 8h-4.3V4h9.3v21z'),
  maquinas: aba('M4 5h16.5L24.5 9v15H4zM12.7 9.7a5 5 0 1 0 .01 0zM20.8 12.5v8', 'M3 4h18l4.6 4.5V25H3zM12.3 8.5a6 6 0 1 0 .01 0zM12.3 11.5l2 3 3 .8-2.7 1.6-.6 3.1-2-2.6-3-.5 2.5-1.9zM20 11.5v10h2v-10z'),
  futuro: aba('M14 3c6 0 9 4 8.5 9.5C22 19 18 25 14 25S6 19 5.5 12.5C5 7 8 3 14 3zM14 7c3.6 0 5.4 2.5 5 6-.4 4-2.7 8-5 8s-4.6-4-5-8c-.4-3.5 1.4-6 5-6z', 'M14 2c6.7 0 10 4.5 9.5 10.6C23 19.7 18.6 26 14 26S5 19.7 4.5 12.6C4 6.5 7.3 2 14 2zM14 6.5c-3.9 0-5.9 2.7-5.5 6.5.4 4.3 2.9 8.5 5.5 8.5s5.1-4.2 5.5-8.5c.4-3.8-1.6-6.5-5.5-6.5z'),
  mais: I('<path d="M12 5v14M5 12h14"/>'),
  voltar: I('<path d="M21 12H5M12 4.500 4.500 12l7.500 7.500"/>'),
  fechar: I('<path d="M6 6l12 12M18 6 6 18"/>'),
  olho: I('<path d="M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  olhoFechado: I('<path d="M3 3l18 18"/><path d="M10.500 6a10 10 0 0 1 1.500-.1c6.500 0 10 6.100 10 6.100a17 17 0 0 1-3.200 3.800M6.600 7.200A17 17 0 0 0 2 12s3.500 6.500 10 6.500a9.500 9.500 0 0 0 4-.9"/>'),
  baixo: I('<path d="M12 3v17M4.500 12.500 12 20l7.500-7.500"/>'),
  atualizar: I('<path d="M20 11a8 8 0 1 0-1.500 5.500M20 4v7h-7"/>')
};

/* ---------- escolha única ---------- */
/** `el` ganha botões com aria-pressed e uma tira que desliza até o escolhido. Devolve uma função para trocar o valor sem disparar `aoMudar`. */
export function escolha(el, lista, valor, aoMudar, rotulo) {
  el.classList.add('choice');
  el.setAttribute('role', 'group');
  if (rotulo) el.setAttribute('aria-label', rotulo);
  el.innerHTML = '<i></i>' + lista.map(([v, t]) => `<button type="button" data-v="${esc(v)}">${esc(t)}</button>`).join('');
  const tira = $('i', el);
  const mostrar = v => {
    for (const b of $$('button', el)) b.setAttribute('aria-pressed', String(b.dataset.v === String(v)));
    const b = $$('button', el).find(x => x.dataset.v === String(v));
    if (b?.offsetWidth) { tira.style.width = b.offsetWidth + 'px'; tira.style.translate = b.offsetLeft + 'px 0'; }
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => mostrar(valor)).observe(el);
  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === String(valor)) return;
    valor = b.dataset.v; mostrar(valor); aoMudar(valor);
  };
  mostrar(valor);
  return v => { valor = v; mostrar(v); };
}

/* ---------- folha (diálogo) ---------- */
let folhaAtual = null;
/** Abre uma folha: de baixo no celular, no centro no computador. `corpo` é HTML já escapado por quem chama. */
export function abrirFolha(titulo, corpo, { classe = '', aoFechar } = {}) {
  const d = $('#folha');
  fecharFolha(true);
  d.className = classe;
  d.innerHTML = `<div class="folha-caixa"><header class="folha-cab"><h2 id="folha-titulo">${esc(titulo)}</h2><button type="button" class="folha-x" data-fechar aria-label="Fechar">${icone.fechar}</button></header><div class="folha-corpo">${corpo}</div></div>`;
  folhaAtual = { aoFechar };
  d.onclick = e => { if (e.target === d || e.target.closest('[data-fechar]')) fecharFolha(); };
  d.oncancel = e => { e.preventDefault(); fecharFolha(); };
  if (!d.open) d.showModal();
  const primeiro = $('[autofocus]', d) || $('input,select,textarea,button:not(.folha-x)', d);
  primeiro?.focus({ preventScroll: true });
  return d;
}
export function fecharFolha(silencioso = false) {
  const d = $('#folha');
  const f = folhaAtual;
  folhaAtual = null;
  if (d.open) d.close();
  d.innerHTML = '';
  if (!silencioso) f?.aoFechar?.();
}
export const folhaAberta = () => $('#folha').open;

/* ---------- avisos ---------- */
let sumir;
/** Um aviso curto na parte de baixo. Com `desfazer`, mostra o botão. Leitores de tela recebem o texto. */
export function aviso(texto, desfazer) {
  const caixa = $('#avisos');
  caixa.innerHTML = '';
  const el = nodo(`<div class="aviso"><span>${esc(texto)}</span>${desfazer ? '<button type="button">Desfazer</button>' : ''}</div>`);
  caixa.append(el);
  clearTimeout(sumir);
  sumir = setTimeout(() => el.remove(), desfazer ? 7000 : 5200);
  if (desfazer) $('button', el).onclick = () => { desfazer(); el.remove(); };
}

let falando;
/** Diz algo só para leitores de tela, sem barulho: serve para a leitura de um ponto do gráfico. */
export function anunciar(texto) {
  clearTimeout(falando);
  falando = setTimeout(() => { $('#anuncio').textContent = texto; }, 350);
}
