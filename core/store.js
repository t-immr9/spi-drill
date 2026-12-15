/* 記録の保存。保存名は spi-drill- で始める。公開したあとは保存名も形も変えない(足すだけ)。
   localStorage['spi-drill-records'] = { v: 1, units: { sonneki: { plays, asked, correct, last } } } */
(function (G) {
  var SPI = G.SPI = G.SPI || {};
  var KEY = 'spi-drill-records';

  function empty() { return { v: 1, units: {} }; }

  function load(ls) {
    var raw = null;
    try { raw = ls.getItem(KEY); } catch (e) { return empty(); }
    if (!raw) return empty();
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object' || !o.units || typeof o.units !== 'object') throw new Error('形が違う');
      return o;
    } catch (e) {
      // こわれた記録は消さずに取っておき、はじめからにする
      try { ls.setItem(KEY + '_broken', raw); ls.removeItem(KEY); } catch (e2) { /* 保存できなくても続ける */ }
      return empty();
    }
  }

  function save(ls, rec) {
    try { ls.setItem(KEY, JSON.stringify(rec)); return true; } catch (e) { return false; }
  }

  function unitRec(rec, id) {
    if (!rec.units[id]) rec.units[id] = { plays: 0, asked: 0, correct: 0, last: null };
    return rec.units[id];
  }

  SPI.STORE_KEY = KEY;
  SPI.store = {
    load: load,
    save: save,
    // 1回目の答え(おかわりは呼ばない)
    answer: function (ls, unitId, ok, day) {
      var rec = load(ls), u = unitRec(rec, unitId);
      u.asked += 1;
      if (ok) u.correct += 1;
      u.last = day;
      save(ls, rec);
      return u;
    },
    // 5問目が終わったとき
    finish: function (ls, unitId, day) {
      var rec = load(ls), u = unitRec(rec, unitId);
      u.plays += 1;
      u.last = day;
      save(ls, rec);
      return u;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
