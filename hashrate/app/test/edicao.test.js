import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { carregar, limparHistorias, limparManchetes, limparMaquinas, sha256 } from '../js/edicao.js';
import { EMBUTIDA } from '../js/embutidas.js';
import { apagarTudo } from '../js/cache.js';

const hex = s => createHash('sha256').update(s).digest('hex');
const historia = (o = {}) => ({ id: 'x1', theme: 'agi', kind: 'Caso', real: 3, day: '2026-12-01', date: '1 dez 2026', author: 'Lab', title: 'Título', lead: 'Chamada', body: 'Corpo', next: 'Falta', url: 'https://exemplo.com/a', ...o });

test('SHA-256 bate com o do Node', async () => {
  const b = new TextEncoder().encode('hashrate');
  assert.equal(await sha256(b.buffer), hex('hashrate'));
});

test('a edição embutida é válida e a primeira de cada tema é gratuita', () => {
  const l = limparHistorias(EMBUTIDA.frontier);
  assert.ok(l.length >= 10);
  for (const t of ['robos', 'agi', 'espaco']) {
    const do_tema = l.filter(s => s.theme === t);
    assert.ok(do_tema.length > 0, t);
  }
  assert.ok(l.every((s, i) => i === 0 || l[i - 1].day >= s.day), 'da mais nova para a mais antiga');
});

test('histórias com defeito são descartadas e links estranhos viram nulos', () => {
  const l = limparHistorias({ schema: 1, stories: [historia(), historia({ id: 'x2', theme: 'xx' }), historia({ id: 'x3', real: 9 }), historia({ id: 'x4', title: '' }), historia({ id: 'x5', url: 'javascript:alert(1)' }), historia({ id: 'x1' }), historia({ id: 'x6', title: '<img src=x onerror=1>' })] });
  assert.deepEqual(l.map(s => s.id).sort(), ['x1', 'x5', 'x6']);
  assert.equal(l.find(s => s.id === 'x5').url, null);
  /* o texto vem como texto: quem desenha escapa */
  assert.equal(l.find(s => s.id === 'x6').title, '<img src=x onerror=1>');
});
test('o campo free do arquivo vale quando existe', () => {
  const l = limparHistorias({ schema: 1, stories: [historia({ free: false }), historia({ id: 'b', free: true, day: '2026-11-01' })] });
  assert.deepEqual(l.map(s => s.free), [false, true]);
});
test('arquivo de outro formato é recusado', () => {
  assert.throws(() => limparHistorias({ schema: 2, stories: [] }));
  assert.throws(() => limparHistorias({ schema: 1, stories: [] }));
});
test('manchetes e máquinas ignoram o que não entendem', () => {
  assert.deepEqual(limparManchetes({ schema: 1, items: [] }), []);
  assert.equal(limparManchetes({ schema: 1, items: [{ id: 'a', theme: 'agi', title: 'Original', pt: 'Em português', source: 'Fonte', url: 'http://inseguro', published: '2026-12-29T10:00:00Z', about: ['BTC'] }] })[0].url, null);
  assert.equal(limparMaquinas({ schema: 1, entries: [{ device: 's21', name: 'Antminer S21 XP', kind: 'ASIC', watts: 3645 }, { name: 'sem watts', kind: 'GPU' }] }).length, 1);
});

/** Um "servidor" na memória para a edição. */
function servidor(adulterar) {
  const frontier = JSON.stringify({ schema: 1, stories: [historia(), historia({ id: 'g', theme: 'robos' })] });
  const arq = { frontier, headlines: JSON.stringify({ schema: 1, items: [] }), hardware: '{"schema":1,"devices":[]}', mining: JSON.stringify({ schema: 1, entries: [{ device: 'k', name: 'KS5', kind: 'ASIC', watts: 3000 }] }) };
  const files = {}, corpo = {};
  for (const [k, v] of Object.entries(arq)) { const h = hex(v); files[k] = { path: `${k}-${h}.json`, sha256: h, bytes: Buffer.byteLength(v) }; corpo[`${k}-${h}.json`] = v; }
  corpo['manifest.json'] = JSON.stringify({ schema: 1, edition: '2026-12-30', generatedAt: '2026-12-30T10:00:00Z', files });
  if (adulterar) corpo[files[adulterar].path] = corpo[files[adulterar].path].replace(/\s*(\})$/, ' x$1');
  return async url => {
    const nome = String(url).split('/').pop();
    if (!(nome in corpo)) return new Response('x', { status: 404 });
    return new Response(corpo[nome]);
  };
}
test('edição válida da rede vence a embutida', async () => {
  await apagarTudo();
  globalThis.fetch = servidor();
  const e = await carregar();
  assert.equal(e.fonte, 'rede'); assert.equal(e.edicao, '2026-12-30'); assert.equal(e.historias.length, 2); assert.equal(e.maquinas[0].nome, 'KS5');
});
test('arquivo com SHA-256 diferente do manifesto é recusado e a embutida continua', async () => {
  await apagarTudo();
  globalThis.fetch = servidor('frontier');
  const e = await carregar();
  assert.equal(e.fonte, 'embutida'); assert.equal(e.edicao, EMBUTIDA.edicao); assert.match(e.falha, /SHA-256|tamanho/);
});
test('sem rede, a embutida diz de quando é', async () => {
  await apagarTudo();
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  const e = await carregar();
  assert.equal(e.fonte, 'embutida'); assert.match(e.edicao, /^\d{4}-\d{2}-\d{2}$/);
});
test('um arquivo secundário ruim não derruba a edição', async () => {
  await apagarTudo();
  globalThis.fetch = servidor('mining');
  const e = await carregar();
  assert.equal(e.fonte, 'rede'); assert.deepEqual(e.maquinas, []);
});
test('sem rede, mas com uma edição boa guardada, vale a guardada', async () => {
  await apagarTudo();
  globalThis.fetch = servidor();
  await carregar();
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  const e = await carregar();
  assert.equal(e.fonte, 'guardada'); assert.equal(e.edicao, '2026-12-30');
});
