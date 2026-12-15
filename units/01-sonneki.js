/* 単元1 損益算。型: 定価 / 割引後の売値 / 利益 / 原価の逆算(型の一覧.md の 1-1〜1-4)
   数は「答えが整数円になる」ように、原価(100円単位)ときりのよい割合から作る。
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;
  var ONE = F(1);

  /* ---- 割合の書き方 ---- */
  // R はパーセントの整数(25 → 25% / 2割5分)
  function rt(R, st) {
    if (st === 'pct') return R + '%';
    var w = Math.floor(R / 10), b = R % 10;
    return (w ? w + '割' : '') + (b ? b + '分' : '');
  }
  function pc(R) { return F(R, 100); }            // 25 → 1/4
  function d(R) { return fm.dec(F(R, 100)); }      // 25 → 0.25
  function d10(R) { return fm.dec(F(R, 1000)); }   // 25 → 0.025(けたのまちがい)
  function W(v, expr, point) { return { v: v, calc: expr + ' = ' + fm.num(v), point: point }; }

  function natural(v) { return v.isInt() && v.n > 0 && v.n <= 99999; }
  function label(v) { return fm.yen(v); }

  /* 1-1 定価(原価 → 定価 と、定価 → 原価) */
  var teika = {
    id: 'teika', name: '定価', time: 60, kind: 'yen', label: label, natural: natural,
    make: function (r) {
      var R = r.pick([10, 20, 25, 30, 40, 50]);
      var st = r.pick(['pct', 'wari']);
      var dir = r.pick(['fwd', 'fwd', 'rev']);      // 基本(原価 → 定価)を 3分の2
      var C = r.int(3, 30) * 100;
      var P = C * (100 + R) / 100;
      var p = { R: R, st: st, dir: dir, C: C, P: P };
      var rate = rt(R, st), dd = d(R), rr = pc(R);
      var slip = rate + ' を ' + d10(R) + ' にしています(' + rate + ' = ' + dd + ')。';
      if (dir === 'fwd') {
        var w1 = [
          W(F(C).mul(rr), n(C) + ' × ' + dd, '利益の額だけで、原価を足していません。'),
          W(F(C).mul(ONE.sub(rr)), n(C) + ' × (1 − ' + dd + ')', '利益の分を、足すところで引いています。'),
          W(F(C).mul(ONE.add(F(R, 1000))), n(C) + ' × (1 + ' + d10(R) + ')', slip),
          W(F(C).div(ONE.sub(rr)), n(C) + ' ÷ (1 − ' + dd + ')', '「定価の ' + rate + ' が利益」として計算しています。利益は原価の ' + rate + ' です。'),
          W(F(C).mul(ONE.add(rr)).mul(ONE.add(rr)), n(C) + ' × (1 + ' + dd + ') × (1 + ' + dd + ')', '(1 + ' + dd + ') を2回かけています。利益を見込むのは1回です。')
        ];
        if (st === 'pct') w1.push(W(F(C + R), n(C) + ' + ' + R, R + '% を ' + R + ' 円として足しています。'));
        return {
          p: p, ans: F(P),
          text: '原価 ' + n(C) + ' 円の品物に、原価の ' + rate + 'の利益を見込んで定価をつけた。定価はいくらか。',
          steps: ['定価 = ' + n(C) + ' × (1 + ' + dd + ') = ' + n(P)],
          wrongs: w1
        };
      }
      var up = fm.dec(ONE.add(rr));
      var w2 = [
        W(F(P).mul(ONE.sub(rr)), n(P) + ' × (1 − ' + dd + ')', '定価から ' + rate + ' を引いています。' + rate + ' は原価に対する割合なので、定価からは引けません。'),
        { v: F(P - C), calc: n(P) + ' ÷ ' + up + ' = ' + n(C) + '、' + n(P) + ' − ' + n(C) + ' = ' + n(P - C), point: '原価を出したあと、利益の額(定価 − 原価)を答えています。' },
        W(F(P).mul(rr), n(P) + ' × ' + dd, '定価の ' + rate + ' を計算しています。原価は、定価を ' + up + ' で割って求めます。'),
        W(F(P).div(ONE.sub(rr)), n(P) + ' ÷ (1 − ' + dd + ')', '(1 + ' + dd + ') で割るところを、(1 − ' + dd + ') で割っています。'),
        W(F(P).mul(ONE.add(rr)), n(P) + ' × (1 + ' + dd + ')', '定価にさらに利益を足しています。原価は、定価を ' + up + ' で割って求めます。'),
        W(F(P).div(rr), n(P) + ' ÷ ' + dd, '(1 + ' + dd + ') で割るところを、' + dd + ' で割っています(1 + を忘れています)。'),
        W(F(P).div(ONE.add(F(R, 1000))), n(P) + ' ÷ (1 + ' + d10(R) + ')', slip)
      ];
      if (st === 'pct') w2.push(W(F(P - R), n(P) + ' − ' + R, R + '% を ' + R + ' 円として引いています。'));
      return {
        p: p, ans: F(C),
        text: '原価の ' + rate + 'の利益を見込んで定価をつけたところ、定価は ' + n(P) + ' 円になった。原価はいくらか。',
        steps: ['原価 × ' + up + ' = ' + n(P), '原価 = ' + n(P) + ' ÷ ' + up + ' = ' + n(C)],
        wrongs: w2
      };
    },
    check: function (p) {
      if (p.dir === 'fwd') return F(p.C + (p.C / 100) * p.R);       // 1% ずつ足す
      for (var c = 1; c <= 99999; c++) if (c * (100 + p.R) === p.P * 100) return F(c); // 1円ずつ試す
      return null;
    }
  };

  /* 定価をつけて、定価の B 引きで売る場面(1-2・1-3 で使う) */
  function sale(r, profit) {
    for (;;) {
      var A = r.pick([10, 20, 30, 40, 50, 60]), B = r.pick([10, 20, 30, 40]);
      var m = (100 + A) * (100 - B);
      if (profit ? m > 10000 : m < 10000) {
        var st = r.pick(['pct', 'wari']);
        return { A: A, B: B, st: st };
      }
    }
  }
  function saleText(C, s) {
    return '原価 ' + n(C) + ' 円の品物に、原価の ' + rt(s.A, s.st) + 'の利益を見込んで定価をつけた。しかし売れなかったので、定価の ' + rt(s.B, s.st) + '引きで売った。';
  }

  /* 1-2 割引後の売値 */
  var baika = {
    id: 'baika', name: '割引後の売値', time: 60, kind: 'yen', label: label, natural: natural,
    make: function (r) {
      var s = sale(r, r.pick([true, true, false]));
      var C = r.int(5, 30) * 100, P = C * (100 + s.A) / 100, S = P * (100 - s.B) / 100;
      var a = pc(s.A), b = pc(s.B), da = d(s.A), db = d(s.B), ra = rt(s.A, s.st), rb = rt(s.B, s.st);
      var p = { A: s.A, B: s.B, st: s.st, C: C, P: P, S: S };
      var wr = [
        W(F(C).mul(ONE.add(a).sub(b)), n(C) + ' × (1 + ' + da + ' − ' + db + ')', ra + 'の利益と' + rb + '引きを、まとめて足し引きしています。' + ra + 'は原価の、' + rb + 'は定価の割合なので、まとめられません。'),
        W(F(P), n(C) + ' × (1 + ' + da + ')', '定価で止まっていて、' + rb + '引きをしていません。'),
        W(F(P).mul(ONE.add(b)), n(P) + ' × (1 + ' + db + ')', rb + '引きなのに、' + rb + '増しにしています。'),
        W(F(P).mul(ONE.sub(F(s.B, 1000))), n(P) + ' × (1 − ' + d10(s.B) + ')', rb + ' を ' + d10(s.B) + ' にしています(' + rb + ' = ' + db + ')。'),
        W(F(C).mul(ONE.sub(b)), n(C) + ' × (1 − ' + db + ')', '原価から' + rb + '引きしています。割引きするのは定価です。'),
        W(F(P).mul(b), n(P) + ' × ' + db, '値引きの額を答えています。'),
        W(F(C).mul(a), n(C) + ' × ' + da, '見込んだ利益の額を答えています。'),
        W(F(C).mul(ONE.add(b)).mul(ONE.sub(a)), n(C) + ' × (1 + ' + db + ') × (1 − ' + da + ')', '利益の割合と割引きの割合を、入れかえています。')
      ];
      if (S > C) wr.push({ v: F(S - C), calc: n(S) + ' − ' + n(C) + ' = ' + n(S - C), point: '売値を出したあと、利益(売値 − 原価)を答えています。' });
      return {
        p: p, ans: F(S),
        text: saleText(C, s) + '売値はいくらか。',
        steps: ['定価 = ' + n(C) + ' × (1 + ' + da + ') = ' + n(P), '売値 = ' + n(P) + ' × (1 − ' + db + ') = ' + n(S)],
        wrongs: wr
      };
    },
    check: function (p) {
      // 値引きの額を出して、定価から引く
      var P = p.C + p.C * p.A / 100;
      return F(P).sub(F(P * p.B, 100));
    }
  };

  /* 1-3 利益(1個の品物 と、何個か仕入れて一部を割引きする場面) */
  var rieki = {
    id: 'rieki', name: '利益', time: 60, kind: 'yen', label: label, natural: natural,
    make: function (r) {
      var kind = r.pick(['one', 'one', 'many']);    // 基本(1個の品物)を 3分の2
      var s = sale(r, true);
      var a = pc(s.A), b = pc(s.B), da = d(s.A), db = d(s.B), ra = rt(s.A, s.st), rb = rt(s.B, s.st);
      if (kind === 'one') {
        var C = r.int(5, 30) * 100, P = C * (100 + s.A) / 100, S = P * (100 - s.B) / 100, X = S - C;
        var w1 = [
          W(F(C).mul(a), n(C) + ' × ' + da, '定価で売ったときの利益です。' + rb + '引きを考えていません。'),
          W(F(P).mul(b), n(P) + ' × ' + db, '値引きの額を答えています。'),
          W(F(S), n(P) + ' × (1 − ' + db + ')', '売値を答えています。原価を引いていません。'),
          W(F(C).mul(a).mul(ONE.sub(b)), n(C) + ' × ' + da + ' × (1 − ' + db + ')', '見込んだ利益だけを' + rb + '引きしています。値引きは定価全体からです。'),
          W(F(P).mul(ONE.sub(F(s.B, 1000))).sub(F(C)), n(P) + ' × (1 − ' + d10(s.B) + ') − ' + n(C), rb + ' を ' + d10(s.B) + ' にしています(' + rb + ' = ' + db + ')。'),
          W(F(C).mul(a.sub(b)), n(C) + ' × (' + da + ' − ' + db + ')', ra + ' − ' + rb + ' を利益の割合にしています。' + ra + 'は原価の、' + rb + 'は定価の割合なので、引けません。')
        ];
        return {
          p: { kind: kind, A: s.A, B: s.B, st: s.st, C: C, P: P, S: S }, ans: F(X),
          text: saleText(C, s) + '利益はいくらか。',
          steps: ['定価 = ' + n(C) + ' × (1 + ' + da + ') = ' + n(P), '売値 = ' + n(P) + ' × (1 − ' + db + ') = ' + n(S), '利益 = ' + n(S) + ' − ' + n(C) + ' = ' + n(X)],
          wrongs: w1
        };
      }
      // 何個か仕入れて、一部を定価で、残りを割引きで売る
      var C2 = r.int(1, 5) * 100, N = r.pick([10, 20, 30, 40]), M = r.int(1, N / 5 - 1) * 5, K = N - M;
      var P2 = C2 * (100 + s.A) / 100, S2 = P2 * (100 - s.B) / 100;
      var sales = M * P2 + K * S2, X2 = sales - N * C2;
      var w2 = [
        W(F(N * (P2 - C2)), '(' + n(P2) + ' − ' + n(C2) + ') × ' + N, '全部を定価で売ったとして計算しています。' + rb + '引きした分を考えていません。'),
        W(F(sales), n(P2) + ' × ' + M + ' + ' + n(S2) + ' × ' + K, '売上げの合計を答えています。仕入れ値を引いていません。'),
        W(F(sales - M * C2), n(P2) + ' × ' + M + ' + ' + n(S2) + ' × ' + K + ' − ' + n(C2) + ' × ' + M, '仕入れ値を、定価で売れた ' + M + ' 個分しか引いていません。仕入れたのは ' + N + ' 個です。'),
        W(F(M * (P2 - C2)).add(F(K * C2).mul(a.sub(b))), '(' + n(P2) + ' − ' + n(C2) + ') × ' + M + ' + ' + n(C2) + ' × (' + da + ' − ' + db + ') × ' + K, '割引きした分の利益を、' + ra + ' − ' + rb + ' で計算しています。' + rb + 'は定価の割合なので、引けません。'),
        W(F(N * (S2 - C2)), '(' + n(S2) + ' − ' + n(C2) + ') × ' + N, '全部を' + rb + '引きで売ったとして計算しています。'),
        W(F(M * (P2 - C2)), '(' + n(P2) + ' − ' + n(C2) + ') × ' + M, '定価で売れた ' + M + ' 個の利益だけです。'),
        W(F(K * (S2 - C2)), '(' + n(S2) + ' − ' + n(C2) + ') × ' + K, rb + '引きで売った ' + K + ' 個の利益だけです。'),
        W(F(K * (P2 - S2)), '(' + n(P2) + ' − ' + n(S2) + ') × ' + K, '値引きした額の合計を答えています。')
      ];
      return {
        p: { kind: kind, A: s.A, B: s.B, st: s.st, C: C2, P: P2, S: S2, N: N, M: M }, ans: F(X2),
        text: '1個 ' + n(C2) + ' 円の品物を ' + N + ' 個仕入れ、原価の ' + ra + 'の利益を見込んで定価をつけた。' + M + ' 個は定価で売れたが、残りは定価の ' + rb + '引きで売り切った。利益は全部でいくらか。',
        steps: [
          '定価 = ' + n(C2) + ' × (1 + ' + da + ') = ' + n(P2) + '、割引き後 = ' + n(P2) + ' × (1 − ' + db + ') = ' + n(S2),
          '売上げ = ' + n(P2) + ' × ' + M + ' + ' + n(S2) + ' × ' + K + ' = ' + n(sales),
          '利益 = ' + n(sales) + ' − ' + n(C2) + ' × ' + N + ' = ' + n(X2)
        ],
        wrongs: w2
      };
    },
    check: function (p) {
      // 1個ずつ売っていく
      var total = F(0), P = F(p.C).mul(F(100 + p.A, 100)), S = P.mul(F(100 - p.B, 100));
      if (p.kind === 'one') return S.sub(F(p.C));
      for (var i = 0; i < p.N; i++) total = total.add((i < p.M ? P : S).sub(F(p.C)));
      return total;
    }
  };

  /* 1-4 原価の逆算(利益が出た場合と、損をした場合) */
  var genka = {
    id: 'genka', name: '原価の逆算', time: 60, kind: 'yen', label: label, natural: natural,
    make: function (r) {
      var gain = r.pick([true, true, false]);       // 基本(利益が出た)を 3分の2
      var s = sale(r, gain);
      var C = r.int(5, 30) * 100, P = C * (100 + s.A) / 100, S = P * (100 - s.B) / 100;
      var a = pc(s.A), b = pc(s.B), da = d(s.A), db = d(s.B), ra = rt(s.A, s.st), rb = rt(s.B, s.st);
      var mm = F((100 + s.A) * (100 - s.B), 10000);            // 売値は原価の何倍か
      var k = gain ? mm.sub(ONE) : ONE.sub(mm);                // 利益(損失)は原価の何倍か
      var X = Math.abs(S - C), dm = fm.dec(mm), dk = fm.dec(k), k10 = k.div(F(10));
      var head = 'ある品物に、原価の ' + ra + 'の利益を見込んで定価をつけ、定価の ' + rb + '引きで売ったところ、';
      var word = gain ? '利益' : '損失';
      var wr = [
        W(F(X).div(mm), n(X) + ' ÷ ' + dm, '売値の割合(' + dm + ')で割っています。' + word + 'の割合は、' + (gain ? dm + ' − 1' : '1 − ' + dm) + ' = ' + dk + ' です。'),
        W(F(X).mul(k), n(X) + ' × ' + dk, '割るところを、かけています。'),
        W(F(X).div(k10), n(X) + ' ÷ ' + fm.dec(k10), dk + ' を ' + fm.dec(k10) + ' にしています(けたのまちがい)。'),
        { v: F(P), calc: n(X) + ' ÷ ' + dk + ' = ' + n(C) + '、' + n(C) + ' × (1 + ' + da + ') = ' + n(P), point: '原価を出したあと、定価まで計算しています。' },
        { v: F(S), calc: n(C) + ' × ' + dm + ' = ' + n(S), point: '原価を出したあと、売値まで計算しています。' }
      ];
      if (gain) {
        wr.push(W(F(X).div(a), n(X) + ' ÷ ' + da, rb + '引きを考えずに、利益を原価の' + ra + 'としています。'));
        wr.push(W(F(X).div(a.mul(ONE.sub(b))), n(X) + ' ÷ (' + da + ' × (1 − ' + db + '))', '見込んだ利益だけを' + rb + '引きして、利益の割合にしています。値引きは定価全体からです。'));
        wr.push(W(F(X).div(b), n(X) + ' ÷ ' + db, '利益を、割引きの割合(' + rb + ')で割っています。'));
        if (s.A > s.B) wr.push(W(F(X).div(a.sub(b)), n(X) + ' ÷ (' + da + ' − ' + db + ')', ra + ' − ' + rb + ' を利益の割合にしています。' + ra + 'は原価の、' + rb + 'は定価の割合なので、引けません。'));
      } else {
        wr.push(W(F(X).div(b), n(X) + ' ÷ ' + db, '利益の見込みを考えずに、損失を原価の' + rb + 'としています。'));
        wr.push(W(F(X).div(a), n(X) + ' ÷ ' + da, '損失を、利益の割合(' + ra + ')で割っています。'));
        if (s.B > s.A) wr.push(W(F(X).div(b.sub(a)), n(X) + ' ÷ (' + db + ' − ' + da + ')', rb + ' − ' + ra + ' を損失の割合にしています。' + ra + 'は原価の、' + rb + 'は定価の割合なので、引けません。'));
      }
      return {
        p: { gain: gain, A: s.A, B: s.B, st: s.st, C: C, X: X },
        ans: F(C),
        text: head + (gain ? '利益は ' + n(X) + ' 円だった。' : n(X) + ' 円の損失になった。') + '原価はいくらか。',
        steps: [
          '売値は原価の (1 + ' + da + ') × (1 − ' + db + ') = ' + dm + ' 倍',
          word + 'は原価の ' + (gain ? dm + ' − 1' : '1 − ' + dm) + ' = ' + dk + ' 倍',
          '原価 = ' + n(X) + ' ÷ ' + dk + ' = ' + n(C)
        ],
        wrongs: wr
      };
    },
    check: function (p) {
      // 原価を 1円ずつ試し、利益(損失)が問題の額になるものを探す
      for (var c = 1; c <= 99999; c++) {
        var diff = c * (100 + p.A) * (100 - p.B) - c * 10000;   // 利益 × 10000
        if ((p.gain ? diff : -diff) === p.X * 10000) return F(c);
      }
      return null;
    }
  };

  SPI.addUnit({ id: 'sonneki', no: 1, name: '損益算', types: [teika, baika, rieki, genka] });
})(typeof window !== 'undefined' ? window : globalThis);
