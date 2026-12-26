/** 札幌市版: 出資団体への支払いの集計と並べ替え（2026-12-26 追加） */
import type { AffiliatePayment, CityAffiliate } from '@/types/city-pages';
import { matchesQuery } from './city-format';

export const AFFILIATES_PATH = '/data/sapporo-affiliates.json';
/** 市の決算の年度 */
export const AFFILIATE_YEARS = [2023, 2024] as const;
export const PAYMENT_KINDS = { consign: '業務委託料', managed: '指定管理費', grant: '補助金・交付金・負担金' } as const;
export type PaymentKind = keyof typeof PAYMENT_KINDS;
export const KIND_KEYS = Object.keys(PAYMENT_KINDS) as PaymentKind[];
export const paymentTotal = (p: AffiliatePayment) => p.consign + p.managed + p.grant;

export const KIND_FILTERS = { ...PAYMENT_KINDS, none: '支払いなし' } as const;
export type KindFilter = keyof typeof KIND_FILTERS;
/** 2つの年度のどちらかに、その種類の支払いがあるか */
export const matchesKind = (a: CityAffiliate, kind: KindFilter): boolean =>
  kind === 'none' ? paymentTotal(a.previous) + paymentTotal(a.current) === 0 : a.previous[kind] + a.current[kind] > 0;

export const AFFILIATE_SORTS = { current: '2024年度の支払い', previous: '2023年度の支払い', delta: '増減額', share: '市の出資割合', name: '団体名' } as const;
export type AffiliateSort = keyof typeof AFFILIATE_SORTS;

export function affiliateTotals(items: CityAffiliate[]) {
  const sum = (year: 'previous' | 'current') => ({
    consign: items.reduce((s, a) => s + a[year].consign, 0), managed: items.reduce((s, a) => s + a[year].managed, 0), grant: items.reduce((s, a) => s + a[year].grant, 0),
  });
  return { previous: sum('previous'), current: sum('current') };
}

export function listAffiliates(items: CityAffiliate[], o: { q: string; kind: KindFilter | ''; sort: AffiliateSort; desc: boolean }): CityAffiliate[] {
  const value = (a: CityAffiliate) => {
    const previous = paymentTotal(a.previous), current = paymentTotal(a.current);
    return o.sort === 'share' ? a.share : o.sort === 'previous' ? previous : o.sort === 'delta' ? current - previous : current;
  };
  return items.filter(a => (!o.q.trim() || matchesQuery([a.name, a.form, a.bureau, a.dept].join(' '), o.q)) && (!o.kind || matchesKind(a, o.kind))).sort((a, b) => {
    const c = o.sort === 'name' ? a.name.localeCompare(b.name, 'ja') : value(a) - value(b);
    return (o.desc ? -c : c) || a.id - b.id;
  });
}
