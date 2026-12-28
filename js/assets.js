'use strict';
/* 差しかえられる画像・音楽の一覧。
   ここに書かれたファイルがあれば使い、読みこめなければ自分で描いた背景・自作の音楽に切りかわる。
   ・背景: img/bg/<名前>.jpg(縦長 714x1280 くらい。上 42% が景色、その下は何もない地面)
   ・音楽: audio/bgm-<名前>.mp3(歌なしのループ)
   名前を消せば(またはファイルを置かなければ)、その分は自作のものになる。 */
window.ASSETS = {
  bg: {
    jinja: 'img/bg/jinja.jpg',       // 朝の境内
    yuki: 'img/bg/yuki.jpg',         // 雪の庭
    dote: 'img/bg/dote.jpg',         // 夕焼けの土手
    ennichi: 'img/bg/ennichi.jpg',   // 夜の縁日
    fuji: 'img/bg/fuji.jpg'          // 初日の出の富士
    // take: 'img/bg/take.jpg'       // 竹林の小道(画像なし → 自分で描いた背景)
  },
  bgHorizon: 0.42,   // 画像の中で地面が始まる高さ(上からの割合)
  bgm: {
    title: 'audio/bgm-title.mp3',    // 題名・メニュー
    match: 'audio/bgm-shiai.mp3',    // ふつうの試合
    boss: 'audio/bgm-boss.mp3'       // ボス戦
    // result: 'audio/bgm-result.mp3' // 結果(ファイルなし → 自作の音楽)
  }
};
