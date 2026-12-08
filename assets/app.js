/* 会計ドリル v2：データ（data/）を読んで画面を組み立てる。外部ライブラリなし */
(function () {
  "use strict";

  var app = document.getElementById("app");
  var hdr = document.getElementById("hdr");
  var cache = {};
  var S = { companies: null, pack: null, q: null, drill: null };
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
  function loadPack() { return getJSON("data/basic/the-japan.json").then(function (p) { S.pack = p; return p; }); }
  function tagline(e) {
    if (e.c.tagline) return e.c.tagline;
    var hs = (e.c.overview && e.c.overview.hotels) || [];
    return hs.map(function (h) { return h.name.replace(e.c.name, "").trim(); }).join("・");
  }

  // ---------- ヘッダー ----------
  function header(o) {
    var h = '<div class="hdr-in"><a class="logo" href="#/">会計ドリル</a>';
    if (o.tabs) {
      h += '<nav class="tabs"><a href="#/" class="' + (o.tabs === "read" ? "on" : "") + '">決算書を読む</a><a href="#/basic" class="' + (o.tabs === "basic" ? "on" : "") + '">基礎トレーニング</a></nav>';
    }
    if (o.crumbs) h += '<div class="crumbs">' + o.crumbs.map(function (c, i) {
      var cls = i < o.crumbs.length - 1 && o.crumbs.length > 2 && i === 0 ? ' class="hide-sm"' : "";
      return c[1] ? '<a href="' + c[1] + '"' + cls + ">" + esc(c[0]) + "</a>" : "<span" + cls + ">" + esc(c[0]) + "</span>";
    }).join("") + "</div>";
    if (o.prog) h += '<div class="prog"><div class="bar"><i style="width:' + (o.prog[0] / o.prog[1] * 100) + '%"></i></div><span>' + esc(o.prog[2]) + "</span></div>";
    h += '<span class="sp"></span>';
    if (o.home) h += '<a class="btn light" href="#/">ホーム</a>';
    hdr.innerHTML = h + "</div>";
  }

  // ---------- ホーム ----------
  function viewHome(tab) {
    header({ tabs: tab });
    if (tab === "basic") {
      return loadPack().then(function (p) {
        app.innerHTML = '<div class="wrap"><h2 class="sec-title">取引ドリル</h2><p class="sec-sub">1つの取引で、PL・BS・CSのどこがいくら動くかを書き込む</p>' +
          '<div class="card pack"><div class="cover">' + p.cover.map(esc).join("<br>") + '</div><div class="body"><h3>' + esc(p.title) + '</h3><p class="desc">' + esc(p.summary) + '</p><div class="chips">' +
          p.transactions.map(function (t) { return '<a class="chip" href="#/drill/' + t.no + '">' + CIRCLED[t.no - 1] + esc(t.short) + "</a>"; }).join("") +
          '</div></div><a class="btn primary lg" href="#/drill/1">はじめる</a></div></div>';
      });
    }
    return Promise.all([loadCompanies(), loadPack()]).then(function (r) {
      var list = r[0], last = readLast(), resume = "";
      if (last && last.type === "read") {
        var e = list.filter(function (x) { return x.path === last.path; })[0];
        if (e) resume = resumeCard(e.c.logo, e.c.name + "（" + e.c.period + "）", "#/c/" + e.id + "/" + e.period + "/q/" + (last.n || 1));
      } else if (last && last.type === "drill") {
        resume = resumeCard(null, r[1].title + "　取引" + CIRCLED[(last.n || 1) - 1], "#/drill/" + (last.n || 1), r[1].cover);
      }
      var cards = list.map(function (e) {
        return '<a class="card co-card" href="#/c/' + e.id + "/" + e.period + '"><div class="lg"><img src="' + esc(e.c.logo) + '" alt="' + esc(e.c.name) + '"></div><h3>' + esc(e.c.name) + "</h3><p>" + esc(e.c.period) + "・" + e.qs.length + "問</p><p>" + esc(tagline(e)) + "</p></a>";
      }).join("");
      app.innerHTML = '<div class="wrap">' + resume + '<h2 class="sec-title">会社を選ぶ</h2><p class="sec-sub">会社の概略 → 実物の決算資料とその期の出来事 → 5問</p><div class="cards">' + cards + "</div>" +
        '<p class="credit">ロゴ：' + list.map(function (e) { return esc(e.c.name); }).join("、") + "（各社公式サイト）</p></div>";
    });
  }
  function resumeCard(logo, title, href, cover) {
    var pic = logo ? '<img src="' + esc(logo) + '" alt="">' : '<div class="cover" style="width:60px;height:80px;font-size:.7rem">' + (cover || []).map(esc).join("<br>") + "</div>";
    return '<div class="card resume">' + pic + '<div><div class="k">続きから</div><div class="t">' + esc(title) + '</div></div><span class="sp"></span><a class="btn primary lg" href="' + href + '">再開する</a></div>';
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

  // ---------- 取引ドリル ----------
  var BASE_KEYS = ["sales", "cogs", "sgaO", "depE", "intE", "defA", "tax", "cash", "ar", "inv", "equip", "org", "ap", "stl", "taxp", "wh", "cap", "rev", "pur", "hr", "oth", "dint", "fa", "oinv", "borrow", "repay", "stock"];
  function derive(b) {
    var s = {};
    s.sales = b.sales; s.cogs = b.cogs; s.gross = b.sales - b.cogs; s.sga = b.sgaO + b.depE; s.op = s.gross - s.sga;
    s.nonop = b.intE + b.defA; s.ord = s.op - s.nonop; s.extra = 0; s.pti = s.ord - s.extra; s.tax = b.tax; s.ni = s.pti - b.tax;
    ["cash", "ar", "inv", "equip", "org", "ap", "stl", "taxp", "wh", "cap", "rev", "pur", "hr", "oth", "dint", "fa", "oinv", "borrow", "repay", "stock"].forEach(function (k) { s[k] = b[k]; });
    s.re = s.ni; s.ta = b.cash + b.ar + b.inv + b.equip + b.org; s.tl = b.ap + b.stl + b.taxp + b.wh + b.cap + s.re;
    s.dsub = b.rev + b.pur + b.hr + b.oth; s.dop = s.dsub + b.dint; s.invcf = b.fa + b.oinv; s.fincf = b.borrow + b.repay + b.stock; s.end = s.dop + s.invcf + s.fincf;
    s.ipti = s.pti; s.dep = b.depE; s.iint = b.intE; s.nonc = b.defA; s.arinc = -b.ar; s.invinc = -b.inv; s.apinc = b.ap; s.olinc = b.wh;
    s.isub = s.ipti + s.dep + s.iint + s.nonc + s.arinc + s.invinc + s.apinc + s.olinc; s.iintp = b.dint; s.iop = s.isub + s.iintp;
    Object.keys(s).forEach(function (k) { if (s[k] === 0) s[k] = 0; }); // -0 を 0 に
    return s;
  }
  function states(pack) {
    var b = {}; BASE_KEYS.forEach(function (k) { b[k] = 0; });
    var out = [derive(b)];
    pack.transactions.forEach(function (t) { Object.keys(t.changes).forEach(function (k) { b[k] += t.changes[k]; }); out.push(derive(b)); });
    return out;
  }
  // 表の行：[キー, 項目名, 合計行か]
  var TABLES = [
    { id: "pl", name: "PL（損益計算書）", short: "PL", q: "PLはどう動く？", rows: [["sales", "売上高"], ["cogs", "売上原価"], ["gross", "売上総利益", 1], ["sga", "販売費及び一般管理費"], ["op", "営業利益", 1], ["nonop", "営業外費用"], ["ord", "経常利益", 1], ["extra", "特別利益・特別損失"], ["pti", "税引前当期純利益", 1], ["tax", "法人税等"], ["ni", "当期純利益", 1]] },
    { id: "bs", name: "BS（貸借対照表）", short: "BS", q: "BSはどう動く？", rows: [["#", "資産の部"], ["cash", "現金及び預金"], ["ar", "売掛金"], ["inv", "商品"], ["equip", "工具器具備品"], ["org", "創立費"], ["ta", "資産合計", 1], ["#", "負債の部"], ["ap", "買掛金"], ["stl", "短期借入金"], ["taxp", "未払法人税等"], ["wh", "預り金"], ["#", "純資産の部"], ["cap", "資本金"], ["re", "繰越利益剰余金"], ["tl", "負債・純資産合計", 1]] },
    { id: "dcf", name: "CS 直接法", short: "CS直接法", q: "CS（直接法）はどう動く？", rows: [["#", "営業活動"], ["rev", "営業収入"], ["pur", "商品の仕入支出"], ["hr", "人件費支出"], ["oth", "その他の営業支出"], ["dsub", "小計", 1], ["dint", "利息の支払額"], ["dop", "営業CF計", 1], ["#", "投資活動"], ["fa", "固定資産取得"], ["oinv", "その他の投資支出"], ["invcf", "投資CF計", 1], ["#", "財務活動"], ["borrow", "短期借入収入"], ["repay", "短期借入返済"], ["stock", "株式発行収入"], ["fincf", "財務CF計", 1], ["end", "現金期末残高", 1]] },
    { id: "icf", name: "CS 間接法", short: "CS間接法", q: "CS（間接法）はどう動く？", rows: [["ipti", "税引前当期純利益", 1], ["dep", "減価償却費"], ["iint", "支払利息"], ["nonc", "その他非資金損"], ["arinc", "売上債権の増加"], ["invinc", "棚卸資産の増加"], ["apinc", "仕入債務の増加"], ["olinc", "その他負債の増加"], ["isub", "小計", 1], ["iintp", "利息の支払額"], ["iop", "営業CF計", 1]] }
  ];
  var LINK_BADGE = { ni: "A", re: "A", ta: "B", tl: "B", cash: "C", end: "C", pti: "D", ipti: "D", dop: "E", iop: "E" };
  function parseNum(s) {
    if (s === undefined || s === null) return null;
    s = String(s).trim().replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 65248); }).replace(/[,，\s]/g, "");
    if (s === "") return null;
    var neg = /^[△▲\-−ー－]/.test(s);
    s = s.replace(/^[△▲\-−ー－+＋]/, "");
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return (neg ? -1 : 1) * parseFloat(s);
  }
  function userVal(key, before) { var v = parseNum(S.drill.entries[key]); return v === null ? before[key] : v; }

  function viewDrill(n, check) {
    return loadPack().then(function (pack) {
      var tx = pack.transactions[n - 1];
      if (!tx) { go("#/basic"); return; }
      if (!S.drill || S.drill.n !== n) S.drill = { n: n, step: 0, entries: {}, checked: {}, hint: false, expl: false };
      saveLast({ type: "drill", n: n });
      var st = states(pack), before = st[n - 1], after = st[n];
      header({ crumbs: [[pack.title, "#/basic"]], prog: [n, pack.transactions.length, "取引 " + n + " / " + pack.transactions.length], home: true });
      if (check) renderCheck(pack, tx, before, after); else renderInput(pack, tx, before, after);
    });
  }
  function renderInput(pack, tx, before, after) {
    var d = S.drill, T = TABLES[d.step];
    var h = '<div class="wrap"><div class="drill"><div><section class="card tx-card"><div class="no">取引' + CIRCLED[tx.no - 1] + '</div><h1>' + esc(tx.title) + "</h1><p>" + esc(tx.text) + "</p>" +
      '<button class="hint-btn" id="hintBtn">' + (d.hint ? "ヒントを閉じる" : "ヒントを見る") + "</button>" + (d.hint ? '<div class="hint">' + esc(tx.hint) + "</div>" : "") + "</section>" +
      '<section class="card steps">' + TABLES.map(function (t, i) {
        return '<div class="step' + (i === d.step ? " on" : "") + (d.checked[t.id] ? " done" : "") + '" data-step="' + i + '"><span class="c">' + (i + 1) + "</span>" + esc(t.name) + "</div>";
      }).join("") + "</section></div>";
    h += '<section class="card st-card"><h2>ステップ' + (d.step + 1) + "　" + esc(T.q) + '</h2><p class="sub">動く項目にだけ、取引のあとの金額を入れる（単位：' + esc(pack.unit) + '）</p>' +
      '<table class="in-table"><thead><tr><th>項目</th><th class="num">取引前</th><th class="num">取引後</th></tr></thead><tbody>' +
      T.rows.map(function (r) {
        if (r[0] === "#") return '<tr class="grp"><td colspan="3">' + esc(r[1]) + "</td></tr>";
        var k = r[0], v = d.entries[k] || "", cls = v ? "filled" : "", ansNote = "";
        if (d.checked[T.id]) {
          var ok = userVal(k, before) === after[k];
          cls = ok ? (v ? "ok" : "") : "ng";
          if (!ok) ansNote = '<span class="ans">正解：' + (after[k] === before[k] ? "動かない（空欄）" : fmt(after[k])) + "</span>";
        }
        return '<tr class="' + (r[2] ? "tot" : "") + '"><td>' + esc(r[1]) + '</td><td class="prev num">' + fmt(before[k]) + '</td><td class="in"><input inputmode="numeric" autocomplete="off" data-k="' + k + '" value="' + esc(v) + '" class="' + cls + '" aria-label="' + esc(r[1]) + 'の取引後">' + ansNote + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<div class="st-foot"><span class="faint small">空欄のままの行は「動かない」として答え合わせする。マイナスは△か−で入力</span><span class="sp"></span>' +
      (d.step > 0 ? '<button class="btn" id="prev">← 戻る</button>' : "") +
      '<button class="btn lg" id="chk">' + esc(T.short) + "だけ答え合わせ</button>" +
      '<button class="btn primary lg" id="next">' + (d.step < 3 ? "次へ：" + esc(TABLES[d.step + 1].short) + " →" : "4表で答え合わせ →") + "</button></div></section></div></div>";
    app.innerHTML = h;
    app.querySelectorAll("input[data-k]").forEach(function (inp) {
      inp.oninput = function () { d.entries[inp.dataset.k] = inp.value; inp.className = inp.value.trim() ? "filled" : ""; inp.parentNode.querySelector(".ans") && inp.parentNode.querySelector(".ans").remove(); };
      inp.onkeydown = function (ev) {
        if (ev.key === "Enter") {
          var all = Array.prototype.slice.call(app.querySelectorAll("input[data-k]")), i = all.indexOf(inp);
          if (all[i + 1]) all[i + 1].focus(); else document.getElementById("next").focus();
        }
      };
    });
    document.getElementById("hintBtn").onclick = function () { d.hint = !d.hint; renderInput(pack, tx, before, after); };
    app.querySelectorAll("[data-step]").forEach(function (el) { el.onclick = function () { d.step = +el.dataset.step; renderInput(pack, tx, before, after); }; });
    document.getElementById("chk").onclick = function () { d.checked[T.id] = true; renderInput(pack, tx, before, after); };
    var pv = document.getElementById("prev"); if (pv) pv.onclick = function () { d.step--; renderInput(pack, tx, before, after); };
    document.getElementById("next").onclick = function () {
      if (d.step < 3) { d.step++; renderInput(pack, tx, before, after); window.scrollTo(0, 0); }
      else go("#/drill/" + tx.no + "/check");
    };
    var first = app.querySelector("input[data-k]"); if (first && !d.checked[T.id]) first.focus({ preventScroll: true });
  }
  function renderCheck(pack, tx, before, after) {
    var d = S.drill, wrong = 0;
    function row(r) {
      if (r[0] === "#") return '<div class="rhead">' + esc(r[1]) + "</div>";
      var k = r[0], y = userVal(k, before), ok = y === after[k], moved = after[k] !== before[k];
      if (!ok) wrong++;
      var badge = LINK_BADGE[k] ? '<span class="bd">' + LINK_BADGE[k] + "</span>" : "";
      var cls = "r" + (r[2] ? " tot" : "") + (!ok ? " bad" : moved ? " mv" : "");
      return '<div class="' + cls + '"><span class="n">' + esc(r[1]) + "</span>" + badge + '<span class="v">' + (!ok ? '<span class="yours">' + (isNaN(y) ? "？" : fmt(y)) + "</span>" : "") + fmt(after[k]) + "</span></div>";
    }
    var pl = TABLES[0], bs = TABLES[1], dc = TABLES[2], ic = TABLES[3];
    var split = bs.rows.findIndex(function (r) { return r[0] === "#" && r[1] === "負債の部"; });
    var tablesHTML = '<div class="four">' +
      '<section class="card"><h3>PL</h3><div class="rows">' + pl.rows.map(row).join("") + "</div></section>" +
      '<section class="card"><h3>BS</h3><div class="bs-cols"><div class="rows">' + bs.rows.slice(0, split).map(row).join("") + '</div><div class="rows">' + bs.rows.slice(split).map(row).join("") + "</div></div></section>" +
      '<section class="card"><h3>CS 直接法</h3><div class="rows">' + dc.rows.map(row).join("") + "</div></section>" +
      '<section class="card"><h3>CS 間接法</h3><div class="rows">' + ic.rows.map(row).join("") + '</div><p class="faint small" style="margin-top:10px">投資CF・財務CFは直接法と同じ</p></section></div>';
    var u = function (k) { return userVal(k, before); };
    var links = [["A", "当期純利益＝繰越利益剰余金", u("ni") === u("re")], ["B", "BSの左右が一致", u("ta") === u("tl")], ["C", "現金＝CS期末残高", u("cash") === u("end")], ["D", "税引前利益→間接法の起点", u("pti") === u("ipti")], ["E", "直接法と間接法の営業CFが一致", u("dop") === u("iop")]];
    var last = tx.no >= pack.transactions.length;
    var h = '<div class="wrap"><section class="card res-head"><b class="big ' + (wrong ? "ng" : "ok") + '">' + (wrong ? wrong + "か所ちがう" : "全問正解") + '</b><div class="body"><div class="t">取引' + CIRCLED[tx.no - 1] + " " + esc(tx.title) + '</div><div class="s">動いた数字はオレンジ' + (wrong ? "、ちがう欄は赤（打ち消し線があなたの答え）" : "") + "。" + esc(tx.point) + "</div>" +
      (d.expl ? '<div class="res-expl">' + esc(tx.text) + " " + esc(tx.hint) + "</div>" : "") + "</div>" +
      '<button class="btn lg" id="expl">' + (d.expl ? "解説を閉じる" : "解説を読む") + "</button>" +
      (wrong ? '<a class="btn lg" href="#/drill/' + tx.no + '" id="retry">入力にもどる</a>' : "") +
      (last ? '<a class="btn primary lg" href="#/basic">おわり →</a>' : '<a class="btn primary lg" href="#/drill/' + (tx.no + 1) + '">次の取引へ →</a>') + "</section>" +
      tablesHTML +
      '<section class="card links"><b>5つのつながり</b>' + links.map(function (l) { return '<span><span class="bd">' + l[0] + "</span>" + esc(l[1]) + '<span class="ck' + (l[2] ? "" : " x") + '">' + (l[2] ? "✓" : "×") + "</span></span>"; }).join("") + "</section>" +
      '<p class="credit">出典：' + esc(pack.book) + "の第2章のドリルをもとに作成</p></div>";
    app.innerHTML = h;
    document.getElementById("expl").onclick = function () { d.expl = !d.expl; renderCheck(pack, tx, before, after); };
    var rt = document.getElementById("retry"); if (rt) rt.onclick = function () { d.step = 0; };
  }

  // ---------- ルーター ----------
  function route() {
    var h = location.hash.replace(/^#\/?/, "");
    var p = h.split("/").filter(Boolean);
    var job;
    if (!p.length || p[0] === "read") job = viewHome("read");
    else if (p[0] === "basic") job = viewHome("basic");
    else if (p[0] === "c" && p.length === 3) job = viewOverview(p[1], p[2]);
    else if (p[0] === "c" && p[3] === "q") job = viewQuestion(p[1], p[2], +p[4] || 1);
    else if (p[0] === "drill") job = viewDrill(+p[1] || 1, p[2] === "check");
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
