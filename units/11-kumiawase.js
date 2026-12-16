/* 単元11 組合せ。型: 選び方 / 男女から何人ずつ / グループ分け(型の一覧.md の 11-1・11-2・11-3)
   答えは「何通り」(kind: 'way')。選択肢は単元10と同じ決まり(CLAUDE.md の「何通りの答えの選択肢」)。
   答えの値を先にくじで決め、どの値も同じくらい出るようにする。
   wrongs・pool の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function P(a, r) { var x = 1; for (var i = 0; i < r; i++) x *= a - i; return x; }
  function fact(a) { return P(a, a); }
  function Cm(a, r) { return r < 0 || r > a ? 0 : P(a, r) / fact(r); }
  function prodStr(a, r) { var s = []; for (var i = 0; i < r; i++) s.push(a - i); return s.join(' × '); }
  // a 人から r 人を選ぶ式: (8 × 7 × 6) ÷ (3 × 2 × 1)。r が 1 なら「8」、r が a なら「1」
  function cStr(a, r) {
    if (r === 1) return String(a);
    if (r === a) return '1';
    return '(' + prodStr(a, r) + ') ÷ (' + prodStr(r, r) + ')';
  }
  // 選び方の1行: r が 1 なら「5(通り)」、それ以外は「(5 × 4) ÷ (2 × 1) = 10(通り)」
  function cLine(a, r) { return r === 1 ? tsuu(a) : cStr(a, r) + ' = ' + tsuu(Cm(a, r)); }
  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + n(v), point: point }; }
  function C(v, expr) { return { v: F(v), calc: expr + ' = ' + n(v) }; }
  function label(v) { return n(v.n) + '通り'; }
  function natural(v) { return v.isInt() && v.n > 0 && v.n <= 99999; }
  function tsuu(v) { return '<span class="nw">' + n(v) + '(通り)</span>'; }   // 行の境目で分けない
  function isInt(x) { return x === Math.floor(x); }
  function byAnswer(list) {
    var m = {};
    list.forEach(function (o) { (m[o.a] = m[o.a] || []).push(o); });
    return { values: Object.keys(m).map(Number), map: m };
  }
  function pickByAnswer(r, t) { return r.pick(t.map[r.pick(t.values)]); }
  // 0〜nn−1 の人の選び方(ビットで表す)のうち、ok を満たすものを数える(check 用。make とは別の方法)
  function countMasks(nn, ok) {
    var c = 0;
    for (var m = 0; m < (1 << nn); m++) if (ok(m)) c++;
    return c;
  }
  function bits(m) { var c = 0; while (m) { c += m & 1; m >>= 1; } return c; }

  /* 11-1 選び方。n 人(5〜10)から r 人(2〜4。n の半分まで)を選ぶ。答えは 14種類 */
  var ERABU = [];
  for (var n0 = 5; n0 <= 10; n0++) for (var r0 = 2; r0 <= Math.min(4, Math.floor(n0 / 2)); r0++) ERABU.push({ n: n0, r: r0, a: Cm(n0, r0) });
  var ERABU_T = byAnswer(ERABU);
  var erabu = {
    id: 'erabu', name: '選び方', time: 45, kind: 'way', label: label, natural: natural,
    answers: { way: ERABU_T.values },   // 出るはずの答え(テストで、一度も出ない値がないか確かめる)
    make: function (r) {
      var o = pickByAnswer(r, ERABU_T), k = o.n, q = o.r, a = o.a, pr = P(k, q);
      var text = r.int(0, 1) === 0
        ? k + ' 人の中から ' + q + ' 人の代表を選ぶ。選び方は何通りあるか。'
        : '異なる ' + k + ' 種類のケーキから ' + q + ' 種類を選ぶ。選び方は何通りあるか。';
      return {
        p: { n: k, r: q }, ans: F(a), text: text,
        steps: ['選ぶだけなので、並べる数 ' + prodStr(k, q) + ' を、同じ組の並べかえ ' + prodStr(q, q) + ' で割る',
          cStr(k, q) + ' = ' + tsuu(a)],
        wrongs: [
          W(pr, prodStr(k, q), '選ぶだけなのに、順番を区別しています。'),
          W(pr / q, prodStr(k, q) + ' ÷ ' + q, prodStr(q, q) + ' で割るところを ' + q + ' で割っています。'),
          W(k * q, k + ' × ' + q, '人数をかけ合わせています。'),
          W(Math.pow(k, q), k + ' を ' + q + ' 回かける', '同じものを何回も選べるとしています。')
        ],
        pool: [C(Cm(k - 1, q), (k - 1) + ' 人から ' + q + ' 人'), C(Cm(k + 1, q), (k + 1) + ' 人から ' + q + ' 人'),
          C(Cm(k, q - 1), k + ' 人から ' + (q - 1) + ' 人'), C(Cm(k, q + 1), k + ' 人から ' + (q + 1) + ' 人'),
          C(Cm(k + 1, q + 1), (k + 1) + ' 人から ' + (q + 1) + ' 人'), C(Cm(k - 1, q - 1), (k - 1) + ' 人から ' + (q - 1) + ' 人'),
          C(Cm(k + 2, q), (k + 2) + ' 人から ' + q + ' 人'), C(Cm(k - 1, q + 1), (k - 1) + ' 人から ' + (q + 1) + ' 人'),
          C(2 * a, '正解の 2 倍')].concat(isInt(pr / 2) && pr / 2 !== a ? [C(pr / 2, prodStr(k, q) + ' ÷ 2')] : [])
          .concat(a % 2 === 0 ? [C(a / 2, '正解の半分')] : []),
        bases: [k, k - 1, Cm(k - 1, q - 1), Cm(k - 2, q - 2), Cm(k - 1, q)]
      };
    },
    check: function (p) { return F(countMasks(p.n, function (m) { return bits(m) === p.r; })); }
  };

  /* 11-2 男女から何人ずつ。男子 3〜7 人・女子 3〜6 人から、男子 b 人・女子 g 人(1〜3。合わせて 3 人以上)。答えは 600 まで */
  var DANJO = [];
  for (var B = 3; B <= 7; B++) for (var Gn = 3; Gn <= 6; Gn++) for (var b = 1; b <= 3; b++) for (var g = 1; g <= 3; g++) {
    if (b >= B || g >= Gn || b + g < 3) continue;
    var av = Cm(B, b) * Cm(Gn, g);
    if (av <= 600) DANJO.push({ B: B, G: Gn, b: b, g: g, a: av });
  }
  var DANJO_T = byAnswer(DANJO);
  // 人数を1人ずらした選び方のかけ算(男子・女子の人数、選ぶ人数のどれか1つを ±1)
  function nearDanjo(o) {
    var out = [];
    [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1]].forEach(function (d) {
      var B2 = o.B + d[0], G2 = o.G + d[1], b2 = o.b + d[2], g2 = o.g + d[3];
      if (b2 < 1 || g2 < 1 || b2 >= B2 || g2 >= G2) return;
      out.push(C(Cm(B2, b2) * Cm(G2, g2), '男子 ' + B2 + ' 人から ' + b2 + ' 人 × 女子 ' + G2 + ' 人から ' + g2 + ' 人'));
    });
    return out;
  }
  var danjo = {
    id: 'danjo', name: '男女から何人ずつ', time: 45, kind: 'way', label: label, natural: natural,
    answers: { way: DANJO_T.values },
    make: function (r) {
      var o = pickByAnswer(r, DANJO_T), cb = Cm(o.B, o.b), cg = Cm(o.G, o.g), a = o.a;
      return {
        p: { B: o.B, G: o.G, b: o.b, g: o.g }, ans: F(a),
        text: '男子 ' + o.B + ' 人、女子 ' + o.G + ' 人の中から、男子 ' + o.b + ' 人と女子 ' + o.g + ' 人を選ぶ。選び方は何通りあるか。',
        steps: ['男子 ' + o.B + ' 人から ' + o.b + ' 人: ' + cLine(o.B, o.b),
          '女子 ' + o.G + ' 人から ' + o.g + ' 人: ' + cLine(o.G, o.g),
          '男子の選び方それぞれに女子の選び方があるので ' + n(cb) + ' × ' + n(cg) + ' = ' + tsuu(a)],
        wrongs: [
          W(cb + cg, n(cb) + ' + ' + n(cg), 'かけるところを足しています。'),
          W(Cm(o.B + o.G, o.b + o.g), (o.B + o.G) + ' 人から ' + (o.b + o.g) + ' 人', '男女を区別していません。'),
          W(P(o.B, o.b) * P(o.G, o.g), '(' + prodStr(o.B, o.b) + ') × (' + prodStr(o.G, o.g) + ')', '順番を区別しています(割っていません)。'),
          W(2 * a, n(a) + ' × 2', '男女の入れかえを数えています。'),
          W(Cm(o.B, o.g) * Cm(o.G, o.b), '男子 ' + o.B + ' 人から ' + o.g + ' 人 × 女子 ' + o.G + ' 人から ' + o.b + ' 人', '男子と女子の人数を取りちがえています。')
        ],
        pool: [C(P(o.B, o.b) * cg, '(' + prodStr(o.B, o.b) + ') × ' + n(cg) + '(男子だけ順番を区別)'),
          C(cb * P(o.G, o.g), n(cb) + ' × (' + prodStr(o.G, o.g) + ')(女子だけ順番を区別)'),
          ].concat(nearDanjo(o))
          .concat(a % 2 === 0 ? [C(a / 2, '正解の半分')] : []),
        bases: [cb, cg]
      };
    },
    check: function (p) {
      var all = p.B + p.G, boys = (1 << p.B) - 1;   // 下の B ビットが男子
      return F(countMasks(all, function (m) { return bits(m & boys) === p.b && bits(m & ~boys) === p.g; }));
    }
  };

  /* 11-3 グループ分け。基本(3回に2回): A室・B室のように名前のある部屋に分ける(割らない)。
     段階の多い形(3回に1回): 同じ人数の、名前のない組に分ける(組の入れかえで割る) */
  var ROOMS = 'ABC';
  function sumBig(vals) { return vals.filter(function (v) { return v > 1; }).reduce(function (x, y) { return x + y; }, 0); }   // 1 通りの部屋は足さない
  var NAMED = [], UNNAMED = [];
  [[2, 2], [2, 3], [2, 4], [3, 3], [2, 5], [3, 4], [2, 6], [3, 5], [4, 4], [2, 7], [3, 6], [4, 5],
    [2, 2, 2], [2, 2, 3], [2, 2, 4], [2, 3, 3], [2, 2, 5], [2, 3, 4], [3, 3, 3]].forEach(function (s) {
    var tot = s.reduce(function (x, y) { return x + y; }, 0), a = fact(tot);
    s.forEach(function (x) { a /= fact(x); });
    NAMED.push({ sizes: s, n: tot, a: a });
  });
  [[3, 2], [2, 3], [4, 2], [2, 4], [3, 3], [5, 2]].forEach(function (u) {   // [1組の人数, 組の数]
    var tot = u[0] * u[1], a = fact(tot);
    for (var i = 0; i < u[1]; i++) a /= fact(u[0]);
    UNNAMED.push({ s: u[0], k: u[1], n: tot, a: a / fact(u[1]) });
  });
  var NAMED_T = byAnswer(NAMED), UNNAMED_T = byAnswer(UNNAMED);
  // 選び方のとなりの値: n' 人から s' 人(n' は n−2〜n+1、s' は s−2〜s+1)
  function cGrid(nn, s) {
    var out = [];
    for (var a = nn - 2; a <= nn + 1; a++) for (var b = s - 2; b <= s + 1; b++) {
      if (b < 1 || b >= a || (a === nn && b === s)) continue;
      out.push(C(Cm(a, b), a + ' 人から ' + b + ' 人'));
    }
    return out;
  }
  // 同じ人数の部屋の入れかえの数(2・2・3 人なら 2 × 1 = 2、3・3・3 人なら 3 × 2 × 1 = 6)
  function sameSizeSwaps(s) {
    var c = {}, f = 1;
    s.forEach(function (x) { c[x] = (c[x] || 0) + 1; });
    Object.keys(c).forEach(function (x) { f *= fact(c[x]); });
    return f;
  }
  function multi(s) { var tot = s.reduce(function (x, y) { return x + y; }, 0), a = fact(tot); s.forEach(function (x) { a /= fact(x); }); return a; }
  // 部屋の人数を1人ずらして計算した値(A室 3 人・B室 2 人 を A室 2 人・B室 3 人… とまちがえた)
  function movedOne(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) for (var j = 0; j < s.length; j++) {
      if (i === j || s[i] < 2) continue;
      var t2 = s.slice(); t2[i]--; t2[j]++;
      out.push(C(multi(t2), t2.map(function (x, q) { return ROOMS[q] + '室 ' + x + ' 人'; }).join('・') + ' として計算'));
    }
    return out;
  }
  // 名前のない組の解き方の1行目(短く): 8 人から 2 人で 28、残り 6 人から 2 人で 15、…、最後の 2 人は 1
  function shortChain(sizes, tot) {
    var left = tot, parts = [];
    sizes.forEach(function (s, i) {
      parts.push(s === left ? '最後の ' + s + ' 人は 1' : (i ? '残り ' : '') + left + ' 人から ' + s + ' 人で ' + n(Cm(left, s)));
      left -= s;
    });
    return parts.join('、') + '(通り)';
  }
  // 名前のない組を「残っている人のうち番号のいちばん小さい人の相手を選ぶ」と考えたときの、途中までの積
  function partnerProducts(nn, s, k) {
    var out = [], prod = 1, left = nn;
    for (var j = 0; j < k - 1; j++) { prod *= Cm(left - 1, s - 1); out.push(prod); left -= s; }
    return out;
  }
  // 名前のない組: 途中の組で止めた値、2 や 3 で割った値
  function unnamedNear(ch, k, named, a) {
    var out = [], prod = 1;
    for (var j = 0; j < k - 1; j++) { prod *= ch.vals[j]; if (j > 0) out.push(C(prod, ch.vals.slice(0, j + 1).map(n).join(' × ') + '(' + (j + 1) + 'つ目の組までで止めた)')); }
    [2, 3, k, fact(k - 1)].forEach(function (d) { if (named % d === 0 && named / d !== a) out.push(C(named / d, n(named) + ' ÷ ' + d)); });
    return out;
  }

  // 部屋(組)に順に選ぶ式の行と、かけた値
  function chain(sizes, tot, rooms) {
    var left = tot, lines = [], prod = 1, parts = [], vals = [];
    sizes.forEach(function (s, i) {
      var c = Cm(left, s);
      lines.push((rooms ? ROOMS[i] + '室' : (i + 1) + 'つ目の組') + 'の ' + s + ' 人は' + (i ? '残り ' : ' ') + left + ' 人から: ' +
        (s === left ? '1 通り' : cStr(left, s) + ' = ' + tsuu(c)));
      prod *= c; parts.push(n(c)); vals.push(c); left -= s;
    });
    return { lines: lines, prod: prod, expr: parts.join(' × '), vals: vals };
  }
  var group = {
    id: 'group', name: 'グループ分け', time: 45, kind: 'way', label: label, natural: natural,
    answers: { named: NAMED_T.values, unnamed: UNNAMED_T.values },
    make: function (r) {
      if (r.int(1, 3) <= 2) {
        var o = pickByAnswer(r, NAMED_T), s = o.sizes, ch = chain(s, o.n, true), a = o.a;
        var desc = s.map(function (x, i) { return ROOMS[i] + '室に ' + x + ' 人'; }).join('、');
        var same = s.every(function (x) { return x === s[0]; });
        return {
          form: 'named', p: { form: 'named', sizes: s }, ans: F(a),
          text: o.n + ' 人を、' + desc + 'に分ける。分け方は何通りあるか。',
          steps: ch.lines.concat([ch.expr + ' = ' + tsuu(a)]),
          wrongs: [
            W(fact(o.n), prodStr(o.n, o.n), o.n + ' 人を 1 列に並べています。'),
            W(Cm(o.n, s[0]), o.n + ' 人から ' + s[0] + ' 人', '1つ目の部屋の選び方だけを数えています。'),
            W(sumBig(ch.vals), ch.vals.filter(function (v) { return v > 1; }).map(n).join(' + '), 'かけるところを足しています。')
          ].concat(same ? [W(a / fact(s.length), n(a) + ' ÷ ' + fact(s.length), '部屋に名前があるのに、部屋の入れかえで割っています。')] : []),
          pool: [C(2 * a, '正解の 2 倍'), C(Cm(o.n, s[0]) * Cm(o.n, s[1]), o.n + ' 人から ' + s[0] + ' 人 × ' + o.n + ' 人から ' + s[1] + ' 人(残りから選んでいない)'),
            C(Cm(o.n - 1, s[0]), (o.n - 1) + ' 人から ' + s[0] + ' 人'), C(Cm(o.n + 1, s[0]), (o.n + 1) + ' 人から ' + s[0] + ' 人')]
            .concat(a % 2 === 0 ? [C(a / 2, '正解の半分')] : []).concat(s.length === 3 && a % 3 === 0 ? [C(a / 3, n(a) + ' ÷ 3')] : [])
            .concat(movedOne(s)).concat(cGrid(o.n, s[0])),
          // 倍数の元: 部屋の選び方、名前のない場合の数(同じ人数の部屋の入れかえで割った値)
          bases: [Cm(o.n, s[0]), Cm(o.n - s[0], s[1]), o.n, o.n - 1, a / sameSizeSwaps(s)]
        };
      }
      var u = pickByAnswer(r, UNNAMED_T), sz = [], k = u.k, kf = fact(k);
      for (var i = 0; i < k; i++) sz.push(u.s);
      var ch2 = chain(sz, u.n, false), named = ch2.prod, a2 = u.a;
      return {
        form: 'unnamed', p: { form: 'unnamed', s: u.s, k: k }, ans: F(a2),
        text: u.n + ' 人を ' + u.s + ' 人ずつ ' + k + ' つの組に分ける(組に名前はない)。分け方は何通りあるか。',
        steps: ['組に名前をつけたとすると、' + shortChain(sz, u.n), ch2.expr + ' = ' + tsuu(named),
          '組に名前はないので、組の入れかえ ' + prodStr(k, k) + ' = ' + kf + ' 通りで割る: ' + n(named) + ' ÷ ' + kf + ' = ' + tsuu(a2)],
        wrongs: [
          W(named, ch2.expr, '組に名前がないのに、組の入れかえで割っていません。'),
          W(fact(u.n), prodStr(u.n, u.n), u.n + ' 人を 1 列に並べています。'),
          W(Cm(u.n, u.s), u.n + ' 人から ' + u.s + ' 人', '1つ目の組の選び方だけを数えています。')
        ].concat(k === 3 ? [W(named / 2, n(named) + ' ÷ 2', '3 × 2 × 1 で割るところを 2 で割っています。'),
          W(named / 3, n(named) + ' ÷ 3', '3 × 2 × 1 で割るところを 3 で割っています。')] : []),
        pool: [C(2 * a2, '正解の 2 倍'), C(sumBig(ch2.vals), ch2.vals.filter(function (v) { return v > 1; }).map(n).join(' + ') + '(かけるところを足した)')].concat(cGrid(u.n, u.s))
          .concat(a2 % 2 === 0 ? [C(a2 / 2, '正解の半分')] : []).concat(unnamedNear(ch2, k, named, a2)),
        // 倍数の元: 「1人目の相手を選ぶ」解き方の途中の積(2人ずつなら 7、7 × 5 …)
        bases: partnerProducts(u.n, u.s, u.k).concat([u.n - 1, u.n - 3])
      };
    },
    check: function (p) {
      // 1人ずつ部屋(組)を決めていき、人数が合うものを数える。
      // 名前のない組は「まだ使っていない組を使うときは、いちばん番号の小さい組から」と決めて、同じ分け方を1回だけ数える
      var sizes = p.form === 'named' ? p.sizes : Array.apply(null, Array(p.k)).map(function () { return p.s; });
      var tot = sizes.reduce(function (x, y) { return x + y; }, 0), cnt = sizes.map(function () { return 0; }), c = 0;
      (function rec(i, used) {
        if (i === tot) { c++; return; }
        for (var gI = 0; gI < sizes.length; gI++) {
          if (cnt[gI] >= sizes[gI]) continue;
          if (p.form === 'unnamed' && gI > used) break;
          cnt[gI]++; rec(i + 1, Math.max(used, gI + 1)); cnt[gI]--;
        }
      })(0, 0);
      return F(c);
    }
  };

  SPI.addUnit({ id: 'kumiawase', no: 11, name: '組合せ', types: [erabu, danjo, group] });
})(typeof window !== 'undefined' ? window : globalThis);
