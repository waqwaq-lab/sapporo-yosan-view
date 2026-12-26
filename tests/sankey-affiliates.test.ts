/** 札幌市版: サンキー図の「出資団体」の列（2026-12-26 追加） */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import type { CityAffiliatesFile } from '@/types/city-pages';
import { SAPPORO_PRESET_COLUMNS, UNIFIED_FILTER_DEFAULT, type UnifiedViewNode } from '@/types/unified-budget-view';
import { affiliateConnectors, affiliateNodes, affiliateYearFor, withAffiliates } from '@/app/lib/unified-budget/affiliates';

const { items } = JSON.parse(gunzipSync(readFileSync('public/data/sapporo-affiliates.json.gz')).toString()) as CityAffiliatesFile;
/** 配布している CSV（千円）から、年度の合計と支払いのあった団体の数を別に数える */
const csv = readFileSync('data/sapporo/csv/dantai.csv', 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(','));
const fromCsv = (year: number) => {
  const paid = csv.filter(r => r[0] === String(year)).map(r => (Number(r[6]) + Number(r[8]) + Number(r[10])) * 1000).filter(v => v > 0);
  return { count: paid.length, total: paid.reduce((s, v) => s + v, 0) };
};
const sum = (nodes: UnifiedViewNode[]) => nodes.reduce((s, n) => s + n.value, 0);
const ministry = (name: string) => ({ id: `min-${name}`, name, value: 1, type: 'ministry', details: { column: 'ministry', ministry: name } }) as UnifiedViewNode;

test('4年度とも、団体の数と合計が元データの決算と一致する', () => {
  for (const [budget, settlement] of [[2023, 2023], [2024, 2024], [2025, 2024], [2026, 2024]]) {
    assert.equal(affiliateYearFor(budget), settlement);
    const nodes = affiliateNodes(items, budget, UNIFIED_FILTER_DEFAULT);
    assert.deepEqual({ count: nodes.length, total: sum(nodes) }, fromCsv(settlement));
  }
});

test('はじめの表示に出資団体の列が入り、事業ごとの支出の列は入らない', () => {
  assert.equal(SAPPORO_PRESET_COLUMNS.full.at(-1), 'recipient');
  assert.ok(!SAPPORO_PRESET_COLUMNS.full.includes('program-spending'));
});

test('すべての団体が、4年度とも図にある担当局と結ばれる', () => {
  for (const year of [2023, 2024, 2025, 2026]) {
    const graph = JSON.parse(gunzipSync(readFileSync(`public/data/sapporo-budget-${year}-initial-graph.json.gz`)).toString());
    const bureaus = graph.nodes.filter((n: { col: string }) => n.col === 'ministry').map((n: { name: string }) => ministry(n.name));
    const nodes = affiliateNodes(items, year, UNIFIED_FILTER_DEFAULT);
    assert.equal(affiliateConnectors([...bureaus, ...nodes]).length, nodes.length);
  }
});

test('局と名前で絞り込め、予算だけにかかる条件があるときは出さない', () => {
  const f = UNIFIED_FILTER_DEFAULT;
  const bureau = affiliateNodes(items, 2026, { ...f, ministries: ['総務局'] });
  assert.ok(bureau.length > 0 && bureau.every(n => n.details.affiliate?.bureau === '総務局'));
  assert.deepEqual(affiliateNodes(items, 2026, { ...f, nameQuery: '国際プラザ' }).map(n => n.name), ['札幌国際プラザ']);
  for (const only of [{ accountTypes: ['general' as const] }, { budgetMin: '1億' }, { budgetMax: '1億' }, { projectQuery: '除雪' }])
    assert.equal(affiliateNodes(items, 2026, { ...f, ...only }).length, 0);
});

test('局を選ぶとその団体が、団体を選ぶとその局だけが強調される', () => {
  const nodes = [ministry('総務局'), ministry('環境局'), ...affiliateNodes(items, 2026, UNIFIED_FILTER_DEFAULT)];
  const own = nodes.filter(n => n.details.affiliate?.bureau === '総務局').map(n => n.id);
  assert.deepEqual([...withAffiliates(new Set(['min-総務局']), 'min-総務局', nodes)].sort(), ['min-総務局', ...own].sort());
  assert.deepEqual([...withAffiliates(new Set([own[0]]), own[0], nodes)].sort(), ['min-総務局', own[0]].sort());
});
