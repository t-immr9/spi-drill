/* 言語の問題から「抜き取り」の問題を選ぶ(2026-12-19 先生の指示)。
   使い方: node tools/nukitori.js        … 7単元すべての抜き取りを選び直す(何度実行しても同じ結果)
           node tools/nukitori.js --kotei … 今の要確認・抜き取りを固定する(国語科に渡すとき。下の「固定」)
   決まり:
   - 単元ごとに、「要確認」(youkakunin)でも「保留」(horyu)でもない問題から、1割(少なくとも5問)をくじで選び、nukitori: true を付ける。
   - くじの種は決まった数(SEED と単元の ID から作る)。問題を足したり要確認を変えたりしない限り、毎回同じ問題が選ばれる。
   - 長文の読み取り(choubun)は文章ごとに選ぶ。1文章 = 5問として数え、1割・5問以上になるだけの文章を選ぶ。
   - この道具は確認の記録(checked)・保留(horyu)を変えない。記録は tools/kakunin.js で付ける。
   - tsuika: true は、固定した抜き取りを変えずに、2026-12-22 に足した分(担当者が見る一覧 review.html?gengo=nukitori 用)。
     この道具は tsuika を変えない(選び直して抜き取りになった問題からは外す)。
   gengo/<番号>-<単元ID>.js の「id: '…', checked: …,」の行だけを書きかえる。 */
'use strict';
const fs = require('fs');
const path = require('path');

const SEED = 20261219;
const DIR = path.join(__dirname, '..', 'gengo');
const PER = { choubun: 5 };   // 1つの束が何問か

function rng(seed) {   // mulberry32
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedOf(unit) {
  let h = SEED;
  for (const c of unit) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return h;
}
// 何束選ぶか: 要確認でない問題(問数)の1割、少なくとも5問。束が5問なら束の数に直す
function howMany(unit, nFree) {
  const per = PER[unit] || 1;
  const q = Math.max(5, Math.ceil(nFree * per / 10));
  return Math.min(nFree, Math.ceil(q / per));
}

const LINE = /\{ id: '([a-z]+-\d{3})', checked: \{[^}]*\},( horyu: '[^']*',)?( youkakunin: '[^']*',)?( nukitori: true,)?/;

/* 固定(2026-12-19 先生の指示): 国語科に印刷を渡してから返ってくるまでは、抜き取りを選び直さない。
   node tools/nukitori.js --kotei で、今の要確認・抜き取りの番号を tools/nukitori-kotei.json に書き、固定する。
   このファイルがあるあいだ、この道具は選び直さずに止まる。固定を解く(ファイルを消す)のは、先生の指示のあとだけ。 */
const KOTEI = path.join(__dirname, 'nukitori-kotei.json');
function current() {
  const r = { youkakunin: [], nukitori: [] };
  fs.readdirSync(DIR).filter((f) => /^\d\d-[a-z]+\.js$/.test(f)).sort().forEach((f) => {
    fs.readFileSync(path.join(DIR, f), 'utf8').split('\n').forEach((l) => {
      const m = l.match(LINE);
      if (!m) return;
      if (m[3]) r.youkakunin.push(m[1]);
      if (m[4]) r.nukitori.push(m[1]);
    });
  });
  return r;
}
if (process.argv.includes('--kotei')) {
  if (fs.existsSync(KOTEI)) { console.log('もう固定しています: ' + KOTEI); process.exit(1); }
  const c = current();
  const d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  fs.writeFileSync(KOTEI, JSON.stringify({
    note: '国語科に印刷(review.html?gengo=all&shibori=1)を渡したときの、要確認と抜き取りの問題。返ってくるまでは抜き取りを選び直さない。固定を解く(このファイルを消す)のは先生の指示のあとだけ。',
    date: day, youkakunin: c.youkakunin, nukitori: c.nukitori
  }, null, 2) + '\n', 'utf8');
  console.log('固定しました(' + day + '): 要確認 ' + c.youkakunin.length + '・抜き取り ' + c.nukitori.length + '(番号の数。長文は文章の数)');
  process.exit(0);
}
if (fs.existsSync(KOTEI)) {
  const k = JSON.parse(fs.readFileSync(KOTEI, 'utf8'));
  console.log('抜き取りは ' + k.date + ' から固定しています(国語科に渡したもの)。選び直しません。\n' +
    '固定を解くのは先生の指示のあとだけです(tools/nukitori-kotei.json を消してから実行)。');
  process.exit(1);
}
const out = [];
fs.readdirSync(DIR).filter((f) => /^\d\d-[a-z]+\.js$/.test(f)).sort().forEach((f) => {
  const unit = f.replace(/^\d\d-|\.js$/g, '');
  const p = path.join(DIR, f);
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  const items = [];
  lines.forEach((l, i) => {
    const m = l.match(LINE);
    if (m && m[1].indexOf(unit + '-') === 0) items.push({ i, id: m[1], hor: !!m[2], you: !!m[3] });
  });
  // いったん抜き取りの印を外す
  items.forEach((it) => { lines[it.i] = lines[it.i].replace(' nukitori: true,', ''); });
  const free = items.filter((it) => !it.you && !it.hor);
  const k = howMany(unit, free.length);
  // 決まった種で並べかえて、前から k 個
  const r = rng(seedOf(unit));
  const order = free.map((it) => ({ it, key: r() })).sort((a, b) => a.key - b.key).slice(0, k).map((x) => x.it);
  order.sort((a, b) => a.i - b.i).forEach((it) => {
    lines[it.i] = lines[it.i].replace(/(checked: \{[^}]*\},)/, '$1 nukitori: true,').replace(' tsuika: true,', '');
  });
  fs.writeFileSync(p, lines.join('\n'), 'utf8');
  const per = PER[unit] || 1;
  out.push({ 単元: unit, 全問: items.length * per, '要確認・保留': (items.length - free.length) * per,
    抜き取り: k * per, 番号: order.map((it) => it.id.replace(/^[a-z]+-/, '')).join(' ') });
});
console.table(out);
