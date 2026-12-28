'use strict';
/* 画面(題名・番付・今日の一番勝負・家族の番付・図鑑・設定・結果・ふたりで対戦)と、遊びの流れ。 */
(function () {
  var D = window.DATA, ST = window.STORE, E = window.ENGINE, A = window.ART, G = window.GAME, PI = Math.PI;
  var UI = { scr: null, chal: null, zukanTab: 'paddle', famTab: 'daily', dayOff: 0, vs: null, last: null }, S, $ui, $modal, $toast, $pause;
  var Q = {}; location.search.replace(/[?&]([^=&]+)=?([^&]*)/g, function (_, k, v) { Q[k] = decodeURIComponent(v); });
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function snd(n, o) { try { window.SND.play(n, o); } catch (e) {} }
  function bgm(n) { try { window.SND.bgm(n); } catch (e) {} }
  function applySound() { try { window.SND.setEnabled(S.set.sfx, S.set.bgm); } catch (e) {} G.set = S.set; }
  function toast(t, ms) { var d = document.createElement('div'); d.textContent = t; $toast.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 2600); }
  function put(html, cls) { $ui.innerHTML = '<div class="scr ' + (cls || 'paper') + '">' + html + '</div>'; return $ui.firstElementChild; }
  function modal(html) { $modal.innerHTML = '<div class="box">' + html + '</div>'; $modal.classList.remove('hidden'); return $modal.firstElementChild; }
  function closeModal() { $modal.classList.add('hidden'); $modal.innerHTML = ''; }
  function fill(root) {   // data-face / data-icon の場所に 絵を入れる
    var i, n, list = root.querySelectorAll('[data-draw]');
    for (i = 0; i < list.length; i++) { n = list[i]; try { n.appendChild(DRAW[n.getAttribute('data-draw')](n)); } catch (e) {} n.removeAttribute('data-draw'); }
  }
  var DRAW = {
    pface: function (n) { var p = byId(n.getAttribute('data-id')) || ST.cur(); return A.faceCanvas(D.find(D.FACES, p.face), +n.getAttribute('data-s') || 40); },
    face: function (n) { return A.faceCanvas(D.find(D.FACES, n.getAttribute('data-id')), +n.getAttribute('data-s') || 40); },
    opp: function (n) { var o = UI.oppById(n.getAttribute('data-id')); return A.faceCanvas(o.face, +n.getAttribute('data-s') || 44); },
    icon: function (n) { var k = n.getAttribute('data-k'), list = k === 'paddle' ? D.PADDLES : k === 'hane' ? D.HANE : D.KIMONO; return A.icon(k, D.find(list, n.getAttribute('data-id')), +n.getAttribute('data-s') || 64); },
    bg: function (n) { return window.BG.thumb(n.getAttribute('data-id'), +n.getAttribute('data-w') || 120, +n.getAttribute('data-h') || 100); },
    me: function (n) { return meCanvas(ST.cur(), +n.getAttribute('data-s') || 110); }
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
  function starStr(a) { a = a || []; return '<span class="stars">' + [0, 1, 2].map(function (i) { return a[i] ? '<b>★</b>' : '★'; }).join('') + '</span>'; }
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
  UI.title = function () {
    UI.scr = 'title'; $pause.classList.add('hidden'); bgm('title');
    var p = ST.cur();
    var r = put('<div class="logo"><span class="kinga mincho">謹賀新年</span><span class="l1 mincho">新春</span><span class="l2 mincho">はねつき</span><span class="l3 mincho">大勝負</span><span class="yr">2027年 未(ひつじ)どし</span></div>' +
      '<div><div class="menu">' +
      '<button type="button" class="btn red" data-act="ladder"><i>番</i><span>勝ち抜き番付<small>ひとりで 15人に挑む</small></span></button>' +
      '<button type="button" class="btn" data-act="vs"><i>対</i><span>ふたりで対戦<small>1台を 向かい合って持つ</small></span></button>' +
      '<button type="button" class="btn white" data-act="daily"><i>日</i><span>今日の一番勝負<small>みんな同じ相手。点数で競う</small></span></button>' +
      '<button type="button" class="btn white" data-act="family"><i>家</i><span>家族の番付<small>この端末の 順位表</small></span></button>' +
      '</div><div class="foot">' +
      '<button type="button" class="btn white" data-act="pickWho"><span data-draw="pface" data-id="' + p.id + '" data-s="34"></span>' + esc(p.name) + '</button>' +
      '<button type="button" class="btn white" data-act="zukan">図鑑' + (S.bags > 0 ? '<span class="badge">' + S.bags + '</span>' : '') + '</button>' +
      '<button type="button" class="btn white" data-act="settings">設定</button>' +
      '</div></div>', 'title dim');
    fill(r);
    if (!G.m || !G.demo) demo();
  };

  /* ───────── 勝ち抜き番付 ───────── */
  UI.ladder = function () {
    UI.scr = 'ladder'; G.stop(); G.idleBg = 'jinja'; bgm('title');
    var p = ST.cur(), open = ST.unlockedUpTo(p), h = '', i, o, lock, st;
    for (i = 0; i < D.OPP.length; i++) {
      o = D.OPP[i]; lock = i > open; st = p.stars[o.id];
      if (o.secret && lock) { h += '<div class="ban lock"><span class="rk">？</span><span class="nm"><b>ひみつの相手</b><small>横綱に勝つと あらわれる</small></span></div>'; continue; }
      h += '<button type="button" class="ban' + (o.boss ? ' boss' : '') + (lock ? ' lock' : '') + (i === open && !(st && st[0]) ? ' next' : '') + '" data-act="pre" data-i="' + i + '"' + (lock ? ' disabled' : '') + '>' +
        '<span class="rk">' + D.RANKS[i] + '</span><span data-draw="opp" data-id="' + o.id + '" data-s="46"></span>' +
        '<span class="nm"><b>' + (lock ? '？？？' : esc(o.name)) + '</b><small>' + (lock ? '前の相手に勝つと 挑める' : esc(o.kuse)) + '</small></span>' + starStr(st) + '</button>';
    }
    var r = put('<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>勝ち抜き番付</h2><span class="side">★ ' + ST.starsOf(p) + '/45</span></div>' + whoRow() + '<div class="scroll" id="ladList">' + h + '</div>');
    fill(r);
    var nx = r.querySelector('.ban.next'); if (nx && nx.scrollIntoView) { try { nx.scrollIntoView({ block: 'center' }); } catch (e) {} }
  };
  function modeSeg(p) {
    return '<div class="seg"><button type="button" data-act="setEasy" data-v="1" class="' + (p.easy !== false ? 'on' : '') + '">やさしい<small>どこでもタップ・ゆっくり</small></button><button type="button" data-act="setEasy" data-v="0" class="' + (p.easy === false ? 'on' : '') + '">ふつう<small>左右をねらえる</small></button></div>';
  }
  UI.pre = function (i) {
    var o = D.OPP[i], p = ST.cur(), st = p.stars[o.id] || [];
    UI.preI = i;
    var m = modal('<h3>' + D.RANKS[i] + '  ' + esc(o.name) + '</h3><div class="vsface"><span data-draw="opp" data-id="' + o.id + '" data-s="92"></span><div><p style="font-weight:800;margin:0">' + esc(o.kuse) + '</p><p class="note" style="margin:4px 0 0">' + esc(o.hint) + '</p></div></div>' +
      '<div style="margin-top:8px">' +
      '<div class="goal' + (st[0] ? ' ok' : '') + '"><i>★</i>勝つ</div>' +
      '<div class="goal' + (st[1] ? ' ok' : '') + '"><i>★</i>' + goalText(o.goal) + '</div>' +
      '<div class="goal' + (st[2] ? ' ok' : '') + '"><i>★</i>墨なしで勝つ(完全勝利)</div></div>' +
      '<p class="note center" style="margin-top:10px">' + esc(p.name) + ' の あそびかた</p>' + modeSeg(p) +
      '<button type="button" class="btn red" data-act="goLadder">勝負!</button><button type="button" class="btn white sm" data-act="closeModal">やめる</button>');
    fill(m);
  };
  function askMode(then) {   // はじめて遊ぶ人に、あそびかたを聞く
    var p = ST.cur();
    if (p.easy !== null || Q.bot) { if (p.easy === null) p.easy = Q.easy !== '0'; then(); return; }
    UI.afterMode = then;
    modal('<h3>あそびかたを えらんでね</h3><p class="center">あとから「設定」で いつでも変えられます</p>' +
      '<button type="button" class="btn" data-act="firstMode" data-v="1"><span>やさしい<br><small style="font-size:12px">どこをタップしてもOK・ねらいは自動・ゆっくり</small></span></button>' +
      '<button type="button" class="btn white" data-act="firstMode" data-v="0"><span>ふつう<br><small style="font-size:12px">左・まん中・右をタップして 自分でねらう</small></span></button>');
  }
  function sideA(p) { var o = { human: true, easy: p.easy !== false, look: ST.look(p), name: p.name }; if (Q.bot) o.bot = E.BOTS[Q.bot] || E.BOTS.average; return o; }
  function startMatch(o) {
    closeModal(); $ui.innerHTML = ''; UI.scr = 'match'; $pause.classList.remove('hidden'); $pause.classList.toggle('mid', !!o.twoP);
    G.idleBg = null; G.start(o); bgm(o.boss ? 'boss' : 'match');
  }
  UI.goLadder = function (i) {
    var o = D.OPP[i], p = ST.cur();
    askMode(function () {
      startMatch({ mode: 'ladder', bg: o.bg, boss: !!o.boss, rank: D.RANKS[i], A: sideA(p), B: { human: false, ai: o.ai, look: ST.oppLook(o), name: o.name },
        onEnd: function (r) { finish1P('ladder', o, i, r, p); } });
    });
  };

  /* ───────── 今日の一番勝負 ───────── */
  function dayKeys() { var a = [{ k: ST.dateKey(0), n: 'きょう' }, { k: ST.dateKey(-1), n: 'きのう' }]; if (UI.chal && UI.chal.date !== a[0].k && UI.chal.date !== a[1].k) a.push({ k: UI.chal.date, n: '挑戦状の日' }); return a; }
  UI.daily = function () {
    UI.scr = 'daily'; G.stop(); bgm('title');
    var keys = dayKeys(), cur = keys[Math.min(UI.dayOff, keys.length - 1)], o = ST.dailyOpp(cur.k), p = ST.cur(), mine = p.daily[cur.k], rows, h;
    G.idleBg = o.bg; G.preloadBg(o.bg);
    rows = S.players.filter(function (q) { return q.daily[cur.k]; }).sort(function (a, b) { return b.daily[cur.k].score - a.daily[cur.k].score; }).slice(0, 3);
    h = '<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>今日の一番勝負</h2><span class="side"></span></div>' + whoRow() +
      '<div class="tabs">' + keys.map(function (d, i) { return '<button type="button" data-act="day" data-i="' + i + '" class="' + (d === cur ? 'on' : '') + '">' + d.n + ' ' + ST.dateLabel(d.k) + '</button>'; }).join('') + '</div><div class="scroll">' +
      (UI.chal && UI.chal.date === cur.k ? '<div class="chal">挑戦状がとどいた!<br><span class="big">' + UI.chal.score + '点</span><br>を こえてみて</div>' : '') +
      '<div class="card"><h3>' + ST.dateLabel(cur.k) + 'の相手(だれが遊んでも同じ)</h3><div class="vsface"><span data-draw="opp" data-id="' + o.id + '" data-s="84"></span><div><b style="font-size:18px">' + esc(o.name) + '</b><p class="note" style="margin:2px 0 0">' + esc(o.kuse) + '</p></div></div></div>' +
      '<div class="card center"><h3>' + esc(p.name) + ' の 最高点</h3><div class="big">' + (mine ? mine.score + '<small style="font-size:18px">点</small>' : '<small style="font-size:17px;color:#5a3a2a">まだ 遊んでいません</small>') + '</div>' +
      (rows.length > 1 ? '<p class="note">' + rows.map(function (q, i) { return (i + 1) + '位 ' + esc(q.name) + ' ' + q.daily[cur.k].score + '点'; }).join(' / ') + '</p>' : '') +
      '<p class="note">点数 = 相手につけた墨 + 勝ち + 受けなかった墨 + かんぺき + 最長ラリー + 速さ。<br>何度でも挑戦でき、その日の最高点が残ります。</p></div>' +
      '<button type="button" class="btn red" data-act="goDaily" data-k="' + cur.k + '">挑戦する</button>' +
      (mine ? '<div style="height:10px"></div><button type="button" class="btn white sm" data-act="challenge" data-k="' + cur.k + '">この点数で 挑戦状を送る</button>' : '') + '</div>';
    fill(put(h));
  };
  UI.goDaily = function (key) {
    var o = ST.dailyOpp(key), p = ST.cur();
    askMode(function () {
      startMatch({ mode: 'daily', bg: o.bg, rank: ST.dateLabel(key), rng: ST.rng(o.seed), A: sideA(p), B: { human: false, ai: o.ai, look: ST.oppLook(o), name: o.name },
        onEnd: function (r) { finish1P('daily', o, key, r, p); } });
    });
  };
  function challengeLink(key, score) { return 'https://' + D.URL + '/#c=' + key + '-' + score; }
  UI.sendChallenge = function (key) {
    var p = ST.cur(), d = p.daily[key]; if (!d) return;
    var url = challengeLink(key, d.score), txt = '「' + D.TITLE + '」' + ST.dateLabel(key) + 'の一番勝負で ' + d.score + '点! こえてみて';
    S.stats.challenge++; ST.save(); afterStamps();
    if (navigator.share) { navigator.share({ title: D.TITLE, text: txt, url: url }).catch(function () {}); return; }
    var done = function () { toast('挑戦状のリンクを コピーしました。LINE などに はりつけて送ってね', 3600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt + '\n' + url).then(done, function () { showLink(txt, url); }); else showLink(txt, url);
  };
  function showLink(txt, url) { modal('<h3>挑戦状</h3><p>下の文を コピーして 送ってね</p><input class="name" style="font-size:13px" readonly value="' + esc(txt + ' ' + url) + '"><button type="button" class="btn white sm" data-act="closeModal">とじる</button>'); }

  /* ───────── 試合のあと(ひとり用) ───────── */
  function finish1P(mode, o, key, r, p) {
    var st = S.stats, newStars = 0, got = [false, false, false], sc = null, rec, i, firstDaily = false, bagsBefore = S.bags;
    if (r.win) { st.wins++; st.beat[o.id] = 1; if (r.mySumi === 0) st.flawless++; if (r.comeback) st.comeback++; if (p.face === 'sheep') st.sheepWin++; if (!p.easy && p.easy !== null) st.normalWin++; }
    st.perfects += r.perfect; st.maxRally = Math.max(st.maxRally, r.maxRally); st.maxStreak = Math.max(st.maxStreak, r.maxStreak); st.spFinish += r.spFinish; st.spReturn += r.spReturn;
    if (mode === 'ladder') {
      rec = p.stars[o.id] || [false, false, false]; got = [r.win, goalMet(o.goal, r), r.win && r.mySumi === 0];
      for (i = 0; i < 3; i++) if (got[i] && !rec[i]) { rec[i] = true; newStars++; }
      p.stars[o.id] = rec; S.bags += newStars; if (r.win) ST.ownBg(o.bg);
    } else {
      sc = E.dailyScore(r, p.easy !== false); firstDaily = !p.daily[key];
      if (firstDaily) S.bags++;
      if (!p.daily[key] || sc.total > p.daily[key].score) p.daily[key] = { score: sc.total, win: r.win, sumi: r.mySumi };
    }
    ST.save();
    var stamps = ST.checkStamps();
    UI.last = { mode: mode, o: o, key: key, r: r, p: p, got: got, newStars: newStars, sc: sc, stamps: stamps, bags: S.bags - bagsBefore };
    UI.result();
    stampToast(stamps, 700);
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  UI.result = function (keep) {
    var L = UI.last, r = L.r, o = L.o, h, word, card, next, root;
    if (keep && UI.card) { word = UI.cardWord; }
    UI.scr = 'result'; $pause.classList.add('hidden'); G.stop(); G.idleBg = o.bg; bgm('title');
    if (!word) word = r.win ? (r.mySumi === 0 ? pick(D.WORDS.flawless) : r.mySumi >= 4 ? pick(D.WORDS.close) : pick(D.WORDS.win)) : (r.oppSumi >= 4 ? pick(D.WORDS.close) : pick(D.WORDS.lose));
    card = makeCard({ title: L.mode === 'daily' ? ST.dateLabel(L.key) + 'の一番勝負' : '勝ち抜き番付 ' + D.RANKS[L.key], win: r.win, me: { look: ST.look(L.p), name: L.p.name, sumi: r.sumiA }, opp: { look: ST.oppLook(o), name: o.name, sumi: r.sumiB },
      score: L.sc ? L.sc.total : null, stars: L.mode === 'ladder' ? (L.p.stars[o.id] || []) : null, word: word });
    UI.card = card; UI.cardWord = word;
    next = L.mode === 'ladder' && r.win && L.key + 1 < D.OPP.length && L.key + 1 <= ST.unlockedUpTo(L.p);
    h = '<div class="cardimg" id="cardSlot"></div>' +
      (L.mode === 'ladder' ? '<div class="gotstar">' + [0, 1, 2].map(function (i) { return L.got[i] ? '<b>★</b>' : '★'; }).join('') + '</div>' : '') +
      (L.sc ? '<div class="score">' + L.sc.parts.filter(function (x) { return x[1] > 0; }).map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>+' + x[1] + '</b></div>'; }).join('') + '</div>' : '') +
      '<div class="acts">' +
      (S.bags > 0 ? '<button type="button" class="btn red" data-act="bag">福袋をあける(' + S.bags + 'こ)</button>' : '') +
      '<div class="row">' + (next ? '<button type="button" class="btn" data-act="pre" data-i="' + (L.key + 1) + '">次の相手へ</button>' : '') + '<button type="button" class="btn' + (next ? ' white' : '') + '" data-act="again">もう1回</button></div>' +
      '<div class="row"><button type="button" class="btn white sm" data-act="share">札を送る</button>' + (L.mode === 'daily' ? '<button type="button" class="btn white sm" data-act="challenge" data-k="' + L.key + '">挑戦状</button>' : '') + '<button type="button" class="btn white sm" data-act="' + (L.mode === 'daily' ? 'daily' : 'ladder') + '">もどる</button></div></div>';
    root = put(h, 'res dim'); root.querySelector('#cardSlot').appendChild(card);
  };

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
    if (o.vs) {   // ふたりで対戦: 勝った人(左)と、落書きされた負けた人(右・大きく)
      faceIn(o.opp, 500, 420, 150, 'sad', '#1c1210'); faceIn(o.me, 170, 330, 84, 'joy', '#ffd24a');
      t('勝ち!', 170, 478, 54, '#ffd24a', MIN, '#5a0a10', 12); t(o.me.name, 170, 536, 26, '#fff', F, '#5a0a10', 6, 260); t(o.opp.name, 500, 640, 28, '#fff', F, '#5a0a10', 6, 300);
      t('墨 ' + o.me.sumi.length + ' 対 ' + o.opp.sumi.length, W / 2, 712, 40, '#fff', F, '#5a0a10', 9);
    } else {
      faceIn(o.me, W / 2 - 60, 380, 150, o.win ? 'joy' : 'sad', '#ffd24a'); faceIn(o.opp, W - 150, 520, 70, o.win ? 'sad' : 'joy', '#1c1210');
      t('対 ' + o.opp.name, W - 170, 628, 22, '#fff', F, '#5a0a10', 5, 300); t(o.me.name, 150, 592, 30, '#fff', F, '#5a0a10', 7, 260);
      t(o.win ? '勝ち!' : '負け…', 150, 664, 64, o.win ? '#ffd24a' : '#dfe6f2', MIN, '#5a0a10', 13);
      if (o.score != null) { t(o.score + '点', W / 2 + 130, 708, 76, '#fff', F, '#5a0a10', 14); }
      else { t('墨 ' + o.me.sumi.length + ' 対 ' + o.opp.sumi.length, W / 2 + 150, 690, 38, '#fff', F, '#5a0a10', 9); if (o.stars) t([0, 1, 2].map(function (i) { return o.stars[i] ? '★' : '☆'; }).join(' '), W / 2 + 150, 742, 40, '#ffd24a', F, '#5a0a10', 8); }
    }
    c.fillStyle = '#fff8ea'; A.rr(c, 60, 782, W - 120, 74, 20); c.fill(); c.lineWidth = 4; c.strokeStyle = '#1c1210'; c.stroke();
    t(o.word, W / 2, 820, 30, '#3a1a14', F, null, 0, W - 160);
    t('あそんでね → ' + D.URL, W / 2, 896, 24, '#fff3b0', F, '#5a0a10', 6);
    return cv;
  }
  UI.share = function () {
    var cv = UI.card; if (!cv) return;
    S.stats.share++; ST.save(); afterStamps();
    var save = function (blob) {
      var file = null; try { file = new File([blob], 'hanetsuki.png', { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: D.TITLE, text: D.TITLE + ' https://' + D.URL + '/' }).catch(function () {}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hanetsuki.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast('結果の札を 画像で保存しました');
    };
    try { if (cv.toBlob) cv.toBlob(function (b) { if (b) save(b); }, 'image/png'); } catch (e) { toast('この端末では 画像を作れませんでした'); }
  };
  function stampToast(list, wait) {
    if (!list.length) return;
    setTimeout(function () { toast(list.length === 1 ? 'スタンプ「' + list[0].name + '」を押した! 福袋 +1' : 'スタンプを ' + list.length + 'こ押した!(' + list.slice(0, 2).map(function (x) { return x.name; }).join('・') + (list.length > 2 ? ' ほか' : '') + ') 福袋 +' + list.length, 3200); snd('stamp'); refreshBags(); }, wait || 300);
  }
  function refreshBags() { if (UI.scr === 'result' && $modal.classList.contains('hidden')) UI.result(true); }
  function afterStamps() { stampToast(ST.checkStamps(), 300); }

  /* ───────── 福袋 ───────── */
  UI.bag = function () {
    if (S.bags <= 0) return;
    modal('<div class="bagbox"><h3>福袋(のこり ' + S.bags + 'こ)</h3><div class="fuku" id="fuku"><div class="knot"></div><div class="sack mincho">福</div></div><button type="button" class="btn red" data-act="bagOpen">あける!</button><button type="button" class="btn white sm" data-act="bagClose">あとで</button></div>');
  };
  UI.bagOpen = function () {
    var f = document.getElementById('fuku'); if (!f || f.classList.contains('shake')) return;
    f.classList.add('shake'); snd('open');
    setTimeout(function () {
      var it = ST.openBag(), names = { paddle: '羽子板', hane: '羽根', kimono: '着物' }, m;
      if (!it) { closeModal(); return; }
      snd('get');
      if (it.kind === 'none') { m = modal('<div class="bagbox"><h3>大吉!</h3><p>集めものは ぜんぶ そろっています。<br>今年も いい年に なりますように。</p><button type="button" class="btn white sm" data-act="bagClose">とじる</button></div>'); return; }
      UI.prize = it;
      m = modal('<div class="bagbox"><span class="kind">' + names[it.kind] + '</span><div class="prize"><span data-draw="icon" data-k="' + it.kind + '" data-id="' + it.def.id + '" data-s="110"></span></div><h3 style="margin-top:8px">' + esc(it.def.name) + '</h3>' +
        '<p class="note">集めた数 ' + ST.itemsOwned() + ' / ' + D.itemCount() + '</p>' +
        '<button type="button" class="btn" data-act="bagUse">' + esc(ST.cur().name) + ' が つかう</button>' + (S.bags > 0 ? '<button type="button" class="btn red" data-act="bag">つぎの福袋(' + S.bags + 'こ)</button>' : '') + '<button type="button" class="btn white sm" data-act="bagClose">とじる</button></div>');
      fill(m); afterStamps();
    }, 720);
  };

  /* ───────── 家族の番付 ───────── */
  UI.family = function () {
    UI.scr = 'family'; G.stop(); G.idleBg = 'jinja'; bgm('title');
    var key = ST.dateKey(0), list, h;
    list = S.players.slice().sort(function (a, b) {
      if (UI.famTab === 'daily') return ((b.daily[key] || {}).score || -1) - ((a.daily[key] || {}).score || -1);
      return (ST.topRank(b) * 100 + ST.starsOf(b)) - (ST.topRank(a) * 100 + ST.starsOf(a));
    });
    h = '<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>家族の番付</h2><span class="side"></span></div>' +
      '<div class="tabs"><button type="button" data-act="famTab" data-v="daily" class="' + (UI.famTab === 'daily' ? 'on' : '') + '">今日の一番勝負</button><button type="button" data-act="famTab" data-v="ladder" class="' + (UI.famTab === 'ladder' ? 'on' : '') + '">勝ち抜き番付</button></div><div class="scroll">' +
      list.map(function (p, i) {
        var v = UI.famTab === 'daily' ? (p.daily[key] ? p.daily[key].score + '点' : 'まだ') : '★' + ST.starsOf(p), tr = ST.topRank(p);
        return '<div class="rankrow' + (p.id === S.cur ? ' on' : '') + '"><span class="no">' + (i + 1) + '</span><span data-draw="pface" data-id="' + p.id + '" data-s="44"></span><span class="nm">' + esc(p.name) + '<small>' + (UI.famTab === 'ladder' ? (tr >= 0 ? D.RANKS[tr] + ' まで勝った' : 'これから') : (p.easy === false ? 'ふつう' : 'やさしい')) + '</small></span><span class="val">' + v + '</span><button type="button" class="ed" data-act="editPlayer" data-id="' + p.id + '">変更</button></div>';
      }).join('') +
      '<button type="button" class="btn white" data-act="addPlayer" style="width:100%;margin-top:6px">+ 遊ぶ人を足す</button><p class="note">「変更」で 名前・顔を変えられます。遊ぶ人は 題名の画面や、番付の上のならびで えらびます。</p></div>';
    fill(put(h));
  };
  UI.editPlayer = function (id) {
    var p = id ? byId(id) : null, face = p ? p.face : D.FACES[S.players.length % D.FACES.length].id;
    UI.edit = { id: id, face: face };
    var m = modal('<h3>' + (p ? '名前と顔を 変える' : '遊ぶ人を 足す') + '</h3><input class="name" id="nameIn" maxlength="6" placeholder="なまえ(6文字まで)" value="' + esc(p ? p.name : '') + '">' +
      '<p class="note">顔を えらぶ</p><div class="faces" id="faceGrid">' + D.FACES.map(function (f) { return '<button type="button" data-act="editFace" data-id="' + f.id + '" class="' + (f.id === face ? 'on' : '') + '"><span data-draw="face" data-id="' + f.id + '" data-s="48"></span>' + f.name + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn red" data-act="savePlayer">きめる</button>' + (p && S.players.length > 1 ? '<button type="button" class="btn white sm" data-act="delPlayer">この人を 消す</button>' : '') + '<button type="button" class="btn white sm" data-act="closeModal">やめる</button>');
    fill(m);
  };
  UI.pickWho = function () {
    var m = modal('<h3>だれが遊ぶ?</h3>' + S.players.map(function (p) { return '<button type="button" class="rankrow' + (p.id === S.cur ? ' on' : '') + '" data-act="who" data-id="' + p.id + '" data-close="1"><span data-draw="pface" data-id="' + p.id + '" data-s="44"></span><span class="nm">' + esc(p.name) + '<small>' + (p.easy === false ? 'ふつう' : 'やさしい') + ' ・ ★' + ST.starsOf(p) + '</small></span></button>'; }).join('') +
      '<button type="button" class="btn white sm" data-act="addPlayer">+ 遊ぶ人を足す</button><button type="button" class="btn white sm" data-act="editPlayer" data-id="' + S.cur + '">名前と顔を 変える</button><button type="button" class="btn white sm" data-act="closeModal">とじる</button>');
    fill(m);
  };

  /* ───────── 図鑑 ───────── */
  UI.zukan = function () {
    UI.scr = 'zukan'; G.stop(); G.idleBg = 'jinja'; bgm('title');
    var p = ST.cur(), tab = UI.zukanTab, tabs = [['paddle', '羽子板'], ['hane', '羽根'], ['kimono', '着物'], ['bg', '背景'], ['stamp', 'スタンプ']], body = '', list, own, n;
    if (tab === 'stamp') {
      n = Object.keys(S.stamps).length;
      body = '<p class="note center">スタンプ ' + n + ' / ' + D.STAMPS.length + '(1つ押すごとに 福袋1つ)</p>' + D.STAMPS.map(function (s) { var ok = !!S.stamps[s.id]; return '<div class="stamp' + (ok ? ' ok' : '') + '"><i>' + (ok ? '済' : '') + '</i><span><b>' + s.name + '</b><small>' + s.d + '</small></span></div>'; }).join('');
    } else if (tab === 'bg') {
      body = '<p class="note center">背景 ' + S.own.bg.length + ' / ' + window.BG.list.length + '(その場所の相手に勝つと ふえる。ふたりで対戦で えらべる)</p><div class="grid wide">' + window.BG.list.map(function (b) { var ok = S.own.bg.indexOf(b.id) >= 0; return ok ? '<div class="cell"><span data-draw="bg" data-id="' + b.id + '" data-w="130" data-h="100"></span><small style="font-size:12px">' + b.name + '</small></div>' : '<div class="cell no">？</div>'; }).join('') + '</div>';
    } else {
      list = tab === 'paddle' ? D.PADDLES : tab === 'hane' ? D.HANE : D.KIMONO.filter(function (k) { return !k.npc; }); own = S.own[tab];
      body = '<div class="vsface" style="margin-bottom:6px"><span data-draw="me" data-s="84"></span><p class="note" style="margin:0"><b style="font-size:15px;color:#1c1210">' + esc(p.name) + '</b><br>' + tabs.filter(function (t) { return t[0] === tab; })[0][1] + ' ' + own.length + ' / ' + list.length + '<br>持っている絵を タップすると 着がえます。<br>ふえ方: 星・スタンプ・一番勝負 → 福袋</p></div><div class="grid">' +
        list.map(function (x) { var ok = own.indexOf(x.id) >= 0; return ok ? '<button type="button" class="cell' + (p[tab] === x.id ? ' on' : '') + '" data-act="equip" data-k="' + tab + '" data-id="' + x.id + '"><span data-draw="icon" data-k="' + tab + '" data-id="' + x.id + '" data-s="60"></span><small>' + x.name + '</small></button>' : '<div class="cell no">？</div>'; }).join('') + '</div>';
    }
    var sc = document.querySelector('#zScroll'), top = sc ? sc.scrollTop : 0;
    var r = put('<div class="bar"><button type="button" class="back" data-act="title">← もどる</button><h2>図鑑</h2><span class="side">' + ST.itemsOwned() + '/' + D.itemCount() + '</span></div>' +
      '<div class="tabs">' + tabs.map(function (t) { return '<button type="button" data-act="zTab" data-v="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (S.bags > 0 ? '<button type="button" class="btn red sm" data-act="bag" style="margin-bottom:8px">福袋をあける(' + S.bags + 'こ)</button>' : '') + '<div class="scroll" id="zScroll">' + body + '</div>');
    fill(r); if (UI.keepScroll) { r.querySelector('#zScroll').scrollTop = top; UI.keepScroll = false; }
  };

  /* ───────── 設定・一時停止 ───────── */
  function tog(label, key) { return '<div class="tog"><span>' + label + '</span><div class="seg"><button type="button" data-act="set" data-k="' + key + '" data-v="1" class="' + (S.set[key] ? 'on' : '') + '">入</button><button type="button" data-act="set" data-k="' + key + '" data-v="0" class="' + (!S.set[key] ? 'on' : '') + '">切</button></div></div>'; }
  UI.settings = function (inGame) {
    var p = ST.cur();
    UI.setInGame = !!inGame;
    modal('<h3>' + (inGame ? 'ひとやすみ' : '設定') + '</h3>' + (inGame ? '<button type="button" class="btn red" data-act="resume">つづける</button>' : '') +
      tog('効果音', 'sfx') + tog('音楽', 'bgm') + tog('画面のゆれ', 'shake') +
      (inGame ? '' : '<p class="note center" style="margin-top:10px">' + esc(p.name) + ' の あそびかた</p>' + modeSeg(p) +
        '<p class="note"><b>あそびかた</b><br>・羽根が 白い丸に重なったら タップ。ぴったりだと「かんぺき!」<br>・「ふつう」は、画面の 左・まん中・右をタップして ねらえます<br>・打ちそこなうと 顔に墨。墨5つで負け<br>・「かんぺき」で 必殺ゲージがたまり、満タンで次の一打が必殺に</p>') +
      (inGame ? '<button type="button" class="btn white sm" data-act="quit">この試合を やめる</button>' : '<button type="button" class="btn white sm" data-act="closeModal">とじる</button>'));
  };

  /* ───────── ふたりで対戦 ───────── */
  UI.vsSetup = function () {
    UI.scr = 'vs'; G.stop(); bgm('title');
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
      onEnd: function (r, m) { S.stats.vs++; ST.save(); UI.vsEnd = { r: r, m: m }; scribble(r, m); } });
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
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); if (done) return; try { window.SND.unlock(); } catch (er) {} var p = pt(e), s = [p[0], p[1]]; strokes.push(s); cur[e.pointerId] = s; paint(); if (!timer) start(); }, { passive: false });
    cv.addEventListener('pointermove', function (e) { var s = cur[e.pointerId]; if (!s || done) return; var p = pt(e); if (s.length < 400) { s.push(p[0], p[1]); paint(); } });
    function up(e) { delete cur[e.pointerId]; }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    function start() { timer = setInterval(function () { left--; var n = document.getElementById('scLeft'); if (n) n.textContent = 'あと ' + Math.max(0, left) + '秒'; if (left <= 0) finish(); }, 1000); }
    function finish() {
      if (done) return; done = true; clearInterval(timer); clearTimeout(idle);
      if (strokes.length) { S.stats.scribble++; ST.save(); snd('peta'); }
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
    root = put('<div class="half top"><button type="button" class="btn red" data-act="vsGo">もう1回</button></div>' +
      '<div class="cardimg" id="cardSlot" style="flex:2.4;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 12px"></div>' +
      '<div class="mid" style="background:none"><button type="button" class="btn white sm" data-act="share">札を送る</button><button type="button" class="btn white sm" data-act="vs">顔をえらぶ</button><button type="button" class="btn white sm" data-act="title">おわる</button></div>' +
      '<div class="half"><button type="button" class="btn red" data-act="vsGo">もう1回</button></div>', 'vs vsres res dim');
    root.querySelector('#cardSlot').appendChild(card);
    afterStamps();
  };

  /* ───────── ボタンの受け口 ───────── */
  var ACT = {
    title: function () { closeModal(); UI.title(); }, ladder: function () { closeModal(); UI.ladder(); }, daily: function () { closeModal(); UI.daily(); }, family: function () { UI.family(); }, zukan: function () { UI.zukan(); },
    vs: function () { UI.vsSetup(); }, settings: function () { UI.settings(false); }, closeModal: function () { closeModal(); },
    pre: function (b) { UI.pre(+b.getAttribute('data-i')); }, goLadder: function () { UI.goLadder(UI.preI); },
    setEasy: function (b) { var p = ST.cur(); p.easy = b.getAttribute('data-v') === '1'; ST.save(); var seg = b.parentNode.children; seg[0].classList.toggle('on', p.easy); seg[1].classList.toggle('on', !p.easy); },
    firstMode: function (b) { ST.cur().easy = b.getAttribute('data-v') === '1'; ST.save(); closeModal(); if (UI.afterMode) { var f = UI.afterMode; UI.afterMode = null; f(); } },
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
    again: function () { var L = UI.last; if (L.mode === 'daily') UI.goDaily(L.key); else UI.goLadder(L.key); },
    share: function () { UI.share(); }, bag: function () { UI.bag(); }, bagOpen: function () { UI.bagOpen(); }, bagClose: function () { closeModal(); refresh(); },
    bagUse: function () { var it = UI.prize, p = ST.cur(); if (it) { p[it.kind] = it.def.id; ST.save(); toast(p.name + ' が「' + it.def.name + '」に 着がえました'); } closeModal(); refresh(); },
    famTab: function (b) { UI.famTab = b.getAttribute('data-v'); UI.family(); }, zTab: function (b) { UI.zukanTab = b.getAttribute('data-v'); UI.zukan(); },
    equip: function (b) { var p = ST.cur(); p[b.getAttribute('data-k')] = b.getAttribute('data-id'); ST.save(); UI.keepScroll = true; UI.zukan(); },
    set: function (b) { S.set[b.getAttribute('data-k')] = b.getAttribute('data-v') === '1'; ST.save(); applySound(); var seg = b.parentNode.children; seg[0].classList.toggle('on', S.set[b.getAttribute('data-k')]); seg[1].classList.toggle('on', !S.set[b.getAttribute('data-k')]); },
    resume: function () { closeModal(); G.pause(false); },
    quit: function () { closeModal(); var o = G.o; G.stop(); if (o && o.mode === 'vs') UI.vsSetup(); else if (o && o.mode === 'daily') UI.daily(); else UI.ladder(); },
    vsFace: function (b) { UI.vs[b.getAttribute('data-side')].face = b.getAttribute('data-id'); var a = b.parentNode.children; for (var i = 0; i < a.length; i++) a[i].classList.toggle('on', a[i] === b); },
    vsEasy: function (b) { UI.vs[b.getAttribute('data-side')].easy = b.getAttribute('data-v') === '1'; var a = b.parentNode.children; a[0].classList.toggle('on', a[0] === b); a[1].classList.toggle('on', a[1] === b); },
    vsBg: function (b) { UI.vs.bg = b.getAttribute('data-id'); G.idleBg = UI.vs.bg; var a = b.parentNode.children; for (var i = 0; i < a.length; i++) a[i].classList.toggle('on', a[i] === b); },
    vsGo: function () { UI.vsGo(); }
  };
  function refresh() { var s = UI.scr; if (s === 'title') UI.title(); else if (s === 'ladder') UI.ladder(); else if (s === 'daily') UI.daily(); else if (s === 'family') UI.family(); else if (s === 'zukan') UI.zukan(); else if (s === 'result') UI.result(); }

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
    $pause.addEventListener('click', function () { if (!G.m || G.demo || G.m.done) return; G.pause(true); UI.settings(true); });
    document.addEventListener('visibilitychange', function () {
      try { if (document.hidden) window.SND.pause(); else window.SND.resume(); } catch (e) {}
      if (document.hidden && UI.scr === 'match' && G.m && !G.m.done && !G.paused) { G.pause(true); UI.settings(true); }
    });
    window.addEventListener('keydown', function (e) { if (UI.scr === 'match' && G.key(e.code)) e.preventDefault(); });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    // 挑戦状(アドレスの # に 日付と点数だけ)
    var mm = /c=(\d{8})-(\d{1,5})/.exec(location.hash || '');
    if (mm) UI.chal = { date: mm[1], score: parseInt(mm[2], 10) };
    applySound();
    if (UI.chal) { var ks = dayKeys(); UI.dayOff = ks.length - 1; for (var i = 0; i < ks.length; i++) if (ks[i].k === UI.chal.date) UI.dayOff = i; UI.title(); UI.daily(); }
    else UI.title();
    ST.checkStamps();
  };
  window.UI = UI;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', UI.init); else UI.init();
})();
