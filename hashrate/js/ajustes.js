/* Preferências que as páginas do site compartilham: tema de cor, claro ou escuro, moeda e valores ocultos.
   Ficam só neste navegador. Nada disso é enviado a lugar nenhum. */
import { dress, PALETTES } from './tema.js';

const CHAVE = 'hashrate.ajustes';
const PADRAO = { tema: 'broto', modo: 'auto', moeda: 'BRL', oculto: false };

export function ler() {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return { ...PADRAO }; }
}
export function guardar(parte) {
  const novo = { ...ler(), ...parte };
  try { localStorage.setItem(CHAVE, JSON.stringify(novo)); } catch { /* navegação privada: vale só nesta visita */ }
  return novo;
}
const escuro = matchMedia('(prefers-color-scheme: dark)');
/** O modo que vale agora: escuro ou claro. */
export const modoAtual = a => (a.modo === 'auto' ? (escuro.matches ? 'dark' : 'light') : a.modo);

/** Pinta o documento com o tema e o modo guardados. */
export function aplicar(a = ler(), root = document.documentElement) {
  const tema = PALETTES.some(p => p.id === a.tema) ? a.tema : PADRAO.tema;
  root.dataset.ink = tema;
  root.dataset.mode = modoAtual(a);
  dress(root);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--ground').trim();
  return a;
}
escuro.addEventListener?.('change', () => { if (ler().modo === 'auto') aplicar(); });
export { PALETTES };
