/**
 * 札幌市版: 事業評価調書の判定・絞り込み・並べ替え（2026-12-26 追加）。
 * 点数は付けない。市が書いた予定と実績の数字を、そのまま比べた結果だけを出す。
 */
import type { CityEvaluation, CityIndicator } from '@/types/city-pages';
import { matchesQuery } from './city-format';

export const EVALUATIONS_PATH = '/data/sapporo-evaluations.json';
export const INDICATOR_YEARS = ['2023年度実績', '2024年度予定', '2024年度実績', '2025年度予定', '2026年度予定', '2027年度予定'] as const;

const quantity = (s: string) => {
  const t = s.normalize('NFKC').replace(/[,\s]/g, '');
  const m = t.match(/^(約|累計|延べ|計)?(-?\d+(?:\.\d+)?)(\D*)$/);
  if (!m) return null;
  let unit = m[3], direction = 1;
  const d = unit.match(/(以上|以下|以内|未満)$/);
  if (d) { if (d[1] !== '以上') direction = -1; unit = unit.slice(0, -d[1].length); }
  if (/^(年度|位)/.test(unit)) return null;
  return { value: Number(m[2]), unit, direction };
};
export const isBlank = (s: string) => /^[\s\-―ー－—]*$/.test(s);

/** true=予定以上、false=予定未満、文字列=比べられない理由 */
export function indicatorState(indicator: CityIndicator): boolean | string {
  const plan = indicator.values[1], actual = indicator.values[2];
  if (isBlank(plan) && isBlank(actual)) return '予定も実績も空欄';
  if (isBlank(plan)) return '予定が空欄';
  if (isBlank(actual)) return '実績が空欄';
  if (/集計中|未定|未公表|調査中/.test(actual)) return '実績が集計中など';
  const p = quantity(plan), a = quantity(actual);
  if (!p || !a) return /\d/.test(plan.normalize('NFKC')) && /\d/.test(actual.normalize('NFKC')) ? '数字の書き方が複雑' : '数字でない指標';
  if (p.unit && a.unit && p.unit !== a.unit) return '単位がそろわない';
  return p.direction < 0 ? a.value <= p.value : a.value >= p.value;
}

export const INDICATOR_RESULTS = ['すべて予定以上', '一部が予定未満', 'すべて予定未満', '比べられない'] as const;
export type IndicatorResult = typeof INDICATOR_RESULTS[number];
/** 比べられる指標だけで決める。1つも無ければ「比べられない」 */
export function indicatorResult(e: CityEvaluation): IndicatorResult {
  const states = e.indicators.map(indicatorState).filter((s): s is boolean => typeof s === 'boolean');
  if (!states.length) return '比べられない';
  return states.every(Boolean) ? 'すべて予定以上' : states.some(Boolean) ? '一部が予定未満' : 'すべて予定未満';
}
/** 比べられない事業の理由（最も多いもの） */
export function whyNotComparable(e: CityEvaluation): string {
  if (!e.indicators.length) return '市が指標を載せていない';
  const counts = new Map<string, number>();
  for (const i of e.indicators) { const s = indicatorState(i); if (typeof s === 'string') counts.set(s, (counts.get(s) ?? 0) + 1); }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/** 決算の前年度からの増減。どちらかの記載が無ければ null */
export const settledChange = (e: CityEvaluation) =>
  e.settled2023 && e.settled2024 ? e.settled2024.total - e.settled2023.total : null;

/** 2024年度決算の大きさの区分（分布の棒と絞り込みに使う）。下限以上・上限未満 */
export const AMOUNT_BINS = [
  { key: 'none', label: '記載なし', min: null, max: null },
  { key: '0', label: '1千万未満', min: 0, max: 1e7 },
  { key: '1', label: '〜3千万', min: 1e7, max: 3e7 },
  { key: '2', label: '〜1億', min: 3e7, max: 1e8 },
  { key: '3', label: '〜3億', min: 1e8, max: 3e8 },
  { key: '4', label: '〜10億', min: 3e8, max: 1e9 },
  { key: '5', label: '〜30億', min: 1e9, max: 3e9 },
  { key: '6', label: '〜100億', min: 3e9, max: 1e10 },
  { key: '7', label: '100億以上', min: 1e10, max: Infinity },
] as const;
export function amountBin(yen: number | null): string {
  return yen === null ? 'none' : AMOUNT_BINS.find(b => b.min !== null && yen >= b.min && yen < b.max)!.key;
}

export const EVALUATION_SORTS = {
  settled2024: '2024年度決算', change: '前年度からの増減', budget2024: '2024年度予算', settled2023: '2023年度決算',
  budget2025: '2025年度予算', staff: '正規職員の業務量', result: '指標', bureau: '局', name: '事業名', id: '番号',
} as const;
export type EvaluationSort = keyof typeof EVALUATION_SORTS;
export const isTextSort = (k: EvaluationSort) => k === 'name' || k === 'bureau' || k === 'id' || k === 'result';

export interface EvaluationFilter {
  q: string; bureaus: string[]; methods: string[]; results: string[]; expense: string; bin: string;
  sort: EvaluationSort; desc: boolean; page: number; detail: number | null;
}
export const EVALUATION_FILTER_DEFAULT: EvaluationFilter = {
  q: '', bureaus: [], methods: [], results: [], expense: '', bin: '', sort: 'settled2024', desc: true, page: 1, detail: null,
};
export const EVALUATION_PAGE_SIZE = 50;

const sortValue = (e: CityEvaluation, key: EvaluationSort): number | string | null => {
  switch (key) {
    case 'change': return settledChange(e);
    case 'staff': return e.settled2024?.staff ?? null;
    case 'result': return INDICATOR_RESULTS.indexOf(indicatorResult(e));
    case 'bureau': return e.bureau;
    case 'name': return e.name;
    case 'id': return e.id;
    default: return e[key]?.total ?? null;
  }
};
export function sortEvaluations(items: CityEvaluation[], key: EvaluationSort, desc: boolean): CityEvaluation[] {
  return items.map(e => ({ e, v: sortValue(e, key) })).sort((a, b) => {
    // 記載なしは向きによらず最後
    if (a.v === null || b.v === null) return a.v === b.v ? a.e.id - b.e.id : a.v === null ? 1 : -1;
    const c = typeof a.v === 'string' ? a.v.localeCompare(String(b.v), 'ja') : a.v - Number(b.v);
    return (desc ? -c : c) || a.e.id - b.e.id;
  }).map(r => r.e);
}

/** ignoreBin は、棒グラフの件数を数えるとき（自分自身の絞り込みは外す） */
export function filterEvaluations(items: CityEvaluation[], f: EvaluationFilter, ignoreBin = false): CityEvaluation[] {
  return items.filter(e =>
    (!f.q.trim() || matchesQuery([e.name, e.bureau, e.goal, e.background, e.content].join(' '), f.q))
    && (!f.bureaus.length || f.bureaus.includes(e.bureau))
    && (!f.methods.length || f.methods.some(m => e.methods.includes(m)))
    && (!f.results.length || f.results.includes(indicatorResult(e)))
    && (!f.expense || e.expense.includes(f.expense))
    && (ignoreBin || !f.bin || amountBin(e.settled2024?.total ?? null) === f.bin));
}

export function readEvaluationFilter(p: URLSearchParams): EvaluationFilter {
  const sort = p.get('sort') as EvaluationSort | null;
  const detail = Number(p.get('detail')), page = Number(p.get('page'));
  return {
    q: (p.get('q') ?? '').slice(0, 200), bureaus: p.getAll('bureau'), methods: p.getAll('how'), results: p.getAll('result'),
    expense: p.get('expense') ?? '', bin: AMOUNT_BINS.some(b => b.key === p.get('amount')) ? p.get('amount')! : '',
    sort: sort && Object.hasOwn(EVALUATION_SORTS, sort) ? sort : 'settled2024',
    desc: p.get('dir') !== 'asc', page: Number.isInteger(page) && page > 0 ? page : 1,
    detail: Number.isInteger(detail) && detail > 0 ? detail : null,
  };
}
export function evaluationParams(f: EvaluationFilter): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  for (const v of f.bureaus) p.append('bureau', v);
  for (const v of f.methods) p.append('how', v);
  for (const v of f.results) p.append('result', v);
  if (f.expense) p.set('expense', f.expense);
  if (f.bin) p.set('amount', f.bin);
  if (f.sort !== 'settled2024') p.set('sort', f.sort);
  if (!f.desc) p.set('dir', 'asc');
  if (f.page > 1) p.set('page', String(f.page));
  if (f.detail) p.set('detail', String(f.detail));
  return p.toString();
}
