'use strict';
/* ゲームの中身の一覧(遊ぶ人の顔・相手・集めもの・スタンプ帳)。数字や名前はここだけで直せる。 */
(function () {
  var D = {};
  D.TITLE = '新春 はねつき大勝負';
  D.URL = 'roguepink.github.io/hanetsuki';
  D.SAVE_KEY = 'hanetsuki-v1';

  /* ── 遊ぶ人の顔(8種) ── */
  D.FACES = [
    { id: 'boy', name: '男の子', style: 'boy', skin: '#ffd9b5', hair: '#2b1b12' },
    { id: 'girl', name: '女の子', style: 'girl', skin: '#ffe0c2', hair: '#3a2216' },
    { id: 'dad', name: 'お父さん', style: 'dad', skin: '#f6cfa4', hair: '#231a16' },
    { id: 'mom', name: 'お母さん', style: 'mom', skin: '#ffe2c8', hair: '#2a1a14' },
    { id: 'jii', name: 'じいじ', style: 'jii', skin: '#f3cfa8', hair: '#f4f4f0' },
    { id: 'baa', name: 'ばあば', style: 'baa', skin: '#fbdcc0', hair: '#e9e6e0' },
    { id: 'baby', name: '赤ちゃん', style: 'baby', skin: '#ffe6d0', hair: '#5a3a22' },
    { id: 'sheep', name: 'ひつじ', style: 'sheep', skin: '#fff3e4', hair: '#fffdf6' }
  ];

  /* ── 番付の段 ── */
  D.RANKS = ['序ノ口', '序二段', '三段目', '幕下', '十両', '前頭', '前頭', '小結', '小結', '関脇', '関脇', '大関', '大関', '横綱', '干支'];

  /* ── 相手(15人)。数字ではなく「くせ」で個性を出す ──
     sig: タイミングのばらつき(ミリ秒。小さいほど上手) / spd: 足の速さ / acc: 遠くをねらう確率
     weak: 苦手な側('L'=画面の左 'R'=右) / smash・lob・curve・clone・wind・drop・feint: その球を打つ確率
     weakK: 苦手な側での くずれやすさ(なければ 1.9倍) / weakOpen: 苦手な側を はじめから見せる
     gauge: 必殺ゲージのたまりやすさ / spMax: 必殺は1試合にこの回数まで / spSig: 必殺を返すうまさ(小さいほど うまい)
     band: 勝っていると 少しゆだんする度合い(タイミングの鋭さは 0.7倍〜) / honki: 負けていると 本気になる度合い(ねらい・強打・必殺・足・速い球への強さ)
     focus: こちらの「かんぺき」が続くと 集中する度合い / goal: 星2つめの目標 */
  D.OPP = [
    { id: 'hana', name: 'はなちゃん', bg: 'jinja', kuse: 'はじめたばかり。ゆっくり のんびり', hint: 'まずは タイミングよく タップ!',
      face: { style: 'girl', skin: '#ffe0c2', hair: '#4a2a18', ribbon: '#ff5a7a' }, kimono: 'k_ume', paddle: 'p_ume1', hane: 'h0',
      ai: { sig: 118, spd: 0.75, acc: 0.2, gauge: 0.2, kara: [0.2, 0.3, 0.06, 4, [600, 0.5, 1]], renda: 0.88 }, goal: { k: 'perfect', n: 3 } },
    { id: 'tako', name: 'たこあげ太郎', bg: 'dote', kuse: '空ばかり見ている。左がにがて', hint: '画面の左をねらうと ミスしやすい',
      face: { style: 'boy', skin: '#f7c99a', hair: '#1e1410', hachimaki: '#ffffff' }, kimono: 'k_shima', paddle: 'p_tako1', hane: 'h1',
      ai: { sig: 108, spd: 0.8, acc: 0.3, weak: 'L', gauge: 0.25, kara: [0.2, 0.3, 0.06, 4, [600, 0.5, 1]], renda: 0.8 }, weakOpen: true, goal: { k: 'rally', n: 8 } },
    { id: 'mochi', name: 'もちつき親方', bg: 'jinja', kuse: '強打が大好き。でも足がおそい', hint: '左右にふると 追いつけない',
      face: { style: 'dad', skin: '#eebd8e', hair: '#1a1210', hachimaki: '#e23b3b', brow: 2 }, kimono: 'k_koushi', paddle: 'p_fuji1', hane: 'h2',
      ai: { sig: 98, spd: 0.52, acc: 0.3, smash: 0.4, gauge: 0.3, kara: [0.2, 0.3, 0.06, 4, [600, 0.5, 1.35]], renda: 0.83 }, goal: { k: 'keep', n: 2 } },
    { id: 'otedama', name: 'おてだま ばあちゃん', bg: 'yuki', kuse: '高く上げて じらしてくる', hint: '高い球は よく見て、落ちてきたら タップ',
      face: { style: 'baa', skin: '#fbdcc0', hair: '#dcd8d2' }, kimono: 'k_kanoko', paddle: 'p_tsuru1', hane: 'h3',
      ai: { sig: 88, spd: 0.7, acc: 0.4, lob: 0.45, gauge: 0.3, weak: 'R', weakK: 1.4, kara: [0.2, 0.3, 0.06, 4, [600, 0.5, 1.35]], renda: 0.8 }, goal: { k: 'perfect', n: 6 } },
    { id: 'shishi', name: '獅子舞 ししまる', boss: true, bg: 'ennichi', kuse: '【ボス】かみつき強打と、だましの ゆる球', hint: '強打のかまえでも、ゆるい球のときがある',
      face: { style: 'shishi' }, kimono: 'k_karakusa', paddle: 'p_kin1', hane: 'h4',
      ai: { sig: 80, spd: 0.8, acc: 0.45, smash: 0.35, feint: 0.25, gauge: 0.45 }, goal: { k: 'special', n: 1 } },
    { id: 'kururi', name: 'こま名人 くるり', bg: 'ennichi', kuse: 'くるっと曲がる魔球', hint: '魔球は とちゅうで向きが変わる。あわてず タップ',
      face: { style: 'boy', skin: '#ffd2a6', hair: '#3b2a55', topknot: true }, kimono: 'k_mizutama', paddle: 'p_koma1', hane: 'h5',
      ai: { sig: 74, spd: 0.85, acc: 0.5, curve: 0.3, gauge: 0.45, weak: 'L', weakK: 1.4 }, goal: { k: 'rally', n: 12 } },
    { id: 'sensei', name: '書き初め先生', bg: 'jinja', kuse: 'ねらいが正確。左右にふってくる', hint: 'かんぺきで打ち返せば 相手もくずれる',
      face: { style: 'jii', skin: '#f0caa2', hair: '#e8e8e8', glasses: true }, kimono: 'k_muji2', paddle: 'p_matsu1', hane: 'h6',
      ai: { sig: 69, spd: 0.9, acc: 0.9, gauge: 0.5, yasashii: { sig: 84 } }, goal: { k: 'perfect', n: 10 } },
    { id: 'kage', name: '忍者 かげまる', bg: 'take', kuse: '羽根が3つに分身(本物は1つ)', hint: '本物だけ 地面に影がある',
      face: { style: 'ninja', skin: '#f2c9a0', hair: '#22283a' }, kimono: 'k_yagasuri', paddle: 'p_nami2', hane: 'h7',
      ai: { sig: 64.5, spd: 1.0, acc: 0.55, clone: 0.45, gauge: 0.5, weak: 'R', weakK: 1.4 }, goal: { k: 'keep', n: 2 } },
    { id: 'yuki', name: '雪だるま名人 ゆきまる', boss: true, bg: 'yuki', kuse: '【ボス】ふぶきを呼んで、羽根を流す', hint: '風の向きに 羽根が流れる。高い球にも注意',
      face: { style: 'yukidaruma' }, kimono: 'k_yukiwa', paddle: 'p_usagi1', hane: 'h8',
      ai: { sig: 63, spd: 0.7, acc: 0.6, wind: 0.5, lob: 0.2, gauge: 0.55 }, goal: { k: 'rally', n: 15 } },
    { id: 'karuta', name: 'かるた女王 さくや', bg: 'ennichi', kuse: '反応がはやい。ラリーが続くほど強い', hint: '長引かせず、強打と必殺で決めよう',
      face: { style: 'mom', skin: '#ffe4cc', hair: '#1c1420', kanzashi: '#ffd24a' }, kimono: 'k_seigaiha', paddle: 'p_ougi1', hane: 'h9',
      ai: { sig: 62, spd: 1.05, acc: 0.5, smash: 0.15, tough: 1, gauge: 0.5, weak: 'L', weakK: 1.15, yasashii: { sig: 70 } }, goal: { k: 'special', n: 1 } },
    { id: 'futa', name: '風の子 ふうた', bg: 'dote', kuse: '風を呼ぶうえに、魔球も打つ', hint: '風と魔球。ねらいの丸をよく見て',
      face: { style: 'boy', skin: '#f9d0a4', hair: '#2d6a6a', hachimaki: '#5ad1d1' }, kimono: 'k_asanoha', paddle: 'p_tako2', hane: 'h10',
      ai: { sig: 58.5, spd: 1.0, acc: 0.6, wind: 0.35, curve: 0.3, gauge: 0.6, weak: 'R', weakK: 1.2, yasashii: { sig: 64 } }, goal: { k: 'perfect', n: 14 } },
    { id: 'fuku', name: '福の神 ふくふく', bg: 'ennichi', kuse: '必殺ゲージが すぐたまる', hint: '必殺は「かんぺき」でだけ打ち返せる',
      face: { style: 'fuku' }, kimono: 'k_kin', paddle: 'p_tai1', hane: 'h11',
      ai: { sig: 56, spd: 0.9, acc: 0.6, lob: 0.2, smash: 0.2, gauge: 1.7, spMax: 5, yasashii: { sig: 63 } }, goal: { k: 'spreturn', n: 1 } },
    { id: 'rival', name: '影の羽子板師 くろがね', bg: 'yuki', kuse: '分身・魔球・強打。なんでも打つ', hint: 'かまえを見て、次の球を読もう',
      face: { style: 'dad', skin: '#e9c39a', hair: '#15151c', eyepatch: true, brow: 2 }, kimono: 'k_ichimatsu2', paddle: 'p_daruma2', hane: 'h7',
      ai: { sig: 50, spd: 1.0, acc: 0.6, clone: 0.22, curve: 0.22, smash: 0.25, gauge: 0.7, weak: 'L', weakK: 1.2 }, goal: { k: 'keep', n: 2 } },
    { id: 'hinode', name: '初日の出の神さま', boss: true, bg: 'fuji', kuse: '【横綱】すべての球と、まばゆい必殺', hint: 'こちらが勝っていると 本気を出してくる。落ちついて、1球ずつ',
      face: { style: 'hinode' }, kimono: 'k_kin2', paddle: 'p_hinode2', hane: 'h4',
      ai: { sig: 64, spd: 1.2, acc: 0.53, clone: 0.15, curve: 0.2, smash: 0.25, lob: 0.12, wind: 0.15, gauge: 1.3, band: 0.3, honki: 2, focus: 1, spSig: 0.4, spMax: 5, yasashii: { focus: 1.2, honki: 3, spd: 1.5, rush: [20, 0.08, 0.22] } }, goal: { k: 'rally', n: 20 } },
    { id: 'moko', name: '干支のひつじ もこ', secret: true, bg: 'fuji', kuse: '【ひみつ】ふわふわ浮いて、ストンと落ちる', hint: 'ふわふわ球は 落ちはじめが勝負',
      face: { style: 'sheep', skin: '#fff3e4', hair: '#fffdf6' }, kimono: 'k_ume2', paddle: 'p_hitsuji1', hane: 'h3',
      ai: { sig: 52, spd: 1.1, acc: 0.72, drop: 0.35, lob: 0.05, smash: 0.15, gauge: 0.8, band: 0.3, honki: 1, focus: 1, spMax: 4 }, goal: { k: 'perfect', n: 20 } }
  ];

  /* ── 羽子板の絵柄(32種)。絵の種類 m × 色 ── */
  var PM = [
    ['hinode', '初日の出', '#f6e7c4', '#e23b3b', '#ffcf40'], ['fuji', '富士', '#bfe2f5', '#3b6fb5', '#ffffff'],
    ['ume', '紅梅', '#fff1e6', '#e8456b', '#ffd24a'], ['matsu', '松', '#f3ead0', '#2f7d4a', '#7a4a22'],
    ['take', '竹', '#eaf5d8', '#4d9a3a', '#2c6a26'], ['tsuru', '鶴', '#ffe8ea', '#ffffff', '#e23b3b'],
    ['daruma', 'だるま', '#fff3c8', '#e03a2f', '#ffd24a'], ['koma', 'こま', '#e9f1ff', '#e23b3b', '#2f7de1'],
    ['tako', 'たこ', '#cfeaff', '#ffffff', '#e23b3b'], ['hitsuji', 'ひつじ', '#ffe9c9', '#ffffff', '#6b4a33'],
    ['tai', 'めで鯛', '#d8f3ff', '#f0605a', '#ffd24a'], ['ougi', '扇', '#2c2350', '#ffd24a', '#e23b3b'],
    ['nami', '青海波', '#f2fbff', '#2f7de1', '#ffffff'], ['ichimatsu', '市松', '#ffffff', '#e23b3b', '#ffd24a'],
    ['usagi', '雪うさぎ', '#d6ecff', '#ffffff', '#e23b3b'], ['kin', '金ぴか', '#ffd76a', '#fff3b0', '#c8901e']
  ];
  var PM2 = { hinode: ['金の日の出', '#2a2146', '#ffcf40', '#ff8a3c'], fuji: ['赤富士', '#ffe2b0', '#d4452f', '#fff4dc'], ume: ['夜梅', '#27264a', '#fff0f4', '#ffd24a'],
    matsu: ['雪の松', '#dfe9f2', '#3f8a66', '#5a3a22'], take: ['金の竹', '#3a2a1c', '#d8b24a', '#8a6a1e'], tsuru: ['夜の鶴', '#1f2a4a', '#ffffff', '#ff6a5a'],
    daruma: ['白だるま', '#ffd9d9', '#ffffff', '#e23b3b'], koma: ['虹のこま', '#fff7d6', '#8a4ae0', '#2fb56a'], tako: ['夕焼けだこ', '#ffc98a', '#fff6e0', '#3b4fb5'],
    hitsuji: ['夜のひつじ', '#2c2f5a', '#fff8ea', '#3a2a22'], tai: ['金の鯛', '#fff0c0', '#e8a21e', '#e23b3b'], ougi: ['紅の扇', '#ffecec', '#e23b3b', '#ffd24a'],
    nami: ['夜の波', '#1c2f5a', '#7ab8ff', '#e6f2ff'], ichimatsu: ['藍の市松', '#f4f7ff', '#2a4a9a', '#ffd24a'], usagi: ['月うさぎ', '#2a2a4e', '#fff7e0', '#ffd24a'],
    kin: ['紅白', '#ffffff', '#e23b3b', '#ffd24a'] };
  D.PADDLES = [];
  PM.forEach(function (p) { D.PADDLES.push({ id: 'p_' + p[0] + '1', name: p[1], m: p[0], bg: p[2], c1: p[3], c2: p[4] }); });
  PM.forEach(function (p) { var q = PM2[p[0]]; D.PADDLES.push({ id: 'p_' + p[0] + '2', name: q[0], m: p[0], bg: q[1], c1: q[2], c2: q[3] }); });

  /* ── 羽根(12種) ── */
  D.HANE = [
    { id: 'h0', name: '紅白の羽根', f: ['#ff5a6a', '#ffffff', '#ff5a6a', '#ffffff', '#ff5a6a'], ball: '#1c1410', trail: '#ffffff' },
    { id: 'h1', name: '空色の羽根', f: ['#6ac6ff', '#ffffff', '#6ac6ff', '#ffffff', '#6ac6ff'], ball: '#1c1410', trail: '#cfeeff' },
    { id: 'h2', name: '若草の羽根', f: ['#7ad06a', '#fff7b0', '#7ad06a', '#fff7b0', '#7ad06a'], ball: '#2a1c10', trail: '#e8ffd0' },
    { id: 'h3', name: 'ふじ色の羽根', f: ['#b89aff', '#ffffff', '#ffb0e0', '#ffffff', '#b89aff'], ball: '#2a1c30', trail: '#f0e0ff' },
    { id: 'h4', name: '金の羽根', f: ['#ffd24a', '#fff3b0', '#ffb030', '#fff3b0', '#ffd24a'], ball: '#7a1010', trail: '#ffe9a0', shape: 'sharp' },
    { id: 'h5', name: '虹の羽根', f: ['#ff5a5a', '#ffc23a', '#5ad06a', '#4aa8ff', '#b06aff'], ball: '#1c1410', trail: '#ffffff' },
    { id: 'h6', name: '墨の羽根', f: ['#2a2a2a', '#f4f4f4', '#2a2a2a', '#f4f4f4', '#2a2a2a'], ball: '#c8281e', trail: '#dddddd', shape: 'sharp' },
    { id: 'h7', name: '夜の羽根', f: ['#3a4a9a', '#9ab0ff', '#3a4a9a', '#9ab0ff', '#3a4a9a'], ball: '#101020', trail: '#b0c0ff', shape: 'sharp' },
    { id: 'h8', name: '雪の羽根', f: ['#ffffff', '#dff2ff', '#ffffff', '#dff2ff', '#ffffff'], ball: '#3a6ab0', trail: '#ffffff', shape: 'wide' },
    { id: 'h9', name: '桃色の羽根', f: ['#ff8ab0', '#ffe0ea', '#ff8ab0', '#ffe0ea', '#ff8ab0'], ball: '#5a1030', trail: '#ffe0ea', shape: 'wide' },
    { id: 'h10', name: '風の羽根', f: ['#4ad0c0', '#ffffff', '#3a9ae0', '#ffffff', '#4ad0c0'], ball: '#103040', trail: '#d0fff8', shape: 'sharp' },
    { id: 'h11', name: 'めでたい羽根', f: ['#e23b3b', '#ffd24a', '#ffffff', '#ffd24a', '#e23b3b'], ball: '#1c1410', trail: '#fff0b0', shape: 'wide' }
  ];

  /* ── 着物の柄(遊ぶ人用 12種 + 相手だけが着る柄) ── */
  D.KIMONO = [
    { id: 'k_muji', name: '紅の無地', base: '#d93a3a', pat: 'muji', c: '#ffd24a', obi: '#ffd24a' },
    { id: 'k_ai', name: '藍の無地', base: '#2f4f9a', pat: 'muji', c: '#ffffff', obi: '#f0f0f0' },
    { id: 'k_ichimatsu', name: '紅白の市松', base: '#ffffff', pat: 'ichimatsu', c: '#e23b3b', obi: '#2a2a2a' },
    { id: 'k_shima', name: 'しま', base: '#2f6f9a', pat: 'shima', c: '#bfe6ff', obi: '#ffd24a' },
    { id: 'k_mizutama', name: '水玉', base: '#3a9a8a', pat: 'mizutama', c: '#ffffff', obi: '#ffe066' },
    { id: 'k_kanoko', name: '鹿の子', base: '#b0407a', pat: 'kanoko', c: '#ffd0e6', obi: '#ffe9a0' },
    { id: 'k_yagasuri', name: '矢がすり', base: '#6a3a9a', pat: 'yagasuri', c: '#ffffff', obi: '#e23b3b' },
    { id: 'k_koushi', name: '格子', base: '#3a5a3a', pat: 'koushi', c: '#e8f0c0', obi: '#e8a21e' },
    { id: 'k_ume', name: '梅ちらし', base: '#ff8aa0', pat: 'ume', c: '#ffffff', obi: '#e23b3b' },
    { id: 'k_seigaiha', name: '青海波', base: '#2a6ac0', pat: 'seigaiha', c: '#d0e8ff', obi: '#ffffff' },
    { id: 'k_asanoha', name: '麻の葉', base: '#4aa86a', pat: 'asanoha', c: '#e6ffe0', obi: '#ffd24a' },
    { id: 'k_kin', name: '金の晴れ着', base: '#e8b83a', pat: 'kin', c: '#fff6c0', obi: '#c8281e' },
    /* ここから下は 相手だけ */
    { id: 'k_muji2', name: '', base: '#4a4a5a', pat: 'muji', c: '#fff', obi: '#c8c8c8', npc: true },
    { id: 'k_karakusa', name: '', base: '#2f8a4a', pat: 'mizutama', c: '#e8ffe0', obi: '#e23b3b', npc: true },
    { id: 'k_yukiwa', name: '', base: '#e8f4ff', pat: 'mizutama', c: '#a8d0f0', obi: '#e23b3b', npc: true },
    { id: 'k_ichimatsu2', name: '', base: '#1c1c24', pat: 'ichimatsu', c: '#3a3a4a', obi: '#c8281e', npc: true },
    { id: 'k_kin2', name: '', base: '#fff2c0', pat: 'kin', c: '#ffb030', obi: '#e23b3b', npc: true },
    { id: 'k_ume2', name: '', base: '#fff0f0', pat: 'ume', c: '#ff7a9a', obi: '#e23b3b', npc: true }
  ];

  /* ── 墨の落書き(16種。どれも大きい絵)。選ぶときは 使う場所がかぶらないようにする ── */
  D.SUMI = { megane: ['eyeL', 'eyeR'], maruL: ['eyeL'], maruR: ['eyeR'], batsuL: ['cheekL'], batsuR: ['cheekR'], uzuL: ['cheekL'], uzuR: ['cheekR'], hige: ['lip'], neko: ['lip'], mayu: ['brow'], heno: ['brow'], guru: ['brow'], hoshi: ['deko'], hanamaru: ['deko'], ago: ['chin'], yagi: ['chin'] };   // 絵 → 使う場所
  D.SUMI_NAME = { megane: '丸めがね', maruL: 'まる', maruR: 'まる', batsuL: 'ばつ', batsuR: 'ばつ', uzuL: 'うずまき', uzuR: 'うずまき', hige: 'くるりんヒゲ', neko: 'ねこヒゲ', mayu: 'つながりまゆ', heno: '「へ」の字まゆ', guru: 'ぐるぐるまゆ', hoshi: 'おでこの星', hanamaru: 'はなまる', ago: 'ぎざぎざヒゲ', yagi: 'やぎヒゲ' };

  /* ── スタンプ帳(40個)。t(s, m) が true になったら押される。s=これまでの記録 m=今の試合(無いときもある) ── */
  D.STAMPS = [
    { id: 'win1', name: 'はじめての一勝', d: '試合に1回 勝つ', t: function (s) { return s.wins >= 1; } },
    { id: 'win10', name: '十勝', d: '番付・一番勝負で 合わせて10回 勝つ', t: function (s) { return s.wins >= 10; } },
    { id: 'win30', name: '三十勝', d: '番付・一番勝負で 合わせて30回 勝つ', t: function (s) { return s.wins >= 30; } },
    { id: 'pf10', name: 'かんぺき十', d: 'かんぺきを 合わせて10回', t: function (s) { return s.perfects >= 10; } },
    { id: 'pf100', name: 'かんぺき百', d: 'かんぺきを 合わせて100回', t: function (s) { return s.perfects >= 100; } },
    { id: 'pf500', name: 'かんぺき五百', d: 'かんぺきを 合わせて500回', t: function (s) { return s.perfects >= 500; } },
    { id: 'ra10', name: 'ラリー十', d: '1回のラリーを10回つづける', t: function (s) { return s.maxRally >= 10; } },
    { id: 'ra20', name: 'ラリー二十', d: '1回のラリーを20回つづける', t: function (s) { return s.maxRally >= 20; } },
    { id: 'ra30', name: 'ラリー三十', d: '1回のラリーを30回つづける', t: function (s) { return s.maxRally >= 30; } },
    { id: 'kanzen', name: '完全勝利', d: '墨を1つも受けずに勝つ', t: function (s) { return s.flawless >= 1; } },
    { id: 'spfin', name: '必殺でとどめ', d: '必殺ショットで 勝ちを決める', t: function (s) { return s.spFinish >= 1; } },
    { id: 'spret', name: '必殺がえし', d: '相手の必殺を 打ち返す', t: function (s) { return s.spReturn >= 1; } },
    { id: 'gyaku', name: '大逆転', d: '墨4つから 勝つ', t: function (s) { return s.comeback >= 1; } },
    { id: 'st3', name: 'かんぺき三連', d: 'かんぺきを 3回つづける', t: function (s) { return s.maxStreak >= 3; } },
    { id: 'st7', name: 'かんぺき七連', d: 'かんぺきを 7回つづける', t: function (s) { return s.maxStreak >= 7; } },
    { id: 'b1', name: '獅子舞たいじ', d: '獅子舞 ししまるに勝つ', t: function (s) { return !!s.beat.shishi; } },
    { id: 'b2', name: '雪だるまくずし', d: '雪だるま名人 ゆきまるに勝つ', t: function (s) { return !!s.beat.yuki; } },
    { id: 'b3', name: '横綱', d: '初日の出の神さまに勝つ', t: function (s) { return !!s.beat.hinode; } },
    { id: 'star10', name: '星十', d: '星を10こ 集める', t: function (s) { return s.stars >= 10; } },
    { id: 'star25', name: '星二十五', d: '星を25こ 集める', t: function (s) { return s.stars >= 25; } },
    { id: 'star45', name: '星ぜんぶ', d: '星を45こ ぜんぶ集める', t: function (s) { return s.stars >= 45; } },
    { id: 'gold5', name: '金の星 五つ', d: '「ふつう」で 金の星を5こ', t: function (s) { return s.gold >= 5; } },
    { id: 'gold20', name: '金の星 二十', d: '「ふつう」で 金の星を20こ', t: function (s) { return s.gold >= 20; } },
    { id: 'nuki3', name: '三人抜き', d: '何人抜きで 3人 抜く', t: function (s) { return s.nuki >= 3; } },
    { id: 'nuki5', name: '五人抜き', d: '何人抜きで 5人 抜く', t: function (s) { return s.nuki >= 5; } },
    { id: 'nuki7', name: '七人抜き', d: '何人抜きで 7人 抜く', t: function (s) { return s.nuki >= 7; } },
    { id: 'nuki10', name: '十人抜き', d: '何人抜きで 10人 抜く', t: function (s) { return s.nuki >= 10; } },
    { id: 'nuki15', name: '十五人抜き', d: '何人抜きで 15人(ひとまわり)抜く', t: function (s) { return s.nuki >= 15; } },
    { id: 'honki1', name: '本気の一勝', d: '本気の番付で 1勝する', t: function (s) { return s.honki >= 1; } },
    { id: 'honkiYoko', name: '真の横綱', d: '本気の番付で 横綱に勝つ', t: function (s) { return !!s.honkiYoko; } },
    { id: 'day1', name: '一番勝負', d: '今日の一番勝負に 挑戦する', t: function (s) { return s.dailyDays >= 1; } },
    { id: 'day3', name: '三日つづけた', d: '一番勝負を 3日ぶん遊ぶ', t: function (s) { return s.dailyDays >= 3; } },
    { id: 'day7', name: '七日つづけた', d: '一番勝負を 7日ぶん遊ぶ', t: function (s) { return s.dailyDays >= 7; } },
    { id: 'sc3000', name: '三千点', d: '一番勝負で 3000点', t: function (s) { return s.dailyBest >= 3000; } },
    { id: 'sc4500', name: '五千点', d: '一番勝負で 5000点', t: function (s) { return s.dailyBest >= 5000; } },
    { id: 'vs1', name: 'ふたりで勝負', d: 'ふたりで対戦を 1回遊ぶ', t: function (s) { return s.vs >= 1; } },
    { id: 'vs5', name: 'ふたりで五番', d: 'ふたりで対戦を 5回遊ぶ', t: function (s) { return s.vs >= 5; } },
    { id: 'raku', name: '落書き名人', d: '負けた人の顔に 落書きする', t: function (s) { return s.scribble >= 1; } },
    { id: 'fuda', name: '札を送る', d: '結果の札を 送るか保存する', t: function (s) { return s.share >= 1; } },
    { id: 'chosen', name: '挑戦状', d: '挑戦状を 作る', t: function (s) { return s.challenge >= 1; } },
    { id: 'kazoku', name: '家族そろって', d: '遊ぶ人を 2人登録する', t: function (s) { return s.players >= 2; } },
    { id: 'col10', name: '集めもの十', d: '集めものを 10こ', t: function (s) { return s.items >= 10; } },
    { id: 'col30', name: '集めもの三十', d: '集めものを 30こ', t: function (s) { return s.items >= 30; } },
    { id: 'eto', name: '干支で一勝', d: '「ひつじ」の顔で 勝つ', t: function (s) { return s.sheepWin >= 1; } },
    { id: 'futsu', name: 'ねらって勝つ', d: '「ふつう」モードで 勝つ', t: function (s) { return s.normalWin >= 1; } }
  ];

  /* ── ひとこと(結果の札) ── */
  D.WORDS = {
    win: ['今年は いい年になりそう!', 'あっぱれ、あっぱれ!', '初勝ち、いただきました', 'この調子で 一年いこう', '福が 来た来た!'],
    flawless: ['墨ひとつなし。お見事!', '顔はぴかぴか、心は晴れ晴れ', '完全勝利。今年の運は使ってない…はず'],
    lose: ['顔は まっ黒、心は まっ白', 'くやしい! もう一番!', '負けるが勝ち…ということで', 'この顔で 初もうでに行きます', '来年こそは(早い)'],
    close: ['あと一歩! 手に汗にぎった', 'いい勝負でした', '紙一重の 大勝負']
  };

  D.find = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; };
  D.itemCount = function () { return D.PADDLES.length + D.HANE.length + D.KIMONO.filter(function (k) { return !k.npc; }).length; };
  /* ひとこと(吹き出し)。yarare = 墨を入れられたとき / doya = こちらに墨を入れたとき / honki = 本気の番付での口上。短く・だれも きずつけない言葉で */
  D.SERIFU = {
    hana:    { yarare: ['あれれ?', 'おかお まっくろ〜', 'つぎは まけないもん'], doya: ['やったぁ!', 'えへへ、ごめんね', 'いまの みた?'], honki: 'れんしゅう したもん!' },
    tako:    { yarare: ['空 見てた…', 'たこが よんでる', '左は ずるいよ〜'], doya: ['風に のった!', 'たこより 高いぞ', 'たこも びっくり!'], honki: '今日は 羽根だけ 見る!' },
    mochi:   { yarare: ['もち…じゃなくて 墨か', '腰に きた…', 'のびるのは もちだけに'], doya: ['ぺったん!', 'つきたて だぞ', 'ねばり勝ち!'], honki: 'もちを 食って 力百倍!' },
    otedama: { yarare: ['あらまぁ', 'おしろいの かわりじゃ', '年の功が…'], doya: ['ほっほっほ', 'まだまだ 若いねぇ', 'お手玉より かんたん'], honki: 'むかしは 名人と よばれたよ' },
    shishi:  { yarare: ['ガブ…がーん', 'かむ前に かかれた', '頭が まっくろ獅子'], doya: ['ガブッ!', '福を かんだぞ', 'いい年に なるぞ!'], honki: '本気の 舞を 見せよう' },
    kururi:  { yarare: ['目が まわる〜', 'ふらふら〜', 'こまった こまだ'], doya: ['よく回る!', 'くるっと 一本', '目が まわった?'], honki: '今日の こまは よく回る' },
    sensei:  { yarare: ['むむ、じょうずな 字じゃ', 'はねが 甘かった', 'これは 赤点じゃ'], doya: ['はなまる!', 'とめ・はね・はらい', 'お手本どおり'], honki: '清書の 時間じゃ' },
    kage:    { yarare: ['しまった でござる', 'かくれる 顔がない', '覆面に しておけば…'], doya: ['ニンニン', '見えたかな?', '影は ふめぬ'], honki: '奥義、見せるで ござる' },
    yuki:    { yarare: ['とけそう…', '白さが 自慢なのに', '雪で ふけるかな'], doya: ['ひえひえ〜', 'ふぶき 一丁!', 'つめたい 一打'], honki: 'ふぶきは ここからじゃ' },
    karuta:  { yarare: ['お手つき…!', '札より 顔が 黒い', '一枚 とられたわ'], doya: ['はいっ!', 'いただきました', 'はやいでしょ?'], honki: '今日は 一枚も ゆずらないわ' },
    futa:    { yarare: ['風向き わるい〜', 'びゅーん…しょぼん', 'かぜ ひいたかも'], doya: ['びゅーん!', '追い風だ〜', '風まかせ!'], honki: '台風に なっちゃうぞ!' },
    fuku:    { yarare: ['福は… 内?', 'これも 福の しるし', 'わっはっ…は?'], doya: ['わっはっは', '福の おすそわけ', '笑う門には 墨きたる'], honki: '福も 本気も 大盛りじゃ' },
    rival:   { yarare: ['…やるな', 'この墨、忘れぬ', '名を 聞いておこう'], doya: ['まだまだだ', 'いい勝負だ', '見切った'], honki: '手かげんは ここまでだ' },
    hinode:  { yarare: ['ほう… まぶしいのう', '雲が かかったわい', '初日の出に 墨とは'], doya: ['ご来光じゃ', 'ありがたや〜', '今年も よろしく'], honki: '真の ご来光を 見せよう' },
    moko:    { yarare: ['めぇ〜…', 'もこもこが まっくろ', '黒ひつじに なるめぇ'], doya: ['めぇ〜!', 'ふわふわ〜', 'ひつじが 一ぴき'], honki: 'ねむくない めぇ!' }
  };
  window.DATA = D;
})();
