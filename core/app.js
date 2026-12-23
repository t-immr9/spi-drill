/* 画面・目安時間のバー・おかわり。問題の作り方は engine.js と units/(非言語)、gengo.js と gengo/(言語)、joushiki.js と joushiki/(一般常識)。記録は store.js。
   はじめの画面で「非言語」「言語」「一般常識」を切りかえる(言語は index.html#gengo、一般常識は index.html#joushiki)。
   一般常識は、開いたときだけ問題を読みこむ。
   index.html?all=1 は先生用: 言語の未確認・保留の問題も出す(2026-12-18)。 */
(function () {
  /* ★「一般常識」のタブを全員に見せるか。2026-12-23 に先生の「公開してよい」で true にした(公開中)。
     急いで隠したいときは false にする(index.html#joushiki で開いたときだけタブが出る)。変えるのはこの1か所だけ。 */
  var JOUSHIKI_KOUKAI = true;

  var SPI = window.SPI;
  var GG = SPI.gengo;
  var app = document.getElementById('app');
  var PORTAL = 'https://t-immr9.github.io/quiz-portal/';
  var ALL = /[?&]all=1(&|$)/.test(location.search);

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
  function mode() { return location.hash === '#gengo' ? 'gengo' : location.hash === '#joushiki' ? 'joushiki' : 'hi'; }
  function recText(r) { return r && r.asked ? '<b>' + r.correct + '/' + r.asked + '</b><br>' + r.plays + '回' : 'まだ'; }

  /* ---- 単元の一覧(非言語・言語) ---- */
  function renderHome() {
    stopTimer();
    S = null;
    app.classList.remove('long');
    var m = mode();
    if (m === 'joushiki') { renderJoushikiHome(); return; }
    var h = '<header class="hero"><a href="' + PORTAL + '">← 数学演習室へ</a>' +
      '<h1>SPI <b>' + (m === 'gengo' ? '言語' : '非言語') + '</b>ドリル</h1>' +
      '<p>' + (m === 'gengo' ? '就職試験(SPI)の言語(国語)の練習。1回5問。本番と同じ形の5択・6択です。'
        : '就職試験(SPI)の非言語の練習。1回5問・A〜E の5択。数値は毎回かわります。') + '</p></header>' +
      fieldNav(m) + '<div class="wrap">';
    if (m === 'gengo') h += gengoList();
    else h += hiList();
    h += '<p class="note" style="margin-top:14px">記録(正答/問題数・回数)は、このブラウザに保存されます。非言語と言語は別々に記録します。おかわりの問題は数えません。</p></div>';
    app.innerHTML = h;
    window.scrollTo(0, 0);
  }

  // 非言語・言語・一般常識の切りかえ。一般常識は、JOUSHIKI_KOUKAI が false のときは #joushiki で開いたときだけ出す
  function fieldNav(m) {
    var tabs = [['hi', '非言語'], ['gengo', '言語']];
    if (JOUSHIKI_KOUKAI || m === 'joushiki') tabs.push(['joushiki', '一般常識']);
    return '<nav class="field">' + tabs.map(function (t) {
      return '<button data-act="mode" data-m="' + t[0] + '" class="' + (m === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
    }).join('') + '</nav>';
  }

  function hiList() {
    var rec = SPI.store.load(LS);
    var h = '<p class="note">単元を選んでください。電卓は使わずに、筆算で解きましょう。</p><ul class="units">';
    SPI.units.forEach(function (u) {
      h += '<li><button class="unit" data-act="start" data-u="' + u.id + '">' +
        '<span class="no">' + u.no + '</span>' +
        '<span><span class="nm">' + u.name + '</span><br><span class="ty">' + u.types.map(function (t) { return t.name; }).join('・') + '</span></span>' +
        '<span class="rec">' + recText(rec.units[u.id]) + '</span></button></li>';
    });
    h += '</ul>';
    if (SPI.units.length < 13) h += '<p class="note" style="margin-top:14px">ほかの単元は、じゅんびしています。</p>';
    return h;
  }

  function gengoList() {
    var rec = SPI.gengoStore.load(LS);
    var h = ALL ? '<p class="note teacher">先生用の表示です(?all=1)。未確認・保留の問題も出します(問題の右上に印)。</p>' : '';
    h += '<p class="note">単元を選んでください。言語は、1問を短い時間で解くのが本番のこつです。</p><ul class="units">';
    GG.units.forEach(function (u) {
      var n = GG.available(u, ALL).length;
      if (!n) {
        h += '<li><button class="unit" disabled><span class="no">' + u.no + '</span>' +
          '<span><span class="nm">' + u.name + '</span></span><span class="rec">準備中</span></button></li>';
        return;
      }
      h += '<li><button class="unit" data-act="gstart" data-u="' + u.id + '">' +
        '<span class="no">' + u.no + '</span>' +
        '<span><span class="nm">' + u.name + '</span><br><span class="ty">' + u.forms.map(function (f) { return f.name; }).join('・') + '</span></span>' +
        '<span class="rec">' + recText(rec.units[u.id]) + '</span></button></li>';
    });
    return h + '</ul>' + aiNote();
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

  function startGengo(id, again) {
    var u = GG.unitById[id];
    if (!u) return;
    var rng = SPI.rng();
    var plan = GG.planSession(u, rng, { all: ALL, recent: SPI.gengoStore.recent(LS, u.id) });
    if (!plan.length) return;
    if (!again) history.pushState({ spi: 'q' }, '');
    S = { gengo: true, unit: u, rng: rng, plan: plan, i: 0, results: [], used: plan.map(function (it) { return it.id; }) };
    if (plan[0].passage) {
      // 長文(単元7): 1つの文章と5問。目安 6分のバーは5問を通して減る。スマホでは、はじめに文章を全画面で出す
      S.passage = plan[0].passage;
      S.t0 = Date.now();
      SPI.gengoStore.seen(LS, u.id, S.passage.id, GG.recentMax(u, ALL));
      showPassageQ(true);
      return;
    }
    showQuestion(false);
  }

  /* ---- 長文(単元7)の問い。幅の広い画面は左に文章・右に問い、スマホは「文章を見る」で文章を全画面に出す(2026-12-19 先生の承認) ---- */
  function mmss(sec) { return Math.floor(sec / 60) + '分' + pad(Math.floor(sec % 60)) + '秒'; }
  function showPassageQ(first) {
    stopTimer();
    var item = S.plan[S.i];
    var q = GG.build(item, S.rng);
    S.cur = { q: q, okawari: false, t0: Date.now(), done: false, letters: GG.LETTERS };
    app.classList.add('long');
    var h = '<header class="top"><button class="back" data-act="quit">← やめる</button>' +
      '<div class="ttl">言語 ' + S.unit.no + ' ' + S.unit.name + '</div><div class="cnt">' + (S.i + 1) + ' / ' + S.plan.length + '</div></header>' +
      '<div class="wrap cw' + (first ? ' open first' : '') + '" id="cw">' +
      '<section class="psg" id="psg"><div class="psg-h"><b>文章</b><span class="ptime" id="ptel"></span>' +
      '<button class="psg-x" data-act="psg-close" id="psgx">' + (first ? '問いへ進む' : '問いにもどる') + '</button></div>' +
      '<div class="psg-b" id="psgb">' + GG.passageHtml(S.passage, { now: q.target, basis: q.basis }) + '</div>' +
      '<button class="btn psg-go" data-act="psg-close">問いへ進む(5問)</button></section>' +
      '<div class="qa"><div class="meta"><span class="tag">' + q.name + '</span>' +
      (ALL ? '<span class="qid">' + q.id + mitei(q.item) + '</span>' : '') + '</div>' +
      '<div class="timer" id="timer"><div class="bar"><i id="tbar"></i></div>' +
      '<div class="tl"><span id="tel">0秒</span><span class="msg" id="tmsg">目安 6分(文章と5問)</span></div></div>' +
      '<button class="psg-open" data-act="psg-open">文章を見る' + (q.target.length ? '(聞いている所に色)' : '') + '</button>' +
      '<p class="qtext gq">' + q.text + '</p><ol class="choices">';
    q.choices.forEach(function (c, i) {
      h += '<li><button class="ch" data-act="pick" data-i="' + i + '"><b>' + GG.LETTERS[i] + '</b><span>' + c.label + '</span></button></li>';
    });
    h += '</ol><div id="fb"></div>' + qno(q) + '</div></div>';
    app.innerHTML = h;
    window.scrollTo(0, 0);
    if (!first) scrollPassage();
    tick();
    timerId = setInterval(tick, 250);
  }
  // 文章の中の、聞いている所(答えたあとは根拠の文)が見えるように動かす
  function scrollPassage() {
    var box = document.getElementById('psg');
    if (!box) return;
    var answered = document.getElementById('cw').classList.contains('answered');
    var el = box.querySelector(answered ? 'mark.bs' : '.now');
    if (!el) { box.scrollTop = 0; return; }
    var r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    box.scrollTop += r.top - b.top - box.clientHeight / 3;
  }
  function openPassage(open) {
    var cw = document.getElementById('cw');
    if (!cw) return;
    cw.classList.toggle('open', open);
    if (!open) { cw.classList.remove('first'); document.getElementById('psgx').textContent = '問いにもどる'; window.scrollTo(0, 0); }
    else setTimeout(scrollPassage, 0);
  }

  // 言語の問題番号を右下に小さく出す(生徒が「おかしい」と思ったときに番号を伝えてもらうため。2026-12-19 先生の指示)
  function qno(q) { return '<p class="qno">' + q.id + '</p>' + aiNote(); }
  // 言語の画面(単元の一覧・問題)に小さく出す1文(2026-12-22 先生の指示)
  function aiNote() { return '<p class="ainote">この問題はAIで作成・点検しています。おかしいと思ったら先生に知らせてください。</p>'; }
  // 先生用(?all=1): 生徒に出ない問題に「保留」「未確認」を付ける
  function mitei(item) { return GG.isOpen(item) ? '' : ' ' + GG.stateText(item); }

  function showQuestion(isOkawari, item) {
    stopTimer();
    var q, letters;
    if (S.passage) { showPassageQ(false); return; }
    if (S.gengo) {
      item = item || S.plan[S.i];
      q = GG.build(item, S.rng);
      SPI.gengoStore.seen(LS, S.unit.id, item.id, GG.recentMax(S.unit, ALL));
      letters = GG.LETTERS;
    } else {
      q = SPI.build(S.plan[S.i], S.rng);
      letters = SPI.LETTERS;
    }
    S.cur = { q: q, okawari: isOkawari, t0: Date.now(), done: false, letters: letters };
    var h = '<header class="top"><button class="back" data-act="quit">← やめる</button>' +
      '<div class="ttl">' + (S.gengo ? '言語 ' : '') + S.unit.no + ' ' + S.unit.name + '</div><div class="cnt">' + (S.i + 1) + ' / ' + S.plan.length + '</div></header>' +
      '<div class="wrap">' +
      '<div class="meta"><span class="tag">' + q.name + '</span>' + (isOkawari ? '<span class="okw">おかわり</span>' : '') +
      (S.gengo && ALL ? '<span class="qid">' + q.id + mitei(q.item) + '</span>' : '') + '</div>' +
      '<div class="timer" id="timer"><div class="bar"><i id="tbar"></i></div>' +
      '<div class="tl"><span id="tel">0秒</span><span class="msg" id="tmsg">目安 ' + q.time + '秒</span></div></div>' +
      '<p class="qtext' + (S.gengo ? ' gq' : '') + '">' + q.text + '</p><ol class="choices' + (q.wide ? ' six' : '') + '">';
    q.choices.forEach(function (c, i) {
      h += '<li><button class="ch" data-act="pick" data-i="' + i + '"><b>' + letters[i] + '</b><span>' + c.label + '</span></button></li>';
    });
    h += '</ol><div id="fb"></div>' + (S.gengo ? qno(q) : '') + '</div>';
    app.innerHTML = h;
    window.scrollTo(0, 0);
    tick();
    timerId = setInterval(tick, 250);
  }

  // 目安時間のバー(時間切れで止めはしない)
  function tick() {
    if (!S || !S.cur || S.cur.done) return;
    // 長文は、文章を読み始めてからの時間(5問を通して1本のバー)
    var el = (Date.now() - (S.passage ? S.t0 : S.cur.t0)) / 1000, lim = S.cur.q.time;
    var box = document.getElementById('timer');
    if (!box) return;
    var pt = document.getElementById('ptel');
    if (pt) pt.textContent = mmss(el) + ' / 目安 6分';
    if (S.passage) {
      var ratio2 = Math.max(0, 1 - el / lim);
      document.getElementById('tbar').style.width = (ratio2 * 100) + '%';
      document.getElementById('tel').textContent = mmss(el);
      box.classList.toggle('low', ratio2 < 0.3);
      if (el > lim && !box.classList.contains('over')) {
        box.classList.add('over');
        document.getElementById('tmsg').textContent = '目安の6分をこえました(このまま解いてかまいません)';
      }
      return;
    }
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
    if (S.joushiki) { pickJoushiki(i); return; }
    stopTimer();
    var q = cur.q, c = q.choices[i], ok = c.ok;
    var sec = Math.max(1, Math.round((Date.now() - cur.t0) / 1000));
    var inTime = sec <= q.time;
    if (S.passage) {
      var total = (Date.now() - S.t0) / 1000;
      inTime = total <= q.time;
      return pickPassage(i, q, sec, total, inTime);
    }

    var btns = app.querySelectorAll('.ch');
    for (var k = 0; k < btns.length; k++) {
      btns[k].disabled = true;
      if (k === q.answerIndex) btns[k].classList.add('right');
      else if (k === i) btns[k].classList.add('wrong');
      else btns[k].classList.add('dim');
    }

    var store = S.gengo ? SPI.gengoStore : SPI.store;
    if (!cur.okawari) {
      store.answer(LS, S.unit.id, ok, today());
      S.results.push({ name: q.name, ok: ok, sec: sec, inTime: inTime, okawari: null });
    } else {
      S.results[S.results.length - 1].okawari = ok;
    }

    var last = S.i === S.plan.length - 1;
    var nextBtn = '<button class="btn" data-act="next">' + (last ? '結果を見る' : '次の問題へ') + '</button>';
    var steps = S.gengo
      ? '<div class="box sol"><h3>正解の理由</h3><div class="why">' + q.why + '</div></div>'
      : '<div class="box sol"><h3>' + (ok ? '解き方' : '正しい解き方') + '</h3>' +
        q.steps.map(function (s) { return '<div class="step">' + s + '</div>'; }).join('') + '</div>';
    var time = '<p class="time">かかった時間 ' + sec + '秒(目安 ' + q.time + '秒)' + (inTime ? '' : ' ・ 目安をこえました') + '</p>';
    var h;
    if (ok) {
      h = '<div class="fb ok"><h2>⭕ 正解!</h2>' + time + steps + nextBtn + '</div>';
    } else {
      // どの選択肢を選んでも同じ表示(選んだ選択肢ごとの説明は出さない)
      var right = q.choices[q.answerIndex];
      var okwBtn = '<button class="btn" data-act="okawari">おかわり(数値を変えてもう1問)</button>';
      if (S.gengo) {
        // 言語のおかわり: 同じ形の別の問題。出せる問題がなければ次へ
        S.nextOkawari = cur.okawari ? null : GG.pickOkawari(S.unit, q.item, S.used, SPI.gengoStore.recent(LS, S.unit.id), S.rng, ALL);
        okwBtn = S.nextOkawari ? '<button class="btn" data-act="okawari">おかわり(同じ形の別の問題)</button>' : nextBtn;
      }
      h = '<div class="fb ng"><h2>✕ 不正解</h2>' +
        '<p class="ans">正解は <b>' + cur.letters[q.answerIndex] + '</b> ' + right.label + '</p>' + time + steps +
        (cur.okawari ? nextBtn : okwBtn) + '</div>';
    }
    var fb = document.getElementById('fb');
    fb.innerHTML = h;
    setTimeout(function () { fb.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }

  // 長文の答え: おかわりはなし。正解の理由と、文章の中の根拠の文(色を付ける)を出す
  function pickPassage(i, q, sec, total, inTime) {
    var ok = q.choices[i].ok;
    var btns = app.querySelectorAll('.ch');
    for (var k = 0; k < btns.length; k++) {
      btns[k].disabled = true;
      if (k === q.answerIndex) btns[k].classList.add('right');
      else if (k === i) btns[k].classList.add('wrong');
      else btns[k].classList.add('dim');
    }
    SPI.gengoStore.answer(LS, S.unit.id, ok, today());
    S.results.push({ name: q.name, ok: ok, sec: sec, inTime: inTime, okawari: null });
    var cw = document.getElementById('cw');
    cw.classList.add('answered');
    var last = S.i === S.plan.length - 1;
    var basis = '<div class="box basis"><h3>文章の中の根拠(文章に色を付けました)</h3>' +
      q.basis.map(function (b) { return '<p>' + GG.passageHtml({ paras: [b] }) .replace(/^<p>|<\/p>$/g, '') + '</p>'; }).join('') +
      '<button class="psg-open" data-act="psg-open">文章で根拠を見る</button></div>';
    var h = '<div class="fb ' + (ok ? 'ok' : 'ng') + '"><h2>' + (ok ? '⭕ 正解!' : '✕ 不正解') + '</h2>' +
      (ok ? '' : '<p class="ans">正解は <b>' + GG.LETTERS[q.answerIndex] + '</b> ' + q.choices[q.answerIndex].label + '</p>') +
      '<p class="time">この問い ' + sec + '秒 ・ 読み始めてから ' + mmss(total) + '(目安 6分)' + (inTime ? '' : ' ・ 目安をこえました') + '</p>' +
      '<div class="box sol"><h3>正解の理由</h3><div class="why">' + q.why + '</div></div>' + basis +
      '<button class="btn" data-act="next">' + (last ? '結果を見る' : '次の問題へ') + '</button></div>';
    var fb = document.getElementById('fb');
    fb.innerHTML = h;
    scrollPassage();
    setTimeout(function () { fb.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }

  function okawari() {
    if (!S.gengo) { showQuestion(true); return; }
    var it = S.nextOkawari;
    if (!it) { next(); return; }
    S.nextOkawari = null;
    S.used.push(it.id);
    showQuestion(true, it);
  }

  function next() {
    if (S.joushiki) { nextJoushiki(); return; }
    if (S.i < S.plan.length - 1) { S.i++; showQuestion(false); return; }
    renderResult();
  }

  /* ---- 結果 ---- */
  function renderResult() {
    stopTimer();
    app.classList.remove('long');
    (S.gengo ? SPI.gengoStore : SPI.store).finish(LS, S.unit.id, today());
    var r = S.results;
    var okN = r.filter(function (x) { return x.ok; }).length;
    var inN = r.filter(function (x) { return x.inTime; }).length;
    var h = '<header class="top"><div class="ttl">' + (S.gengo ? '言語 ' : '') + S.unit.no + ' ' + S.unit.name + ' の結果</div></header><div class="wrap">' +
      '<div class="score"><div class="big">' + okN + '<small> / ' + r.length + ' 問 正解</small></div>' +
      '<div>目安の時間の中で答えた問題: ' + inN + ' / ' + r.length + '</div></div><ul class="rlist">';
    r.forEach(function (x, i) {
      var ok2 = x.okawari === null ? '' : '<br>おかわり ' + (x.okawari ? '⭕' : '✕');
      h += '<li><span class="mk ' + (x.ok ? 'o' : 'x') + '">' + (x.ok ? '⭕' : '✕') + '</span><span>' + (i + 1) + '. ' + x.name + '</span>' +
        '<span class="sm">' + x.sec + '秒' + ok2 + '</span></li>';
    });
    h += '</ul><button class="btn" data-act="again">' + (S.gengo ? 'もう1回(別の問題が出ます)' : 'もう1回(数値がかわります)') + '</button>' +
      '<button class="btn sub" data-act="home">単元の一覧へ</button></div>';
    app.innerHTML = h;
    S.cur = null;
    window.scrollTo(0, 0);
  }

  /* ==== 一般常識(2026-12-23) ====
     4択・1回10問。目安時間のバーはない。前にまちがえた問題を先に出し、この回にまちがえた問題は最後にもう一度(1回ずつ)出す。
     点数と記録は、はじめの10問だけでつける(まちがい直しは数えない)。 */
  var jState = '';   // '' まだ / 'loading' / 'ready' / 'error'
  function loadScript(src, ok, ng) {
    var s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = function () { s.remove(); ng(); };
    document.head.appendChild(s);
  }
  // core/joushiki.js → joushiki/ の問題、の順に読みこむ。終わったら(ほかの画面に移っていなければ)一覧を出す
  function loadJoushiki() {
    if (jState) return;   // 失敗したときは、勝手にやり直さず「もう一度読みこむ」ボタンを出す
    jState = 'loading';
    var end = function (st) { jState = st; if (!S && mode() === 'joushiki') renderHome(); };
    var ng = function () { end('error'); };
    var files = function (i) {
      var list = SPI.joushiki.FILES;
      if (i >= list.length) { end('ready'); return; }
      loadScript(list[i], function () { files(i + 1); }, ng);
    };
    if (SPI.joushiki) files(0);
    else loadScript('core/joushiki.js', function () { files(0); }, ng);
  }

  function renderJoushikiHome() {
    loadJoushiki();
    var h = '<header class="hero"><a href="' + PORTAL + '">← 数学演習室へ</a><h1><b>一般常識</b>ドリル</h1>' +
      '<p>就職試験の一般常識の練習。1回10問の4択です。</p></header>' + fieldNav('joushiki') + '<div class="wrap">';
    if (jState === 'ready') h += joushikiList();
    else if (jState === 'error') h += '<p class="note">問題を読みこめませんでした。電波のよい所で、もう一度ためしてください。</p><button class="btn" data-act="jreload">もう一度読みこむ</button>';
    else h += '<p class="note">問題を読みこんでいます…</p>';
    app.innerHTML = h + '</div>';
    window.scrollTo(0, 0);
  }

  function joushikiList() {
    var JS = SPI.joushiki, day = today(), rec = SPI.joushikiStore.load(LS);
    var h = ALL ? '<p class="note teacher">先生用の表示です(?all=1)。未確認・保留・期限切れの問題も出します(問題の右上に印)。</p>' : '';
    var gs = JS.groups(ALL, day);
    h += '<p class="note">' + (gs.length ? '単元を選んでください。まちがえた問題は、正解するまで、次の回にまた出ます。' : 'いま出せる問題はありません。') + '</p>';
    gs.forEach(function (g) {
      h += '<h2 class="fname">' + g.field.name + '</h2><ul class="units">';
      g.units.forEach(function (u) {
        var ids = JS.available(u, ALL, day).map(function (it) { return it.id; });
        var n = SPI.joushikiStore.miss(LS, u.id).filter(function (id) { return ids.indexOf(id) >= 0; }).length;
        h += '<li><button class="unit" data-act="jstart" data-u="' + u.id + '"><span><span class="nm">' + u.name + '</span><br><span class="ty">' + u.desc + '</span>' +
          (n ? '<br><span class="ty jmiss">まちがい直し ' + n + '問</span>' : '') + '</span>' +
          '<span class="rec">' + recText(rec.units[u.id]) + '</span></button></li>';
      });
      h += '</ul>';
    });
    return h + '<p class="note" style="margin-top:14px">記録(正答/問題数・回数)は、このブラウザに保存されます。非言語・言語とは別に記録します。まちがい直しは数えません。</p>' + aiNote();
  }

  function startJoushiki(id, again) {
    var JS = SPI.joushiki, st = SPI.joushikiStore, u = JS && JS.unitById[id];
    if (!u) return;
    var rng = SPI.rng();
    var plan = JS.planSession(u, rng, { all: ALL, day: today(), miss: st.miss(LS, id), seen: st.recent(LS, id) });
    if (!plan.length) return;
    if (!again) history.pushState({ spi: 'q' }, '');
    // redo: この回にまちがえた問題(results の番号)。at: まちがい直しの何問目か(はじめの10問のあいだは -1)
    S = { joushiki: true, unit: u, rng: rng, plan: plan, i: 0, results: [], redo: [], at: -1 };
    showJoushiki();
  }

  function showJoushiki() {
    var JS = SPI.joushiki, redo = S.at >= 0;
    var p = S.plan[redo ? S.redo[S.at] : S.i], q = JS.build(p.item, S.rng);
    if (!redo) SPI.joushikiStore.seen(LS, S.unit.id, q.id, S.unit.items.length);
    S.cur = { q: q, done: false };
    var h = '<header class="top"><button class="back" data-act="quit">← やめる</button><div class="ttl">' + S.unit.name + '</div>' +
      '<div class="cnt">' + (redo ? '直し ' + (S.at + 1) + ' / ' + S.redo.length : (S.i + 1) + ' / ' + S.plan.length) + '</div></header>' +
      '<div class="wrap"><div class="meta"><span class="tag">' + q.name + '</span>' +
      (redo ? '<span class="okw">まちがい直し</span>' : p.miss ? '<span class="okw">前にまちがえた問題</span>' : '') +
      (ALL ? '<span class="qid">' + q.id + ' ' + JS.stateText(q.item, today()) + '</span>' : '') + '</div>' +
      '<div class="qtext' + (q.reibun ? ' gq rb' : '') + '">' + q.text + (q.fig ? '<div class="zubox">' + q.fig + '</div>' : '') + '</div><ol class="choices' + (S.unit.big ? ' big' : '') + '">';
    q.choices.forEach(function (c, i) {
      h += '<li><button class="ch" data-act="pick" data-i="' + i + '"><b>' + JS.LETTERS[i] + '</b><span>' + c.label + '</span></button></li>';
    });
    app.innerHTML = h + '</ol><div id="fb"></div>' + qno(q) + '</div>';
    window.scrollTo(0, 0);
  }

  function pickJoushiki(i) {
    var q = S.cur.q, ok = q.choices[i].ok, redo = S.at >= 0, st = SPI.joushikiStore;
    [].forEach.call(app.querySelectorAll('.ch'), function (b, k) {
      b.disabled = true;
      b.classList.add(k === q.answerIndex ? 'right' : k === i ? 'wrong' : 'dim');
    });
    if (redo) {
      S.results[S.redo[S.at]].redo = ok;
    } else {
      st.answer(LS, S.unit.id, ok, today());
      st.mark(LS, S.unit.id, q.id, ok);
      S.results.push({ name: q.name, ok: ok, redo: null });
      if (!ok) S.redo.push(S.i);
      if (S.i === S.plan.length - 1) st.finish(LS, S.unit.id, today());
    }
    var toRedo = !redo && S.i === S.plan.length - 1 && S.redo.length > 0;
    var last = redo ? S.at === S.redo.length - 1 : S.i === S.plan.length - 1 && !S.redo.length;
    var h = '<div class="fb ' + (ok ? 'ok' : 'ng') + '"><h2>' + (ok ? '⭕ 正解!' : '✕ 不正解') + '</h2>' +
      (ok ? '' : '<p class="ans' + (S.unit.big ? ' big' : '') + '">正解は <b>' + SPI.joushiki.LETTERS[q.answerIndex] + '</b> ' + q.choices[q.answerIndex].label + '</p>') +
      '<div class="box sol"><h3>正解の理由</h3><div class="why">' + q.why + '</div></div>' +
      (ok ? '' : '<p class="time">' + (redo ? '次に開いたときに、また出ます。' : 'この問題は、最後にもう一度出ます。') + '</p>') +
      '<button class="btn" data-act="next">' + (toRedo ? 'まちがい直しへ(' + S.redo.length + '問)' : last ? '結果を見る' : '次の問題へ') + '</button></div>';
    var fb = document.getElementById('fb');
    fb.innerHTML = h;
    setTimeout(function () { fb.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }

  function nextJoushiki() {
    if (S.at < 0 && S.i < S.plan.length - 1) { S.i++; showJoushiki(); return; }
    if (S.at < S.redo.length - 1) { S.at++; showJoushiki(); return; }
    resultJoushiki();
  }

  function resultJoushiki() {
    var r = S.results, okN = r.filter(function (x) { return x.ok; }).length, okR = r.filter(function (x) { return x.redo; }).length;
    var h = '<header class="top"><div class="ttl">' + S.unit.name + ' の結果</div></header><div class="wrap">' +
      '<div class="score"><div class="big">' + okN + '<small> / ' + r.length + ' 問 正解</small></div>' +
      '<div>' + (S.redo.length ? 'まちがい直し: ' + S.redo.length + '問中 ' + okR + '問 正解' : 'まちがいはありませんでした') + '</div></div><ul class="rlist">';
    r.forEach(function (x, i) {
      h += '<li><span class="mk ' + (x.ok ? 'o' : 'x') + '">' + (x.ok ? '⭕' : '✕') + '</span><span>' + (i + 1) + '. ' + x.name + '</span>' +
        '<span class="sm">' + (x.redo === null ? '' : '直し ' + (x.redo ? '⭕' : '✕')) + '</span></li>';
    });
    h += '</ul>' + (S.unit.note ? '<p class="jnote">' + S.unit.note + '</p>' : '') +
      (S.redo.length ? '<p class="note" style="margin-top:14px">まちがえた問題は、次に開いたときにも出ます。</p>' : '') +
      '<button class="btn" data-act="again">もう1回</button><button class="btn sub" data-act="home">単元の一覧へ</button></div>';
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
    else if (act === 'gstart') startGengo(b.getAttribute('data-u'));
    else if (act === 'jstart') startJoushiki(b.getAttribute('data-u'));
    else if (act === 'jreload') { jState = ''; renderHome(); }
    else if (act === 'mode') {
      // 非言語・言語・一般常識の切りかえ(「戻る」の履歴は増やさない)
      var to = b.getAttribute('data-m');
      history.replaceState(null, '', location.pathname + location.search + (to === 'hi' ? '' : '#' + to));
      renderHome();
    }
    else if (act === 'pick') pick(Number(b.getAttribute('data-i')));
    else if (act === 'next') next();
    else if (act === 'okawari') okawari();
    else if (act === 'psg-open') openPassage(true);
    else if (act === 'psg-close') openPassage(false);
    else if (act === 'again') { if (S.joushiki) startJoushiki(S.unit.id, true); else if (S.gengo) startGengo(S.unit.id, true); else startUnit(S.unit.id, true); }
    else if (act === 'home') history.back();
    else if (act === 'quit') {
      if (confirm('やめますか?(答えた問題の記録は残ります)')) history.back();
    }
  });
  // スマホの「戻る」でも単元の一覧にもどる
  window.addEventListener('popstate', function () { renderHome(); });

  renderHome();
})();
