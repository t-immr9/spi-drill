/* 言語のテスト: node tests/check-gengo.js
   問題の番号の重なり・選択肢の重なり・正解がちょうど1つ・メモがある・正解の位置が偏らない・
   1回5問の組み方・最近出した問題を出さない・確認の記録があり保留でない問題だけ出す・記録が非言語と分かれている、を確かめる。 */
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
  },
  // 2026-12-18 承認: 形1 32(二字熟語 22・和語 10)、形2 24(慣用句 10・ことわざ 8・四字熟語 6)、形3 16(熟語 4・慣用句とことわざ 12)
  goku: {
    forms: { 1: 32, 2: 24, 3: 16 },
    rel: { 1: { 二字熟語: 22, 和語: 10 }, 2: { 慣用句: 10, ことわざ: 8, 四字熟語: 6 }, 3: { 熟語: 4, 慣用句: 8, ことわざ: 4 } }
  }
};
// 2026-12-18 承認: 形1 50(用法の見分け)、形2 30(多義語。動詞 15・名詞 10・形容詞 5)
EXPECT.bunpou = {
  forms: { 1: 50, 2: 30 },
  rel: {
    1: { 'れる・られる': 6, の: 5, ない: 5, で: 4, に: 4, そうだ: 3, ようだ: 4, らしい: 3, ばかり: 4, でも: 4, さえ: 3, 'で(意味)': 3, 'に(意味)': 2 },
    2: { 動詞: 15, 名詞: 10, 形容詞: 5 }
  }
};
// 2026-12-18 承認: 形1 24(例が尊敬語 10・謙譲語 10・丁寧語 4)、形2 16(当てはまる組が1つ 8・2つ 8)、形3 16(尊敬語 6・謙譲語 6・丁寧語 4)、
// 形4 14(まちがいの種類ごと)、形5 10(正しいものが1つ 5・2つ 5)
EXPECT.keigo = {
  forms: { 1: 24, 2: 16, 3: 16, 4: 14, 5: 10 },
  rel: {
    1: { 尊敬語: 10, 謙譲語: 10, 丁寧語: 4 }, 2: { 尊敬語: 6, 謙譲語: 6, 丁寧語: 4 }, 3: { 尊敬語: 6, 謙譲語: 6, 丁寧語: 4 },
    4: { 二重敬語: 3, 尊敬と謙譲の取りちがえ: 4, 身内を高めている: 4, 'お〜できる': 2, 御社と弊社の取りちがえ: 1 }
  },
  hits: { 2: { 1: 8, 2: 8 }, 5: { 1: 5, 2: 5 } }
};
// 単元5(敬語): 判断の分かれる言い方は、正解にもまちがいにも使わない(2026-12-18 先生の指示)
const KEIGO_BANNED = ['させていただ', 'ご苦労', '了解しました', 'とんでもございません', 'お伺い', 'お召し上がり', 'お見えに',
  '参られ', 'まいられ', '申され', 'おられ', 'のほう', 'からお預かり', '貴社', 'お茶', 'ご飯', 'よろしかった'];
// 2026-12-19 外部の確認: アルバイト敬語(よろしかったでしょうか・〜になります)も判断の分かれる言い方に移した。まちがいの種類にもしない
const KEIGO_GONE = ['仕事の場で避ける言い方', 'アルバイト敬語'];
// 正しい文に入っていたらおかしい形(二重敬語・お〜できる・アルバイト敬語・謙譲語の命令・面接の弊社)
const KEIGO_NG_IN_OK = [/になられ/, /おっしゃられ/, /[おご][^、。]{1,5}でき(る|ま)/, /よろしかった/, /弊社/, /[おご][^、。]{1,5}してください/];
// 下線の印〔 〕(単元4 から)
const UL = /〔([^〔〕]*)〕/g;
function underlines(s) { return String(s).match(UL) || []; }
function ulInner(s) { const m = String(s).match(/〔([^〔〕]*)〕/); return m ? m[1] : ''; }
// 正解の理由に書く「正解の文の下線部」: 下線部の前の1字(句読点のときは入れない)+ 下線部
function ulKey(s) {
  const i = String(s).indexOf('〔');
  const prev = i > 0 ? s[i - 1] : '';
  return (/[、。「」\s]/.test(prev) ? '' : prev) + ulInner(s);
}
// 単元3 から: 正解と意味の近い選択肢の印。1問に1〜2個(2026-12-18 先生の指示)
const NEAR = '近い語';
// 例の関係に使えない印(まちがいの選択肢の印にだけ使う)
const NOT_EX_REL = ['その他', '同意', '反意'];

/* ---- 単元5(敬語)だけの検査(2026-12-18 先生の承認) ----
   - 形1〜3: 印は 尊敬語・謙譲語・丁寧語 の3つだけ(例と同じ印は正解だけ、は上の関係の印の検査で確かめる)。
   - 形4: 正解(まちがった文)の印はまちがいの種類、ほかの4つはすべて「正しい」。形5: 当てはまる文は「正しい」、ほかはまちがいの種類。
   - 判断の分かれる言い方を使わない。正しい文に、二重敬語などの形が入っていない。
   - 「〜になります」は、尊敬語の「お〜になります・ご〜になります」のほかは使わない(2026-12-19)。理由に「まちがい・誤り」と書かない。 */
function checkKeigo(u, f, it, where) {
  const K = u.keigo;
  const texts = [];   // 問題・選択肢の文(場面を含む)
  if (it.sent) texts.push(it.sent);
  if (it.ans) texts.push(it.ans);
  (it.ex || []).forEach((x) => texts.push(x));
  (it.others || []).forEach((o) => texts.push(o[0]));
  (it.pairs || []).forEach((p) => { texts.push(p[0]); texts.push(p[1]); });
  texts.concat([it.why]).forEach((s) => KEIGO_BANNED.forEach((b) => { if (String(s).indexOf(b) >= 0) fail(where, '判断の分かれる言い方「' + b + '」を使っている: ' + s); }));
  if (/まちがい|誤り/.test(it.why)) fail(where, '正解の理由に「まちがい・誤り」と書いている(どこが・どう直すかを書く)');
  // 文ごとの印: [文, 印]
  let labeled = [];
  if (f.judge === 'wrong') {
    if (K.errors.indexOf(it.rel) < 0) fail(where, '正解のまちがいの種類がない・ちがう: ' + it.rel);
    it.others.forEach((o) => { if (o[2] !== '正しい') fail(where, 'ほかの選択肢が「正しい」でない: ' + o[0]); });
    labeled = [[it.ans, it.rel]].concat(it.others.map((o) => [o[0], o[2]]));
    labeled.forEach((x) => { if (!/^\([^()]+\)\S/.test(x[0])) fail(where, '文のはじめに(場面)がない: ' + x[0]); });
  } else if (f.judge === 'right') {
    if (it.rel !== '正しい') fail(where, '形5 の印が「正しい」でない');
    it.pairs.forEach((p) => { if (p[2] !== true && K.errors.indexOf(p[4]) < 0) fail(where, '正しくない文の、まちがいの種類がない・ちがう: ' + p[1]); });
    labeled = it.pairs.map((p) => [p[1], p[4]]);
  } else {
    if (K.types.indexOf(it.rel) < 0) fail(where, '例の敬語の種類がちがう: ' + it.rel);
    (it.others || []).forEach((o) => { if (K.types.indexOf(o[2]) < 0) fail(where, '選択肢「' + o[0] + '」の敬語の種類がちがう: ' + o[2]); });
    (it.pairs || []).forEach((p) => { if (K.types.indexOf(p[4]) < 0) fail(where, '組「' + p[0] + '―' + p[1] + '」の敬語の種類がちがう: ' + p[4]); });
    labeled = (it.ans ? [[it.ans, it.rel]] : []).concat((it.others || []).map((o) => [o[0], o[2]]));
  }
  labeled.forEach((x) => {
    const s = String(x[0]).replace(/[〔〕]/g, '');
    if (x[1] === '正しい' || K.types.indexOf(x[1]) >= 0) {
      KEIGO_NG_IN_OK.forEach((re) => { if (re.test(s)) fail(where, '正しい文(組)に、まちがいの形 ' + re + ' がある: ' + s); });
    }
    // 「〜になります」は、お〜になります・ご〜になります(尊敬語)のほかは使わない(物を出すときの「〜になります」は判断が分かれる)
    if (/になります/.test(s.replace(/[おご][^、。]{1,6}になります/g, ''))) fail(where, '判断の分かれる「〜になります」を使っている: ' + s);
    if (KEIGO_GONE.indexOf(x[1]) >= 0) fail(where, 'なくしたまちがいの種類「' + x[1] + '」を使っている');
  });
  if (/仕事の場では避ける/.test(it.why)) fail(where, '正解の理由に、なくした種類「仕事の場では避ける言い方」が残っている');
  if (K.errors.some((x) => KEIGO_GONE.indexOf(x) >= 0)) fail(where, 'まちがいの種類の一覧に、なくした種類が残っている');
}

/* ---- 単元6(文章整序)だけの検査(2026-12-19 先生の承認) ----
   - つながりの表: 先頭・最後・すぐ後ろのマスがすべてあり、× には理由がある。正しい順のつながりは ○。
   - 形1 の「先頭に来られるか」は、自動で × にせず、1問ずつ判断して書いてある(gengo/06-seijo.js が、書いていないと止まる)。
   - 並べ方が2通り以上になる問題は、保留(horyu)でなければ失敗にする。
   - すべての並べ方(5つなら120通り、4つなら24通り)を試し、表に合うのは正しい順の1つだけ(gengo.js の tableOrders とは別に数える)。
   - 形2・3: 最初の文に手がかりのことばがない。ほかの文には手がかり(refs)があり、受ける語はすぐ前の文にあり、それ以外の文にない。
   - 正解の理由に、記号(ア〜オ・A〜E)を書かない(記号は毎回付けかえるため)。形2・3 は手がかりのことばを理由に書く。 */
const CLUE_HEAD = /^(この|その|これ|それ|こう|そう|こうした|そうした|しかし|だから|つまり|そのため|このため|ところが|また|さらに|そこで|たとえば|反対に|すると|それでも|ただ)/;
const CLUE_ANY = /(この|その|これ|それ|こう|そう|しかし|だから|つまり|ところが|また|さらに|そこで|たとえば|反対に|すると|ただ)/;
EXPECT.seijo = { forms: { 1: 20, 2: 14, 3: 16 } };
function allPerms(n) {
  // 辞書順に並べ方を作る(gengo.js の perms とは別の作り方)
  const out = [];
  const a = Array.from({ length: n }, (_, i) => i);
  for (;;) {
    out.push(a.slice());
    let i = n - 2;
    while (i >= 0 && a[i] > a[i + 1]) i--;
    if (i < 0) return out;
    let j = n - 1;
    while (a[j] < a[i]) j--;
    [a[i], a[j]] = [a[j], a[i]];
    a.splice(i + 1, n - i - 1, ...a.slice(i + 1).reverse());
  }
}
const orderStats = { cells: 0, x: 0, hold: [] };
function checkOrder(u, f, it, where) {
  const P = it.parts, n = f.n, T = it.table;
  if (!Array.isArray(P) || P.length !== n || !P.every(str)) { fail(where, '語句(文)が ' + n + ' つでない'); return; }
  if (new Set(P).size !== n) fail(where, '同じ語句(文)が2つある');
  P.forEach((s) => { if (/[A-Eア-オ]\s*[→―]/.test(s)) fail(where, '語句(文)に記号がある: ' + s); });
  if (!T) { fail(where, 'つながりの表がない'); return; }
  // 表を作ったときの語句(文)の写しと、今の語句(文)を比べる(あとで語句を直したとき、表の見直しを忘れないため。2026-12-19 先生の指示)
  const TF = it.tableFor;
  if (!TF || !Array.isArray(TF.parts)) fail(where, '表を作ったときの語句の写し(tableFor)がない');
  else {
    const now = f.mode === 'phrase' ? { head: it.head, parts: P, tail: it.tail } : { parts: P };
    const diffs = [];
    if (TF.parts.length !== P.length) diffs.push('語句の数');
    P.forEach((s, i) => { if (TF.parts[i] !== s) diffs.push((i + 1) + '番目「' + TF.parts[i] + '」→「' + s + '」'); });
    if (f.mode === 'phrase') ['head', 'tail'].forEach((k) => { if (TF[k] !== now[k]) diffs.push((k === 'head' ? '文のはじめ' : '文の終わり') + '「' + TF[k] + '」→「' + now[k] + '」'); });
    if (diffs.length) fail(where, '語句が変わったので表を見直す: ' + diffs.join(' / '));
  }
  const okCell = (c, w) => {
    if (!Array.isArray(c) || typeof c[0] !== 'boolean') { fail(where, w + ' のマスがない'); return false; }
    orderStats.cells++;
    if (!c[0]) { orderStats.x++; if (!str(c[1])) fail(where, w + ' が × なのに理由がない'); else if (BAD.test(c[1])) fail(where, w + ' の理由に NaN などがある'); }
    return c[0];
  };
  if (!Array.isArray(T.first) || T.first.length !== n || !Array.isArray(T.last) || T.last.length !== n || !Array.isArray(T.next) || T.next.length !== n) { fail(where, 'つながりの表の大きさがちがう'); return; }
  const first = T.first.map((c, i) => okCell(c, '先頭(' + (i + 1) + ')'));
  const last = T.last.map((c, i) => okCell(c, '最後(' + (i + 1) + ')'));
  const next = T.next.map((row, i) => {
    if (!Array.isArray(row) || row.length !== n) { fail(where, 'つながりの表の ' + (i + 1) + ' 行目の長さがちがう'); return []; }
    return row.map((c, j) => {
      if (i === j) { if (c !== null) fail(where, '同じ語句どうしのマスが空でない'); return false; }
      return okCell(c, (i + 1) + '→' + (j + 1));
    });
  });
  if (!first[0]) fail(where, '正しい順の最初が、先頭に来られない(表)');
  if (!last[n - 1]) fail(where, '正しい順の最後が、最後に来られない(表)');
  for (let i = 0; i + 1 < n; i++) if (!next[i][i + 1]) fail(where, '正しい順の ' + (i + 1) + '→' + (i + 2) + ' が × になっている');
  const fits = allPerms(n).filter((p) => first[p[0]] && last[p[n - 1]] && p.every((x, k) => k === 0 || next[p[k - 1]][x]));
  if (fits.length !== 1 && it.horyu && fits.some((p) => p.every((x, k) => x === k))) orderStats.hold.push(it.id + '(' + fits.length + '通り: ' + fits.map((p) => p.map((x) => x + 1).join('')).join(' ') + ')');   // 2通り以上は保留にする(2026-12-22 先生の指示)
  else if (fits.length !== 1) fail(where, '表に合う並べ方が ' + fits.length + ' 通り: ' + fits.slice(0, 4).map((p) => p.map((x) => x + 1).join('')).join(' '));
  else if (fits[0].some((x, k) => x !== k)) fail(where, '表に合う並べ方が、正しい順でない');
  // 正解の理由に記号を書かない
  if (/(^|[^ァ-ヶー])[アイウエオ]([^ァ-ヶー]|$)/.test(it.why) || /(^|[^A-Za-z])[A-E]([^A-Za-z]|$)/.test(it.why)) fail(where, '正解の理由に記号(ア〜オ・A〜E)がある(記号は毎回付けかえる)');
  if (f.mode === 'phrase') {
    if (!str(it.head) || !str(it.tail)) fail(where, '文のはじめ(head)・終わり(tail)がない');
    return;
  }
  // 形2・3: 手がかり
  const R = it.refs;
  if (!Array.isArray(R) || R.length !== n || R[0] !== null) { fail(where, '手がかり(refs)の形がちがう(最初の文は null)'); return; }
  if (CLUE_HEAD.test(P[0])) fail(where, '最初の文が手がかりのことばで始まっている: ' + P[0]);
  for (let j = 1; j < n; j++) {
    const r = R[j];
    if (!Array.isArray(r) || !str(r[0])) { fail(where, (j + 1) + ' 番目の文の手がかりがない'); continue; }
    if (P[j].indexOf(r[0]) < 0) fail(where, '手がかり「' + r[0] + '」が ' + (j + 1) + ' 番目の文にない');
    if (!CLUE_ANY.test(r[0])) fail(where, '手がかり「' + r[0] + '」に、つなぎのことば・指す言葉がない');
    if (it.why.indexOf(r[0].split('、')[0].replace(/「/g, '『').replace(/」/g, '』')) < 0) fail(where, '正解の理由に、手がかり「' + r[0] + '」が書いていない');
    if (r[1] !== null) {
      if (!str(r[1])) { fail(where, '手がかり「' + r[0] + '」の受ける語がない'); continue; }
      if (P[j - 1].indexOf(r[1]) < 0) fail(where, '手がかり「' + r[0] + '」の受ける語「' + r[1] + '」が、すぐ前の文にない');
      P.forEach((s, k) => { if (k !== j - 1 && k !== j && s.indexOf(r[1]) >= 0) fail(where, '受ける語「' + r[1] + '」が ' + (k + 1) + ' 番目の文にもある(つながりが2つになる)'); });
    }
  }
}

/* ---- 単元7(長文の読み取り)だけの検査(2026-12-19 先生の承認) ----
   - 文章: 700〜900字。空所 {ア}{イ}{a} はちょうど1つずつ。下線部の番号は文章の順(⑴⑵)。空所・下線部はすべて、どれかの問いで聞く。
   - 問いは5つ: 問1 conj / 問2 blank / 問3 meaning / 問4 content か count / 問5 whole・sum・insert。
   - conj・sum: 空所ごとに、選択肢に出てくる語の ○/× がある。× には理由。すべての空所が ○ になるのは正解の組み合わせだけ。
   - ほかの問い: ほかの選択肢ごとのメモ。insert の選択肢は文章に1回だけ出てくる文の終わりで、文章の順。count の選択肢は 1つ〜5つ。
   - 根拠の文(basis)は、文章の1つの段落にちょうど1回出てくる(空所・下線の印を途中で切らない)。
   - 下線部を聞く問いの文には、下線部の言葉がそのまま入っている。正解の理由に選択肢の記号(A〜E)を書かない。
   - 文章の写し(textFor)と今の文章が同じ(ちがうと「文章が変わったので問いを見直す」)。 */
EXPECT.choubun = { forms: { 1: 10 }, slots: { 4: { content: 7, count: 3 }, 5: { whole: 4, sum: 3, insert: 3 } } };
const SLOT_TYPES = { 1: ['conj'], 2: ['blank'], 3: ['meaning'], 4: ['content', 'count'], 5: ['whole', 'sum', 'insert'] };
const passStat = { slots: {}, rows: [] };
const once = (hay, needle) => { const i = hay.indexOf(needle); return i >= 0 && hay.indexOf(needle, i + 1) < 0; };
const qn = (s) => String(s).replace(/「/g, '『').replace(/」/g, '』');
function checkPassage(u, p, where) {
  if (!Array.isArray(p.paras) || !p.paras.length || !p.paras.every(str)) { fail(where, '文章(paras)がない'); return; }
  const raw = p.paras.join('\n');
  const plain = p.paras.map(GG.plainPara).join('');
  const len = plain.length;
  if (len < 700 || len > 900) fail(where, '文章が ' + len + '字(700〜900字にする)');
  if (BAD.test(raw)) fail(where, '文章に NaN などがある');
  // 文章の写し
  if (!Array.isArray(p.textFor)) fail(where, '問いを作ったときの文章の写し(textFor)がない');
  else {
    const d = [];
    if (p.textFor.length !== p.paras.length) d.push('段落の数');
    p.paras.forEach((s, i) => { if (p.textFor[i] !== s) d.push((i + 1) + '段落目'); });
    if (d.length) fail(where, '文章が変わったので問いを見直す: ' + d.join('・'));
  }
  // 空所と下線部
  const blanks = (raw.match(/\{([^{}]+)\}/g) || []).map((m) => m.slice(1, -1));
  ['ア', 'イ', 'a'].forEach((k) => { if (blanks.filter((b) => b === k).length !== 1) fail(where, '空所(' + k + ')が文章にちょうど1つない'); });
  if (blanks.length !== 3) fail(where, '空所が ' + blanks.length + ' つ(ア・イ・a の3つにする)');
  const uls = (raw.match(/〔([^〔〕]*)〕/g) || []).map((m) => m.charAt(1));
  const ORDER = ['⑴', '⑵', '⑶'];
  uls.forEach((k, i) => { if (k !== ORDER[i]) fail(where, '下線部の番号が文章の順(⑴⑵)でない: ' + uls.join('')); });
  if (uls.length < 1 || uls.length > 2) fail(where, '下線部が ' + uls.length + ' か所');
  const asked = new Set();
  if (!Array.isArray(p.qs) || p.qs.length !== 5) { fail(where, '問いが5つでない'); return; }
  p.qs.forEach((q, i) => {
    const w = where + ' 問' + (i + 1);
    const slot = i + 1;
    if (SLOT_TYPES[slot].indexOf(q.type) < 0) fail(w, '問いの種類が ' + q.type + '(問' + slot + ' は ' + SLOT_TYPES[slot].join('・') + ')');
    passStat.slots[slot] = passStat.slots[slot] || {};
    passStat.slots[slot][q.type] = (passStat.slots[slot][q.type] || 0) + 1;
    if (!str(q.ask) || !str(q.why)) fail(w, '問いの文(ask)か正解の理由(why)がない');
    if (BAD.test(q.ask) || BAD.test(q.why)) fail(w, '問いの文・理由に NaN などがある');
    if (/(^|[^A-Za-z])[A-E]([^A-Za-z]|$)/.test(q.why)) fail(w, '正解の理由に選択肢の記号(A〜E)がある(並びをまぜるため書かない)');
    // 根拠の文
    if (!Array.isArray(q.basis) || !q.basis.length) fail(w, '正解の根拠の文(basis)がない');
    else q.basis.forEach((b) => {
      if (!str(b) || !p.paras.some((s) => once(s, b)) || !once(raw, b)) fail(w, '根拠の文が文章にちょうど1回出てこない: ' + b);
      if ((b.match(/\{/g) || []).length !== (b.match(/\}/g) || []).length || (b.match(/〔/g) || []).length !== (b.match(/〕/g) || []).length) fail(w, '根拠の文が、空所・下線の印を途中で切っている: ' + b);
    });
    // 聞く場所
    const targets = q.type === 'conj' ? (q.blanks || []) : q.target ? [q.target] : [];
    targets.forEach((k) => {
      asked.add(k);
      if (blanks.indexOf(k) < 0 && uls.indexOf(k) < 0) fail(w, '聞いている空所・下線部(' + k + ')が文章にない');
      if (uls.indexOf(k) >= 0) {
        const ut = GG.underlineText(p, k);
        if (qn(q.ask).indexOf(qn(ut)) < 0 || q.ask.indexOf('下線部' + k) < 0) fail(w, '問いの文に「下線部' + k + '」と下線部の言葉「' + ut + '」がない');
      }
    });
    if ((q.type === 'blank' && q.target !== 'a') || (q.type === 'meaning' && uls.indexOf(q.target) < 0)) fail(w, '聞く場所(target)がちがう');
    if (q.type === 'conj' || q.type === 'sum') {
      if (!Array.isArray(q.blanks) || q.blanks.join() !== 'ア,イ') fail(w, '空所が (ア)(イ) でない');
      if (q.type === 'sum' && (!str(q.summary) || !once(q.summary, '{ア}') || !once(q.summary, '{イ}'))) fail(w, '要約の文に(ア)(イ)がちょうど1つずつない');
      const all = [q.ans].concat(q.others || []);
      if (all.length !== 5 || !all.every((c) => Array.isArray(c) && c.length === 2 && c.every(str))) { fail(w, '組み合わせの選択肢が5つ(2語ずつ)でない'); return; }
      if (new Set(all.map((c) => c.join('|'))).size !== 5) fail(w, '組み合わせの選択肢が重なっている');
      // 空所ごとの語の ○/×。すべて ○ になる組み合わせは正解だけ
      const J = q.judge || {};
      const okWord = (k, word) => {
        const c = J[k] && J[k][word];
        if (typeof c !== 'string') { fail(w, '空所(' + k + ')の「' + word + '」の ○/× がない'); return false; }
        if (!/^(o|o:.+|x:.+)$/.test(c)) fail(w, '空所(' + k + ')の「' + word + '」の ○/× の書き方がちがう(× には理由): ' + c);
        return c.charAt(0) === 'o';
      };
      const fits = all.filter((c) => c.every((word, j) => okWord(q.blanks[j], word)));
      if (fits.length !== 1) fail(w, 'すべての空所が ○ になる組み合わせが ' + fits.length + ' つ: ' + fits.map((c) => c.join('・')).join(' / '));
      else if (fits[0] !== all[0]) fail(w, 'すべての空所が ○ になる組み合わせが、正解でない');
      if (q.ans.some((word) => q.why.indexOf(word) < 0)) fail(w, '正解の理由に、正解の語が書いていない');
    } else if (q.type === 'count' || q.type === 'insert') {
      if (!Array.isArray(q.list) || q.list.length !== 5 || new Set(q.list).size !== 5) { fail(w, '選択肢が5つでない・重なっている'); return; }
      if (q.list.indexOf(q.ans) < 0) fail(w, '正解が選択肢にない');
      q.list.forEach((c) => { if (c !== q.ans && !str((q.memo || {})[c])) fail(w, '選択肢「' + c + '」のメモがない'); });
      if (q.type === 'count' && q.list.join() !== '1つ,2つ,3つ,4つ,5つ') fail(w, 'いくつの選択肢が 1つ〜5つ でない');
      if (q.type === 'insert') {
        let at = -1;
        q.list.forEach((c) => {
          if (!once(plain, c) || c.slice(-1) !== '。') fail(w, '直前の言葉「' + c + '」が、文章に1回だけ出てくる文の終わりでない');
          const i = plain.indexOf(c);
          if (i < at) fail(w, '直前の言葉の選択肢が、文章の順でない');
          at = i;
        });
        if (!str(q.sentence) || plain.indexOf(q.sentence) >= 0) fail(w, '入れる文(sentence)がない・すでに文章にある');
      }
    } else {
      if (!str(q.ans) || !Array.isArray(q.others) || q.others.length !== 4) { fail(w, '正解とほかの選択肢4つがない'); return; }
      q.others.forEach((o) => { if (!Array.isArray(o) || !str(o[0]) || !str(o[1])) fail(w, 'ほかの選択肢「' + (o && o[0]) + '」のメモがない'); });
      const words = [q.ans].concat(q.others.map((o) => o[0]));
      if (new Set(words).size !== 5) fail(w, '選択肢が重なっている');
    }
  });
  blanks.concat(uls).forEach((k) => { if (!asked.has(k)) fail(where, '空所・下線部(' + k + ')を聞いている問いがない'); });
  passStat.rows.push({ 文章: p.id, 話題: p.topic, 字数: len, 問4: p.qs[3] && p.qs[3].type, 問5: p.qs[4] && p.qs[4].type });
}
// 画面用に作った問い: 正解がちょうど1つ・選択肢の重なり・正解の位置(まぜる問いだけ)・聞く場所の色
function passageBuilt(u) {
  const where0 = '言語 ' + u.no + ' ' + u.name;
  const ex = EXPECT.choubun;
  Object.keys(ex.slots).forEach((s) => Object.keys(ex.slots[s]).forEach((t) => {
    const n = (passStat.slots[s] || {})[t] || 0;
    if (n !== ex.slots[s][t]) fail(where0, '問' + s + ' の ' + t + ' が ' + n + '(決めた数は ' + ex.slots[s][t] + ')');
  }));
  const pos = [0, 0, 0, 0, 0];
  let built = 0, fixedN = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const rng = SPI.rng(seed + 7000000);
    const p = rng.pick(u.items);
    p.qItems.forEach((it) => {
      const where = where0 + ' ' + it.id;
      let q;
      try { q = GG.build(it, rng); } catch (e) { fail(where, '作れない: ' + e.message); return; }
      if (q.choices.length !== 5) fail(where, '選択肢が5つでない');
      if (q.choices.filter((c) => c.ok).length !== 1 || !q.choices[q.answerIndex].ok) fail(where, '正解がちょうど1つでない');
      if (new Set(q.choices.map((c) => c.text)).size !== 5) fail(where, '選択肢が重なっている');
      const ansText = Array.isArray(it.q.ans) ? it.q.ans.join('|') : it.q.ans;
      if (q.choices[q.answerIndex].text !== ansText) fail(where, '正解の選択肢が正解でない');
      if (q.time !== 360) fail(where, '目安時間が6分でない');
      if (BAD.test(q.text) || BAD.test(q.why)) fail(where, '問題文に NaN などがある');
      const html = GG.passageHtml(p, { now: q.target, basis: q.basis });
      if ((html.match(/<mark class="bs">/g) || []).length !== q.basis.length) fail(where, '根拠の文に色が付かない');
      q.target.forEach((k) => { if (html.indexOf('now" data-k="' + k + '"') < 0) fail(where, '聞く場所(' + k + ')に色が付かない'); });
      if (/[{}〔〕]/.test(html.replace(/<[^>]*>/g, ''))) fail(where, '文章の表示に、空所・下線の印が残っている');
      if (it.q.type === 'count' || it.q.type === 'insert') { fixedN++; return; }
      pos[q.answerIndex]++; built++;
    });
  }
  const row = { 形: u.no + ' ' + u.name + '(まぜる問い)', 問題数: u.items.length + '文章・' + u.items.length * 5 + '問', 生徒に出る: u.items.filter(GG.isOpen).length + '文章', '目安(秒)': 360 };
  pos.forEach((c, i) => {
    row[GG.LETTERS[i]] = pct(c, built);
    if (c / built < 0.15 || c / built > 0.25) fail(where0, '正解が ' + GG.LETTERS[i] + ' に入る割合が 15〜25% でない (' + pct(c, built) + ')');
  });
  row['並びを変えない問い(いくつ・補う位置)'] = fixedN + '/' + (fixedN + built);
  rows.push(row);
}
// 1回 = 1つの文章と5問。最近出した文章は出さない(文章の数の半分まで覚える)。確認の記録があり、保留でない文章だけ出す
function passagePlan(u, where) {
  for (let seed = 1; seed <= RUNS; seed++) {
    const plan = GG.planSession(u, SPI.rng(seed), { all: true, recent: [] });
    if (plan.length !== 5) fail(where, '5問でない');
    if (new Set(plan.map((it) => it.passage)).size !== 1) fail(where, '1回の5問が、1つの文章の問いでない');
    if (plan.map((it) => it.no).join() !== '1,2,3,4,5') fail(where, '問1〜問5 の順でない');
    if (plan.some((it) => it.id !== it.passage.id + '-' + it.no)) fail(where, '問いの番号が「文章の番号-1〜5」でない');
  }
  const ls = memStorage();
  const max = GG.recentMax(u, true);
  const rng = SPI.rng(12345);
  let bad = 0, minGap = Infinity;
  const last = {};
  for (let s = 0; s < 300; s++) {
    const recent = SPI.gengoStore.recent(ls, u.id);
    const p = GG.planSession(u, rng, { all: true, recent: recent })[0].passage;
    if (recent.indexOf(p.id) >= 0) bad++;
    if (p.id in last) minGap = Math.min(minGap, s - last[p.id]);
    last[p.id] = s;
    SPI.gengoStore.seen(ls, u.id, p.id, max);
  }
  if (bad) fail(where, '最近出した文章を選んだ(' + bad + ' 回)');
  if (SPI.gengoStore.recent(ls, u.id).length !== max) fail(where, '最近出した文章を覚える数が ' + max + ' でない');
  rows.push({ 形: u.no + ' ' + u.name + '(300回続けたとき)', 問題数: u.items.length + '文章', '覚える数': max + '文章', '同じ文章が再び出るまでの最短(回)': minGap });
  // 確認の記録がある文章だけ出す。保留の文章は、記録があっても出さない
  const saved = clearMarks(u);
  if (GG.available(u, false).length !== 0 || GG.planSession(u, SPI.rng(1), {}).length !== 0) fail(where, '確認の記録が0文章なのに問題が出る');
  u.items[3].checked = { ai: '2026-12-22' };
  u.items[4].checked = { ai: '2026-12-22', tantou: '2026-12-22', kokugo: '2026-12-22' }; u.items[4].horyu = 'テスト';
  for (let seed = 1; seed <= 50; seed++) {
    const plan = GG.planSession(u, SPI.rng(seed), {});
    if (plan.length !== 5 || plan.some((it) => it.passage !== u.items[3])) fail(where, '未確認・保留の文章が生徒に出る');
  }
  restoreMarks(u, saved);
}

// 確認の記録と保留の印を、いったん全部外す・もどす(テストの中だけ)
function clearMarks(u) {
  const s = u.items.map((it) => [it.checked, it.horyu]);
  u.items.forEach((it) => { it.checked = {}; delete it.horyu; });
  return s;
}
function restoreMarks(u, s) {
  u.items.forEach((it, i) => { it.checked = s[i][0]; if (s[i][1] === undefined) delete it.horyu; else it.horyu = s[i][1]; });
}

/* ---- 1. 問題の束(データ)の検査 ---- */
const allIds = new Set();
const units = GG.units.filter((u) => u.items.length);
// 抜き取りの数: 要確認でも保留でもない問題の1割(少なくとも5問)。長文は1文章=5問として文章の数で数える(tools/nukitori.js と同じ決まり)
const nukiRows = [];
// 固定(tools/nukitori-kotei.json があるとき。国語科に渡してから返ってくるまで): 抜き取りは固定した番号のままか確かめる。
// 数の決まりは確かめない(固定のあとで要確認が増えても、選び直さないため)。要確認の増減は表に出すだけ。
const KOTEI_FILE = path.join(ROOT, 'tools', 'nukitori-kotei.json');
const KOTEI = fs.existsSync(KOTEI_FILE) ? JSON.parse(fs.readFileSync(KOTEI_FILE, 'utf8')) : null;
if (KOTEI) {
  const now = units.reduce((a, u) => a.concat(u.items.filter((it) => it.nukitori).map((it) => it.id)), []);
  const lost = KOTEI.nukitori.filter((id) => !now.includes(id)), added = now.filter((id) => !KOTEI.nukitori.includes(id));
  if (lost.length || added.length) fail('言語 抜き取りの固定', '固定した抜き取り(' + KOTEI.date + ')と変わった。外れた: ' + (lost.join(' ') || 'なし') + ' / 増えた: ' + (added.join(' ') || 'なし') + '(固定のあいだは選び直さない)');
  const nowY = units.reduce((a, u) => a.concat(u.items.filter((it) => it.youkakunin).map((it) => it.id)), []);
  const yAdd = nowY.filter((id) => !KOTEI.youkakunin.includes(id)), yLost = KOTEI.youkakunin.filter((id) => !nowY.includes(id));
  console.log('\n抜き取りは ' + KOTEI.date + ' から固定(国語科に渡したもの)。固定のあとで要確認になった: ' + (yAdd.join(' ') || 'なし') + ' / 要確認でなくなった: ' + (yLost.join(' ') || 'なし'));
}
units.forEach((u) => {
  const per = u.passage ? 5 : 1;
  const free = u.items.filter((it) => !it.youkakunin && !it.horyu).length;
  const want = Math.min(free, Math.ceil(Math.max(5, Math.ceil(free * per / 10)) / per));
  const got = u.items.filter((it) => it.nukitori).length;
  if (!KOTEI && got !== want) fail('言語 ' + u.no + ' ' + u.name, '抜き取りの数が ' + got + '(決まりでは ' + want + '。node tools/nukitori.js で選び直す)');
  nukiRows.push({ 単元: u.no + ' ' + u.name, 全問: u.items.length * per, 要確認: u.items.filter((it) => it.youkakunin).length * per, 抜き取り: got * per, '抜き取り(追加)': u.items.filter((it) => it.tsuika).length * per,
    AIが確認: u.items.filter((it) => (it.checked || {}).ai).length * per, 担当者が確認: u.items.filter((it) => (it.checked || {}).tantou).length * per,
    国語科が確認: u.items.filter((it) => (it.checked || {}).kokugo).length * per, 保留: u.items.filter((it) => it.horyu).length * per, 生徒に出る: GG.available(u, false).length * per });
});
console.log('\n要確認・抜き取り・確認の記録・保留(問の数。長文は1文章=5問)');
console.table(nukiRows);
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
    // 確認の記録は3種類(ai・tantou・kokugo)で、値は付けた日。保留の問題には記録を付けない(2026-12-22)
    const ck = it.checked;
    if (!ck || typeof ck !== 'object') fail(where, '確認の記録(checked: {})がない');
    else Object.keys(ck).forEach((k) => {
      if (!GG.KAKUNIN.some((x) => x[0] === k)) fail(where, '確認の記録の種類がちがう: ' + k);
      if (!/^20\d\d-\d\d-\d\d$/.test(ck[k])) fail(where, '確認の記録に付けた日がない: ' + k);
    });
    if ('horyu' in it) {
      if (!str(it.horyu) || it.horyu.length > 120) fail(where, '保留の理由が空か長すぎる(1〜2行)');
      if (GG.kakuninNames(it).length) fail(where, '保留の問題に確認の記録がある');
      if (GG.isOpen(it) || GG.available(u, false).indexOf(it) >= 0) fail(where, '保留の問題が生徒に出る');
    }
    if ('tsuika' in it && (it.tsuika !== true || it.nukitori || it.horyu)) fail(where, '追加の抜き取り(tsuika)は、固定した抜き取り・保留でない問題に tsuika: true で付ける');
    // 要確認・抜き取りの印(2026-12-19)
    if ('youkakunin' in it && (!str(it.youkakunin) || it.youkakunin.length > 120)) fail(where, '要確認(youkakunin)の気になる点が空か長すぎる(1〜2行)');
    if ('nukitori' in it && it.nukitori !== true) fail(where, '抜き取りの印は nukitori: true だけ');
    if (!KOTEI && it.youkakunin && it.nukitori) fail(where, '要確認の問題が抜き取りになっている');   // 固定のあいだは、抜き取りの問題を直して要確認にしてもよい(抜き取りのまま)
    const f = u.formByNo[it.form];
    if (!f) { fail(where, '形の番号がちがう: ' + it.form); return; }
    formCount[it.form] = (formCount[it.form] || 0) + 1;
    const rk = it.type || it.rel;   // 単元1・2 は関係、単元3 からは語の種類(単元4 は語のまとまり)で数える
    if (rk) { relCount[it.form] = relCount[it.form] || {}; relCount[it.form][rk] = (relCount[it.form][rk] || 0) + 1; }
    // 正解の理由
    if (!u.passage && !str(it.why)) fail(where, '正解の理由(why)がない');   // 長文(単元7)は問いごとに why を持つ
    if (!u.passage && BAD.test(it.why)) fail(where, '正解の理由に NaN などがある');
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
      // 問いに出すもの: 単元1・2 と単元3 の形3 は語(word)、単元3 の形1・2 は意味の説明(mean)、
      // 単元5 の形1 は例の組、形3 は例文。形4(正しくないものを選ぶ)は問いの語がない
      let prompt;
      if (f.judge) prompt = null;
      else if (f.pairs) prompt = Array.isArray(it.ex) ? it.ex.join(' ― ') : '';
      else if (f.underline && !it.word) prompt = it.sent;
      else prompt = f.choose === 'word' ? it.mean : it.word;
      if ((prompt !== null && !str(prompt)) || !str(it.ans)) fail(where, '問題の語(意味の説明)・正解がない');
      if (!Array.isArray(it.others) || it.others.length !== 4) { fail(where, 'ほかの選択肢が4つでない'); return; }
      it.others.forEach((o) => {
        if (!Array.isArray(o) || !str(o[0])) fail(where, 'ほかの選択肢の語がない');
        if (!str(o[1])) fail(where, 'ほかの選択肢「' + o[0] + '」のちがう理由がない');
        else if (BAD.test(o[1])) fail(where, 'ちがう理由に NaN などがある');
      });
      // 選択肢の重なり(正解+ほか4つ。問題の語・例の語は選択肢に入れない)
      const words = [it.ans].concat(it.others.map((o) => o[0]));
      if (new Set(words).size !== words.length) fail(where, '選択肢が重なっている');
      if (words.indexOf(prompt) >= 0) fail(where, '問題の語が選択肢に入っている');
      if (it.ex) {
        if (!Array.isArray(it.ex) || it.ex.length !== 2) fail(where, '例の二語がない');
        else it.ex.forEach((x) => { if (words.indexOf(x) >= 0 || x === it.word) fail(where, '例の語「' + x + '」が問題か選択肢に入っている'); });
      }
      // 理由の中身が正解と合っている(単元1・2 は語と正解の両方。単元3 は形1・2 が正解の語、形3 が問いの言葉)
      if (f.underline) {
        // 単元4: 例文と5つの選択肢に、下線がちょうど1か所。下線部は同じ語(活用した形も可)。理由に正解の文の下線部
        const sents = [it.sent].concat(words);
        sents.forEach((s) => { if (underlines(s).length !== 1) fail(where, '下線が1か所でない: ' + s); });
        // 下線部が同じ語(単元4。単元5 は敬語の部分に線を引くので、語はそろえない)
        if (it.word) {
          const stems = String(it.word).split('・').map((v) => (v.length >= 2 ? v.slice(0, -1) : v));
          sents.forEach((s) => { const w = ulInner(s); if (!stems.some((st) => w.indexOf(st) === 0)) fail(where, '下線部が「' + it.word + '」でない: ' + s); });
        }
        if (new Set(sents).size !== sents.length) fail(where, '例文と同じ文が選択肢にある');
        if (it.why.indexOf(ulKey(it.ans)) < 0) fail(where, '正解の理由に、正解の文の下線部「' + ulKey(it.ans) + '」が書いていない');
        if (/[〔〕]/.test(it.why)) fail(where, '正解の理由に下線の印〔 〕がある');
        // 選択肢の印は、例文と同じ語のまとまり(れる・られる なら れる・られる:〜)
        if (u.groups) {
          if (!str(it.type)) fail(where, '語のまとまり(type)がない');
          const g = String(it.rel).split(':')[0];
          if (!(g in u.groups)) fail(where, '例文の印の語のまとまりがない: ' + it.rel);
          // 印の語のまとまりは、形1 は type(れる・られる、で(意味) など)、形2 は下線部の語(かける など)と同じ
          if (g !== it.type && g !== it.word) fail(where, '例文の印の語のまとまりが、type・word のどちらとも合わない: ' + it.rel);
          it.others.forEach((o) => { if (String(o[2]).split(':')[0] !== g) fail(where, '選択肢「' + o[0] + '」の印が、例文とちがう語のまとまり: ' + o[2]); });
        }
      } else if (f.pairs) {
        // 単元5 形1: 選択肢は「原形 ― 敬語」の組。敬語の側は1問の中で重ならない。理由に例の敬語と正解の敬語
        const parts = words.map((w) => String(w).split(' ― '));
        parts.forEach((p, i) => { if (p.length !== 2 || !str(p[0]) || !str(p[1])) fail(where, '選択肢が「原形 ― 敬語」の形でない: ' + words[i]); });
        const rights = parts.map((p) => p[1]);
        if (new Set(rights).size !== rights.length) fail(where, '選択肢の敬語が重なっている');
        if (words.indexOf(prompt) >= 0) fail(where, '例の組が選択肢に入っている');
        if (!Array.isArray(it.ex) || it.why.indexOf(it.ex[1]) < 0 || it.why.indexOf(parts[0][1]) < 0) fail(where, '正解の理由に、例の敬語か正解の敬語が書いていない');
      } else if (f.judge) {
        // 単元5 形4: まちがいの所(key)が正解の文にあり、理由にも書いてある
        if (!str(it.key) || it.ans.indexOf(it.key) < 0) fail(where, 'まちがいの所(key)が正解の文にない');
        else if (it.why.indexOf(it.key) < 0) fail(where, '正解の理由に、まちがいの所「' + it.key + '」が書いていない');
      } else if (f.choose === 'word') { if (it.why.indexOf(it.ans) < 0) fail(where, '正解の理由に、正解の語が書いていない'); }
      else if (f.choose === 'mean') { if (it.why.indexOf(it.word) < 0) fail(where, '正解の理由に、問いの言葉が書いていない'); }
      else if (it.why.indexOf(it.word) < 0 || it.why.indexOf(it.ans) < 0) fail(where, '正解の理由に、問題の語か正解の語が書いていない');
      if (f.choose) {
        // 単元3: 語の種類・近い語の数とメモ・答えが問いに書いてない
        if (!str(it.type)) fail(where, '語の種類(type)がない');
        const near = it.others.filter((o) => o[2] === NEAR);
        if (near.length < 1 || near.length > 2) fail(where, '近い語が ' + near.length + ' 個(1問に1〜2個にする)');
        it.others.forEach((o) => {
          if (o[2] !== undefined && o[2] !== NEAR) fail(where, '選択肢「' + o[0] + '」の印がちがう: ' + o[2]);
        });
        near.forEach((o) => { if (o[1].indexOf('当てはまらない') < 0) fail(where, '近い語「' + o[0] + '」のメモに、どこが当てはまらないかが書いていない'); });
        if (f.choose === 'word') words.forEach((w) => { if (it.mean.indexOf(w) >= 0) fail(where, '意味の説明の中に、選択肢の語「' + w + '」が入っている'); });
        if (f.choose === 'mean') words.forEach((w) => { if (w.indexOf(it.word) >= 0) fail(where, '意味の選択肢に、問いの言葉が入っている: ' + w); });
        if (it.skip !== undefined && !str(it.skip)) fail(where, '入れなかった語(skip)が空');
      }
      const key = f.underline ? it.form + '|' + it.sent : f.judge ? it.form + '|' + it.ans : it.form + '|' + (it.rel || it.type) + '|' + prompt;
      if (seenContent.has(key)) fail(where, '同じ形・同じ語・同じ関係の問題がほかにある');
      seenContent.add(key);
    } else if (f.kind === 'combo') {
      // 単元5 形5(正しいものを選ぶ)は例がなく、組は [場面, 文, …]
      if (!f.judge && (!Array.isArray(it.ex) || it.ex.length !== 2 || !str(it.ex[0]) || !str(it.ex[1]))) fail(where, '例の二語がない');
      if (!Array.isArray(it.pairs) || it.pairs.length !== 3) { fail(where, 'ア・イ・ウの組が3つでない'); return; }
      const pk = new Set();
      let hits = 0;
      it.pairs.forEach((p) => {
        if (!str(p[0]) || !str(p[1])) fail(where, '組の語がない');
        if (typeof p[2] !== 'boolean') fail(where, '組の「同じ関係か」が true/false でない');
        if (!str(p[3])) fail(where, '組「' + p[0] + '―' + p[1] + '」の理由がない');
        if (p[2] === true) hits++;
        if (f.judge) {
          // 単元5 形5: どの文にも見どころ(key)があり、文の中と理由の両方にある
          if (!str(p[5]) || String(p[1]).indexOf(p[5]) < 0) fail(where, '文「' + p[1] + '」の見どころ(key)が文の中にない');
          else if (it.why.indexOf(p[5]) < 0) fail(where, '正解の理由に、文の見どころ「' + p[5] + '」が書いていない');
          if (/[()()]/.test(p[0])) fail(where, '場面にかっこが入っている(かっこは画面で付ける): ' + p[0]);
        } else if (p[2] === true && (it.why.indexOf(p[0]) < 0 || it.why.indexOf(p[1]) < 0)) fail(where, '正解の理由に、当てはまる組「' + p[0] + '―' + p[1] + '」が書いていない');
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
      const key = it.form + '|' + (it.ex || []).join('|') + '|' + Array.from(pk).sort().join(',');
      if (seenContent.has(key)) fail(where, '同じ問題がほかにある');
      seenContent.add(key);
    } else if (f.kind === 'order') {
      checkOrder(u, f, it, where);
      const key = it.form + '|' + (it.parts || []).join('|');
      if (seenContent.has(key)) fail(where, '同じ問題がほかにある');
      seenContent.add(key);
    } else if (f.kind === 'passage') {
      checkPassage(u, it, where);
      if (seenContent.has(it.paras && it.paras.join(''))) fail(where, '同じ文章がほかにある');
      seenContent.add(it.paras && it.paras.join(''));
    } else fail(where, '形の種類がちがう: ' + f.kind);
    if (u.keigo) checkKeigo(u, f, it, where);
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
    if (it.word) (it.others || []).forEach((o) => add(it.word, o[0], it));
    (it.pairs || []).forEach((p) => add(p[0], p[1], it));
    // 単元5 形1: 選択肢そのものが「原形 ― 敬語」の組
    [it.ans].concat((it.others || []).map((o) => o[0])).forEach((s) => {
      const p = typeof s === 'string' ? s.split(' ― ') : [];
      if (p.length === 2) add(p[0], p[1], it);
    });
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

/* ---- 1c. 単元3 から: 正解の語(形3 は問いの言葉)は、前の単元に出てくる語にしない。単元の中でも重ならない
   (2026-12-18 先生の指示。前の単元の語は、例の語・問題の語・正解・選択肢・ア・イ・ウの組のどれでも) ---- */
function wordsOf(u) {
  const m = new Map();
  const add = (w, it) => { if (w && !m.has(w)) m.set(w, it.id); };
  u.items.forEach((it) => {
    (it.ex || []).forEach((w) => add(w, it));
    add(it.word, it);
    add(it.ans, it);
    (it.others || []).forEach((o) => add(o[0], it));
    (it.pairs || []).forEach((p) => { add(p[0], it); add(p[1], it); });
  });
  return m;
}
units.forEach((u, i) => {
  if (!u.forms.some((f) => f.choose)) return;
  const keys = new Map();
  u.items.forEach((it) => {
    const f = u.formByNo[it.form];
    const k = f && f.choose === 'mean' ? it.word : it.ans;
    const where = '言語 ' + u.no + ' ' + u.name + ' ' + it.id;
    if (keys.has(k)) fail(where, '正解の語(問いの言葉)「' + k + '」が ' + keys.get(k) + ' と重なっている');
    keys.set(k, it.id);
    units.slice(0, i).forEach((v) => {
      const theirs = wordsOf(v);
      if (theirs.has(k)) fail(where, '正解の語(問いの言葉)「' + k + '」が単元' + v.no + '(' + theirs.get(k) + ')に出てくる');
    });
  });
});

/* 並べかえ(単元6)を画面用に作ったとき: 記号の付け方から、正解を別に計算し直して比べる */
function checkOrderBuilt(f, it, q, where, st) {
  const n = it.parts.length;
  const L = f.mode === 'phrase' ? GG.LETTERS : ['ア', 'イ', 'ウ', 'エ', 'オ'];
  // q.shown[j] = 記号 j の語句(文)の、正しい順の番号
  if (q.shown.slice().sort().join() !== Array.from({ length: n }, (_, i) => i).join()) { fail(where, '記号の付け方がおかしい (' + it.id + ')'); return; }
  const lab = (p) => L[q.shown.indexOf(p)];
  // 問題文に、記号の順に語句(文)が出ている
  let at = -1;
  if (f.mode !== 'phrase') q.shown.forEach((p, j) => {
    const i = q.text.indexOf('<b>' + L[j] + '</b>' + GG.esc(it.parts[p]));
    if (i < 0 || i < at) fail(where, '問題文の記号と文が合わない (' + it.id + ')');
    at = i;
  });
  if (q.why.indexOf('正しい順: ' + Array.from({ length: n }, (_, i) => lab(i)).join(' → ')) < 0) fail(where, '理由の「正しい順」が合わない (' + it.id + ')');
  let expect;
  if (f.mode === 'phrase') {
    st.nth++; st.k[q.ask.k]++;
    if (q.text.indexOf('[' + (q.ask.k + 1) + ']') < 0) fail(where, '問題文に聞く場所がない (' + it.id + ')');
    expect = q.choices.map((c, j) => c.text === it.parts[q.ask.k] && q.shown[j] === q.ask.k);
    if (q.choices.some((c, j) => c.text !== it.parts[q.shown[j]])) fail(where, '選択肢が記号の順でない (' + it.id + ')');
  } else if (f.mode === 'perm') {
    const right = Array.from({ length: n }, (_, i) => lab(i)).join('―');
    expect = q.choices.map((c) => c.text === right);
    // 並べ方の形・記号の順に並んでいる・まちがいの並びの近さ
    q.choices.forEach((c) => { if (c.text.split('―').slice().sort().join() !== L.slice(0, n).slice().sort().join()) fail(where, '並べ方の選択肢の形がちがう (' + it.id + ')'); });
    for (let i = 1; i < q.choices.length; i++) {
      const a = q.choices[i - 1].text.split('―').map((x) => L.indexOf(x)), b = q.choices[i].text.split('―').map((x) => L.indexOf(x));
      if (!(a.join('') < b.join(''))) fail(where, '並べ方の選択肢が記号の順に並んでいない (' + it.id + ')');
    }
    q.choices.forEach((c) => {
      if (c.text === right) return;
      const s = c.text.split('―'), r = right.split('―');
      const diff = s.filter((x, i) => x !== r[i]).length;
      if (s[0] === r[0] || diff === 2) st.near++;
    });
  } else {
    if (q.ask.type === 'next') {
      st.next++;
      const p0 = q.shown[q.ask.x];
      if (p0 === n - 1) st.lastAns++;
      const want = p0 === n - 1 ? L[q.ask.x] + 'が最後の文' : lab(p0 + 1);
      expect = q.choices.map((c) => c.text === want);
      if (q.choices.length !== 5 || q.choices.some((c) => c.text === L[q.ask.x])) fail(where, '「次」の選択肢に、聞いた文が入っている (' + it.id + ')');
      if (q.choices[4].text !== L[q.ask.x] + 'が最後の文') fail(where, '「最後の文」の選択肢が最後にない (' + it.id + ')');
      if (q.text.indexOf(L[q.ask.x] + 'の次') < 0) fail(where, '問題文に「〜の次」がない (' + it.id + ')');
    } else {
      st.nth++; st.k[q.ask.k]++;
      expect = q.choices.map((c) => c.text === lab(q.ask.k));
      if (q.text.indexOf((q.ask.k + 1) + '番目') < 0) fail(where, '問題文に「〜番目」がない (' + it.id + ')');
    }
  }
  if (q.choices.some((c, j) => c.ok !== expect[j])) fail(where, '計算し直した正解と合わない (' + it.id + ')');
}

/* ---- 2. 画面用に作った問題の検査(正解がちょうど1つ・選択肢の重なり・正解の位置) ---- */
const rows = [];
units.forEach((u) => {
  if (u.passage) { passageBuilt(u); return; }
  u.forms.forEach((f) => {
    const where = '言語 ' + u.no + ' ' + u.name + ' / 形' + f.form;
    const pool = u.items.filter((it) => it.form === f.form);
    const n = f.kind === 'combo' ? 6 : 5;
    const pos = new Array(n).fill(0);
    const ostat = { next: 0, nth: 0, lastAns: 0, near: 0, k: [0, 0, 0, 0, 0] };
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
      if (f.kind === 'order') checkOrderBuilt(f, it, q, where, ostat);
      if (BAD.test(q.text) || BAD.test(q.why)) fail(where, '問題文に NaN などがある (' + it.id + ')');
      pos[q.answerIndex]++;
    }
    // 正解の位置の偏り(5択はどの位置も 15〜25%、6択は 12〜22%)
    const lo = n === 5 ? 0.15 : 0.12, hi = n === 5 ? 0.25 : 0.22;
    pos.forEach((c, i) => {
      const r = c / built;
      if (r < lo || r > hi) fail(where, '正解が ' + GG.LETTERS[i] + ' に入る割合が ' + (100 * lo) + '〜' + (100 * hi) + '% でない (' + (100 * r).toFixed(1) + '%)');
    });
    const row = { 形: u.no + '-' + f.form + ' ' + f.name, 問題数: pool.length, 生徒に出る: pool.filter(GG.isOpen).length, '目安(秒)': f.time };
    pos.forEach((c, i) => { row[GG.LETTERS[i]] = pct(c, built); });
    if (f.kind === 'order') {
      if (f.mode === 'pos') {
        row['次/何番目'] = ostat.next + '/' + ostat.nth;
        row['「最後の文」が正解'] = pct(ostat.lastAns, ostat.next);
        if (ostat.next < 0.4 * built || ostat.nth < 0.4 * built) fail(where, '「次」と「何番目」の聞き方が偏っている');
      }
      if (f.mode !== 'perm') {
        row['聞く場所 1〜5'] = ostat.k.map((c) => pct(c, ostat.nth)).join(' ');
        ostat.k.forEach((c) => { if (c < 0.12 * ostat.nth || c > 0.28 * ostat.nth) fail(where, '何番目を聞くかが偏っている'); });
      }
      if (f.mode === 'perm') row['まちがいの並びが正解に近い(平均)'] = (ostat.near / built).toFixed(1) + '/4';
    }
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
  if (u.passage) { passagePlan(u, where); return; }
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
  // 最近出した問題: 画面と同じ手順(5問を選ぶ → 1問ずつ seen)で 300 回続けて確かめる(2026-12-18 先生の承認)。
  // - その形に新しい問題(最近出していない問題)が残っているあいだは、最近出した問題を選ばない。
  // - 問題の少ない形で新しい問題がなくなったときだけ、その形でいちばん前に出した問題から選ぶ。
  const ls = memStorage();
  const max = GG.recentMax(u, true);
  const rng = SPI.rng(12345);
  const formOf = {};
  u.items.forEach((it) => { formOf[it.id] = it.form; });
  let badFresh = 0, badOldest = 0, forced = 0, total = 0, minGap = Infinity;
  const lastShown = {};
  let t = 0;
  for (let s = 0; s < 300; s++) {
    const recent = SPI.gengoStore.recent(ls, u.id);
    const plan = GG.planSession(u, rng, { all: true, recent: recent });
    u.forms.forEach((f) => {
      const S = plan.filter((it) => it.form === f.form);
      const freshN = u.items.filter((it) => it.form === f.form && recent.indexOf(it.id) < 0).length;
      const fromRecent = S.filter((it) => recent.indexOf(it.id) >= 0).map((it) => it.id);
      const need = Math.max(0, S.length - freshN);
      if (fromRecent.length !== need) { badFresh++; return; }
      if (!need) return;
      const oldest = recent.filter((id) => formOf[id] === f.form).slice(0, need);
      if (fromRecent.slice().sort().join() !== oldest.slice().sort().join()) badOldest++;
      forced += need;
    });
    plan.forEach((it) => {
      total++;
      if (it.id in lastShown) minGap = Math.min(minGap, t - lastShown[it.id]);
      lastShown[it.id] = t++;
      SPI.gengoStore.seen(ls, u.id, it.id, max);
    });
  }
  if (badFresh) fail(where, '新しい問題が残っているのに、最近出した問題を選んだ(' + badFresh + ' 回)');
  if (badOldest) fail(where, '新しい問題がないとき、その形でいちばん前に出した問題を選んでいない(' + badOldest + ' 回)');
  if (SPI.gengoStore.recent(ls, u.id).length !== max) fail(where, '最近出した問題を覚える数が ' + max + ' でない');
  rows.push({ 形: u.no + ' ' + u.name + '(300回続けたとき)', 問題数: u.items.length, '覚える数': max, '同じ問題が再び出るまでの最短(問)': minGap,
    '新しい問題がなく前の問題を出した': forced + '/' + total });

  // 確認の記録がある問題だけ出す: 未確認・保留の問題は all でないと出ない。出せる問題が0問なら「準備中」
  const saved = clearMarks(u);
  if (GG.available(u, false).length !== 0 || GG.planSession(u, SPI.rng(1), {}).length !== 0) fail(where, '確認の記録が0問なのに問題が出る');
  if (GG.available(u, true).length !== u.items.length) fail(where, '?all=1 で未確認・保留の問題が出ない');
  const three = [u.items[0], u.items[40], u.items[70]].filter(Boolean);
  three.forEach((it, i) => { it.checked = {}; it.checked[GG.KAKUNIN[i % 3][0]] = '2026-12-22'; });   // どの種類の記録でも出る
  u.items[1].checked = { ai: '2026-12-22', tantou: '2026-12-22', kokugo: '2026-12-22' }; u.items[1].horyu = 'テスト';   // 保留は記録があっても出ない
  for (let seed = 1; seed <= 50; seed++) {
    const plan = GG.planSession(u, SPI.rng(seed), {});
    if (plan.length !== three.length) fail(where, '確認の記録が ' + three.length + '問のとき、出る問題の数がちがう');
    if (plan.some((it) => three.indexOf(it) < 0)) fail(where, '未確認・保留の問題が生徒に出る');
  }
  restoreMarks(u, saved);
});

/* ---- 3b. 今の記録のまま、生徒の画面と同じ条件(all なし)で RUNS 回ずつ出す: 保留・未確認の問題が、ふつうの問題にもおかわりにも出ない ---- */
units.forEach((u) => {
  const where = '言語 ' + u.no + ' ' + u.name + ' 生徒の画面';
  if (!GG.available(u, false).length) return;   // 準備中
  const ls = memStorage(), rng = SPI.rng(20261222), max = GG.recentMax(u, false);
  const closed = new Set(u.items.filter((it) => it.horyu || !GG.kakuninNames(it).length).map((it) => it.id));
  for (let s = 0; s < RUNS; s++) {
    const plan = GG.planSession(u, rng, { recent: SPI.gengoStore.recent(ls, u.id) });
    if (plan.length !== Math.min(5, GG.available(u, false).length * (u.passage ? 5 : 1))) fail(where, '1回の問題の数がちがう: ' + plan.length);
    const got = u.passage ? plan.map((it) => it.passage) : plan.slice();
    if (!u.passage) {
      const used = plan.map((it) => it.id);
      plan.forEach((it) => { const o = GG.pickOkawari(u, it, used, SPI.gengoStore.recent(ls, u.id), rng, false); if (o) { used.push(o.id); got.push(o); } });
    }
    got.forEach((it) => { if (closed.has(it.id)) fail(where, '保留・未確認の問題が出た: ' + it.id); SPI.gengoStore.seen(ls, u.id, it.id, max); });
  }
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
console.log('言語 6 並べ方が2通り以上なので保留: ' + (orderStats.hold.join(' / ') || 'なし'));
console.log('言語 7 長文の読み取り: 文章ごとの字数と問いの種類');
console.table(passStat.rows);
if (fails) {
  console.log('\n失敗 ' + fails + ' 件:');
  Object.keys(failMsgs).slice(0, 60).forEach((k) => console.log('  ✗ ' + k + (failMsgs[k] > 1 ? ' ×' + failMsgs[k] : '')));
  process.exit(1);
}
console.log('\nすべて合格');
