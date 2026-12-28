import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { CityAffiliatesFile, CityContractsFile, CityEvaluationsFile, CityFundsFile } from '../types/city-pages';
import * as ev from '../app/lib/city-evaluations';
import * as vd from '../app/lib/city-vendors';
import * as fd from '../app/lib/city-funds';
import * as af from '../app/lib/city-affiliates';
import { cityDelta, cityYen, matchesQuery } from '../app/lib/city-format';

const load = <T,>(name: string): T => JSON.parse(gunzipSync(readFileSync(`public/data/sapporo-${name}.json.gz`)).toString('utf8'));
const evaluations = load<CityEvaluationsFile>('evaluations').items;
const contracts = load<CityContractsFile>('contracts').items;
const funds = load<CityFundsFile>('funds').items;

test('6画面のデータが、元データと配布する CSV に1件ずつ一致する', () => {
  const out = execFileSync(process.execPath, ['scripts/sapporo/generate-sapporo-pages.mjs', '--check'], { encoding: 'utf8' });
  assert.equal(out.match(/照合OK/g)?.length, 5);
});

test('評価: 件数・合計・比べられない事業の数', () => {
  assert.equal(evaluations.length, 665);
  assert.equal(evaluations.reduce((s, e) => s + (e.settled2024?.total ?? 0), 0), 655_738_188_000);
  // 元の札幌市予算ビューで数えた件数と同じ
  assert.equal(evaluations.filter(e => ev.indicatorResult(e) === '比べられない').length, 114);
  assert.equal(evaluations.filter(e => !e.settled2024).length, 1);
  // 分布の棒は、全事業をちょうど1回ずつ数える
  assert.equal(ev.AMOUNT_BINS.reduce((s, b) => s + ev.filterEvaluations(evaluations, { ...ev.EVALUATION_FILTER_DEFAULT, bin: b.key }).length, 0), 665);
});

test('評価: 指標は調書の欄どおりで、評価の文は指標1と指標2に分かれる', () => {
  const pick = (name: string) => evaluations.find(e => e.name === name)!;
  // 原本の PDF で確かめた、読み違いのあった事業
  const snow = pick('道路除雪費');
  assert.deepEqual(snow.indicators.map(x => [x.slot, x.values[2]]), [['活動指標1', '184km'], ['成果指標1', '86%']]);
  assert.match(snow.comments[0], /^冬期間における/);
  const care = pick('介護予防センター等運営費');
  assert.deepEqual(care.indicators.map(x => x.slot), ['活動指標1', '成果指標1', '活動指標2']);
  assert.match(care.comments[1], /^介護予防に資する地域組織/);
  assert.equal(pick('敬老優待乗車証交付費').indicators.length, 2);
  assert.ok(evaluations.every(e => e.indicators.every(x => !/[■□]|という活動/.test(x.values.join()))));
});

test('評価: 記載なしは並べ替えの向きによらず最後で、0円とは区別する', () => {
  for (const desc of [true, false]) assert.equal(ev.sortEvaluations(evaluations, 'settled2024', desc).at(-1)?.settled2024, null);
  assert.notEqual(ev.amountBin(0), ev.amountBin(null));
  assert.equal(cityYen(null), '記載なし');
  assert.equal(cityYen(0), '0円');
  assert.equal(cityDelta(-120_000_000), '−1.2億円');
});

test('評価: 「以下」の予定は、実績が小さいほど予定以上とみなす', () => {
  const make = (plan: string, actual: string) => ({ slot: '活動指標1', name: '', values: ['', plan, actual, '', '', ''] });
  assert.equal(ev.indicatorState(make('10件以下', '8件')), true);
  assert.equal(ev.indicatorState(make('１０', '8')), false);
  assert.equal(ev.indicatorState(make('10人', '8件')), '単位がそろわない');
  assert.equal(ev.indicatorState(make('', '8')), '予定が空欄');
});

test('事業者: まとめても件数と金額が変わらない', () => {
  assert.equal(contracts.length, 7998);
  for (const year of [2023, 2024, 2025, 2026, null]) {
    const list = vd.filterContracts(contracts, { ...vd.VENDOR_FILTER_DEFAULT, year });
    const rows = vd.groupVendors(list);
    const total = list.reduce((s, c) => s + c.amount, 0);
    assert.equal(rows.reduce((s, v) => s + v.amount, 0), total);
    assert.equal(rows.reduce((s, v) => s + v.count, 0), list.length);
    assert.equal(rows.reduce((s, v) => s + v.bidAmount + v.negotiatedAmount, 0), total);
    assert.equal(rows.reduce((s, v) => s + v.bureaus.reduce((a, b) => a + b.amount, 0), 0), total);
  }
});

test('基金: 25件と合計、前年度が0円の基金は増減率を出さない', () => {
  assert.equal(funds.length, 25);
  const csv = readFileSync('data/sapporo/csv/kikin.csv', 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(','));
  assert.deepEqual(fd.fundTotals(funds), { previous: csv.reduce((s, r) => s + Number(r[1]), 0), current: csv.reduce((s, r) => s + Number(r[2]), 0) });
  const last = fd.listFunds(funds, { q: '', change: '', sort: 'rate', desc: true }).at(-1)!;
  assert.equal(last.previous, 0);
});

test('条件は URL に書いて読み戻せる', () => {
  const e = { ...ev.EVALUATION_FILTER_DEFAULT, q: '除雪 機械', bureaus: ['建設局', '環境局'], results: ['比べられない'], bin: '3', sort: 'change' as const, desc: false, page: 2, detail: 12 };
  assert.deepEqual(ev.readEvaluationFilter(new URLSearchParams(ev.evaluationParams(e))), e);
  const v = { ...vd.VENDOR_FILTER_DEFAULT, year: null, q: '清掃', kind: 'negotiated' as const, sort: 'share' as const, vendor: '株式会社清風堂' };
  assert.deepEqual(vd.readVendorFilter(new URLSearchParams(vd.vendorParams(v))), v);
  assert.ok(matchesQuery('株式会社ＡＢＣ サービス', 'abc'));
});

test('出資団体: 合計が市の評価シートの足し上げと合い、個人名を含まない', () => {
  const items = load<CityAffiliatesFile>('affiliates').items;
  assert.equal(items.length, 30);
  const t = af.affiliateTotals(items);
  assert.deepEqual([t.previous.consign, t.previous.managed, t.previous.grant], [28_692_177_000, 12_282_275_000, 2_032_053_000]);
  assert.deepEqual([t.current.consign, t.current.managed, t.current.grant], [33_956_219_000, 12_617_425_000, 2_397_278_000]);
  assert.equal(items.find(a => a.name === '札幌市防災協会')?.dept, '総務課');
  assert.ok(items.every(a => /^[^ 　]+(局|委員会)$/.test(a.bureau) && /課$/.test(a.dept) && a.share > 0 && a.share < 100));
  // 種類で絞ると、その支払いがある団体だけになる。並べ替えは合計の大きい順
  const base = { q: '', kind: '' as const, sort: 'current' as const, desc: true };
  const rows = af.listAffiliates(items, base);
  assert.equal(rows[0].name, '札幌市学校給食会');
  assert.ok(af.listAffiliates(items, { ...base, kind: 'managed' }).every(a => a.current.managed > 0 || a.previous.managed > 0));
  assert.equal(af.listAffiliates(items, { ...base, kind: 'none' }).length, items.filter(a => af.paymentTotal(a.current) + af.paymentTotal(a.previous) === 0).length);
  assert.equal(af.listAffiliates(items, { ...base, q: '消防局' })[0].name, '札幌市防災協会');
});
