# kaikei-drill
実物の決算書を読む練習アプリ（会計ドリル）。GitHub Pages（main / root）で動く静的サイト。ビルド不要。

## 画面
- ホーム … 上のタブで「決算書を読む」「基礎トレーニング」を切り替え
- 決算書を読む … 会社を選ぶ → 会社の概略（写真つき）→ 資料と問題（左：決算短信のページ、右：問題と「この期に何があったか」）→ 解説（資料に赤枠・メモを書き込み、用語メモ）
- 基礎トレーニング … 取引ドリル（ザ・ジャパン 第1期の18取引。PL → BS → CS直接法 → CS間接法の順に入力し、4表で答え合わせ）

## ファイル
- `index.html` … 入れ物（中身は `assets/app.js` が描く）
- `assets/app.js` / `assets/app.css` … 画面と見た目
- `assets/logos/` … 会社ロゴ
- `data/companies/index.json` … ホームに出す会社の一覧
- `data/companies/<会社>/<決算期>/` … `company.json`（概略・年表・資料ページ）、`questions.json`（問題・解説・書き込み位置）、`pages/`（決算短信のページ画像 150dpi）、`photos/`
- `data/basic/the-japan.json` … 取引ドリルの18取引
- `docs/design/` … 設計資料（SPEC.md・画面イメージ）

## 会社を増やす
1. `data/companies/<会社>/<決算期>/` に、帝国ホテルと同じ形で `company.json`・`questions.json`・`pages/`・`photos/` を置く
2. ロゴを `assets/logos/` に置き、`company.json` の `logo` に書く
3. `data/companies/index.json` の `companies` に `"<会社>/<決算期>"` を1行足す

書き込みの座標は、ページ画像（1241×1755px）上のピクセルで指定する。メモの位置は自動で決まるが、`nx`・`ny` を書けば固定できる。

## 手元で見る
`fetch` を使うので、ファイルを直接開くのではなく簡易サーバーで開く：`python3 -m http.server` → http://localhost:8000/

出典：『新版 財務3表一体理解法』（國貞克則、朝日新書 2021）、株式会社帝国ホテル『2026年3月期 決算短信』。写真・ロゴ：各社公式サイト
