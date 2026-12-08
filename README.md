# kaikei-drill
実物の決算書を読む練習アプリ（会計ドリル）。GitHub Pages（main / root）で動く静的サイト。ビルド不要。

## 画面
- ホーム … 上のタブで「決算書を読む」「基礎トレーニング」を切り替え
- 決算書を読む … 会社を選ぶ → 会社の概略（写真つき）→ 資料と問題（左：決算短信のページ、右：問題と「この期に何があったか」）→ 解説（資料に赤枠・メモを書き込み、用語メモ）
- 基礎トレーニング … 取引パックを選んで1取引ずつ解く
  - 第1期（本の問題・18取引）… 本の「7つの手順」（PL → つながりA → BS → 直接法CS → つながりC → つながりD → 間接法CS）を1つずつ進め、最後に4表で答え合わせ
  - 第2期（本をもとにした続き・17取引）… 手順なし。4表を1画面に並べて入力し、まちがえた欄は赤い枠だけ出す（正解は見せない）。正解するまで次へ進めない

## ファイル
- `index.html` … 入れ物（中身は `assets/app.js` が描く）
- `assets/app.js` / `assets/app.css` … 画面と見た目
- `assets/drill-calc.js` … 取引ドリルの計算（取引を積み上げて4表の全科目と5つのつながりA〜Eを出す）
- `assets/logos/` … 会社ロゴ
- `data/companies/index.json` … ホームに出す会社の一覧
- `data/companies/<会社>/<決算期>/` … `company.json`（概略・年表・資料ページ）、`questions.json`（問題・解説・書き込み位置）、`pages/`（決算短信のページ画像 150dpi）、`photos/`
- `data/basic/index.json` … 基礎トレーニングに出す取引パックの一覧（`packs`）
- `data/basic/<パック>.json` … 取引パック。主な項目：
  - `period`（1＝本の問題で7つの手順つき、2以上＝紙面式）、`unit`、`summary`、`note`、`intro`
  - `opening` … 期首の残高（BSの科目。前期から引き継ぐ）。PL・CSは0から数える
  - `tables` … 4表（`pl`・`bs`・`dcf`・`icf`）の行。`["key","表示名","種類"]`、`"#"` は区分見出し。省略すると第1期の本の表
  - `transactions` … 取引。`entries`（動く科目と金額）、`point`、`hint`、`book`（本の該当箇所）、`term`（初出の科目の説明 `{word,text}`）
  - `expected` … 各取引のあとの正解（期首＋取引ごと）。テストで計算と照合する
- `docs/design/` … 設計資料（SPEC.md・画面イメージ）

## 会社を増やす
1. `data/companies/<会社>/<決算期>/` に、帝国ホテルと同じ形で `company.json`・`questions.json`・`pages/`・`photos/` を置く
2. ロゴを `assets/logos/` に置き、`company.json` の `logo` に書く
3. `data/companies/index.json` の `companies` に `"<会社>/<決算期>"` を1行足す

書き込みの座標は、ページ画像（1241×1755px）上のピクセルで指定する。メモの位置は自動で決まるが、`nx`・`ny` を書けば固定できる。

## テスト
`node tests/drill-calc.test.js` … 全パックについて、表の行がすべて計算できるか・5つのつながりが毎取引で成り立つか・計算が `expected` と一致するか・第1期が本の数字（当期純利益559など）になるかを確かめる。

## 手元で見る
`fetch` を使うので、ファイルを直接開くのではなく簡易サーバーで開く：`python3 -m http.server` → http://localhost:8000/

出典：『新版 財務3表一体理解法』（國貞克則、朝日新書 2021）、株式会社帝国ホテル『2026年3月期 決算短信』。写真・ロゴ：各社公式サイト
