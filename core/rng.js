/* 乱数。種(seed)を決めると、同じ順で同じ数が出る(テスト・先生用ページで使う)。 */
(function (G) {
  var SPI = G.SPI = G.SPI || {};

  SPI.rng = function (seed) {
    if (seed == null) seed = Math.floor(Math.random() * 4294967296);
    var s = seed >>> 0;
    function next() { // mulberry32
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      seed: seed,
      next: next,
      int: function (a, b) { return a + Math.floor(next() * (b - a + 1)); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      shuffle: function (arr) {
        var a = arr.slice();
        for (var i = a.length - 1; i > 0; i--) {
          var j = Math.floor(next() * (i + 1));
          var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
