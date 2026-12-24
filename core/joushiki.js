/* 一般常識の仕組み(2026-12-23)。「一般常識」を開いたときだけ、core/app.js が読みこむ(index.html には書かない)。
   - 問題は joushiki/<分野>/<単元ID>.js に置き、下の FILES に足す。読みこむ順 = 一覧に並ぶ順(分野は FIELDS の順)。
   - 4択(ア〜エ)、1回10問。選択肢の並びは毎回まぜる。
   - 生徒に出すのは、確認の記録(checked)が1つ以上あり、保留(horyu)でなく、期限(until)が過ぎていない問題だけ。
     確認の記録と保留の決まりは言語と同じ(core/gengo.js の GG.isOpen)。
   画面がなくても動く(テストから直接呼ぶ)。 */
(function (G) {
  var SPI = G.SPI = G.SPI || {};
  var GG = SPI.gengo;
  var JS = SPI.joushiki = {};

  JS.LETTERS = ['ア', 'イ', 'ウ', 'エ'];
  JS.COUNT = 10;      // 1回の問題の数
  JS.MISS_MAX = 5;    // 前にまちがえた問題を先に出す数の上限(ほかの問題が足りないときは、これをこえてよい)

  JS.FIELDS = [
    { id: 'kokugo', name: '国語' }, { id: 'shakai', name: '社会' }, { id: 'suugaku', name: '数学' },
    { id: 'eigo', name: '英語' }, { id: 'rika', name: '理科' }, { id: 'jiji', name: '時事' }
  ];
  // 問題のファイル。単元を足したら、ここに1行足す
  JS.FILES = [
    'joushiki/kokugo/yomi.js',
    'joushiki/kokugo/kaki.js',
    'joushiki/kokugo/jukugo.js',
    'joushiki/kokugo/kotowaza.js',
    'joushiki/kokugo/hinshi.js',
    'joushiki/kokugo/bungaku.js',
    'joushiki/shakai/chiri.js',
    'joushiki/shakai/nihonshi.js',
    'joushiki/shakai/sekaishi.js',
    'joushiki/shakai/seiji.js',
    'joushiki/shakai/keizai.js',
    'joushiki/eigo/hatsuon.js',
    'joushiki/eigo/eitango.js',
    'joushiki/eigo/eibunpou.js',
    'joushiki/eigo/eijukugo.js',
    'joushiki/eigo/gairaigo.js',
    'joushiki/rika/butsuri.js',
    'joushiki/rika/kagaku.js',
    'joushiki/rika/seibutsu.js',
    'joushiki/rika/chigaku.js'
  ];

  JS.units = [];
  JS.unitById = {};
  JS.addUnit = function (def) {
    if (JS.unitById[def.id]) return;   // 読みこみ直したときに2つ入らないように
    if (!JS.FIELDS.some(function (f) { return f.id === def.field; })) throw new Error('一般常識の分野の ID がちがう: ' + def.field);
    // big: 選択肢の字を大きくする / note: 結果の画面に出す一言(どちらも、ある単元だけ。2026-12-24 漢字の書きで足した)
    var u = { id: def.id, field: def.field, name: def.name, desc: def.desc, big: !!def.big, note: def.note || '', forms: def.forms, items: def.items, formByNo: {} };
    u.forms.forEach(function (f) { u.formByNo[f.form] = f; });
    u.items.forEach(function (it) { it.unit = u.id; });
    JS.units.push(u);
    JS.unitById[u.id] = u;
  };

  /* ---- 出せる問題。day は '2026-12-23' の形 ---- */
  // 期限が過ぎたか(期限の日までは出す)
  JS.isExpired = function (it, day) { return !!it.until && day > it.until; };
  JS.isOpen = function (it, day) { return GG.isOpen(it) && !JS.isExpired(it, day); };
  // 先生用の表示(期限切れ / 保留 / 未確認 / AIが確認 など)
  JS.stateText = function (it, day) { return (JS.isExpired(it, day) ? '期限切れ・' : '') + GG.stateText(it); };
  JS.available = function (u, all, day) {
    return u.items.filter(function (it) { return all || JS.isOpen(it, day); });
  };
  // 一覧に出す単元を、分野ごとにまとめる(問題のない単元・分野は出さない)
  JS.groups = function (all, day) {
    return JS.FIELDS.map(function (f) {
      return { field: f, units: JS.units.filter(function (u) { return u.field === f.id && JS.available(u, all, day).length; }) };
    }).filter(function (g) { return g.units.length; });
  };

  /* ---- 1回分の問題を選ぶ ----
     opt = { all, day, miss: [前にまちがえた番号(古い順)], seen: [出した番号(古い順)], count }
     1. 前にまちがえた問題を、古いものから5問まで先に出す。
     2. 残りは「まだ出していない問題」→「最近出していない問題」の順に選ぶ(最近 = 出せる問題の数の半分までの、新しく出したもの)。
     3. 足りないときは、まちがえた問題の残り(5問をこえてよい)→ 最近出した問題(古いものから)。
     2 の中では、この回にまだ少ない形から選ぶ(形がかたよらないように)。
     戻り値 = [{ item, miss: 前にまちがえた問題なら true }] */
  JS.planSession = function (u, rng, opt) {
    opt = opt || {};
    var pool = JS.available(u, opt.all, opt.day);
    var n = Math.min(opt.count || JS.COUNT, pool.length);
    var byId = {}; pool.forEach(function (it) { byId[it.id] = it; });
    var known = function (id) { return !!byId[id]; };
    var miss = (opt.miss || []).filter(known), seen = (opt.seen || []).filter(known);
    var recentN = Math.floor(pool.length / 2);
    var recent = recentN ? seen.slice(-recentN) : [];
    var isIn = function (list) { return function (it) { return list.indexOf(it.id) >= 0; }; };
    var out = miss.slice(0, Math.min(JS.MISS_MAX, n)).map(function (id) { return { item: byId[id], miss: true }; });

    var rest = [], formN = {};
    out.forEach(function (x) { formN[x.item.form] = (formN[x.item.form] || 0) + 1; });
    var others = pool.filter(function (it) { return !isIn(miss)(it); });
    var unseen = others.filter(function (it) { return !isIn(seen)(it); });
    var old = others.filter(function (it) { return isIn(seen)(it) && !isIn(recent)(it); });
    [unseen, old].forEach(function (tier) {
      tier = tier.slice();
      while (tier.length && out.length + rest.length < n) {
        var least = Math.min.apply(null, tier.map(function (it) { return formN[it.form] || 0; }));
        var it = rng.pick(tier.filter(function (x) { return (formN[x.form] || 0) === least; }));
        tier.splice(tier.indexOf(it), 1);
        formN[it.form] = (formN[it.form] || 0) + 1;
        rest.push({ item: it, miss: false });
      }
    });
    miss.slice(JS.MISS_MAX).forEach(function (id) { if (out.length + rest.length < n) out.push({ item: byId[id], miss: true }); });
    recent.forEach(function (id) { if (miss.indexOf(id) < 0 && out.length + rest.length < n) rest.push({ item: byId[id], miss: false }); });
    return out.concat(rng.shuffle(rest));
  };

  // 式と単位の表示(2026-12-24 理科で足した)。データの H₂O・Cu²⁺・m² を、下つき・上つきの字(sub・sup)に直し、
  // 式・数と単位(2H₂O・54km/h など)が行の境目で分かれないようにする。h は、esc したあとの文
  var UE = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻', UE2 = '0123456789+−', SHITA = '₀₁₂₃₄₅₆₇₈₉';
  JS.shiki = function (h) {
    return h.replace(/&[a-z0-9#]+;|[A-Za-z0-9Ωα.,/₀-₉⁰¹²³⁴-⁹⁺⁻]{2,}/g, function (s) {
      if (s.charAt(0) === '&' || /^[0-9.,]+$/.test(s)) return s;
      return '<span class="sk">' + s
        .replace(/[₀-₉]+/g, function (x) { return '<sub>' + x.replace(/./g, function (c) { return SHITA.indexOf(c); }) + '</sub>'; })
        .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, function (x) { return '<sup>' + x.replace(/./g, function (c) { return UE2.charAt(UE.indexOf(c)); }) + '</sup>'; }) + '</span>';
    });
  };
  // 英語の表示(2026-12-24 英語で足した)。英語のまとまりを lang="en" にし、ho・〔tel〕・part-time・発音記号が行の境目で分かれないようにする。
  // 〔 〕は下線(b〔oo〕k のように、語の一部でもよい)。kakko が true の形(強く読む所)では、〔 〕をそのまま出して太字にする。h は、esc したあとの文
  JS.eigo = function (h, kakko) {
    // 空所は、先に全角の空白にしておく(英文の途中でも、広い空所のまま出す)
    return h.replace(/\( +\)/g, '(　　)').replace(/&[a-z0-9#]+;|[A-Za-z0-9 .,!?'’$:;/()\-・〔〕\u00C0-\u02FF\u0370-\u03FF]+/g, function (s) {
      if (s.charAt(0) === '&' || !/[A-Za-zæð\u0111-\u03FF]/.test(s)) return s;
      var m = s.match(/^([\s)〕・,.:]*)([\s\S]*?)([\s(〔・,:]*)$/);   // 前後の空白・かっこ・「・」は、日本語の側に残す
      return m[1] + '<span lang="en" class="en">' + m[2].replace(/[^ ]+/g, function (t) {
        return /[\-・/〔(]/.test(t) && t.split('〔').length === t.split('〕').length ? '<span class="ew' + (/\/.+\//.test(t) ? ' ipa' : '') + '">' + t + '</span>' : t;
      }) + '</span>' + m[3];
    }).replace(/〔([^〔〕]*)〕/g, kakko ? '<strong class="ac">〔$1〕</strong>' : '<u class="gu">$1</u>')
      .replace(/\(　+\)/g, '<span class="ew">(　　)</span>').replace(/\n/g, '<br>');
  };
  // 生徒に見える文を HTML にする。式と単位を直すのは理科だけ、英語の表示は英語だけ
  JS.html = function (u, s, it) {
    if (u.field === 'eigo') return JS.eigo(GG.esc(s), !!(it && u.formByNo[it.form].kakko));
    return u.field === 'rika' ? JS.shiki(GG.esc(s)) : GG.esc(s);
  };

  // 問題文の HTML。形に問いの文(ask)があるとき(国語)は、「問いの文」と「例文」の2行にし、例文の〔 〕を下線にする。
  // 1問だけ問いの文がちがうときは、その問題の ask を使う(2026-12-24 熟語・四字熟語で足した)
  JS.textHtml = function (u, item) {
    var ask = item.ask || u.formByNo[item.form].ask;
    if (u.field === 'eigo') return ask ? '<span class="gi">' + JS.html(u, ask, item) + '</span><span class="gx">' + JS.html(u, item.q, item) + '</span>' : JS.html(u, item.q, item);
    return ask ? '<span class="gi">' + GG.esc(ask) + '</span><span class="gx">' + GG.mark(GG.esc(item.q)) + '</span>' : JS.html(u, item.q);
  };

  /* ---- 1問を画面用の形にする。正解の位置を先にくじで決め、残りの選択肢をまぜて並べる ---- */
  JS.build = function (item, rng) {
    var u = JS.unitById[item.unit];
    var others = rng.shuffle(item.others.map(function (o) { return o[0]; }));
    var k = rng.int(0, others.length);
    var labels = others.slice();
    labels.splice(k, 0, item.ans);
    return {
      id: item.id, unit: item.unit, form: item.form, item: item, name: u.formByNo[item.form].name,
      text: JS.textHtml(u, item), reibun: !!(item.ask || u.formByNo[item.form].ask), fig: item.fig || '',
      choices: labels.map(function (l, i) { return { label: JS.html(u, l, item), text: l, ok: i === k }; }),
      answerIndex: k, why: JS.html(u, item.why, item)
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
