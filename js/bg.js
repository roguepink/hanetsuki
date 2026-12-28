/* bg.js — はねつき(お正月版)の背景を描く部品
 *
 *   BG.list                          背景の一覧 [{id, name}, ...]
 *   BG.draw(ctx, id, W, H, t, opt)   背景を1枚ぬる(動かない所は覚えておき、毎回は貼るだけ)
 *   BG.thumb(id, w, h)               小さな見本の canvas を返す
 *                                    (くっきり見せるため、中の画素は 画面の細かさ倍。style に w,h を入れてある。
 *                                     別の canvas に貼るときは drawImage(見本, x, y, w, h) と大きさを書く)
 *   BG.tone(id)                      {dark, ink, ground}
 *
 * 外の部品・画像は使わない。Canvas 2D だけ。古い iPhone でも動く書き方(ES5)。音は無い。
 */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  var LIST = [
    { id: 'jinja', name: '朝の境内' },
    { id: 'yuki', name: '雪の庭' },
    { id: 'dote', name: '夕焼けの土手' },
    { id: 'ennichi', name: '夜の縁日' },
    { id: 'fuji', name: '初日の出の富士' },
    { id: 'take', name: '竹林の小道' }
  ];

  var TONE = {
    jinja: { dark: false, ink: '#4a2f23', ground: '#c9bca3' },
    yuki: { dark: false, ink: '#2f3d55', ground: '#bcc8d9' },
    dote: { dark: false, ink: '#3b2440', ground: '#9c935a' },
    ennichi: { dark: true, ink: '#fff1d0', ground: '#7a5240' },
    fuji: { dark: false, ink: '#4a1f1a', ground: '#b98a58' },
    take: { dark: false, ink: '#24402a', ground: '#9aa274' }
  };

  /* ---------- 小道具 ---------- */

  function RNG(seed) {
    var a = (seed * 2654435761) % 4294967296;
    if (!a) a = 1;
    return function () {
      a = (a * 1664525 + 1013904223) % 4294967296;
      return a / 4294967296;
    };
  }
  // 粒の番号 i と用途 k から、いつも同じ 0〜1 の数を出す
  function hs(i, k) {
    var x = Math.sin(i * 127.1 + k * 311.7 + 13.37) * 43758.5453;
    return x - Math.floor(x);
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function vgrad(c, y0, y1, stops) {
    var g = c.createLinearGradient(0, y0, 0, y1), i;
    for (i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function hgrad(c, x0, x1, stops) {
    var g = c.createLinearGradient(x0, 0, x1, 0), i;
    for (i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function glow(c, x, y, r, hex, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(hex, a));
    g.addColorStop(0.5, rgba(hex, a * 0.35));
    g.addColorStop(1, rgba(hex, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // だ円を今の道に足す
  function ell(c, x, y, rx, ry, rot) {
    c.save();
    c.translate(x, y);
    if (rot) c.rotate(rot);
    c.scale(rx, ry);
    c.moveTo(1, 0);
    c.arc(0, 0, 1, 0, TAU);
    c.restore();
  }
  function fillEll(c, x, y, rx, ry, col, rot) {
    c.fillStyle = col;
    c.beginPath();
    ell(c, x, y, rx, ry, rot);
    c.fill();
  }
  function poly(c, pts, col) {
    var i;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fill();
  }
  // 細長い葉の形
  function spindle(c, x, y, len, wid, ang, col) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.5, -wid, len, 0);
    c.quadraticCurveTo(len * 0.5, wid, 0, 0);
    c.fill();
    c.restore();
  }
  function stadium(c, x, y, w, h) {
    var r = h / 2;
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    c.lineTo(x + r, y + h);
    c.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
  }

  /* ---------- 小さな部品の絵(にじみ・ちょうちん・光のすじ) ---------- */

  var SPR = {};
  function soft(hex) {
    var k = 's' + hex, cv, c, g;
    if (SPR[k]) return SPR[k];
    cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    c = cv.getContext('2d');
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgba(hex, 1));
    g.addColorStop(0.35, rgba(hex, 0.55));
    g.addColorStop(1, rgba(hex, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    SPR[k] = cv;
    return cv;
  }
  function chochin(red) {
    var k = red ? 'cr' : 'cw', cv, c, g, i, dy, hw;
    if (SPR[k]) return SPR[k];
    cv = document.createElement('canvas');
    cv.width = 96;
    cv.height = 140;
    c = cv.getContext('2d');
    c.scale(4, 4);
    // 胴
    g = c.createRadialGradient(12, 17, 1, 12, 16, 13);
    if (red) {
      g.addColorStop(0, '#ffc08a'); g.addColorStop(0.5, '#f2502f'); g.addColorStop(1, '#b01c1a');
    } else {
      g.addColorStop(0, '#fffdf0'); g.addColorStop(0.55, '#ffe6b0'); g.addColorStop(1, '#dba562');
    }
    c.fillStyle = g;
    c.beginPath();
    ell(c, 12, 16, 11.2, 12.4);
    c.fill();
    // 骨
    c.strokeStyle = red ? 'rgba(110,15,10,0.32)' : 'rgba(150,100,40,0.30)';
    c.lineWidth = 0.5;
    for (i = -3; i <= 3; i++) {
      dy = i * 3.1;
      hw = 11.2 * Math.sqrt(1 - (dy / 12.4) * (dy / 12.4));
      c.beginPath();
      c.moveTo(12 - hw, 16 + dy);
      c.quadraticCurveTo(12, 16 + dy + 0.9, 12 + hw, 16 + dy);
      c.stroke();
    }
    if (!red) { // 白いほうに赤い帯
      c.fillStyle = 'rgba(200,50,40,0.85)';
      c.fillRect(5.4, 5.6, 13.2, 1.5);
      c.fillRect(5.4, 24.9, 13.2, 1.5);
    }
    // 上下の輪
    c.fillStyle = '#1d1414';
    c.fillRect(6.5, 1.6, 11, 3.2);
    c.fillRect(6.5, 27.2, 11, 3);
    c.fillStyle = '#c9a24a';
    c.fillRect(6.5, 4.3, 11, 0.6);
    c.fillRect(6.5, 27.2, 11, 0.6);
    // ふさ
    c.fillStyle = red ? '#e9c46a' : '#d64a3a';
    c.fillRect(11.2, 30.2, 1.6, 4);
    SPR[k] = cv;
    return cv;
  }
  function raysSprite() {
    var cv, c, g, i, a, w, R = 192;
    if (SPR.rays) return SPR.rays;
    cv = document.createElement('canvas');
    cv.width = cv.height = R * 2;
    c = cv.getContext('2d');
    g = c.createRadialGradient(R, R, 0, R, R, R);
    g.addColorStop(0, 'rgba(255,248,205,0.0)');
    g.addColorStop(0.1, 'rgba(255,246,200,0.60)');
    g.addColorStop(0.45, 'rgba(255,236,170,0.26)');
    g.addColorStop(1, 'rgba(255,230,160,0)');
    c.fillStyle = g;
    for (i = 0; i < 18; i++) {
      a = i * TAU / 18;
      w = (i % 2) ? 0.055 : 0.105;
      c.beginPath();
      c.moveTo(R, R);
      c.arc(R, R, R, a - w, a + w);
      c.closePath();
      c.fill();
    }
    SPR.rays = cv;
    return cv;
  }

  /* ---------- 地面の部品 ---------- */

  function groundBase(c, W, H, hz, stops) {
    c.fillStyle = vgrad(c, hz, H, stops);
    c.fillRect(0, hz - 0.5, W, H - hz + 1);
  }
  function haze(c, W, hz, h, hex, a) {
    c.fillStyle = vgrad(c, hz, hz + h, [[0, rgba(hex, a)], [1, rgba(hex, 0)]]);
    c.fillRect(0, hz, W, h);
  }
  // いちばん下(試合の表示が乗る所)を少し暗くなじませる
  function bottomShade(c, W, H, hex, a) {
    var y0 = H * 0.74;
    c.fillStyle = vgrad(c, y0, H, [[0, rgba(hex, 0)], [0.35, rgba(hex, a * 0.45)], [1, rgba(hex, a)]]);
    c.fillRect(0, y0, W, H - y0);
  }
  // 道(遠くで細くなる帯)
  function pathStrip(c, W, H, hz, wf, wn, col) {
    poly(c, [W / 2 - wf, hz, W / 2 + wf, hz, W / 2 + wn, H, W / 2 - wn, H], col);
  }
  // 石畳(遠近つき・互い違い)
  function paving(c, W, H, hz, o) {
    var hb = (H - hz) * 1.06, vx = W / 2, ys = [], k, j, z, y, y2, f, f2, off, xw, m;
    for (k = 0; k < 40; k++) {
      z = 1 + k * o.dz;
      y = hz + hb / z;
      if (y - hz < 5) break;
      ys.push(y);
    }
    c.strokeStyle = o.hex;
    c.lineWidth = o.lw || 1;
    m = Math.ceil(o.half / o.cw);
    for (k = 0; k < ys.length; k++) {
      y = ys[k];
      f = (y - hz) / (H - hz);
      y2 = k > 0 ? ys[k - 1] : H + 30;
      f2 = (y2 - hz) / (H - hz);
      c.globalAlpha = o.a * Math.min(1, 0.22 + f * 1.3);
      c.beginPath();
      c.moveTo(vx - o.half * f, y);
      c.lineTo(vx + o.half * f, y);
      off = (k % 2) * 0.5;
      for (j = -m; j <= m; j++) {
        xw = (j + off) * o.cw;
        if (Math.abs(xw) > o.half) continue;
        c.moveTo(vx + xw * f, y);
        c.lineTo(vx + xw * f2, y2);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // 遠くの1点に集まる線(板の目・草の刈りあと)
  function radials(c, W, H, hz, cw, hex, a, lw) {
    var j, n = Math.ceil(W * 1.6 / cw);
    c.strokeStyle = vgrad(c, hz, H, [[0, rgba(hex, 0)], [0.25, rgba(hex, a * 0.7)], [1, rgba(hex, a)]]);
    c.lineWidth = lw || 1;
    c.beginPath();
    for (j = -n; j <= n; j++) {
      c.moveTo(W / 2 + (j + 0.5) * cw * 0.02, hz);
      c.lineTo(W / 2 + (j + 0.5) * cw, H);
    }
    c.stroke();
  }
  // 地面のつぶつぶ(遠くは小さく)
  function speckle(c, W, H, hz, seed, n, hexD, hexL, a) {
    var r = RNG(seed), i, u, y, z;
    for (i = 0; i < n; i++) {
      u = r();
      y = hz + (H - hz) * u;
      z = 0.5 + u * 1.6;
      c.fillStyle = rgba(r() < 0.5 ? hexD : hexL, a * (0.4 + 0.6 * u));
      c.fillRect(r() * W, y, z * (1 + r() * 1.5), z * 0.7);
    }
  }
  // 地面に落ちるやわらかい模様(影・ひだまり)
  function blobs(c, W, H, hz, seed, n, hex, a, side) {
    var r = RNG(seed), i, u, f, x;
    for (i = 0; i < n; i++) {
      u = 0.05 + r() * 0.75;
      f = u;
      x = r();
      if (side) x = x < 0.5 ? x * 0.5 : 1 - (1 - x) * 0.5; // 左右のはしに寄せる
      fillEll(c, x * W, hz + (H - hz) * u, (14 + 60 * f) * (0.6 + r() * 0.8), (3 + 13 * f) * (0.6 + r() * 0.6), rgba(hex, a * (0.5 + r() * 0.5)));
    }
  }

  /* ---------- 景色の部品 ---------- */

  function hills(c, W, yb, y0, amp, seed, col) {
    var r = RNG(seed), p1 = r() * TAU, p2 = r() * TAU, p3 = r() * TAU, f = TAU / W, x;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-4, yb);
    for (x = -4; x <= W + 8; x += 6) {
      c.lineTo(x, y0 - amp * (0.5 * Math.sin(x * f * 1.1 + p1) + 0.3 * Math.sin(x * f * 2.3 + p2) + 0.2 * Math.sin(x * f * 4.7 + p3)));
    }
    c.lineTo(W + 8, yb);
    c.closePath();
    c.fill();
  }
  function cedars(c, W, yb, h, step, seed, col) {
    var r = RNG(seed), x, hh, w;
    c.fillStyle = col;
    c.beginPath();
    for (x = -step; x < W + step; x += step * (0.7 + r() * 0.5)) {
      hh = h * (0.55 + r() * 0.45);
      w = step * (0.8 + r() * 0.5);
      c.moveTo(x - w, yb);
      c.lineTo(x - w * 0.55, yb - hh * 0.45);
      c.lineTo(x - w * 0.7, yb - hh * 0.45);
      c.lineTo(x, yb - hh);
      c.lineTo(x + w * 0.7, yb - hh * 0.45);
      c.lineTo(x + w * 0.55, yb - hh * 0.45);
      c.lineTo(x + w, yb);
      c.closePath();
    }
    c.fill();
  }
  function cloudPuff(c, x, y, w, col) {
    c.fillStyle = col;
    c.beginPath();
    ell(c, x, y, w * 0.5, w * 0.11);
    ell(c, x - w * 0.2, y - w * 0.07, w * 0.2, w * 0.1);
    ell(c, x + w * 0.08, y - w * 0.11, w * 0.24, w * 0.13);
    ell(c, x + w * 0.28, y - w * 0.04, w * 0.16, w * 0.08);
    c.fill();
  }
  // 丸い雲が横に並んだ列(雲海)
  function cloudRow(c, W, y, yb, rmin, rmax, seed, fill) {
    var r = RNG(seed), x, rr;
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(-10, y);
    c.lineTo(W + 10, y);
    c.lineTo(W + 10, yb);
    c.lineTo(-10, yb);
    c.closePath();
    for (x = -rmax; x < W + rmax; x += rr * (0.9 + r() * 0.5)) {
      rr = rmin + r() * (rmax - rmin);
      ell(c, x, y + rr * 0.15 - r() * rr * 0.3, rr * 1.25, rr * 0.8);
    }
    c.fill();
  }

  // 松
  function pine(c, x, base, s, o) {
    o = o || {};
    var lean = o.lean || 0, dark = o.dark || '#2a5540', mid = o.mid || '#3d7355', lite = o.lite || '#7aa878';
    var pads = o.pads || [[-26, -56, 30, 10], [26, -68, 32, 11], [-8, -90, 30, 10], [22, -110, 22, 8], [-34, -80, 16, 6], [2, -127, 17, 7]];
    var i, p, cx, cy, tx;
    c.lineCap = 'round';
    c.strokeStyle = o.trunk || '#5b4134';
    c.lineWidth = 8 * s;
    c.beginPath();
    c.moveTo(x, base);
    c.bezierCurveTo(x - 10 * s + lean * 8 * s, base - 40 * s, x + 14 * s + lean * 26 * s, base - 70 * s, x + lean * 40 * s + 2 * s, base - 120 * s);
    c.stroke();
    c.strokeStyle = rgba('#000000', 0.16);
    c.lineWidth = 3 * s;
    c.beginPath();
    c.moveTo(x + 2.5 * s, base);
    c.bezierCurveTo(x - 7.5 * s + lean * 8 * s, base - 40 * s, x + 16.5 * s + lean * 26 * s, base - 70 * s, x + lean * 40 * s + 4 * s, base - 120 * s);
    c.stroke();
    c.strokeStyle = o.trunk || '#5b4134';
    c.lineWidth = 3 * s;
    for (i = 0; i < pads.length; i++) {
      p = pads[i];
      tx = x + lean * 40 * s * (-p[1] / 120);
      c.beginPath();
      c.moveTo(tx + 2 * s, base + (p[1] + 12) * s);
      c.lineTo(tx + p[0] * s * 0.8, base + p[1] * s + 2 * s);
      c.stroke();
    }
    for (i = 0; i < pads.length; i++) {
      p = pads[i];
      cx = x + (p[0] + lean * 40 * (-p[1] / 120)) * s;
      cy = base + p[1] * s;
      c.fillStyle = dark;
      c.beginPath();
      ell(c, cx, cy + 2 * s, p[2] * s, p[3] * s * 1.1);
      ell(c, cx - p[2] * s * 0.45, cy - p[3] * s * 0.5, p[2] * s * 0.42, p[3] * s * 0.8);
      ell(c, cx + p[2] * s * 0.3, cy - p[3] * s * 0.7, p[2] * s * 0.46, p[3] * s * 0.8);
      c.fill();
      c.fillStyle = mid;
      c.beginPath();
      ell(c, cx, cy - 1 * s, p[2] * s * 0.9, p[3] * s * 0.78);
      ell(c, cx - p[2] * s * 0.42, cy - p[3] * s * 0.75, p[2] * s * 0.36, p[3] * s * 0.62);
      ell(c, cx + p[2] * s * 0.3, cy - p[3] * s * 0.95, p[2] * s * 0.4, p[3] * s * 0.62);
      c.fill();
      if (o.snow) {
        c.fillStyle = '#f6f9fd';
        c.beginPath();
        ell(c, cx, cy - p[3] * s * 0.5, p[2] * s * 0.9, p[3] * s * 0.62);
        ell(c, cx - p[2] * s * 0.42, cy - p[3] * s * 0.95, p[2] * s * 0.34, p[3] * s * 0.5);
        ell(c, cx + p[2] * s * 0.3, cy - p[3] * s * 1.15, p[2] * s * 0.38, p[3] * s * 0.5);
        c.fill();
        fillEll(c, cx + p[2] * s * 0.1, cy - p[3] * s * 0.12, p[2] * s * 0.78, p[3] * s * 0.2, rgba('#9db1cf', 0.55));
      } else {
        fillEll(c, cx - p[2] * s * 0.1, cy - p[3] * s * 0.62, p[2] * s * 0.62, p[3] * s * 0.3, rgba(lite, 0.75));
      }
    }
  }

  // 石灯ろう
  function ishidoro(c, x, base, s, o) {
    o = o || {};
    var col = o.col || '#aaa69c', sh = o.shade || '#8e8a80';
    function r(w, y0, h) {
      c.fillStyle = col;
      c.fillRect(x - w / 2 * s, base - (y0 + h) * s, w * s, h * s);
      c.fillStyle = sh;
      c.fillRect(x + w * 0.12 * s, base - (y0 + h) * s, w * 0.38 * s, h * s);
    }
    fillEll(c, x + 3 * s, base, 17 * s, 3.2 * s, rgba('#000000', 0.14));
    r(24, 0, 5);
    r(17, 5, 3);
    r(8, 8, 23);
    r(21, 31, 4);
    r(13, 35, 12);
    // 火袋の窓
    c.fillStyle = o.lit ? '#ffd98a' : '#5a554e';
    c.fillRect(x - 3.4 * s, base - 45 * s, 6.8 * s, 8 * s);
    if (o.lit) glow(c, x, base - 41 * s, 22 * s, '#ffcf7a', 0.55);
    // 笠
    poly(c, [x - 19 * s, base - 47 * s, x - 16 * s, base - 50.5 * s, x - 5 * s, base - 57 * s, x + 5 * s, base - 57 * s, x + 16 * s, base - 50.5 * s, x + 19 * s, base - 47 * s], col);
    poly(c, [x + 2 * s, base - 47 * s, x + 2 * s, base - 57 * s, x + 5 * s, base - 57 * s, x + 16 * s, base - 50.5 * s, x + 19 * s, base - 47 * s], sh);
    fillEll(c, x, base - 59.5 * s, 3.2 * s, 3.4 * s, col);
    if (o.snow) {
      c.fillStyle = '#f6f9fd';
      c.beginPath();
      ell(c, x, base - 55 * s, 19 * s, 5.2 * s);
      ell(c, x, base - 60 * s, 8 * s, 4.6 * s);
      c.fill();
      fillEll(c, x + 2 * s, base - 51.3 * s, 16 * s, 1.5 * s, rgba('#9db1cf', 0.6));
      fillEll(c, x, base - 5 * s, 13 * s, 2.6 * s, '#f6f9fd');
    } else if (o.moss) {
      fillEll(c, x - 3 * s, base - 56 * s, 8 * s, 1.8 * s, rgba('#6f8f5a', 0.7));
    }
  }

  // 反った横木
  function curveBand(c, x0, y0, mx, my, x1, y1, th, cut, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(mx, my, x1, y1);
    c.lineTo(x1 - cut, y1 + th);
    c.quadraticCurveTo(mx, my + th, x0 + cut, y0 + th);
    c.closePath();
    c.fill();
  }
  // 鳥居(base は柱の足もと、hw は柱の間の半分、h は高さ)
  function torii(c, cx, base, hw, h, s, o) {
    o = o || {};
    var red = o.red || '#d6492f', redD = o.redD || '#a93323', redL = o.redL || '#ee7250';
    var pw = 12 * s, tilt = 7 * s, top = base - h, yn = top + 40 * s, side, bx, tx, ext = hw + 31 * s;
    for (side = -1; side <= 1; side += 2) {
      bx = cx + side * hw;
      tx = cx + side * (hw - tilt);
      poly(c, [bx - pw / 2, base, bx + pw / 2, base, tx + pw * 0.44, top + 14 * s, tx - pw * 0.44, top + 14 * s], red);
      poly(c, [bx + pw * 0.14, base, bx + pw / 2, base, tx + pw * 0.44, top + 14 * s, tx + pw * 0.1, top + 14 * s], redD);
      poly(c, [bx - pw / 2, base, bx - pw * 0.28, base, tx - pw * 0.24, top + 14 * s, tx - pw * 0.44, top + 14 * s], redL);
      c.fillStyle = '#2a2222';
      c.fillRect(bx - pw * 0.62, base - 9 * s, pw * 1.24, 9 * s);
      c.fillStyle = rgba('#ffffff', 0.12);
      c.fillRect(bx - pw * 0.62, base - 9 * s, pw * 0.3, 9 * s);
    }
    // 貫
    c.fillStyle = red;
    c.fillRect(cx - hw - 15 * s, yn, (hw + 15 * s) * 2, 10 * s);
    c.fillStyle = redL;
    c.fillRect(cx - hw - 15 * s, yn, (hw + 15 * s) * 2, 2.2 * s);
    c.fillStyle = redD;
    c.fillRect(cx - hw - 15 * s, yn + 7.6 * s, (hw + 15 * s) * 2, 2.4 * s);
    // 額束
    c.fillStyle = red;
    c.fillRect(cx - 5 * s, top + 14 * s, 10 * s, yn - top - 14 * s);
    c.fillStyle = redD;
    c.fillRect(cx + 1.5 * s, top + 14 * s, 3.5 * s, yn - top - 14 * s);
    // 島木と笠木
    curveBand(c, cx - ext, top + 1 * s, cx, top + 13 * s, cx + ext, top + 1 * s, 9 * s, 3 * s, red);
    curveBand(c, cx - ext, top + 7.5 * s, cx, top + 19.5 * s, cx + ext, top + 7.5 * s, 2.5 * s, 3.6 * s, redD);
    curveBand(c, cx - ext - 3 * s, top - 6 * s, cx, top + 7 * s, cx + ext + 3 * s, top - 6 * s, 7.5 * s, 2 * s, '#2a2424');
    curveBand(c, cx - ext - 3 * s, top - 6 * s, cx, top + 7 * s, cx + ext + 3 * s, top - 6 * s, 1.8 * s, 0, rgba('#ffffff', 0.22));
    return yn;
  }
  // しめ縄と紙垂
  function shimenawa(c, x0, x1, y, s) {
    var mx = (x0 + x1) / 2, i, t, x, yt, yb, k;
    c.fillStyle = '#dcc680';
    c.beginPath();
    c.moveTo(x0, y);
    c.quadraticCurveTo(mx, y + 9 * s, x1, y);
    c.quadraticCurveTo(mx, y + 27 * s, x0, y);
    c.fill();
    c.strokeStyle = rgba('#8a6d2a', 0.55);
    c.lineWidth = 1 * s;
    c.beginPath();
    for (i = 1; i < 16; i++) {
      t = i / 16;
      x = x0 + (x1 - x0) * t;
      yt = y + 2 * 9 * s * t * (1 - t);
      yb = y + 2 * 27 * s * t * (1 - t);
      c.moveTo(x - 3 * s, yt);
      c.lineTo(x + 3 * s, yb);
    }
    c.stroke();
    for (i = 0; i < 7; i++) {
      t = (i + 1) / 8;
      x = x0 + (x1 - x0) * t;
      yb = y + 2 * 27 * s * t * (1 - t) - 1 * s;
      if (i % 2 === 1) { // わらのさがり
        poly(c, [x - 2 * s, yb, x + 2 * s, yb, x + 3.4 * s, yb + 11 * s, x - 3.4 * s, yb + 11 * s], '#cdb467');
      } else { // 紙垂
        c.fillStyle = '#ffffff';
        for (k = 0; k < 3; k++) c.fillRect(x - 2.6 * s + (k % 2) * 2.6 * s, yb + k * 5 * s, 4.6 * s, 5.2 * s);
        c.fillStyle = rgba('#8090b0', 0.3);
        for (k = 0; k < 3; k++) c.fillRect(x - 2.6 * s + (k % 2) * 2.6 * s + 3.4 * s, yb + k * 5 * s, 1.2 * s, 5.2 * s);
      }
    }
  }
  // 門松
  function kadomatsu(c, x, base, s) {
    var hts = [35, 28, 21], xs = [-0.5, -5.4, 4.6], i, bx, top, w = 5.4 * s;
    fillEll(c, x + 2 * s, base, 13 * s, 2.6 * s, rgba('#000000', 0.15));
    // うしろの松
    spindle(c, x, base - 12 * s, 17 * s, 5 * s, -2.5, '#2c6444');
    spindle(c, x, base - 12 * s, 17 * s, 5 * s, -0.64, '#2c6444');
    spindle(c, x, base - 13 * s, 15 * s, 5 * s, -2.0, '#3d7a52');
    spindle(c, x, base - 13 * s, 15 * s, 5 * s, -1.14, '#3d7a52');
    for (i = 0; i < 3; i++) {
      bx = x + xs[i] * s;
      top = base - hts[i] * s;
      c.fillStyle = hgrad(c, bx - w / 2, bx + w / 2, [[0, '#8fcb78'], [0.4, '#5fa352'], [1, '#3b7a3e']]);
      c.beginPath();
      c.moveTo(bx - w / 2, base - 10 * s);
      c.lineTo(bx - w / 2, top + 5 * s);
      c.lineTo(bx + w / 2, top);
      c.lineTo(bx + w / 2, base - 10 * s);
      c.closePath();
      c.fill();
      fillEll(c, bx, top + 2.6 * s, 3.5 * s, 1.5 * s, '#eef2c2', -0.74);
      c.fillStyle = rgba('#234a2a', 0.5);
      c.fillRect(bx - w / 2, top + (hts[i] - 10) * 0.5 * s + 4 * s, w, 0.9 * s);
    }
    // こも
    c.fillStyle = hgrad(c, x - 10 * s, x + 10 * s, [[0, '#dcc083'], [0.5, '#c9a868'], [1, '#a5854d']]);
    c.fillRect(x - 9.5 * s, base - 13 * s, 19 * s, 13 * s);
    c.fillStyle = '#5d4a28';
    c.fillRect(x - 9.5 * s, base - 10.4 * s, 19 * s, 1.3 * s);
    c.fillRect(x - 9.5 * s, base - 4.2 * s, 19 * s, 1.3 * s);
    // 手前の松・南天・梅
    spindle(c, x - 3 * s, base - 12 * s, 13 * s, 4.4 * s, -2.9, '#356f4b');
    spindle(c, x + 3 * s, base - 12 * s, 13 * s, 4.4 * s, -0.24, '#356f4b');
    fillEll(c, x - 6 * s, base - 14.5 * s, 1.7 * s, 1.7 * s, '#d8362e');
    fillEll(c, x - 3.6 * s, base - 15.6 * s, 1.7 * s, 1.7 * s, '#e24a3a');
    fillEll(c, x - 4.4 * s, base - 12.8 * s, 1.7 * s, 1.7 * s, '#c92a28');
    fillEll(c, x + 5.5 * s, base - 14.5 * s, 2.6 * s, 2.6 * s, '#fff6f2');
    fillEll(c, x + 5.5 * s, base - 14.5 * s, 0.9 * s, 0.9 * s, '#f2c14e');
  }
  // 紅白の梅の木
  function plumTree(c, x, base, s, seed, flip) {
    var r = RNG(seed), f = flip ? -1 : 1, bi, i, k, b, n, t, px, py, rr, col;
    var br = [
      [9, 0, 0, -8, -28, -2, -52, -16, -78, -12, -110],
      [5, -8, -28, -30, -44, -46, -66, -42, -92],
      [4.5, -2, -52, 14, -72, 10, -100],
      [3.6, -16, -78, -38, -92, -58, -98],
      [3.2, -30, -44, -52, -48, -70, -62],
      [2.6, -46, -66, -64, -80],
      [2.6, -12, -110, -26, -124]
    ];
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#4a342c';
    for (bi = 0; bi < br.length; bi++) {
      b = br[bi];
      c.lineWidth = b[0] * s;
      c.beginPath();
      c.moveTo(x + f * b[1] * s, base + b[2] * s);
      for (i = 3; i < b.length; i += 2) c.lineTo(x + f * b[i] * s, base + b[i + 1] * s);
      c.stroke();
    }
    for (bi = 0; bi < br.length; bi++) {
      b = br[bi];
      for (i = 3; i < b.length; i += 2) {
        n = bi === 0 && i < 7 ? 2 : 6;
        for (k = 0; k < n; k++) {
          t = r();
          px = x + f * (b[i - 2] + (b[i] - b[i - 2]) * t + (r() - 0.5) * 12) * s;
          py = base + (b[i - 1] + (b[i + 1] - b[i - 1]) * t + (r() - 0.5) * 12) * s;
          rr = (2.4 + r() * 1.6) * s;
          t = r();
          col = t < 0.5 ? '#dd4b63' : (t < 0.78 ? '#fff4f1' : '#f4a3b6');
          fillEll(c, px, py, rr, rr, col);
          fillEll(c, px, py, rr * 0.34, rr * 0.34, t < 0.5 ? '#ffd27a' : '#f2c14e');
        }
      }
    }
  }
  // 社殿
  function shrine(c, cx, base, s) {
    var i, x;
    c.fillStyle = '#bdb6a8';
    c.fillRect(cx - 68 * s, base - 6 * s, 136 * s, 6 * s);
    c.fillStyle = '#a69f92';
    c.fillRect(cx - 68 * s, base - 2 * s, 136 * s, 2 * s);
    // 壁
    c.fillStyle = '#f1e8d8';
    c.fillRect(cx - 54 * s, base - 36 * s, 108 * s, 30 * s);
    c.fillStyle = '#6a4a3a';
    c.fillRect(cx - 54 * s, base - 16 * s, 108 * s, 10 * s);
    // 格子
    c.fillStyle = rgba('#5a4034', 0.5);
    for (x = -48; x <= 48; x += 6) if (Math.abs(x) > 16) c.fillRect(cx + x * s - 0.5 * s, base - 33 * s, 1 * s, 16 * s);
    // 入口
    c.fillStyle = '#3d2c2a';
    c.fillRect(cx - 14 * s, base - 34 * s, 28 * s, 28 * s);
    glow(c, cx, base - 18 * s, 14 * s, '#ffd27a', 0.45);
    // 柱
    for (i = -3; i <= 3; i++) {
      if (i === 0) continue;
      x = cx + (i < 0 ? i * 18 + 4 : i * 18 - 4) * s;
      c.fillStyle = '#c0503a';
      c.fillRect(x - 2.2 * s, base - 37 * s, 4.4 * s, 31 * s);
      c.fillStyle = '#8f3528';
      c.fillRect(x + 0.6 * s, base - 37 * s, 1.6 * s, 31 * s);
    }
    c.fillStyle = '#a84030';
    c.fillRect(cx - 58 * s, base - 39 * s, 116 * s, 4 * s);
    // 階段
    for (i = 0; i < 3; i++) {
      c.fillStyle = i % 2 ? '#b3ac9f' : '#c9c2b5';
      c.fillRect(cx - (20 + i * 3) * s, base - (9 - i * 3) * s, (40 + i * 6) * s, 3 * s);
    }
    // 屋根
    c.fillStyle = '#3c2a26';
    c.beginPath();
    c.moveTo(cx - 76 * s, base - 43 * s);
    c.quadraticCurveTo(cx, base - 36 * s, cx + 76 * s, base - 43 * s);
    c.lineTo(cx + 62 * s, base - 37 * s);
    c.lineTo(cx - 62 * s, base - 37 * s);
    c.closePath();
    c.fill();
    c.fillStyle = vgrad(c, base - 80 * s, base - 40 * s, [[0, '#6f8a86'], [1, '#4b5f62']]);
    c.beginPath();
    c.moveTo(cx - 80 * s, base - 46 * s);
    c.quadraticCurveTo(cx - 46 * s, base - 50 * s, cx - 34 * s, base - 77 * s);
    c.lineTo(cx + 34 * s, base - 77 * s);
    c.quadraticCurveTo(cx + 46 * s, base - 50 * s, cx + 80 * s, base - 46 * s);
    c.quadraticCurveTo(cx, base - 37 * s, cx - 80 * s, base - 46 * s);
    c.fill();
    // 屋根のすじ
    c.strokeStyle = rgba('#2f4042', 0.28);
    c.lineWidth = 0.8 * s;
    c.beginPath();
    for (i = -7; i <= 7; i++) {
      c.moveTo(cx + i * 4.6 * s, base - 76 * s);
      c.quadraticCurveTo(cx + i * 7 * s, base - 58 * s, cx + i * 10.4 * s, base - 43.5 * s);
    }
    c.stroke();
    // 千鳥破風
    poly(c, [cx - 19 * s, base - 47 * s, cx, base - 64 * s, cx + 19 * s, base - 47 * s], '#58706f');
    poly(c, [cx - 13 * s, base - 47 * s, cx, base - 59 * s, cx + 13 * s, base - 47 * s], '#efe6d6');
    fillEll(c, cx, base - 52 * s, 2 * s, 2 * s, '#e3b548');
    // 大棟
    c.fillStyle = '#39494b';
    c.fillRect(cx - 38 * s, base - 81 * s, 76 * s, 5 * s);
    c.fillStyle = '#e3b548';
    c.fillRect(cx - 38 * s, base - 81 * s, 3 * s, 5 * s);
    c.fillRect(cx + 35 * s, base - 81 * s, 3 * s, 5 * s);
    fillEll(c, cx - 78 * s, base - 46 * s, 1.6 * s, 1.6 * s, '#e3b548');
    fillEll(c, cx + 78 * s, base - 46 * s, 1.6 * s, 1.6 * s, '#e3b548');
  }

  /* ---------- 1. 朝の境内 ---------- */

  function paintJinja(c, W, H, hz, s) {
    var hw = Math.min(W * 0.29, 120 * s), cx = W / 2, yn;
    function Y(k) { return hz - k * s; }
    c.fillStyle = vgrad(c, 0, hz, [[0, '#9cc6e8'], [0.45, '#cfe2ef'], [0.8, '#f8e4d0'], [1, '#fdefdc']]);
    c.fillRect(0, 0, W, hz + 1);
    glow(c, W * 0.80, Y(46), 180 * s, '#fff0bd', 0.9);
    glow(c, W * 0.80, Y(46), 46 * s, '#ffffff', 0.85);
    cloudPuff(c, W * 0.22, Y(150), 90 * s, rgba('#ffffff', 0.75));
    cloudPuff(c, W * 0.62, Y(168), 60 * s, rgba('#ffffff', 0.6));
    hills(c, W, hz, Y(74), 22 * s, 21, '#bcd0d8');
    hills(c, W, hz, Y(52), 16 * s, 22, '#a9c3c4');
    cedars(c, W, hz, 64 * s, 11 * s, 23, '#8fb0a6');
    cedars(c, W, hz, 44 * s, 9 * s, 24, '#789d90');
    // もやで奥を引っこめる
    c.fillStyle = vgrad(c, Y(60), hz, [[0, rgba('#fdf1e0', 0)], [1, rgba('#fdf1e0', 0.75)]]);
    c.fillRect(0, Y(60), W, 60 * s);
    shrine(c, cx, Y(1), s * Math.min(1, hw / (104 * s)));
    c.fillStyle = vgrad(c, Y(90), hz, [[0, rgba('#fbeedd', 0.10)], [1, rgba('#fbeedd', 0.42)]]);
    c.fillRect(cx - 90 * s, Y(90), 180 * s, 90 * s);

    // 地面: 玉砂利と石畳の参道
    groundBase(c, W, H, hz, [[0, '#d8ccb5'], [0.3, '#c6b89d'], [1, '#aa9a80']]);
    speckle(c, W, H, hz, 31, 520, '#8c7c62', '#fff8e8', 0.20);
    pathStrip(c, W, H, hz, hw * 0.42, W * 0.66, rgba('#c9c5bc', 0.62));
    paving(c, W, H, hz, { half: W * 0.66, cw: W * 0.22, dz: 0.34, hex: '#5e564c', a: 0.24, lw: 1 });
    blobs(c, W, H, hz, 33, 12, '#5a6a7a', 0.10, true);
    glow(c, W * 0.80, hz + 4 * s, 150 * s, '#fff3c8', 0.22);
    haze(c, W, hz, (H - hz) * 0.22, '#fdf1e0', 0.38);

    // 奥の石灯ろう
    ishidoro(c, cx - hw * 0.62, hz + 4 * s, s * 0.5, { col: '#b7b2a6', shade: '#9f9a8e' });
    ishidoro(c, cx + hw * 0.62, hz + 4 * s, s * 0.5, { col: '#b7b2a6', shade: '#9f9a8e' });
    // 松と梅
    pine(c, W * 0.02, hz + 12 * s, s * 1.12, { lean: 0.5 });
    pine(c, W * 0.90, hz + 2 * s, s * 0.7, { lean: -0.3, dark: '#3b6853', mid: '#4f8466', lite: '#86b088' });
    plumTree(c, W * 0.985, hz + 14 * s, s * 1.04, 41, false);
    // 鳥居としめ縄
    fillEll(c, cx, hz + 13 * s, hw + 30 * s, 5 * s, rgba('#3a3040', 0.10));
    yn = torii(c, cx, hz + 12 * s, hw, 162 * s, s);
    shimenawa(c, cx - hw + 10 * s, cx + hw - 10 * s, yn + 11 * s, s);
    // 手前の石灯ろうと門松
    ishidoro(c, W * 0.105, hz + 30 * s, s * 1.0, { moss: true });
    ishidoro(c, W * 0.895, hz + 30 * s, s * 1.0, { moss: true });
    kadomatsu(c, cx - hw + 25 * s, hz + 18 * s, s * 0.95);
    kadomatsu(c, cx + hw - 25 * s, hz + 18 * s, s * 0.95);
    bottomShade(c, W, H, '#4a3a2c', 0.30);
  }

  /* ---------- 2. 雪の庭 ---------- */

  function nanten(c, x, base, s, seed) {
    var r = RNG(seed), i, k, a, len, tx, ty;
    for (i = 0; i < 6; i++) {
      a = -Math.PI / 2 + (i - 2.5) * 0.3 + (r() - 0.5) * 0.1;
      len = (24 + r() * 14) * s;
      tx = x + Math.cos(a) * len;
      ty = base + Math.sin(a) * len;
      c.strokeStyle = '#5a4030';
      c.lineWidth = 1.2 * s;
      c.beginPath();
      c.moveTo(x, base);
      c.quadraticCurveTo(x + Math.cos(a) * len * 0.5, base + Math.sin(a) * len * 0.7, tx, ty);
      c.stroke();
      for (k = 0; k < 5; k++) {
        spindle(c, x + (tx - x) * (0.45 + k * 0.12), base + (ty - base) * (0.45 + k * 0.12), 8 * s, 2.4 * s, a + (k % 2 ? 1 : -1) * 1.0, k % 3 ? '#3d7a4c' : '#7a5a3a');
      }
      if (i % 2 === 0) {
        for (k = 0; k < 9; k++) {
          fillEll(c, tx + (r() - 0.5) * 8 * s, ty + r() * 8 * s, 1.9 * s, 1.9 * s, k % 3 ? '#d8322e' : '#ee5a48');
        }
        fillEll(c, tx, ty - 1 * s, 5.5 * s, 2.2 * s, '#f6f9fd');
      }
    }
  }
  function paintYuki(c, W, H, hz, s) {
    var r = RNG(51), i, x, y, rr, f, x0, xe, hb;
    function Y(k) { return hz - k * s; }
    c.fillStyle = vgrad(c, 0, hz, [[0, '#9aa7bd'], [0.5, '#c2cad8'], [1, '#e9edf2']]);
    c.fillRect(0, 0, W, hz + 1);
    glow(c, W * 0.62, Y(150), 190 * s, '#ffffff', 0.4);
    hills(c, W, hz, Y(96), 20 * s, 52, '#c9d1dd');
    // 遠くの雪の木立
    for (i = 0; i < 16; i++) {
      x = (i + r() * 0.8) * W / 14;
      rr = (16 + r() * 16) * s;
      y = Y(50 + r() * 22);
      fillEll(c, x, y, rr * 0.9, rr, '#b3bfcf');
      fillEll(c, x - rr * 0.1, y - rr * 0.35, rr * 0.75, rr * 0.55, '#dbe2ec');
    }
    for (i = 0; i < 12; i++) {
      x = (i + r() * 0.8) * W / 10;
      rr = (14 + r() * 12) * s;
      y = Y(36 + r() * 10);
      fillEll(c, x, y, rr, rr * 0.9, '#9fafc2');
      fillEll(c, x - rr * 0.1, y - rr * 0.4, rr * 0.8, rr * 0.45, '#e6ebf2');
    }
    c.fillStyle = vgrad(c, Y(70), hz, [[0, rgba('#e9edf2', 0)], [1, rgba('#e9edf2', 0.6)]]);
    c.fillRect(0, Y(70), W, 70 * s);

    // 地面: 雪
    groundBase(c, W, H, hz, [[0, '#d3dcea'], [0.3, '#bfcbdc'], [1, '#9cadc6']]);
    hb = H - hz;
    for (i = 0; i < 14; i++) { // 雪のうねり
      f = 0.06 + r() * 0.8;
      x = r();
      x = x < 0.5 ? x * 0.6 : 1 - (1 - x) * 0.6;
      rr = (20 + 80 * f) * (0.7 + r() * 0.6);
      fillEll(c, x * W + rr * 0.06, hz + hb * f + rr * 0.07, rr, rr * 0.16, rgba('#8ea2c2', 0.20));
      fillEll(c, x * W, hz + hb * f, rr, rr * 0.15, rgba('#f4f7fb', 0.50));
    }
    for (i = 0; i < 9; i++) { // 飛び石
      f = 1 / (1 + i * 0.42);
      y = hz + hb * 1.02 * f;
      if (y > H + 10) continue;
      rr = 6 + 36 * f * (W / 360);
      x = W / 2 + ((i % 2) ? -1 : 1) * 14 * f * (W / 360);
      fillEll(c, x + rr * 0.06, y + rr * 0.07, rr * 1.05, rr * 0.32, rgba('#6f82a4', 0.30));
      fillEll(c, x, y, rr, rr * 0.3, rgba('#7c8aa2', 0.55));
      fillEll(c, x - rr * 0.08, y - rr * 0.07, rr * 0.86, rr * 0.21, rgba('#eef3f9', 0.80));
    }
    speckle(c, W, H, hz, 53, 160, '#8ea2c2', '#ffffff', 0.25);
    haze(c, W, hz, hb * 0.2, '#eef1f5', 0.42);
    glow(c, W * 0.2, hz + 26 * s, 120 * s, '#ffd58a', 0.16);

    // 竹垣
    x0 = W * 0.40;
    c.fillStyle = vgrad(c, Y(42), hz + 3 * s, [[0, '#c2ab78'], [1, '#9c855a']]);
    c.fillRect(x0, Y(42), W - x0, 45 * s);
    c.strokeStyle = rgba('#5f4c2c', 0.32);
    c.lineWidth = 0.9 * s;
    c.beginPath();
    for (x = x0; x < W; x += 4.6 * s) { c.moveTo(x, Y(42)); c.lineTo(x, hz + 3 * s); }
    c.stroke();
    for (i = 0; i < 3; i++) {
      y = Y(35 - i * 15);
      c.fillStyle = '#8a7448';
      c.fillRect(x0, y, W - x0, 3.4 * s);
      c.fillStyle = rgba('#fff2c8', 0.35);
      c.fillRect(x0, y, W - x0, 1 * s);
      c.fillStyle = '#2f2a26';
      for (x = x0 + 9 * s; x < W; x += 24 * s) c.fillRect(x, y - 0.6 * s, 2.2 * s, 4.6 * s);
    }
    c.fillStyle = '#f6f9fd';
    c.beginPath();
    for (x = x0; x < W + 10; x += 9 * s) ell(c, x, Y(42) - 1 * s, (6 + r() * 4) * s, (3 + r() * 2.5) * s);
    c.fill();
    c.fillStyle = rgba('#9db1cf', 0.5);
    c.fillRect(x0, Y(42) + 1 * s, W - x0, 1.4 * s);
    fillEll(c, (x0 + W) / 2, hz + 3 * s, (W - x0) / 2, 4 * s, '#eef2f8');

    // 松・灯ろう・南天
    pine(c, W * 0.86, hz + 10 * s, s * 1.12, { snow: true, lean: -0.35, dark: '#27503f', mid: '#356a50' });
    fillEll(c, W * 0.86, hz + 10 * s, 20 * s, 4.5 * s, '#eef2f8');
    nanten(c, W * 0.71, hz + 12 * s, s, 55);
    fillEll(c, W * 0.71, hz + 12 * s, 11 * s, 3 * s, '#eef2f8');
    ishidoro(c, W * 0.57, hz + 14 * s, s * 0.92, { snow: true, lit: true, col: '#a3a7ad', shade: '#868b93' });

    // 家のはし(雪の屋根・障子の灯り・縁側)
    xe = W * 0.345;
    c.fillStyle = '#2b262a';
    c.fillRect(0, Y(15), xe + 12 * s, 15 * s);
    c.fillStyle = '#5b4636';
    for (x = W * 0.06; x < xe + 10 * s; x += W * 0.11) c.fillRect(x, Y(15), 3.5 * s, 15 * s);
    c.fillStyle = '#e4ddd0';
    c.fillRect(0, Y(100), xe, 16 * s);
    c.fillStyle = '#6b4d36';
    c.fillRect(0, Y(86), xe, 66 * s);
    // 障子
    f = (xe - 4 * s) / 4;
    for (i = 0; i < 4; i++) {
      x = 1 * s + i * f;
      c.fillStyle = vgrad(c, Y(83), Y(33), [[0, '#fff1c9'], [1, '#ffd78f']]);
      c.fillRect(x + 1.5 * s, Y(83), f - 3 * s, 50 * s);
      c.fillStyle = '#7c5a3f';
      c.fillRect(x + 1.5 * s, Y(32), f - 3 * s, 11 * s);
      c.strokeStyle = rgba('#8a6444', 0.7);
      c.lineWidth = 0.8 * s;
      c.beginPath();
      c.moveTo(x + f / 3 + 0.5 * s, Y(83)); c.lineTo(x + f / 3 + 0.5 * s, Y(33));
      c.moveTo(x + f * 2 / 3 - 0.5 * s, Y(83)); c.lineTo(x + f * 2 / 3 - 0.5 * s, Y(33));
      for (y = 73; y > 34; y -= 10) { c.moveTo(x + 1.5 * s, Y(y)); c.lineTo(x + f - 1.5 * s, Y(y)); }
      c.stroke();
    }
    glow(c, xe * 0.5, Y(56), 100 * s, '#ffd58a', 0.30);
    c.fillStyle = '#5a4030';
    c.fillRect(xe - 3 * s, Y(102), 7 * s, 84 * s);
    c.fillStyle = rgba('#000000', 0.2);
    c.fillRect(xe + 1 * s, Y(102), 3 * s, 84 * s);
    // 縁側
    c.fillStyle = '#a67f55';
    c.fillRect(0, Y(20), xe + 16 * s, 5.5 * s);
    c.fillStyle = '#c59c6c';
    c.fillRect(0, Y(20), xe + 16 * s, 1.6 * s);
    fillEll(c, xe + 9 * s, Y(21), 8 * s, 2.6 * s, '#f6f9fd');
    // 軒のかげと屋根の雪
    c.fillStyle = '#3a302c';
    poly(c, [0, Y(108), W * 0.42, Y(108), W * 0.405, Y(100), 0, Y(100)], '#3a302c');
    c.fillStyle = vgrad(c, Y(158), Y(104), [[0, '#ffffff'], [1, '#cbd6e6']]);
    c.beginPath();
    c.moveTo(0, Y(158));
    c.lineTo(W * 0.31, Y(158));
    c.quadraticCurveTo(W * 0.36, Y(150), W * 0.45, Y(106));
    c.lineTo(0, Y(106));
    c.closePath();
    c.fill();
    c.fillStyle = '#f8fafd';
    c.beginPath();
    for (x = 0; x < W * 0.44; x += 10 * s) ell(c, x, Y(107), (7 + r() * 3) * s, (4 + r() * 3) * s);
    c.fill();
    c.fillStyle = rgba('#93a8c8', 0.45);
    c.beginPath();
    for (x = 4 * s; x < W * 0.43; x += 10 * s) ell(c, x, Y(103.4), 6 * s, 1.5 * s);
    c.fill();
    // つらら
    c.fillStyle = rgba('#eaf2fb', 0.9);
    c.beginPath();
    for (x = 8 * s; x < W * 0.41; x += (6 + r() * 9) * s) {
      c.moveTo(x - 1.1 * s, Y(101.5));
      c.lineTo(x + 1.1 * s, Y(101.5));
      c.lineTo(x, Y(101.5 - 4 - r() * 8));
      c.closePath();
    }
    c.fill();
    // 雪うさぎ(お盆の上)
    x = xe * 0.80;
    c.fillStyle = '#5a1f22';
    c.fillRect(x - 14 * s, Y(22), 28 * s, 2.2 * s);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.save(); c.translate(x, Y(22)); c.scale(1, 0.74); c.arc(0, 0, 10 * s, Math.PI, 0); c.restore();
    c.closePath();
    c.fill();
    c.fillStyle = rgba('#a9b9d3', 0.55);
    c.beginPath();
    c.save(); c.translate(x + 2.5 * s, Y(22)); c.scale(1, 0.5); c.arc(0, 0, 7.5 * s, Math.PI, 0); c.restore();
    c.closePath();
    c.fill();
    spindle(c, x - 2 * s, Y(27.6), 8 * s, 2.3 * s, -0.5, '#3f7d4c');
    spindle(c, x - 4 * s, Y(27), 8 * s, 2.3 * s, -0.15, '#2f6a40');
    fillEll(c, x - 6.6 * s, Y(24.6), 1.2 * s, 1.2 * s, '#d8322e');
    // くつぬぎ石
    fillEll(c, xe * 0.5, hz + 7 * s, 27 * s, 6.5 * s, '#8a909b');
    fillEll(c, xe * 0.5 - 2 * s, hz + 5 * s, 25 * s, 4.6 * s, '#f1f5fa');
    bottomShade(c, W, H, '#3a4a66', 0.32);
  }

  /* ---------- 3. 夕焼けの土手 ---------- */

  function susuki(c, x, base, s, seed, n) {
    var r = RNG(seed), i, a, len, tx, ty;
    for (i = 0; i < n; i++) {
      a = -Math.PI / 2 + (r() - 0.5) * 1.0;
      len = (46 + r() * 40) * s;
      tx = x + Math.cos(a) * len + (r() - 0.5) * 10 * s;
      ty = base + Math.sin(a) * len;
      c.strokeStyle = i % 3 ? '#6e6238' : '#b9974c';
      c.lineWidth = 1.1 * s;
      c.beginPath();
      c.moveTo(x + (r() - 0.5) * 8 * s, base);
      c.quadraticCurveTo(x + Math.cos(a) * len * 0.3, base - len * 0.6, tx, ty);
      c.stroke();
      if (i % 2 === 0) {
        spindle(c, tx, ty, 17 * s, 3 * s, a + (a > -Math.PI / 2 ? 0.9 : -0.9), i % 4 ? '#f3dcaa' : '#ffeec4');
      }
    }
  }
  function paintDote(c, W, H, hz, s) {
    var r = RNG(71), x, w, h, i, y, sx = W * 0.66, col = '#553a6c', k;
    function Y(v) { return hz - v * s; }
    c.fillStyle = vgrad(c, 0, hz, [[0, '#3b3270'], [0.28, '#84488a'], [0.52, '#d65b78'], [0.74, '#f48f55'], [0.9, '#ffc673'], [1, '#ffd98c']]);
    c.fillRect(0, 0, W, hz + 1);
    glow(c, sx, Y(72), 210 * s, '#ffd27a', 0.85);
    // 夕日
    c.fillStyle = (function () {
      var g = c.createRadialGradient(sx, Y(72), 0, sx, Y(72), 36 * s);
      g.addColorStop(0, '#fffbe2'); g.addColorStop(0.7, '#ffe08a'); g.addColorStop(1, '#ffc866');
      return g;
    })();
    c.beginPath();
    c.arc(sx, Y(72), 36 * s, 0, TAU);
    c.fill();
    // たなびく雲
    for (i = 0; i < 6; i++) {
      x = r() * W;
      y = Y(104 + r() * 76);
      w = (70 + r() * 90) * s;
      fillEll(c, x, y, w * 0.5, w * 0.05, rgba('#7a4688', 0.45));
      fillEll(c, x + w * 0.05, y + w * 0.022, w * 0.46, w * 0.03, rgba('#ffb08a', 0.7));
    }
    // 遠くの山と町
    hills(c, W, Y(42), Y(60), 13 * s, 72, '#8a5684');
    c.fillStyle = col;
    for (x = -6; x < W + 6; x += w) {
      w = (8 + r() * 14) * s;
      h = (5 + r() * 15) * s;
      k = r();
      c.fillStyle = col;
      c.fillRect(x, Y(43) - h, w + 0.6, h + 2 * s);
      if (k < 0.4) poly(c, [x - 1.5 * s, Y(43) - h, x + w / 2, Y(43) - h - 5 * s, x + w + 1.5 * s, Y(43) - h], col);
      else if (k > 0.86) fillEll(c, x + w / 2, Y(43) - h, w * 0.7, 7 * s, col);
      if (r() < 0.55) {
        c.fillStyle = rgba('#ffe29a', 0.9);
        c.fillRect(x + w * 0.25, Y(43) - h * 0.6, 2 * s, 2 * s);
        if (r() < 0.5) c.fillRect(x + w * 0.62, Y(43) - h * 0.35, 2 * s, 1.8 * s);
      }
    }
    c.fillStyle = col;
    c.fillRect(W * 0.27, Y(92), 3.6 * s, 50 * s); // 銭湯のえんとつ
    c.fillRect(W * 0.27 - 0.8 * s, Y(93), 5.2 * s, 2.4 * s);
    c.strokeStyle = rgba('#553a6c', 0.8);
    c.lineWidth = 1 * s;
    c.beginPath();
    for (x = W * 0.06; x < W; x += 62 * s) { // 電柱
      c.moveTo(x, Y(42)); c.lineTo(x, Y(74));
      c.moveTo(x - 4 * s, Y(70)); c.lineTo(x + 4 * s, Y(70));
    }
    c.stroke();
    c.strokeStyle = rgba('#553a6c', 0.45);
    c.lineWidth = 0.6 * s;
    c.beginPath();
    for (x = W * 0.06; x < W; x += 62 * s) { c.moveTo(x, Y(70)); c.quadraticCurveTo(x + 31 * s, Y(64), x + 62 * s, Y(70)); }
    c.stroke();
    c.fillStyle = '#463058';
    c.fillRect(0, Y(44), W, 5 * s);
    // 川
    c.fillStyle = vgrad(c, Y(40), Y(8), [[0, '#f9ad70'], [0.5, '#ea8468'], [1, '#b0638c']]);
    c.fillRect(0, Y(40), W, 34 * s);
    c.fillStyle = vgrad(c, Y(40), Y(30), [[0, rgba('#463058', 0.45)], [1, rgba('#463058', 0)]]);
    c.fillRect(0, Y(40), W, 10 * s);
    for (i = 0; i < 11; i++) { // 夕日の道
      w = (9 + i * 3.6 + r() * 10) * s;
      c.fillStyle = rgba('#fff3c2', 0.9 - i * 0.055);
      c.fillRect(sx - w / 2 + (r() - 0.5) * 6 * s, Y(39.5 - i * 2.9), w, 1.3 * s);
    }
    for (i = 0; i < 26; i++) { // さざ波
      c.fillStyle = rgba(r() < 0.5 ? '#ffd9a8' : '#8a4f86', 0.35);
      c.fillRect(r() * W, Y(38 - r() * 28), (6 + r() * 14) * s, 0.9 * s);
    }
    // 素朴な木の橋
    c.fillStyle = '#3c2a4e';
    c.fillRect(-4, Y(37), W * 0.43, 3 * s);
    c.fillRect(-4, Y(44), W * 0.43, 1.3 * s);
    for (x = 4 * s; x < W * 0.43; x += 9 * s) c.fillRect(x, Y(44), 1.2 * s, 7 * s);
    for (x = 12 * s; x < W * 0.42; x += 27 * s) {
      poly(c, [x - 1.6 * s, Y(34), x + 1.6 * s, Y(34), x + 3 * s, Y(13), x, Y(13)], '#3c2a4e');
      poly(c, [x + 9 * s, Y(34), x + 12.2 * s, Y(34), x + 10.6 * s, Y(13), x + 7.6 * s, Y(13)], '#3c2a4e');
      c.fillRect(x, Y(26), 11 * s, 1.2 * s);
    }
    c.fillStyle = rgba('#3c2a4e', 0.25);
    c.fillRect(-4, Y(13), W * 0.43, 3 * s);

    // 地面: 土手の草と土の道
    groundBase(c, W, H, hz, [[0, '#c0a560'], [0.3, '#a59a5c'], [1, '#76794c']]);
    for (i = 0; i < 300; i++) {
      k = r();
      y = hz + (H - hz) * k;
      c.fillStyle = rgba(r() < 0.6 ? '#5c6234' : '#e2c878', 0.16 * (0.5 + k * 0.5));
      c.fillRect(r() * W, y, 1 + k, (2 + 7 * k));
    }
    pathStrip(c, W, H, hz, W * 0.06, W * 0.56, rgba('#cdb17c', 0.5));
    pathStrip(c, W, H, hz, W * 0.03, W * 0.20, rgba('#d8bf8e', 0.28));
    radials(c, W, H, hz, W * 0.19, '#5c5a30', 0.10, 1.4);
    speckle(c, W, H, hz, 73, 240, '#6a5a34', '#f2dca0', 0.18);
    glow(c, sx, hz + 2 * s, 170 * s, '#ffd27a', 0.38);
    haze(c, W, hz, (H - hz) * 0.25, '#ffcf80', 0.35);

    // 手前の岸の草
    c.fillStyle = vgrad(c, Y(13), hz + 4 * s, [[0, '#5a5234'], [1, '#8f8650']]);
    c.fillRect(0, Y(11), W, 15 * s);
    for (x = -2; x < W + 4; x += 2.6 * s) {
      h = (3 + r() * 8) * s;
      k = r();
      poly(c, [x - 1.6 * s, Y(10), x + (r() - 0.5) * 4 * s, Y(10) - h, x + 1.6 * s, Y(10)], k < 0.16 ? '#e0ae52' : (k < 0.5 ? '#4f4a2e' : '#665c38'));
    }
    c.fillStyle = vgrad(c, Y(6), hz + 6 * s, [[0, rgba('#c0a560', 0)], [1, rgba('#c0a560', 1)]]);
    c.fillRect(0, Y(6), W, 12 * s);
    for (i = 0; i < 26; i++) { // 左右の草むら(手前ほど大きい)
      k = 0.05 + r() * 0.9;
      x = r() < 0.5 ? r() * 0.16 * (0.4 + k) : 1 - r() * 0.16 * (0.4 + k);
      y = hz + (H - hz) * k;
      fillEll(c, x * W, y, (10 + 26 * k), (2 + 5 * k), rgba('#4f5530', 0.22));
      for (h = 0; h < 6; h++) spindle(c, x * W + (r() - 0.5) * 14 * (0.4 + k), y, (7 + 20 * k) * (0.7 + r() * 0.6), 1 + 1.6 * k, -Math.PI / 2 + (r() - 0.5) * 1.3, r() < 0.3 ? '#c9a850' : (r() < 0.5 ? '#5e6636' : '#737a42'));
    }
    susuki(c, W * 0.04, hz + 16 * s, s, 75, 13);
    susuki(c, W * 0.955, hz + 18 * s, s * 1.05, 76, 15);
    susuki(c, W * 0.16, hz + 6 * s, s * 0.55, 77, 8);
    bottomShade(c, W, H, '#33302a', 0.34);
  }

  /* ---------- 4. 夜の縁日 ---------- */

  function swag(W, hz, s, back) {
    if (back) return { x0: -8, y0: hz - 100 * s, cx: W / 2, cy: hz - 72 * s, x1: W + 8, y1: hz - 100 * s, n: 9, r: 6.2 * s };
    return { x0: -12, y0: hz - 156 * s, cx: W / 2, cy: hz - 108 * s, x1: W + 12, y1: hz - 156 * s, n: 8, r: 10.5 * s };
  }
  function stall(c, x, base, w, h, colA, seed) {
    var r = RNG(seed), n = Math.max(4, Math.round(w / (h * 0.12))), i, sw = (w + 8) / n, top = base - h, ay = top + h * 0.26, cy = base - h * 0.30;
    // 奥の明かり
    c.fillStyle = vgrad(c, ay, cy, [[0, '#ffe7a8'], [1, '#ffae58']]);
    c.fillRect(x, ay, w, cy - ay);
    // 品物(丸いもの・串)
    for (i = 0; i < 7; i++) {
      var gx = x + w * (0.1 + 0.8 * (i + r() * 0.6) / 7), gy = cy - h * (0.05 + r() * 0.12);
      c.fillStyle = '#7a4a2a';
      c.fillRect(gx - 0.4, gy, 0.8 + h * 0.004, h * 0.1);
      fillEll(c, gx, gy, h * 0.035, h * 0.035, ['#e2402f', '#f6c34a', '#f39ab0', '#7fc4d8'][i % 4]);
    }
    // はだか電球
    for (i = 0; i < 2; i++) {
      glow(c, x + w * (0.3 + i * 0.4), ay + h * 0.07, h * 0.16, '#fffbe0', 0.9);
    }
    // 柱
    c.fillStyle = '#2c1c22';
    c.fillRect(x - 1, ay, h * 0.03 + 1, base - ay);
    c.fillRect(x + w - h * 0.03, ay, h * 0.03 + 1, base - ay);
    // 台と布
    c.fillStyle = '#3d2226';
    c.fillRect(x - 2, cy, w + 4, base - cy);
    c.fillStyle = colA;
    c.fillRect(x - 2, cy, w + 4, (base - cy) * 0.62);
    c.fillStyle = rgba('#fff3da', 0.85);
    c.fillRect(x - 2, cy + (base - cy) * 0.2, w + 4, (base - cy) * 0.1);
    c.fillStyle = vgrad(c, cy, base, [[0, rgba('#1a1030', 0.05)], [1, rgba('#1a1030', 0.55)]]);
    c.fillRect(x - 2, cy, w + 4, base - cy);
    // 屋根(しま)
    for (i = 0; i < n; i++) {
      c.fillStyle = i % 2 ? '#efe0c2' : colA;
      poly(c, [x + w * i / n, top, x + w * (i + 1) / n + 0.5, top, x - 4 + sw * (i + 1) + 0.5, ay, x - 4 + sw * i, ay], c.fillStyle);
      c.beginPath();
      c.arc(x - 4 + sw * (i + 0.5), ay, sw * 0.5, 0, Math.PI);
      c.fill();
    }
    c.fillStyle = vgrad(c, top, ay + sw * 0.5, [[0, rgba('#1a1438', 0.5)], [1, rgba('#1a1438', 0.12)]]);
    c.fillRect(x - 5, top - 1, w + 10, ay - top + sw * 0.5 + 1);
    c.fillStyle = rgba('#ffe7a8', 0.5);
    c.fillRect(x - 4, ay - 1, w + 8, 1.2);
  }
  function nobori(c, x, base, s, col, flip) {
    var f = flip ? -1 : 1, top = base - 104 * s, w = 13 * s * f;
    c.fillStyle = '#2a1c24';
    c.fillRect(x - 0.8 * s, top, 1.6 * s, 104 * s);
    c.fillRect(x, top + 2 * s, w, 1.2 * s);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, top + 3 * s);
    c.lineTo(x + w, top + 3 * s);
    c.quadraticCurveTo(x + w * 1.25, top + 36 * s, x + w, top + 68 * s);
    c.lineTo(x, top + 66 * s);
    c.closePath();
    c.fill();
    c.fillStyle = rgba('#fff3da', 0.9);
    c.fillRect(Math.min(x, x + w), top + 9 * s, Math.abs(w), 3 * s);
    c.fillRect(Math.min(x, x + w), top + 56 * s, Math.abs(w), 3 * s);
    fillEll(c, x + w * 0.55, top + 33 * s, 4 * s, 4 * s, rgba('#fff3da', 0.9));
    c.fillStyle = hgrad(c, x, x + w, [[0, rgba('#150f30', 0.45)], [1, rgba('#150f30', 0.1)]]);
    c.fillRect(Math.min(x, x + w * 1.2), top + 3 * s, Math.abs(w) * 1.2, 66 * s);
  }
  function paintEnnichi(c, W, H, hz, s) {
    var r = RNG(91), i, x, y, t, q, k, mx = W * 0.2, my;
    function Y(v) { return hz - v * s; }
    c.fillStyle = vgrad(c, 0, hz, [[0, '#090d2c'], [0.5, '#19204f'], [0.82, '#3c2a58'], [1, '#77404a']]);
    c.fillRect(0, 0, W, hz + 1);
    for (i = 0; i < 60; i++) {
      c.fillStyle = rgba(r() < 0.8 ? '#ffffff' : '#ffe2a8', 0.25 + r() * 0.65);
      x = r() * W; y = r() * (hz - 70 * s); k = 0.5 + r() * 0.9;
      c.fillRect(x, y, k, k);
    }
    // 三日月
    my = Y(162);
    glow(c, mx, my, 34 * s, '#ffe9b0', 0.25);
    c.fillStyle = '#ffeab8';
    c.beginPath();
    c.arc(mx, my, 10 * s, -Math.PI * 0.62, Math.PI * 0.62);
    c.quadraticCurveTo(mx + 6.5 * s, my, mx + Math.cos(-Math.PI * 0.62) * 10 * s, my + Math.sin(-Math.PI * 0.62) * 10 * s);
    c.fill();
    // 奥の明るみと木立
    glow(c, W / 2, Y(6), 170 * s, '#ff9a4a', 0.55);
    for (i = 0; i < 14; i++) {
      x = (i + r() * 0.7) * W / 13;
      k = Math.abs(x - W / 2) / (W / 2);
      fillEll(c, x, Y(30 + k * 26 + r() * 12), (20 + r() * 14) * s, (20 + r() * 16) * s, '#121735');
    }
    c.fillStyle = '#121735';
    c.fillRect(0, Y(30), W, 30 * s);
    // 遠い社の屋根
    poly(c, [W / 2 - 30 * s, Y(30), W / 2 - 16 * s, Y(46), W / 2 + 16 * s, Y(46), W / 2 + 30 * s, Y(30)], '#1c1c3c');
    c.fillStyle = '#ffcf8a';
    c.fillRect(W / 2 - 14 * s, Y(30), 28 * s, 14 * s);
    c.fillStyle = '#2a1c2c';
    c.fillRect(W / 2 - 5 * s, Y(30), 1.4 * s, 14 * s);
    c.fillRect(W / 2 + 4 * s, Y(30), 1.4 * s, 14 * s);
    glow(c, W / 2, Y(14), 90 * s, '#ffc26a', 0.75);
    // 遠くの灯りのにじみ
    for (i = 0; i < 26; i++) {
      x = W / 2 + (r() - 0.5) * W * 0.62;
      y = Y(4 + r() * 34);
      k = (2 + r() * 4.5) * s;
      fillEll(c, x, y, k, k, rgba(['#ffb45a', '#ff7a4a', '#ffe2a0', '#ff9a8a'][i % 4], 0.22 + r() * 0.3));
    }
    // 奥へ続くちょうちん(点)
    for (k = -1; k <= 1; k += 2) {
      for (i = 0; i < 9; i++) {
        t = i / 8;
        x = W / 2 + k * (W * 0.30 - W * 0.26 * t);
        y = Y(58 - 34 * t);
        q = (3.4 - 2.4 * t) * s;
        glow(c, x, y, q * 3.4, '#ff9a5a', 0.5);
        fillEll(c, x, y, q * 0.8, q, i % 2 ? '#fff0c8' : '#ff5a3a');
      }
    }

    // 地面: 灯りで暖かい土と石畳
    groundBase(c, W, H, hz, [[0, '#b07a4e'], [0.28, '#8b5c42'], [1, '#553a3e']]);
    speckle(c, W, H, hz, 93, 320, '#3a2630', '#ffd9a0', 0.16);
    pathStrip(c, W, H, hz, W * 0.10, W * 0.62, rgba('#c79568', 0.20));
    paving(c, W, H, hz, { half: W * 0.62, cw: W * 0.2, dz: 0.36, hex: '#2e1c26', a: 0.20, lw: 1 });
    glow(c, W / 2, hz, 150 * s, '#ffd08a', 0.42);
    glow(c, W * 0.04, hz + 46 * s, 150 * s, '#ffb45a', 0.34);
    glow(c, W * 0.96, hz + 46 * s, 150 * s, '#ffb45a', 0.34);

    // 屋台(左右・奥から)
    stall(c, W * 0.335, hz + 3 * s, W * 0.085, 46 * s, '#3f6fb0', 101);
    stall(c, W * 0.58, hz + 3 * s, W * 0.085, 46 * s, '#c8452e', 102);
    nobori(c, W * 0.30, hz + 8 * s, s * 0.62, '#2f5f9a', false);
    nobori(c, W * 0.70, hz + 8 * s, s * 0.62, '#c03a2c', true);
    stall(c, W * 0.185, hz + 10 * s, W * 0.145, 72 * s, '#d0452f', 103);
    stall(c, W * 0.67, hz + 10 * s, W * 0.145, 72 * s, '#e0a23a', 104);
    nobori(c, W * 0.175, hz + 22 * s, s * 0.9, '#c8322a', true);
    nobori(c, W * 0.825, hz + 22 * s, s * 0.9, '#2f5f9a', false);
    stall(c, -W * 0.14, hz + 24 * s, W * 0.30, 112 * s, '#e0a23a', 105);
    stall(c, W * 0.84, hz + 24 * s, W * 0.30, 112 * s, '#3f6fb0', 106);
    // 屋台の前の明るみ
    glow(c, W * 0.05, hz + 30 * s, 60 * s, '#ffcf8a', 0.22);
    glow(c, W * 0.95, hz + 30 * s, 60 * s, '#ffcf8a', 0.22);
    // ちょうちんの綱(ちょうちんは動く飾りで描く)
    c.strokeStyle = rgba('#0c0a1c', 0.85);
    for (k = 1; k >= 0; k--) {
      q = swag(W, hz, s, k === 1);
      c.lineWidth = (k ? 0.7 : 1.1) * s;
      c.beginPath();
      c.moveTo(q.x0, q.y0);
      c.quadraticCurveTo(q.cx, q.cy, q.x1, q.y1);
      c.stroke();
    }
    bottomShade(c, W, H, '#150d22', 0.40);
  }

  /* ---------- 5. 初日の出の富士 ---------- */

  var FUJI = {};
  function fujiPts(W, hz, s) {
    var key = W + '|' + hz + '|' + s, pts, px, py, by, hw, cr, x, d;
    if (FUJI.key === key) return FUJI.pts;
    px = W * 0.40; py = hz - 152 * s; by = hz - 22 * s; hw = W * 0.80; cr = 9 * s;
    pts = [];
    for (x = px - hw; x < px - cr - 1; x += 5) {
      d = (px - cr - x) / (hw - cr);
      pts.push([x, py + (by - py) * (1 - Math.pow(1 - d, 1.9))]);
    }
    pts.push([px - cr, py]);
    pts.push([px - cr * 0.55, py - 2.4 * s]);
    pts.push([px - cr * 0.1, py - 0.8 * s]);
    pts.push([px + cr * 0.45, py - 2.8 * s]);
    pts.push([px + cr, py + 0.3 * s]);
    for (x = px + cr + 5; x <= px + hw; x += 5) {
      d = (x - px - cr) / (hw - cr);
      pts.push([x, py + (by - py) * (1 - Math.pow(1 - d, 1.9))]);
    }
    FUJI.key = key;
    FUJI.pts = pts;
    return pts;
  }
  function kasumi(c, x, y, w, h, fill) {
    c.fillStyle = fill;
    c.beginPath();
    stadium(c, x, y, w, h);
    stadium(c, x + w * 0.22, y + h * 0.82, w * 0.9, h);
    stadium(c, x - w * 0.12, y + h * 1.64, w * 0.66, h);
    c.fill();
  }
  function pineBranch(c, x0, y0, s) {
    var pads = [[36, 2, 24, 8], [66, 16, 25, 9], [20, 28, 22, 8], [92, 30, 18, 7], [52, 40, 20, 7], [4, 6, 20, 8]], i, p, cx, cy;
    c.lineCap = 'round';
    c.strokeStyle = '#3f2a22';
    c.lineWidth = 6 * s;
    c.beginPath();
    c.moveTo(x0 - 8 * s, y0 - 6 * s);
    c.quadraticCurveTo(x0 + 46 * s, y0 + 0 * s, x0 + 96 * s, y0 + 32 * s);
    c.stroke();
    c.lineWidth = 3 * s;
    c.beginPath();
    c.moveTo(x0 + 30 * s, y0 + 4 * s);
    c.quadraticCurveTo(x0 + 34 * s, y0 + 24 * s, x0 + 56 * s, y0 + 40 * s);
    c.moveTo(x0 + 6 * s, y0);
    c.lineTo(x0 + 20 * s, y0 + 26 * s);
    c.stroke();
    for (i = 0; i < pads.length; i++) {
      p = pads[i];
      cx = x0 + p[0] * s;
      cy = y0 + p[1] * s;
      c.fillStyle = '#1f4634';
      c.beginPath();
      ell(c, cx, cy + 1.5 * s, p[2] * s, p[3] * s * 1.1);
      ell(c, cx - p[2] * s * 0.45, cy - p[3] * s * 0.5, p[2] * s * 0.42, p[3] * s * 0.8);
      ell(c, cx + p[2] * s * 0.3, cy - p[3] * s * 0.7, p[2] * s * 0.46, p[3] * s * 0.8);
      c.fill();
      c.fillStyle = '#2f6247';
      c.beginPath();
      ell(c, cx, cy - 1 * s, p[2] * s * 0.9, p[3] * s * 0.75);
      ell(c, cx + p[2] * s * 0.3, cy - p[3] * s * 0.95, p[2] * s * 0.4, p[3] * s * 0.6);
      c.fill();
      fillEll(c, cx + p[2] * s * 0.18, cy - p[3] * s * 0.7, p[2] * s * 0.55, p[3] * s * 0.26, rgba('#f2c860', 0.7));
    }
  }
  function paintFuji(c, W, H, hz, s) {
    var r = RNG(111), pts = fujiPts(W, hz, s), i, x, y, sx = W * 0.72, sy = hz - 82 * s, px = W * 0.40, py = hz - 152 * s, ys, a, b, m, g;
    function Y(v) { return hz - v * s; }
    c.fillStyle = vgrad(c, 0, hz, [[0, '#7a2038'], [0.28, '#c53c2e'], [0.56, '#ee7f38'], [0.82, '#fbc25a'], [1, '#ffe7a0']]);
    c.fillRect(0, 0, W, hz + 1);
    for (i = 0; i < 90; i++) { // 金のちらし
      c.fillStyle = rgba('#ffe9a8', 0.18 + r() * 0.45);
      x = r() * W; y = r() * (hz - 60 * s);
      c.fillRect(x, y, (0.8 + r() * 1.8) * s, (0.8 + r() * 1.8) * s);
    }
    glow(c, sx, sy, 230 * s, '#fff0b0', 0.95);
    // 金のかすみ
    g = vgrad(c, Y(182), Y(150), [[0, rgba('#ffeeb2', 0.9)], [1, rgba('#eab84a', 0.8)]]);
    kasumi(c, W * 0.60, Y(180), W * 0.36, 9 * s, g);
    g = vgrad(c, Y(128), Y(100), [[0, rgba('#ffeeb2', 0.75)], [1, rgba('#eab84a', 0.6)]]);
    kasumi(c, W * 0.86, Y(126), W * 0.22, 7 * s, g);
    // 太陽
    g = c.createRadialGradient(sx, sy, 0, sx, sy, 32 * s);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#fff6c8'); g.addColorStop(1, '#ffd870');
    c.fillStyle = g;
    c.beginPath();
    c.arc(sx, sy, 32 * s, 0, TAU);
    c.fill();
    c.strokeStyle = rgba('#fff8d8', 0.6);
    c.lineWidth = 2 * s;
    c.beginPath();
    c.arc(sx, sy, 37 * s, 0, TAU);
    c.stroke();

    // 富士
    c.save();
    c.beginPath();
    c.moveTo(pts[0][0], hz + 20);
    for (i = 0; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.lineTo(pts[pts.length - 1][0], hz + 20);
    c.closePath();
    c.clip();
    c.fillStyle = vgrad(c, py, hz, [[0, '#45458a'], [0.45, '#6f5a97'], [0.8, '#c17c7c'], [1, '#f2b78a']]);
    c.fillRect(0, py - 6 * s, W, hz - py + 30);
    c.fillStyle = hgrad(c, px - W * 0.4, px + W * 0.1, [[0, rgba('#2a2c6a', 0.45)], [1, rgba('#2a2c6a', 0)]]);
    c.fillRect(0, py - 6 * s, W, hz - py + 30);
    glow(c, sx, sy + 20 * s, 190 * s, '#ffb27a', 0.75);
    // 山肌のすじ
    c.strokeStyle = rgba('#ffffff', 0.10);
    c.lineWidth = 1.2 * s;
    c.beginPath();
    for (i = -9; i <= 9; i++) {
      c.moveTo(px + i * 3 * s, py + 30 * s);
      c.quadraticCurveTo(px + i * 16 * s, py + 80 * s, px + i * 40 * s, py + 140 * s);
    }
    c.stroke();
    // 雪
    ys = py + 40 * s;
    a = -1; b = -1;
    for (i = 0; i < pts.length; i++) if (pts[i][1] <= ys) { if (a < 0) a = i; b = i; }
    c.beginPath();
    c.moveTo(pts[a][0] - 4 * s, ys);
    for (i = a; i <= b; i++) c.lineTo(pts[i][0], pts[i][1] - 1);
    c.lineTo(pts[b][0] + 4 * s, ys);
    m = 13;
    for (i = 1; i < m; i++) {
      x = pts[b][0] + (pts[a][0] - pts[b][0]) * i / m;
      y = (i % 2) ? ys + (9 + hs(i, 7) * 22) * s : ys - (2 + hs(i, 8) * 7) * s;
      c.lineTo(x + (hs(i, 9) - 0.5) * 4 * s + (x - px) * ((i % 2) ? 0.22 : 0), y);
    }
    c.closePath();
    c.fillStyle = '#fff8f0';
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = hgrad(c, px - 60 * s, px + 60 * s, [[0, rgba('#7f8fd0', 0.6)], [0.5, rgba('#7f8fd0', 0.12)], [0.56, rgba('#ffd0a0', 0.0)], [1, rgba('#ffc890', 0.5)]]);
    c.fillRect(0, py - 6 * s, W, 80 * s);
    c.restore();
    // すそのかすみ
    c.fillStyle = vgrad(c, Y(70), Y(20), [[0, rgba('#ffe2b0', 0)], [1, rgba('#ffe2b0', 0.85)]]);
    c.fillRect(0, Y(70), W, 60 * s);
    c.restore();

    // 雲海
    cloudRow(c, W, Y(46), hz + 2, 9 * s, 18 * s, 112, vgrad(c, Y(60), Y(26), [[0, '#ffe3b2'], [1, '#eaa684']]));
    cloudRow(c, W, Y(31), hz + 2, 11 * s, 22 * s, 113, vgrad(c, Y(50), Y(10), [[0, '#fff0cc'], [1, '#f0b690']]));
    cloudRow(c, W, Y(15), hz + 2, 13 * s, 26 * s, 114, vgrad(c, Y(36), hz, [[0, '#fffaea'], [1, '#f2c4a4']]));
    glow(c, sx, Y(20), 90 * s, '#fff6d0', 0.6);

    // 地面: ひのきの舞台
    groundBase(c, W, H, hz, [[0, '#d2a568'], [0.3, '#bd8e55'], [1, '#93673f']]);
    radials(c, W, H, hz, W * 0.125, '#5a3418', 0.22, 1.2);
    for (i = 0; i < 26; i++) { // 板のつぎ目
      a = 0.08 + r() * 0.9;
      y = hz + (H - hz) * a;
      m = Math.floor((r() - 0.5) * 12);
      c.fillStyle = rgba('#5a3418', 0.16);
      c.fillRect(W / 2 + (m + 0.5) * W * 0.125 * a, y, W * 0.125 * a, 1);
    }
    speckle(c, W, H, hz, 115, 200, '#6a421e', '#ffe6b0', 0.13);
    // 朝日の照り返し(たてに長いにじみ)
    c.save();
    c.translate(sx - (sx - W / 2) * 0.12, hz);
    c.scale(1, 3.2);
    glow(c, 0, 0, 62 * s, '#fff2c0', 0.42);
    c.restore();
    c.fillStyle = vgrad(c, hz, H, [[0, rgba('#dcb070', 1)], [0.02, rgba('#dcb070', 0)]]);
    c.fillRect(0, hz, W, 4);
    haze(c, W, hz, (H - hz) * 0.2, '#ffe9b0', 0.32);

    // 朱の欄干
    c.fillStyle = '#b53a2a';
    c.fillRect(0, Y(9), W, 2.6 * s);
    c.fillRect(0, Y(1.5), W, 3 * s);
    c.fillStyle = '#d24a32';
    c.fillRect(0, Y(20), W, 4.6 * s);
    c.fillStyle = '#f0805a';
    c.fillRect(0, Y(20), W, 1.4 * s);
    c.fillStyle = '#8a2a20';
    c.fillRect(0, Y(16.4), W, 1.1 * s);
    for (i = 0; i < 5; i++) {
      x = W * (0.02 + i * 0.24);
      c.fillStyle = '#c8402f';
      c.fillRect(x - 3 * s, Y(25), 6 * s, 26.5 * s);
      c.fillStyle = '#8f2c22';
      c.fillRect(x + 0.8 * s, Y(25), 2.2 * s, 26.5 * s);
      c.fillStyle = '#e6b84a';
      c.fillRect(x - 3.6 * s, Y(26.5), 7.2 * s, 2.2 * s);
      c.beginPath();
      c.moveTo(x - 3.4 * s, Y(27));
      c.quadraticCurveTo(x - 4.4 * s, Y(33), x, Y(37));
      c.quadraticCurveTo(x + 4.4 * s, Y(33), x + 3.4 * s, Y(27));
      c.fill();
      fillEll(c, x - 1 * s, Y(31.5), 1 * s, 1.8 * s, rgba('#fff6d0', 0.8));
    }
    // 手前の松の枝
    pineBranch(c, -2, Y(170), s);
    bottomShade(c, W, H, '#3a2018', 0.34);
  }

  /* ---------- 6. 竹林の小道 ---------- */

  function stalk(c, x, y0, y1, w, cols, seed, gap, plain) {
    var r = RNG(seed), lean = (r() - 0.5) * w * 1.6, y, k, xx;
    c.fillStyle = plain ? cols : hgrad(c, x - w / 2, x + w / 2, cols);
    c.beginPath();
    c.moveTo(x - w * 0.46 + lean, y0);
    c.lineTo(x + w * 0.46 + lean, y0);
    c.lineTo(x + w / 2, y1);
    c.lineTo(x - w / 2, y1);
    c.closePath();
    c.fill();
    if (plain) return;
    for (y = y1 - r() * gap; y > y0; y -= gap * (0.85 + r() * 0.3)) {
      k = (y1 - y) / (y1 - y0);
      xx = x + lean * k;
      c.fillStyle = rgba('#163a22', 0.55);
      c.fillRect(xx - w / 2 - 0.4, y, w + 0.8, Math.max(1, w * 0.1));
      c.fillStyle = rgba('#e4ffc8', 0.35);
      c.fillRect(xx - w / 2, y + Math.max(1, w * 0.1), w, Math.max(0.8, w * 0.08));
    }
  }
  function leafSpray(c, x, y, s, col, seed, n, dir) {
    var r = RNG(seed), i;
    for (i = 0; i < n; i++) spindle(c, x, y, (10 + r() * 10) * s, (1.8 + r() * 1.2) * s, dir + (r() - 0.5) * 1.7, col);
  }
  function hokora(c, x, base, s) {
    fillEll(c, x + 3 * s, base, 22 * s, 4 * s, rgba('#000000', 0.16));
    c.fillStyle = '#9a9d94';
    c.fillRect(x - 17 * s, base - 5 * s, 34 * s, 5 * s);
    c.fillStyle = '#a9aca2';
    c.fillRect(x - 13 * s, base - 10 * s, 26 * s, 5 * s);
    c.fillStyle = rgba('#000000', 0.14);
    c.fillRect(x + 4 * s, base - 10 * s, 13 * s, 10 * s);
    fillEll(c, x - 6 * s, base - 10 * s, 7 * s, 1.4 * s, rgba('#5f8a4a', 0.85));
    fillEll(c, x - 13 * s, base - 4.6 * s, 5 * s, 1.2 * s, rgba('#5f8a4a', 0.8));
    // 本体
    c.fillStyle = '#8a6846';
    c.fillRect(x - 9 * s, base - 27 * s, 18 * s, 17 * s);
    c.fillStyle = '#5b422e';
    c.fillRect(x - 6 * s, base - 24 * s, 12 * s, 12 * s);
    c.fillStyle = '#7a5a3c';
    c.fillRect(x - 0.4 * s, base - 24 * s, 0.8 * s, 12 * s);
    fillEll(c, x - 1.6 * s, base - 18 * s, 0.8 * s, 0.8 * s, '#e3b548');
    fillEll(c, x + 1.6 * s, base - 18 * s, 0.8 * s, 0.8 * s, '#e3b548');
    c.fillStyle = rgba('#000000', 0.2);
    c.fillRect(x + 4.5 * s, base - 27 * s, 4.5 * s, 17 * s);
    // しめ縄
    c.fillStyle = '#dcc680';
    c.fillRect(x - 9 * s, base - 27.4 * s, 18 * s, 1.8 * s);
    c.fillStyle = '#ffffff';
    c.fillRect(x - 5.5 * s, base - 25.8 * s, 2 * s, 3.6 * s);
    c.fillRect(x + 3.5 * s, base - 25.8 * s, 2 * s, 3.6 * s);
    // 屋根
    poly(c, [x - 16 * s, base - 26 * s, x, base - 41 * s, x + 16 * s, base - 26 * s, x + 13 * s, base - 25 * s, x, base - 36.5 * s, x - 13 * s, base - 25 * s], '#4a382e');
    poly(c, [x - 11.5 * s, base - 27 * s, x, base - 36.5 * s, x + 11.5 * s, base - 27 * s], '#6f5644');
    poly(c, [x - 16 * s, base - 26 * s, x, base - 41 * s, x + 1.4 * s, base - 39.8 * s, x - 14 * s, base - 25.4 * s], '#7a6250');
    fillEll(c, x - 5 * s, base - 33.5 * s, 4.6 * s, 1.1 * s, rgba('#6f9a55', 0.8), -0.76);
    // お供え
    c.fillStyle = '#ffffff';
    c.fillRect(x - 3 * s, base - 12.4 * s, 2.4 * s, 2.4 * s);
    fillEll(c, x + 3 * s, base - 11.2 * s, 1.6 * s, 1.6 * s, '#f2a23a');
  }
  function paintTake(c, W, H, hz, s) {
    var r = RNG(131), i, x, w, y, f, k, cx = W / 2;
    function Y(v) { return hz - v * s; }
    c.fillStyle = vgrad(c, 0, hz, [[0, '#234a30'], [0.38, '#457c45'], [0.72, '#93c46e'], [1, '#cfe6a6']]);
    c.fillRect(0, 0, W, hz + 1);
    glow(c, W * 0.57, Y(84), 190 * s, '#f6ffcc', 0.9);
    // 遠い竹
    for (i = 0; i < 40; i++) {
      x = r() * W;
      k = Math.abs(x - W * 0.57) / W;
      stalk(c, x, -4, hz, (2 + r() * 2.4) * s, rgba('#6aa864', 0.28 + k * 0.5), 140 + i, 0, true);
    }
    c.fillStyle = vgrad(c, Y(80), hz, [[0, rgba('#e6f4c0', 0)], [1, rgba('#e6f4c0', 0.8)]]);
    c.fillRect(0, Y(80), W, 80 * s);
    // 中くらいの竹
    for (i = 0; i < 18; i++) {
      x = r() * W;
      if (Math.abs(x - cx) < W * 0.13) x += (x < cx ? -1 : 1) * W * 0.15;
      w = (5 + r() * 3.4) * s;
      stalk(c, x, -4, hz + r() * 5 * s, w, [[0, '#86c276'], [0.3, '#5c9f58'], [1, '#3d7a48']], 180 + i, (26 + r() * 10) * s);
    }
    c.fillStyle = vgrad(c, Y(46), hz + 2, [[0, rgba('#e6f4c0', 0)], [1, rgba('#e6f4c0', 0.6)]]);
    c.fillRect(0, Y(46), W, 48 * s);

    // 地面: こけと土の小道・敷石
    groundBase(c, W, H, hz, [[0, '#bcc890'], [0.3, '#a3ae79'], [1, '#78855f']]);
    blobs(c, W, H, hz, 133, 16, '#4f7a44', 0.20, true);
    pathStrip(c, W, H, hz, W * 0.05, W * 0.58, rgba('#cbbd92', 0.55));
    speckle(c, W, H, hz, 134, 320, '#5a6a44', '#f0f4c8', 0.18);
    for (i = 0; i < 10; i++) { // 敷石
      f = 1 / (1 + i * 0.40);
      y = hz + (H - hz) * 1.0 * f;
      if (y > H + 12) continue;
      w = (5 + 44 * f) * (W / 360);
      x = cx + ((i % 2) ? -1 : 1) * 20 * f * (W / 360);
      // 四角い敷石(羽根の影と まぎれないように、角ばった形・明るい色・ふちどり)
      k = w * 0.3;
      c.beginPath(); c.moveTo(x - w * 0.82, y - k); c.lineTo(x + w * 0.82, y - k); c.lineTo(x + w, y + k); c.lineTo(x - w, y + k); c.closePath();
      c.fillStyle = rgba('#d9d2b4', 0.9); c.fill();
      c.lineWidth = Math.max(1, w * 0.05); c.strokeStyle = rgba('#6d7352', 0.75); c.stroke();
      c.beginPath(); c.moveTo(x - w * 0.86, y - k * 0.1); c.lineTo(x + w * 0.9, y + k * 0.1); c.strokeStyle = rgba('#8d8f70', 0.35); c.stroke();
    }
    blobs(c, W, H, hz, 135, 14, '#f8ffb8', 0.15, false);
    for (i = 0; i < 40; i++) { // 落ち葉
      k = r();
      spindle(c, r() * W, hz + (H - hz) * k, (4 + 9 * k), (1 + 1.6 * k), r() * TAU, rgba(r() < 0.5 ? '#6f9a4a' : '#c9c06a', 0.45));
    }
    haze(c, W, hz, (H - hz) * 0.2, '#e6f4c0', 0.4);

    // 小川と赤い太鼓橋
    fillEll(c, cx, hz + 1 * s, 60 * s, 3.4 * s, rgba('#dff3f0', 0.8));
    c.strokeStyle = '#c8402f';
    c.lineWidth = 4.4 * s;
    c.lineCap = 'butt';
    c.beginPath();
    c.moveTo(cx - 34 * s, hz + 1 * s);
    c.quadraticCurveTo(cx, Y(22), cx + 34 * s, hz + 1 * s);
    c.stroke();
    c.strokeStyle = '#8f2c22';
    c.lineWidth = 1.3 * s;
    c.beginPath();
    c.moveTo(cx - 34 * s, hz + 3 * s);
    c.quadraticCurveTo(cx, Y(20), cx + 34 * s, hz + 3 * s);
    c.stroke();
    c.strokeStyle = '#d6492f';
    c.lineWidth = 1.8 * s;
    c.beginPath();
    c.moveTo(cx - 36 * s, Y(9));
    c.quadraticCurveTo(cx, Y(32), cx + 36 * s, Y(9));
    c.stroke();
    for (i = -3; i <= 3; i++) {
      x = cx + i * 11 * s;
      y = Y(9 + 11.5 * (1 - (i * i) / 10.6));
      c.fillStyle = '#c8402f';
      c.fillRect(x - 1.1 * s, y - 2 * s, 2.2 * s, 12 * s);
      if (Math.abs(i) === 3) fillEll(c, x, y - 3 * s, 1.8 * s, 2.2 * s, '#e6b84a');
    }

    // ほこらと小さな鳥居
    hokora(c, W * 0.77, hz + 16 * s, s * 1.45);
    torii(c, W * 0.77 - 40 * s, hz + 20 * s, 11 * s, 36 * s, s * 0.27);
    // 手前の太い竹
    stalk(c, W * 0.125, -4, hz + 22 * s, 11 * s, [[0, '#6fb568'], [0.3, '#479050'], [1, '#27603a']], 201, 34 * s);
    stalk(c, W * 0.905, -4, hz + 20 * s, 10 * s, [[0, '#6fb568'], [0.3, '#479050'], [1, '#27603a']], 202, 32 * s);
    stalk(c, W * 0.018, -4, hz + 44 * s, 16 * s, [[0, '#5fa85e'], [0.3, '#3b824a'], [1, '#1f5233']], 203, 40 * s);
    stalk(c, W * 0.985, -4, hz + 40 * s, 15 * s, [[0, '#5fa85e'], [0.3, '#3b824a'], [1, '#1f5233']], 204, 38 * s);
    stalk(c, W * 0.245, -4, hz + 8 * s, 7.5 * s, [[0, '#7fc072'], [0.3, '#559a54'], [1, '#356f42']], 205, 28 * s);
    // 根もとの草
    for (i = 0; i < 4; i++) {
      x = [W * 0.018, W * 0.125, W * 0.905, W * 0.985][i];
      y = hz + [44, 22, 20, 40][i] * s;
      leafSpray(c, x, y, s * 0.8, '#3f7a44', 210 + i, 7, -Math.PI / 2);
      fillEll(c, x, y, 13 * s, 3 * s, rgba('#3a5a34', 0.4));
    }
    // 葉のしげみ(上と左右)
    for (i = 0; i < 70; i++) {
      x = r() * W;
      y = r() * r() * Math.max(10, hz - 120 * s) + (hz - 256 * s) * 0;
      leafSpray(c, x, y, s, r() < 0.6 ? '#1c4429' : '#2c5f37', 300 + i, 5, Math.PI / 2 + (r() - 0.5) * 0.8);
    }
    for (i = 0; i < 22; i++) {
      x = r();
      x = (x < 0.5 ? x * 0.56 : 1 - (1 - x) * 0.56) * W;
      y = Y(196 - r() * 96);
      k = Math.abs(x - W * 0.57) / W;
      leafSpray(c, x, y, s * 0.9, k < 0.2 ? '#bfe08a' : (r() < 0.5 ? '#3d7c45' : '#5a9a52'), 400 + i, 5, Math.PI / 2 + (x < cx ? -0.5 : 0.5) + (r() - 0.5) * 0.6);
    }
    // 木もれ日のすじ
    for (i = 0; i < 3; i++) {
      x = W * (0.50 + i * 0.15);
      w = (16 + i * 7) * s;
      c.fillStyle = vgrad(c, 0, hz + 30 * s, [[0, rgba('#fbffd8', 0.20)], [1, rgba('#fbffd8', 0.0)]]);
      poly(c, [x, 0, x + w, 0, x + w - W * 0.26, hz + 30 * s, x - W * 0.26 - w * 0.6, hz + 30 * s], c.fillStyle);
    }
    bottomShade(c, W, H, '#1f3324', 0.36);
  }

  var PAINT = { jinja: paintJinja, yuki: paintYuki, dote: paintDote, ennichi: paintEnnichi, fuji: paintFuji, take: paintTake };

  /* ---------- ふたり対戦用(真上から見た地面・上下左右とも対称) ---------- */

  function edgeW(W) { return Math.min(46, W * 0.13); }

  // 左上の4分の1だけ描く(qw×qh)。まん中は右下のかど。
  function paintFlatQ(c, id, qw, qh, W) {
    var r = RNG(500 + id.length * 7 + id.charCodeAt(0)), bw = edgeW(W), i, x, y, k, g, w;
    function base(inner, outer) {
      g = c.createRadialGradient(qw, qh, 0, qw, qh, Math.sqrt(qw * qw + qh * qh));
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      c.fillStyle = g;
      c.fillRect(0, 0, qw, qh);
    }
    function dots(n, hexD, hexL, a, xmax) {
      for (i = 0; i < n; i++) {
        c.fillStyle = rgba(r() < 0.5 ? hexD : hexL, a * (0.4 + r() * 0.6));
        c.fillRect(r() * (xmax || qw), r() * qh, 1 + r() * 1.4, 1 + r() * 1.2);
      }
    }
    if (id === 'jinja') {
      base('#d3cdc0', '#c6bfb0');
      // 石畳(互い違い)
      c.strokeStyle = rgba('#6e665c', 0.20);
      c.lineWidth = 1;
      c.beginPath();
      k = 0;
      for (y = qh; y > -40; y -= 38) {
        c.moveTo(bw, y); c.lineTo(qw, y);
        for (x = qw - (k % 2 ? 0 : 29); x > bw; x -= 58) { c.moveTo(x, y); c.lineTo(x, y - 38); }
        k++;
      }
      c.stroke();
      for (i = 0; i < 14; i++) {
        c.fillStyle = rgba(r() < 0.5 ? '#ffffff' : '#8a8070', 0.07);
        c.fillRect(bw + Math.floor(r() * 4) * 58, qh - (1 + Math.floor(r() * 12)) * 38, 58, 38);
      }
      // ふち: 玉砂利と縁石
      c.fillStyle = '#c4b596';
      c.fillRect(0, 0, bw, qh);
      dots(260, '#7a6a50', '#fff6e2', 0.4, bw);
      c.fillStyle = '#ddd6c8';
      c.fillRect(bw - 5, 0, 5, qh);
      c.fillStyle = rgba('#6e665c', 0.25);
      c.fillRect(bw - 5, 0, 1, qh);
      for (y = 10; y < qh; y += 34) c.fillRect(bw - 5, y, 5, 1);
      for (i = 0; i < 5; i++) fillEll(c, r() * bw * 0.5, r() * qh, 9 + r() * 8, 6 + r() * 5, rgba('#6f8f5a', 0.35));
      for (i = 0; i < 16; i++) fillEll(c, 3 + r() * (bw + 10), r() * qh, 2.2, 1.5, r() < 0.55 ? '#dd4b63' : '#fff4f1', r() * 3);
    } else if (id === 'yuki') {
      base('#cbd5e2', '#b3c1d6');
      dots(120, '#8ea2c2', '#ffffff', 0.3);
      for (i = 0; i < 7; i++) {
        x = r() * bw * 0.8; y = (i + r() * 0.6) * qh / 7; w = 12 + r() * 12;
        fillEll(c, x + 3, y + 3, w, w * 0.8, rgba('#8498ba', 0.35));
        fillEll(c, x, y, w, w * 0.8, '#eef2f8');
        fillEll(c, x - w * 0.2, y - w * 0.2, w * 0.5, w * 0.35, '#ffffff');
      }
      for (i = 0; i < 3; i++) { // 南天
        x = bw * (0.5 + r() * 0.5); y = (i + 0.3 + r() * 0.4) * qh / 3;
        spindle(c, x, y, 13, 3.4, 0.3, '#3d7a4c');
        spindle(c, x, y, 13, 3.4, -0.6, '#2f6a40');
        spindle(c, x, y, 11, 3, 1.4, '#3d7a4c');
        for (k = 0; k < 5; k++) fillEll(c, x - 2 + (r() - 0.5) * 7, y + (r() - 0.5) * 7, 2, 2, k % 2 ? '#d8322e' : '#ee5a48');
      }
    } else if (id === 'dote') {
      base('#9aa262', '#868f55');
      for (x = qw; x > 0; x -= 56) { c.fillStyle = rgba('#ffffff', 0.05); c.fillRect(x - 28, 0, 28, qh); }
      dots(260, '#55622f', '#dfe6a0', 0.22);
      for (i = 0; i < 46; i++) {
        x = r() * bw * (0.4 + r() * 0.9); y = r() * qh;
        spindle(c, x, y, 7 + r() * 7, 1.6, -Math.PI / 2 + (r() - 0.5) * 1.6, r() < 0.5 ? '#5f7038' : '#73863f');
      }
      for (i = 0; i < 9; i++) {
        x = 4 + r() * bw * 0.9; y = r() * qh;
        for (k = 0; k < 5; k++) fillEll(c, x + Math.cos(k * 1.257) * 2.6, y + Math.sin(k * 1.257) * 2.6, 1.7, 1.7, '#fffdf2');
        fillEll(c, x, y, 1.4, 1.4, '#f2c14e');
      }
    } else if (id === 'ennichi') {
      base('#8f6248', '#5c3f3a');
      dots(200, '#2a1a22', '#ffd9a0', 0.2);
      c.strokeStyle = rgba('#140c18', 0.6);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(bw * 0.42, 0); c.lineTo(bw * 0.42, qh);
      c.stroke();
      c.strokeStyle = rgba('#2e1c26', 0.22); // 石畳
      c.beginPath();
      k = 0;
      for (y = qh; y > -44; y -= 44) {
        c.moveTo(bw, y); c.lineTo(qw, y);
        for (x = qw - (k % 2 ? 0 : 33); x > bw; x -= 66) { c.moveTo(x, y); c.lineTo(x, y - 44); }
        k++;
      }
      c.stroke();
      for (i = 0; i < 2; i++) {
        x = bw * 0.42; y = qh * (0.25 + i * 0.5);
        glow(c, x, y, 96, '#ffb45a', 0.62);
        g = c.createRadialGradient(x, y, 1, x, y, 11);
        if (i % 2) { g.addColorStop(0, '#fffdf0'); g.addColorStop(1, '#f2cf8e'); }
        else { g.addColorStop(0, '#ff9a6a'); g.addColorStop(1, '#d6341f'); }
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, 11, 0, TAU);
        c.fill();
        c.strokeStyle = i % 2 ? rgba('#c8402f', 0.8) : rgba('#7a1410', 0.5);
        c.lineWidth = i % 2 ? 1.6 : 0.8;
        c.beginPath();
        c.arc(x, y, i % 2 ? 9 : 7.4, 0, TAU);
        c.stroke();
        fillEll(c, x, y, 3.4, 3.4, '#e6b84a');
        fillEll(c, x, y, 1.6, 1.6, '#7a4a1a');
      }
    } else if (id === 'fuji') {
      base('#c59a62', '#b18450');
      c.strokeStyle = rgba('#5a3418', 0.20);
      c.lineWidth = 1;
      c.beginPath();
      for (x = qw; x > bw; x -= 30) { c.moveTo(x, 0); c.lineTo(x, qh); }
      c.stroke();
      for (i = 0; i < 12; i++) {
        c.fillStyle = rgba(r() < 0.5 ? '#ffffff' : '#5a3418', 0.06);
        c.fillRect(qw - (1 + Math.floor(r() * 6)) * 30, r() * qh, 30, 60 + r() * 90);
      }
      dots(120, '#6a421e', '#ffe6b0', 0.16);
      c.fillStyle = '#b8402e';
      c.fillRect(0, 0, bw * 0.7, qh);
      c.fillStyle = '#e6b84a';
      c.fillRect(bw * 0.7 - 2.5, 0, 2.5, qh);
      c.fillStyle = rgba('#7a2018', 0.5);
      c.fillRect(bw * 0.7, 0, 1.5, qh);
      for (i = 0; i < 2; i++) {
        y = qh * (0.2 + i * 0.44);
        g = vgrad(c, y, y + 16, [[0, '#ffeeb2'], [1, '#e2b048']]);
        c.fillStyle = g;
        c.beginPath();
        stadium(c, -12, y, bw * 0.95 + 12, 6);
        stadium(c, -12, y + 5, bw * 1.25 + 12, 6);
        stadium(c, -12, y + 10, bw * 0.8 + 12, 6);
        c.fill();
      }
      for (i = 0; i < 30; i++) {
        c.fillStyle = rgba('#ffe9a8', 0.4 + r() * 0.5);
        c.fillRect(r() * bw * 0.66, r() * qh, 1.4 + r(), 1.4 + r());
      }
    } else { // take
      base('#a6ad80', '#8f996c');
      dots(260, '#5a6a44', '#eef2c6', 0.22);
      for (i = 0; i < 8; i++) fillEll(c, r() * bw * 0.7, r() * qh, 14 + r() * 12, 9 + r() * 8, rgba('#6f9460', 0.11));   // こけ(うすく。羽根の影と 見まちがえないように)
      for (i = 0; i < 3; i++) { // 丸い石
        x = bw * (0.45 + r() * 0.35); y = (i + 0.2 + r() * 0.5) * qh / 3; w = 9 + r() * 5;
        fillEll(c, x + 1.5, y + 2, w, w * 0.8, rgba('#3f4a38', 0.14));
        fillEll(c, x, y, w, w * 0.8, '#a9b09a');
        fillEll(c, x - w * 0.2, y - w * 0.2, w * 0.55, w * 0.4, '#bfc5b2');
      }
      for (i = 0; i < 2; i++) { // 竹の切り口
        x = 7 + r() * 5; y = qh * (0.3 + i * 0.45);
        fillEll(c, x + 1.5, y + 2, 8.5, 8.5, rgba('#3f4a38', 0.3));
        fillEll(c, x, y, 8.5, 8.5, '#5a9a55');
        fillEll(c, x, y, 6.6, 6.6, '#dbe6ae');
        fillEll(c, x, y, 4.6, 4.6, '#c3d294');
      }
      for (i = 0; i < 30; i++) {
        spindle(c, r() * (bw + 14), r() * qh, 9 + r() * 7, 2, r() * TAU, r() < 0.6 ? '#4f8a48' : '#c9c06a');
      }
    }
    // 外がわを少し落とす
    c.fillStyle = hgrad(c, 0, bw * 1.6, [[0, rgba('#000000', id === 'ennichi' ? 0.22 : 0.10)], [1, rgba('#000000', 0)]]);
    c.fillRect(0, 0, bw * 1.6, qh);
  }
  function paintFlat(cv, id, W, H, dpr) {
    var pw = cv.width, ph = cv.height, qpw = Math.ceil(pw / 2), qph = Math.ceil(ph / 2);
    var q = document.createElement('canvas'), qc, c = cv.getContext('2d');
    q.width = qpw;
    q.height = qph;
    qc = q.getContext('2d');
    qc.scale(pw / W, ph / H);
    paintFlatQ(qc, id, qpw * W / pw, qph * H / ph, W);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(q, 0, 0);
    c.setTransform(-1, 0, 0, 1, pw, 0);
    c.drawImage(q, 0, 0);
    c.setTransform(1, 0, 0, -1, 0, ph);
    c.drawImage(q, 0, 0);
    c.setTransform(-1, 0, 0, -1, pw, ph);
    c.drawImage(q, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    q.width = q.height = 0;
  }
  var FLATSPARK = { jinja: '#fff4f1', yuki: '#ffffff', dote: '#fff6c0', ennichi: '#ffc070', fuji: '#ffe9a8', take: '#f0ffc0' };
  function animFlat(c, id, W, H, t, calm) {
    var n = calm ? 4 : 9, bw = edgeW(W), sp = soft(FLATSPARK[id]), i, x, y, a, r, d, k;
    if (id === 'ennichi') { // ちょうちんの灯りがちらつく
      for (i = 0; i < 2; i++) {
        x = bw * 0.42; y = H * 0.5 * (0.25 + i * 0.5);
        a = 0.20 + 0.12 * Math.sin(t * 6.3 + i * 2.1) * Math.sin(t * 2.1 + i);
        c.globalAlpha = a;
        r = 46;
        c.drawImage(sp, x - r, y - r, r * 2, r * 2);
        c.drawImage(sp, W - x - r, y - r, r * 2, r * 2);
        c.drawImage(sp, x - r, H - y - r, r * 2, r * 2);
        c.drawImage(sp, W - x - r, H - y - r, r * 2, r * 2);
      }
    }
    for (i = 0; i < n; i++) {
      x = 3 + hs(i, 1) * bw * 0.95 + Math.sin(t * 0.31 + i) * 3;
      y = hs(i, 2) * H * 0.48 + Math.cos(t * 0.27 + i * 2) * 4;
      a = 0.5 + 0.5 * Math.sin(t * (0.8 + hs(i, 3) * 1.3) + hs(i, 4) * TAU);
      c.globalAlpha = a * a * 0.85;
      r = 2.5 + hs(i, 5) * 3.5;
      d = r * 2;
      for (k = 0; k < 4; k++) c.drawImage(sp, (k & 1 ? W - x : x) - r, (k & 2 ? H - y : y) - r, d, d);
    }
    c.globalAlpha = 1;
  }

  /* ---------- 動く飾り ---------- */

  function petals(c, W, H, t, n, cols, sz, speed) {
    var i, x, y, z;
    for (i = 0; i < n; i++) {
      y = ((hs(i, 2) + t * (speed + hs(i, 3) * speed * 0.8)) % 1) * (H + 24) - 12;
      x = ((hs(i, 1) + t * 0.012 + 0.03 * Math.sin(t * (0.5 + hs(i, 4)) + i)) % 1 + 1) % 1 * (W + 24) - 12;
      z = sz * (0.7 + hs(i, 6) * 0.7);
      c.fillStyle = cols[i % cols.length];
      c.save();
      c.translate(x, y);
      c.rotate(t * (0.8 + hs(i, 5) * 1.4) + i);
      c.scale(1, 0.4 + 0.45 * Math.abs(Math.sin(t * 1.3 + i)));
      c.beginPath();
      c.arc(0, 0, z, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  function leaves(c, W, H, t, n, cols, len) {
    var i, x, y, a, l;
    for (i = 0; i < n; i++) {
      y = ((hs(i, 12) + t * (0.045 + hs(i, 13) * 0.04)) % 1) * (H + 30) - 15;
      x = ((hs(i, 11) + 0.05 * Math.sin(t * (0.6 + hs(i, 14) * 0.6) + i * 2)) % 1 + 1) % 1 * (W + 20) - 10;
      a = Math.sin(t * (1.1 + hs(i, 15)) + i) * 1.2 + i;
      l = len * (0.7 + hs(i, 16) * 0.7);
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = cols[i % cols.length];
      c.beginPath();
      c.moveTo(-l / 2, 0);
      c.quadraticCurveTo(0, -l * 0.2, l / 2, 0);
      c.quadraticCurveTo(0, l * 0.2, -l / 2, 0);
      c.fill();
      c.restore();
    }
  }
  function motes(c, W, y0, y1, t, n, hex, sz, rise) {
    var sp = soft(hex), i, x, y, a, r;
    for (i = 0; i < n; i++) {
      y = y1 - ((hs(i, 22) + t * rise * (0.6 + hs(i, 23))) % 1) * (y1 - y0);
      x = hs(i, 21) * W + Math.sin(t * (0.4 + hs(i, 24) * 0.5) + i * 3) * 14;
      a = 0.5 + 0.5 * Math.sin(t * (1 + hs(i, 25) * 2) + i);
      r = sz * (0.6 + hs(i, 26) * 0.9);
      c.globalAlpha = a * 0.9;
      c.drawImage(sp, x - r, y - r, r * 2, r * 2);
    }
    c.globalAlpha = 1;
  }
  function drift(c, W, y, t, n, hex, w, h, a, speed, seed) {
    var sp = soft(hex), i, x;
    for (i = 0; i < n; i++) {
      x = ((hs(i, seed) + t * speed * (0.6 + hs(i, seed + 1) * 0.8) / (W + w)) % 1) * (W + w) - w;
      c.globalAlpha = a * (0.6 + 0.4 * Math.sin(t * 0.3 + i * 2));
      c.drawImage(sp, x, y + (hs(i, seed + 2) - 0.5) * h * 0.8 - h / 2, w, h);
    }
    c.globalAlpha = 1;
  }

  function animJinja(c, W, H, hz, s, t, calm, img) {
    if (!img) {
      drift(c, W, hz - 150 * s, t, 2, '#ffffff', 130 * s, 26 * s, 0.55, 5, 31);
      drift(c, W, hz - 6 * s, t, 3, '#fff6e8', 260 * s, 46 * s, 0.34, 7, 41);
    }
    petals(c, W, H, t, calm ? 8 : 22, ['#dd4b63', '#fff4f1', '#f4a3b6', '#ffffff', '#e86a80'], 2.9 * Math.min(1.2, s + 0.2), 0.03);
  }
  function animYuki(c, W, H, hz, s, t, calm, img) {
    var L = [[calm ? 12 : 30, 1.1, 0.03, 0.55], [calm ? 10 : 26, 1.8, 0.05, 0.8], [calm ? 6 : 14, 2.9, 0.075, 0.95]], li, l, i, k = 0, x, y;
    c.fillStyle = '#ffffff';
    for (li = 0; li < 3; li++) {
      l = L[li];
      c.globalAlpha = l[3];
      c.beginPath();
      for (i = 0; i < l[0]; i++, k++) {
        y = ((hs(k, 2) + t * l[2] * (0.75 + hs(k, 3) * 0.5)) % 1) * (H + 16) - 8;
        x = ((hs(k, 1) + t * 0.008 + 0.025 * Math.sin(t * (0.5 + hs(k, 4)) + k)) % 1 + 1) % 1 * (W + 16) - 8;
        c.moveTo(x + l[1], y);
        c.arc(x, y, l[1] * (0.75 + hs(k, 5) * 0.5), 0, TAU);
      }
      c.fill();
    }
    c.globalAlpha = 1;
  }
  function kite(c, x, y, z, ang, kind, t, ax, ay, p) {
    var i, k;
    // 糸
    c.strokeStyle = 'rgba(70,45,70,0.55)';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + ax) / 2 + 14, (y + ay) / 2 + 30, ax, ay);
    c.stroke();
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    // しっぽ
    c.strokeStyle = kind === 1 ? '#fff4e0' : '#e8452f';
    c.lineWidth = z * 0.07;
    c.beginPath();
    for (k = -1; k <= 1; k += 2) {
      c.moveTo(k * z * 0.26, z * 0.5);
      for (i = 1; i <= 6; i++) c.lineTo(k * z * 0.26 + Math.sin(t * 3 + i * 0.9 + p + k) * z * 0.11 * (i / 3), z * 0.5 + i * z * 0.3);
    }
    c.stroke();
    if (kind === 0) { // やっこだこ
      c.fillStyle = '#2f3f7a';
      c.beginPath();
      c.moveTo(-z * 0.72, -z * 0.30); c.lineTo(z * 0.72, -z * 0.30); c.lineTo(z * 0.72, z * 0.04);
      c.lineTo(z * 0.24, z * 0.04); c.lineTo(z * 0.30, z * 0.5); c.lineTo(-z * 0.30, z * 0.5);
      c.lineTo(-z * 0.24, z * 0.04); c.lineTo(-z * 0.72, z * 0.04);
      c.closePath();
      c.fill();
      c.fillStyle = '#fff4e0';
      c.fillRect(-z * 0.72, -z * 0.30, z * 0.13, z * 0.34);
      c.fillRect(z * 0.59, -z * 0.30, z * 0.13, z * 0.34);
      c.beginPath();
      c.moveTo(-z * 0.12, -z * 0.30); c.lineTo(0, -z * 0.06); c.lineTo(z * 0.12, -z * 0.30);
      c.fill();
      c.fillStyle = '#e8452f';
      c.fillRect(-z * 0.27, z * 0.12, z * 0.54, z * 0.08);
      c.fillStyle = '#ffe2c0';
      c.beginPath();
      c.arc(0, -z * 0.46, z * 0.19, 0, TAU);
      c.fill();
      c.fillStyle = '#2a2230';
      c.beginPath();
      c.arc(0, -z * 0.50, z * 0.19, Math.PI, 0);
      c.fill();
    } else { // 角だこ
      c.fillStyle = kind === 1 ? '#e8452f' : '#fff4e0';
      c.fillRect(-z * 0.38, -z * 0.5, z * 0.76, z);
      if (kind === 1) {
        c.fillStyle = '#fff4e0';
        c.beginPath();
        c.arc(0, -z * 0.04, z * 0.24, 0, TAU);
        c.fill();
      } else {
        c.fillStyle = '#2f5f9a';
        c.fillRect(-z * 0.38, -z * 0.5, z * 0.76, z * 0.2);
        c.fillStyle = '#e8452f';
        c.fillRect(-z * 0.38, z * 0.3, z * 0.76, z * 0.2);
        c.fillStyle = '#e6b84a';
        c.beginPath();
        c.arc(0, 0, z * 0.14, 0, TAU);
        c.fill();
      }
      c.strokeStyle = 'rgba(60,40,50,0.45)';
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(-z * 0.38, -z * 0.5); c.lineTo(z * 0.38, z * 0.5);
      c.moveTo(z * 0.38, -z * 0.5); c.lineTo(-z * 0.38, z * 0.5);
      c.stroke();
    }
    c.restore();
  }
  function animDote(c, W, H, hz, s, t, calm, img) {
    var K = [[0.23, 150, 27, 0, 0.10, 0.0], [0.50, 168, 21, 1, 0.42, 2.1], [0.87, 138, 17, 2, 0.94, 4.2]], i, k, x, y, a, sp;
    if (img) {
      motes(c, W, hz * 0.3, H * 0.9, t, calm ? 6 : 14, '#ffe6a8', 3.2, 0.02);
      return;
    }
    drift(c, W, hz - 128 * s, t, 2, '#ffb890', 190 * s, 22 * s, 0.5, 6, 51);
    // 川のきらめき
    sp = soft('#fff6d0');
    for (i = 0; i < (calm ? 5 : 12); i++) {
      a = Math.sin(t * (1.6 + hs(i, 31) * 2.4) + i * 2.3);
      if (a < 0.2) continue;
      x = W * 0.66 + (hs(i, 32) - 0.5) * W * (0.25 + hs(i, 34) * 0.7);
      y = hz - (12 + hs(i, 33) * 26) * s;
      c.globalAlpha = a;
      c.drawImage(sp, x - 5 * s, y - 2 * s, 10 * s, 4 * s);
    }
    c.globalAlpha = 1;
    for (i = 0; i < 3; i++) {
      k = K[i];
      x = W * k[0] + Math.sin(t * 0.5 + k[5]) * 11 * s + Math.sin(t * 1.3 + k[5] * 2) * 3 * s;
      y = hz - k[1] * s + Math.sin(t * 0.8 + k[5] * 1.7) * 5 * s;
      a = Math.sin(t * 0.6 + k[5]) * 0.16 + (k[0] - 0.5) * 0.3;
      kite(c, x, y, k[2] * s, a, k[3], t, W * k[4], hz - 9 * s, k[5]);
    }
  }
  function animEnnichi(c, W, H, hz, s, t, calm, img) {
    var red = chochin(true), wht = chochin(false), gl = soft('#ffb060'), st = soft('#ffffff'), k, q, i, u, x, y, a, f, w, h;
    if (img) {
      motes(c, W, hz * 0.4, H * 0.85, t, calm ? 6 : 14, '#ffd58a', 3.0, 0.03);
      return;
    }
    // 星のまたたき
    for (i = 0; i < (calm ? 3 : 7); i++) {
      a = 0.5 + 0.5 * Math.sin(t * (1.2 + hs(i, 41) * 2) + i * 4);
      c.globalAlpha = a * a;
      x = hs(i, 42) * W; y = 4 + hs(i, 43) * (hz - 150 * s);
      c.drawImage(st, x - 3, y - 3, 6, 6);
    }
    // 屋台の灯りのゆらぎ
    f = 0.10 + 0.05 * Math.sin(t * 5.1) * Math.sin(t * 1.7);
    c.globalAlpha = f;
    c.drawImage(gl, -90 * s, hz - 100 * s, 240 * s, 200 * s);
    c.globalAlpha = 0.10 + 0.05 * Math.sin(t * 4.3 + 2) * Math.sin(t * 1.3 + 1);
    c.drawImage(gl, W - 150 * s, hz - 100 * s, 240 * s, 200 * s);
    // ちょうちん(奥の列 → 手前の列)
    for (k = 1; k >= 0; k--) {
      q = swag(W, hz, s, k === 1);
      w = q.r * 2;
      h = w * 140 / 96;
      for (i = 0; i < q.n; i++) {
        u = (i + 0.5) / q.n;
        x = (1 - u) * (1 - u) * q.x0 + 2 * (1 - u) * u * q.cx + u * u * q.x1;
        y = (1 - u) * (1 - u) * q.y0 + 2 * (1 - u) * u * q.cy + u * u * q.y1;
        a = Math.sin(t * 1.3 + i * 1.7 + k * 3) * 0.10 + Math.sin(t * 0.7 + i + k) * 0.05;
        f = 0.78 + 0.22 * Math.sin(t * 7 + i * 3.1 + k * 5) * Math.sin(t * 2.3 + i);
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.globalAlpha = 0.55 * f;
        c.drawImage(gl, -w * 1.5, h * 0.5 - w * 1.5, w * 3, w * 3);
        c.globalAlpha = 0.86 + 0.14 * f;
        c.drawImage((i + k) % 2 ? wht : red, -w / 2, 0, w, h);
        c.restore();
      }
    }
    c.globalAlpha = 1;
    motes(c, W, hz - 60 * s, hz + (H - hz) * 0.5, t, calm ? 5 : 12, '#ffd58a', 2.6, 0.035);
  }
  function crane(c, x, y, z, t, p) {
    var f = Math.sin(t * 3.2 + p), tip = -z * 0.85 * f;
    c.save();
    c.translate(x, y + Math.sin(t * 3.2 + p + 1.2) * z * 0.05);
    c.lineCap = 'round';
    // 奥のつばさ
    c.fillStyle = '#ecebf2';
    c.beginPath();
    c.moveTo(-z * 0.2, -z * 0.02);
    c.quadraticCurveTo(-z * 0.12, tip * 0.55, z * 0.04, tip * 0.92);
    c.quadraticCurveTo(z * 0.22, tip * 0.5, z * 0.2, 0);
    c.fill();
    // 足
    c.strokeStyle = '#3a3038';
    c.lineWidth = z * 0.035;
    c.beginPath();
    c.moveTo(z * 0.3, z * 0.02);
    c.lineTo(z * 1.0, z * 0.08);
    c.stroke();
    // 尾(黒)と胴
    c.fillStyle = '#2a2630';
    c.beginPath();
    ell(c, z * 0.34, z * 0.0, z * 0.16, z * 0.08);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    ell(c, 0, 0, z * 0.42, z * 0.13);
    c.fill();
    // 首
    c.strokeStyle = '#ffffff';
    c.lineWidth = z * 0.075;
    c.beginPath();
    c.moveTo(-z * 0.34, -z * 0.01);
    c.quadraticCurveTo(-z * 0.66, -z * 0.02, -z * 0.94, -z * 0.09);
    c.stroke();
    c.strokeStyle = '#2a2630';
    c.lineWidth = z * 0.04;
    c.beginPath();
    c.moveTo(-z * 0.5, z * 0.0);
    c.quadraticCurveTo(-z * 0.72, -z * 0.01, -z * 0.9, -z * 0.065);
    c.stroke();
    // くちばしと頭の赤
    c.strokeStyle = '#c9a24a';
    c.lineWidth = z * 0.035;
    c.beginPath();
    c.moveTo(-z * 0.97, -z * 0.09);
    c.lineTo(-z * 1.18, -z * 0.07);
    c.stroke();
    c.fillStyle = '#e03a2e';
    c.beginPath();
    c.arc(-z * 0.95, -z * 0.125, z * 0.045, 0, TAU);
    c.fill();
    // 手前のつばさ(先は黒)
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-z * 0.24, 0);
    c.quadraticCurveTo(-z * 0.2, tip * 0.6, z * 0.12, tip);
    c.quadraticCurveTo(z * 0.34, tip * 0.5, z * 0.26, 0);
    c.fill();
    c.fillStyle = '#2a2630';
    c.beginPath();
    c.moveTo(z * 0.12, tip);
    c.quadraticCurveTo(z * 0.34, tip * 0.5, z * 0.26, 0);
    c.quadraticCurveTo(z * 0.2, tip * 0.45, z * 0.12, tip);
    c.fill();
    c.restore();
  }
  function animFuji(c, W, H, hz, s, t, calm, img) {
    var pts, i, sx = W * 0.72, sy = hz - 82 * s, R = W * 1.05, x, span;
    if (img) {
      motes(c, W, 0, H * 0.8, t, calm ? 7 : 16, '#ffe9a8', 2.8, 0.02);
      return;
    }
    // 初日の出の光のすじ(山と雲海のうしろだけ)
    pts = fujiPts(W, hz, s);
    c.save();
    c.beginPath();
    c.moveTo(-2, 0);
    c.lineTo(W + 2, 0);
    c.lineTo(W + 2, hz - 44 * s);
    for (i = pts.length - 1; i >= 0; i--) {
      if (pts[i][0] > W + 6 || pts[i][0] < -6) continue;
      c.lineTo(pts[i][0], Math.min(pts[i][1], hz - 44 * s));
    }
    c.lineTo(-2, hz - 44 * s);
    c.closePath();
    c.clip();
    c.globalAlpha = 0.72 + 0.14 * Math.sin(t * 0.7);
    c.translate(sx, sy);
    c.rotate(t * 0.045);
    c.drawImage(raysSprite(), -R, -R, R * 2, R * 2);
    c.restore();
    c.globalAlpha = 1;
    // 雲海がゆっくり流れる
    drift(c, W, hz - 30 * s, t, 3, '#fff6e0', 200 * s, 34 * s, 0.5, 5, 61);
    // 鶴が2羽
    span = W * 1.6;
    x = W * 1.25 - ((t * 9 * s + W * 0.63) % span);
    crane(c, x, hz - 126 * s + Math.sin(t * 0.5) * 5 * s, 27 * s, t, 0);
    crane(c, x + 50 * s, hz - 150 * s + Math.sin(t * 0.5 + 1) * 5 * s, 20 * s, t, 1.4);
    motes(c, W, 20, hz + (H - hz) * 0.4, t, calm ? 7 : 18, '#fff0b8', 2.6 * s, 0.02);
  }
  function animTake(c, W, H, hz, s, t, calm, img) {
    var i, x, w, a;
    if (!img) {
      // 木もれ日がゆらぐ
      for (i = 0; i < 3; i++) {
        a = 0.05 + 0.05 * Math.sin(t * (0.5 + i * 0.17) + i * 2.1);
        x = W * (0.46 + i * 0.16) + Math.sin(t * 0.2 + i) * 6;
        w = (20 + i * 8) * s;
        c.fillStyle = 'rgba(250,255,210,' + a.toFixed(3) + ')';
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + w, 0);
        c.lineTo(x + w - W * 0.26, hz + 30 * s);
        c.lineTo(x - W * 0.26 - w * 0.6, hz + 30 * s);
        c.closePath();
        c.fill();
      }
    }
    motes(c, W, hz - 150 * s, hz + 20 * s, t, calm ? 4 : 9, '#f8ffd0', 2.4, 0.02);
    leaves(c, W, H, t, calm ? 8 : 20, ['#5f9a4c', '#86b85a', '#c9c06a', '#3f7c45'], 9 * Math.min(1.2, s + 0.15));
  }
  var ANIM = { jinja: animJinja, yuki: animYuki, dote: animDote, ennichi: animEnnichi, fuji: animFuji, take: animTake };

  /* ---------- 覚えておく仕組み(3枚まで) ---------- */

  var CACHE = [], TICK = 0;
  function scaleOf(W, hz) {
    var u = W / 360, s = hz / 256;
    return Math.max(0.62 * u, Math.min(1.45 * u, s));
  }
  function getStatic(id, W, H, dpr, flat, hz) {
    var key = id + '|' + W + '|' + H + '|' + dpr + '|' + (flat ? 1 : 0) + '|' + hz, i, e, cv, c, old = 0;
    for (i = 0; i < CACHE.length; i++) {
      if (CACHE[i].key === key) { CACHE[i].tick = ++TICK; return CACHE[i].cv; }
    }
    if (CACHE.length >= 3) {
      for (i = 1; i < CACHE.length; i++) if (CACHE[i].tick < CACHE[old].tick) old = i;
      e = CACHE.splice(old, 1)[0];
      e.cv.width = e.cv.height = 0;
    }
    cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    if (flat) {
      paintFlat(cv, id, W, H, dpr);
    } else {
      c = cv.getContext('2d');
      c.scale(cv.width / W, cv.height / H);
      PAINT[id](c, W, H, hz, scaleOf(W, hz));
    }
    CACHE.push({ key: key, cv: cv, tick: ++TICK });
    return cv;
  }
  function pickId(id) { return PAINT[id] ? id : 'jinja'; }

  /* ---------- 外から使う所 ---------- */

  function draw(ctx, id, W, H, t, opt) {
    var hz, flat, dpr, img, calm, iw, ih, k;
    opt = opt || {};
    id = pickId(id);
    t = +t || 0;
    flat = opt.flat === true;
    hz = Math.round(typeof opt.horizon === 'number' ? opt.horizon : H * 0.40);
    dpr = opt.dpr > 0 ? opt.dpr : 2;
    calm = opt.calm === true;
    img = opt.img;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (flat) {
      ctx.drawImage(getStatic(id, W, H, dpr, true, 0), 0, 0, W, H);
      animFlat(ctx, id, W, H, t, calm);
    } else if (img && (img.naturalWidth || img.width)) {
      iw = img.naturalWidth || img.width;
      ih = img.naturalHeight || img.height;
      k = Math.max(W / iw, H / ih);
      ctx.drawImage(img, (W - iw * k) / 2, (typeof opt.imgY === 'number' ? opt.imgY : (H - ih * k) / 2), iw * k, ih * k);   // imgY: 画像の上のはしの位置(建物が切れすぎないように 呼ぶ側で合わせる)
      ANIM[id](ctx, W, H, hz, scaleOf(W, hz), t, calm, true);
    } else {
      ctx.drawImage(getStatic(id, W, H, dpr, false, hz), 0, 0, W, H);
      ANIM[id](ctx, W, H, hz, scaleOf(W, hz), t, calm, false);
    }
    ctx.restore();
  }

  function thumb(id, w, h) {
    var cv = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1), c, LW = 360, LH, hz, s;
    id = pickId(id);
    w = Math.max(1, w || 120);
    h = Math.max(1, h || 90);
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    LH = LW * h / w;
    hz = Math.round(LH * (h / w < 0.9 ? 0.74 : 0.62));
    s = scaleOf(LW, hz);
    c = cv.getContext('2d');
    c.scale(cv.width / LW, cv.height / LH);
    c.save();
    PAINT[id](c, LW, LH, hz, s);
    c.restore();
    c.save();
    ANIM[id](c, LW, LH, hz, s, 0, false, false);
    c.restore();
    return cv;
  }

  function tone(id) {
    var o = TONE[pickId(id)];
    return { dark: o.dark, ink: o.ink, ground: o.ground };
  }

  window.BG = { list: LIST, draw: draw, thumb: thumb, tone: tone };
})();
