/* 単元10 順列。型: 並べ方 / 選んで並べる / 隣り合う条件(型の一覧.md の 10-1・10-2・10-3)
   答えは「何通り」(kind: 'way')。答えが30以下は近い数、30より大きいときは問題の数から作れる値から選択肢を作る
   (CLAUDE.md の「何通り」の選択肢。2026-12-16 先生の承認)。答えの値を先にくじで決め、どの値も同じくらい出るようにする。
   wrongs・pool の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function P(a, r) { var x = 1; for (var i = 0; i < r; i++) x *= a - i; return x; }
  function fact(a) { return P(a, a); }
  function prodStr(a, r) { var s = []; for (var i = 0; i < r; i++) s.push(a - i); return s.join(' × '); }   // 5 × 4 × 3
  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + n(v), point: point }; }
  function C(v, expr) { return { v: F(v), calc: expr + ' = ' + n(v) }; }
  function label(v) { return n(v.n) + '通り'; }
  function natural(v) { return v.isInt() && v.n > 0 && v.n <= 99999; }
  function tsuu(v) { return '<span class="nw">' + n(v) + '(通り)</span>'; }   // 行の境目で分けない
  // 答えの値ごとに、数の組をまとめる(答えを先にくじで決めるため)
  function byAnswer(list) {
    var m = {};
    list.forEach(function (o) { (m[o.a] = m[o.a] || []).push(o); });
    return { values: Object.keys(m).map(Number), map: m };
  }
  function pickByAnswer(r, t) { return r.pick(t.map[r.pick(t.values)]); }

  /* ---- 1つずつ数える(check 用。make とは別の方法) ---- */
  // 0〜n−1 の n 個から r 個を並べる並べ方のうち、ok(並び) を満たすものを数える
  function count(nn, rr, ok) {
    var used = [], seq = [], c = 0;
    (function rec() {
      if (seq.length === rr) { if (ok(seq)) c++; return; }
      for (var i = 0; i < nn; i++) if (!used[i]) { used[i] = true; seq.push(i); rec(); seq.pop(); used[i] = false; }
    })();
    return c;
  }
  function always() { return true; }

  /* 10-1 並べ方。n 人(4〜7)を1列に並べる(出し方は1つ。並べるものの言い方だけ変える) */
  var THINGS = [
    function (k) { return k + ' 人が横 1 列に並ぶ。並び方は何通りあるか。'; },
    function (k) { return '異なる ' + k + ' 冊の本を、本棚に 1 列に並べる。並べ方は何通りあるか。'; },
    function (k) { return 'ABCDEFG'.slice(0, k).split('').join(', ') + ' の ' + k + ' 枚のカードを 1 列に並べる。並べ方は何通りあるか。'; }
  ];
  var narabe = {
    id: 'narabe', name: '並べ方', time: 45, kind: 'way', label: label, natural: natural,
    answers: { way: [24, 120, 720, 5040] },   // 出るはずの答え(テストで、一度も出ない値がないか確かめる)
    make: function (r) {
      var k = r.int(4, 7), a = fact(k);
      return {
        p: { n: k }, ans: F(a), text: r.pick(THINGS)(k),
        steps: ['1番目は ' + k + ' 通り、2番目は残りの ' + (k - 1) + ' 通り、…と 1 つずつ減っていく', prodStr(k, k) + ' = ' + tsuu(a)],
        wrongs: [
          W(fact(k - 1), prodStr(k - 1, k - 1), '1 人分少なく計算しています。'),
          W(P(k, 3), prodStr(k, 3), '3 人目までで止めています。'),
          W(P(k, 2), prodStr(k, 2), '2 人目までで止めています。'),
          W(k * k, k + ' × ' + k, '同じ数を2回かけています。'),
          W(k * (k + 1) / 2, '1 + 2 + … + ' + k, 'かけずに足しています。')
        ],
        pool: [C(2 * fact(k - 1), '2 × ' + prodStr(k - 1, k - 1)), C(P(k, 4), prodStr(k, 4)), C(Math.pow(k, 3), k + ' × ' + k + ' × ' + k),
          C(Math.pow(k, 4), k + ' を 4 回かける'), C(fact(k) - fact(k - 1), n(fact(k)) + ' − ' + n(fact(k - 1))), C(2 * a, '正解の 2 倍'), C(a / 2, '正解の半分'),
          C(Math.pow(k - 1, 3), (k - 1) + ' × ' + (k - 1) + ' × ' + (k - 1)), C(Math.pow(k - 1, 4), (k - 1) + ' を 4 回かける')],
        bases: [fact(k - 1), fact(k - 2), fact(k - 3)]
      };
    },
    check: function (p) { return F(count(p.n, p.n, always)); }
  };

  /* 10-2 選んで並べる。基本(3回に2回): n 人(5〜9)から r 人(2〜4)を選んで役に。
     段階の多い形(3回に1回): 0 を含む m 枚(4〜9)のカードから r 枚(2〜4)で r けたの整数 */
  var ROLES = ['委員長', '副委員長', '書記', '会計'];
  var YAKU = [], CARD = [];
  for (var n0 = 5; n0 <= 9; n0++) for (var r0 = 2; r0 <= 4; r0++) YAKU.push({ n: n0, r: r0, a: P(n0, r0) });
  for (var m0 = 4; m0 <= 9; m0++) for (var r1 = 2; r1 <= Math.min(4, m0 - 1); r1++) CARD.push({ m: m0, r: r1, a: (m0 - 1) * P(m0 - 1, r1 - 1) });
  var YAKU_T = byAnswer(YAKU), CARD_T = byAnswer(CARD);
  var PLACES = ['千', '百', '十', '一'];
  function digits(m) {
    return m <= 6 ? Array.apply(null, Array(m)).map(function (_, i) { return i; }).join(', ') : '0, 1, 2, …, ' + (m - 1);
  }
  var junretsuR = {
    id: 'junretsu-r', name: '選んで並べる', time: 45, kind: 'way', label: label, natural: natural,
    answers: { yaku: YAKU_T.values, card: CARD_T.values },
    make: function (r) {
      if (r.int(1, 3) <= 2) {
        var o = pickByAnswer(r, YAKU_T), k = o.n, q = o.r, a = o.a, roles = ROLES.slice(0, q);
        return {
          form: 'yaku', p: { form: 'yaku', n: k, r: q }, ans: F(a),
          text: k + ' 人の中から、' + roles.join('・') + 'を 1 人ずつ選ぶ(1 人が 2 つの役を兼ねることはない)。選び方は何通りあるか。',
          steps: [roles.map(function (x, i) { return x + 'は' + (i ? '残りの ' : ' ') + (k - i) + ' 通り'; }).join('、'),
            prodStr(k, q) + ' = ' + tsuu(a)],
          wrongs: [
            W(P(k, q) / fact(q), prodStr(k, q) + ' ÷ (' + prodStr(q, q) + ')', '役がちがうのに、選ぶ順番を区別していません(組合せ)。'),
            W(Math.pow(k, q), k + ' を ' + q + ' 回かける', '同じ人を何回も選べるとしています。'),
            W(k * q, k + ' × ' + q, '人数と役の数をかけています。'),
            W(P(k, q - 1), prodStr(k, q - 1), '1 人少なく選んでいます。'),
            W(P(k, q + 1), prodStr(k, q + 1), '1 人多く選んでいます。')
          ],
          pool: [C(P(k - 1, q), prodStr(k - 1, q)), C(P(k + 1, q), prodStr(k + 1, q)), C(Math.pow(k - 1, q), (k - 1) + ' を ' + q + ' 回かける'),
            C(2 * a, '正解の 2 倍'), C(a / 2, '正解の半分')],
          bases: [P(k, q - 1), P(k - 1, q - 1), P(k - 2, q - 2), k]
        };
      }
      var c = pickByAnswer(r, CARD_T), m = c.m, q2 = c.r, a2 = c.a, pl = PLACES.slice(4 - q2);
      var ways = pl.map(function (x, i) { return i === 0 ? m - 1 : m - i; });
      return {
        form: 'card', p: { form: 'card', m: m, r: q2 }, ans: F(a2),
        text: digits(m) + ' の ' + m + ' 枚のカードから ' + q2 + ' 枚を選んで並べ、' + q2 + ' けたの整数を作る。できる整数は何通りあるか。',
        steps: [pl.map(function (x, i) { return x + 'の位は' + (i === 0 ? ' 0 以外の ' : '残りの ') + ways[i] + ' 通り'; }).join('、'),
          ways.join(' × ') + ' = ' + tsuu(a2)],
        wrongs: [
          W(P(m, q2), prodStr(m, q2), '0 が先頭(いちばん上の位)に来るものも数えています。'),
          W(P(m - 1, q2), prodStr(m - 1, q2), '0 のカードを使っていません。'),
          W(Math.pow(m, q2), m + ' を ' + q2 + ' 回かける', '同じカードを何回も使えるとしています。'),
          W(P(m - 1, q2 - 1), prodStr(m - 1, q2 - 1), '0 が先頭になる並べ方の数(引く数)を答えています。')
        ],
        pool: [C(Math.pow(m - 1, q2), (m - 1) + ' を ' + q2 + ' 回かける'),
          C(P(m, q2) - P(m - 1, q2), n(P(m, q2)) + ' − ' + n(P(m - 1, q2)) + '(0 を使う並べ方。0 の位置は問わない)'),
          C(2 * a2, '正解の 2 倍'),
          C(Math.pow(m - 2, q2), (m - 2) + ' を ' + q2 + ' 回かける'), C(Math.pow(m - 1, q2 - 1), (m - 1) + ' を ' + (q2 - 1) + ' 回かける'),
          C(a2 - P(m - 1, q2 - 1), n(a2) + ' − ' + n(P(m - 1, q2 - 1)) + '(0 が先頭の数をもう一度引いた)')]
          .concat(a2 % 2 === 0 ? [C(a2 / 2, '正解の半分')] : []),   // 半分は整数のときだけ
        bases: [P(m - 1, q2 - 1), P(m - 2, q2 - 2), m - 1]
      };
    },
    check: function (p) {
      if (p.form === 'yaku') return F(count(p.n, p.r, always));
      return F(count(p.m, p.r, function (s) { return s[0] !== 0; }));   // カード 0 が先頭でない並べ方を数える
    }
  };

  /* 10-3 隣り合う条件。基本(3回に2回): A と B が隣り合う(4〜7人)。
     段階の多い形(3回に1回): 隣り合わない(4〜7人)と、両端に並ぶ(5〜7人)を半分ずつ */
  var tonari = {
    id: 'tonari', name: '隣り合う条件', time: 45, kind: 'way', label: label, natural: natural,
    answers: { tonari: [12, 48, 240, 1440], hanare: [12, 72, 480, 3600], ryoutan: [12, 48, 240] },
    make: function (r) {
      var d = r.int(1, 6), form = d <= 4 ? 'tonari' : d === 5 ? 'hanare' : 'ryoutan';
      var k = form === 'ryoutan' ? r.int(5, 7) : r.int(4, 7), all = fact(k), g = fact(k - 1), e = fact(k - 2), a;
      var head = 'A, B を含む ' + k + ' 人が横 1 列に並ぶ。';
      if (form === 'tonari') {
        a = 2 * g;
        return {
          form: form, p: { form: form, n: k }, ans: F(a),
          text: head + 'A と B が隣り合う並び方は何通りあるか。',
          steps: ['A と B をまとめて 1 人とみると、' + (k - 1) + ' 人の並び方は ' + prodStr(k - 1, k - 1) + ' = ' + tsuu(g),
            'まとまりの中の A と B の並び方(AB と BA)は 2 通り', n(g) + ' × 2 = ' + tsuu(a)],
          wrongs: [
            W(g, prodStr(k - 1, k - 1), 'まとまりの中の並び方(× 2)を忘れています。'),
            W(all - a, n(all) + ' − ' + n(a), '隣り合わない並び方を答えています。'),
            W(all, prodStr(k, k), '条件を考えていません。'),
            W(2 * e, prodStr(k - 2, k - 2) + ' × 2', 'まとまりを並べる数に入れていません。')
          ],
          pool: [C(all - g, n(all) + ' − ' + n(g)), C(3 * g, '3 × ' + n(g)), C(2 * a, '正解の 2 倍')],
          bases: [g, e, fact(k - 3)]
        };
      }
      if (form === 'hanare') {
        a = all - 2 * g;
        return {
          form: form, p: { form: form, n: k }, ans: F(a),
          text: head + 'A と B が隣り合わない並び方は何通りあるか。',
          steps: ['全体の並び方は ' + prodStr(k, k) + ' = ' + tsuu(all),
            'A と B が隣り合うのは、まとめて 1 人とみて ' + n(g) + ' × 2 = ' + tsuu(2 * g),
            '隣り合わないのは ' + n(all) + ' − ' + n(2 * g) + ' = ' + tsuu(a)],
          wrongs: [
            W(2 * g, n(g) + ' × 2', '隣り合う並び方を答えています。'),
            W(all - g, n(all) + ' − ' + n(g), '隣り合う並び方の × 2 を忘れて引いています。'),
            W(all, prodStr(k, k), '条件を考えていません。'),
            W(g, prodStr(k - 1, k - 1), '全体の並び方を 1 人少なく計算しています。')
          ],
          pool: [C(3 * g, '3 × ' + n(g)), C(all - 2 * e, n(all) + ' − ' + n(2 * e) + '(両端に並ぶ数を引いた)'), C(2 * a, '正解の 2 倍'), C(a / 2, '正解の半分'),
            C(e * P(k - 2, 2), n(e) + ' × ' + prodStr(k - 2, 2) + '(ほかの人の間に入れる考え方で、両端のすき間を数えなかった)'),
            C(all - 2 * g - 2 * e, n(all) + ' − ' + n(2 * g) + ' − ' + n(2 * e) + '(両端に並ぶ数も引いた)')],
          bases: [g, e, fact(k - 3)]
        };
      }
      a = 2 * e;
      return {
        form: form, p: { form: form, n: k }, ans: F(a),
        text: head + 'A と B が両端に並ぶ並び方は何通りあるか。',
        steps: ['両端の A と B の並び方(A が左・B が右と、その逆)は 2 通り',
          '間の ' + (k - 2) + ' 人の並び方は ' + prodStr(k - 2, k - 2) + ' = ' + tsuu(e), '2 × ' + n(e) + ' = ' + tsuu(a)],
        wrongs: [
          W(e, prodStr(k - 2, k - 2), '両端の A と B の入れかえ(× 2)を忘れています。'),
          W(all, prodStr(k, k), '条件を考えていません。'),
          W(2 * g, n(g) + ' × 2', '隣り合う並び方と取りちがえています。'),
          W(g, prodStr(k - 1, k - 1), '1 人だけ端に決めています。')
        ],
        pool: [C(3 * e, '3 × ' + n(e)), C(2 * a, '正解の 2 倍')],
        bases: [e, fact(k - 3), fact(k - 4)]
      };
    },
    check: function (p) {
      var k = p.n;   // 0 が A、1 が B。並び方を1つずつ数える
      return F(count(k, k, function (s) {
        var ia = s.indexOf(0), ib = s.indexOf(1), adj = Math.abs(ia - ib) === 1;
        if (p.form === 'tonari') return adj;
        if (p.form === 'hanare') return !adj;
        return (ia === 0 && ib === k - 1) || (ib === 0 && ia === k - 1);
      }));
    }
  };

  SPI.addUnit({ id: 'junretsu', no: 10, name: '順列', types: [narabe, junretsuR, tonari] });
})(typeof window !== 'undefined' ? window : globalThis);
