// 共通：ヘッダー描画と見た目（A/B）の切り替え
(function () {
  var KEY = "kaikei-drill:theme";

  function readTheme() {
    var q = new URLSearchParams(location.search).get("theme");
    if (q === "a" || q === "b") return q;
    try { var s = localStorage.getItem(KEY); if (s === "a" || s === "b") return s; } catch (e) {}
    return "a";
  }
  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(KEY, t); } catch (e) {}
    document.querySelectorAll(".theme-switch button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.theme === t));
    });
    document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  }
  document.documentElement.setAttribute("data-theme", readTheme());

  var root = document.body.dataset.root || "../";
  var page = document.body.dataset.page || "";
  var links = [
    ["top", root + "index.html", "トップ"],
    ["drill", root + "mock/drill.html", "① 取引ドリル"],
    ["quiz", root + "mock/quiz.html", "② クイズ"],
    ["visualize", root + "mock/visualize.html", "③ 決算を図に"],
    ["stats", root + "mock/stats.html", "④ 学習記録"]
  ];
  var header = document.createElement("header");
  header.className = "site-header";
  header.innerHTML =
    '<div class="inner">' +
    '<a class="brand" href="' + root + 'index.html">会計ドリル<small>kaikei-drill（仮）</small></a>' +
    '<nav class="nav">' +
    links.map(function (l) {
      return '<a href="' + l[1] + '"' + (l[0] === page ? ' aria-current="page"' : "") + ">" + l[2] + "</a>";
    }).join("") +
    "</nav>" +
    '<div class="theme-switch">見た目' +
    '<button type="button" data-theme="a">A ノート</button>' +
    '<button type="button" data-theme="b">B ダッシュボード</button>' +
    "</div></div>" +
    '<div class="mock-banner">見本画面（モック）です。数字はサンプルで、ボタンの多くはまだ動きません。</div>';
  document.body.insertBefore(header, document.body.firstChild);
  header.querySelectorAll(".theme-switch button").forEach(function (b) {
    b.addEventListener("click", function () { setTheme(b.dataset.theme); });
  });
  setTheme(readTheme());

  // 共通：数字の表示（マイナスは「−」）
  window.fmt = function (v) {
    if (v === null || v === undefined || v === "") return "";
    return v < 0 ? "−" + Math.abs(v).toLocaleString("ja-JP") : v.toLocaleString("ja-JP");
  };
})();
