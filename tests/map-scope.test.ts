/** 札幌市版: バブル図の丸（2026年度当初予算の事業）と、付けた事業評価調書（2026-12-28 追加） */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import type { CityEvaluationsFile, CityProgramsFile } from '@/types/city-pages';
import { excludedCounts, outOfScope } from '@/app/lib/city-map-scope';
import { CHANGES, COLOR_MODE_LABELS, NO_SHEET, amountOf, buildLegend, buildSizeScale, changeOf, legendKeyOf, toMapPoints, type ColorMode } from '@/app/lib/city-map-view';

const load = <T,>(name: string) => JSON.parse(gunzipSync(readFileSync(`public/data/sapporo-${name}.json.gz`)).toString()) as T;
const { items } = load<CityProgramsFile>('programs'), evaluations = load<CityEvaluationsFile>('evaluations').items;
const points = toMapPoints(items, evaluations), sheets = new Map(evaluations.map(e => [e.id, e]));
/** 配布している CSV から、2026年度の事業の数を別に数える */
const csv = readFileSync('data/sapporo/csv/yosan_jigyo_4nen.csv', 'utf8').split(/\r?\n/).filter(l => l.startsWith('2026,'));

test('配るデータは2026年度の全事業で、合計が全会計の総額と一致する', () => {
  assert.equal(items.length, 1293);
  assert.equal(items.length, csv.length);
  assert.equal(new Set(items.map(i => i.id)).size, items.length);
  assert.equal(items.reduce((s, i) => s + amountOf(i, 2026)!, 0), 2_040_518_000_000);
  assert.ok(items.every(p => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1));
});

test('丸は本家と同じ範囲: ほかの会計へ移すお金・事務費・積立金・給与・返済・予備費を除いた1,167件', () => {
  assert.equal(points.length, 1167);
  assert.deepEqual(excludedCounts(items).map(e => e.count), [47, 32, 16, 16, 12, 3]);
  assert.equal(points.length + excludedCounts(items).reduce((s, e) => s + e.count, 0), items.length);
  assert.ok(points.every(p => !/繰出金|積立金|公債|償還金|^職員(給与)?費$|予備費/.test(p.name)));
  // 紛らわしいものは残す
  for (const name of ['納税事務費', '国庫支出金等返還金', '児童手当費', '中小企業金融対策資金貸付金', '庁舎維持管理費']) assert.ok(items.some(i => i.name === name && outOfScope(i) === null), name);
});

test('評価調書は、局と名前が同じ事業だけに1回ずつ付く', () => {
  const plain = (s: string) => s.normalize('NFKC').replace(/[\s・,、]/g, '');
  const linked = items.filter(i => i.evaluationId !== null);
  assert.equal(linked.length, 503);
  assert.equal(new Set(linked.map(i => i.evaluationId)).size, 503);
  for (const i of linked) {
    const e = sheets.get(i.evaluationId!)!;
    assert.equal(plain(e.name), plain(i.name)); assert.equal(e.bureau, i.bureau);
    // 同じ局に同じ名前が複数あるものは、2025年度の予算額まで一致していること
    const same = items.filter(x => x.bureau === i.bureau && plain(x.name) === plain(i.name)).length > 1 || evaluations.filter(x => x.bureau === e.bureau && plain(x.name) === plain(e.name)).length > 1;
    if (same) assert.equal(e.budget2025?.total, amountOf(i, 2025), i.name);
  }
  assert.equal(points.filter(p => p.evaluation).length, 486);
  // 調書が2枚あってどちらか決められないものには付けない
  assert.equal(items.find(i => i.name === '災害対策本部機能強化費')?.evaluationId, null);
});

test('凡例は、どの色分けでも全部の丸を1回ずつ数える', () => {
  for (const mode of Object.keys(COLOR_MODE_LABELS) as ColorMode[]) {
    const legend = buildLegend(points, mode);
    assert.equal(legend.reduce((s, e) => s + e.count, 0), points.length, mode);
    for (const e of legend) assert.equal(points.filter(p => legendKeyOf(p, mode, legend) === e.key).length, e.count, e.label);
  }
  for (const mode of ['result', 'method', 'expense'] as const) assert.equal(buildLegend(points, mode).find(e => e.key === NO_SHEET)?.count, 1167 - 486);
  assert.deepEqual(buildLegend(points, 'account').map(e => e.label).sort(), ['一般会計', '企業会計', '特別会計'].sort());
});

test('前年度との違いは、同じ事業が前年度に無ければ増減にしない', () => {
  for (const i of items) {
    const before = amountOf(i, 2025), now = amountOf(i, 2026)!;
    assert.equal(changeOf(i), before === null ? CHANGES[3] : now > before ? '増えた' : now < before ? '減った' : '変わらない');
  }
});

test('予算額が多い事業ほど、丸が小さくなることはない', () => {
  const { radius } = buildSizeScale(points, 'y2026');
  const sorted = [...points].sort((a, b) => amountOf(a.item, 2026)! - amountOf(b.item, 2026)!).map(radius);
  assert.ok(sorted.every((r, i) => i === 0 || r >= sorted[i - 1]) && sorted.at(-1)! > sorted[0]);
});

test('2025年度の決算額: 市の一覧表と合い、合わない事業は記載なし（null）のまま', () => {
  const source = JSON.parse(readFileSync('data/sapporo/kessan_2025.json', 'utf8')) as { totals: Record<string, number>; rows: [string, string, string, string, number, number][] };
  assert.equal(source.rows.length, 1330);
  // 市の一覧表の合計: 一般会計と特別会計 1,644,911,807,854円、企業会計 293,335,153,007円
  assert.equal(source.rows.reduce((s, r) => s + r[4], 0), 1_644_911_807_854 + 293_335_153_007);
  for (const [account, total] of Object.entries(source.totals)) assert.equal(source.rows.filter(r => r[0] === account).reduce((s, r) => s + r[4], 0), total, account);
  const plain = (s: string) => s.normalize('NFKC').replace(/[\s・,、]/g, '');
  const used = new Set<number>();
  for (const i of items) {
    if (!i.city.settled) continue;
    const { amount, page } = i.city.settled, short = i.city.account.replace(/(事業)?会計$/, '');
    const name = i.city.account.endsWith('事業会計') ? i.name.replace(`（${short}）`, '') : i.name;
    const at = source.rows.findIndex((r, k) => !used.has(k) && r[0] === i.city.account && r[1] === i.bureau && plain(r[3]) === plain(name) && r[4] === amount && r[5] === page);
    assert.ok(at >= 0, i.name); used.add(at);
  }
  assert.equal(used.size, 1195);
  assert.equal(points.filter(p => !p.item.city.settled).length, 85);
  // 資料の31ページで目で確かめた額
  assert.equal(items.find(i => i.name === '北海道新幹線建設負担金')?.city.settled?.amount, 2_961_657_871);
  // 同じ名前が2つあり、どちらか決められないものには付けない
  for (const i of items.filter(x => x.city.account === '介護保険会計' && x.name === '審査支払手数料')) assert.equal(i.city.settled, null);
});
