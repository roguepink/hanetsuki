'use strict';
/* 記録(localStorage)。使えない端末でも、その場かぎりで遊べる。保存の名前は hanetsuki-v1。 */
(function () {
  var D = window.DATA, S = null, mem = null;
  var ST = {};

  function blankStats() { return { wins: 0, perfects: 0, maxRally: 0, flawless: 0, spFinish: 0, spReturn: 0, comeback: 0, maxStreak: 0, beat: {}, vs: 0, scribble: 0, share: 0, challenge: 0, sheepWin: 0, normalWin: 0, dailyBest: 0 }; }
  function newPlayer(name, face) {
    return { id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: name, face: face || 'boy', kimono: 'k_muji', paddle: 'p_hinode1', hane: 'h0', easy: null, stars: {}, daily: {} };
  }
  function fresh() {
    var p = newPlayer('わたし', 'boy');
    return { v: 1, cur: p.id, players: [p], own: { paddle: ['p_hinode1'], hane: ['h0'], kimono: ['k_muji', 'k_ai'], bg: ['jinja'] }, bags: 0, stamps: {}, stats: blankStats(), set: { sfx: true, bgm: true, shake: true }, seen: {} };
  }
  ST.load = function () {
    var raw = null, o;
    try { raw = localStorage.getItem(D.SAVE_KEY); } catch (e) { raw = mem; }
    try { o = raw ? JSON.parse(raw) : null; } catch (e2) { o = null; }
    if (!o || !o.players || !o.players.length) o = fresh();
    var b = fresh(), k;
    for (k in b) if (!(k in o)) o[k] = b[k];
    for (k in b.stats) if (!(k in o.stats)) o.stats[k] = b.stats[k];
    for (k in b.own) if (!o.own[k]) o.own[k] = b.own[k];
    for (k in b.set) if (!(k in o.set)) o.set[k] = b.set[k];
    S = o; ST.S = S; return S;
  };
  ST.save = function () { var t = JSON.stringify(S); mem = t; try { localStorage.setItem(D.SAVE_KEY, t); } catch (e) {} };
  ST.cur = function () { for (var i = 0; i < S.players.length; i++) if (S.players[i].id === S.cur) return S.players[i]; S.cur = S.players[0].id; return S.players[0]; };
  ST.addPlayer = function (name, face) { var p = newPlayer(name, face); S.players.push(p); S.cur = p.id; ST.save(); return p; };
  ST.removePlayer = function (id) { if (S.players.length <= 1) return; S.players = S.players.filter(function (p) { return p.id !== id; }); if (S.cur === id) S.cur = S.players[0].id; ST.save(); };
  ST.look = function (p) {
    return { face: D.find(D.FACES, p.face), kimono: D.find(D.KIMONO, p.kimono), paddle: D.find(D.PADDLES, p.paddle), hane: D.find(D.HANE, p.hane) };
  };
  ST.oppLook = function (o) { return { face: o.face, kimono: D.find(D.KIMONO, o.kimono), paddle: D.find(D.PADDLES, o.paddle), hane: D.find(D.HANE, o.hane) }; };
  ST.starsOf = function (p) { var n = 0, k, i; for (k in p.stars) for (i = 0; i < 3; i++) if (p.stars[k][i]) n++; return n; };
  ST.topRank = function (p) { var top = -1; D.OPP.forEach(function (o, i) { if (p.stars[o.id] && p.stars[o.id][0]) top = i; }); return top; };
  ST.unlockedUpTo = function (p) {   // ここまでの相手に挑める(前の相手に勝つと次が開く。ひみつの相手は横綱に勝つと出る)
    var n = 0; for (var i = 0; i < D.OPP.length; i++) { if (p.stars[D.OPP[i].id] && p.stars[D.OPP[i].id][0]) n = i + 1; else break; } return Math.min(n, D.OPP.length - 1);
  };
  ST.itemsOwned = function () { return S.own.paddle.length + S.own.hane.length + S.own.kimono.length; };
  ST.dateKey = function (off) { var d = new Date(Date.now() + (off || 0) * 864e5); return '' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); };
  ST.dateLabel = function (key) { return parseInt(key.slice(4, 6), 10) + '月' + parseInt(key.slice(6, 8), 10) + '日'; };
  ST.statsView = function () {
    var v = {}, k, days = {}, best = 0, stars = 0;
    for (k in S.stats) v[k] = S.stats[k];
    S.players.forEach(function (p) { stars = Math.max(stars, ST.starsOf(p)); for (var d in p.daily) { days[d] = 1; best = Math.max(best, p.daily[d].score || 0); } });
    v.stars = stars; v.dailyDays = Object.keys(days).length; v.dailyBest = best; v.players = S.players.length; v.items = ST.itemsOwned();
    return v;
  };
  ST.checkStamps = function () {   // 新しく押されたスタンプを返す(1つにつき 福袋1つ)
    var v = ST.statsView(), got = [];
    D.STAMPS.forEach(function (s) { if (!S.stamps[s.id]) { var ok = false; try { ok = s.t(v); } catch (e) {} if (ok) { S.stamps[s.id] = ST.dateKey(0); S.bags++; got.push(s); } } });
    if (got.length) ST.save();
    return got;
  };
  ST.openBag = function () {   // 福袋を1つあけて、まだ持っていない集めものを1つもらう
    if (S.bags <= 0) return null;
    var pool = [];
    D.PADDLES.forEach(function (x) { if (S.own.paddle.indexOf(x.id) < 0) pool.push({ kind: 'paddle', def: x }); });
    D.HANE.forEach(function (x) { if (S.own.hane.indexOf(x.id) < 0) { pool.push({ kind: 'hane', def: x }); pool.push({ kind: 'hane', def: x }); } });
    D.KIMONO.forEach(function (x) { if (!x.npc && S.own.kimono.indexOf(x.id) < 0) { pool.push({ kind: 'kimono', def: x }); pool.push({ kind: 'kimono', def: x }); } });
    S.bags--;
    if (!pool.length) { ST.save(); return { kind: 'none' }; }
    var it = pool[Math.floor(Math.random() * pool.length)];
    S.own[it.kind].push(it.def.id); ST.save();
    return it;
  };
  ST.ownBg = function (id) { if (S.own.bg.indexOf(id) < 0) { S.own.bg.push(id); return true; } return false; };

  /* 日付から「今日の相手」を作る(だれが遊んでも同じ) */
  ST.rng = function (seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  ST.dailyOpp = function (key) {
    var r = ST.rng(parseInt(key, 10) * 7 + 13), pick = function (a) { return a[Math.floor(r() * a.length)]; };
    var n1 = ['あさひ', 'こはる', 'ゆきの', 'まつ', 'たけ', 'うめ', 'つる', 'かめ', 'ふく', 'とら', 'みかん', 'こま'], n2 = ['丸', 'の助', '姫', '先生', '名人', '親分', '小町', '太夫'];
    var styles = ['boy', 'girl', 'dad', 'mom', 'jii', 'baa'], skins = ['#ffd9b5', '#f6cfa4', '#ffe2c8', '#f0c498'], hairs = ['#2b1b12', '#1c1420', '#4a2a18', '#3b2a55', '#2d4a6a'];
    var st = pick(styles), face = { style: st, skin: pick(skins), hair: (st === 'jii' || st === 'baa') ? '#e8e6e0' : pick(hairs) };
    if (r() < 0.5 && st !== 'girl' && st !== 'mom') face.hachimaki = pick(['#ffffff', '#e23b3b', '#ffd24a', '#5ad1d1']);
    var kim = D.KIMONO.filter(function (k) { return !k.npc; }), bgs = ['jinja', 'yuki', 'dote', 'ennichi', 'fuji', 'take'];
    var ai = { sig: 58 + Math.floor(r() * 10), spd: 0.9 + r() * 0.15, acc: 0.5 + r() * 0.2, gauge: 0.6 + r() * 0.3, spMax: 3 };   // 中くらい以上の強さ(8〜11人目くらい)
    var q = ['smash', 'lob', 'curve', 'clone', 'wind', 'drop'], names = { smash: '強打', lob: '高い球', curve: '魔球', clone: '分身', wind: '風', drop: 'ふわり球' }, a, b;
    a = pick(q); b = pick(q); ai[a] = 0.3; if (b !== a) ai[b] = 0.25;
    return { id: 'daily' + key, daily: true, name: pick(n1) + pick(n2), bg: pick(bgs), kuse: '今日のくせ: ' + names[a] + (b !== a ? ' と ' + names[b] : ''), hint: '',
      face: face, kimono: pick(kim).id, paddle: pick(D.PADDLES).id, hane: pick(D.HANE).id, ai: ai, seed: parseInt(key, 10) };
  };
  window.STORE = ST;
})();
