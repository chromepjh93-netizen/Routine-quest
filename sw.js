// 오프라인에서도 열리도록 파일을 캐시 (네트워크 우선, 실패하면 캐시)
const CACHE = 'routine-quest-v24';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/store.js',
  './js/game.js',
  './js/data.js',
  './js/sprites.js',
  './js/skins.js',
  './js/illust.js',
  './js/worlds.js',
  './js/stats.js',
  './js/minigames.js',
  './js/crew.js',
  './js/boss.js',
  './js/monsters.js',
  './js/arcade.js',
  './js/i18n.js',
  './js/i18n-en.js',
  './js/config.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // 크루 서버(Supabase) 요청은 캐시하지 않고 그대로 보냄. 앱 파일과 글꼴·라이브러리(jsdelivr)만 캐시
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin && url.hostname !== 'cdn.jsdelivr.net') return;
  if (url.pathname.includes('/api/')) return;
  e.respondWith(
    // no-cache: 매번 서버에 새 버전이 있는지 확인 (업데이트가 바로 반영되게)
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
