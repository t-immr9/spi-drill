/* 単元2 精算。型: 立て替え払いの精算 / 割り勘の差額(型の一覧.md の 2-1・2-2)
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + fm.num(F(v)), point: point }; }
  function natural(v) { return v.isInt() && v.n > 0 && v.n <= 99999; }
  function label(v) { return fm.yen(v); }

  // 払った額の大きさに合う品目(いちばん多い・まん中・いちばん少ない)
  var ITEMS_BIG = ['宿代', 'レンタカー代', 'ホテル代'];
  var ITEMS_MID = ['交通費', '入場料', 'ガソリン代'];
  var ITEMS_SMALL = ['飲み物代', 'おやつ代', '駐車場代'];     // 3,000円未満のとき
  var ITEMS_SMALL2 = ['食事代', 'おみやげ代'];               // 3,000円以上のとき

  /* 2-1 立て替え払いの精算
     3人のうち2人(O1・O2)が多く払い、1人(U)が少なく払った。U が O1・O2 に渡して精算する。U が O1 に渡す額を聞く。 */
  var tatekae = {
    id: 'tatekae', name: '立て替えの精算', time: 60, kind: 'yen', label: label, natural: natural,
    make: function (r) {
      var share, x, y;
      for (;;) {
        share = r.int(40, 150) * 100;                    // 1人分(4,000〜15,000円)
        var room = share / 100 - 10;                     // U も 1,000円以上は払う
        x = r.int(5, room - 5) * 100;                    // O1 の払いすぎ
        y = r.int(5, Math.max(5, room - x / 100)) * 100; // O2 の払いすぎ
        if (x !== y && x + y <= share - 1000) break;
      }
      var who = r.shuffle(['A', 'B', 'C']), U = who[0], O1 = who[1], O2 = who[2];
      var paid = {}; paid[O1] = share + x; paid[O2] = share + y; paid[U] = share - x - y;
      var T = share * 3;
      // 品目は払った額の大きさで選ぶ
      var order = ['A', 'B', 'C'].slice().sort(function (s1, s2) { return paid[s2] - paid[s1]; });
      var item = {};
      item[order[0]] = r.pick(ITEMS_BIG); item[order[1]] = r.pick(ITEMS_MID); item[order[2]] = r.pick(paid[order[2]] < 3000 ? ITEMS_SMALL : ITEMS_SMALL2);
      var list = ['A', 'B', 'C'].map(function (k) { return item[k] + ' ' + n(paid[k]) + ' 円を ' + k + ' が'; }).join('、');
      var others = [O1, O2].sort().join(' と ');
      var p = { A: paid.A, B: paid.B, C: paid.C, U: U, O1: O1, O2: O2 };
      var pu = paid[U], po1 = paid[O1], po2 = paid[O2];
      return {
        p: p, ans: F(x),
        text: 'A, B, C の3人で旅行した。' + list + '払った。3人が同じ額を負担するように、' + U + ' が ' + others + ' にお金を渡して精算する。' + U + ' が ' + O1 + ' に渡すのはいくらか。',
        steps: [
          '合計 = ' + n(paid.A) + ' + ' + n(paid.B) + ' + ' + n(paid.C) + ' = ' + n(T),
          '1人分 = ' + n(T) + ' ÷ 3 = ' + n(share),
          O1 + ' は ' + n(po1) + ' − ' + n(share) + ' = ' + n(x) + ' 多く払っている → ' + U + ' は ' + O1 + ' に ' + n(x) + ' 円渡す'
        ],
        wrongs: [
          W(x + y, n(share) + ' − ' + n(pu), U + ' が払う合計(' + O1 + ' と ' + O2 + ' の2人分)を答えています。'),
          W(y, n(po2) + ' − ' + n(share), O2 + ' に渡す額を答えています。'),
          W(share, n(T) + ' ÷ 3', '1人分の負担額を答えています。'),
          W(F(po1 - pu, 2), '(' + n(po1) + ' − ' + n(pu) + ') ÷ 2', O1 + ' と ' + U + ' の2人だけで精算しています。'),
          W(po1 - pu, n(po1) + ' − ' + n(pu), O1 + ' と ' + U + ' の払った額の差を、そのまま答えています。'),
          W(F(po1, 3), n(po1) + ' ÷ 3', O1 + ' が払った額を3人で割っています。'),
          W(F(po1 - pu, 3), '(' + n(po1) + ' − ' + n(pu) + ') ÷ 3', O1 + ' と ' + U + ' の差を3人で割っています。')
        ]
      };
    },
    check: function (p) {
      // U が O1 に渡す額を 1円ずつ試し、O1 の負担が合計の 3分の1 になるものを探す
      var T = p.A + p.B + p.C, po1 = p[p.O1];
      for (var g = 0; g <= T; g++) if ((po1 - g) * 3 === T) return F(g);
      return null;
    }
  };

  /* 2-2 割り勘の差額: 人数が変わって1人分が x 円変わった → 合計は? */
  var warikan = {
    id: 'warikan', name: '割り勘の差額', time: 60, kind: 'yen', label: label, natural: natural,
    make: function (r) {
      var a, d, b, up, x, T;
      for (;;) {
        a = r.int(3, 8); d = r.int(1, 3); up = r.pick([true, false]);
        b = up ? a + d : a - d;
        if (b < 2) continue;
        x = r.int(5, 60) * 10;                       // 1人分の差(50〜600円)
        T = x * a * b / d;
        if (!Number.isInteger(T) || T % a || T % b || T < 1000 || T > 99999) continue;   // 1人分も整数円
        break;
      }
      // 解き方は方程式で: x/lo − x/hi = 差 → 両辺に最小公倍数 L をかける(分数で割る形は使わない)
      var lo = Math.min(a, b), hi = Math.max(a, b), L = lo * hi / SPI.gcd(lo, hi);
      var c1 = L / lo, c2 = L / hi, c = c1 - c2;
      function cx(k) { return (k === 1 ? '' : k) + 'x'; }
      var text = '何人かで食事をした。はじめ ' + a + ' 人で割り勘にする予定だったが、' + d + ' 人' +
        (up ? '増えて ' + b + ' 人で割り勘にしたので、1人あたりの負担が ' + n(x) + ' 円少なくなった。'
            : '来られなくなり ' + b + ' 人で割り勘にしたので、1人あたりの負担が ' + n(x) + ' 円多くなった。') + '代金の合計はいくらか。';
      var ch = up ? '増えた' : '来られなくなった';
      return {
        p: { a: a, b: b, x: x, up: up }, ans: F(T),
        text: text,
        steps: [
          '合計を x 円とすると ' + fm.fracOf('x', lo) + ' − ' + fm.fracOf('x', hi) + ' = ' + n(x) +
            '(' + lo + ' 人のときの1人分 − ' + hi + ' 人のときの1人分)',
          '両辺に ' + L + ' をかけて ' + cx(c1) + ' − ' + cx(c2) + ' = ' + n(x * L),
          c === 1 ? 'x = ' + n(T) : cx(c) + ' = ' + n(x * L) + ' より x = ' + n(T)
        ],
        wrongs: [
          W(x * a, n(x) + ' × ' + a, 'はじめの人数をかけただけです。'),
          W(x * b, n(x) + ' × ' + b, 'あとの人数をかけただけです。'),
          W(x * a * b, n(x) + ' × ' + a + ' × ' + b, ch + '人数(' + d + ' 人)で割っていません。'),
          W(x * d, n(x) + ' × ' + d, ch + '人数をかけただけです。'),
          W(T / a, n(T) + ' ÷ ' + a, 'はじめの予定の1人分を答えています。'),
          W(T / b, n(T) + ' ÷ ' + b, 'あとの1人分を答えています。'),
          W(F(x * a * b, a + b), n(x) + ' × ' + a + ' × ' + b + ' ÷ (' + a + ' + ' + b + ')', '人数の差でなく、人数の和で割っています。')
        ]
      };
    },
    check: function (p) {
      // 合計を 1円ずつ試す(どちらの人数でも割り切れて、1人分の差が x 円になるもの)
      for (var T = 1; T <= 99999; T++) {
        if (T % p.a || T % p.b) continue;
        if (Math.abs(T / p.a - T / p.b) === p.x) return F(T);
      }
      return null;
    }
  };

  SPI.addUnit({ id: 'seisan', no: 2, name: '精算', types: [tatekae, warikan] });
})(typeof window !== 'undefined' ? window : globalThis);
