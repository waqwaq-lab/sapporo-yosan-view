/**
 * 公開ページの一覧。AppHeader（主要ナビ）と PageNavMenu（全件メニュー）とトップページのカードが共有する。
 * 追加するときはここに 1 行足すだけでナビ・メニュー・トップページの 3 箇所に反映される。
 * 2026-12-26 札幌市版に改造: 市のデータの画面だけにし、国だけの画面を外した。
 *
 * - `label`: ページタイトル・OGP に使う正式名
 * - `navLabel`: ヘッダーの主要ナビ・メニュー・トップのカードに出す短い名前
 */
interface NavPage { href: string; label: string; navLabel: string; prototype: boolean; description: string; primary: boolean; secondary: boolean }
export const PAGES = [
  { href: '/issues', label: '課題と対応', navLabel: '課題と対応', prototype: false, description: '札幌市の財政の問題点と対応案。この画面だけは、作成者の評価と試算を含む', primary: true, secondary: false },
  { href: '/budget-sankey', label: 'サンキー図', navLabel: 'サンキー図', prototype: false, description: '札幌市の当初予算と決算を、歳入から会計・局・項・事業までひとつながりで追う', primary: true, secondary: false },
  { href: '/project-bubble', label: 'バブルチャート', navLabel: 'バブル図', prototype: false, description: '2026年度予算の事業を内容の近さで配置し、局・前年度との違い・評価調書の指標などで色を切り替えて比較する', primary: true, secondary: false },
  { href: '/quality', label: '評価一覧', navLabel: '評価一覧', prototype: false, description: '市の事業評価調書665件の目標・指標・予算と決算・見直しを、事業ごとに一覧で見る', primary: true, secondary: false },
  { href: '/vendors', label: '事業者別', navLabel: '事業者', prototype: false, description: '市の物品・役務の契約を、事業者ごとに、競争入札と特定随意契約に分けて見る', primary: true, secondary: false },
  { href: '/funds', label: '基金', navLabel: '基金', prototype: false, description: '市の25の基金の残高と、前年度からの増減を見る', primary: true, secondary: false },
  { href: '/analyze', label: '自分で分析する', navLabel: '自分で分析する', prototype: false, description: '市のデータをダウンロードし、ふだん使っているAIに渡して分析する', primary: true, secondary: false },
  { href: '/affiliates', label: '出資団体への支払い', navLabel: '出資団体', prototype: false, description: '市が出資する30団体への委託料・指定管理費・補助金などを、2023・2024年度の決算で見る', primary: false, secondary: true },
] as const satisfies readonly NavPage[];

export type NavPageHref = (typeof PAGES)[number]['href'];

/** ヘッダーの主要ナビに出すページ */
export const PRIMARY_PAGES = PAGES.filter(p => p.primary);

/** 補助ビュー。主要ナビには出さず、メニューの「補助ビュー」とトップの一覧に出す */
export const SECONDARY_PAGES: readonly (NavPage & { href: NavPageHref })[] = PAGES.filter(p => p.secondary);

/**
 * 外部のサイトへのリンク。主要ナビの右端とメニューの「外部サイト」に出し、新しいタブで開く（札幌市版で追加）。
 * デジタル庁のダッシュボードは画面で市町村を選ぶ作りで、開いたときは札幌市が選ばれている（2026-12-26 確認）。
 */
export const EXTERNAL_LINKS = [
  { href: 'https://www.digital.go.jp/resources/japandashboard/municipal-finance#guidance2.1', label: 'デジタル庁', navLabel: 'デジタル庁', description: 'デジタル庁の「地方財政（市町村ごと）に関するダッシュボード」で、札幌市の決算を見る（外部サイトを新しいタブで開く）' },
] as const;

/** ヘッダー・トップページで使う製品名（正典は app/lib/product.ts。既存の import 先として再 export） */
export { PRODUCT_NAME, UNOFFICIAL_LABEL } from '@/app/lib/product';
