/* 単元6 旅人算。型: 出会う / 追いつく / 池のまわり(型の一覧.md の 6-1・6-2・6-3)
   答えは時間(分。kind: 'min')か、道のり(m。kind: 'qty')。解き方は1文字の方程式(2026-12-16 先生の指示)。
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + fm.num(F(v)), point: point }; }
  function isPosInt(v) { return v.isInt() && v.n > 0; }
  function natural(v, p) { return isPosInt(v) && v.n <= (p.ask === 'dist' ? 99999 : 600); }
  function label(v, p) { return p.ask === 'dist' ? n(v.n) + ' m' : fm.dur(v.n) + '後'; }
  // 歩く速さ 分速 60〜90 m(10 m 単位。割り算を1けた小さくして計算できるように。分速 40 m は遅すぎるため。2026-12-16 先生の指示)
  function walk(r) { return 10 * r.int(6, 9); }
  // 「(a + b)x = L より x = t」の行
  // 時間の答えで「丸すぎる正解」(40分未満の5の倍数)は作り直しになるので、はじめから選ばない。
  // (作り直しのせいで、道のりを聞く形が3分の1より多くなるのをふせぐ)
  function okTime(t) { return !(t % 5 === 0 && t < 40); }
  function solveLine(coef, rhs, x) { return coef + 'x = ' + n(rhs) + ' より x = ' + x; }

  /* 6-1 出会う。基本は「何分後に出会うか」(3回に2回)、3回に1回は「出会う地点は A の出発地点から何 m か」 */
  var deau = {
    id: 'deau', name: '出会う', time: 60, kind: 'min', label: label, natural: natural,
    make: function (r) {
      var a, b;
      do { a = walk(r); b = walk(r); } while (a === b);
      var ask = r.int(1, 3) === 3 ? 'dist' : 'time', t;
      do { t = r.int(6, 45); } while (ask === 'time' && !okTime(t));
      var L = (a + b) * t;
      var text = n(L) + ' m 離れた地点にいる A と B が、向かい合って同時に歩き始めた。A は分速 ' + a + ' m、B は分速 ' + b + ' m で歩く。' +
        (ask === 'time' ? '2人が出会うのは何分後か。' : '2人が出会う地点は、A の出発地点から何 m か。');
      var steps = ['x 分後に出会うとすると ' + a + 'x + ' + b + 'x = ' + n(L), solveLine(a + b, L, t)];
      var ans, wrongs;
      if (ask === 'time') {
        steps.push('出会うのは ' + t + '分後');
        ans = t;
        wrongs = [
          W(F(L, Math.abs(a - b)), n(L) + ' ÷ ' + Math.abs(a - b), '速さの差で割っています(向かい合うときは和)。'),
          W(F(L, b), n(L) + ' ÷ ' + b, 'B だけが歩いたとしています。'),
          W(F(L, a), n(L) + ' ÷ ' + a, 'A だけが歩いたとしています。'),
          W(F(L, 2 * (a + b)), n(L) + ' ÷ 2 ÷ ' + (a + b), '道のりを半分にしています。'),
          W(F(2 * L, a + b), n(L) + ' ÷ ' + fm.num(F(a + b, 2)), '2人の速さを平均しています。')
        ];
      } else {
        steps.push('A が歩いた道のりは ' + a + ' × ' + t + ' = ' + n(a * t) + ' m');
        ans = a * t;
        wrongs = [
          W(b * t, b + ' × ' + t, 'B が歩いた道のりを答えています。'),
          W(F(L, 2), n(L) + ' ÷ 2', 'まん中で出会うとしています(速さがちがうので、まん中ではありません)。')
        ];
      }
      return { p: { ask: ask, a: a, b: b, L: L }, ans: F(ans), kind: ask === 'dist' ? 'qty' : 'min', text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 1分ずつ2人を動かして、出会うところを探す
      var pa = 0, pb = p.L;
      for (var m = 1; m <= 600; m++) {
        pa += p.a; pb -= p.b;
        if (pa === pb) return F(p.ask === 'time' ? m : pa);
        if (pa > pb) return null;
      }
      return null;
    }
  };

  /* 6-2 追いつく。弟が先に出発し、k 分後に兄が同じ道を追いかける。
     基本は「兄が出発してから何分後に追いつくか」(3回に2回)、3回に1回は「追いつくのは家から何 m の地点か」 */
  // 数の組の一覧: 弟 分速 60〜80 m、兄は 10 m 以上速く分速 90 m まで、兄が出発してから t = 5〜40 分、
  // 弟が先に歩いた時間 k は 3〜20 分の整数。答え(時間 t・道のり b × t)を先にくじで決める。
  // 組を先に選ぶと、24分・2,160 m が多くなっていた(2026-12-16。単元1〜9 の見直し)
  var OI = [];
  for (var oa = 60; oa <= 80; oa += 10) for (var ob = oa + 10; ob <= 90; ob += 10) for (var ot = 5; ot <= 40; ot++) {
    var ok = ot * (ob - oa) / oa;
    if (ok === Math.floor(ok) && ok >= 3 && ok <= 20) OI.push({ a: oa, b: ob, t: ot, k: ok });
  }
  var OI_T = {
    time: SPI.answerTable(OI.filter(function (o) { return okTime(o.t); }), function (o) { return o.t; }, 'min'),
    dist: SPI.answerTable(OI, function (o) { return o.b * o.t; }, 'qty')
  };
  var oitsuku = {
    id: 'oitsuku', name: '追いつく', time: 60, kind: 'min', label: label, natural: natural, keepAnswer: true,
    answers: { time: OI_T.time.values, dist: OI_T.dist.values },
    make: function (r) {
      var ask = r.int(1, 3) === 3 ? 'dist' : 'time', o = SPI.pickByAnswer(r, OI_T[ask]);
      var a = o.a, b = o.b, t = o.t, k = o.k;
      var gap = a * k;
      var text = '弟が家を出て、分速 ' + a + ' m で歩き始めた。その ' + k + ' 分後に、兄が分速 ' + b + ' m で同じ道を追いかけた。' +
        (ask === 'time' ? '兄が弟に追いつくのは、兄が出発してから何分後か。' : '兄が弟に追いつくのは、家から何 m の地点か。');
      var steps = ['兄が出発して x 分後に追いつくとすると ' + b + 'x = ' + a + '(x + ' + k + ')', solveLine(b - a, gap, t)];
      var ans, wrongs;
      if (ask === 'time') {
        steps.push('追いつくのは兄が出発してから ' + t + '分後');
        ans = t;
        wrongs = [
          W(t + k, t + ' + ' + k, '弟が出発してからの時間を答えています。'),
          W(F(gap, a + b), n(gap) + ' ÷ (' + b + ' + ' + a + ')', '速さの和で割っています(追いかけるときは差)。'),
          W(F(gap, a), n(gap) + ' ÷ ' + a, '弟の速さで割っています。'),
          W(F(gap, b), n(gap) + ' ÷ ' + b, '兄の速さで割っています。'),
          W(F(b * k, b - a), b + ' × ' + k + ' ÷ ' + (b - a), '先に進んだ道のりを、兄の速さで計算しています。')
        ];
      } else {
        steps.push('家から ' + b + ' × ' + t + ' = ' + n(b * t) + ' m');
        ans = b * t;
        wrongs = [
          W(a * t, a + ' × ' + t, '弟の速さで、兄が歩いた時間だけ計算しています。'),
          W(b * (t + k), b + ' × (' + t + ' + ' + k + ')', '兄が弟と同じ時間だけ歩いたとしています。'),
          W(gap, a + ' × ' + k, '弟が先に進んだ道のりを答えています。')
        ];
      }
      return { form: ask, p: { ask: ask, a: a, b: b, k: k }, ans: F(ans), kind: ask === 'dist' ? 'qty' : 'min', text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 兄が出発したときから1分ずつ動かす
      var young = p.a * p.k, old = 0;
      for (var m = 1; m <= 600; m++) {
        young += p.a; old += p.b;
        if (old === young) return F(p.ask === 'time' ? m : old);
        if (old > young) return null;
      }
      return null;
    }
  };

  /* 6-3 池のまわり。反対向き(速さの和)と同じ向き(速さの差。はじめて追いつく)を半分ずつ */
  var ike = {
    id: 'ike', name: '池のまわり', time: 60, kind: 'min', label: label, natural: natural,
    make: function (r) {
      var same = r.int(0, 1) === 1, a, b, t, P;
      for (;;) {
        a = walk(r); b = walk(r);
        if (a <= b) continue;                   // A のほうが速い
        t = r.int(6, 50); P = (same ? a - b : a + b) * t;
        if (!okTime(t)) continue;
        if (P >= 600 && P <= 3000) break;       // 1周 600〜3,000 m
      }
      var text = '1周 ' + n(P) + ' m の池のまわりを、A と B が同じ地点から同時に' + (same ? '同じ' : '反対') + '向きに歩き始めた。A は分速 ' + a + ' m、B は分速 ' + b + ' m。' +
        (same ? 'A が B にはじめて追いつくのは何分後か。' : '2人がはじめて出会うのは何分後か。');
      var steps = same
        ? ['x 分後に追いつくとすると、A は B より1周(' + n(P) + ' m)多く歩くので ' + a + 'x − ' + b + 'x = ' + n(P), solveLine(a - b, P, t)]
        : ['x 分後に出会うとすると、2人で合わせて1周(' + n(P) + ' m)歩くので ' + a + 'x + ' + b + 'x = ' + n(P), solveLine(a + b, P, t)];
      steps.push((same ? '追いつく' : '出会う') + 'のは ' + t + '分後');
      var wrongs = [
        W(F(P, same ? a + b : a - b), n(P) + ' ÷ ' + (same ? a + b : a - b), same ? '反対向きのとき(和)で計算しています。' : '同じ向きのとき(差)で計算しています。'),
        W(F(2 * P, a + b), n(P) + ' ÷ ' + fm.num(F(a + b, 2)), '2人の速さを平均しています。'),
        W(F(P, 2 * (same ? a - b : a + b)), n(P) + ' ÷ 2 ÷ ' + (same ? a - b : a + b), '半周で' + (same ? '追いつく' : '出会う') + 'としています。'),
        W(F(P, b), n(P) + ' ÷ ' + b, 'B が1周する時間を答えています。'),
        W(F(P, a), n(P) + ' ÷ ' + a, 'A が1周する時間を答えています。')
      ];
      return { p: { same: same, a: a, b: b, P: P }, ans: F(t), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 1分ずつ動かし、2人の歩いた道のりの和(反対向き)か差(同じ向き)が1周になるところを探す
      var da = 0, db = 0;
      for (var m = 1; m <= 600; m++) {
        da += p.a; db += p.b;
        var x = p.same ? da - db : da + db;
        if (x === p.P) return F(m);
        if (x > p.P) return null;
      }
      return null;
    }
  };

  SPI.addUnit({ id: 'tabibito', no: 6, name: '旅人算', types: [deau, oitsuku, ike] });
})(typeof window !== 'undefined' ? window : globalThis);
