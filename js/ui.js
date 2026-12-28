'use strict';
/* 画面(題名・番付・今日の一番勝負・家族の番付・図鑑・設定・結果・ふたりで対戦)と、遊びの流れ。 */
(function () {
  var D = window.DATA, ST = window.STORE, E = window.ENGINE, A = window.ART, G = window.GAME, PI = Math.PI;
  var UI = { scr: null, chal: null, zukanTab: 'paddle', famTab: 'week', dailyTab: 'day', dayOff: 0, vs: null, last: null, nk: null, pendStamps: null }, S, $ui, $modal, $toast, $pause;
  var Q = {}; location.search.replace(/[?&]([^=&]+)=?([^&]*)/g, function (_, k, v) { Q[k] = decodeURIComponent(v); });
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function snd(n, o) { try { window.SND.play(n, o); } catch (e) {} }
  function bgm(n) { try { window.SND.bgm(n); } catch (e) {} }
  function applySound() { try { window.SND.setEnabled(S.set.sfx, S.set.bgm); } catch (e) {} G.set = S.set; }
  function toast(t, ms) { var d = document.createElement('div'); d.textContent = t; $toast.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 2600); }
  function put(html, cls) { $ui.innerHTML = '<div class="scr ' + (cls || 'paper') + '">' + html + '</div>'; return $ui.firstElementChild; }
  /* まんなかの窓。x を付けると 右上に「×」(小さい画面でも 必ず見える所に とじるボタン) */
  function modal(html, x) { $modal.innerHTML = '<div class="box">' + (x ? '<button type="button" class="xbtn" data-act="' + (x === true ? 'closeModal' : x) + '" aria-label="とじる">×</button>' : '') + html + '</div>'; $modal.classList.remove('hidden'); return $modal.firstElementChild; }
  function modalOpen() { return !$modal.classList.contains('hidden'); }
  function closeModal() { $modal.classList.add('hidden'); $modal.innerHTML = ''; }
  function fill(root) {   // data-face / data-icon の場所に 絵を入れる
    var i, n, list = root.querySelectorAll('[data-draw]');
    for (i = 0; i < list.length; i++) { n = list[i]; try { n.appendChild(DRAW[n.getAttribute('data-draw')](n)); } catch (e) {} n.removeAttribute('data-draw'); }
  }
  var DRAW = {
    pface: function (n) { var p = byId(n.getAttribute('data-id')) || ST.cur(); return A.faceCanvas(D.find(D.FACES, p.face), +n.getAttribute('data-s') || 40); },
    face: function (n) { return A.faceCanvas(D.find(D.FACES, n.getAttribute('data-id')), +n.getAttribute('data-s') || 40); },
    opp: function (n) { var o = UI.oppById(n.getAttribute('data-id')); return A.faceCanvas(n.getAttribute('data-hk') ? oppOf(o, true).face : o.face, +n.getAttribute('data-s') || 44); },
    icon: function (n) { var k = n.getAttribute('data-k'), list = k === 'paddle' ? D.PADDLES : k === 'hane' ? D.HANE : D.KIMONO; return A.icon(k, D.find(list, n.getAttribute('data-id')), +n.getAttribute('data-s') || 64); },
    bg: function (n) { return window.BG.thumb(n.getAttribute('data-id'), +n.getAttribute('data-w') || 120, +n.getAttribute('data-h') || 100); },
    me: function (n) { return meCanvas(ST.cur(), +n.getAttribute('data-s') || 110); },
    album: function (n) { var a = S.album[+n.getAttribute('data-i')]; return A.faceCanvas(D.find(D.FACES, a.face), +n.getAttribute('data-s') || 96, 'sad', { sumi: a.sumi, scribble: a.s }); }
  };
  function byId(id) { for (var i = 0; i < S.players.length; i++) if (S.players[i].id === id) return S.players[i]; return null; }
  function meCanvas(p, size) {
    var d = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement('canvas'), c;
    cv.width = Math.round(size * d); cv.height = Math.round(size * 1.15 * d); cv.style.width = size + 'px'; cv.style.height = size * 1.15 + 'px';
    c = cv.getContext('2d'); c.scale(cv.width / 130, cv.width / 130); c.translate(60, 138); A.char(c, ST.look(p), { t: 0.4 });
    c.translate(46, -96); A.hane(c, D.find(D.HANE, p.hane), -PI / 2, 1.1);
    return cv;
  }
  UI.oppById = function (id) { for (var i = 0; i < D.OPP.length; i++) if (D.OPP[i].id === id) return D.OPP[i]; return ST.dailyOpp(String(id).replace('daily', '')); };
  function starOne(v) { return v === 2 ? '<b class="g">★</b>' : v ? '<b class="s">★</b>' : '★'; }   // 金=ふつうで取った / 銀=やさしいで取った
  function starStr(a, hk) { a = a || []; return '<span class="stars' + (hk ? ' hk' : '') + '">' + [0, 1, 2].map(function (i) { return starOne(hk && a[i] ? 2 : a[i]); }).join('') + '</span>'; }   // hk = 本気の番付の星(紅の1色。「やさしい」「ふつう」どちらで取っても同じ)
  function hkOn(p) { return UI.honki && ST.honkiOpen(p); }
  function oppOf(o, hk) { var l = ST.oppLook(o), f, k; if (hk) { f = {}; for (k in l.face) f[k] = l.face[k]; f.hachimaki = '#c8281e'; f.honki = 1; l.face = f; } return l; }   // 本気の相手は 赤い はちまきと きりっとした まゆ
  function ensureMode(p) { if (p.easy === null || p.easy === undefined) { p.easy = Q.easy === '0' ? false : true; ST.save(); } }   // はじめての人は 聞かずに「やさしい」
  function goalText(g) { return g.k === 'perfect' ? '「かんぺき」を ' + g.n + '回 出して勝つ' : g.k === 'rally' ? 'ラリーを ' + g.n + '回 つづけて勝つ' : g.k === 'keep' ? '墨 ' + g.n + 'つ以内で勝つ' : g.k === 'special' ? '必殺ショットを ' + g.n + '回 使って勝つ' : '相手の必殺を 打ち返して勝つ'; }
  function goalMet(g, r) { return r.win && (g.k === 'perfect' ? r.perfect >= g.n : g.k === 'rally' ? r.maxRally >= g.n : g.k === 'keep' ? r.mySumi <= g.n : g.k === 'special' ? r.special >= g.n : r.spReturn >= g.n); }
  function whoRow() {
    return '<div class="who">' + S.players.map(function (p) { return '<button type="button" data-act="who" data-id="' + p.id + '" class="' + (p.id === S.cur ? 'on' : '') + '"><span data-draw="pface" data-id="' + p.id + '" data-s="36"></span>' + esc(p.name) + '</button>'; }).join('') + '<button type="button" class="add" data-act="addPlayer">+ 足す</button></div>';
  }
  function demo() {   // 題名のうしろで、相手どうしが打ち合う(見本の試合)
    var a = D.OPP[Math.floor(Math.random() * 4)], b = D.OPP[5 + Math.floor(Math.random() * 6)];
    G.start({ mode: 'demo', bg: 'fuji', A: { human: false, ai: { sig: 55, spd: 1, acc: 0.6 }, look: ST.look(ST.cur()), name: '' }, B: { human: false, ai: { sig: 55, spd: 1, acc: 0.6 }, look: ST.oppLook(b), name: '' }, onEnd: function () { if (UI.scr === 'title') demo(); } });
  }

  /* ───────── 題名 ───────── */
  function setDemoBox() {   // 見本試合を出してよい 空き(題字の下〜メニューの上)を 試合の画面に伝える
    var r = $ui.firstElementChild, lg, mn, ap, K;
    if (UI.scr !== 'title' || !r) return;
    try { lg = r.querySelector('.logo').getBoundingClientRect(); mn = r.querySelector('.menu').getBoundingClientRect(); ap = document.getElementById('app').getBoundingClientRect(); K = G.size().K; G.demoBox = { y0: (lg.bottom - ap.top) / K + 6, y1: (mn.top - ap.top) / K - 4 }; } catch (e) { G.demoBox = null; }
  }
  UI.title = function () {
    UI.scr = 'title'; $pause.classList.add('hidden'); bgm('title');
    var p = ST.cur();
    var r = put('<div>' + (UI.chal ? '<button type="button" class="chalbar" data-act="chalGo">挑戦状: <b>' + UI.chal.score + '点</b>を こえろ ▶</button>' : '') +
      '<div class="logo"><span class="kinga mincho">謹賀新年</span><span class="l1 mincho">新春</span><span class="l2 mincho">はねつき</span><span class="l3 mincho">大勝負</span><span class="yr">2027年 未(ひつじ)どし</span></div></div>' +
      '<div><div class="menu">' +
      '<button type="button" class="btn red" data-act="ladder"><i>番</i><span>勝ち抜き番付<small>ひとりで 15人に挑む</small></span></button>' +
      '<button type="button" class="btn" data-act="vs"><i>対</i><span>ふたりで対戦<small>1台を 向かい合って持つ</small></span></button>' +
      '<button type="button" class="btn white" data-act="daily"><i>日</i><span>今日の一番勝負<small>同じ相手で 点を競う・何人抜きも</small></span></button>' +
      '<button type="button" class="btn white" data-act="family"><i>家</i><span>家族の番付<small>この端末の 順位表</small></span></button>' +
      '</div><div class="foot">' +
      '<button type="button" class="btn white" data-act="pickWho"><span data-draw="pface" data-id="' + p.id + '" data-s="34"></span>' + esc(p.name) + '</button>' +
      '<button type="button" class="btn white" data-act="zukan">図鑑' + (S.bags > 0 ? '<span class="badge">' + S.bags + '</span>' : '') + '</button>' +
      '<button type="button" class="btn white" data-act="settings">設定</button>' +
      '</div></div>', 'title dim');
    fill(r);
    setDemoBox();
    if (!G.m || !G.demo) demo();
    flushStamps();
  };

  /* ───────── 勝ち抜き番付 ───────── */
  UI.ladder = function () {
    UI.scr = 'ladder'; G.stop(); G.idleBg = 'jinja'; bgm('title');
    var p = ST.cur(), hk = hkOn(p), open = hk ? ST.unlocked2UpTo(p) : ST.unlockedUpTo(p), h = '', i, o, lock, st;
    for (i = 0; i < D.OPP.length; i++) {
      o = D.OPP[i]; lock = i > open; st = (hk ? p.stars2 : p.stars)[o.id];
      if (o.secret && lock) { h += '<div class="ban lock"><span class="rk">？</span><span class="nm"><b>ひみつの相手</b><small>横綱に勝つと あらわれる</small></span></div>'; continue; }
      h += '<button type="button" class="ban' + (o.boss ? ' boss' : '') + (lock ? ' lock' : '') + (i === open && !(st && st[0]) ? ' next' : '') + '" data-act="pre" data-i="' + i + '"' + (lock ? ' disabled' : '') + '>' +
        '<span class="rk">' + D.RANKS[i] + '</span><span data-draw="opp" data-id="' + o.id + '" data-s="46"' + (hk ? ' data-hk="1"' : '') + '></span>' +
        '<span class="nm"><b>' + (lock ? '？？？' : esc(o.name)) + '</b><small' + (hk ? ' class="ka"' : '') + '>' + (lock ? '前の相手に勝つと 挑める' : hk ? '「' + esc(D.SERIFU[o.id].honki) + '」' : esc(o.kuse)) + '</small></span>' + starStr(st, hk) + '</button>';
    }
    var r = put('<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>' + (hk ? '本気の番付' : '勝ち抜き番付') + '</h2><span class="side">★ ' + (hk ? ST.stars2Of(p) : ST.starsOf(p)) + '/45</span></div>' + whoRow() +
      (ST.honkiOpen(p) ? '<div class="tabs two"><button type="button" data-act="ladTab" data-v="0" class="' + (hk ? '' : 'on') + '">番付</button><button type="button" data-act="ladTab" data-v="1" class="' + (hk ? 'on' : '') + '">本気の番付</button></div>' : '') +
      (hk ? '<p class="legend">横綱に勝った人だけの 2周目。みんな 本気です。星は <span class="stars hk"><b class="g">★</b></span>紅色</p>'
          : '<p class="legend">星の色 <span class="stars"><b class="g">★</b></span>金:ふつう <span class="stars"><b class="s">★</b></span>銀:やさしい</p>') + '<div class="scroll" id="ladList">' + h + '</div>');
    fill(r);
    var nx = r.querySelector('.ban.next'); if (nx && nx.scrollIntoView) { try { nx.scrollIntoView({ block: 'center' }); } catch (e) {} }
  };
  function modeSeg(p) {
    return '<div class="seg"><button type="button" data-act="setEasy" data-v="1" class="' + (p.easy !== false ? 'on' : '') + '">やさしい<small>どこでもタップ</small></button><button type="button" data-act="setEasy" data-v="0" class="' + (p.easy === false ? 'on' : '') + '">ふつう<small>ねらえる・必殺を選ぶ</small></button></div>';
  }
  UI.pre = function (i) {
    var o = D.OPP[i], p = ST.cur(), hk = hkOn(p), st = (hk ? p.stars2 : p.stars)[o.id] || [];
    UI.preI = i; ensureMode(p);
    function goal(v, t) { return '<div class="goal' + (v && hk ? ' ok hk' : v === 2 ? ' ok g' : v ? ' ok s' : '') + '"><i>★</i>' + t + '</div>'; }   // 本気の星は 紅の1色
    var wk = o.ai.weak ? '<p class="weak">にがて: <b>' + ((o.weakOpen || weakSeen(o.id)) ? '画面の' + (o.ai.weak === 'L' ? '左' : '右') + '</b>(そこへ打つと ミスしやすい)' : '?</b>(左右に打って さがそう)') + '</p>' : '';
    var m = modal('<h3 class="preh"><small>' + (hk ? '本気の番付・' : '') + D.RANKS[i] + '</small>' + esc(o.name) + '</h3><div class="vsface"><span data-draw="opp" data-id="' + o.id + '" data-s="84"' + (hk ? ' data-hk="1"' : '') + '></span><div><p' + (hk ? ' class="ka"' : '') + ' style="font-weight:800;margin:0">' + (hk ? '「' + esc(D.SERIFU[o.id].honki) + '」' : esc(o.kuse)) + '</p><p class="note" style="margin:4px 0 0">' + (hk ? '前より 正確で 足も速い。長いラリーでは 攻めこんでくる' : esc(o.hint)) + '</p>' + wk + '</div></div>' +
      '<div style="margin-top:6px">' + goal(st[0], '勝つ') + goal(st[1], goalText(o.goal)) + goal(st[2], '墨なしで勝つ(完全勝利)') + '</div>' +
      '<p class="note center" style="margin:8px 0 4px">' + esc(p.name) + ' の あそびかた' + (hk ? '' : '(「ふつう」で取ると 星が<b style="color:#b8861a">金色</b>)') + '</p>' + modeSeg(p) +
      '<button type="button" class="btn red" data-act="goLadder">勝負!</button>', true);
    fill(m);
  };
  function weakSeen(id) { return !!(S.seen.weak && S.seen.weak[id]); }
  function sideA(p) { var o = { human: true, easy: p.easy !== false, look: ST.look(p), name: p.name }; if (Q.bot) o.bot = E.BOTS[Q.bot] || E.BOTS.average; return o; }
  function startMatch(o) {
    closeModal(); $ui.innerHTML = ''; UI.scr = 'match'; $toast.innerHTML = ''; $pause.classList.remove('hidden'); $pause.classList.toggle('mid', !!o.twoP);
    o.spSeen = !!S.seen.sp; o.onSpTip = function () { S.seen.sp = 1; ST.save(); };
    o.sp2Seen = !!S.seen.sp2; o.onSp2Tip = function () { S.seen.sp2 = 1; ST.save(); }; o.awateSeen = !!S.seen.awate; o.onAwate = function () { S.seen.awate = 1; ST.save(); };
    if (o.oppId) o.onWeak = function () { if (!S.seen.weak || typeof S.seen.weak !== 'object') S.seen.weak = {}; if (!S.seen.weak[o.oppId]) { S.seen.weak[o.oppId] = 1; ST.save(); } };
    UI.scoreOpen = false;
    G.idleBg = null; G.start(o); bgm(o.boss ? 'boss' : 'match');
  }
  UI.goLadder = function (i) {
    var o = D.OPP[i], p = ST.cur(), hk = hkOn(p);
    ensureMode(p);
    startMatch({ mode: 'ladder', honki: hk, oppId: o.id, bg: o.bg, boss: !!o.boss || hk, rank: (hk ? '本気・' : '') + D.RANKS[i], banner: hk ? '本気の勝負!' : null, bannerSub: hk ? o.name + '「' + D.SERIFU[o.id].honki + '」' : null,
      A: sideA(p), B: { human: false, ai: hk ? E.honkiAi(o.ai) : o.ai, look: oppOf(o, hk), name: o.name, oid: o.id },
      onDecide: function (r) { record('ladder', o, i, r, p, hk); }, onEnd: function () { UI.result(); } });
  };

  /* ───────── 今日の一番勝負 ───────── */
  function dayKeys() { var a = [{ k: ST.dateKey(0), n: 'きょう' }, { k: ST.dateKey(-1), n: 'きのう' }]; if (UI.chal && UI.chal.date !== a[0].k && UI.chal.date !== a[1].k) a.push({ k: UI.chal.date, n: '挑戦状' }); return a; }
  UI.daily = function () {
    UI.scr = 'daily'; G.stop(); bgm('title');
    var keys = dayKeys(), cur = keys[Math.min(UI.dayOff, keys.length - 1)], o = ST.dailyOpp(cur.k), p = ST.cur(), mine = p.daily[cur.k], rows, h, nuki = UI.dailyTab === 'nuki';
    h = '<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>点数で勝負</h2><span class="side"></span></div>' + whoRow() +
      '<div class="tabs two"><button type="button" data-act="dTab" data-v="day" class="' + (nuki ? '' : 'on') + '">今日の一番勝負</button><button type="button" data-act="dTab" data-v="nuki" class="' + (nuki ? 'on' : '') + '">何人抜き</button></div>';
    if (nuki) {
      G.idleBg = 'jinja';
      rows = S.players.filter(function (q) { return q.nuki; }).sort(function (a, b) { return b.nuki.score - a.nuki.score; }).slice(0, 3);
      h += '<div class="scroll"><div class="card"><h3>何人抜き</h3><p class="note" style="margin:0">番付の相手が、1人目から 次々に出てきます(だんだん 手ごわくなる)。<br>・相手は <b>墨3つ</b>で 交代(' + (E.NUKI.max[1][0] + 1) + '人目から 2つ、' + (E.NUKI.max[2][0] + 1) + '人目から 1つ)<br>・自分の墨は <b>持ちこし</b>(1人抜くごとに 1つ消える。' + E.NUKI.noHeal + '人抜いたあとは 消えない)<br>・' + E.NUKI.fastFrom + '人目からは 球も 速くなる<br>・墨5つで おしまい。何人 抜けるかな?</p></div>' +
        '<div class="card center"><h3>' + esc(p.name) + ' の 最高記録</h3><div class="big">' + (p.nuki ? p.nuki.n + '<small style="font-size:18px">人抜き</small> ' + p.nuki.score + '<small style="font-size:18px">点</small>' : '<small style="font-size:17px;color:#5a3a2a">まだ 遊んでいません</small>') + '</div>' +
        (rows.length > 1 ? '<p class="note">' + rows.map(function (q, i) { return (i + 1) + '位 ' + esc(q.name) + ' ' + q.nuki.n + '人・' + q.nuki.score + '点'; }).join(' / ') + '</p>' : '') +
        '<p class="note">点数 = 抜いた人数×1000 + 相手につけた墨×100 + かんぺきの割合。</p></div></div>' +
        '<div class="under"><button type="button" class="btn red" data-act="goNuki">挑戦する</button></div>';
      fill(put(h)); return;
    }
    G.idleBg = o.bg; G.preloadBg(o.bg);
    rows = S.players.filter(function (q) { return q.daily[cur.k]; }).sort(function (a, b) { return b.daily[cur.k].score - a.daily[cur.k].score; }).slice(0, 3);
    h += '<div class="seg days">' + keys.map(function (d, i) { return '<button type="button" data-act="day" data-i="' + i + '" class="' + (d === cur ? 'on' : '') + '">' + d.n + ' ' + ST.dateShort(d.k) + '</button>'; }).join('') + '</div><div class="scroll">' +
      (UI.chal && UI.chal.date === cur.k ? '<div class="chal">挑戦状がとどいた!<br><span class="big">' + UI.chal.score + '点</span><br>を こえてみて</div>' : '') +
      '<div class="card"><h3>' + ST.dateLabel(cur.k) + 'の相手(みんな同じ)</h3><div class="vsface"><span data-draw="opp" data-id="' + o.id + '" data-s="76"></span><div><b style="font-size:18px">' + esc(o.name) + '</b><p class="note" style="margin:2px 0 0">' + esc(o.kuse) + '</p></div></div></div>' +
      '<div class="card center"><h3>' + esc(p.name) + ' の 最高点</h3><div class="big">' + (mine ? mine.score + '<small style="font-size:18px">点</small>' : '<small style="font-size:17px;color:#5a3a2a">まだ 遊んでいません</small>') + '</div>' +
      (rows.length > 1 ? '<p class="note">' + rows.map(function (q, i) { return (i + 1) + '位 ' + esc(q.name) + ' ' + q.daily[cur.k].score + '点'; }).join(' / ') + '</p>' : '') +
      '<p class="note">速く勝つ・墨を受けない・「かんぺき」の割合が高い ほど 高い点。<br>何度でも挑戦でき、その日の最高点が残ります。</p></div>' +
      '</div><div class="under"><button type="button" class="btn red" data-act="goDaily" data-k="' + cur.k + '">挑戦する</button>' +
      (mine ? '<button type="button" class="btn white sm" data-act="challenge" data-k="' + cur.k + '">挑戦状を送る</button>' : '') + '</div>';
    fill(put(h));
  };
  UI.goDaily = function (key) {
    var o = ST.dailyOpp(key), p = ST.cur();
    ensureMode(p);
    startMatch({ mode: 'daily', bg: o.bg, rank: ST.dateShort(key), rng: ST.rng(o.seed), A: sideA(p), B: { human: false, ai: o.ai, look: ST.oppLook(o), name: o.name, oid: o.id },
      onDecide: function (r) { record('daily', o, key, r, p); }, onEnd: function () { UI.result(); } });
  };

  /* ───────── 何人抜き: 墨を持ちこしたまま、次々に出てくる相手を 何人抜けるか ───────── */
  UI.goNuki = function () { var p = ST.cur(); ensureMode(p); UI.nk = { p: p, i: 0, sumi: [], prev: p.nuki ? { n: p.nuki.n, score: p.nuki.score, easy: p.nuki.easy } : null, tot: { n: 0, sumi: 0, perfect: 0, hits: 0 } }; nukiNext(); };
  function nukiNext() {
    var nk = UI.nk, p = nk.p, q = E.nukiOpp(nk.i, p.easy !== false), o = q.o, a = sideA(p);   // 相手の決まりは engine.js の nukiOpp(試しの道具と 同じもの)
    a.sumi0 = nk.sumi;
    startMatch({ mode: 'nuki', oppId: o.id, bg: o.bg, boss: !!o.boss, rank: (nk.i + 1) + '人目', banner: (nk.i + 1) + '人目', bannerSub: o.name + (q.max < 3 ? '(墨' + q.max + 'つで 交代!)' : q.ai.pace ? '(球が 速い!)' : '(墨3つで 交代)'), noTip: nk.i > 0, introT: nk.i ? 1.3 : undefined, endT: 1.7, rallyMin: q.rallyMin, rallyUp: q.rallyUp,
      A: a, B: { human: false, ai: q.ai, look: ST.oppLook(o), name: o.name, max: q.max, oid: o.id },
      onDecide: function (r) { nukiRecord(r, o, q); },
      onEnd: function (r) { if (r.win) { nk.sumi = q.heal ? r.sumiA.slice(1) : r.sumiA.slice(); nk.i++; nukiNext(); } else UI.result(); } });
  }
  /* 1人ごとに その場で 仮の記録を残す(とちゅうで やめても、そこまでの記録は残る)。
     「最高記録を ぬりかえた!」は、始める前の記録(nk.prev)と 最後の点数をくらべて決める。記録は 最後の点数で確定(札の点数と ずれない) */
  function nukiRecord(r, o, q) {
    var nk = UI.nk, p = nk.p, st = S.stats, t = nk.tot, sc, bags = 0, stamps = [], best, prev = nk.prev ? nk.prev.score : 0, rec;
    $pause.classList.add('hidden');
    t.sumi += r.oppSumi; t.perfect += r.perfect; t.hits += r.hits;
    if (r.win) { t.n++; st.nukiMax = Math.max(st.nukiMax || 0, t.n); if (G.o) { G.o.endText = t.n + '人抜き!'; G.o.endSub = (!q || q.heal) && r.mySumi > 0 ? '次へ! 墨が1つ 消える' : '次の相手へ!'; } }   // 何人抜きの勝ちは「勝ち数」には数えない
    st.perfects += r.perfect; st.maxRally = Math.max(st.maxRally, r.maxRally); st.maxStreak = Math.max(st.maxStreak, r.maxStreak); st.spFinish += r.spFinish; st.spReturn += r.spReturn;
    sc = E.nukiScore(t, p.easy !== false);
    best = sc.total > prev;
    rec = { n: t.n, score: sc.total, easy: p.easy !== false };
    if (!r.win) {   // おしまい: 記録を確定
      p.nuki = best ? rec : nk.prev;
      if (best && t.n > 0) bags++;
      stamps = ST.checkStamps(true); if (stamps.length) bags++;
      S.bags += bags;
      UI.last = { mode: 'nuki', o: o, key: null, r: r, p: p, got: [0, 0, 0], newStars: 0, sc: sc, stamps: stamps, bags: bags, n: t.n, best: best && t.n > 0, first: !nk.prev, prev: prev };
    } else if (best) p.nuki = rec;   // とちゅう: 仮の記録
    ST.save();
  }
  function challengeLink(key, score) { return 'https://' + D.URL + '/#c=' + key + '-' + score; }
  function lineUrl(txt, url) { return 'https://line.me/R/share?text=' + encodeURIComponent(txt + '\n' + url); }   // 文とアドレスだけ(名前は入れない)
  function lineBtn(txt, url, label, cls) { return '<a class="btn line' + (cls ? ' ' + cls : '') + '" data-act="lineSent" href="' + esc(lineUrl(txt, url)) + '" target="_blank" rel="noopener">' + (label || 'LINE で送る') + '</a>'; }
  UI.sendChallenge = function (key) {
    var p = ST.cur(), d = p.daily[key]; if (!d) return;
    var url = challengeLink(key, d.score), txt = '「' + D.TITLE + '」' + ST.dateLabel(key) + 'の一番勝負で ' + d.score + '点! こえてみて';
    UI.shareTxt = txt; UI.shareUrl = url;
    modal('<h3>挑戦状を送る</h3><p class="center"><b style="font-size:22px;color:#a3141c">' + d.score + '点</b> の挑戦状<br>受けとった人がリンクを開くと、同じ相手に挑めます。</p>' + lineBtn(txt, url) +
      '<button type="button" class="btn white" data-act="chalOther">' + (navigator.share ? 'ほかのアプリで送る' : 'リンクを コピーする') + '</button>', true);
  };
  UI.chalOther = function () {
    var txt = UI.shareTxt, url = UI.shareUrl;
    S.stats.challenge++; ST.save(); afterStamps();
    if (navigator.share) { navigator.share({ title: D.TITLE, text: txt, url: url }).catch(function () {}); return; }
    var done = function () { toast('挑戦状のリンクを コピーしました。はりつけて 送ってね', 3600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt + '\n' + url).then(done, function () { showLink(txt, url); }); else showLink(txt, url);
  };
  function showLink(txt, url) { modal('<h3>挑戦状</h3><p>下の文を コピーして 送ってね</p><input class="name" style="font-size:13px" readonly value="' + esc(txt + ' ' + url) + '">', true); }

  /* ───────── 試合のあと(ひとり用) ───────── */
  /* 勝負が決まった瞬間に 記録を残す(「勝負あり!」の間に やめても・アプリを閉じても、勝ち・星・福袋は消えない)。
     福袋は 1試合で 多くて2こ: 新しい星(何こ取っても1こ)・その日 初めての一番勝負・新しいスタンプ(何こ押しても1こ) */
  function record(mode, o, key, r, p, hk) {
    var st = S.stats, newStars = 0, got = [0, 0, 0], sc = null, rec, ok, i, bags = 0, stamps, lv = p.easy === false ? 2 : 1, chal = null;
    $pause.classList.add('hidden');
    if (r.win) { st.wins++; st.beat[o.id] = 1; if (r.mySumi === 0) st.flawless++; if (r.comeback) st.comeback++; if (p.face === 'sheep') st.sheepWin++; if (p.easy === false) st.normalWin++; }
    st.perfects += r.perfect; st.maxRally = Math.max(st.maxRally, r.maxRally); st.maxStreak = Math.max(st.maxStreak, r.maxStreak); st.spFinish += r.spFinish; st.spReturn += r.spReturn;
    if (mode === 'ladder') {
      rec = (hk ? p.stars2 : p.stars)[o.id] || [0, 0, 0]; ok = [r.win, goalMet(o.goal, r), r.win && r.mySumi === 0];
      for (i = 0; i < 3; i++) if (ok[i]) { got[i] = lv; if ((rec[i] || 0) < lv) { rec[i] = lv; newStars++; } }   // 銀の星は「ふつう」で取り直すと 金に上がる
      (hk ? p.stars2 : p.stars)[o.id] = rec; if (newStars) bags++; if (r.win) ST.ownBg(o.bg);
    } else {
      sc = E.dailyScore(r, p.easy !== false);
      if (!p.daily[key]) bags++;
      if (!p.daily[key] || sc.total > p.daily[key].score) p.daily[key] = { score: sc.total, win: r.win, sumi: r.mySumi };
      if (UI.chal && UI.chal.date === key) chal = { score: UI.chal.score, beat: sc.total > UI.chal.score, diff: UI.chal.score - sc.total };
    }
    ST.weekAdd(p, r.win, sc ? sc.total : 0, (mode === 'ladder' ? (hk ? 'h' : 'l') : 'd') + o.id);   // 今週の順位(勝ち数と 一番勝負の最高点)
    stamps = ST.checkStamps(true); if (stamps.length) bags++;
    bags = Math.min(2, bags);
    if (chal && chal.beat) {   // 挑戦状を こえた: 福袋1こ。題名の帯は消す(同じ挑戦状で 2回は もらえない)
      bags++; if (!S.seen.chal || typeof S.seen.chal !== 'object') S.seen.chal = {};
      S.seen.chal[UI.chal.date + '-' + UI.chal.score] = 1; UI.chal = null;
      try { if (history.replaceState) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    S.bags += bags;
    ST.save();
    UI.last = { mode: mode, o: o, key: key, r: r, p: p, got: got, newStars: newStars, sc: sc, stamps: stamps, bags: bags, chal: chal, hk: !!hk };
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function stampText(list) { return list.length === 1 ? 'スタンプ「' + list[0].name + '」を押した!' : 'スタンプを ' + list.length + 'こ押した!(' + list.slice(0, 2).map(function (x) { return x.name; }).join('・') + (list.length > 2 ? ' ほか' : '') + ')'; }
  UI.result = function (keep) {
    var L = UI.last, r, o, h, word, card, next, root, three;
    if (!L) { UI.title(); return; }
    r = L.r; o = L.o;
    if (keep && UI.card) { word = UI.cardWord; } else UI.shareKind = 0;
    UI.scr = 'result'; $pause.classList.add('hidden'); G.stop(); G.idleBg = o.bg; bgm('title');
    if (!word) word = L.mode === 'nuki' ? (L.n >= 7 ? 'あっぱれ! 今年の主役です' : L.n >= 3 ? 'いい調子。つぎは もっと先へ' : L.n >= 1 ? 'まずは一歩。もう一番!' : 'くやしい! もう一番!') : r.win ? (r.mySumi === 0 ? pick(D.WORDS.flawless) : r.mySumi >= 4 ? pick(D.WORDS.close) : pick(D.WORDS.win)) : (r.oppSumi >= 4 ? pick(D.WORDS.close) : pick(D.WORDS.lose));
    card = makeCard({ title: L.mode === 'nuki' ? '何人抜き' : L.mode === 'daily' ? ST.dateLabel(L.key) + 'の一番勝負' : (L.hk ? '本気の番付 ' : '勝ち抜き番付 ') + D.RANKS[L.key], win: r.win, hk: L.hk, me: { look: ST.look(L.p), name: L.p.name, sumi: r.sumiA }, opp: { look: oppOf(o, L.hk), name: o.name, sumi: r.sumiB },
      score: L.sc ? L.sc.total : null, nuki: L.mode === 'nuki' ? L.n : null, stars: L.mode === 'ladder' ? ((L.hk ? L.p.stars2 : L.p.stars)[o.id] || []) : null, word: word });
    UI.card = card; UI.cardWord = word; UI.card2 = null; UI.meiba = meibaOf(L);
    next = L.mode === 'ladder' && r.win && L.key + 1 < D.OPP.length && L.key + 1 <= (L.hk ? ST.unlocked2UpTo(L.p) : ST.unlockedUpTo(L.p));
    three = (next ? 1 : 0) + 1 + (S.bags > 0 ? 1 : 0) >= 3;
    h = '<div class="cardimg" id="cardSlot"></div>' +
      (L.mode === 'ladder' ? '<div class="gotstar' + (L.hk ? ' hk' : '') + '">' + [0, 1, 2].map(function (i) { return (L.got[i] === 2 || (L.hk && L.got[i])) ? '<b class="g">★</b>' : L.got[i] ? '<b class="s">★</b>' : '★'; }).join('') + '</div>' : '') +
      (UI.meiba && UI.meiba.top ? '<button type="button" class="stampline meiba" data-act="meibaCard">名場面: <b>' + esc(UI.meiba.short || UI.meiba.head) + '</b> → 札にする</button>' : '') +
      (L.stamps && L.stamps.length ? '<div class="stampline">' + esc(stampText(L.stamps)) + '</div>' : '') +
      (L.mode === 'nuki' && L.best ? '<div class="stampline best">' + (L.first ? 'はじめての記録!' : '記録を ぬりかえた!<small>前は ' + L.prev + '点</small>') + '</div>' : '') +
      (L.chal ? '<div class="stampline' + (L.chal.beat ? ' best' : '') + '" id="chalRes">' + (L.chal.beat ? '<b>' + L.chal.score + '点</b>の挑戦状を こえた!' : '挑戦状(' + L.chal.score + '点)まで あと <b>' + (L.chal.diff + 1) + '点</b>!') + '</div>' : '') +
      (L.sc ? '<div class="score' + (UI.scoreOpen ? ' open' : '') + '"><button type="button" class="sum" data-act="scoreMore"><span>合計 <small>' + (UI.scoreOpen ? 'とじる ▲' : 'くわしく ▼') + '</small></span><b>' + L.sc.total + '点</b></button><div class="parts">' + L.sc.parts.filter(function (x) { return x[1] > 0; }).map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>+' + x[1] + '</b></div>'; }).join('') + '</div></div>' : '') +
      '<div class="acts">' +
      (L.chal && L.chal.beat   // 挑戦状を こえたとき: 1段目に「お返しの挑戦状」と福袋、2段目に小さく3つ(札を大きく見せるため 段を増やさない)
        ? '<div class="row wide1"><button type="button" class="btn" data-act="challenge" data-k="' + L.key + '" id="chalBack">お返しの挑戦状を送る</button>' + (S.bags > 0 ? '<button type="button" class="btn red" data-act="bag">福袋 ' + S.bags + 'こ</button>' : '') + '</div>' +
          '<div class="row"><button type="button" class="btn white sm" data-act="again">もう1回</button><button type="button" class="btn white sm" data-act="share">札を送る</button><button type="button" class="btn white sm" data-act="daily">もどる</button></div></div>'
        : '<div class="row' + (three ? ' three' : '') + '">' + (next ? '<button type="button" class="btn" data-act="pre" data-i="' + (L.key + 1) + '">次の相手</button>' : '') + '<button type="button" class="btn' + (next ? ' white' : '') + '" data-act="again">もう1回</button>' +
          (S.bags > 0 ? '<button type="button" class="btn red" data-act="bag">福袋 ' + S.bags + 'こ</button>' : '') + '</div>' +
          '<div class="row"><button type="button" class="btn white sm" data-act="share">札を送る</button>' + (L.mode === 'daily' ? '<button type="button" class="btn white sm" data-act="challenge" data-k="' + L.key + '">挑戦状</button>' : '') + '<button type="button" class="btn white sm" data-act="' + (L.mode === 'ladder' ? 'ladder' : 'daily') + '">もどる</button></div></div>');
    root = put(h, 'res dim' + (UI.meiba && UI.meiba.top ? ' mb' : '')); root.querySelector('#cardSlot').appendChild(card);
    // 3勝したら 1回だけ「ふつう」にさそう
    if (!keep && r.win && L.p.easy !== false && S.stats.wins >= 3 && !S.seen.invite && (r.renda || 0) <= r.perfect + r.good) {   // 連打で勝った試合のあとは さそわない(ふつうは 連打では打てないので)
      S.seen.invite = 1; ST.save();
      setTimeout(function () { if (UI.scr === 'result' && !modalOpen()) modal('<h3>「ふつう」に 挑戦?</h3><p>画面の 左・まん中・右をタップして、自分で ねらえるようになります。</p><p>「ふつう」で取った星は <b style="color:#b8861a">金色</b>に。前に取った銀の星も、取り直すと 金に上がります。</p><p class="note">あとからでも、相手の紹介の窓で いつでも切りかえられます。</p><button type="button" class="btn" data-act="inviteYes">ふつうに してみる</button><button type="button" class="btn white sm" data-act="closeModal">やさしいの まま</button>', true); }, 1300);
    }
  };

  /* 名場面: 試合のあとに 1つ えらぶ(長いラリー → 必殺で決着 → 完全勝利 → 墨だらけの顔) */
  function meibaOf(L) {
    var r = L.r, o = L.o, sf = D.SERIFU[o.id] || { yarare: ['…'], doya: ['…'] }, me = { look: ST.look(L.p), name: L.p.name, sumi: r.sumiA }, opp = { look: oppOf(o, L.hk), name: o.name, sumi: r.sumiB }, n = r.maxRally % 3;
    if (r.maxRally >= 15) return { top: 1, k: 'rally', head: 'ラリー ' + r.maxRally + '回!', cap: '打って 打って ' + r.maxRally + '回。手に あせ にぎる 名勝負', me: me, opp: opp };
    if (r.win && r.spFinish) return { top: 1, k: 'face', who: opp, gei: 'tama', head: '必殺で 決着!', cap: 'さいごは 必殺の一打で ぴしゃり', say: sf.yarare[n], me: me, opp: opp };
    if (r.win && r.mySumi === 0) return { top: 1, k: 'face', who: opp, gei: 'naki', head: '墨ひとつ ない 完全勝利', short: '完全勝利!', cap: L.p.name + ' の顔は ぴかぴかの まま', say: sf.yarare[n], me: me, opp: opp };
    if (r.win) return { k: 'face', who: opp, gei: 'naki', head: o.name, cap: '墨だらけ。勝負のあとは 顔を あらおう', say: sf.yarare[n], me: me, opp: opp };
    return { k: 'face', who: me, gei: 'naki', head: '墨だらけの ' + L.p.name, cap: 'これも お正月の 思い出', say: sf.doya[n], by: opp, me: me, opp: opp };
  }
  /* ───────── 結果の札(1枚の画像) ───────── */
  function makeCard(o) {
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), W = 720, H = 960, g, i, MIN = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif', F = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic UI","Meiryo","Noto Sans JP",sans-serif';
    cv.width = W; cv.height = H;
    function t(s, x, y, size, col, font, edge, lw, maxW) { c.font = '900 ' + size + 'px ' + (font || F); c.textAlign = 'center'; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = lw || size * 0.2; c.strokeStyle = edge; c.strokeText(s, x, y, maxW); } c.fillStyle = col; c.fillText(s, x, y, maxW); }
    function faceIn(who, x, y, r, ex, ring) { c.save(); c.translate(x, y); c.fillStyle = '#fff8ea'; c.beginPath(); c.arc(0, 0, r * 1.28, 0, 7); c.fill(); c.lineWidth = r * 0.07; c.strokeStyle = ring; c.stroke(); c.save(); c.beginPath(); c.arc(0, 0, r * 1.25, 0, 7); c.clip(); c.translate(0, r * 0.1); A.face(c, r, who.look.face, ex, { sumi: who.sumi, scribble: who.scribble }); c.restore(); c.restore(); }
    g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d8322a'); g.addColorStop(1, '#9a1420'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.1; c.strokeStyle = '#fff'; c.lineWidth = 3; for (var y = 0; y < 18; y++) for (i = -1; i < 10; i++) { c.beginPath(); c.arc(i * 80 + (y % 2) * 40, y * 56 + 56, 38, PI, PI * 2); c.stroke(); c.beginPath(); c.arc(i * 80 + (y % 2) * 40, y * 56 + 56, 22, PI, PI * 2); c.stroke(); } c.globalAlpha = 1;
    c.lineWidth = 10; c.strokeStyle = '#ffd24a'; A.rr(c, 16, 16, W - 32, H - 32, 28); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff3b0'; A.rr(c, 30, 30, W - 60, H - 60, 20); c.stroke();
    t(D.TITLE, W / 2, 92, 52, '#ffd24a', MIN, '#5a0a10', 12);
    t(o.title, W / 2, 152, 28, '#fff', F, '#5a0a10', 7);
    if (o.meiba) {   // 名場面の札
      var M = o.meiba, bw;
      function fuki(str, x, y, tx, ty) { c.font = '900 30px ' + F; bw = Math.min(400, c.measureText(str).width + 48); c.fillStyle = '#fff'; c.strokeStyle = '#1c1210'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 14, y); c.lineTo(tx, ty); c.lineTo(x + 14, y); c.closePath(); c.fill(); c.stroke(); A.rr(c, x - bw / 2, y - 32, bw, 64, 32); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - 11, y); c.lineTo(tx, ty); c.lineTo(x + 11, y); c.closePath(); c.fill(); t(str, x, y + 2, 30, '#2a1410', F, null, 0, bw - 30); }
      if (M.k === 'rally') {
        faceIn(M.me, 196, 440, 118, 'hit', '#ffd24a'); faceIn(M.opp, 524, 440, 118, 'hit', '#1c1210');
        c.save(); c.translate(W / 2, 292); A.hane(c, M.me.look.hane || D.HANE[0], -PI / 2, 3.4); c.restore();
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 5; c.setLineDash([4, 16]); c.lineCap = 'round'; c.beginPath(); c.moveTo(214, 300); c.quadraticCurveTo(W / 2, 186, 506, 300); c.stroke(); c.setLineDash([]);
        t(M.me.name, 196, 622, 28, '#fff', F, '#5a0a10', 7, 280); t(M.opp.name, 524, 622, 28, '#fff', F, '#5a0a10', 7, 300);
        t(M.head, W / 2, 706, 76, '#ffd24a', MIN, '#5a0a10', 14, W - 80);
      } else {
        faceIn(M.who, W / 2 - (M.by ? 40 : 0), 462, 172, 'sad', '#1c1210'); c.save(); c.translate(W / 2 - (M.by ? 40 : 0), 462 + 17.2); A.gei(c, 172, M.gei, 0.3); c.restore();
        if (M.by) { faceIn(M.by, 600, 262, 52, 'joy', '#ffd24a'); c.save(); c.translate(600, 262 + 5.2); A.gei(c, 52, 'doya', 0.2); c.restore(); if (M.say) fuki(M.say, 330, 236, 532, 256); }
        else if (M.say) fuki(M.say, 480, 232, 440, 300);
        t(M.head, W / 2, 722, 50, '#ffd24a', MIN, '#5a0a10', 11, W - 90);
      }
    } else if (o.album) {   // 落書きアルバムの1枚
      faceIn(o.opp, W / 2, 440, 200, 'sad', '#1c1210');
      t(o.date + ' の 落書き', W / 2, 738, 32, '#fff', F, '#5a0a10', 7, W - 100);
    } else if (o.vs) {   // ふたりで対戦: 勝った人(左)と、落書きされた負けた人(右・大きく)
      faceIn(o.opp, W / 2 + 70, 468, 182, 'sad', '#1c1210'); faceIn(o.me, 112, 262, 66, 'joy', '#ffd24a');   // 落書きされた顔が主役
      c.fillStyle = 'rgba(154,20,32,.94)'; A.rr(c, 30, 604, 156, 104, 18); c.fill(); c.lineWidth = 3; c.strokeStyle = '#ffd24a'; c.stroke();   // 勝った人の名前は 大きい顔の丸に かからない 左下の札に
      t('勝ち!', 108, 638, 38, '#ffd24a', MIN, '#5a0a10', 9); t(o.me.name, 108, 682, 24, '#fff', F, '#5a0a10', 6, 142);
      t(o.opp.name + '  墨 ' + o.me.sumi.length + ' 対 ' + o.opp.sumi.length, W / 2, 738, 30, '#fff', F, '#5a0a10', 7, W - 100);
    } else {
      faceIn(o.me, W / 2 - 60, 380, 150, o.win ? 'joy' : 'sad', '#ffd24a'); faceIn(o.opp, W - 150, 520, 70, o.win ? 'sad' : 'joy', '#1c1210');
      t('対 ' + o.opp.name, W - 170, 628, 22, '#fff', F, '#5a0a10', 5, 300); t(o.me.name, 150, 592, 30, '#fff', F, '#5a0a10', 7, 260);
      t(o.win ? '勝ち!' : '負け…', 150, 664, 64, o.win ? '#ffd24a' : '#dfe6f2', MIN, '#5a0a10', 13);
      if (o.nuki != null) { c.fillStyle = 'rgba(154,20,32,.92)'; A.rr(c, 40, 618, 260, 100, 20); c.fill(); t(o.nuki + '人抜き', 170, 668, 60, '#ffd24a', MIN, '#5a0a10', 13, 250); t(o.score + '点', W / 2 + 150, 708, 64, '#fff', F, '#5a0a10', 13); }
      else if (o.score != null) { t(o.score + '点', W / 2 + 130, 708, 76, '#fff', F, '#5a0a10', 14); }
      else { t('墨 ' + o.me.sumi.length + ' 対 ' + o.opp.sumi.length, W / 2 + 150, 690, 38, '#fff', F, '#5a0a10', 9); if (o.stars) for (i = 0; i < 3; i++) t(o.stars[i] ? '★' : '☆', W / 2 + 150 + (i - 1) * 56, 742, 44, (o.hk && o.stars[i]) ? '#ff8a7a' : o.stars[i] === 2 ? '#ffd24a' : o.stars[i] ? '#e4ebf5' : '#ffd24a', F, '#5a0a10', 8); }
    }
    c.fillStyle = '#fff8ea'; A.rr(c, 60, 782, W - 120, 74, 20); c.fill(); c.lineWidth = 4; c.strokeStyle = '#1c1210'; c.stroke();
    t(o.word, W / 2, 820, 30, '#3a1a14', F, null, 0, W - 160);
    t('あそんでね → ' + D.URL, W / 2, 896, 24, '#fff3b0', F, '#5a0a10', 6);
    return cv;
  }
  function canShareFile() { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (e) { return false; } }
  UI.share = function () {   // 札を大きく出す。絵を送れる端末: いちばん上に「絵つきで送る」+ 小さく「リンクだけ送る」。送れない端末: 長押しで保存 + リンクだけ送る
    var mb = UI.scr === 'result' && UI.meiba, kind = mb && UI.shareKind ? 1 : 0, cv = kind ? (UI.card2 || (UI.card2 = makeCard({ title: '名場面', meiba: UI.meiba, word: UI.meiba.cap }))) : UI.card, L = UI.last, src = '', txt, url = 'https://' + D.URL + '/', can = canShareFile(); if (!cv) return;
    UI.shareCv = cv;
    try { src = cv.toDataURL('image/jpeg', 0.9); } catch (e) {}
    if (UI.scr === 'vsres' || UI.scr === 'zukan') txt = '「' + D.TITLE + '」ふたりで対戦! 負けた人の顔は 落書きだらけ。勝負しよう';
    else if (L && L.mode === 'daily') { txt = '「' + D.TITLE + '」で ' + L.sc.total + '点! 勝負しよう'; url = challengeLink(L.key, L.sc.total); }
    else if (L && L.mode === 'nuki') txt = '「' + D.TITLE + '」の何人抜きで ' + L.n + '人抜き・' + L.sc.total + '点! 勝負しよう';
    else txt = '「' + D.TITLE + '」で ' + (L ? L.o.name + ' に ' + (L.r.win ? '勝った!' : '負けた…') : '遊んだよ') + ' 勝負しよう';
    if (kind) txt = '「' + D.TITLE + '」の名場面「' + UI.meiba.head + '」 勝負しよう';
    UI.shareTxt = txt; UI.shareUrl = url;
    modal('<h3>札を送る</h3>' + (mb ? '<div class="seg cardkind"><button type="button" data-act="cardKind" data-v="0" class="' + (kind ? '' : 'on') + '">結果の札</button><button type="button" data-act="cardKind" data-v="1" class="' + (kind ? 'on' : '') + '">名場面の札</button></div>' : '') + (src ? '<img class="cardbig' + (can ? ' withbtn' : '') + (mb ? ' kind' : '') + '" alt="' + (kind ? '名場面の札' : '結果の札') + '" src="' + src + '">' : '<p class="center">この端末では 画像を作れませんでした</p>') +
      (can && src ? '<button type="button" class="btn line big1" data-act="shareFile">絵つきで送る(LINE など)</button><p class="note center" style="margin:4px 0 0">送り先に LINE を えらべます。画像の長押しで 保存も できます</p>' + lineBtn(txt, url, 'リンクだけ送る(LINE)', 'sm linkonly')
        : (src ? '<p class="note center" style="margin:4px 0 0">画像を 長押しすると 保存できます</p>' : '') + lineBtn(txt, url, 'リンクだけ送る(LINE)')), true);
  };
  UI.shareFile = function () {
    var cv = UI.shareCv || UI.card; if (!cv || !cv.toBlob) return;
    cv.toBlob(function (b) { var file; if (!b) return; try { file = new File([b], 'hanetsuki.png', { type: 'image/png' }); navigator.share({ files: [file], title: D.TITLE, text: (UI.shareTxt || D.TITLE) + '\n' + (UI.shareUrl || 'https://' + D.URL + '/') }).then(function () { S.stats.share++; ST.save(); afterStamps(); }, function () {}); } catch (e) {} }, 'image/png');
  };
  /* スタンプのお知らせ: 結果の画面では 札の下に小さく。ふたり対戦・試合中は 出さずに ためておき、題名にもどったとき まとめて出す */
  function stampNote(list) {
    if (!list || !list.length) return;
    if (UI.scr === 'result' && UI.last) { UI.last.stamps = (UI.last.stamps || []).concat(list); snd('stamp'); if (!modalOpen()) UI.result(true); return; }
    if (UI.scr === 'vsres' || UI.scr === 'scribble' || UI.scr === 'match' || UI.scr === 'vs') { UI.pendStamps = (UI.pendStamps || []).concat(list); return; }
    toast(stampText(list), 3200); snd('stamp');
  }
  function flushStamps() { var l = UI.pendStamps; if (l && l.length) { UI.pendStamps = null; setTimeout(function () { toast(stampText(l), 3200); snd('stamp'); }, 500); } }
  function refreshBags() { if (UI.scr === 'result' && !modalOpen()) UI.result(true); }
  function afterStamps() { stampNote(ST.checkStamps()); }

  /* ───────── 福袋 ───────── */
  UI.bag = function () {
    if (S.bags <= 0) return;
    modal('<div class="bagbox"><h3>福袋(のこり ' + S.bags + 'こ)</h3><div class="fuku" id="fuku"><div class="knot"></div><div class="sack mincho">福</div></div><button type="button" class="btn red" data-act="bagOpen">あける!</button></div>', 'bagClose');
  };
  UI.bagOpen = function () {
    var f = document.getElementById('fuku'); if (!f || f.classList.contains('shake')) return;
    f.classList.add('shake'); snd('open');
    setTimeout(function () {
      var it = ST.openBag(), names = { paddle: '羽子板', hane: '羽根', kimono: '着物' }, m;
      if (!it) { closeModal(); return; }
      snd('get');
      if (it.kind === 'none') { m = modal('<div class="bagbox"><h3>大吉!</h3><p>集めものは ぜんぶ そろっています。<br>今年も いい年に なりますように。</p></div>', 'bagClose'); return; }
      UI.prize = it;
      m = modal('<div class="bagbox"><span class="kind">' + names[it.kind] + '</span><div class="prize"><span data-draw="icon" data-k="' + it.kind + '" data-id="' + it.def.id + '" data-s="100"></span></div><h3 style="margin-top:8px">' + esc(it.def.name) + '</h3>' +
        '<p class="note">集めた数 ' + ST.itemsOwned() + ' / ' + D.itemCount() + '</p>' +
        '<button type="button" class="btn" data-act="bagUse">' + esc(ST.cur().name) + ' が つかう</button>' + (S.bags > 0 ? '<button type="button" class="btn red" data-act="bag">つぎの福袋(' + S.bags + 'こ)</button>' : '') + '</div>', 'bagClose');
      fill(m); afterStamps();
    }, 720);
  };

  /* ───────── 家族の番付 ───────── */
  UI.family = function () {
    UI.scr = 'family'; G.stop(); G.idleBg = 'jinja'; bgm('title');
    var key = ST.dateKey(0), list, h;
    if (ST.weekRoll()) ST.save();
    list = S.players.slice().sort(function (a, b) {
      if (UI.famTab === 'week') return (ST.weekOf(b).w * 1e6 + ST.weekOf(b).b) - (ST.weekOf(a).w * 1e6 + ST.weekOf(a).b);
      if (UI.famTab === 'daily') return ((b.daily[key] || {}).score || -1) - ((a.daily[key] || {}).score || -1);
      if (UI.famTab === 'nuki') return ((b.nuki || {}).score || -1) - ((a.nuki || {}).score || -1);
      return (ST.topRank(b) * 100 + ST.starsOf(b) + ST.goldOf(b) * 0.01) - (ST.topRank(a) * 100 + ST.starsOf(a) + ST.goldOf(a) * 0.01);
    });
    function tab(v, t) { return '<button type="button" data-act="famTab" data-v="' + v + '" class="' + (UI.famTab === v ? 'on' : '') + '">' + t + '</button>'; }
    h = '<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>家族の番付</h2><span class="side"></span></div>' +
      '<div class="tabs">' + tab('week', '今週') + tab('daily', '一番勝負') + tab('nuki', '何人抜き') + tab('ladder', '番付') + '</div><div class="scroll">' +
      list.map(function (p, i) {
        var wk = ST.weekOf(p), champ = UI.famTab === 'week' && S.lastWeek && S.lastWeek.id === p.id ? '<i class="champ" title="先週の1位">先週1位</i>' : '';
        var v = UI.famTab === 'week' ? wk.w + '勝<small>' + (wk.b ? '最高 ' + wk.b + '点' : '一番勝負 まだ') + '</small>' : UI.famTab === 'daily' ? (p.daily[key] ? p.daily[key].score + '点' : 'まだ') : UI.famTab === 'nuki' ? (p.nuki ? p.nuki.n + '人抜き<small>' + p.nuki.score + '点</small>' : 'まだ') : '★' + ST.starsOf(p), tr = ST.topRank(p);
        return '<div class="rankrow' + (p.id === S.cur ? ' on' : '') + '"><span class="no">' + (i + 1) + '</span><span data-draw="pface" data-id="' + p.id + '" data-s="44"></span><span class="nm">' + esc(p.name) + '<small>' + (UI.famTab === 'week' ? (champ || (p.easy === false ? 'ふつう' : 'やさしい')) : UI.famTab === 'ladder' ? (tr >= 0 ? D.RANKS[tr] + ' まで・金★' + ST.goldOf(p) : 'これから') : UI.famTab === 'nuki' ? (p.nuki ? (p.nuki.easy ? 'やさしい' : 'ふつう') : '') : (p.easy === false ? 'ふつう' : 'やさしい')) + '</small></span><span class="val">' + v + '</span><button type="button" class="ed" data-act="editPlayer" data-id="' + p.id + '">変更</button></div>';
      }).join('') +
      '<button type="button" class="btn white" data-act="addPlayer" style="width:100%;margin-top:6px">+ 遊ぶ人を足す</button><p class="note">' + (UI.famTab === 'week' ? '「今週」は 月曜に 新しくなります。番付と一番勝負の 勝ち数で ならびます(同じなら 一番勝負の最高点)。' : '「一番勝負」は きょうの点数。「変更」で 名前・顔を変えられます。') + '</p></div>';
    fill(put(h));
  };
  UI.editPlayer = function (id) {
    var p = id ? byId(id) : null, face = p ? p.face : D.FACES[S.players.length % D.FACES.length].id;
    UI.edit = { id: id, face: face };
    var m = modal('<h3>' + (p ? '名前と顔を 変える' : '遊ぶ人を 足す') + '</h3><input class="name" id="nameIn" maxlength="6" placeholder="なまえ(6文字まで)" value="' + esc(p ? p.name : '') + '">' +
      '<p class="note">顔を えらぶ</p><div class="faces" id="faceGrid">' + D.FACES.map(function (f) { return '<button type="button" data-act="editFace" data-id="' + f.id + '" class="' + (f.id === face ? 'on' : '') + '"><span data-draw="face" data-id="' + f.id + '" data-s="40"></span>' + f.name + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn red" data-act="savePlayer">きめる</button>' + (p && S.players.length > 1 ? '<button type="button" class="btn white sm" data-act="delPlayer">この人を 消す</button>' : ''), true);
    fill(m);
  };
  UI.pickWho = function () {
    var m = modal('<h3>だれが遊ぶ?</h3>' + S.players.map(function (p) { return '<button type="button" class="rankrow' + (p.id === S.cur ? ' on' : '') + '" data-act="who" data-id="' + p.id + '" data-close="1"><span data-draw="pface" data-id="' + p.id + '" data-s="44"></span><span class="nm">' + esc(p.name) + '<small>' + (p.easy === false ? 'ふつう' : 'やさしい') + ' ・ ★' + ST.starsOf(p) + '</small></span></button>'; }).join('') +
      '<button type="button" class="btn white sm" data-act="addPlayer">+ 遊ぶ人を足す</button><button type="button" class="btn white sm" data-act="editPlayer" data-id="' + S.cur + '">名前と顔を 変える</button>', true);
    fill(m);
  };

  /* ───────── 図鑑 ───────── */
  UI.zukan = function () {
    UI.scr = 'zukan'; G.stop(); G.idleBg = 'jinja'; bgm('title');
    var p = ST.cur(), tab = UI.zukanTab, tabs = [['paddle', '羽子板'], ['hane', '羽根'], ['kimono', '着物'], ['bg', '背景'], ['stamp', 'スタンプ'], ['album', '落書き']], body = '', list, own, n;
    if (tab === 'stamp') {
      n = Object.keys(S.stamps).length;
      body = '<p class="note center">スタンプ ' + n + ' / ' + D.STAMPS.length + '(新しく押すと 福袋1つ)</p>' + D.STAMPS.map(function (s) { var ok = !!S.stamps[s.id]; return '<div class="stamp' + (ok ? ' ok' : '') + '"><i>' + (ok ? '済' : '') + '</i><span><b>' + s.name + '</b><small>' + s.d + '</small></span></div>'; }).join('');
    } else if (tab === 'album') {
      list = S.album || [];
      body = '<p class="note center">落書きアルバム ' + list.length + ' / 8(ふたりで対戦の 落書きが、新しい順に 8枚まで残ります)</p>' +
        (list.length ? '<div class="grid wide album">' + list.map(function (a, i) { return '<button type="button" class="cell" data-act="albumOpen" data-i="' + i + '"><span data-draw="album" data-i="' + i + '" data-s="110"></span><small>' + ST.dateShort(a.d) + (a.name ? ' ' + esc(a.name) : '') + '</small></button>'; }).join('') + '</div><p class="note center">タップすると 大きく出て、札として 送れます。</p>'
          : '<div class="card center"><p>まだ ありません。</p><p class="note">「ふたりで対戦」で勝った人は、負けた人の顔に 指で落書きできます。</p><button type="button" class="btn" data-act="vs">ふたりで対戦へ</button></div>');
    } else if (tab === 'bg') {
      body = '<p class="note center">背景 ' + S.own.bg.length + ' / ' + window.BG.list.length + '(その場所の相手に勝つと ふえる。ふたりで対戦で えらべる)</p><div class="grid wide">' + window.BG.list.map(function (b) { var ok = S.own.bg.indexOf(b.id) >= 0; return ok ? '<div class="cell"><span data-draw="bg" data-id="' + b.id + '" data-w="130" data-h="100"></span><small>' + b.name + '</small></div>' : '<div class="cell no">？</div>'; }).join('') + '</div>';
    } else {
      list = tab === 'paddle' ? D.PADDLES : tab === 'hane' ? D.HANE : D.KIMONO.filter(function (k) { return !k.npc; }); own = S.own[tab];
      body = '<div class="vsface" style="margin-bottom:6px"><span data-draw="me" data-s="84"></span><p class="note" style="margin:0"><b style="font-size:15px;color:#1c1210">' + esc(p.name) + '</b><br>' + tabs.filter(function (t) { return t[0] === tab; })[0][1] + ' ' + own.length + ' / ' + list.length + '<br>持っている絵を タップすると 着がえます。<br>ふえ方: 新しい星・スタンプ・一番勝負 → 福袋</p></div><div class="grid">' +
        list.map(function (x) { var ok = own.indexOf(x.id) >= 0; return ok ? '<button type="button" class="cell' + (p[tab] === x.id ? ' on' : '') + '" data-act="equip" data-k="' + tab + '" data-id="' + x.id + '"><span data-draw="icon" data-k="' + tab + '" data-id="' + x.id + '" data-s="60"></span><small>' + x.name + '</small></button>' : '<div class="cell no">？</div>'; }).join('') + '</div>';
    }
    var sc = document.querySelector('#zScroll'), top = sc ? sc.scrollTop : 0;
    var r = put('<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>図鑑</h2><span class="side">' + ST.itemsOwned() + '/' + D.itemCount() + '</span></div>' +
      '<div class="tabs six">' + tabs.map(function (t) { return '<button type="button" data-act="zTab" data-v="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (S.bags > 0 ? '<button type="button" class="btn red sm" data-act="bag" style="margin-bottom:8px">福袋をあける(' + S.bags + 'こ)</button>' : '') + '<div class="scroll" id="zScroll">' + body + '</div>');
    fill(r); if (UI.keepScroll) { r.querySelector('#zScroll').scrollTop = top; UI.keepScroll = false; }
  };

  UI.albumOpen = function (i) {
    var a = (S.album || [])[i], f; if (!a) return;
    f = D.find(D.FACES, a.face);
    UI.card = makeCard({ album: true, title: '落書きアルバム', date: ST.dateLabel(a.d), opp: { look: { face: f }, name: a.name, sumi: a.sumi, scribble: a.s }, word: '負けた人の顔は、勝った人の作品です' });
    UI.share();
  };
  UI.howto = function () {
    modal('<h3>あそびかた</h3><div class="howto"><p>・羽根が <b>白い丸</b>に重なったら タップ</p><p>・打ちそこなうと 顔に墨。<b>墨5つ</b>で負け</p><p>・「ふつう」は 左・まん中・右を ねらえます。相手の <b>いない側</b>が ねらい目</p><p>・「かんぺき」で <b>必殺ゲージ</b>が たまります。満タンで「やさしい」は 次の一打が必殺。「ふつう」は 光る帯をタップ</p><p>・相手の必殺は「かんぺき」で返せます(「やさしい」は「よい」でも)</p></div><button type="button" class="btn white sm" data-act="settings">もどる</button>', 'settings');
  };

  /* ───────── 設定・一時停止 ───────── */
  function tog(label, key) { return '<div class="tog"><span>' + label + '</span><div class="seg"><button type="button" data-act="set" data-k="' + key + '" data-v="1" class="' + (S.set[key] ? 'on' : '') + '">入</button><button type="button" data-act="set" data-k="' + key + '" data-v="0" class="' + (!S.set[key] ? 'on' : '') + '">切</button></div></div>'; }
  UI.settings = function (inGame) {
    var p = ST.cur();
    UI.setInGame = !!inGame;
    modal('<h3>' + (inGame ? 'ひとやすみ' : '設定') + '</h3>' + (inGame ? '<button type="button" class="btn red" data-act="resume">つづける</button>' : '') +
      tog('効果音', 'sfx') + tog('音楽', 'bgm') + tog('画面のゆれ・光', 'shake') +
      (inGame ? '' : '<p class="note center" style="margin-top:8px">' + esc(p.name) + ' の あそびかた</p>' + modeSeg(p) + '<button type="button" class="btn white sm" data-act="howto">あそびかたの説明を見る</button>') +
      (inGame ? '<button type="button" class="btn white sm" data-act="quit">この試合を やめる</button>' : ''), inGame ? false : true);
  };
  function countdown(done) {   // ひとやすみから戻るとき「3・2・1」
    var n = 3, d = el('<div id="count" class="mincho">3</div>');
    UI.counting = true; document.getElementById('app').appendChild(d);
    (function tick() {
      if (n <= 0) { if (d.parentNode) d.parentNode.removeChild(d); UI.counting = false; if (document.hidden && UI.scr === 'match') { UI.settings(true); return; } done(); return; }
      d.textContent = n; d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); snd('ui'); n--; setTimeout(tick, 560);
    })();
  }

  /* ───────── ふたりで対戦 ───────── */
  UI.vsSetup = function () {
    UI.scr = 'vs'; G.stop(); bgm('title'); flushStamps();
    if (!UI.vs) UI.vs = { A: { face: ST.cur().face, easy: true }, B: { face: 'dad', easy: true }, bg: S.own.bg[0] || 'jinja' };
    var v = UI.vs;
    G.idleBg = v.bg;
    function half(id, cls, label) {
      return '<div class="half ' + cls + '"><h3>' + label + '</h3><div class="faces">' + D.FACES.map(function (f) { return '<button type="button" data-act="vsFace" data-side="' + id + '" data-id="' + f.id + '" class="' + (v[id].face === f.id ? 'on' : '') + '"><span data-draw="face" data-id="' + f.id + '" data-s="34"></span>' + f.name + '</button>'; }).join('') + '</div>' +
        '<div class="seg"><button type="button" data-act="vsEasy" data-side="' + id + '" data-v="1" class="' + (v[id].easy ? 'on' : '') + '">やさしい</button><button type="button" data-act="vsEasy" data-side="' + id + '" data-v="0" class="' + (!v[id].easy ? 'on' : '') + '">ふつう(きびしめ)</button></div></div>';
    }
    var r = put('', 'vs paper');
    r.innerHTML = half('B', 'top', 'こっち側の人(顔をえらぶ)') +
      '<div class="mid"><button type="button" class="btn white sm" data-act="title" style="flex:0 0 72px;padding:4px">もどる</button><div class="bgpick">' + S.own.bg.map(function (b) { return '<button type="button" data-act="vsBg" data-id="' + b + '" class="' + (v.bg === b ? 'on' : '') + '"><span data-draw="bg" data-id="' + b + '" data-w="44" data-h="44"></span></button>'; }).join('') + '</div><button type="button" class="btn red sm" data-act="vsGo">はじめる</button></div>' +
      half('A', '', 'こっち側の人(顔をえらぶ)');
    fill(r);
  };
  function vsLook(id) { var f = D.find(D.FACES, UI.vs[id].face), p = ST.cur(); return { face: f, kimono: D.find(D.KIMONO, id === 'A' ? 'k_muji' : 'k_ai'), paddle: D.find(D.PADDLES, id === 'A' ? p.paddle : 'p_fuji1'), hane: D.find(D.HANE, id === 'A' ? p.hane : 'h1') }; }
  UI.vsGo = function () {
    var v = UI.vs, na = D.find(D.FACES, v.A.face).name, nb = D.find(D.FACES, v.B.face).name;
    startMatch({ mode: 'vs', twoP: true, bg: v.bg, A: { human: true, easy: v.A.easy, look: vsLook('A'), name: na }, B: { human: true, easy: v.B.easy, look: vsLook('B'), name: nb },
      onDecide: function () { S.stats.vs++; ST.save(); $pause.classList.add('hidden'); }, onEnd: function (r, m) { UI.vsEnd = { r: r, m: m }; scribble(r, m); } });
  };
  /* 勝った人が、負けた人の顔に 指で落書き */
  function scribble(r, m) {
    var win = r.winner, lose = win === 'A' ? 'B' : 'A', ls = m.S[lose], strokes = [], cur = {}, left = 8, timer, done = false, box, cv, c, d = Math.min(2, window.devicePixelRatio || 1), cw, ch, R, cx, cy, forB = win === 'B';
    UI.scr = 'scribble'; $pause.classList.add('hidden'); G.stop(); $ui.innerHTML = '';
    box = el('<div id="scrib" class="' + (forB ? 'forB' : '') + '"><canvas></canvas><div class="msg">勝った人へ: 指で 落書きしよう!<br><span id="scLeft">あと 8秒</span></div><div class="ui2"><button type="button" class="btn red" id="scDone" style="min-width:160px">できた!</button></div></div>');
    document.getElementById('app').appendChild(box); cv = box.querySelector('canvas'); c = cv.getContext('2d');
    function size() { var b = box.getBoundingClientRect(); cw = b.width; ch = b.height; cv.width = Math.round(cw * d); cv.height = Math.round(ch * d); R = Math.min(cw * 0.36, ch * 0.24); cx = cw / 2; cy = ch / 2; paint(); }
    function paint() {
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, cw, ch); c.save(); c.translate(cx, cy); if (forB) c.rotate(PI);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, R * 1.3, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#c8281e'; c.stroke();
      A.face(c, R, ls.look.face, 'sad', { sumi: ls.sumi, scribble: strokes }); c.restore();
    }
    function pt(e) { var b = cv.getBoundingClientRect(), x = (e.clientX - b.left - cx) / R, y = (e.clientY - b.top - cy) / R; if (forB) { x = -x; y = -y; } return [Math.max(-1.25, Math.min(1.25, x)), Math.max(-1.25, Math.min(1.25, y))]; }
    function down(id, e) { if (done) return; try { window.SND.unlock(); } catch (er) {} var p = pt(e), s = [p[0], p[1]]; strokes.push(s); cur[id] = s; paint(); if (!timer) start(); }
    function move(id, e) { var s = cur[id]; if (!s || done) return; var p = pt(e); if (s.length < 400) { s.push(p[0], p[1]); paint(); } }
    function up(id) { delete cur[id]; }
    if (window.PointerEvent) {
      cv.addEventListener('pointerdown', function (e) { e.preventDefault(); down(e.pointerId, e); }, { passive: false });
      cv.addEventListener('pointermove', function (e) { move(e.pointerId, e); });
      cv.addEventListener('pointerup', function (e) { up(e.pointerId); }); cv.addEventListener('pointercancel', function (e) { up(e.pointerId); });
    } else {   // 古い端末: 指(touch)とマウスで受ける
      var each = function (e, f) { for (var i = 0; i < e.changedTouches.length; i++) f(e.changedTouches[i].identifier, e.changedTouches[i]); };
      cv.addEventListener('touchstart', function (e) { e.preventDefault(); each(e, down); }, { passive: false });
      cv.addEventListener('touchmove', function (e) { e.preventDefault(); each(e, move); }, { passive: false });
      cv.addEventListener('touchend', function (e) { each(e, up); }); cv.addEventListener('touchcancel', function (e) { each(e, up); });
      cv.addEventListener('mousedown', function (e) { down('m', e); }); cv.addEventListener('mousemove', function (e) { move('m', e); }); cv.addEventListener('mouseup', function () { up('m'); });
    }
    function start() { timer = setInterval(function () { left--; var n = document.getElementById('scLeft'); if (n) n.textContent = 'あと ' + Math.max(0, left) + '秒'; if (left <= 0) finish(); }, 1000); }
    function finish() {
      if (done) return; done = true; clearInterval(timer); clearTimeout(idle);
      if (strokes.length) { S.stats.scribble++; ST.save(); snd('peta'); try { ST.addAlbum(UI.vs[lose].face, ls.sumi, strokes, m.S[lose].name); } catch (e) {} }
      ls.look.scribble = strokes; if (box.parentNode) box.parentNode.removeChild(box); window.removeEventListener('resize', size); UI.vsResult(r, m, strokes);
    }
    var idle = setTimeout(function () { if (!timer) start(); }, 4000);
    box.querySelector('#scDone').addEventListener('click', finish);
    window.addEventListener('resize', size); size(); UI.scribFinish = finish;
  }
  UI.vsResult = function (r, m, strokes) {
    var win = r.winner, lose = win === 'A' ? 'B' : 'A', W = m.S[win], L = m.S[lose], card, root;
    UI.scr = 'vsres'; G.idleBg = UI.vs.bg; bgm('title');
    card = makeCard({ vs: true, title: 'ふたりで対戦', win: true, me: { look: W.look, name: W.name, sumi: W.sumi }, opp: { look: L.look, name: L.name, sumi: L.sumi, scribble: strokes }, word: strokes.length ? '負けた人の顔は、勝った人の作品です' : pick(D.WORDS.close) });
    UI.card = card;
    root = put('<div class="half top"><button type="button" class="btn red sm" data-act="vsGo">もう1回</button></div>' +
      '<div class="cardimg" id="cardSlot"></div>' +
      '<div class="mid" style="background:none"><button type="button" class="btn white sm" data-act="share">札を送る</button><button type="button" class="btn white sm" data-act="vs">顔をえらぶ</button><button type="button" class="btn white sm" data-act="title">おわる</button></div>' +
      '<div class="half"><button type="button" class="btn red sm" data-act="vsGo">もう1回</button></div>', 'vs vsres res dim');
    root.querySelector('#cardSlot').appendChild(card);
    afterStamps();
  };

  /* ───────── ボタンの受け口 ───────── */
  var ACT = {
    title: function () { closeModal(); UI.title(); }, ladder: function () { closeModal(); UI.ladder(); }, daily: function () { closeModal(); UI.daily(); },
    chalGo: function () { var ks = dayKeys(), i; UI.dailyTab = 'day'; UI.dayOff = ks.length - 1; for (i = 0; i < ks.length; i++) if (ks[i].k === UI.chal.date) UI.dayOff = i; UI.daily(); },
    dTab: function (b) { UI.dailyTab = b.getAttribute('data-v'); UI.daily(); }, goNuki: function () { UI.goNuki(); },
    chalOther: function () { UI.chalOther(); }, shareFile: function () { UI.shareFile(); }, lineSent: function (b) { if (/c=/.test(b.getAttribute('href') || '') || UI.scr === 'daily') S.stats.challenge++; S.stats.share++; ST.save(); setTimeout(afterStamps, 600); },
    inviteYes: function () { var p = ST.cur(); p.easy = false; ST.save(); closeModal(); toast('あそびかたを「ふつう」に しました。左・まん中・右で ねらえます', 3400); }, family: function () { UI.family(); }, zukan: function () { UI.zukan(); },
    vs: function () { closeModal(); UI.vsSetup(); }, settings: function () { UI.settings(false); }, closeModal: function () { closeModal(); }, howto: function () { UI.howto(); }, albumOpen: function (b) { UI.albumOpen(+b.getAttribute('data-i')); },
    scoreMore: function (b) { UI.scoreOpen = !UI.scoreOpen; b.parentNode.classList.toggle('open', UI.scoreOpen); var sm = b.querySelector('small'); if (sm) sm.textContent = UI.scoreOpen ? 'とじる ▲' : 'くわしく ▼'; },
    pre: function (b) {   // はじめての人は、紹介の窓を出さずに「やさしい」で 1人目へ直行
      var i = +b.getAttribute('data-i'), p = ST.cur();
      if (i === 0 && !S.seen.first && S.stats.wins === 0 && ST.starsOf(p) === 0 && p.easy == null) { S.seen.first = 1; ST.save(); UI.goLadder(0); return; }
      UI.pre(i);
    },
    goLadder: function () { UI.goLadder(UI.preI); },
    setEasy: function (b) { var p = ST.cur(); p.easy = b.getAttribute('data-v') === '1'; ST.save(); var seg = b.parentNode.children; seg[0].classList.toggle('on', p.easy); seg[1].classList.toggle('on', !p.easy); },
    who: function (b) { S.cur = b.getAttribute('data-id'); ST.save(); if (b.getAttribute('data-close')) closeModal(); refresh(); },
    pickWho: function () { UI.pickWho(); }, addPlayer: function () { UI.editPlayer(null); }, editPlayer: function (b) { UI.editPlayer(b.getAttribute('data-id')); },
    editFace: function (b) { UI.edit.face = b.getAttribute('data-id'); var a = b.parentNode.children; for (var i = 0; i < a.length; i++) a[i].classList.toggle('on', a[i] === b); },
    savePlayer: function () {
      var n = (document.getElementById('nameIn').value || '').replace(/\s+/g, '').slice(0, 6), p;
      if (!n) n = D.find(D.FACES, UI.edit.face).name.slice(0, 6);
      if (UI.edit.id) { p = byId(UI.edit.id); p.name = n; p.face = UI.edit.face; ST.save(); } else ST.addPlayer(n, UI.edit.face);
      closeModal(); afterStamps(); refresh();
    },
    delPlayer: function () { var p = byId(UI.edit.id); modal('<h3>「' + esc(p.name) + '」を 消しますか?</h3><p class="center">この人の 星と点数が 消えます。元にもどせません。</p><button type="button" class="btn red" data-act="delPlayerYes">消す</button><button type="button" class="btn white sm" data-act="closeModal">やめる</button>'); },
    delPlayerYes: function () { ST.removePlayer(UI.edit.id); closeModal(); refresh(); },
    day: function (b) { UI.dayOff = +b.getAttribute('data-i'); UI.daily(); }, goDaily: function (b) { UI.goDaily(b.getAttribute('data-k')); }, challenge: function (b) { UI.sendChallenge(b.getAttribute('data-k')); },
    again: function () { var L = UI.last; if (L.mode === 'daily') UI.goDaily(L.key); else if (L.mode === 'nuki') UI.goNuki(); else UI.goLadder(L.key); },
    share: function () { UI.share(); }, meibaCard: function () { UI.shareKind = 1; UI.share(); }, cardKind: function (b) { UI.shareKind = +b.getAttribute('data-v'); UI.share(); }, ladTab: function (b) { UI.honki = b.getAttribute('data-v') === '1'; UI.ladder(); }, bag: function () { UI.bag(); }, bagOpen: function () { UI.bagOpen(); }, bagClose: function () { closeModal(); refresh(); },
    bagUse: function () { var it = UI.prize, p = ST.cur(); if (it) { p[it.kind] = it.def.id; ST.save(); toast(p.name + ' が「' + it.def.name + '」に 着がえました'); } closeModal(); refresh(); },
    famTab: function (b) { UI.famTab = b.getAttribute('data-v'); UI.family(); }, zTab: function (b) { UI.zukanTab = b.getAttribute('data-v'); UI.zukan(); },
    equip: function (b) { var p = ST.cur(); p[b.getAttribute('data-k')] = b.getAttribute('data-id'); ST.save(); UI.keepScroll = true; UI.zukan(); },
    set: function (b) { S.set[b.getAttribute('data-k')] = b.getAttribute('data-v') === '1'; ST.save(); applySound(); var seg = b.parentNode.children; seg[0].classList.toggle('on', S.set[b.getAttribute('data-k')]); seg[1].classList.toggle('on', !S.set[b.getAttribute('data-k')]); },
    resume: function () { closeModal(); countdown(function () { G.pause(false); }); },
    quit: function () { closeModal(); var o = G.o, dec = G.m && G.m.decided; G.pause(false); if (dec && o && o.mode !== 'vs' && UI.last) { UI.result(); return; } G.stop(); if (o && o.mode === 'vs') UI.vsSetup(); else if (o && (o.mode === 'daily' || o.mode === 'nuki')) UI.daily(); else UI.ladder(); },
    vsFace: function (b) { UI.vs[b.getAttribute('data-side')].face = b.getAttribute('data-id'); var a = b.parentNode.children; for (var i = 0; i < a.length; i++) a[i].classList.toggle('on', a[i] === b); },
    vsEasy: function (b) { UI.vs[b.getAttribute('data-side')].easy = b.getAttribute('data-v') === '1'; var a = b.parentNode.children; a[0].classList.toggle('on', a[0] === b); a[1].classList.toggle('on', a[1] === b); },
    vsBg: function (b) { UI.vs.bg = b.getAttribute('data-id'); G.idleBg = UI.vs.bg; var a = b.parentNode.children; for (var i = 0; i < a.length; i++) a[i].classList.toggle('on', a[i] === b); },
    vsGo: function () { UI.vsGo(); }
  };
  function refresh() { var s = UI.scr; if (s === 'title') UI.title(); else if (s === 'ladder') UI.ladder(); else if (s === 'daily') UI.daily(); else if (s === 'family') UI.family(); else if (s === 'zukan') UI.zukan(); else if (s === 'result') UI.result(true); }

  UI.onGateClose = function () { try { window.SND.unlock(); } catch (e) {} applySound(); bgm('title'); };
  UI.init = function () {
    S = ST.load(); $ui = document.getElementById('ui'); $modal = document.getElementById('modal'); $toast = document.getElementById('toast'); $pause = document.getElementById('pauseBtn');
    G.init(document.getElementById('cv')); G.set = S.set;
    document.getElementById('app').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b || b.disabled) return;
      var f = ACT[b.getAttribute('data-act')]; if (!f) return;
      try { window.SND.unlock(); } catch (er) {} applySound(); snd('ui'); if (b.blur) b.blur();
      f(b);
    });
    document.addEventListener('pointerdown', function () { try { window.SND.unlock(); } catch (e) {} applySound(); }, true);
    // 勝負が決まったあと(「勝負あり!」の間)は ひとやすみを出さない
    $pause.addEventListener('click', function () { if (!G.m || G.demo || G.m.done || G.m.decided || UI.counting || G.paused) return; G.pause(true); UI.settings(true); });
    document.addEventListener('visibilitychange', function () {
      try { if (document.hidden) window.SND.pause(); else window.SND.resume(); } catch (e) {}
      if (document.hidden && UI.scr === 'match' && G.m && !G.m.done && !G.m.decided && !G.paused) { G.pause(true); UI.settings(true); }
    });
    window.addEventListener('keydown', function (e) { if (UI.scr === 'match' && G.key(e.code)) e.preventDefault(); });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    window.addEventListener('resize', function () { setTimeout(setDemoBox, 260); });
    // 挑戦状(アドレスの # に 日付と点数だけ)
    var mm = /c=(\d{8})-(\d{1,5})/.exec(location.hash || '');
    if (mm && !(S.seen.chal && S.seen.chal[mm[1] + '-' + parseInt(mm[2], 10)])) UI.chal = { date: mm[1], score: parseInt(mm[2], 10) };
    applySound();
    UI.title();   // 挑戦状で開いた人には、題名の一番上に「挑戦状: ○点を こえろ」の帯が出る
    ST.checkStamps();
  };
  window.UI = UI;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', UI.init); else UI.init();
})();
