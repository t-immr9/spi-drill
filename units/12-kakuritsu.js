/* 単元12 確率(2026-12-16 先生の承認)
   型: 12-1 さいころ2個 / 12-2 くじ(同時に 2 本)/ 12-3 少なくとも1回。答えを先にくじで決めてから、それに合う問題を選ぶ。
   選択肢が作れないときは、同じ問題のまま正解の位置を引き直す(keepAnswer。小さい答え・1 に近い答えが減らないように)。
   答えは分数(kind: 'frac')。選択肢は単元3と同じ「分数の答えの選択肢」の決まり。分母は 216 まで(さいころ3個まで)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, fr = fm.frac;
  var MAX_DEN_KAKURITSU = 216;
  function natural(v) { return v.n > 0 && v.n < v.d && v.d <= MAX_DEN_KAKURITSU; }
  function label(v) { return fr(v); }
  function W(v, expr, point) { return { v: v, calc: expr === fr(v) ? expr : expr + ' = ' + fr(v), point: point }; }
  function pow(v, t) { var x = F(1); for (var i = 0; i < t; i++) x = x.mul(v); return x; }
  function frs(a, b) { return fr(F(a, b)); }
  // 「36 通り」の数と「通り」が行の境目で分かれないようにする(単元10・11 と同じ)
  function tsuu(v) { return '<span class="nw">' + v + ' 通り</span>'; }
  // 1 になる確率は 4/4 の形で書く(「1/5 × 1」より何を計算したか分かりやすい)
  function frk(a, b) { return a % b === 0 ? fm.fracOf(a, b) : frs(a, b); }
  // 約分の途中も書く: 4/36 = 1/9
  function red(a, b) { var v = F(a, b); return v.d === b ? fr(v) : fm.fracOf(a, b) + ' = ' + fr(v); }
  function byAnswer(list) {
    var m = {};
    list.forEach(function (o) { var k = o.a.toString(); (m[k] = m[k] || []).push(o); });
    return { values: Object.keys(m), map: m };
  }
  function pickByAnswer(r, t) { return r.pick(t.map[r.pick(t.values)]); }

  /* ---- 12-1 さいころ2個 ---- */
  var EVENTS = { wa: [], sa: [], seki: [], bai: [] };
  for (var k = 3; k <= 11; k++) EVENTS.wa.push({ form: 'wa', k: k, test: (function (k) { return function (x, y) { return x + y === k; }; })(k) });
  for (var d = 1; d <= 5; d++) EVENTS.sa.push({ form: 'sa', k: d, test: (function (d) { return function (x, y) { return Math.abs(x - y) === d; }; })(d) });
  [2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 24, 30].forEach(function (k) { EVENTS.seki.push({ form: 'seki', k: k, test: function (x, y) { return x * y === k; } }); });
  [3, 4, 5].forEach(function (m) { EVENTS.bai.push({ form: 'bai', k: m, test: function (x, y) { return (x + y) % m === 0; } }); });
  function pairs(test) { var o = []; for (var x = 1; x <= 6; x++) for (var y = 1; y <= 6; y++) if (test(x, y)) o.push([x, y]); return o; }
  Object.keys(EVENTS).forEach(function (f) { EVENTS[f].forEach(function (e) { e.pairs = pairs(e.test); e.a = F(e.pairs.length, 36); }); });
  var DICE_T = {}; Object.keys(EVENTS).forEach(function (f) { DICE_T[f] = byAnswer(EVENTS[f]); });
  function what(e) {
    return e.form === 'wa' ? '出た目の和が ' + e.k + ' になる'
      : e.form === 'sa' ? '出た目の差(大きいほうから小さいほうを引いた数)が ' + e.k + ' になる'
      : e.form === 'seki' ? '出た目の積が ' + e.k + ' になる' : '出た目の和が ' + e.k + ' の倍数になる';
  }
  var dice2 = {
    id: 'dice2', name: 'さいころ2個', time: 60, kind: 'frac', keepAnswer: true, label: label, natural: natural,
    answers: { wa: DICE_T.wa.values, sa: DICE_T.sa.values, seki: DICE_T.seki.values, bai: DICE_T.bai.values },
    make: function (r) {
      var f = r.int(1, 3) <= 2 ? 'wa' : r.pick(['sa', 'seki', 'bai']), e = pickByAnswer(r, DICE_T[f]);
      var c = e.pairs.length, u = e.pairs.filter(function (p) { return p[0] <= p[1]; }).length;
      var list = e.pairs.map(function (p) { return '(' + p[0] + ', ' + p[1] + ')'; });
      var wr = [
        W(F(u, 36), u + ' ÷ 36', '大小を区別せず、(1, 2) と (2, 1) を 1 通りにしています。'),
        W(F(u, 21), u + ' ÷ 21', '大小を区別しない目の組 21 通りで割っています。'),
        W(F(c, 12), c + ' ÷ 12', '6 × 6 = 36 でなく 6 + 6 = 12 で割っています。')
      ];
      if (f === 'wa') wr.push(W(F(1, 11), '1 ÷ 11', '和は 2〜12 の 11 通りですが、出やすさは同じではありません。'));
      if (f === 'sa') wr.push(W(F(1, 6), '1 ÷ 6', '差は 0〜5 の 6 通りですが、出やすさは同じではありません。'));
      if (f === 'bai') { var nb = 0; for (var s = 2; s <= 12; s++) if (s % e.k === 0) nb++; wr.push(W(F(nb, 11), nb + ' ÷ 11', '和 2〜12 の 11 通りのうちの倍数の数で割っています(出やすさは同じではありません)。')); }
      return {
        form: f, p: { form: f, k: e.k }, ans: e.a,
        text: '大小 2 個のさいころを同時に投げる。' + what(e) + '確率を求めよ。',
        steps: ['(大, 小) の目の出方は全部で 6 × 6 = ' + tsuu(36),
          (c <= 6 ? list.join('') + ' の ' + tsuu(c) : what(e) + 'のは ' + tsuu(c)),
          '確率は ' + red(c, 36)],
        wrongs: wr
      };
    },
    denoms: function () { return [36, 18, 12, 9, 6, 4, 3, 2, 21, 7, 11, 72, 42]; },
    check: function (p) {
      var e = EVENTS[p.form].filter(function (x) { return x.k === p.k; })[0], c = 0;
      for (var x = 1; x <= 6; x++) for (var y = 1; y <= 6; y++) if (e.test(x, y)) c++;
      return F(c, 36);
    }
  };

  /* ---- 12-2 くじ(同時に 2 本引く)---- */
  var KUJI = { both: [], one: [] };
  for (var N = 5; N <= 10; N++) for (var A = 1; A <= N - 2; A++) {
    if (A >= 2) KUJI.both.push({ N: N, A: A, a: F(A * (A - 1), N * (N - 1)) });
    KUJI.one.push({ N: N, A: A, a: F(2 * A * (N - A), N * (N - 1)) });   // 1本だけは、あたり 1 本のくじも出す
  }
  var KUJI_T = { both: byAnswer(KUJI.both), one: byAnswer(KUJI.one) };
  var kuji = {
    id: 'kuji', name: 'くじ', time: 60, kind: 'frac', keepAnswer: true, label: label, natural: natural,
    answers: { both: KUJI_T.both.values, one: KUJI_T.one.values },
    make: function (r) {
      var f = r.int(1, 3) <= 2 ? 'both' : 'one', o = pickByAnswer(r, KUJI_T[f]), N = o.N, A = o.A, B = N - A;
      var head = N + ' 本中あたりが ' + A + ' 本のくじがある。このくじを同時に 2 本引くとき、';
      if (f === 'both') {
        return {
          form: f, p: { form: f, N: N, A: A }, ans: o.a,
          text: head + '2 本ともあたる確率を求めよ。',
          steps: ['1 本ずつ続けて引くと考える。1 本目があたる確率は ' + frs(A, N),
            '2 本目もあたる確率は、残り ' + (N - 1) + ' 本中あたり ' + (A - 1) + ' 本なので ' + frs(A - 1, N - 1),
            frs(A, N) + ' × ' + frs(A - 1, N - 1) + ' = ' + fr(o.a)],
          wrongs: [
            W(F(A * A, N * N), frs(A, N) + ' × ' + frs(A, N), '引いたくじを戻しているとしています。'),
            W(F(A * (A - 1), N * N), frs(A, N) + ' × ' + frs(A - 1, N), '2 本目の分母を ' + (N - 1) + ' にしていません。'),
            W(o.a.mul(F(2)), fr(o.a) + ' × 2', '順番の入れかえで 2 倍しています。'),
            W(F(A, N), frs(A, N), '1 本目だけを考えています。'),
            W(F(2 * A, N), frs(A, N) + ' × 2', '2 本引くから 2 倍しています。'),
            W(o.a.div(F(2)), fr(o.a) + ' ÷ 2', '同時に引くから、さらに 2 で割っています。')
          ]
        };
      }
      return {
        form: f, p: { form: f, N: N, A: A }, ans: o.a,
        text: head + '1 本だけあたる確率を求めよ。',
        steps: ['1 本目あたり・2 本目はずれ: ' + frs(A, N) + ' × ' + frk(B, N - 1) + ' = ' + frs(A * B, N * (N - 1)),
          '1 本目はずれ・2 本目あたり: ' + frs(B, N) + ' × ' + frs(A, N - 1) + ' = ' + frs(A * B, N * (N - 1)),
          '合わせて ' + frs(A * B, N * (N - 1)) + ' + ' + frs(A * B, N * (N - 1)) + ' = ' + fr(o.a)],
        wrongs: [
          W(F(A * B, N * (N - 1)), frs(A, N) + ' × ' + frk(B, N - 1), '1 本目あたり・2 本目はずれ の順だけを数えています。'),
          W(F(2 * A * B, N * N), '(' + frs(A, N) + ' × ' + frs(B, N) + ') × 2', '引いたくじを戻しているとしています。'),
          W(F(A * B, N * N), frs(A, N) + ' × ' + frs(B, N), '戻しているとして、さらに順番の入れかえも忘れています。'),
          W(F(1).sub(F(A * (A - 1), N * (N - 1))), '1 − ' + frs(A * (A - 1), N * (N - 1)), '「2 本ともあたる」以外を全部数えています(2 本ともはずれも入る)。'),
          W(F(A, N), frs(A, N), '1 本目だけを考えています。')
        ]
      };
    },
    denoms: function (p) { var N = p.N; return [N, N - 1, N * (N - 1), N * N, N * (N - 1) / 2]; },
    check: function (p) {   // 番号つきのくじを、順番に 2 本引く引き方を1つずつ数える(0〜A−1 があたり)
      var ok = 0, all = 0;
      for (var i = 0; i < p.N; i++) for (var j = 0; j < p.N; j++) {
        if (i === j) continue; all++;
        var h = (i < p.A ? 1 : 0) + (j < p.A ? 1 : 0);
        if (p.form === 'both' ? h === 2 : h === 1) ok++;
      }
      return F(ok, all);
    }
  };

  /* ---- 12-3 少なくとも1回 ---- */
  var DICE_EV = [{ w: '6 の目', f: [6] }, { w: '1 の目', f: [1] }, { w: '3 の倍数の目', f: [3, 6] }, { w: '5 以上の目', f: [5, 6] }, { w: '偶数の目', f: [2, 4, 6] }];
  var SK = { dice: [], coin: [], kuji: [] };
  DICE_EV.forEach(function (e) { [2, 3].forEach(function (t) { SK.dice.push({ e: e, t: t, a: F(1).sub(pow(F(6 - e.f.length, 6), t)) }); }); });
  [2, 3, 4].forEach(function (t) { SK.coin.push({ t: t, a: F(1).sub(pow(F(1, 2), t)) }); });
  for (var N2 = 5; N2 <= 10; N2++) for (var A2 = 1; A2 <= 3; A2++) if (N2 - A2 >= 3) SK.kuji.push({ N: N2, A: A2, a: F(1).sub(F((N2 - A2) * (N2 - A2 - 1), N2 * (N2 - 1))) });
  var SK_T = { dice: byAnswer(SK.dice), coin: byAnswer(SK.coin), kuji: byAnswer(SK.kuji) };
  var KAI = ['', '', '2', '3', '4', '5'];
  function pw(v, t) { var s = []; for (var i = 0; i < t; i++) s.push(fr(v)); return s.join(' × '); }
  var sukunaku = {
    id: 'sukunaku', name: '少なくとも1回', time: 60, kind: 'frac', keepAnswer: true, label: label, natural: natural,
    answers: { dice: SK_T.dice.values, coin: SK_T.coin.values, kuji: SK_T.kuji.values },
    make: function (r) {
      var d0 = r.int(1, 3), f = d0 === 1 ? 'dice' : d0 === 2 ? 'coin' : 'kuji', o = pickByAnswer(r, SK_T[f]);
      if (f === 'dice' || f === 'coin') {
        var t = o.t, p = f === 'dice' ? F(o.e.f.length, 6) : F(1, 2), q = F(1).sub(p), none = pow(q, t);
        var thing = f === 'dice' ? 'さいころを ' + t + ' 回投げる。' + o.e.w + 'が少なくとも 1 回出る' : '硬貨を ' + t + ' 回投げる。表が少なくとも 1 回出る';
        var noWord = f === 'dice' ? o.e.w + 'が 1 回も出ない' : '1 回も表が出ない(' + t + ' 回とも裏)';
        return {
          form: f, p: { form: f, faces: f === 'dice' ? o.e.f : null, t: t, coin: f === 'coin' }, ans: o.a,
          text: thing + '確率を求めよ。',
          steps: [noWord + '確率は ' + pw(q, t) + ' = ' + fr(none), '少なくとも 1 回は、その反対なので 1 − ' + fr(none) + ' = ' + fr(o.a)],
          wrongs: [
            W(none, pw(q, t), '1 回も出ない確率で止めています(1 から引きます)。'),
            W(p.mul(F(t)), fr(p) + ' × ' + t, '1 回ずつの確率を足しています(重なりを数えすぎ)。'),
            W(pow(p, t), pw(p, t), t + ' 回とも出る確率を答えています。'),
            W(p.mul(pow(q, t - 1)).mul(F(t)), fr(p) + ' × ' + pw(q, t - 1) + ' × ' + t, 'ちょうど 1 回出る確率を答えています。'),
            W(F(1).sub(pow(p, t)), '1 − ' + pw(p, t), '「全部出る」の反対を計算しています。'),
            W(F(1).sub(pow(q, t + 1)), '1 − ' + pw(q, t + 1), '回数を 1 回多く計算しています。'),
            W(F(1).sub(pow(q, t - 1)), '1 − ' + pw(q, t - 1), '回数を 1 回少なく計算しています。')
          ]
        };
      }
      var N = o.N, A = o.A, B = N - A, none2 = F(B * (B - 1), N * (N - 1));
      return {
        form: f, p: { form: f, N: N, A: A }, ans: o.a,
        text: N + ' 本中あたりが ' + A + ' 本のくじがある。このくじを同時に 2 本引くとき、少なくとも 1 本あたる確率を求めよ。',
        steps: ['2 本ともはずれる確率は ' + frs(B, N) + ' × ' + frs(B - 1, N - 1) + ' = ' + fr(none2), '少なくとも 1 本あたるのは、その反対なので 1 − ' + fr(none2) + ' = ' + fr(o.a)],
        wrongs: [
          W(none2, frs(B, N) + ' × ' + frs(B - 1, N - 1), '2 本ともはずれる確率で止めています(1 から引きます)。'),
          W(F(1).sub(F(B * B, N * N)), '1 − ' + frs(B, N) + ' × ' + frs(B, N), '引いたくじを戻しているとしています。'),
          W(F(2 * A, N), frs(A, N) + ' × 2', '1 本ずつの確率を足しています。'),
          W(F(2 * A * B, N * (N - 1)), frs(A, N) + ' × ' + frs(B, N - 1) + ' × 2', 'ちょうど 1 本あたる確率を答えています。'),
          W(F(A, N), frs(A, N), '1 本目だけを考えています。')
        ]
      };
    },
    denoms: function (p) {
      if (p.form === 'kuji') return [p.N, p.N - 1, p.N * (p.N - 1), p.N * p.N, p.N * (p.N - 1) / 2];
      var b = p.coin ? 2 : 6, o = [b, b * b], x = b * b; for (var i = 2; i < (p.coin ? p.t + 3 : p.t); i++) { x *= b; o.push(x); }   // 硬貨は 2 を(回数 + 3)回かけた数まで
      return o.concat(p.coin ? [] : [3, 9, 27, 12, 18]);
    },
    check: function (p) {   // 出方を1つずつ数える
      if (p.form === 'kuji') return sukunaku._kujiCheck(p);
      var b = p.coin ? 2 : 6, tot = Math.pow(b, p.t), ok = 0;
      for (var m = 0; m < tot; m++) { var x = m, hit = false; for (var i = 0; i < p.t; i++) { var face = x % b; x = Math.floor(x / b); if (p.coin ? face === 0 : p.faces.indexOf(face + 1) >= 0) hit = true; } if (hit) ok++; }
      return F(ok, tot);
    },
    _kujiCheck: function (p) { var ok = 0, all = 0; for (var i = 0; i < p.N; i++) for (var j = 0; j < p.N; j++) { if (i === j) continue; all++; if (i < p.A || j < p.A) ok++; } return F(ok, all); }
  };

  SPI.addUnit({ id: 'kakuritsu', no: 12, name: '確率', types: [dice2, kuji, sukunaku] });
})(typeof window !== 'undefined' ? window : globalThis);
