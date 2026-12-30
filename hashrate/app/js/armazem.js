/* Onde ficam os dados da pessoa: só no armazenamento deste navegador (localStorage), nada em servidor.
   Cada mudança é gravada na hora e pode ser desfeita. Se o navegador não deixar gravar, os dados valem até fechar a aba e a tela avisa. */
import { conferir, empacotar, desempacotar, vazio, VERSAO } from './dados.js';
import { validar } from './contas.js';
import { quantidade } from './formato.js';

const CHAVE = 'hashrate.web.dados';
const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export const armazem = {
  dados: vazio(),
  /** 'ok', 'vazio-sem-gravar' (o navegador recusa gravar) ou 'corrompido' (havia algo ilegível, guardado à parte). */
  situacao: 'ok',
  ouvintes: new Set(),
  pilha: []
};

export const aoMudar = fn => { armazem.ouvintes.add(fn); return () => armazem.ouvintes.delete(fn); };
const avisar = () => armazem.ouvintes.forEach(f => f());

export function carregar() {
  let cru = null;
  try { cru = localStorage.getItem(CHAVE); } catch { armazem.situacao = 'vazio-sem-gravar'; }
  if (cru) {
    try {
      const j = JSON.parse(cru);
      const r = conferir(j);
      if (!r.ok) throw new Error(r.erro);
      armazem.dados = r.dados;
    } catch {
      armazem.situacao = 'corrompido';
      try { localStorage.setItem(CHAVE + '.ilegivel', cru); } catch { /* sem espaço: perde a cópia, mas o app abre */ }
      armazem.dados = vazio();
    }
  }
  return armazem.dados;
}

function gravar() {
  try { localStorage.setItem(CHAVE, JSON.stringify({ versao: VERSAO, ...armazem.dados })); if (armazem.situacao === 'vazio-sem-gravar') armazem.situacao = 'ok'; return true; }
  catch { armazem.situacao = 'vazio-sem-gravar'; return false; }
}
/** Aplica uma mudança com possibilidade de desfazer. `rotulo` é o que aparece em "Desfazer". */
function mudar(rotulo, fn) {
  const antes = JSON.stringify(armazem.dados);
  fn(armazem.dados);
  armazem.pilha.push({ rotulo, antes });
  if (armazem.pilha.length > 20) armazem.pilha.shift();
  gravar();
  avisar();
}
export function desfazer() {
  const u = armazem.pilha.pop();
  if (!u) return null;
  armazem.dados = JSON.parse(u.antes);
  gravar(); avisar();
  return u.rotulo;
}
export const podeDesfazer = () => armazem.pilha.length > 0;

/* ---------- movimentos ---------- */
export function registrar(movs, rotulo) {
  const lista = movs.map(m => ({ ...m, id: novoId() }));
  const prova = validar([...armazem.dados.movs, ...lista]);
  if (!prova.ok) return { ok: false, erro: `Você só tinha ${quantidade(Math.max(0, prova.tinha))} ${prova.movimento.ativo} nessa data. Não dá para vender ${quantidade(prova.movimento.qtd)}.` };
  mudar(rotulo || (lista.length > 1 ? `${lista.length} registros` : 'Registro'), d => d.movs.push(...lista));
  return { ok: true, ids: lista.map(m => m.id) };
}
export function removerMov(id) {
  const resto = armazem.dados.movs.filter(m => m.id !== id);
  const prova = validar(resto);
  if (!prova.ok) return { ok: false, erro: `Não dá para apagar este registro: a venda de ${prova.movimento.ativo} depois dele ficaria sem saldo. Apague a venda primeiro.` };
  mudar('Registro apagado', d => { d.movs = resto; });
  return { ok: true };
}

/* ---------- alertas, guardados, máquinas, tarifa ---------- */
export const criarAlerta = a => mudar('Alerta criado', d => d.alertas.push({ id: novoId(), criado: Date.now(), disparado: null, ...a }));
export const removerAlerta = id => mudar('Alerta apagado', d => { d.alertas = d.alertas.filter(a => a.id !== id); });
export const marcarDisparado = (id, t = Date.now()) => { const a = armazem.dados.alertas.find(x => x.id === id); if (a) { a.disparado = t; gravar(); avisar(); } };
export const alternarGuardado = id => mudar(armazem.dados.guardados.includes(id) ? 'Removido dos guardados' : 'Guardado', d => { d.guardados = d.guardados.includes(id) ? d.guardados.filter(x => x !== id) : [...d.guardados, id]; });
export const salvarMaquina = m => mudar(m.id ? 'Máquina alterada' : 'Máquina adicionada', d => {
  if (m.id) d.maquinas = d.maquinas.map(x => (x.id === m.id ? { ...x, ...m } : x));
  else d.maquinas.push({ ligada: true, horas: 24, ganhoDia: null, modelo: '', ...m, id: novoId() });
});
export const removerMaquina = id => mudar('Máquina removida', d => { d.maquinas = d.maquinas.filter(m => m.id !== id); });
export const definirTarifa = t => { armazem.dados.tarifa = t; gravar(); avisar(); };

/* ---------- arquivo ---------- */
export const exportar = () => empacotar(armazem.dados);
/** Lê o texto de um arquivo. Devolve { ok, dados, resumo } sem aplicar nada: quem chama mostra o resumo e confirma. */
export const examinar = texto => desempacotar(texto);
/** Troca tudo pelos dados do arquivo, já examinados. */
export function substituir(dados) {
  const r = conferir(dados);
  if (!r.ok) return r;
  mudar('Dados importados', d => { Object.assign(d, r.dados); });
  return { ok: true };
}
export function apagarTudo() {
  mudar('Dados apagados', d => { Object.assign(d, vazio()); });
  armazem.pilha.length = 0;
  try { localStorage.removeItem(CHAVE); localStorage.removeItem(CHAVE + '.ilegivel'); } catch { /* nada a fazer */ }
}
