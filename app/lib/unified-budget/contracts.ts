/**
 * 札幌市版（2026-12-26 追加）: サンキー図の「契約（局→事業者）」。純関数。
 *
 * 物品・役務の契約結果を 局・区 → 契約の決め方 → 事業者 でつなぐ。予算の図とは別の図で、金額は契約期間全体の額。
 * 契約と予算の事業には共通の番号が無いので、予算の項目とは結ばない。
 * お手本の列のうち、市の予算では使っていない organization を「契約の決め方」、award を「事業者」として使う。
 * 「決め方」は計算の間だけ局ごとに分け（method-bid@@総務局）、どの局の契約かを失わないようにする（city-accounts.ts と同じ方法）。
 */
import type { SankeyLink } from '@/types/sankey';
import type { CityContract } from '@/types/city-pages';
import { UNIFIED_COLUMN_LABELS, type UnifiedColumn } from '@/types/unified-budget';
import type { UnifiedViewFilter, UnifiedViewGraph, UnifiedViewNode } from '@/types/unified-budget-view';
import { matchesQuery } from '../city-format';
import { CONTRACT_KINDS, groupVendors } from '../city-vendors';

export const CONTRACT_COLUMNS: UnifiedColumn[] = ['ministry', 'organization', 'award'];
export const CONTRACT_COLUMN_LABELS: Record<UnifiedColumn, string> = {
  ...UNIFIED_COLUMN_LABELS, ministry: '局・区', organization: '契約の決め方', award: '事業者',
};

/** 局・区と、名前（事業者・契約・局）の条件に合う契約 */
export function selectContracts(items: readonly CityContract[], year: number, filter: UnifiedViewFilter): CityContract[] {
  return items.filter(c => c.year === year
    && (filter.ministries.length === 0 || filter.ministries.includes(c.bureau))
    && (!filter.nameQuery.trim() || matchesQuery(`${c.vendor} ${c.name} ${c.bureau}`, filter.nameQuery)));
}

export function contractGraph(contracts: CityContract[]): UnifiedViewGraph {
  const nodes = new Map<string, UnifiedViewNode>();
  const links = new Map<string, SankeyLink>();
  const add = (id: string, column: UnifiedColumn, name: string, value: number) => {
    const found = nodes.get(id);
    if (found) found.value += value;
    else nodes.set(id, { id, name, value, type: column, details: { column } });
  };
  const flow = (source: string, target: string, value: number) => {
    const key = `${source}\t${target}`;
    const found = links.get(key);
    if (found) found.value += value;
    else links.set(key, { source, target, value });
  };
  for (const vendor of groupVendors(contracts)) {
    const target = `vendor-${vendor.name}`;
    nodes.set(target, { id: target, name: vendor.name, value: vendor.amount, type: 'award', details: { column: 'award', vendor } });
    for (const c of vendor.contracts) {
      const kind = c.negotiated ? 'negotiated' : 'bid';
      const bureau = `bureau-${c.bureau}`;
      const method = `method-${kind}@@${c.bureau}`;
      add(bureau, 'ministry', c.bureau, c.amount);
      add(method, 'organization', CONTRACT_KINDS[kind], c.amount);
      flow(bureau, method, c.amount);
      flow(method, target, c.amount);
    }
  }
  return { nodes: [...nodes.values()], links: [...links.values()] };
}
