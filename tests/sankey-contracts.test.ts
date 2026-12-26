/** 札幌市版: サンキー図の「契約（局→事業者）」（2026-12-26 追加） */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import vm from 'node:vm';
import type { CityContractsFile } from '@/types/city-pages';
import { UNIFIED_FILTER_DEFAULT, type UnifiedViewGraph, type UnifiedViewNode } from '@/types/unified-budget-view';
import { cityColumns, cityRelatedIds, mergeMinistries } from '@/app/lib/unified-budget/city-accounts';
import { contractGraph, selectContracts } from '@/app/lib/unified-budget/contracts';
import { applyTopN, sortForDisplay } from '@/app/lib/unified-budget/transform';

const { items } = JSON.parse(gunzipSync(readFileSync('public/data/sapporo-contracts.json.gz')).toString()) as CityContractsFile;
/** 画面用のデータではなく、元データから別に合計する */
const window: { KEIYAKU?: { nen: string; who: string; amt: number; kyoku: string; kind: string }[] } = {};
vm.runInNewContext(readFileSync('data/sapporo/keiyaku.js', 'utf8'), { window });
const original = (year: number) => window.KEIYAKU!.filter(k => k.nen === `令和${year - 2018}年度`);
const F = UNIFIED_FILTER_DEFAULT;
const total = (nodes: UnifiedViewNode[], column: string) => nodes.filter(n => n.details.column === column).reduce((s, n) => s + n.value, 0);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1, `${a} ≠ ${b}`);
const show = (g: UnifiedViewGraph) => sortForDisplay(applyTopN(mergeMinistries(g), {}, {}));

test('4年度とも、局・決め方・事業者の列の合計が元データの契約額と一致する（上位だけ出しても変わらない）', () => {
  for (const year of [2023, 2024, 2025, 2026]) {
    const sum = original(year).reduce((s, k) => s + k.amt, 0);
    const graph = contractGraph(selectContracts(items, year, F));
    for (const view of [mergeMinistries(graph), show(graph)])
      for (const column of ['ministry', 'organization', 'award']) near(total(view.nodes, column), sum);
    assert.equal(new Set(original(year).map(k => k.who)).size, mergeMinistries(graph).nodes.filter(n => n.details.column === 'award').length);
    assert.equal(show(graph).nodes.filter(n => n.details.column === 'award').length, 41);
  }
});

test('局と事業者の組ごとの金額が、決め方の列を通っても元データと一致する', () => {
  const graph = contractGraph(selectContracts(items, 2025, F));
  for (const bureau of new Set(original(2025).map(k => k.kyoku))) {
    const expected = new Map<string, number>();
    for (const k of original(2025)) if (k.kyoku === bureau) expected.set(k.who, (expected.get(k.who) ?? 0) + k.amt);
    const vendors = cityColumns(graph, `bureau-${bureau}`, 'down').get('award') ?? [];
    assert.equal(vendors.length, expected.size, bureau);
    for (const v of vendors) near(v.value, expected.get(v.name) ?? -1);
  }
});

test('事業者を選ぶと、契約のある局だけが強調される', () => {
  const graph = contractGraph(selectContracts(items, 2025, F));
  const name = '札幌総合情報センター株式会社';
  const related = [...cityRelatedIds(show(graph), graph, `vendor-${name}`)].filter(id => id.startsWith('bureau-')).sort();
  assert.deepEqual(related, [...new Set(original(2025).filter(k => k.who === name).map(k => `bureau-${k.kyoku}`))].sort());
});

test('局と名前で絞り込むと、条件に合う契約だけの金額になる', () => {
  const north = contractGraph(selectContracts(items, 2025, { ...F, ministries: ['北区'] }));
  near(total(north.nodes, 'award'), original(2025).filter(k => k.kyoku === '北区').reduce((s, k) => s + k.amt, 0));
  const named = selectContracts(items, 2025, { ...F, nameQuery: '清掃' });
  assert.ok(named.length > 0 && named.every(c => `${c.vendor}${c.name}${c.bureau}`.includes('清掃')));
  assert.equal(contractGraph([]).nodes.length, 0);
});

test('年度ごとの件数と金額が、市の一覧から読み取った値と一致し、局の分からない契約が残っていない', () => {
  const expected = { 2023: [2297, 58_139_807_172], 2024: [2474, 80_020_859_706], 2025: [2306, 73_950_182_225] } as const;
  for (const [year, [count, sum]] of Object.entries(expected)) {
    const own = items.filter(c => c.year === Number(year));
    assert.equal(own.length, count);
    assert.equal(own.reduce((s, c) => s + c.amount, 0), sum);
  }
  assert.equal(items.filter(c => c.year === 2026).length, 921);
  assert.ok(items.every(c => c.bureau && c.bureau !== 'その他'));
});
