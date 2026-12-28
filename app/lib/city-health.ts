/**
 * 「課題と対応」の「財政の顔色」（2026-12-28 追加）。
 * 顔は作成者の点数ではなく、法律の基準だけで機械的に決める。市の数字と基準は 2026-12-28 に原本と照合した。
 */

/** good=どの基準にも届かない、permit=市債の発行に許可が要る、yellow=早期健全化基準以上、red=財政再生基準以上 */
export type HealthLevel = 'good' | 'permit' | 'yellow' | 'red';
export interface HealthRatio { name: string; meaning: string; /** null は赤字なし */ value: number | null; previous: number | null; yellow: number; /** null は基準なし */ red: number | null; /** 赤字が無いときの黒字の率（標準財政規模に対する割合）。null は市が未公表 */ surplus?: { value: string | null; previous: string | null } }

/** 2024年度の、会計ごとの黒字と赤字（標準財政規模に対する%）。財政状況資料集（令和6年度決算）10ページ。合計が連結の黒字の率にあたる */
export const SURPLUS_PARTS_2024 = {
  病院事業会計: -0.22, 水道事業会計: 2.10, 下水道事業会計: 0.97, 一般会計: 0.74, 中央卸売市場事業会計: 0.28,
  後期高齢者医療会計: 0.26, 国民健康保険会計: 0.11, 軌道整備事業会計: 0.08, 'その他会計（黒字）': 0.07,
} as const;
/**
 * 黒字の率の出典。札幌市の審査意見書には黒字の率が載っていないため、次の資料による。
 * - 一般会計など: 「実質収支比率」。2025年度は決算カードの0.826%、2024年度は資料集9ページの0.82%
 * - 全会計: 2024年度は上の内訳の合計。2025年度は、内訳の載る資料集がまだ公表されていない（2026-12-28 時点）
 */
export const SURPLUS_SOURCES = [
  { title: '令和7年度決算カード', url: 'https://www.city.sapporo.jp/documents/25547/r7kessancard.pdf' },
  { title: '財政状況資料集（令和6年度決算、9・10ページ）', url: 'https://www.city.sapporo.jp/documents/25550/r6_zaiseijoukyoushiryoushu.pdf' },
] as const;

export const HEALTH_CHECKED_ON = '2026年12月28日';
/** 実質公債費比率がこの値以上だと、市債の発行に許可が要る */
export const PERMIT_LINE = 18;

/** 市の「令和7年度決算の概要」10ページ。value は2025年度、previous は2024年度の決算（%） */
export const HEALTH_RATIOS: readonly HealthRatio[] = [
  { name: '実質赤字比率', meaning: '一般会計などの赤字の大きさ', value: null, previous: null, yellow: 11.25, red: 20, surplus: { value: '0.83%', previous: '0.82%' } },
  { name: '連結実質赤字比率', meaning: '全会計を合わせた赤字の大きさ', value: null, previous: null, yellow: 16.25, red: 30, surplus: { value: null, previous: '約4.4%' } },
  { name: '実質公債費比率', meaning: '借金の返済の重さ', value: 3.5, previous: 3.2, yellow: 25, red: 35 },
  { name: '将来負担比率', meaning: '将来に残る借金などの重さ', value: 17.6, previous: 22.2, yellow: 400, red: null },
];

/** 4つの比率のうち、いちばん悪いもので決める */
export function healthLevel(ratios: readonly Pick<HealthRatio, 'name' | 'value' | 'yellow' | 'red'>[]): HealthLevel {
  if (ratios.some(r => r.value !== null && r.red !== null && r.value >= r.red)) return 'red';
  if (ratios.some(r => r.value !== null && r.value >= r.yellow)) return 'yellow';
  return ratios.some(r => r.name === '実質公債費比率' && r.value !== null && r.value >= PERMIT_LINE) ? 'permit' : 'good';
}

/** 市の「今後10年間の財政推計」12ページ。対策をしない場合に、実質公債費比率が基準を超える年度 */
export const HEALTH_OUTLOOK = [
  { year: 2034, over: 18 }, { year: 2037, over: 25 }, { year: 2043, over: 35 },
] as const;
/** 推計の「over% を超える」から顔を決める */
export const outlookLevel = (over: number): HealthLevel =>
  healthLevel(HEALTH_RATIOS.map(r => r.name === '実質公債費比率' ? { ...r, value: over } : { ...r, value: null }));
