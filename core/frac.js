/* 分数の計算と、数の表示。
   答えの計算は小数を使わず、分数で正確に行う(0.1 + 0.2 のずれを出さないため)。 */
(function (G) {
  var SPI = G.SPI = G.SPI || {};

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }

  function Fr(n, d) {
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) {
      throw new Error('分数にできません: ' + n + '/' + d);
    }
    if (d < 0) { n = -n; d = -d; }
    var g = gcd(n, d) || 1;
    this.n = n / g;
    this.d = d / g;
  }
  function F(n, d) {
    if (n instanceof Fr) return n;
    return new Fr(n, d === undefined ? 1 : d);
  }
  Fr.prototype.add = function (o) { o = F(o); return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); };
  Fr.prototype.sub = function (o) { o = F(o); return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); };
  Fr.prototype.mul = function (o) { o = F(o); return new Fr(this.n * o.n, this.d * o.d); };
  Fr.prototype.div = function (o) { o = F(o); return new Fr(this.n * o.d, this.d * o.n); };
  Fr.prototype.cmp = function (o) { o = F(o); var x = this.n * o.d - o.n * this.d; return x < 0 ? -1 : x > 0 ? 1 : 0; };
  Fr.prototype.eq = function (o) { return this.cmp(o) === 0; };
  Fr.prototype.lt = function (o) { return this.cmp(o) < 0; };
  Fr.prototype.isInt = function () { return this.d === 1; };
  Fr.prototype.num = function () { return this.n / this.d; };
  Fr.prototype.key = function () { return this.n + '/' + this.d; };
  Fr.prototype.toString = function () { return this.d === 1 ? String(this.n) : this.n + '/' + this.d; };

  SPI.F = F;
  SPI.Fr = Fr;
  SPI.gcd = gcd;

  /* ---- 表示 ---- */
  function comma(x) {
    var s = String(Math.abs(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (x < 0 ? '−' : '') + s;
  }
  // 小数で書けるなら小数のけた数、書けないなら -1
  function decDigits(f) {
    var d = f.d, c2 = 0, c5 = 0;
    while (d % 2 === 0) { d /= 2; c2++; }
    while (d % 5 === 0) { d /= 5; c5++; }
    return d === 1 ? Math.max(c2, c5) : -1;
  }
  // 縦の分数(高校生がふだん書く形)
  function frac(f) {
    f = F(f);
    if (f.d === 1) return comma(f.n);
    return (f.n < 0 ? '−' : '') + '<span class="fr"><span>' + comma(Math.abs(f.n)) + '</span><span>' + comma(f.d) + '</span></span>';
  }
  // 小数(書けないときは縦の分数)
  function dec(f) {
    f = F(f);
    var k = decDigits(f);
    if (k < 0) return frac(f);
    if (k === 0) return comma(f.n);
    var scaled = Math.abs(f.n) * Math.pow(10, k) / f.d;
    var s = String(Math.round(scaled));
    while (s.length < k + 1) s = '0' + s;
    return (f.n < 0 ? '−' : '') + comma(Number(s.slice(0, -k))) + '.' + s.slice(-k);
  }
  // 数(整数・小数3けたまでは小数、それ以外は縦の分数)
  function num(f) {
    f = F(f);
    var k = decDigits(f);
    return (k >= 0 && k <= 3) ? dec(f) : frac(f);
  }

  // 文字の入った縦の分数(例: x/4)
  function fracOf(top, bottom) {
    return '<span class="fr"><span>' + top + '</span><span>' + bottom + '</span></span>';
  }

  // かかった時間(分)の表示: 45分 / 2時間 / 1時間15分
  function dur(t) {
    if (t < 60) return t + '分';
    return Math.floor(t / 60) + '時間' + (t % 60 ? (t % 60) + '分' : '');
  }
  // 時刻(0時からの分)の表示: 9時5分 / 10時(分に0を付けない。2026-12-16 先生の指示)
  function clock(t) { return Math.floor(t / 60) + '時' + (t % 60 ? (t % 60) + '分' : ''); }

  SPI.fmt = {
    dur: dur,
    clock: clock,
    int: comma,
    frac: frac,
    fracOf: fracOf,
    dec: dec,
    num: num,
    yen: function (f) { return num(f) + '円'; },
    decDigits: decDigits
  };
})(typeof window !== 'undefined' ? window : globalThis);
