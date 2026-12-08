/* 会計ドリル v2：データ（data/）を読んで画面を組み立てる。外部ライブラリなし */
(function () {
  "use strict";

  var app = document.getElementById("app");
  var hdr = document.getElementById("hdr");
  var cache = {};
  var S = { companies: null, packs: null, q: null, drill: null };
  var LAST_KEY = "kaikei-drill:last";

  // ---------- 小物 ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function getJSON(url) {
    if (!cache[url]) cache[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); });
    return cache[url];
  }
  function fmt(v) { if (v === null || v === undefined || v === "") return ""; v = +v || 0; return v < 0 ? "△" + Math.abs(v).toLocaleString("ja-JP") : v.toLocaleString("ja-JP"); }
  var CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳";
  var LETTERS = "ABCDEFGH";
  function saveLast(o) { try { localStorage.setItem(LAST_KEY, JSON.stringify(o)); } catch (e) {} }
  function readLast() { try { return JSON.parse(localStorage.getItem(LAST_KEY) || "null"); } catch (e) { return null; } }
  function go(h) { location.hash = h; }

  // ---------- データ ----------
  function loadCompanies() {
    if (S.companies) return Promise.resolve(S.companies);
    return getJSON("data/companies/index.json").then(function (idx) {
      return Promise.all(idx.companies.map(function (path) {
        var base = "data/companies/" + path + "/";
        return Promise.all([getJSON(base + "company.json"), getJSON(base + "questions.json")]).then(function (r) {
          var p = path.split("/");
          return { path: path, id: p[0], period: p[1], base: base, c: r[0], qs: r[1].questions || [] };
        }).catch(function () { return null; }); // 足りない会社は出さない
      }));
    }).then(function (list) { S.companies = list.filter(Boolean); return S.companies; });
  }
  function findCompany(id, period) {
    return loadCompanies().then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id && list[i].period === period) return list[i];
      throw new Error("not found");
    });
  }
  function tagline(e) {
    if (e.c.tagline) return e.c.tagline;
    var hs = (e.c.overview && e.c.overview.hotels) || [];
    return hs.map(function (h) { return h.name.replace(e.c.name, "").trim(); }).join("・");
  }

  // ---------- ヘッダー ----------
  function header(o) {
    var h = '<div class="hdr-in"><a class="logo" href="#/"><img src="assets/icon/icon.svg" alt=""><span>会計ドリル</span></a>';
    if (o.tabs) {
      h += '<nav class="tabs"><a href="#/" class="' + (o.tabs === "read" ? "on" : "") + '">決算書を読む</a><a href="#/basic" class="' + (o.tabs === "basic" ? "on" : "") + '">基礎トレーニング</a></nav>';
    }
    if (o.crumbs) h += '<div class="crumbs">' + o.crumbs.map(function (c, i) {
      var cls = i < o.crumbs.length - 1 && o.crumbs.length > 2 && i === 0 && !o.back ? ' class="hide-sm"' : "";
      var inner = o.back && i === 0 ? "<b>" + esc(c[0]) + "</b>" : esc(c[0]);
      return c[1] ? '<a href="' + c[1] + '"' + cls + ">" + inner + "</a>" : "<span" + cls + ">" + inner + "</span>";
    }).join("") + "</div>";
    if (o.prog) h += '<div class="prog"><div class="bar"><i style="width:' + (o.prog[0] / o.prog[1] * 100) + '%"></i></div><span>' + esc(o.prog[2]) + "</span></div>";
    h += '<span class="sp"></span>';
    if (o.back) h += '<a class="btn light" href="#/basic">一覧へ</a>';
    if (o.home) h += '<a class="btn light" href="#/">ホーム</a>';
    hdr.innerHTML = h + "</div>";
  }

  // ---------- ホーム ----------
  function viewHome() {
    header({ tabs: "read" });
    return loadCompanies().then(function (list) {
      var cards = list.map(function (e) {
        return '<a class="card co-card" href="#/c/' + e.id + "/" + e.period + '"><div class="lg"><img src="' + esc(e.c.logo) + '" alt="' + esc(e.c.name) + '"></div><h3>' + esc(e.c.name) + "</h3><p>" + esc(e.c.period) + "・" + e.qs.length + "問</p><p>" + esc(tagline(e)) + "</p></a>";
      }).join("");
      app.innerHTML = '<div class="wrap"><h2 class="sec-title">会社を選ぶ</h2><p class="sec-sub">会社の概略 → 実物の決算資料とその期の出来事 → 5問</p><div class="cards">' + cards + "</div>" +
        '<p class="credit">ロゴ：' + list.map(function (e) { return esc(e.c.name); }).join("、") + "（各社公式サイト）</p></div>";
    });
  }

  // ---------- 会社の概略 ----------
  function viewOverview(id, period) {
    return findCompany(id, period).then(function (e) {
      var c = e.c, o = c.overview || {};
      header({ crumbs: [["決算書を読む", "#/"], [c.name + "（" + c.period + "）"], ["会社の概略"]], home: true });
      var base = e.base;
      var nums = (o.segments || []).map(function (s) { return parseFloat(String(s.sales).replace(/[^0-9.]/g, "")) || 0; });
      var total = nums.reduce(function (a, b) { return a + b; }, 0) || 1;
      var h = '<div class="wrap">';
      h += '<div class="card ov-head"><img src="' + esc(c.logo) + '" alt="' + esc(c.name) + '"><div class="body"><h1>' + esc(c.name) + '</h1><p class="muted">' + esc(o.summary) + '</p></div><a class="btn primary lg" href="#/c/' + id + "/" + period + '/q/1">資料と問題へ →</a></div>';
      if (o.hotels && o.hotels.length) {
        h += '<div class="card" style="margin-top:24px"><div class="label">ホテル（' + o.hotels.length + "つ）</div><div class=\"hotels\">" + o.hotels.map(function (ht) {
          return '<div class="hotel">' + (ht.photo ? '<img src="' + esc(base + ht.photo) + '" alt="' + esc(ht.name) + '" loading="lazy">' : "") + '<div class="t"><b>' + esc(ht.name) + "</b><span>" + esc(ht.text) + "</span></div></div>";
        }).join("") + "</div></div>";
      }
      h += '<div class="ov-grid"><div class="stack">';
      if (o.scale) h += '<div class="card"><div class="label">規模（' + esc(c.period) + '・連結）</div><div class="scale">' + o.scale.map(function (s) { return "<div><span>" + esc(s.label) + "</span><b>" + esc(s.value) + "</b></div>"; }).join("") + "</div></div>";
      if (o.segments) h += '<div class="card"><div class="label">何で稼いでいるか（セグメント）</div><div class="seg">' + o.segments.map(function (s, i) {
        return "<span>" + esc(s.name) + '</span><div class="bar"><i style="width:' + Math.max(1, nums[i] / total * 100) + '%"></i></div><span class="v">売上' + esc(String(s.sales).replace("円", "")) + "・利益" + esc(String(s.profit).replace("円", "")) + "</span>";
      }).join("") + '</div><p class="faint small" style="margin-top:10px">' + esc(o.segments_note || "") + "</p></div>";
      h += '</div><div class="stack">';
      if (o.business_model) h += '<div class="card"><div class="label">持ち方（ビジネスモデル）</div><p>' + esc(o.business_model) + "</p></div>";
      if (o.shareholders) h += '<div class="card"><div class="label">大株主</div><table class="holders">' + o.shareholders.map(function (s) { return "<tr><td>" + esc(s[0]) + "</td><td>" + esc(s[1]) + "</td></tr>"; }).join("") + "</table></div>";
      if (o.watch) h += '<div class="card"><div class="label">これからの注目点</div><ul class="watch">' + o.watch.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></div>";
      h += "</div></div>";
      h += '<p class="credit">出典：<a href="' + esc(c.source.url) + '" target="_blank" rel="noopener">' + esc(c.source.title) + "</a>" +
        (o.shareholders_source ? "、大株主は" + esc(o.shareholders_source.replace(/\s*https?:\S+/, "")) : "") + "。写真・ロゴ：各社公式サイト</p></div>";
      app.innerHTML = h;
    });
  }

  // ---------- 資料ビューア ----------
  var CROP_L = 90, CROP_R = 1151; // ページ画像の左右の余白を切る（150dpi・1241px幅の前提）
  function pageGroups(c) {
    var order = ["BS", "PL", "CS", "概況", "サマリー"];
    var g = {};
    Object.keys(c.pages).forEach(function (k) {
      var p = c.pages[k];
      var t = p.tab || (/^bs/i.test(k) ? "BS" : /^pl/i.test(k) ? "PL" : /^cs/i.test(k) ? "CS" : k === "p1" ? "サマリー" : "概況");
      (g[t] = g[t] || []).push(k);
    });
    return order.filter(function (t) { return g[t]; }).concat(Object.keys(g).filter(function (t) { return order.indexOf(t) < 0; })).map(function (t) { return { tab: t, keys: g[t] }; });
  }
  function printedPage(label) { var m = /(\d+)ページ/.exec(label || ""); return m ? m[1] : ""; }
  function sourceLine(c, key) {
    var p = c.pages[key], t = c.source.title, i = t.indexOf(" ");
    var who = i > 0 ? t.slice(0, i) : "", doc = i > 0 ? t.slice(i + 1) : t;
    return '出典：<a href="' + esc(c.source.url) + '" target="_blank" rel="noopener">' + esc(who) + "『" + esc(doc) + "』" + esc(printedPage(p.label)) + "ページ</a>";
  }
  // メモは「項目名」と「前期の数字」のあいだの余白（ページ幅の約30〜62%）に置く。
  // 下 → 上 → 枠の中 の順に、ほかの枠・メモと重ならない場所を探す。
  var NOTE_X0 = 0.30, NOTE_X1 = 0.62;
  function placeNotes(list, W, H) {
    var boxes = list.filter(function (a) { return a.type !== "arrow"; }), placed = [];
    function hit(y0, y1, self) {
      if (y0 < 0 || y1 > H) return true;
      return boxes.some(function (b) { return b !== self && y1 > b.y && y0 < b.y + b.h; }) ||
        placed.some(function (r) { return y1 > r[0] && y0 < r[1]; });
    }
    return list.map(function (a) {
      if (!a.note) return null;
      if (a.nx !== undefined) return { x: a.nx, y: a.ny };
      var x = Math.max(a.x, W * NOTE_X0);
      if (x > W * NOTE_X1 - 120) x = a.x;
      var lines = Math.max(1, Math.ceil(a.note.length * 22 / (W * NOTE_X1 - x - 26)));
      var nh = lines * 30 + 14, below = a.y + a.h + 6, above = a.y - 6 - nh, y;
      if (!hit(below, below + nh, a)) y = below;
      else if (!hit(above, above + nh, a)) y = above;
      else y = a.y + (a.h - nh) / 2;
      placed.push([y, y + nh]);
      return { x: x, y: y, mw: W * NOTE_X1 - x };
    });
  }
  function pageHTML(base, c, key, anns) {
    var W = (c.page_size_px || [1241, 1755])[0], H = (c.page_size_px || [1241, 1755])[1];
    var p = c.pages[key], svg = "", notes = "";
    if (anns && anns.length) {
      var pos = placeNotes(anns, W, H);
      anns.forEach(function (a, i) {
        var col = a.color === "blue" ? "#2563EB" : "#E5341F";
        var fill = a.color === "blue" ? "rgba(37,99,235,.05)" : "rgba(229,52,31,.06)";
        if (a.type === "circle") svg += '<ellipse cx="' + (a.x + a.w / 2) + '" cy="' + (a.y + a.h / 2) + '" rx="' + (a.w / 2 + 6) + '" ry="' + (a.h / 2 + 6) + '" fill="none" stroke="' + col + '" stroke-width="4"/>';
        else if (a.type === "arrow") svg += '<line x1="' + a.x1 + '" y1="' + a.y1 + '" x2="' + a.x2 + '" y2="' + a.y2 + '" stroke="' + col + '" stroke-width="4" marker-end="url(#ah-' + (a.color === "blue" ? "b" : "r") + ')"/>';
        else svg += '<rect x="' + a.x + '" y="' + a.y + '" width="' + a.w + '" height="' + a.h + '" rx="4" fill="' + fill + '" stroke="' + col + '" stroke-width="4"/>';
        if (pos[i]) notes += '<div class="note' + (a.color === "blue" ? " blue" : "") + '" style="left:' + (pos[i].x / W * 100) + "%;top:" + (pos[i].y / H * 100) + "%" + (pos[i].mw ? ";max-width:" + (pos[i].mw / W * 100) + "%" : "") + '">' + esc(a.note) + "</div>";
      });
      svg = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none"><defs>' +
        '<marker id="ah-r" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="#E5341F"/></marker>' +
        '<marker id="ah-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="#2563EB"/></marker></defs>' + svg + "</svg>";
    }
    return '<div class="page" data-w="' + W + '"><img src="' + esc(base + p.file) + '" alt="' + esc(p.label) + '" width="' + W + '" height="' + H + '">' + svg + notes + "</div>";
  }
  function fitPages(root) {
    (root || document).querySelectorAll(".page").forEach(function (el) {
      el.style.setProperty("--pf", el.clientWidth / (+el.dataset.w || 1241));
    });
  }
  window.addEventListener("resize", function () { fitPages(); });

  // ---------- 資料と問題 ----------
  function viewQuestion(id, period, n) {
    return findCompany(id, period).then(function (e) {
      var c = e.c, qs = e.qs, q = qs[n - 1];
      if (!q) { go("#/c/" + id + "/" + period); return; }
      var key = e.path + "#" + n;
      if (!S.q || S.q.key !== key) S.q = { key: key, picked: [], answered: false, page: q.pages[0], zoom: false, hideNotes: false, tl: "timeline" };
      saveLast({ type: "read", path: e.path, n: n });
      header({ crumbs: [["読む練習", "#/c/" + id + "/" + period], [c.name + "（" + c.period + "）"]], prog: [n, qs.length, "問 " + n + " / " + qs.length], home: true });
      renderQuestion(e, q, n);
    });
  }
  function renderQuestion(e, q, n) {
    var st = S.q, c = e.c;
    app.innerHTML = '<div class="wrap"><div class="qa"><section class="card doc" id="doc"></section><div id="side"></div></div></div>';
    renderDoc(e, q, true);
    var side = document.getElementById("side");
    side.innerHTML = st.answered ? answeredHTML(e, q, n) : questionHTML(e, q, n);
    bindSide(e, q, n);
  }
  function renderDoc(e, q, scroll) {
    var st = S.q, c = e.c, doc = document.getElementById("doc");
    var groups = pageGroups(c);
    var cur = st.page;
    var grp = groups.filter(function (g) { return g.keys.indexOf(cur) >= 0; })[0] || groups[0];
    var annPages = st.answered ? Object.keys(q.annotations || {}) : [];
    var p = c.pages[cur];
    var h = '<div class="doc-top"><div class="ttl">' + esc(p.label.replace(/（.*$/, "")) + "<span>" + esc((/（(.*)）/.exec(p.label) || [])[1] || "") + '</span></div><span class="sp"></span><div class="seg-btns">' +
      groups.map(function (g) {
        var mark = g.keys.some(function (k) { return annPages.indexOf(k) >= 0; });
        return '<button class="tb' + (g === grp ? " on" : "") + (mark ? " mark" : "") + '" data-tab="' + esc(g.keys[0]) + '" data-keys="' + esc(g.keys.join(",")) + '">' + esc(g.tab) + "</button>";
      }).join("") + '<button class="tb" data-zoom="1">拡大</button></div></div>';
    if (grp.keys.length > 1) h += '<div class="subpages">ページ' + grp.keys.map(function (k) {
      var mark = annPages.indexOf(k) >= 0;
      return '<button class="tb' + (k === cur ? " on" : "") + (mark ? " mark" : "") + '" data-page="' + esc(k) + '">' + esc(printedPage(c.pages[k].label) || k) + "</button>";
    }).join("") + "</div>";
    if (st.answered && annPages.length) h += '<div class="subpages"><button class="tb" data-notes="1">' + (st.hideNotes ? "書き込みを表示" : "書き込みを隠す") + "</button>" + (annPages.indexOf(cur) < 0 ? '<span>赤い印のタブに書き込みがある</span>' : "") + "</div>";
    var anns = st.answered ? (q.annotations || {})[cur] : null;
    var Wp = 1241, wPct = Wp / (CROP_R - CROP_L) * 100;
    h += '<div class="doc-scroll' + (st.hideNotes ? " hide-notes" : "") + '" id="docScroll"><div style="width:' + wPct + "%;margin-left:-" + (CROP_L / Wp * wPct) + '%">' + pageHTML(e.base, c, cur, anns) + "</div></div>";
    h += '<p class="doc-src">' + sourceLine(c, cur) + "</p>";
    doc.innerHTML = h;
    fitPages(doc);
    var sc = document.getElementById("docScroll");
    if (scroll) {
      // 書き込み（答えのあと）か、この問題で使う行のあたりへ。解いている間は表のはじめから
      var target = 100;
      var a = anns && anns.length ? Math.min.apply(null, anns.map(function (x) { return x.y; })) : null;
      if (a !== null) target = Math.max(0, a - 260);
      sc.scrollTop = target * sc.clientWidth / (CROP_R - CROP_L);
    }
    doc.querySelectorAll("[data-tab]").forEach(function (b) {
      b.onclick = function () {
        var keys = b.dataset.keys.split(","), pick = keys[0];
        var pref = (st.answered ? Object.keys(q.annotations || {}) : q.pages).filter(function (k) { return keys.indexOf(k) >= 0; })[0];
        st.page = pref || pick; renderDoc(e, q, true);
      };
    });
    doc.querySelectorAll("[data-page]").forEach(function (b) { b.onclick = function () { st.page = b.dataset.page; renderDoc(e, q, true); }; });
    var nb = doc.querySelector("[data-notes]");
    if (nb) nb.onclick = function () { st.hideNotes = !st.hideNotes; renderDoc(e, q, false); };
    doc.querySelector("[data-zoom]").onclick = function () { openLightbox(e, q, cur, anns); };
  }
  function openLightbox(e, q, key, anns) {
    var lb = document.createElement("div");
    lb.className = "lightbox" + (S.q.hideNotes ? " hide-notes" : "");
    lb.innerHTML = '<div class="lb-bar"><b>' + esc(e.c.pages[key].label) + '</b><span class="sp"></span><button class="btn" type="button">閉じる</button></div><div class="lb-body">' + pageHTML(e.base, e.c, key, anns) + '</div><p class="doc-src" style="color:#fff">' + sourceLine(e.c, key).replace(/<a /, '<a style="color:#fff" ') + "</p>";
    document.body.appendChild(lb);
    fitPages(lb);
    function close() { lb.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(ev) { if (ev.key === "Escape") close(); }
    lb.querySelector("button").onclick = close;
    lb.addEventListener("click", function (ev) { if (ev.target === lb) close(); });
    document.addEventListener("keydown", onKey);
  }
  function qMeta(q, n) { return '<div class="q-meta">問 ' + n + "　" + esc(q.level) + "<span>|</span>" + esc(q.axis) + "</div>"; }
  function questionHTML(e, q, n) {
    var st = S.q;
    var h = '<section class="card q-card">' + qMeta(q, n) + '<h1 class="q-text">' + esc(q.question) + '</h1><div class="choices">' +
      q.choices.map(function (ch, i) {
        return '<button class="choice' + (st.picked.indexOf(i) >= 0 ? " sel" : "") + '" data-i="' + i + '"><span class="k">' + LETTERS[i] + "</span>" + esc(ch) + "</button>";
      }).join("") + "</div>";
    if (q.multi) h += '<div class="multi-row"><span class="muted small">当てはまるものを全部選んでから答え合わせ</span><span class="sp"></span><button class="btn primary" id="check"' + (st.picked.length ? "" : " disabled") + ">答え合わせ</button></div>";
    h += "</section>";
    h += timelineHTML(e);
    return h;
  }
  function timelineHTML(e) {
    var st = S.q, c = e.c, o = c.overview || {};
    var tabs = [];
    if (c.timeline && c.timeline.length) tabs.push(["timeline", "年表"]);
    if (o.summary || o.business_model) tabs.push(["about", "会社の説明"]);
    if (c.news && c.news.length) tabs.push(["news", "ニュース"]);
    if (!tabs.length) return "";
    if (!tabs.some(function (t) { return t[0] === st.tl; })) st.tl = tabs[0][0];
    var body = "";
    if (st.tl === "timeline") body = '<ul class="timeline">' + c.timeline.map(function (t) { return "<li><b>" + esc(t.date) + "</b>" + esc(t.text) + '<span class="src">' + esc(t.source || "") + "</span></li>"; }).join("") + "</ul>";
    else if (st.tl === "about") body = "<p>" + esc(o.summary || "") + '</p><p style="margin-top:10px">' + esc(o.business_model || "") + "</p>";
    else body = '<ul class="timeline">' + c.news.map(function (t) { return "<li><b>" + esc(t.date || "") + "</b>" + (t.url ? '<a href="' + esc(t.url) + '" target="_blank" rel="noopener">' + esc(t.text) + "</a>" : esc(t.text)) + '<span class="src">' + esc(t.source || "") + "</span></li>"; }).join("") + "</ul>";
    return '<section class="card tl-card"><div class="tl-head"><h2>この期に何があったか</h2><span class="sp"></span>' +
      tabs.map(function (t) { return '<button class="pill' + (t[0] === st.tl ? " on" : "") + '" data-tl="' + t[0] + '">' + t[1] + "</button>"; }).join("") + "</div>" + body + "</section>";
  }
  function isRight(q, picked) {
    var a = q.answer.slice().sort().join(","), p = picked.slice().sort().join(",");
    return a === p;
  }
  function answeredHTML(e, q, n) {
    var st = S.q, ok = isRight(q, st.picked), qs = e.qs;
    var ans = q.answer.map(function (i) { return LETTERS[i] + " " + q.choices[i]; }).join("、");
    var h = '<section class="card q-card"><div class="verdict"><b class="' + (ok ? "ok" : "ng") + '">' + (ok ? "正解" : "不正解") + '</b><span class="muted">問 ' + n + " / " + qs.length + "　" + esc(q.axis) + "</span></div>" +
      '<p class="q-small">' + esc(q.question) + "</p>";
    if (!ok) h += '<p style="margin:-6px 0 14px;font-weight:700">正解：' + esc(ans) + "</p>";
    h += '<div class="choices done">' + q.choices.map(function (ch, i) {
      var right = q.answer.indexOf(i) >= 0, picked = st.picked.indexOf(i) >= 0;
      var cls = right ? " right" : picked ? " wrong" : "";
      var tag = right && picked ? '<span class="tag" style="color:var(--green)">あなたの答え</span>' : right ? '<span class="tag" style="color:var(--green)">正解</span>' : picked ? '<span class="tag" style="color:var(--red)">あなたの答え</span>' : "";
      var nt = !tag && q.choice_notes && q.choice_notes[i] ? '<span class="nt">' + esc(q.choice_notes[i]) + "</span>" : "";
      return '<div class="choice' + cls + '"><span class="k">' + LETTERS[i] + "</span>" + esc(ch) + tag + nt + "</div>";
    }).join("") + "</div>";
    h += '<p class="expl">' + esc(q.explanation) + "</p>";
    if (q.terms && q.terms.length) h += '<div class="terms-title">用語メモ</div>' + q.terms.map(function (t) { return '<div class="term"><b>' + esc(t.term) + "</b>：" + esc(t.text) + "</div>"; }).join("");
    var last = n >= qs.length;
    h += '<div class="q-foot"><div class="dashes">' + qs.map(function (_, i) { return "<i class=\"" + (i < n ? "on" : "") + '"></i>'; }).join("") + '</div><span class="sp"></span>' +
      (q.figure ? '<button class="btn lg" id="fig">図で見る</button>' : "") +
      (last ? '<a class="btn lg" href="#/c/' + e.id + "/" + e.period + '">会社の概略へ</a><a class="btn primary lg" href="#/">ホームへ</a>'
        : '<a class="btn primary lg" href="#/c/' + e.id + "/" + e.period + "/q/" + (n + 1) + '">次の問題へ →</a>') + "</div></section>";
    return h;
  }
  function bindSide(e, q, n) {
    var st = S.q, side = document.getElementById("side");
    side.querySelectorAll("button.choice").forEach(function (b) {
      b.onclick = function () {
        var i = +b.dataset.i;
        if (q.multi) {
          var k = st.picked.indexOf(i);
          if (k >= 0) st.picked.splice(k, 1); else st.picked.push(i);
          b.classList.toggle("sel");
          var cb = document.getElementById("check"); if (cb) cb.disabled = !st.picked.length;
        } else { st.picked = [i]; answer(e, q, n); }
      };
    });
    var cb = document.getElementById("check");
    if (cb) cb.onclick = function () { if (st.picked.length) answer(e, q, n); };
    side.querySelectorAll("[data-tl]").forEach(function (b) {
      b.onclick = function () { st.tl = b.dataset.tl; side.querySelector(".tl-card").outerHTML = timelineHTML(e); bindSide(e, q, n); };
    });
  }
  function answer(e, q, n) {
    var st = S.q;
    st.answered = true;
    var ap = Object.keys(q.annotations || {});
    st.page = ap.indexOf(st.page) >= 0 ? st.page : (ap[0] || st.page);
    if (n < e.qs.length) saveLast({ type: "read", path: e.path, n: n + 1 });
    renderQuestion(e, q, n);
    window.scrollTo(0, 0);
  }

  // ---------- 基礎トレーニング（取引ドリル） ----------
  var Calc = window.DrillCalc;
  var TNAME = { pl: "PL", bs: "BS", dcf: "CS 直接法", icf: "CS 間接法" };
  var LINK_BADGE = { ni: "A", re: "A", ta: "B", tl: "B", cash: "C", end: "C", pti: "D", ipti: "D", dop: "E", iop: "E" };
  // 本の7つの手順（第2章1-③）
  var STEPS = [
    { t: "PLを書く", type: "table", tid: "pl" },
    { t: "つながりA", sub: "当期純利益 → 繰越利益剰余金", type: "link", L: "A" },
    { t: "BSを書く", sub: "つながりB：左右の合計が一致", type: "table", tid: "bs", L: "B" },
    { t: "直接法CSを書く", type: "table", tid: "dcf" },
    { t: "つながりC", sub: "CSの期末残高 ＝ BSの現金", type: "link", L: "C" },
    { t: "つながりD", sub: "税引前当期純利益を間接法の一番上へ", type: "link", L: "D" },
    { t: "間接法CSを書く", sub: "つながりE：営業CF計が一致", type: "table", tid: "icf", L: "E" }
  ];
  var STEP_TAB = ["PL", "A", "BS", "直接法", "C", "D", "間接法"];
  var TIDS = ["pl", "bs", "dcf", "icf"];
  // 表の切り替えタブ（狭い画面で1枚ずつ見せる）。bad[tid] があればその数を赤で出す
  function tableTabs(cur, bad) {
    return '<div class="ttabs" role="tablist">' + TIDS.map(function (t) {
      var n = bad && bad[t];
      return '<button role="tab" class="' + (t === cur ? "on" : "") + '" data-tab="' + t + '">' + TNAME[t] + (n ? '<i class="tn">' + n + "</i>" : "") + "</button>";
    }).join("") + "</div>";
  }
  function bindTabs(onPick) {
    var grid = app.querySelector(".g4");
    app.querySelectorAll(".ttabs [data-tab]").forEach(function (bt) {
      bt.onclick = function () {
        app.querySelectorAll(".ttabs [data-tab]").forEach(function (x) { x.classList.toggle("on", x === bt); });
        grid.setAttribute("data-on", bt.dataset.tab);
        if (onPick) onPick(bt.dataset.tab);
        var top = grid.getBoundingClientRect().top + window.scrollY - 130;
        if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
      };
    });
  }
  function keyTable(pack, k) {
    for (var i = 0; i < TIDS.length; i++) if (pack._T[TIDS[i]].some(function (r) { return r[0] === k; })) return TIDS[i];
    return "pl";
  }
  var BOOK_LINK = {
    A: "第2章1-①：PLの当期純利益は、BSの純資産の部の繰越利益剰余金につながる（つながりA）。",
    B: "第2章1-①：BSの左右の合計は一致する（つながりB）。",
    C: "第2章1-①：直接法CSの一番下の現金残高は、BSの現金及び預金と一致する（つながりC）。",
    D: "第2章1-①：間接法CSの一番上には、PLの税引前当期純利益が書き写される（つながりD）。",
    E: "第2章1-①：間接法CSと直接法CSの営業活動によるCF計は一致する（つながりE）。"
  };
  var LINK_DEF = {
    A: { lead: "PLの当期純利益が動いた分だけ、BSの繰越利益剰余金も動く。", from: ["PL", "当期純利益", "ni"], to: ["BS", "繰越利益剰余金", "re"], input: "re" },
    C: { lead: "直接法CSの一番下の現金期末残高は、BSの現金及び預金と同じ数字になる。", from: ["CS 直接法", "現金期末残高", "end"], to: ["BS", "現金及び預金", "cash"] },
    D: { lead: "PLの税引前当期純利益を、間接法CSの一番上に書き写す。", from: ["PL", "税引前当期純利益", "pti"], to: ["CS 間接法", "税引前当期純利益", "ipti"], input: "ipti" }
  };

  function loadPacks() {
    if (S.packs) return Promise.resolve(S.packs);
    return getJSON("data/basic/index.json").then(function (ix) {
      return Promise.all(ix.packs.map(function (id) {
        return getJSON("data/basic/" + id + ".json").then(function (p) { p._st = Calc.states(p); p._T = Calc.tables(p); return p; });
      }));
    }).then(function (list) { S.packs = list; return list; });
  }
  function findPack(id) {
    return loadPacks().then(function (list) {
      var p = list.filter(function (x) { return x.id === id; })[0];
      if (!p) throw new Error("取引パックが見つからない：" + id);
      return p;
    });
  }
  function isSheet(p) { return (p.style || ((p.period || 1) > 1 ? "sheet" : "steps")) === "sheet"; }
  function periodName(p) { return "第" + (p.period || 1) + "期"; }

  function parseNum(s) {
    if (s === undefined || s === null) return null;
    s = String(s).trim().replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 65248); }).replace(/[,，\s]/g, "");
    if (s === "") return null;
    var neg = /^[△▲\-−ー－]/.test(s);
    s = s.replace(/^[△▲\-−ー－+＋]/, "");
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return (neg ? -1 : 1) * parseFloat(s);
  }
  // 答え（空欄は「動かない」＝取引前の数字）
  function userVal(key, before) { var v = parseNum(S.drill.entries[key]); return v === null ? before[key] : v; }
  function uvals(before) { var o = {}; Object.keys(before).forEach(function (k) { o[k] = userVal(k, before); }); return o; }
  function tableKeys(pack) {
    var ks = [];
    ["pl", "bs", "dcf", "icf"].forEach(function (t) { pack._T[t].forEach(function (r) { if (r[0].charAt(0) !== "#") ks.push(r[0]); }); });
    return ks;
  }
  function wrongKeys(ctx) { return tableKeys(ctx.pack).filter(function (k) { return userVal(k, ctx.before) !== ctx.after[k]; }); }
  function tidyEntries() {
    var e = S.drill.entries;
    Object.keys(e).forEach(function (k) { var v = parseNum(e[k]); if (v !== null && !isNaN(v)) e[k] = fmt(v); });
  }
  function fmtU(v) { return isNaN(v) ? "？" : fmt(v); }
  function fmtD(v) { return isNaN(v) ? "？" : v > 0 ? "+" + fmt(v) : fmt(v); }

  // 一覧
  function viewBasicHome() {
    header({ tabs: "basic" });
    return loadPacks().then(function (list) {
      var rows = list.map(function (p, i) {
        var st = p._st, f = st[st.length - 1], s0 = st[0], cont = (p.period || 1) > 1;
        var stats = cont ? [["期首の現金", s0.cash], ["期首の総資産", s0.ta]] : [["当期純利益", f.ni], ["期末の総資産", f.ta]];
        return '<div class="per"><div class="per-main"><h3 class="per-t">' + esc(p.title) + '<span class="tag' + (cont ? " r" : "") + '">' + (cont ? "本をもとにした続き" : "本の問題") + "</span></h3>" +
          '<p class="per-s">' + esc(p.summary) + '</p><div class="per-chips">' +
          p.transactions.map(function (t) { return '<a href="#/drill/' + p.id + "/" + t.no + '">' + CIRCLED[t.no - 1] + esc(t.short) + "</a>"; }).join("") +
          '</div></div><div class="per-side"><div class="kv">' + stats.map(function (s) { return "<div>" + s[0] + " <b>" + fmt(s[1]) + "</b></div>"; }).join("") +
          '</div><a class="btn lg' + (i === 0 ? " k" : "") + '" href="#/drill/' + p.id + '/1">はじめる →</a></div></div>';
      }).join("");
      var made = list.filter(function (p) { return (p.period || 1) > 1; }).map(periodName);
      app.innerHTML = '<div class="wrap bt-home"><section class="box bt-main"><div class="lab">【基礎トレーニング】</div><h2 class="mh">取引を1つずつ、財務3表に書き込む</h2>' +
        '<p class="lead">『新版 財務3表一体理解法』（國貞克則）の勉強法どおり、1つの取引でPL・BS・CSがどう動くかを、7つの手順の順に書き込んで確かめる。単位は万円。</p>' +
        '<div class="pers">' + rows + "</div>" +
        (made.length ? '<p class="note">' + made.join("・") + "は本にない問題。本の考え方に沿って作り、すべての取引で5つのつながりが合うことを確かめている。</p>" : "") +
        "</section>" + stepsAside() + "</div>";
    });
  }
  function stepList(cur) {
    return '<ol class="stp">' + STEPS.map(function (s, i) {
      var cls = cur === undefined ? "" : i === cur ? "on" : i < cur ? "dn" : "";
      return '<li class="' + cls + '"' + (cur === undefined ? "" : ' data-step="' + i + '"') + "><i>" + (i + 1) + "</i><div>" + esc(s.t) + (s.sub ? "<small>" + esc(s.sub) + "</small>" : "") + "</div></li>";
    }).join("") + "</ol>";
  }
  function stepsAside() {
    return '<aside class="box bt-aside"><div class="lab">【7つの手順】<span class="sub">第2章1-③</span></div><p class="lead-s">どの取引も、この順番で考える。</p>' + stepList() +
      '<p class="note">PL → BS → CS の順に書き、あいだで3表のつながりA〜Eを確かめる。</p></aside>';
  }

  function viewDrill(id, n, check) {
    return findPack(id).then(function (pack) {
      var tx = pack.transactions[n - 1];
      if (!tx) { go("#/basic"); return; }
      var key = id + "#" + n;
      if (!S.drill || S.drill.key !== key) S.drill = { key: key, step: 0, entries: {}, checked: {}, hint: false, wrong: null, solved: false };
      var crumbs = [[pack.title], ["取引" + CIRCLED[n - 1]]];
      if (check && !isSheet(pack)) crumbs.push(["答え合わせ"]);
      header({ crumbs: crumbs, back: true });
      var ctx = { pack: pack, tx: tx, n: n, before: pack._st[n - 1], after: pack._st[n], last: n >= pack.transactions.length };
      if (isSheet(pack)) renderSheet(ctx);
      else if (check) renderCheck(ctx);
      else renderStep(ctx);
    });
  }

  // 表を組む。BSは本・実物の決算書と同じく、左に資産の部、右に負債・純資産の部を並べ、合計の行を下でそろえる
  // rowFn(r) は { cls, cells: [[html, tdのclass, colspan]] } を返す
  function layTable(ctx, tid, tcls, head, rowFn, noHead) {
    var rows = ctx.pack._T[tid], nc = head.length;
    function th(rs) { return head.map(function (x, i) { var c = [i === 0 && rs ? "rs" : "", x[1] || ""].join(" ").trim(); return "<th" + (c ? ' class="' + c + '"' : "") + ">" + x[0] + "</th>"; }).join(""); }
    function tds(o, rs) {
      return o.cells.map(function (c, i) {
        var k = [o.cls, c[1], i === 0 && rs ? "rs" : ""].filter(Boolean).join(" ");
        return "<td" + (k ? ' class="' + k + '"' : "") + (c[2] ? ' colspan="' + c[2] + '"' : "") + ">" + c[0] + "</td>";
      }).join("");
    }
    if (tid !== "bs") {
      return '<table class="tt ' + tcls + '">' + (noHead ? "" : "<thead><tr>" + th() + "</tr></thead>") + "<tbody>" + rows.map(function (r) { return "<tr>" + tds(rowFn(r)) + "</tr>"; }).join("") + "</tbody></table>";
    }
    var cut = 0;
    rows.forEach(function (r, i) { if (!cut && i > 0 && r[0] === "#") cut = i; });
    var L = rows.slice(0, cut).map(rowFn), R = rows.slice(cut).map(rowFn), blank = { cls: "bl", cells: [["", "", nc]] };
    while (L.length < R.length) L.splice(L.length - 1, 0, blank);
    while (R.length < L.length) R.splice(R.length - 1, 0, blank);
    var cols = "<colgroup>" + head.concat(head).map(function (x) { return '<col class="c-' + (x[1] || "x") + '">'; }).join("") + "</colgroup>";
    return '<table class="tt bs2 ' + tcls + '">' + cols + (noHead ? "" : "<thead><tr>" + th() + th(true) + "</tr></thead>") + "<tbody>" +
      L.map(function (o, i) { return "<tr>" + tds(o) + tds(R[i], true) + "</tr>"; }).join("") + "</tbody></table>";
  }
  function headRow(r, nc) { return { cls: "g" + r[0].slice(1), cells: [[esc(r[1]), "", nc]] }; }

  // 金額の欄：印刷された取引前の数字を二重線で消して、上に書き直す（紙の決算書に書き込む形）
  // o.input: 入力できる欄にする / o.ng: 赤い枠 / o.good: 赤丸
  function penCell(k, before, val, o) {
    var on = val !== "" && val !== null && val !== undefined;
    var cls = "cx" + (on ? " on" : "") + (o.ng ? " ng" : "") + (o.good ? " good" : "");
    var top = o.input
      ? '<input class="pen" inputmode="numeric" autocomplete="off" data-k="' + k + '" value="' + esc(val || "") + '"' + (o.readonly ? " readonly" : "") + ' aria-label="' + esc(o.label) + 'の取引後">'
      : '<b class="pw">' + (on ? esc(val) : "") + "</b>";
    var w = o.good ? ' style="--w:' + String(val).length + '"' : "";
    return "<" + (o.input ? "label" : "span") + ' class="' + cls + '"' + w + ">" + top + '<span class="pr">' + fmt(before) + "</span></" + (o.input ? "label" : "span") + ">";
  }
  // 赤ペン：ちがうときは✕と正しい数字（「動かない」）
  function redMark(ok, after, before) {
    return ok ? "" : '<span class="rx">✕</span><span class="rv">' + (after === before ? "動かない" : fmt(after)) + "</span>";
  }
  // 入力つきの表
  function inputTable(ctx, tid, o) {
    o = o || {};
    var d = S.drill, marks = !!o.reveal;
    var head = [["項目", "lb"], ["金額", "in"]];
    if (marks) head.push(["", "m"]);
    return layTable(ctx, tid, (o.compact ? "u" : "") + (marks ? " hasm" : ""), head, function (r) {
      var k = r[0];
      if (k.charAt(0) === "#") return headRow(r, head.length);
      var v = d.entries[k] || "", ok = userVal(k, ctx.before) === ctx.after[k];
      var cell = penCell(k, ctx.before[k], v, { input: true, readonly: o.readonly, label: r[1],
        ng: (o.ng && o.ng.indexOf(k) >= 0) || (marks && !ok), good: (marks || o.solved) && ok && !!v });
      var cells = [[esc(r[1]), "lb"], [cell, "pv"]];
      if (marks) cells.push([redMark(ok, ctx.after[k], ctx.before[k]), "m"]);
      return { cls: r[2] ? "tot" : "", cells: cells };
    });
  }
  function bindInputs(nextId, onChange) {
    var all = Array.prototype.slice.call(app.querySelectorAll("input[data-k]"));
    // 科目名をタップしても、その行の金額に書ける
    app.querySelectorAll("td.lb").forEach(function (td) {
      var inp = td.nextElementSibling && td.nextElementSibling.querySelector("input.pen");
      if (inp && !inp.readOnly) { td.classList.add("tap"); td.onclick = function () { inp.focus(); }; }
    });
    all.forEach(function (inp, i) {
      inp.oninput = function () {
        S.drill.entries[inp.dataset.k] = inp.value;
        inp.classList.remove("ng", "ok");
        inp.classList.toggle("filled", !!inp.value.trim());
        var cx = inp.closest(".cx");
        if (cx) {
          cx.classList.toggle("on", !!inp.value.trim()); cx.classList.remove("ng", "good");
          var m = cx.parentNode.nextElementSibling; if (m && m.classList.contains("m")) m.innerHTML = "";
        }
        if (onChange) onChange(inp.dataset.k);
      };
      inp.onblur = function () {
        var v = parseNum(inp.value);
        if (v !== null && !isNaN(v)) { inp.value = fmt(v); S.drill.entries[inp.dataset.k] = inp.value; }
      };
      inp.onkeydown = function (ev) {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        if (all[i + 1]) all[i + 1].focus();
        else { var b = document.getElementById(nextId); if (b) b.focus(); }
      };
    });
  }
  function txBox(ctx) {
    var t = ctx.tx, d = S.drill;
    return '<div class="lab">【取引' + CIRCLED[t.no - 1] + '】<span class="sub">' + periodName(ctx.pack) + "　" + t.no + " / " + ctx.pack.transactions.length + "</span></div>" +
      '<h1 class="txh">' + esc(t.title) + '</h1><p class="txp">' + esc(t.text) + "</p>";
  }
  function bookBox(text) { return text ? '<section class="box"><div class="lab">【本で学んだこと】</div><p class="quote">' + esc(text) + "</p></section>" : ""; }

  // 第1期：7つの手順
  function renderStep(ctx) {
    var d = S.drill, s = STEPS[d.step];
    var left = '<section class="box">' + txBox(ctx) + '<button class="lnk" id="hintBtn">' + (d.hint ? "ヒントを閉じる" : "ヒントを見る") + "</button>" +
      (d.hint ? '<p class="hint">' + esc(ctx.tx.hint) + "</p>" : "") + "</section>" +
      '<section class="box"><div class="lab">【7つの手順】</div>' + stepList(d.step) + "</section>";
    var strip = '<div class="ttabs st7" role="tablist">' + STEPS.map(function (x, i) {
      return '<button role="tab" data-step="' + i + '" class="' + (i === d.step ? "on" : d.checked[i] ? "dn" : "") + '"><b>' + (i + 1) + "</b>" + STEP_TAB[i] + "</button>";
    }).join("") + "</div>";
    var right = strip + (s.type === "table" ? tableStep(ctx, s) : linkStep(ctx, s));
    app.innerHTML = '<div class="wrap bt-step"><div class="bt-left">' + left + '</div><div class="bt-right">' + right + "</div></div>";
    document.getElementById("hintBtn").onclick = function () { d.hint = !d.hint; renderStep(ctx); };
    app.querySelectorAll("[data-step]").forEach(function (el) { el.onclick = function () { d.step = +el.dataset.step; renderStep(ctx); }; });
    var pv = document.getElementById("prev"); if (pv) pv.onclick = function () { d.step--; renderStep(ctx); };
    document.getElementById("chk").onclick = function () { tidyEntries(); d.checked[d.step] = true; renderStep(ctx); };
    document.getElementById("next").onclick = function () {
      tidyEntries();
      if (d.step < STEPS.length - 1) { d.step++; renderStep(ctx); window.scrollTo(0, 0); }
      else go("#/drill/" + ctx.pack.id + "/" + ctx.n + "/check");
    };
    if (s.type === "link" && LINK_DEF[s.L].input) {
      bindInputs("chk", function (k) {
        var el = document.getElementById("mv-" + k);
        if (el) el.textContent = fmtD(userVal(k, ctx.before) - ctx.before[k]);
      });
    } else bindInputs("next");
    if (!d.checked[d.step]) { var first = app.querySelector("input[data-k]"); if (first && window.innerWidth > 1000) first.focus({ preventScroll: true }); }
  }
  function stepHead(d, s, lead) {
    return '<div class="sh"><span class="k">手順' + (d.step + 1) + "</span><b>" + esc(s.t) + "</b>" + (lead ? '<span class="sub">' + esc(lead) + "</span>" : "") + "</div>";
  }
  function stepFoot(d, chkLabel, note) {
    var nx = d.step < STEPS.length - 1 ? "次へ：" + STEPS[d.step + 1].t + " →" : "4表で答え合わせ →";
    return '<div class="foot"><span class="sub">' + esc(note || "") + '</span><span class="sp"></span>' + (d.step > 0 ? '<button class="btn" id="prev">← 戻る</button>' : "") +
      '<button class="btn" id="chk">' + esc(chkLabel) + '</button><button class="btn k" id="next">' + esc(nx) + "</button></div>";
  }
  function tableStep(ctx, s) {
    var d = S.drill, checked = !!d.checked[d.step];
    var h = '<section class="box">' + stepHead(d, s, "動く数字だけ、タップして上に書き直す（元の数字は二重線で消える）。書かなかった数字は「動かない」として答え合わせする") + inputTable(ctx, s.tid, { reveal: checked });
    if (s.L) {
      var u = uvals(ctx.before), pair = s.L === "B" ? [["資産合計", "ta"], ["負債・純資産合計", "tl"]] : [["間接法の営業CF計", "iop"], ["直接法の営業CF計", "dop"]];
      var same = u[pair[0][1]] === u[pair[1][1]];
      h += '<div class="lkline"><b class="bd">' + s.L + "</b>つながり" + s.L + "　" +
        (checked ? pair[0][0] + " " + fmtU(u[pair[0][1]]) + "　" + pair[1][0] + " " + fmtU(u[pair[1][1]]) + '<span class="mk' + (same ? "" : " x") + '">' + (same ? "◯ 一致" : "✕ 一致しない") + "</span>"
          : esc(s.sub.replace(/^つながり.：/, "")) + "（答え合わせで確かめる）") + "</div>";
    }
    h += stepFoot(d, TNAME[s.tid] + "を答え合わせ", "マイナスは△か−で書く") + "</section>";
    if (s.L) h += bookBox(BOOK_LINK[s.L]);
    return h;
  }
  function linkStep(ctx, s) {
    var d = S.drill, L = LINK_DEF[s.L], b = ctx.before, a = ctx.after, checked = !!d.checked[d.step];
    function pbox(side) {
      var k = side[2], isIn = L.input === k, y = userVal(k, b);
      return '<div class="pb"><div class="hd">' + esc(side[0]) + "　" + esc(side[1]) + "</div>" +
        '<div class="rw"><span>取引前</span><span>' + fmt(b[k]) + "</span></div>" +
        (isIn ? '<div class="rw"><span>取引後</span><span><input class="ib wide' + (d.entries[k] ? " filled" : "") + '" inputmode="numeric" autocomplete="off" data-k="' + k + '" value="' + esc(d.entries[k] || "") + '" aria-label="' + esc(side[1]) + 'の取引後"></span></div>'
          : '<div class="rw"><span>あなたの答え</span><b>' + fmtU(y) + "</b></div>") +
        '<div class="rw"><span>動いた分</span><span id="mv-' + k + '">' + fmtD(y - b[k]) + "</span></div></div>";
    }
    var note = s.L === "A" ? (ctx.pack.opening && ctx.pack.opening.re ? "期首の繰越利益剰余金に、今期の当期純利益が足される。" : "第1期は期首の繰越利益剰余金が0なので、繰越利益剰余金は当期純利益とそのまま同じ数字になる。第2期からは前期からの繰り越しが加わる。")
      : s.L === "C" ? "手順3（BS）と手順4（直接法CS）で書いた数字を並べている。合わないときは、どちらかに戻って直す。"
        : "間接法は、この税引前当期純利益から出発して、現金の動かない分を足し引きし、営業CFを出す。";
    var res = "";
    if (checked) {
      var f = L.from[2], t = L.to[2], uf = userVal(f, b), ut = userVal(t, b), ok;
      if (L.input) {
        ok = ut === a[t];
        res = ok ? "◯ 合っている（" + L.to[1] + " " + fmt(a[t]) + "）" : "✕ ちがう。正解は " + fmt(a[t]) + (uf !== a[f] ? "。手順1のPL（" + L.from[1] + "）も見直す" : "");
      } else {
        ok = uf === a[f] && ut === a[t];
        var bad = [];
        if (ut !== a[t]) bad.push("BSの" + L.to[1] + "（手順3）");
        if (uf !== a[f]) bad.push("直接法CSの" + L.from[1] + "（手順4）");
        res = ok ? "◯ どちらも " + fmt(a[t]) + " で一致している" : "✕ " + bad.join("と") + "がちがう。正解はどちらも " + fmt(a[t]);
      }
      res = '<p class="res-line' + (ok ? "" : " x") + '">' + esc(res) + "</p>";
    }
    return '<section class="box">' + stepHead(d, s) + '<p class="big">' + esc(L.lead) + "</p>" +
      '<div class="pair">' + pbox(L.from) + '<span class="arr">→</span>' + pbox(L.to) + "</div>" +
      '<p class="memo">' + esc(note) + "</p>" + res + stepFoot(d, "確かめる") + "</section>" + bookBox(BOOK_LINK[s.L]);
  }

  // 第1期：4表で答え合わせ
  function renderCheck(ctx) {
    var b = ctx.before, a = ctx.after, u = uvals(b), wrong = 0, bad = {};
    function table(tid) {
      return layTable(ctx, tid, "mt hasm", [["項目", "lb"], ["金額", "in"], ["", "m"]], function (r) {
        var k = r[0];
        if (k.charAt(0) === "#") return headRow(r, 3);
        var ok = u[k] === a[k], moved = a[k] !== b[k], wrote = u[k] !== b[k];
        if (!ok) { wrong++; bad[tid] = (bad[tid] || 0) + 1; }
        return { cls: [r[2] ? "tot" : "", moved ? "mv" : "", ok ? "" : "ng"].join(" ").trim(),
          cells: [[esc(r[1]) + (LINK_BADGE[k] ? '<span class="bd">' + LINK_BADGE[k] + "</span>" : ""), "lb"],
            [penCell(k, b[k], wrote ? fmtU(u[k]) : "", { good: ok && wrote }), "pv"], [redMark(ok, a[k], b[k]), "m"]] };
      }, true);
    }
    var grid = TIDS.map(function (tid) { return '<section class="box tbx t-' + tid + '"><div class="lab">' + TNAME[tid] + "</div>" + table(tid) + "</section>"; }).join("");
    var first = TIDS.filter(function (t) { return bad[t]; })[0] || "pl";
    grid = tableTabs(first, bad) + '<div class="g4" data-on="' + first + '">' + grid + "</div>";
    var L = Calc.links(u, a);
    var marks = '<div class="lr">' + "ABCDE".split("").map(function (k) { return '<span class="' + (L[k] ? "" : "x") + '"><b>' + k + "</b>" + (L[k] ? "◯" : "✕") + "</span>"; }).join("") + "</div>";
    var next = ctx.last ? '<a class="btn k" href="#/basic">一覧へ →</a>' : '<a class="btn k" href="#/drill/' + ctx.pack.id + "/" + (ctx.n + 1) + '">次の取引へ →</a>';
    app.innerHTML = '<div class="wrap bt-check"><section class="box ban"><div class="ban-main"><div class="lab">【取引' + CIRCLED[ctx.n - 1] + '】<span class="sub">' + esc(ctx.tx.title) + "</span></div>" +
      '<div class="res"><span class="o">' + (wrong ? wrong + "行ちがう" : "◯ 全部正解") + '</span><span class="sub">' + (wrong ? "✕のところがちがう。赤い数字が正しい答え。" : "") + "色が付いた行はこの取引で動いた行</span></div></div>" + marks + "</section>" +
      grid +
      '<div class="cols2"><section class="box"><div class="lab">【この取引のポイント】</div><p class="ex">' + esc(ctx.tx.point) + "</p></section>" +
      '<section class="box"><div class="lab">【本で学んだこと】</div>' + (ctx.tx.book ? '<p class="quote">' + esc(ctx.tx.book) + "</p>" : "") +
      '<div class="foot"><span class="sp"></span><button class="btn" id="again">もう一度</button>' + next + "</div></section></div></div>";
    document.getElementById("again").onclick = function () { S.drill = null; go("#/drill/" + ctx.pack.id + "/" + ctx.n); };
    bindTabs();
  }

  // 第2期：4つの表を1画面で
  function renderSheet(ctx) {
    var d = S.drill, t = ctx.tx, p = ctx.pack, side;
    if (d.solved) {
      side = '<div class="res"><span class="o">◯ 正解</span></div><p class="sub">5つのつながりもすべて合っている</p><div class="btns">' +
        (ctx.last ? '<a class="btn k" href="#/basic">' + periodName(p) + "おわり　一覧へ →</a>" : '<a class="btn k" id="next" href="#/drill/' + p.id + "/" + (ctx.n + 1) + '">次の取引へ →</a>') + "</div>";
    } else if (d.wrong) {
      side = '<div class="res"><span class="o">' + d.wrong.length + '行ちがう</span></div><p class="sub">赤い欄を直して、もう一度答え合わせ</p><div class="btns"><button class="btn" id="hintBtn">' + (d.hint ? "ヒントを閉じる" : "ヒントを見る") + '</button><button class="btn k" id="chk">答え合わせ</button></div>';
    } else {
      side = '<p class="sub">動く数字だけ、タップして上に書き直す<br>書かなかった数字は「動かない」として答え合わせする</p><div class="btns"><button class="btn k" id="chk">答え合わせ</button></div>';
    }
    var extra = "";
    if (ctx.n === 1 && p.intro) extra += '<div class="tnote"><span class="tl">' + periodName(p) + "のBS</span>" + esc(p.intro) + "</div>";
    if (t.term) extra += '<div class="tnote"><span class="tl">はじめて出る科目</span><b>' + esc(t.term.word) + "</b>：" + esc(t.term.text) + "</div>";
    if (d.hint && !d.solved) extra += '<div class="tnote"><span class="tl">ヒント</span>' + esc(t.hint) + "</div>";
    var bad = {};
    (d.wrong || []).forEach(function (k) { var t = keyTable(p, k); bad[t] = (bad[t] || 0) + 1; });
    if (!d.tab) d.tab = "pl";
    var tables = tableTabs(d.tab, bad) + '<div class="g4 g4b" data-on="' + d.tab + '">' + TIDS.map(function (tid) {
      return '<section class="box tbx t-' + tid + '"><div class="lab">' + TNAME[tid] + "</div>" + inputTable(ctx, tid, { compact: true, ng: d.wrong, readonly: d.solved, solved: d.solved }) + "</section>";
    }).join("") + "</div>";
    app.innerHTML = '<div class="wrap bt-sheet"><section class="box ban"><div class="ban-main">' + txBox(ctx) + extra + '</div><div class="ban-side' + (d.wrong || d.solved ? " ruled" : "") + '">' + side + "</div></section>" +
      (d.solved ? '<section class="box"><div class="lab">【この取引のポイント】</div><p class="ex">' + esc(t.point) + "</p></section>" : "") + tables + "</div>";
    bindInputs("chk", function (k) { if (d.wrong) d.wrong = d.wrong.filter(function (x) { return x !== k; }); });
    bindTabs(function (t) { d.tab = t; });
    var hb = document.getElementById("hintBtn"); if (hb) hb.onclick = function () { d.hint = !d.hint; renderSheet(ctx); };
    var ck = document.getElementById("chk");
    if (ck) ck.onclick = function () {
      tidyEntries();
      var w = wrongKeys(ctx);
      if (w.length) { d.wrong = w; d.solved = false; d.tab = keyTable(p, w[0]); } else { d.wrong = null; d.solved = true; }
      renderSheet(ctx);
      window.scrollTo(0, 0);
      var nx = document.getElementById("next"); if (nx) nx.focus({ preventScroll: true });
    };
  }

  // ---------- ルーター ----------
  function route() {
    var h = location.hash.replace(/^#\/?/, "");
    var p = h.split("/").filter(Boolean);
    var job;
    if (!p.length || p[0] === "read") job = viewHome("read");
    else if (p[0] === "basic") job = viewBasicHome();
    else if (p[0] === "c" && p.length === 3) job = viewOverview(p[1], p[2]);
    else if (p[0] === "c" && p[3] === "q") job = viewQuestion(p[1], p[2], +p[4] || 1);
    else if (p[0] === "drill" && /^\d+$/.test(p[1] || "")) job = viewDrill("the-japan", +p[1], p[2] === "check"); // 旧URL
    else if (p[0] === "drill") job = viewDrill(p[1], +p[2] || 1, p[3] === "check");
    else job = viewHome("read");
    Promise.resolve(job).catch(function (err) {
      header({ home: true });
      app.innerHTML = '<div class="wrap"><div class="card err">読み込めませんでした（' + esc(err.message) + '）。<br><a href="#/">ホームへ</a></div></div>';
    });
    if (!/\/q\//.test(h)) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  route();
})();
