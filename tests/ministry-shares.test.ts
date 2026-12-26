import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ancestorsByColumn, descendantsByColumn } from '../app/lib/unified-budget/focus';
import { formatMinistryShare, ministryShares } from '../app/lib/unified-budget/ministry-shares';
import { applyFilter, applyTopN, collapseColumns, toViewGraph } from '../app/lib/unified-budget/transform';
import type { UnifiedColumn, UnifiedGraph } from '../types/unified-budget';
import {
  UNIFIED_FILTER_DEFAULT, UNIFIED_PRESET_COLUMNS, type UnifiedViewGraph, type UnifiedViewNode,
} from '../types/unified-budget-view';

const ministry = 'テスト省';
function row(id: string, column: UnifiedColumn, value: number): UnifiedViewNode {
  return { id, type: column, name: id, value, details: { column, ministry, accountType: 'general' } };
}
const columns: UnifiedColumn[] = ['account', 'ministry', 'section'];
const parent = row('min', 'ministry', 10_000_000_000);
const org = row('org', 'organization', parent.value);
const small = row('小項', 'section', 2_500_000_000);
const big = row('大項', 'section', 7_500_000_000);
const source: UnifiedViewGraph = {
  nodes: [row('general', 'account', 30_000_000_000), parent, org, small, big],
  links: [
    { source: 'general', target: 'min', value: parent.value },
    { source: 'min', target: 'org', value: parent.value },
    { source: 'org', target: small.id, value: small.value },
    { source: 'org', target: big.id, value: big.value },
  ],
};
function breakdown(graph: UnifiedViewGraph, id: string, visible = columns, limit = 0, offset = 0) {
  const { nodes, links } = collapseColumns(graph, visible);
  const selected = applyTopN({ nodes, links }, { section: limit }, { section: offset }).nodes.find(n => n.id === id)!;
  const tabs = [...ancestorsByColumn(nodes, links, id), ...descendantsByColumn(nodes, links, id)]
    .map(([column, items]) => ({ column, items }));
  return { selected, tabs, shares: ministryShares(selected, graph.nodes, links, visible, tabs) };
}

test('100億円の所管で25億円は25%。上位件数・表示位置を変えても、所管への会計別金額と内訳全件が基準', () => {
  for (const [limit, offset] of [[0, 0], [1, 0], [1, 1]]) {
    const { selected, tabs, shares } = breakdown(source, parent.id, columns, limit, offset);
    assert.deepEqual(shares, [
      { column: 'section', total: parent.value, scope: '一般会計' },
      { column: 'account', total: parent.value, scope: '一般会計' },
    ]);
    const section = tabs.find(t => t.column === 'section')!;
    assert.deepEqual(section.items.map(item => formatMinistryShare(item.value, shares[0].total)), ['75%', '25%']);
  }
  const all = breakdown(source, parent.id, ['account', 'ministry', 'organization', 'section']);
  assert.deepEqual(all.shares.map(s => s.column), ['organization', 'account']);
});

test('列の畳み込みで残った1項に全額が再配分されても、元の25億円を100%と誤表示しない', () => {
  const filtered = applyFilter(source, { ...UNIFIED_FILTER_DEFAULT, nameQuery: small.name });
  const { shares, tabs } = breakdown(filtered, parent.id);
  const remaining = tabs.find(t => t.column === 'section')!.items;
  assert.deepEqual(remaining.map(r => r.value), [parent.value]);
  assert.equal(filtered.nodes.find(r => r.id === small.id)!.value, small.value);
  assert.ok(!shares.some(s => s.column === 'section'));
});

test('分母ゼロ・不明、集約、推定、重複、1円の差がある場合は構成比を出さない', () => {
  const visible: UnifiedColumn[] = ['ministry', 'section'];
  const links = [small, big].map(n => ({ source: parent.id, target: n.id, value: n.value }));
  const compute = (p = parent, items = [small, big], edges = links) =>
    ministryShares(p, [p, small, big], edges, visible, [{ column: 'section', items }]);
  assert.equal(compute().length, 1);
  for (const value of [0, -1, NaN, Infinity, parent.value + 1]) assert.deepEqual(compute({ ...parent, value }), []);
  assert.deepEqual(compute({ ...parent, details: { ...parent.details, aggregated: true } }), []);
  assert.deepEqual(compute(parent, [small, small]), []);
  assert.deepEqual(compute(parent, [{ ...small, value: small.value + 1 }, big]), []);
  assert.deepEqual(compute(parent, [small, big], links.map(l => ({ ...l, inferred: 'note' as const }))), []);
  assert.deepEqual(compute(parent, [small, big], [...links, links[0]]), []);
  assert.deepEqual(ministryShares(null, [], [], [], []), []);
  assert.deepEqual(ministryShares(small, source.nodes, links, visible, []), []);
});

test('府省庁基準は全事業で計算する。300行で切った値や、所管からの事業への按分は使わない', () => {
  const rs = { ...parent, value: 400, details: { ...parent.details, rsMinistry: ministry } };
  const programs = Array.from({ length: 400 }, (_, i) => ({
    ...row('事業' + i, 'program', 1),
    details: { column: 'program' as const, kind: 'rs' as const, rsMinistry: ministry, projectId: i },
  }));
  const edges = programs.map(n => ({ source: rs.id, target: n.id, value: 1 }));
  const adjustment = { ...programs[0], id: '負額', value: -1 };
  const compute = (p: UnifiedViewNode, items = programs) => ministryShares(p, [p, ...programs, adjustment], edges,
    ['ministry', 'program'], [{ column: 'program', items }]);
  const [share] = compute(rs);
  assert.equal(share.scope, '事業（0円超のみ）');
  assert.equal(share.total, 400);
  assert.equal(formatMinistryShare(programs[0].value, share.total), '0.25%');
  assert.deepEqual(compute(rs, programs.slice(0, 300)), []);
  assert.deepEqual(compute({ ...parent, value: 400 }), []);
});

test('端数は0%・100%と区別し、不正な入力に率を付けない', () => {
  assert.equal(formatMinistryShare(1, 1_000_000), '0.01%未満');
  assert.equal(formatMinistryShare(999_999, 1_000_000), '99.99%超');
  assert.equal(formatMinistryShare(1, 10_000), '0.01%');
  assert.equal(formatMinistryShare(1, 3), '33.33%');
  assert.equal(formatMinistryShare(100, 100), '100%');
  for (const [amount, total] of [[1, 0], [1, NaN], [1, Infinity], [NaN, 1], [-1, 1], [11, 10]]) {
    assert.equal(formatMinistryShare(amount, total), null);
  }
});
