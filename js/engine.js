'use strict';
/* 試合のしくみ(絵と音から切りはなしてある。試し用に、絵なしで何百試合も回せる)。
   座標: x は -1(画面の左)〜+1(右)。奥行き d は 0(下の人 A)〜1(上の人 B)。高さ z。 */
(function () {
  var CFG = {
    T0: 1.12,            // ふつうの球が 打つ高さに来るまでの秒
    LAND: 0.2,           // 打つ高さを過ぎてから 地面に落ちるまでの秒
    WIN: { n: [60, 125, 200], e: [90, 170, 250] },   // かんぺき・よい・おしい の幅(ミリ秒)。n=ふつう e=やさしい
    EASY_SLOW: 1.16,     // やさしいモードの人へ飛ぶ球は 少しゆっくり
    RALLY_UP: 0.026, RALLY_MIN: 0.55,   // ラリーが続くほど速くなる
    Q: { perfect: 0.84, good: 1, oshii: 1.3 },
    TYPE: { normal: 1, serve: 1.15, smash: 0.7, lob: 1.7, curve: 1.06, clone: 1.1, wind: 1.05, drop: 1.3, special: 0.6 },
    PEAK: { normal: 1.0, serve: 1.1, smash: 0.5, lob: 2.05, curve: 1.0, clone: 1.0, wind: 1.1, drop: 1.5, special: 0.55 },
    SPOTS: [-0.66, 0, 0.66],
    SPD: 0.88, SPD_EASY: 1.08, RECENTER: 0.32,   // 足の速さ(1秒に進む幅)
    REACH: 0.12, STRAIN_W: 0.42, STRAIN_K: 0.55, // 追いつけないと タイミングの幅がせまくなる
    GAUGE: { perfect: 9, good: 3, oshii: 0 }, BEHIND: 1.5, COURSE: 4, EASE_ACC: 1.5,
    SUMI_MAX: 5, POINT_T: 2.7, INTRO_T: 1.7, END_T: 2.6,
    HAND: 0.13, HZ: 0.5,
    /* 空ぶりのあと 打てない秒(ふつう)。LOCK = 丸の近くで 早まった時(丸の 0.26〜0.3秒前に押しても、正しい時に もう1回押せば 打てる長さ)。
       LOCK_LONG = にせものの羽根に ひっかかった時・その球で 羽根が まだ相手の側にあるうち(RENDA[0])に押していた時(= 連打)・ふたり対戦(今までどおり) */
    LOCK: 0.25, LOCK_LONG: 0.36,
    /* 空ぶりのあとの止まり。
       「ふつう」: LOCK 秒。止まっている間に また押すと 1回ごとに KARA[2] 秒 のびる。
       「やさしい」: KARA[0] 秒だけ(少し早く押しても、正しい時に もう1回押せば 打てる)。止まっている間に押した分は覚えておき、止まりが明けた時が 当たりの中なら そのまま打つ。
         同じ球で「空ぶり+止まり中のタップ」が KARA[3] 回を超えたら 連打とみなし、そこからは 1回ごとに KARA[1] 秒 のびる(羽根を見て 1〜3回 押す人には かからない)。
         FAR = [ミリ秒, 秒]: 羽根が まだ遠い(丸に重なる FAR[0] ミリ秒より前)のに押した空ぶりは、止まりが FAR[1] 秒(でたらめに押しても 返せない。丸の近くで早まった人には かからない)。
       相手ごとに ai.kara = [止まり, のび, ふつうの のび, 回数] で変えられる。LOCK_MAX = のびても ここまで
       ai.renda = 割合(0〜1)のある相手(はじめの4人)に「やさしい」で当たる時は、連打の長い止まりを やめる(止まりは いつも KARA[0] 秒)。
         かわりに「連打している球」= 羽根が まだ相手の側にある(道のりの RENDA[0] より手前 で 丸の RENDA[2] ミリ秒より前)うちに押していて その球の2回目より後 / その球で KARA[3] 回より後 /
         ひとつ前の球を 連打で返した(同じラリーの間は 続きとみなす。羽根を見て よい時に1回で打てたら 終わり) は、
         「その球を返せるか」を 球ごとに1回だけ この割合で決める。返せる球は、丸の少し前(当たりの RENDA[1] ミリ秒前まで)から押していれば「おしい」として返る。
         返せない球は 当たりの中で押しても 空ぶり(why 'mash')。押す速さ・指の数では 変わらない。丸の近くで 1〜2回 早まっただけの人・羽根を見て打つ人には かからない */
    RENDA: [0.45, 350, 700],
    KARA: [0.2, 0.3, 0.06, 4], KARA_J: 0.03, LOCK_MAX: 1.3, FAR: [600, 0.5, 2],
    /* 必殺のねらい(数字は 受ける相手の タイミングのぶれに かける)。
       「ふつう」(自分で使いどきを決める): 相手が はしに寄っている時に、いない側へ打つ(good)と まず返されない。相手が まん中にいる時の左右(ok)・まん中へ打つ(mid)・相手のいる側(bad)は 返されやすい
         → 「相手が はしに寄った時に 帯を押す」が 使いどき。
       「やさしい」(自動で出る): SP_AIM_E。今までどおり(苦手な側も good) */
    SP_AIM: { good: 5, ok: 0.8, mid: 1.0, bad: 0.55 },
    SP_AIM_E: { good: 3.2, ok: 1.4, mid: 1.4, bad: 1.0 }, SP_OFF: 0.2,   // SP_OFF = 相手が「はしに寄っている」とみなす位置
    /* 長いラリーは さらに速くなる: LONG[0] 回を超えると 1回ごとに LONG[1] ずつ(LONG[2] まで)。いつまでも終わらない勝負を 短くする */
    LONG: [20, 0.03, 0.47],
    /* とても長いラリー(相手が AI の時だけ): LONG2[0] 回を超えると、1回ごとに 相手のタイミングのぶれが LONG2[1] ずつ ふえ、こちらの当たりの幅が LONG2[2] ずつ せまくなる(LONG2[3] 倍まで)。
       どちらも くたびれて、100回くらいで 決まりやすくなる */
    LONG2: [70, 0.03, 0.012, 0.4],
    HEAT: [0.06, 0.1, 1, 0.3]   // 「かんぺき」で上がる / それ以外で下がる / 点が入ると ここまで下がる(かける) / ここを超えた分だけ 集中に効く
  };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function Match(opt) {
    var m = this;
    m.opt = opt; m.rng = opt.rng || Math.random; m.twoP = !!opt.twoP;
    m.S = { A: mk('A', opt.A), B: mk('B', opt.B) };
    /* 相手の ai.yasashii = 「やさしい」の人と当たるときだけ 変わる数字(横綱など。やさしいでも 歯ごたえを残す) */
    ['A', 'B'].forEach(function (id) { var s = m.S[id], f = m.S[id === 'A' ? 'B' : 'A'], k, n; if (s.ai && s.ai.yasashii && f.human && f.easy) { n = {}; for (k in s.ai) n[k] = s.ai[k]; for (k in s.ai.yasashii) n[k] = s.ai.yasashii[k]; s.ai = n; } });
    m.phase = 'intro'; m.pt = 0; m.time = 0; m.rally = 0; m.maxRally = 0; m.shot = null; m.server = 'A'; m.serveT = 0;
    m.ev = []; m.done = false; m.decided = false; m.winner = null; m.lastPointBy = null; m.pointNo = 0; m.hold = false;
    function mk(id, o) {
      return { id: id, human: !!o.human, easy: !!o.easy, ai: o.ai || null, bot: o.bot || null, look: o.look, name: o.name || '',
        x: 0, sumi: (o.sumi0 || []).slice(), max: o.max || CFG.SUMI_MAX, gauge: 0, swing: 0, lock: 0, manual: !!o.human && !o.easy, armed: false, whiffN: 0, lockTaps: 0, hurt: 0, plan: null, err: null, mood: 'n', lunge: 0, run: 0, lean: 0,
        st: { perfect: 0, good: 0, oshii: 0, streak: 0, maxStreak: 0, special: 0, spReturn: 0, spFinish: 0, was4: false, hits: 0, course: 0, weak: 0 } };
    }
  }
  var P = Match.prototype;
  P.other = function (id) { return id === 'A' ? 'B' : 'A'; };
  P.gauss = function () { var u = 0, v = 0; while (u === 0) u = this.rng(); v = this.rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.28318 * v); };
  P.win = function (s) { return CFG.WIN[s.human && s.easy ? 'e' : 'n']; };
  P.handOff = function (id) { return (this.twoP && id === 'B') ? CFG.HAND : -CFG.HAND; };

  /* 墨の種類を選ぶ(同じ場所にかぶらないように) */
  P.pickSumi = function (s) {
    var T = window.DATA.SUMI, all = Object.keys(T), used = {}, free;
    s.sumi.forEach(function (t) { (T[t] || []).forEach(function (q) { used[q] = 1; }); });
    free = all.filter(function (t) { return s.sumi.indexOf(t) < 0 && T[t].every(function (q) { return !used[q]; }); });
    if (!free.length) free = all.filter(function (t) { return s.sumi.indexOf(t) < 0; });
    return free[Math.floor(Math.random() * free.length)] || all[0];
  };

  /* 球の今の場所 */
  P.shotX = function (sh, u) {
    u = clamp(u, 0, 1.4);
    var x = sh.x0 + (sh.xa - sh.x0) * Math.min(u, 1);
    if (sh.xa !== sh.x1) { var q = clamp((u - 0.38) / 0.5, 0, 1); q = q * q * (3 - 2 * q); x += (sh.x1 - sh.xa) * q; }
    return x;
  };
  P.shotAimX = function (sh) { return (sh.xa !== sh.x1 && sh.u < 0.4) ? sh.xa : sh.x1; };   // 受ける人が 向かう先(魔球・風は とちゅうで変わる)
  P.shotZ = function (sh, u) {
    var pk = sh.peak, lu = sh.landU;
    var hz = CFG.HZ;
    if (u > 1) return hz * Math.max(0, 1 - (u - 1) / (lu - 1));
    if (sh.type === 'drop') { return hz + (pk - hz) * (u < 0.72 ? Math.sin(1.5708 * u / 0.72) : Math.cos(1.5708 * (u - 0.72) / 0.28)); }
    return hz + (pk - hz) * 4 * u * (1 - u);
  };
  P.shotD = function (sh, u) { var a = sh.from === 'A' ? 0.06 : 0.94, b = sh.from === 'A' ? 0.94 : 0.06; return a + (b - a) * clamp(u, 0, 1.25); };

  P.launch = function (from, q, type, tx) {
    var m = this, to = m.other(from), S = m.S, hitter = S[from], recv = S[to], T, sh, dx;
    T = CFG.T0 * (CFG.TYPE[type] || 1) * (type === 'special' || type === 'serve' ? 1 : (CFG.Q[q] || 1));
    if (type !== 'special' && type !== 'serve') { T *= Math.max(m.opt.rallyMin || CFG.RALLY_MIN, 1 - (m.opt.rallyUp || CFG.RALLY_UP) * m.rally); if (m.rally > CFG.LONG[0]) T *= Math.max(CFG.LONG[2], 1 - CFG.LONG[1] * (m.rally - CFG.LONG[0])); }
    if (recv.human && recv.easy) T *= CFG.EASY_SLOW;
    if (hitter.ai && hitter.ai.pace && type !== 'special') T *= hitter.ai.pace;
    if (hitter.ai && hitter.ai.rush && type !== 'special' && type !== 'serve') T *= 1 - (hitter.ai.rush[2] || 0.15) * m.rush(hitter);
    sh = { from: from, to: to, type: type, q: q, x0: hitter.x - m.handOff(from), x1: clamp(tx, -0.8, 0.8), xa: 0, u: 0, T: T, T0: T,
      peak: (CFG.PEAK[type] || 1) * (q === 'oshii' && type === 'normal' ? 1.3 : q === 'perfect' && type === 'normal' ? 0.86 : 1), landU: 1 + CFG.LAND / T, decoys: null, warp: null, age: 0 };
    sh.xa = sh.x1;
    if (type === 'curve') { sh.xa = sh.x1 > 0.3 ? -0.5 : sh.x1 < -0.3 ? 0.5 : (m.rng() < 0.5 ? -0.6 : 0.6); }
    if (type === 'wind') { dx = (m.rng() < 0.5 ? -1 : 1) * 0.5; if (Math.abs(sh.x1 - dx) > 0.85) dx = -dx; sh.xa = clamp(sh.x1 - dx, -0.8, 0.8); sh.wind = dx > 0 ? 1 : -1; sh.warp = { at: 0.42, k: m.rng() < 0.5 ? 1.28 : 0.8 }; }
    if (type === 'clone') { sh.decoys = [{ x1: clamp(sh.x1 + (sh.x1 > 0 ? -0.75 : 0.75), -0.8, 0.8), du: 0.3, gone: false }, { x1: clamp(sh.x1 + (sh.x1 > 0.2 ? -1.3 : sh.x1 < -0.2 ? 1.3 : (m.rng() < 0.5 ? -0.7 : 0.7)), -0.8, 0.8), du: 0.16, gone: false }]; }
    m.shot = sh; recv.err = null; recv.lock = 0; recv.whiffN = 0; recv.lockTaps = 0; recv.queue = null; recv.far = false; recv.farTap = false; recv.farRenda = false; recv.rendaOk = null; recv.rendaWait = null;
    // 受ける側が AI なら、打ち返しの「かまえ」を先に決める(予告になる)
    if (!recv.human) m.planFor(recv, hitter, sh);
    hitter.plan = null;
    return sh;
  };

  /* 強い相手の「ゆだん」と「本気」: 相手が勝っているほど 少し雑になり、負けているほど 引きしまる(band が大きいほど 差がつく)。
     接戦になりやすく、ふつうの人にも勝ち目が出て、上手い人にも歯ごたえが残る */
  P.ease = function (s) { var b = s.ai && s.ai.band; if (!b) return 0; return clamp(b * (this.S[this.other(s.id)].sumi.length - s.sumi.length), s.ai.bandLo != null ? s.ai.bandLo : -0.3, 0.9); };

  /* 本気の度合い(0〜2): 何個 負けているか + 相手の「かんぺき」が どれだけ続いているか(ai.focus。続くほど こちらも集中する) */
  P.behind = function (s) { var foe = this.S[this.other(s.id)], f = s.ai && s.ai.focus ? Math.max(clamp((foe.st.streak - 2) / 4, 0, 1), clamp(((foe.heat || 0) - CFG.HEAT[3]) / (1 - CFG.HEAT[3]), 0, 1)) * s.ai.focus : 0; return Math.min(2, Math.max(0, s.sumi.length - foe.sumi.length) + f); };
  /* 「攻めこみ」(ai.rush = [何回めから, 1回ごとの上がり方]): ラリーが長びくほど 0→1。ねらいが鋭く・強打がふえ・球が速くなる(上手い人との 長いラリーを 終わらせにくる) */
  P.rush = function (s) { var r = s.ai && s.ai.rush; return r ? clamp((this.rally - r[0]) * r[1], 0, 1) : 0; };
  /* AI が次に打つ球を決める(かまえとして 先に見せる) */
  P.planFor = function (s, foe, incoming) {
    var m = this, ai = s.ai || {}, r = m.rng(), type = 'normal', acc = 0, tx, spots = CFG.SPOTS, far, aim = clamp((ai.acc || 0.3) * (1 - CFG.EASE_ACC * m.ease(s)) + (ai.honki || 0) * 0.12 * m.behind(s) + 0.5 * m.rush(s), 0.08, 0.97);
    var list = [['smash', ai.smash], ['lob', ai.lob], ['curve', ai.curve], ['clone', ai.clone], ['wind', ai.wind], ['drop', ai.drop], ['feint', ai.feint]];
    for (var i = 0; i < list.length; i++) { acc += list[i][1] || 0; if (r < acc) { type = list[i][0]; break; } }
    if (type === 'normal' && ai.honki && m.rng() < 0.1 * ai.honki * Math.min(2, m.behind(s))) type = 'smash';   // 本気のときは 強打がふえる
    if (type === 'normal' && ai.rush && m.rng() < 0.45 * m.rush(s)) type = 'smash';
    if (s.gauge >= 100) type = 'special';
    else if (incoming.q === 'oshii' && incoming.type !== 'serve') type = 'smash';
    far = foe.x > 0.15 ? spots[0] : foe.x < -0.15 ? spots[2] : spots[m.rng() < 0.5 ? 0 : 2];
    tx = m.rng() < aim + (Math.abs(foe.x) > 0.4 ? aim * 0.25 : 0) ? far : spots[Math.floor(m.rng() * 3)];
    if (type === 'special') tx = (m.rng() - 0.5) * 0.5;   // 必殺は まん中寄り(タイミングだけの勝負にする)
    s.plan = { type: type, tx: tx + (m.rng() - 0.5) * 0.1 };
  };

  /* 追いつけていない度合い(0〜1) */
  P.strain = function (s, sh) { var d = Math.abs(s.x - (this.shotX(sh, Math.min(sh.u, 1)) + this.handOff(s.id))); return clamp((d - CFG.REACH) / CFG.STRAIN_W, 0, 1); };

  /* タイミングの幅の倍率(追いつけないと せまくなる。必殺の球には かけない = 遠くへ打たれても 幅は同じ) */
  P.fOf = function (s, sh) { return sh.type === 'special' ? 1 : (1 - CFG.STRAIN_K * this.strain(s, sh)) * this.longF(s); };
  P.longF = function (s) { var over = this.rally - CFG.LONG2[0]; return over > 0 && s.human && this.S[this.other(s.id)].ai ? Math.max(CFG.LONG2[3], 1 - CFG.LONG2[2] * over) : 1; };

  /* タイミングの判定。dt はミリ秒(- は早い) */
  P.judge = function (s, sh, dt) {
    var w = this.win(s), f = this.fOf(s, sh), a = Math.abs(dt);
    if (dt < -w[2] * f) return 'early';
    if (a <= w[0] * f) return 'perfect';
    if (a <= w[1] * f) return 'good';
    if (a <= w[2] * f) return 'oshii';
    return 'late';
  };
  P.skipPoint = function (minT) { var T = this.opt.pointT != null ? this.opt.pointT : CFG.POINT_T; if (this.phase === 'point' && this.pt >= minT && this.pt < T - 0.26) { this.pt = T - 0.26; return true; } return false; };
  P.dtOf = function (sh) { return (sh.u - 1) * sh.T * 1000; };

  /* 人のタップ。xn は 画面の横の位置(0〜1)。*/
  P.tap = function (id, xn) {
    var m = this, s = m.S[id], sh = m.shot, q, i, d, w;
    if (m.done || m.hold) return;
    if (m.phase === 'serve') { if (m.server === id && m.serveT > 0.25) m.serve(id, xn); return; }
    if (m.phase === 'point' && m.pt < 0.4 && m.lastLoser === id && m.lastWhy === 'drop' && !m.lateShown && s.lock <= 0) { m.lateShown = true; s.swing = 0.001; m.ev.push({ k: 'whiff', side: id, why: 'late' }); return; }   // 落ちたあとのタップ →「おそい!」
    if (m.phase !== 'rally' || !sh) return;
    if (sh.to !== id) { if (s.swing <= 0) s.swing = 0.001; return; }
    var rn = m.rendaP(s) != null; if (s.human && sh.u < CFG.RENDA[0]) { s.farTap = true; if (m.dtOf(sh) < -CFG.RENDA[2]) s.farRenda = true; }   // 羽根が まだ相手の側にあるうちに押した
    if (s.lock > 0) {   // 止まっている間のタップ
      if (s.lock < 5) { var kr = m.kara(s), mash, pr = s.whiffN + s.lockTaps; s.lockTaps++;
        mash = !s.easy || s.whiffN + s.lockTaps > kr[3];
        if (rn) { mash = m.rendaState(s, pr) === 2 && pr >= 2; s.queue = xn == null ? 0.5 : xn; }   // はじめの4人(やさしい): のびない。覚えておく。「あわてないで」は 返せない球の時だけ
        else if (!s.easy && s.lockTaps === 1 && s.lock < 0.07 && !s.far) s.queue = xn == null ? 0.5 : xn;   // ふつう: 止まりが もうすぐ明ける時の 押し直し1回は のばさず 覚えておく(明けた時が 当たりの中なら打つ)
        else if (!s.easy) { s.lock = Math.min(CFG.LOCK_MAX, s.lock + kr[2]); s.queue = null; }   // ふつう: 押すたびに 少しのびる
        else if (mash) { s.lock = Math.min(CFG.LOCK_MAX, s.lock + kr[1]); s.queue = null; }   // やさしい: 連打のときだけ のびる
        else if (!s.far) s.queue = xn == null ? 0.5 : xn;                                    // やさしい: 覚えておいて、明けた時が 当たりの中なら打つ
        m.ev.push({ k: 'locked', side: id, n: s.lockTaps, mash: mash }); }
      return;
    }
    q = m.judge(s, sh, m.dtOf(sh));
    if (q === 'early') {
      w = m.win(s); d = 'early';
      if (rn && m.rendaState(s, s.whiffN + s.lockTaps) === 1 && m.dtOf(sh) >= -w[2] * m.fOf(s, sh) - CFG.RENDA[1]) { s.swing = 0.001; s.whiffN++; s.rendaWait = xn == null ? 0.5 : xn; return; }   // 連打・返せる球: 当たりに入ったら 打つ
      if (sh.decoys) for (i = 0; i < sh.decoys.length; i++) if (!sh.decoys[i].gone && Math.abs((sh.u + sh.decoys[i].du - 1) * sh.T * 1000) <= w[2]) d = 'fake';
      s.swing = 0.001; s.lock = m.whiffLock(s, d === 'fake' ? 0 : m.dtOf(sh), d === 'fake'); s.st.streak = 0;
      m.ev.push({ k: 'whiff', side: id, why: d });
      return;
    }
    d = s.whiffN + s.lockTaps;
    if (rn && (q === 'perfect' || q === 'good') && (s.rendaCarry ? d === 0 : d === 1)) i = 0;   // 羽根を見て よい時に押せた(連打の続きなら1回目・そうでなければ2回目まで): ふつうに打てる
    else i = m.rendaState(s, d);
    if (rn) s.rendaCarry = i === 1;
    if (q === 'late' && i === 1) q = 'oshii';   // 連打・返せる球: 落ちる前なら 返る
    if (q === 'late') { s.swing = 0.001; s.lock = m.whiffLock(s, 0); s.st.streak = 0; m.ev.push({ k: 'whiff', side: id, why: 'late' }); return; }
    if (i === 2) { s.swing = 0.001; s.lock = 9; s.queue = null; s.st.streak = 0; m.ev.push({ k: 'whiff', side: id, why: 'mash' }); return; }   // 連打していて 返せない球
    if (i === 1) s.st.renda = (s.st.renda || 0) + 1;   // 連打で返した球(結果の画面で「ふつう」に さそうかどうかに使う)
    m.hit(id, i === 1 ? 'oshii' : q, m.courseFor(s, xn));
  };
  /* 連打のあつかい(CFG.KARA の所の ai.renda)。rendaP = 割合(かからない時は null)。rendaState = 0 連打でない / 1 連打・返せる球 / 2 連打・返せない球。prior = その球で 今までに押した回数 */
  P.rendaP = function (s) { var foe = this.S[this.other(s.id)]; return s.human && s.easy && foe.ai && foe.ai.renda != null ? foe.ai.renda : null; };
  P.rendaState = function (s, prior) {
    var p = this.rendaP(s);
    if (p == null || !(s.rendaCarry || (s.farRenda && prior >= 1) || prior >= this.kara(s)[3])) return 0;
    if (s.rendaOk == null) s.rendaOk = this.rng() < p;
    return s.rendaOk ? 1 : 2;
  };
  /* 空ぶりのあと 打てない時間(くわしくは CFG.KARA の所)。dt = 空ぶりした時の ずれ(ミリ秒・- は早い) */
  P.kara = function (s) { var foe = this.S[this.other(s.id)]; return (foe.ai && foe.ai.kara) || CFG.KARA; };
  P.whiffLock = function (s, dt, fake) {
    var kr = this.kara(s), over, far = kr[4] || CFG.FAR, isFar = dt != null && dt < -far[0]; s.whiffN++; s.queue = null; s.far = false;
    if (!s.human || !s.easy) return fake || s.farTap || !this.S[this.other(s.id)].ai ? CFG.LOCK_LONG : CFG.LOCK;
    if (this.rendaP(s) != null) return kr[0] + (this.rng() - 0.5) * CFG.KARA_J;   // はじめの4人: 長い止まりは なし
    if (isFar) s.whiffN += Math.floor(far[2]) + (this.rng() < far[2] % 1 ? 1 : 0);                                             // 羽根が まだ遠いのに押した = 見ないで押している → 連打の数えに 足す
    over = s.whiffN + s.lockTaps - kr[3];
    if (over > 0) return Math.min(CFG.LOCK_MAX, kr[0] + kr[1] * over);        // 連打
    if (isFar) { s.far = true; return far[1]; }
    return kr[0] + (this.rng() - 0.5) * CFG.KARA_J;
  };
  /* 必殺の帯を押した: かまえる。その瞬間が 打てるタイミングなら そのまま打つ(向きは自動 = 相手の苦手な側か いない側)。返す値: false=かまえられない / true=かまえた / 'hit'=かまえて打った */
  P.armHit = function (id) { var m = this, sh = m.shot; if (!m.arm(id)) return false; if (m.canHit(id)) { m.tap(id, null); return m.shot !== sh ? 'hit' : true; } return true; };
  /* 必殺を「使う」と決める(ふつうの人だけ。満タンのとき、ゲージの帯をタップ)。次の「よい」以上の一打が 必殺になる */
  P.arm = function (id) {
    var s = this.S[id];
    if (this.done || !s.manual || s.armed || s.gauge < 100) return false;
    s.armed = true; this.ev.push({ k: 'armed', side: id }); return true;
  };
  P.canHit = function (id) { var m = this, s = m.S[id], sh = m.shot, q; if (m.phase !== 'rally' || !sh || sh.to !== id || s.lock > 0) return false; q = m.judge(s, sh, m.dtOf(sh)); return q !== 'early' && q !== 'late'; };
  /* 必殺のねらいの良さ: 'good' = 相手が はしに寄っていて、いない側へ / 'mid' = まん中 / 'bad' = 相手のいる側 / 'ok' = そのほか(相手が まん中にいる時の 左右)。
     「やさしい」(自動の必殺)だけは 苦手な側も good(今までどおり) */
  P.spOff = function (s) { var foe = this.S[this.other(s.id)]; return Math.abs(foe.x) > CFG.SP_OFF; };
  P.spAim = function (s, tx) {
    var foe = this.S[this.other(s.id)], side = Math.abs(tx) > 0.3, off = Math.abs(foe.x) > CFG.SP_OFF;
    if (!s.manual && side && foe.ai && foe.ai.weak && ((foe.ai.weak === 'L') === (tx < 0))) return 'good';
    if (side && off && foe.x * tx < 0) return 'good';
    if (!side) return 'mid';
    if (off && foe.x * tx > 0) return 'bad';
    return 'ok';
  };
  /* 自動の打ち手が 必殺を使うか。sp: 'now' すぐ / 'hold' 相手の必殺が来そうなら待つ / 'point' 墨3つの勝負どころだけ / 'never' 使わない /
     'smart' うまく使う = 打つ瞬間に決める(相手のゲージが たまっていたら待つ・相手が はしに寄っている時に いない側へ打つ) /
     'band' 帯を 打つ瞬間に押す(P.armHit と同じ = 向きは自動) */
  P.botArm = function (s, sh, atHit) {
    var foe = this.S[this.other(s.id)], sp = s.bot.sp || 'now', spLeft = !(foe.ai && foe.ai.spMax != null && foe.st.special >= foe.ai.spMax);
    if (sp === 'never') return false;
    if (sp === 'band') return !!atHit;
    if (sp === 'hold') return foe.gauge < 75;
    if (sp === 'point') return foe.sumi.length >= 3 || s.sumi.length >= 3;
    if (sp === 'smart') {
      if (!atHit) return false;
      if (foe.gauge >= 70 && spLeft) return false;
      return Math.abs(foe.x) > CFG.SP_OFF;
    }
    return true;
  };
  P.botSpX = function (s) { var foe = this.S[this.other(s.id)]; if (Math.abs(foe.x) > CFG.SP_OFF) return foe.x > 0 ? 0.1 : 0.9; if (foe.ai && foe.ai.weak) return foe.ai.weak === 'L' ? 0.1 : 0.9; return foe.x > 0.05 ? 0.1 : foe.x < -0.05 ? 0.9 : (this.rng() < 0.5 ? 0.1 : 0.9); };
  P.courseFor = function (s, xn) {
    var m = this, foe = m.S[m.other(s.id)], sp = CFG.SPOTS;
    if (s.manual && xn == null && Math.abs(foe.x) > CFG.SP_OFF) return foe.x > 0 ? sp[0] : sp[2];   // 帯を押して打つ(ふつう): 相手が はしに寄っていれば いない側へ。まん中にいれば 苦手な側 か 左右どちらか
    if (s.easy || xn == null) { if (s.gauge >= 100 && foe.ai && foe.ai.weak) return foe.ai.weak === 'L' ? sp[0] : sp[2];   // やさしいの必殺は 自動で 苦手な側 か いない側へ
      if (m.rng() < (s.gauge >= 100 ? 1 : 0.7)) return foe.x > 0.15 ? sp[0] : foe.x < -0.15 ? sp[2] : sp[m.rng() < 0.5 ? 0 : 2]; return sp[Math.floor(m.rng() * 3)]; }
    return xn < 0.36 ? sp[0] : xn > 0.64 ? sp[2] : sp[1];
  };

  P.serve = function (id, xn) {
    var m = this, s = m.S[id], tx = s.human ? m.courseFor(s, xn) : CFG.SPOTS[Math.floor(m.rng() * 3)];
    m.rally = 0; m.phase = 'rally'; s.swing = 0.001;
    m.launch(id, 'good', 'serve', tx);
    m.ev.push({ k: 'serve', side: id });
  };

  /* 打ち返しが決まった */
  P.hit = function (id, q, tx) {
    var m = this, s = m.S[id], foe = m.S[m.other(id)], sh = m.shot, type = 'normal', g, strain = m.strain(s, sh), wasSpecial = sh.type === 'special', course = false, weak = false, g0 = s.gauge;
    if (wasSpecial && q !== 'perfect' && !(s.human && s.easy && q === 'good')) {   // 必殺は「かんぺき」でだけ返せる(やさしいモードは「よい」でも)
      s.swing = 0.001; s.lock = 9; m.ev.push({ k: 'blown', side: id, q: q }); return;
    }
    m.rally++; if (m.rally > m.maxRally) m.maxRally = m.rally;
    s.st[q]++; s.st.hits++;
    if (q === 'perfect') { s.st.streak++; if (s.st.streak > s.st.maxStreak) s.st.maxStreak = s.st.streak; } else s.st.streak = 0;
    s.heat = clamp((s.heat || 0) + (q === 'perfect' ? CFG.HEAT[0] : -CFG.HEAT[1]), 0, 1);   // 「かんぺき」の多さ(0〜1)。多い相手には 横綱が集中する(ai.focus)
    if (wasSpecial) { s.st.spReturn++; s.gauge = Math.min(100, s.gauge + 30); }
    g = CFG.GAUGE[q] * (s.sumi.length > foe.sumi.length ? CFG.BEHIND : 1) * (s.ai && s.ai.gauge != null ? s.ai.gauge : 1) * (s.ai && s.ai.honki ? 1 + s.ai.honki * 0.5 * m.behind(s) : 1);
    if (s.human) {
      if (s.gauge >= 100 && q !== 'oshii' && (!s.manual || s.armed)) type = 'special';
      else if (sh.q === 'oshii' && sh.type !== 'serve' && q !== 'oshii') type = 'smash';
    } else {
      var pl = s.plan || { type: 'normal', tx: tx };
      tx = pl.tx;
      if (q === 'oshii') type = 'normal';
      else if (pl.type === 'special' && s.gauge >= 100) type = 'special';
      else if (pl.type === 'feint') type = 'drop';
      else type = pl.type === 'special' ? 'normal' : pl.type;
    }
    // 相手のいない側へ打てたら「いいコース!」(ゲージが多めにたまる)
    if (s.human && type !== 'special' && q !== 'oshii' && Math.abs(foe.x) > 0.25 && Math.abs(tx) > 0.3 && foe.x * tx < 0) { course = true; s.st.course++; g += CFG.COURSE; }
    // 相手の苦手な側へ打てたら「にがて!」(相手は ミスしやすい・ゲージも少し多め)
    if (s.human && type !== 'special' && foe.ai && foe.ai.weak && Math.abs(tx) > 0.3 && ((foe.ai.weak === 'L') === (tx < 0))) { weak = true; s.st.weak++; g += 2; }
    if (type === 'special') { s.gauge = 0; s.armed = false; s.st.special++; } else s.gauge = Math.min(100, s.gauge + g);
    if (g0 < 100 && s.gauge >= 100) m.ev.push({ k: 'full', side: id });
    if (s.ai && s.ai.spMax != null && s.st.special >= s.ai.spMax + (s.ai.honki ? m.behind(s) : 0)) s.gauge = 0;   // 相手の必殺は 1試合に spMax 回まで
    s.swing = 0.001; s.lunge = strain > 0.35 ? (m.shotX(sh, 1) + m.handOff(id) > s.x ? 1 : -1) * strain : 0;
    var hx = m.shotX(sh, Math.min(sh.u, 1)), nsh, aim = (type === 'special' && s.human && foe.ai) ? m.spAim(s, tx) : null;
    nsh = m.launch(id, q, type, tx);
    nsh.x0 = hx; nsh.aim = aim; nsh.aimK = aim ? (s.manual ? CFG.SP_AIM : CFG.SP_AIM_E)[aim] : 1;
    m.ev.push({ k: 'hit', side: id, q: q, type: type, rally: m.rally, strain: strain, chance: type === 'smash' && s.human, ret: wasSpecial, course: course, weak: weak, aim: aim });
  };

  P.point = function (loser, why) {
    var m = this, s = m.S[loser], w = m.S[m.other(loser)], mark, sh = m.shot;
    mark = m.pickSumi(s); s.sumi.push(mark);
    if (s.sumi.length >= 4) s.st.was4 = true;
    if (sh && sh.type === 'special' && s.sumi.length >= s.max) w.st.spFinish++;
    m.phase = 'point'; m.pt = 0; m.pointNo++; s.rendaCarry = false; w.rendaCarry = false; m.lastLoser = loser; m.lastWhy = why; m.lateShown = false; s.mood = 'sad'; w.mood = 'joy'; s.st.streak = 0; s.heat = (s.heat || 0) * CFG.HEAT[2]; w.heat = (w.heat || 0) * CFG.HEAT[2];
    s.hurt = sh && (sh.type === 'special' || sh.type === 'smash') ? 1 : 0.5; s.armed = s.armed && s.gauge >= 100;
    m.ev.push({ k: 'point', loser: loser, why: why, mark: mark, n: s.sumi.length, rally: m.rally, special: !!(sh && sh.type === 'special') });
    if (s.sumi.length >= s.max) { m.decided = true; m.winner = m.other(loser); m.ev.push({ k: 'decided', winner: m.winner }); }   // 勝負が決まった(記録は ここで残す)
  };

  P.update = function (dt) {
    var m = this, S = m.S, sh = m.shot, id, s, tx, sp, dx, st, i, dc, sig, T;
    if (m.done) return;
    if (m.phase !== 'intro' && m.phase !== 'end' && !m.decided) m.time += dt;
    for (id in S) {
      s = S[id];
      if (s.swing > 0) { s.swing += dt / 0.3; if (s.swing >= 1) s.swing = 0; }
      if (s.lock > 0) { s.lock -= dt; if (s.lock <= 0 && s.queue != null) { var qx = s.queue; s.queue = null; if (m.canHit(id)) m.tap(id, qx); } }
      if (s.rendaWait != null && m.canHit(id)) { qx = s.rendaWait; s.rendaWait = null; m.tap(id, qx); }
      if (s.lunge) { s.lunge *= Math.pow(0.02, dt); if (Math.abs(s.lunge) < 0.03) s.lunge = 0; }
      if (s.hurt > 0 && m.phase !== 'point') s.hurt = 0;
      // 動く: 自分に向かう球があれば そこへ。なければ まん中へ ゆっくり戻る
      if (m.phase === 'rally' && sh && sh.to === id) { tx = m.shotAimX(sh) + m.handOff(id); sp = (s.human ? (s.easy ? CFG.SPD_EASY : CFG.SPD) : (s.ai.spd || 0.8) * (s.ai.honki ? 1 + 0.12 * s.ai.honki * Math.min(2, m.behind(s)) : 1)); }
      else { tx = 0; sp = CFG.RECENTER; }
      dx = tx - s.x; st = sp * dt;
      if (Math.abs(dx) <= st) { s.x = tx; s.run = Math.max(0, s.run - dt * 6); s.lean *= 0.8; }
      else { s.x += dx > 0 ? st : -st; s.run = Math.min(1, s.run + dt * 8); s.lean += ((dx > 0 ? 1 : -1) * (sp > 0.5 ? 1 : 0.4) - s.lean) * Math.min(1, dt * 10); }
    }
    sh = m.shot;   // 覚えておいたタップで 打ち返したあとは 球が新しくなっている
    if (m.phase === 'intro') { m.pt += dt; if (m.pt >= (m.opt.introT != null ? m.opt.introT : CFG.INTRO_T)) { m.phase = 'serve'; m.serveT = 0; m.ev.push({ k: 'ready', server: m.server }); } return; }
    if (m.phase === 'serve') {
      m.serveT += dt; s = S[m.server];
      if ((!s.human || s.bot) && m.serveT > 0.9) m.serve(m.server, null);
      return;
    }
    if (m.phase === 'rally' && sh) {
      sh.age += dt;
      if (sh.warp && sh.u >= sh.warp.at) { sh.T *= sh.warp.k; sh.landU = 1 + CFG.LAND / sh.T; m.ev.push({ k: 'gust', dir: sh.wind, slow: sh.warp.k > 1 }); sh.warp = null; }
      sh.u += dt / sh.T;
      if (sh.decoys) for (i = 0; i < sh.decoys.length; i++) { dc = sh.decoys[i]; if (!dc.gone && sh.u + dc.du >= 1 + (sh.landU - 1) * 0.6) { dc.gone = true; m.ev.push({ k: 'poof', i: i }); } }
      s = S[sh.to];
      // AI・試し用の自動プレイヤーは、タイミングのずれを先に決めておき、その時が来たら打つ
      if (!s.human || s.bot) {
        if (s.err == null) {
          T = sh.T0;
          if (s.bot) sig = s.bot.sig * Math.pow(CFG.T0 / T, 0.5);
          else { var hk = s.ai.honki ? s.ai.honki * Math.min(2, m.behind(s)) : 0;   // 本気: 負けていると、速い球・長いラリー・必殺にも くずれにくくなる
            sig = s.ai.sig * (1 + m.ease(s)) * Math.max(0.8, Math.pow(CFG.T0 / T, Math.max(0.2, (s.ai.calm != null ? s.ai.calm : 0.85) - 0.22 * hk))) * (s.ai.tough ? 1 : 1 + (s.ai.fat != null ? s.ai.fat : 0.012) * Math.max(0, 1 - 0.5 * hk) * m.rally);
            if (hk && sh.type === 'special') sig *= Math.max(0.4, 1 - 0.25 * hk); if (s.ai.weak && ((s.ai.weak === 'L') === (sh.x1 < -0.3)) && Math.abs(sh.x1) > 0.3) sig *= (s.ai.weakK || 1.9); if (sh.decoys || sh.type === 'curve') sig *= 1.15; if (sh.type === 'special' && s.ai.spSig) sig *= s.ai.spSig; if (sh.aim) sig *= sh.aimK; if (m.rally > CFG.LONG2[0]) sig *= 1 + CFG.LONG2[1] * (m.rally - CFG.LONG2[0]); }
          s.err = m.gauss() * sig;
          if (s.bot && s.bot.fooled && (sh.decoys || sh.type === 'drop' || sh.type === 'lob') && m.rng() < s.bot.fooled) s.err -= 260;
        }
        if (s.human && s.manual && s.gauge >= 100 && !s.armed && m.botArm(s, sh, false)) m.arm(s.id);
        if (s.lock <= 0 && m.dtOf(sh) >= s.err) {
          if (s.human) { var smart = (s.bot.sp === 'smart' || s.bot.sp === 'band') && s.manual && s.gauge >= 100; if (smart && !s.armed && m.botArm(s, sh, true)) m.arm(s.id);
            if (smart && s.armed) m.tap(s.id, s.bot.sp === 'band' ? null : m.botSpX(s)); else m.tap(s.id, s.bot.aim ? (m.rng() < s.bot.aim ? (S[m.other(s.id)].x > 0.1 ? 0.1 : S[m.other(s.id)].x < -0.1 ? 0.9 : (m.rng() < 0.5 ? 0.1 : 0.9)) : m.rng()) : m.rng()); if (m.shot === sh && s.lock > 0) s.err = m.gauss() * 40 + 30; }
          else { var q = m.judge(s, sh, m.dtOf(sh)); if (q === 'early') { s.swing = 0.001; s.lock = 0.36; s.err = 999999; m.ev.push({ k: 'whiff', side: s.id, why: 'early' }); } else if (q !== 'late') m.hit(s.id, q, 0); else s.err = 999999; }
        }
      }
      sh = m.shot;
      if (sh && m.phase === 'rally' && sh.u >= sh.landU) m.point(sh.to, 'drop');
      return;
    }
    if (m.phase === 'point') {
      m.pt += dt;
      if (m.pt >= (m.opt.pointT != null ? m.opt.pointT : CFG.POINT_T)) {
        s = S[m.lastLoser];
        if (s.sumi.length >= s.max) { m.phase = 'end'; m.pt = 0; m.winner = m.other(m.lastLoser); m.ev.push({ k: 'end', winner: m.winner }); S[m.winner].mood = 'joy'; s.mood = 'sad'; }
        else { m.phase = 'serve'; m.serveT = 0; m.server = m.lastLoser; m.shot = null; S.A.mood = S.B.mood = 'n'; S.A.lock = S.B.lock = 0; m.ev.push({ k: 'ready', server: m.server, mp: (S.A.sumi.length === S.A.max - 1 || S.B.sumi.length === S.B.max - 1) }); }
      }
      return;
    }
    if (m.phase === 'end') { m.pt += dt; if (m.pt >= (m.opt.endT != null ? m.opt.endT : CFG.END_T)) m.done = true; }
  };

  /* 試合のまとめ(下の人 A から見た結果) */
  P.result = function () {
    var m = this, a = m.S.A, b = m.S.B;
    return { win: m.winner === 'A', winner: m.winner, mySumi: a.sumi.length, oppSumi: b.sumi.length, perfect: a.st.perfect, good: a.st.good, oshii: a.st.oshii, maxRally: m.maxRally, time: m.time,
      maxStreak: a.st.maxStreak, special: a.st.special, spReturn: a.st.spReturn, spFinish: a.st.spFinish, comeback: m.winner === 'A' && a.st.was4, sumiA: a.sumi.slice(), sumiB: b.sumi.slice(), points: m.pointNo, hits: a.st.hits, course: a.st.course, weak: a.st.weak, renda: a.st.renda || 0 };
  };

  /* 今日の一番勝負の点数(分かりやすい足し算)。引きのばしても増えない: 速く勝つ・墨を受けない・かんぺきの「割合」が大きい */
  function pfRate(r) { var h = r.hits != null ? r.hits : (r.perfect + r.good + r.oshii); return h > 0 ? Math.round(r.perfect / h * 100) : 0; }
  function dailyScore(r, easy) {
    var rate = pfRate(r), parts = [
      ['相手につけた墨 ' + r.oppSumi + 'こ×200', r.oppSumi * 200],
      ['勝ち', r.win ? 1000 : 0],
      ['受けなかった墨 ' + (5 - r.mySumi) + 'こ×300', r.win ? (5 - r.mySumi) * 300 : 0],
      ['かんぺきの割合 ' + rate + '%', Math.max(0, rate - 50) * 50],
      ['速さ ' + Math.round(r.time) + '秒', r.win ? Math.max(0, Math.round(150 - r.time)) * 10 : 0],
      ['最長ラリー ' + r.maxRally + '回', Math.min(20, r.maxRally) * 10]
    ], sum = 0;
    parts.forEach(function (p) { sum += p[1]; });
    if (!easy) { var bonus = Math.round(sum * 0.2); parts.push(['「ふつう」で +20%', bonus]); sum += bonus; }
    return { total: sum, parts: parts };
  }
  /* 何人抜きの点数。t = { n: 抜いた人数, sumi: 相手につけた墨の合計, perfect, hits } */
  function nukiScore(t, easy) {
    var rate = t.hits > 0 ? Math.round(t.perfect / t.hits * 100) : 0, parts = [
      ['抜いた人数 ' + t.n + '人×1000', t.n * 1000],
      ['相手につけた墨 ' + t.sumi + 'こ×100', t.sumi * 100],
      ['かんぺきの割合 ' + rate + '%', Math.max(0, rate - 50) * 20]
    ], sum = 0;
    parts.forEach(function (p) { sum += p[1]; });
    if (!easy) { var bonus = Math.round(sum * 0.2); parts.push(['「ふつう」で +20%', bonus]); sum += bonus; }
    return { total: sum, parts: parts };
  }

  /* 何人抜きの i 人目(0始まり)。長引きすぎないように、だんだん手ごわくする:
     ・1人ごとに 相手のタイミングが鋭くなる(ふつう 7%・やさしい NUKI.kE)
     ・NUKI.fastFrom 人目からは 球も速くなる
     ・NUKI.noHeal 人を抜いたあとは、自分の墨が消えなくなる */
  var NUKI = { kN: 0.95, kE: 0.895, fastFrom: 6, pace: 0.05, paceMin: 0.62, noHeal: 5, spd: 0.02, rallyMin: 0.38, rallyUp: 0.045, max: [[0, 3], [5, 2], [10, 1]] };
  function nukiOpp(i, easy) {
    var D = window.DATA, o = D.OPP[i % D.OPP.length], ai = {}, k, n = Math.max(0, i - NUKI.fastFrom + 1), mx = 3;
    for (k in o.ai) ai[k] = o.ai[k];
    if (i >= D.OPP.length) delete ai.renda;   // 2周目に入ってから 同じ顔が もう一度出る時は、連打を返せるしくみを 付けない
    ai.sig = o.ai.sig * Math.pow(easy ? NUKI.kE : NUKI.kN, i);
    if (n > 0) { ai.pace = Math.max(NUKI.paceMin, 1 - NUKI.pace * n); ai.spd = (o.ai.spd || 0.8) * (1 + NUKI.spd * n); }
    NUKI.max.forEach(function (q) { if (i >= q[0]) mx = q[1]; });   // 先へ行くほど 相手は 少ない墨で交代(1人が短い)
    return { o: o, ai: ai, heal: i < NUKI.noHeal, max: mx, rallyMin: NUKI.rallyMin, rallyUp: NUKI.rallyUp };
  }

  /* 本気の番付(横綱に勝ったあとの 2周目)の相手: タイミングが正確に・足が速く・ねらいが鋭く・必殺が早い。長いラリーでは 攻めこんでくる(rush)。苦手は 小さくなる。はじめの数人は とくに大きく強くなる(2周目の はじめから 歯ごたえがあるように) */
  var HONKI = { sig: 0.84, spd: 1.1, acc: 0.12, gauge: 1.25, rush: [10, 0.1, 0.12], weak: 0.6 };
  function honkiAi(ai) {
    var n = {}, k;
    for (k in ai) n[k] = ai[k];
    n.sig = Math.min(ai.sig * HONKI.sig, 66 + (ai.sig - 60) * 0.2); n.spd = (ai.spd || 0.8) * HONKI.spd; n.acc = Math.min(0.95, (ai.acc || 0.3) + HONKI.acc); n.gauge = (ai.gauge || 0.3) * HONKI.gauge; n.rush = HONKI.rush;
    if (ai.weak) n.weakK = 1 + ((ai.weakK || 1.9) - 1) * HONKI.weak;
    delete n.kara; delete n.renda;
    if (ai.yasashii) { n.yasashii = {}; for (k in ai.yasashii) n.yasashii[k] = ai.yasashii[k]; if (n.yasashii.sig) n.yasashii.sig *= HONKI.sig; }
    return n;
  }

  /* 試し用: 絵なしで n 試合まわして、数字を出す */
  function sim(oppAi, n, bot, easy, seed) {
    var out = { n: n, wins: 0, time: 0, rally: 0, rallies: 0, maxRally: 0, mySumi: 0, oppSumi: 0, perfect: 0, hits: 0, special: 0, oppSp: 0, points: 0 }, i, m, r, guard, rng = seed ? window.STORE.rng(seed) : Math.random;
    for (i = 0; i < n; i++) {
      m = new Match({ A: { human: true, easy: !!easy, bot: bot }, B: { human: false, ai: oppAi }, rng: rng });
      guard = 0; while (!m.done && guard++ < 200000) { m.update(1 / 60); m.ev.length = 0; }
      r = m.result(); if (r.win) out.wins++; out.time += r.time + CFG.INTRO_T + CFG.END_T; out.maxRally = Math.max(out.maxRally, r.maxRally);
      out.mySumi += r.mySumi; out.oppSumi += r.oppSumi; out.perfect += r.perfect; out.hits += m.S.A.st.hits + m.S.B.st.hits; out.points += r.points; out.special += r.special + m.S.B.st.special; out.oppSp += m.S.B.st.special;
    }
    out.winRate = out.wins / n; out.avgTime = out.time / n; out.avgRally = out.hits / out.points; out.avgSumi = out.mySumi / n; out.avgPerfect = out.perfect / n; out.avgSpecial = out.special / n; out.avgOppSp = out.oppSp / n;
    return out;
  }
  window.ENGINE = { CFG: CFG, NUKI: NUKI, nukiOpp: nukiOpp, HONKI: HONKI, honkiAi: honkiAi, Match: Match, dailyScore: dailyScore, nukiScore: nukiScore, pfRate: pfRate, sim: sim, BOTS: { beginner: { sig: 115, aim: 0, fooled: 0.35 }, average: { sig: 64, aim: 0.5, fooled: 0.12 }, expert: { sig: 40, aim: 0.9, fooled: 0.03 } } };
})();
