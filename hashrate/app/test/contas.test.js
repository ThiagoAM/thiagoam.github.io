import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posicao, carteira, validar, historico, precoEm, qtdEm, luzDia, lucroDia, frota, juros } from '../js/contas.js';

const dia = 86400e3, T0 = Date.UTC(2026, 0, 1);
let n = 0;
const mov = (d, ativo, tipo, qtd, preco = 0) => ({ id: 'm' + ++n, t: T0 + d * dia, ativo, tipo, qtd, preco });
const perto = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} !~ ${b}`);

test('preço médio de compras em preços diferentes', () => {
  const p = posicao([mov(0, 'BTC', 'compra', 1, 100), mov(1, 'BTC', 'compra', 3, 200)], 'BTC', 300);
  perto(p.q, 4); perto(p.custo, 700); perto(p.medio, 175);
  perto(p.valor, 1200); perto(p.aberto, 500); perto(p.pct, (500 / 700) * 100);
});

test('venda parcial mantém o preço médio e realiza o lucro', () => {
  const p = posicao([mov(0, 'BTC', 'compra', 2, 100), mov(1, 'BTC', 'compra', 2, 200), mov(2, 'BTC', 'venda', 1, 400)], 'BTC', 300);
  perto(p.q, 3); perto(p.medio, 150); perto(p.custo, 450);
  perto(p.realizado, 250);
  perto(p.aberto, 450);
  perto(p.total, 700);
});

test('vender tudo zera a posição e guarda o resultado', () => {
  const p = posicao([mov(0, 'ETH', 'compra', 2, 100), mov(1, 'ETH', 'venda', 2, 90)], 'ETH', 1000);
  assert.equal(p.q, 0); assert.equal(p.medio, null); assert.equal(p.custo, 0);
  perto(p.realizado, -20);
});

test('recebimento entra sem custo e baixa o preço médio', () => {
  const p = posicao([mov(0, 'BTC', 'compra', 1, 100), mov(1, 'BTC', 'recebimento', 1)], 'BTC', 100);
  perto(p.medio, 50); perto(p.aberto, 100); perto(p.recebido, 1);
});

test('a ordem dos movimentos na lista não muda a conta', () => {
  const a = mov(0, 'BTC', 'compra', 2, 100), b = mov(1, 'BTC', 'venda', 1, 150), c = mov(2, 'BTC', 'compra', 1, 300);
  const x = posicao([a, b, c], 'BTC', 200), y = posicao([c, a, b], 'BTC', 200);
  perto(x.medio, y.medio); perto(x.realizado, y.realizado);
});

test('sem preço, o valor é nulo e não zero', () => {
  const p = posicao([mov(0, 'KAS', 'compra', 1000, 0.1)], 'KAS', null);
  assert.equal(p.valor, null); assert.equal(p.aberto, null); assert.equal(p.total, null); assert.equal(p.pct, null);
  const c = carteira([mov(0, 'KAS', 'compra', 1000, 0.1), mov(0, 'BTC', 'compra', 1, 100)], { BTC: 150 });
  assert.equal(c.total, null); assert.equal(c.completo, false); assert.deepEqual(c.semPreco, ['KAS']);
});

test('carteira, fatias e resultado', () => {
  const c = carteira([mov(0, 'BTC', 'compra', 1, 100), mov(0, 'ETH', 'compra', 10, 10)], { BTC: 300, ETH: 10 });
  perto(c.total, 400); perto(c.custo, 200); perto(c.aberto, 200);
  assert.equal(c.itens[0].ativo, 'BTC'); perto(c.itens[0].fatia, 0.75);
});

test('não deixa vender mais do que tem', () => {
  assert.equal(validar([mov(0, 'BTC', 'compra', 1, 1), mov(1, 'BTC', 'venda', 1, 1)]).ok, true);
  const r = validar([mov(0, 'BTC', 'compra', 1, 1), mov(1, 'BTC', 'venda', 1.5, 1)]);
  assert.equal(r.ok, false); perto(r.tinha, 1);
  /* tirar a compra de uma carteira que já vendeu também quebra */
  const compra = mov(0, 'ETH', 'compra', 2, 1);
  assert.equal(validar([mov(1, 'ETH', 'venda', 1, 1)]).ok, false);
  assert.equal(validar([compra, mov(1, 'ETH', 'venda', 1, 1)].slice(1)).ok, false);
});

test('preço numa série por reta, e nulo fora dela', () => {
  const s = [[0, 10], [10, 20], [20, 40]];
  perto(precoEm(s, 5), 15); perto(precoEm(s, 15), 30); assert.equal(precoEm(s, 25), null); assert.equal(precoEm(s, -5), null);
  perto(precoEm(s, 22, 5), 40);
});

test('histórico: valor ao longo do tempo e o que a pessoa colocou', () => {
  const movs = [mov(0, 'BTC', 'compra', 1, 100), mov(10, 'BTC', 'compra', 1, 200)];
  const serie = { BTC: [[T0, 100], [T0 + 10 * dia, 200], [T0 + 20 * dia, 300]] };
  const h = historico(movs, serie, T0, T0 + 20 * dia, 3);
  assert.deepEqual(h.main.map(v => Math.round(v)), [100, 400, 600]);
  assert.deepEqual(h.base.map(v => Math.round(v)), [100, 300, 300]);
  assert.equal(h.marcas.length, 1);
});

test('histórico: ativo sem série não vira zero, o total some', () => {
  const movs = [mov(0, 'BTC', 'compra', 1, 100), mov(0, 'KAS', 'compra', 5, 1)];
  const h = historico(movs, { BTC: [[T0, 100], [T0 + 10 * dia, 110]] }, T0, T0 + 10 * dia, 5);
  assert.equal(h.main, null); assert.deepEqual(h.lacunas, ['KAS']);
});

test('histórico começa no primeiro movimento quando o período é mais longo', () => {
  const movs = [mov(5, 'BTC', 'compra', 1, 100)];
  const serie = { BTC: [[T0, 100], [T0 + 10 * dia, 200]] };
  const h = historico(movs, serie, T0, T0 + 10 * dia, 3);
  assert.equal(h.inicio, T0 + 5 * dia); assert.equal(h.parcial, true);
  perto(h.main[0], 150);
});

test('quantidade em cada instante', () => {
  const movs = [mov(0, 'BTC', 'compra', 2, 1), mov(5, 'BTC', 'venda', 0.5, 1)];
  perto(qtdEm(movs, 'BTC', T0 + dia), 2); perto(qtdEm(movs, 'BTC', T0 + 6 * dia), 1.5);
});

test('conta de luz e lucro das máquinas', () => {
  perto(luzDia(3645, 0.9), 78.732);
  const m = { watts: 3000, ligada: true, ganhoDia: 100, horas: 24 };
  perto(lucroDia(m, 0.5), 100 - 36);
  assert.equal(lucroDia({ ...m, ganhoDia: null }, 0.5), null);
  assert.equal(lucroDia({ ...m, ligada: false }, 0.5), null);
  const f = frota([m, { ...m, ganhoDia: null }, { ...m, ligada: false }], 0.5);
  assert.equal(f.ligadas, 2); assert.equal(f.semGanho, 1); perto(f.luz, 72); perto(f.lucro, 64);
});

test('juros compostos', () => { perto(juros(10000, 12, 5), 17623.4168, 1e-3); });
