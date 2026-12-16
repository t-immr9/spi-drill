/* 単元3 分割払い。型: 頭金と残りの n 回払い / 手数料つき(型の一覧.md の 3-1・3-2)
   答えは「総額のどれだけか」の分数(kind: 'frac')。選択肢の決まりは CLAUDE.md の「分数の答えの選択肢」。
   wrongs の calc・point は作る人・先生向けのメモ(review.html にだけ出す。生徒には出さない)。 */
(function (G) {
  var SPI = G.SPI, F = SPI.F, fm = SPI.fmt;
  var ONE = F(1);

  function fr(v) { return fm.frac(v); }
  function W(v, expr, point) { return { v: v, calc: expr + ' = ' + fr(v), point: point }; }
  // 選択肢の分母は 120 まで(1/210・41/240 のような分母は本番で見かけず目立つため。2026-12-16)
  var MAX_DEN_BUNKATSU = 120;
  function natural(v) { return v.n > 0 && v.n < v.d && v.d <= MAX_DEN_BUNKATSU; }
  function label(v) { return fr(v); }

  // 頭金(総額に対する割合)。どれも 1/2 以下
  var HEADS = [[1, 3], [1, 4], [1, 5], [1, 6], [1, 8], [1, 10], [2, 5], [3, 10], [2, 7], [3, 8]];

  function pickHead(r) { var h = r.pick(HEADS); return F(h[0], h[1]); }

  /* 3-1 頭金と残りの n 回払い */
  var atamakin = {
    id: 'atamakin', name: '頭金と分割払い', time: 60, kind: 'frac', label: label, natural: natural,
    make: function (r) {
      var h, nn, ans;
      for (;;) {
        h = pickHead(r); nn = r.int(3, 10);
        ans = ONE.sub(h).div(F(nn));
        if (ans.d <= 100) break;                     // 答えの分母は 100 以下
      }
      var rest = ONE.sub(h);
      return {
        p: { h: h.key(), n: nn }, ans: ans,
        text: '品物を買い、頭金として総額の ' + fr(h) + ' を払い、残りを ' + nn + ' 回の均等払いにする。1回の支払額は総額のどれだけか。',
        steps: ['残り = 1 − ' + fr(h) + ' = ' + fr(rest), '1回分 = ' + fr(rest) + ' ÷ ' + nn + ' = ' + fr(ans)],
        wrongs: [
          W(h.div(F(nn)), fr(h) + ' ÷ ' + nn, '頭金を ' + nn + ' 回に分けています。'),
          W(rest, '1 − ' + fr(h), nn + ' 回に分けていません。'),
          W(F(1, nn), '1 ÷ ' + nn, '頭金を引いていません。'),
          W(rest.div(F(nn + 1)), fr(rest) + ' ÷ ' + (nn + 1), '頭金を1回分に数えて ' + (nn + 1) + ' 回で割っています。')
        ]
      };
    },
    // 近い分数の分母: 頭金の分母 p・回数 n・n+1 と、その積
    denoms: function (p) {
      var pd = F(p.h.split('/')[0] * 1, p.h.split('/')[1] * 1).d, nn = p.n;
      return [pd, nn, nn + 1, pd * nn, pd * (nn + 1), pd * nn / SPI.gcd(pd, nn)];
    },
    check: function (p) {
      // 総額を具体的な金額にして、お金で計算する
      var hp = p.h.split('/').map(Number), total = hp[1] * p.n * 1000;
      var head = total * hp[0] / hp[1], each = (total - head) / p.n;
      return F(each, total);
    }
  };

  /* 3-2 手数料つき: 残りの 1/q の手数料を、残りといっしょに n 回で払う */
  var tesuuryou = {
    id: 'tesuuryou', name: '手数料つきの分割払い', time: 60, kind: 'frac', label: label, natural: natural,
    make: function (r) {
      var h, nn, q, f, ans;
      for (;;) {
        h = pickHead(r); nn = r.int(3, 10); q = r.pick([5, 10, 20]);
        f = F(1, q);
        ans = ONE.sub(h).mul(ONE.add(f)).div(F(nn));
        // 答えの分母は 100 以下。手数料こみがちょうど総額(1)になる組(頭金 1/6・手数料 1/5)は出さない
        if (ans.d <= 100 && !ONE.sub(h).mul(ONE.add(f)).eq(ONE)) break;
      }
      var rest = ONE.sub(h), withFee = rest.mul(ONE.add(f));
      return {
        p: { h: h.key(), n: nn, q: q }, ans: ans,
        text: '品物を買い、頭金として総額の ' + fr(h) + ' を払い、残りを ' + nn + ' 回の均等払いにする。分割払いには残りの額の ' + fr(f) +
          ' の手数料がかかり、手数料も ' + nn + ' 回に等しく分けて払う。1回の支払額は総額のどれだけか。',
        steps: [
          '残り = 1 − ' + fr(h) + ' = ' + fr(rest),
          '手数料こみ = ' + fr(rest) + ' × (1 + ' + fr(f) + ') = ' + fr(withFee),
          '1回分 = ' + fr(withFee) + ' ÷ ' + nn + ' = ' + fr(ans)
        ],
        wrongs: [
          W(rest.div(F(nn)), fr(rest) + ' ÷ ' + nn, '手数料を入れていません。'),
          W(rest.add(f).div(F(nn)), '(' + fr(rest) + ' + ' + fr(f) + ') ÷ ' + nn, '手数料を「総額の ' + fr(f) + '」にしています(残りの額の ' + fr(f) + ' です)。'),
          W(withFee, fr(rest) + ' × (1 + ' + fr(f) + ')', nn + ' 回に分けていません。'),
          W(ONE.add(f).div(F(nn)), '1 × (1 + ' + fr(f) + ') ÷ ' + nn, '頭金を引かずに、総額に手数料をかけています。')
          // 「手数料の分だけを答えた」(残り × 手数料 ÷ 回数)は使わない(1/210 のような分母が目立つため。2026-12-16 先生の指示)
        ]
      };
    },
    // 近い分数の分母: 頭金の分母 p・回数 n・手数料の分母 q と、その組み合わせ
    denoms: function (p) {
      var pd = F(p.h.split('/')[0] * 1, p.h.split('/')[1] * 1).d, nn = p.n, q = p.q;
      return [pd, nn, q, nn + 1, pd * nn, nn * q, pd * q, pd * nn * q];
    },
    check: function (p) {
      // 総額を具体的な金額にして、お金で計算する
      var hp = p.h.split('/').map(Number), total = hp[1] * p.n * p.q * 1000;
      var rest = total - total * hp[0] / hp[1], fee = rest / p.q;
      return F((rest + fee) / p.n, total);
    }
  };

  SPI.addUnit({ id: 'bunkatsu', no: 3, name: '分割払い', types: [atamakin, tesuuryou] });
})(typeof window !== 'undefined' ? window : globalThis);
