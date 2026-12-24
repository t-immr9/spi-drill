/* 一般常識のテスト: node tests/check-joushiki.js
   問題の書き方(4択・正解が1つ・理由・出典・確認の記録・保留・期限)、計算問題の計算し直し、選択肢のまぜ方、
   1回10問の組み方(前にまちがえた問題は5問まで先に)、出してはいけない問題が出ないこと、記録が非言語・言語と分かれていること、
   「一般常識」を開いたときだけ読みこむことを確かめる。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const RUNS = Number(process.env.RUNS || 1000);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
function load(rel) { vm.runInThisContext(read(rel), { filename: rel }); }
['core/rng.js', 'core/store.js', 'core/gengo.js', 'core/joushiki.js'].forEach(load);
const SPI = globalThis.SPI, GG = SPI.gengo, JS = SPI.joushiki;
JS.FILES.forEach(load);

let fails = 0;
const failMsgs = {};
function fail(where, msg) { fails++; const k = where + ': ' + msg; failMsgs[k] = (failMsgs[k] || 0) + 1; }
const BAD = /NaN|undefined|Infinity|null|\[object/;
const str = (x) => typeof x === 'string' && x.trim().length > 0;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const d = new Date(), p2 = (x) => String(x).padStart(2, '0');
const TODAY = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
function memStorage() {
  const m = {};
  return { _m: m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } };
}

// 首都の移転が進んでいる国の問題と、その期限(2026-12-24 先生の指示)
const ITEN = { 'chiri-059': '2027-12-31' };

// 先生と決めた問題の数(2026-12-23 承認)。単元を足したら、ここにも足す
const EXPECT = {
  yomi: {
    forms: { 1: 35, 2: 17, 3: 8 },
    themes: { 仕事と会社: 33, 学校とくらし: 17, ニュースと社会: 10 }
  },
  kaki: {
    forms: { 1: 20, 2: 20, 3: 20 },
    themes: { 仕事と会社: 26, 学校とくらし: 21, ニュースと社会: 13 }
  },
  jukugo: {
    forms: { 1: 15, 2: 26, 3: 22 },
    themes: { 仕事と会社: 23, 学校とくらし: 22, ニュースと社会: 18 }
  },
  kotowaza: {
    forms: { 1: 14, 2: 22, 3: 53 },
    themes: { 仕事と会社: 33, 学校とくらし: 39, ニュースと社会: 17 }
  },
  hinshi: {
    forms: { 1: 10, 2: 18, 3: 12, 4: 10 },
    themes: { 品詞の説明: 10, 品詞の見分け: 18, 活用: 12, かかり方: 10 }
  },
  bungaku: {
    forms: { 1: 14, 2: 12, 3: 14, 4: 14, 5: 6 },
    themes: { 俳句: 14, 百人一首: 12, 古典の作品: 14, 近現代の作品: 14, きまりと基本: 6 }
  },
  chiri: {
    forms: { 1: 34, 2: 7, 3: 8, 4: 11 },
    themes: { 緯度と経度: 3, 時差: 4, 縮尺: 4, 等高線と地図記号: 8, 六大陸と三大洋: 4, 世界の国と首都: 11, 世界の自然と国土: 6, 世界の気候: 5, 日本の国土と地形: 5, 日本の端の島: 1, '日本の地形・気候・海流': 6, 工業地域: 3 }
  },
  nihonshi: {
    forms: { 1: 40, 2: 12, 3: 8 },
    themes: { '縄文〜平安': 17, '鎌倉〜戦国': 14, 江戸: 13, '明治〜昭和前期': 10, 戦後: 6 }
  },
  sekaishi: {
    forms: { 1: 42, 2: 10, 3: 8 },
    themes: { 古代: 12, '中世・アジアの王朝': 13, 'ルネサンス〜市民革命': 14, '産業革命〜19世紀': 8, '第一次世界大戦〜冷戦': 13 }
  },
  seiji: {
    forms: { 1: 48, 2: 9, 4: 3 },
    themes: { 日本国憲法と基本的人権: 18, 国会: 12, 内閣: 9, 裁判所: 10, 選挙と地方自治: 11 }
  },
  keizai: {
    forms: { 1: 47, 2: 10, 3: 2, 4: 3 },
    themes: { 経済のしくみ: 14, お金と税: 12, 働くことと消費者: 14, 社会保障: 6, 国際: 16 }
  },
  hatsuon: {
    forms: { 1: 14, 2: 10, 3: 16 },
    themes: { 母音: 15, 子音と読まない文字: 9, 強く読む所: 16 }
  },
  eitango: {
    forms: { 1: 30, 2: 6, 3: 9, 4: 13, 5: 17 },
    themes: { 英語から日本語: 15, 日本語から英語: 15, なかまはずれ: 6, 同じ意味: 9, '反対の意味・組': 13, 語の形の変化: 17 }
  },
  eibunpou: {
    forms: { 1: 19, 2: 16, 3: 17, 4: 18 },
    themes: { 助動詞: 8, '疑問詞・do': 11, '不定詞・動名詞': 10, '分詞・関係代名詞': 6, 比較: 9, "命令文・Let's": 4, 受け身: 4, 時制: 16, 接続詞: 2 }
  },
  eijukugo: {
    forms: { 1: 32, 2: 28 },
    themes: { '熟語・構文': 32, 会話: 28 }
  },
  gairaigo: {
    forms: { 1: 18, 2: 10, 3: 12, 4: 17 },
    themes: { 外来語: 18, 時事の言葉: 10, 掲示: 12, ことわざ: 17 }
  },
  butsuri: {
    forms: { 1: 14, 2: 19, 3: 19, 4: 8 },
    themes: { 光と音: 12, 力と圧力: 12, 運動とエネルギー: 14, 電気と磁気: 22 }
  },
  kagaku: {
    forms: { 1: 25, 2: 24, 3: 6, 4: 5 },
    themes: { 物質と気体: 18, 水溶液と状態変化: 14, '原子・分子と化学変化': 18, 'イオン・酸とアルカリ': 10 }
  },
  seibutsu: {
    forms: { 1: 33, 2: 19, 3: 1, 4: 7 },
    themes: { 植物: 16, 人の体: 17, '動物・細胞・遺伝': 22, 生物のつながり: 5 }
  },
  chigaku: {
    forms: { 1: 22, 2: 27, 3: 3, 4: 8 },
    themes: { 大地: 27, 天気: 16, 天体: 17 }
  }
};
const KUMI = ['音+音', '訓+訓', '音+訓', '訓+音'];   // 漢字の読み 形3 の選択肢
const KUMITATE = ['似た意味の字を重ねる', '反対の意味の字を重ねる', '上の字が下の字を説明する', '下の字が「〜を」「〜に」にあたる'];   // 熟語・四字熟語 形1 の選択肢
const HINSHI = ['動詞', '形容詞', '形容動詞', '名詞', '副詞', '連体詞', '接続詞', '感動詞', '助詞', '助動詞'];   // 品詞と言葉のきまり 形1・形2 の選択肢
// 俳句・短歌・文学史 形1: 句の作者(なくなって70年以上たった人だけ)と、季節ごとの問題の数
const HAIJIN = ['松尾芭蕉', '与謝蕪村', '小林一茶', '正岡子規', '夏目漱石'], KISETSU = { 春: 4, 夏: 3, 秋: 4, 冬: 3 };
// 英語(2026-12-24): 下線・音節の印を取った文 / 半角2字を1字と数えた長さ / 語としてふくむか(英語は、語の一部だけ同じときは数えない)
const bare = (t) => t.replace(/[〔〕・]/g, '');
const haba = (t) => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 0x300 || /[θˈˌː]/.test(c) ? 0.5 : 1), 0);
const fukumu = (text, w) => (/[A-Za-z]/.test(w) ? new RegExp('(^|[^A-Za-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z])', 'i').test(text) : text.includes(w));
// 画面の HTML のうち、lang="en" の外にある文字
function enSoto(g) {
  const st = []; let out = '';
  g.replace(/<(\/?)(\w+)([^>]*)>|&[a-z]+;|[^<&]/g, (t, end, tag, attr) => { if (tag) { if (end) st.pop(); else st.push(/lang="en"/.test(attr)); } else if (t.length === 1 && !st.includes(true)) out += t; return ''; });
  return out;
}
// 熟語・ことわざの単元: 例文の下線の中の□に、言葉を入れた形
const sen1 = (it) => (it.q.match(/〔([^〔〕]+)〕/) || ['', ''])[1];
const umeru = (it, s) => sen1(it).split(/□□□□|□/).join(s);
const yearText = (y) => (y < 0 ? '紀元前' + -y : y) + '年';   // 紀元前の年は、nen に負の数で書く
const count = (list, f) => list.reduce((o, x) => { o[f(x)] = (o[f(x)] || 0) + 1; return o; }, {});
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

/* ---- 計算問題: 問題文に出てくる数から、別の方法(1時間ずつもどす・1cmずつ足す・線を1本ずつ数える・1ドルずつ数える)で計算し直す ---- */
function hourText(day, h) { return '1月' + day + '日 ' + (h < 12 ? '午前' + h : '午後' + (h - 12)) + '時'; }
function recalc(c) {
  if (c.type === 'jisa') {
    let lon = c.from, day = c.day, h = c.hour;
    while (lon > c.to) { lon -= 15; h--; if (h < 0) { h = 23; day--; } }
    while (lon < c.to) { lon += 15; h++; if (h > 23) { h = 0; day++; } }
    const kei = (x) => (x < 0 ? '西経' : '東経') + Math.abs(x) + '度';
    return { ans: hourText(day, h), need: [kei(c.from), kei(c.to), hourText(c.day, c.hour).replace(' ', '')] };
  }
  const man = { 25000: '2万5千分の1', 50000: '5万分の1', 200000: '20万分の1' };
  if (c.type === 'jissai') { let cm = 0; for (let i = 0; i < c.cm; i++) cm += c.bunbo; return { ans: cm / 100 / 1000 + 'km', need: [man[c.bunbo], c.cm + 'cm'] }; }
  if (c.type === 'chizu') { let n = 0; for (let r = c.km * 1000 * 100; r > 0; r -= c.bunbo) n++; return { ans: n + 'cm', need: [man[c.bunbo], c.km + 'km'] }; }
  if (c.type === 'shukushaku') { const b = Object.keys(man).find((k) => k * c.cm === c.km * 100000); return { ans: man[b], need: [c.km + 'km', c.cm + 'cm'] }; }
  if (c.type === 'toukousen') { let m = c.from; for (let i = 0; i < c.n; i++) m += c.step; return { ans: m + 'm', need: ['2万5千分の1'], top: c.top }; }
  // 円とドル: かけ算・わり算を使わず、1ドル分ずつ足す・ひく
  const en = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, ',') + '円', rate = (x) => '1ドル=' + x + '円';
  if (c.type === 'doru-en') { let a = 0, b = 0; for (let i = 0; i < c.doru; i++) { a += c.mae; b += c.ato; } return { ans: en(Math.abs(a - b)) + (b < a ? '安くなる' : '高くなる'), need: [c.doru + 'ドル', rate(c.mae) + 'から', rate(c.ato) + 'に'] }; }
  if (c.type === 'en-doru') { let n = 0, r = c.en; for (; r >= c.ato; r -= c.ato) n++; return { ans: r ? 'わりきれない' : n + 'ドル', need: [en(c.en), rate(c.mae) + 'から', rate(c.ato) + 'に'] }; }
  return recalcRika(c);
}
// 理科の計算(2026-12-24)。式をそのまま使わず、1秒・1分・1目もりずつ足す、答えを順にためす、もとにもどして確かめる、のどれかで出す。
// 小数の誤差が出ないように、小さい単位の整数にして数える
function recalcRika(c) {
  const k = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, ',');
  const sagasu = (f, max) => { for (let x = 1; x <= (max || 100000); x++) if (f(x)) return x; return NaN; };   // 合う整数を、1から順にためす
  let n = 0;
  switch (c.type) {
    case 'oto': for (let i = 0; i < c.s; i++) n += c.v; return { ans: k(n) + 'm', need: [c.s + '秒', c.v + 'm/s'] };
    case 'bane': for (let f = 0; f < c.g; f += c.f) n += c.x; return { ans: n + 'cm', need: [c.f + 'Nの力で引くと' + c.x + 'cm', c.g + 'Nの力'] };
    case 'tsuki': return { ans: sagasu((x) => x * c.d === c.n) + 'N', need: [c.n + 'N', c.d + '分の1'] };
    // 1cm² にかかる力(1万分の1N の単位)を出し、1m² = 1万cm² 分を集める
    case 'atsu': return { ans: k(sagasu((pa) => pa * c.cm * c.cm === c.n * 10000)) + 'Pa', need: [c.n + 'N', '1辺' + c.cm + 'cm', '1Pa=1N/m²'] };
    case 'teko': return { ans: sagasu((x) => x * c.b === c.a * c.w) + 'N', need: [c.a + 'cmの所に' + c.w + 'N', c.b + 'cm'] };
    case 'tani': {   // 1時間に進む道のり(m)でくらべ、差を1秒分にもどす
      const sa = c.kmh * 1000 - c.ms * 3600;
      return { ans: (sa > 0 ? 'A' : 'B') + 'のほうが' + sagasu((x) => x * 3600 === Math.abs(sa)) + 'm/s速い', need: ['Aは' + c.kmh + 'km/h', 'Bは' + c.ms + 'm/s'] };
    }
    case 'shigoto': for (let cm = 0; cm < c.m * 100; cm++) n += c.kg * 1000 / 100; return { ans: n / 100 + 'J', need: ['質量' + c.kg + 'kg', c.m + 'm', '100gの物体にはたらく重力を1N'] };
    case 'ritsu': return { ans: sagasu((w) => { let j = 0; for (let s = 0; s < c.min * 60; s++) j += w; return j === c.j; }, 2000) + 'W', need: [c.j + 'J', c.min + '分間'] };
    case 'undou': return { ans: sagasu((x) => x * c.a * c.a === c.b * c.b) + '倍', need: [c.a + 'km/h', c.b + 'km/h'] };
    case 'ohm': {   // V = R×I を、mV・Ω・mA の整数で確かめる
      const r = c.kr ? c.kr * 1000 : c.r, i = c.mi || (c.i === undefined ? undefined : Math.round(c.i * 1000)), v = c.v === undefined ? undefined : c.v * 1000;
      const need = [c.kr ? c.kr + 'kΩ' : c.r && c.r + 'Ω', c.mi ? c.mi + 'mA' : c.i && c.i + 'A', c.v && c.v + 'V'].filter(Boolean);
      if (v === undefined) return { ans: sagasu((x) => x === r * i) / 1000 + 'V', need };
      if (i === undefined) return { ans: sagasu((x) => r * x === v) / 1000 + 'A', need };
      return { ans: sagasu((x) => x * i === v) + 'Ω', need };
    }
    // 600V を加えたときの電流から、全体の抵抗を出す
    case 'gousei': return { ans: (c.tsunagi === '直列' ? sagasu((x) => x - c.a === c.b) : sagasu((x) => Math.abs(x * (600 / c.a + 600 / c.b) - 600) < 1e-9)) + 'Ω', need: [c.a + 'Ω', c.b + 'Ω', c.tsunagi + 'につなぎ'] };
    case 'kurabe': { const v = c.r * 100, choku = v / 2 / c.r, hei = v / c.r + v / c.r; return { ans: hei / choku + '倍', need: [c.r + 'Ωの抵抗2つ', '並列のときの全体の電流は、直列のときの何倍'] }; }
    case 'denryoku': for (let i = 0; i < c.i; i++) n += c.v; return { ans: k(n) + 'W', need: [c.v + 'V', c.i + 'A'] };
    case 'netsu': for (let s = 0; s < c.min * 60; s++) n += c.w; return { ans: k(n) + 'J', need: [c.w + 'W', c.min + '分間'] };
    case 'kwh': for (let h = 0; h < c.h; h++) n += c.w; return { ans: n / 1000 + 'kWh', need: [c.w + 'W', c.h + '時間'] };
    case 'mitsudo': return { ans: sagasu((x) => x * c.cm3 === c.g * 10) / 10 + 'g/cm³', need: [c.cm3 + 'cm³', c.g + 'g'] };
    case 'noudo': return { ans: sagasu((x) => x * (c.mizu + c.sato) === c.sato * 100) + '%', need: [c.mizu + 'gの水', '砂糖' + c.sato + 'g'] };
    case 'tsukuru': { const s = sagasu((x) => x * 100 === c.pct * c.all); return { ans: '砂糖' + s + 'gと水' + (c.all - s) + 'g', need: [c.pct + '%', c.all + 'g'] }; }
    case 'kesshou': return { ans: sagasu((x) => c.b + x === c.a) + 'g', need: ['100gの水', '60℃で' + c.a + 'g', '20℃で' + c.b + 'g'] };
    case 'hozon': return { ans: sagasu((x) => c.c * 10 + x === (c.a + c.b) * 10) / 10 + 'g', need: ['塩酸' + c.a + 'g', '石灰石' + c.b + 'g', c.c + 'g'] };
    case 'dou': for (let g = 0; g < c.g; g += c.cu) n += c.cu + c.o; return { ans: n + 'g', need: [c.cu + ':' + c.o, c.g + 'gの銅'] };
    // 丸 a 個・しわ b 個の組を、全部の数になるまで1組ずつ足す
    case 'wariai': { let all = 0; for (; all < c.all; all += c.a + c.b) n += c.b; return { ans: all === c.all ? n + '個' : 'わりきれない', need: [c.a + ':' + c.b, '全部で' + c.all + '個'] }; }
    case 'shingen': return { ans: sagasu((x) => x * c.s === c.km * c.s2) + 'km', need: [c.km + 'km', c.s + '秒', c.s2 + '秒', '比例'] };
    case 'shitsudo': return { ans: sagasu((x) => c.max * x === c.ima * 100) + '%', need: [c.ima + 'gの水蒸気', c.max + 'g/m³'] };
    // 24時間で1周(360度)もどることを使い、1時間分の角度を出してから足す
    case 'hoshi': { const d = sagasu((x) => x * 24 === 360); for (let i = 0; i < c.h; i++) n += d; return { ans: '反時計回りに' + n + '度', need: ['1時間に約' + d + '度', c.h + '時間後'] }; }
  }
  return null;
}

/* ---- 1. 問題の書き方 ---- */
const ids = {}, rows = [];
GG.units.forEach((u) => { if (JS.unitById[u.id]) fail(u.id, '言語と単元の ID が同じ'); });
JS.units.forEach((u) => {
  const ex = EXPECT[u.id];
  if (!ex) fail(u.id, 'EXPECT に問題の数がない');
  else {
    if (!same(count(u.items, (it) => it.form), ex.forms)) fail(u.id, '形ごとの数がちがう ' + JSON.stringify(count(u.items, (it) => it.form)));
    if (!same(count(u.items, (it) => it.theme), ex.themes)) fail(u.id, '範囲ごとの数がちがう ' + JSON.stringify(count(u.items, (it) => it.theme)));
  }
  if (!str(u.desc) || u.desc.length > 24) fail(u.id, '一覧に出す短い説明(desc)がないか、長い(24字まで)');
  const qs = {};
  u.items.forEach((it) => {
    const w = it.id || u.id;
    if (!new RegExp('^' + u.id + '-\\d{3}$').test(it.id)) fail(w, '番号の形がちがう');
    if (ids[it.id]) fail(w, '番号が重なっている');
    ids[it.id] = 1;
    if (!u.formByNo[it.form]) fail(w, '形の番号がちがう');
    if (![it.q, it.ans, it.why, it.theme].every(str)) fail(w, '問題文・正解・理由・範囲のどれかがない');
    if (BAD.test([it.q, it.ans, it.why, it.fig || ''].join())) fail(w, 'NaN・undefined などがある');
    // 熟語・ことわざは、意味・もとの話・使い方を書くので、90字まで(2026-12-24)
    if (u.field === 'eigo' ? haba(it.why) > 90 : it.why.length > (it.go ? 90 : 72)) fail(w, '理由が長い(' + it.why.length + '字。スマホで2〜3行まで)');
    // (英語の「ほかの3つとちがう語」は、問題文が同じで、選択肢がちがう)
    const key = it.q + (it.fig || '') + (u.field === 'eigo' ? (it.ask || '') + [it.ans].concat(it.others.map((o) => o[0])).sort().join() : '');
    if (qs[key]) fail(w, '同じ問題がある: ' + qs[key]);
    qs[key] = it.id;
    // 4択・重なりなし・ちがう理由のメモ
    const labels = [it.ans].concat(it.others.map((o) => o[0]));
    if (labels.length !== 4) fail(w, '選択肢が4つでない');
    if (new Set(labels.map((s) => s.replace(/\s/g, ''))).size !== labels.length) fail(w, '選択肢が重なっている');
    if (!it.others.every((o) => str(o[0]) && str(o[1]))) fail(w, 'ほかの選択肢の、ちがう理由がない');
    // (品詞 形4 は、問題文の中の言葉から選ぶので、下で「問題文にあること」を確かめる)
    if (!(u.id === 'hinshi' && it.form === 4)) labels.forEach((s) => { if (u.field === 'eigo' ? fukumu(bare(it.q), bare(s)) : it.q.includes(s)) fail(w, '選択肢の言葉が問題文にそのままある: ' + s); });
    // 理由に正解の言葉がある(別の呼び名のかっこは、取って比べる)
    // (百人一首の下の句は、理由に書かない。理由に作者がある)
    if (!(u.id === 'bungaku' && it.form === 2)) it.ans.replace(/\(.*?\)/g, '').split(/ ― | → |、/).map((s) => s.replace(/^(暖流|寒流)は/, '')).forEach((s) => {
      if (u.formByNo[it.form].name !== '計算' && it.id !== 'chiri-008' && !it.q.includes('□') && !(u.id === 'gairaigo' && it.form === 4 && /[A-Za-z]/.test(s)) && !(u.field === 'eigo' ? fukumu(bare(it.why), bare(s)) : it.why.includes(s))) fail(w, '理由に正解の言葉がない: ' + s);
    });
    // 出典
    if (!Array.isArray(it.src) || !it.src.length || !it.src.every((s) => str(s[0]) && /^https?:\/\//.test(s[1]) && str(s[2]))) fail(w, '出典(名前・URL・確かめた内容)がない');
    if (!DATE.test(it.srcDay || '')) fail(w, '出典を見た日がない');
    if (it.src && it.src.every((s) => /kotobank\.jp/.test(s[1])) && !str(it.memo)) fail(w, '百科事典だけで確かめたのに、そのことがメモにない');
    // 確認の記録と保留(言語と同じ決まり)
    if (!it.checked || typeof it.checked !== 'object') fail(w, '確認の記録の欄がない');
    else Object.keys(it.checked).forEach((k) => {
      if (!GG.KAKUNIN.some((x) => x[0] === k)) fail(w, '確認の記録の種類がちがう: ' + k);
      if (!DATE.test(it.checked[k])) fail(w, '確認の記録の日付がちがう');
    });
    if ('horyu' in it && !str(it.horyu)) fail(w, '保留の理由がない');
    if (it.horyu && Object.keys(it.checked || {}).length) fail(w, '保留なのに確認の記録がある');
    // いつの情報か・期限
    if ('until' in it && !DATE.test(it.until)) fail(w, '期限の日付の形がちがう');
    if (it.until && !str(it.asOf)) fail(w, '期限があるのに、いつの情報かがない');
    if (it.theme === '世界の国と首都') {
      if (!str(it.asOf)) fail(w, '首都の問題に、いつの情報かがない');
      // 首都の移転が進んでいる国だけ、期限を付けて出す(2026-12-24 先生の指示)。ほかの首都の問題には期限を付けない(2026-12-23 先生の指示)
      if (it.until !== ITEN[it.id]) fail(w, ITEN[it.id] ? '首都の移転が進んでいる国の期限が ' + ITEN[it.id] + ' でない' : '首都の問題には期限を付けない(移転が進んでいる国なら ITEN に足す)');
    }
    // 政治(2026-12-23 先生の指示): 立候補できる年齢には期限を付ける。衆議院の定数・選挙区と比例の人数・ブロック数は、問題文・選択肢・理由に書かない
    if (u.id === 'seiji') {
      const mieru = [it.q, it.why].concat(labels).join('\n');
      if (/立候補/.test(it.q) && it.until !== '2027-12-31') fail(w, '立候補できる年齢の問題の期限が 2027-12-31 でない');
      if (/定数|小選挙区|比例|ブロック|465|289|176/.test(mieru)) fail(w, '議員定数・小選挙区・比例代表のことが書いてある');
      if (/自民|立憲民主|公明|維新|共産党|国民民主|れいわ|参政党/.test(mieru)) fail(w, '政党の名前が書いてある');
    }
    // 経済・国際(2026-12-23 先生の指示): 消費税の税率と国民年金の加入年齢には期限を付ける。食料品の税率・毎年変わる数字・加盟国の数・事務総長のことは書かない
    if (u.id === 'keizai') {
      const mieru = [it.q, it.why].concat(labels).join('\n'), zenbu = mieru + it.others.map((o) => o[1]).join() + (it.memo || '');
      if ((/消費税/.test(it.q) || /国民年金/.test(it.q)) && it.until !== '2028-03-31') fail(w, '消費税の税率・国民年金の加入年齢の問題の期限が 2028-03-31 でない');
      if (/軽減税率|食料品|食品|(^|[^\d.])8%/.test(zenbu)) fail(w, '食料品の税率のことが書いてある');
      if (/事務総長|EU|ASEAN|NATO|CPTPP|加盟国は?\d|\d+か国が加盟|兆円|時給/.test(mieru)) fail(w, '聞かないと決めたこと(事務総長・加盟国の数・毎年変わる金額など)が書いてある');
      if (/残業|時間外|休憩は|割増/.test(mieru)) fail(w, '労働時間の、原則のほかのことが書いてある');
    }
    // 理科(2026-12-24 先生の指示): 今の教科書の言い方に合わせる・磁石の問題に入れない金属・漂白剤の理由・数字の書き方
    if (u.field === 'rika') {
      const mieru = [it.q, it.why].concat(labels).join('\n');
      if (/イオン式|原子の記号|原子記号|化合する|化合し|警報|注意報/.test(mieru)) fail(w, '使わないと決めた言い方がある');
      if (/ニッケル|コバルト/.test(mieru)) fail(w, '磁石につく金属の、入れないと決めた金属がある');
      if (/漂白剤/.test(it.q) && !/まぜてはいけない/.test(it.why)) fail(w, '漂白剤の理由に「まぜてはいけない」がない');
      if (/HCl/.test(it.q) && /塩酸/.test(labels.join())) fail(w, 'HCl の選択肢に塩酸がある');
      if (/凝華/.test(mieru)) fail(w, '気体から固体への変化のことが書いてある');
      if (/病気|治療|がん/.test(mieru)) fail(w, '病気や治療のことが書いてある');
      if (/浮力/.test(it.q) && !/全部しずんだ/.test(it.q)) fail(w, '浮力の条件が書いていない');
      if (/(^|[^A-Za-z])([HON]2|CO2|H2O|NH3|O2|Cu2|cm[23]|m[23])(?![0-9])/.test(mieru)) fail(w, '小さい数字が、ふつうの数字で書いてある');
      // 画面: 小さい数字が sub・sup になり、文字は変わらない
      const gamen = JS.html(u, mieru), modosu = gamen.replace(/<[^>]+>/g, '');
      if (/[₀-₉⁰¹²³⁴-⁹⁺⁻]/.test(gamen) || modosu.length !== GG.esc(mieru).length) fail(w, '画面の式・単位がちがう');
    }
    // 国語(2026-12-24 先生の指示): 例文の下線は1か所。読みの選択肢はひらがなだけ、書きの選択肢は漢字を使い、送りがなは4つとも同じ
    if (u.field === 'kokugo') {
      const sen = it.q.match(/〔[^〔〕]+〕/g) || [], naka = (sen[0] || '').slice(1, -1), kana = (s) => s.replace(/[^ぁ-ん]/g, '');
      if (!str(u.formByNo[it.form].ask)) fail(w, '問いの文(ask)がない');
      // 説明や句を読んで選ぶ問題(品詞 形1、文学史)には、下線がない
      const nashi = u.id === 'bungaku' || (u.id === 'hinshi' && it.form === 1);
      if (nashi ? /[〔〕□]/.test(it.q) : sen.length !== 1 || /[〔〕]/.test(it.q.replace(sen[0], ''))) fail(w, nashi ? '下線のいらない問題に、下線か穴がある' : '例文の下線が1か所でない');
      if (!str(it.why) || /[〔〕]/.test(it.why + labels.join(''))) fail(w, '理由・選択肢に下線の印がある');
      if (u.id === 'yomi') {
        if (it.form === 3) { if (!labels.every((s) => KUMI.includes(s))) fail(w, '音と訓の組み合わせの選択肢がちがう'); }
        else {
          if (!labels.every((s) => /^[ぁ-んー]+$/.test(s))) fail(w, '読みの選択肢に、ひらがなでない字がある');
          if (it.form === 2 && !kana(naka)) fail(w, '下線の言葉に送りがながない');
          if (it.form === 2 && !it.ans.endsWith(naka.replace(/^[^ぁ-ん]+/, ''))) fail(w, '読みが送りがなと合わない');
          if (!it.why.startsWith(naka + '(' + it.ans + ')')) fail(w, '理由が「言葉(読み)」で始まっていない');
        }
      } else if (u.id === 'jukugo' || u.id === 'kotowaza') {
        // 熟語・ことわざ: 理由は、聞いている言葉(go)で始まる。穴に正解を入れると、その言葉になる
        if (!str(it.go) || !it.why.startsWith(it.go)) fail(w, '理由が、聞いている言葉で始まっていない');
        if (!/例:/.test(it.why)) fail(w, '理由に、短い使い方(例:)がない');
        if ((it.src || []).length && u.id === 'kotowaza' && (it.form === 1 || Number(it.id.slice(-3)) >= 28 && Number(it.id.slice(-3)) <= 37) && !/(話|詩|言葉)から。/.test(it.why)) fail(w, '故事成語の理由に、もとの話がない');
        const ana = (it.q.match(/□/g) || []).length, kansei = ana ? umeru(it, it.ans) : naka;
        if (kansei.slice(0, 2) !== (it.go || '').slice(0, 2)) fail(w, '下線の言葉が、聞いている言葉とちがう: ' + kansei);
        if (ana && !(it.go || '').includes(it.ans.replace(/[ぁ-ん]+$/, ''))) fail(w, '正解の字が、聞いている言葉にない');
        if (ana && ana !== 4 && it.others.some((o) => it.go.includes(o[0]) && umeru(it, o[0]) === it.go)) fail(w, 'まちがいの選択肢を入れても、正しい言葉になる');
        if (/[□]/.test(it.q.replace(/〔[^〔〕]+〕/, ''))) fail(w, '下線の外に穴がある');
        if (ana === 2 && !/2つの□/.test(it.ask || '')) fail(w, '同じ字が2か所に入ることを、問いの文に書いていない');
        if (ana === 4 ? !/^.{4}$/.test(it.ans) || !str(it.ask) : false) fail(w, '四字熟語を選ぶ問題の書き方がちがう');
        if (u.id === 'jukugo' && it.form === 1 && labels.slice().sort().join() !== KUMITATE.slice().sort().join()) fail(w, '組み立ての選択肢がちがう');
        if (u.id === 'jukugo' && it.form === 2 && !labels.every((s) => s.length === 1)) fail(w, '穴うめの選択肢が一字でない');
        if ((it.form === 1 || it.form === 2) && u.id === 'kotowaza' && ana) fail(w, '意味を聞く問題に穴がある');
        if (it.src.some((s) => /wiktionary/.test(s[1])) && !str(it.memo)) fail(w, 'ウィクショナリーで確かめたのに、そのことがメモにない');
      } else if (u.id === 'hinshi') {
        if (it.form < 3 && !labels.every((s) => HINSHI.includes(s))) fail(w, '選択肢が品詞の名前でない');
        if (it.form === 2 && /こんな|そんな|あんな|どんな|大きな|小さな|おかしな/.test(naka)) fail(w, '品詞の分け方が分かれる言葉');
        if (it.form === 3 && (naka === '□') !== /^□に「.+」を入れます。/.test(it.ask || '')) fail(w, '活用の問いの文と、下線がちがう');
        if (it.form === 4) {
          const nokori = it.q.replace(/〔[^〔〕]+〕/, '');
          if (!labels.every((s) => nokori.split(s).length === 2)) fail(w, 'かかる所の選択肢が、問題文に1回ずつ出てこない');
          if (it.q.indexOf(it.ans) < it.q.indexOf('〕')) fail(w, 'かかる所が、下線より前にある');
        }
      } else if (u.id === 'bungaku') {
        if (it.form === 1) {
          if (!labels.every((s) => /^[^ ]+ ― [春夏秋冬]$/.test(s))) fail(w, '選択肢が「季語 ― 季節」の形でない');
          if (!labels.every((s) => it.q.includes(s.split(' ― ')[0]))) fail(w, '選択肢の季語が、句の中にない');
          if (!HAIJIN.includes((it.q.match(/\(([^()]+)\)$/) || [])[1])) fail(w, '句の作者がないか、使ってよい作者でない');
        }
        if (it.form === 2) {
          if (!labels.every((s) => /^[^　]+　[^　]+$/.test(s)) || !/^[^　]+　[^　]+　[^　]+…$/.test(it.q)) fail(w, '上の句・下の句の書き方がちがう');
          if (!/の歌。/.test(it.why) || !it.others.every((o) => /^\d+番の歌「/.test(o[1]))) fail(w, '歌の作者か、ほかの下の句の歌の番号がない');
        }
        // 日本史で聞いていること
        if (/源氏物語|万葉集/.test([it.q].concat(labels).join())) fail(w, '日本史の単元で聞いていること');
      } else {
        if (!labels.every((s) => /[\u4e00-\u9fff]/.test(s) && kana(s) === kana(it.ans))) fail(w, '書きの選択肢の送りがながそろっていない');
        if (it.form < 3 ? !/^[ァ-ヶー]+$/.test(naka) : !/^[ァ-ヶー]+[ぁ-ん]+$/.test(naka) || kana(naka) !== kana(it.ans)) fail(w, '下線の言葉の書き方がちがう');
        if (it.form === 3 && !it.src.some((s) => /異字同訓/.test(s[0]))) fail(w, '同訓異字の出典に「使い分け例」がない');
      }
      // 読みや書き方が2つ以上ある語は出さない(先生の指示の例と、作るときに外した語)
      if (/重複|早急|依存|貼付|兆候|徴候|体裁|必須|歳暮|出納|相殺|代替|施行|遺言|寄贈|老舗|顧客/.test(it.q + it.ans)) fail(w, '読み・書き方が2つ以上ある語が入っている');
    }
    // 英語(2026-12-24 先生の指示)
    if (u.field === 'eigo') {
      const ask = it.ask || u.formByNo[it.form].ask || '', kakko = !!u.formByNo[it.form].kakko, sen = (t) => (t.match(/〔[^〔〕]+〕/g) || []).length;
      const mieru = [ask, it.q, it.why].concat(labels).join('\n');
      const ana = (it.q.match(/\( +\)/g) || []).length;
      if (u.id === 'hatsuon') {
        if (!kakko && !labels.every((t) => sen(t) === 1 && /〔[A-Za-z]+〕/.test(t))) fail(w, '選択肢の下線が1か所でない');
        if (!kakko && !labels.every((t) => (JS.html(u, t, it).match(/<u class="gu">[A-Za-z]+<\/u>/g) || []).length === 1)) fail(w, '選択肢の下線が画面に出ない');
        if (it.form === 2 && sen(it.q) !== 1) fail(w, '問題の語の下線が1か所でない');
        if (kakko) {
          const a = /〔 〕の所/.test(it.q);
          if (!labels.every((t) => t.includes('・') && sen(t) === (a ? 1 : 0))) fail(w, '強く読む所の印がちがう');
          if (a && JS.html(u, it.ans, it).replace(/<[^>]+>/g, '') !== it.ans) fail(w, '〔 〕が画面に出ない');
        }
        if (!/\/[^/]+\//.test(it.why)) fail(w, '理由に発音記号がない');
        // 辞書2つの発音記号が、選択肢の4語とも memo にある
        labels.forEach((t) => { if (!new RegExp('(^|[ 、])' + bare(t) + ' (Cambridge|Oxford) /[^、]+・(研究社|Wiktionary) /').test(it.memo || '')) fail(w, '辞書2つの発音記号が memo にない: ' + bare(t)); });
        if (labels.some((t) => /^(often|either|neither|record|address|garage|weekend|magazine|again|research|increase|object|project|import|export|content|desert|present|use|close|house|tomorrow's)$/i.test(bare(t)))) fail(w, '読み方や強く読む所が2通りある語');
      } else if (/[〔〕]/.test(labels.join('') + it.why)) fail(w, '選択肢・理由に下線の印がある');
      if (sen(it.q) > 1) fail(w, '問題文の下線が2か所以上ある');
      if (/下線を引いた/.test(ask) !== (sen(it.q) === 1 && u.id !== 'hatsuon')) fail(w, '下線と、問いの文が合わない');
      if (ana !== (/\( +\)/.test(ask) || /空所|\( *\)に入/.test(ask) ? 1 : 0)) fail(w, '( )の空所がちょうど1つでない');
      if (/\( +\)/.test(labels.join() + it.why)) fail(w, '選択肢・理由に空所がある');
      // 文法・熟語と会話(2026-12-24 先生の指示): 選択肢を入れた4つの文がちがう / 理由に日本語訳がある / 会話は A: と B: がある
      if (u.id === 'eibunpou' || u.id === 'eijukugo') {
        if (ana && new Set(labels.map((t) => it.q.replace(/\( +\)/, t).toLowerCase().replace(/[^a-z' ]/g, ''))).size !== 4) fail(w, '選択肢を入れた文が、同じになる');
        if (!/語順/.test(ask) && !/「[^「」]*[。？?!！]?」/.test(it.why)) fail(w, '理由に日本語訳がない');
        if (!/語順|同じ意味の文/.test(ask) && u.formByNo[it.form].name !== '会話' && !/文は「[^」]+。」/.test(it.why)) fail(w, '理由に「文は「…」」の日本語訳がない');
        if (u.formByNo[it.form].name === '会話' && !(/^A: /.test(it.q) && /\nB: /.test(it.q))) fail(w, '会話の書き方がちがう');
        if (!it.src.some((s) => /学習指導要領/.test(s[0]))) fail(w, '出典に学習指導要領解説がない');
      }
      // 語順の問題: 4つの文が同じ語でできている。日本語の文がある
      if (/語順/.test(ask + u.formByNo[it.form].name)) {
        const go = (t) => t.toLowerCase().replace(/[.,?!]/g, '').split(/\s+/).sort().join(' ');
        if (!labels.every((t) => go(t) === go(it.ans))) fail(w, '語順の選択肢の語がそろっていない');
        if (!/[ぁ-ん]/.test(it.q)) fail(w, '語順の問題に、日本語の文がない');
      }
      if (/colour|favourite|neighbour|centre\b|theatre|programme|aeroplane|\bgrey\b|travell|organis|realis|motorbike|spilt|learnt/i.test(mieru)) fail(w, 'アメリカ英語のつづり・言い方でない');
      [['which', 'that'], ['can', 'may'], ['big', 'large'], ['will', 'am going to'], ['will', 'is going to'], ['will', 'are going to']].forEach((p) => { if (p.every((x) => labels.map((t) => t.toLowerCase()).includes(x))) fail(w, 'どちらも正解になりうる選択肢の組: ' + p.join('・')); });
      if (/rolling stone/i.test(mieru)) fail(w, '出さないと決めたことわざ');
      if (/Employees Only|No Entry|Do Not Enter|Keep Off|No Admittance|Authorized|Mind Your|Mind the/i.test(labels.join())) fail(w, '同じ意味の別の言い方が選択肢にある');
      if (!it.src.some((s) => /ejje\.weblio|cambridge|oxfordlearners/.test(s[1])) && !it.src.some((s) => /国語辞典/.test(s[0]))) fail(w, '出典に辞書がない');
      // 画面: 英語の部分に lang="en" が付き、文字は変わらない
      [ask, it.q, it.why].concat(labels).filter((t) => /[A-Za-z]/.test(t)).forEach((t) => {
        if ((t.match(/\( +\)/g) || []).length !== (JS.html(u, t, it).match(/<span class="ew">\(　　\)<\/span>/g) || []).length) fail(w, '空所が広く出ない');
        const g = JS.html(u, t, it), moji = (x) => x.replace(/[〔〕\s　]/g, '');
        if (!/<span lang="en" class="en">/.test(g) || moji(g.replace(/<[^>]+>/g, '')) !== moji(GG.esc(t))) fail(w, '画面の英語がちがう: ' + t);
        if (/[A-Za-z]/.test(enSoto(g))) fail(w, 'lang="en" の付いていない英語がある: ' + t);
      });
    } else if (u.field !== 'rika' && [it.q, it.why].concat(labels).some((t) => JS.html(u, t, it) !== GG.esc(t))) fail(w, '英語の表示が、ほかの分野の画面を変えている');
    // 図
    if (u.formByNo[it.form].name === '図を見て答える' && !it.fig) fail(w, '図がない');
    if (it.fig) {
      const lab = (it.fig.match(/aria-label="([^"]*)"/) || [])[1];
      if (!/^<svg class="zu" viewBox="0 0 \d+ \d+" role="img"/.test(it.fig) || !lab) fail(w, '図の書き方がちがう');
      if (lab && lab.includes(it.ans)) fail(w, '図の説明に正解が書いてある');
      if (/#[0-9a-f]{3,6}\b|(fill|stroke)="/i.test(it.fig)) fail(w, '図に色が直接書いてある(暗い表示で読めない)');
    }
    // 年代の古い順: 年の表から、ならび順を作り直す。年が近すぎない(15年以上)・理由に年がある
    if ((u.formByNo[it.form].name === '年代の古い順') !== !!it.nen) fail(w, '年の表(nen)があるはずの形とちがう');
    if (it.nen) {
      const nen = Object.fromEntries(it.nen), kotoba = Object.keys(nen);
      if (kotoba.slice().sort((a, b) => nen[a] - nen[b]).join(' → ') !== it.ans) fail(w, '正解が、年の古い順でない');
      it.others.forEach((o) => { if (o[0].split(' → ').sort().join() !== kotoba.slice().sort().join()) fail(w, '選択肢のできごとがちがう: ' + o[0]); });
      const y = Object.values(nen).sort((a, b) => a - b);
      if (y.length !== 3 || y.some((v, i) => i && v - y[i - 1] < 15)) fail(w, '年が近すぎる');
      kotoba.forEach((k) => {
        if (!it.why.includes(k + '(' + yearText(nen[k]) + ')')) fail(w, '理由に年がない: ' + k);
        if (!it.q.includes('「' + k + '」')) fail(w, '問題文にできごとがない: ' + k);
      });
      if (kotoba.map((k) => [it.q.indexOf('「' + k + '」'), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(' → ') === it.ans) fail(w, '問題文のならびが、そのまま正解になっている');
    }
    // 計算し直し
    if (u.formByNo[it.form].name === '計算' && !it.calc) fail(w, '計算の数がない');
    if (it.calc) {
      const r = recalc(it.calc);
      if (!r) fail(w, '計算の種類がちがう');
      else {
        if (r.ans !== it.ans) fail(w, '計算し直した答えとちがう: ' + r.ans);
        r.need.forEach((s) => { if (!it.q.includes(s)) fail(w, '問題文に計算の数がない: ' + s); });
      }
    }
  });
  rows.push({ 単元: u.name, 全部: u.items.length, 生徒に出る: JS.available(u, false, TODAY).length,
    未確認: u.items.filter((it) => !it.horyu && !GG.kakuninNames(it).length).length, 保留: u.items.filter((it) => it.horyu).length,
    期限切れ: u.items.filter((it) => JS.isExpired(it, TODAY)).length, 期限のある問題: u.items.filter((it) => it.until).length });
});
// 等高線の図: 200m の線から山頂までの線の数と、A のある線が、計算の数と合っているか
(function () {
  const it = JS.unitById.chiri.items.find((x) => x.calc && x.calc.type === 'toukousen');
  const el = [...it.fig.matchAll(/<ellipse class="(z[ks])" cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)"/g)].map((m) => [m[1]].concat(m.slice(2).map(Number)));
  const [ax, ay] = it.fig.match(/<circle class="zd" cx="([\d.]+)" cy="([\d.]+)" r="4"/).slice(1).map(Number);
  if (el.length !== Math.floor((it.calc.top - it.calc.from) / it.calc.step) + 1) fail(it.id, '等高線の数が山頂の高さと合わない');
  el.forEach((x, i) => {
    if ((x[0] === 'zk') !== ((it.calc.from + i * it.calc.step) % 50 === 0)) fail(it.id, '太い線の場所がちがう');
    const on = Math.abs(((ax - x[1]) / x[3]) ** 2 + ((ay - x[2]) / x[4]) ** 2 - 1) < 0.02;
    if (on !== (i === it.calc.n)) fail(it.id, 'A が ' + it.calc.n + ' 本目の線の上にない');
  });
})();

/* ---- 1の2. ほかの問題の答えが、問題文・理由・図の説明で分かってしまわないか(2026-12-23 先生の指示) ----
   正解の言葉が、ほかの問題の「生徒に見える文」に出てきたら失敗にする。
   読んで、答えのもれにならないと確かめたものだけ、下の MORE_OK に理由つきで書く(「正解の問題 < 言葉が出てくる問題」)。 */
const MORE_OK = {
  'bungaku-027 < bungaku-028': '「新古今和歌集」の名前の一部。最初の和歌集のことは書いていない(2026-12-24)',
  'bungaku-041 < bungaku-013': '句の作者の名前があるだけで、作品のことは書いていない(2026-12-24)',
  'bungaku-055 < bungaku-057': '切れ字の説明で、音の数や季節の言葉のことは書いていない(2026-12-24)',
  'bungaku-055 < bungaku-060': '歳時記の説明で、音の数のことは書いていない(2026-12-24)',
  'bungaku-059 < bungaku-032': '作者を聞くだけで、三大随筆の一つだとは書いていない(2026-12-24)',
  'chiri-001 < chiri-020': '「赤道に近い」とあるだけで、緯度0度の線の名前だとは書いていない(はじめの20問。先生の確認ずみ)',
  'chiri-049 < chiri-005': 'シドニーが首都でないと書いてあるだけで、気候や南半球のことは書いていない',
  'chiri-050 < chiri-060': 'アテネが首都だと書いてあるだけで、気温や雨のことは書いていない',
  'chiri-053 < chiri-005': '首都を聞くだけで、大陸が南半球にあることは書いていない',
  'chiri-060 < chiri-050': '雨温図の都市の名前として「ギリシャのアテネ」とあるだけで、首都だとは書いていない(2026-12-24)',
  'seiji-019 < seiji-021': '常会の会期を聞くだけで、毎年1月に召集されることは書いていない',
  'seiji-029 < seiji-028': '内閣総理大臣のことで、国務大臣の過半数のことは書いていない'
};
// 理科の物質の名前(酸素・鉄 など)は、ほかの問題にもふつうに出てくる。そこで、正解の言葉が出てくる文に、
// 下の「手がかりの言葉」(その問題で聞いていること)もいっしょに出てくるときだけ、答えのもれとして失敗にする
const TEGAKARI = {
  'kagaku-001': /線香|燃やすはたらき/, 'kagaku-002': /石灰水/, 'kagaku-004': /におい|アルカリ性/, 'kagaku-009': /二酸化炭素が発生|二酸化炭素を発生/, 'kagaku-010': /水素を発生|水素が発生/,
  'kagaku-012': /空気の|空気に、/, 'kagaku-013': /磁石/, 'kagaku-034': /元素記号|Na(?![A-Z⁺])/, 'kagaku-037': /単体/, 'kagaku-038': /化合物/,
  'kagaku-039': /混合物/, 'kagaku-040': /分子/, 'kagaku-044': /酸素と.{0,5}結びつ/, 'kagaku-046': /電気分解|−極|陰極/,
  'seibutsu-001': /種子にな/, 'seibutsu-002': /果実/, 'seibutsu-007': /光合成/, 'seibutsu-015': /柱頭/, 'seibutsu-019': /アンモニア|尿素/, 'seibutsu-026': /かべが/, 'seibutsu-034': /魚類|水にとけ/,
  'seibutsu-044': /ひも/, 'seibutsu-046': /核/, 'seibutsu-049': /同じ個体|めしべ/, 'seibutsu-050': /何代|代を重ね/, 'seibutsu-056': /有機物|光合成/,
  'chigaku-002': /深い所|深成岩/, 'chigaku-056': /液体の水|海がある/, 'chigaku-060': /いちばん大き|最大/
};
(function () {
  const used = {}, tused = {};
  JS.units.forEach((u) => {
    const ansOf = {};
    if (u.id === 'hinshi') return;   // 品詞の名前は、何度も正解になる(下の「国語: 品詞・文学史」で確かめる)
    if (u.items[0].go) return;   // 熟語・ことわざは、穴の一字ではなく、言葉ごと比べる(下の「国語: 熟語・ことわざ」)
    u.items.forEach((a) => {
      if (KUMI.includes(a.ans)) return;   // 音と訓の組み合わせは、答えが4種類しかない(下で2問ずつかを確かめる)
      if (ansOf[a.ans]) fail(a.id, '正解が同じ問題がある: ' + ansOf[a.ans]);
      ansOf[a.ans] = a.id;
      if (u.field === 'eigo') return;   // 英語は、手がかりの言葉といっしょに出てくるときだけ調べる(下の「英語」)
      if (u.formByNo[a.form].name === '計算') return;   // 計算の答えの数は、ほかの問題に出てきても手がかりにならない
      const words = a.ans.replace(/\(.*?\)/g, '').split(/ ― | → |、/).map((s) => s.replace(/^(暖流|寒流|扇状地|三角州)は/, '').replace(/(大陸|農業|現象|海岸|山脈)$/, ''));
      u.items.forEach((b) => {
        if (a === b) return;
        // 漢字の書きは、使い分けを理由に書く(先生の指示)ので、同じ選択肢の組の問題の理由に、正解の言葉が出てくるのはよい
        const text = b.q + (u.id === 'kaki' && b.others.some((o) => o[0] === a.ans) ? '' : b.why) + ((b.fig || '').match(/aria-label="([^"]*)"/) || ['', ''])[1];
        if (!words.every((w) => text.includes(w))) return;
        if (TEGAKARI[a.id]) { tused[a.id] = 1; if (!TEGAKARI[a.id].test(text)) return; }
        const k = a.id + ' < ' + b.id;
        used[k] = 1;
        if (!MORE_OK[k]) fail(k, '正解の言葉(' + words.join('・') + ')が、ほかの問題の文に出てくる');
      });
    });
  });
  Object.keys(TEGAKARI).forEach((k) => { if (!tused[k]) fail(k, 'TEGAKARI に、いらない行がある'); });
  Object.keys(MORE_OK).forEach((k) => { if (!used[k]) fail(k, 'MORE_OK に、いらない行がある'); });
})();

// 国語: 2つの単元で同じ語を使わない(片方で聞く語が、もう片方の例文・選択肢・理由に出てこない)。形3 は組み合わせごとに2問ずつ
(function () {
  const Y = JS.unitById.yomi, K = JS.unitById.kaki, naka = (it) => it.q.match(/〔([^〔〕]+)〕/)[1];
  const mieru = (it) => [it.q, it.ans, it.why].concat(it.others.map((o) => o[0])).join('\n');
  Y.items.forEach((a) => K.items.forEach((b) => { if (mieru(b).includes(naka(a))) fail(a.id + ' と ' + b.id, '読みで聞く語が、書きの問題に出てくる: ' + naka(a)); }));
  K.items.forEach((a) => Y.items.forEach((b) => { if (mieru(b).includes(a.ans)) fail(a.id + ' と ' + b.id, '書きで聞く語が、読みの問題に出てくる: ' + a.ans); }));
  const go = Y.items.map(naka); if (new Set(go).size !== go.length) fail('yomi', '同じ語を2回聞いている');
  if (!same(count(Y.items.filter((it) => it.form === 3), (it) => it.ans), Object.fromEntries(KUMI.map((s) => [s, 2])))) fail('yomi', '音と訓の組み合わせが2問ずつでない');
  // 画面: 書きだけ、選択肢の字が大きく、結果に一言が出る
  if (!K.big || Y.big || K.note !== '本番は書いて答えることも多いので、まちがえた字は紙に書いて練習しよう。' || Y.note) fail('国語', '字の大きさか、結果の画面の一言がちがう');
  const app = read('core/app.js');
  if (!app.includes("S.unit.big ? ' big'") || !app.includes('S.unit.note')) fail('core/app.js', '字の大きさ・結果の画面の一言を出していない');
  if (JS.build(K.items[0], SPI.rng(1)).text.split('<u class="gu">').length !== 2) fail('国語', '例文の下線が画面に出ない');
  if (JS.groups(true, TODAY)[0].field.id !== 'kokugo') fail('一覧', '国語が社会の上にない');
})();

// 国語: 熟語・ことわざ(2026-12-24 先生の指示)。聞いている言葉が、国語のほかの問題の「生徒に見える文」(選択肢もふくむ)に出てこない。
// SPIの言語「語句の意味」(goku)で正解になっている言葉・問いの言葉は出さない
(function () {
  load('gengo/03-goku.js');
  const kokugo = [].concat(...JS.units.filter((u) => u.field === 'kokugo').map((u) => u.items)), go = kokugo.filter((it) => it.go), seen = {};
  const mieru = (it) => [it.q, it.ans, it.why].concat(it.others.map((o) => o[0])).join('\n');
  const goku = GG.unitById.goku.items.map((it) => (it.form < 3 ? it.ans : it.word || it.q || it.stem || ''));
  if (goku.some((s) => !str(s))) fail('goku', '語句の意味の、聞いている言葉が読めない');
  go.forEach((a) => {
    if (seen[a.go]) fail(a.id, '同じ言葉を聞いている: ' + seen[a.go]);
    seen[a.go] = a.id;
    const forms = [a.go, a.q.includes('□') ? umeru(a, a.ans) : sen1(a)].concat(a.go.length > 5 ? [a.go.slice(0, -1)] : []);
    kokugo.forEach((b) => { if (a !== b && forms.some((s) => mieru(b).includes(s))) fail(a.id + ' < ' + b.id, '聞いている言葉が、ほかの問題に出てくる: ' + a.go); });
    goku.forEach((s) => { if (forms.some((f) => s.includes(f) || f.includes(s))) fail(a.id, 'SPIの言語「語句の意味」で聞いている言葉: ' + s); });
  });
  const n = count(JS.unitById.jukugo.items.filter((it) => it.form === 1), (it) => it.ans);
  if (KUMITATE.some((s) => !(n[s] >= 3))) fail('jukugo', '組み立ての4種類が、3問以上ずつでない');
})();

// 国語: 品詞・文学史(2026-12-24)
(function () {
  const H = JS.unitById.hinshi.items, B = JS.unitById.bungaku.items, f = (L, n) => L.filter((it) => it.form === n);
  if (f(H, 1).map((it) => it.ans).sort().join() !== HINSHI.slice().sort().join()) fail('hinshi', '形1 が、10品詞を1問ずつになっていない');
  if (HINSHI.some((s) => !f(H, 2).some((it) => it.ans === s))) fail('hinshi', '形2 に出てこない品詞がある');
  const sen = f(H, 2).concat(f(H, 4)).map(sen1); if (new Set(sen).size !== sen.length) fail('hinshi', '同じ言葉を2回聞いている');
  // 理由と問いの文に、形2 で聞く「言葉と品詞」の答えが出てこない(その問題をのぞく)
  f(H, 2).forEach((a) => H.forEach((b) => { if (a !== b && (b.q + b.why).includes('「' + sen1(a) + '」') && (b.q + b.why).includes(a.ans)) fail(a.id + ' < ' + b.id, '聞いている言葉と品詞が、ほかの問題の文に出てくる'); }));
  if (!same(count(f(B, 1), (it) => it.ans.slice(-1)), KISETSU)) fail('bungaku', '季節ごとの数がちがう');
  const shimo = f(B, 2).map((it) => it.ans); f(B, 2).forEach((it) => it.others.forEach((o) => { if (shimo.includes(o[0])) fail(it.id, 'ほかの問題の正解の下の句が、選択肢にある'); }));
})();

// 英文法・熟語と会話の、聞いている言い方(2026-12-24 先生の指示「前の3単元の単語や例文と、答えを教え合わないようにする」)
const KAGI = {
  'eibunpou-001': /mustn't|must not/i, 'eibunpou-003': /must be/i, 'eibunpou-004': /\b(have|has|had) to\b/i, 'eibunpou-005': /\b(am|is|are) going to\b/i, 'eibunpou-006': /May I/,
  'eibunpou-007': /should/i, 'eibunpou-008': /\bmay (?!I)/i, 'eibunpou-010': /didn't/i, 'eibunpou-011': /how many/i, 'eibunpou-012': /where do/i, 'eibunpou-013': /what time/i,
  'eibunpou-014': /\bWhose \w+ is/, 'eibunpou-015': /When is/, 'eibunpou-016': /Who is/, 'eibunpou-017': /Which do/, 'eibunpou-018': /How do you/, 'eibunpou-019': /how long/i,
  'eibunpou-020': /enjoy\w* \w+ing/i, 'eibunpou-021': /(boy|girl|man|woman|dog) \w+ing /i, 'eibunpou-022': /(letter|book|picture) \w+(en|ed) /i, 'eibunpou-023': /friend who\b/i,
  'eibunpou-024': /\b(happy|glad|sad|sorry) to\b/i, 'eibunpou-025': /\b(easy|hard|difficult|fun) to\b/i, 'eibunpou-026': /something to/i, 'eibunpou-027': /\bwhich (is|was|goes|\w+s)\b/i,
  'eibunpou-028': /decide/i, 'eibunpou-030': /want(ed)? to/i, 'eibunpou-031': /(book|bag|pen|picture|cake|bus) that I/i, 'eibunpou-032': /friend whose/i, 'eibunpou-033': /\bfor \w+ing\b/i, 'eibunpou-034': /how to/i,
  'eibunpou-035': /(ask|tell|told)\w* (him|her|me|them) to/i, 'eibunpou-036': /\bis as \w+ as\b/i, 'eibunpou-037': /the (high|tall|long|old|new|big|small|fast)est/i, 'eibunpou-038': /Don't/, 'eibunpou-039': /\bBe \w+/,
  'eibunpou-040': /much \w+er\b/i, 'eibunpou-041': /was built/i, 'eibunpou-042': /When was/, 'eibunpou-043': /better than/i, 'eibunpou-044': /the best/i, 'eibunpou-045': /younger/i,
  'eibunpou-047': /most popular/i, 'eibunpou-048': /longer than/i, 'eibunpou-049': /(ed|en|made|built) by\b/i, 'eibunpou-050': /\bis \w+ed every/i, 'eibunpou-051': /not as/i,
  'eibunpou-052': /Let's \w/, 'eibunpou-053': /was \w+ing/i, 'eibunpou-054': /Did you/, 'eibunpou-055': /not going to/i, 'eibunpou-056': /ever been/i, 'eibunpou-057': /gave/i,
  'eibunpou-058': /have never/i, 'eibunpou-059': /are you \w+ing/i, 'eibunpou-060': /haven't/i, 'eibunpou-061': /I thought/i, 'eibunpou-062': /\byet\b/i, 'eibunpou-063': /were you/i,
  'eibunpou-064': /since/i, 'eibunpou-065': /studies/i, 'eibunpou-066': /will \w+ tomorrow/i, 'eibunpou-067': /already/i, 'eibunpou-068': /for \w+ years/i, 'eibunpou-069': /when I was/i,
  'eibunpou-070': /\bif\b/i, 'eijukugo-001': /There is/, 'eijukugo-002': /There are/, 'eijukugo-003': /kind of/i, 'eijukugo-004': /g[ia]ve up/i, 'eijukugo-005': /care of/i,
  'eijukugo-006': /g[eo]t up/i, 'eijukugo-007': /\b(my|your|his|her) best\b/i, 'eijukugo-008': /a lot of/i, 'eijukugo-009': /a good time/i, 'eijukugo-010': /forward to/i,
  'eijukugo-011': /for example/i, 'eijukugo-012': /are there/i, 'eijukugo-013': /afraid of/i, 'eijukugo-014': /instead/i, 'eijukugo-015': /look\w* for\b/i, 'eijukugo-016': /good at/i,
  'eijukugo-017': /interested in/i, 'eijukugo-018': /wait\w* for/i, 'eijukugo-019': /turn off/i, 'eijukugo-020': /put on/i, 'eijukugo-021': /take off/i, 'eijukugo-022': /arrive\w* at/i,
  'eijukugo-023': /because of/i, 'eijukugo-024': /in front of/i, 'eijukugo-025': /late for/i, 'eijukugo-026': /both/i, 'eijukugo-027': /\bso \w+ that/i, 'eijukugo-028': /too \w+ to\b/i,
  'eijukugo-029': /as soon as/i, 'eijukugo-030': /proud/i, 'eijukugo-031': /part in/i, 'eijukugo-032': /each other/i, 'eijukugo-033': /pardon/i, 'eijukugo-034': /you're welcome/i,
  'eijukugo-035': /see you\b/i, 'eijukugo-036': /I see\./, 'eijukugo-037': /too bad/i, 'eijukugo-038': /just a moment/i, 'eijukugo-039': /would you like/i, 'eijukugo-040': /get to\b/i,
  'eijukugo-041': /how much/i, 'eijukugo-042': /to go\?/i, 'eijukugo-043': /what's wrong/i, 'eijukugo-044': /that's right/i, 'eijukugo-045': /sounds good/i, 'eijukugo-046': /really\?/i,
  'eijukugo-047': /could you/i, 'eijukugo-048': /May I/, 'eijukugo-049': /shall I/i, 'eijukugo-050': /shall we/i, 'eijukugo-051': /why don't we/i, 'eijukugo-052': /nice to meet/i,
  'eijukugo-053': /May I help/i, 'eijukugo-054': /here you are/i, 'eijukugo-055': /speaking\./i, 'eijukugo-056': /leave a message/i, 'eijukugo-057': /how about/i, 'eijukugo-058': /excuse me/i,
  'eijukugo-059': /you too/i, 'eijukugo-060': /just looking/i
};
const KAGI_NASHI = ['eibunpou-002', 'eibunpou-009', 'eibunpou-029', 'eibunpou-046'];   // can・Does・目的の to・言いかえの文は、ほかの文にもふつうに出てくる
const KAGI_OK = {   // どれも、先生が決めた題材どうし
  'eibunpou-001 < eibunpou-046': '言いかえの問題の、もとの文。001 は日本語訳から選ぶ',
  'eibunpou-038 < eibunpou-046': '言いかえの問題の、正解の文。038 は「〜してはいけない」の命令文の形を聞く',
  'eibunpou-006 < eijukugo-048': 'May I を、文法は言いかえ、会話は場面で聞く',
  'eibunpou-006 < eijukugo-053': 'May I help you? は、店の人の決まった言い方',
  'eijukugo-048 < eibunpou-006': 'May I を、文法は言いかえ、会話は場面で聞く',
  'eijukugo-048 < eijukugo-053': 'May I help you? は、店の人の決まった言い方',
  'eibunpou-011 < eijukugo-012': '012 は、are there の語順を聞く',
  'eijukugo-002 < eijukugo-012': '012 は、疑問文の語順を聞く',
  'eibunpou-034 < eijukugo-040': '040 は、get to の to を聞く',
  'eibunpou-043 < gairaigo-044': 'ことわざは意味、文法は語順を聞く',
  'eibunpou-060 < eibunpou-062': '062 は、yet の場所と語順を聞く',
};
const EIGO_OK = { 'eitango-011 < gairaigo-025': '先生が決めた題材どうし。renewable energy(再生可能エネルギー)は、正解の言葉そのもの' };
// 英語(2026-12-24 先生の指示)。do や the のような短い語は、ほかの問題にもふつうに出てくるので、正解の言葉と「手がかりの言葉」が、
// ほかの問題の生徒に見える文にいっしょに出てくるときだけ、答えのもれにする。手がかりは、下線の語・聞いている語(問題文)。発音は、正解の語が出てくるだけで、もれにする。
// 国語で聞いている熟語・ことわざは、英語の問題(選択肢もふくむ)に書かない
(function () {
  const go = [].concat(...['jukugo', 'kotowaza'].map((id) => JS.unitById[id].items)).map((it) => [it.id, [it.go, it.q.includes('□') ? umeru(it, it.ans) : sen1(it)].concat(it.go.length > 5 ? [it.go.slice(0, -1)] : [])]);
  JS.units.filter((u) => u.field === 'eigo').forEach((u) => {
    const bun = (it) => bare([it.ask || '', it.q, it.why].join('\n'));
    u.items.forEach((a) => {
      const te = u.id === 'hatsuon' ? [''] : (sen1(a) ? [sen1(a)] : a.q.split('\n').pop().replace(/― \( +\)/, '').replace(/\(.*?\)/g, '').split(/・/)).map((t) => t.trim()).filter(Boolean);
      (u.id === 'eitango' || u.id === 'gairaigo' ? [].concat(...JS.units.filter((v) => v.field === 'eigo').map((v) => v.items)) : u.items).forEach((b) => {
        if (a !== b && fukumu(bun(b), bare(a.ans)) && te.some((t) => !t || fukumu(bun(b), t)) && !EIGO_OK[a.id + ' < ' + b.id]) fail(a.id + ' < ' + b.id, '正解の言葉が、手がかりの言葉といっしょに、ほかの問題の文に出てくる: ' + bare(a.ans));
      });
      const mieru = [a.ask || '', a.q, a.why, a.ans].concat(a.others.map((o) => o[0])).join('\n');
      go.forEach(([id, f]) => { if (f.some((t) => mieru.includes(t))) fail(id + ' < ' + a.id, '国語で聞いている言葉が、英語の問題に出てくる: ' + f[0]); });
    });
  });
  // 英文法・熟語と会話: その問題で聞いている言い方(KAGI)が、英語のほかの問題(5単元とも)の、正解を入れた文・理由に出てこない
  // 手がかりにならないと確かめたものだけ、KAGI_OK に理由つきで書く
  const eigo = [].concat(...JS.units.filter((u) => u.field === 'eigo').map((u) => u.items)), okUsed = {};
  const kansei = (it) => bare([it.ask || '', /\( +\)/.test(it.q) ? it.q.replace(/\( +\)/, it.ans) : it.q + '\n' + it.ans, it.why].join('\n'));
  eigo.filter((a) => /^(eibunpou|eijukugo)/.test(a.id)).forEach((a) => {
    if (!KAGI[a.id]) { if (!KAGI_NASHI.includes(a.id)) fail(a.id, 'KAGI(聞いている言い方)がない'); return; }
    if (!KAGI[a.id].test(kansei(a))) fail(a.id, 'KAGI が、その問題の文に合わない');
    eigo.forEach((b) => {
      if (a === b || !KAGI[a.id].test(kansei(b))) return;
      const k = a.id + ' < ' + b.id;
      if (KAGI_OK[k]) okUsed[k] = 1; else fail(k, '聞いている言い方が、ほかの問題の文に出てくる: ' + kansei(b).match(KAGI[a.id])[0]);
    });
  });
  Object.keys(KAGI_OK).forEach((k) => { if (!okUsed[k]) fail(k, 'KAGI_OK に、いらない行がある'); });
  if (JS.units.map((u) => u.field).filter((f, i, L) => f !== L[i - 1]).join() !== 'kokugo,shakai,eigo,rika') fail('一覧', '分野の順がちがう');
})();

/* ---- 2. 選択肢のまぜ方: 正解はちょうど1つで、ア〜エのどの位置にも 20〜30% ---- */
JS.units.forEach((u) => u.items.forEach((it) => {
  const pos = [0, 0, 0, 0], N = RUNS * 2;
  for (let s = 1; s <= N; s++) {
    const q = JS.build(it, SPI.rng(s));
    const ok = q.choices.filter((c) => c.ok);
    if (q.choices.length !== 4 || ok.length !== 1 || ok[0].text !== it.ans || !q.choices[q.answerIndex].ok) fail(it.id, '正解の選択肢がちがう');
    if (new Set(q.choices.map((c) => c.text)).size !== 4) fail(it.id, '画面の選択肢が重なっている');
    pos[q.answerIndex]++;
  }
  pos.forEach((n, i) => { if (n / N < 0.2 || n / N > 0.3) fail(it.id, JS.LETTERS[i] + ' の位置が ' + (100 * n / N).toFixed(1) + '%'); });
}));

/* ---- 3. 1回10問の組み方。ためし用の単元(20問。形は4つ)を使う ---- */
const mk = (n, f) => Array.from({ length: n }, (_, i) => Object.assign({ id: 'tameshi-' + String(i + 1).padStart(3, '0'), form: i % 4 + 1, checked: { ai: '2026-12-23' } }, f ? f(i) : {}));
const T = (items) => ({ id: 'tameshi', items: items, forms: [1, 2, 3, 4].map((f) => ({ form: f, name: String(f) })) });
const idsOf = (a, b) => mk(20).slice(a, b).map((it) => it.id);
const plan = (items, opt, s) => JS.planSession(T(items), SPI.rng(s), Object.assign({ day: TODAY }, opt));
for (let s = 1; s <= RUNS; s++) {
  const chk = (name, p, n, missN) => {
    if (p.length !== n) fail(name, p.length + '問になった(' + n + '問のはず)');
    if (new Set(p.map((x) => x.item.id)).size !== p.length) fail(name, '同じ問題が2回出た');
    const m = p.map((x) => x.miss);
    if (m.filter(Boolean).length !== missN) fail(name, '前にまちがえた問題が ' + m.filter(Boolean).length + '問(' + missN + '問のはず)');
    if (m.lastIndexOf(true) >= missN) fail(name, '前にまちがえた問題が先に出ていない');
  };
  let p = plan(mk(20), {}, s);
  chk('はじめて', p, 10, 0);
  if (Math.min(...[1, 2, 3, 4].map((f) => p.filter((x) => x.item.form === f).length)) < 2) fail('はじめて', '形がかたよった');
  // 10問出して3問まちがい → 3問が先、残り7問は全部まだ出していない問題
  p = plan(mk(20), { seen: idsOf(0, 10), miss: idsOf(2, 5) }, s);
  chk('まちがい3問', p, 10, 3);
  if (p.slice(0, 3).map((x) => x.item.id).join() !== idsOf(2, 5).join()) fail('まちがい3問', '古いものから出ていない');
  if (p.slice(3).some((x) => idsOf(0, 10).includes(x.item.id))) fail('まちがい3問', 'まだ出していない問題があるのに、出した問題を選んだ');
  // まちがい8問でも、先に出すのは5問まで
  p = plan(mk(20), { seen: idsOf(0, 10), miss: idsOf(0, 8) }, s);
  chk('まちがい8問', p, 10, 5);
  // 全部出したあと: 最近出した10問は選ばない
  p = plan(mk(20), { seen: idsOf(0, 20), miss: [] }, s);
  chk('全部出したあと', p, 10, 0);
  if (p.some((x) => idsOf(10, 20).includes(x.item.id))) fail('全部出したあと', '最近出した問題を選んだ');
  // 足りないとき: 5問をこえてよい(20問中17問まちがい → まちがい以外は3問しかない)
  p = plan(mk(20), { seen: idsOf(0, 17), miss: idsOf(0, 17) }, s);
  chk('まちがい17問', p, 10, 7);
  // 問題が10問ない単元
  chk('6問の単元', plan(mk(6), { seen: idsOf(0, 6), miss: idsOf(0, 1) }, s), 6, 1);
  // 未確認・保留・期限切れは出ない(まちがいの記録に残っていても出ない)
  const bad = mk(20, (i) => (i < 3 ? { checked: {} } : i < 6 ? { horyu: '理由' } : i < 9 ? { until: '2020-03-31' } : i < 11 ? { until: TODAY } : {}));
  p = plan(bad, { miss: idsOf(0, 9) }, s);
  chk('出せない問題', p, 10, 0);
  if (p.some((x) => idsOf(0, 9).includes(x.item.id))) fail('出せない問題', '未確認・保留・期限切れの問題が出た');
  if (s === 1) {
    if (JS.available(T(bad), false, TODAY).length !== 11) fail('期限', '期限の日の当日に出ていない');
    if (JS.available(T(bad), false, '2999-01-01').length !== 9) fail('期限', '期限を過ぎた問題が残っている');
    if (JS.available(T(bad), true, TODAY).length !== 20) fail('先生用', '?all=1 で全部の問題が出ていない');
  }
}
// 本物の単元で、記録を付けながら続けて解く(3問に1問まちがえる): 出せない問題が出ない、先に出すのは5問まで
JS.units.forEach((u) => {
  const pool = JS.available(u, false, TODAY).map((it) => it.id), ls = memStorage(), st = SPI.joushikiStore;
  if (!pool.length) return;
  for (let s = 1; s <= RUNS; s++) {
    const p = JS.planSession(u, SPI.rng(s), { day: TODAY, miss: st.miss(ls, u.id), seen: st.recent(ls, u.id) });
    const m = p.filter((x) => x.miss).length;
    if (p.length !== Math.min(10, pool.length)) fail(u.id, '1回の問題の数がちがう');
    if (m > JS.MISS_MAX && pool.length - st.miss(ls, u.id).length >= 10 + JS.MISS_MAX) fail(u.id, '前にまちがえた問題が5問をこえた');
    p.forEach((x, i) => {
      if (!pool.includes(x.item.id)) fail(u.id, '出してはいけない問題が出た: ' + x.item.id);
      st.seen(ls, u.id, x.item.id, u.items.length);
      st.mark(ls, u.id, x.item.id, (i + s) % 3 !== 0);
    });
  }
});
// 問題のない単元・分野は一覧に出ない
(function () {
  JS.units.push({ id: 'kara', field: 'jiji', name: 'から', forms: [], items: mk(3, () => ({ horyu: '理由' })) });
  const g = JS.groups(false, TODAY);
  if (g.some((x) => x.field.id === 'jiji')) fail('一覧', '出せる問題のない単元が出ている');
  if (g.some((x) => !x.units.length)) fail('一覧', '単元のない分野が出ている');
  JS.units.pop();
})();

/* ---- 4. 記録(非言語・言語と分ける) ---- */
(function () {
  const st = SPI.joushikiStore, ls = memStorage();
  if (SPI.JOUSHIKI_STORE_KEY !== 'spi-drill-joushiki-records' || st.key !== SPI.JOUSHIKI_STORE_KEY) fail('記録', '一般常識の保存名がちがう');
  if (SPI.STORE_KEY !== 'spi-drill-records' || SPI.GENGO_STORE_KEY !== 'spi-drill-gengo-records') fail('記録', '非言語・言語の保存名が変わっている');
  st.answer(ls, 'chiri', true, '2026-12-23'); st.answer(ls, 'chiri', false, '2026-12-23'); st.finish(ls, 'chiri', '2026-12-23');
  const u = st.load(ls).units.chiri;
  if (u.asked !== 2 || u.correct !== 1 || u.plays !== 1) fail('記録', '回数・正答数が合わない');
  ['a', 'b', 'c'].forEach((id) => st.mark(ls, 'chiri', id, false));
  st.mark(ls, 'chiri', 'a', false);
  if (st.miss(ls, 'chiri').join() !== 'b,c,a') fail('記録', 'まちがえた問題の覚え方がちがう');
  st.mark(ls, 'chiri', 'c', true); st.mark(ls, 'chiri', 'x', true);
  if (st.miss(ls, 'chiri').join() !== 'b,a') fail('記録', '正解した問題が消えていない');
  if (Object.keys(ls._m).join() !== SPI.JOUSHIKI_STORE_KEY) fail('記録', 'ほかの保存名に書いた: ' + Object.keys(ls._m).join());
  const ls2 = memStorage();
  ls2.setItem(SPI.JOUSHIKI_STORE_KEY, '{こわれている');
  if (st.miss(ls2, 'chiri').length || ls2.getItem(SPI.JOUSHIKI_STORE_KEY + '_broken') !== '{こわれている') fail('記録', 'こわれた記録を取っておいていない');
})();

/* ---- 5. ファイルと読みこみ ---- */
(function () {
  const files = [];
  fs.readdirSync(path.join(ROOT, 'joushiki')).forEach((dir) => fs.readdirSync(path.join(ROOT, 'joushiki', dir)).forEach((f) => files.push('joushiki/' + dir + '/' + f)));
  if (files.sort().join() !== JS.FILES.slice().sort().join()) fail('ファイル', 'joushiki/ のファイルと core/joushiki.js の FILES がちがう');
  JS.units.forEach((u) => { if (!JS.FILES.includes('joushiki/' + u.field + '/' + u.id + '.js')) fail('ファイル', u.id + ' の置き場所が分野とちがう'); });
  if (/joushiki/.test(read('index.html'))) fail('index.html', '一般常識を最初から読みこんでいる(開いたときだけ読みこむ)');
  const app = read('core/app.js'), sw = app.match(/JOUSHIKI_KOUKAI = (true|false);/g) || [];
  if (sw.length !== 1) fail('core/app.js', '公開の切りかえ(JOUSHIKI_KOUKAI)が1か所でない');
  else console.log('「一般常識」のタブ: ' + (/true/.test(sw[0]) ? '全員に見える(公開中)' : '試作中(index.html#joushiki で開いたときだけ)'));
  if (!app.includes("loadScript('core/joushiki.js'")) fail('core/app.js', 'core/joushiki.js を読みこんでいない');
})();

/* ---- 結果 ---- */
console.log('一般常識(種 1〜' + RUNS + ')');
console.table(rows);
if (fails) {
  console.log('\n失敗 ' + fails + ' 件:');
  Object.keys(failMsgs).slice(0, 60).forEach((k) => console.log('  ✗ ' + k + (failMsgs[k] > 1 ? ' ×' + failMsgs[k] : '')));
  process.exit(1);
}
console.log('\nすべて合格');
