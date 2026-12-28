import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPARISONS, GAP_2035, ISSUES_DATES, ISSUE_SOURCES, MEASURE_DEFAULTS, OUTLOOK, REVISIONS, estimateEffects } from '../app/lib/city-issues';
import { HEALTH_OUTLOOK, HEALTH_RATIOS, healthLevel, outlookLevel } from '../app/lib/city-health';
import { COUNCIL_ENTRIES, councilBillUrl, type CouncilEntry } from '../app/lib/council-bills';
import { PRIMARY_PAGES, SECONDARY_PAGES } from '../components/navigation/pages';

test('課題と対応: 本文に書いた差額が、市の推計の数字と合う', () => {
  assert.deepEqual(OUTLOOK.map(o => o.year), Array.from({ length: 10 }, (_, i) => 2026 + i));
  assert.equal(GAP_2035 - OUTLOOK[0].gap, 381);
  assert.equal(OUTLOOK[9].debt - OUTLOOK[0].debt, 374);
  assert.equal(OUTLOOK.find(o => o.fund < 0)?.year, 2031);
  assert.equal(865 - OUTLOOK[0].fund, 85);
});

test('課題と対応: 試算は、何もしなければ不足がそのまま残り、強めるほど減り、0より下にならない', () => {
  assert.equal(estimateEffects({ construction: 0, otherCosts: 0, fees: 0, tax: 0 }).left, GAP_2035);
  const base = estimateEffects(MEASURE_DEFAULTS), strong = estimateEffects({ construction: 40, otherCosts: 15, fees: 30, tax: 2 });
  assert.deepEqual([base.construction, base.otherCosts, base.fees, base.tax].map(Math.round), [143, 65, 11, 93]);
  assert.ok(base.left < GAP_2035 && strong.left < base.left && strong.left >= 0);
});

test('課題と対応: 日付・更新の記録・出典があり、主なビューの先頭に出る', () => {
  assert.match(ISSUES_DATES.writtenOn, /^\d{4}年\d{1,2}月\d{1,2}日$/);
  assert.ok(REVISIONS.length > 0 && COMPARISONS.length === 9);
  assert.ok(ISSUE_SOURCES.flatMap(g => g.items).every(s => /^https:\/\/(www\.(city\.(sapporo|osaka\.lg|fukuoka\.lg)|soumu\.go|mhlw\.go)|kokkai\.ndl\.go)\.jp\//.test(s.url)));
  assert.deepEqual(SECONDARY_PAGES.map(p => p.href), ['/affiliates']);
  assert.deepEqual(PRIMARY_PAGES.map(p => p.href), ['/issues', '/budget-sankey', '/project-bubble', '/quality', '/vendors', '/funds', '/analyze']);
});

test('市議会での動き: 議案に重複がなく、公開前は市の公式PDF、公開後は市議会版の議案ページにつながる', () => {
  const entries: readonly CouncilEntry[] = Object.values(COUNCIL_ENTRIES);
  const bills = entries.flatMap(e => e.bills);
  assert.equal(entries.length, 10);
  // 議案が無い欄は、見つからなかったことを書く
  assert.ok(entries.every(e => e.bills.length > 0 || /見つけられませんでした/.test(e.note ?? '')));
  assert.equal(new Set(bills.map(b => b.id)).size, bills.length);
  for (const b of bills) {
    const [, term, kind, no] = b.id.match(/^r8-(\d)t-([gi])(\d+)$/) ?? [];
    assert.ok(term, b.id);
    // PDF のファイル名の会期と番号が、議案の番号と合う
    assert.match(b.pdf, new RegExp(`^https://www\\.city\\.sapporo\\.jp/documents/\\d+/08_${term}t_${kind}${no.padStart(2, '0')}(_1)?\\.pdf$`));
    assert.match(b.decided, /^2026年\d{1,2}月\d{1,2}日 可決$/);
    assert.equal(councilBillUrl(b, null), b.pdf);
    assert.equal(councilBillUrl(b, 'https://example.com/x/'), `https://example.com/x/bills/${b.id}/`);
  }
});

test('財政の顔色: 顔は国の基準だけで決まり、基準ちょうどから悪い顔になる', () => {
  assert.equal(healthLevel(HEALTH_RATIOS), 'good');
  assert.deepEqual(HEALTH_OUTLOOK.map(o => outlookLevel(o.over)), ['permit', 'yellow', 'red']);
  assert.deepEqual([17.9, 18, 24.9, 25, 34.9, 35].map(outlookLevel), ['good', 'permit', 'permit', 'yellow', 'yellow', 'red']);
  const only = (name: string, value: number) => healthLevel(HEALTH_RATIOS.map(r => ({ ...r, value: r.name === name ? value : null })));
  assert.deepEqual([only('実質赤字比率', 11.25), only('連結実質赤字比率', 30), only('将来負担比率', 399), only('将来負担比率', 1000)], ['yellow', 'red', 'good', 'yellow']);
  // 主要財政指標の比較に出している実質公債費比率と同じ値
  assert.equal(HEALTH_RATIOS[2].value, COMPARISONS.find(c => c.title === '実質公債費比率')?.values[0]);
});
