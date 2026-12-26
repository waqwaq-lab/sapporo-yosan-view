/** 札幌市版: 物品・役務の契約を事業者ごとにまとめる（2026-12-26 追加）。名寄せはせず、市の一覧の表記どおりに数える */
import type { CityContract } from '@/types/city-pages';
import { matchesQuery } from './city-format';

export const CONTRACTS_PATH = '/data/sapporo-contracts.json';
export const CONTRACT_YEARS = [2026, 2025, 2024, 2023] as const;
export const VENDOR_PAGE_SIZE = 100;
export const CONTRACT_KINDS = { bid: '競争入札', negotiated: '特定随意契約' } as const;
export type ContractKind = keyof typeof CONTRACT_KINDS;

export interface CityVendor {
  name: string; amount: number; count: number;
  bidAmount: number; bidCount: number; negotiatedAmount: number; negotiatedCount: number;
  /** 金額の大きい順 */
  bureaus: { name: string; amount: number; count: number }[];
  /** 金額の大きい順 */
  contracts: CityContract[];
}

export const VENDOR_SORTS = {
  amount: '契約金額', count: '契約の件数', bidAmount: '競争入札', negotiatedAmount: '特定随意契約', share: '特定随意契約の割合', bureaus: '局の数', name: '事業者名',
} as const;
export type VendorSort = keyof typeof VENDOR_SORTS;

export interface VendorFilter {
  /** null は両年度 */
  year: number | null; q: string; work: string; bureau: string; kind: ContractKind | ''; sort: VendorSort; desc: boolean; page: number; vendor: string;
}
export const VENDOR_FILTER_DEFAULT: VendorFilter = { year: 2025, q: '', work: '', bureau: '', kind: '', sort: 'amount', desc: true, page: 1, vendor: '' };

/** ignoreKind は、契約の決め方ごとの内訳を出すとき */
export function filterContracts(items: CityContract[], f: VendorFilter, ignoreKind = false): CityContract[] {
  return items.filter(c => (f.year === null || c.year === f.year)
    && (!f.bureau || c.bureau === f.bureau)
    && (ignoreKind || !f.kind || c.negotiated === (f.kind === 'negotiated'))
    && (!f.q.trim() || matchesQuery(c.vendor, f.q))
    && (!f.work.trim() || matchesQuery(c.name, f.work)));
}

export function groupVendors(items: CityContract[]): CityVendor[] {
  const map = new Map<string, CityContract[]>();
  for (const c of items) { const list = map.get(c.vendor); if (list) list.push(c); else map.set(c.vendor, [c]); }
  return [...map].map(([name, contracts]) => {
    const sum = (list: CityContract[]) => list.reduce((s, c) => s + c.amount, 0);
    const negotiated = contracts.filter(c => c.negotiated), bid = contracts.filter(c => !c.negotiated);
    const bureaus = new Map<string, { name: string; amount: number; count: number }>();
    for (const c of contracts) {
      const b = bureaus.get(c.bureau) ?? { name: c.bureau, amount: 0, count: 0 };
      b.amount += c.amount; b.count++; bureaus.set(c.bureau, b);
    }
    return {
      name, amount: sum(contracts), count: contracts.length,
      bidAmount: sum(bid), bidCount: bid.length, negotiatedAmount: sum(negotiated), negotiatedCount: negotiated.length,
      bureaus: [...bureaus.values()].sort((a, b) => b.amount - a.amount),
      contracts: [...contracts].sort((a, b) => b.amount - a.amount),
    };
  });
}

export const negotiatedShare = (v: CityVendor) => v.amount > 0 ? v.negotiatedAmount / v.amount : 0;

export function sortVendors(rows: CityVendor[], key: VendorSort, desc: boolean): CityVendor[] {
  const value = (v: CityVendor) => key === 'share' ? negotiatedShare(v) : key === 'bureaus' ? v.bureaus.length : key === 'name' ? 0 : v[key];
  return [...rows].sort((a, b) => {
    const c = key === 'name' ? a.name.localeCompare(b.name, 'ja') : value(a) - value(b);
    return (desc ? -c : c) || b.amount - a.amount || a.name.localeCompare(b.name, 'ja');
  });
}

export function readVendorFilter(p: URLSearchParams): VendorFilter {
  const y = p.get('fiscalYear'), sort = p.get('sort') as VendorSort | null, page = Number(p.get('page')), kind = p.get('kind');
  return {
    year: y === 'all' ? null : (CONTRACT_YEARS as readonly number[]).includes(Number(y)) ? Number(y) : 2025,
    q: (p.get('q') ?? '').slice(0, 200), work: (p.get('work') ?? '').slice(0, 200), bureau: p.get('bureau') ?? '',
    kind: kind === 'bid' || kind === 'negotiated' ? kind : '',
    sort: sort && Object.hasOwn(VENDOR_SORTS, sort) ? sort : 'amount', desc: p.get('dir') !== 'asc',
    page: Number.isInteger(page) && page > 0 ? page : 1, vendor: p.get('vendor') ?? '',
  };
}
export function vendorParams(f: VendorFilter): string {
  const p = new URLSearchParams({ fiscalYear: f.year === null ? 'all' : String(f.year) });
  for (const k of ['q', 'work', 'bureau', 'kind', 'vendor'] as const) if (f[k]) p.set(k, f[k]);
  if (f.sort !== 'amount') p.set('sort', f.sort);
  if (!f.desc) p.set('dir', 'asc');
  if (f.page > 1) p.set('page', String(f.page));
  return p.toString();
}
