/*
 * 対戦はねつき(お正月の特別版) 音の部品  window.SND
 *
 * ・外の部品・音のファイルは使わず、全部 WebAudio でその場で作る(効果音と、自作の和風ループ4曲)。
 * ・最初のタップ(SND.unlock)まで AudioContext は作らない・鳴らさない。
 * ・AudioContext が無い/偽物/作れない場合でも、どの関数も例外を出さない(静かに何もしない)。
 * ・ASSETS.bgm[名前] に音楽ファイルのアドレスがあれば、その曲は <audio loop> で鳴らす。
 *   読みこめなかったら自作のループに戻す。
 *
 * 使い方:
 *   SND.unlock()                 最初のタップで。何度呼んでもよい
 *   SND.setEnabled(sfxOn, bgmOn) 効果音・BGM の入/切
 *   SND.play(name, opt)          効果音
 *   SND.bgm(name)                'title' | 'match' | 'boss' | 'result' | null
 *   SND.duck(ms)                 BGM を一瞬だけ下げる
 *   SND.pause() / SND.resume()   画面がかくれた/戻った
 *   SND.renderTest(name, opt, seconds)  確かめ用(音は出さずに波形だけ返す)
 */
(function () {
  'use strict';

  var W = window;

  // ───────── 音量などの決まり ─────────
  var SFX_VOL = 0.9;      // 効果音の全体
  var BGM_VOL = 0.36;     // BGM の全体
  var MASTER = 0.75;      // いちばん最後の音量(コンプレッサーが持ち上げる分を戻す)
  var DUCK_TO = 0.45;     // duck のときの BGM の大きさ
  var FADE = 0.4;         // 曲の切りかえの秒数
  var LOOKAHEAD = 0.12;   // 何秒先まで予約するか
  var TICK_MS = 25;       // 予約の見回りの間隔

  // ───────── 今の状態 ─────────
  var live = null;        // 本番の環境(AudioContext と配線)
  var failCount = 0;      // 作るのに失敗した回数(3回であきらめる)
  var unlocked = false;
  var paused = false;
  var sfxOn = true, bgmOn = true;
  var wantBgm = null;     // 鳴らしたい曲の名前
  var cur = null;         // 今鳴っている曲 {kind:'synth'|'file', name, ...}
  var files = {};         // 音楽ファイルの <audio>
  var fileDuck = 1;       // ファイルを volume で鳴らすときの duck の係数
  var fileDuckTimer = 0;
  var lastPlay = {};      // 同じ効果音の連打よけ
  var gestureOn = false;

  // ───────── 小さな道具 ─────────
  function num(v, d) { v = +v; return (v === v && isFinite(v)) ? v : d; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function tanh(v) { var e = Math.exp(2 * v); return (e - 1) / (e + 1); }
  function quiet(p) { try { if (p && p.then) p.then(null, function () {}); } catch (e) {} }

  // 毎回同じ雑音になる乱数(確かめの数字がぶれないように)
  var seed = 20270101;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

  // 音が大きすぎるときに角をまるめる曲線(最大でも 0.9 を超えない)
  var clipCache = null;
  function clipCurve() {
    if (clipCache) return clipCache;
    var n = 2049, c = new Float32Array(n), i, x, a, y;
    for (i = 0; i < n; i++) {
      x = i / (n - 1) * 2 - 1; a = Math.abs(x);
      y = a <= 0.6 ? a : 0.6 + 0.36 * tanh((a - 0.6) / 0.36);
      c[i] = x < 0 ? -y : y;
    }
    clipCache = c;
    return c;
  }

  // ───────── 配線を作る(本番でも確かめ用でも同じ形) ─────────
  //   効果音 → sfx ─┐
  //   BGM → duck → bgm ─┴→ コンプレッサー → 全体の音量 → 角まるめ → 出口
  function makeEnv(ac) {
    var E = { ac: ac };
    E.out = ac.createGain();
    E.out.gain.value = MASTER;
    var tail = E.out;
    if (ac.createWaveShaper) {
      try {
        var ws = ac.createWaveShaper();
        ws.curve = clipCurve();
        E.out.connect(ws);
        tail = ws;
      } catch (e) { tail = E.out; }
    }
    tail.connect(ac.destination);

    var head = E.out;
    if (ac.createDynamicsCompressor) {
      try {
        var c = ac.createDynamicsCompressor();
        c.threshold.value = -4;
        c.knee.value = 4;
        c.ratio.value = 10;
        c.attack.value = 0.001;
        c.release.value = 0.12;
        c.connect(E.out);
        head = c;
      } catch (e2) { head = E.out; }
    }
    E.sfx = ac.createGain(); E.sfx.gain.value = SFX_VOL; E.sfx.connect(head);
    E.bgm = ac.createGain(); E.bgm.gain.value = BGM_VOL; E.bgm.connect(head);
    E.duck = ac.createGain(); E.duck.gain.value = 1; E.duck.connect(E.bgm);
    // コンプレッサーは始動して最初の約0.1秒の音だけ小さくするくせがあるので、その間だけ使う「通さない道」
    E.dry = ac.createGain(); E.dry.gain.value = SFX_VOL * 1.15; E.dry.connect(E.out);

    // 雑音のもと(2秒ぶん)
    var len = Math.floor(ac.sampleRate * 2);
    var b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0), i;
    for (i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
    E.noise = b;
    E.noiseLen = 2;
    if (typeof ac.currentTime !== 'number') throw new Error('fake');
    return E;
  }

  // 音量の形: a 秒で立ち上がり、rel があれば最後に rel 秒で消える、無ければ自然に減っていく
  function shape(param, t, dur, peak, a, rel) {
    if (a > dur * 0.5) a = dur * 0.5;
    param.value = 0;      // 作った瞬間は 1 なので先に 0 に(鳴りはじめの「プツッ」よけ)
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(peak, t + a);
    if (rel) {
      if (rel > dur - a) rel = dur - a;
      param.setValueAtTime(peak, t + dur - rel);
      param.linearRampToValueAtTime(0.0001, t + dur);
    } else {
      param.exponentialRampToValueAtTime(0.0001, t + dur);
    }
  }

  // 音程のある音 1つ
  // o: {type, f, f2, ft, t, dur, g, a, rel, lp, lp2, lpt, q, vib:{rate,depth,delay}}
  function tone(E, out, o) {
    var ac = E.ac, t = o.t, dur = o.dur;
    var os = ac.createOscillator(), g = ac.createGain(), node = os;
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(o.f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.ft || dur));
    shape(g.gain, t, dur, o.g, o.a || 0.002, o.rel || 0);
    if (o.lp) {
      var f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(o.lp, t);
      if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + (o.lpt || dur));
      f.Q.value = o.q || 0.7;
      os.connect(f);
      node = f;
    }
    if (o.vib) {
      var l = ac.createOscillator(), lg = ac.createGain(), dl = o.vib.delay || 0;
      l.frequency.value = o.vib.rate;
      lg.gain.value = 0;
      lg.gain.setValueAtTime(0, t);
      lg.gain.setValueAtTime(0, t + dl);
      lg.gain.linearRampToValueAtTime(o.vib.depth, t + dl + 0.15);
      l.connect(lg);
      lg.connect(os.frequency);
      l.start(t);
      l.stop(t + dur + 0.03);
    }
    node.connect(g);
    g.connect(out);
    os.start(t);
    os.stop(t + dur + 0.03);
  }

  // 雑音 1つ(フィルターで色をつける)
  // o: {ft, f, f2, fpts:[[秒,周波数]...], q, t, dur, g, a, rel}
  function noise(E, out, o) {
    var ac = E.ac, t = o.t, dur = o.dur, i;
    var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = E.noise;
    src.loop = true;
    f.type = o.ft || 'bandpass';
    f.frequency.setValueAtTime(o.f, t);
    if (o.fpts) {
      for (i = 0; i < o.fpts.length; i++) f.frequency.exponentialRampToValueAtTime(o.fpts[i][1], t + o.fpts[i][0]);
    } else if (o.f2) {
      f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    }
    f.Q.value = o.q || 0.8;
    shape(g.gain, t, dur, o.g, o.a || 0.001, o.rel || 0);
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(t, rnd() * (E.noiseLen - 0.1));
    src.stop(t + dur + 0.03);
  }

  // ───────── 和の楽器 ─────────
  // 太鼓ドン(big=大太鼓、short=連打用の短いもの)
  function don(E, out, t, g, big, short) {
    var k = big ? 0.72 : 1, d = short ? 0.2 : (big ? 0.8 : 0.42);
    tone(E, out, { f: 155 * k, f2: 50 * k, ft: 0.13, t: t, dur: d, g: g, a: 0.003 });
    tone(E, out, { type: 'triangle', f: 250 * k, f2: 95 * k, ft: 0.07, t: t, dur: Math.min(d, 0.18), g: g * 0.4, a: 0.002 });
    noise(E, out, { ft: 'lowpass', f: 1000, f2: 220, t: t, dur: 0.06, g: g * 0.45 });
  }
  // 鈴
  function suzu(E, out, t, g) {
    noise(E, out, { ft: 'highpass', f: 6500, t: t, dur: 0.09, g: g });
    tone(E, out, { f: 4700, t: t, dur: 0.13, g: g * 0.35, a: 0.001 });
    tone(E, out, { f: 6100, t: t + 0.012, dur: 0.1, g: g * 0.2, a: 0.001 });
  }
  // 拍子木「カッ」
  function ki(E, out, t, g) {
    tone(E, out, { f: 1850, t: t, dur: 0.1, g: g * 0.5, a: 0.001 });
    tone(E, out, { f: 2780, t: t, dur: 0.055, g: g * 0.25, a: 0.001 });
    tone(E, out, { f: 1210, t: t, dur: 0.06, g: g * 0.2, a: 0.001 });
    noise(E, out, { ft: 'highpass', f: 3000, t: t, dur: 0.014, g: g * 0.45 });
  }
  // 琴ふう(はじいてすぐ減る。三角波+少しの倍音)
  function koto(E, out, t, f, g, dur) {
    tone(E, out, { type: 'triangle', f: f, t: t, dur: dur, g: g, a: 0.003 });
    tone(E, out, { f: f * 2, t: t, dur: dur * 0.45, g: g * 0.28, a: 0.002 });
    tone(E, out, { f: f * 3, t: t, dur: dur * 0.2, g: g * 0.1, a: 0.002 });
    noise(E, out, { f: Math.min(6000, f * 3), q: 2, t: t, dur: 0.012, g: g * 0.25 });
  }
  // 三味線ふう(ビンと鳴ってすぐ丸くなる+バチの当たる音)
  // ※ BGM でたくさん鳴るので、フィルターを使わない軽い作り(明るい波を短く+丸い波を長く)
  function shami(E, out, t, f, g, dur) {
    tone(E, out, { type: 'triangle', f: f, t: t, dur: dur, g: g * 0.62, a: 0.002 });
    tone(E, out, { type: 'sawtooth', f: f, t: t, dur: Math.min(dur, 0.14), g: g * 0.3, a: 0.002 });
    noise(E, out, { f: 1700, q: 1, t: t, dur: 0.018, g: g * 0.45 });
  }
  // 笛ふう(正弦波+ゆれ+少しの息)
  function fue(E, out, t, f, g, dur) {
    var v = { rate: 5.3, depth: f * 0.007, delay: 0.14 };
    tone(E, out, { f: f * 0.97, f2: f, ft: 0.05, t: t, dur: dur, g: g, a: 0.045, rel: 0.08, vib: v });
    tone(E, out, { f: f * 2 * 0.97, f2: f * 2, ft: 0.05, t: t, dur: dur, g: g * 0.12, a: 0.05, rel: 0.08 });
    noise(E, out, { f: f * 1.5, q: 4, t: t, dur: dur, g: g * 0.3, a: 0.03, rel: 0.08 });
  }
  // 低い音
  function bass(E, out, t, f, g, dur) {
    tone(E, out, { type: 'triangle', f: f, t: t, dur: dur, g: g, a: 0.004 });
    tone(E, out, { type: 'sawtooth', f: f, t: t, dur: Math.min(dur, 0.09), g: g * 0.16, a: 0.004 });
  }
  // BGM 用の軽い太鼓(音の数を少なく・短く)
  function donLite(E, out, t, g, big) {
    var k = big ? 0.72 : 1;
    tone(E, out, { type: 'triangle', f: 190 * k, f2: 55 * k, ft: 0.11, t: t, dur: big ? 0.5 : 0.3, g: g * 1.1, a: 0.003 });
    noise(E, out, { ft: 'lowpass', f: 700, t: t, dur: 0.05, g: g * 0.4 });
  }
  // 太鼓のふちの「カッ」
  function kaLite(E, out, t, g) {
    tone(E, out, { type: 'triangle', f: 980, t: t, dur: 0.045, g: g * 0.7, a: 0.001 });
    noise(E, out, { f: 2400, q: 1.5, t: t, dur: 0.03, g: g * 0.5 });
  }

  // 音の名前 → 周波数('D5' 'F#4' 'Bb3')
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function hz(s) {
    var n = NOTE[s.charAt(0)], i = 1, c = s.charAt(1);
    if (c === '#') { n++; i = 2; } else if (c === 'b') { n--; i = 2; }
    return 440 * Math.pow(2, (n - 9 + (parseInt(s.substr(i), 10) - 4) * 12) / 12);
  }

  // ───────── 効果音 ─────────
  var SFX = {};

  // 羽子板で羽根を打つ木の「カーン」
  SFX.hit = function (E, out, t, o) {
    var r = clamp(num(o.rally, 0), 0, 30), p = clamp(num(o.power, 0.7), 0, 1);
    var k = Math.min(1.8, 1 + 0.03 * r), g = 0.5 + 0.5 * p;
    noise(E, out, { f: 2600 * Math.sqrt(k), q: 0.7, t: t, dur: 0.03, g: 0.5 * g });
    tone(E, out, { f: 680 * k, t: t, dur: 0.13, g: 0.6 * g, a: 0.0015 });
    tone(E, out, { f: 1110 * k, t: t, dur: 0.09, g: 0.32 * g, a: 0.0015 });
    tone(E, out, { type: 'triangle', f: 1720 * k, t: t, dur: 0.05, g: 0.16 * g, a: 0.001 });
    tone(E, out, { f: 320, f2: 190, t: t, dur: 0.06, g: 0.22 * g * (0.4 + 0.6 * p), a: 0.002 });
  };
  // かんぺき: 明るい鈴のキラッ(hit に重ねる)
  SFX.perfect = function (E, out, t) {
    tone(E, out, { f: 1976, t: t, dur: 0.32, g: 0.2, a: 0.002 });
    tone(E, out, { f: 2960, t: t + 0.055, dur: 0.4, g: 0.17, a: 0.002 });
    tone(E, out, { f: 4740, t: t, dur: 0.12, g: 0.04, a: 0.001 });
    tone(E, out, { f: 7100, t: t + 0.055, dur: 0.12, g: 0.03, a: 0.001 });
    noise(E, out, { ft: 'highpass', f: 7000, t: t, dur: 0.05, g: 0.06 });
  };
  SFX.good = function (E, out, t) {
    tone(E, out, { f: 1320, t: t, dur: 0.16, g: 0.2, a: 0.002 });
    tone(E, out, { f: 1980, t: t, dur: 0.1, g: 0.07, a: 0.002 });
  };
  SFX.oshii = function (E, out, t) {
    tone(E, out, { type: 'triangle', f: 392, f2: 311, t: t, dur: 0.18, g: 0.3, a: 0.004, lp: 900 });
    noise(E, out, { ft: 'lowpass', f: 500, t: t, dur: 0.04, g: 0.16 });
  };
  // 空振りの「スカッ」
  SFX.whiff = function (E, out, t) {
    noise(E, out, { f: 700, fpts: [[0.08, 2800], [0.22, 900]], q: 1.4, t: t, dur: 0.22, g: 0.55, a: 0.04 });
    noise(E, out, { ft: 'highpass', f: 4000, t: t + 0.03, dur: 0.1, g: 0.08, a: 0.03 });
  };
  // 強打
  SFX.smash = function (E, out, t) {
    don(E, out, t, 0.8);
    noise(E, out, { ft: 'highpass', f: 2500, t: t, dur: 0.05, g: 0.45 });
    tone(E, out, { f: 880, t: t, dur: 0.11, g: 0.36, a: 0.001 });
    tone(E, out, { f: 1430, t: t, dur: 0.07, g: 0.2, a: 0.001 });
  };
  // 必殺のため(0.6秒で上がる+太鼓の連打)
  SFX.special = function (E, out, t) {
    var at = [0, 0.14, 0.26, 0.36, 0.44, 0.5, 0.55], i;
    tone(E, out, { type: 'sawtooth', f: 196, f2: 784, ft: 0.6, t: t, dur: 0.64, g: 0.16, a: 0.06, rel: 0.05, lp: 900, lp2: 4200, lpt: 0.6 });
    tone(E, out, { f: 392, f2: 1568, ft: 0.6, t: t, dur: 0.64, g: 0.15, a: 0.06, rel: 0.05 });
    noise(E, out, { ft: 'highpass', f: 1500, f2: 6000, t: t, dur: 0.64, g: 0.1, a: 0.5, rel: 0.05 });
    for (i = 0; i < at.length; i++) don(E, out, t + at[i], 0.3 + i * 0.05, false, true);
  };
  // 必殺を打った瞬間(大太鼓ドン+金属のキーン)
  SFX.specialHit = function (E, out, t) {
    don(E, out, t, 0.95, true);
    noise(E, out, { ft: 'lowpass', f: 1500, f2: 300, t: t, dur: 0.14, g: 0.45 });
    noise(E, out, { ft: 'highpass', f: 5000, t: t, dur: 0.06, g: 0.28 });
    tone(E, out, { f: 2310, t: t, dur: 1.0, g: 0.13, a: 0.001 });
    tone(E, out, { f: 2322, t: t, dur: 1.0, g: 0.07, a: 0.001 });
    tone(E, out, { f: 3460, t: t, dur: 0.8, g: 0.09, a: 0.001 });
    tone(E, out, { f: 5050, t: t, dur: 0.5, g: 0.05, a: 0.001 });
  };
  // 羽根が地面に落ちた
  SFX.drop = function (E, out, t) {
    tone(E, out, { f: 240, f2: 150, t: t, dur: 0.07, g: 0.32, a: 0.002 });
    noise(E, out, { ft: 'lowpass', f: 1000, t: t, dur: 0.035, g: 0.25 });
    tone(E, out, { type: 'triangle', f: 900, t: t, dur: 0.025, g: 0.08, a: 0.001 });
  };
  // 墨を顔にぬる「ぺたっ」
  SFX.peta = function (E, out, t) {
    tone(E, out, { f: 170, f2: 85, t: t, dur: 0.11, g: 0.55, a: 0.004 });
    noise(E, out, { ft: 'lowpass', f: 1400, f2: 350, t: t, dur: 0.08, g: 0.45, a: 0.004 });
    noise(E, out, { f: 600, q: 2, t: t + 0.035, dur: 0.04, g: 0.2, a: 0.003 });
  };
  SFX.taiko = function (E, out, t, o) { don(E, out, t, 0.85, !!o.big); };
  // 拍子木(opt.n 回、だんだん速く)
  SFX.hyoshigi = function (E, out, t, o) {
    var n = Math.round(clamp(num(o.n, 2), 1, 12)), gap = 0.28, i;
    for (i = 0; i < n; i++) {
      ki(E, out, t, 0.85);
      t += gap;
      gap = Math.max(0.07, gap * 0.8);
    }
  };
  // 歓声ふう「わあっ」
  SFX.cheer = function (E, out, t) {
    noise(E, out, { f: 600, fpts: [[0.3, 1300], [0.9, 1000]], q: 0.8, t: t, dur: 0.9, g: 0.36, a: 0.2, rel: 0.45 });
    noise(E, out, { f: 2200, f2: 3000, q: 1, t: t, dur: 0.85, g: 0.15, a: 0.25, rel: 0.4 });
    noise(E, out, { f: 350, f2: 500, q: 1, t: t, dur: 0.8, g: 0.16, a: 0.2, rel: 0.4 });
    tone(E, out, { type: 'sawtooth', f: 300, f2: 392, ft: 0.3, t: t, dur: 0.8, g: 0.03, a: 0.2, rel: 0.4, lp: 1400 });
    tone(E, out, { type: 'sawtooth', f: 371, f2: 494, ft: 0.34, t: t, dur: 0.8, g: 0.03, a: 0.2, rel: 0.4, lp: 1400 });
  };
  // 残念ふう(下がる)
  SFX.aww = function (E, out, t) {
    noise(E, out, { f: 900, f2: 450, q: 0.9, t: t, dur: 0.8, g: 0.28, a: 0.1, rel: 0.5 });
    tone(E, out, { type: 'sawtooth', f: 233, f2: 165, t: t, dur: 0.75, g: 0.07, a: 0.08, rel: 0.4, lp: 700 });
    tone(E, out, { type: 'sawtooth', f: 294, f2: 208, t: t, dur: 0.75, g: 0.06, a: 0.08, rel: 0.4, lp: 700 });
  };
  // 勝ちの短いファンファーレ(1.6秒)
  SFX.win = function (E, out, t) {
    var m = [['D5', 0, 0.5], ['G5', 0.11, 0.5], ['A5', 0.22, 0.5], ['B5', 0.33, 0.5], ['A5', 0.5, 0.5], ['D6', 0.66, 0.94]], i;
    for (i = 0; i < m.length; i++) koto(E, out, t + m[i][1], hz(m[i][0]), 0.3, m[i][2]);
    koto(E, out, t + 0.66, hz('A5'), 0.18, 0.94);
    koto(E, out, t + 0.66, hz('D4'), 0.22, 0.94);
    fue(E, out, t + 0.66, hz('D6'), 0.13, 0.9);
    don(E, out, t, 0.5);
    don(E, out, t + 0.5, 0.4, false, true);
    don(E, out, t + 0.66, 0.75);
    suzu(E, out, t + 0.66, 0.12);
    suzu(E, out, t + 0.9, 0.09);
    suzu(E, out, t + 1.12, 0.07);
  };
  // 負けの短い音(1.2秒)
  SFX.lose = function (E, out, t) {
    fue(E, out, t, hz('A4'), 0.2, 0.28);
    fue(E, out, t + 0.28, hz('F4'), 0.2, 0.28);
    fue(E, out, t + 0.56, hz('E4'), 0.2, 0.26);
    fue(E, out, t + 0.82, hz('D4'), 0.2, 0.38);
    koto(E, out, t + 0.82, hz('D3'), 0.25, 0.38);
    don(E, out, t + 0.82, 0.35, false, true);
  };
  SFX.ui = function (E, out, t) {
    tone(E, out, { f: 740, t: t, dur: 0.09, g: 0.24, a: 0.002 });
    tone(E, out, { type: 'triangle', f: 1480, t: t, dur: 0.04, g: 0.06, a: 0.002 });
  };
  // 福袋をあける(シャラララ…上がる)
  SFX.open = function (E, out, t) {
    var s = ['D5', 'E5', 'G5', 'A5', 'B5', 'D6', 'E6', 'G6', 'A6', 'B6', 'D7', 'E7'], i;
    for (i = 0; i < s.length; i++) tone(E, out, { f: hz(s[i]), t: t + i * 0.045, dur: 0.2, g: 0.11, a: 0.002 });
    noise(E, out, { ft: 'highpass', f: 6000, t: t, dur: 0.62, g: 0.05, a: 0.3, rel: 0.2 });
  };
  // 手に入れた(キラキラ+ドン)
  SFX.get = function (E, out, t) {
    tone(E, out, { f: 1976, t: t, dur: 0.3, g: 0.14, a: 0.002 });
    tone(E, out, { f: 2349, t: t + 0.07, dur: 0.3, g: 0.14, a: 0.002 });
    tone(E, out, { f: 2960, t: t + 0.14, dur: 0.4, g: 0.14, a: 0.002 });
    don(E, out, t + 0.14, 0.6);
    suzu(E, out, t + 0.14, 0.1);
  };
  SFX.stamp = function (E, out, t) {
    tone(E, out, { f: 210, f2: 110, t: t, dur: 0.1, g: 0.6, a: 0.002 });
    tone(E, out, { type: 'triangle', f: 420, t: t, dur: 0.05, g: 0.15, a: 0.002 });
    noise(E, out, { ft: 'lowpass', f: 1200, t: t, dur: 0.03, g: 0.35 });
  };
  SFX.count = function (E, out, t, o) {
    if (o.last) tone(E, out, { f: 1568, t: t, dur: 0.22, g: 0.24, a: 0.003, rel: 0.08 });
    else tone(E, out, { f: 1047, t: t, dur: 0.08, g: 0.22, a: 0.003, rel: 0.03 });
  };
  // あと1つの緊張(低いドドン)
  SFX.matchpoint = function (E, out, t) {
    don(E, out, t, 0.6);
    don(E, out, t + 0.17, 0.85, true);
  };
  // 風(ヒュウ 0.7秒)
  SFX.wind = function (E, out, t) {
    noise(E, out, { f: 350, fpts: [[0.3, 1000], [0.7, 450]], q: 2.5, t: t, dur: 0.7, g: 0.6, a: 0.25, rel: 0.35 });
    noise(E, out, { f: 1500, fpts: [[0.3, 2600], [0.7, 1200]], q: 3, t: t, dur: 0.7, g: 0.16, a: 0.25, rel: 0.35 });
  };

  // 効果音ごとの音量(聞こえ方をそろえるための倍率。いちばん大事な hit を主役に)
  var VOL = {
    hit: 0.85, perfect: 1, good: 0.9, oshii: 0.9, whiff: 1.5, smash: 0.9, special: 0.8, specialHit: 1,
    drop: 1, peta: 0.9, taiko: 0.9, hyoshigi: 0.8, cheer: 1.5, aww: 1.6, win: 0.8, lose: 0.9,
    ui: 1, open: 1.5, get: 0.8, stamp: 0.9, count: 1.25, matchpoint: 0.9, wind: 1.6
  };
  // 効果音を1つ鳴らす(本番でも確かめ用でも同じ道を通る)
  function playSfx(E, name, t, opt, dry) {
    var o = (opt && typeof opt === 'object') ? opt : {};
    var g = E.ac.createGain();
    g.gain.value = (VOL[name] || 1) * clamp(num(o.vol, 1), 0, 2);
    g.connect(dry ? E.dry : E.sfx);
    SFX[name](E, g, t, o);
    return g;
  }

  // ───────── BGM(自作の和風ループ) ─────────
  // seq は「音の名前:長さ」をならべたもの。'-' は休み、'|' は見やすさのための区切り。
  // 長さの単位は 1小節を spb 個に分けた 1つ分。drums は 1小節ぶんの文字(D=ドン d=小さいドン B=大太鼓 k=カッ s=鈴)。
  var SONGS = {
    // 晴れやかでゆったり・琴(後半に笛が重なる)
    title: {
      bpm: 84, spb: 8, bars: 16,
      parts: [
        { inst: 'koto', g: 0.5, seq:
          'A4:2 B4:1 D5:1 E5:4 | D5:2 B4:2 A4:4 | G4:2 A4:1 B4:1 D5:2 B4:2 | A4:6 -:2 | ' +
          'E5:2 G5:1 E5:1 D5:4 | B4:2 D5:2 E5:2 D5:2 | B4:2 A4:2 G4:2 E4:2 | G4:2 A4:6' },
        { inst: 'koto', g: 0.26, seq:
          'D3:2 A3:2 D4:2 A3:2 | D3:2 A3:2 E4:2 A3:2 | G3:2 D4:2 G4:2 D4:2 | A3:2 E4:2 A4:2 E4:2 | ' +
          'E3:2 B3:2 E4:2 B3:2 | G3:2 D4:2 G4:2 D4:2 | E3:2 B3:2 G3:2 D4:2 | A3:2 E4:2 A4:4' },
        { inst: 'fue', g: 0.15, from: 8, seq:
          'A5:6 -:2 | -:4 E5:4 | D5:6 -:2 | -:8 | B5:6 -:2 | -:4 G5:4 | E5:6 -:2 | -:8' }
      ],
      drums: [
        { pat: ['s.......', '........'] },
        { pat: ['d.......', '........', '........', '........'] }
      ]
    },
    // 明るく弾む・三味線+太鼓(2周目に笛と鈴が重なる)
    match: {
      bpm: 126, spb: 16, bars: 16,
      parts: [
        { inst: 'shami', g: 0.52, seq:
          'D5:3 E5:1 G5:2 E5:2 D5:2 B4:2 A4:4 | A4:2 B4:1 D5:1 E5:2 D5:2 B4:2 A4:2 G4:2 A4:2 | ' +
          'D5:3 E5:1 G5:2 A5:2 B5:3 A5:1 G5:2 E5:2 | D5:3 E5:1 D5:2 B4:2 A4:6 -:2 | ' +
          'G5:2 -:1 G5:1 A5:2 G5:2 E5:3 D5:1 E5:4 | G5:2 -:1 G5:1 A5:2 B5:2 A5:3 G5:1 E5:4 | ' +
          'D5:1 E5:1 G5:2 E5:1 G5:1 A5:2 G5:2 E5:2 D5:2 B4:2 | A4:2 B4:2 D5:2 E5:2 D5:6 -:2' },
        { inst: 'bass', g: 0.42, seq:
          'D3:2 -:2 D3:2 A3:2 D3:2 -:2 A3:2 D3:2 | D3:2 -:2 D3:2 A3:2 D3:2 -:2 A3:2 D3:2 | ' +
          'D3:2 -:2 D3:2 A3:2 D3:2 -:2 A3:2 D3:2 | A2:2 -:2 A2:2 E3:2 D3:2 -:2 D3:2 -:2 | ' +
          'G3:2 -:2 G3:2 D3:2 G3:2 -:2 D3:2 G3:2 | G3:2 -:2 G3:2 D3:2 G3:2 -:2 D3:2 G3:2 | ' +
          'D3:2 -:2 D3:2 A3:2 D3:2 -:2 A3:2 D3:2 | A2:2 -:2 A2:2 -:2 D3:2 -:2 D3:2 A2:2' },
        { inst: 'fue', g: 0.13, from: 8, seq:
          'D5:12 -:4 | A4:8 B4:8 | D5:8 E5:8 | A4:12 -:4 | B4:12 -:4 | B4:8 D5:8 | G5:8 E5:8 | D5:12 -:4' }
      ],
      drums: [
        { pat: ['D...k...D.D.k...', 'D...k...D.D.k...', 'D...k...D.D.k...', 'D...k..D..D.k.k.',
                'D...k...D.D.k...', 'D...k...D.D.k...', 'D...k...D.D.k...', 'D...k...D.D.kkDD'] },
        { pat: ['......s.......s.'], from: 8 }
      ]
    },
    // 少し速く力強い・太鼓多め(2周目は琴が同じ節を重ねる)
    boss: {
      bpm: 144, spb: 16, bars: 16,
      parts: [
        { inst: 'shami', g: 0.46, seq:
          'D4:2 D4:2 F4:1 G4:1 A4:2 G4:2 F4:2 D4:4 | C4:2 D4:2 F4:2 D4:2 C4:2 A3:2 C4:4 | ' +
          'D4:2 D4:2 F4:1 G4:1 A4:2 C5:3 A4:1 G4:2 A4:2 | G4:2 F4:2 D4:2 C4:2 D4:6 -:2 | ' +
          'A4:3 A4:1 G4:2 A4:2 C5:2 A4:2 G4:4 | F4:3 F4:1 D4:2 F4:2 G4:2 F4:2 D4:4 | ' +
          'A3:1 C4:1 D4:2 C4:1 D4:1 F4:2 D4:1 F4:1 G4:2 A4:2 C5:2 | A4:2 G4:2 F4:2 G4:2 D4:6 -:2' },
        { inst: 'koto', g: 0.24, from: 8, seq:
          'D5:2 D5:2 F5:1 G5:1 A5:2 G5:2 F5:2 D5:4 | C5:2 D5:2 F5:2 D5:2 C5:2 A4:2 C5:4 | ' +
          'D5:2 D5:2 F5:1 G5:1 A5:2 C6:3 A5:1 G5:2 A5:2 | G5:2 F5:2 D5:2 C5:2 D5:6 -:2 | ' +
          'A5:3 A5:1 G5:2 A5:2 C6:2 A5:2 G5:4 | F5:3 F5:1 D5:2 F5:2 G5:2 F5:2 D5:4 | ' +
          'A4:1 C5:1 D5:2 C5:1 D5:1 F5:2 D5:1 F5:1 G5:2 A5:2 C6:2 | A5:2 G5:2 F5:2 G5:2 D5:6 -:2' },
        { inst: 'bass', g: 0.34, seq:
          'D3:2 D3:2 D3:2 D3:2 D3:2 D3:2 D3:2 D3:2 | C3:2 C3:2 C3:2 C3:2 C3:2 C3:2 C3:2 C3:2 | ' +
          'D3:2 D3:2 D3:2 D3:2 D3:2 D3:2 D3:2 D3:2 | G3:2 G3:2 F3:2 F3:2 D3:2 D3:2 D3:2 -:2 | ' +
          'F3:2 F3:2 F3:2 F3:2 F3:2 F3:2 F3:2 F3:2 | F3:2 F3:2 F3:2 F3:2 D3:2 D3:2 D3:2 D3:2 | ' +
          'D3:2 D3:2 D3:2 D3:2 F3:2 F3:2 G3:2 G3:2 | A3:2 A3:2 G3:2 G3:2 D3:2 D3:2 D3:2 -:2' }
      ],
      drums: [
        { pat: ['D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'D..Dk.D.D.DDk.kk',
                'D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'D..Dk.D.D.DDk.kk',
                'D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'D..Dk.D.D.DDk.kk',
                'D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'D..Dk.D.D..Dk.D.', 'DDkDDkDDkDDkDDDD'] },
        { pat: ['B...............', '................', '................', '................'] }
      ]
    },
    // おだやか・笛と琴
    result: {
      bpm: 76, spb: 8, bars: 8,
      parts: [
        { inst: 'fue', g: 0.17, seq:
          'D5:4 E5:2 G5:2 | E5:4 D5:4 | C5:2 D5:2 E5:2 D5:2 | A4:6 -:2 | ' +
          'G4:2 A4:2 C5:4 | D5:4 E5:2 D5:2 | C5:2 A4:2 G4:2 A4:2 | G4:6 -:2' },
        { inst: 'koto', g: 0.27, seq:
          'G3:1 D4:1 G4:1 D4:1 A4:1 D4:1 G4:1 D4:1 | C3:1 G3:1 C4:1 G3:1 E4:1 G3:1 C4:1 G3:1 | ' +
          'A3:1 E4:1 A4:1 E4:1 G4:1 E4:1 A4:1 E4:1 | D3:1 A3:1 D4:1 A3:1 E4:1 A3:1 D4:1 A3:1 | ' +
          'C3:1 G3:1 C4:1 G3:1 E4:1 G3:1 C4:1 G3:1 | G3:1 D4:1 G4:1 D4:1 A4:1 D4:1 G4:1 D4:1 | ' +
          'A3:1 E4:1 A4:1 E4:1 G4:1 E4:1 A4:1 E4:1 | G3:1 D4:1 G4:1 D4:1 G4:4' }
      ],
      drums: [
        { pat: ['s.......', '........', '........', '........'] }
      ]
    }
  };

  // 曲を「何番目のきざみで何を鳴らすか」の表に直す(最初に使うときだけ)
  var compiled = {};
  function getSong(name) {
    if (typeof name !== 'string' || !own(SONGS, name)) return null;
    if (compiled[name]) return compiled[name];
    var def = SONGS[name], spb = def.spb, total = def.bars * spb;
    var sd = 60 / def.bpm * 4 / spb;   // きざみ1つの秒数
    var steps = [], i, p, s, k;
    for (i = 0; i < total; i++) steps.push([]);
    for (p = 0; p < def.parts.length; p++) {
      var part = def.parts[p], toks = part.seq.split(/\s+/), pos = 0, map = {};
      for (i = 0; i < toks.length; i++) {
        if (!toks[i] || toks[i] === '|') continue;
        var tk = toks[i].split(':'), len = parseInt(tk[1], 10) || 1;
        if (tk[0] !== '-') map[pos] = [hz(tk[0]), len];
        pos += len;
      }
      var from = (part.from || 0) * spb, to = (part.to == null ? def.bars : part.to) * spb;
      for (s = from; s < to; s++) {
        var e = map[(s - from) % pos];
        if (e) steps[s].push([part.inst, e[0], part.g, e[1] * sd]);
      }
    }
    for (p = 0; p < (def.drums || []).length; p++) {
      var dr = def.drums[p], b0 = dr.from || 0, b1 = dr.to == null ? def.bars : dr.to, bar;
      for (bar = b0; bar < b1; bar++) {
        var str = dr.pat[(bar - b0) % dr.pat.length];
        for (k = 0; k < spb; k++) {
          var ch = str.charAt(k);
          if (ch && ch !== '.') steps[bar * spb + k].push([ch, 0, 1, 0]);
        }
      }
    }
    compiled[name] = { steps: steps, sd: sd, total: total };
    return compiled[name];
  }

  function playEv(E, out, ev, t) {
    var f = ev[1], g = ev[2], d = ev[3];
    switch (ev[0]) {
      case 'koto': koto(E, out, t, f, g, Math.min(1.8, d * 1.4 + 0.5)); break;
      case 'shami': shami(E, out, t, f, g, Math.min(0.9, d * 0.9 + 0.1)); break;
      case 'fue': fue(E, out, t, f, g, d * 0.97); break;
      case 'bass': bass(E, out, t, f, g, Math.min(0.5, d * 0.9 + 0.08)); break;
      case 'D': donLite(E, out, t, 0.5); break;
      case 'd': donLite(E, out, t, 0.28); break;
      case 'B': donLite(E, out, t, 0.45, true); break;
      case 'k': kaLite(E, out, t, 0.34); break;
      case 's': suzu(E, out, t, 0.12); break;
    }
  }

  // ───────── 自作ループを鳴らす(先読みで予約) ─────────
  function startSynth(name) {
    var song = getSong(name);
    if (!song || !live) return null;
    var E = live, ac = E.ac, now = ac.currentTime, g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1, now + FADE * 0.6);
    g.connect(E.duck);
    var tr = { kind: 'synth', name: name, gain: g, step: 0, next: now + 0.08, timer: 0, retryFile: null };
    tr.tick = function () {
      try {
        if (paused) return;
        var n = ac.currentTime, guard = 0, evs, i;
        if (tr.next < n) tr.next = n + 0.02;      // おくれた分は捨てる
        while (tr.next < n + LOOKAHEAD && guard++ < 32) {
          evs = song.steps[tr.step];
          for (i = 0; i < evs.length; i++) playEv(E, g, evs[i], tr.next);
          tr.next += song.sd;
          tr.step = (tr.step + 1) % song.total;
        }
      } catch (e) {}
    };
    tr.timer = setInterval(tr.tick, TICK_MS);
    tr.tick();
    return tr;
  }
  function stopSynth(tr, fade) {
    try { clearInterval(tr.timer); } catch (e) {}
    tr.timer = 0;
    try {
      var now = live.ac.currentTime, p = tr.gain.gain;
      p.cancelScheduledValues(now);
      p.setValueAtTime(Math.max(0.0001, num(p.value, 1)), now);
      p.linearRampToValueAtTime(0.0001, now + fade);
      setTimeout(function () { try { tr.gain.disconnect(); } catch (e) {} }, fade * 1000 + 250);
    } catch (e2) {}
  }

  // ───────── 音楽ファイル(ASSETS.bgm に書いてあるとき) ─────────
  function fileUrl(name) {
    try {
      var a = W.ASSETS, u = a && a.bgm && typeof name === 'string' && own(a.bgm, name) ? a.bgm[name] : null;
      return (typeof u === 'string' && u) ? u : null;
    } catch (e) { return null; }
  }
  // 同じ場所(http/https)のファイルだけ WebAudio の配線に通せる
  function sameOriginHttp(url) {
    try {
      var p = W.location.protocol;
      if (p !== 'http:' && p !== 'https:') return false;
      if (/^[a-z][a-z0-9+.\-]*:/i.test(url) || url.indexOf('//') === 0) {
        var a = document.createElement('a');
        a.href = url;
        return a.protocol === p && a.host === W.location.host;
      }
      return true;
    } catch (e) { return false; }
  }
  function setFileVol(f) {
    if (f.gain) return;
    try { f.el.volume = clamp(BGM_VOL * f.fade * fileDuck, 0, 1); } catch (e) {}
  }
  function getFile(name) {
    var url = fileUrl(name);
    if (!url || !live) return null;
    var f = files[name];
    if (f && f.url === url) return f;
    var el;
    try { el = new W.Audio(); } catch (e) { return null; }
    if (!el || typeof el.play !== 'function') return null;
    f = { name: name, url: url, el: el, node: null, gain: null, bad: false, want: false, primed: false, fade: 0, ftimer: 0 };
    try {
      el.loop = true;
      el.preload = 'none';
      if (el.setAttribute) el.setAttribute('playsinline', '');
      if (el.addEventListener) el.addEventListener('error', function () { f.bad = true; fileFailed(f, false); });
      if (sameOriginHttp(url) && live.ac.createMediaElementSource) {
        try {
          f.node = live.ac.createMediaElementSource(el);
          f.gain = live.ac.createGain();
          f.gain.gain.value = 0;
          f.node.connect(f.gain);
          f.gain.connect(live.duck);
        } catch (e1) { f.node = null; f.gain = null; }
      }
      if (!f.gain) el.volume = 0;
      el.src = url;
    } catch (e2) { return null; }
    files[name] = f;
    return f;
  }
  function fadeFile(f, to, sec) {
    try {
      if (f.gain) {
        var now = live.ac.currentTime, p = f.gain.gain;
        p.cancelScheduledValues(now);
        p.setValueAtTime(clamp(num(p.value, 0), 0, 1), now);
        p.linearRampToValueAtTime(to, now + sec);
        return;
      }
      if (f.ftimer) clearInterval(f.ftimer);
      var from = f.fade, t0 = Date.now();
      f.ftimer = setInterval(function () {
        var k = Math.min(1, (Date.now() - t0) / (sec * 1000));
        f.fade = from + (to - from) * k;
        setFileVol(f);
        if (k >= 1) { clearInterval(f.ftimer); f.ftimer = 0; }
      }, 40);
    } catch (e) {}
  }
  function playEl(f) {
    try {
      var p = f.el.play();
      if (p && p.then) {
        p.then(function () { f.primed = true; }, function (err) {
          if (!f.want || paused) return;
          var n = err && err.name;
          if (n === 'AbortError') return;
          if (n === 'NotAllowedError') fileFailed(f, true);
          else { f.bad = true; fileFailed(f, false); }
        });
      }
    } catch (e) { f.bad = true; fileFailed(f, false); }
  }
  // ファイルが鳴らせなかった → 自作のループに戻す(blocked=タップの外だったので止められただけ → 次のタップでもう一度ためす)
  function fileFailed(f, blocked) {
    try {
      f.want = false;
      try { f.el.pause(); } catch (e) {}
      if (cur && cur.kind === 'file' && cur.f === f) {
        cur = (bgmOn && !paused) ? startSynth(f.name) : null;
        if (cur && blocked) cur.retryFile = f;
      }
    } catch (e2) {}
  }
  function startFile(f) {
    f.want = true;
    try { f.el.muted = false; } catch (e) {}
    try { f.el.currentTime = 0; } catch (e1) {}
    fadeFile(f, 1, FADE * 0.6);
    var tr = { kind: 'file', name: f.name, f: f };
    cur = tr;
    playEl(f);
    return cur;
  }
  function stopFile(tr, fade) {
    var f = tr.f;
    f.want = false;
    fadeFile(f, 0, fade);
    setTimeout(function () { if (!f.want) { try { f.el.pause(); } catch (e) {} } }, fade * 1000 + 40);
  }
  // タップの中で、全部の曲の <audio> を「一度だけ再生→すぐ止める」。iPhone で後から自動で鳴らせるようにする下準備
  function primeFiles() {
    var a;
    try { a = W.ASSETS && W.ASSETS.bgm; } catch (e) { a = null; }
    if (!a || !live || !bgmOn) return;   // BGM 切のときは 読みこみもしない
    var k;
    for (k in a) {
      if (!own(a, k)) continue;
      primeOne(getFile(k));
    }
  }
  function primeOne(f) {
    if (!f || f.primed || f.bad) return;
    f.primed = true;
    if (f.want) return;
    try {
      f.el.muted = true;
      var done = function () {
        if (!f.want) { try { f.el.pause(); f.el.currentTime = 0; } catch (e) {} }
        try { f.el.muted = false; } catch (e2) {}
      };
      var p = f.el.play();
      if (p && p.then) p.then(done, function () { try { f.el.muted = false; } catch (e) {} });
      else done();
    } catch (e3) {}
  }

  // ───────── BGM の切りかえ ─────────
  function stopCur(fade) {
    var c = cur;
    cur = null;
    if (!c) return;
    try {
      if (c.kind === 'synth') stopSynth(c, fade);
      else stopFile(c, fade);
    } catch (e) {}
  }
  function applyBgm() {
    if (!live || !unlocked || paused) return;
    var target = bgmOn ? wantBgm : null;
    if (cur && cur.name === target) return;     // 同じ曲なら何もしない
    if (cur) stopCur(bgmOn ? FADE : 0.06);
    if (!target) return;
    var f = getFile(target);
    if (f && !f.bad) startFile(f);
    else cur = startSynth(target);
  }

  // ───────── AudioContext を作る・起こす ─────────
  function init() {
    if (live || failCount >= 3) return;
    var AC = W.AudioContext || W.webkitAudioContext;
    if (!AC) return;
    var ac = null;
    try {
      ac = new AC();
      live = makeEnv(ac);
      live.sfx.gain.value = sfxOn ? SFX_VOL : 0;
    } catch (e) {
      live = null;
      failCount++;
      try { if (ac && ac.close) quiet(ac.close()); } catch (e2) {}
    }
  }
  function wake() {
    try {
      var ac = live.ac;
      if (ac.state && ac.state !== 'running' && ac.state !== 'closed' && ac.resume) quiet(ac.resume());
    } catch (e) {}
  }
  // 画面をさわるたびに: 止まっていたら起こす・止められていたファイルをもう一度ためす
  function onGesture() {
    try {
      if (!live || !unlocked || paused) return;
      wake();
      primeFiles();
      if (cur && cur.kind === 'synth' && cur.retryFile && !cur.retryFile.bad && bgmOn) {
        var tr = cur, f = tr.retryFile;
        tr.retryFile = null;
        f.want = true;
        try { f.el.muted = false; f.el.currentTime = 0; } catch (e) {}
        var p = f.el.play();
        if (p && p.then) {
          p.then(function () {
            try {
              if (cur === tr && f.want) {
                stopSynth(tr, FADE);
                cur = { kind: 'file', name: f.name, f: f };
                fadeFile(f, 1, FADE);
              } else if (!(cur && cur.kind === 'file' && cur.f === f)) {
                f.want = false;
                f.el.pause();
              }
            } catch (e) {}
          }, function () { f.want = false; });
        }
      }
    } catch (e2) {}
  }

  // ───────── 外から使う関数 ─────────
  var SND = {};

  SND.unlock = function () {
    try {
      init();
      if (!live) return;
      wake();
      if (!unlocked) {
        unlocked = true;
        try {   // iPhone の音を起こすための、無音の1つぶ
          var ac = live.ac, b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource();
          s.buffer = b;
          s.connect(ac.destination);
          s.start(0);
        } catch (e) {}
      }
      if (!gestureOn && W.document && document.addEventListener) {
        gestureOn = true;
        document.addEventListener('touchend', onGesture, true);
        document.addEventListener('click', onGesture, true);
        document.addEventListener('keydown', onGesture, true);
      }
      primeFiles();
      applyBgm();
    } catch (e2) {}
  };

  SND.setEnabled = function (s, b) {
    try {
      if (s !== undefined) sfxOn = !!s;
      if (b !== undefined) bgmOn = !!b;
      if (!live) return;
      try {
        var now = live.ac.currentTime, p = live.sfx.gain;
        p.cancelScheduledValues(now);
        p.setValueAtTime(sfxOn ? SFX_VOL : 0, now);
      } catch (e) {}
      applyBgm();
    } catch (e2) {}
  };

  SND.play = function (name, opt) {
    try {
      if (!sfxOn || paused || !unlocked || !live) return;
      if (typeof name !== 'string' || !own(SFX, name)) return;
      wake();
      var now = live.ac.currentTime;
      if (lastPlay[name] !== undefined && now - lastPlay[name] < 0.03 && now >= lastPlay[name]) return;
      lastPlay[name] = now;
      var g = playSfx(live, name, now + 0.004, opt, now < 0.25);
      setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 4000);   // 鳴りおわったら片づける
    } catch (e) {}
  };

  SND.bgm = function (name) {
    try {
      wantBgm = (typeof name === 'string' && (own(SONGS, name) || fileUrl(name))) ? name : null;
      applyBgm();
    } catch (e) {}
  };

  SND.duck = function (ms) {
    try {
      if (!live) return;
      var d = clamp(num(ms, 120), 20, 3000) / 1000;
      var now = live.ac.currentTime, p = live.duck.gain;
      p.cancelScheduledValues(now);
      p.setValueAtTime(clamp(num(p.value, 1), DUCK_TO, 1), now);
      p.linearRampToValueAtTime(DUCK_TO, now + 0.015);
      p.setValueAtTime(DUCK_TO, now + 0.015 + d);
      p.linearRampToValueAtTime(1, now + 0.015 + d + 0.14);
      // volume で鳴らしているファイルにも同じように効かせる
      if (cur && cur.kind === 'file' && !cur.f.gain) {
        var f = cur.f;
        fileDuck = DUCK_TO;
        setFileVol(f);
        if (fileDuckTimer) clearTimeout(fileDuckTimer);
        fileDuckTimer = setTimeout(function () { fileDuck = 1; fileDuckTimer = 0; setFileVol(f); }, d * 1000 + 15);
      }
    } catch (e) {}
  };

  SND.pause = function () {
    try {
      paused = true;
      if (!live) return;
      if (cur && cur.kind === 'file') { try { cur.f.el.pause(); } catch (e) {} }
      try { if (live.ac.suspend) quiet(live.ac.suspend()); } catch (e1) {}
    } catch (e2) {}
  };

  SND.resume = function () {
    try {
      paused = false;
      if (!live) return;
      wake();
      if (cur && cur.kind === 'file' && cur.f.want) playEl(cur.f);
      applyBgm();
    } catch (e) {}
  };

  // 確かめ用: 音は出さずに、その効果音(または 'bgm:match' など)の波形を作って返す
  SND.renderTest = function (name, opt, seconds) {
    var run = function (resolve, reject) {
      try {
        var OAC = W.OfflineAudioContext || W.webkitOfflineAudioContext;
        if (!OAC) throw new Error('OfflineAudioContext がありません');
        name = String(name);
        var isBgm = name.indexOf('bgm:') === 0;
        var sec = clamp(num(seconds, isBgm ? 8 : 2), 0.1, 180), sr = 44100;
        // Chrome のコンプレッサーは「始動して最初の約0.1秒」の音だけ小さくするくせがある。
        // 本番で聞こえる音と同じ数字にするため、PRE 秒だけ先に空回しして、その分は切って返す。
        var PRE = 0.3, cut = Math.round(sr * PRE);
        var oc = new OAC(1, cut + Math.ceil(sr * sec), sr), E = makeEnv(oc), fin = false;
        if (isBgm) {
          var song = getSong(name.substr(4));
          if (!song) throw new Error('知らない曲: ' + name);
          var t = PRE + 0.05, step = 0, i, evs;
          while (t < PRE + sec) {
            evs = song.steps[step];
            for (i = 0; i < evs.length; i++) playEv(E, E.duck, evs[i], t);
            t += song.sd;
            step = (step + 1) % song.total;
          }
        } else {
          if (!own(SFX, name)) throw new Error('知らない効果音: ' + name);
          playSfx(E, name, PRE + 0.01, opt);
        }
        var done = function (buf) {
          if (fin) return;
          fin = true;
          try { resolve(new Float32Array(buf.getChannelData(0).subarray(cut))); } catch (e) { reject(e); }
        };
        oc.oncomplete = function (ev) { done(ev.renderedBuffer); };
        var p = oc.startRendering();
        if (p && p.then) p.then(done, reject);
      } catch (e2) { reject(e2); }
    };
    if (typeof W.Promise !== 'function') return { then: function () { return this; } };
    return new W.Promise(run);
  };

  // 今の様子(確かめ・しらべもの用)
  SND.info = function () {
    try {
      return {
        ok: !!live, unlocked: unlocked, paused: paused, sfxOn: sfxOn, bgmOn: bgmOn,
        want: wantBgm, name: cur ? cur.name : null, kind: cur ? cur.kind : null,
        state: live ? (live.ac.state || '') : ''
      };
    } catch (e) { return { ok: false }; }
  };
  SND.names = function () {
    var a = [], k;
    for (k in SFX) if (own(SFX, k)) a.push(k);
    return a;
  };

  SND.now = function () { return cur ? cur.kind + ':' + cur.name : null; };   // 今の音楽(試し用: 'file:title'=曲のファイル / 'synth:title'=自作の音楽)
  W.SND = SND;
})();
