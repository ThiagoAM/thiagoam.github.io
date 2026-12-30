/* Temas de cor. Cada um define fundo, papel, destaque, alta e queda no escuro e no claro; o resto sai daí. */
const T = (id, name, dark, light, more = {}) => ({ id, name, dark, light, ...more });
export const PALETTES = [
  T('broto', 'Broto', ['#0b0b0c', '#f5f0e6', '#00bd78', '#00bd78', '#ff4b33'], ['#f3eee3', '#0b0b0c', '#00a869', '#007246', '#bd230c']),
  T('cobalto', 'Cobalto', ['#0a0d14', '#f3f6ff', '#5f7cff', '#30f0ae', '#ff5a5f'], ['#f5f7fd', '#10182b', '#6680ff', '#007451', '#c23353'], { mark: 'accent', mark2: 'up' }),
  T('acido', 'Ácido', ['#0d0e09', '#f3f5e2', '#d6ff2b', '#d6ff2b', '#ff5a36'], ['#f2f4e0', '#12140b', '#bfe600', '#476d00', '#b8300c']),
  T('neon', 'Neon', ['#0c0714', '#fbeefd', '#ff3d9f', '#1fe5d4', '#ff6a3d'], ['#fbf0fa', '#1a0b22', '#ff5bb0', '#00736b', '#bd3414']),
  T('brasa', 'Brasa', ['#140b07', '#fbeee2', '#ff7a1a', '#3fd08a', '#ff5468'], ['#f9eee2', '#1b0e07', '#ff7a1a', '#0a7447', '#bf1f3a']),
  T('ambar', 'Âmbar', ['#100c04', '#fff2d4', '#ffb400', '#8fdc5c', '#ff5c45'], ['#faf1da', '#1a1305', '#f2a900', '#3b7210', '#bd2f18']),
  T('uva', 'Uva', ['#0f0a1a', '#f3eeff', '#a478ff', '#3fe0a0', '#ff6472'], ['#f4effd', '#170f28', '#a37bff', '#07744e', '#bd2741']),
  T('gelo', 'Gelo', ['#061017', '#eaf7fd', '#3fd0ff', '#3fd0ff', '#ff6a5c'], ['#ecf5f9', '#07202d', '#22b8ea', '#006384', '#bf311d']),
  T('mar', 'Mar', ['#05181a', '#e8f6f1', '#ff8e6e', '#4fe0bb', '#ff5f7a'], ['#e9f4f0', '#07272a', '#ff8a6a', '#006e57', '#bb2446']),
  T('giz', 'Giz', ['#000000', '#ffffff', '#ffffff', '#ffffff', '#ff5a42'], ['#ffffff', '#000000', '#000000', '#000000', '#cf280f'], { mark2: 'wash' })
];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const light = h => rgb(h).reduce((s, v, i) => { v /= 255; return s + (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]; }, 0);
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (...c) => { const worst = t => Math.min(...c.map(x => contrast(x, t))); return worst('#0b0b0c') >= worst('#ffffff') ? '#0b0b0c' : '#ffffff'; };
/** Todas as cores de um tema, já em hexadecimal. */
export function tones(id, mode) {
  const p = PALETTES.find(x => x.id === id) || PALETTES[0], [ground, paper, accent, up, down] = p[mode === 'light' ? 'light' : 'dark'], l = mode === 'light';
  const at = t => mix(ground, paper, t);
  const c = { ground, dim: at(l ? 0.045 : 0.05), dim2: at(l ? 0.1 : 0.11), paper, mass: at(l ? 1 : 0.87), wash: at(l ? 0.71 : 0.66), ghost: at(l ? 0.24 : 0.27), rim: at(l ? 0.34 : 0.38), accent, onaccent: over(accent), up, down, desk: at(l ? 0.11 : 0.075), hot: over(up, down) };
  return { ...c, mark: c[p.mark] || paper, mark2: c[p.mark2] || accent };
}
export function dress(root) { for (const [k, v] of Object.entries(tones(root.dataset.ink, root.dataset.mode))) root.style.setProperty('--' + k, v); }

/** Entre as tintas candidatas, a que tem mais contraste com o fundo. */
export const melhorTinta = (fundo, ...tintas) => tintas.reduce((a, b) => (contrast(b, fundo) > contrast(a, fundo) ? b : a));
