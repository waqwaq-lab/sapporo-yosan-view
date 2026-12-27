import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPARISONS, GAP_2035, ISSUES_DATES, ISSUE_SOURCES, MEASURE_DEFAULTS, OUTLOOK, REVISIONS, estimateEffects } from '../app/lib/city-issues';
import { PRIMARY_PAGES, SECONDARY_PAGES } from '../components/navigation/pages';

test('問題と対応案: 本文に書いた差額が、市の推計の数字と合う', () => {
  assert.deepEqual(OUTLOOK.map(o => o.year), Array.from({ length: 10 }, (_, i) => 2026 + i));
  assert.equal(GAP_2035 - OUTLOOK[0].gap, 381);
  assert.equal(OUTLOOK[9].debt - OUTLOOK[0].debt, 374);
  assert.equal(OUTLOOK.find(o => o.fund < 0)?.year, 2031);
  assert.equal(865 - OUTLOOK[0].fund, 85);
});

test('問題と対応案: 試算は、何もしなければ不足がそのまま残り、強めるほど減り、0より下にならない', () => {
  assert.equal(estimateEffects({ construction: 0, otherCosts: 0, fees: 0, tax: 0 }).left, GAP_2035);
  const base = estimateEffects(MEASURE_DEFAULTS), strong = estimateEffects({ construction: 40, otherCosts: 15, fees: 30, tax: 2 });
  assert.deepEqual([base.construction, base.otherCosts, base.fees, base.tax].map(Math.round), [143, 65, 11, 93]);
  assert.ok(base.left < GAP_2035 && strong.left < base.left && strong.left >= 0);
});

test('問題と対応案: 日付・更新の記録・出典があり、主なビューの先頭に出る', () => {
  assert.match(ISSUES_DATES.writtenOn, /^\d{4}年\d{1,2}月\d{1,2}日$/);
  assert.ok(REVISIONS.length > 0 && COMPARISONS.length === 9);
  assert.ok(ISSUE_SOURCES.flatMap(g => g.items).every(s => /^https:\/\/www\.(city\.(sapporo|osaka\.lg|fukuoka\.lg)|soumu\.go)\.jp\//.test(s.url)));
  assert.deepEqual(SECONDARY_PAGES.map(p => p.href), ['/affiliates']);
  assert.deepEqual(PRIMARY_PAGES.map(p => p.href), ['/issues', '/budget-sankey', '/project-bubble', '/quality', '/vendors', '/funds', '/analyze']);
});
