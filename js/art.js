'use strict';
/* 絵を描く部品(顔・墨の落書き・キャラ・羽子板・羽根・着物の柄)。全部 Canvas で自分で描く。 */
(function () {
  var A = {}, PI = Math.PI, TAU = PI * 2;
  var INK = '#17120f';

  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, TAU); }
  function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.abs(r), 0, TAU); }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  A.rr = rr;
  function shade(hex, k) {   // 色を明るく(k>0)・暗く(k<0)
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(v) { return Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); }
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  A.shade = shade;

  /* ───────── 墨の落書き ───────── */
  function spiral(cx, cy, r, turns, dir) { var p = [], n = 26, i, a, q; for (i = 0; i <= n; i++) { q = i / n; a = q * turns * TAU; p.push(cx + Math.cos(a) * r * q * dir, cy + Math.sin(a) * r * q); } return p; }
  function ring(cx, cy, r) { var p = [], i, a; for (i = 0; i <= 22; i++) { a = -0.6 + i / 22 * (TAU + 0.5); p.push(cx + Math.cos(a) * r * (1 + 0.06 * Math.sin(i)), cy + Math.sin(a) * r * 0.95); } return p; }
  function wavy(cx, cy, r, n, amp) { var p = [], i, a; for (i = 0; i <= 44; i++) { a = i / 44 * TAU; p.push(cx + Math.cos(a) * r * (1 + amp * Math.sin(n * a)), cy + Math.sin(a) * r * (1 + amp * Math.sin(n * a))); } return p; }
  /* どれも 遠くからでも分かる 大きい絵にする(小さい点だけの絵は 使わない) */
  var MARKS = {
    megane: function () { return [ring(-0.38, 0.04, 0.3), ring(0.38, 0.04, 0.3), [-0.09, -0.02, 0, -0.07, 0.09, -0.02], [-0.67, -0.02, -0.98, -0.14], [0.67, -0.02, 0.98, -0.14]]; },
    maruL: function () { return [ring(-0.38, 0.04, 0.31)]; },
    maruR: function () { return [ring(0.38, 0.04, 0.31)]; },
    batsuL: function () { return [[-0.77, 0.26, -0.41, 0.62], [-0.41, 0.25, -0.78, 0.62]]; },
    batsuR: function () { return [[0.77, 0.26, 0.41, 0.62], [0.41, 0.25, 0.78, 0.62]]; },
    uzuL: function () { return [spiral(-0.6, 0.45, 0.27, 1.9, 1)]; },
    uzuR: function () { return [spiral(0.6, 0.45, 0.27, 1.9, -1)]; },
    hige: function () { return [[-0.03, 0.35, -0.24, 0.29, -0.46, 0.39, -0.66, 0.3, -0.75, 0.19, -0.68, 0.13, -0.61, 0.2], [0.03, 0.35, 0.24, 0.29, 0.46, 0.39, 0.66, 0.3, 0.75, 0.19, 0.68, 0.13, 0.61, 0.2]]; },
    neko: function () { return [[-0.18, 0.3, -0.86, 0.2], [-0.18, 0.36, -0.9, 0.4], [-0.18, 0.42, -0.84, 0.6], [0.18, 0.3, 0.86, 0.2], [0.18, 0.36, 0.9, 0.4], [0.18, 0.42, 0.84, 0.6], [-0.08, 0.25, 0.08, 0.25, 0, 0.34, -0.08, 0.25]]; },
    mayu: function () { return [[-0.7, -0.32, -0.36, -0.46, 0, -0.36, 0.36, -0.46, 0.7, -0.32], [-0.66, -0.25, -0.32, -0.39, 0, -0.3, 0.32, -0.39, 0.66, -0.25], [-0.6, -0.2, -0.3, -0.33, 0, -0.25, 0.3, -0.33, 0.6, -0.2]]; },
    heno: function () { return [[-0.7, -0.28, -0.44, -0.56, -0.12, -0.32], [-0.66, -0.2, -0.44, -0.46, -0.16, -0.26], [0.12, -0.32, 0.44, -0.56, 0.7, -0.28], [0.16, -0.26, 0.44, -0.46, 0.66, -0.2]]; },
    guru: function () { return [spiral(-0.4, -0.42, 0.2, 2.2, 1), spiral(0.4, -0.42, 0.2, 2.2, -1)]; },
    hoshi: function () { var p = [], i, a, r; for (i = 0; i <= 10; i++) { a = -PI / 2 + i * PI / 5; r = i % 2 ? 0.12 : 0.28; p.push(Math.cos(a) * r, -0.66 + Math.sin(a) * r); } return [p]; },
    hanamaru: function () { return [spiral(0, -0.66, 0.19, 2.3, 1), wavy(0, -0.66, 0.26, 7, 0.14)]; },
    ago: function () { return [[-0.42, 0.6, -0.32, 0.9, -0.2, 0.66, -0.08, 0.98, 0.04, 0.66, 0.16, 0.96, 0.28, 0.64, 0.42, 0.86]]; },
    yagi: function () { return [[-0.2, 0.66, 0.2, 0.66], [-0.16, 0.68, -0.08, 1.0, 0, 1.14], [0, 0.68, 0, 1.14], [0.16, 0.68, 0.08, 1.0, 0, 1.14]]; }
  };
  A.MARK_AT = { megane: [0, 0.04], maruL: [-0.38, 0.04], maruR: [0.38, 0.04], batsuL: [-0.6, 0.44], batsuR: [0.6, 0.44], uzuL: [-0.6, 0.45], uzuR: [0.6, 0.45], hige: [0, 0.3], neko: [0, 0.36], mayu: [0, -0.34], heno: [0, -0.38], guru: [0, -0.42], hoshi: [0, -0.66], hanamaru: [0, -0.66], ago: [0, 0.78], yagi: [0, 0.88] };
  function strokePoly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
  // 墨の線。うすい白のふちを付けて、どんな色の顔でも見えるようにする
  function inkStrokes(c, strokes, w) {
    var i;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = w * 1.9; for (i = 0; i < strokes.length; i++) strokePoly(c, strokes[i]);
    c.strokeStyle = INK; c.lineWidth = w; for (i = 0; i < strokes.length; i++) strokePoly(c, strokes[i]);
    c.strokeStyle = 'rgba(23,18,15,.5)'; c.lineWidth = w * 0.45;
    for (i = 0; i < strokes.length; i++) { c.save(); c.translate(w * 0.5, w * 0.35); strokePoly(c, strokes[i]); c.restore(); }
  }
  A.sumiMark = function (c, type, r, k) {   // k: 出てくる途中の大きさ(1 でふつう)
    var f = MARKS[type]; if (!f) return;
    var at = A.MARK_AT[type] || [0, 0];
    c.save(); c.scale(r, r);
    if (k && k !== 1) { c.translate(at[0], at[1]); c.scale(k, k); c.translate(-at[0], -at[1]); }
    inkStrokes(c, f(), 0.1);
    c.restore();
  };
  A.scribble = function (c, strokes, r) {   // 指で描いた落書き(顔の半径を1とした座標)
    if (!strokes || !strokes.length) return;
    c.save(); c.scale(r, r);
    var s = []; for (var i = 0; i < strokes.length; i++) { if (strokes[i].length >= 4) s.push(strokes[i]); else if (strokes[i].length >= 2) s.push([strokes[i][0], strokes[i][1], strokes[i][0] + 0.01, strokes[i][1] + 0.01]); }
    inkStrokes(c, s, 0.1);
    c.restore();
  };

  /* ───────── 顔 ───────── */
  var EYE = { blink: false, lx: 0, ly: 0 };   // まばたき・目の向き(A.face の opt で決まる)
  function eyes(c, ex, x, y, sz) {
    var i, s, ox, oy;
    for (i = -1; i <= 1; i += 2) {
      s = i * x;
      if (ex === 'ko') { c.strokeStyle = INK; c.lineWidth = 0.08; c.lineCap = 'round'; c.beginPath(); c.moveTo(s - 0.12, y - 0.12); c.lineTo(s + 0.12, y + 0.12); c.moveTo(s + 0.12, y - 0.12); c.lineTo(s - 0.12, y + 0.12); c.stroke(); }
      else if (EYE.blink && ex !== 'joy' && ex !== 'sad' && ex !== 'hit' && ex !== 'wow') { c.strokeStyle = INK; c.lineWidth = 0.07; c.lineCap = 'round'; c.beginPath(); c.moveTo(s - sz * 1.15, y + 0.01); c.quadraticCurveTo(s, y + sz * 1.0, s + sz * 1.15, y + 0.01); c.stroke(); }
      else if (ex === 'joy') { c.strokeStyle = INK; c.lineWidth = 0.08; c.lineCap = 'round'; c.beginPath(); c.moveTo(s - sz * 1.25, y + sz * 0.55); c.quadraticCurveTo(s, y - sz * 1.5, s + sz * 1.25, y + sz * 0.55); c.stroke(); }
      else if (ex === 'sad') { c.strokeStyle = INK; c.lineWidth = 0.075; c.lineCap = 'round'; c.beginPath(); c.moveTo(s - sz * 1.15, y - 0.02); c.quadraticCurveTo(s, y + sz * 1.1, s + sz * 1.15, y - 0.02); c.stroke(); c.fillStyle = '#7fd0ff'; c.beginPath(); c.moveTo(s + i * 0.07, y + 0.1); c.quadraticCurveTo(s + i * 0.07 + 0.075, y + 0.27, s + i * 0.07, y + 0.3); c.quadraticCurveTo(s + i * 0.07 - 0.075, y + 0.27, s + i * 0.07, y + 0.1); c.fill(); }
      else if (ex === 'hit') { c.strokeStyle = INK; c.lineWidth = 0.08; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(s - i * 0.14, y - 0.11); c.lineTo(s + i * 0.1, y); c.lineTo(s - i * 0.14, y + 0.11); c.stroke(); }
      else if (ex === 'wow') { c.fillStyle = '#fff'; circ(c, s, y, sz * 1.6); c.fill(); c.strokeStyle = 'rgba(23,18,15,.5)'; c.lineWidth = 0.03; c.stroke(); c.fillStyle = INK; circ(c, s, y + sz * 0.1, sz * 0.62); c.fill(); c.fillStyle = '#fff'; circ(c, s - sz * 0.2, y - sz * 0.12, sz * 0.2); c.fill(); }
      else {   // ふつうの目: たてながの黒目・下に茶色のてり・白い光を2つ
        ox = s + EYE.lx * 0.05; oy = y + EYE.ly * 0.045;
        c.fillStyle = INK; ell(c, ox, oy, sz * 1.06, sz * 1.4); c.fill();
        c.fillStyle = 'rgba(176,104,56,.6)'; ell(c, ox, oy + sz * 0.62, sz * 0.66, sz * 0.56); c.fill();
        c.fillStyle = '#fff'; circ(c, ox - sz * 0.34, oy - sz * 0.56, sz * 0.4); c.fill(); circ(c, ox + sz * 0.4, oy + sz * 0.42, sz * 0.17); c.fill();
      }
    }
  }
  function lashes(c, ex, x, y, sz) {   // まつげ(女の子・お母さん)。目をあけている時だけ
    if ((ex !== 'n' && ex !== 'kiri') || EYE.blink) return;
    c.strokeStyle = INK; c.lineWidth = 0.045; c.lineCap = 'round';
    for (var i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(i * (x + sz * 0.85) + EYE.lx * 0.05, y - sz * 0.95); c.lineTo(i * (x + sz * 1.55) + EYE.lx * 0.05, y - sz * 1.45); c.stroke(); }
  }
  function mouth(c, ex, y) {
    c.lineCap = 'round';
    if (ex === 'ko') { c.strokeStyle = INK; c.lineWidth = 0.065; c.beginPath(); c.moveTo(-0.2, y + 0.02); c.lineTo(-0.1, y - 0.05); c.lineTo(0, y + 0.04); c.lineTo(0.1, y - 0.05); c.lineTo(0.2, y + 0.02); c.stroke(); }
    else if (ex === 'joy') { c.fillStyle = '#b8323a'; c.beginPath(); c.moveTo(-0.22, y - 0.05); c.quadraticCurveTo(0, y + 0.34, 0.22, y - 0.05); c.quadraticCurveTo(0, y + 0.01, -0.22, y - 0.05); c.fill(); c.fillStyle = '#ff9aa6'; ell(c, 0, y + 0.1, 0.09, 0.05); c.fill(); }
    else if (ex === 'sad') { c.strokeStyle = INK; c.lineWidth = 0.065; c.beginPath(); c.moveTo(-0.15, y + 0.07); c.quadraticCurveTo(-0.075, y - 0.06, 0, y + 0.03); c.quadraticCurveTo(0.075, y - 0.06, 0.15, y + 0.07); c.stroke(); }
    else if (ex === 'hit') { c.fillStyle = '#b8323a'; ell(c, 0, y + 0.03, 0.11, 0.095); c.fill(); c.fillStyle = '#ff9aa6'; ell(c, 0, y + 0.075, 0.06, 0.035); c.fill(); }   // 「えいっ」
    else if (ex === 'wow') { c.fillStyle = '#b8323a'; ell(c, 0, y + 0.04, 0.09, 0.12); c.fill(); }
    else if (ex === 'kiri') { c.strokeStyle = INK; c.lineWidth = 0.07; c.beginPath(); c.moveTo(-0.15, y + 0.0); c.quadraticCurveTo(0.03, y + 0.13, 0.18, y - 0.07); c.stroke(); }   // にやっ
    else { c.strokeStyle = INK; c.lineWidth = 0.065; c.beginPath(); c.moveTo(-0.15, y - 0.035); c.quadraticCurveTo(0, y + 0.13, 0.15, y - 0.035); c.stroke(); }   // にこっ
  }
  function cheeks(c, col, x, y) { c.fillStyle = col || 'rgba(255,120,120,.42)'; ell(c, -x, y, 0.17, 0.115); c.fill(); ell(c, x, y, 0.17, 0.115); c.fill(); }
  function brows(c, ex, w, col, y) {   // 短くて丸い まゆ
    c.strokeStyle = col || INK; c.lineWidth = 0.05 * (w || 1); c.lineCap = 'round';
    var d = ex === 'sad' ? 0.08 : ex === 'hit' ? -0.07 : 0, i; y = y == null ? -0.3 : y;
    if (ex === 'kiri') { c.lineWidth = 0.09; for (i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(i * 0.6, y - 0.1); c.lineTo(i * 0.24, y + 0.05); c.stroke(); } return; }   // きりっとした まゆ
    for (i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(i * 0.52, y + 0.02 + d); c.quadraticCurveTo(i * 0.4, y - 0.05, i * 0.27, y - 0.01 - d); c.stroke(); }
  }
  function headPath(c) {   // 少し下ぶくれの輪郭(ほっぺが ふっくら)
    c.beginPath(); c.moveTo(0, -0.96); c.bezierCurveTo(0.6, -0.96, 0.99, -0.58, 1.0, -0.06); c.bezierCurveTo(1.03, 0.52, 0.6, 0.97, 0, 0.97);
    c.bezierCurveTo(-0.6, 0.97, -1.03, 0.52, -1.0, -0.06); c.bezierCurveTo(-0.99, -0.58, -0.6, -0.96, 0, -0.96); c.closePath();
  }
  function headBase(c, skin) {
    c.fillStyle = skin; headPath(c); c.fill();
    c.save(); headPath(c); c.clip();
    c.fillStyle = 'rgba(120,60,20,.12)'; c.beginPath(); c.ellipse(0, 0, 1.1, 1.0, 0, 0.1, PI - 0.1); c.ellipse(0, -0.17, 1.12, 0.98, 0, PI - 0.3, 0.3, true); c.fill();
    c.restore();
  }
  function ears(c, skin) { c.fillStyle = skin; ell(c, -0.98, 0.08, 0.14, 0.19); c.fill(); ell(c, 0.98, 0.08, 0.14, 0.19); c.fill(); c.fillStyle = 'rgba(230,120,90,.3)'; ell(c, -0.99, 0.09, 0.06, 0.1); c.fill(); ell(c, 0.99, 0.09, 0.06, 0.1); c.fill(); }
  function tsuya(c, x, y, w, h, rot, a) {   // 髪のつや(天使の輪)
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.fillStyle = 'rgba(255,255,255,' + (a || 0.32) + ')'; ell(c, 0, 0, w, h); c.fill(); c.restore();
  }
  function hairCap(c, col, bang, jag) {   // 頭の上をおおう髪。bang: 前髪の下のはし / jag: 前髪の束の数(0 でまっすぐ)。束は丸い
    var i, n = jag || 0, x0, x1, w;
    c.fillStyle = col; c.beginPath(); c.moveTo(-1.05, 0.05); c.bezierCurveTo(-1.15, -1.33, 1.15, -1.33, 1.05, 0.05);
    c.quadraticCurveTo(0.99, -0.14, 0.86, bang + 0.1);
    if (n) { w = 1.72 / n; for (i = 0; i < n; i++) { x0 = 0.86 - w * i; x1 = x0 - w; c.quadraticCurveTo(x0 - w * 0.42, bang + 0.3 + (i % 2 ? 0.05 : 0), x1, bang - 0.08 + (i === n - 1 ? 0.18 : 0)); } }
    else { c.quadraticCurveTo(0, bang + 0.02, -0.86, bang + 0.1); }
    c.quadraticCurveTo(-0.99, -0.14, -1.05, 0.05);
    c.closePath(); c.fill();
  }
  var STYLE = {
    boy: function (c, d, ex) {
      ears(c, d.skin); headBase(c, d.skin); hairCap(c, d.hair, -0.5, 3); tsuya(c, -0.4, -0.88, 0.33, 0.085, -0.34);
      if (d.topknot) { c.fillStyle = d.hair; ell(c, 0, -1.12, 0.14, 0.26); c.fill(); c.fillStyle = '#e23b3b'; rr(c, -0.17, -0.98, 0.34, 0.09, 0.03); c.fill(); }
      brows(c, ex, d.brow, null, -0.24); eyes(c, ex, 0.4, 0.07, 0.125); cheeks(c, 'rgba(255,120,120,.46)', 0.63, 0.34); mouth(c, ex, 0.45);
    },
    girl: function (c, d, ex) {
      var i, rb = d.ribbon || '#ff5a7a';
      c.fillStyle = d.hair; ell(c, 0, -0.06, 1.17, 1.06); c.fill(); circ(c, -0.88, 0.6, 0.36); c.fill(); circ(c, 0.88, 0.6, 0.36); c.fill();   // うしろ髪: 内巻きの丸いボブ
      headBase(c, d.skin); hairCap(c, d.hair, -0.46, 0); tsuya(c, -0.36, -0.86, 0.36, 0.085, -0.3);
      c.save(); c.translate(0.62, -0.94); c.rotate(0.3);   // 丸いリボン
      c.fillStyle = rb; for (i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(i * 0.1, -0.36, i * 0.58, -0.38, i * 0.52, 0); c.bezierCurveTo(i * 0.58, 0.32, i * 0.1, 0.28, 0, 0); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.38)'; ell(c, -0.32, -0.1, 0.1, 0.05); c.fill(); ell(c, 0.3, -0.1, 0.1, 0.05); c.fill();
      c.fillStyle = shade(rb, -0.22); circ(c, 0, 0, 0.115); c.fill(); c.restore();
      brows(c, ex, 0.7, null, -0.23); eyes(c, ex, 0.4, 0.09, 0.135); lashes(c, ex, 0.4, 0.09, 0.135); cheeks(c, 'rgba(255,110,130,.52)', 0.63, 0.36); mouth(c, ex, 0.46);
    },
    dad: function (c, d, ex) {
      ears(c, d.skin); headBase(c, d.skin);
      c.fillStyle = d.hair; c.beginPath(); c.moveTo(-1.03, -0.1); c.bezierCurveTo(-1.1, -1.25, 1.1, -1.25, 1.03, -0.1); c.lineTo(0.88, -0.42); c.quadraticCurveTo(0.3, -0.74, -0.4, -0.6); c.quadraticCurveTo(-0.7, -0.56, -0.88, -0.36); c.closePath(); c.fill(); tsuya(c, -0.3, -0.92, 0.3, 0.07, -0.26, 0.24);
      brows(c, ex, d.brow || 1.5, null, -0.31); eyes(c, ex, 0.37, 0, 0.095); cheeks(c, 'rgba(255,120,100,.34)', 0.62, 0.32); mouth(c, ex, 0.46);
      if (!d.hachimaki && !d.eyepatch) { c.strokeStyle = '#3a2a22'; c.lineWidth = 0.05; c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, -0.62, -0.18, 0.5, 0.37, 0.14); c.fill(); c.stroke(); rr(c, 0.12, -0.18, 0.5, 0.37, 0.14); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-0.12, -0.04); c.quadraticCurveTo(0, -0.09, 0.12, -0.04); c.stroke(); }
    },
    mom: function (c, d, ex) {
      c.fillStyle = d.hair; circ(c, 0, -1.02, 0.4); c.fill();
      ears(c, d.skin); headBase(c, d.skin);
      c.fillStyle = d.hair; c.beginPath(); c.moveTo(-1.04, 0.1); c.bezierCurveTo(-1.12, -1.25, 1.12, -1.25, 1.04, 0.1); c.lineTo(0.9, -0.2); c.quadraticCurveTo(0.5, -0.62, 0, -0.66); c.quadraticCurveTo(-0.5, -0.62, -0.9, -0.2); c.closePath(); c.fill(); tsuya(c, -0.36, -0.88, 0.32, 0.075, -0.3, 0.26);
      c.strokeStyle = d.kanzashi || '#e23b3b'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(0.28, -1.2); c.lineTo(0.7, -0.86); c.stroke(); c.fillStyle = d.kanzashi || '#e23b3b'; circ(c, 0.27, -1.21, 0.1); c.fill();
      brows(c, ex, 0.7, null, -0.27); eyes(c, ex, 0.38, 0.04, 0.11); lashes(c, ex, 0.38, 0.04, 0.11);
      cheeks(c, 'rgba(255,110,130,.48)', 0.62, 0.33); mouth(c, ex, 0.45);
      if (ex === 'n' || ex === 'sad') { c.fillStyle = '#e0505a'; ell(c, 0, 0.475, 0.075, 0.035); c.fill(); }
    },
    jii: function (c, d, ex) {
      c.fillStyle = d.hair; circ(c, -0.95, -0.2, 0.26); c.fill(); circ(c, 0.95, -0.2, 0.26); c.fill(); circ(c, -1.0, 0.08, 0.2); c.fill(); circ(c, 1.0, 0.08, 0.2); c.fill();
      ears(c, d.skin); headBase(c, d.skin);
      c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, -0.2, -0.7, 0.3, 0.12); c.fill();
      c.strokeStyle = 'rgba(140,90,50,.45)'; c.lineWidth = 0.03; c.beginPath(); c.moveTo(-0.3, -0.58); c.quadraticCurveTo(0, -0.63, 0.3, -0.58); c.stroke();
      c.strokeStyle = d.hair; c.lineWidth = 0.13; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.56, -0.28); c.lineTo(-0.2, -0.33); c.moveTo(0.56, -0.28); c.lineTo(0.2, -0.33); c.stroke();
      eyes(c, ex === 'n' ? 'joy' : ex, 0.37, 0.0, 0.1); cheeks(c, 'rgba(255,130,100,.4)', 0.62, 0.32); mouth(c, ex, 0.46);
      if (d.glasses) { c.strokeStyle = '#4a3a2a'; c.lineWidth = 0.05; circ(c, -0.37, 0, 0.25); c.stroke(); circ(c, 0.37, 0, 0.25); c.stroke(); c.beginPath(); c.moveTo(-0.12, -0.03); c.lineTo(0.12, -0.03); c.stroke(); }
    },
    baa: function (c, d, ex) {
      c.fillStyle = d.hair; circ(c, 0, -1.0, 0.34); c.fill();
      ears(c, d.skin); headBase(c, d.skin);
      c.fillStyle = d.hair; c.beginPath(); c.moveTo(-1.04, 0); c.bezierCurveTo(-1.12, -1.25, 1.12, -1.25, 1.04, 0); c.lineTo(0.9, -0.3); c.quadraticCurveTo(0, -0.8, -0.9, -0.3); c.closePath(); c.fill();
      tsuya(c, -0.34, -0.9, 0.3, 0.07, -0.28, 0.5);
      if (ex === 'kiri') brows(c, ex, 1, '#a8a29a', -0.34);
      eyes(c, ex === 'n' ? 'joy' : ex, 0.37, 0.02, 0.1);
      c.strokeStyle = '#b0703a'; c.lineWidth = 0.045; c.fillStyle = 'rgba(255,255,255,.16)'; circ(c, -0.37, 0.02, 0.25); c.fill(); c.stroke(); circ(c, 0.37, 0.02, 0.25); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-0.12, 0); c.lineTo(0.12, 0); c.stroke();
      cheeks(c, 'rgba(255,120,130,.52)', 0.64, 0.36); mouth(c, ex, 0.47);
    },
    baby: function (c, d, ex) {
      ears(c, d.skin); headBase(c, d.skin);
      c.strokeStyle = d.hair; c.lineWidth = 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -0.93); c.bezierCurveTo(-0.1, -1.4, 0.4, -1.4, 0.26, -1.08); c.stroke();
      c.beginPath(); c.moveTo(-0.2, -0.9); c.quadraticCurveTo(-0.3, -1.1, -0.16, -1.14); c.stroke();
      if (ex === 'kiri') brows(c, ex, 1, d.hair, -0.14); eyes(c, ex, 0.4, 0.14, 0.135); cheeks(c, 'rgba(255,110,120,.55)', 0.64, 0.43); mouth(c, ex, 0.52);
    },
    sheep: function (c, d, ex) {
      var i, a;
      c.fillStyle = '#ffc7c7'; c.save(); c.rotate(-0.35); ell(c, -1.12, -0.42, 0.3, 0.15); c.fill(); c.restore(); c.save(); c.rotate(0.35); ell(c, 1.12, -0.42, 0.3, 0.15); c.fill(); c.restore();
      c.fillStyle = d.hair; for (i = 0; i < 11; i++) { a = PI + (i / 10) * PI; circ(c, Math.cos(a) * 0.92, Math.sin(a) * 0.86 - 0.08, 0.34); c.fill(); }
      c.fillStyle = d.skin; ell(c, 0, 0.08, 0.86, 0.84); c.fill();
      c.fillStyle = d.hair; for (i = 0; i < 5; i++) { circ(c, -0.5 + i * 0.25, -0.62 - (i % 2) * 0.06, 0.24); c.fill(); }
      c.strokeStyle = '#d9a05a'; c.lineWidth = 0.13; c.lineCap = 'round';
      c.beginPath(); c.arc(-0.92, -0.5, 0.22, PI * 0.2, PI * 1.6); c.stroke(); c.beginPath(); c.arc(0.92, -0.5, 0.22, PI * 1.4, PI * 2.8); c.stroke();
      if (ex === 'kiri') brows(c, ex, 1, '#b98a4a', -0.2); eyes(c, ex, 0.36, 0.05, 0.12); cheeks(c, 'rgba(255,130,140,.52)', 0.58, 0.34);
      c.fillStyle = '#e08a8a'; c.beginPath(); c.moveTo(-0.09, 0.26); c.lineTo(0.09, 0.26); c.lineTo(0, 0.36); c.closePath(); c.fill();
      mouth(c, ex, 0.5);
    },
    ninja: function (c, d, ex) {
      c.fillStyle = d.hair; ell(c, 0, 0, 1.05, 1.0); c.fill();
      c.fillStyle = d.skin; c.save(); ell(c, 0, 0, 1, 0.96); c.clip(); c.fillRect(-1, -0.36, 2, 0.62); c.restore();
      c.fillStyle = shade(d.hair, 0.22); c.save(); ell(c, 0, 0, 1, 0.96); c.clip(); c.fillRect(-1, 0.26, 2, 1); c.restore();
      c.fillStyle = d.hair; c.beginPath(); c.moveTo(0.8, -0.7); c.lineTo(1.4, -0.9); c.lineTo(1.25, -0.5); c.closePath(); c.fill();
      brows(c, ex === 'n' ? 'hit' : ex, 1.5); eyes(c, ex, 0.36, 0, 0.1);
    },
    shishi: function (c, d, ex) {
      var i, a;
      c.fillStyle = '#fff6e6'; for (i = 0; i < 14; i++) { a = i / 14 * TAU; circ(c, Math.cos(a) * 1.0, Math.sin(a) * 0.98, 0.26); c.fill(); }
      c.fillStyle = '#d8281e'; ell(c, 0, 0, 0.98, 0.94); c.fill();
      c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(0, 0, 0.98, 0.94, 0, 0.2, PI - 0.2); c.fill();
      c.fillStyle = '#ffd24a'; circ(c, -0.4, -0.2, 0.27); c.fill(); circ(c, 0.4, -0.2, 0.27); c.fill();
      if (ex === 'ko') { c.strokeStyle = INK; c.lineWidth = 0.09; c.lineCap = 'round'; for (i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(i * 0.4 - 0.13, -0.31); c.lineTo(i * 0.4 + 0.13, -0.07); c.moveTo(i * 0.4 + 0.13, -0.31); c.lineTo(i * 0.4 - 0.13, -0.07); c.stroke(); } }
      else { c.fillStyle = INK; circ(c, -0.4, -0.18, ex === 'sad' ? 0.07 : ex === 'wow' ? 0.17 : 0.13); c.fill(); circ(c, 0.4, -0.18, ex === 'sad' ? 0.07 : ex === 'wow' ? 0.17 : 0.13); c.fill(); }
      c.strokeStyle = INK; c.lineWidth = 0.14; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.75, -0.6); c.lineTo(-0.14, -0.4); c.moveTo(0.75, -0.6); c.lineTo(0.14, -0.4); c.stroke();
      c.fillStyle = '#ffd24a'; ell(c, 0, 0.08, 0.16, 0.11); c.fill();
      var op = ex === 'joy' ? 0.3 : ex === 'hit' ? 0.36 : 0.2;
      c.fillStyle = '#5a0e0a'; rr(c, -0.62, 0.3, 1.24, op + 0.16, 0.12); c.fill();
      c.fillStyle = '#fff'; for (i = 0; i < 6; i++) { rr(c, -0.57 + i * 0.195, 0.31, 0.16, 0.13, 0.03); c.fill(); rr(c, -0.57 + i * 0.195, 0.33 + op, 0.16, 0.12, 0.03); c.fill(); }
      c.fillStyle = '#ffd24a'; circ(c, 0, -0.72, 0.1); c.fill();
    },
    yukidaruma: function (c, d, ex) {
      c.fillStyle = '#ffffff'; ell(c, 0, 0, 1, 0.96); c.fill();
      c.fillStyle = 'rgba(120,170,230,.28)'; c.beginPath(); c.ellipse(0, 0, 1, 0.96, 0, 0.1, PI - 0.1); c.ellipse(0, -0.22, 1.04, 0.96, 0, PI - 0.3, 0.3, true); c.fill();
      c.fillStyle = '#3a6ab0'; c.beginPath(); c.moveTo(-0.6, -0.72); c.lineTo(-0.46, -1.32); c.lineTo(0.46, -1.32); c.lineTo(0.6, -0.72); c.closePath(); c.fill(); c.fillStyle = '#2a4f8a'; rr(c, -0.7, -0.8, 1.4, 0.14, 0.05); c.fill();
      if (ex === 'joy' || ex === 'sad' || ex === 'hit') eyes(c, ex, 0.36, -0.1, 0.11); else { c.fillStyle = INK; circ(c, -0.36, -0.1, 0.11); c.fill(); circ(c, 0.36, -0.1, 0.11); c.fill(); }
      c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(-0.02, 0.02); c.lineTo(0.42, 0.14); c.lineTo(-0.02, 0.22); c.closePath(); c.fill();
      cheeks(c, 'rgba(255,120,130,.45)', 0.6, 0.26);
      c.fillStyle = INK; for (var i = -2; i <= 2; i++) { circ(c, i * 0.14, 0.5 + (ex === 'sad' ? Math.abs(i) * 0.05 : -Math.abs(i) * 0.05), 0.05); c.fill(); }
    },
    hinode: function (c, d, ex, t) {
      var i, a, g;
      c.save(); c.rotate((t || 0) * 0.25);
      for (i = 0; i < 12; i++) { a = i / 12 * TAU; c.fillStyle = i % 2 ? '#ffb030' : '#ff5a3a'; c.beginPath(); c.moveTo(Math.cos(a - 0.17) * 0.95, Math.sin(a - 0.17) * 0.95); c.lineTo(Math.cos(a) * (i % 2 ? 1.36 : 1.5), Math.sin(a) * (i % 2 ? 1.36 : 1.5)); c.lineTo(Math.cos(a + 0.17) * 0.95, Math.sin(a + 0.17) * 0.95); c.closePath(); c.fill(); }
      c.restore();
      g = c.createRadialGradient(-0.3, -0.35, 0.1, 0, 0, 1); g.addColorStop(0, '#fff3a8'); g.addColorStop(1, '#ffb42a');
      c.fillStyle = g; circ(c, 0, 0, 0.98); c.fill();
      c.strokeStyle = '#8a3a10'; c.lineWidth = 0.075; c.lineCap = 'round';
      if (ex === 'sad') { eyes(c, 'sad', 0.36, -0.04, 0.1); } else if (ex === 'hit' || ex === 'wow' || ex === 'ko') { eyes(c, ex, 0.36, -0.04, 0.1); }
      else { c.beginPath(); c.arc(-0.36, -0.08, 0.15, PI * 0.1, PI * 0.9); c.stroke(); c.beginPath(); c.arc(0.36, -0.08, 0.15, PI * 0.1, PI * 0.9); c.stroke(); }
      c.strokeStyle = '#8a3a10'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.55, -0.34); c.quadraticCurveTo(-0.36, -0.46, -0.18, -0.34); c.moveTo(0.55, -0.34); c.quadraticCurveTo(0.36, -0.46, 0.18, -0.34); c.stroke();
      cheeks(c, 'rgba(255,80,60,.5)', 0.6, 0.28); mouth(c, ex === 'n' ? 'n' : ex, 0.44);
      c.fillStyle = '#e23b3b'; circ(c, 0, -0.62, 0.09); c.fill();
    },
    fuku: function (c, d, ex) {
      var skin = '#ffe2c6';
      c.fillStyle = skin; ell(c, -1.0, 0.2, 0.22, 0.38); c.fill(); ell(c, 1.0, 0.2, 0.22, 0.38); c.fill();
      c.fillStyle = 'rgba(255,120,120,.35)'; ell(c, -1.0, 0.38, 0.1, 0.14); c.fill(); ell(c, 1.0, 0.38, 0.1, 0.14); c.fill();
      headBase(c, skin);
      c.fillStyle = '#23202c'; c.beginPath(); c.moveTo(-0.72, -0.62); c.quadraticCurveTo(-0.6, -1.5, 0.1, -1.42); c.quadraticCurveTo(0.6, -1.36, 0.72, -0.62); c.quadraticCurveTo(0, -0.86, -0.72, -0.62); c.fill();
      c.fillStyle = '#ffd24a'; rr(c, -0.74, -0.74, 1.48, 0.13, 0.05); c.fill();
      eyes(c, ex === 'n' ? 'joy' : ex, 0.38, -0.06, 0.11); cheeks(c, 'rgba(255,100,110,.55)', 0.58, 0.28); mouth(c, ex === 'n' ? 'joy' : ex, 0.4);
    }
  };
  /* 顔を描く。中心が原点・半径 r。opt: { sumi:[種類…], popI: 出てくる途中の墨の番号, popK: その大きさ, scribble:[線…], t } */
  A.face = function (c, r, def, ex, opt) {
    opt = opt || {};
    var f = STYLE[def.style] || STYLE.boy, i;
    c.save(); c.scale(r, r);
    c.lineJoin = 'round';
    EYE.blink = !!opt.blink; EYE.lx = opt.lx || 0; EYE.ly = opt.ly || 0;
    f(c, def, ex || 'n', opt.t || 0);
    EYE.blink = false; EYE.lx = EYE.ly = 0;
    if (def.hachimaki) {
      c.fillStyle = def.hachimaki; c.save(); ell(c, 0, 0, 1.03, 0.99); c.clip(); c.fillRect(-1.1, -0.62, 2.2, 0.2); c.restore();
      c.beginPath(); c.moveTo(0.92, -0.52); c.lineTo(1.3, -0.74); c.lineTo(1.24, -0.42); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0.92, -0.5); c.lineTo(1.3, -0.3); c.lineTo(1.1, -0.2); c.closePath(); c.fill();
    }
    if (def.honki) { c.strokeStyle = '#2a0a0a'; c.lineWidth = 0.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.6, -0.4); c.lineTo(-0.2, -0.24); c.moveTo(0.6, -0.4); c.lineTo(0.2, -0.24); c.stroke(); }   // 本気の番付: きりっとした まゆ
    if (def.eyepatch) { c.fillStyle = '#15151c'; ell(c, 0.36, -0.02, 0.2, 0.18); c.fill(); c.strokeStyle = '#15151c'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.9, -0.4); c.lineTo(0.36, -0.08); c.lineTo(0.98, -0.2); c.stroke(); }
    c.restore();
    if (opt.sumi) for (i = 0; i < opt.sumi.length; i++) A.sumiMark(c, opt.sumi[i], r, i === opt.popI ? opt.popK : 1);
    if (opt.scribble) A.scribble(c, opt.scribble, r);
  };

  /* ───────── 着物の柄 ───────── */
  var patCache = {};
  function patCanvas(k) {
    var cv = document.createElement('canvas'), s = 24, c, i, j;
    cv.width = cv.height = s; c = cv.getContext('2d');
    c.fillStyle = k.base; c.fillRect(0, 0, s, s); c.fillStyle = k.c; c.strokeStyle = k.c; c.lineWidth = 1.6;
    switch (k.pat) {
      case 'ichimatsu': c.fillRect(0, 0, 12, 12); c.fillRect(12, 12, 12, 12); break;
      case 'shima': c.fillRect(3, 0, 3, s); c.fillRect(15, 0, 3, s); c.globalAlpha = 0.5; c.fillRect(9, 0, 1.5, s); c.fillRect(21, 0, 1.5, s); break;
      case 'mizutama': circ(c, 6, 6, 3.2); c.fill(); circ(c, 18, 18, 3.2); c.fill(); break;
      case 'kanoko': for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) { circ(c, 4 + i * 8 + (j % 2) * 4, 4 + j * 8, 2.1); c.fill(); } c.fillStyle = k.base; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) { circ(c, 4 + i * 8 + (j % 2) * 4, 4 + j * 8, 0.8); c.fill(); } break;
      case 'yagasuri': for (i = 0; i < 2; i++) { c.beginPath(); c.moveTo(i * 12, 0); c.lineTo(i * 12 + 6, 8); c.lineTo(i * 12 + 12, 0); c.lineTo(i * 12 + 12, 6); c.lineTo(i * 12 + 6, 14); c.lineTo(i * 12, 6); c.closePath(); c.fill(); c.fillRect(i * 12 + 5.3, 12, 1.4, 12); } break;
      case 'koushi': c.globalAlpha = 0.8; c.fillRect(0, 5, s, 2); c.fillRect(0, 17, s, 2); c.fillRect(5, 0, 2, s); c.fillRect(17, 0, 2, s); break;
      case 'ume': for (i = 0; i < 2; i++) { var ux = i ? 18 : 6, uy = i ? 17 : 6; for (j = 0; j < 5; j++) { circ(c, ux + Math.cos(j / 5 * TAU - PI / 2) * 2.6, uy + Math.sin(j / 5 * TAU - PI / 2) * 2.6, 1.9); c.fill(); } c.fillStyle = '#ffd24a'; circ(c, ux, uy, 1.1); c.fill(); c.fillStyle = k.c; } break;
      case 'seigaiha': for (j = 0; j < 3; j++) for (i = -1; i < 3; i++) { var sx = i * 12 + (j % 2) * 6, sy = j * 8 + 8; c.beginPath(); c.arc(sx, sy, 5.4, PI, TAU); c.stroke(); c.beginPath(); c.arc(sx, sy, 2.8, PI, TAU); c.stroke(); } break;
      case 'asanoha': c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, 12); c.lineTo(12, 0); c.lineTo(24, 12); c.lineTo(12, 24); c.closePath(); c.moveTo(0, 12); c.lineTo(24, 12); c.moveTo(12, 0); c.lineTo(12, 24); c.moveTo(0, 0); c.lineTo(24, 24); c.moveTo(24, 0); c.lineTo(0, 24); c.stroke(); break;
      case 'kin': c.globalAlpha = 0.9; for (i = 0; i < 9; i++) { c.fillRect((i * 37) % 22, (i * 53) % 22, 2.2, 2.2); } c.globalAlpha = 0.5; circ(c, 12, 12, 4); c.fill(); break;
      default: c.globalAlpha = 0.16; c.fillRect(0, 0, s, 3);
    }
    return cv;
  }
  A.kimonoFill = function (c, k) {
    var e = patCache[k.id];
    if (!e) { e = patCache[k.id] = { cv: patCanvas(k) }; }
    try { var p = c.createPattern(e.cv, 'repeat'); if (p) return p; } catch (err) {}
    return k.base;
  };

  /* ───────── 羽子板 ─────────  持つ所(手)が原点、板は上(-y)へ。板の高さ 46・幅 30 */
  function boardPath(c) { c.beginPath(); c.moveTo(-5.5, -6); c.lineTo(-15, -42); c.quadraticCurveTo(-16, -52, -8, -52); c.lineTo(8, -52); c.quadraticCurveTo(16, -52, 15, -42); c.lineTo(5.5, -6); c.closePath(); }
  var MOTIF = {
    hinode: function (c, p) { c.fillStyle = p.c2; for (var i = 0; i < 9; i++) { var a = PI + i / 8 * PI; c.beginPath(); c.moveTo(0, -24); c.lineTo(Math.cos(a - 0.09) * 40, -24 + Math.sin(a - 0.09) * 40); c.lineTo(Math.cos(a + 0.09) * 40, -24 + Math.sin(a + 0.09) * 40); c.fill(); } c.fillStyle = p.c1; circ(c, 0, -27, 9.5); c.fill(); },
    fuji: function (c, p) { c.fillStyle = p.c1; c.beginPath(); c.moveTo(-18, -10); c.lineTo(-4, -40); c.lineTo(4, -40); c.lineTo(18, -10); c.closePath(); c.fill(); c.fillStyle = p.c2; c.beginPath(); c.moveTo(-4, -40); c.lineTo(4, -40); c.lineTo(8, -31); c.lineTo(4, -34); c.lineTo(0, -30); c.lineTo(-4, -34); c.lineTo(-8, -31); c.closePath(); c.fill(); c.fillStyle = '#e23b3b'; circ(c, 8, -45, 3); c.fill(); },
    ume: function (c, p) { function fl(x, y, s) { c.fillStyle = p.c1; for (var j = 0; j < 5; j++) { circ(c, x + Math.cos(j / 5 * TAU - PI / 2) * s, y + Math.sin(j / 5 * TAU - PI / 2) * s, s * 0.78); c.fill(); } c.fillStyle = p.c2; circ(c, x, y, s * 0.45); c.fill(); } c.strokeStyle = '#5a3a2a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-8, -8); c.quadraticCurveTo(2, -24, -3, -46); c.stroke(); fl(-4, -38, 4.6); fl(5, -26, 4); fl(-4, -17, 3.2); },
    matsu: function (c, p) { c.fillStyle = p.c2; c.fillRect(-1.5, -24, 3, 16); c.fillStyle = p.c1; for (var i = 0; i < 3; i++) { ell(c, 0, -24 - i * 8, 11 - i * 2.4, 5.4); c.fill(); } c.fillStyle = 'rgba(255,255,255,.6)'; ell(c, 0, -43, 4, 1.6); c.fill(); },
    take: function (c, p) { for (var i = -1; i <= 1; i++) { c.fillStyle = p.c1; rr(c, i * 7 - 2.4, -46 + Math.abs(i) * 5, 4.8, 38 - Math.abs(i) * 5, 2); c.fill(); c.fillStyle = p.c2; c.fillRect(i * 7 - 2.4, -34, 4.8, 1.2); c.fillRect(i * 7 - 2.4, -22, 4.8, 1.2); } },
    tsuru: function (c, p) { c.fillStyle = p.c1; c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(-14, -40, -12, -22); c.quadraticCurveTo(-6, -20, 0, -18); c.quadraticCurveTo(6, -20, 12, -22); c.quadraticCurveTo(14, -40, 0, -24); c.fill(); c.stroke(); c.strokeStyle = p.c1; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(-1, -36, 3, -44); c.stroke(); c.fillStyle = p.c2; circ(c, 3, -45, 2.2); c.fill(); c.fillStyle = INK; c.beginPath(); c.moveTo(-3, -18); c.lineTo(0, -10); c.lineTo(3, -18); c.fill(); },
    daruma: function (c, p) { c.fillStyle = p.c1; ell(c, 0, -26, 10.5, 12.5); c.fill(); c.fillStyle = '#ffe9d0'; ell(c, 0, -29, 7, 6); c.fill(); c.fillStyle = INK; circ(c, -2.8, -30, 1.5); c.fill(); circ(c, 2.8, -30, 1.5); c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(-5.5, -33.5); c.lineTo(-1, -32.6); c.moveTo(5.5, -33.5); c.lineTo(1, -32.6); c.stroke(); c.strokeStyle = p.c2; c.lineWidth = 1.4; c.beginPath(); c.arc(0, -20, 4, 0.2, PI - 0.2); c.stroke(); },
    koma: function (c, p) { c.fillStyle = p.c1; c.beginPath(); c.moveTo(-11, -32); c.lineTo(11, -32); c.lineTo(0, -12); c.closePath(); c.fill(); c.fillStyle = p.c2; ell(c, 0, -32, 11, 4); c.fill(); c.fillStyle = '#ffd24a'; ell(c, 0, -32, 6, 2.2); c.fill(); c.fillStyle = '#7a4a22'; c.fillRect(-1, -42, 2, 10); },
    tako: function (c, p) { c.fillStyle = p.c1; c.beginPath(); c.moveTo(0, -46); c.lineTo(11, -30); c.lineTo(0, -14); c.lineTo(-11, -30); c.closePath(); c.fill(); c.strokeStyle = p.c2; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -46); c.lineTo(0, -14); c.moveTo(-11, -30); c.lineTo(11, -30); c.stroke(); c.fillStyle = p.c2; circ(c, 0, -30, 3.4); c.fill(); c.strokeStyle = p.c2; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(5, -10, 1, -7); c.stroke(); },
    hitsuji: function (c, p) { c.fillStyle = p.c1; for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; circ(c, Math.cos(a) * 8, -27 + Math.sin(a) * 8, 5); c.fill(); } c.fillStyle = '#ffe4c8'; ell(c, 0, -26, 6.5, 6.5); c.fill(); c.fillStyle = p.c2; circ(c, -2.4, -27, 1.2); c.fill(); circ(c, 2.4, -27, 1.2); c.fill(); c.fillStyle = '#e08a8a'; circ(c, 0, -24, 1); c.fill(); c.fillStyle = p.c1; circ(c, -3, -32, 2.6); c.fill(); circ(c, 0, -33, 2.8); c.fill(); circ(c, 3, -32, 2.6); c.fill(); },
    tai: function (c, p) { c.fillStyle = p.c1; ell(c, -1, -27, 10, 7); c.fill(); c.beginPath(); c.moveTo(7, -27); c.lineTo(14, -35); c.lineTo(13, -19); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-6, -33); c.lineTo(2, -39); c.lineTo(5, -32); c.closePath(); c.fill(); c.fillStyle = '#fff'; circ(c, -6, -29, 2); c.fill(); c.fillStyle = INK; circ(c, -6, -29, 1); c.fill(); c.strokeStyle = p.c2; c.lineWidth = 1; c.beginPath(); c.arc(-1, -27, 4, -1, 1); c.stroke(); c.beginPath(); c.arc(3, -27, 4, -1, 1); c.stroke(); },
    ougi: function (c, p) { c.fillStyle = p.c1; c.beginPath(); c.moveTo(0, -14); c.arc(0, -14, 26, PI * 1.2, PI * 1.8); c.closePath(); c.fill(); c.strokeStyle = p.c2; c.lineWidth = 1.2; for (var i = 0; i <= 4; i++) { var a = PI * 1.2 + i * PI * 0.15; c.beginPath(); c.moveTo(0, -14); c.lineTo(Math.cos(a) * 26, -14 + Math.sin(a) * 26); c.stroke(); } c.fillStyle = p.c2; circ(c, 0, -32, 3.6); c.fill(); },
    nami: function (c, p) { c.strokeStyle = p.c1; c.lineWidth = 1.5; for (var j = 0; j < 6; j++) for (var i = -2; i <= 2; i++) { var x = i * 10 + (j % 2) * 5, y = -10 - j * 7; c.fillStyle = p.c2; c.beginPath(); c.arc(x, y, 5, PI, TAU); c.fill(); c.stroke(); c.beginPath(); c.arc(x, y, 2.4, PI, TAU); c.stroke(); } },
    ichimatsu: function (c, p) { for (var j = 0; j < 7; j++) for (var i = -3; i < 3; i++) { if ((i + j) & 1) { c.fillStyle = p.c1; c.fillRect(i * 7, -55 + j * 7, 7, 7); } } c.fillStyle = p.c2; circ(c, 0, -28, 5); c.fill(); },
    usagi: function (c, p) { c.fillStyle = p.c1; ell(c, 0, -23, 11, 7.5); c.fill(); c.fillStyle = '#5aa04a'; c.save(); c.translate(-5, -31); c.rotate(-0.5); ell(c, 0, 0, 2.2, 5.5); c.fill(); c.restore(); c.save(); c.translate(1, -32); c.rotate(-0.15); ell(c, 0, 0, 2.2, 5.5); c.fill(); c.restore(); c.fillStyle = p.c2; circ(c, -6, -24, 1.6); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; circ(c, 9, -42, 1.2); c.fill(); circ(c, -9, -44, 1); c.fill(); circ(c, 3, -47, 0.9); c.fill(); },
    kin: function (c, p) { c.fillStyle = p.c1; for (var i = 0; i < 16; i++) { c.fillRect(-13 + (i * 37) % 26, -50 + (i * 53) % 42, 3, 3); } c.fillStyle = p.c2; c.font = '900 18px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', 0, -27); }
  };
  A.paddle = function (c, p, s) {
    c.save(); c.scale(s || 1, s || 1);
    c.fillStyle = '#b98a52'; rr(c, -3, -8, 6, 24, 2.5); c.fill(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0.5, -6, 2.5, 22);
    c.save(); boardPath(c); c.fillStyle = p.bg; c.fill(); c.clip();
    (MOTIF[p.m] || MOTIF.hinode)(c, p);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(-15, -52); c.lineTo(-6, -52); c.lineTo(-12, -6); c.lineTo(-16, -6); c.fill();
    c.restore();
    boardPath(c); c.strokeStyle = '#6b4424'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
    c.restore();
  };

  /* ───────── 羽根 ─────────  玉が原点。羽は ang の向きへのびる */
  A.hane = function (c, h, ang, s, glow) {
    var i, n = 5, a, L = h.shape === 'wide' ? 15 : 16, w = h.shape === 'sharp' ? 3.2 : h.shape === 'wide' ? 5.4 : 4.3;
    c.save(); c.scale(s, s); c.rotate(ang);
    if (glow) { c.fillStyle = glow; c.globalAlpha = 0.45; circ(c, 6, 0, 17); c.fill(); c.globalAlpha = 1; }
    for (i = 0; i < n; i++) {
      a = (i - (n - 1) / 2) * 0.36;
      c.save(); c.rotate(a); c.fillStyle = h.f[i % h.f.length]; c.strokeStyle = 'rgba(40,20,10,.55)'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(2, 0);
      if (h.shape === 'sharp') { c.lineTo(L * 0.55, -w); c.lineTo(L + 3, 0); c.lineTo(L * 0.55, w); }
      else { c.bezierCurveTo(L * 0.4, -w * 1.5, L, -w * 1.3, L + 1, 0); c.bezierCurveTo(L, w * 1.3, L * 0.4, w * 1.5, 2, 0); }
      c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    c.fillStyle = h.ball; circ(c, 0, 0, 5); c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; circ(c, 0, 0, 5); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)'; circ(c, -1.6, -1.8, 1.5); c.fill();
    c.restore();
  };

  /* ───────── キャラ ─────────  足もとが原点・高さ 約110。正面向きの紙人形ふう。
     look: { face, kimono, paddle, sumi, scribble }  pose: { sw: ふり(0〜1), lean, run, mood, lunge(-1〜1), t, glow, popI, popK } */
  /* ふりの角度(腕の向き。上が PI/2)。ふりかぶり 2.5 → 一気にふりぬき → ゆっくり戻る */
  function swingTh(sw) {
    var q;
    if (sw < 0.2) { q = sw / 0.2; return 2.5 - 3.2 * (1 - (1 - q) * (1 - q)); }
    if (sw < 0.5) { q = (sw - 0.2) / 0.3; return -0.7 - 0.5 * q; }
    q = (sw - 0.5) / 0.5; q = q * q * (3 - 2 * q); return -1.2 + 1.8 * q;
  }
  /* pose に足したもの:
     look:{x,y} 羽根のある向き(-1〜1。目と顔が追う) / blink: まばたき / tele: 次に打つ球のかまえ(smash・lob・curve・clone・wind・drop・special) / tk: かまえの進み(0〜1)
     hurt: やられた(0〜1。のけぞる・目が×) / ht: 墨が入ってからの秒 */
  A.char = function (c, look, pose) {
    pose = pose || {};
    var t = pose.t || 0, run = pose.run || 0, sw = pose.sw || 0, lean = pose.lean || 0, lunge = pose.lunge || 0;
    var mood = pose.mood || 'n', k = look.kimono, bob, th, ex, f1, f2, hx, hy, g, wind = pose.wind || 0, hitK = sw > 0 && sw < 0.5 ? Math.sin(PI * sw / 0.5) : 0, reach, a0, gi, gt;
    var tele = sw > 0 ? null : pose.tele, tk = pose.tk == null ? 1 : pose.tk, hurt = pose.hurt || 0, ht = pose.ht || 0, lk = pose.look || { x: 0, y: 0 };
    var step = Math.sin(t * 17), sway, sl, hem, air = 0, sq = 1, spin = 1, back = 0, jy, armL = 0, hk = 0, i;
    /* 待っている間の動き: 息づかい(br)・体重を左右にうつす(wsh)・相手が打つ前の小さな足ぶみ(rd)・打ったあとの残り(af)・相手ごとの くせ(qk) */
    var idle = !run && !tele && sw <= 0 && mood === 'n' && hurt <= 0, tired = pose.tired || 0, br = Math.sin(t * (3 + 3 * tired)), rd = idle ? (pose.ready || 0) : 0, af = sw > 0 ? 0 : (pose.after || 0);
    var qk = idle && !(pose.wind > 0.25) ? pose.quirk : null, shake = pose.shake || 0, wob = pose.wob || 0, wsh = 0, headR = 0, qth = null, qe = qk ? Math.min(1, 1 - (pose.wind || 0) * 4) : 0, ph;
    if (tele === 'clone' && !pose.ghost) {   // 分身のかまえ: 左右に うすい分身
      for (i = -1; i <= 1; i += 2) { c.save(); c.globalAlpha = 0.3 * tk; c.translate(i * (10 + 12 * tk + Math.sin(t * 22) * 3), 0); A.char(c, look, { t: t + i, mood: 'n', ghost: true }); c.restore(); }
    }
    bob = run ? Math.abs(step) * 3.4 * run : br * (2.6 + 1.8 * tired) + Math.abs(Math.sin(t * 9)) * 3 * rd;
    if (idle) { sq = 1 + 0.03 * br * (1 + tired) - 0.035 * rd; wsh = Math.sin(t * 1.7) * 3.4; }
    if (qk === 'hana') { headR = Math.sin(t * 2.4) * 0.2 * qe; wsh = Math.sin(t * 2.4) * 6 * qe; }                       // はなちゃん: るんるん 左右に ゆれる
    else if (qk === 'tako') { headR = -0.24 * qe; armL = (-24 + Math.sin(t * 4) * 5) * qe; }                             // たこあげ太郎: 空を見上げて 糸を引く
    else if (qk === 'mochi') { ph = Math.abs(Math.sin(t * 3.6)); bob = ph * 7 * qe; sq = 1 - 0.07 * (1 - ph) * qe; qth = 0.4 + ph * 1.5; }   // もちつき親方: ぺったん ぺったん
    else if (qk === 'otedama') { armL = (-20 + Math.sin(t * 6) * 3) * qe; headR = Math.sin(t * 3) * 0.08; }              // ばあちゃん: お手玉
    else if (qk === 'shishi') { ph = Math.sin(t * 1.4) > -0.2 ? 1 : 0; headR = Math.sin(t * 9) * 0.3 * ph * qe; bob += Math.abs(Math.sin(t * 9)) * 4 * ph * qe; }   // 獅子舞: 頭をふる
    else if (qk === 'kururi') { ph = (t % 2.8) / 0.55; if (ph < 1) { spin = Math.cos(ph * TAU); if (Math.abs(spin) < 0.14) spin = spin < 0 ? -0.14 : 0.14; } }   // こま名人: ときどき くるっと回る
    else if (qk === 'sensei') { qth = 0.9 + Math.sin(t * 2.2) * 0.55; headR = Math.sin(t * 2.2 + 0.6) * 0.07; }           // 書き初め先生: 空に字を書く
    else if (qk === 'kage') { ph = Math.sin(t * 2.1); wsh = (ph > 0.55 ? 9 : ph < -0.55 ? -9 : ph * 16) * qe; sq = 0.94; }   // 忍者: さっ さっ と横に動く
    else if (qk === 'yuki') { wsh = 0; headR = Math.sin(t * 2) * 0.1; }                                                  // 雪だるま: ごろん ごろん(下で かたむける)
    else if (qk === 'karuta') { armL = -17 * qe; qth = 0.75 + (Math.sin(t * 5) > 0.86 ? 0.7 : 0); headR = -0.06; }        // かるた女王: そでを口もとに。ときどき 札を払う手
    else if (qk === 'futa') { bob = Math.abs(Math.sin(t * 6)) * 7 * qe; wsh = Math.sin(t * 3) * 8 * qe; }                  // 風の子: ぴょんぴょん
    else if (qk === 'fuku') { ph = Math.sin(t * 1.1) > 0 ? 1 : 0.25; sq = 1 + 0.055 * Math.sin(t * 11) * ph * qe; headR = Math.sin(t * 11) * 0.05 * ph; }   // 福の神: わっはっは と おなかが ゆれる
    else if (qk === 'rival') { qth = 1.95 + Math.sin(t * 4.5) * 0.14; back = 0.07 * qe; wsh = 0; }                         // くろがね: 羽子板を 肩で とんとん
    else if (qk === 'hinode') { bob = (7 + Math.sin(t * 1.8) * 5) * qe; air = 0.6 * qe; armL = -12 * qe; }                 // 神さま: ふわりと 浮く
    else if (qk === 'moko') { bob = Math.abs(Math.sin(t * 3.1)) * 10 * qe; air = Math.abs(Math.sin(t * 3.1)) * 0.8 * qe; sq = 1 + 0.06 * Math.sin(t * 6.2) * qe; }   // ひつじ: ふわふわ はねる
    if (mood === 'joy') { jy = Math.abs(Math.sin(t * 8)); bob = jy * 14; air = jy; sq = 1 + 0.07 * (jy - 0.5); }   // 勝った側は とびはねる
    if (mood === 'sad') { bob = -3 - Math.min(1, ht / 0.5) * 2 + Math.sin(t * 2) * 0.6; }   // しょんぼり(少し しずむ)
    if (hurt > 0) { hk = Math.min(1, ht / 0.12) * (ht < 0.75 ? 1 : Math.max(0, 1 - (ht - 0.75) / 0.3)) * hurt; back = hk * 0.42; }   // のけぞる
    if (tele === 'smash' || tele === 'feint') { back = -0.2 * tk; bob += 4 * tk; }   // 強打: 大きく ふりかぶる
    else if (tele === 'lob') { sq = 1 - 0.1 * tk; }   // 高い球: ぐっと しゃがむ
    else if (tele === 'curve') { spin = Math.cos(Math.min(1, tk) * TAU); if (Math.abs(spin) < 0.14) spin = spin < 0 ? -0.14 : 0.14; }   // 魔球: くるっと ひと回り
    else if (tele === 'special') { bob += 5 + Math.sin(t * 30) * 1.2; }
    else if (tele === 'drop') { back = 0.1 * tk; }
    sway = (run ? step * 0.06 * run : Math.sin(t * 1.7) * (qk === 'yuki' ? 0.12 : qk === 'karuta' ? 0.07 : 0.045)) + (tele === 'wind' ? Math.sin(t * 9) * 0.07 * tk : 0) + (idle ? lk.x * 0.05 : 0) + af * 0.13;
    sl = (run ? Math.sin(t * 17 - 0.9) * 5 * run : Math.sin(t * 3 - 0.7) * 1.4) - lean * 5 + (tele === 'wind' ? Math.sin(t * 13) * 6 * tk : 0);   // そで(少し おくれて ゆれる)
    hem = (run ? Math.sin(t * 17 - 0.5) * 3.2 * run : Math.sin(t * 3 - 1.2) * 0.8) - lean * 3.5;   // すそ
    c.save();
    // 足(走ると ぱたぱた・とぶと ちぢむ)
    f1 = run ? step * 6.5 * run : Math.sin(t * 9) * 2.6 * rd; f2 = -f1;
    c.save(); c.translate(0, -air * 9);
    c.fillStyle = '#fff'; ell(c, -9 + f1 * 0.7, -3 - Math.max(0, f1) * 0.9, 7, 4); c.fill(); ell(c, 9 + f2 * 0.7, -3 - Math.max(0, f2) * 0.9, 7, 4); c.fill();
    c.fillStyle = '#c8281e'; c.fillRect(-12 + f1 * 0.7, -4.5 - Math.max(0, f1) * 0.9, 6, 1.6); c.fillRect(6 + f2 * 0.7, -4.5 - Math.max(0, f2) * 0.9, 6, 1.6);
    c.restore();
    c.translate(lunge * 10 + hitK * 4 - back * 16 + wsh + af * 6 + (idle ? lk.x * 2.5 : 0), -bob - hitK * 3 + af * 2.5); c.rotate(lean * 0.16 + lunge * 0.2 + hitK * 0.13 - (sw > 0 ? 0 : wind * 0.07) + sway - back);   // 打つとき 体も少し前へ
    if (sq !== 1 || spin !== 1) c.scale(spin * (2 - sq), sq);
    // 左そで(画面の左)
    g = A.kimonoFill(c, k);
    armL = mood === 'joy' ? -22 - Math.sin(t * 8 + 1) * 4 : (tele === 'wind' ? -26 * tk : tele === 'special' ? -10 * tk : hurt > 0 ? -18 * hk : mood === 'sad' ? 5 : armL + af * 9 - rd * 5);
    c.fillStyle = g; c.beginPath(); c.moveTo(-15, -57); c.lineTo(-33 + sl, -34 + armL); c.lineTo(-27 + sl * 1.3, -22 + armL * 1.1); c.lineTo(-13, -38); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-33 + sl, -34 + armL); c.lineTo(-27 + sl * 1.3, -22 + armL * 1.1); c.stroke();   // そで口の白
    c.fillStyle = '#ffdcc0'; circ(c, -30 + sl, -27 + armL * 1.1, 4.4); c.fill();
    // 体(着物。すそが ゆれる)
    c.fillStyle = g; c.beginPath(); c.moveTo(-17, -60); c.quadraticCurveTo(0, -66, 17, -60); c.lineTo(23 + hem, -8); c.quadraticCurveTo(hem * 0.6, -2 + Math.abs(hem) * 0.3, -23 + hem, -8); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.13)'; c.beginPath(); c.moveTo(6, -62); c.lineTo(17, -60); c.lineTo(23 + hem, -8); c.lineTo(12 + hem * 0.8, -6); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-9, -62); c.lineTo(3, -44); c.lineTo(10, -62); c.stroke();   // えり
    c.fillStyle = k.obi; c.fillRect(-19.5, -44, 39, 10); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(-19.5, -37, 39, 3);
    c.fillStyle = shade(k.obi.charAt(0) === '#' && k.obi.length === 7 ? k.obi : '#ffd24a', -0.25); c.fillRect(-3, -42, 6, 6);
    c.fillStyle = 'rgba(70,10,10,.17)'; ell(c, 0, -55.5, 15, 4.2); c.fill();   // あごの下の影
    // 頭(羽根のほうへ 少し向く。しょんぼりは うつむく)
    ex = hk > 0.2 ? 'ko' : mood === 'joy' ? 'joy' : mood === 'sad' ? 'sad' : (sw > 0.05 && sw < 0.8) ? 'hit' : mood === 'wow' ? 'wow' : (pose.kiri || tele === 'special') ? 'kiri' : 'n';
    c.save(); c.translate(lk.x * 2.2, -86 + lk.y * 1.4 + (mood === 'sad' ? 3 : 0)); c.rotate(-lean * 0.08 + lk.x * 0.06 + (mood === 'sad' ? 0.1 * Math.sin(t * 1.6) : 0) - back * 0.5 + headR + Math.sin(t * 26) * 0.24 * shake);   // shake = 首をふる(あわてて 打てないとき)
    A.face(c, 30, look.face, ex, { sumi: look.sumi, scribble: look.scribble, popI: pose.popI, popK: pose.popK, t: t, blink: pose.blink, lx: lk.x, ly: lk.y });
    c.restore();
    // 右うで+羽子板
    if (sw > 0) th = swingTh(sw);
    else if (hurt > 0 && hk > 0) th = 0.6 + 1.6 * hk;
    else if (tele === 'smash' || tele === 'feint') th = 0.6 + (2.35 - 0.6) * tk + Math.sin(t * 14) * 0.1 * tk;
    else if (tele === 'special') th = 1.75 + Math.sin(t * 14) * 0.12;
    else if (tele === 'lob') th = 0.6 - 1.3 * tk;
    else if (tele === 'drop') th = 0.6 + 0.5 * tk + Math.sin(t * 5) * 0.12;
    else if (tele === 'wind') th = 1.5 + Math.sin(t * 9) * 0.5 * tk;
    else if (tele === 'curve') th = 0.6 + 1.1 * Math.sin(Math.min(1, tk) * PI);
    else if (wind > 0 && mood !== 'joy' && mood !== 'sad') th = Math.max(mood === 'joy0' ? 1.75 : 0, 0.6 + 1.9 * wind * wind * (3 - 2 * wind));   // 羽根が近づくと ふりかぶる
    else th = mood === 'joy' ? 1.2 + Math.sin(t * 8) * 0.45 : mood === 'sad' ? -0.9 + Math.sin(t * 2) * 0.05 : mood === 'joy0' ? 1.75 + Math.sin(t * 14) * 0.12 : qth != null ? 0.6 + (qth - 0.6) * qe : 0.6 + br * 0.17 + rd * 0.25;   // joy0 = 強打のかまえ(羽子板を高く)
    if (sw <= 0) { if (af > 0) th += (-1.1 - th) * af; th += Math.sin(t * 44) * 0.22 * wob; }   // 打ったあとは ふりぬいた形が 少し残る / wob = 止まっている間に押すと 板が ぷるっと ゆれる
    if (wind > 0 && tele && sw <= 0) th = th + (0.6 + 1.9 * wind * wind * (3 - 2 * wind) - th) * Math.max(0, (wind - 0.55) / 0.45);   // 打つ直前は いつもの ふりかぶりへ
    reach = 19 + 7 * hitK;
    hx = 15 + Math.cos(th) * reach + lunge * 6; hy = -55 - Math.sin(th) * reach;
    if (sw > 0 && sw < 0.5) {   // ふりぬいた あと: 弧の残像と、うすい羽子板
      a0 = swingTh(Math.max(0.0001, sw - 0.16)); if (sw < 0.16) a0 = 2.5;
      c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - sw / 0.5)) + ')'; c.lineWidth = 15; c.beginPath(); c.arc(15, -55, reach + 30, -a0, -th); c.stroke();
      c.strokeStyle = 'rgba(255,236,150,' + (0.45 * (1 - sw / 0.5)) + ')'; c.lineWidth = 5; c.beginPath(); c.arc(15, -55, reach + 46, -a0, -th); c.stroke(); c.restore();
      for (gi = 3; gi >= 1; gi--) { gt = sw - 0.03 * gi <= 0 ? 2.5 : swingTh(sw - 0.03 * gi); c.save(); c.globalAlpha = 0.3 - gi * 0.07; c.translate(15 + Math.cos(gt) * reach, -55 - Math.sin(gt) * reach); c.rotate(PI / 2 - gt); A.paddle(c, look.paddle, 1); c.restore(); }
    }
    c.fillStyle = g; c.beginPath(); c.moveTo(13, -59); c.lineTo(19, -48); c.lineTo(hx + 4, hy + 7); c.lineTo(hx - 3, hy - 5); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx + 4, hy + 7); c.lineTo(hx - 3, hy - 5); c.stroke();
    c.save(); c.translate(hx, hy); c.rotate(PI / 2 - th + (lunge * 0.3));
    if (pose.glow) { c.fillStyle = 'rgba(255,210,60,' + (0.35 + 0.25 * Math.sin(t * 12)) + ')'; ell(c, 0, -30, 26, 34); c.fill(); }
    A.paddle(c, look.paddle, 1);
    c.restore();
    c.fillStyle = '#ffdcc0'; circ(c, hx, hy, 4.6); c.fill();
    // 白い息(お正月の 寒い朝)。長いラリーのあとは 息が はやい
    if (pose.breath && (idle || mood === 'sad')) { ph = ((t * (3 + 3 * tired)) / TAU) % 1; if (ph < 0.5) { c.fillStyle = 'rgba(255,255,255,' + (0.55 * Math.sin(ph / 0.5 * PI)).toFixed(2) + ')'; circ(c, 15 + ph * 26, -75 - ph * 9, 3.5 + ph * 9); c.fill(); circ(c, 22 + ph * 34, -80 - ph * 13, 2.5 + ph * 7); c.fill(); } }
    if (qk === 'otedama') for (i = 0; i < 3; i++) { ph = t * 4.2 + i * TAU / 3; c.fillStyle = ['#e23b3b', '#ffd24a', '#3a7ae0'][i]; circ(c, -37 + Math.cos(ph) * 9, -64 + Math.sin(ph) * 16, 3.8); c.fill(); c.strokeStyle = 'rgba(40,20,10,.5)'; c.lineWidth = 0.8; c.stroke(); }
    if (qk === 'tako') {   // たこの糸と 小さな たこ
      ph = Math.sin(t * 2) * 5; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-30 + sl, -27 + armL * 1.1); c.quadraticCurveTo(-46, -84, -54 + ph, -122); c.stroke();
      c.fillStyle = '#e23b3b'; c.beginPath(); c.moveTo(-54 + ph, -140); c.lineTo(-45 + ph, -128); c.lineTo(-54 + ph, -114); c.lineTo(-63 + ph, -128); c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke();
    }
    if (shake > 0) { c.fillStyle = 'rgba(120,200,255,.95)'; for (i = -1; i <= 1; i += 2) { circ(c, i * (31 + (1 - shake) * 16), -106 - (1 - shake) * 9, 3.3); c.fill(); } }   // 首をふると あせが とぶ
    c.restore();
  };

  /* ───────── 顔芸(顔の上に重ねる)。kind: ase あせ / puku ぷくー / gaan がーん / naki 大泣き / tama たましいが抜ける / doya 得意げ ───────── */
  function star4(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); }
  A.gei = function (c, r, kind, t) {
    var i, k;
    c.save(); c.scale(r, r); c.lineCap = 'round'; c.lineJoin = 'round';
    if (kind === 'ase' || kind === 'gaan') {
      c.fillStyle = '#7ac8ff'; c.strokeStyle = '#2a6ab0'; c.lineWidth = 0.03;
      for (i = 0; i < (kind === 'ase' ? 2 : 1); i++) { k = (t * 0.9 + i * 0.5) % 1; c.save(); c.translate(0.8 + i * 0.17, -0.52 + k * 0.45 + i * 0.1); c.globalAlpha = 1 - k * 0.6; c.beginPath(); c.moveTo(0, -0.17); c.quadraticCurveTo(0.13, 0.04, 0, 0.09); c.quadraticCurveTo(-0.13, 0.04, 0, -0.17); c.fill(); c.stroke(); c.restore(); }
    }
    if (kind === 'gaan') { c.strokeStyle = 'rgba(70,60,150,.78)'; c.lineWidth = 0.05; for (i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-0.5 + i * 0.2, -0.88); c.lineTo(-0.5 + i * 0.2, -0.5 + (i % 2) * 0.13 + Math.sin(t * 5 + i) * 0.03); c.stroke(); } }
    if (kind === 'puku') {
      k = 0.27 + Math.sin(t * 9) * 0.025; c.fillStyle = 'rgba(255,84,84,.55)'; ell(c, -0.6, 0.34, k, k * 0.82); c.fill(); ell(c, 0.6, 0.34, k, k * 0.82); c.fill();
      c.strokeStyle = '#e23b3b'; c.lineWidth = 0.075; c.save(); c.translate(0.74, -0.68); k = 1 + Math.sin(t * 10) * 0.12; c.scale(k, k); for (i = 0; i < 4; i++) { c.rotate(PI / 2); c.beginPath(); c.moveTo(0.07, 0.21); c.quadraticCurveTo(0.07, 0.07, 0.21, 0.07); c.stroke(); } c.restore();
    }
    if (kind === 'naki') { c.fillStyle = 'rgba(120,200,255,.85)'; for (i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(i * 0.3, 0.1); c.quadraticCurveTo(i * (0.5 + Math.sin(t * 12) * 0.03), 0.5, i * 0.42, 0.98); c.lineTo(i * 0.62, 0.98); c.quadraticCurveTo(i * (0.7 + Math.sin(t * 12 + 1) * 0.03), 0.5, i * 0.46, 0.1); c.closePath(); c.fill(); } }
    if (kind === 'tama') {
      k = Math.sin(t * 2.5) * 0.05; c.fillStyle = 'rgba(255,255,255,.94)'; c.strokeStyle = 'rgba(90,110,160,.85)'; c.lineWidth = 0.035;
      c.beginPath(); c.moveTo(0.5, -0.86); c.quadraticCurveTo(0.62 + k, -1.0, 0.6 + k, -1.13); c.arc(0.82 + k, -1.25, 0.25, PI * 0.85, PI * 2.75); c.quadraticCurveTo(0.8 + k, -0.95, 0.5, -0.86); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#3a4a6a'; circ(c, 0.74 + k, -1.28, 0.03); c.fill(); circ(c, 0.9 + k, -1.28, 0.03); c.fill(); ell(c, 0.82 + k, -1.17, 0.035, 0.05); c.fill();
    }
    if (kind === 'doya') {
      c.fillStyle = 'rgba(255,120,150,.45)'; ell(c, -0.6, 0.36, 0.2, 0.13); c.fill(); ell(c, 0.6, 0.36, 0.2, 0.13); c.fill();
      c.fillStyle = '#ffd24a'; k = 0.5 + 0.5 * Math.sin(t * 8); star4(c, -0.98, -0.62, 0.2 + 0.1 * k); star4(c, 1.0, -0.78, 0.26 - 0.1 * k); c.fillStyle = '#fff'; star4(c, 0.86, -0.42, 0.1 + 0.05 * k);
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 0.06; k = (t * 1.6) % 1; c.globalAlpha = 1 - k; for (i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(i * 0.16, 0.36); c.quadraticCurveTo(i * (0.3 + k * 0.2), 0.5 + k * 0.1, i * (0.3 + k * 0.3), 0.66 + k * 0.16); c.stroke(); }   // ふふん(鼻息)
    }
    c.restore();
  };

  /* ───────── 図鑑などの小さな絵 ───────── */
  var iconCache = {};
  A.icon = function (kind, def, size) {
    var key = kind + ':' + def.id + ':' + size, cv = iconCache[key], c, d;
    if (cv) return cv;
    d = Math.min(2, window.devicePixelRatio || 1);
    cv = document.createElement('canvas'); cv.width = cv.height = Math.round(size * d); cv.style.width = cv.style.height = size + 'px';
    c = cv.getContext('2d'); c.scale(cv.width / 100, cv.width / 100);
    if (kind === 'paddle') { c.translate(50, 86); A.paddle(c, def, 1.55); }
    else if (kind === 'hane') { c.translate(50, 72); A.hane(c, def, -PI / 2, 2.7); }
    else if (kind === 'kimono') {
      c.translate(50, 104); c.scale(1.35, 1.35);
      c.fillStyle = A.kimonoFill(c, def); c.beginPath(); c.moveTo(-17, -66); c.quadraticCurveTo(0, -72, 17, -66); c.lineTo(34, -40); c.lineTo(26, -30); c.lineTo(19, -44); c.lineTo(23, -8); c.lineTo(-23, -8); c.lineTo(-19, -44); c.lineTo(-26, -30); c.lineTo(-34, -40); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-9, -68); c.lineTo(3, -50); c.lineTo(10, -68); c.stroke();
      c.fillStyle = def.obi; c.fillRect(-20, -48, 40, 10);
    }
    else if (kind === 'face') { c.translate(50, 54); A.face(c, 36, def, 'n', {}); }
    iconCache[key] = cv; return cv;
  };
  A.faceCanvas = function (def, size, ex, opt) {
    var d = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement('canvas'), c;
    cv.width = cv.height = Math.round(size * d); cv.style.width = cv.style.height = size + 'px';
    c = cv.getContext('2d'); c.scale(cv.width / 100, cv.width / 100); c.translate(50, 55); A.face(c, 34, def, ex || 'n', opt || {});
    return cv;
  };
  window.ART = A;
})();
