/* 単元13 集合(2026-12-16 先生の承認)
   型: 13-1 両方 / 13-2 どちらでもない。答えは人数(kind: 'count')。
   4つの部分(A だけ・B だけ・両方・どちらでもない)の人数を、答えを先にくじで決めてから作る。
   解き方の最後に、2つの円が重なったベン図(SVG)を入れる。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + n(v), point: point }; }
  function isPosInt(v) { return v.isInt() && v.n > 0; }
  function allDiff(a) { return a.every(function (x, i) { return a.indexOf(x) === i; }); }

  // 話題。名前は短く(ベン図の上に書く)
  var TOPICS = [
    { a: '電車', b: 'バス', has: function (x) { return x + 'を使う'; }, not: function (x) { return x + 'を使わない'; },
      both: '両方使う', none: 'どちらも使わない', either: 'どちらかを使う', only: function (x) { return x + 'だけを使う'; }, intro: '通学に使う乗り物について' },
    { a: '数学', b: '英語', has: function (x) { return x + 'が好きな'; }, not: function (x) { return x + 'が好きでない'; },
      both: '両方好きな', none: 'どちらも好きでない', either: 'どちらかが好きな', only: function (x) { return x + 'だけが好きな'; }, intro: '好きな教科について' },
    { a: '犬', b: '猫', has: function (x) { return x + 'を飼っている'; }, not: function (x) { return x + 'を飼っていない'; },
      both: '両方飼っている', none: 'どちらも飼っていない', either: 'どちらかを飼っている', only: function (x) { return x + 'だけを飼っている'; }, intro: 'ペットについて' },
    { a: '英検', b: '漢検', has: function (x) { return x + 'を受けたことがある'; }, not: function (x) { return x + 'を受けたことがない'; },
      both: '両方受けたことがある', none: 'どちらも受けたことがない', either: 'どちらかを受けたことがある', only: function (x) { return x + 'だけを受けたことがある'; }, intro: '検定について' }
  ];
  var TOTALS = [30, 40, 50, 60, 80, 100, 120, 150, 200];

  // 答えの一覧: 5〜49 人。10 の倍数は「丸すぎる正解」になるので、はじめから入れない(刻みが 10 になり範囲が広すぎる)
  var ANS = []; for (var v = 5; v <= 49; v++) if (v % 10 !== 0) ANS.push(v);

  // 答え以外の部分を k 個に分ける。合計が rest で、どれも 2 人以上。
  function split(r, rest, k) {
    for (var t = 0; t < 200; t++) {
      var parts = [], left = rest;
      for (var i = 0; i < k - 1; i++) {
        var hi = Math.min(left - 2 * (k - 1 - i), Math.floor(left * 0.7));
        if (hi < 2) break;
        var x = r.int(2, hi); parts.push(x); left -= x;
      }
      if (parts.length === k - 1 && left >= 2) { parts.push(left); return r.shuffle(parts); }
    }
    return null;
  }
  // 答え以外の3つの部分 [*, *, *]。2回に1回は、key 番目を小さめ(2 人〜正解の近さの範囲)にする。
  // よくある間違い(「どちらでもない」を考えない など)は、その部分の分だけ正解からずれるので、小さいと選択肢に入る
  function others(r, ans, N, key) {
    if (r.int(0, 1) === 0) return split(r, N - ans, 3);
    var small = r.int(2, Math.max(2, Math.floor(Math.max(ans / 4, 4))));
    var two = split(r, N - ans - small, 2);
    if (!two) return split(r, N - ans, 3);
    two.splice(key, 0, small);
    return two;
  }
  // 全体 N を選ぶ: 答えの 2 倍 + 6 以上で、答え以外の部分の合計が 40 人か答えの 3 倍までのもの(1つの部分だけ大きすぎないように)
  function pickN(r, ans) {
    var ok = TOTALS.filter(function (N) { return N >= ans * 2 + 6 && N - ans <= Math.max(40, ans * 3); });
    return r.pick(ok);
  }
  /* ---- ベン図 ----
     parts: { a: A だけ, ab: 両方, b: B だけ, x: どちらでもない }, ask: 聞かれた部分のキー */
  function venn(t, N, parts, ask) {
    function num(key, x, y) {
      return '<text x="' + x + '" y="' + y + '" class="vn' + (key === ask ? ' q' : '') + '">' + parts[key] + '人</text>';
    }
    return '<svg class="venn" viewBox="0 0 300 180" role="img" aria-label="ベン図">' +
      '<rect class="vu" x="1" y="1" width="298" height="178" rx="8"/>' +
      '<circle class="va" cx="118" cy="86" r="58"/><circle class="vb" cx="182" cy="86" r="58"/>' +
      '<text class="vl" x="92" y="20">' + t.a + '</text><text class="vl" x="208" y="20">' + t.b + '</text>' +
      num('a', 86, 92) + num('ab', 150, 92) + num('b', 214, 92) +
      '<text class="vs" x="12" y="168" text-anchor="start">全体 ' + N + '人</text>' +
      '<text class="vs" x="288" y="168" text-anchor="end">どちらでもない <tspan class="vn' + (ask === 'x' ? ' q' : '') + '">' + parts.x + '人</tspan></text>' +
      '</svg>';
  }

  function label(v) { return n(v.n) + '人'; }
  function natural(v, p) { return isPosInt(v) && v.n < p.N; }

  /* ---- 13-1 両方(基本)/ A だけ(段階の多い形) ---- */
  var ryouhou = {
    id: 'ryouhou', name: '両方', time: 45, kind: 'count', keepAnswer: true, label: label, natural: natural,
    answers: { both: ANS, only: ANS },
    make: function (r) {
      var form = r.int(1, 3) <= 2 ? 'both' : 'only', ans = r.pick(ANS), t = r.pick(TOPICS), N, P, A, B;
      // 問題文の数(全体・A・B・どちらでもない)と答えが、どれも別の数になるまで選び直す(答えは変えない)
      do {
        N = pickN(r, ans); var rest = others(r, ans, N, 2);
        P = form === 'both' ? { ab: ans, a: rest[0], b: rest[1], x: rest[2] } : { a: ans, ab: rest[0], b: rest[1], x: rest[2] };
        A = P.a + P.ab; B = P.b + P.ab;
      } while (!allDiff([N, A, B, P.x, ans]));
      var E = N - P.x;
      var head = N + ' 人に、' + t.intro + '調べた。' + t.has(t.a) + '人は ' + A + ' 人、' + t.has(t.b) + '人は ' + B + ' 人、' + t.none + '人は ' + P.x + ' 人だった。';
      var steps = [
        t.either + '人は ' + N + ' − ' + P.x + ' = ' + E + '(人)',
        t.both + '人を x 人とすると ' + A + ' + ' + B + ' − x = ' + E + ' より x = ' + P.ab
      ];
      var wrongs = [
        W(A + B - N, A + ' + ' + B + ' − ' + N, '「' + t.none + '人」を考えていません。'),
        W(A + B - N - P.x, A + ' + ' + B + ' − ' + N + ' − ' + P.x, '「' + t.none + '人」を、足すところで引いています。')
      ];
      if (form === 'both') {
        wrongs.push(W(P.a, A + ' − ' + P.ab, t.only(t.a) + '人を答えています。'));
        wrongs.push(W(P.b, B + ' − ' + P.ab, t.only(t.b) + '人を答えています。'));
        return { form: form, p: { form: form, N: N, A: A, B: B, X: P.x }, ans: F(ans),
          text: head + t.both + '人は何人か。', steps: steps.concat([venn(t, N, P, 'ab')]), wrongs: wrongs };
      }
      steps.push(t.only(t.a) + '人は ' + A + ' − ' + P.ab + ' = ' + P.a + '(人)');
      wrongs = [
        W(P.ab, A + ' + ' + B + ' − ' + E, t.both + '人で止めています。'),
        W(N - B, N + ' − ' + B, '「' + t.none + '人」を考えていません(' + t.not(t.b) + '人を答えています)。'),
        W(P.b, B + ' − ' + P.ab, t.only(t.b) + '人を答えています。')
      ];
      return { form: form, p: { form: form, N: N, A: A, B: B, X: P.x }, ans: F(ans), time: 60,
        text: head + t.only(t.a) + '人は何人か。', steps: steps.concat([venn(t, N, P, 'a')]), wrongs: wrongs };
    },
    check: function (p) {   // 両方の人数を 0 人から順に試す
      for (var x = 0; x <= Math.min(p.A, p.B); x++) {
        if ((p.A - x) + (p.B - x) + x + p.X === p.N) return F(p.form === 'both' ? x : p.A - x);
      }
      return null;
    }
  };

  /* ---- 13-2 どちらでもない(基本)/「B でない人」から(段階の多い形) ---- */
  var dochira = {
    id: 'dochira', name: 'どちらでもない', time: 45, kind: 'count', keepAnswer: true, label: label, natural: natural,
    answers: { none: ANS, notb: ANS },
    make: function (r) {
      var form = r.int(1, 3) <= 2 ? 'none' : 'notb', ans = r.pick(ANS), t = r.pick(TOPICS), N, P, A, B, notB;
      do {   // 問題文の数と答えが、どれも別の数になるまで選び直す(答えは変えない)
        N = pickN(r, ans); var rest = others(r, ans, N, 1);
        P = { x: ans, a: rest[0], ab: rest[1], b: rest[2] };
        A = P.a + P.ab; B = P.b + P.ab; notB = N - B;
      } while (!allDiff([N, A, form === 'none' ? B : notB, P.ab, ans]));
      var E = A + B - P.ab;
      var steps, text, wrongs = [
        W(N - A - B, N + ' − (' + A + ' + ' + B + ')', '両方の人を 2 回数えています。'),
        W(N - A - B + 2 * P.ab, N + ' − (' + A + ' + ' + B + ' − ' + P.ab + ' × 2)', '両方の人を 2 回引いています。'),
        W(N - P.ab, N + ' − ' + P.ab, '両方の人だけを引いています。'),
        W(P.a, A + ' − ' + P.ab, t.only(t.a) + '人を答えています。'),
        W(P.b, B + ' − ' + P.ab, t.only(t.b) + '人を答えています。')
      ];
      if (form === 'none') {
        text = N + ' 人に、' + t.intro + '調べた。' + t.has(t.a) + '人は ' + A + ' 人、' + t.has(t.b) + '人は ' + B + ' 人、' + t.both + '人は ' + P.ab + ' 人だった。' + t.none + '人は何人か。';
        steps = [t.either + '人は ' + A + ' + ' + B + ' − ' + P.ab + ' = ' + E + '(人)',
          t.none + '人は ' + N + ' − ' + E + ' = ' + ans + '(人)'];
      } else {
        text = N + ' 人に、' + t.intro + '調べた。' + t.has(t.a) + '人は ' + A + ' 人、' + t.not(t.b) + '人は ' + notB + ' 人、' + t.both + '人は ' + P.ab + ' 人だった。' + t.none + '人は何人か。';
        steps = [t.has(t.b) + '人は ' + N + ' − ' + notB + ' = ' + B + '(人)',
          t.either + '人は ' + A + ' + ' + B + ' − ' + P.ab + ' = ' + E + '(人)',
          t.none + '人は ' + N + ' − ' + E + ' = ' + ans + '(人)'];
        wrongs.push(W(N - (A + notB - P.ab), N + ' − (' + A + ' + ' + notB + ' − ' + P.ab + ')', t.not(t.b) + '人を、' + t.has(t.b) + '人として使っています。'));
      }
      return { form: form, p: { form: form, N: N, A: A, B: form === 'none' ? B : null, notB: form === 'notb' ? notB : null, AB: P.ab },
        ans: F(ans), time: form === 'notb' ? 60 : 45, text: text, steps: steps.concat([venn(t, N, P, 'x')]), wrongs: wrongs };
    },
    check: function (p) {   // どちらでもない人数を 0 人から順に試す(B でない人のときは、B の人数も順に試す)
      for (var B = 0; B <= p.N; B++) {
        if (p.B != null ? B !== p.B : B + p.notB !== p.N) continue;
        for (var x = 0; x <= p.N; x++) if ((p.A - p.AB) + (B - p.AB) + p.AB + x === p.N) return F(x);
      }
      return null;
    }
  };

  SPI.addUnit({ id: 'shuugou', no: 13, name: '集合', types: [ryouhou, dochira] });
})(this);
