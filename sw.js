'use strict';
/* オフラインでも遊べるようにする(ホーム画面に入れたあと、電波がなくても起動する)。
   ゲームの部品(index.html・css・js・背景の絵)と アイコン類を覚えておく。音楽(audio/)は大きいので、流れたときにだけ覚える。
   ゲームを直しただけなら VERSION は そのままでいい(開くたびに、まずネットで最新を取りにいくので)。
   FILES(覚えるファイル)を変えたときだけ VERSION を 1つ上げる(古い覚えを 一斉に捨てる)。 */
const VERSION = 'hanetsuki-v2';
const FILES = ['./', 'index.html', 'install.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png',
  'css/style.css', 'js/assets.js', 'js/data.js', 'js/art.js', 'js/bg.js', 'js/sound.js', 'js/store.js', 'js/engine.js', 'js/game.js', 'js/ui.js',
  'img/bg/jinja.jpg', 'img/bg/yuki.jpg', 'img/bg/dote.jpg', 'img/bg/ennichi.jpg', 'img/bg/fuji.jpg',
  'shots/1.jpg', 'shots/2.jpg', 'shots/3.jpg', 'shots/4.jpg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

/* 開くときは まずネットで最新を取りにいく。つながらなければ 覚えているものを出す。 */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.status === 200) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {}); }   // 一部だけの返事(206・音楽の途中読み)は覚えない
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('index.html')))
  );
});
