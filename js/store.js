'use strict';
/* 記録(localStorage)。使えない端末でも、その場かぎりで遊べる。保存の名前は hanetsuki-v1。 */
(function () {
  var D = window.DATA, S = null, mem = null;
  var ST = {};

  function blankStats() { return { wins: 0, perfects: 0, maxRally: 0, flawless: 0, spFinish: 0, spReturn: 0, comeback: 0, maxStreak: 0, beat: {}, vs: 0, scribble: 0, share: 0, challenge: 0, sheepWin: 0, normalWin: 0, dailyBest: 0, nukiMax: 0 }; }
  function newPlayer(name, face) {
    return { id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: name, face: face || 'boy', kimono: 'k_muji', paddle: 'p_hinode1', hane: 'h0', easy: null, stars: {}, stars2: {}, daily: {}, nuki: null, wk: null };   // stars2 = 本気の番付の星 / wk = 今週の成績 { k: 週の月曜, w: 勝ち数, b: 最高点, d: { 相手: 勝ちを数えた日 } }
  }
  function fresh() {
    var p = newPlayer('わたし', 'boy');
    return { v: 1, cur: p.id, players: [p], own: { paddle: ['p_hinode1'], hane: ['h0'], kimono: ['k_muji', 'k_ai'], bg: ['jinja'] }, bags: 0, stamps: {}, stats: blankStats(), set: { sfx: true, bgm: true, shake: true }, seen: {}, album: [], wkKey: '', lastWeek: null };   // wkKey = いま数えている週(月曜の日付) / lastWeek = 先週の1位 { k, id }
  }
  /* 古い・欠けた記録を 今の形に直す(足りない欄を足す。星は 0=なし 1=銀(やさしい) 2=金(ふつう)) */
  function fixPlayer(p, i) {
    var b = newPlayer('わたし', 'boy'), k, a, j;
    if (!p || typeof p !== 'object') return b;
    for (k in b) if (!(k in p) || (p[k] === undefined)) p[k] = k === 'id' ? b.id + i : b[k];
    if (typeof p.name !== 'string' || !p.name) p.name = 'わたし';
    if (!p.stars || typeof p.stars !== 'object') p.stars = {};
    if (!p.daily || typeof p.daily !== 'object') p.daily = {};
    if (!p.stars2 || typeof p.stars2 !== 'object') p.stars2 = {};
    for (k in p.stars2) { a = p.stars2[k]; if (!a || !a.length) { p.stars2[k] = [0, 0, 0]; continue; } for (j = 0; j < 3; j++) a[j] = a[j] === 2 ? 2 : a[j] ? 1 : 0; a.length = 3; }
    if (!p.wk || typeof p.wk !== 'object' || typeof p.wk.k !== 'string' || typeof p.wk.w !== 'number' || typeof p.wk.b !== 'number') p.wk = null;
    for (k in p.stars) { a = p.stars[k]; if (!a || !a.length) { p.stars[k] = [0, 0, 0]; continue; } for (j = 0; j < 3; j++) a[j] = a[j] === true ? (p.easy === false ? 2 : 1) : (a[j] === 2 ? 2 : a[j] === 1 ? 1 : 0); a.length = 3; }
    for (k in p.daily) if (!p.daily[k] || typeof p.daily[k].score !== 'number') delete p.daily[k];
    if (p.nuki && typeof p.nuki.score !== 'number') p.nuki = null;
    return p;
  }
  ST.load = function () {
    var raw = null, o;
    try { raw = localStorage.getItem(D.SAVE_KEY); } catch (e) { raw = mem; }
    try { o = raw ? JSON.parse(raw) : null; } catch (e2) { o = null; }
    if (!o || typeof o !== 'object' || !o.players || !o.players.length) o = fresh();
    var b = fresh(), k;
    try {
      for (k in b) if (!(k in o) || o[k] == null || (typeof b[k] === 'object' && typeof o[k] !== 'object')) o[k] = b[k];
      for (k in b.stats) if (typeof o.stats[k] !== typeof b.stats[k]) o.stats[k] = b.stats[k];
      for (k in b.own) if (!o.own[k] || !o.own[k].length) o.own[k] = b.own[k];
      for (k in b.set) if (!(k in o.set)) o.set[k] = b.set[k];
      if (typeof o.bags !== 'number' || !(o.bags >= 0)) o.bags = 0;
      if (typeof o.wkKey !== 'string') o.wkKey = '';
      if (!o.lastWeek || typeof o.lastWeek !== 'object' || typeof o.lastWeek.id !== 'string') o.lastWeek = null;
      if (!o.album || !o.album.length || !o.album.filter) o.album = [];
      o.album = o.album.filter(function (a) { return a && typeof a === 'object' && typeof a.face === 'string' && a.s && a.s.length >= 0 && a.s.every && a.s.every(function (q) { return q && q.length >= 2; }); }).slice(0, 8);
      o.players = o.players.map(fixPlayer);
    } catch (e3) { o = fresh(); }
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
  ST.goldOf = function (p) { var n = 0, k, i; for (k in p.stars) for (i = 0; i < 3; i++) if (p.stars[k][i] === 2) n++; return n; };
  ST.topRank = function (p) { var top = -1; D.OPP.forEach(function (o, i) { if (p.stars[o.id] && p.stars[o.id][0]) top = i; }); return top; };
  ST.unlockedUpTo = function (p) {   // ここまでの相手に挑める(前の相手に勝つと次が開く。ひみつの相手は横綱に勝つと出る)
    var n = 0; for (var i = 0; i < D.OPP.length; i++) { if (p.stars[D.OPP[i].id] && p.stars[D.OPP[i].id][0]) n = i + 1; else break; } return Math.min(n, D.OPP.length - 1);
  };
  ST.itemsOwned = function () { return S.own.paddle.length + S.own.hane.length + S.own.kimono.length; };
  /* 本気の番付(横綱に勝つと開く 2周目) */
  ST.honkiOpen = function (p) { return !!(p.stars.hinode && p.stars.hinode[0]); };
  ST.stars2Of = function (p) { var n = 0, k, i; for (k in p.stars2) for (i = 0; i < 3; i++) if (p.stars2[k][i]) n++; return n; };
  ST.unlocked2UpTo = function (p) { var n = 0; for (var i = 0; i < D.OPP.length; i++) { if (p.stars2[D.OPP[i].id] && p.stars2[D.OPP[i].id][0]) n = i + 1; else break; } return Math.min(n, D.OPP.length - 1); };
  /* 今週の順位: 月曜に新しくなる。先週の1位は lastWeek に残す(先週 だれも遊んでいなければ 無し) */
  ST.weekKey = function (off) { var d = new Date(Date.now() + (off || 0) * 864e5); d = new Date(d.getTime() - ((d.getDay() + 6) % 7) * 864e5); return '' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); };
  ST.weekRoll = function () {
    var cur = ST.weekKey(0), prev = ST.weekKey(-7), top = null;
    if (S.wkKey === cur) return false;
    if (S.wkKey === prev) { S.players.forEach(function (p) { if (p.wk && p.wk.k === prev && (p.wk.w > 0 || p.wk.b > 0) && (!top || p.wk.w > top.wk.w || (p.wk.w === top.wk.w && p.wk.b > top.wk.b))) top = p; }); S.lastWeek = top ? { k: prev, id: top.id } : null; }
    else if (!(S.lastWeek && S.lastWeek.k === prev)) S.lastWeek = null;
    S.wkKey = cur; return true;
  };
  ST.weekOf = function (p) { var cur = ST.weekKey(0); return p.wk && p.wk.k === cur ? p.wk : { k: cur, w: 0, b: 0 }; };
  /* 今週の成績に足す。key = 相手のしるし。同じ相手への勝ちは 1日1回だけ数える(w.d = { 相手: その日 }) */
  ST.weekAdd = function (p, win, score, key) { ST.weekRoll(); var w = ST.weekOf(p), day = ST.dateKey(0); if (!w.d || typeof w.d !== 'object') w.d = {}; if (win && !(key && w.d[key] === day)) { w.w++; if (key) w.d[key] = day; } if (score > w.b) w.b = score; p.wk = w; };
  ST.dateKey = function (off) { var d = new Date(Date.now() + (off || 0) * 864e5); return '' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); };
  ST.dateShort = function (key) { return parseInt(key.slice(4, 6), 10) + '/' + parseInt(key.slice(6, 8), 10); };
  ST.dateLabel = function (key) { return parseInt(key.slice(4, 6), 10) + '月' + parseInt(key.slice(6, 8), 10) + '日'; };
  ST.statsView = function () {
    var v = {}, k, days = {}, best = 0, stars = 0;
    for (k in S.stats) v[k] = S.stats[k];
    S.players.forEach(function (p) { stars = Math.max(stars, ST.starsOf(p)); for (var d in p.daily) { days[d] = 1; best = Math.max(best, p.daily[d].score || 0); } });
S.players.forEach(function (p) { v.gold = Math.max(v.gold || 0, ST.goldOf(p)); if (p.nuki) v.nuki = Math.max(v.nuki || 0, p.nuki.n); var h = 0, k; for (k in p.stars2) if (p.stars2[k][0]) h++; v.honki = Math.max(v.honki || 0, h); if (p.stars2.hinode && p.stars2.hinode[0]) v.honkiYoko = 1; });
    v.gold = v.gold || 0; v.nuki = Math.max(v.nuki || 0, S.stats.nukiMax || 0);
    v.stars = stars; v.dailyDays = Object.keys(days).length; v.dailyBest = best; v.players = S.players.length; v.items = ST.itemsOwned();
    return v;
  };
  ST.checkStamps = function (noBag) {   // 新しく押されたスタンプを返す(ごほうびの福袋は、何こ押しても 1回に1こまで。noBag のときは 呼んだ側で数える)
    var v = ST.statsView(), got = [];
    D.STAMPS.forEach(function (s) { if (!S.stamps[s.id]) { var ok = false; try { ok = s.t(v); } catch (e) {} if (ok) { S.stamps[s.id] = ST.dateKey(0); got.push(s); } } });
    if (got.length && !noBag) S.bags++;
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
  /* 落書きアルバム: ふたり対戦の落書きを 最近の8枚まで残す(点を間引いて 小さくする) */
  ST.addAlbum = function (faceId, sumi, strokes, name) {
    var out = [], total = 0, i, j, s, t, step;
    for (i = 0; i < strokes.length && total < 700; i++) {
      s = strokes[i]; step = s.length > 120 ? 4 : 2; t = [];
      for (j = 0; j + 1 < s.length && total < 700; j += step) { t.push(Math.round(s[j] * 100) / 100, Math.round(s[j + 1] * 100) / 100); total++; }
      if (step === 4 && s.length >= 4) t.push(Math.round(s[s.length - 2] * 100) / 100, Math.round(s[s.length - 1] * 100) / 100);
      if (t.length >= 2) out.push(t);
    }
    if (!out.length) return null;
    if (!S.album || !S.album.unshift) S.album = [];
    S.album.unshift({ face: faceId, sumi: (sumi || []).slice(0, 5), s: out, d: ST.dateKey(0), name: String(name || '').slice(0, 6) });
    if (S.album.length > 8) S.album.length = 8;
    ST.save(); return S.album[0];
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
