/*
 * SGSound — 船尾の夜の音。音源ファイルなし、すべて Web Audio で合成。
 *
 * 【曲の考え】
 *   調     : 変ニ長調（D♭）。船のエンジンの唸りを D♭ に合わせてある。つまり「家の音」は船が鳴らしている。
 *            灯りが消えて船の音が無くなると、曲からも D♭ の土台が消え、send() まで一度も戻らない。
 *   動機   : A♭4 B♭4 | F5 — E♭5 B♭4 | C5 — … (D♭5)      階名 ソ ラ ミ — レ ラ シ …（ド）
 *            最後の一音だけがいつも足りない。C5 で宙に浮いたまま止まり、返事を書いて送った時に D♭5 が鳴る。
 *   和声   : G♭△9 | A♭6/9 | B♭m7 | Fm7 | G♭△9 | D♭/F | E♭m7 | A♭sus9 | （先頭へ。D♭ には着地しない）
 *   止まった時間 (held) : D♭ A♭ B♭ F。低音の無い和音。低音次第で G♭にも B♭m にも聞こえるので、行き先が決まらない。
 *   速さ   : 1 拍 0.95 秒（約 63）。小節ごとに伸び縮みさせ、拍は感じさせない。
 *
 * 【気持ちの流れ】
 *   sea/deck 音楽なし（水と船だけ）→ lampOff 一つずつ失う → dark 息を止める
 *   → starsRise 土台の無い和音の下に G♭ が入り、初めて音楽になる → stars 動機が欠けたまま漂う
 *   → catchStar/held 低音も海も消える → writeWord 言葉が動機を綴る → write 隣にいる静けさ
 *   → gather C で張る → send D♭。足りなかった一音 → ending 動機が最後まで歌われ、船の D♭ がかすかに戻る
 *
 * 【使い方】 SGSound.start() を指の操作の中で呼ぶ。あとは scene(name) と単発の関数。詳しくは末尾の API。
 */
(function (root) {
  'use strict';

  var AC = root.AudioContext || root.webkitAudioContext;
  var OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext;
  var SR = 32000;            // 合成した音の置き場の標本化周波数（楽器と水はこれで足りる）
  var BEAT = 0.95;
  var PAD_LP = 1500;         // パッドのふだんの明るさ (Hz)

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function num(x, d) { return typeof x === 'number' && isFinite(x) ? x : d; }
  function rng(a) {          // 種つき乱数（試験で毎回同じ結果にするため）
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(k) { return rng((k | 0) * 7919 + 13)(); }

  // ───────────────────────── 楽譜 ─────────────────────────
  // midi 番号。61 = D♭4。半音でぶつかる組（F–G♭、C–D♭）は長 7 度以上に開いて置く。
  // pad: 弦、lh: 左手、gl: ガラスの音に使ってよい音名 (0 = C)、x: 旋律に出る注意音
  var CH = {
    IV:  { pad: [42, 49, 58, 65, 68],     lh: [42, 49, 58], gl: [1, 5, 8, 10] },
    V:   { pad: [44, 51, 60, 63, 70],     lh: [44, 51, 60], gl: [3, 5, 8, 10], x: [72] },
    vi:  { pad: [46, 53, 56, 61, 65],     lh: [46, 53, 61], gl: [1, 5, 8, 10] },
    iii: { pad: [41, 51, 56, 63, 72],     lh: [41, 51, 56], gl: [3, 8, 10],    x: [72] },
    I6:  { pad: [41, 56, 61, 63, 68],     lh: [41, 56, 61], gl: [1, 3, 5, 8] },
    ii:  { pad: [39, 46, 58, 61, 66],     lh: [39, 46, 58], gl: [1, 3, 5, 10] },
    Vs:  { pad: [44, 51, 61, 63, 70],     lh: [44, 51, 63], gl: [1, 3, 8, 10] },
    H:   { pad: [],                       lh: [58, 65],     gl: [3, 5, 8, 10], x: [61, 68, 70, 77] },
    // 家（send と ending だけ）。低音はずっと D♭
    I:   { pad: [37, 49, 56, 63, 65, 68], lh: [37, 49, 56], gl: [1, 3, 5, 8],  x: [73, 85, 97] },
    IVp: { pad: [37, 49, 54, 58, 61],     lh: [49, 54, 58], gl: [1, 3, 8, 10] },
    Vp:  { pad: [37, 49, 56, 63, 70],     lh: [44, 51, 56], gl: [3, 8, 10],    x: [72] }
  };
  // 小節 = { c: 和音, n: 拍数, m: [[拍, 音, 強さ, 'g' ならガラス]], l: 左手の音数, p: 弦の強さ, o: 1 = 上のオクターブをガラスで重ねる }
  var THEME = [
    { c: 'IV',  n: 6, m: [[0, 77, .60], [2.4, 75, .48], [4, 70, .42]] },
    { c: 'V',   n: 7, m: [[0, 72, .52], [4.4, 84, .26, 'g']] },
    { c: 'vi',  n: 6, m: [[4.5, 68, .34], [5.2, 70, .36]] },
    { c: 'iii', n: 6, m: [[0, 75, .46], [2.4, 72, .40], [4, 68, .36]] },
    { c: 'IV',  n: 6, m: [[1.6, 68, .36], [2.3, 70, .40], [3, 77, .52], [4.5, 80, .46]] },
    { c: 'I6',  n: 6, m: [[.4, 77, .46], [2.4, 75, .42], [4.2, 68, .34]] },
    { c: 'ii',  n: 6, m: [[1, 70, .36], [2, 73, .40], [3.2, 77, .44]] },
    { c: 'Vs',  n: 8, m: [[0, 75, .46], [2.5, 70, .36], [6.85, 68, .42], [7.42, 70, .44]] }
  ];
  var SPACE = [              // 二巡目は間を聴く
    { c: 'IV',  n: 7, l: 2, m: [[2, 77, .36], [4.5, 92, .22, 'g']] },
    { c: 'V',   n: 7, l: 1, m: [[1.5, 75, .34], [3.6, 72, .36]] },
    { c: 'vi',  n: 7, l: 2, m: [[2, 73, .36], [3.4, 77, .36]] },
    { c: 'iii', n: 7, l: 1, m: [[3, 75, .32], [5, 87, .20, 'g']] },
    { c: 'IV',  n: 7, l: 3, m: [] },
    { c: 'I6',  n: 7, l: 1, m: [[1, 75, .36], [2.6, 77, .40], [5, 80, .30]] },
    { c: 'ii',  n: 7, l: 2, m: [[2, 73, .34], [4, 89, .20, 'g']] },
    { c: 'Vs',  n: 8, l: 1, m: [[1, 70, .32], [6.85, 68, .38], [7.42, 70, .40]] }
  ];
  var OCTAVE = THEME.map(function (b) { return { c: b.c, n: b.n + .5, m: b.m, l: 2, o: 1, d: .8 }; });
  var WRITE = [
    { c: 'vi', n: 11, l: 1, p: .34, d: .66, m: [[1.8, 77, .38], [5.6, 68, .36]] },
    { c: 'IV', n: 11, l: 1, p: .34, d: .66, m: [[2.2, 70, .38], [6.2, 77, .34]] },
    { c: 'ii', n: 11, l: 1, p: .34, d: .66, m: [[1.8, 73, .38], [5.8, 77, .34]] },
    { c: 'Vs', n: 11, l: 1, p: .34, d: .66, m: [[2.2, 75, .38], [6.4, 70, .34]] }
  ];
  function sing(rest, d, o) { // 動機を最後の一音まで歌う
    return [
      { c: 'I',   n: 4,   d: d, o: o, m: [[0, 77, .60], [2.4, 75, .50]] },
      { c: 'IVp', n: 2.6, d: d, o: o, l: 2, m: [[0, 70, .46]] },
      { c: 'Vp',  n: 3.4, d: d, o: o, l: 2, m: [[0, 72, .54]] },
      { c: 'I',   n: rest, d: d, m: [[0, 73, .60], [1.6, 85, .28, 'g'], [2.7, 80, .30], [4.2, 92, .20, 'g']] }
    ];
  }
  var HOME = [{ c: 'I', n: 4.6, p: 1.1, m: [[0, 73, .56], [3.45, 68, .42], [4.02, 70, .46]] }].concat(sing(9, 1, 0));
  var ENDING = [{ c: 'I', n: 8, m: [[2.4, 75, .34], [4, 80, .30], [6.85, 68, .42], [7.42, 70, .46]] }]
    .concat(sing(12, 1.05, 1),
      [{ c: 'IVp', n: 8, l: 2, p: .8, d: .8, m: [[2, 77, .34], [4, 75, .32]] },
       { c: 'I', n: 9, l: 1, p: .8, d: .7, m: [[2, 80, .3], [7.8, 68, .4], [8.4, 70, .42]] }],
      sing(16, .72, 0));
  var SONG = { stars: THEME.concat(SPACE, OCTAVE, SPACE), write: WRITE, ending: ENDING };

  // writeWord の旋律。6 語で一息。D♭ は使わない（足りない一音は send まで取っておく）
  var WORDS = [68, 70, 77, 75, 70, 72,   68, 70, 80, 77, 70, 75,   77, 80, 82, 80, 75, 77,   75, 72, 68, 70, 75, 72];
  var UNDER = { 6: 54, 12: 51, 18: 56 };   // 息の変わり目に、そっと下に置く音

  // ───────────────────────── 場面ごとの水と船 ─────────────────────────
  // deep うねり / wash 船腹の波 / foam 泡の音 / drip 水の粒 / wind 風 / ship エンジン / lamp 灯りの唸り
  // lap 不規則な波の返し / lp 海全体の明るさ / tc 切り替わりの速さ（時定数, 秒）
  var SC = {
    sea:    { deep: .46, wash: .58, foam: .11, drip: .27, wind: .12, ship: .10, lamp: 0, lap: .45, lp: 3600, tc: 1.1 },
    deck:   { deep: .66, wash: .85, foam: .36, drip: .60, wind: .26, ship: .60, lamp: 1, lap: .60, lp: 8000, tc: .7 },
    dark:   { deep: .17, wash: .10, foam: .01, drip: .10, wind: .05, ship: .04, lamp: 0, lap: .16, lp: 1300, tc: .8 },
    stars:  { deep: .36, wash: .36, foam: .08, drip: .28, wind: .07, ship: 0,   lamp: 0, lap: .26, lp: 3000, tc: 2.2 },
    held:   { deep: .012, wash: .004, foam: 0, drip: 0,   wind: 0,   ship: 0,   lamp: 0, lap: 0,   lp: 320,  tc: .16 },
    write:  { deep: .22, wash: .09, foam: 0,   drip: .05, wind: .02, ship: 0,   lamp: 0, lap: .07, lp: 1000, tc: 1.6 },
    ending: { deep: .38, wash: .36, foam: .09, drip: .34, wind: .08, ship: .13, lamp: 0, lap: .30, lp: 3800, tc: 2.4 }
  };

  // ───────────────────────── 音の素（波形を計算して作る） ─────────────────────────
  // 部分音 1 本を足す。減衰する正弦波の漸化式なので sin を毎回呼ばない
  function ring(d, f, amp, tau, phase) {
    var w = 2 * Math.PI * f / SR, r = Math.exp(-1 / (tau * SR)), k = 2 * r * Math.cos(w), r2 = r * r;
    var y2 = amp * Math.sin(phase - w) / r, y1 = amp * Math.sin(phase), y, i;
    var n = Math.min(d.length, Math.ceil(tau * SR * Math.log(Math.max(amp, 1e-4) / 2e-5)));
    for (i = 0; i < n; i++) { d[i] += y1; y = k * y1 - r2 * y2; y2 = y1; y1 = y; }
  }
  function finish(d, attack, peak) {   // 立ち上がりと終わりを丸め、最大値をそろえる
    var a = Math.round(attack * SR), z = Math.min(d.length, Math.round(.4 * SR)), m = 0, i;
    for (i = 0; i < a; i++) d[i] *= .5 - .5 * Math.cos(Math.PI * i / a);
    for (i = 0; i < z; i++) d[d.length - 1 - i] *= i / z;
    for (i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
    for (i = 0; i < d.length; i++) d[i] *= peak / m;
    return d;
  }
  function pianoTau(m) { return 2.5 * Math.pow(2, -(m - 50) / 18); }
  function glassTau(m) { return .95 * Math.pow(2, -(m - 84) / 24); }

  var MAKE = {
    // フェルトを挟んだピアノ。弦 2 本のわずかなずれ（うなり）＋二段の減衰＋倍音の伸び＋ハンマーと鍵盤の音
    p: function (m) {
      var R = rng(m * 31 + 7), f0 = hz(m), d = new Float32Array(SR * clamp(pianoTau(m) * 3, 3.4, 6) | 0);
      var B = 4e-4 * Math.pow(2, (m - 60) / 9), tau1 = pianoTau(m), p, f, a, tau, i, lp = 0;
      for (p = 1; p < 30; p++) {
        f = p * f0 * Math.sqrt(1 + B * p * p);
        a = Math.pow(p, -.8) * Math.exp(-f / 1150) * (.35 + .65 * Math.abs(Math.sin(Math.PI * p * .13 + .5))) * (f < 120 ? .75 : 1);
        if (f > 7000 || a < 4e-4) break;
        tau = tau1 / (1 + .3 * (p - 1) + f / 6000);
        ring(d, f * .99985, a * .62, tau * .62, R() * 6.28);
        ring(d, f * 1.00018, a * .38, tau * 1.5, R() * 6.28);
      }
      for (i = 0; i < SR * .12; i++) {
        lp += .11 * (R() * 2 - 1 - lp);
        d[i] += lp * .55 * Math.exp(-i / (SR * .013)) + .05 * Math.sin(2 * Math.PI * 104 * i / SR) * Math.exp(-i / (SR * .022));
      }
      return [finish(d, .007, .8)];
    },
    // ガラス／チェレスタ
    g: function (m) { return [glass(m, glassTau(m), 3)]; },
    // 時が止まる時の鐘
    b: function (m) { return [glass(m, 2.1, 6)]; },
    // 息を吸う音: 鐘の頭を裏返したもの
    r: function (m) {
      var s = glass(m, .16, 1), n = SR * .32 | 0, d = new Float32Array(n), i;
      for (i = 0; i < n; i++) d[i] = s[n - 1 - i] * Math.min(1, (n - 1 - i) / 160) * Math.min(1, i / 3000);
      return [d];
    },
    // 桃色雑音（左右別々、継ぎ目なし）
    pink: function () {
      return [0, 1].map(function (c) {
        var R = rng(101 + c), n = SR * 9.1 | 0, x = SR * .5 | 0, s = new Float32Array(n + x), d, i, w, k;
        var a = 0, b = 0, e = 0, g = 0, h = 0;
        for (i = -9000; i < n + x; i++) {
          w = R() * 2 - 1;
          a = .99886 * a + w * .0555179; b = .99332 * b + w * .0750759; e = .969 * e + w * .153852;
          g = .8665 * g + w * .3104856; h = .55 * h + w * .5329522;
          if (i >= 0) s[i] = (a + b + e + g + h + w * .5362) * .11;
        }
        d = s.subarray(0, n);
        for (i = 0; i < x; i++) { k = i / x; d[i] = d[i] * Math.sqrt(k) + s[n + i] * Math.sqrt(1 - k); }
        return d;
      });
    },
    // 水の粒: 小さな泡が一つずつ鳴る音を数千個。これがあると雑音ではなく水に聞こえる
    drip: function () {
      var R = rng(77), n = SR * 8.3 | 0, L = new Float32Array(n), Q = new Float32Array(n), k, i, j;
      for (k = 0; k < 3000; k++) {
        var t0 = R(), den = .5 + .3 * Math.sin(6.283 * 3 * t0) + .2 * Math.sin(6.283 * 7 * t0 + 2);
        if (R() > den * den + .08) continue;
        var f = 330 * Math.exp(Math.pow(R(), 1.25) * 2.5), tau = .012 * Math.pow(1000 / f, 1.15);
        var a = Math.pow(R(), 3) * Math.pow(330 / f, .35); if (a < .012) continue;
        var pan = R(), gl = Math.sqrt(1 - pan), gr = Math.sqrt(pan);
        var len = tau * 5.5 * SR | 0, at = Math.min(60, len / 6), ph = 0, s = t0 * n | 0, v;
        for (i = 0; i < len; i++) {
          ph += 6.283185 * f * (1 + .12 * i / (tau * SR)) / SR;
          v = a * Math.sin(ph) * Math.exp(-i / (tau * SR)) * (i < at ? i / at : 1) * (1 - i / len);
          j = (s + i) % n; L[j] += v * gl; Q[j] += v * gr;
        }
      }
      return [L, Q];
    },
    // 灯りのスイッチ: 接点が 2 度当たる小さな音と、箱の響き
    relay: function () {
      var R = rng(5), d = new Float32Array(SR * .12 | 0), i, h, t;
      for (h = 0; h < 2; h++) for (i = 0; i < SR * .1; i++) {
        t = i / SR;
        d[i + h * 290] += (h ? .55 : 1) * (Math.sin(14451 * t) * Math.exp(-t / .0018) + .7 * (R() * 2 - 1) * Math.exp(-t / .0011) +
          .5 * Math.sin((h ? 2136 : 1885) * t) * Math.exp(-t / .010)) * Math.min(1, i / 6);
      }
      return [finish(d, .0002, .8)];
    }
  };
  function glass(m, tau, sec) {
    var d = new Float32Array(SR * sec | 0), f = hz(m);
    [[1, .7, 1], [1.0011, .35, .8], [2.002, .16, .55], [3.01, .06, .35], [2.76, .06, .07], [5.4, .04, .04]].forEach(function (q, i) {
      if (f * q[0] < 12000) ring(d, f * q[0], q[1], tau * q[2], i);
    });
    return finish(d, .003, .8);
  }

  var raw = {}, bufs = {};   // 計算済みの波形 / AudioBuffer（どの文脈でも使い回す）
  function key(kind, m) { return m === undefined ? kind : kind + m; }
  function calc(kind, m) { var k = key(kind, m); if (!raw[k] && !bufs[k]) raw[k] = MAKE[kind](m); }
  function buffer(ctx, kind, m) {
    var k = key(kind, m), b = bufs[k], c;
    if (b) return b;
    calc(kind, m);
    b = ctx.createBuffer(raw[k].length, raw[k][0].length, SR);
    for (c = 0; c < raw[k].length; c++) b.getChannelData(c).set(raw[k][c]);
    delete raw[k];
    return (bufs[k] = b);
  }
  // 近い音は同じ波形を少しだけ速さを変えて使う（メモリの節約）
  function base(kind, m) { return kind === 'p' ? m - (m % 2) : m - (m % 3); }

  // 残響: 初期反射＋高い音から先に消える 4.6 秒の尾
  function impulse(ctx) {
    var sr = ctx.sampleRate, n = sr * 4.8 | 0, b = ctx.createBuffer(2, n, sr), c, i, t;
    for (c = 0; c < 2; c++) {
      var R = rng(900 + c), d = b.getChannelData(c), y = 0, y2 = 0, lo = 0, e = 0, k = 0, env = 0, dec = 1;
      for (i = 0; i < n; i++) {
        t = i / sr - .022;
        if (t < 0) continue;
        if (!(i & 63)) { k = 1 - Math.exp(-2 * Math.PI * (700 + 5200 * Math.exp(-t / .9)) / sr); env = Math.exp(-6.9 * t / 4.6) * (1 - Math.exp(-t / .045)); dec = Math.pow(Math.exp(-6.9 * (t + 64 / sr) / 4.6) * (1 - Math.exp(-(t + 64 / sr) / .045)) / (env || 1e-9), 1 / 64); }
        env *= dec;
        y += k * ((R() + R() + R()) * 2 - 3 - y); y2 += k * (y - y2);
        lo += .022 * (y2 - lo);
        d[i] = (y2 - lo) * env * Math.min(1, (n - i) / (sr * .5));
      }
      for (i = 0; i < 8; i++) {
        k = Math.round(sr * (.011 + .0105 * i + .006 * R()));
        for (t = 0; t < 24; t++) d[k + t] += (i % 2 ? -1 : 1) * .5 * Math.pow(.8, i) * Math.sin(Math.PI * t / 24);
      }
      for (i = 0; i < n; i++) e += d[i] * d[i];
      for (i = 0, e = 1 / Math.sqrt(e); i < n; i++) d[i] *= e;
    }
    return b;
  }

  // ───────────────────────── 本体（生演奏も書き出しも同じ） ─────────────────────────
  function Engine(ctx, offline) {
    this.ctx = ctx;
    this.vt = offline ? 0 : null;           // 書き出し時の仮の時刻
    this.R = rng(offline ? 20250131 : (Date.now() & 0xffffff));
    this.log = offline ? [] : null;
    this.voices = []; this.pads = {}; this.harm = [{ t: 0, c: 'IV' }];
    this.queue = []; this.mode = null; this.idx = 0; this.next = 0; this.lapNext = 1.5;
    this.sc = null; this.open = 'stars'; this.lastName = 0; this.lastType = 0;
    this.build();
  }
  var P = Engine.prototype;

  P.now = function () { return this.vt !== null ? this.vt : this.ctx.currentTime + .015; };
  P.gain = function (v, to) { var g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  P.filter = function (type, f, q, to) {
    var b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b;
  };
  P.panner = function (p, to) {
    var n = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.ctx.createGain();
    if (n.pan) n.pan.value = clamp(p, -1, 1);
    n.connect(to); return n;
  };
  P.wave = function (amps, phase) {
    var n = amps.length + 1, re = new Float32Array(n), im = new Float32Array(n), i;
    for (i = 1; i < n; i++) { re[i] = amps[i - 1] * Math.sin(phase || 0); im[i] = amps[i - 1] * Math.cos(phase || 0); }
    return this.ctx.createPeriodicWave(re, im);
  };
  P.osc = function (wave, f, cents, to) {
    var o = this.ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = f; o.detune.value = cents; if (to) o.connect(to); return o;
  };
  P.loop = function (kind, to, rate) {
    var s = this.ctx.createBufferSource(); s.buffer = buffer(this.ctx, kind); s.loop = true; s.playbackRate.value = rate || 1; s.connect(to); return s;
  };

  P.build = function () {
    var c = this.ctx, self = this, i, x;
    // 出口: 低域の掃除 → ゆるい圧縮 → 止め → 角の丸い天井 → 消音つまみ
    this.out = this.gain(1, c.destination);
    var clip = c.createWaveShaper(), cv = new Float32Array(2049);
    for (i = 0; i < 2049; i++) { x = i / 1024 - 1; cv[i] = Math.abs(x) < .7 ? x : (x < 0 ? -1 : 1) * (.7 + .24 * Math.tanh((Math.abs(x) - .7) / .24)); }
    clip.curve = cv; clip.connect(this.out);
    var lim = c.createDynamicsCompressor(), trim = this.gain(.80, lim), comp = c.createDynamicsCompressor();
    lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 18; lim.attack.value = .002; lim.release.value = .14;
    comp.threshold.value = -20; comp.knee.value = 16; comp.ratio.value = 2.2; comp.attack.value = .03; comp.release.value = .5;
    lim.connect(clip); comp.connect(trim);
    var mix = this.filter('highpass', 34, .6, this.gain(.40, comp));

    var rev = c.createConvolver(); rev.normalize = false; rev.connect(this.wet = this.gain(1, mix));
    if (this.log) rev.buffer = impulse(c); else setTimeout(function () { rev.buffer = impulse(c); }, 80);   // 押した瞬間を重くしない
    function bus(level, send) { var b = self.gain(level, mix); b.connect(self.gain(send, rev)); return b; }
    this.piano = bus(1.75, .36); this.glass = bus(1, .62); this.fx = bus(2.1, .4); this.strings = bus(.76, .24); this.near = bus(1.7, .10);

    // 弦: 中央の 1 本に、わずかにずらした 1 本を左右逆の位相で足す。ヘッドホンでは広がり、
    // スマホの 1 つのスピーカーでは打ち消し合って濁らない。明るさはゆっくり呼吸する
    this.padWave = this.wave([1, .62, .46, .34, .22, .17, .11, .08, .06, .045, .03, .02]);
    this.padL = this.filter('lowpass', PAD_LP, .3, this.strings);
    this.padR = this.filter('lowpass', PAD_LP, .3, this.panner(-1, this.strings)); this.padR.connect(this.gain(-1, this.panner(1, this.strings)));
    [[this.padL.detune, 9.7, 420], [this.padR.detune, 12.1, 420], [this.strings.gain, 10.9, .10]].forEach(function (q) {
      self.lfo(q[1], self.R() * 6.28).connect(self.gain(q[2])).connect(q[0]);
    });

    // 海
    this.sea = this.gain(.5, mix);
    this.seaLP = this.filter('lowpass', 1200, .2, this.sea);
    this.lv = {};
    ['deep', 'wash', 'foam', 'drip', 'wind', 'ship', 'lamp', 'lap'].forEach(function (k) { self.lv[k] = self.gain(0, k === 'ship' || k === 'lamp' ? self.sea : self.seaLP); });
    //           元の音  速さ   帯域                          うねりの周期(秒)  位相  底    振れ  明るさの動き
    this.swell('deep', 'pink', .43, [['lowpass', 260, .3]],                         12.7, 8.9, 0,    .45, 2.2, 500);
    this.swell('wash', 'pink', .87, [['bandpass', 620, .45]],                       7.6, 11.3, 1.1,  .16, 1.5, 900);
    this.swell('foam', 'pink', 1.09, [['highpass', 2300, .4], ['lowpass', 6500, .3]], 7.6, 11.3, .3, .22, 1.3, 300);
    this.swell('drip', 'drip', .94, [['highpass', 300, .3]],                        9.3, 13,   2.4,  .35, .9, 0);
    this.swell('wind', 'pink', .71, [['bandpass', 430, 1.1]],                       11.9, 16.7, 4,   .10, 1.2, 700);
    // 船: D♭1 とその倍音。わずかにずらした 2 本でゆっくり揺れる
    var sw = this.wave([.35, 1, .4, .55, .16, .24, .05, .12, 0, .05]), sf = this.filter('lowpass', 360, .3, this.lv.ship), sg = this.gain(.10, sf);
    this.osc(sw, hz(25), 0, sg).start(0); this.osc(sw, hz(25), 9, sg).start(0);
    this.lfo(5.7, 0).connect(this.gain(.025)).connect(sg.gain);
    // 灯りの唸り
    this.osc(this.humWave = this.wave([.4, 1, .3, .5, .1, .25, 0, .12]), hz(46), 0, this.filter('lowpass', 900, .3, this.gain(.012, this.lv.lamp))).start(0);
  };
  P.lfo = function (period, phase) { var o = this.osc(this.wave([1], phase), 1 / period, 0); o.start(0); return o; };
  // うねり: 周期の違う 2 つの波を足し、山だけが立つ形に曲げて、音量と明るさを同時に動かす
  P.swell = function (name, kind, rate, fl, p1, p2, ph, floor, depth, cents) {
    var g = this.gain(floor, this.lv[name]), node = g, i, f, first;
    for (i = fl.length - 1; i >= 0; i--) { f = this.filter(fl[i][0], fl[i][1], fl[i][2], node); node = f; first = f; }
    this.loop(kind, node, rate).start(0, this.R() * 6);
    var sh = this.ctx.createWaveShaper(), cv = new Float32Array(257), sum = this.gain(.5, sh);
    for (i = 0; i < 257; i++) cv[i] = Math.pow(i / 256, 2.3);
    sh.curve = cv;
    this.lfo(p1, ph).connect(sum); this.lfo(p2, ph * 1.7 + 1).connect(sum);
    sh.connect(this.gain(depth)).connect(g.gain);
    if (cents) sh.connect(this.gain(cents)).connect(first.detune);
  };

  // ── 音を一つ鳴らす ──
  // kind: p ピアノ / g ガラス / b 鐘 / r 吸う音。cut を渡すとその秒数で短く切る
  P.note = function (kind, m, t, vel, pan, cut) {
    var c = this.ctx, b = kind === 'r' ? m : base(kind, m), s = c.createBufferSource(), g = c.createGain(), v, i, n = 0, dur;
    s.buffer = buffer(c, kind, b);
    s.playbackRate.value = Math.pow(2, (m - b) / 12 + (this.R() - .5) * .003);
    dur = s.buffer.duration / s.playbackRate.value;
    var lv = kind === 'p' ? .42 * Math.pow(vel, 1.35) * (m < 40 ? .85 : 1) : .30 * vel;
    g.gain.setValueAtTime(lv, t);
    var pn = this.panner(pan === undefined ? clamp((m - 69) / 60, -.4, .4) : pan, kind === 'p' ? this.piano : this.glass);
    g.connect(pn);
    if (kind === 'p') {      // 弱い音ほど暗い
      var f = this.filter('lowpass', Math.max(480 + 5200 * Math.pow(vel, 1.7), hz(m) * 1.5), .2, g);
      s.connect(f);
    } else s.connect(g);
    s.start(t); s.stop(t + dur);
    v = { k: kind, m: m, t: t, e: t + dur, g: g, s: s, a: lv, tau: kind === 'p' ? pianoTau(m) * .8 : kind === 'b' ? 2.1 : kind === 'r' ? .2 : glassTau(m), d: [] };
    s.onended = function () { s.disconnect(); g.disconnect(); pn.disconnect(); if (f) f.disconnect(); };
    if (cut) this.damp(v, t + .03, cut);
    // 鳴りすぎたら古い音から静かに引く
    this.voices = this.voices.filter(function (o) { return o.e > t; });
    for (i = this.voices.length - 1; i >= 0; i--) if ((this.voices[i].k === 'p') === (kind === 'p') && ++n >= (kind === 'p' ? 16 : 22)) this.damp(this.voices[i], t, .12);
    this.voices.push(v);
    // すでに決まっている次の和音とぶつかるなら、そこで止める
    for (i = 0; i < this.harm.length; i++) if (this.harm[i].t > t && this.clash(m, this.harm[i].c)) { this.damp(v, this.harm[i].t, .09); break; }
    if (this.log) this.log.push(v);
    return v;
  };
  P.damp = function (v, t, tc) {
    if (t + tc * 7 >= v.e) return;
    v.g.gain.setTargetAtTime(0, Math.max(t, v.t), tc);
    v.e = Math.max(t, v.t) + tc * 7; v.d.push([Math.max(t, v.t), tc]);
    v.s.stop(v.e);
  };
  P.kill = function (v) { v.e = v.t; try { v.g.disconnect(); v.s.stop(v.t); } catch (e) { /* もう止まっている */ } };

  // ── 和声 ──
  P.chord = function (t) { var c = 'IV', i; for (i = 0; i < this.harm.length; i++) if (this.harm[i].t <= t + .03) c = this.harm[i].c; return c; };
  P.clash = function (m, name) {
    return CH[name].pad.concat(CH[name].x || []).some(function (q) { var d = Math.abs(q - m); return d === 1 || d === 13; });
  };
  P.harmony = function (name, t) {   // 和音を替える。ぶつかる余韻だけペダルを踏み替えるように切る
    var self = this;
    this.harm = this.harm.filter(function (h, i, a) { return h.t < t && (i === a.length - 1 || a[i + 1].t > t - 8); });
    this.harm.push({ t: t, c: name });
    this.voices.forEach(function (v) { if (v.e > t && self.clash(v.m, name)) { if (v.t < t) self.damp(v, t, .09); else self.kill(v); } });
  };
  // 弦。前の和音と同じ音はそのまま持続させ、変わる音だけを入れ替える
  P.setPad = function (notes, t, attack, level) {
    var self = this, near = function (m) { return notes.some(function (q) { var d = Math.abs(q - m); return d === 1 || d === 13; }); };
    Object.keys(this.pads).forEach(function (k) {
      if (notes.indexOf(+k) < 0) { self.padOff(self.pads[k], t, near(+k) ? .1 : .9); delete self.pads[k]; }
    });
    notes.forEach(function (m, i) {
      var v = self.pads[m], lv = level * .058 * (m < 40 ? .7 : m < 47 ? .95 : m < 56 ? .9 : m > 71 ? .6 : .9);
      if (!v) {
        v = self.pads[m] = { m: m, t: t, g: [], o: [], k: 'pad', a: lv, tau: 1e3, d: [], e: 1e9 };
        [self.padL, self.padR].forEach(function (f, s) {
          var g = self.gain(0, f), o = self.osc(self.padWave, hz(m), s ? (self.R() < .5 ? -1 : 1) * (4 + self.R() * 4) : 0, g);
          o.start(t); v.g.push(g); v.o.push(o);
        });
        if (self.log) self.log.push(v);
        attack = attack || 2;
      }
      v.g.forEach(function (g, s) { g.gain.setTargetAtTime(lv * (s ? .5 : 1.15), t + i * .05, (attack || 2) / 2.6); });
    });
  };
  P.padOff = function (v, t, tc) {
    v.g.forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tc); });
    if (v.t > t) v.g.forEach(function (g) { g.disconnect(); });
    v.e = t + tc * 8; v.d.push([t, tc]);
    v.o.forEach(function (o, i) { o.stop(Math.max(v.e, v.t + .01)); o.onended = function () { o.disconnect(); v.g[i].disconnect(); }; });
  };

  // ── 演奏の進行 ──
  P.bar = function (b, t) {
    var self = this, B = BEAT * (.96 + this.R() * .09), c = CH[b.c], dyn = (b.d || 1) * (.94 + this.R() * .12), i;
    var L = b.l === undefined ? 3 : b.l;
    this.harmony(b.c, t);
    this.setPad(b.top ? c.pad.concat(b.top) : c.pad, t, b.a || 2.4, b.p || 1);
    for (i = 0; i < L && i < c.lh.length; i++) this.note('p', c.lh[i], t + B * [0, 1.05, 2.2][i] + this.R() * .03, [.46, .31, .29][i] * dyn);
    b.m.forEach(function (q) {
      var at = t + q[0] * B + (q[0] ? (self.R() - .4) * .05 : .012);
      self.note(q[3] || 'p', q[1], at, q[2] * dyn);
      if (b.o && !q[3]) self.note('g', q[1] + 12, at + .02, q[2] * .34);
    });
    return b.n * B;
  };
  P.tick = function () {
    var t = this.now(), h = t + .5, b, g, s, f, p, r, k;
    while ((this.queue.length || SONG[this.mode]) && this.next < h) {
      if (this.next < t) this.next = t + .02;
      if (!this.queue.length) this.queue = [];   // send() の歌が終わった印
      b = this.queue.length ? this.queue.shift() : SONG[this.mode][this.idx++ % SONG[this.mode].length];
      this.next += this.bar(b, this.next);
    }
    while (this.lapNext < h) {   // 船腹や波どうしが当たる、不規則な水の返し
      p = Math.max(this.lapNext, t); r = .7 + this.R() * .9; k = this.R();
      g = this.gain(0, this.panner(this.R() * 1.6 - .8, this.lv.lap)); f = this.filter('bandpass', 420 + 900 * k, .5, g);
      s = this.loop(this.R() < .5 ? 'pink' : 'drip', f, .75 + k * .5);
      this.curve(g.gain, p, r, .25 + .2 * k, .5 + this.R() * .7);
      this.play(s, p, r, [f, g]);
      this.lapNext += 1.6 + this.R() * 4.2;
    }
  };
  P.quiet = function (t, tc) {   // 音楽を止める（これから鳴る予定の音も取り消す）
    var self = this;
    this.queue = []; this.mode = null;
    this.voices.forEach(function (v) { if (v.t > t) self.kill(v); else if (v.e > t) self.damp(v, t, tc); });
    this.voices = this.voices.filter(function (v) { return v.t <= t; });
    this.harm = this.harm.filter(function (h) { return h.t <= t; });
    this.setPadOff(t, tc);
  };
  P.setPadOff = function (t, tc) { for (var k in this.pads) this.padOff(this.pads[k], t, tc); this.pads = {}; };
  P.play = function (s, t, dur, nodes) {
    s.start(t, this.R() * 6); s.stop(t + dur + .05);
    s.onended = function () { s.disconnect(); nodes.forEach(function (n) { n.disconnect(); }); };
  };
  // 山なりの音量。pk は山の位置 (0..1)
  P.curve = function (param, t, dur, pk, level) {
    var n = 65, a = new Float32Array(n), i, x;
    for (i = 0; i < n; i++) { x = i / (n - 1); x = x < pk ? x / pk : (1 - x) / (1 - pk); a[i] = level * (.5 - .5 * Math.cos(Math.PI * x)) * (i / (n - 1) < pk ? 1 : x); }
    a[0] = a[n - 1] = 0;
    param.setValueAtTime(0, t); param.setValueCurveAtTime(a, t + .001, dur);
  };
  // 空気の音。f0→f1 へ帯域が動く
  P.air = function (t, dur, f0, f1, q, level, pk, p0, p1) {
    var pn = this.panner(p0 || 0, this.fx), g = this.gain(0, pn), f = this.filter('bandpass', f0, q, g), s = this.loop('pink', f, 1 + this.R() * .2);
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (pn.pan && p1 !== undefined) { pn.pan.setValueAtTime(clamp(p0, -1, 1), t); pn.pan.linearRampToValueAtTime(clamp(p1, -1, 1), t + dur); }
    this.curve(g.gain, t, dur, pk, level);
    this.play(s, t, dur, [f, g, pn]);
  };
  // 今の和音に合うガラスの音を、低い方から並べて返す
  P.stars = function (t, lo, hi) {
    var gl = CH[this.chord(t)].gl, a = [], m;
    for (m = lo; m <= hi; m++) if (gl.indexOf(m % 12) >= 0) a.push(m);
    return a;
  };
  // 止まった時間の和音。一音ずつ別々にまたたく
  P.shimmer = function (on, t, tc) {
    var self = this, H = this.held;
    if (!on) {
      if (!H) return;
      H.g.gain.setTargetAtTime(0, t, tc); this.held = null;
      H.o.forEach(function (o, i) { o.stop(t + tc * 8); if (!i) o.onended = function () { H.g.disconnect(); }; });
      H.v.forEach(function (v) { v.e = t + tc * 8; v.d.push([t, tc]); });
      return;
    }
    if (H) return;
    H = this.held = { g: this.gain(0, this.near), o: [], v: [] };
    H.g.gain.setTargetAtTime(1, t, .5);
    var w = this.wave([1, .14, .05, .02]);
    [[61, .076, -.2, 7.1], [68, .088, .25, 5.3], [70, .058, -.6, 8.9], [77, .070, .4, 6.1], [89, .020, -.1, 3.7]].forEach(function (q) {
      var g = self.gain(q[1] * .15, self.panner(q[2], H.g)), l;
      H.o.push(self.osc(w, hz(q[0]), -.8, g), self.osc(w, hz(q[0]), .9, g), l = self.osc(self.wave([1], self.R() * 6), 1 / q[3], 0));
      l.connect(self.gain(q[1] * .085)).connect(g.gain);
      var v = { k: 'shim', m: q[0], t: t, e: 1e9, a: q[1], tau: 1e3, d: [] };
      H.v.push(v); if (self.log) self.log.push(v);
    });
    H.o.forEach(function (o) { o.start(t); });
  };

  // ───────────────────────── API の中身 ─────────────────────────
  P.scene = function (name, tc) {
    var s = SC[name], t = this.now(), k, home = this.queue.home;
    if (!s || name === this.sc) return;
    tc = tc || s.tc;
    for (k in this.lv) this.lv[k].gain.setTargetAtTime(s[k], t, tc);
    this.seaLP.frequency.setTargetAtTime(s.lp, t, tc);
    this.sc = name;
    if (name !== 'held' && name !== 'write') this.open = name;
    if (name !== 'held') this.shimmer(false, t, name === 'write' ? 1.1 : .5);
    if (name === 'stars' || name === 'ending') {
      // send() の解決を歌っている途中なら、歌い終えてから続ける
      if (home && this.next > t) { this.mode = name; this.idx = 0; return; }
      if (this.mode !== name) { this.quiet(t, .7); this.mode = name; if (name === 'ending') this.idx = 0; this.next = t + 1.2; }
    } else if (name === 'write') {
      this.quiet(t, .8); this.mode = 'write'; this.idx = 0; this.next = t + .9;
    } else {
      this.quiet(t, name === 'held' ? .13 : .7);
      if (name === 'held') {      // それまでの余韻も一度引く。鐘の響きが乗る頃に戻す
        this.wet.gain.setTargetAtTime(.06, t, .06); this.wet.gain.setTargetAtTime(1, t + .8, .6);
        this.harmony('H', t); this.shimmer(true, t + .1);
      }
    }
  };
  P.lampOff = function (i, pan) {
    i = clamp(num(i, 0), 0, 9); pan = num(pan, 0);
    var t = this.now(), far = Math.pow(.80, i), c = this.ctx, s = c.createBufferSource();
    var pn = this.panner(pan, this.near), f = this.filter('lowpass', 7500 * Math.pow(.82, i), .3, pn), g = this.gain(.24 * far, f);
    s.buffer = buffer(c, 'relay'); s.playbackRate.value = 1 - .03 * i + this.R() * .05; s.connect(g); s.start(t);
    var hg = this.gain(0, pn), hf = this.filter('lowpass', 1500, .3, hg), o = this.osc(this.humWave, hz(46), 0, hf);
    hg.gain.setTargetAtTime(.085 * far, t, .008); hg.gain.setTargetAtTime(0, t + .05, .17);
    hf.frequency.setTargetAtTime(260, t + .03, .2); o.frequency.setTargetAtTime(hz(45), t + .05, .35);
    o.start(t); o.stop(t + 1.5);
    o.onended = function () { [s, g, f, pn, hg, hf, o].forEach(function (n) { n.disconnect(); }); };
    this.lv.lamp.gain.setTargetAtTime(SC.deck.lamp * Math.max(0, 1 - (i + 1) / 7), t, .05);   // 残りの灯りの唸りも一つ分減る
  };
  P.starsRise = function (sec) {
    var T = clamp(num(sec, 5), 2, 15), t = this.now(), i, x, a, self = this;
    this.scene('stars', T / 2.6);
    this.quiet(t, .3);
    this.harmony('H', t);
    this.mode = 'stars'; this.idx = 1; this.next = t + .62 * T;
    // 土台の無い 5 度から始まり、開き、62% の所で G♭ が下に入る
    [this.padL, this.padR].forEach(function (f) {
      f.frequency.setTargetAtTime(380, t, .04); f.frequency.setTargetAtTime(3300, t + .2 * T, .26 * T); f.frequency.setTargetAtTime(PAD_LP, t + 1.05 * T, 2.6);
    });
    this.setPad([58, 65], t, .5 * T, .5);
    this.setPad([58, 61, 65, 68], t + .27 * T, .4 * T, .8);
    this.queue = [{ c: 'IV', n: 6.3, a: .3 * T, p: 1.25, top: [77], m: THEME[0].m }];
    this.note('p', 68, t + .37 * T, .36); this.note('p', 70, t + .495 * T, .44);
    this.air(t, 1.2 * T, 1500, 5200, .5, .055, .6, -.3, .3);
    a = [77, 80, 82, 85, 89, 92, 94, 97, 101];
    for (i = 0; i < 17; i++) {
      x = Math.pow((i + .6) / 17, .62);
      this.note('g', a[clamp(Math.floor(x * 7 + self.R() * 3 - .8), 0, 8)], t + T * (.16 + .86 * x) + this.R() * .08, .10 + .13 * x, this.R() * 1.7 - .85);
    }
  };
  P.name = function (k) {
    k = Math.abs(num(k, 0)) | 0;
    var t = this.now(), a = this.stars(t, 77, 99), n = a.length, step = (k * .37) % (2 * (n - 3));
    var i = clamp(Math.floor(step < n - 3 ? step : 2 * (n - 3) - step) + Math.floor(hash(k) * 4), 0, n - 1);
    var crowd = clamp((t - this.lastName) / .22, .45, 1);    // 続けて灯る時は一つずつを小さく
    this.lastName = t;
    this.note('g', a[i], t + this.R() * .03, (.20 + .10 * hash(k + 99)) * crowd, hash(k + 5) * 1.6 - .8);
  };
  P.meteor = function (pan, size) {
    pan = num(pan, 0); size = clamp(num(size, .5), 0, 1);
    var t = this.now(), d = .8 + .6 * size, a = this.stars(t, 80, 101).reverse(), n = 4 + Math.round(2 * size), i;
    this.air(t, d, 5400, 1100, 1.1, .19 + .16 * size, .26, pan - .12, pan + .12);
    this.air(t, d * 1.1, 1500, 620, .6, .05 + .08 * size, .34, pan, pan);
    for (i = 0; i < n; i++) this.note('g', a[Math.min(a.length - 1, i + (this.R() < .3 ? 1 : 0))], t + .1 + d * .8 * i / n + this.R() * .03, (.13 + .05 * size) * (1 - .55 * i / n), clamp(pan + (this.R() - .5) * .5, -1, 1));
  };
  P.catchStar = function (pan) {
    pan = num(pan, 0);
    var t = this.now(), b = t + .31;        // 息を吸って、鐘は 0.31 秒後
    this.scene('held');
    this.note('r', 77, t, .50, pan); this.note('r', 80, t, .32, pan);
    this.air(t, .34, 700, 3600, .7, .16, .88, pan, pan * .6);
    this.note('b', 89, b, .55, pan * .5); this.note('b', 80, b + .012, .34, pan * .5 - .15); this.note('p', 77, b, .46, pan * .4);
    this.note('g', 101, b + .02, .12, pan * .5 + .2);
  };
  P.writeWord = function (k) {
    k = Math.abs(num(k, 0)) | 0;
    var t = this.now(), i = k % 24, m = WORDS[i], v = .35 + .05 * Math.sin(i * 1.05);
    if (this.clash(m, this.chord(t))) m -= 2;
    var pan = ((i % 6) - 2.5) * .11;
    this.note('p', m, t, v, pan); this.note('g', m + 12, t + .012, .20, pan);
    if (UNDER[i] && !this.clash(UNDER[i], this.chord(t))) this.note('p', UNDER[i], t + .03, .30, -.1);
  };
  P.typed = function (k) {
    k = Math.abs(num(k, 0)) | 0;
    var t = this.now(), a = this.stars(t, 87, 100);
    if (t - this.lastType < .045) return;
    this.lastType = t;
    this.note('g', a[Math.floor(hash(k * 3 + 1) * a.length)], t, .07 + .045 * hash(k), hash(k + 7) * .8 - .4, .10);
  };
  P.gather = function () {
    var t = this.now(), self = this;
    this.quiet(t, .35); this.shimmer(false, t, .4);
    this.harmony('Vs', t);
    this.setPad(CH.Vs.pad, t, 1.1, 1.05);
    this.note('p', 72, t + .02, .40);       // 宙に浮いたままの C
    [[0, 68], [.26, 70], [.49, 75], [.69, 80], [.85, 82], [.98, 87], [1.09, 92], [1.17, 96]].forEach(function (q, i) {
      self.note('g', q[1], t + q[0], .20 + .022 * i, (i % 2 ? .5 : -.5) * (1 - i / 8));
    });
    this.air(t, 1.3, 500, 3000, .6, .16, .86, 0, 0);
    this.next = t + 60;                     // send() を待つ
  };
  P.send = function (pan) {
    pan = num(pan, 0);
    var t = this.now(), self = this;
    this.quiet(t, .5); this.shimmer(false, t, .4);
    this.queue = HOME.slice(); this.queue.home = true;
    this.mode = SONG[this.sc] && this.sc !== 'write' ? this.sc : SONG[this.open] ? this.open : 'stars';
    this.idx = 0; this.next = t + .02;
    this.lv.deep.gain.setTargetAtTime(.34, t, 1); this.lv.wash.gain.setTargetAtTime(.2, t, 1); this.seaLP.frequency.setTargetAtTime(2200, t, 1);
    this.air(t, 2.4, 2600, 700, .6, .20, .10, pan, pan * .2);
    [[.02, 85], [.16, 89], [.36, 92], [.62, 87], [.95, 97], [1.4, 92], [2, 101]].forEach(function (q, i) {   // 遠ざかる光
      self.note('g', q[1], t + q[0], .30 * Math.pow(.76, i), pan * (1 - i / 7));
    });
  };
  P.release = function () {
    var t = this.now();
    if (this.sc === 'held' || this.sc === 'write') this.scene(this.open, .75);
    this.air(t, 2.6, 900, 380, .45, .20, .3, -.2, .2);
  };
  P.arrive = function (pan) {
    pan = num(pan, 0);
    var t = this.now(), z = t + 2.35, c = CH[this.chord(z)], self = this;
    if (this.next < z + 2.2) this.next = z + 2.2;    // 届くまで和音を替えずに待つ
    this.air(t, 2.9, 420, 1500, .5, .17, .80, pan, 0); this.air(t + .3, 2.5, 1400, 4200, .6, .11, .80, pan, 0);
    this.note('g', 80, t + .85, .24, pan * .7); this.note('g', 82, t + 1.45, .29, pan * .4);   // ソ ラ …
    this.note('b', 89, z, .46, 0); this.note('p', 77, z, .54, 0);                              // … ミ
    c.lh.slice(0, 2).forEach(function (m, i) { self.note('p', m, z + .02 + i * .07, .40); });
    [[.5, 92], [.95, 85], [1.5, 89]].forEach(function (q) { if (c.gl.indexOf(q[1] % 12) >= 0) self.note('g', q[1], z + q[0], .13, self.R() - .5); });
  };

  // ───────────────────────── 外から呼ぶ所 ─────────────────────────
  var E = null, ctx = null, muted = false, want = null, sleep = 0, warmed = false;
  var SHOTS = ['lampOff', 'starsRise', 'name', 'meteor', 'catchStar', 'writeWord', 'typed', 'gather', 'send', 'release', 'arrive'];

  function fail(e) { API.lastError = e; }     // 音の失敗で画面を止めない。調べる時だけ見る
  function hidden() { return !!(root.document && root.document.hidden); }
  function level() { if (E) E.out.gain.setTargetAtTime(muted || hidden() ? 0 : 1, ctx.currentTime, .1); }   // 約 0.4 秒
  function wake() {
    if (!ctx || hidden() || ctx.state === 'running' || ctx.state === 'closed') return;
    try { var p = ctx.resume(); if (p && p.catch) p.catch(function () { /* 次の操作でまた試す */ }); } catch (e) { /* 同上 */ }
  }
  function onVisible() {
    clearTimeout(sleep); level();
    if (hidden()) sleep = setTimeout(function () { if (hidden() && ctx.state === 'running') { try { ctx.suspend().catch(function () {}); } catch (e) { /* 無くてもよい */ } } }, 450);
    else wake();
  }
  // 画面が動いている間に引っかからないよう、波形は空いた時間に一つずつ計算しておく
  function warm() {
    if (warmed || !root.setTimeout) return;
    warmed = true;
    var jobs = [['pink'], ['drip'], ['relay'], ['r', 77], ['r', 80], ['b', 87], ['b', 78]], m;
    for (m = 36; m <= 82; m += 2) jobs.push(['p', m]);
    for (m = 66; m <= 99; m += 3) jobs.push(['g', m]);
    (function next() {
      var j = jobs.shift();
      if (!j) return;
      try { calc(j[0], j[1]); } catch (e) { return; }
      setTimeout(next, 50);
    })();
  }

  var API = {
    start: function () {
      try {
        if (!AC) return;
        if (!ctx) {
          ctx = new AC({ latencyHint: 'balanced' });
          var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);   // iOS の鍵を開ける
          wake();
          E = new Engine(ctx, false);
          E.out.gain.value = 0; level();
          if (want) E.scene(want);
          setInterval(function () { if (ctx.state === 'running') { try { E.tick(); } catch (e) { fail(e); } } }, 160);
          if (root.document) {
            document.addEventListener('visibilitychange', onVisible);
            ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (n) { root.addEventListener(n, wake, { passive: true }); });
          }
          ctx.onstatechange = function () { if (ctx.state === 'interrupted') setTimeout(wake, 300); else if (ctx.state === 'running' && E && want) E.scene(want); };
        } else wake();
      } catch (e) { E = null; fail(e); }
    },
    muted: function (b) { muted = !!b; try { level(); } catch (e) { fail(e); } },
    isMuted: function () { return muted; },
    scene: function (name) { if (!SC[name]) return; want = name; if (E) try { E.scene(name); } catch (e) { fail(e); } },
    // 試験用。script = [[秒, 関数名, 引数…], …]。返る AudioBuffer の .notes に、鳴らした音の一覧が付く
    render: function (sec, script) {
      return new Promise(function (ok, ng) {
        var c = new OAC(2, Math.ceil(sec * 44100), 44100), e = new Engine(c, true), q = (script || []).slice().sort(function (a, b) { return a[0] - b[0]; }), t, s, p;
        for (t = 0; t < sec; t += .15) {
          while (q.length && q[0][0] <= t) { s = q.shift(); e.vt = s[0]; if (typeof s[1] === 'function') s[1](e); else e[s[1]].apply(e, s.slice(2)); }
          e.vt = t; e.tick();
        }
        c.oncomplete = function (ev) { ev.renderedBuffer.notes = e.log.map(function (v) { return { k: v.k, m: v.m, t: v.t, e: v.e, a: v.a, tau: v.tau, d: v.d }; }); ok(ev.renderedBuffer); };
        p = c.startRendering(); if (p && p.catch) p.catch(ng);
      });
    }
  };
  SHOTS.forEach(function (n) {
    API[n] = function () {
      // 音が止まっている間（裏に回った時など）は鳴らさず、行き先の場面だけ覚えておく
      if (!E || hidden() || (ctx.state !== 'running' && ctx.currentTime > .5)) { want = { starsRise: 'stars', catchStar: 'held', release: 'stars' }[n] || want; return; }
      try { E[n].apply(E, arguments); want = E.sc || want; } catch (e) { fail(e); }
    };
  });
  root.SGSound = API;
  if (root.document && AC) setTimeout(warm, 60);
})(typeof window !== 'undefined' ? window : this);
