/* A edição pública: histórias do Futuro, manchetes e máquinas. O site lê /hashrate/api/v3/manifest.json e confere
   o tamanho e o SHA-256 de cada arquivo antes de trocar a cópia que tem. Se algo falhar, vale a última edição
   válida que o navegador guardou e, na primeira visita sem rede, a que vai embutida no código (com a data dela). */
import { EMBUTIDA } from './embutidas.js';
import * as cache from './cache.js';

const BASE = new URL('../../api/v3/', import.meta.url);
const TEMAS = ['robos', 'agi', 'espaco'];
const ARQUIVOS = ['frontier', 'headlines', 'hardware', 'mining'];
const texto = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);

export async function sha256(buffer) {
  const h = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Limpa as histórias: só campos conhecidos, só texto, só link https. Histórias com defeito são descartadas. */
export function limparHistorias(frontier) {
  if (!frontier || frontier.schema !== 1 || !Array.isArray(frontier.stories)) throw new Error('histórias fora do formato');
  const vistas = new Set();
  const lista = [];
  for (const s of frontier.stories.slice(0, 200)) {
    const o = { id: texto(s?.id, 60), theme: s?.theme, kind: texto(s?.kind, 40), real: s?.real, day: texto(s?.day, 10), date: texto(s?.date, 40), author: texto(s?.author, 80), title: texto(s?.title, 220), lead: texto(s?.lead, 500), body: texto(s?.body, 6000), next: texto(s?.next, 1200), url: texto(s?.url, 400) };
    if (!o.id || vistas.has(o.id) || !TEMAS.includes(o.theme) || !Number.isInteger(o.real) || o.real < 1 || o.real > 4 || !o.title || !o.lead || !o.body || !o.kind || !o.date) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.day || '')) o.day = '1970-01-01';
    if (!/^https:\/\/[^\s"<>]+$/.test(o.url || '')) o.url = null;
    o.author ||= '';
    o.next ||= '';
    o.free = typeof s.free === 'boolean' ? s.free : null;
    vistas.add(o.id);
    lista.push(o);
  }
  if (!lista.length) throw new Error('nenhuma história válida');
  lista.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  /* a primeira de cada tema é a gratuita, se o arquivo não disser o contrário */
  if (lista.every(s => s.free === null)) { const dado = new Set(); for (const s of lista) { s.free = !dado.has(s.theme); dado.add(s.theme); } }
  for (const s of lista) s.free = !!s.free;
  return lista;
}
export function limparManchetes(h) {
  if (!h || h.schema !== 1 || !Array.isArray(h.items)) return [];
  return h.items.slice(0, 12).map(i => ({ id: texto(i?.id, 80), tema: ['robos', 'agi', 'espaco', 'mercado'].includes(i?.theme) ? i.theme : 'agi', titulo: texto(i?.pt, 300) || texto(i?.title, 300), fonte: texto(i?.source, 60), url: /^https:\/\//.test(i?.url || '') && i.url.length < 400 ? i.url : null, quando: Date.parse(i?.published) || null, sobre: Array.isArray(i?.about) ? i.about.filter(x => typeof x === 'string' && x.length < 12) : [] })).filter(i => i.id && i.titulo && i.fonte);
}
export function limparMaquinas(m) {
  if (!m || m.schema !== 1 || !Array.isArray(m.entries)) return [];
  return m.entries.slice(0, 100).map(e => ({ id: texto(e?.device, 40) || texto(e?.name, 60), nome: texto(e?.name, 80), marca: texto(e?.brand, 40) || '', tipo: ['ASIC', 'GPU', 'TPU'].includes(e?.kind) ? e.kind : null, watts: Number.isFinite(e?.watts) && e.watts > 0 ? e.watts : null, moeda: texto(e?.coin, 12) || '', taxa: Number.isFinite(e?.rate) ? e.rate : null, unidade: texto(e?.unit, 20) || '' })).filter(e => e.id && e.nome && e.watts);
}

async function baixar(arquivo, info) {
  if (!info || typeof info.path !== 'string' || !/^[\w.-]+\.json$/.test(info.path) || typeof info.sha256 !== 'string' || !Number.isInteger(info.bytes)) throw new Error(`manifesto sem ${arquivo}`);
  const r = await fetch(new URL(info.path, BASE), { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(`${arquivo}: ${r.status}`);
  const buf = await r.arrayBuffer();
  if (buf.byteLength !== info.bytes) throw new Error(`${arquivo}: tamanho diferente do manifesto`);
  if ((await sha256(buf)) !== info.sha256) throw new Error(`${arquivo}: SHA-256 diferente do manifesto`);
  return JSON.parse(new TextDecoder().decode(buf));
}
async function daRede() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('sem rede');
  const r = await fetch(new URL('manifest.json', BASE), { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(`manifesto: ${r.status}`);
  const man = await r.json();
  if (man?.schema !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(man.edition || '') || typeof man.files !== 'object') throw new Error('manifesto fora do formato');
  const frontier = await baixar('frontier', man.files.frontier);
  const historias = limparHistorias(frontier);
  const resto = {};
  for (const k of ARQUIVOS.slice(1)) { try { resto[k] = await baixar(k, man.files[k]); } catch { resto[k] = null; } }
  return { edicao: man.edition, geradoEm: man.generatedAt || null, historias, manchetes: limparManchetes(resto.headlines), maquinas: limparMaquinas(resto.mining), bruto: { frontier, ...resto } };
}

/** Devolve a melhor edição disponível: { edicao, geradoEm, historias, manchetes, maquinas, fonte, em }. `fonte`: rede, guardada ou embutida. */
export async function carregar() {
  try {
    const e = await daRede();
    await cache.gravar('edicao', { ...e, em: Date.now() });
    return { ...e, fonte: 'rede', em: Date.now() };
  } catch (falha) {
    const g = await cache.ler('edicao');
    if (g?.bruto) {
      try { return { edicao: g.edicao, geradoEm: g.geradoEm, historias: limparHistorias(g.bruto.frontier), manchetes: limparManchetes(g.bruto.headlines), maquinas: limparMaquinas(g.bruto.mining), fonte: 'guardada', em: g.em, falha: falha.message }; } catch { /* cópia estragada: cai para a embutida */ }
    }
    return { edicao: EMBUTIDA.edicao, geradoEm: EMBUTIDA.geradoEm, historias: limparHistorias(EMBUTIDA.frontier), manchetes: [], maquinas: limparMaquinas(EMBUTIDA.mining), fonte: 'embutida', em: null, falha: falha.message };
  }
}
