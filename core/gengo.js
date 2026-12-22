/* 言語分野の仕組み(2026-12-18)。
   数値を変える非言語(engine.js)とちがい、単元ごとに自作の「問題の束」(gengo/*.js)を持ち、そこからくじで出す。
   - 生徒には、確認の記録(checked)が1つ以上あり、保留(horyu)でない問題だけ出す。index.html?all=1(先生用)では未確認・保留も出す。
   - 1回5問。その単元の形をすべて1問以上、残りはランダムな形。形の番号順に出す。
   - 最近出した問題(単元ごとに、出せる問題の数の半分まで)は出さない。
   - 選択肢の並びは毎回まぜ、正解の位置はくじで決める。ア・イ・ウの組み合わせの形は、ア・イ・ウの順をまぜる。
   画面がなくても動く(テストから直接呼ぶ)。 */
(function (G) {
  var SPI = G.SPI = G.SPI || {};
  var GG = SPI.gengo = {};

  GG.LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  GG.KANA = ['ア', 'イ', 'ウ'];
  // ア・イ・ウから選ぶ形の選択肢(本番と同じ6つ。「全部」「どれもない」はない)
  GG.COMBOS = [[0], [1], [2], [0, 1], [0, 2], [1, 2]];
  GG.COMBO_LABELS = ['アだけ', 'イだけ', 'ウだけ', 'アとイ', 'アとウ', 'イとウ'];

  // 7単元(参考書の順)。問題の束は gengo/*.js が addUnit で足す。束のない単元は「準備中」
  GG.units = [
    { no: 1, id: 'douigo', name: '同意語・反意語' },
    { no: 2, id: 'nigo', name: '二語の関係' },
    { no: 3, id: 'goku', name: '語句の意味' },
    { no: 4, id: 'bunpou', name: '文法' },
    { no: 5, id: 'keigo', name: '敬語' },
    { no: 6, id: 'seijo', name: '文章整序' },
    { no: 7, id: 'choubun', name: '長文の読み取り' }
  ];
  GG.unitById = {};
  GG.units.forEach(function (u) { u.forms = []; u.items = []; GG.unitById[u.id] = u; });

  GG.addUnit = function (def) {
    var u = GG.unitById[def.id];
    if (!u) throw new Error('言語の単元の ID がちがう: ' + def.id);
    u.forms = def.forms.slice().sort(function (a, b) { return a.form - b.form; });
    u.formByNo = {};
    u.forms.forEach(function (f) { u.formByNo[f.form] = f; });
    u.items = def.items;
    u.items.forEach(function (it) { it.unit = u.id; });
    // 長文(単元7): 束の1つ1つは文章。1回 = 1つの文章とその問い5問。問いは qItems(番号は 文章の番号-1〜5)
    if (def.passage) {
      u.passage = true;
      u.items.forEach(function (p) {
        p.qItems = p.qs.map(function (q, i) {
          var qi = { id: p.id + '-' + (i + 1), unit: u.id, form: p.form, no: i + 1, passage: p, q: q };
          return qi;
        });
      });
    }
  };

  GG.esc = function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  // 下線の印: 〔 〕で囲んだところを下線にする(単元4 文法 から。2026-12-18)。esc したあとの文字に使う
  GG.mark = function (html) {
    return String(html).replace(/〔([^〔〕]*)〕/g, '<u class="gu">$1</u>');
  };

  /* ---- 確認の記録(2026-12-22 先生の指示で3種類に分けた) ----
     checked: { ai: '日付', tantou: '日付', kokugo: '日付' } … だれが確かめたか。ないものは書かない({} は、まだだれも確かめていない)
     horyu: '理由' … 保留。確認の記録があっても、生徒には出さない
     印は tools/kakunin.js で付ける。長文(単元7)は文章ごと。 */
  GG.KAKUNIN = [['ai', 'AIが確認'], ['tantou', '担当者が確認'], ['kokugo', '国語科が確認']];
  GG.kakuninNames = function (it) {
    var c = (it.passage || it).checked || {};
    return GG.KAKUNIN.filter(function (k) { return c[k[0]]; }).map(function (k) { return k[1]; });
  };
  // 生徒に出してよい問題か
  GG.isOpen = function (it) {
    it = it.passage || it;
    return !it.horyu && GG.kakuninNames(it).length > 0;
  };
  // 先生用の表示(保留 / 未確認 / AIが確認・担当者が確認)
  GG.stateText = function (it) {
    if ((it.passage || it).horyu) return '保留';
    return GG.kakuninNames(it).join('・') || '未確認';
  };

  /* ---- 出せる問題 ---- */
  GG.available = function (u, all) {
    return u.items.filter(function (it) { return all || GG.isOpen(it); });
  };
  // 最近出した問題を覚える数(出せる問題の数の半分)
  GG.recentMax = function (u, all) { return Math.floor(GG.available(u, all).length / 2); };

  // その形の問題から1つ選ぶ。used(この回に出した)は出さない。recent(最近出した)はなるべく出さない。
  // recent に入っていないものがなければ、recent のいちばん古いもの(前のほう)を選ぶ。
  GG.pickItem = function (pool, form, used, recent, rng) {
    var c = pool.filter(function (it) { return it.form === form && used.indexOf(it.id) < 0; });
    if (!c.length) return null;
    var fresh = c.filter(function (it) { return recent.indexOf(it.id) < 0; });
    if (fresh.length) return rng.pick(fresh);
    c.sort(function (a, b) { return recent.indexOf(a.id) - recent.indexOf(b.id); });
    return c[0];
  };

  // 1回分の問題を選ぶ。opt = { all, recent, count }
  GG.planSession = function (u, rng, opt) {
    opt = opt || {};
    var pool = GG.available(u, opt.all);
    var recent = opt.recent || [];
    if (u.passage) {   // 長文: 文章を1つ選び(最近出した文章はなるべく出さない)、その問い5問を出す
      var p = GG.pickItem(pool, 1, [], recent, rng);
      return p ? p.qItems.slice() : [];
    }
    var count = Math.min(opt.count || 5, pool.length);
    var forms = u.forms.map(function (f) { return f.form; })
      .filter(function (fm) { return pool.some(function (it) { return it.form === fm; }); });
    if (!count || !forms.length) return [];
    var slots = forms.slice(0, count);
    while (slots.length < count) slots.push(rng.pick(forms));
    var used = [], list = [];
    slots.forEach(function (fm) {
      var it = GG.pickItem(pool, fm, used, recent, rng);
      if (!it) {   // その形が足りないときは、ほかの形から
        for (var k = 0; k < forms.length && !it; k++) it = GG.pickItem(pool, forms[k], used, recent, rng);
      }
      if (it) { used.push(it.id); list.push(it); }
    });
    list.sort(function (a, b) { return a.form - b.form; });
    return list;
  };

  // おかわり: 同じ形の別の問題(この回に出していないもの)。なければ同じ単元のほかの形から。なければ null
  GG.pickOkawari = function (u, item, used, recent, rng, all) {
    var pool = GG.available(u, all);
    var it = GG.pickItem(pool, item.form, used, recent, rng);
    if (it) return it;
    for (var k = 0; k < u.forms.length && !it; k++) it = GG.pickItem(pool, u.forms[k].form, used, recent, rng);
    return it;
  };

  /* ---- 1問を画面用の形にする ---- */
  GG.build = function (item, rng) {
    if (item.passage) return GG.buildPassageQ(item, rng);
    var u = GG.unitById[item.unit];
    var f = u.formByNo[item.form];
    var choices, answerIndex, shown = null;
    if (f.kind === 'pick') {
      // 正解の位置を先にくじで決め、残りの選択肢をまぜて並べる
      var others = rng.shuffle(item.others.map(function (o) { return o[0]; }));
      answerIndex = rng.int(0, others.length);
      var labels = others.slice();
      labels.splice(answerIndex, 0, item.ans);
      choices = labels.map(function (l, i) { return { label: GG.mark(GG.esc(l)), text: l, ok: i === answerIndex }; });
    } else if (f.kind === 'combo') {
      // ア・イ・ウの順をまぜる。当てはまる組の記号から、6つの選択肢のどれが正解かが決まる
      var order = rng.shuffle([0, 1, 2]);
      shown = order.map(function (i) { return item.pairs[i]; });
      var hit = [];
      shown.forEach(function (p, j) { if (p[2] === true) hit.push(j); });
      answerIndex = -1;
      GG.COMBOS.forEach(function (c, i) { if (c.join() === hit.join()) answerIndex = i; });
      choices = GG.COMBO_LABELS.map(function (l, i) { return { label: l, text: l, ok: i === answerIndex }; });
    } else if (f.kind === 'order') {
      return GG.buildOrder(item, f, rng);
    } else {
      throw new Error('形の種類がちがう: ' + f.kind);
    }
    return {
      id: item.id, unit: item.unit, form: item.form, item: item,
      name: f.name, time: f.time, kind: f.kind,
      text: f.text(item, shown),
      choices: choices, answerIndex: answerIndex, shown: shown,
      wide: f.kind === 'combo',   // 6択は 3 列 × 2 段に並べる
      why: GG.esc(item.why)
    };
  };

  /* ---- 長文の読み取り(単元7。2026-12-19) ----
     文章の書き方(gengo/07-choubun.js の paras):
       {ア} {イ} {a} … 空所。画面では(ア)(イ)(ａ)
       〔⑴あたりまえの景色〕 … 下線部。はじめの1字(⑴⑵)が番号。画面では番号を小さく前に付けて下線
     問いの種類(q.type):
       conj  … 文章の空所(ア)(イ)に入る、つなぎのことばの組み合わせ(judge: 空所ごとの語の ○/×)
       sum   … 要約した文(summary)の空所(ア)(イ)に入る語の組み合わせ(judge は conj と同じ)
       blank … 空所(ａ)に入る語句 / meaning … 下線部の、ここでの意味 / content … 下線部の内容・理由 / whole … 文章の内容に合うもの
       count … いくつあるか(選択肢は 1つ〜5つ の順のまま) / insert … 文を補う位置(選択肢は、直前の言葉を文章の順のまま)
     選択肢: conj・sum・blank・meaning・content・whole は毎回まぜ、正解の位置をくじで決める。count・insert は並びを変えない。 */
  GG.TYPE_NAMES = { conj: '空所(つなぎのことば)', sum: '要約', blank: '空所(語句)', meaning: '下線部の意味', content: '下線部の内容', whole: '文章の内容', count: '内容(いくつ)', insert: '文を補う位置' };
  GG.PASSAGE_TIME = 360;   // 文章1つと5問で6分(参考書の制限時間)
  GG.zen = function (k) { return /^[a-z]$/.test(k) ? String.fromCharCode(k.charCodeAt(0) + 0xFEE0) : k; };
  // 下線部の文字(番号を除く)。target が ⑴ なら「あたりまえの景色」
  GG.underlineText = function (p, target) {
    var t = null;
    p.paras.forEach(function (s) { s.replace(/〔([^〔〕]*)〕/g, function (_, x) { if (x.charAt(0) === target) t = x.slice(1); }); });
    return t;
  };
  // 記号を画面の字にした文章(テストで、選択肢の語が文章にあるかを確かめるのに使う)
  GG.plainPara = function (s) {
    return String(s).replace(/\{([^{}]+)\}/g, function (_, k) { return '（' + GG.zen(k) + '）'; }).replace(/〔(.)([^〔〕]*)〕/g, '$2');
  };
  // 文章の HTML。opt.now = 色を付ける空所・下線部の番号、opt.basis = 根拠の文(画面では答えたあとに色が付く)
  GG.passageHtml = function (p, opt) {
    opt = opt || {};
    var now = opt.now || [], basis = opt.basis || [];
    return p.paras.map(function (s) {
      basis.forEach(function (b) { var i = s.indexOf(b); if (i >= 0) s = s.slice(0, i) + '\u0001' + b + '\u0002' + s.slice(i + b.length); });
      var h = GG.esc(s).replace(/\u0001/g, '<mark class="bs">').replace(/\u0002/g, '</mark>')
        .replace(/\{([^{}]+)\}/g, function (_, k) { return '<span class="cb' + (now.indexOf(k) >= 0 ? ' now' : '') + '" data-k="' + k + '">（' + GG.zen(k) + '）</span>'; })
        .replace(/〔(.)([^〔〕]*)〕/g, function (_, k, x) { return '<u class="gu cu' + (now.indexOf(k) >= 0 ? ' now' : '') + '" data-k="' + k + '"><small>' + k + '</small>' + x + '</u>'; });
      return '<p>' + h + '</p>';
    }).join('');
  };
  // 組み合わせの選択肢の表示(ア たとえば / イ しかし)
  GG.pairHtml = function (blanks, words) {
    return words.map(function (w, i) { return '<span class="cpair"><i>' + blanks[i] + '</i>' + GG.esc(w) + '</span>'; }).join('');
  };
  GG.buildPassageQ = function (item, rng) {
    var q = item.q, t = q.type, choices, answerIndex;
    if (t === 'count' || t === 'insert') {
      choices = q.list.map(function (s) { return { label: GG.esc(s), text: s, ok: s === q.ans }; });
    } else {
      var combo = t === 'conj' || t === 'sum';
      var others = rng.shuffle(q.others.map(function (o) { return combo ? o : o[0]; }));
      var k = rng.int(0, others.length);
      var all = others.slice(); all.splice(k, 0, q.ans);
      choices = all.map(function (c, i) {
        return combo ? { label: GG.pairHtml(q.blanks, c), text: c.join('|'), ok: i === k } : { label: GG.esc(c), text: c, ok: i === k };
      });
    }
    choices.forEach(function (c, i) { if (c.ok) answerIndex = i; });
    var text = '<span class="gi">' + GG.esc(q.ask) + '</span>';
    if (t === 'sum') text += '<span class="gx gsum">' + GG.esc(q.summary).replace(/\{([^{}]+)\}/g, function (_, k) { return '<span class="cb">（' + k + '）</span>'; }) + '</span>';
    if (t === 'insert') text += '<span class="gx gins">' + GG.esc(q.sentence) + '</span>';
    var target = t === 'conj' ? q.blanks.slice() : q.target ? [q.target] : [];
    return {
      id: item.id, unit: item.unit, form: item.form, item: item, passage: item.passage,
      name: '問' + item.no + ' ' + GG.TYPE_NAMES[t], time: GG.PASSAGE_TIME, kind: 'passage',
      text: text, choices: choices, answerIndex: answerIndex, wide: false,
      target: target, basis: q.basis.slice(),
      why: GG.esc(q.why)
    };
  };

  /* ---- 並べかえ(単元6 文章整序。2026-12-19) ----
     item.parts は正しい順の語句(文)。表示する記号(A〜E / ア〜オ)は毎回くじで付けかえる。
     f.mode: 'phrase' = [1]〜[5] の [k] に入る語句 / 'perm' = 正しい順番 / 'pos' = 「Xの次」か「k番目」 */
  GG.ORDER_KANA = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'];
  // 長さ n のすべての並べ方
  GG.perms = function (n) {
    var out = [];
    (function rec(cur, rest) {
      if (!rest.length) { out.push(cur); return; }
      rest.forEach(function (x, i) { rec(cur.concat([x]), rest.slice(0, i).concat(rest.slice(i + 1))); });
    })([], Array.apply(null, { length: n }).map(function (_, i) { return i; }));
    return out;
  };
  // つながりの表(先頭・最後・すぐ後ろ)に合う並べ方。正しい並べ方が1つだけなら [[0,1,…,n-1]] になる
  GG.tableOrders = function (item) {
    var T = item.table;
    return GG.perms(item.parts.length).filter(function (p) {
      if (!T.first[p[0]][0] || !T.last[p[p.length - 1]][0]) return false;
      for (var i = 1; i < p.length; i++) if (!T.next[p[i - 1]][p[i]][0]) return false;
      return true;
    });
  };
  GG.buildOrder = function (item, f, rng) {
    var n = item.parts.length;
    var L = f.mode === 'phrase' ? GG.LETTERS : GG.ORDER_KANA;
    var shown = rng.shuffle(Array.apply(null, { length: n }).map(function (_, i) { return i; }));   // shown[記号の番号] = 正しい順の番号
    var labelOf = []; shown.forEach(function (p, j) { labelOf[p] = L[j]; });
    var orderText = labelOf.slice(0, n).join(' → ');
    var ask = null, choices, answerIndex;
    if (f.mode === 'phrase') {
      var k = rng.int(0, n - 1);
      ask = { type: 'nth', k: k };
      choices = shown.map(function (p) { return { label: GG.esc(item.parts[p]), text: item.parts[p], ok: p === k }; });
    } else if (f.mode === 'perm') {
      // 正しい並びと、まちがいの並び4つ。正しい並びの一部を入れかえたもの(先頭が同じ・となりを1か所入れかえ)を選びやすくする
      var right = labelOf.slice(0, n).join('―');
      var cands = GG.perms(n).map(function (p) { return p.map(function (x) { return labelOf[x]; }); })
        .filter(function (s) { return s.join('―') !== right; });
      var pool = [];
      cands.forEach(function (s) {
        var near = s[0] === labelOf[0];
        for (var i = 0; i + 1 < n && !near; i++) {
          var t = labelOf.slice(0, n); var tmp = t[i]; t[i] = t[i + 1]; t[i + 1] = tmp;
          if (t.join('―') === s.join('―')) near = true;
        }
        for (var w = 0; w < (near ? 3 : 1); w++) pool.push(s.join('―'));
      });
      // 正解の位置(記号の順に並べたときに上から何番目か)を先にくじで決め、その上と下から選ぶ(正解が真ん中に寄らないように)
      var rk = GG.kanaKey(right);
      var below = pool.filter(function (s) { return GG.kanaKey(s) < rk; }), above = pool.filter(function (s) { return GG.kanaKey(s) > rk; });
      var nb = {}, na = {};
      below.forEach(function (s) { nb[s] = 1; }); above.forEach(function (s) { na[s] = 1; });
      var ks = [0, 1, 2, 3, 4].filter(function (k) { return Object.keys(nb).length >= k && Object.keys(na).length >= 4 - k; });
      var kpos = rng.pick(ks);
      var take = function (arr, m) {
        var got = [];
        while (got.length < m) { var c = rng.pick(arr); if (got.indexOf(c) < 0) got.push(c); }
        return got;
      };
      var picked = take(below, kpos).concat(take(above, 4 - kpos));
      var all = picked.concat([right]).sort(function (a, b) { return GG.kanaKey(a) < GG.kanaKey(b) ? -1 : 1; });
      // 画面では「ア → イ → エ → ウ」と出す(「―」はのばす音の「ー」に見えるため)
      choices = all.map(function (s) { return { label: s.split('―').join(' → '), text: s, ok: s === right }; });
    } else if (f.mode === 'pos') {
      if (rng.int(0, 1) === 0) {
        var x = rng.int(0, n - 1);   // 記号の番号
        var p0 = shown[x];
        ask = { type: 'next', x: x, label: L[x] };
        choices = [];
        for (var j = 0; j < n; j++) if (j !== x) choices.push({ label: L[j], text: L[j], ok: shown[j] === p0 + 1 });
        choices.push({ label: L[x] + 'が最後の文', text: L[x] + 'が最後の文', ok: p0 === n - 1 });
      } else {
        var kk = rng.int(0, n - 1);
        ask = { type: 'nth', k: kk };
        choices = shown.map(function (p, j) { return { label: L[j], text: L[j], ok: p === kk }; });
      }
    } else {
      throw new Error('並べかえの形がちがう: ' + f.mode);
    }
    choices.forEach(function (c, i) { if (c.ok) answerIndex = i; });
    return {
      id: item.id, unit: item.unit, form: item.form, item: item,
      name: f.name, time: f.time, kind: f.kind,
      text: f.text(item, { shown: shown, labels: L, ask: ask }),
      choices: choices, answerIndex: answerIndex, shown: shown, ask: ask,
      wide: false,
      why: GG.esc(item.why) + '<br>正しい順: ' + orderText
    };
  };
  // 並べ方の文字列(イ―エ―ア―ウ)を記号の順に比べるためのキー
  GG.kanaKey = function (s) {
    return s.split('―').map(function (c) { return String.fromCharCode(65 + GG.ORDER_KANA.indexOf(c)); }).join('');
  };
})(typeof window !== 'undefined' ? window : globalThis);
