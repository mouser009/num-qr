const CACHE_NAME = 'omakase-ev-qr-v1';

// 事前にキャッシュするアプリ本体と外部ライブラリ
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
];

// 1. インストール時：基本ファイルをキャッシュに保存
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS);
    })
  );
  self.skipWaiting();
});

// 2. 有効化時：古いバージョンのキャッシュを削除
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// 3. 通信発生時：キャッシュがあれば即座に返し、裏側で最新版を取得（Stale-While-Revalidate）
// ※Tesseract.jsのワーカーや英語学習データ（.traineddata.gz）も動的にキャッシュします
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          // 正常なレスポンス（外部CDN含む）ならキャッシュを更新保存
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // オフラインで通信失敗時はキャッシュを返す
          return cachedResponse;
        });

      // キャッシュがあれば0.1秒で即表示し、なければネットワーク取得を待つ
      return cachedResponse || fetchPromise;
    })
  );
});
