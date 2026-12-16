/* 自動テスト: node tests/check.js
   各型を種 1〜1000 で作り、正解・選択肢・数の自然さ・正解の位置の偏りを確かめる(CLAUDE.md の「テスト」)。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const RUNS = Number(process.env.RUNS || 1000);
const CORE = ['core/rng.js', 'core/frac.js', 'core/engine.js', 'core/store.js'];
const UNIT_FILES = fs.readdirSync(path.join(ROOT, 'units')).filter((f) => /^\d\d-.+\.js$/.test(f)).sort();

function load(rel) { vm.runInThisContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { filename: rel }); }
CORE.forEach(load);
UNIT_FILES.forEach((f) => load('units/' + f));
const SPI = globalThis.SPI;
const F = SPI.F;

let fails = 0;
const failMsgs = {};
function fail(where, msg) {
  fails++;
  const k = where + ': ' + msg;
  failMsgs[k] = (failMsgs[k] || 0) + 1;
}
function plain(html) { return String(html).replace(/<[^>]*>/g, ' '); }
const BAD = /NaN|undefined|Infinity|null|\[object/;

/* ---- 型ごとの検査 ---- */
const rows = [];
SPI.units.forEach((u) => {
  u.types.forEach((t) => {
    const where = u.no + ' ' + u.name + ' / ' + t.name + '(' + t.id + ')';
    const pos = [0, 0, 0, 0, 0];
    let tries = 0, shifted = 0, built = 0, withWrong = 0, withTwo = 0, withThree = 0, ansBiggest = 0, uniqueNum = 0;
    const times = {};
    for (let seed = 1; seed <= RUNS; seed++) {
      let q;
      try { q = SPI.build(t, SPI.rng(seed)); } catch (e) { fail(where, '作れない: ' + e.message); continue; }
      built++;
      tries += q.tries;
      if (q.shifted) shifted++;
      pos[q.answerIndex]++;

      // 1. 別の方法で計算し直した正解と一致する
      const re = t.check(q.p);
      if (!re || !F(re).eq(q.ans)) fail(where, '正解が check と合わない (seed ' + seed + ': ' + q.ans + ' / ' + re + ')');

      // 2. 選択肢5つが重ならない・小さい順
      if (q.choices.length !== 5) fail(where, '選択肢が5つでない');
      const keys = new Set(q.choices.map((c) => c.v.key()));
      const labels = new Set(q.choices.map((c) => c.label));
      if (keys.size !== 5) fail(where, '選択肢の値が重なっている (seed ' + seed + ')');
      if (labels.size !== 5) fail(where, '選択肢の表示が重なっている (seed ' + seed + ')');
      for (let i = 1; i < q.choices.length; i++) {
        if (!q.choices[i - 1].v.lt(q.choices[i].v)) fail(where, '小さい順に並んでいない (seed ' + seed + ')');
      }

      // 3. 正解がちょうど1つ
      const oks = q.choices.filter((c) => c.ok);
      if (oks.length !== 1) fail(where, '正解の選択肢が1つでない');
      else if (!oks[0].v.eq(q.ans) || q.choices[q.answerIndex] !== oks[0]) fail(where, '正解の位置がずれている');

      // 4. 数が自然・選択肢に使えない値がない・5けたまで
      q.choices.forEach((c) => {
        if (!t.natural(c.v, q.p)) fail(where, '不自然な値: ' + c.v + ' (seed ' + seed + ')');
        if (c.v.n <= 0) fail(where, '0 以下の選択肢: ' + c.v + ' (seed ' + seed + ')');
        if (q.kind !== 'frac' && !c.v.isInt()) fail(where, '整数でない選択肢: ' + c.v);
      });
      // 目安時間(型ごと。出し方ごとに変えたときはその値)が正の数
      if (!(q.time > 0)) fail(where, '目安時間がない');
      times[q.time] = true;
      (plain(q.text).replace(/,/g, '').match(/\d+(\.\d+)?/g) || []).forEach((s) => {
        if (Number(s) > 99999) fail(where, '問題文の数が5けたをこえる: ' + s);
      });

      // 7. 間違いの値の数(整数は2つまで、分数は3つまで)
      const wset = new Set(q.wrongKeys.map(String));
      const wkey = (c) => (q.kind === 'frac' ? c.v.key() : String(c.v.n));
      const nWrong = q.choices.filter((c) => !c.ok && wset.has(wkey(c))).length;
      if (q.choices.filter((c) => c.from === 'wrong').length !== nWrong) fail(where, '間違いの印と値が合わない (seed ' + seed + ')');
      if (nWrong >= 1) withWrong++;
      if (nWrong >= 2) withTwo++;
      if (nWrong >= 3) withThree++;

      // 8. おかしな文字がない
      if (BAD.test(q.text + q.steps.join(''))) fail(where, '問題文・解き方に NaN など (seed ' + seed + ')');
      if (!q.steps.length) fail(where, '解き方がない');
      // 時刻の分に0を付けない(「10時05分」でなく「10時5分」。2026-12-16 先生の指示)
      if (/時0\d?分/.test(plain(q.text + q.steps.join('') + q.choices.map((c) => c.label).join('')))) fail(where, '時刻の分に0が付いている (seed ' + seed + ')');

      if (q.kind === 'frac') {
        // 分数の答え(CLAUDE.md の「分数の答えの選択肢」)
        q.choices.forEach((c) => {
          if (!(c.v.n > 0 && c.v.n < c.v.d)) fail(where, '0 より大きく 1 より小さくない: ' + c.v);
          if (SPI.gcd(c.v.n, c.v.d) !== 1) fail(where, '約分した形でない: ' + c.v);
          if (c.v.d > 240) fail(where, '分母が 240 をこえる: ' + c.v);
          if (!/class="fr"/.test(c.label)) fail(where, '縦の分数で表示されていない: ' + c.label);
        });
        const dens = q.choices.map((c) => c.v.d).sort((x, y) => y - x);
        if (dens[0] > 3 * dens[1]) fail(where, '1つだけ分母がとびぬけて大きい: ' + q.choices.map((c) => c.v).join(', '));
        if (q.choices.every((c) => c.ok || c.v.d < q.ans.d)) ansBiggest++;
        if (nWrong > 3) fail(where, '間違いの値が4つ以上 (seed ' + seed + ')');
        // 近い分数の分母は、問題の数とその組み合わせ・正解・間違いの分母から
        const poolSet = new Set(t.denoms(q.p).concat([q.ans.d]).concat(q.wrongKeys.map((k) => Number(String(k).split('/')[1]))));
        q.choices.forEach((c) => {
          if (c.from === 'near' && !poolSet.has(c.v.d)) fail(where, '近い分数の分母が問題の数から作られていない: ' + c.v);
          if (c.from === 'near' && (c.v.lt(q.ans.div(F(3))) || q.ans.mul(F(3)).lt(c.v))) fail(where, '近い分数が正解の 1/3〜3 倍の外: ' + c.v);
        });
        // 参考: 正解だけ分子が1、または正解だけ分子が2以上
        const ones = q.choices.filter((c) => c.v.n === 1);
        if ((ones.length === 1 && ones[0].ok) || (ones.length === 4 && q.ans.n !== 1)) uniqueNum++;
        continue;
      }
      if (nWrong > 2) fail(where, '間違いの値が3つ以上 (seed ' + seed + ')');

      // 5. 5つとも近さの範囲の中(刻み・範囲は決まりどおりにここで計算し直す)
      const a = q.ans.n, sp = expectSpread(q.kind, a);
      if (!sp) { fail(where, '答えの種類 kind が決まっていない: ' + q.kind); continue; }
      if (sp.tooRound) fail(where, '丸すぎる正解: ' + a + '(刻み ' + sp.s + ')');
      q.choices.forEach((c) => {
        if (Math.abs(c.v.num() - a) > sp.R + 1e-9) fail(where, '範囲の外の選択肢: ' + c.v + '(正解 ' + a + '、範囲 ±' + sp.R + ')');
      });
      if (q.spread.s !== sp.s) fail(where, '刻みが決まりと違う: ' + q.spread.s + ' / ' + sp.s + '(正解 ' + a + ')');

      // 6. きりのよさがそろっている(刻みで割り切れるかどうかが正解と同じ)
      q.choices.forEach((c) => {
        if ((c.v.n % sp.s === 0) !== (a % sp.s === 0)) fail(where, 'きりのよさがそろっていない: ' + c.v + '(正解 ' + a + '、刻み ' + sp.s + ')');
      });

      // 6b. となりどうしの差がそろっている(いちばん大きい差は、いちばん小さい差の3倍まで)
      const gaps = [];
      for (let i = 1; i < q.choices.length; i++) gaps.push(q.choices[i].v.num() - q.choices[i - 1].v.num());
      if (Math.max(...gaps) > 3 * Math.min(...gaps) + 1e-9) fail(where, '1つだけ離れた選択肢がある: ' + q.choices.map((c) => c.v).join(', '));
    }
    if (t.kind === 'frac' && ansBiggest > built * 0.35) {
      fail(where, '正解が「いちばん大きい分母」の選択肢である割合が 35% をこえる (' + (100 * ansBiggest / built).toFixed(1) + '%)');
    }
    // 10. 正解の位置の偏り(どの位置も 15〜25%)
    pos.forEach((c, i) => {
      const r = c / built;
      if (r < 0.15 || r > 0.25) fail(where, '正解が ' + SPI.LETTERS[i] + ' に入る割合が 15〜25% でない (' + (100 * r).toFixed(1) + '%)');
    });
    rows.push({
      型: u.no + '-' + (t.index + 1) + ' ' + t.name,
      A: pct(pos[0], built), B: pct(pos[1], built), C: pct(pos[2], built), D: pct(pos[3], built), E: pct(pos[4], built),
      '目安(秒)': Object.keys(times).join('・'),
      '作り直し(平均)': built ? (tries / built).toFixed(2) : '-',
      '間違い1つ以上': pct(withWrong, built),
      '間違い2つ以上': pct(withTwo, built),
      '間違い3つ': t.kind === 'frac' ? pct(withThree, built) : '-',
      '正解の分母が最大': t.kind === 'frac' ? pct(ansBiggest, built) : '-',
      '(参考)正解だけ分子の形が違う': t.kind === 'frac' ? pct(uniqueNum, built) : '-'
    });
  });
});
function pct(a, b) { return b ? (100 * a / b).toFixed(1) + '%' : '-'; }

// 刻み・範囲の決まり(CLAUDE.md の「刻み・間隔・近さの範囲」)。engine.js とは別に書く
function expectSpread(kind, a) {
  const MIN = { yen: 10, count: 1, pct: 1, qty: 1, min: 1, sec: 1, conc: 1 };
  if (!(kind in MIN)) return null;
  let z = 0, x = a;
  while (x !== 0 && x % 10 === 0) { x /= 10; z++; }
  const s = kind === 'conc' ? 1 : (kind === 'pct' || kind === 'min' || kind === 'sec') ? (a % 5 === 0 ? 5 : 1) : Math.max(MIN[kind], Math.pow(10, z));
  return { s: s, R: Math.max(a / 4, 4 * s), tooRound: s > MIN[kind] && 4 * s > a / 2 };
}

/* ---- 1回5問の組み方 ---- */
SPI.units.forEach((u) => {
  for (let seed = 1; seed <= RUNS; seed++) {
    const plan = SPI.planSession(u, SPI.rng(seed));
    if (plan.length !== 5) fail('組み方 ' + u.name, '5問でない');
    u.types.forEach((t) => { if (plan.indexOf(t) < 0) fail('組み方 ' + u.name, t.name + ' が出ていない'); });
    for (let i = 1; i < plan.length; i++) if (plan[i - 1].index > plan[i].index) fail('組み方 ' + u.name, '型の番号順でない');
  }
});

/* ---- 単元の ID・型の ID ---- */
const unitIds = new Set();
SPI.units.forEach((u) => {
  if (unitIds.has(u.id)) fail('単元', 'ID が重なっている: ' + u.id);
  unitIds.add(u.id);
  const tids = new Set();
  u.types.forEach((t) => { if (tids.has(t.id)) fail('単元 ' + u.name, '型の ID が重なっている: ' + t.id); tids.add(t.id); });
});

/* ---- 記録 ---- */
function memStorage() {
  const m = {};
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, _m: m };
}
(function () {
  if (!/^spi-drill-/.test(SPI.STORE_KEY)) fail('記録', '保存名が spi-drill- で始まらない');
  const ls = memStorage();
  SPI.store.answer(ls, 'sonneki', true, '2026-12-15');
  SPI.store.answer(ls, 'sonneki', false, '2026-12-15');
  SPI.store.finish(ls, 'sonneki', '2026-12-15');
  const u = SPI.store.load(ls).units.sonneki;
  if (!u || u.asked !== 2 || u.correct !== 1 || u.plays !== 1 || u.last !== '2026-12-15') fail('記録', '回数・正答数が合わない ' + JSON.stringify(u));
  Object.keys(ls._m).forEach((k) => { if (!/^spi-drill-/.test(k)) fail('記録', 'spi-drill- で始まらない保存名: ' + k); });
  // こわれた記録は _broken に取っておく
  const ls2 = memStorage();
  ls2.setItem(SPI.STORE_KEY, '{こわれている');
  const r2 = SPI.store.load(ls2);
  if (!r2 || !r2.units || Object.keys(r2.units).length) fail('記録', 'こわれた記録のあと、はじめからにならない');
  if (ls2.getItem(SPI.STORE_KEY + '_broken') !== '{こわれている') fail('記録', 'こわれた記録を取っておいていない');
})();

/* ---- 分数の表示 ---- */
(function () {
  const fm = SPI.fmt;
  const cases = [[fm.yen(F(1248)), '1,248円'], [fm.dec(F(1, 4)), '0.25'], [fm.dec(F(3, 200)), '0.015'], [fm.int(12345), '12,345'], [fm.num(F(3, 8)), '0.375']];
  if (!/class="fr"/.test(fm.num(F(11, 80)))) fail('表示', '小数4けたになる数が分数になっていない');
  cases.forEach(([got, want]) => { if (got !== want) fail('表示', got + ' ≠ ' + want); });
  if (!/class="fr"/.test(fm.frac(F(1, 3)))) fail('表示', '分数が縦の形になっていない');
})();

/* ---- index.html と review.html が units/ を全部読みこむ ---- */
['index.html', 'review.html'].forEach((f) => {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) { fail(f, 'ファイルがない'); return; }
  const html = fs.readFileSync(p, 'utf8');
  CORE.concat(UNIT_FILES.map((x) => 'units/' + x)).forEach((s) => {
    if (html.indexOf('src="' + s + '"') < 0) fail(f, s + ' を読みこんでいない');
  });
});

/* ---- 結果 ---- */
console.log('正解の位置(種 1〜' + RUNS + ')');
console.table(rows);
if (fails) {
  console.log('\n失敗 ' + fails + ' 件:');
  Object.keys(failMsgs).slice(0, 60).forEach((k) => console.log('  ✗ ' + k + (failMsgs[k] > 1 ? ' ×' + failMsgs[k] : '')));
  process.exit(1);
}
console.log('\nすべて合格');
