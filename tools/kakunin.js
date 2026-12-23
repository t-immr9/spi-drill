/* 言語と一般常識の問題に、確認の記録を付ける(2026-12-22 先生の指示で、だれが確かめたかを3種類に分けた)。
   使い方(はじめに種類を書く):
     node tools/kakunin.js --ai      douigo 1-5,8 12      … AIが確認
     node tools/kakunin.js --tantou  nigo 3 6 choubun 6   … 担当者が確認(先生が「見た」と伝えた問題だけ)
     node tools/kakunin.js --kokugo  keigo-013 keigo-020  … 国語科が確認(国語科の先生が実際に見た問題だけ)
     node tools/kakunin.js --horyu '理由' douigo 33       … 保留にする(確認の記録は3種類とも消える。生徒に出ない)
     node tools/kakunin.js --kaijo   douigo 33            … 保留を外す(記録は空になるので、確かめ直してから付ける)
     --torikesi を足すと、その種類の記録を取り消す(例: --ai --torikesi douigo 8)
   決まり:
   - 記録には付けた日が入る: checked: { ai: '2026-12-22', tantou: '2026-12-25' }。1問に2つ以上付いてよい。
   - どれか1つの記録があり、保留でない問題が、生徒に出る(core/gengo.js の GG.isOpen)。
   - 保留の問題には記録を付けられない。問題を直したら、前の記録は使えないので付け直す(--horyu か --torikesi で消す)。
   gengo/<番号>-<単元ID>.js と joushiki/<分野>/<単元ID>.js の「id: '…', checked: {…}, horyu: '…',」の所だけを書きかえる。
   一般常識も同じ使い方(例: node tools/kakunin.js --ai chiri 1-20。2026-12-23)。 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const NAMES = { ai: 'AIが確認', tantou: '担当者が確認', kokugo: '国語科が確認' };
const USAGE = '使い方: node tools/kakunin.js --ai|--tantou|--kokugo [--torikesi] douigo 1-5,8 12\n' +
  '        node tools/kakunin.js --horyu \'理由\' douigo 33 / --kaijo douigo 33';
function stop(msg) { console.log(msg + '\n' + USAGE); process.exit(1); }

const argv = process.argv.slice(2);
const modes = [], rest = [];
let undo = false, reason = '';
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--torikesi') undo = true;
  else if (a === '--horyu') { modes.push('horyu'); reason = String(argv[++i] || '').trim(); }
  else if (/^--(ai|tantou|kokugo|kaijo)$/.test(a)) modes.push(a.slice(2));
  else if (/^--/.test(a)) stop('知らない指定: ' + a);
  else rest.push(a);
}
if (modes.length !== 1) stop('種類を1つだけ書いてください(だれが確かめたかを、まとめて付けることはできません)。');
const mode = modes[0];
if (undo && !NAMES[mode]) stop('--torikesi は --ai・--tantou・--kokugo といっしょに使います。');
if (mode === 'horyu' && (!reason || reason.length > 120 || /['\\\n]/.test(reason) || /^[a-z]+(-\d+)?$/.test(reason))) stop('保留の理由を1〜120字で書いてください(半角の \' は使えません)。');

// 番号の一覧を作る
const ids = [], bad = [];
let unit = null;
rest.join(' ').split(/[\s,、]+/).filter(Boolean).forEach((a) => {
  let m;
  if ((m = a.match(/^([a-z]+)-(\d{1,3})$/))) { ids.push(m[1] + '-' + m[2].padStart(3, '0')); unit = m[1]; }
  else if (/^[a-z]+$/.test(a)) unit = a;
  else if ((m = a.match(/^(\d{1,3})(?:[-〜~](\d{1,3}))?$/)) && unit) {
    const a1 = Number(m[1]), b1 = Number(m[2] || m[1]);
    for (let n = Math.min(a1, b1); n <= Math.max(a1, b1); n++) ids.push(unit + '-' + String(n).padStart(3, '0'));
  } else bad.push(a);
});
if (bad.length) stop('読めなかった指定: ' + bad.join(' ') + '(単元の ID を先に書いてください。例: douigo 1-5)');
if (!ids.length) stop('問題の番号がありません。');

const d = new Date();
const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const JDIR = path.join(ROOT, 'joushiki');
const files = fs.readdirSync(path.join(ROOT, 'gengo')).filter((f) => /^\d\d-[a-z]+\.js$/.test(f)).sort().map((f) => 'gengo/' + f);
if (fs.existsSync(JDIR)) fs.readdirSync(JDIR).sort().forEach((d) => {
  if (fs.statSync(path.join(JDIR, d)).isDirectory()) fs.readdirSync(path.join(JDIR, d)).filter((f) => /^[a-z]+\.js$/.test(f)).sort().forEach((f) => files.push('joushiki/' + d + '/' + f));
});
const unitOf = (f) => f.replace(/^.*\//, '').replace(/^\d\d-|\.js$/g, '');
const HEAD = (id) => new RegExp("(\\{ id: '" + id + "', )checked: \\{([^}]*)\\},( horyu: '[^']*',)?");
const show = (c) => { const k = Object.keys(NAMES).filter((x) => c[x]); return k.length ? '{ ' + k.map((x) => x + ": '" + c[x] + "'").join(', ') + ' }' : '{}'; };
const changed = [], same = [], held = [], missing = [], src = {};
ids.forEach((id) => {
  const f = files.find((x) => unitOf(x) === id.replace(/-\d+$/, ''));
  if (f && !(f in src)) src[f] = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const m = f && src[f].match(HEAD(id));
  if (!m) { missing.push(id); return; }
  let c = {}, h = m[3] || '';
  m[2].replace(/(\w+): '([^']*)'/g, (_, k, v) => { c[k] = v; });
  if (mode === 'horyu') { c = {}; h = " horyu: '" + reason + "',"; }
  else if (mode === 'kaijo') h = '';
  else if (undo) delete c[mode];
  else if (h) { held.push(id); return; }
  else if (!c[mode]) c[mode] = day;
  const to = m[1] + 'checked: ' + show(c) + ',' + h;
  if (to === m[0]) { same.push(id); return; }
  src[f] = src[f].replace(m[0], () => to);
  changed.push(id);
});
if (changed.length) Object.keys(src).forEach((f) => fs.writeFileSync(path.join(ROOT, f), src[f], 'utf8'));

const what = mode === 'horyu' ? '保留にした' : mode === 'kaijo' ? '保留を外した' : '「' + NAMES[mode] + '」の記録を' + (undo ? '取り消した' : '付けた');
console.log(what + ': ' + (changed.join(' ') || 'なし') + '(' + changed.length + ')');
if (same.length) console.log('もともとそうなっている: ' + same.join(' '));
if (held.length) { console.log('保留なので記録を付けなかった: ' + held.join(' ')); process.exitCode = 1; }
if (missing.length) { console.log('見つからない番号: ' + missing.join(' ')); process.exitCode = 1; }
// 単元ごとの数(長文は文章の数)
console.table(files.map((f) => {
  const row = { 単元: unitOf(f), 全部: 0, AIが確認: 0, 担当者が確認: 0, 国語科が確認: 0, 保留: 0, 生徒に出る: 0 };
  fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\{ id: '[a-z]+-\d{3}', checked: \{([^}]*)\},( horyu: ')?/g, (_, c, h) => {
    row.全部++;
    Object.keys(NAMES).forEach((k) => { if (c.indexOf(k + ':') >= 0) row[NAMES[k]]++; });
    if (h) row.保留++; else if (c.trim()) row.生徒に出る++;
    return '';
  });
  return row;
}));
