/* 単元4 代金と個数。型: つるかめ算 / 過不足算(型の一覧.md の 4-1・4-2)
   答えは個数(kind: 'count')。wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + fm.num(F(v)), point: point }; }
  function isPosInt(v) { return v.isInt() && v.n > 0; }

  /* 4-1 つるかめ算
     安い品物と高い品物を合わせて N 個買い、代金は T 円。どちらか一方の個数を聞く(半分ずつ)。 */
  var PAIRS = [
    ['りんご', 'なし', '個'], ['みかん', 'りんご', '個'], ['えんぴつ', 'ボールペン', '本'],
    ['ノート', 'ファイル', '冊'], ['シール', 'カード', '枚'], ['おにぎり', 'パン', '個']
  ];
  // 答え(聞かれたほうの個数)を先にくじで決める: 5〜14 個(10 個は丸すぎる正解になるので入れない)。
  // 全体の個数を先に決めると 5 個が多くなっていた(2026-12-16。単元1〜9 の見直し)
  var TK_ANS = [5, 6, 7, 8, 9, 11, 12, 13, 14];
  var tsurukame = {
    id: 'tsurukame', name: 'つるかめ算', time: 60, kind: 'count', keepAnswer: true,
    answers: { count: TK_ANS },
    label: function (v, p) { return n(v.n) + p.u; },
    // 選択肢は 1 個以上、全部の個数 − 1 個まで(どちらの品物も1個以上は買っている)
    natural: function (v, p) { return isPosInt(v) && v.n <= p.N - 1; },
    make: function (r) {
      var lo = r.int(5, 12) * 10, hi = lo + r.int(2, 8) * 10;   // 安いほう 50〜120円、高いほうは 20〜80円高い
      var askLow = r.int(0, 1) === 0, a = r.pick(TK_ANS);
      var N = r.int(Math.max(12, a + 5), 20);                   // 全部で 12〜20 個。もう一方も 5 個以上
      var x = askLow ? a : N - a, y = N - x;                    // x 安いほうの個数、y 高いほうの個数
      var T = lo * x + hi * y, d = hi - lo;
      var pr = r.pick(PAIRS), u = pr[2];
      var ask = askLow ? pr[0] : pr[1];
      var text = '1' + u + ' ' + n(lo) + ' 円の' + pr[0] + 'と 1' + u + ' ' + n(hi) + ' 円の' + pr[1] + 'を合わせて ' + N + ' ' + u +
        '買い、代金は ' + n(T) + ' 円だった。' + ask + 'は何' + u + '買ったか。';
      // 解き方は1文字の方程式(聞かれたほうを x とする。2026-12-16 先生の指示)
      var steps, ans, other, gap, wrongs;
      if (askLow) {
        gap = hi * N - T; ans = x; other = y;
        steps = [
          pr[0] + 'を x ' + u + 'とすると ' + lo + 'x + ' + hi + '(' + N + ' − x) = ' + n(T),
          d + 'x = ' + n(gap) + ' より x = ' + ans,
          pr[0] + 'は ' + ans + ' ' + u
        ];
      } else {
        gap = T - lo * N; ans = y; other = x;
        steps = [
          pr[1] + 'を x ' + u + 'とすると ' + lo + '(' + N + ' − x) + ' + hi + 'x = ' + n(T),
          d + 'x = ' + n(gap) + ' より x = ' + ans,
          pr[1] + 'は ' + ans + ' ' + u
        ];
      }
      var priceA = askLow ? hi : lo, priceB = askLow ? lo : hi;   // 全部そちらとした品物の値段 / 聞かれた品物の値段
      wrongs = [
        W(other, N + ' − ' + ans, 'もう一方の品物の個数を答えています。'),
        W(F(gap, priceA), n(gap) + ' ÷ ' + n(priceA), '差を、1' + u + 'の値段の差(' + n(d) + '円)でなく、' + n(priceA) + '円で割っています。'),
        W(F(gap, priceB), n(gap) + ' ÷ ' + n(priceB), '差を、1' + u + 'の値段の差(' + n(d) + '円)でなく、' + n(priceB) + '円で割っています。'),
        W(F(T, hi), n(T) + ' ÷ ' + n(hi), '全部' + pr[1] + 'として、代金を値段で割っています。'),
        W(F(T, lo), n(T) + ' ÷ ' + n(lo), '全部' + pr[0] + 'として、代金を値段で割っています。')
      ];
      return { p: { lo: lo, hi: hi, N: N, T: T, askLow: askLow, u: u }, ans: F(ans), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 安いほうの個数を 1 から順に試す
      for (var a = 1; a < p.N; a++) {
        if (p.lo * a + p.hi * (p.N - a) === p.T) return F(p.askLow ? a : p.N - a);
      }
      return null;
    }
  };

  /* 4-2 過不足算
     人数 m 人に、1人 a 個ずつと b 個ずつ(a < b)配る。基本は「余りと不足」(3回に2回)。
     3回に1回は「余りと余り」か「不足と不足」(段階は同じだが、引き算の向きに気をつける形)。全部の個数を聞く。 */
  var THINGS = [['みかん', '個'], ['あめ', '個'], ['色紙', '枚'], ['えんぴつ', '本'], ['クッキー', '枚']];
  var PEOPLE = ['子ども', '生徒', '参加者'];
  var kabusoku = {
    id: 'kabusoku', name: '過不足算', time: 60, kind: 'count',
    label: function (v, p) { return n(v.n) + p.u; },
    natural: function (v) { return isPosInt(v) && v.n <= 999; },
    make: function (r) {
      var m, a, b, total, form, r1, r2;
      for (;;) {
        m = r.int(5, 12); a = r.int(2, 7); b = a + r.int(1, 3);
        form = r.int(1, 3) <= 2 ? 'ex' : r.pick(['aa', 'ss']);
        if (form === 'ex') {                       // a 個ずつで r1 個余り、b 個ずつで r2 個足りない
          r1 = r.int(1, (b - a) * m - 1); r2 = (b - a) * m - r1; total = a * m + r1;
        } else if (form === 'aa') {                // a 個ずつで r1 個余り、b 個ずつで r2 個余る(r1 > r2)
          r2 = r.int(1, m - 1); r1 = r2 + (b - a) * m; total = b * m + r2;   // 余りは人数より少なく
        } else {                                   // a 個ずつで r1 個足りない、b 個ずつで r2 個足りない(r2 > r1)
          r1 = r.int(1, Math.min(2 * a, a * m - 1)); r2 = r1 + (b - a) * m; total = a * m - r1;
        }
        if (total >= 12 && total <= 150) break;
      }
      var th = r.pick(THINGS), u = th[1], who = r.pick(PEOPLE), d = b - a;
      var s1 = form === 'ss' ? r1 + ' ' + u + '足りない' : r1 + ' ' + u + '余り';
      var s2 = form === 'aa' ? r2 + ' ' + u + '余る' : r2 + ' ' + u + '足りない';
      var text = th[0] + 'を' + who + 'に配る。1人に ' + a + ' ' + u + 'ずつ配ると ' + s1 + '、' + b + ' ' + u + 'ずつ配ると ' + s2 +
        '。' + th[0] + 'は何' + u + 'あるか。';
      // 解き方(人数を x 人とする方程式)
      var L = a + 'x ' + (form === 'ss' ? '− ' : '+ ') + r1, R = b + 'x ' + (form === 'aa' ? '+ ' : '− ') + r2;
      var rhs = form === 'ex' ? r1 + r2 : form === 'aa' ? r1 - r2 : r2 - r1;
      var steps = [
        who + 'を x 人とすると ' + L + ' = ' + R,
        (d === 1 ? 'x = ' + rhs : d + 'x = ' + rhs + ' より x = ' + m),
        th[0] + 'は ' + a + ' × ' + m + ' ' + (form === 'ss' ? '− ' : '+ ') + r1 + ' = ' + total + ' ' + u
      ];
      var wrongs = [
        W(m, '人数 ' + m, '人数を答えています。'),
        W(a * m, a + ' × ' + m, (form === 'ss' ? '足りない' : '余りの') + ' ' + r1 + ' ' + u + 'を' + (form === 'ss' ? '引いて' : '足して') + 'いません。'),
        W(b * m, b + ' × ' + m, (form === 'aa' ? '余りの ' + r2 + ' ' + u + 'を足して' : '足りない ' + r2 + ' ' + u + 'を引いて') + 'いません。')
      ];
      if (form === 'ex') {
        wrongs.push(W(b * m + r2, b + ' × ' + m + ' + ' + r2, '足りない ' + r2 + ' ' + u + 'を足しています。'));
        var m2 = Math.abs(r1 - r2) / d;           // 余りと不足を引いて人数にした
        if (m2 === Math.floor(m2) && m2 > 0) wrongs.push(W(a * m2 + r1, '人数 |' + r1 + ' − ' + r2 + '| ÷ ' + d + ' = ' + m2 + '、' + a + ' × ' + m2 + ' + ' + r1, '余りと不足を引いています(足して、配る数の差で割ります)。'));
      } else {
        var m3 = (r1 + r2) / d;                    // 余りどうし・不足どうしを足して人数にした
        if (m3 === Math.floor(m3)) {
          var t3 = form === 'aa' ? a * m3 + r1 : a * m3 - r1;
          wrongs.push(W(t3, '人数 (' + r1 + ' + ' + r2 + ') ÷ ' + d + ' = ' + m3 + '、' + a + ' × ' + m3 + (form === 'aa' ? ' + ' : ' − ') + r1,
            (form === 'aa' ? '余りどうし' : '足りない数どうし') + 'を足しています(引いて、配る数の差で割ります)。'));
        }
        wrongs.push(W(form === 'aa' ? b * m - r2 : b * m + r2, b + ' × ' + m + (form === 'aa' ? ' − ' : ' + ') + r2,
          (form === 'aa' ? '余りを引いて' : '足りない数を足して') + 'います。'));
      }
      return { p: { m: m, a: a, b: b, r1: r1, r2: r2, form: form, u: u }, ans: F(total), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 人数を 1 人から順に試し、2つの配り方で全部の個数が同じになるところを探す
      for (var x = 1; x <= 100; x++) {
        var t1 = p.form === 'ss' ? p.a * x - p.r1 : p.a * x + p.r1;
        var t2 = p.form === 'aa' ? p.b * x + p.r2 : p.b * x - p.r2;
        if (t1 === t2 && t1 > 0) return F(t1);
      }
      return null;
    }
  };

  SPI.addUnit({ id: 'daikin', no: 4, name: '代金と個数', types: [tsurukame, kabusoku] });
})(typeof window !== 'undefined' ? window : globalThis);
