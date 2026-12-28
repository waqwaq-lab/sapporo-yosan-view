/**
 * バブル図の色と大きさ（Pure）。元の app/lib/project-map-view.ts を札幌市版に改造。
 * 2026-12-28: 丸を事業評価調書から2026年度当初予算の事業に変えた（範囲は city-map-scope.ts）。大きさは予算額の順位。
 * 指標・実施方法・経費の種類の色は、局と名前が合う評価調書がある事業だけに付く。点数は付けない。
 */
import type { CityEvaluation, CityMapPoint, CityMapProgram } from '@/types/city-pages';
import { INDICATOR_RESULTS, indicatorResult } from './city-evaluations';
import { cityYen } from './city-format';
import { outOfScope } from './city-map-scope';

export const PROGRAMS_PATH = '/data/sapporo-programs.json';
export const MAP_YEAR = 2026;
const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948', '#0e93b0', '#9a6a22', '#b45fd6', '#647d0e'] as const;
const OTHER_COLOR = '#898781', NO_SHEET_COLOR = '#c9c5bb';
export const OTHER_KEY = '__other__';
export const NO_SHEET = '対応する評価調書なし';

export type ColorMode = 'bureau' | 'change' | 'account' | 'result' | 'method' | 'expense';
export const COLOR_MODE_LABELS: Record<ColorMode, string> = { bureau: '局', change: '前年度との違い', account: '会計の種類', result: '指標（評価調書）', method: '実施方法（評価調書）', expense: '経費の種類（評価調書）' };
export type SizeMetric = 'y2026' | 's2025' | 'y2025' | 'y2024' | 'y2023' | 'uniform';
export const SIZE_METRIC_LABELS: Record<SizeMetric, string> = {
  y2026: '2026年度の予算', s2025: '2025年度の決算', y2025: '2025年度の予算', y2024: '2024年度の予算', y2023: '2023年度の予算', uniform: '均一',
};
export const sizeCaption = (m: SizeMetric) => m === 'uniform' ? '丸はすべて同じ大きさ' : `大きさは${SIZE_METRIC_LABELS[m]}の順位`;

export interface LegendEntry { key: string; label: string; color: string; count: number; isOther?: boolean }

export const amountOf = (p: CityMapProgram, year: number): number | null => p.city.history.find(h => h.year === year)?.amount ?? null;
const ENTERPRISE = ['病院事業会計', '中央卸売市場事業会計', '軌道整備事業会計', '高速電車事業会計', '水道事業会計', '下水道事業会計'];
const accountOf = ({ city: { account: a } }: CityMapProgram) => a === '一般会計' ? a : ENTERPRISE.includes(a) ? '企業会計' : '特別会計';
const NO_MATCH = '前年度に同じ名前がない';
export const CHANGES = ['増えた', '変わらない', '減った', NO_MATCH] as const;
export function changeOf(p: CityMapProgram): (typeof CHANGES)[number] {
  const now = amountOf(p, MAP_YEAR), before = amountOf(p, MAP_YEAR - 1);
  if (before === null || now === null) return NO_MATCH;
  return now > before ? '増えた' : now < before ? '減った' : '変わらない';
}
const CHANGE_COLORS: Record<string, string> = { 増えた: '#2a78d6', 変わらない: '#c9c5bb', 減った: '#eb6834', [NO_MATCH]: '#4a3aa7' };

/** 本家のバブル図に無い種類（給与、返済など）は丸にしない */
export function toMapPoints(items: readonly CityMapProgram[], evaluations: readonly CityEvaluation[]): CityMapPoint[] {
  const sheets = new Map(evaluations.map(e => [e.id, e]));
  return items.filter(item => outOfScope(item) === null).map(item => ({
    pid: `prog-${item.id}`, name: item.name, bureau: item.bureau, x: item.x, y: item.y, item,
    evaluation: item.evaluationId === null ? null : sheets.get(item.evaluationId) ?? null,
  }));
}

function colorKey(p: CityMapPoint, mode: ColorMode): string {
  if (mode === 'bureau') return p.bureau;
  if (mode === 'change') return changeOf(p.item);
  if (mode === 'account') return accountOf(p.item);
  if (!p.evaluation) return NO_SHEET;
  if (mode === 'result') return indicatorResult(p.evaluation);
  const values = mode === 'method' ? p.evaluation.methods : p.evaluation.expense;
  return values.length === 0 ? '記載なし' : values.length === 1 ? values[0] : '複数';
}

/** 凡例は常に全件から作る。絞り込んでも色が入れ替わらない */
export function buildLegend(points: CityMapPoint[], mode: ColorMode): LegendEntry[] {
  const counts = new Map<string, number>();
  for (const p of points) { const k = colorKey(p, mode); counts.set(k, (counts.get(k) ?? 0) + 1); }
  if (mode === 'change') return CHANGES.filter(k => counts.has(k)).map(k => ({ key: k, label: k, color: CHANGE_COLORS[k], count: counts.get(k)! }));
  const grey = new Set(['記載なし', '比べられない', NO_SHEET]);
  const order = mode === 'result' ? [...INDICATOR_RESULTS, NO_SHEET].filter(r => counts.has(r)).map(r => [r, counts.get(r)!] as const)
    : [...counts].sort((a, b) => Number(grey.has(a[0])) - Number(grey.has(b[0])) || b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
  const entries: LegendEntry[] = order.slice(0, SERIES.length).map(([key, count], i) => ({ key, label: key, count, color: key === NO_SHEET ? NO_SHEET_COLOR : grey.has(key) ? OTHER_COLOR : SERIES[i] }));
  const tail = order.slice(SERIES.length);
  if (tail.length) entries.push({ key: OTHER_KEY, label: `その他 ${tail.length}局`, color: OTHER_COLOR, count: tail.reduce((s, [, n]) => s + n, 0), isOther: true });
  return entries;
}
export function legendKeyOf(p: CityMapPoint, mode: ColorMode, legend: LegendEntry[]): string {
  const key = colorKey(p, mode);
  return legend.some(e => e.key === key) ? key : OTHER_KEY;
}

export const sizeValue = (p: CityMapPoint, m: SizeMetric): number | null =>
  m === 'uniform' ? null : m === 's2025' ? p.item.city.settled?.amount ?? null : amountOf(p.item, Number(m.slice(1)));

const MIN_R = 2.5, MAX_R = 14, RANK_EXP = 1.5;
/** 半径は値そのものではなく、全事業の中での順位で決める（元と同じ。金額の開きが大きく、比例では小さい事業が読めないため） */
export function buildSizeScale(points: CityMapPoint[], metric: SizeMetric) {
  if (metric === 'uniform') return { radius: () => 5, ticks: [] as { label: string; radius: number }[] };
  const values = points.map(p => sizeValue(p, metric)).filter((v): v is number => v !== null && v > 0).sort((a, b) => a - b);
  const n = values.length;
  const toRadius = (t: number) => MIN_R + (MAX_R - MIN_R) * Math.pow(Math.max(0, Math.min(1, t)), RANK_EXP);
  const rank = (v: number) => { let lo = 0, hi = n; while (lo < hi) { const mid = (lo + hi) >> 1; if (values[mid] <= v) lo = mid + 1; else hi = mid; } return n <= 1 ? 1 : (lo - 1) / (n - 1); };
  // 0円、記載なし、同じ名前の事業が無い年度は最小の点にする。消すと「無い」ことが見えなくなる
  const radius = (p: CityMapPoint) => { const v = sizeValue(p, metric); return v === null || v <= 0 ? MIN_R : toRadius(rank(v)); };
  const label = (v: number) => cityYen(v).replace('円', '');
  const ticks = n ? ([['中央', 0.5], ['上位10%', 0.9], ['最大', 1]] as const).map(([name, t]) => ({ label: `${name} ${label(values[Math.round(t * (n - 1))])}`, radius: toRadius(t) })) : [];
  return { radius, ticks };
}
