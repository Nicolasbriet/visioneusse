// Mode hors connexion de la visionneuse : la page et ses fichiers restent sur le téléphone.
// La page et le script de déchiffrement sont toujours pris en ligne d'abord (donc à jour),
// et la copie locale ne sert que sans réseau ou si le réseau est trop lent.
const VERSION = 'piment-4';
const FICHIERS = [
  './', 'chiffre.js', 'fond.jpg', 'icone.png', 'manifest.json',
  'fonts/montserrat_light.ttf', 'fonts/montserrat_regular.ttf', 'fonts/montserrat_medium.ttf', 'fonts/montserrat_semibold.ttf',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  const url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== location.origin) return;
  const vivant = r.mode === 'navigate' || url.pathname.endsWith('/chiffre.js') || url.pathname.endsWith('/index.html');
  e.respondWith(vivant ? enLigneDabord(r) : localDabord(r));
});

function cle(r) {
  // La page est rangée sous « ./ », quel que soit son paramètre (?v=…).
  if (r.mode === 'navigate' || new URL(r.url).pathname.endsWith('/index.html')) return new URL('./', self.registration.scope).href;
  const u = new URL(r.url); u.search = ''; return u.href;
}

async function enLigneDabord(r) {
  const cache = await caches.open(VERSION);
  try {
    const rep = await Promise.race([
      fetch(r.url, { cache: 'no-cache' }),
      new Promise((_, non) => setTimeout(() => non(new Error('réseau trop lent')), 4000)),
    ]);
    if (rep.ok) await cache.put(cle(r), rep.clone());
    return rep;
  } catch (err) {
    const copie = await cache.match(cle(r));
    if (copie) return copie;
    throw err;
  }
}

async function localDabord(r) {
  const copie = await caches.match(cle(r));
  if (copie) return copie;
  const rep = await fetch(r);
  if (rep.ok) (await caches.open(VERSION)).put(cle(r), rep.clone());
  return rep;
}
