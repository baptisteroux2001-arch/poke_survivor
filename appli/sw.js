// Poké Survivor en appli (GitHub Pages) : le jeu reste jouable sans réseau.
// VERSION change à chaque construction (scripts/build-artifact.mjs) : l'appli se met à jour d'elle-même.
const VERSION = '__VERSION__';
const CACHE = `poke-survivor-${VERSION}`;
const FILES = __FILES__;
// grandes cartes : une empreinte dans le nom, donc jamais périmées. Gardées pour jouer sans réseau, sans bloquer l'installation.
const MAPS = __MAPS__;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      // cache: 'reload' : on prend les fichiers sur le serveur, pas l'ancienne copie gardée par le navigateur
      await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
      // Phaser (jsDelivr) : la page le charge par une balise <script>, une réponse « opaque » suffit
      await c.add(new Request(__PHASER__, { mode: 'no-cors' })).catch(() => {});
      await Promise.all(
        MAPS.map(async (f) => {
          const old = await caches.match(f); // déjà là avec la version précédente : on ne la télécharge pas à nouveau
          await (old ? c.put(f, old) : c.add(f));
        }).map((p) => p.catch(() => {})),
      );
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('poke-survivor-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // la page : réseau d'abord (nouvelle version), sinon celle en cache
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-store' }).catch(() => caches.match('./', { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
    return;
  }
  // le reste (planches de sprites, Phaser, polices) : cache d'abord, et mis en cache au passage
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok || res.type === 'opaque') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
