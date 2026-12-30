/* Futuro: três cenas vivas (AGI, Robôs, Espaço) e, sobre cada uma, as histórias da edição pública.
   No celular a folha de notícias sobe sozinha até a primeira notícia e se arrasta para cima e para baixo.
   No computador a cena fica de um lado e as histórias do outro. */
import { app } from '../estado.js';
import { palco, acts, cores, preparar } from '../../../js/palco.js';
import { calm, clamp } from '../../../js/ink.js';
import { esc, icone, $, $$ } from '../ui.js';
import { data } from '../formato.js';
import { spot } from '../../../js/charts.js';

const TEMAS = ['agi', 'robos', 'espaco'];
const NOMES = { agi: 'AGI', robos: 'Robôs', espaco: 'Espaço' };
const PROVA = ['', 'Opinião', 'Promessa', 'Medido', 'Aconteceu e dá para conferir'];
const PROVA_LONGA = ['', 'Alguém defende a ideia, sem prova até aqui.', 'Uma empresa prometeu. Falta ver funcionando.', 'Há medidas publicadas, ainda longe do dia a dia.', 'Já aconteceu e dá para conferir na fonte.'];
let leafAtual = 0;
const largo = matchMedia('(min-width: 900px)');

const prova = s => `<span class="proof" style="--r:${s.real}"><i></i>${esc(s.kind)}${s.free ? '' : '<em>Pro</em>'}</span>`;
const historias = () => app.edicao?.historias || [];
const notaEdicao = () => {
  const e = app.edicao;
  if (!e) return '';
  const dia = data(Date.parse(e.edicao + 'T12:00:00'));
  if (e.fonte === 'rede') return `Edição de ${dia}.`;
  if (e.fonte === 'guardada') return `Edição de ${dia}, a última que este navegador guardou. Não consegui buscar uma mais nova agora.`;
  return `Edição de ${dia}, a que vem junto com o site. Não consegui buscar uma mais nova agora.`;
};

export function futuro(raiz, aberto) {
  const inicial = Math.max(0, TEMAS.indexOf(aberto));
  if (aberto && inicial >= 0) leafAtual = inicial;
  let vivo = true, leaf = leafAtual, p = null;
  const fold = { raf: 0, timer: 0, touch: false, drag: null, moved: false, owed: false, dir: 0, was: 0 };

  const html = () => `<canvas id="cena" role="img" aria-label="${esc(acts[leaf].alt)}"></canvas>
    <nav class="abas-futuro" aria-label="Temas do Futuro">${acts.map((t, i) => `<button type="button" data-i="${i}">${esc(t.name)}</button>`).join('')}</nav>
    <div class="pager">${acts.map((t, i) => {
      const mine = historias().filter(s => s.theme === t.id);
      return `<article class="leaf" aria-label="${esc(t.name)}" data-i="${i}"><div class="window">${mine[0] ? `<button type="button" class="more" aria-label="Ler as notícias: ${esc(mine[0].title)}"><span>${esc(mine[0].title)}</span>${icone.baixo}</button>` : ''}</div>
        <div class="deep"><i class="grab"></i><div>${mine.map(s => `<a class="tale" draggable="false" href="#/historia/${esc(s.id)}">${prova(s)}<b>${esc(s.title)}</b><p>${esc(s.lead)}</p><small>${esc(s.author)}${s.author ? ', ' : ''}${esc(s.date)}</small></a>`).join('') || '<p class="tale-vazia">Sem histórias neste tema na edição de hoje.</p>'}</div>
        <p class="nota-edicao">${esc(notaEdicao())}</p><div style="height:34px"></div></div></article>`;
    }).join('')}</div>`;

  raiz.innerHTML = `<section class="futuro" id="futuro"><h1 class="sr">Futuro</h1>${html()}</section>`;
  const secao = $('#futuro', raiz), cena = $('#cena', raiz), pager = $('.pager', raiz);
  const leaves = $$('.leaf', raiz), marks = $$('.abas-futuro button', raiz), cab = $('.abas-futuro', raiz);
  p = palco(cena, { topo: 64, pe: 0 });
  preparar();

  /** A altura da primeira notícia: ela inteira e o começo da seguinte, para mostrar que há mais. */
  const peek = l => { if (!l.peek && l.clientHeight) { const t = $('.tale', l); l.peek = t ? Math.round(Math.min(l.clientHeight * 0.56, t.offsetTop + t.offsetHeight + 36)) : 0; } return l.peek || 0; };
  const abertura = l => l.clientHeight - cab.offsetHeight + 37;
  const parar = () => { cancelAnimationFrame(fold.raf); clearTimeout(fold.timer); fold.raf = 0; };
  /** Leva a folha até uma altura, com o peso de um papel que chega e assenta. */
  function deslizar(l, to, ms = 640) {
    parar();
    const from = l.scrollTop, t0 = performance.now();
    const fim = () => { fold.raf = 0; l.scrollTop = to; fold.owed = false; barra(); };
    if (calm.matches || Math.abs(to - from) < 2) return fim();
    const passo = now => { const t = clamp((now - t0) / ms), e = t < 1 ? 1 - Math.exp(-5.4 * t) * (Math.cos(5 * t) + 1.08 * Math.sin(5 * t)) : 1; l.scrollTop = from + (to - from) * e; if (t < 1) fold.raf = requestAnimationFrame(passo); else fim(); };
    fold.raf = requestAnimationFrame(passo);
  }
  const barra = () => {
    const l = leaves[leaf], y = l.scrollTop, fundo = y > l.clientHeight - 150;
    secao.style.setProperty('--behind', fundo ? 'var(--ground)' : cores.fundo[leaf]);
    secao.style.setProperty('--bar', fundo ? 'var(--paper)' : cores.texto[leaf]);
    l.classList.toggle('full', !largo.matches && y < 2 && !fold.raf && !fold.owed);
    cena.style.transform = largo.matches ? '' : `translateY(${-Math.max(0, Math.min(y, l.clientHeight) - peek(l)) * 0.3}px)`;
    p.cobrir(largo.matches ? 0 : Math.min(y, peek(l)), cab.offsetHeight);
  };
  const trocar = i => {
    leaf = leafAtual = i;
    marks.forEach((m, k) => (k === i ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current')));
    leaves.forEach((l, k) => { l.inert = k !== i; l.classList.toggle('ativo', k === i); if (k !== i) { l.scrollTop = 0; l.classList.remove('full'); } });
    cena.setAttribute('aria-label', acts[i].alt);
    try { history.replaceState(null, '', `#/futuro/${TEMAS[i]}`); } catch { /* sem histórico */ }
    barra();
  };
  const ir = i => {
    if (largo.matches) { trocar(i); p.ir(i); return; }
    pager.scrollTo({ left: i * pager.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  /** Chegou num tema: deixa a cena aparecer inteira e então sobe a primeira notícia. */
  const chegar = (espera = 700) => {
    parar();
    const l = leaves[leaf], i = leaf, t0 = performance.now();
    if (largo.matches) { fold.owed = false; return barra(); }
    fold.owed = true; fold.dir = 0;
    if (calm.matches) return deslizar(l, peek(l));
    const olha = now => {
      if (!vivo || leaf !== i) { fold.raf = 0; return; }
      /* espera a passagem acabar */
      const assentou = p.assentada && Math.abs(pager.scrollLeft - i * pager.clientWidth) < 2 && p.tempo > 0.3;
      if (document.hidden || fold.touch || fold.drag || now - t0 < espera || (!assentou && now - t0 < 5000)) fold.raf = requestAnimationFrame(olha); else deslizar(l, peek(l), 760);
    };
    fold.raf = requestAnimationFrame(olha);
    barra();
  };
  /** Solta no meio do caminho entre a cena inteira e a primeira notícia: termina no rumo do gesto. */
  const encaixar = () => {
    clearTimeout(fold.timer);
    fold.timer = setTimeout(() => {
      const l = leaves[leaf], y = l.scrollTop, pk = peek(l);
      if (largo.matches || fold.touch || fold.raf || fold.drag) return;
      if (y < 2 || y >= pk - 1) return barra();
      deslizar(l, fold.dir < 0 ? (y < pk * 0.86 ? 0 : pk) : y > pk * 0.12 ? pk : 0, 420);
    }, 90);
  };
  /** A pessoa pegou a folha: daqui em diante é ela quem decide a altura. */
  const pegar = () => { if (fold.raf) parar(); fold.owed = false; barra(); };

  pager.addEventListener('scroll', () => {
    if (largo.matches) return;
    const x = pager.scrollLeft / pager.clientWidth;
    p.seguir(x);
    const i = clamp(Math.round(x), 0, acts.length - 1);
    if (i !== leaf) { fold.owed = true; trocar(i); chegar(700); }
  }, { passive: true });
  marks.forEach((m, i) => (m.onclick = () => ir(i)));
  const teclas = e => {
    if (document.getElementById('folha').open || e.altKey || e.ctrlKey || e.metaKey) return;
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], q = { ArrowUp: -1, ArrowDown: 1 }[e.key], l = leaves[leaf];
    if (d && !e.target.closest('input,select,textarea')) return ir(clamp(leaf + d, 0, acts.length - 1));
    if (!q || largo.matches) return;
    e.preventDefault(); pegar();
    const y = l.scrollTop, paradas = [0, peek(l), abertura(l)];
    const to = q > 0 ? paradas.find(s => s > y + 4) ?? y + 180 : y > abertura(l) + 4 ? Math.max(abertura(l), y - 180) : [...paradas].reverse().find(s => s < y - 4) ?? 0;
    deslizar(l, to, 420);
  };
  document.addEventListener('keydown', teclas);
  leaves.forEach(l => {
    l.addEventListener('scroll', () => {
      if (l !== leaves[leaf]) return;
      const y = l.scrollTop;
      if (Math.abs(y - fold.was) > 0.5) { fold.dir = y - fold.was; fold.was = y; }
      if (fold.touch && fold.owed && y > 4) pegar();
      barra(); encaixar();
    }, { passive: true });
    const mais = $('.more', l);
    if (mais) mais.onclick = () => deslizar(l, abertura(l), 620);
  });
  pager.addEventListener('touchstart', () => { fold.touch = true; if (fold.raf && !fold.owed) parar(); else if (leaves[leaf].scrollTop > 4) pegar(); }, { passive: true });
  for (const k of ['touchend', 'touchcancel']) pager.addEventListener(k, e => { if (e.touches.length) return; fold.touch = false; encaixar(); }, { passive: true });
  pager.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) pegar(); }, { passive: true });

  /* mouse: o cursor mexe na cena, e arrastar vale como o toque (para os lados troca de tema, para cima e para baixo leva a folha) */
  const unidade = () => pager.getBoundingClientRect().width / pager.offsetWidth || 1;
  const solta = () => {
    const g = fold.drag; fold.drag = null; pager.classList.remove('held');
    if (g?.axis !== 'y') return;
    const l = leaves[leaf], y = l.scrollTop, pk = peek(l), to = Math.max(0, y + g.v * 160);
    fold.dir = g.v || fold.dir;
    if (y < pk) encaixar(); else if (Math.abs(g.v) > 0.15) deslizar(l, to < pk ? (g.v < 0 && to < pk * 0.86 ? 0 : pk) : to, 360);
  };
  pager.addEventListener('pointerdown', e => { fold.moved = false; if (e.pointerType === 'mouse' && !e.button && !largo.matches && !e.target.closest('button.more')) fold.drag = { x: e.clientX, y: e.clientY, top: leaves[leaf].scrollTop, at: e.timeStamp, last: e.clientY, v: 0 }; });
  pager.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const g = fold.drag;
    p.cursor(!g?.axis && e.target.closest('.window') && !e.target.closest('.more') ? spot(e, cena) : null);
    if (!g) return;
    const [dx, dy] = [(e.clientX - g.x) / unidade(), (e.clientY - g.y) / unidade()];
    if (!g.axis) { if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return; g.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; fold.moved = true; pager.setPointerCapture(e.pointerId); pager.classList.add('held'); if (g.axis === 'y') pegar(); }
    if (g.axis === 'y') { const dt = Math.max(1, e.timeStamp - g.at); g.v = g.v * 0.6 + ((g.last - e.clientY) / unidade() / dt) * 0.4; g.at = e.timeStamp; g.last = e.clientY; leaves[leaf].scrollTop = g.top - dy; }
    else if (Math.abs(dx) > 46) { ir(clamp(leaf + (dx < 0 ? 1 : -1), 0, acts.length - 1)); solta(); }
  });
  pager.addEventListener('pointerup', solta);
  pager.addEventListener('pointercancel', solta);
  pager.addEventListener('pointerleave', () => p.cursor(null));
  pager.addEventListener('click', e => { if (fold.moved) { e.preventDefault(); e.stopPropagation(); fold.moved = false; } }, true);
  /* no computador a cena está do lado: o cursor sobre ela mexe nela */
  cena.addEventListener('pointermove', e => { if (largo.matches && e.pointerType === 'mouse') p.cursor(spot(e, cena)); });
  cena.addEventListener('pointerleave', () => p.cursor(null));

  const medir = () => { leaves.forEach(x => { x.peek = 0; }); if (!largo.matches) pager.scrollLeft = leaf * pager.clientWidth; barra(); p.redesenhar(); };
  const ro = new ResizeObserver(medir);
  ro.observe(secao);
  largo.addEventListener('change', medir);

  /* abre no tema pedido: a câmera já começa lá */
  leaves[leaf].scrollTop = fold.was = 0;
  trocar(leaf);
  p.ir(leaf, true);
  requestAnimationFrame(() => { pager.scrollLeft = leaf * pager.clientWidth; chegar(); });

  return {
    fechar() { vivo = false; ro.disconnect(); parar(); largo.removeEventListener('change', medir); document.removeEventListener('keydown', teclas); }
  };
}

/* ---------- uma história ---------- */
export function historia(raiz, id) {
  const s = historias().find(x => x.id === id);
  if (!s) {
    if (!app.edicao) { raiz.innerHTML = '<div class="tela-leitura"><p class="vazio">Abrindo a edição…</p></div>'; const vez = () => { if (app.edicao) historia(raiz, id); }; return { atualizar: ev => ev === 'edicao' && vez() }; }
    raiz.innerHTML = `<div class="tela-leitura"><a class="voltar" href="#/futuro">${icone.voltar}Futuro</a><p class="vazio">Não achei essa história na edição de hoje. <a class="texto-link" href="#/futuro">Ver todas</a></p></div>`;
    return;
  }
  const i = TEMAS.indexOf(s.theme), tema = acts[i];
  raiz.innerHTML = `<article class="tela-leitura historia" style="--g:${tema.ground};--l:#f5f0e6">
    <a class="voltar" href="#/futuro/${s.theme}">${icone.voltar}${esc(NOMES[s.theme])}</a>
    <div class="faixa-tema"><span>${esc(NOMES[s.theme])}</span>${prova(s)}</div>
    <h1 class="big">${esc(s.title)}</h1>
    <p class="chamada">${esc(s.lead)}</p>
    <p class="fonte-hist">${esc(s.author)}${s.author ? ', ' : ''}${esc(s.date)}</p>
    ${s.free ? `<div class="corpo">${esc(s.body).split(/\n\n+/).map(t => `<p>${t}</p>`).join('')}</div>
      ${s.next ? `<div class="falta" style="background:var(--g);color:var(--l)"><h2>O que ainda falta ver</h2><p>${esc(s.next)}</p></div>` : ''}
      <div class="bloco"><h2>Quão concreto é isso?</h2><div class="proof grande" style="--r:${s.real}"><i></i></div><p class="soft" style="margin-top:8px">${esc(PROVA[s.real])}. ${esc(PROVA_LONGA[s.real])}</p></div>`
    : `<div class="pro-aviso"><h2>O texto completo está no Pro do app</h2><p>Aqui você vê o título, a chamada e a fonte. O resumo, o que ainda falta ver e a leitura de cada história ficam no Pro, dentro do app. Não há compra na versão web.</p><div class="acoes"><a class="slab" href="#/app">Ver o que tem no app</a></div></div>
      <div class="bloco"><h2>Quão concreto é isso?</h2><div class="proof grande" style="--r:${s.real}"><i></i></div><p class="soft" style="margin-top:8px">${esc(PROVA[s.real])}. ${esc(PROVA_LONGA[s.real])}</p></div>`}
    ${s.url ? `<div class="bloco"><a class="slab quiet" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Ler na fonte</a><p class="nota" style="margin-top:10px">Abre ${esc(new URL(s.url).hostname)} em outra aba.</p></div>` : ''}
    <p class="nota nota-edicao" style="margin-top:20px">${esc(notaEdicao())}</p></article>`;
  return {};
}
