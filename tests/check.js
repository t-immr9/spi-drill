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
    let tries = 0, shifted = 0, built = 0;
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

      // 4. 数が自然・5けたまで
      q.choices.forEach((c) => { if (!t.natural(c.v, q.p)) fail(where, '不自然な値: ' + c.v + ' (seed ' + seed + ')'); });
      (plain(q.text).replace(/,/g, '').match(/\d+(\.\d+)?/g) || []).forEach((s) => {
        if (Number(s) > 99999) fail(where, '問題文の数が5けたをこえる: ' + s);
      });

      // 5. 説明がある・おかしな文字がない
      q.choices.forEach((c) => {
        if (c.ok) return;
        if (!c.calc || !c.point) fail(where, 'まちがいの説明がない');
        if (BAD.test(c.calc + c.point)) fail(where, '説明に NaN など (seed ' + seed + '): ' + c.calc);
      });
      if (BAD.test(q.text + q.steps.join(''))) fail(where, '問題文・解き方に NaN など (seed ' + seed + ')');
      if (!q.steps.length) fail(where, '解き方がない');
    }
    // 7. 正解の位置の偏り(どの位置も 10% 以上)
    pos.forEach((c, i) => {
      if (c < built * 0.10) fail(where, '正解が ' + SPI.LETTERS[i] + ' に入る割合が 10% 未満 (' + (100 * c / built).toFixed(1) + '%)');
    });
    rows.push({
      型: u.no + '-' + (t.index + 1) + ' ' + t.name,
      A: pct(pos[0], built), B: pct(pos[1], built), C: pct(pos[2], built), D: pct(pos[3], built), E: pct(pos[4], built),
      '作り直し(平均)': built ? (tries / built).toFixed(2) : '-',
      '位置を変えた': pct(shifted, built)
    });
  });
});
function pct(a, b) { return b ? (100 * a / b).toFixed(1) + '%' : '-'; }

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
