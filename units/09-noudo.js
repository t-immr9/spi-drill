/* 単元9 濃度算。型: 食塩の量 / 混ぜた濃度 / 水を加える・蒸発(型の一覧.md の 9-1・9-2・9-3)
   答えは濃度(%。kind: 'conc'。刻みはいつも 1%)か、重さ(g。kind: 'qty')。
   量を求める形は1文字の方程式にし、両辺に 100 をかけて小数をなくす(2026-12-16 先生の承認)。
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + fm.num(F(v)), point: point }; }
  function dec(p) { return fm.num(F(p, 100)); }                  // 8 → 0.08
  function label(v, p) { return p.ask === 'g' ? n(v.n) + ' g' : v.n + '%'; }
  function natural(v, p) {
    if (!v.isInt() || v.n <= 0) return false;
    return p.ask === 'g' ? v.n <= 99999 : v.n < 100;               // 濃度は 0% より大きく 100% より小さい
  }
  // 丸すぎる正解(g の答え)は、はじめから選ばない(刻みが 10 以上で、刻みの4倍が正解の半分をこえる)
  function okQty(a) {
    var s = 1, x = a;
    while (x % 10 === 0) { x /= 10; s *= 10; }
    return !(s > 1 && 4 * s > a / 2);
  }
  function okConc(c) { return c >= 4 && c <= 25; }                // 濃度の答えは 4〜25%
  function mk(o) { o.kind = o.p.ask === 'g' ? 'qty' : 'conc'; return o; }

  /* 9-1 食塩の量(g。基本。3回に2回)/ 水と食塩から濃度(%。3回に1回) */
  var shio = {
    id: 'shio', name: '食塩の量', time: 60, kind: 'qty', label: label, natural: natural,
    make: function (r) {
      if (r.int(1, 3) <= 2) {
        var p, Wt, s;
        for (;;) {
          p = r.int(2, 20); Wt = 10 * r.int(10, 80);              // 2〜20%、100〜800 g
          s = Wt * p / 100;
          if (s === Math.floor(s) && s >= 6 && okQty(s)) break;
        }
        return mk({
          p: { ask: 'g', c: p, W: Wt }, ans: F(s),
          text: p + '% の食塩水 ' + Wt + ' g に含まれる食塩は何\u00a0g か。',
          steps: ['食塩 = ' + Wt + ' × ' + dec(p) + ' = ' + s + ' g'],
          wrongs: [
            W(Wt * p, Wt + ' × ' + p, '100 で割っていません。'),
            W(Wt - s, Wt + ' − ' + s, '水の量を答えています。'),
            W(F(Wt * p, 10), Wt + ' × ' + fm.num(F(p, 10)), p + '% を ' + fm.num(F(p, 10)) + ' にしています(' + p + '% = ' + dec(p) + ')。'),
            W(F(Wt * p, 1000), Wt + ' × ' + fm.num(F(p, 1000)), p + '% を ' + fm.num(F(p, 1000)) + ' にしています。')
          ]
        });
      }
      // 濃度(答え)を先にくじで決め、それに合う食塩水の重さ(100〜600 g)を探す(10%・20% に寄らないように。2026-12-16)
      var c = r.int(4, 25), Ts = [];
      for (var t = 100; t <= 600; t += 10) if ((t * c) % 100 === 0 && t * c / 100 >= 5) Ts.push(t);
      var T = r.pick(Ts), salt = T * c / 100, w = T - salt;
      return mk({
        p: { ask: 'pct', w: w, s: salt }, ans: F(c),
        text: '水 ' + w + ' g に食塩 ' + salt + ' g を溶かした。この食塩水の濃度は何% か。',
        steps: ['食塩水の重さ = ' + w + ' + ' + salt + ' = ' + T + ' g', '濃度 = ' + salt + ' ÷ ' + T + ' × 100 = ' + c + '(%)'],
        wrongs: [
          W(F(salt * 100, w), salt + ' ÷ ' + w + ' × 100', '水の量で割っています(食塩水の重さ = 水 + 食塩 で割ります)。'),
          W(F(salt, T), salt + ' ÷ ' + T, '100 倍して % に直していません。'),
          W(F(w * 100, T), w + ' ÷ ' + T + ' × 100', '水の割合を答えています。'),
          W(salt, '食塩 ' + salt + ' g', '食塩の重さを答えています。')
        ]
      });
    },
    check: function (p) {
      if (p.ask === 'g') return F(p.c, 100).mul(F(p.W));
      for (var q = 1; q < 100; q++) if (q * (p.w + p.s) === 100 * p.s) return F(q);   // 濃度を1つずつ試す
      return null;
    }
  };

  /* 9-2 混ぜた濃度(%。基本。3回に2回)/ 混ぜる量(g。3回に1回)
     a% の食塩水 A g と b% の食塩水 B g を混ぜて c% にする(a < c < b)。A(c − a) = B(b − c) */
  function mixMs(a, b, c, wantG) {                                // 重さの比に合う倍数 m の候補
    var g = SPI.gcd(b - c, c - a), ua = (b - c) / g, ub = (c - a) / g, ms = [];
    for (var m = 10; ua * m <= 600 && ub * m <= 600; m += 10) {
      var A = ua * m, B = ub * m;
      if (A < 50 || B < 50) continue;
      if ((A * a) % 100 || (B * b) % 100) continue;              // 食塩の重さが整数 g
      if (wantG && !okQty(B)) continue;
      ms.push(m);
    }
    return { ua: ua, ub: ub, ms: ms };
  }
  var MIX = null;                                                // 濃度(答え)ごとの (a, b) の組。はじめて使うときに作る
  function mixTable() {
    if (MIX) return MIX;
    MIX = {};
    for (var a = 2; a <= 20; a++) for (var b = a + 2; b <= 30; b++) for (var c = a + 1; c < b; c++) {
      if (!okConc(c) || !mixMs(a, b, c, false).ms.length) continue;
      (MIX[c] = MIX[c] || []).push([a, b]);
    }
    return MIX;
  }
  var MIXG = null;                                               // 混ぜる量(答え)ごとの数の組
  function mixGTable() {
    if (MIXG) return MIXG;
    MIXG = {};
    for (var a = 2; a <= 20; a++) for (var b = a + 2; b <= 30; b++) for (var c = a + 1; c < b; c++) {
      if (!okConc(c)) continue;
      var o = mixMs(a, b, c, true);
      o.ms.forEach(function (m) { var B = o.ub * m; (MIXG[B] = MIXG[B] || []).push({ a: a, b: b, c: c, A: o.ua * m, B: B }); });
    }
    return MIXG;
  }
  function makeMix(r, wantG) {
    if (!wantG) {                                                // 濃度(答え)を先にくじで決め、次に (a, b)、次に重さ
      var t = mixTable(), cs = Object.keys(t).map(Number), c = r.pick(cs), ab = r.pick(t[c]);
      var o = mixMs(ab[0], ab[1], c, false), mm = r.pick(o.ms);
      return { a: ab[0], b: ab[1], c: c, A: o.ua * mm, B: o.ub * mm };
    }
    var tg = mixGTable(), bs = Object.keys(tg).map(Number);      // 混ぜる量(答え)を先にくじで決める(150 g に寄らないように)
    return r.pick(tg[r.pick(bs)]);
  }
  var mazeru = {
    id: 'mazeru', name: '混ぜた濃度', time: 60, kind: 'conc', label: label, natural: natural,
    make: function (r) {
      var askG = r.int(1, 3) === 3, x = makeMix(r, askG), a = x.a, b = x.b, c = x.c, A = x.A, B = x.B;
      var sa = A * a / 100, sb = B * b / 100, S = sa + sb, T = A + B;
      if (!askG) {
        var first = r.int(0, 1) === 0;                            // どちらを先に書くか
        var p1 = first ? [a, A] : [b, B], p2 = first ? [b, B] : [a, A];
        return mk({
          p: { ask: 'pct', a: a, A: A, b: b, B: B }, ans: F(c),
          text: p1[0] + '% の食塩水 ' + p1[1] + ' g と ' + p2[0] + '% の食塩水 ' + p2[1] + ' g を混ぜると、何% の食塩水になるか。',
          steps: ['食塩は ' + p1[1] + ' × ' + dec(p1[0]) + ' + ' + p2[1] + ' × ' + dec(p2[0]) + ' = ' + (p1[0] * p1[1] / 100) + ' + ' + (p2[0] * p2[1] / 100) + ' = ' + S + ' g',
            '食塩水は ' + p1[1] + ' + ' + p2[1] + ' = ' + T + ' g',
            '濃度 = ' + S + ' ÷ ' + T + ' × 100 = ' + c + '(%)'],
          wrongs: [
            W(F(a + b, 2), '(' + a + ' + ' + b + ') ÷ 2', '濃度をそのまま平均しています(量がちがうので使えません)。'),
            W(S, '食塩 ' + S + ' g', '食塩の重さを答えています。'),
            W(a + b, a + ' + ' + b, '濃度を足しています。'),
            W(F(S * 100, A), S + ' ÷ ' + A + ' × 100', '片方の食塩水の重さだけで割っています。'),
            W(F(S * 100, B), S + ' ÷ ' + B + ' × 100', '片方の食塩水の重さだけで割っています。'),
            W(F(S, T), S + ' ÷ ' + T, '100 倍して % に直していません。')
          ]
        });
      }
      return mk({
        p: { ask: 'g', a: a, A: A, b: b, c: c }, ans: F(B),
        text: a + '% の食塩水 ' + A + ' g に ' + b + '% の食塩水を何\u00a0g 混ぜると、' + c + '% の食塩水になるか。',
        steps: ['x g 混ぜるとすると、食塩の重さで ' + A + ' × ' + dec(a) + ' + x × ' + dec(b) + ' = (' + A + ' + x) × ' + dec(c),
          '両辺に 100 をかけて ' + n(A * a) + ' + ' + b + 'x = ' + n(A * c) + ' + ' + c + 'x',
          (b - c === 1 ? 'x = ' + n(A * (c - a)) : (b - c) + 'x = ' + n(A * (c - a)) + ' より x = ' + B)],
        wrongs: [
          W(F(A * (b - c), c - a), A + ' × ' + (b - c) + ' ÷ ' + (c - a), '濃度の差の比を、逆にして使っています。'),
          W(T, A + ' + ' + B, '混ぜたあとの全体の重さを答えています。'),
          W(F(A * (c - a), c), A + ' × ' + (c - a) + ' ÷ ' + c, '両辺の x の係数の差でなく、' + c + ' で割っています。')
        ]
      });
    },
    check: function (p) {
      if (p.ask === 'pct') { for (var q = 1; q < 100; q++) if (q * (p.A + p.B) === p.a * p.A + p.b * p.B) return F(q); return null; }
      for (var x = 1; x <= 5000; x++) if (p.a * p.A + p.b * x === p.c * (p.A + x)) return F(x);   // 混ぜる量を1つずつ試す
      return null;
    }
  };

  /* 9-3 水を加える・蒸発させる(%。基本。3回に2回。加える・蒸発は半分ずつ)/ 加える水の量(g。3回に1回)
     p% の食塩水 W g(食塩 S g)。水を x g 加える(または y g 蒸発させる)と q% */
  var WATER = null;                                              // 加える・蒸発ごと、濃度(答え)ごとの数の組
  function waterTable() {
    if (WATER) return WATER;
    WATER = { add: {}, evap: {} };
    for (var p = 2; p <= 20; p++) for (var q = 4; q <= 25; q++) {
      if (q === p) continue;
      var evap = q > p;
      for (var S = 4; S <= 80; S++) {
        var Wt = 100 * S / p, N = 100 * S / q;
        if (Wt !== Math.floor(Wt) || N !== Math.floor(N)) continue;
        if (Wt < 100 || Wt > 1000 || Wt % 10 || N % 10) continue;
        var x = Math.abs(N - Wt);
        if (x < 20 || x > 900) continue;
        if (evap ? 2 * x > Wt : x > 2 * Wt) continue;
        var t = WATER[evap ? 'evap' : 'add'];
        (t[q] = t[q] || []).push({ p: p, q: q, S: S, W: Wt, N: N, x: x });
      }
    }
    return WATER;
  }
  function makeWater(r, evap, wantG) {
    if (!wantG) {                                                // 濃度(答え)を先にくじで決め、それに合う数の組を選ぶ
      var t = waterTable()[evap ? 'evap' : 'add'], qs = Object.keys(t).map(Number);
      return r.pick(t[r.pick(qs)]);
    }
    for (;;) {
      var p = r.int(2, 20), q = evap ? r.int(p + 1, 25) : r.int(2, p - 1);
      if (!wantG && !okConc(q)) continue;
      var S = r.int(4, 80), Wt = 100 * S / p, N = 100 * S / q;
      if (Wt !== Math.floor(Wt) || N !== Math.floor(N)) continue;
      if (Wt < 100 || Wt > 1000 || Wt % 10 || N % 10) continue;
      var x = Math.abs(N - Wt);
      if (x < 20 || x > 900) continue;                           // 水の量は 20〜900 g
      if (evap ? 2 * x > Wt : x > 2 * Wt) continue;              // 蒸発はもとの半分まで、加える水はもとの2倍まで
      if (wantG && !okQty(x)) continue;
      return { p: p, q: q, S: S, W: Wt, N: N, x: x };
    }
  }
  var mizu = {
    id: 'mizu', name: '水を加える・蒸発', time: 60, kind: 'conc', label: label, natural: natural,
    make: function (r) {
      var askG = r.int(1, 3) === 3;
      if (!askG) {
        var evap = r.int(0, 1) === 1, m = makeWater(r, evap, false);
        var opp = evap ? m.W + m.x : m.W - m.x;                  // 加える・蒸発を逆にしたときの重さ(0 以下なら使わない)
        var text = m.p + '% の食塩水 ' + m.W + ' g ' + (evap ? 'から水を ' + m.x + ' g 蒸発させる' : 'に水を ' + m.x + ' g 加える') + 'と、何% の食塩水になるか。';
        return mk({
          p: { ask: 'pct', evap: evap, c: m.p, W: m.W, x: m.x }, ans: F(m.q), text: text,
          steps: ['食塩 = ' + m.W + ' × ' + dec(m.p) + ' = ' + m.S + ' g(水を' + (evap ? '蒸発させて' : '加えて') + 'も変わらない)',
            '食塩水は ' + m.W + (evap ? ' − ' : ' + ') + m.x + ' = ' + m.N + ' g',
            '濃度 = ' + m.S + ' ÷ ' + m.N + ' × 100 = ' + m.q + '(%)'],
          wrongs: [
            W(F(m.S * 100, m.x), m.S + ' ÷ ' + m.x + ' × 100', (evap ? '蒸発させた' : '加えた') + '水の量だけで割っています。'),
            W(m.S, '食塩 ' + m.S + ' g', '食塩の重さを答えています。'),
            W(F(m.S, m.N), m.S + ' ÷ ' + m.N, '100 倍して % に直していません。')
          ].concat(opp > 0 ? [W(F(m.S * 100, opp), m.S + ' ÷ (' + m.W + (evap ? ' + ' : ' − ') + m.x + ') × 100', (evap ? '蒸発させたのに、量を増やしています。' : '水を加えたのに、量を減らしています。'))] : [])
        });
      }
      var g = makeWater(r, false, true);
      return mk({
        p: { ask: 'g', c: g.p, W: g.W, q: g.q }, ans: F(g.x),
        text: g.p + '% の食塩水 ' + g.W + ' g に水を何\u00a0g 加えると、' + g.q + '% の食塩水になるか。',
        steps: ['x g 加えるとすると、食塩の重さは変わらないので ' + g.W + ' × ' + dec(g.p) + ' = (' + g.W + ' + x) × ' + dec(g.q),
          '両辺に 100 をかけて ' + n(g.W * g.p) + ' = ' + n(g.W * g.q) + ' + ' + g.q + 'x',
          g.q + 'x = ' + n(g.W * (g.p - g.q)) + ' より x = ' + g.x],
        wrongs: [
          W(g.N, g.W + ' + ' + g.x, '水を加えたあとの全体の重さを答えています。'),
          W(F(g.W * (g.p - g.q), g.p), g.W + ' × ' + (g.p - g.q) + ' ÷ ' + g.p, 'もとの濃度で割っています。'),
          W(F(g.W * g.q, g.p), g.W + ' × ' + g.q + ' ÷ ' + g.p, '濃度の比を逆にしています。')
        ]
      });
    },
    check: function (p) {
      if (p.ask === 'g') { for (var x = 1; x <= 5000; x++) if (p.c * p.W === p.q * (p.W + x)) return F(x); return null; }
      var N = p.evap ? p.W - p.x : p.W + p.x;
      for (var q = 1; q < 100; q++) if (q * N === p.c * p.W) return F(q);   // 食塩の重さが変わらない濃度を探す
      return null;
    }
  };

  SPI.addUnit({ id: 'noudo', no: 9, name: '濃度算', types: [shio, mazeru, mizu] });
})(typeof window !== 'undefined' ? window : globalThis);
