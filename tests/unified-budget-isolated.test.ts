import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { applyFilter, applyTopN, collapseColumns, toRsMinistryGraph, toViewGraph } from '../app/lib/unified-budget/transform';
import { descendantsByColumn, focusGraph, relatedNodeIds } from '../app/lib/unified-budget/focus';
import { computeMOFSankeyLayout } from '../app/lib/mof-sankey-layout';
import { UNIFIED_LAYOUT } from '../app/lib/unified-budget/constants';
import { UNIFIED_FILTER_DEFAULT, type UnifiedViewGraph } from '../types/unified-budget-view';
import { UNIFIED_COLUMNS, type UnifiedColumn, type UnifiedGraph } from '../types/unified-budget';

test('目からの流入がシート金額を上回っても、表示・絞り込み・上流からの按分で両者を取り違えない', () => {
  for (const [basis, value] of [['initial', 80], ['supplementary', 70], ['settlement', 25]] as const) {
    const graph = {
      metadata: { basis, budgetYear: 2024 },
      nodes: [
        { id: 'root', col: 'account', value: 100 },
        { id: 'a', col: 'koumoku', value: 40 }, { id: 'b', col: 'koumoku', value: 60 },
        { id: 'p', col: 'program', value: 100, kind: 'rs', projectId: 1, rsCurrentBudget: 90,
          budgetSummary: { fiscalYear: 2024, initialBudget: 80, supplementaryBudget: -10, executedAmount: 25 } },
        { id: 's', col: 'program-spending', value: 20, kind: 'rs', projectId: 1 },
      ],
      edges: [
        { source: 'root', target: 'a', value: 40 }, { source: 'root', target: 'b', value: 60 },
        { source: 'a', target: 'p', value: 40 }, { source: 'b', target: 'p', value: 60 },
        { source: 'p', target: 's', value: 20 },
      ],
    } as UnifiedGraph;
    const base = toViewGraph(graph);
    const view = applyFilter(base, { ...UNIFIED_FILTER_DEFAULT, budgetMax: String(value) });
    const project = view.nodes.find(n => n.id === 'p')!;
    assert.equal(project.value, value);
    assert.equal(project.layoutValue, 100);
    assert.equal(project.details.linkedInflow, 100);
    assert.equal(descendantsByColumn(view.nodes, view.links, 'a').get('program-spending')?.[0]?.value, 8);
    assert.equal(descendantsByColumn(view.nodes, view.links, 'p').get('program-spending')?.[0]?.value, 20);
    assert.ok(!applyFilter(base, { ...UNIFIED_FILTER_DEFAULT, budgetMin: String(value + 1) })
      .nodes.some(n => n.id === 'p'));
    const ministry = toRsMinistryGraph(base).nodes.find(n => n.id === 'p')!;
    assert.equal(ministry.value, 90);
    assert.equal(ministry.details.linkedInflow, undefined);
  }
});

test('当初予算0円の除外では支出側も残さない', () => {
  const graph = { nodes: [
    { id: 'p', name: 'p', col: 'program', kind: 'rs', projectId: 1, value: 0 },
    { id: 's', name: 'p', col: 'program-spending', kind: 'rs', projectId: 1, value: 0 },
  ], edges: [] } as unknown as UnifiedGraph;
  assert.equal(toViewGraph(graph).nodes.length, 0);
  assert.equal(toViewGraph(graph, { keepZeroPrograms: true }).nodes.length, 2);
  // 補正・繰越による予算がある事業は、支出があっても当初予算の対象にはしない。
  graph.nodes[0].rsCurrentBudget = 100;
  graph.nodes[1].value = 80;
  assert.equal(toViewGraph(graph).nodes.length, 0);
  assert.equal(toViewGraph(graph, { keepZeroPrograms: true }).nodes.length, 2);
});

test('孤立した0円の支出ノードもTopNの集約件数に含め、集約を選択できる', () => {
  const view: UnifiedViewGraph = { nodes: [1, 2, 3].flatMap(projectId => [
    { id: `p${projectId}`, name: `p${projectId}`, type: 'program', value: 100 / projectId,
      details: { column: 'program' as const, kind: 'rs' as const, projectId } },
    { id: `s${projectId}`, name: `p${projectId}`, type: 'program-spending', value: 0,
      details: { column: 'program-spending' as const, kind: 'rs' as const, projectId } },
  ]), links: [] };
  const display = applyTopN(view, { program: 1, 'program-spending': 1 }, {});
  const aggregate = display.nodes.find(n => n.details.column === 'program-spending' && n.details.aggregated);
  assert.ok(aggregate);
  assert.equal(aggregate.details.aggregatedCount, 2);
  assert.equal(aggregate.value, 0);
  assert.equal(focusGraph(display.nodes, display.links, aggregate.id).nodes.length, 1);
  assert.equal(display.links.length, 0);
});
