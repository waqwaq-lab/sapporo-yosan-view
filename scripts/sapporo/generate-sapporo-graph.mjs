/**
 * 札幌市の当初予算(data/sapporo/sankey_年度.js、千円)を、サンキー図の統合グラフの形
 * (types/unified-budget.ts の UnifiedGraph、円)に変換し、元データの合計と 1 円単位で照合する。
 *
 * 2026-12-26 札幌市版で追加(元の rs-vis には無い)。
 *
 * - 事業ごとの支出先・再委託は市が公表していないため、列そのものを作らない(推測で埋めない)。
 * - 複数の局が使う項・目は、所管で絞り込めるように局ごとに分ける。
 * - 2025年度の決算額(data/sapporo/kessan_2025.json)は、会計・局・事業名が完全に一致するものだけに付ける。同じ名前が複数あるときは、
 *   まとまりの名前まで一致する1組だけ。合わない事業は null(画面では「記載なし」)。
 * - 他年度の金額は、会計・局・事業名が完全に一致するものだけを並べる(似た名前では結ばない)。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import vm from 'node:vm';

const YEARS = [2023, 2024, 2025, 2026];
const root = new URL('../../', import.meta.url);
const sandbox = { window: {} };
for (const y of YEARS) vm.runInNewContext(readFileSync(new URL(`data/sapporo/sankey_${y}.js`, root), 'utf8'), sandbox);
const SOURCE = sandbox.window.SANKEY;

// 2023年度の一般会計の補正後の額は、2024年度の予算説明書の「前年度」(1,244,185,321千円)による。
// 2024年度の元データの注記は「前年度」欄の説明なので、その欄が無いこの図には出さない
const BONE_BUDGET_NOTE = '2023年度の当初予算は、市長・市議会議員の選挙の年のため、必要最小限にしぼった「骨格予算」です。選挙後の補正を加えると、一般会計は1兆1,922億円から1兆2,442億円になります。ほかの年度と単純には比べられません。';

const GENERAL = '一般会計';
const isEnterprise = name => name.endsWith('事業会計');
const accountType = name => (name === GENERAL ? 'general' : isEnterprise(name) ? 'enterprise' : 'special');
const accountId = name => (name === GENERAL ? 'acct-general' : `acct-${isEnterprise(name) ? 'co' : 'sp'}-${name}`);
const shortAccount = name => name.replace(/(事業)?会計$/, '');
const withAccount = (label, account) => (account === GENERAL ? label : `${label}（${shortAccount(account)}）`);

// 事業を年度をまたいで見分ける鍵。同じ年度に同じ鍵が2つある事業は、目の名前も鍵に加える
const baseKey = (s, j) => [s.acc[s.moku[j[0]][0]], j[1], j[2], j[3]].join('|');
const ambiguous = new Set();
for (const y of YEARS) {
  const seen = new Set();
  for (const j of SOURCE[y].jigyo) {
    const k = baseKey(SOURCE[y], j);
    if (seen.has(k)) ambiguous.add(k);
    seen.add(k);
  }
}
const programKey = (s, j) => {
  const k = baseKey(s, j);
  return ambiguous.has(k) ? `${k}|${s.moku[j[0]][2]}|${s.moku[j[0]][3]}` : k;
};
const amounts = new Map();
for (const y of YEARS) for (const j of SOURCE[y].jigyo) {
  const k = programKey(SOURCE[y], j);
  if (!amounts.has(k)) amounts.set(k, {});
  if (amounts.get(k)[y] !== undefined) throw new Error(`${y}年度: 鍵が重複しています: ${k}`);
  amounts.get(k)[y] = j[4] * 1000;
}
const pidOf = new Map([...amounts.keys()].sort().map((k, i) => [k, i + 1]));

// ── 2025年度の決算額 ──
const SETTLED = JSON.parse(readFileSync(new URL('data/sapporo/kessan_2025.json', root), 'utf8'));
for (const [account, total] of Object.entries(SETTLED.totals)) {
  const sum = SETTLED.rows.reduce((t, r) => t + (r[0] === account ? r[4] : 0), 0);
  if (sum !== total) throw new Error(`決算 ${account}: 事業の合計 ${sum} ≠ 市の一覧表 ${total}`);
}
const plain = name => (name ?? '').normalize('NFKC').replace(/[\s・,、]/g, '');
const groupBy = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (m.has(k)) m.get(k).push(x); else m.set(k, [x]); } return m; };
const settledByName = groupBy(SETTLED.rows, r => [r[0], r[1], plain(r[3])].join('|'));
/** その年度の事業の並びと同じ順で、決算の行か null を返す */
function settledRows(s) {
  const nameKey = j => [s.acc[s.moku[j[0]][0]], j[1], plain(j[3] || j[2])].join('|');
  const twins = groupBy(s.jigyo, nameKey);
  return s.jigyo.map(j => {
    const rows = settledByName.get(nameKey(j)) ?? [], same = twins.get(nameKey(j));
    if (rows.length === 1 && same.length === 1) return rows[0];
    const group = plain(j[2]), hits = rows.filter(r => plain(r[2]) === group);
    return hits.length === 1 && same.filter(x => plain(x[2]) === group).length === 1 ? hits[0] : null;
  });
}

const revenueKind = (name, account) =>
  name === '市税' ? 'tax' : name === '市債' ? 'bond' : name === '保険料' ? 'insurance'
    : name === '繰入金' && account !== GENERAL ? 'internal-transfer' : 'other';

function build(year) {
  const s = SOURCE[year];
  const [budgetDoc, bureauDoc] = s.doc;
  const nodes = new Map();
  const edges = new Map();
  const add = (id, node, value) => {
    const found = nodes.get(id);
    if (found) found.value += value;
    else nodes.set(id, { id, ...node, value });
  };
  const flow = (source, target, value) => {
    const k = `${source}\t${target}`;
    const found = edges.get(k);
    if (found) found.value += value;
    else edges.set(k, { source, target, value });
  };

  const revenueTotal = new Map();
  for (const [a, name, v] of s.rev) {
    const account = s.acc[a];
    const value = v * 1000;
    if (value <= 0) continue;
    const id = `revenue-${accountId(account)}|${name}`;
    add(id, {
      col: 'revenue', name: withAccount(name, account), revenueAmount: value,
      revenueKind: revenueKind(name, account), revenueCategory: isEnterprise(account) ? '企業会計の収入（内訳は未収録）' : name,
      accountType: accountType(account), organization: account, revenueBasis: 'initial',
      ...(isEnterprise(account) ? {} : { sourceUrl: budgetDoc[0] }),
    }, value);
    flow(id, accountId(account), value);
    revenueTotal.set(account, (revenueTotal.get(account) ?? 0) + value);
  }

  const settled = settledRows(s);
  for (const [i, j] of s.jigyo.entries()) {
    const [mokuIndex, bureau, group, title, amount, description, page] = j;
    const [a, kan, kou, moku] = s.moku[mokuIndex];
    const account = s.acc[a];
    const value = amount * 1000;
    const type = accountType(account);
    const common = { accountType: type, ministry: bureau, organization: account, ...(kan ? { kan } : {}) };
    const ids = {
      account: accountId(account),
      ministry: `min-${bureau}`,
      section: `sec-${account}|${kan}|${kou}|${bureau}`,
      koumoku: `km-${account}|${kan}|${kou}|${moku}|${bureau}`,
      program: `prog-${pidOf.get(programKey(s, j))}`,
    };
    add(ids.account, { col: 'account', name: account, accountType: type, organization: account, revenueAmount: revenueTotal.get(account) ?? 0, revenueBasis: 'initial' }, value);
    add(ids.ministry, { col: 'ministry', name: bureau, ministry: bureau }, value);
    add(ids.section, { col: 'section', name: isEnterprise(account) ? withAccount(kou, account) : kou, ...common, sectionName: kou }, value);
    add(ids.koumoku, {
      col: 'koumoku', name: moku || `${withAccount(kou, account)}・目の記載なし`, ...common, sectionName: kou,
      ...(moku ? { subItemName: moku } : {}), ...(isEnterprise(account) ? {} : { sourceUrl: budgetDoc[0] }),
    }, value);
    const history = amounts.get(programKey(s, j));
    add(ids.program, {
      col: 'program', kind: 'rs', name: isEnterprise(account) ? withAccount(title || group, account) : title || group,
      projectId: pidOf.get(programKey(s, j)), rsMinistry: bureau,
      sourceUrl: `${bureauDoc[0]}#page=${page}`,
      city: {
        account, ...(kan ? { kan } : {}), kou, ...(moku ? { moku } : {}),
        ...(title && title !== group ? { group } : {}), ...(description ? { description } : {}),
        page, sourceTitle: bureauDoc[1],
        history: YEARS.map(y => ({ year: y, amount: history[y] ?? null })),
        settled: settled[i] ? { year: SETTLED.year, amount: settled[i][4], page: settled[i][5] } : null,
      },
    }, value);
    flow(ids.account, ids.ministry, value);
    flow(ids.ministry, ids.section, value);
    flow(ids.section, ids.koumoku, value);
    flow(ids.koumoku, ids.program, value);
  }

  const list = [...nodes.values()];
  const gross = s.moku.reduce((t, m) => t + m[4] * 1000, 0);
  const count = col => list.filter(n => n.col === col).length;
  const zero = { rs: gross, transfer: 0, debt: 0, 'local-transfer': 0, reserve: 0, personnel: 0, 'non-program': 0, unmatched: 0, outside: 0 };
  return {
    metadata: {
      budgetYear: year, basis: 'initial', basisLabel: '当初予算', rsMeasureLabel: '当初予算', rsSheetYear: year,
      hasSpending: false, rsAmountKind: 'budget', basisBudgetType: '当初予算', eraLabel: `令和${year - 2018}年度`, unit: 'yen',
      generatedAt: '2026-12-26T00:00:00+09:00',
      totals: { gross, transfer: 0, net: gross, rsLinked: gross, rsProgram: gross, outside: 0, scaledDown: 0, byKind: zero, agency: 0, overviewNet: null },
      counts: {
        revenue: count('revenue'), account: count('account'), ministry: count('ministry'), organization: 0, section: count('section'), koumoku: count('koumoku'),
        program: count('program'), 'program-spending': 0, recipient: 0, award: 0, edges: edges.size, scaledEdges: 0,
      },
      collapsedAccounts: [],
      notes: year === 2023 ? [BONE_BUDGET_NOTE] : [],
      documents: s.doc.map(([url, title]) => ({ url, title })),
    },
    nodes: list,
    edges: [...edges.values()],
  };
}

/** 元データと 1 円単位で照合する。1 つでも違えば書き出さない */
function verify(year, graph) {
  const s = SOURCE[year];
  const problems = [];
  const same = (label, actual, expected) => { if (actual !== expected) problems.push(`${label}: ${actual} ≠ ${expected}`); };
  const byId = new Map(graph.nodes.map(n => [n.id, n]));
  const inflow = new Map();
  const outflow = new Map();
  for (const e of graph.edges) {
    if (!byId.has(e.source) || !byId.has(e.target)) problems.push(`つながり先が無い: ${e.source} → ${e.target}`);
    outflow.set(e.source, (outflow.get(e.source) ?? 0) + e.value);
    inflow.set(e.target, (inflow.get(e.target) ?? 0) + e.value);
  }
  for (const n of graph.nodes) {
    if (n.col !== 'program') same(`${n.id} 流出`, outflow.get(n.id), n.value);
    if (n.col !== 'revenue') same(`${n.id} 流入`, inflow.get(n.id), n.value);
  }
  s.acc.forEach((account, a) => {
    const of = (rows, i) => rows.filter(r => r[0] === a).reduce((t, r) => t + r[i] * 1000, 0);
    const node = byId.get(accountId(account));
    same(`${account} 歳出`, node?.value, of(s.moku, 4));
    same(`${account} 歳入`, node?.revenueAmount, of(s.rev, 2));
    same(`${account} 歳入の列`, inflow.get(accountId(account)), of(s.rev, 2));
  });
  const kouTotal = new Map();
  for (const m of s.moku) {
    const k = [s.acc[m[0]], m[1], m[2], m[3]].join('|');
    kouTotal.set(k, (kouTotal.get(k) ?? 0) + m[4] * 1000);
  }
  for (const [k, v] of kouTotal) same(`目 ${k}`, graph.nodes.filter(n => n.col === 'koumoku' && n.id.startsWith(`km-${k}|`)).reduce((t, n) => t + n.value, 0), v);
  same('事業の件数', graph.metadata.counts.program, s.jigyo.length);
  const gross = graph.metadata.totals.gross;
  for (const col of ['account', 'ministry', 'section', 'koumoku', 'program']) same(`${col} の列の合計`, graph.nodes.filter(n => n.col === col).reduce((t, n) => t + n.value, 0), gross);
  const used = graph.nodes.flatMap(n => n.city?.settled ? [n.city.settled] : []);
  if (used.reduce((t, x) => t + x.amount, 0) > SETTLED.rows.reduce((t, r) => t + r[4], 0)) problems.push('決算額を二重に付けている');
  if (problems.length) throw new Error(`${year}年度の照合に失敗:\n${problems.slice(0, 20).join('\n')}`);
  const c = graph.metadata.counts;
  console.log(`${year}年度 照合OK 全会計 ${gross.toLocaleString()}円 / 歳入${c.revenue} 会計${c.account} 所管${c.ministry} 項${c.section} 目${c.koumoku} 事業${c.program}（うち決算額あり${used.length}）`);
}

for (const year of YEARS) {
  const graph = build(year);
  verify(year, graph);
  if (process.argv.includes('--check')) continue;
  const json = JSON.stringify(graph);
  const file = new URL(`public/data/sapporo-budget-${year}-initial-graph.json`, root);
  writeFileSync(file, json);
  writeFileSync(new URL(`${file}.gz`), gzipSync(json, { level: 9 }));
}
