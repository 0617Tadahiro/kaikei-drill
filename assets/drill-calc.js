/* 取引ドリルの計算（ブラウザとテストの両方で使う）
 * pack.transactions[].changes を順に足して、取引ごとの3表の全項目を出す。
 * - PL と CS は期首を0から数える。BS は pack.opening（期首残高。なければ0）に足す
 * - 繰越利益剰余金 re = opening.re ＋ 当期純利益 ＋ changes.re（配当など）
 * - CS の現金期首残高 beg = opening.cash
 * - 間接法の売上債権・棚卸資産・仕入債務・その他負債の増減は、期首からの増減
 */
(function (root) {
  "use strict";
  // 期中に積み上がる項目（PL・CS のもと）
  var FLOW = ["sales", "cogs", "sgaO", "depE", "intE", "defA", "tax",
    "rev", "pur", "hr", "oth", "dint", "dtax", "fa", "ifa", "oinv", "depoout",
    "borrow", "repay", "lborrow", "lrepay", "stock", "divp"];
  // BS の項目（期首残高に足す）
  var ASSETS = ["cash", "ar", "inv", "equip", "car", "soft", "depo", "org"];
  var LIABS = ["ap", "stl", "taxp", "wh", "ltl"];
  var EQUITY = ["cap", "legal", "re"];
  var BSK = ASSETS.concat(LIABS, EQUITY);

  // 第1期（本の形）の表。pack.tables があればそちらを使う
  var DEFAULT_TABLES = {
    pl: [["sales", "売上高"], ["cogs", "売上原価"], ["gross", "売上総利益", 1], ["sga", "販売費及び一般管理費"], ["op", "営業利益", 1], ["nonop", "営業外費用"], ["ord", "経常利益", 1], ["extra", "特別利益・特別損失"], ["pti", "税引前当期純利益", 1], ["tax", "法人税等"], ["ni", "当期純利益", 1]],
    bs: [["#", "資産の部"], ["cash", "現金及び預金"], ["ar", "売掛金"], ["inv", "商品"], ["equip", "工具器具備品"], ["org", "創立費"], ["ta", "資産合計", 1], ["#", "負債の部"], ["ap", "買掛金"], ["stl", "短期借入金"], ["taxp", "未払法人税等"], ["wh", "預り金"], ["#", "純資産の部"], ["cap", "資本金"], ["re", "繰越利益剰余金"], ["tl", "負債・純資産合計", 1]],
    dcf: [["#", "営業活動"], ["rev", "営業収入"], ["pur", "商品の仕入支出"], ["hr", "人件費支出"], ["oth", "その他の営業支出"], ["dsub", "小計", 1], ["dint", "利息の支払額"], ["dop", "営業CF計", 1], ["#", "投資活動"], ["fa", "固定資産取得"], ["oinv", "その他の投資支出"], ["invcf", "投資CF計", 1], ["#", "財務活動"], ["borrow", "短期借入収入"], ["repay", "短期借入返済"], ["stock", "株式発行収入"], ["fincf", "財務CF計", 1], ["end", "現金期末残高", 1]],
    icf: [["ipti", "税引前当期純利益", 1], ["dep", "減価償却費"], ["iint", "支払利息"], ["nonc", "その他非資金損"], ["arinc", "売上債権の増加"], ["invinc", "棚卸資産の増加"], ["apinc", "仕入債務の増加"], ["olinc", "その他負債の増加"], ["isub", "小計", 1], ["iintp", "利息の支払額"], ["iop", "営業CF計", 1]]
  };

  function sum(o, keys) { return keys.reduce(function (a, k) { return a + (o[k] || 0); }, 0); }

  function opening(pack) {
    var o = {};
    BSK.forEach(function (k) { o[k] = (pack.opening && pack.opening[k]) || 0; });
    return o;
  }

  // 積み上げた期中の動き b と BS 残高 bs から、全項目を出す
  function derive(b, bs, op) {
    var s = {};
    s.sales = b.sales; s.cogs = b.cogs; s.gross = s.sales - s.cogs;
    s.sga = b.sgaO + b.depE; s.op = s.gross - s.sga;
    s.nonop = b.intE + b.defA; s.ord = s.op - s.nonop;
    s.extra = 0; s.pti = s.ord - s.extra; s.tax = b.tax; s.ni = s.pti - s.tax;

    BSK.forEach(function (k) { s[k] = bs[k]; });
    s.re = bs.re + s.ni; // bs.re は期首＋配当などの動き
    s.ca = s.cash + s.ar + s.inv;
    s.fxa = s.equip + s.car + s.soft + s.depo;
    s.ta = sum(s, ASSETS);
    s.cl = s.ap + s.stl + s.taxp + s.wh;
    s.tlb = s.cl + s.ltl;
    s.na = sum(s, EQUITY);
    s.tl = s.tlb + s.na;

    ["rev", "pur", "hr", "oth", "dint", "dtax", "fa", "ifa", "oinv", "depoout", "borrow", "repay", "lborrow", "lrepay", "stock", "divp"].forEach(function (k) { s[k] = b[k]; });
    s.dsub = b.rev + b.pur + b.hr + b.oth;
    s.dop = s.dsub + b.dint + b.dtax;
    s.invcf = b.fa + b.ifa + b.oinv + b.depoout;
    s.fincf = b.borrow + b.repay + b.lborrow + b.lrepay + b.stock + b.divp;
    s.beg = op.cash;
    s.end = s.beg + s.dop + s.invcf + s.fincf;

    s.ipti = s.pti; s.dep = b.depE; s.nonc = b.defA; s.iint = b.intE;
    s.arinc = -(bs.ar - op.ar); s.invinc = -(bs.inv - op.inv);
    s.apinc = bs.ap - op.ap; s.olinc = bs.wh - op.wh;
    s.isub = s.ipti + s.dep + s.nonc + s.iint + s.arinc + s.invinc + s.apinc + s.olinc;
    s.iintp = b.dint; s.itax = b.dtax;
    s.iop = s.isub + s.iintp + s.itax;
    Object.keys(s).forEach(function (k) { if (s[k] === 0) s[k] = 0; }); // -0 を 0 に
    return s;
  }

  // 取引0（期首）〜取引N のあとの状態を全部返す
  function states(pack) {
    var op = opening(pack), b = {}, bs = {};
    FLOW.forEach(function (k) { b[k] = 0; });
    BSK.forEach(function (k) { bs[k] = op[k]; });
    var out = [derive(b, bs, op)];
    pack.transactions.forEach(function (t) {
      Object.keys(t.changes).forEach(function (k) {
        if (k in bs) bs[k] += t.changes[k];
        else if (k in b) b[k] += t.changes[k];
        else throw new Error("取引" + t.no + "：知らない項目 " + k);
      });
      out.push(derive(b, bs, op));
    });
    return out;
  }

  // 5つのつながり。v は答え（または正解）、ref は正解。
  // A は「繰越利益剰余金 − 当期純利益」が正解と同じか（配当などで動く分も含めて判定）
  function links(v, ref) {
    return {
      A: v.re - v.ni === ref.re - ref.ni,
      B: v.ta === v.tl,
      C: v.end === v.cash,
      D: v.ipti === v.pti,
      E: v.iop === v.dop
    };
  }

  function tables(pack) { return pack.tables || DEFAULT_TABLES; }

  var api = { states: states, links: links, tables: tables, DEFAULT_TABLES: DEFAULT_TABLES, FLOW: FLOW, BSK: BSK };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DrillCalc = api;
})(this);
