import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ler, numero } from '../js/parse.js';

const precos = { BTC: 270000, ETH: 8800, SOL: 330, XRP: 4.4, DOGE: 0.27 };
const ctx = { preco: id => precos[id] ?? null, cambio: 5.68, aparelhos: [{ nomes: ['s21 xp', 's21xp'], nome: 'Antminer S21 XP', watts: 3645 }] };
const primeiro = t => ler(t, ctx)[0];

test('números do jeito que gente escreve', () => {
  assert.equal(numero('270', 'mil'), 270000);
  assert.equal(numero('1.000,50'), 1000.5);
  assert.equal(numero('0.05'), 0.05);
  assert.equal(numero('1.000'), 1000);
  assert.equal(numero('10', 'k'), 10000);
  assert.equal(numero('1,2', 'mi'), 1200000);
});

test('"comprei 0,1 btc e 2 eth" vira duas compras, não uma compra de BTC a R$ 2', () => {
  const r = primeiro('comprei 0,1 btc e 2 eth');
  assert.equal(r.kind, 'registro');
  assert.equal(r.como, 'compra');
  assert.equal(r.itens.length, 2);
  assert.deepEqual(r.itens.map(i => [i.a.id, i.qtd, i.preco, i.origemPreco]), [['BTC', 0.1, 270000, 'mercado'], ['ETH', 2, 8800, 'mercado']]);
});

test('cada ativo leva o próprio preço', () => {
  const r = primeiro('comprei 0,5 btc a 270 mil e 2 eth a 8 mil');
  assert.deepEqual(r.itens.map(i => [i.a.id, i.qtd, i.preco, i.origemPreco]), [['BTC', 0.5, 270000, 'informado'], ['ETH', 2, 8000, 'informado']]);
});

test('"por" é o total pago, "a" é o preço de cada um', () => {
  const total = primeiro('comprei 0,1 btc por 27 mil');
  assert.equal(total.itens[0].preco, 270000);
  assert.equal(total.itens[0].origemPreco, 'total');
  const unit = primeiro('comprei 0,1 btc a 260 mil');
  assert.equal(unit.itens[0].preco, 260000);
});

test('valor em dinheiro vira quantidade pelo preço do mercado', () => {
  const r = primeiro('comprei 2700 reais de btc');
  assert.equal(r.kind, 'registro');
  assert.ok(Math.abs(r.itens[0].qtd - 0.01) < 1e-12);
  const d = primeiro('comprei us$ 100 de eth');
  assert.ok(Math.abs(d.itens[0].qtd - (100 * 5.68) / 8800) < 1e-12);
});

test('venda e recebimento', () => {
  assert.equal(primeiro('vendi 0,05 btc').como, 'venda');
  assert.equal(primeiro('recebi 0,0001 btc').como, 'recebimento');
  assert.equal(primeiro('minerei 0,0002 btc ontem').itens[0].quandoHoras, 24);
});

test('perguntas nunca viram registro', () => {
  for (const t of ['qual a previsão do eth para 2027', 'Qual a previsão do ETH para 2027?', 'o btc vai subir em 2027?', 'devo comprar 2 eth?', 'por que o sol caiu 10%?', 'quando o btc chega a 300 mil?']) {
    const r = ler(t, ctx);
    assert.equal(r[0].kind, 'pergunta', t);
    assert.ok(!r.some(x => x.kind === 'registro' || x.kind === 'alerta'), t);
  }
});

test('pedido de aviso com "quando" continua alerta', () => {
  assert.equal(primeiro('quando o btc chegar a 300 mil me avise').kind, 'alerta');
});

test('"quanto vale" ainda converte', () => {
  const r = primeiro('quanto vale 0,5 btc em reais');
  assert.equal(r.kind, 'conversa');
  assert.equal(r.valor, 135000);
});

test('ano solto não é quantidade nem preço', () => {
  const r = ler('eth 2027', ctx);
  assert.ok(!r.some(x => x.kind === 'registro'));
});

test('alertas por preço e por percentual', () => {
  const a = primeiro('avisa quando btc chegar a 300 mil');
  assert.equal(a.kind, 'alerta');
  assert.equal(a.alvo, 300000);
  assert.equal(a.dir, 'cima');
  const b = primeiro('me avise se eth cair 10%');
  assert.equal(b.dir, 'baixo');
  assert.ok(Math.abs(b.alvo - 7920) < 1e-9);
  assert.equal(primeiro('btc +10%').dir, 'cima');
});

test('palavras comuns não viram moeda', () => {
  assert.equal(ler('o sol nasceu', ctx).some(x => x.a?.id === 'SOL'), false);
  assert.equal(primeiro('comprei 3 sol').itens[0].a.id, 'SOL');
});

test('bitcoin cash não é bitcoin', () => {
  assert.equal(primeiro('comprei 1 bitcoin cash').itens[0].a.id, 'BCH');
});

test('juros compostos', () => {
  const r = primeiro('10 mil a 12% por 5 anos');
  assert.equal(r.kind, 'juros');
  assert.ok(Math.abs(r.final - 10000 * 1.12 ** 5) < 1e-6);
});

test('aparelho e luz', () => {
  const r = primeiro('s21 xp com luz a 0,32');
  assert.equal(r.kind, 'aparelho');
  assert.equal(r.tarifa, 0.32);
});

test('lugares e atalhos', () => {
  assert.equal(primeiro('alertas').kind, 'lugar');
  assert.equal(primeiro('btc').kind, 'abrir');
  assert.deepEqual(ler('', ctx), []);
});

test('sem preço do mercado, o item avisa que falta', () => {
  const r = ler('comprei 1 kas', { preco: () => null });
  assert.equal(r[0].itens[0].origemPreco, 'falta');
  assert.equal(r[0].itens[0].preco, null);
});
