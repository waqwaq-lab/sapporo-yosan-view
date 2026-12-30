# 札幌市予算ビュー（非公式）

市民向けの非公式な解説サイトです。札幌市の公開資料を加工したもので、札幌市やチームみらいが作成したものではありません。

- 元のプログラム: チームみらいの [rs-vis](https://github.com/team-mirai-volunteer/rs-vis)（政府予算ビュー）、[版 `6952c04`](https://github.com/team-mirai-volunteer/rs-vis/tree/6952c04c611ec415a32661342af3be33f1ab5b09)。元の説明はその版の README にあります
- 改造した日: 2026年12月26日から
- 改造の内容: 国のデータを札幌市のデータに差し替え、会計に企業会計を追加。市が公表していない事業ごとの支出先・再委託、AI の機能と点数、意見投稿、アクセス解析、国だけの画面、API を外した
- ライセンス: 元と同じ [AGPL-3.0](LICENSE)

## 画面

| 画面 | 内容 |
|---|---|
| `/budget-sankey` | サンキー図。2023〜2026年度の当初予算と、2023〜2025年度の決算（14会計。`?b=initial`・`?b=settlement`。決算がある年度は決算を初めに出す）。右端に出資団体への支払い（2023・2024年度の決算。予算の内訳ではない）。別の図「契約（局→事業者）」は物品・役務の契約（2023〜2025年度と2026年度途中まで） |
| `/project-bubble` | バブル図。2026年度当初予算の1,293事業のうち、本家のバブル図にそろえて繰出金・給与・積立金などの126件を除いた1,167件。局と名前が合う事業評価調書（486件）と2025年度の決算額を詳細に付けた |
| `/quality` | 評価一覧。事業評価調書665件 |
| `/vendors` | 事業者。物品・役務の契約7,998件（2023〜2025年度と2026年度途中まで） |
| `/funds` | 基金。25基金の残高 |
| `/analyze` | 自分で分析する。CSV の配布と、AI に渡す依頼文 |
| `/affiliates` | 出資団体（補助ビュー）。市が出資する30団体への支払い（2023・2024年度の決算） |
| `/issues` | 課題と対応。この画面だけは、作成者の評価・提案・試算を含む |

## 動かし方

```bash
npm install
npm run dev        # http://localhost:3000/sapporo-yosan-view/
npm run build      # 公開用のファイルを out/ に作る
npm start          # out/ を公開版と同じ形の住所で開く。http://localhost:3100/sapporo-yosan-view/（このパソコンだけ）
npm run typecheck && npm run lint && npm test
```

## 公開

GitHub Pages の `https://waqwaq-lab.github.io/sapporo-yosan-view/` に置く作りです。`.github/workflows/pages.yml` を GitHub の「Actions」の画面から手で動かしたときだけ公開されます。先に、リポジトリの Settings → Pages の Source を「GitHub Actions」にします。住所を変えるときは `app/lib/site-url.ts` と、`app/lib/product.ts` の `SOURCE_URL` を直します。

## データ

元データと出典は [data/sapporo/README.md](data/sapporo/README.md)。画面用のデータは `npm run generate-sapporo-graph` と `npm run generate-sapporo-pages` で作り、`npm run validate-sapporo-graph` と `npm run validate-sapporo-pages` で照合します。

## ほかの自治体の版を作る

- [自治体版_作り方.md](自治体版_作り方.md): 全体の流れ、必要な資料、直す場所、つまずきやすい所
- [自治体版_依頼文.md](自治体版_依頼文.md): AI にそのまま貼る文

## ライセンス

ソースコードは [GNU Affero General Public License v3.0](LICENSE) で公開しています。元データの利用条件は各公開元でご確認ください。
