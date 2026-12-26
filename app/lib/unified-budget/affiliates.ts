/**
 * 札幌市版（2026-12-26 追加）: サンキー図の右端に並べる「出資団体」の列。純関数。
 *
 * 金額は市の決算の支払い（業務委託料・指定管理費・補助金等）で、当初予算の内訳ではない。
 * どの事業から払ったかも公表されていないため、金額の帯ではつながず、担当局と団体を点線で示すだけにする。
 */
import type { CityAffiliate } from '@/types/city-pages';
import type { UnifiedViewDetails, UnifiedViewFilter, UnifiedViewNode } from '@/types/unified-budget-view';
import { AFFILIATE_YEARS, paymentTotal } from '../city-affiliates';
import { matchesQuery } from '../city-format';

/** 予算の年度に並べる決算の年度。同じ年度が無ければ、公表されている最新の年度 */
export const affiliateYearFor = (budgetYear: number): number =>
  (AFFILIATE_YEARS as readonly number[]).includes(budgetYear) ? budgetYear : Math.max(...AFFILIATE_YEARS);

/** その年度に支払いがあった団体を、図のノードにする。予算の項目だけにかかる条件があるときは、当てはまるか判断できないので出さない */
export function affiliateNodes(items: readonly CityAffiliate[], budgetYear: number, filter: UnifiedViewFilter): UnifiedViewNode[] {
  if (filter.accountTypes.length > 0 || filter.budgetMin.trim() || filter.budgetMax.trim() || filter.projectQuery.trim()) return [];
  const year = affiliateYearFor(budgetYear);
  return items
    .filter(a => filter.ministries.length === 0 || filter.ministries.includes(a.bureau))
    .filter(a => !filter.nameQuery.trim() || matchesQuery(`${a.name} ${a.bureau}`, filter.nameQuery))
    .map(a => ({ a, value: paymentTotal(year === AFFILIATE_YEARS[0] ? a.previous : a.current) }))
    .filter(({ value }) => value > 0)
    .sort((x, y) => y.value - x.value)
    .map(({ a, value }) => ({ id: `affiliate-${a.id}`, name: a.name, value, type: 'recipient', details: { column: 'recipient', affiliate: a } }));
}

interface NodeLike { id: string; details?: UnifiedViewDetails }

/** 担当局と団体の組。局の列を隠しているときや、その年度に同じ名前の局が無いときは作らない */
export function affiliateConnectors<N extends NodeLike>(nodes: readonly N[]): Array<{ bureau: N; affiliate: N }> {
  const bureaus = new Map(nodes.filter(n => n.details?.column === 'ministry' && !n.details.aggregated).map(n => [n.details?.ministry, n]));
  return nodes.flatMap(n => {
    const bureau = n.details?.affiliate && bureaus.get(n.details.affiliate.bureau);
    return bureau ? [{ bureau, affiliate: n }] : [];
  });
}

/** 選んだ点に連なる強調に、担当局と団体の組を足す。局を選べばその団体、団体を選べばその局 */
export function withAffiliates(related: Set<string>, selectedId: string, nodes: readonly NodeLike[]): Set<string> {
  const out = new Set(related);
  for (const { bureau, affiliate } of affiliateConnectors(nodes)) {
    if (bureau.id === selectedId) out.add(affiliate.id);
    if (affiliate.id === selectedId) out.add(bureau.id);
  }
  return out;
}
