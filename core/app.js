/* 画面・目安時間のバー・おかわり。問題の作り方は engine.js と units/、記録は store.js。 */
(function () {
  var SPI = window.SPI;
  var app = document.getElementById('app');
  var PORTAL = 'https://t-immr9.github.io/quiz-portal/';

  // localStorage が使えないとき(プライベートモードなど)は、その場かぎりの入れ物にする
  var LS = (function () {
    try { var k = 'spi-drill-test'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) {
      var m = {};
      return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
    }
  })();

  var S = null;       // 1回分(5問)の状態
  var timerId = null;

  function pad(x) { return (x < 10 ? '0' : '') + x; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

  /* ---- 単元の一覧 ---- */
  function renderHome() {
    stopTimer();
    S = null;
    var rec = SPI.store.load(LS);
    var h = '<header class="hero"><a href="' + PORTAL + '">← 数学演習室へ</a>' +
      '<h1>SPI <b>非言語</b>ドリル</h1>' +
      '<p>就職試験(SPI)の非言語の練習。1回5問・A〜E の5択。数値は毎回かわります。</p></header>' +
      '<div class="wrap"><p class="note">単元を選んでください。電卓は使わずに、筆算で解きましょう。</p><ul class="units">';
    SPI.units.forEach(function (u) {
      var r = rec.units[u.id];
      var rs = r && r.asked ? '<b>' + r.correct + '/' + r.asked + '</b><br>' + r.plays + '回' : 'まだ';
      h += '<li><button class="unit" data-act="start" data-u="' + u.id + '">' +
        '<span class="no">' + u.no + '</span>' +
        '<span><span class="nm">' + u.name + '</span><br><span class="ty">' + u.types.map(function (t) { return t.name; }).join('・') + '</span></span>' +
        '<span class="rec">' + rs + '</span></button></li>';
    });
    h += '</ul>';
    if (SPI.units.length < 13) h += '<p class="note" style="margin-top:14px">ほかの単元は、じゅんびしています。</p>';
    h += '<p class="note" style="margin-top:14px">記録(正答/問題数・回数)は、このブラウザに保存されます。おかわりの問題は数えません。</p></div>';
    app.innerHTML = h;
    window.scrollTo(0, 0);
  }

  /* ---- 1回(5問)を始める ---- */
  function startUnit(id, again) {
    var u = SPI.unitById[id];
    if (!u) return;
    if (!again) history.pushState({ spi: 'q' }, '');
    var rng = SPI.rng();
    S = { unit: u, rng: rng, plan: SPI.planSession(u, rng), i: 0, results: [] };
    showQuestion(false);
  }

  function showQuestion(isOkawari) {
    stopTimer();
    var type = S.plan[S.i];
    var q = SPI.build(type, S.rng);
    S.cur = { q: q, okawari: isOkawari, t0: Date.now(), done: false };
    var h = '<header class="top"><button class="back" data-act="quit">← やめる</button>' +
      '<div class="ttl">' + S.unit.no + ' ' + S.unit.name + '</div><div class="cnt">' + (S.i + 1) + ' / ' + S.plan.length + '</div></header>' +
      '<div class="wrap">' +
      '<div class="meta"><span class="tag">' + q.name + '</span>' + (isOkawari ? '<span class="okw">おかわり</span>' : '') + '</div>' +
      '<div class="timer" id="timer"><div class="bar"><i id="tbar"></i></div>' +
      '<div class="tl"><span id="tel">0秒</span><span class="msg" id="tmsg">目安 ' + q.time + '秒</span></div></div>' +
      '<p class="qtext">' + q.text + '</p><ol class="choices">';
    q.choices.forEach(function (c, i) {
      h += '<li><button class="ch" data-act="pick" data-i="' + i + '"><b>' + SPI.LETTERS[i] + '</b><span>' + c.label + '</span></button></li>';
    });
    h += '</ol><div id="fb"></div></div>';
    app.innerHTML = h;
    window.scrollTo(0, 0);
    tick();
    timerId = setInterval(tick, 250);
  }

  // 目安時間のバー(時間切れで止めはしない)
  function tick() {
    if (!S || !S.cur || S.cur.done) return;
    var el = (Date.now() - S.cur.t0) / 1000, lim = S.cur.q.time;
    var box = document.getElementById('timer');
    if (!box) return;
    var ratio = Math.max(0, 1 - el / lim);
    document.getElementById('tbar').style.width = (ratio * 100) + '%';
    document.getElementById('tel').textContent = Math.floor(el) + '秒';
    box.classList.toggle('low', ratio < 0.3);
    if (el > lim && !box.classList.contains('over')) {
      box.classList.add('over');
      document.getElementById('tmsg').textContent = '目安の時間をこえました(このまま解いてかまいません)';
    }
  }

  /* ---- 答えたとき ---- */
  function pick(i) {
    var cur = S.cur;
    if (!cur || cur.done) return;
    cur.done = true;
    stopTimer();
    var q = cur.q, c = q.choices[i], ok = c.ok;
    var sec = Math.max(1, Math.round((Date.now() - cur.t0) / 1000));
    var inTime = sec <= q.time;

    var btns = app.querySelectorAll('.ch');
    for (var k = 0; k < btns.length; k++) {
      btns[k].disabled = true;
      if (k === q.answerIndex) btns[k].classList.add('right');
      else if (k === i) btns[k].classList.add('wrong');
      else btns[k].classList.add('dim');
    }

    if (!cur.okawari) {
      SPI.store.answer(LS, S.unit.id, ok, today());
      S.results.push({ name: q.name, ok: ok, sec: sec, inTime: inTime, okawari: null });
    } else {
      S.results[S.results.length - 1].okawari = ok;
    }

    var last = S.i === S.plan.length - 1;
    var nextBtn = '<button class="btn" data-act="next">' + (last ? '結果を見る' : '次の問題へ') + '</button>';
    var steps = '<div class="box sol"><h3>' + (ok ? '解き方' : '正しい解き方') + '</h3>' +
      q.steps.map(function (s) { return '<div class="step">' + s + '</div>'; }).join('') + '</div>';
    var time = '<p class="time">かかった時間 ' + sec + '秒(目安 ' + q.time + '秒)' + (inTime ? '' : ' ・ 目安をこえました') + '</p>';
    var h;
    if (ok) {
      h = '<div class="fb ok"><h2>⭕ 正解!</h2>' + time + steps + nextBtn + '</div>';
    } else {
      h = '<div class="fb ng"><h2>✕ ざんねん。正解は ' + SPI.LETTERS[q.answerIndex] + ' です。</h2>' + time +
        '<div class="box why"><h3>' + SPI.LETTERS[i] + ' を選んだ人は、こう計算しています</h3>' +
        '<div class="calc">' + c.calc + '</div><p>' + c.point + '</p></div>' + steps +
        (cur.okawari ? nextBtn : '<button class="btn" data-act="okawari">おかわり(数値を変えてもう1問)</button>') + '</div>';
    }
    var fb = document.getElementById('fb');
    fb.innerHTML = h;
    setTimeout(function () { fb.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }

  function next() {
    if (S.i < S.plan.length - 1) { S.i++; showQuestion(false); return; }
    renderResult();
  }

  /* ---- 結果 ---- */
  function renderResult() {
    stopTimer();
    SPI.store.finish(LS, S.unit.id, today());
    var r = S.results;
    var okN = r.filter(function (x) { return x.ok; }).length;
    var inN = r.filter(function (x) { return x.inTime; }).length;
    var h = '<header class="top"><div class="ttl">' + S.unit.no + ' ' + S.unit.name + ' の結果</div></header><div class="wrap">' +
      '<div class="score"><div class="big">' + okN + '<small> / ' + r.length + ' 問 正解</small></div>' +
      '<div>目安の時間の中で答えた問題: ' + inN + ' / ' + r.length + '</div></div><ul class="rlist">';
    r.forEach(function (x, i) {
      var ok2 = x.okawari === null ? '' : '<br>おかわり ' + (x.okawari ? '⭕' : '✕');
      h += '<li><span class="mk ' + (x.ok ? 'o' : 'x') + '">' + (x.ok ? '⭕' : '✕') + '</span><span>' + (i + 1) + '. ' + x.name + '</span>' +
        '<span class="sm">' + x.sec + '秒' + ok2 + '</span></li>';
    });
    h += '</ul><button class="btn" data-act="again">もう1回(数値がかわります)</button>' +
      '<button class="btn sub" data-act="home">単元の一覧へ</button></div>';
    app.innerHTML = h;
    S.cur = null;
    window.scrollTo(0, 0);
  }

  /* ---- ボタン ---- */
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'start') startUnit(b.getAttribute('data-u'));
    else if (act === 'pick') pick(Number(b.getAttribute('data-i')));
    else if (act === 'next') next();
    else if (act === 'okawari') showQuestion(true);
    else if (act === 'again') startUnit(S.unit.id, true);
    else if (act === 'home') history.back();
    else if (act === 'quit') {
      if (confirm('やめますか?(答えた問題の記録は残ります)')) history.back();
    }
  });
  // スマホの「戻る」でも単元の一覧にもどる
  window.addEventListener('popstate', function () { renderHome(); });

  renderHome();
})();
