/** 札幌市版: 予算データの出典（data/sapporo/sankey_年度.js の doc と同じ）。2026-12-26 追加 */
export const CITY_SOURCES: ReadonlyArray<{ year: number; title: string; url: string }> = [
  {
    year: 2026,
    title: '令和8年度各会計予算説明書',
    url: 'https://www.city.sapporo.jp/documents/207736/02_r8_yosansetsumeisho_ippan_1.pdf'
  },
  {
    year: 2026,
    title: '令和8年度局別施策の概要',
    url: 'https://www.city.sapporo.jp/documents/207736/04_r8_kyokubetsu_1.pdf'
  },
  {
    year: 2025,
    title: '令和7年度各会計予算説明書',
    url: 'https://www.city.sapporo.jp/documents/198660/02_r7_yosansetsumeisho_ippan_1.pdf'
  },
  {
    year: 2025,
    title: '令和7年度局別施策の概要',
    url: 'https://www.city.sapporo.jp/documents/198660/r7_kyokubetsu_1.pdf'
  },
  {
    year: 2024,
    title: '令和6年度各会計予算説明書',
    url: 'https://www.city.sapporo.jp/documents/189360/r6_yosansetsumeisyoippann.pdf'
  },
  {
    year: 2024,
    title: '令和6年度局別施策の概要',
    url: 'https://www.city.sapporo.jp/documents/189360/r6_kyokubetsushisaku.pdf'
  },
  {
    year: 2023,
    title: '令和5年度各会計予算説明書',
    url: 'https://www.city.sapporo.jp/documents/180197/r5kakukaikeiyosansetumeisyo.pdf'
  },
  {
    year: 2023,
    title: '令和5年度局別施策の概要',
    url: 'https://www.city.sapporo.jp/documents/180197/r5kyokubetusesakunogaiyou.pdf'
  }
];

type Source = { title: string; url: string };
const D = 'https://www.city.sapporo.jp/documents/';
/** サンキー図の決算（data/sapporo の kessan_年度.json・meisai_年度.json・kigyo_kessan.json の住所と同じ） */
export const SETTLEMENT_SOURCES: ReadonlyArray<Source & { year: number }> = [
  { year: 2025, title: '令和7年度決算 局別施策の概要', url: `${D}198660/r7_kessan_kyokubetsu_1.pdf` },
  { year: 2025, title: '令和7年度 歳入歳出決算事項別明細書', url: `${D}198660/r7_kessan_jikobetsu_1.pdf` },
  { year: 2024, title: '令和6年度決算 局別施策の概要', url: `${D}189360/r6_kessan_kyokubetsu.pdf` },
  { year: 2024, title: '令和6年度 歳入歳出決算事項別明細書', url: `${D}189360/r6_kessan_jikobetsu.pdf` },
  { year: 2023, title: '令和5年度決算 局別施策の概要', url: `${D}180197/r5kessankyokubetushisaku.pdf` },
  { year: 2023, title: '令和5年度 歳入歳出決算事項別明細書', url: `${D}180197/r5kessanjikoubetsumeisai.pdf` },
];
/** 事業ごとの決算額（サンキー図とバブル図の事業の詳細） */
export const SETTLEMENT_YEAR = 2025;
export const SETTLEMENT_SOURCE: Source = { title: '令和7年度決算 局別施策の概要', url: 'https://www.city.sapporo.jp/documents/198660/r7_kessan_kyokubetsu_1.pdf' };
/** 評価一覧・バブル図 */
export const EVALUATION_SOURCES: readonly Source[] = [{
  title: '事業評価調書（令和7年度実施）', url: 'https://www.city.sapporo.jp/shisei/seisaku/suishinshitsu/gyouseihyouka/gyouseihyouka/hyoukakekka/r7/index.html',
}];
/** 事業者 */
export const CONTRACT_SOURCES: readonly Source[] = [{ title: '入札等結果（物品・役務）', url: 'https://www.city.sapporo.jp/s026/124726.html' }];
/** 出資団体 */
export const AFFILIATE_SOURCES: readonly Source[] = [{ title: '令和7年度出資団体評価シート', url: 'https://www.city.sapporo.jp/s013/209616.html' }];
/** 基金 */
export const FUND_SOURCES: readonly Source[] = [{
  title: '令和7年度歳入歳出決算事項別明細書（324〜325ページ）', url: 'https://www.city.sapporo.jp/documents/198660/r7_kessan_jikobetsu_1.pdf',
}];
