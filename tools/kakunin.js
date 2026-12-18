/* 言語の問題を「確認済み」にする(国語の先生が印刷したページで OK を付けた問題)。
   使い方:
     node tools/kakunin.js douigo 1-5,8 12          … douigo-001〜005・008・012 を確認済みにする
     node tools/kakunin.js douigo-013 douigo-020     … 番号をそのまま書いてもよい
     node tools/kakunin.js --mikakunin douigo 8      … 確認済みを取り消す(未確認にもどす)
   gengo/<番号>-<単元ID>.js の「id: '…', checked: false」の行だけを書きかえる。 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'gengo');
let args = process.argv.slice(2);
const undo = args.includes('--mikakunin');
args = args.filter((a) => a !== '--mikakunin').join(' ').split(/[\s,、]+/).filter(Boolean);
if (!args.length) {
  console.log('使い方: node tools/kakunin.js douigo 1-5,8 12   (取り消しは --mikakunin)');
  process.exit(1);
}

// 番号の一覧を作る
const ids = [];
let unit = null;
const bad = [];
args.forEach((a) => {
  let m;
  if ((m = a.match(/^([a-z]+)-(\d{1,3})$/))) { ids.push(m[1] + '-' + m[2].padStart(3, '0')); unit = m[1]; }
  else if (/^[a-z]+$/.test(a)) unit = a;
  else if ((m = a.match(/^(\d{1,3})(?:[-〜~](\d{1,3}))?$/)) && unit) {
    const a1 = Number(m[1]), b1 = Number(m[2] || m[1]);
    for (let n = Math.min(a1, b1); n <= Math.max(a1, b1); n++) ids.push(unit + '-' + String(n).padStart(3, '0'));
  } else bad.push(a);
});
if (bad.length) { console.log('読めなかった指定: ' + bad.join(' ') + '(単元の ID を先に書いてください。例: douigo 1-5)'); process.exit(1); }

const files = fs.readdirSync(DIR).filter((f) => /^\d\d-[a-z]+\.js$/.test(f));
const to = undo ? 'false' : 'true';
const changed = [], already = [], missing = [];
const byFile = {};
ids.forEach((id) => {
  const u = id.replace(/-\d+$/, '');
  const f = files.find((x) => x.replace(/^\d\d-|\.js$/g, '') === u);
  if (!f) { missing.push(id); return; }
  (byFile[f] = byFile[f] || []).push(id);
});
Object.keys(byFile).forEach((f) => {
  const p = path.join(DIR, f);
  let src = fs.readFileSync(p, 'utf8');
  byFile[f].forEach((id) => {
    const re = new RegExp("(id: '" + id + "', checked: )(true|false)");
    const m = src.match(re);
    if (!m) { missing.push(id); return; }
    if (m[2] === to) { already.push(id); return; }
    src = src.replace(re, '$1' + to);
    changed.push(id);
  });
  fs.writeFileSync(p, src, 'utf8');
});

console.log((undo ? '未確認にもどした: ' : '確認済みにした: ') + (changed.length ? changed.join(' ') : 'なし') + '(' + changed.length + '問)');
if (already.length) console.log('もともと' + (undo ? '未確認' : '確認済み') + ': ' + already.join(' '));
if (missing.length) { console.log('見つからない番号: ' + missing.join(' ')); process.exitCode = 1; }
// 単元ごとの確認済みの数
Object.keys(byFile).forEach((f) => {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  const all = (src.match(/checked: (true|false)/g) || []).length;
  const ok = (src.match(/checked: true/g) || []).length;
  console.log(f + ': 確認済み ' + ok + ' / ' + all + '問');
});
