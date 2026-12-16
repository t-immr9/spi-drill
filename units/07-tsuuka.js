/* 単元7 通過算。型: 鉄橋・トンネル / すれ違い(型の一覧.md の 7-1・7-2)
   答えは時間(秒。kind: 'sec'。刻みは分と同じ決まり)。解き方は1文字の方程式(x 秒かかるとする)。
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + fm.num(F(v)), point: point }; }
  function natural(v) { return v.isInt() && v.n > 0 && v.n <= 999; }
  function label(v) { return n(v.n) + '秒'; }
  // 「丸すぎる正解」(40秒未満の5の倍数)は作り直しになるので、はじめから選ばない
  function okTime(t) { return !(t % 5 === 0 && t < 40); }

  /* 7-1 鉄橋・トンネル。基本は秒速(3回に2回)、3回に1回は時速 km で出す(秒速に直す段階が1つ多い)。
     鉄橋とトンネルは半分ずつ。 */
  var SPEED_S = [10, 12, 15, 16, 18, 20, 24, 25, 30];   // 秒速 m
  var SPEED_K = [10, 15, 20, 25, 30];                   // 時速に直すと 36・54・72・90・108 km
  var tekkyou = {
    id: 'tekkyou', name: '鉄橋・トンネル', time: 60, kind: 'sec', label: label, natural: natural,
    make: function (r) {
      var kmh = r.int(1, 3) === 3, tunnel = r.int(0, 1) === 1, v, t, T, L;
      for (;;) {
        v = r.pick(kmh ? SPEED_K : SPEED_S);
        t = r.int(10, 80); T = 10 * r.int(10, 30);     // 列車の長さ 100〜300 m
        L = t * v - T;                                  // 鉄橋・トンネルの長さ
        if (okTime(t) && L % 10 === 0 && L >= 200 && L <= 3000) break;
      }
      var K = v * 36 / 10, S = L + T, what = tunnel ? 'トンネル' : '鉄橋';
      var sp = kmh ? '時速 ' + K + ' km' : '秒速 ' + v + ' m';
      var text = '長さ ' + T + ' m の列車が、' + sp + ' で長さ ' + n(L) + ' m の' + what + (tunnel ? 'を通る。列車の先頭がトンネルに入ってから、最後尾がトンネルを出るまで何秒かかるか。' : 'を渡る。渡り始めてから渡り終わるまで何秒かかるか。');
      var steps = [];
      if (kmh) steps.push('時速 ' + K + ' km = 1時間(3,600秒)で ' + n(K * 1000) + ' m → ' + n(K * 1000) + ' ÷ 3,600 = 秒速 ' + v + ' m');
      steps.push('進む道のりは ' + what + 'の長さ + 列車の長さ = ' + n(L) + ' + ' + T + ' = ' + n(S) + ' m');
      steps.push('x 秒かかるとすると ' + v + 'x = ' + n(S) + ' より x = ' + t);
      var wrongs = [
        W(F(L, v), n(L) + ' ÷ ' + v, '列車の長さを足していません。'),
        W(F(L - T, v), '(' + n(L) + ' − ' + T + ') ÷ ' + v, '列車の長さを引いています(' + what + 'に全部かくれている時間)。'),
        W(F(T, v), T + ' ÷ ' + v, '列車の長さだけで計算しています。'),
        W(F(L + 2 * T, v), '(' + n(L) + ' + ' + T + ' × 2) ÷ ' + v, '列車の長さを2回足しています。')
      ];
      if (kmh) wrongs.push(W(F(S, K), n(S) + ' ÷ ' + K, '時速のまま割っています(秒速に直していません)。'));
      return { p: { kmh: kmh, tunnel: tunnel, v: v, T: T, L: L }, ans: F(t), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 1秒ずつ列車を動かし、最後尾が鉄橋(トンネル)の終わりに来るところを探す
      var v = p.kmh ? F(p.v * 36 / 10 * 1000, 3600) : F(p.v), front = F(0);
      for (var s = 1; s <= 999; s++) {
        front = front.add(v);
        var rear = front.sub(F(p.T));
        if (rear.eq(F(p.L))) return F(s);
        if (F(p.L).lt(rear)) return null;
      }
      return null;
    }
  };

  /* 7-2 すれ違い(基本。3回に2回)と追いこし(3回に1回) */
  // 数の組の一覧: 秒速 10〜30 m、長さ 100〜300 m(10 m 単位)、かかる時間 6〜90 秒。
  // 答え(秒)を先にくじで決める。組を先に選ぶと、組の多い 8 秒が 1割をこえていた(2026-12-16。単元1〜9 の見直し)
  var SR = { pass: [], over: [] };
  for (var s1 = 10; s1 <= 30; s1++) for (var s2 = 10; s2 <= 30; s2++) for (var L1 = 100; L1 <= 300; L1 += 10) for (var L2 = 100; L2 <= 300; L2 += 10) {
    [false, true].forEach(function (ov) {
      if (ov ? s2 <= s1 : s1 === s2) return;           // 追いこしは後ろの B が速い
      var rl = ov ? s2 - s1 : s1 + s2, sum = L1 + L2;
      if (sum % rl !== 0) return;
      var tt = sum / rl;
      if (tt >= 6 && tt <= 90 && okTime(tt)) SR[ov ? 'over' : 'pass'].push([s1, s2, L1, L2, tt]);
    });
  }
  function srKey(c) { return c[4]; }
  var SR_T = { pass: SPI.answerTable(SR.pass, srKey, 'sec'), over: SPI.answerTable(SR.over, srKey, 'sec') };
  var surechigai = {
    id: 'surechigai', name: 'すれ違い・追いこし', time: 60, kind: 'sec', label: label, natural: natural, keepAnswer: true,
    answers: { pass: SR_T.pass.values, over: SR_T.over.values },
    make: function (r) {
      var over = r.int(1, 3) === 3, c = SPI.pickByAnswer(r, over ? SR_T.over : SR_T.pass);
      var v1 = c[0], v2 = c[1], T1 = c[2], T2 = c[3], S = T1 + T2, rel = over ? v2 - v1 : v1 + v2, t = c[4];
      var text = over
        ? '同じ向きに走る、長さ ' + T1 + ' m・秒速 ' + v1 + ' m の列車 A を、後ろから長さ ' + T2 + ' m・秒速 ' + v2 + ' m の列車 B が追いこす。B が A に追いついてから追いこし終わるまで何秒かかるか。'
        : '長さ ' + T1 + ' m・秒速 ' + v1 + ' m の列車 A と、長さ ' + T2 + ' m・秒速 ' + v2 + ' m の列車 B が、反対方向から来てすれ違う。出会ってから離れるまで何秒かかるか。';
      var steps = over
        ? ['x 秒かかるとすると、B が A より多く進む道のりは 2本の長さの和(' + T1 + ' + ' + T2 + ' = ' + S + ' m)なので ' + v2 + 'x − ' + v1 + 'x = ' + S, rel + 'x = ' + S + ' より x = ' + t]
        : ['x 秒かかるとすると、2本が合わせて進む道のりは 2本の長さの和(' + T1 + ' + ' + T2 + ' = ' + S + ' m)なので ' + v1 + 'x + ' + v2 + 'x = ' + S, rel + 'x = ' + S + ' より x = ' + t];
      var other = over ? v1 + v2 : Math.abs(v1 - v2);
      var wrongs = [
        W(F(S, other), S + ' ÷ ' + other, over ? '速さの和で割っています(追いこすときは差)。' : '速さの差で割っています(すれ違うときは和)。'),
        W(F(S, v1), S + ' ÷ ' + v1, '列車 A の速さだけで割っています。'),
        W(F(S, v2), S + ' ÷ ' + v2, '列車 B の速さだけで割っています。'),
        W(F(T1, rel), T1 + ' ÷ ' + rel, '列車 A の長さだけで計算しています。'),
        W(F(T2, rel), T2 + ' ÷ ' + rel, '列車 B の長さだけで計算しています。')
      ];
      return { form: over ? 'over' : 'pass', p: { over: over, v1: v1, v2: v2, T1: T1, T2: T2 }, ans: F(t), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 1秒ずつ動かし、2本の動いた道のりの和(すれ違い)か差(追いこし)が、2本の長さの和になるところを探す
      var a = 0, b = 0;
      for (var s = 1; s <= 999; s++) {
        a += p.v1; b += p.v2;
        var x = p.over ? b - a : a + b;
        if (x === p.T1 + p.T2) return F(s);
        if (x > p.T1 + p.T2) return null;
      }
      return null;
    }
  };

  SPI.addUnit({ id: 'tsuuka', no: 7, name: '通過算', types: [tekkyou, surechigai] });
})(typeof window !== 'undefined' ? window : globalThis);
