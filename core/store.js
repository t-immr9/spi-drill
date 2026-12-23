/* 記録の保存。保存名は spi-drill- で始める。公開したあとは保存名も形も変えない(足すだけ)。
   非言語: localStorage['spi-drill-records']       = { v: 1, units: { sonneki: { plays, asked, correct, last } } }
   言語:   localStorage['spi-drill-gengo-records'] = { v: 1, units: { douigo: { plays, asked, correct, last, recent: [問題の番号] } } }
   (2026-12-18 言語を足したとき、同じ仕組みで保存名だけ分けた)
   一般常識: localStorage['spi-drill-joushiki-records'] = { v: 1, units: { chiri: { plays, asked, correct, last, recent: [出した問題の番号], miss: [まちがえた問題の番号] } } }
   (2026-12-23。recent は出した問題すべて(新しいものが後ろ)、miss は最初の答えで正解するまで残る(古いものが前)) */
(function (G) {
  var SPI = G.SPI = G.SPI || {};

  function makeStore(KEY) {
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

    return {
      key: KEY,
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
      },
      // 言語: 出した問題の番号を覚える(新しいものが後ろ。max をこえたら古いものから消す)
      seen: function (ls, unitId, qid, max) {
        var rec = load(ls), u = unitRec(rec, unitId);
        var r = Array.isArray(u.recent) ? u.recent.filter(function (x) { return x !== qid; }) : [];
        r.push(qid);
        while (r.length > max) r.shift();
        u.recent = r;
        save(ls, rec);
        return r;
      },
      recent: function (ls, unitId) {
        var u = load(ls).units[unitId];
        return u && Array.isArray(u.recent) ? u.recent : [];
      },
      // 一般常識: まちがえた問題の番号を覚える。最初の答えで正解したら消す
      mark: function (ls, unitId, qid, ok) {
        var rec = load(ls), u = unitRec(rec, unitId);
        var m = Array.isArray(u.miss) ? u.miss.filter(function (x) { return x !== qid; }) : [];
        if (!ok) m.push(qid);
        u.miss = m;
        save(ls, rec);
        return m;
      },
      miss: function (ls, unitId) {
        var u = load(ls).units[unitId];
        return u && Array.isArray(u.miss) ? u.miss : [];
      }
    };
  }

  SPI.STORE_KEY = 'spi-drill-records';
  SPI.GENGO_STORE_KEY = 'spi-drill-gengo-records';
  SPI.JOUSHIKI_STORE_KEY = 'spi-drill-joushiki-records';
  SPI.store = makeStore(SPI.STORE_KEY);
  SPI.gengoStore = makeStore(SPI.GENGO_STORE_KEY);
  SPI.joushikiStore = makeStore(SPI.JOUSHIKI_STORE_KEY);
})(typeof window !== 'undefined' ? window : globalThis);
