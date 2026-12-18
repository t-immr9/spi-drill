/* 言語のテスト: node tests/check-gengo.js
   問題の番号の重なり・選択肢の重なり・正解がちょうど1つ・メモがある・正解の位置が偏らない・
   1回5問の組み方・最近出した問題を出さない・確認済みだけ出す・記録が非言語と分かれている、を確かめる。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const RUNS = Number(process.env.RUNS || 1000);
const CORE = ['core/rng.js', 'core/store.js', 'core/gengo.js'];
const GENGO_FILES = fs.readdirSync(path.join(ROOT, 'gengo')).filter((f) => /^\d\d-[a-z]+\.js$/.test(f)).sort();

function load(rel) { vm.runInThisContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { filename: rel }); }
CORE.forEach(load);
GENGO_FILES.forEach((f) => load('gengo/' + f));
const SPI = globalThis.SPI;
const GG = SPI.gengo;

let fails = 0;
const failMsgs = {};
function fail(where, msg) {
  fails++;
  const k = where + ': ' + msg;
  failMsgs[k] = (failMsgs[k] || 0) + 1;
}
const BAD = /NaN|undefined|Infinity|null|\[object/;
const str = (x) => typeof x === 'string' && x.trim().length > 0;
function pct(a, b) { return b ? (100 * a / b).toFixed(1) + '%' : '-'; }

// 先生と決めた問題の数(2026-12-18 承認)。単元を足したら、ここにも足す
const EXPECT = {
  douigo: { forms: { 1: 30, 2: 30, 3: 24 }, rel: { 1: { 同意: 15, 反意: 15 }, 2: { 同意: 15, 反意: 15 } }, hits: { 3: { 1: 12, 2: 12 } } },
  // 2026-12-18 承認: 形1 = 7種類 × 6問(包含・用途・原料・部分は 2問が向きが逆)、形2 = 7種類 × 4問(当てはまる組が1つ 14・2つ 14)
  nigo: {
    forms: { 1: 42, 2: 28 },
    rel: {
      1: { 用途: 4, '用途・逆': 2, 包含: 4, '包含・逆': 2, 仕事: 6, 原料: 4, '原料・逆': 2, 部分: 4, '部分・逆': 2, 一組: 6, 同類: 6 },
      2: { 用途: 2, '用途・逆': 2, 包含: 2, '包含・逆': 2, 仕事: 4, 原料: 2, '原料・逆': 2, 部分: 2, '部分・逆': 2, 一組: 4, 同類: 4 }
    },
    hits: { 2: { 1: 14, 2: 14 } }
  }
};
// 例の関係に使えない印(まちがいの選択肢の印にだけ使う)
const NOT_EX_REL = ['その他', '同意', '反意'];

/* ---- 1. 問題の束(データ)の検査 ---- */
const allIds = new Set();
const units = GG.units.filter((u) => u.items.length);
units.forEach((u) => {
  const where0 = '言語 ' + u.no + ' ' + u.name;
  const seenContent = new Set();
  const formCount = {}, relCount = {}, hitCount = {};
  if (!GENGO_FILES.some((f) => f.replace(/^\d\d-|\.js$/g, '') === u.id)) fail(where0, 'ファイル名と単元の ID が合わない');
  u.items.forEach((it) => {
    const where = where0 + ' ' + it.id;
    // 番号
    if (!new RegExp('^' + u.id + '-\\d{3}$').test(it.id)) fail(where, '問題の番号の形がちがう(単元ID-3けた)');
    if (allIds.has(it.id)) fail(where, '問題の番号が重なっている');
    allIds.add(it.id);
    // 確認の印
    if (typeof it.checked !== 'boolean') fail(where, '確認の印(checked: true/false)がない');
    const f = u.formByNo[it.form];
    if (!f) { fail(where, '形の番号がちがう: ' + it.form); return; }
    formCount[it.form] = (formCount[it.form] || 0) + 1;
    if (it.rel) { relCount[it.form] = relCount[it.form] || {}; relCount[it.form][it.rel] = (relCount[it.form][it.rel] || 0) + 1; }
    // 正解の理由
    if (!str(it.why)) fail(where, '正解の理由(why)がない');
    if (BAD.test(it.why)) fail(where, '正解の理由に NaN などがある');
    // 関係の印: 単元1 は 同意・反意。単元2 からは単元の relNames にある種類(例の関係には「その他・同意・反意」を使わない)
    const R = u.relNames;
    if (R) {
      if (!(it.rel in R) || NOT_EX_REL.indexOf(it.rel) >= 0) fail(where, '例の関係の印がちがう: ' + it.rel);
    } else if (it.rel && ['同意', '反意'].indexOf(it.rel) < 0) fail(where, 'rel が 同意・反意 でない');
    if (R && f.kind === 'pick') {
      // 例と同じ関係・同じ向きなのは正解だけ(まちがいの選択肢の印は、例の印とちがう)
      (it.others || []).forEach((o) => {
        if (!(o[2] in R)) fail(where, '選択肢「' + o[0] + '」の関係の印がない・ちがう: ' + o[2]);
        else if (o[2] === it.rel) fail(where, '選択肢「' + o[0] + '」の関係の印が例と同じ(正解が2つになる)');
      });
    }
    if (R && f.kind === 'combo') {
      // 当てはまる組(true)は例と同じ印、当てはまらない組はちがう印
      (it.pairs || []).forEach((p) => {
        if (!(p[4] in R)) fail(where, '組「' + p[0] + '―' + p[1] + '」の関係の印がない・ちがう: ' + p[4]);
        else if ((p[4] === it.rel) !== (p[2] === true)) fail(where, '組「' + p[0] + '―' + p[1] + '」の true/false と関係の印が合わない');
      });
    }

    if (f.kind === 'pick') {
      if (!str(it.word) || !str(it.ans)) fail(where, '問題の語・正解がない');
      if (!Array.isArray(it.others) || it.others.length !== 4) { fail(where, 'ほかの選択肢が4つでない'); return; }
      it.others.forEach((o) => {
        if (!Array.isArray(o) || !str(o[0])) fail(where, 'ほかの選択肢の語がない');
        if (!str(o[1])) fail(where, 'ほかの選択肢「' + o[0] + '」のちがう理由がない');
        else if (BAD.test(o[1])) fail(where, 'ちがう理由に NaN などがある');
      });
      // 選択肢の重なり(正解+ほか4つ。問題の語・例の語は選択肢に入れない)
      const words = [it.ans].concat(it.others.map((o) => o[0]));
      if (new Set(words).size !== words.length) fail(where, '選択肢が重なっている');
      if (words.indexOf(it.word) >= 0) fail(where, '問題の語が選択肢に入っている');
      if (it.ex) {
        if (!Array.isArray(it.ex) || it.ex.length !== 2) fail(where, '例の二語がない');
        else it.ex.forEach((x) => { if (words.indexOf(x) >= 0 || x === it.word) fail(where, '例の語「' + x + '」が問題か選択肢に入っている'); });
      }
      // 理由の中身が正解と合っている(語と正解の両方が書いてある)
      if (it.why.indexOf(it.word) < 0 || it.why.indexOf(it.ans) < 0) fail(where, '正解の理由に、問題の語か正解の語が書いていない');
      const key = it.form + '|' + it.rel + '|' + it.word;
      if (seenContent.has(key)) fail(where, '同じ形・同じ語・同じ関係の問題がほかにある');
      seenContent.add(key);
    } else if (f.kind === 'combo') {
      if (!Array.isArray(it.ex) || it.ex.length !== 2 || !str(it.ex[0]) || !str(it.ex[1])) fail(where, '例の二語がない');
      if (!Array.isArray(it.pairs) || it.pairs.length !== 3) { fail(where, 'ア・イ・ウの組が3つでない'); return; }
      const pk = new Set();
      let hits = 0;
      it.pairs.forEach((p) => {
        if (!str(p[0]) || !str(p[1])) fail(where, '組の語がない');
        if (typeof p[2] !== 'boolean') fail(where, '組の「同じ関係か」が true/false でない');
        if (!str(p[3])) fail(where, '組「' + p[0] + '―' + p[1] + '」の理由がない');
        if (p[2] === true) {
          hits++;
          if (it.why.indexOf(p[0]) < 0 || it.why.indexOf(p[1]) < 0) fail(where, '正解の理由に、当てはまる組「' + p[0] + '―' + p[1] + '」が書いていない');
        }
        const k = [p[0], p[1]].sort().join('|');
        if (pk.has(k)) fail(where, '組が重なっている');
        pk.add(k);
        if (it.ex && k === [it.ex[0], it.ex[1]].sort().join('|')) fail(where, '例と同じ組が選択肢にある');
      });
      // 正解がちょうど1つ: 本番の6択に「全部」「どれもない」はないので、当てはまるのは1つか2つ
      if (hits < 1 || hits > 2) fail(where, '当てはまる組の数が ' + hits + '(1つか2つにする)');
      hitCount[it.form] = hitCount[it.form] || {};
      hitCount[it.form][hits] = (hitCount[it.form][hits] || 0) + 1;
      // ア・イ・ウの順は毎回まぜるので、理由に記号を書かない
      if (/(^|[^ァ-ヶー])[アイウ]([^ァ-ヶー]|$)/.test(it.why)) fail(where, '正解の理由にア・イ・ウの記号がある(順はまぜるので書かない)');
      const key = it.form + '|' + it.ex.join('|') + '|' + Array.from(pk).sort().join(',');
      if (seenContent.has(key)) fail(where, '同じ問題がほかにある');
      seenContent.add(key);
    }
  });
  // 承認された数
  const ex = EXPECT[u.id];
  if (!ex) fail(where0, 'テストに、承認された問題の数(EXPECT)が書いていない');
  else {
    Object.keys(ex.forms).forEach((fm) => { if ((formCount[fm] || 0) !== ex.forms[fm]) fail(where0, '形' + fm + ' の問題が ' + (formCount[fm] || 0) + '問(決めた数は ' + ex.forms[fm] + ')'); });
    Object.keys(ex.rel || {}).forEach((fm) => Object.keys(ex.rel[fm]).forEach((r) => {
      const n = (relCount[fm] || {})[r] || 0;
      if (n !== ex.rel[fm][r]) fail(where0, '形' + fm + ' の' + r + 'が ' + n + '問(決めた数は ' + ex.rel[fm][r] + ')');
    }));
    Object.keys(ex.hits || {}).forEach((fm) => Object.keys(ex.hits[fm]).forEach((h) => {
      const n = (hitCount[fm] || {})[h] || 0;
      if (n !== ex.hits[fm][h]) fail(where0, '形' + fm + ' の当てはまる組が' + h + 'つの問題が ' + n + '問(決めた数は ' + ex.hits[fm][h] + ')');
    }));
  }
});

/* ---- 1b. 単元どうしで同じ語の組を使わない(2026-12-18 先生の指示。単元2 で足した) ----
   例の二語、問題の語と正解・ほかの選択肢の組、ア・イ・ウの組を、順を問わずに比べる */
function pairsOf(u) {
  const m = new Map();
  const add = (a, b, it) => { const k = [a, b].sort().join('|'); if (!m.has(k)) m.set(k, it.id); };
  u.items.forEach((it) => {
    if (it.ex) add(it.ex[0], it.ex[1], it);
    if (it.word && it.ans) add(it.word, it.ans, it);
    (it.others || []).forEach((o) => add(it.word, o[0], it));
    (it.pairs || []).forEach((p) => add(p[0], p[1], it));
  });
  return m;
}
units.forEach((u, i) => {
  const mine = pairsOf(u);
  units.slice(0, i).forEach((v) => {
    const theirs = pairsOf(v);
    mine.forEach((id, k) => {
      if (theirs.has(k)) fail('言語 ' + u.no + ' ' + u.name + ' ' + id, '単元' + v.no + '(' + theirs.get(k) + ')と同じ語の組がある: ' + k.replace('|', ' ― '));
    });
  });
});

/* ---- 2. 画面用に作った問題の検査(正解がちょうど1つ・選択肢の重なり・正解の位置) ---- */
const rows = [];
units.forEach((u) => {
  u.forms.forEach((f) => {
    const where = '言語 ' + u.no + ' ' + u.name + ' / 形' + f.form;
    const pool = u.items.filter((it) => it.form === f.form);
    const n = f.kind === 'combo' ? 6 : 5;
    const pos = new Array(n).fill(0);
    let built = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      const rng = SPI.rng(seed + 100000 * f.form + 1000000 * u.no);   // 単元・形ごとに種をずらす(同じ種だと同じ位置になるため)
      const it = rng.pick(pool);
      let q;
      try { q = GG.build(it, rng); } catch (e) { fail(where, '作れない: ' + e.message); continue; }
      built++;
      if (q.choices.length !== n) fail(where, '選択肢が ' + n + ' つでない (' + it.id + ')');
      const oks = q.choices.filter((c) => c.ok).length;
      if (oks !== 1) fail(where, '正解が ' + oks + ' つ (' + it.id + ')');
      if (!q.choices[q.answerIndex] || !q.choices[q.answerIndex].ok) fail(where, '正解の位置がちがう (' + it.id + ')');
      if (new Set(q.choices.map((c) => c.text)).size !== q.choices.length) fail(where, '選択肢が重なっている (' + it.id + ')');
      if (f.kind === 'pick' && q.choices[q.answerIndex].text !== it.ans) fail(where, '正解の選択肢が正解の語でない (' + it.id + ')');
      if (f.kind === 'combo') {
        // まぜたあとの並びで、当てはまる組の記号が正解の選択肢と同じ
        const hit = q.shown.map((p, j) => (p[2] === true ? j : -1)).filter((j) => j >= 0);
        if (GG.COMBOS[q.answerIndex].join() !== hit.join()) fail(where, 'まぜたあとの正解が合わない (' + it.id + ')');
      }
      if (BAD.test(q.text) || BAD.test(q.why)) fail(where, '問題文に NaN などがある (' + it.id + ')');
      pos[q.answerIndex]++;
    }
    // 正解の位置の偏り(5択はどの位置も 15〜25%、6択は 12〜22%)
    const lo = n === 5 ? 0.15 : 0.12, hi = n === 5 ? 0.25 : 0.22;
    pos.forEach((c, i) => {
      const r = c / built;
      if (r < lo || r > hi) fail(where, '正解が ' + GG.LETTERS[i] + ' に入る割合が ' + (100 * lo) + '〜' + (100 * hi) + '% でない (' + (100 * r).toFixed(1) + '%)');
    });
    const row = { 形: u.no + '-' + f.form + ' ' + f.name, 問題数: pool.length, 確認済み: pool.filter((it) => it.checked === true).length, '目安(秒)': f.time };
    pos.forEach((c, i) => { row[GG.LETTERS[i]] = pct(c, built); });
    rows.push(row);
  });
});

/* ---- 3. 1回5問の組み方・おかわり・最近出した問題 ---- */
function memStorage() {
  const m = {};
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, _m: m };
}
units.forEach((u) => {
  const where = '組み方 言語 ' + u.name;
  for (let seed = 1; seed <= RUNS; seed++) {
    const rng = SPI.rng(seed);
    const plan = GG.planSession(u, rng, { all: true, recent: [] });
    if (plan.length !== 5) fail(where, '5問でない');
    u.forms.forEach((f) => { if (!plan.some((it) => it.form === f.form)) fail(where, '形' + f.form + ' が出ていない'); });
    if (new Set(plan.map((it) => it.id)).size !== plan.length) fail(where, '1回の中で同じ問題が出た');
    for (let i = 1; i < plan.length; i++) if (plan[i - 1].form > plan[i].form) fail(where, '形の番号順でない');
    // おかわり: 同じ形で、この回に出していない問題
    const used = plan.map((it) => it.id);
    const ok = GG.pickOkawari(u, plan[0], used, [], rng, true);
    if (!ok) fail(where, 'おかわりが出せない');
    else {
      if (ok.form !== plan[0].form) fail(where, 'おかわりが同じ形でない');
      if (used.indexOf(ok.id) >= 0) fail(where, 'おかわりが、この回に出した問題');
    }
  }
  // 最近出した問題: 画面と同じ手順(5問を選ぶ → 1問ずつ seen)で 300 回続けて、recent に入っている問題を選ばない
  const ls = memStorage();
  const max = GG.recentMax(u, true);
  const rng = SPI.rng(12345);
  let repeats = 0, minGap = Infinity;
  const lastShown = {};
  let t = 0;
  for (let s = 0; s < 300; s++) {
    const recent = SPI.gengoStore.recent(ls, u.id);
    const plan = GG.planSession(u, rng, { all: true, recent: recent });
    plan.forEach((it) => {
      if (recent.indexOf(it.id) >= 0) repeats++;
      if (it.id in lastShown) minGap = Math.min(minGap, t - lastShown[it.id]);
      lastShown[it.id] = t++;
      SPI.gengoStore.seen(ls, u.id, it.id, max);
    });
  }
  if (repeats) fail(where, '最近出した問題が ' + repeats + ' 回選ばれた');
  if (SPI.gengoStore.recent(ls, u.id).length !== max) fail(where, '最近出した問題を覚える数が ' + max + ' でない');
  rows.push({ 形: u.no + ' ' + u.name + '(300回続けたとき)', 問題数: u.items.length, '覚える数': max, '同じ問題が再び出るまでの最短(問)': minGap });

  // 確認済みだけ出す: 未確認の問題は all でないと出ない。確認済みが0問なら出せない(準備中)
  const saved = u.items.map((it) => it.checked);
  u.items.forEach((it) => { it.checked = false; });
  if (GG.available(u, false).length !== 0 || GG.planSession(u, SPI.rng(1), {}).length !== 0) fail(where, '確認済みが0問なのに問題が出る');
  if (GG.available(u, true).length !== u.items.length) fail(where, '?all=1 で未確認の問題が出ない');
  const three = [u.items[0], u.items[40], u.items[70]].filter(Boolean);
  three.forEach((it) => { it.checked = true; });
  for (let seed = 1; seed <= 50; seed++) {
    const plan = GG.planSession(u, SPI.rng(seed), {});
    if (plan.length !== three.length) fail(where, '確認済みが ' + three.length + '問のとき、出る問題の数がちがう');
    if (plan.some((it) => it.checked !== true)) fail(where, '未確認の問題が生徒に出る');
  }
  u.items.forEach((it, i) => { it.checked = saved[i]; });
});

/* ---- 4. 記録(非言語と分ける) ---- */
(function () {
  if (!/^spi-drill-/.test(SPI.GENGO_STORE_KEY)) fail('記録', '言語の保存名が spi-drill- で始まらない');
  if (SPI.GENGO_STORE_KEY === SPI.STORE_KEY) fail('記録', '言語と非言語の保存名が同じ');
  if (SPI.STORE_KEY !== 'spi-drill-records') fail('記録', '非言語の保存名が変わっている');
  const ls = memStorage();
  SPI.gengoStore.answer(ls, 'douigo', true, '2026-12-18');
  SPI.gengoStore.answer(ls, 'douigo', false, '2026-12-18');
  SPI.gengoStore.finish(ls, 'douigo', '2026-12-18');
  const g = SPI.gengoStore.load(ls).units.douigo;
  if (!g || g.asked !== 2 || g.correct !== 1 || g.plays !== 1) fail('記録', '言語の回数・正答数が合わない ' + JSON.stringify(g));
  if (ls.getItem(SPI.STORE_KEY) !== null) fail('記録', '言語の記録が非言語の保存名に入った');
  SPI.store.answer(ls, 'sonneki', true, '2026-12-18');
  if (SPI.gengoStore.load(ls).units.sonneki) fail('記録', '非言語の記録が言語の保存名に入った');
  ['a', 'b', 'c', 'a', 'd'].forEach((id) => SPI.gengoStore.seen(ls, 'douigo', id, 3));
  if (SPI.gengoStore.recent(ls, 'douigo').join() !== 'c,a,d') fail('記録', '最近出した問題の覚え方がちがう: ' + SPI.gengoStore.recent(ls, 'douigo').join());
  Object.keys(ls._m).forEach((k) => { if (!/^spi-drill-/.test(k)) fail('記録', 'spi-drill- で始まらない保存名: ' + k); });
  const ls2 = memStorage();
  ls2.setItem(SPI.GENGO_STORE_KEY, '{こわれている');
  const r2 = SPI.gengoStore.load(ls2);
  if (!r2 || Object.keys(r2.units).length) fail('記録', 'こわれた記録のあと、はじめからにならない');
  if (ls2.getItem(SPI.GENGO_STORE_KEY + '_broken') !== '{こわれている') fail('記録', 'こわれた記録を取っておいていない');
})();

/* ---- 5. index.html と review.html が言語のファイルを全部読みこむ(順番も) ---- */
['index.html', 'review.html'].forEach((f) => {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const need = ['core/store.js', 'core/gengo.js'].concat(GENGO_FILES.map((x) => 'gengo/' + x));
  let last = -1;
  need.forEach((s) => {
    const i = html.indexOf('src="' + s + '"');
    if (i < 0) fail(f, s + ' を読みこんでいない');
    else if (i < last) fail(f, s + ' の読みこむ順番がちがう');
    else last = i;
  });
  if (f === 'index.html' && html.indexOf('src="core/app.js"') < last) fail(f, 'core/app.js が言語のファイルより前にある');
});

/* ---- 結果 ---- */
console.log('言語(種 1〜' + RUNS + ')');
console.table(rows);
if (fails) {
  console.log('\n失敗 ' + fails + ' 件:');
  Object.keys(failMsgs).slice(0, 60).forEach((k) => console.log('  ✗ ' + k + (failMsgs[k] > 1 ? ' ×' + failMsgs[k] : '')));
  process.exit(1);
}
console.log('\nすべて合格');
