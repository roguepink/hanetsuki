'use strict';
/* オフラインでも遊べるようにする(ホーム画面に入れたあと、電波がなくても起動する)。
   ゲームの部品(index.html・css・js・背景の絵)と アイコン類を覚えておく。
   音楽(audio/・3曲で約4MB)は大きいので、入れるときには待たず、あとから うしろで覚える(覚える前に電波が切れたら、ゲームが自作の音楽に切りかえる)。
   ゲームを直しただけなら VERSION は そのままでいい(開くたびに、まずネットで最新を取りにいくので)。
   FILES(覚えるファイル)を変えたときだけ VERSION を 1つ上げる(古い覚えを 一斉に捨てる)。 */
const VERSION = 'hanetsuki-v4';
const FILES = ['./', 'index.html', 'install.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png',
  'css/style.css', 'js/assets.js', 'js/data.js', 'js/art.js', 'js/bg.js', 'js/sound.js', 'js/store.js', 'js/engine.js', 'js/game.js', 'js/ui.js',
  'img/bg/jinja.jpg', 'img/bg/yuki.jpg', 'img/bg/dote.jpg', 'img/bg/ennichi.jpg', 'img/bg/fuji.jpg',
  'shots/1.jpg', 'shots/2.jpg', 'shots/3.jpg', 'shots/4.jpg'];

const MUSIC = ['audio/bgm-title.mp3', 'audio/bgm-shiai.mp3', 'audio/bgm-boss.mp3'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

/* 音楽を うしろで覚える(失敗しても 何も困らない) */
function keepMusic() {
  return caches.open(VERSION).then((c) => Promise.all(MUSIC.map((u) =>
    c.match(u).then((hit) => hit || fetch(u).then((res) => { if (res.status === 200) return c.put(u, res); })).catch(() => {})
  )));
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
  keepMusic();
});

/* 覚えている曲を「この部分だけ」と頼まれたとき(iPhone は 音楽を 部分ごとに取りにくる)、その部分だけを切って返す */
function part(req, hit) {
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return hit;
  return hit.blob().then((b) => {
    let from = m[1] === '' ? Math.max(0, b.size - Number(m[2])) : Number(m[1]);
    let to = m[1] === '' || m[2] === '' ? b.size - 1 : Math.min(Number(m[2]), b.size - 1);
    if (from > to || from >= b.size) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + b.size } });
    return new Response(b.slice(from, to + 1, hit.headers.get('Content-Type') || 'audio/mpeg'), { status: 206, statusText: 'Partial Content',
      headers: { 'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': 'bytes ' + from + '-' + to + '/' + b.size, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
  });
}

/* 開くときは まずネットで最新を取りにいく。つながらなければ 覚えているものを出す。
   覚えていない絵・音は「読めなかった」と正しく返す(ゲームが 自作の絵・音に切りかえる)。ページそのものだけ、index.html で代わりをする。 */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.status === 200) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {}); }   // 一部だけの返事(206・音楽の途中読み)は覚えない
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then((hit) => {
        if (hit) return part(req, hit);
        if (req.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      }))
  );
});
