/* 言語分野の仕組み(2026-12-18)。
   数値を変える非言語(engine.js)とちがい、単元ごとに自作の「問題の束」(gengo/*.js)を持ち、そこからくじで出す。
   - 生徒には確認済み(checked: true)の問題だけ出す。index.html?all=1(先生用)では未確認も出す。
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
  };

  GG.esc = function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  // 下線の印: 〔 〕で囲んだところを下線にする(単元4 文法 から。2026-12-18)。esc したあとの文字に使う
  GG.mark = function (html) {
    return String(html).replace(/〔([^〔〕]*)〕/g, '<u class="gu">$1</u>');
  };

  /* ---- 出せる問題 ---- */
  GG.available = function (u, all) {
    return u.items.filter(function (it) { return all || it.checked === true; });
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
})(typeof window !== 'undefined' ? window : globalThis);
