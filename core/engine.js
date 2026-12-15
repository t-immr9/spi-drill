/* 型から1問を作る共通の仕組み。画面がなくても動く(テストから直接呼ぶ)。

   型(units/*.js)に書くもの:
     id, name, time(目安の秒)
     make(rng) → { p: 問題の数, ans: 正解(分数), text: 問題文(HTML), steps: [解き方の行],
                   wrongs: [{ v: 値(分数), calc: 'こう計算しています' の式, point: 'どこがちがうか' }] }
     check(p)  → 正解(make とは別の方法で計算し直す。テストで使う)
     label(v, p) → 選択肢の表示(HTML)
     natural(v, p) → 数として自然か(正解にも間違いにも使う)

   選択肢は小さい順に並べる。正解の位置 k(正解より小さい選択肢の数)を先に決め、
   正解より小さい間違いを k 個、大きい間違いを 4 − k 個選ぶ。足りなければ数を作り直す。 */
(function (G) {
  var SPI = G.SPI = G.SPI || {};
  var F = SPI.F;

  SPI.MAX_TRIES = 100;
  SPI.LETTERS = ['A', 'B', 'C', 'D', 'E'];
  SPI.units = [];
  SPI.unitById = {};

  SPI.addUnit = function (u) {
    u.types.forEach(function (t, i) { t.unit = u.id; t.index = i; });
    SPI.units.push(u);
    SPI.units.sort(function (a, b) { return a.no - b.no; });
    SPI.unitById[u.id] = u;
  };

  // 間違いの候補を、数として自然なもの・重ならないものだけにして、正解より小さい組と大きい組に分ける
  function collect(type, m) {
    var keys = {}, labels = {};
    keys[m.ans.key()] = true;
    labels[type.label(m.ans, m.p)] = true;
    var below = [], above = [];
    m.wrongs.forEach(function (w) {
      if (!w || !w.v) return;
      var v = F(w.v);
      if (!type.natural(v, m.p)) return;
      var k = v.key(), lb = type.label(v, m.p);
      if (keys[k] || labels[lb]) return;
      keys[k] = true; labels[lb] = true;
      (v.lt(m.ans) ? below : above).push({ v: v, label: lb, calc: w.calc, point: w.point });
    });
    return { below: below, above: above };
  }

  function canPlace(c, k) { return c.below.length >= k && c.above.length >= 4 - k; }

  SPI.build = function (type, rng, opt) {
    opt = opt || {};
    var want = opt.target != null ? opt.target : rng.int(0, 4);
    for (var t = 1; t <= SPI.MAX_TRIES; t++) {
      var m = type.make(rng);
      var c = collect(type, m);
      var k = want;
      if (!canPlace(c, k)) {
        if (t <= SPI.MAX_TRIES / 2) continue;
        // 上限の半分をこえたら、作れる位置ならどこでもよい
        var ok = [];
        for (var j = 0; j <= 4; j++) if (canPlace(c, j)) ok.push(j);
        if (!ok.length) continue;
        k = rng.pick(ok);
      }
      var chosen = rng.shuffle(c.below).slice(0, k).concat(rng.shuffle(c.above).slice(0, 4 - k));
      var choices = chosen.map(function (w) {
        return { v: w.v, label: w.label, ok: false, calc: w.calc, point: w.point };
      });
      choices.push({ v: m.ans, label: type.label(m.ans, m.p), ok: true });
      choices.sort(function (a, b) { return a.v.cmp(b.v); });
      var ai = 0;
      choices.forEach(function (ch, i) { if (ch.ok) ai = i; });
      return {
        unit: type.unit, type: type.id, name: type.name, time: type.time,
        text: m.text, steps: m.steps, p: m.p, ans: m.ans,
        choices: choices, answerIndex: ai,
        tries: t, want: want, shifted: k !== want
      };
    }
    throw new Error('問題を作れませんでした: ' + type.unit + '/' + type.id);
  };

  // 1回5問の型の並び: その単元の型を全部1問以上、残りはランダム。型の番号順。
  SPI.planSession = function (unit, rng, count) {
    count = count || 5;
    var list = unit.types.slice(0, count);
    while (list.length < count) list.push(rng.pick(unit.types));
    list.sort(function (a, b) { return a.index - b.index; });
    return list;
  };
})(typeof window !== 'undefined' ? window : globalThis);
