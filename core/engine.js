/* 型から1問を作る共通の仕組み。画面がなくても動く(テストから直接呼ぶ)。

   型(units/*.js)に書くもの:
     id, name, time(目安の秒), kind(答えの種類: 'yen' 金額 / 'count' 人数・個数 / 'way' 何通り / 'pct' % /
       'qty' 道のり・速さ・重さ / 'min' 時間(分) / 'sec' 時間(秒) / 'conc' 濃度(%) / 'frac' 分数)
     kind が 'way' のとき、make は pool(問題の数から作れる値 [{ v, calc }])と bases(倍数の元)も返す。
     make が form(出し方の名前)を返すと、テストが出し方ごとに答えの偏りを確かめる
     型に keepAnswer: true を書くと、選択肢が作れないとき、同じ問題のまま正解の位置を2回まで引き直す('way' はいつもそうする)
     make の返り値に time を入れると、その問題だけ目安時間を変えられる(出し方ごとに変えるとき)
     make(rng) → { p: 問題の数, ans: 正解(分数), text: 問題文(HTML), steps: [解き方の行],
                   wrongs: [{ v: 値, calc: 'こう計算しています' の式, point: 'どこがちがうか' }] }
                   (calc と point は作る人・先生向けのメモ。生徒には出さない)
     check(p)  → 正解(make とは別の方法で計算し直す。テストで使う)
     label(v, p) → 選択肢の表示(HTML)
     natural(v, p) → 数として使えるか(正解にも選択肢にも使う)

   選択肢の決まり(CLAUDE.md の「選択肢」):
     5つとも正解の近く(正解 ± R)に、小さい順。きりのよさを正解とそろえる。
     正解の位置を先にくじで決め、範囲に入るよくある間違いを2つまで入れ、残りを近い数で埋める。 */
(function (G) {
  var SPI = G.SPI = G.SPI || {};
  var F = SPI.F;

  SPI.MAX_TRIES = 100;
  SPI.MAX_WRONGS = 2;
  SPI.LETTERS = ['A', 'B', 'C', 'D', 'E'];
  SPI.units = [];
  SPI.unitById = {};

  SPI.addUnit = function (u) {
    u.types.forEach(function (t, i) { t.unit = u.id; t.index = i; });
    SPI.units.push(u);
    SPI.units.sort(function (a, b) { return a.no - b.no; });
    SPI.unitById[u.id] = u;
  };

  /* ---- 刻み・間隔・近さの範囲 ---- */
  function trailingZeros(n) {
    n = Math.abs(n);
    var k = 0;
    while (n !== 0 && n % 10 === 0) { n /= 10; k++; }
    return k;
  }
  // qty: 道のり・速さ(人数・個数と同じ決まり)/ min: 時間(分。% と同じ決まり。2026-12-16 単元5で足した)
  // sec: 時間(秒。分と同じ決まり。2026-12-16 単元7で足した)
  // conc: 濃度(%)。刻みはいつも 1%(10%・15% も丸すぎる正解にしない。2026-12-16 単元9で足した)
  // way: 何通り(単元10・11)。答えが30以下のときだけ近い数で、刻み1(偶数で10以上なら刻み2)。
  //      丸すぎる正解の決まりは使わない(20通り・60通りも出す)。2026-12-16 先生の承認
  var MIN_STEP = { yen: 10, count: 1, pct: 1, qty: 1, min: 1, sec: 1, conc: 1, way: 1 };
  SPI.WAY_NEAR_MAX = 30;

  // 答え a(正の整数)の 刻み s・間隔 D・範囲 R。丸すぎて使えないときは null
  SPI.spreadOf = function (kind, a) {
    if (!(kind in MIN_STEP)) throw new Error('刻みの決まっていない答えの種類: ' + kind);
    var min = MIN_STEP[kind], s;
    if (kind === 'conc') s = 1;
    else if (kind === 'way') s = a % 2 === 0 && a >= 10 ? 2 : 1;
    else if (kind === 'pct' || kind === 'min' || kind === 'sec') s = a % 5 === 0 ? 5 : 1;
    else s = Math.max(min, Math.pow(10, trailingZeros(a)));
    if (kind !== 'way' && s > min && 4 * s > a / 2) return null;   // 丸すぎる正解は作り直す
    var D = Math.max(s, Math.round(a * 0.04 / s) * s);
    var R = Math.max(a / 4, 4 * s);
    return { s: s, D: D, R: R };
  };
  // 答えを先にくじで決めるための表。list は数の組の一覧で、key(o) がその組の答え。
  // kind を渡すと、丸すぎる正解(選択肢が作れず、作り直しになる答え)をはじめから除く(2026-12-16。単元1〜9 の見直しで足した)
  SPI.answerTable = function (list, key, kind) {
    var map = {}, values = [];
    list.forEach(function (o) {
      var a = key(o);
      if (kind && !SPI.spreadOf(kind, a)) return;
      var k = String(a);
      if (!map[k]) { map[k] = []; values.push(k); }
      map[k].push(o);
    });
    return { values: values, map: map };
  };
  // 答えを等しい確率で選び、その答えになる組から1つ選ぶ
  SPI.pickByAnswer = function (r, t) { return r.pick(t.map[r.pick(t.values)]); };
  // きりのよさ: 刻みで割り切れるかどうかを正解とそろえる
  SPI.sameRound = function (x, a, s) { return (x % s === 0) === (a % s === 0); };

  /* ---- 分数の答え(kind: 'frac')の選択肢 ----
     2026-12-15 先生の指示。範囲・きりのよさ・差は3倍まで は使わない。
     約分した形で 0 < 値 < 1。よくある間違いを2〜3個。残りは「近い分数」:
     分母は問題の数とその組み合わせ(型の denoms(p))と、正解・間違いの分母から。分母はそろえない。
     値は正解の 1/3 倍〜3 倍。いちばん大きい分母は、2番目に大きい分母の3倍まで(1つだけ目立たないように)。 */
  SPI.MAX_WRONGS_FRAC = 3;
  SPI.MAX_DEN = 240;
  function inUnit(v) { return v.n > 0 && v.n < v.d; }
  SPI.fracDenPool = function (type, p, ans, wrongVals) {
    var pool = {};
    type.denoms(p).concat([ans.d]).concat(wrongVals.map(function (v) { return v.d; })).forEach(function (d) {
      if (d >= 2 && d <= SPI.MAX_DEN) pool[d] = true;
    });
    return Object.keys(pool).map(Number).sort(function (a, b) { return a - b; });
  };
  SPI.denSpreadOK = function (dens) {
    var s = dens.slice().sort(function (a, b) { return b - a; });
    return s[0] <= 3 * s[1];
  };

  function arrangeFrac(type, m, k, rng) {
    var ans = F(m.ans);
    if (!inUnit(ans) || !type.natural(ans, m.p)) return null;
    var seen = {}, wrongAll = {}, elig = [], wrongVals = [];
    seen[ans.key()] = true;
    m.wrongs.forEach(function (w) {
      if (!w || w.v == null) return;
      var v = F(w.v);
      if (!inUnit(v) || !type.natural(v, m.p)) return;
      wrongAll[v.key()] = true;
      if (seen[v.key()]) return;
      seen[v.key()] = true;
      wrongVals.push(v);
      elig.push({ v: v, calc: w.calc, point: w.point });
    });
    // 近い分数の候補を、分母ごとに
    var pool = SPI.fracDenPool(type, m.p, ans, wrongVals);
    var lo = ans.div(F(3)), hi = ans.mul(F(3));
    var nearBy = { below: {}, above: {} };
    pool.forEach(function (d) {
      for (var a = 1; a < d; a++) {
        if (SPI.gcd(a, d) !== 1) continue;
        var v = F(a, d);
        if (v.lt(lo) || hi.lt(v) || wrongAll[v.key()] || v.eq(ans)) continue;
        if (!type.natural(v, m.p)) continue;
        var side = v.lt(ans) ? 'below' : 'above';
        (nearBy[side][d] = nearBy[side][d] || []).push(v);
      }
    });
    function pickNear(side, used) {
      var dens = Object.keys(nearBy[side]).filter(function (d) {
        return nearBy[side][d].some(function (v) { return !used[v.key()]; });
      });
      if (!dens.length) return null;
      var list = nearBy[side][rng.pick(dens)].filter(function (v) { return !used[v.key()]; });
      return rng.pick(list);    // 分母を先に選んでから分子を選ぶ(大きい分母ばかりにならないように)
    }
    for (var att = 0; att < 20; att++) {
      var maxW = att < 8 ? SPI.MAX_WRONGS_FRAC : att < 14 ? 2 : att < 18 ? 1 : 0;
      var used = {}, out = [], nb = 0, na = 0, ok = true;
      used[ans.key()] = true;
      rng.shuffle(elig).forEach(function (e) {
        if (out.length >= maxW) return;
        if (e.v.lt(ans) && nb < k) nb++; else if (ans.lt(e.v) && na < 4 - k) na++; else return;
        used[e.v.key()] = true;
        out.push({ v: e.v, from: 'wrong', calc: e.calc, point: e.point });
      });
      for (var i = 0; ok && i < k - nb; i++) { var b = pickNear('below', used); if (!b) ok = false; else { used[b.key()] = true; out.push({ v: b, from: 'near' }); } }
      for (var j = 0; ok && j < 4 - k - na; j++) { var c = pickNear('above', used); if (!c) ok = false; else { used[c.key()] = true; out.push({ v: c, from: 'near' }); } }
      if (!ok) continue;
      var dens = out.map(function (o) { return o.v.d; }).concat([ans.d]);
      if (!SPI.denSpreadOK(dens)) continue;
      var choices = out.map(function (o) {
        return { v: o.v, label: type.label(o.v, m.p), ok: false, from: o.from, calc: o.calc, point: o.point };
      });
      choices.push({ v: ans, label: type.label(ans, m.p), ok: true, from: 'answer' });
      choices.sort(function (x, y) { return x.v.cmp(y.v); });
      return { choices: choices, spread: null, wrongKeys: Object.keys(wrongAll), denPool: pool };
    }
    return null;
  }

  /* ---- 何通り(kind: 'way')で、答えが30より大きいときの選択肢 ----
     2026-12-16 先生の承認。「何通り」は問題の数のかけ算で決まるので、計算で出ない値(323 など)は使わない。
     次の順に選ぶ(どれも正解の 1/4〜4倍、99,999 まで、5つとも別の値):
       1. 型のよくある間違い(m.wrongs)を2つまで
       2. 問題の数から作れる値(m.pool: n!、nPr、n^r、2倍 など)
       3. まだ足りないときは、答えの約数になる「問題の数のかけ算」(m.bases。正解の 1/12 以上のもの)の倍数を、正解の 1/4〜2倍 からくじで
     正解の2倍と半分が両方ある並び・4つ以上が等間隔に並ぶ並びは、作り直す。
     ±25%・きりのよさ・差は3倍まで、の決まりは使わない。 */
  SPI.WAY_MAX_WRONGS = 2;
  // 5つのうち4つ以上が等間隔に並んでいるか(12・24・36・48 のように並ぶと、正解の見当がつくため)
  SPI.hasEqualRun = function (vals) {
    var v = vals.slice().sort(function (a, b) { return a - b; });
    for (var skip = 0; skip < v.length; skip++) {          // 1つ除いた4つが等間隔か(5つ全部が等間隔のときも見つかる)
      if (allEqualGaps(v.filter(function (_, i) { return i !== skip; }))) return true;
    }
    return false;
    function allEqualGaps(x) {
      for (var i = 2; i < x.length; i++) if (x[i] - x[i - 1] !== x[1] - x[0]) return false;
      return true;
    }
  };
  // 正解の2倍と半分が両方あるか(値で確かめる)
  SPI.hasDoubleAndHalf = function (vals, a) {
    return vals.indexOf(2 * a) >= 0 && vals.indexOf(a / 2) >= 0;
  };
  function arrangeWay(type, m, k, rng) {
    var ans = F(m.ans), a = ans.n;
    function okv(x) {
      return x === Math.floor(x) && x > 0 && x !== a && x >= a / 4 && x <= 4 * a && x <= 99999 && type.natural(F(x), m.p);
    }
    var wrongAll = {}, elig = [], cands = [], seen = {};
    m.wrongs.forEach(function (w) {
      if (!w || w.v == null) return;
      var v = F(w.v);
      if (!v.isInt() || !type.natural(v, m.p)) return;
      wrongAll[v.n] = true;
      if (seen[v.n] || !okv(v.n)) return;
      seen[v.n] = true;
      elig.push({ x: v.n, from: 'wrong', calc: w.calc, point: w.point });
    });
    (m.pool || []).forEach(function (c) {
      var x = F(c.v).num();
      if (!okv(x) || wrongAll[x] || seen[x]) return;
      seen[x] = true;
      cands.push({ x: x, from: 'cand', calc: c.calc });
    });
    var mults = [];
    (m.bases || []).forEach(function (b) {
      if (!(b >= 2) || a % b !== 0 || b < a / 12) return;   // 元は正解の 1/12 以上(2倍までの倍数なら、かける数は 24 まで。85 = 5 × 17 のような値を出さない)
      for (var x = b; x <= 2 * a; x += b) {
        if (!okv(x) || wrongAll[x] || seen[x]) continue;
        seen[x] = true;
        mults.push({ x: x, from: 'mult', calc: b + ' × ' + (x / b) + ' = ' + SPI.fmt.int(x) + '(' + SPI.fmt.int(b) + ' の倍数)' });
      }
    });
    for (var att = 0; att < 30; att++) {
      var maxW = att < 15 ? SPI.WAY_MAX_WRONGS : att < 25 ? 1 : 0;
      var used = {}, out = [], nb = 0, na = 0, nw = 0;
      used[a] = true;
      var add = function (e) {
        if (used[e.x]) return;
        if (e.x < a ? nb >= k : na >= 4 - k) return;
        if ((e.x === 2 * a && used[a / 2]) || (e.x === a / 2 && used[2 * a])) return;   // 2倍と半分は1つまで
        if (e.from === 'wrong') { if (nw >= maxW) return; nw++; }
        used[e.x] = true;
        if (e.x < a) nb++; else na++;
        out.push(e);
      };
      rng.shuffle(elig).forEach(add);
      rng.shuffle(cands).forEach(add);
      rng.shuffle(mults).forEach(add);
      if (nb !== k || na !== 4 - k) continue;
      var vals = out.map(function (e) { return e.x; }).concat([a]);
      if (SPI.hasEqualRun(vals) || SPI.hasDoubleAndHalf(vals, a)) continue;
      var choices = out.map(function (e) {
        var v = F(e.x);
        return { v: v, label: type.label(v, m.p), ok: false, from: e.from, calc: e.calc, point: e.point };
      });
      choices.push({ v: ans, label: type.label(ans, m.p), ok: true, from: 'answer' });
      choices.sort(function (x, y) { return x.v.cmp(y.v); });
      return { choices: choices, spread: null, wrongKeys: Object.keys(wrongAll).map(Number) };
    }
    return null;
  }

  // 1問分の選択肢を並べる。作れないときは null
  function arrange(type, m, k, rng) {
    var kind = m.kind || type.kind;     // make が kind を返したときは、その問題だけ答えの種類を変える(5-1 など)
    if (kind === 'frac') return arrangeFrac(type, m, k, rng);
    var ans = F(m.ans);
    if (!ans.isInt() || !type.natural(ans, m.p)) return null;
    if (kind === 'way' && ans.n > SPI.WAY_NEAR_MAX) return arrangeWay(type, m, k, rng);
    var a = ans.n, sp = SPI.spreadOf(kind, a);
    if (!sp) return null;

    // 間違いの候補: 使える値すべて(wrongAll)と、範囲に入りきりのよさが同じもの(elig)
    var wrongAll = {}, elig = [], seen = {};
    m.wrongs.forEach(function (w) {
      if (!w || w.v == null) return;
      var v = F(w.v);
      if (!v.isInt() || !type.natural(v, m.p)) return;
      var x = v.n;
      wrongAll[x] = true;
      if (x === a || seen[x]) return;
      seen[x] = true;
      if (Math.abs(x - a) > sp.R || !SPI.sameRound(x, a, sp.s)) return;
      elig.push({ x: x, calc: w.calc, point: w.point });
    });

    // 間違いを 2つ → 1つ → 0 と減らしながら、並びが自然になるまで試す
    for (var att = 0; att < 12; att++) {
      var r = tryArrange(att < 4 ? SPI.MAX_WRONGS : att < 8 ? 1 : 0);
      if (r) return r;
    }
    return null;

    function tryArrange(maxWrongs) {
      var used = {}, out = [], nb = 0, na = 0;
      used[a] = true;
      rng.shuffle(elig).forEach(function (e) {
        if (out.length >= maxWrongs) return;
        if (e.x < a && nb < k) { nb++; } else if (e.x > a && na < 4 - k) { na++; } else return;
        used[e.x] = true;
        out.push({ x: e.x, from: 'wrong', calc: e.calc, point: e.point });
      });

      // 近い数で埋める(正解から外側へ、間隔 D くらいずつ)
      function fill(dir, need) {
        var cur = a;
        for (var guard = 0; need > 0; guard++) {
          if (guard > 60) return false;
          var room = Math.floor((sp.R - Math.abs(cur - a)) / need / sp.s);   // 残りが範囲に収まる最大の差
          var lo = Math.max(1, Math.ceil(0.5 * sp.D / sp.s)), hi = Math.max(lo, Math.floor(1.5 * sp.D / sp.s));
          hi = Math.min(hi, room);
          if (hi < 1) return false;
          lo = Math.min(lo, hi);
          cur += dir * rng.int(lo, hi) * sp.s;
          if (used[cur] || wrongAll[cur]) continue;
          if (!type.natural(F(cur), m.p)) return false;
          used[cur] = true;
          out.push({ x: cur, from: 'near' });
          need--;
        }
        return true;
      }
      if (!fill(-1, k - nb) || !fill(1, 4 - k - na)) return null;

      var choices = out.map(function (o) {
        var v = F(o.x);
        return { v: v, label: type.label(v, m.p), ok: false, from: o.from, calc: o.calc, point: o.point };
      });
      choices.push({ v: ans, label: type.label(ans, m.p), ok: true, from: 'answer' });
      choices.sort(function (x, y) { return x.v.cmp(y.v); });
      if (!SPI.evenGaps(choices.map(function (c) { return c.v.num(); }))) return null;
      return { choices: choices, spread: sp, wrongKeys: Object.keys(wrongAll).map(Number) };
    }
  }

  // となりどうしの差がそろっているか(いちばん大きい差は、いちばん小さい差の3倍まで)。
  // 1つだけ離れた選択肢があると、消去法で外せてしまうため。
  SPI.MAX_GAP_RATIO = 3;
  SPI.evenGaps = function (vals) {
    var g = [];
    for (var i = 1; i < vals.length; i++) g.push(vals[i] - vals[i - 1]);
    return Math.max.apply(null, g) <= SPI.MAX_GAP_RATIO * Math.min.apply(null, g) + 1e-9;
  };

  SPI.build = function (type, rng, opt) {
    opt = opt || {};
    var want = opt.target != null ? opt.target : rng.int(0, 4);
    for (var t = 1; t <= SPI.MAX_TRIES; t++) {
      var k = t <= SPI.MAX_TRIES / 2 ? want : rng.int(0, 4);   // 半分をこえたら位置も引き直す
      var m = type.make(rng);
      var r = arrange(type, m, k, rng);
      // 何通り(way)は答えの値が少ないので、作り直すと置きにくい答え(480通りなど)が減る。
      // 同じ問題のまま、正解の位置を2回まで引き直す(答えの値がどれも同じくらい出るように。2026-12-16)
      // 型に keepAnswer: true があるときも同じにする(確率の小さい答え・1 に近い答え。単元12 で足した)
      for (var again = 0; !r && again < 2 && ((m.kind || type.kind) === 'way' || type.keepAnswer); again++) { k = rng.int(0, 4); r = arrange(type, m, k, rng); }
      if (!r) continue;
      var ai = 0;
      r.choices.forEach(function (ch, i) { if (ch.ok) ai = i; });
      return {
        // 目安時間は型ごと(type.time)。make が time を返したときは、その出し方の時間を使う
        unit: type.unit, type: type.id, name: type.name, time: m.time || type.time, kind: m.kind || type.kind,
        text: m.text, steps: m.steps, p: m.p, ans: F(m.ans),
        choices: r.choices, answerIndex: ai, spread: r.spread, wrongKeys: r.wrongKeys, denPool: r.denPool || null,
        form: m.form || null, pool: m.pool || null, bases: m.bases || null,   // 何通り(way)の候補。テストと review.html で使う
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
