'use strict';
/* 試合を画面に出す部品(絵・手ごたえ・音・入力)。試合のしくみは engine.js。 */
(function () {
  var E = window.ENGINE, CFG = E.CFG, A = window.ART, D = window.DATA, PI = Math.PI, TAU = PI * 2;
  var cv, ctx, W = 360, H = 640, K = 1, dpr = 1, safeT = 0, safeB = 0;
  var G = { m: null, o: null, t: 0, parts: [], pops: [], rings: [], flash: null, demoBox: null, trail: [], shake: 0, freeze: 0, ts: 1, tsT: 0, cine: null, tips: {}, tip: null, banner: null, paused: false, last: 0, zoneFlash: null, petaDone: false, set: { sfx: true, bgm: true, shake: true } };
  var imgs = {}, charBuf = {}, FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic UI","Meiryo","Noto Sans JP",system-ui,sans-serif', MIN = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';
  function snd(n, o) { try { if (window.SND && !G.demo) window.SND.play(n, o); } catch (e) {} }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function easeOut(k) { k = clamp(k, 0, 1); return 1 - (1 - k) * (1 - k) * (1 - k); }
  function backOut(k) { k = clamp(k, 0, 1); var c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }

  /* ── 画面の大きさ ── */
  function resize() {
    var r = cv.getBoundingClientRect(), w = Math.max(200, r.width), h = Math.max(300, r.height), pr;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = 360; K = w / W; H = h / K;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    pr = document.getElementById('safeProbe');
    if (pr) { var cs = getComputedStyle(pr); safeT = (parseFloat(cs.paddingTop) || 0) / K; safeB = (parseFloat(cs.paddingBottom) || 0) / K; }
    charBuf = {};
  }
  G.size = function () { return { W: W, H: H, K: K }; };

  /* ── 背景の画像(あれば使う。読めなければ 自分で描いた背景) ── */
  function bgImg(id) {
    var a = window.ASSETS && window.ASSETS.bg && window.ASSETS.bg[id], e = imgs[id];
    if (!a) return null;
    if (!e) { e = imgs[id] = { st: 'load', img: new Image() }; e.img.onload = function () { e.st = 'ok'; }; e.img.onerror = function () { e.st = 'bad'; }; e.img.src = a; }
    return e.st === 'ok' ? e.img : null;
  }
  G.preloadBg = function (id) { bgImg(id); };
  function drawBg(id, twoP, t) {
    var img = twoP ? null : bgImg(id), hz = H * 0.42, k, oy, ih, iw, g;
    try {
      if (twoP) window.BG.draw(ctx, id, W, H, t, { flat: true, dpr: dpr });
      else if (img) {
        iw = img.naturalWidth; ih = img.naturalHeight; k = Math.max(W / iw, H / ih);
        oy = clamp(hz - (window.ASSETS.bgHorizon || 0.42) * ih * k, H - ih * k, 0);   // 画像の地面の始まりを コートの奥に合わせる(上の建物が切れすぎないように)
        window.BG.draw(ctx, id, W, H, t, { img: img, imgY: oy, horizon: hz, dpr: dpr });
        overlay(id, t);
      } else window.BG.draw(ctx, id, W, H, t, { horizon: hz, dpr: dpr });
    } catch (e) { ctx.fillStyle = '#f3e6c8'; ctx.fillRect(0, 0, W, H); }
    if (!twoP) {
      g = ctx.createLinearGradient(0, H * 0.84, 0, H); g.addColorStop(0, 'rgba(20,8,8,0)'); g.addColorStop(1, 'rgba(20,8,8,.5)'); ctx.fillStyle = g; ctx.fillRect(0, H * 0.84, W, H * 0.16);
      g = ctx.createLinearGradient(0, 0, 0, 80 + safeT); g.addColorStop(0, 'rgba(20,8,8,.4)'); g.addColorStop(1, 'rgba(20,8,8,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 80 + safeT);
    }
  }
  /* 画像の上に重ねる 動く飾り(軽く) */
  function overlay(id, t) {
    var i, x, y, a, g;
    ctx.save();
    if (id === 'fuji') {
      ctx.translate(W / 2, H * 0.17); ctx.globalAlpha = 0.1 + 0.03 * Math.sin(t * 0.7);
      for (i = 0; i < 12; i++) { a = t * 0.05 + i * TAU / 12; ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * W, Math.sin(a) * W); ctx.lineTo(Math.cos(a + 0.12) * W, Math.sin(a + 0.12) * W); ctx.fill(); }
    } else if (id === 'dote') {
      for (i = 0; i < 2; i++) { x = W * (0.22 + i * 0.5) + Math.sin(t * 0.6 + i * 2) * 10; y = H * (0.09 + i * 0.05) + Math.cos(t * 0.8 + i) * 5 + safeT; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.9 + i) * 0.15);
        ctx.fillStyle = i ? '#fff6e0' : '#e8452f'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 0); ctx.lineTo(0, 11); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(60,30,20,.6)'; ctx.lineWidth = 0.8; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 11); ctx.quadraticCurveTo(6 + Math.sin(t * 3 + i) * 3, 20, 0, 30); ctx.stroke(); ctx.restore(); }
    } else if (id === 'ennichi') {
      ctx.globalAlpha = 0.1 + 0.04 * Math.sin(t * 2.3); g = ctx.createRadialGradient(W / 2, H * 0.3, 10, W / 2, H * 0.3, W * 0.8); g.addColorStop(0, '#ffcf7a'); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.7);
    } else if (id === 'jinja') {
      ctx.globalAlpha = 0.1 + 0.03 * Math.sin(t * 0.5); g = ctx.createLinearGradient(W, 0, W * 0.2, H * 0.6); g.addColorStop(0, '#fff3c0'); g.addColorStop(1, 'rgba(255,243,192,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.55, 0); ctx.lineTo(W * 0.05, H * 0.62); ctx.lineTo(W * 0.5, H * 0.62); ctx.fill();
    }
    ctx.restore();
  }

  /* ── 座標 ── */
  function P(x, d, z) {
    var m = G.m, o = {}, pd;
    if (m && m.twoP) { o.s = 0.9 * (H / 640 > 1.15 ? 1.1 : 1); o.x = W / 2 + x * W * 0.38; o.gy = lerp(H * 0.8, H * 0.2, d); o.y = o.gy; o.z = z || 0; return o; }
    pd = d / (d + (1 - d) * 1.4); o.s = (1 - 0.27 * pd) * clamp(H / 640, 0.9, 1.2);
    o.x = W / 2 + x * W * 0.4 * (1 - 0.2 * pd); o.gy = lerp(H * 0.8, H * 0.485, pd); o.y = o.gy - (z || 0) * H * 0.2 * (1 - 0.25 * pd); o.z = z || 0;
    return o;
  }
  function sideD(id) { return id === 'A' ? 0.06 : 0.94; }

  /* ── 粒・文字 ── */
  function part(x, y, n, o) {
    for (var i = 0; i < n && G.parts.length < 140; i++) {
      var a = (o.a != null ? o.a : Math.random() * TAU) + (Math.random() - 0.5) * (o.spread != null ? o.spread : TAU), v = (o.v || 80) * (0.4 + Math.random() * 0.8);
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g || 0, life: 0, max: (o.life || 0.5) * (0.6 + Math.random() * 0.6), col: o.cols ? o.cols[i % o.cols.length] : o.col, r: (o.r || 3) * (0.6 + Math.random() * 0.8), k: o.k || 'dot' });
    }
  }
  function pop(text, x, y, o) { o = o || {}; if (o.key) G.pops = G.pops.filter(function (q) { return q.key !== o.key; });   // key が同じ字は 前のを消してから出す(重ならない)
    var hw = Math.min(W / 2 - 4, text.length * (o.size || 22) * 0.52 + 10); G.pops.push({ key: o.key, text: text, x: clamp(x, hw, W - hw), y: y, t: -(o.delay || 0), max: o.max || 0.8, col: o.col || '#fff', edge: o.edge || '#2a1410', size: o.size || 22, rot: o.rot || 0 }); }
  function headPos(id) { var m = G.m, p = P(m.S[id].x, sideD(id), 0), up = (m.twoP && id === 'B') ? -1 : 1; return { x: p.x, y: p.gy - up * 132 * p.s, rot: up < 0 ? PI : 0 }; }
  function ring(x, y, o) { if (G.rings.length < 12) G.rings.push({ x: x, y: y, t: 0, max: o.max || 0.3, r0: o.r0 || 8, r1: o.r1 || 60, col: o.col || '#fff', lw: o.lw || 6 }); }
  function flash(col, a, max) { if (G.set.shake && !G.demo) G.flash = { t: 0, max: max || 0.1, a: a, col: col }; }
  function banner(text, sub, o) { G.banner = { text: text, sub: sub || '', t: 0, max: (o && o.max) || 1.3, col: (o && o.col) || '#ffd24a' }; }
  function showTip(key, text) { if (G.tips[key] || G.demo) return; if (G.tip && G.tip.keep) return;   // 必殺の説明が出ている間は、ほかの札で上書きしない(次の機会に出す)
    G.tips[key] = 1; G.tip = { text: text, t: 0, max: 3.8 }; }

  var TELE = { smash: ['強打!', '#e23b3b'], feint: ['強打!', '#e23b3b'], lob: ['高い球', '#2f7de1'], curve: ['魔球', '#8a4ae0'], clone: ['分身', '#3a3a4a'], wind: ['風よ!', '#1e9a8a'], drop: ['ふわり', '#e0609a'], special: ['必殺!!', '#e8901e'] };
  /* 説明の札は 2行まで(1行 20字くらい)。字を大きく出すため、言葉は短く */
  var TIPS = { smash: '「強打!」→ 速い球が来る\n早めに タップ', lob: '「高い球」→ ゆっくり落ちる\n丸に重なるまで 待つ', curve: '「魔球」→ とちゅうで曲がる\nあわてず 丸を見る', clone: '「分身」→ にせものが まざる\n本物だけ 地面に影', wind: '「風」→ 羽根が流される\n速さも 変わる', drop: '「ふわり」→ ふわっと浮いて\nストンと落ちる', special: '「必殺!!」が来る\n「かんぺき」でだけ 返せる', feint: 'だまし:「強打!」と見せて\nゆるい球のことも。丸を見て 待つ' };

  /* ── 試合を始める ──  o: { mode:'ladder'|'daily'|'vs'|'demo', A:{…}, B:{…}, bg, twoP, rng, boss, onEnd } */
  G.start = function (o) {
    G.o = o; G.demo = o.mode === 'demo';
    G.m = new E.Match({ A: o.A, B: o.B, twoP: !!o.twoP, rng: o.rng, introT: G.demo ? 0.3 : o.introT, pointT: G.demo ? 1.2 : undefined, endT: G.demo ? 1.5 : o.endT, rallyMin: o.rallyMin, rallyUp: o.rallyUp });
    G.parts = []; G.pops = []; G.rings = []; G.flash = null; G.trail = []; G.shake = 0; G.freeze = 0; G.ts = 1; G.tsT = 0; G.cine = null; G.tip = null; G.banner = null; G.paused = false; G.tips = {}; G.petaDone = false; G.ended = false;
    G.aft = { A: 0, B: 0 }; G.shk = { A: 0, B: 0 }; G.wob = { A: 0, B: 0 };   // 打ったあとの残り・首をふる・板がゆれる(秒)
    G.preloadBg(o.bg);
    if (!G.demo) { snd('hyoshigi', { n: 3 }); banner(o.banner || 'いざ、勝負!', o.bannerSub != null ? o.bannerSub : (o.B.name ? o.A.name + ' 対 ' + o.B.name : ''), { max: 1.5 }); }
  };
  G.stop = function () { G.m = null; G.o = null; };
  G.pause = function (p) { G.paused = p; };

  /* 必殺ゲージの帯の場所(自分から見た座標)。full = 満タンで 大きく光っているとき */
  function spBar(twoP, full) {
    if (twoP) return full ? { x: 52, y: H - 58 + 22, w: 122, h: 28 } : { x: 56, y: H - 58 + 26, w: 108, h: 20 };
    var y = H - 68 - safeB; return full ? { x: 58, y: y + 26, w: W - 58 - 10, h: 32 } : { x: 64, y: y + 30, w: W - 64 - 16, h: 24 };
  }
  function spWait(s) { return s.manual && s.gauge >= 100 && !s.armed; }
  function inBar(id, x, y) {
    var m = G.m, b = spBar(m.twoP, true);
    if (m.twoP && id === 'B') { x = W - x; y = H - y; }
    return x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 2 && y <= b.y + b.h + 30;   // 上は せまく(ねらいの場所と まちがえない)・下は 画面のはしまで
  }
  function armNow(id, quiet) {   // quiet = 帯を押した瞬間に そのまま打つ時(「かまえ!」の字は出さない。大きい字は「必殺!!」だけに)
    var m = G.m, s = m.S[id], p;
    if (!m.arm(id)) return false;
    p = P(s.x, sideD(id), 0.5); snd('taiko'); ring(p.x, p.y - 30 * p.s, { r1: 90, lw: 8, col: '#ffd24a', max: 0.4 }); part(p.x, p.y - 30 * p.s, 14, { v: 170, life: 0.45, cols: ['#ffd24a', '#fff3b0', '#ff8a3c'], r: 3.4, k: 'star' });
    p = headPos(id); if (!quiet) pop('必殺 かまえ!', p.x, p.y, { col: '#ffd24a', size: 24, max: 0.9, rot: (m.twoP && id === 'B') ? PI : 0 });
    try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) {}
    m.ev = m.ev.filter(function (e) { return e.k !== 'armed'; });
    if (G.o && !G.o.sp2Seen && !m.twoP) { G.o.sp2Seen = true; G.tip = { text: '必殺は 相手の いない側へ打つと 決まる!', t: 0, max: 5, keep: true }; if (G.o.onSp2Tip) { try { G.o.onSp2Tip(); } catch (e6) {} } }
    return true;
  }

  /* ── 入力 ── */
  G.pointer = function (px, py) {
    var m = G.m, x = px / K, y = py / K, id, now = performance.now(), extra;
    if (!m || G.paused || G.demo || m.done) return;
    try { if (window.SND) window.SND.unlock(); } catch (e) {}
    id = m.twoP ? (y > H / 2 ? 'A' : 'B') : 'A';
    if (!m.S[id].human || m.S[id].bot) return;
    var band = false;
    if (spWait(m.S[id]) && inBar(id, x, y)) {   // 光っている必殺の帯をタップ →「かまえ」。その瞬間が 打てるタイミングなら、そのまま打つ(向きは自動 = 相手の苦手な側か いない側)
      band = m.canHit(id); armNow(id, band);
      if (!band) { events(); return; }
    }
    if (m.phase === 'point' && G.petaDone && m.skipPoint(1.3)) return;   // 墨が入ったあとは タップで先へ
    if (G.freeze <= 0 && m.phase === 'rally') { extra = clamp((now - G.last) / 1000, 0, 0.034) * G.ts; if (extra > 0.002) { m.update(extra); G.last = now; } }   // 前のコマからの時間ぶん進めてから判定(タップのずれを小さく)
    var sh0 = m.shot; m.tap(id, band ? null : x / W);
    if (band) { if (m.shot !== sh0 && m.shot) G.zoneFlash = { i: m.shot.x1 < -0.3 ? 0 : m.shot.x1 > 0.3 ? 2 : 1, t: 0, side: id }; }   // 自動で えらんだ向きを 光らせる
    else if (!m.S[id].easy) G.zoneFlash = { i: x / W < 0.36 ? 0 : x / W > 0.64 ? 2 : 1, t: 0, side: id };
    events();
  };
  G.key = function (code) {
    var m = G.m; if (!m || G.paused || G.demo || m.twoP) return false;
    if ((code === 'Enter' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') && spWait(m.S.A)) { armNow('A'); return true; }
    var xn = code === 'ArrowLeft' || code === 'KeyA' ? 0.15 : code === 'ArrowRight' || code === 'KeyD' ? 0.85 : (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'KeyS') ? 0.5 : null;
    if (xn == null) return false;
    G.pointer(xn * W * K, H * 0.9 * K); return true;
  };

  /* ── 試合のできごと → 手ごたえ(止め・ゆれ・音・粒・文字) ── */
  function events() {
    var m = G.m, ev, i, s, p, cols, rot;
    if (!m) return;
    for (i = 0; i < m.ev.length; i++) {
      ev = m.ev[i];
      if (ev.k === 'ready') {
        G.trail = []; G.petaDone = false;
        if (ev.mp && !G.demo) { banner('あと1つ!', '次の墨で 勝負が決まる', { col: '#ff6a4a', max: 1.3 }); snd('matchpoint'); }
        if (!G.demo && m.pointNo === 0 && !(G.o && G.o.noTip)) { s = m.S.A; if (!m.twoP) showTip('basic', s.easy ? '羽根が 白い丸に重なったら\nどこでも タップ!' : '白い丸に重なったら タップ!\n左・まん中・右で ねらえる'); }
      } else if (ev.k === 'serve') { snd('hit', { rally: 0, power: 0.5 }); }
      else if (ev.k === 'hit') {
        s = m.S[ev.side]; p = P(m.shot.x0, sideD(ev.side), CFG.HZ); rot = (m.twoP && ev.side === 'B') ? PI : 0;
        G.pops = G.pops.filter(function (q) { return q.key !== 'w' + ev.side; });   // 打てたら「はやい!」などは すぐ消す(「よい」と重ならない)
        snd('hit', { rally: ev.rally, power: ev.q === 'perfect' ? 1 : ev.q === 'good' ? 0.7 : 0.4 });
        try { if (window.SND && !G.demo) window.SND.duck(160); } catch (e) {}
        if (ev.type === 'special') {
          G.cine = { side: ev.side, t: 0, max: 0.75 }; G.freeze = 0.75; snd('special'); G.tsT = 0.5;
          // 「必殺!!」の字は 顔にかぶらない所(コートのまん中寄り)に大きく
          pop('必殺!!', W / 2, m.twoP ? (ev.side === 'A' ? H * 0.63 : H * 0.37) : H * 0.285, {   // ひとりの時は 相手の頭の上(相手も自分も かくさない)
          col: '#ffd24a', size: 46, max: 1.2, rot: rot });
          // ねらいの ひとことは「必殺!!」が消えてから 同じ場所に(大きい字は 1つずつ)
          if (ev.aim && s.human && !G.demo && ev.aim !== 'ok') pop(ev.aim === 'good' ? 'ねらいどおり! がらあき' : ev.aim === 'mid' ? 'まん中は 返されやすい' : '相手の正面… 返されやすい', W / 2, m.twoP ? (ev.side === 'A' ? H * 0.61 : H * 0.39) : H * 0.285, { key: 'aim', rot: rot, delay: 1.15, col: ev.aim === 'good' ? '#9affc8' : '#ffb0b0', size: 20, max: 1.2 });
        } else {
          G.freeze = ev.q === 'perfect' ? 0.09 : ev.type === 'smash' ? 0.1 : ev.q === 'good' ? 0.04 : 0.02;
          if (ev.q === 'perfect') { snd('perfect'); G.shake = Math.max(G.shake, 0.1); } else if (ev.q === 'good') snd('good'); else snd('oshii');
          if (ev.type === 'smash') { snd('smash'); G.shake = Math.max(G.shake, 0.12); }
          var hp = headPos(ev.side);
          if (s.human && !G.demo) {
            pop(ev.ret ? '必殺がえし!' : ev.type === 'smash' ? '強打!' : ev.q === 'perfect' ? 'かんぺき!' : ev.q === 'good' ? 'よい' : 'おしい…', hp.x, hp.y, { col: ev.ret ? '#7af0ff' : ev.type === 'smash' ? '#ff7a4a' : ev.q === 'perfect' ? '#ffd24a' : ev.q === 'good' ? '#b8ffb0' : '#c8d4e8', size: ev.q === 'perfect' || ev.type === 'smash' ? 30 : 22, rot: rot });
            // 「いいコース!」は 体の横(判定の字にも 顔にも 重ならない所)。「にがて!」は 相手の体の横
            if (ev.course) { if (m.twoP) pop('いいコース!', hp.x + (rot ? 62 : -62), hp.y + (rot ? -66 : 66), { col: '#9ae6ff', size: 18, max: 0.9, rot: rot }); else pop('いいコース!', hp.x + (hp.x < 150 ? 90 : -90), hp.y + 104, { col: '#9ae6ff', size: 18, max: 0.9 }); }   /* ひとりのとき: 肩の横(顔に かからない)。左の端にいるときは 右側に */
            if (ev.weak) { var hw = headPos(m.other(ev.side)); pop('にがて!', hw.x + (rot ? 60 : -60), hw.y + (m.twoP ? (rot ? 60 : -60) : 64), { col: '#ffa0e0', size: 20, max: 0.9, rot: rot }); if (G.o && G.o.onWeak) { try { G.o.onWeak(); } catch (e4) {} } }
          }
        }
        // 打った瞬間の絵: かんぺき=白い輪がパッと広がる+一瞬の光+星の粒。よい=小さめの輪。強打=赤い輪
        if (ev.q === 'perfect') { ring(p.x, p.y, { r1: 84 * p.s, lw: 10, col: '#ffffff', max: 0.34 }); ring(p.x, p.y, { r1: 54 * p.s, lw: 6, col: '#ffd24a', max: 0.28 }); flash('#fff8e0', 0.24, 0.1); }
        else if (ev.q === 'good') ring(p.x, p.y, { r1: 42 * p.s, lw: 5, col: '#eaffea', max: 0.24 });
        else ring(p.x, p.y, { r1: 24 * p.s, lw: 3, col: '#c8d4e8', max: 0.2 });
        if (ev.type === 'smash') ring(p.x, p.y, { r1: 70 * p.s, lw: 8, col: '#ff7a4a', max: 0.3 });
        cols = ev.q === 'perfect' ? ['#fff', '#ffd24a', '#ffef9a'] : ['#fff', '#ffe9c8'];
        part(p.x, p.y, ev.q === 'perfect' ? 26 : ev.q === 'good' ? 8 : 3, { v: ev.q === 'perfect' ? 210 : 120, life: ev.q === 'perfect' ? 0.42 : 0.35, cols: cols, r: ev.q === 'perfect' ? 3.8 : 2.4, k: ev.q === 'perfect' ? 'star' : 'dot' });
        if (s.human && !s.bot && !G.demo) { try { if (navigator.vibrate) navigator.vibrate(ev.q === 'perfect' ? 18 : 10); } catch (e2) {} }
        if (m.shot.type === 'wind') snd('wind');
        if (!G.demo && (ev.rally === 10 || ev.rally === 20 || ev.rally === 30)) {   // ラリーのお祝い
          snd('cheer'); snd('taiko');
          (m.twoP ? [[0.58, 0], [0.42, PI]] : [[0.27, 0]]).forEach(   /* ひとりのときは 空のあたり(「かんぺき!」の字に 重ならない所) */function (v, vi) { pop('ラリー ' + ev.rally + '!', W / 2, H * v[0], { key: 'rally' + vi, delay: ev.type === 'special' ? 2.4 : 0, col: ev.rally >= 30 ? '#ff9ad0' : ev.rally >= 20 ? '#7af0ff' : '#ffd24a', size: m.twoP ? 30 : 38, max: 1.1, rot: v[1] }); });
          for (var rc = 0; rc < 26; rc++) G.parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.8, y: H * 0.56 + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 220, vy: -160 - Math.random() * 160, g: 420, life: 0, max: 1.1, col: ['#e23b3b', '#ffd24a', '#ffffff', '#7af0ff'][rc % 4], r: 3.5 + Math.random() * 2.5, k: 'paper' });
        }
        G.trail = [];
      } else if (ev.k === 'whiff') {
        s = m.S[ev.side]; p = P(s.x, sideD(ev.side), 0.5); snd('whiff');
        p = headPos(ev.side); if (s.human && !G.demo) pop(ev.why === 'mash' ? 'あわてないで!' : ev.why === 'fake' ? 'にせもの!' : ev.why === 'late' ? 'おそい!' : 'はやい!', p.x, p.y, { key: 'w' + ev.side, col: ev.why === 'mash' ? '#ffe08a' : '#ffb0b0', size: 20, rot: (m.twoP && ev.side === 'B') ? PI : 0 });
      } else if (ev.k === 'locked') {   // 空ぶりのあと 止まっている間に押した: 板が ぷるっ・首をふる・理由の字(あわてると 止まりが のびる)
        s = m.S[ev.side]; G.wob[ev.side] = 0.28;
        if (s.human && !G.demo) {
          p = headPos(ev.side); rot = (m.twoP && ev.side === 'B') ? PI : 0;
          // 「やさしい」で 1〜2回 早まっただけの時は 板がゆれるだけ(しからない)。連打になった時(ev.mash)だけ 字と首ふり
          if (ev.mash) { s.mashN = (s.mashShot === m.shot ? s.mashN : 0) + 1; s.mashShot = m.shot; }
          if (ev.mash && s.mashN === 1) pop('あわてないで!', p.x, p.y + ((m.twoP && ev.side === 'B') ? 30 : -30), { key: 'w' + ev.side, col: '#ffe08a', size: 20, max: 0.9, rot: rot });
          else if (ev.mash && (s.mashN === 3 || (s.mashN > 3 && s.mashN % 4 === 0))) pop('丸まで まって', p.x, p.y + ((m.twoP && ev.side === 'B') ? 30 : -30), { key: 'w' + ev.side, col: '#ffe08a', size: 20, max: 0.9, rot: rot });
          if (ev.mash && s.mashN >= 2) G.shk[ev.side] = 0.6;
          if (ev.mash && s.mashN >= 2 && !m.twoP && G.o && !G.o.awateSeen) { G.o.awateSeen = true; G.tip = { text: 'あわてて 何度も押すと 打てません\n羽根が 白い丸に 重なるまで まって', t: 0, max: 5, keep: true }; if (G.o.onAwate) { try { G.o.onAwate(); } catch (e7) {} } }
        }
      } else if (ev.k === 'blown') {
        s = m.S[ev.side]; p = P(s.x, sideD(ev.side), 0.5); snd('smash'); G.shake = Math.max(G.shake, 0.12);
        var hb = headPos(ev.side); if (!G.demo) pop('はじかれた!', hb.x, hb.y, { col: '#ffb0b0', size: 24, rot: (m.twoP && ev.side === 'B') ? PI : 0 });
        part(p.x, p.y - 30, 10, { v: 160, life: 0.4, cols: ['#ffb030', '#ff5a3a', '#fff'], r: 3 });
      } else if (ev.k === 'gust') {
        for (var q = 0; q < 10; q++) G.parts.push({ x: ev.dir > 0 ? -20 : W + 20, y: H * (0.3 + Math.random() * 0.45), vx: ev.dir * (380 + Math.random() * 200), vy: 0, g: 0, life: 0, max: 0.8, col: 'rgba(255,255,255,.7)', r: 30 + Math.random() * 30, k: 'line' });
      } else if (ev.k === 'poof') {
        var dc = m.shot && m.shot.decoys && m.shot.decoys[ev.i]; if (dc) { p = P(dc.x1, sideD(m.shot.to), 0.3); part(p.x, p.y, 7, { v: 50, life: 0.4, col: 'rgba(200,200,220,.8)', r: 5 }); }
      } else if (ev.k === 'point') {
        G.pops = G.pops.filter(function (q) { return !(q.t < 0 && q.key && q.key.indexOf('rally') === 0); });   // おくれて出す「ラリー 20!」は、点が入ったら 出さない(墨の場面に重ねない)
        p = P(m.shotX(m.shot, m.shot.landU), sideD(ev.loser), 0); snd('drop'); part(p.x, p.y, 8, { v: 70, life: 0.4, col: 'rgba(255,255,255,.8)', r: 2.5, a: -PI / 2, spread: PI });
        if (m.shot.type === 'smash' || m.shot.type === 'special') {   // 決まった!: 落ちた所に けむり・相手は のけぞる
          var snow = G.o && G.o.bg === 'yuki', dcol = snow ? ['rgba(255,255,255,.95)', 'rgba(214,232,255,.9)'] : ['rgba(196,160,116,.9)', 'rgba(232,208,170,.85)', 'rgba(150,118,84,.8)'];
          part(p.x, p.y, 20, { v: 150, life: 0.75, cols: dcol, r: 9, a: -PI / 2, spread: PI * 0.95, g: 120 }); part(p.x, p.y, 8, { v: 240, life: 0.5, cols: dcol, r: 4, a: -PI / 2, spread: PI * 0.8, g: 500 });
          ring(p.x, p.y, { r1: 60 * p.s, lw: 6, col: snow ? '#ffffff' : '#e8d0aa', max: 0.35 }); snd('smash'); G.shake = Math.max(G.shake, 0.16);
        }
        G.ts = 1; G.tsT = 0; G.shake = Math.max(G.shake, 0.08);
        if (!G.demo) { if (m.S[ev.loser].human && !m.twoP) snd('aww'); else snd('cheer'); }
      } else if (ev.k === 'full') {   // 必殺ゲージが 満タン
        s = m.S[ev.side];
        if (s.human && !G.demo) { snd('get'); if (s.manual && !s.bot) { if (G.o && !G.o.spSeen) { G.o.spSeen = true; G.tip = { text: m.twoP ? '必殺ゲージが 満タン!\n光る帯を タップで かまえ' : '必殺ゲージが 満タン! 下の光る帯で\n「かまえ」→ 次の一打が 必殺に', t: 0, max: 5, keep: true }; if (G.o.onSpTip) { try { G.o.onSpTip(); } catch (e5) {} } } } }
      } else if (ev.k === 'armed') { /* 自動の打ち手が使ったとき(絵は いらない) */
      } else if (ev.k === 'decided') {   // 勝負が決まった瞬間に 記録を残す(このあと やめても・閉じても 勝ちは消えない)
        if (!G.demo && G.o && G.o.onDecide) { try { G.o.onDecide(m.result(), m); } catch (e3) {} }
      } else if (ev.k === 'end') {
        if (!G.demo) { snd('hyoshigi', { n: 4 }); if (m.twoP || ev.winner === 'A') snd('win'); else snd('lose'); }
        for (var c = 0; c < 60; c++) G.parts.push({ x: Math.random() * W, y: -10 - Math.random() * 80, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 120, g: 40, life: 0, max: 2.6, col: ['#e23b3b', '#ffd24a', '#ffffff', '#ff8ab0'][c % 4], r: 4 + Math.random() * 3, k: 'paper' });
      }
    }
    m.ev.length = 0;
  }

  /* ── 1コマ ── */
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = clamp((now - (G.last || now)) / 1000, 0, 0.05), m = G.m, i, p, sh;
    G.last = now;
    if (!cv || !cv.width) return;
    if (G.paused) dt = 0;
    G.t += dt;
    if (m) {
      if (G.cine) { G.cine.t += dt; if (G.cine.t >= G.cine.max) { var cs = G.cine.side, cp = P(m.S[cs].x, sideD(cs), 0.5); G.cine = null; snd('specialHit'); G.shake = Math.max(G.shake, 0.12); flash('#ffe9a0', 0.4, 0.14); ring(cp.x, cp.y - 30, { r1: 150, lw: 14, col: '#ffd24a', max: 0.4 }); ring(cp.x, cp.y - 30, { r1: 96, lw: 8, col: '#fff', max: 0.32 }); part(cp.x, cp.y - 30, 30, { v: 260, life: 0.5, cols: ['#ffd24a', '#ff8a3c', '#fff'], r: 4.2, k: 'star' }); } }
      ['A', 'B'].forEach(function (id) { var q = m.S[id]; if (q.swing > 0) G.aft[id] = 0.42; else if (G.aft[id] > 0) G.aft[id] = Math.max(0, G.aft[id] - dt); if (G.shk[id] > 0) G.shk[id] = Math.max(0, G.shk[id] - dt); if (G.wob[id] > 0) G.wob[id] = Math.max(0, G.wob[id] - dt); });
      if (G.freeze > 0) G.freeze -= dt;
      else {
        // あと1つの場面: 落ちる羽根を 一瞬ゆっくり
        sh = m.shot;
        if (m.phase === 'rally' && sh && !G.demo && sh.u > 1.0 && m.S[sh.to].sumi.length === m.S[sh.to].max - 1 && m.S[sh.to].lock <= 0.3) G.ts = 0.4;
        else if (G.tsT > 0) { G.tsT -= dt; G.ts = 0.45; } else G.ts += (1 - G.ts) * Math.min(1, dt * 8);
        m.update(dt * G.ts);
      }
      events();
      // 墨が入る瞬間
      if (m.phase === 'point' && !G.petaDone && m.pt >= (G.demo ? 0.5 : 0.95)) { G.petaDone = true; if (!G.demo) { snd('peta'); G.shake = Math.max(G.shake, 0.1); part(W / 2, H * 0.44, 14, { v: 190, life: 0.5, col: '#17120f', r: 4, g: 300 }); try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {} } }
      // AI のかまえの説明(初めて見るときだけ)
      if (!m.twoP && !G.demo && m.phase === 'rally' && m.S.B.plan && TIPS[m.S.B.plan.type] && m.shot && m.shot.to === 'B' && m.shot.u > 0.2) showTip(m.S.B.plan.type, TIPS[m.S.B.plan.type]);
      if (m.done && !G.ended) { G.ended = true; var cb = G.o && G.o.onEnd; if (cb) setTimeout(function () { cb(m.result(), m); }, 0); }
    }
    for (i = G.parts.length - 1; i >= 0; i--) { p = G.parts[i]; p.life += dt; if (p.life >= p.max) { G.parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k !== 'paper' && p.k !== 'line') { p.vx *= 0.94; p.vy *= 0.94; } }
    for (i = G.rings.length - 1; i >= 0; i--) { G.rings[i].t += dt; if (G.rings[i].t >= G.rings[i].max) G.rings.splice(i, 1); }
    if (G.flash) { G.flash.t += dt; if (G.flash.t >= G.flash.max) G.flash = null; }
    for (i = G.pops.length - 1; i >= 0; i--) { G.pops[i].t += dt; if (G.pops[i].t >= G.pops[i].max) G.pops.splice(i, 1); }
    if (G.banner) { G.banner.t += dt; if (G.banner.t >= G.banner.max) G.banner = null; }
    if (G.tip) { G.tip.t += dt; if (G.tip.t >= G.tip.max) G.tip = null; }
    if (G.zoneFlash) { G.zoneFlash.t += dt; if (G.zoneFlash.t > 0.3) G.zoneFlash = null; }
    if (G.shake > 0) G.shake -= dt;
    draw();
  }

  /* ── 文字 ── */
  function text(s, x, y, size, col, o) {
    o = o || {};
    ctx.font = (o.w || 900) + ' ' + size + 'px ' + (o.min ? MIN : FONT); ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.base || 'middle';
    if (o.edge !== 0) { ctx.lineJoin = 'round'; ctx.lineWidth = o.lw || Math.max(3, size * 0.22); ctx.strokeStyle = o.edge || 'rgba(30,14,10,.9)'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function rrect(x, y, w, h, r) { A.rr(ctx, x, y, w, h, r); }

  /* キャラを 別の紙に描いてから、ふちどり(光・影)つきで貼る → 背景に埋もれない */
  function drawChar(id, dark) {
    var m = G.m, s = m.S[id], p = P(s.x, sideD(id), 0), sc = p.s * 1.12, bw = 230, bh = 200, oy = 36, b = charBuf[id], c, rot = m.twoP && id === 'B', sh = m.shot, wind;
    if (!b) { b = charBuf[id] = document.createElement('canvas'); b.width = Math.round(bw * K * dpr * 1.25); b.height = Math.round(bh * K * dpr * 1.25); }
    c = b.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, b.width, b.height);
    c.setTransform(b.width / bw, 0, 0, b.width / bw, 0, 0); c.translate(bw / 2, bh - oy);
    wind = (m.phase === 'rally' && sh && sh.to === id && s.swing <= 0 && s.lock <= 0) ? clamp((sh.u - 0.5) / 0.42, 0, 1) : 0;
    var tele = (!s.human && s.plan && sh && sh.to === id && m.phase === 'rally' && s.swing <= 0) ? s.plan.type : null, ready = tele === 'smash' || tele === 'feint' || tele === 'special';
    var lk = null, bp, inPt = m.phase === 'point', tt = G.t + (id === 'B' ? 1.3 : 0);
    if (sh && m.phase === 'rally') { bp = P(m.shotX(sh, Math.min(sh.u, sh.landU)), m.shotD(sh, sh.u), m.shotZ(sh, Math.min(sh.u, sh.landU))); lk = { x: clamp((bp.x - p.x) / 70, -1, 1) * (rot ? -1 : 1), y: clamp((bp.y - (p.gy - 94 * sc)) / 110, -1, 1) * (rot ? -1 : 1) }; }
    A.char(c, { face: s.look.face, kimono: s.look.kimono, paddle: s.look.paddle, sumi: (m.phase === 'point' && m.lastLoser === id && !G.petaDone) ? s.sumi.slice(0, -1) : s.sumi, scribble: s.look.scribble },
      { t: tt, sw: s.swing, run: s.run, lean: s.lean, lunge: s.lunge, mood: ready ? 'joy0' : s.mood, glow: (s.manual ? s.armed : s.gauge >= 100) || ready, kiri: s.manual ? s.armed : s.gauge >= 100, wind: wind,
        ready: (m.phase === 'rally' && sh && sh.to !== id) ? clamp((sh.u - 0.3) / 0.35, 0, 1) : m.phase === 'serve' && m.server !== id ? 0.6 : 0, after: G.aft[id] / 0.42, shake: G.shk[id] / 0.6, wob: G.wob[id] / 0.28,
        tired: (m.phase === 'point' || m.phase === 'serve') ? clamp((m.rally - 8) / 14, 0, 1) : 0, quirk: !s.human && !G.demo ? (G.o.B && G.o.B.oid) : null, breath: !(G.o && G.o.B && G.o.B.oid === 'yuki' && !s.human),
        look: lk, blink: (tt % 3.4) < 0.13, tele: tele, tk: tele ? clamp(sh.age / (tele === 'curve' ? 0.5 : 0.28), 0, 1) : 0, hurt: inPt && m.lastLoser === id ? s.hurt : 0, ht: inPt ? m.pt : 0 });
    // 足もとの影
    ctx.save(); ctx.translate(p.x, p.gy);
    ctx.fillStyle = dark ? 'rgba(0,0,0,.45)' : 'rgba(40,20,30,.28)'; ctx.beginPath(); ctx.ellipse(0, 0, 26 * sc, 8 * sc, 0, 0, TAU); ctx.fill();
    if (rot) ctx.rotate(PI);
    ctx.shadowColor = dark ? 'rgba(255,236,190,.95)' : 'rgba(50,24,16,.6)'; ctx.shadowBlur = 5 * K * dpr;
    ctx.drawImage(b, -bw / 2 * sc, -(bh - oy) * sc, bw * sc, bh * sc);
    ctx.restore();
    return p;
  }

  function drawShuttle(dark) {
    var m = G.m, sh = m.shot, S = m.S, hane, p, g, u, z, x, d, ang, sz, i, tr, dc, q, serveS, col;
    if (m.phase === 'serve') {   // サーブの前: 羽根を 手の上で はずませる
      serveS = S[m.server]; hane = serveS.look.hane; p = P(serveS.x - m.handOff(m.server), sideD(m.server), 0.5 + Math.abs(Math.sin(G.t * 4)) * 0.18);
      ctx.save(); ctx.translate(p.x, p.y); ctx.shadowColor = dark ? 'rgba(255,240,200,.9)' : 'rgba(40,20,10,.7)'; ctx.shadowBlur = 4 * K * dpr; A.hane(ctx, hane, -PI / 2, p.s * 1.25); ctx.restore(); return;
    }
    if (!sh || (m.phase !== 'rally' && m.phase !== 'point')) return;
    hane = S[sh.from].look.hane; u = Math.min(sh.u, sh.landU); x = m.shotX(sh, u); z = m.shotZ(sh, u); d = m.shotD(sh, u);
    p = P(x, d, z); g = P(x, d, 0);
    // ねらいの丸(落ちる所)と、タイミングの丸
    if (m.phase === 'rally' && (S[sh.to].human) && !G.demo) {
      var aim = m.shotAimX(sh), hp = P(aim === sh.x1 ? m.shotX(sh, 1) : aim, sideD(sh.to), CFG.HZ), R = 19 * hp.s, k = clamp(1 - sh.u, 0, 1), dtm = Math.abs(m.dtOf(sh)), w = m.win(S[sh.to]), f = m.fOf(S[sh.to], sh);
      ctx.save(); ctx.translate(hp.x, hp.y);
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(30,14,10,.55)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2.6; ctx.strokeStyle = dtm <= w[0] * f ? '#ffd24a' : '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      if (sh.u < 1) { ctx.globalAlpha = clamp(sh.u * 2.2, 0, 1); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(30,14,10,.4)'; ctx.beginPath(); ctx.arc(0, 0, R * (1 + 2.6 * k), 0, TAU); ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = dtm <= w[1] * f ? '#7cff8a' : '#fff6d8'; ctx.beginPath(); ctx.arc(0, 0, R * (1 + 2.6 * k), 0, TAU); ctx.stroke(); }
      if (f < 0.8) { ctx.globalAlpha = 1; text('ぎりぎり!', 0, (m.twoP && sh.to === 'B') ? R + 16 : -R - 14, 15, '#ffb0a0', { lw: 3.5 }); }
      ctx.restore();
    }
    // 影(本物だけ)
    ctx.fillStyle = dark ? 'rgba(0,0,0,.5)' : 'rgba(40,20,30,.32)'; ctx.beginPath(); ctx.ellipse(g.x + (m.twoP ? z * 10 : 0), g.gy + (m.twoP ? z * 10 : 0), 9 * g.s * (1 - z * 0.18), 4 * g.s * (1 - z * 0.18) * (m.twoP ? 2.2 : 1), 0, 0, TAU); ctx.fill();
    // 分身(影なし・うすい)
    if (sh.decoys && m.phase === 'rally') for (i = 0; i < sh.decoys.length; i++) {
      dc = sh.decoys[i]; if (dc.gone) continue; u = Math.min(sh.u + dc.du, sh.landU);
      q = P(sh.x0 + (dc.x1 - sh.x0) * Math.min(u, 1), m.shotD(sh, u), m.shotZ(sh, u));
      ctx.save(); ctx.globalAlpha = 0.72 + 0.1 * Math.sin(G.t * 30 + i); ctx.translate(q.x, q.y); A.hane(ctx, hane, sh.from === 'A' ? PI / 2 : -PI / 2, q.s * (m.twoP ? 1.1 + m.shotZ(sh, u) * 0.4 : 1.2)); ctx.restore();
      if (S[sh.to].human && !S[sh.to].easy && !G.demo && u < 1) { var hq = P(dc.x1, sideD(sh.to), CFG.HZ); ctx.save(); ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.strokeStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(hq.x, hq.y, 19 * hq.s * (1 + 2.6 * (1 - u)), 0, TAU); ctx.stroke(); ctx.restore(); }
    }
    // 軌跡
    tr = G.trail; if (m.phase === 'rally' && G.freeze <= 0 && !G.paused) { tr.push(p.x, p.y); if (tr.length > 22) tr.splice(0, 2); }
    col = sh.type === 'special' ? '#ffb030' : sh.type === 'smash' ? '#ff6a4a' : sh.q === 'perfect' ? '#ffd24a' : hane.trail;
    for (i = 0; i < tr.length - 2; i += 2) { ctx.globalAlpha = (i / tr.length) * (sh.q === 'perfect' || sh.type === 'smash' || sh.type === 'special' ? 0.85 : 0.4); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = (2 + (i / tr.length) * (sh.type === 'special' ? 14 : sh.q === 'perfect' ? 12 : 4)) * p.s; ctx.beginPath(); ctx.moveTo(tr[i], tr[i + 1]); ctx.lineTo(tr[i + 2], tr[i + 3]); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (sh.type === 'special' && m.phase === 'rally' && G.freeze <= 0) part(p.x, p.y, 2, { v: 60, life: 0.35, cols: ['#ffd24a', '#ff8a3c', '#fff3b0'], r: 4 });
    ang = tr.length >= 4 ? Math.atan2(tr[tr.length - 4 + 1] - p.y, tr[tr.length - 4] - p.x) : (sh.from === 'A' ? PI / 2 : -PI / 2);
    if (m.phase === 'point') ang = -PI / 2;
    sz = p.s * (m.twoP ? 1.05 + z * 0.55 : 1.25 + z * 0.1);
    ctx.save(); ctx.translate(p.x, p.y); ctx.shadowColor = dark ? 'rgba(255,240,200,.95)' : 'rgba(40,20,10,.75)'; ctx.shadowBlur = 4 * K * dpr;
    A.hane(ctx, hane, ang, sz, sh.type === 'special' ? '#ffb030' : sh.type === 'smash' ? '#ff6a4a' : null); ctx.restore();
  }

  function sumiSlots(x, y, n, r, gap, max) {
    for (var i = 0; i < (max || CFG.SUMI_MAX); i++) {
      ctx.beginPath(); ctx.arc(x + i * gap, y, r, 0, TAU);
      if (i < n) { ctx.fillStyle = '#fff8ea'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#c8281e'; ctx.stroke(); ctx.fillStyle = '#17120f'; ctx.beginPath(); ctx.arc(x + i * gap + 0.4, y + 0.3, r * 0.68, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x + i * gap - r * 0.45, y - r * 0.4, r * 0.3, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke(); }
    }
  }
  function gaugeBar(x, y, w, h, v) {
    var full = v >= 100, g;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; rrect(x, y, w, h, h / 2); ctx.fill();
    if (v > 0) { g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#ff8a3c'); g.addColorStop(1, '#ffe066'); ctx.fillStyle = full ? (Math.sin(G.t * 12) > 0 ? '#fff3b0' : '#ffd24a') : g; rrect(x, y, Math.max(h, w * Math.min(1, v / 100)), h, h / 2); ctx.fill(); }
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; rrect(x, y, w, h, h / 2); ctx.stroke();
  }
  function faceAt(s, x, y, r, ex) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c8281e'; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 1.22, 0, TAU); ctx.clip(); ctx.translate(0, r * 0.12);
    A.face(ctx, r * 0.9, s.look.face, ex || 'n', { sumi: (G.m.phase === 'point' && G.m.lastLoser === s.id && !G.petaDone) ? s.sumi.slice(0, -1) : s.sumi, scribble: s.look.scribble, t: G.t });
    ctx.restore(); ctx.restore();
  }
  function hud() {
    var m = G.m, a = m.S.A, b = m.S.B, y;
    if (m.twoP) { hud2(a); ctx.save(); ctx.translate(W, H); ctx.rotate(PI); hud2(b); ctx.restore(); return; }
    // 上: 相手
    y = 6 + safeT;
    ctx.fillStyle = 'rgba(28,12,12,.62)'; rrect(6, y, W - 62, 52, 14); ctx.fill();
    faceAt(b, 32, y + 26, 17, b.mood === 'joy' ? 'joy' : b.mood === 'sad' ? 'sad' : 'n');
    ctx.font = '900 15px ' + FONT; text(b.name, 60, y + 17, 15, '#fff', { align: 'left', lw: 3 });
    if (G.o.rank && ctx.measureText(b.name).width < W - 62 - 64 - 14 - G.o.rank.length * 15) text(G.o.rank, W - 66, y + 17, 15, '#ffd24a', { align: 'right', lw: 3 });
    sumiSlots(68, y + 38, b.sumi.length, 6.5, 19, b.max);
    if (b.gauge > 0 && b.ai) gaugeBar(68 + b.max * 19 + 3, y + 33, W - 66 - (68 + b.max * 19 + 9), 9, b.gauge);
    // 下: 自分
    y = H - 68 - safeB;
    ctx.fillStyle = 'rgba(28,12,12,.62)'; rrect(6, y, W - 12, 62, 14); ctx.fill();
    spGauge(a, false);   // 帯の光が 名前と墨の丸に かからないように、先に描く
    faceAt(a, 34, y + 31, 19, a.mood === 'joy' ? 'joy' : a.mood === 'sad' ? 'sad' : 'n');
    text(a.name, 64, y + 16, 15, '#fff', { align: 'left', lw: 3 });
    sumiSlots(W - 14 - 4 * 19 - 7, y + 16, a.sumi.length, 6.5, 19, a.max);
    if (m.phase === 'rally' && m.rally >= 3 && !G.cine) text('ラリー ' + m.rally, W / 2, 78 + safeT, 16 + Math.min(8, m.rally * 0.3), '#fff', { lw: 4 });
  }
  /* 必殺ゲージの帯。ふつう・ふたり対戦は、満タンになると 大きく光って「タップで 必殺!」(タップで使う)。やさしいは 自動 */
  function spGauge(s, twoP) {
    var full = s.gauge >= 100, wait = spWait(s), b = spBar(twoP, wait), k, label, hot = wait && !twoP && G.m.phase === 'rally' && G.m.spOff(s);   // hot = 相手が はしに寄っている(今が 使いどき)
    if (wait) { k = 0.5 + 0.5 * Math.sin(G.t * (hot ? 12 : 9)); ctx.save(); ctx.shadowColor = hot ? '#fff6c8' : '#ffd24a'; ctx.shadowBlur = (hot ? 18 + 12 * k : 10 + 14 * k) * K * dpr; ctx.fillStyle = hot ? '#fff6c8' : '#ffd24a'; rrect(b.x - (hot ? 4 : 2), b.y - (hot ? 4 : 2), b.w + (hot ? 8 : 4), b.h + (hot ? 8 : 4), (b.h + (hot ? 8 : 4)) / 2); ctx.fill(); if (hot) ctx.fill(); ctx.restore(); }
    gaugeBar(b.x, b.y, b.w, b.h, s.gauge);
    if (hot) { ctx.save(); ctx.globalAlpha = 0.2 + 0.4 * k; ctx.fillStyle = '#fff'; rrect(b.x, b.y, b.w, b.h, b.h / 2); ctx.fill(); ctx.restore(); }   // 相手が はしに寄っている間は 帯そのものも 白く またたく
    if (wait) { ctx.lineWidth = hot ? 4.5 : 3; ctx.strokeStyle = hot ? '#ff2a1a' : '#c8281e'; rrect(b.x, b.y, b.w, b.h, b.h / 2); ctx.stroke(); }
    label = !full ? (twoP ? '必殺' : '必殺ゲージ') : wait ? (twoP ? 'タップで 必殺!' : hot ? '☝ いまだ! 必殺!' : '☝ タップで 必殺!') : s.manual ? (twoP ? '次の一打で!' : 'かまえた! 次の「よい」以上で 必殺') : (twoP ? '必殺 いける!' : '必殺 いける! 次の一打で発動');
    text(label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, wait ? (twoP ? 16 : 19 + Math.sin(G.t * 9)) : 15, full ? '#7a1010' : '#fff', { edge: full ? 0 : undefined, lw: 3 });
  }
  function hud2(s) {   // ふたり対戦: 自分から見て 左下に 小さな顔・墨・ゲージ
    var y = H - 58;
    ctx.fillStyle = 'rgba(28,12,12,.6)'; rrect(6, y, 166, 52, 14); ctx.fill();
    faceAt(s, 30, y + 26, 16, s.mood === 'joy' ? 'joy' : s.mood === 'sad' ? 'sad' : 'n');
    sumiSlots(62, y + 14, s.sumi.length, 6, 17.5, s.max); spGauge(s, true);
    if (G.m.phase === 'rally' && G.m.rally >= 3 && !G.cine) text('ラリー ' + G.m.rally, W - 54, H / 2 + 26, 15, '#fff', { lw: 4 });
  }

  function telegraph(pB) {
    var m = G.m, b = m.S.B, sh = m.shot, tl, w, x, y, k;
    if (m.twoP || G.demo || !b.plan || !sh || sh.to !== 'B' || m.phase !== 'rally') return;
    tl = TELE[b.plan.type]; if (!tl) return;
    k = backOut(clamp(sh.age / 0.18, 0, 1)); x = clamp(pB.x, 50, W - 50); y = pB.gy - 152 * pB.s;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.font = '900 15px ' + FONT; w = ctx.measureText(tl[0]).width + 22;
    ctx.fillStyle = tl[1]; rrect(-w / 2, -14, w, 28, 14); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 13); ctx.lineTo(0, 22); ctx.lineTo(6, 13); ctx.fillStyle = tl[1]; ctx.fill();
    text(tl[0], 0, 0.5, 15, '#fff', { edge: 0 });
    ctx.restore();
  }

  function zones() {   // ふつうモード: 左・まん中・右の目印(タップした所で 飛ぶ向きが決まる)。ふたり対戦にも出す
    var m = G.m, fl = G.zoneFlash, q;
    if (G.demo) return;
    if (m.twoP) {
      if (!m.S.A.easy) zoneRow(H - 58 - 20, fl && fl.side === 'A' ? fl : null);
      if (!m.S.B.easy) { ctx.save(); ctx.translate(W, H); ctx.rotate(PI); zoneRow(H - 58 - 20, fl && fl.side === 'B' ? { i: 2 - fl.i } : null); ctx.restore(); }
    } else if (!m.S.A.easy) zoneRow(H - 68 - safeB - 20, fl);
    if (fl && !m.S[fl.side || 'A'].easy) { q = P(CFG.SPOTS[fl.i], fl.side === 'B' ? 0.06 : 0.94, 0); ctx.save(); ctx.globalAlpha = 0.8 * (1 - fl.t / 0.3); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(q.x, q.gy, 26 * q.s, (m.twoP ? 20 : 9) * q.s, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  }
  function zoneRow(y, fl) {
    var i, x, on, lab = ['左へ', 'まん中', '右へ'];
    for (i = 0; i < 3; i++) {
      x = W * (0.17 + i * 0.33); on = fl && fl.i === i;
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = on ? 1 : 0.8;
      ctx.fillStyle = on ? '#ffd24a' : 'rgba(255,248,234,.92)'; rrect(-48, -14, 96, 28, 14); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(60,26,20,.7)'; ctx.stroke();
      ctx.fillStyle = '#c8281e'; ctx.save(); ctx.translate(-32, 0); ctx.rotate((i - 1) * 0.7); ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, 2); ctx.lineTo(3, 2); ctx.lineTo(3, 9); ctx.lineTo(-3, 9); ctx.lineTo(-3, 2); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.font = '800 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#3a1a14'; ctx.fillText(lab[i], 9, 0.5);
      ctx.restore();
    }
  }

  /* 空ぶりのあと 打てない間: 頭の上に 小さな帯(へっていく)。「いま 押しても 打てない」が 目で分かる */
  function lockMark(id) {
    var m = G.m, s = m.S[id], p, w;
    if (!s.human || s.bot || G.demo || m.phase !== 'rally' || s.lock <= 0 || s.lock > 5) return;
    p = headPos(id); w = clamp(s.lock / 0.6, 0.08, 1) * 46;
    ctx.save(); ctx.translate(p.x, p.y + (p.rot ? -20 : 20));
    ctx.fillStyle = 'rgba(20,10,10,.55)'; rrect(-25, -5, 50, 10, 5); ctx.fill(); ctx.fillStyle = '#ff8a6a'; rrect(-23, -3, w, 6, 3); ctx.fill();
    ctx.restore();
  }
  /* 吹き出し。x,y = まん中、tx,ty = しっぽの先 */
  function bubble(str, x, y, tx, ty, size) {
    var w, h = size + 18, lim;
    ctx.font = '900 ' + size + 'px ' + FONT; w = ctx.measureText(str).width + 26; lim = W / 2 - w / 2 - 6; x = clamp(x, -lim, lim);
    ctx.save(); ctx.lineJoin = 'round'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2a1410'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(clamp(tx, x - w / 2 + 16, x + w / 2 - 16) - 8, y); ctx.lineTo(tx, ty); ctx.lineTo(clamp(tx, x - w / 2 + 16, x + w / 2 - 16) + 8, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    rrect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(clamp(tx, x - w / 2 + 16, x + w / 2 - 16) - 6.5, y); ctx.lineTo(tx, ty); ctx.lineTo(clamp(tx, x - w / 2 + 16, x + w / 2 - 16) + 6.5, y); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(str, x, y + 1, size, '#2a1410', { edge: 0 });
  }
  var GEI = ['ase', 'puku', 'gaan', 'naki', 'tama'];
  function pointScene() {
    var m = G.m, s = m.S[m.lastLoser], t = m.pt, r = Math.min(W * 0.27, H * 0.17), k, a, rot = m.twoP && m.lastLoser === 'B', n = s.sumi.length, popK;
    if (t < 0.4) return;
    a = clamp((t - 0.4) / 0.25, 0, 1) * clamp((CFG.POINT_T - t) / 0.25, 0, 1);
    ctx.save(); ctx.fillStyle = 'rgba(20,8,8,' + (0.6 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2); if (rot) ctx.rotate(PI);
    k = backOut(clamp((t - 0.4) / 0.3, 0, 1)) * (a < 1 && t > 1 ? a : 1);
    ctx.scale(k, k);
    ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.arc(0, -H * 0.06, r * 1.3, 0, TAU); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#c8281e'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(0, -H * 0.06, r * 1.3 - 6, 0, TAU); ctx.stroke();
    popK = G.petaDone ? 1 + 1.3 * Math.pow(1 - clamp((t - 0.95) / 0.22, 0, 1), 2) : 0;
    ctx.save(); ctx.translate(0, -H * 0.06 + r * 0.1);
    A.face(ctx, r, s.look.face, G.petaDone ? 'sad' : 'wow', { sumi: G.petaDone ? s.sumi : s.sumi.slice(0, -1), popI: n - 1, popK: popK, scribble: s.look.scribble, t: G.t });
    if (G.petaDone && t > 1.05) A.gei(ctx, r, n >= s.max ? 'tama' : GEI[Math.min(n, 4) - 1], G.t);   // 墨が増えるほど 顔芸が 大げさに
    ctx.restore();
    var oid = !m.twoP && !G.demo && G.o && G.o.B && G.o.B.oid, sf = oid && D.SERIFU && D.SERIFU[oid], said = sf && G.petaDone && t > 1.2, by = -H * 0.06 - r * 1.3 - 28, ob;
    if (said && m.lastLoser === 'B') bubble(sf.yarare[m.pointNo % sf.yarare.length], r * 0.2, by, r * 0.45, by + 40, 17);   // 墨を入れられた相手の ひとこと
    else if (said) {   // こちらが入れられた: 右上に 得意げな相手の顔と ひとこと
      ob = m.S.B; ctx.save(); ctx.translate(W / 2 - 40, by + 4);
      ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.arc(0, 0, 31, 0, TAU); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd24a'; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 29.5, 0, TAU); ctx.clip(); ctx.translate(0, 2.5); A.face(ctx, 23, ob.look.face, 'joy', { sumi: ob.sumi, t: G.t }); A.gei(ctx, 23, 'doya', G.t); ctx.restore();
      ctx.restore();
      bubble(sf.doya[m.pointNo % sf.doya.length], -10, by + 2, W / 2 - 74, by + 6, 17);
    }
    if (!said) text(G.petaDone ? 'ぺたっ!' : (m.twoP ? '' : (m.lastLoser === 'A' ? 'あっ…!' : 'やった!')), 0, -H * 0.06 - r * 1.3 - 26, 30, G.petaDone ? '#fff' : '#ffd24a', { lw: 7 });
    text(s.name + ' に 墨 ' + n + 'つめ', 0, -H * 0.06 + r * 1.3 + 26, 19, '#fff', { lw: 5 });
    sumiSlots(-(s.max - 1) / 2 * 26, -H * 0.06 + r * 1.3 + 54, G.petaDone ? n : n - 1, 9, 26, s.max);
    if (G.petaDone && n < s.max) text('あと ' + (s.max - n) + 'つで ' + (G.o.mode === 'nuki' && m.lastLoser === 'B' ? '交代' : '負け'), 0, -H * 0.06 + r * 1.3 + 82, 16, n >= s.max - 1 ? '#ff9a8a' : '#ffe9c8', { lw: 4 });
    if (G.petaDone && t > 1.3 && t < CFG.POINT_T - 0.4 && !m.twoP) text('タップで 次へ', 0, -H * 0.06 + r * 1.3 + 108, 15, 'rgba(255,255,255,.75)', { lw: 3 });
    ctx.restore();
  }

  function endScene() {
    var m = G.m, t = m.pt, k = backOut(clamp(t / 0.35, 0, 1)), win = m.winner === 'A';
    ctx.save(); ctx.fillStyle = 'rgba(20,8,8,' + (0.35 * clamp(t / 0.3, 0, 1)) + ')'; ctx.fillRect(0, 0, W, H);
    if (m.twoP) {
      ctx.save(); ctx.translate(W / 2, H * 0.68); ctx.scale(k, k); text(win ? '勝ち!' : '負け…', 0, 0, 54, win ? '#ffd24a' : '#c8d4e8', { lw: 10, min: true }); ctx.restore();
      ctx.save(); ctx.translate(W / 2, H * 0.32); ctx.rotate(PI); ctx.scale(k, k); text(!win ? '勝ち!' : '負け…', 0, 0, 54, !win ? '#ffd24a' : '#c8d4e8', { lw: 10, min: true }); ctx.restore();
    } else {
      ctx.translate(W / 2, H * 0.42); ctx.scale(k, k);
      text(G.o.mode === 'nuki' ? (win ? (G.o.endSub || '次の相手へ!') : 'ここまで!') : '勝負あり!', 0, -52, 22, '#fff', { lw: 6 });
      text(win ? (G.o.endText || '勝ち!') : '負け…', 0, 0, G.o.endText && win ? 54 : 64, win ? '#ffd24a' : '#c8d4e8', { lw: 12, min: true });
    }
    ctx.restore();
  }

  /* 必殺のカットイン: 「必殺!!」の字の高さに ななめの帯が入り、打つ人の きりっとした顔が 横からすべりこむ */
  function cutIn(c, s, k) {
    var m = G.m, rot = (m.twoP && c.side === 'B') ? PI : 0, cy = m.twoP ? (c.side === 'A' ? H * 0.63 : H * 0.37) : H * 0.285;
    var kin = clamp(k / 0.16, 0, 1), kout = clamp((1 - k) / 0.14, 0, 1), o = 1 - (1 - kin) * (1 - kin), hh = 46 * o * kout, r = Math.min(38, W * 0.1), fx = -W / 2 + Math.max(r * 1.2 + 12, W * 0.16), g, i, sx;
    if (hh < 1) return;
    ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(rot); ctx.globalAlpha = kout;
    g = ctx.createLinearGradient(0, -hh, 0, hh); g.addColorStop(0, 'rgba(120,14,30,.92)'); g.addColorStop(0.5, 'rgba(60,6,24,.9)'); g.addColorStop(1, 'rgba(120,14,30,.92)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-W, -hh + 7); ctx.lineTo(W, -hh - 7); ctx.lineTo(W, hh - 7); ctx.lineTo(-W, hh + 7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-W, -hh + 7); ctx.lineTo(W, -hh - 7); ctx.moveTo(-W, hh + 7); ctx.lineTo(W, hh - 7); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.moveTo(-W, -hh + 7); ctx.lineTo(W, -hh - 7); ctx.lineTo(W, hh - 7); ctx.lineTo(-W, hh + 7); ctx.closePath(); ctx.clip();
    ctx.strokeStyle = 'rgba(255,220,140,.35)'; ctx.lineWidth = 2;   // 横に流れる線
    for (i = 0; i < 9; i++) { sx = ((i * 97 + G.t * 900) % (W + 160)) - W / 2 - 80; ctx.beginPath(); ctx.moveTo(sx, -hh + 8 + (i * 37) % Math.max(1, hh * 2 - 14)); ctx.lineTo(sx + 60 + (i % 3) * 30, -hh + 8 + (i * 37) % Math.max(1, hh * 2 - 14)); ctx.stroke(); }
    ctx.translate(fx - (1 - o) * W * 0.5, 2);
    ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 1.17, 0, TAU); ctx.clip(); ctx.translate(0, r * 0.1); A.face(ctx, r * 0.94, s.look.face, 'kiri', { sumi: s.sumi, scribble: s.look.scribble, t: G.t }); ctx.restore();
    ctx.fillStyle = '#fff'; sx = r * (0.3 + 0.12 * Math.sin(G.t * 20));   // きらっ
    ctx.beginPath(); ctx.moveTo(r * 1.0, -r * 0.95 - sx); ctx.quadraticCurveTo(r * 1.0, -r * 0.95, r * 1.0 + sx, -r * 0.95); ctx.quadraticCurveTo(r * 1.0, -r * 0.95, r * 1.0, -r * 0.95 + sx); ctx.quadraticCurveTo(r * 1.0, -r * 0.95, r * 1.0 - sx, -r * 0.95); ctx.quadraticCurveTo(r * 1.0, -r * 0.95, r * 1.0, -r * 0.95 - sx); ctx.fill();
    ctx.restore(); ctx.restore();
  }

  function cineScene() {   // 必殺: 画面全体に 色と集中線
    var c = G.cine, m = G.m, s = m.S[c.side], p = P(s.x, sideD(c.side), 0.4), k = c.t / c.max, i, a, g, e = Math.sin(k * PI), cx = p.x, cy = p.y - 30 * p.s, R = Math.max(W, H) * 1.2, r0;
    ctx.save();
    ctx.fillStyle = 'rgba(30,6,40,' + (0.62 * e) + ')'; ctx.fillRect(-20, -20, W + 40, H + 40);
    g = ctx.createRadialGradient(cx, cy, 20, cx, cy, R * 0.7); g.addColorStop(0, 'rgba(255,220,90,' + (0.75 * e) + ')'); g.addColorStop(0.35, 'rgba(255,120,40,' + (0.45 * e) + ')'); g.addColorStop(1, 'rgba(160,30,90,' + (0.2 * e) + ')');
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.translate(cx, cy); ctx.globalAlpha = e;
    for (i = 0; i < 34; i++) {   // 集中線(外から キャラへ)
      a = i / 34 * TAU + Math.sin(i * 7.3) * 0.06 + G.t * 0.25; r0 = 78 + 46 * Math.abs(Math.sin(i * 3.7 + G.t * 9));
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,.9)' : i % 3 === 1 ? 'rgba(255,210,74,.85)' : 'rgba(40,10,30,.7)';
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a - 0.035) * R, Math.sin(a - 0.035) * R); ctx.lineTo(Math.cos(a + 0.035) * R, Math.sin(a + 0.035) * R); ctx.fill();
    }
    ctx.restore();
    cutIn(c, s, k);
    if (Math.random() < 0.9) part(p.x + (Math.random() - 0.5) * 50, p.y - 20, 2, { v: 150, life: 0.5, cols: ['#ffd24a', '#ff8a3c', '#fff3b0'], r: 5, a: -PI / 2, spread: 1.4 });
  }

  /* ── ふたり対戦の お正月かざり(上の人から見ても 同じに見えるよう、まん中を軸に 点対称) ── */
  function ume(x, y, r, col) {
    var i, a; ctx.save(); ctx.translate(x, y); ctx.fillStyle = col;
    for (i = 0; i < 5; i++) { a = i * TAU / 5 - PI / 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.46, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, TAU); ctx.fill(); ctx.restore();
  }
  function kadomatsu(x, y, k) {   // 足もとが (x, y)
    var i, h = [46, 60, 38], bx = [-9, 0, 9], a;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.strokeStyle = '#2f7a3a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (i = 0; i < 14; i++) { a = -PI / 2 + (i - 6.5) * 0.2; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(Math.cos(a) * 30, -16 + Math.sin(a) * 26); ctx.stroke(); }
    for (i = 0; i < 3; i++) { ctx.fillStyle = '#5aa84a'; ctx.beginPath(); ctx.moveTo(bx[i] - 5, -8); ctx.lineTo(bx[i] - 5, -h[i] + 9); ctx.lineTo(bx[i] + 5, -h[i]); ctx.lineTo(bx[i] + 5, -8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e6f2b8'; ctx.beginPath(); ctx.ellipse(bx[i], -h[i] + 4.5, 5, 2.6, -0.73, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(20,60,20,.35)'; ctx.fillRect(bx[i] - 5, -h[i] * 0.55, 10, 1.6); }
    ctx.fillStyle = '#d8b878'; rrect(-17, -20, 34, 20, 4); ctx.fill(); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = '#8a6a3a'; ctx.beginPath(); ctx.moveTo(-17, -13); ctx.lineTo(17, -13); ctx.moveTo(-17, -7); ctx.lineTo(17, -7); ctx.stroke();
    ume(-12, -22, 5.5, '#e23b3b'); ume(12, -22, 5.5, '#ffffff');
    ctx.restore();
  }
  function decor2P() {
    var x, y, i, n, half;
    // 左右: 紅白の幕
    for (i = 0; i < 2; i++) {
      x = i ? W - 13 : 0; n = 0;
      for (y = -6; y < H; y += 24) { ctx.fillStyle = (n++ % 2) ? '#fffaf0' : '#d8322a'; ctx.fillRect(x, y, 13, 24); }
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(i ? W - 16 : 13, 0, 3, H); ctx.fillStyle = '#e8b83a'; ctx.fillRect(i ? W - 14.5 : 12, 0, 2.5, H);
    }
    // まん中: 金のひも(ねじり)+ うめの花
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(15, H / 2 + 2, W - 30, 4);
    for (x = 18, n = 0; x < W - 14; x += 8, n++) { ctx.save(); ctx.translate(x, H / 2); ctx.rotate(0.6); ctx.fillStyle = n % 2 ? '#ffe9a0' : '#e0a82a'; ctx.beginPath(); ctx.ellipse(0, 0, 6.4, 3.6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(120,80,10,.5)'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.restore(); }
    ume(W / 2, H / 2, 15, '#e23b3b'); ume(W / 2 - 30, H / 2, 10, '#ffffff'); ume(W / 2 + 30, H / 2, 10, '#ffffff'); ume(W / 2 - 52, H / 2, 6.5, '#ff9ab0'); ume(W / 2 + 52, H / 2, 6.5, '#ff9ab0');
    // 手前の人から見て: 左に門松、右にしめ縄の紙垂(しで)。上の人の分は 180度回して同じものを描く
    for (half = 0; half < 2; half++) {
      ctx.save(); if (half) { ctx.translate(W, H); ctx.rotate(PI); }
      kadomatsu(36, H / 2 + 76, 0.9);
      ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = 'rgba(90,60,40,.55)'; ctx.lineWidth = 1;
      for (i = 0; i < 2; i++) { x = W * (0.2 + i * 0.5); ctx.beginPath(); ctx.moveTo(x - 5, H / 2 + 5); ctx.lineTo(x + 5, H / 2 + 5); ctx.lineTo(x + 5, H / 2 + 15); ctx.lineTo(x + 11, H / 2 + 15); ctx.lineTo(x + 11, H / 2 + 26); ctx.lineTo(x + 17, H / 2 + 26); ctx.lineTo(x + 17, H / 2 + 38); ctx.lineTo(x + 6, H / 2 + 38); ctx.lineTo(x + 6, H / 2 + 27); ctx.lineTo(x, H / 2 + 27); ctx.lineTo(x, H / 2 + 16); ctx.lineTo(x - 5, H / 2 + 16); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ume(W - 30, H / 2 + 54, 9, '#ff9ab0'); ume(W - 44, H / 2 + 70, 6, '#ffffff'); ume(30, H - 78, 7, '#ffffff'); ume(W - 28, H - 84, 8, '#e23b3b');
      ctx.restore();
    }
  }

  function draw() {
    var m = G.m, o = G.o, sx = 0, sy = 0, i, p, q, pA, pB, dark, z = 1, zc, bx, dy0, dy1, dk, ln;
    ctx.setTransform(K * dpr, 0, 0, K * dpr, 0, 0);
    if (!m) { if (G.idleBg) { drawBg(G.idleBg, false, G.t); ctx.fillStyle = 'rgba(40,10,10,.25)'; ctx.fillRect(0, 0, W, H); } else { ctx.fillStyle = '#b3122a'; ctx.fillRect(0, 0, W, H); } return; }
    if (G.shake > 0 && G.set.shake && !G.demo) { sx = (Math.random() - 0.5) * 9 * Math.min(1, G.shake / 0.1); sy = (Math.random() - 0.5) * 9 * Math.min(1, G.shake / 0.1); }
    dark = false; try { dark = window.BG.tone(o.bg).dark; } catch (e) {}
    ctx.save(); ctx.translate(sx, sy);
    if (G.cine) { zc = P(m.S[G.cine.side].x, sideD(G.cine.side), 0.4); z = 1 + 0.16 * Math.sin(G.cine.t / G.cine.max * PI); ctx.translate(zc.x, zc.y); ctx.scale(z, z); ctx.translate(-zc.x, -zc.y); }
    drawBg(o.bg, m.twoP, G.t);
    if (m.twoP) decor2P();
    zones();
    // 題名のうしろの見本試合: 題字とメニューの間の 空きにだけ、小さく出す(空きがせまい画面では 人は出さない)
    if (G.demo) { bx = G.demoBox; if (!bx || bx.y1 - bx.y0 < 100) { ctx.restore(); ctx.fillStyle = 'rgba(40,8,10,.2)'; ctx.fillRect(0, 0, W, H); return; }
      dy0 = H * 0.485 - 150; dy1 = H * 0.8 + 16; dk = Math.min(0.8, (bx.y1 - bx.y0) / (dy1 - dy0));
      ctx.beginPath(); ctx.rect(0, bx.y0, W, bx.y1 - bx.y0); ctx.clip(); ctx.translate(W / 2, (bx.y0 + bx.y1) / 2); ctx.scale(dk, dk); ctx.translate(-W / 2, -(dy0 + dy1) / 2); }
    pB = drawChar('B', dark); pA = drawChar('A', dark); lockMark('A'); if (m.twoP) lockMark('B');
    drawShuttle(dark);
    // 打った瞬間の輪
    for (i = 0; i < G.rings.length; i++) { p = G.rings[i]; q = easeOut(p.t / p.max); ctx.globalAlpha = 1 - p.t / p.max; ctx.strokeStyle = p.col; ctx.lineWidth = p.lw * (1 - q * 0.6); ctx.beginPath(); ctx.arc(p.x, p.y, lerp(p.r0, p.r1, q), 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (G.cine) cineScene();
    // 粒
    for (i = 0; i < G.parts.length; i++) {
      p = G.parts[i]; q = 1 - p.life / p.max; ctx.globalAlpha = Math.min(1, q * 1.6); ctx.fillStyle = p.col;
      if (p.k === 'star') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 8); ctx.fillRect(-p.r, -p.r * 0.3, p.r * 2, p.r * 0.6); ctx.fillRect(-p.r * 0.3, -p.r, p.r * 0.6, p.r * 2); ctx.restore(); }
      else if (p.k === 'paper') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 5 + i); ctx.fillRect(-p.r, -p.r * 0.5 * Math.cos(p.life * 9 + i), p.r * 2, p.r * Math.cos(p.life * 9 + i)); ctx.restore(); }
      else if (p.k === 'line') { ctx.fillRect(p.x, p.y, p.r, 1.6); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + q * 0.5), 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    telegraph(pB);
    ctx.restore();
    if (G.demo) { ctx.fillStyle = 'rgba(40,8,10,.2)'; ctx.fillRect(0, 0, W, H); return; }
    if (G.flash) { ctx.globalAlpha = G.flash.a * (1 - G.flash.t / G.flash.max); ctx.fillStyle = G.flash.col; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    hud();
    // 判定の文字
    for (i = 0; i < G.pops.length; i++) { p = G.pops[i]; if (p.t < 0) continue; q = p.t / p.max; ctx.save(); ctx.translate(p.x, p.y); if (p.rot) ctx.rotate(p.rot); ctx.translate(0, -22 * easeOut(q)); ctx.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1; var sc = backOut(Math.min(1, p.t / 0.14)); ctx.scale(sc, sc); text(p.text, 0, 0, p.size, p.col, { edge: p.edge }); ctx.restore(); }
    // サーブの合図
    if (m.phase === 'serve' && m.S[m.server].human && !m.S[m.server].bot && m.serveT > 0.3 && !G.banner) {
      ctx.save(); if (m.twoP && m.server === 'B') { ctx.translate(W, H); ctx.rotate(PI); }
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(G.t * 6); text('タップで サーブ!', W / 2, H * (m.twoP ? 0.56 : 0.555), 22, '#fff', { lw: 6 }); ctx.restore();
    }
    if (m.phase === 'point') pointScene();
    if (m.phase === 'end') endScene();
    if (G.banner) { p = G.banner; q = backOut(clamp(p.t / 0.25, 0, 1));
      (m.twoP ? [[0.73, 0, 0.72], [0.27, PI, 0.72]] : [[0.5, 0, 1]]).forEach(function (v) {
        ctx.save(); ctx.globalAlpha = clamp((p.max - p.t) / 0.2, 0, 1); ctx.translate(W / 2, H * v[0]); ctx.rotate(v[1]); ctx.scale(v[2], v[2]);
        ctx.fillStyle = 'rgba(28,10,10,.78)'; ctx.fillRect(-W, -44, W * 2, p.sub ? 96 : 80); ctx.fillStyle = '#c8281e'; ctx.fillRect(-W, -44, W * 2, 4); ctx.fillRect(-W, (p.sub ? 52 : 36) - 4, W * 2, 4);
        ctx.scale(q, q); text(p.text, 0, -4, 40, p.col, { lw: 8, min: true }); if (p.sub) text(p.sub, 0, 32, m.twoP ? 21 : 15, '#fff', { lw: 3 }); ctx.restore();
      });
    }
    if (G.tip && m.phase !== 'point' && m.phase !== 'end' && !G.cine) { p = G.tip; ln = p.text.split('\n'); ctx.save(); ctx.globalAlpha = clamp(p.t / 0.2, 0, 1) * clamp((p.max - p.t) / 0.3, 0, 1); ctx.font = '800 15px ' + FONT;
      q = 0; for (i = 0; i < ln.length; i++) q = Math.max(q, ctx.measureText(ln[i]).width); q = Math.min(W - 12, q + 28);
      ctx.fillStyle = 'rgba(255,248,234,.96)'; rrect(W / 2 - q / 2, 116 + safeT - 11 - ln.length * 10, q, ln.length * 20 + 14, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c8281e'; ctx.stroke();
      ctx.fillStyle = '#3a1a14'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (i = 0; i < ln.length; i++) ctx.fillText(ln[i], W / 2, 116 + safeT + (i - (ln.length - 1) / 2) * 20 + 0.5, W - 24); ctx.restore(); }
  }

  /* ── 用意 ── */
  G.init = function (canvas) {
    cv = canvas; ctx = cv.getContext('2d'); resize();
    window.addEventListener('resize', resize); window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
    if (window.PointerEvent) cv.addEventListener('pointerdown', function (e) { e.preventDefault(); var r = cv.getBoundingClientRect(); G.pointer(e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    else {
      cv.addEventListener('touchstart', function (e) { e.preventDefault(); var r = cv.getBoundingClientRect(), i, t; for (i = 0; i < e.changedTouches.length; i++) { t = e.changedTouches[i]; G.pointer(t.clientX - r.left, t.clientY - r.top); } }, { passive: false });
      cv.addEventListener('mousedown', function (e) { e.preventDefault(); var r = cv.getBoundingClientRect(); G.pointer(e.clientX - r.left, e.clientY - r.top); });
    }
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('contextrestored', function () { resize(); });
    requestAnimationFrame(frame);
  };
  G.resize = resize;
  G.drawText = text;
  window.GAME = G;
})();
