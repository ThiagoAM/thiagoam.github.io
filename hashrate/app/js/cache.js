/* Cópia local de respostas de serviços, para abrir sem rede e não repetir pedidos. Fica só neste navegador.
   Usa IndexedDB; se ela não existir (alguns modos privados), guarda na memória da página. */
const NOME = 'hashrate-web', LOJA = 'cache';
const memoria = new Map();
let abrindo = null;

function abrir() {
  abrindo ??= new Promise(ok => {
    try {
      const r = indexedDB.open(NOME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
  return abrindo;
}
const pedido = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function ler(chave) {
  if (memoria.has(chave)) return memoria.get(chave);
  const db = await abrir();
  if (!db) return undefined;
  try { const v = await pedido(db.transaction(LOJA).objectStore(LOJA).get(chave)); if (v !== undefined) memoria.set(chave, v); return v; } catch { return undefined; }
}
export async function gravar(chave, valor) {
  memoria.set(chave, valor);
  const db = await abrir();
  if (!db) return;
  try { await pedido(db.transaction(LOJA, 'readwrite').objectStore(LOJA).put(valor, chave)); } catch { /* cheio ou bloqueado: vale a cópia em memória */ }
}
export async function apagarTudo() {
  memoria.clear();
  const db = await abrir();
  if (!db) return;
  try { await pedido(db.transaction(LOJA, 'readwrite').objectStore(LOJA).clear()); } catch { /* nada a fazer */ }
}
