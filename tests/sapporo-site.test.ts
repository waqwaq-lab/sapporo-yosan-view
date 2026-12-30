import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { PAGES } from '../components/navigation/pages';
import { gunzipSync } from 'node:zlib';
import { SAPPORO_BASES_BY_YEAR, sapporoGraphFileName, type UnifiedBasis, type UnifiedGraph } from '../types/unified-budget';
import { UNIFIED_FILTER_DEFAULT } from '../types/unified-budget-view';
import { applyFilter, toViewGraph } from '../app/lib/unified-budget/transform';
import { cityColumns, cityRelatedIds, mergeMinistries, splitMinistriesByAccount } from '../app/lib/unified-budget/city-accounts';
import { CITY_SOURCES, SETTLEMENT_SOURCES } from '../app/lib/city-sources';
import { SOURCE_URL } from '../app/lib/product';
import { BASE_PATH, isPagePath, pageUrl, withBase } from '../app/lib/site-url';

const SETTLED_YEARS = [2023, 2024, 2025];
const years = Object.keys(SAPPORO_BASES_BY_YEAR).map(Number);
const load = (year: number, basis: UnifiedBasis = 'initial'): UnifiedGraph => JSON.parse(gunzipSync(readFileSync(`public/data/${sapporoGraphFileName(year, basis)}.gz`)).toString('utf8'));

test('元データと1円単位で照合できる', () => {
  const out = execFileSync(process.execPath, ['scripts/sapporo/generate-sapporo-graph.mjs', '--check'], { encoding: 'utf8' });
  assert.equal(out.match(/照合OK/g)?.length, years.length + SETTLED_YEARS.length);
});

for (const year of years) {
  test(`${year}年度: 14会計がそろい、市が公表していない列と国のデータは無い`, () => {
    const g = load(year);
    assert.equal(g.nodes.filter(n => n.col === 'account').length, 14);
    assert.equal(g.metadata.hasSpending, false);
    assert.equal(g.nodes.filter(n => ['program-spending', 'recipient', 'award'].includes(n.col)).length, 0);
    assert.ok(g.nodes.filter(n => n.col === 'program').every(n => n.city && n.city.history.find(h => h.year === year)?.amount === n.value));
    for (const d of g.metadata.documents ?? []) assert.ok(CITY_SOURCES.some(s => s.year === year && s.url === d.url));
  });
}

/** 「決算 局別施策の概要」の各会計予算との比較表。一般会計の歳入・歳出と、国民健康保険会計の歳入（円）。原本から書いた */
const OFFICIAL_SETTLED: Record<number, [number, number, number]> = {
  2023: [1_210_316_693_029, 1_201_095_316_076, 183_934_324_142],
  2024: [1_240_188_317_114, 1_230_300_034_368, 181_041_924_494],
  2025: [1_262_303_053_685, 1_250_210_529_172, 178_744_766_146],
};
for (const year of SETTLED_YEARS) {
  test(`${year}年度の決算: 市の比較表の額に一致し、会計・事業のつながりが混ざらない`, () => {
    const g = load(year, 'settlement'), find = (name: string) => g.nodes.find(n => n.col === 'account' && n.name === name)!;
    assert.deepEqual([find('一般会計').revenueAmount, find('一般会計').value, find('国民健康保険会計').revenueAmount], OFFICIAL_SETTLED[year]);
    assert.equal(g.nodes.filter(n => n.col === 'account').length, 14);
    assert.equal(g.metadata.basis, 'settlement');
    const programs = g.nodes.filter(n => n.col === 'program');
    for (const n of programs) {
      assert.deepEqual(n.city?.settled && [n.city.settled.year, n.city.settled.amount], [year, n.value], n.name);
      assert.ok(SETTLEMENT_SOURCES.some(s => s.year === year && s.title === n.city?.sourceTitle && n.sourceUrl?.startsWith(`${s.url}#page=`)), n.name);
    }
    // 予算の図と番号が同じ事業は、同じ会計・同じ名前。違う事業の番号を使い回していない
    const plain = (s: string) => s.normalize('NFKC').replace(/[\s・,、－ー-]/g, '');
    const budget = new Map(years.flatMap(y => load(y).nodes.filter(n => n.col === 'program').map(n => [n.id, plain(n.name) + n.city!.account] as const)));
    assert.ok(programs.filter(n => budget.has(n.id)).length > 1200);
    for (const n of programs) if (budget.has(n.id)) assert.equal(plain(n.name) + n.city!.account, budget.get(n.id));
    const view = toViewGraph(g), split = splitMinistriesByAccount(view);
    for (const a of view.nodes.filter(n => n.details.column === 'account')) {
      assert.equal((cityColumns(split, a.id, 'down').get('program') ?? []).length, view.nodes.filter(n => n.details.column === 'program' && n.details.city?.account === a.name).length, a.name);
    }
  });
}

test('決算のデータに、基金の名前に入った個人名が残っていない', () => {
  for (const y of SETTLED_YEARS) {
    const names = [...JSON.parse(readFileSync(`data/sapporo/meisai_${y}.json`, 'utf8')).spent.map((r: string[]) => r[2]), ...JSON.parse(readFileSync(`data/sapporo/kessan_${y}.json`, 'utf8')).rows.map((r: string[]) => r[2])];
    for (const n of names) if (/奨学基金/.test(n)) assert.match(n, /^(（個人名）|特別)?奨学基金/);
    assert.ok(names.some(n => n.startsWith('（個人名）')));
  }
});

test('会計の絞り込みは、一般・特別・企業を足すと全体に一致する', () => {
  const base = toViewGraph(load(2026));
  const total = (g: ReturnType<typeof applyFilter>) => Math.round(g.nodes.filter(n => n.details.column === 'program').reduce((s, n) => s + n.value, 0));
  const parts = (['general', 'special', 'enterprise'] as const).map(a => total(applyFilter(base, { ...UNIFIED_FILTER_DEFAULT, accountTypes: [a] })));
  assert.ok(parts.every(v => v > 0));
  assert.equal(parts.reduce((a, b) => a + b, 0), 2_040_518_000_000);
});

for (const year of years) {
  test(`${year}年度: 会計・局・事業の内訳が、局を経由しても別会計と混ざらない`, () => {
    const view = toViewGraph(load(year));
    const split = splitMinistriesByAccount(view);
    const programs = view.nodes.filter(n => n.details.column === 'program');
    // 分けて戻すと元と同じ
    const merged = mergeMinistries(split);
    const totals = (g: typeof view) => new Map(g.nodes.map(n => [n.id, n.value]));
    assert.deepEqual(new Map([...totals(merged)].sort()), new Map([...totals(view)].sort()));
    assert.equal(merged.links.length, view.links.length);
    for (const a of view.nodes.filter(n => n.details.column === 'account')) {
      const rows = cityColumns(split, a.id, 'down').get('program') ?? [];
      const own = new Map(programs.filter(p => p.details.city?.account === a.name).map(p => [p.id, p.value]));
      assert.equal(rows.length, own.size, a.name);
      for (const r of rows) assert.ok(Math.abs(r.value - (own.get(r.id) ?? -1)) < 1, `${a.name} ${r.name}`);
      const lit = [...cityRelatedIds(view, split, a.id)].filter(id => id.startsWith('prog-'));
      assert.equal(lit.length, own.size, `${a.name} の強調`);
    }
    for (const m of view.nodes.filter(n => n.details.column === 'ministry')) {
      const rows = cityColumns(split, m.id, 'down').get('program') ?? [];
      assert.equal(rows.length, programs.filter(p => p.details.rsMinistry === m.name).length, m.name);
    }
    for (const p of programs.filter((_, i) => i % 40 === 0)) {
      assert.deepEqual(cityColumns(split, p.id, 'up').get('account')?.map(n => n.name), [p.details.city?.account], p.name);
    }
    // 局で絞り込んだときも、会計の額はその局・その会計の事業の合計になる（按分しない）
    const filtered = mergeMinistries(applyFilter(split, { ...UNIFIED_FILTER_DEFAULT, ministries: ['保健福祉局'] }));
    for (const a of filtered.nodes.filter(n => n.details.column === 'account')) {
      const own = filtered.nodes.filter(n => n.details.column === 'program' && n.details.city?.account === a.name).reduce((s, n) => s + n.value, 0);
      assert.ok(own > 0 && Math.abs(a.value - own) < 1, a.name);
    }
  });
}

test('公開する画面に、元の運営者の連絡先・フォーム・解析が残っていない', () => {
  for (const f of ['app/page.tsx', 'app/layout.tsx', 'app/terms/page.tsx', 'app/privacy/page.tsx', 'components/legal/LegalLinks.tsx', 'components/legal/LegalDocument.tsx', 'components/navigation/AppHeader.tsx', 'components/navigation/PageNavMenu.tsx']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /support@team-mir|docs\.google\.com|GoogleAnalytics|AiAssistant/, f);
  }
  const credit = readFileSync('components/legal/LegalLinks.tsx', 'utf8');
  assert.match(credit, /このサイトは市民向けの非公式な解説ページです。正式な数字は札幌市の予算書・決算書などの公表資料を、議決の内容は札幌市議会の会議録・議決結果をご確認ください。/);
  assert.match(credit, /AGPL-3\.0/);
});

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);

test('配るファイルは札幌市のものだけ（国のデータやお手本側の画像を置かない）', () => {
  assert.deepEqual(files('public').filter(f => !/^public\/(data\/sapporo-|downloads\/sapporo\/)/.test(f)), []);
});

test('メニューの画面はすべてあり、API を呼ばず、外部へ送信しない', () => {
  for (const p of PAGES) assert.ok(existsSync(`app${p.href}/page.tsx`), p.href);
  assert.ok(!existsSync('app/api'));
  for (const f of ['app', 'client', 'components'].flatMap(files).filter(f => /\.tsx?$/.test(f))) {
    const code = readFileSync(f, 'utf8');
    assert.doesNotMatch(code, /fetch\(\s*[`'"](?:\/api\/|https?:)|sendBeacon|XMLHttpRequest|team-mir\.ai/, f);
  }
});

test('公開場所の住所: データ・ダウンロード・画面の住所に、リポジトリの名前が付く', () => {
  assert.equal(withBase('/data/x.json'), '/sapporo-yosan-view/data/x.json');
  assert.equal(pageUrl('/'), 'https://waqwaq-lab.github.io/sapporo-yosan-view/');
  assert.equal(pageUrl('/quality'), 'https://waqwaq-lab.github.io/sapporo-yosan-view/quality/');
  for (const p of ['/sapporo-yosan-view/quality', '/sapporo-yosan-view/quality/']) assert.ok(isPagePath(p, '/quality'));
  assert.ok(!isPagePath('/sapporo-yosan-view/vendors/', '/quality'));
  assert.equal(SOURCE_URL, `https://github.com/waqwaq-lab${BASE_PATH}`);
  // next/link 以外で、サイトのいちばん上からの住所を直書きしない（GitHub Pages では別の場所を指す）
  for (const f of ['app', 'client', 'components'].flatMap(files).filter(f => /\.tsx?$/.test(f))) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /fetch\(\s*[`'"]\/|<a\s[^>]*href=["']\/|(?:push|replace)State\([^)]*['"`]\/|<img\s[^>]*src=["']\//, f);
  }
});

test('当初予算の目の名前に、隣の欄の文字が混ざったり、途中で切れたりしたものが無い', () => {
  const plain = (s: string) => s.normalize('NFKC').replace(/[\s・,、－ー-]/g, '');
  const official = new Set(SETTLED_YEARS.flatMap(y => (JSON.parse(readFileSync(`data/sapporo/meisai_${y}.json`, 'utf8')) as { spent: string[][] }).spent.map(r => plain(r[3]))));
  // 明細書は2025年度までなので、2026年度に新しくできた目は、予算説明書で確かめてここに書く
  const newIn2026 = ['商工労働費'];
  for (const year of years) for (const n of load(year).nodes.filter(n => n.col === 'koumoku' && n.subItemName)) {
    assert.ok(official.has(plain(n.subItemName!)) || (year === 2026 && newIn2026.includes(n.subItemName!)), `${year}年度 ${n.organization} ${n.subItemName}`);
  }
  const row = (y: number, name: string) => load(y).nodes.find(n => n.col === 'koumoku' && n.subItemName === name);
  for (const y of years) assert.ok(row(y, '保健事業費') && row(y, '北海道後期高齢者医療広域連合負担金'), `${y}年度`);
});

test('事業の番号は台帳に固定され、バブル図の配置と合っている', () => {
  const ids = JSON.parse(readFileSync('data/sapporo/program_ids.json', 'utf8')) as { next: number; budget: Record<string, number>; settled: Record<string, number> };
  const all = [...Object.values(ids.budget), ...Object.values(ids.settled)];
  assert.equal(new Set(all).size, all.length);
  assert.ok(Math.max(...all) < ids.next);
  const map = JSON.parse(readFileSync('data/sapporo/programs_map.json', 'utf8')) as Record<string, unknown>;
  for (const n of load(2026).nodes.filter(n => n.col === 'program')) assert.ok(String(n.projectId) in map, n.name);
});
