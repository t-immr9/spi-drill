/* 単元5 速さ。型: 道のり・時間・速さ / 単位の換算 / 往復の平均の速さ(型の一覧.md の 5-1・5-2・5-3)
   答えの種類: 道のり・速さは 'qty'(刻みは個数と同じ)、時間は 'min'(分。刻みは % と同じ)。
   時刻で答える問題も、値は「かかった時間(分)」で持ち、表示だけ時刻にする(刻みは時間の答えと同じ)。
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。
   単位のまちがいは、範囲に入るもの(時間の小数の読みちがえ)だけが選択肢になる(60倍・1000倍などは範囲の外なので出ない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt, n = fm.int, fr = fm.frac;

  function W(v, expr, point) { return { v: F(v), calc: expr + ' = ' + fm.num(F(v)), point: point }; }
  function isPosInt(v) { return v.isInt() && v.n > 0; }
  function pad2(x) { return (x < 10 ? '0' : '') + x; }
  var dur = fm.dur, clock = fm.clock;   // 45分 / 1時間15分、9時5分(core/frac.js)
  // 時間を小数の時間で書いたとき(1時間15分 → 1.15)の文字
  function decHour(t) { return Math.floor(t / 60) + '.' + pad2(t % 60); }

  /* 5-1 道のり・時間・速さ
     道のり・時間・速さのどれを聞くかは 3分の1ずつ。時間を聞く問題の半分は、着く時刻で答える(2026-12-16 先生の指示)。 */
  var TIMES = [];   // かかる時間(分)。20〜240分で、時間に直すと分母が 2・3・4 までになるもの
  for (var t0 = 20; t0 <= 240; t0 += 5) if (t0 % 15 === 0 || t0 % 20 === 0) TIMES.push(t0);

  var michinori = {
    id: 'michinori', name: '道のり・時間・速さ', time: 45, kind: 'qty',
    label: function (v, p) {
      if (p.ask === 'dist') return n(v.n) + ' km';
      if (p.ask === 'speed') return '時速 ' + n(v.n) + ' km';
      return p.clock ? clock(p.S + v.n) : dur(v.n);
    },
    natural: function (v, p) {
      if (!isPosInt(v)) return false;
      if (p.ask === 'time') return v.n <= 600 && (!p.clock || p.S + v.n < 24 * 60);
      return v.n <= 99999;
    },
    make: function (r) {
      var T = r.pick(TIMES), tf = F(T, 60), a = tf.n, b = tf.d;
      var v = b * r.int(Math.ceil(12 / b), Math.floor(90 / b));       // 時速 12〜90 km(道のりが整数 km になるように)
      var d = F(v).mul(tf).n;
      var h = Math.floor(T / 60), mm = T % 60;
      var veh = v <= 24 ? '自転車' : '車';
      var ask = ['dist', 'time', 'speed'][r.int(0, 2)];
      var isClock = ask === 'time' && r.int(0, 1) === 0;
      var S = r.int(7, 17) * 60 + r.int(0, 11) * 5;                   // 出発時刻 7時〜17時
      var tLine = b === 1 ? null : (T < 60 ? T + '分' : dur(T) + ' = ' + T + '分') + ' = ' + fm.fracOf(T, 60) + ' 時間 = ' + fr(tf) + ' 時間';
      var text, steps, ans, wrongs = [], kind = 'qty';

      if (ask === 'dist') {
        text = '時速 ' + v + ' km の' + veh + 'で ' + dur(T) + ' 走った。進んだ道のりは何 km か。';
        steps = (tLine ? [tLine] : []).concat(['道のり = ' + v + ' × ' + fr(tf) + ' = ' + d + ' km']);
        ans = F(d);
        if (mm > 0) {
          wrongs.push(W(F(v).mul(F(100 * h + mm, 100)), v + ' × ' + decHour(T), dur(T) + ' を ' + decHour(T) + ' 時間にしています(' + mm + '分 = ' + fr(F(mm, 60)) + ' 時間)。'));
          if (h >= 1) {
            wrongs.push(W(F(v).mul(F(mm, 60)), v + ' × ' + fr(F(mm, 60)), h + '時間の分を入れていません。'));
            wrongs.push(W(v * h, v + ' × ' + h, mm + '分の分を入れていません。'));
          }
        }
        wrongs.push(W(v * T, v + ' × ' + T, '分のままかけています(時間に直していません)。'));
        wrongs.push(W(F(v).div(tf), v + ' ÷ ' + fr(tf), 'かけるところを割っています。'));
      } else if (ask === 'speed') {
        text = d + ' km の道のりを、' + veh + 'で ' + dur(T) + ' かかって走った。速さは時速何 km か。';
        steps = (tLine ? [tLine] : []);
        if (b === 1) steps.push('時速 x km とすると ' + a + 'x = ' + d + ' より x = ' + v);
        else {
          steps.push('時速 x km とすると x × ' + fr(tf) + ' = ' + d);
          steps.push('両辺に ' + b + ' をかけて ' + (a === 1 ? 'x = ' + d * b : a + 'x = ' + d * b + ' より x = ' + v));
        }
        steps.push('速さは時速 ' + v + ' km');
        ans = F(v);
        if (mm > 0) {
          wrongs.push(W(F(d).div(F(100 * h + mm, 100)), d + ' ÷ ' + decHour(T), dur(T) + ' を ' + decHour(T) + ' 時間にしています。'));
          if (h >= 1) wrongs.push(W(F(d, h), d + ' ÷ ' + h, mm + '分の分を入れていません。'));
        }
        wrongs.push(W(F(d, T), d + ' ÷ ' + T, '分のまま割っています(時間に直していません)。'));
        wrongs.push(W(F(d).mul(tf), d + ' × ' + fr(tf), '割るところをかけています。'));
      } else {
        kind = 'min';
        text = (isClock ? clock(S) + ' に出発し、' : '') + d + ' km の道のりを、時速 ' + v + ' km の' + veh + 'で走' +
          (isClock ? 'った。着くのは何時何分か。' : 'る。かかる時間はどれだけか。');
        if (b === 1) steps = ['時間 = ' + d + ' ÷ ' + v + ' = ' + a + ' 時間'];
        else steps = ['時間 = ' + d + ' ÷ ' + v + ' = ' + fr(tf) + ' 時間', fr(tf) + ' × 60 = ' + T + '分' + (T >= 60 ? ' = ' + dur(T) : '')];
        if (isClock) steps.push('着く時刻は ' + clock(S) + ' + ' + dur(T) + ' = ' + clock(S + T));
        ans = F(T);
        // 小数の時間の読みちがえ(1.25 時間 → 1時間25分)
        if (fm.decDigits(tf) >= 1 && fm.decDigits(tf) <= 2) {
          var cc = (T - 60 * h) * 100 / 60;
          if (cc < 60) wrongs.push(W(60 * h + cc, d + ' ÷ ' + v + ' = ' + h + '.' + pad2(cc) + ' 時間 → ' + dur(60 * h + cc), '小数の時間を、そのまま「' + h + '時間' + cc + '分」と読んでいます。'));
        }
        wrongs.push(W(F(v * 60, d), v + ' ÷ ' + d + ' × 60', '速さ ÷ 道のり にしています。'));      }
      return {
        p: { ask: ask, clock: isClock, v: v, T: T, d: d, S: S }, ans: ans, kind: kind,
        text: text, steps: steps, wrongs: wrongs
      };
    },
    check: function (p) {
      // 1分ごとに進む道のり(時速 v km → 1分で v/60 km)を足していく
      var per = F(p.v, 60);
      if (p.ask === 'dist') { var s = F(0); for (var i = 0; i < p.T; i++) s = s.add(per); return s; }
      if (p.ask === 'time') { var x = F(0); for (var m = 1; m <= 600; m++) { x = x.add(per); if (x.eq(F(p.d))) return F(m); } return null; }
      for (var w = 1; w <= 200; w++) if (F(w, 60).mul(F(p.T)).eq(F(p.d))) return F(w);   // 速さを1つずつ試す
      return null;
    }
  };

  /* 5-2 単位の換算: 分速 m → 時速 km / 時速 km → 分速 m / 秒速 m → 時速 km / 時速 km → 秒速 m(くじで決める) */
  var UNIT = { kmh: ['時速', 'km'], mpm: ['分速', 'm'], mps: ['秒速', 'm'] };
  var kansan = {
    id: 'kansan', name: '単位の換算', time: 45, kind: 'qty',
    label: function (v, p) { return UNIT[p.to][0] + ' ' + n(v.n) + ' ' + UNIT[p.to][1]; },
    natural: function (v) { return isPosInt(v) && v.n <= 99999; },
    make: function (r) {
      var dir = r.pick(['m2k', 'k2m', 's2k', 'k2s']), x, ans, from, to, steps, wrongs;
      if (dir === 'm2k') {                       // 分速 x m → 時速 km(× 60 ÷ 1000)
        ans = 3 * r.int(3, 24); x = ans * 50 / 3; from = 'mpm'; to = 'kmh';
        steps = ['1時間(60分)で ' + n(x) + ' × 60 = ' + n(x * 60) + ' m 進む', n(x * 60) + ' m = ' + ans + ' km より 時速 ' + ans + ' km'];
        wrongs = [
          W(x * 60, n(x) + ' × 60', 'm のままで、km に直していません。'),
          W(F(x * 60, 100), n(x) + ' × 60 ÷ 100', '1 km = 100 m としています。'),
          W(F(x, 1000), n(x) + ' ÷ 1000', 'km に直しただけで、60倍(1時間分)していません。'),
          W(F(x * 36, 10), n(x) + ' × 3.6', '秒速の直し方(× 3.6)を使っています。')
        ];
      } else if (dir === 'k2m') {                // 時速 x km → 分速 m(× 1000 ÷ 60)
        x = 3 * r.int(3, 24); ans = x * 50 / 3; from = 'kmh'; to = 'mpm';
        steps = ['時速 ' + x + ' km = 1時間(60分)で ' + n(x * 1000) + ' m', n(x * 1000) + ' ÷ 60 = ' + n(ans) + ' より 分速 ' + n(ans) + ' m'];
        wrongs = [
          W(x * 1000, x + ' × 1000', '60 で割っていません(時速のまま)。'),
          W(F(x * 100, 60), x + ' × 100 ÷ 60', '1 km = 100 m としています。'),
          W(F(x * 1000, 3600), x + ' × 1000 ÷ 3600', '秒速に直しています。'),
          W(F(x, 60), x + ' ÷ 60', 'm に直していません。')
        ];
      } else if (dir === 's2k') {                // 秒速 x m → 時速 km(× 3600 ÷ 1000)
        x = 5 * r.int(1, 5); ans = x * 18 / 5; from = 'mps'; to = 'kmh';
        steps = ['1時間(3,600秒)で ' + x + ' × 3,600 = ' + n(x * 3600) + ' m 進む', n(x * 3600) + ' m = ' + ans + ' km より 時速 ' + ans + ' km'];
        wrongs = [
          W(x * 60, x + ' × 60', '分速に直しています(1時間は 3,600 秒)。'),
          W(x * 3600, x + ' × 3600', 'm のままで、km に直していません。'),
          W(F(x * 60, 1000), x + ' × 60 ÷ 1000', '60倍だけで、1時間分(3,600倍)にしていません。'),
          W(F(x * 10, 36), x + ' ÷ 3.6', '× 3.6 と ÷ 3.6 を逆にしています。')
        ];
      } else {                                   // 時速 x km → 秒速 m(× 1000 ÷ 3600)
        x = 18 * r.int(1, 5); ans = x * 5 / 18; from = 'kmh'; to = 'mps';
        steps = ['時速 ' + x + ' km = 1時間(3,600秒)で ' + n(x * 1000) + ' m', n(x * 1000) + ' ÷ 3,600 = ' + ans + ' より 秒速 ' + ans + ' m'];
        wrongs = [
          W(F(x * 1000, 60), x + ' × 1000 ÷ 60', '分速に直しています。'),
          W(F(x * 36, 10), x + ' × 3.6', '× 3.6 と ÷ 3.6 を逆にしています。'),
          W(F(x * 100, 3600), x + ' × 100 ÷ 3600', '1 km = 100 m としています。')
        ];
      }
      var text = UNIT[from][0] + ' ' + n(x) + ' ' + UNIT[from][1] + ' は' + UNIT[to][0] + '何 ' + UNIT[to][1] + ' か。';
      return { p: { dir: dir, x: x, from: from, to: to }, ans: F(ans), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // いったん「1秒に何 m」に直してから、聞かれた単位にする
      var mps = { kmh: function (v) { return F(v * 1000, 3600); }, mpm: function (v) { return F(v, 60); }, mps: function (v) { return F(v); } }[p.from](p.x);
      return { kmh: mps.mul(F(3600, 1000)), mpm: mps.mul(F(60)), mps: mps }[p.to];
    }
  };

  /* 5-3 往復の平均の速さ。片道の時間は整数の時間(基本。3回に2回)か、30分単位(3回に1回) */
  // 使える (行きの速さ, 帰りの速さ, 片道の道のり) の組を、整数の時間・30分単位に分けて先に数え上げる
  // (くじで引き当てると、時速 15 km と 10 km のような出やすい組に偏るため)
  var HEIKIN = { whole: [], half: [] };
  (function () {
    for (var v1 = 4; v1 <= 60; v1++) for (var v2 = 4; v2 <= 60; v2++) {
      if (v1 === v2) continue;
      var H = F(2 * v1 * v2, v1 + v2);
      if (!H.isInt() || H.n < 8) continue;
      var list = { whole: [], half: [] };
      for (var d = 10; d <= 300; d += 5) {
        var t1 = F(d, v1), t2 = F(d, v2);
        if (t1.num() > 6 || t2.num() > 6) continue;
        if (t1.isInt() && t2.isInt()) list.whole.push(d);
        else if (t1.mul(F(2)).isInt() && t2.mul(F(2)).isInt()) list.half.push(d);
      }
      if (list.whole.length) HEIKIN.whole.push([v1, v2, list.whole, H.n]);
      if (list.half.length) HEIKIN.half.push([v1, v2, list.half, H.n]);
    }
  })();
  // 答え(平均の速さ)を先にくじで決める。組を先に選ぶと、組の多い時速 15 km が 2割をこえていた(2026-12-16。単元1〜9 の見直し)
  function heikinKey(c) { return c[3]; }
  // 30分の出る形は、時速 28・35 km を出さない(速さの組と道のりが1通りずつしかなく、同じ問題ばかりになるため。
  // 答えが 9種類になり、「どの値も同じくらい出る」で確かめる)
  var HEIKIN_T = {
    whole: SPI.answerTable(HEIKIN.whole, heikinKey, 'qty'),
    half: SPI.answerTable(HEIKIN.half.filter(function (c) { return c[3] !== 28 && c[3] !== 35; }), heikinKey, 'qty')
  };

  var heikin = {
    id: 'heikin', name: '往復の平均の速さ', time: 45, kind: 'qty', keepAnswer: true,
    answers: { whole: HEIKIN_T.whole.values, half: HEIKIN_T.half.values },
    label: function (v) { return '時速 ' + n(v.n) + ' km'; },
    natural: function (v) { return isPosInt(v) && v.n <= 999; },
    make: function (r) {
      // 速さは 4〜60 km、片道 10〜300 km(5 km 単位)、片道の時間は 6 時間まで
      var half = r.int(1, 3) === 3;
      var c = SPI.pickByAnswer(r, half ? HEIKIN_T.half : HEIKIN_T.whole), v1 = c[0], v2 = c[1], d = r.pick(c[2]);
      var t1 = F(d, v1), t2 = F(d, v2), H = F(2 * v1 * v2, v1 + v2);
      var T = t1.add(t2), avg = H.n;
      var text = 'A 地点と B 地点の間の ' + d + ' km を、行きは時速 ' + v1 + ' km、帰りは時速 ' + v2 + ' km で往復した。往復の平均の速さは時速何 km か。';
      var steps = ['行き ' + d + ' ÷ ' + v1 + ' = ' + fr(t1) + ' 時間、帰り ' + d + ' ÷ ' + v2 + ' = ' + fr(t2) + ' 時間',
        '往復の時間 ' + fr(t1) + ' + ' + fr(t2) + ' = ' + fr(T) + ' 時間、往復の道のり ' + 2 * d + ' km'];
      if (T.isInt()) steps.push(2 * d + ' ÷ ' + T.n + ' = ' + avg + ' より 時速 ' + avg + ' km');
      else {
        steps.push('時速 x km とすると x × ' + fr(T) + ' = ' + 2 * d);
        steps.push('両辺に ' + T.d + ' をかけて ' + T.n + 'x = ' + 2 * d * T.d + ' より x = ' + avg);
      }
      var wrongs = [
        W(F(v1 + v2, 2), '(' + v1 + ' + ' + v2 + ') ÷ 2', '行きと帰りの速さを、そのまま平均しています(かかった時間がちがうので使えません)。'),
        W(F(d).div(T), d + ' ÷ ' + fr(T), '往復なのに、片道の道のりで割っています。'),
        W(v1 + v2, v1 + ' + ' + v2, '速さを足しています。'),
        W(T, fr(t1) + ' + ' + fr(t2), 'かかった時間を答えています。')
      ];
      return { form: half ? 'half' : 'whole', p: { d: d, v1: v1, v2: v2 }, ans: F(avg), text: text, steps: steps, wrongs: wrongs };
    },
    check: function (p) {
      // 分に直して計算する: 往復の道のり ÷ 往復の時間(分) × 60
      var m1 = F(p.d * 60, p.v1), m2 = F(p.d * 60, p.v2);
      return F(2 * p.d * 60).div(m1.add(m2));
    }
  };

  SPI.addUnit({ id: 'hayasa', no: 5, name: '速さ', types: [michinori, kansan, heikin] });
})(typeof window !== 'undefined' ? window : globalThis);
