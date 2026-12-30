import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferir, empacotar, desempacotar, vazio, resumo } from '../js/dados.js';

const hoje = Date.now();
const mov = (o = {}) => ({ id: 'a1', t: hoje - 864e5, ativo: 'BTC', tipo: 'compra', qtd: 0.1, preco: 270000, ...o });

test('dados bons passam e voltam limpos', () => {
  const r = conferir({ movs: [mov(), mov({ id: 'a2', tipo: 'venda', qtd: 0.05, t: hoje - 1000 })], alertas: [], guardados: ['BTC', 'BTC', 'ETH'], maquinas: [], tarifa: 0.8 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.dados.guardados, ['BTC', 'ETH']);
  assert.deepEqual(resumo(r.dados), { movs: 2, ativos: 1, alertas: 0, guardados: 2, maquinas: 0 });
});

test('exportar e importar volta ao mesmo', () => {
  const d = { ...vazio(), movs: [mov()], guardados: ['SOL'] };
  const volta = desempacotar(empacotar(d));
  assert.equal(volta.ok, true);
  assert.deepEqual(volta.dados.movs, d.movs);
});

test('arquivos inválidos são recusados com uma frase clara', () => {
  const ruins = [
    ['{', 'JSON'], ['[]', 'Hashrate web'], ['{"formato":"outro","versao":1}', 'Hashrate web'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 99, dados: {} }), 'mais nova'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov({ qtd: -1 })] } }), 'quantidade'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov({ qtd: 'x' })] } }), 'quantidade'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov({ ativo: 'XYZ' })] } }), 'XYZ'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov({ tipo: 'doacao' })] } }), 'tipo'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov({ preco: 0 })] } }), 'preço'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov({ t: 5 })] } }), 'data'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov(), mov()] } }), 'repetidos'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: [mov({ tipo: 'venda', qtd: 5 })] } }), 'venda'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { movs: 'oi' } }), 'lista'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { tarifa: -3 } }), 'tarifa'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { alertas: [{ id: 'x' }] } }), 'alerta'],
    [JSON.stringify({ formato: 'hashrate-web', versao: 1, dados: { maquinas: [{ id: 'm', nome: 'a', watts: 0 }] } }), 'máquina']
  ];
  for (const [texto, palavra] of ruins) {
    const r = desempacotar(texto);
    assert.equal(r.ok, false, texto.slice(0, 80));
    assert.ok(r.erro.length > 5, texto.slice(0, 80));
    if (palavra.length > 3) assert.ok(r.erro.toLowerCase().includes(palavra.toLowerCase()), `${r.erro} / ${palavra}`);
  }
});

test('texto enorme é recusado antes de ler', () => {
  assert.equal(desempacotar('x'.repeat(9e6)).ok, false);
});

test('recebimento pode ter preço zero, compra não', () => {
  assert.equal(conferir({ movs: [mov({ tipo: 'recebimento', preco: 0 })] }).ok, true);
});
