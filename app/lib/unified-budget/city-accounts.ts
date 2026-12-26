/**
 * 札幌市版（2026-12-26 追加）: 局（所管）を通っても会計の区別を失わないようにする。純関数。
 *
 * 局の点は複数の会計が共有するので、元の計算のまま会計から事業へ（または逆に）たどると、
 * 局のところで按分され、同じ局の別会計の事業まで混ざる（例: 介護保険会計の事業 48 件が 344 件になる）。
 * 市のデータは項・目・事業の会計が分かっているため、計算の間だけ局を会計ごとに分け、表示の直前に 1 つへ戻す。
 */
import type { SankeyLink } from '@/types/sankey';
import type { UnifiedColumn } from '@/types/unified-budget';
import { aggregateId, type UnifiedViewGraph, type UnifiedViewNode } from '@/types/unified-budget-view';
import { ancestorsByColumn, descendantsByColumn } from './focus';
import { isAggregateId, relatedSet } from './transform';

const SEPARATOR = '@@';
const mergedId = (id: string) => id.split(SEPARATOR)[0];

function mergeLinks(links: SankeyLink[], source: (l: SankeyLink) => string, target: (l: SankeyLink) => string): SankeyLink[] {
  const merged = new Map<string, SankeyLink>();
  for (const l of links) {
    const s = source(l);
    const t = target(l);
    const found = merged.get(`${s}\t${t}`);
    if (found) found.value += l.value;
    else merged.set(`${s}\t${t}`, { ...l, source: s, target: t });
  }
  return [...merged.values()];
}

function mergeNodes(nodes: UnifiedViewNode[]): UnifiedViewNode[] {
  const merged = new Map<string, UnifiedViewNode>();
  for (const n of nodes) {
    const id = mergedId(n.id);
    const found = merged.get(id);
    if (!found) { merged.set(id, { ...n, id }); continue; }
    found.value += n.value;
    if (found.layoutValue !== undefined || n.layoutValue !== undefined) found.layoutValue = (found.layoutValue ?? 0) + (n.layoutValue ?? 0);
  }
  return [...merged.values()];
}

/** 局を「局@@会計」に分ける。項・会計のノードが持つ会計名（organization）で帯を振り分ける */
export function splitMinistriesByAccount(view: UnifiedViewGraph): UnifiedViewGraph {
  const byId = new Map(view.nodes.map(n => [n.id, n]));
  const isMinistry = (id: string) => byId.get(id)?.details.column === 'ministry';
  const accountOf = (id: string) => byId.get(id)?.details.organization ?? '';
  const values = new Map<string, number>();
  const links = view.links.map(l => {
    if (isMinistry(l.source)) return { ...l, source: `${l.source}${SEPARATOR}${accountOf(l.target)}` };
    if (!isMinistry(l.target)) return l;
    const target = `${l.target}${SEPARATOR}${accountOf(l.source)}`;
    values.set(target, (values.get(target) ?? 0) + l.value);
    return { ...l, target };
  });
  const nodes = view.nodes.filter(n => n.details.column !== 'ministry');
  for (const [id, value] of values) nodes.push({ ...byId.get(mergedId(id))!, id, value });
  return { nodes, links };
}

export function mergeMinistries(view: UnifiedViewGraph): UnifiedViewGraph {
  return { nodes: mergeNodes(view.nodes), links: mergeLinks(view.links, l => mergedId(l.source), l => mergedId(l.target)) };
}

/** 選んだノードにつながるノード（図の強調用）。上位以外の事業などは、その列の集約ノードへ写す */
export function cityRelatedIds(display: UnifiedViewGraph, split: UnifiedViewGraph, selectedId: string): Set<string> {
  const shown = new Set(display.nodes.map(n => n.id));
  const column = isAggregateId(selectedId) ? display.nodes.find(n => n.id === selectedId)?.details.column : undefined;
  const seeds = new Set(split.nodes.filter(n => column ? n.details.column === column && !shown.has(mergedId(n.id)) : mergedId(n.id) === selectedId).map(n => n.id));
  const splitById = new Map(split.nodes.map(n => [n.id, n]));
  const out = new Set<string>([selectedId]);
  for (const id of relatedSet(split.links, seeds)) {
    if (shown.has(mergedId(id))) { out.add(mergedId(id)); continue; }
    const c = splitById.get(id)?.details.column;
    if (c && shown.has(aggregateId(c))) out.add(aggregateId(c));
  }
  return out;
}

/** 選んだノードの上流・下流を列ごとに並べる。局を選んだときは会計ごとの結果を足し合わせる */
export function cityColumns(split: UnifiedViewGraph, selectedId: string, direction: 'up' | 'down'): Map<UnifiedColumn, UnifiedViewNode[]> {
  const walk = direction === 'up' ? ancestorsByColumn : descendantsByColumn;
  const found = new Map<UnifiedColumn, UnifiedViewNode[]>();
  for (const n of split.nodes) {
    if (mergedId(n.id) !== selectedId) continue;
    for (const [column, items] of walk(split.nodes, split.links, n.id)) found.set(column, [...(found.get(column) ?? []), ...items]);
  }
  return new Map([...found].map(([column, items]) => [column, mergeNodes(items).sort((a, b) => b.value - a.value)]));
}
