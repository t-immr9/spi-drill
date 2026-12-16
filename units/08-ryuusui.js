/* 単元8 流水算。型: 上り・下り / 静水時の速さ / 流れの速さ(型の一覧.md の 8-1・8-2・8-3)
   8-1 の答えは時間(分で持ち、「2時間30分」の形で出す。kind: 'min')、8-2・8-3 は速さ(時速 km。kind: 'qty')。
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int, fr = fm.frac;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + fm.num(F(v)), point: point }; }
  function isPosInt(v) { return v.isInt() && v.n > 0; }
  function pad2(x) { return (x < 10 ? '0' : '') + x; }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  /* 8-1 上り・下り(半分ずつ)。かかる時間を聞く */
  var TIMES = [];   // かかる時間(分)。60〜300分で、時間に直すと分母が 2・3・4 までになるもの
  for (var t0 = 60; t0 <= 300; t0 += 5) if (t0 % 15 === 0 || t0 % 20 === 0) TIMES.push(t0);
  var noboru = {
    id: 'noboru', name: '上り・下り', time: 60, kind: 'min',
    label: function (v) { return fm.dur(v.n); },
    natural: function (v) { return isPosInt(v) && v.n <= 900; },
    make: function (r) {
      var up = r.int(0, 1) === 0, s, c, u, T, d;
      for (;;) {
        s = r.int(10, 30); c = r.int(2, 6);
        if (s - 2 * c < 2) continue;
        u = up ? s - c : s + c;
        T = r.pick(TIMES);
        d = F(u * T, 60);
        if (d.isInt() && d.n >= 10 && d.n <= 150) { d = d.n; break; }
      }
      var tf = F(T, 60), h = Math.floor(T / 60), dir = up ? '上る' : '下る', word = up ? '上り' : '下り';
      var text = '静水時の速さが時速 ' + s + ' km の船が、流れの速さが時速 ' + c + ' km の川を ' + d + ' km ' + dir + '。かかる時間はどれだけか。';
      var steps = [word + 'の速さは 時速 ' + s + (up ? ' − ' : ' + ') + c + ' = ' + u + ' km'];
      if (tf.d === 1) steps.push('時間 = ' + d + ' ÷ ' + u + ' = ' + tf.n + ' 時間');
      else {
        steps.push('時間 = ' + d + ' ÷ ' + u + ' = ' + fr(tf) + ' 時間');
        steps.push(fr(tf) + ' × 60 = ' + T + '分 = ' + fm.dur(T));
      }
      var other = up ? s + c : s - c, twice = up ? s - 2 * c : s + 2 * c;
      var wrongs = [
        W(F(d * 60, other), d + ' ÷ ' + other + ' 時間', (up ? '下り' : '上り') + 'の速さで割っています。'),
        W(F(d * 60, s), d + ' ÷ ' + s + ' 時間', '流れを考えていません。'),
        W(F(d * 60, c), d + ' ÷ ' + c + ' 時間', '流れの速さで割っています。'),
        W(F(d * 60, twice), d + ' ÷ (' + s + (up ? ' − ' : ' + ') + c + ' × 2) 時間', '流れの速さを2回' + (up ? '引いて' : '足して') + 'います。')
      ];
      // 小数の時間の読みちがえ(2.5 時間 → 2時間50分)
      if (fm.decDigits(tf) >= 1 && fm.decDigits(tf) <= 2) {
        var cc = (T - 60 * h) * 100 / 60;
        if (cc < 60) wrongs.push(W(60 * h + cc, d + ' ÷ ' + u + ' = ' + h + '.' + pad2(cc) + ' 時間 → ' + fm.dur(60 * h + cc), '小数の時間を、そのまま「' + h + '時間' + cc + '分」と読んでいます。'));
      }
      return { p: { up: up, s: s, c: c, d: d }, ans: F(T), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 1分ごとに進む道のりを足していく
      var per = F(p.up ? p.s - p.c : p.s + p.c, 60), x = F(0);
      for (var m = 1; m <= 900; m++) { x = x.add(per); if (x.eq(F(p.d))) return F(m); }
      return null;
    }
  };

  /* 8-2・8-3 共通: 同じ道のりを上り t1 時間、下り t2 時間(どちらも整数の時間)。
     流れの速さ c を先に決め(どの値も同じくらい出るように)、c に合う静水時の速さ s を数え上げて選び、
     上り s − c と下り s + c の両方で割り切れる道のりを選ぶ。 */
  function makeRiver(r, cLo, cHi, sLo) {
    for (;;) {
      var c = r.int(cLo, cHi), cands = [];
      for (var s = sLo; s <= 30; s++) {
        if (s % 10 === 0) continue;                      // 静水時の速さが 10・20・30 だと丸すぎる正解になる
        if (3 * c > s) continue;                          // 流れの速さは静水時の速さの 3分の1 まで(流れが速すぎないように)
        var u = s - c, v = s + c, L = u * v / gcd(u, v), ds = [];
        for (var d = L; d <= 200; d += L) if (d / u <= 10) ds.push(d);
        if (ds.length) cands.push([s, ds]);
      }
      if (!cands.length) continue;
      var pick = r.pick(cands), ss = pick[0], dd = r.pick(pick[1]);
      return { s: ss, c: c, u: ss - c, v: ss + c, d: dd, t1: dd / (ss - c), t2: dd / (ss + c) };
    }
  }
  function riverText(m) { return 'ある川を船で ' + m.d + ' km 上るのに ' + m.t1 + ' 時間、下るのに ' + m.t2 + ' 時間かかった。'; }
  function riverSpeeds(m) { return '上りの速さ ' + m.d + ' ÷ ' + m.t1 + ' = ' + m.u + '、下りの速さ ' + m.d + ' ÷ ' + m.t2 + ' = ' + m.v + '(時速 km)'; }
  function riverCheck(p, want) {
    // 静水時の速さ x と流れの速さ y を1つずつ試す
    for (var x = 1; x <= 100; x++) for (var y = 1; y < x; y++) {
      if ((x - y) * p.t1 === p.d && (x + y) * p.t2 === p.d) return F(want === 's' ? x : y);
    }
    return null;
  }
  // 解き方の最初の1行(なぜ足す・引くのか。2026-12-16 先生の指示)
  var WHY = '上り = 静水時 − 流れ、下り = 静水時 + 流れ。たすと流れが消えて 2×静水時、引くと静水時が消えて 2×流れ';
  function kmh(v) { return '時速 ' + n(v.n) + ' km'; }

  // 8-2 は答え(静水時の速さ s)を先にくじで決める。流れの速さを先に決めると、s を選べる数が c によってちがうので、
  // 時速 28 km などが多くなっていた(2026-12-16。単元1〜9 の見直し)。数の決まりは makeRiver と同じ
  var SEISUI = [];
  for (var sc = 1; sc <= 8; sc++) for (var ss = 11; ss <= 30; ss++) {
    if (ss % 10 === 0 || 3 * sc > ss) continue;
    var su = ss - sc, sv = ss + sc, sL = su * sv / gcd(su, sv), sds = [];
    for (var sd = sL; sd <= 200; sd += sL) if (sd / su <= 10) sds.push(sd);
    if (sds.length) SEISUI.push({ s: ss, c: sc, ds: sds });
  }
  var SEISUI_T = SPI.answerTable(SEISUI, function (o) { return o.s; }, 'qty');
  var seisui = {
    id: 'seisui', name: '静水時の速さ', time: 60, kind: 'qty', label: kmh, keepAnswer: true,
    answers: { qty: SEISUI_T.values },
    natural: function (v) { return isPosInt(v) && v.n <= 200; },
    make: function (r) {
      var o = SPI.pickByAnswer(r, SEISUI_T), d = r.pick(o.ds);
      var m = { s: o.s, c: o.c, u: o.s - o.c, v: o.s + o.c, d: d, t1: d / (o.s - o.c), t2: d / (o.s + o.c) };
      var text = riverText(m) + 'この船の静水時の速さは時速何 km か。';
      var steps = [WHY, riverSpeeds(m),
        '静水時の速さを x とすると 上り + 下り = 2x なので 2x = ' + m.u + ' + ' + m.v + ' = ' + (m.u + m.v) + ' より x = ' + m.s];
      var wrongs = [
        W(m.c, '(' + m.v + ' − ' + m.u + ') ÷ 2', '流れの速さを答えています。'),
        W(m.u + m.v, m.u + ' + ' + m.v, '2 で割っていません。'),
        W(m.v - m.u, m.v + ' − ' + m.u, '差を出しています(差を 2 で割ると流れの速さ)。'),
        W(m.u, m.d + ' ÷ ' + m.t1, '上りの速さを答えています。'),
        W(m.v, m.d + ' ÷ ' + m.t2, '下りの速さを答えています。')
      ];
      return { p: { d: m.d, t1: m.t1, t2: m.t2 }, ans: F(m.s), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) { return riverCheck(p, 's'); }
  };

  /* 8-3 流れの速さ。時速 4〜7 km(9 km は川として速すぎるため。2026-12-16 先生の指示)。
     答えが 4 のときは正解より小さい選択肢を4つ作れない(E に置けない)が、全体の位置の割合はテストで確かめる */
  var nagare = {
    id: 'nagare', name: '流れの速さ', time: 60, kind: 'qty', label: kmh,
    natural: function (v) { return isPosInt(v) && v.n <= 200; },
    make: function (r) {
      var m = makeRiver(r, 4, 7, 12);
      var text = riverText(m) + '川の流れの速さは時速何 km か。';
      var steps = [WHY, riverSpeeds(m),
        '流れの速さを x とすると 下り − 上り = 2x なので 2x = ' + m.v + ' − ' + m.u + ' = ' + (m.v - m.u) + ' より x = ' + m.c];
      var wrongs = [
        W(m.s, '(' + m.u + ' + ' + m.v + ') ÷ 2', '静水時の速さを答えています。'),
        W(m.v - m.u, m.v + ' − ' + m.u, '2 で割っていません。'),
        W(m.u + m.v, m.u + ' + ' + m.v, '速さを足しています。'),
        W(m.v, m.d + ' ÷ ' + m.t2, '下りの速さを答えています。'),
        W(m.u, m.d + ' ÷ ' + m.t1, '上りの速さを答えています。')
      ];
      return { p: { d: m.d, t1: m.t1, t2: m.t2 }, ans: F(m.c), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) { return riverCheck(p, 'c'); }
  };

  SPI.addUnit({ id: 'ryuusui', no: 8, name: '流水算', types: [noboru, seisui, nagare] });
})(typeof window !== 'undefined' ? window : globalThis);
