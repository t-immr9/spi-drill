/* 型から1問を作る共通の仕組み。画面がなくても動く(テストから直接呼ぶ)。

   型(units/*.js)に書くもの:
     id, name, time(目安の秒), kind(答えの種類: 'yen' 金額 / 'count' 人数・個数・何通り / 'pct' % /
       'qty' 道のり・速さ / 'min' 時間(分) / 'sec' 時間(秒) / 'conc' 濃度(%) / 'frac' 分数)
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
  var MIN_STEP = { yen: 10, count: 1, pct: 1, qty: 1, min: 1, sec: 1, conc: 1 };

  // 答え a(正の整数)の 刻み s・間隔 D・範囲 R。丸すぎて使えないときは null
  SPI.spreadOf = function (kind, a) {
    if (!(kind in MIN_STEP)) throw new Error('刻みの決まっていない答えの種類: ' + kind);
    var min = MIN_STEP[kind], s;
    if (kind === 'conc') s = 1;
    else if (kind === 'pct' || kind === 'min' || kind === 'sec') s = a % 5 === 0 ? 5 : 1;
    else s = Math.max(min, Math.pow(10, trailingZeros(a)));
    if (s > min && 4 * s > a / 2) return null;              // 丸すぎる正解は作り直す
    var D = Math.max(s, Math.round(a * 0.04 / s) * s);
    var R = Math.max(a / 4, 4 * s);
    return { s: s, D: D, R: R };
  };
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

  // 1問分の選択肢を並べる。作れないときは null
  function arrange(type, m, k, rng) {
    var kind = m.kind || type.kind;     // make が kind を返したときは、その問題だけ答えの種類を変える(5-1 など)
    if (kind === 'frac') return arrangeFrac(type, m, k, rng);
    var ans = F(m.ans);
    if (!ans.isInt() || !type.natural(ans, m.p)) return null;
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
      if (!r) continue;
      var ai = 0;
      r.choices.forEach(function (ch, i) { if (ch.ok) ai = i; });
      return {
        // 目安時間は型ごと(type.time)。make が time を返したときは、その出し方の時間を使う
        unit: type.unit, type: type.id, name: type.name, time: m.time || type.time, kind: m.kind || type.kind,
        text: m.text, steps: m.steps, p: m.p, ans: F(m.ans),
        choices: r.choices, answerIndex: ai, spread: r.spread, wrongKeys: r.wrongKeys, denPool: r.denPool || null,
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
