/**
 * 「課題と対応」の「財政の顔色」（2026-12-28 追加）。
 * 顔は作成者の点数ではなく、法律の基準だけで機械的に決める。市の数字と基準は 2026-12-28 に原本と照合した。
 */

/** good=どの基準にも届かない、permit=市債の発行に許可が要る、yellow=早期健全化基準以上、red=財政再生基準以上 */
export type HealthLevel = 'good' | 'permit' | 'yellow' | 'red';
export interface HealthRatio { name: string; meaning: string; /** null は赤字なし */ value: number | null; previous: number | null; yellow: number; /** null は基準なし */ red: number | null }

export const HEALTH_CHECKED_ON = '2026年12月28日';
/** 実質公債費比率がこの値以上だと、市債の発行に許可が要る */
export const PERMIT_LINE = 18;

/** 市の「令和7年度決算の概要」10ページ。value は2025年度、previous は2024年度の決算（%） */
export const HEALTH_RATIOS: readonly HealthRatio[] = [
  { name: '実質赤字比率', meaning: '一般会計などの赤字の大きさ', value: null, previous: null, yellow: 11.25, red: 20 },
  { name: '連結実質赤字比率', meaning: '全会計を合わせた赤字の大きさ', value: null, previous: null, yellow: 16.25, red: 30 },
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
