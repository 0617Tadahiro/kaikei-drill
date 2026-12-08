// 取引ドリルの計算テスト：node tests/drill-calc.test.js
// - expected を持つパック：全取引・全項目がアプリの計算と一致するか
// - すべてのパック：全取引で5つのつながり（A〜E）が合うか、表に出す行がすべて計算できるか
"use strict";
var fs = require("fs"), path = require("path");
var calc = require("../assets/drill-calc.js");

var dir = path.join(__dirname, "..", "data", "basic");
var index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
var fails = 0, checks = 0;
function ng(msg) { fails++; console.log("  NG " + msg); }

index.packs.forEach(function (id) {
  var pack = JSON.parse(fs.readFileSync(path.join(dir, id + ".json"), "utf8"));
  var st = calc.states(pack), T = calc.tables(pack);
  console.log(pack.title + "（" + pack.transactions.length + "取引）");

  // 取引番号が1から順に並んでいるか
  pack.transactions.forEach(function (t, i) { if (t.no !== i + 1) ng("取引の番号が順でない：" + t.no); });

  // 表の行がすべて計算できるか
  Object.keys(T).forEach(function (tid) {
    T[tid].forEach(function (r) {
      if (r[0].charAt(0) === "#") return;
      checks++;
      if (typeof st[0][r[0]] !== "number") ng(tid + " の行 " + r[0] + "（" + r[1] + "）が計算できない");
    });
  });

  // つながり
  st.forEach(function (s, n) {
    var L = calc.links(s, s);
    Object.keys(L).forEach(function (k) { checks++; if (!L[k]) ng("取引" + n + " のあとでつながり" + k + "が合わない"); });
  });

  // expected との一致
  if (pack.expected) {
    if (pack.expected.length !== st.length) ng("expected の数 " + pack.expected.length + " ≠ 状態の数 " + st.length);
    pack.expected.forEach(function (exp, n) {
      Object.keys(exp).forEach(function (k) {
        checks++;
        if (st[n][k] !== exp[k]) ng("取引" + n + " の " + k + "：計算 " + st[n][k] + " ≠ expected " + exp[k]);
      });
    });
    console.log("  expected と照合：" + pack.expected.length + "状態 × " + Object.keys(pack.expected[0]).length + "項目");
  }
  var f = st[st.length - 1];
  console.log("  期末：当期純利益 " + f.ni + "／総資産 " + f.ta + "／営業CF " + f.dop + "／現金 " + f.beg + "→" + f.end);
});

// 第1期は本の数字（当期純利益559・BS合計1061・営業CF177・投資CF△80・財務CF300・期末現金397）
var p1 = calc.states(JSON.parse(fs.readFileSync(path.join(dir, "the-japan.json"), "utf8")));
var f1 = p1[p1.length - 1];
[["ni", 559], ["ta", 1061], ["dop", 177], ["invcf", -80], ["fincf", 300], ["end", 397]].forEach(function (x) {
  checks++; if (f1[x[0]] !== x[1]) ng("第1期の " + x[0] + "：" + f1[x[0]] + " ≠ 本の数字 " + x[1]);
});

console.log((fails ? "失敗 " + fails + "件" : "すべて合格") + "（" + checks + "項目を確認）");
process.exit(fails ? 1 : 0);
