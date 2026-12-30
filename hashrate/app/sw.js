/* Cópia para abrir sem rede. Só mexe em arquivos do próprio site (páginas, código, desenhos, fonte e a edição pública).
   Pedidos aos serviços de preço passam direto: o app guarda a última resposta deles por conta própria.
   Código e páginas: rede primeiro, com a cópia de reserva. Desenhos e fonte: cópia primeiro. */
const VERSAO = 'hashrate-web-3';
const NUCLEO = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'js/main.js', '../estilo/base.css', '../fontes/BigShoulders.woff2', '../ativos/icone-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => Promise.allSettled(NUCLEO.map(u => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hashrate-web-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const pesado = /\.(webp|png|woff2)$/;
async function redePrimeiro(req) {
  const c = await caches.open(VERSAO);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(req, { signal: ctl.signal });
    clearTimeout(t);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch {
    return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await c.match('index.html') || await c.match('./') : null) || Response.error();
  }
}
async function copiaPrimeiro(req) {
  const c = await caches.open(VERSAO);
  const feito = await c.match(req);
  if (feito) return feito;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (!url.pathname.startsWith('/hashrate/') && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return;
  e.respondWith(pesado.test(url.pathname) ? copiaPrimeiro(req) : redePrimeiro(req));
});
