/** 札幌市版: 基金の残高の並べ替えと増減（2026-12-26 追加） */
import type { CityFund } from '@/types/city-pages';
import { changeRate, matchesQuery } from './city-format';

export const FUNDS_PATH = '/data/sapporo-funds.json';
/** 残高は各年度の決算の数字 */
export const FUND_YEARS = [2024, 2025] as const;
export const FUND_CHANGES = { up: '増えた', down: '減った', same: '変わらない' } as const;
export type FundChange = keyof typeof FUND_CHANGES;
export const fundChange = (f: CityFund): FundChange => f.current > f.previous ? 'up' : f.current < f.previous ? 'down' : 'same';

export const FUND_SORTS = { current: '2025年度の残高', previous: '2024年度の残高', delta: '増減額', rate: '増減率', name: '基金名' } as const;
export type FundSort = keyof typeof FUND_SORTS;
export const fundTotals = (funds: CityFund[]) => ({
  previous: funds.reduce((s, f) => s + f.previous, 0), current: funds.reduce((s, f) => s + f.current, 0),
});
export function listFunds(funds: CityFund[], o: { q: string; change: FundChange | ''; sort: FundSort; desc: boolean }): CityFund[] {
  const value = (f: CityFund) => o.sort === 'delta' ? f.current - f.previous : o.sort === 'rate' ? changeRate(f.previous, f.current) : o.sort === 'name' ? 0 : f[o.sort];
  return funds.filter(f => (!o.q.trim() || matchesQuery(f.name, o.q)) && (!o.change || fundChange(f) === o.change)).sort((a, b) => {
    const va = value(a), vb = value(b);
    if (va === null || vb === null) return va === vb ? a.id - b.id : va === null ? 1 : -1;
    const c = o.sort === 'name' ? a.name.localeCompare(b.name, 'ja') : va - vb;
    return (o.desc ? -c : c) || a.id - b.id;
  });
}
