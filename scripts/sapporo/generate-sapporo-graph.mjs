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
 * - 決算の図(2023〜2025年度、2026-12-29 追加)は buildSettlement で作る。歳出は「決算 局別施策の概要」の事業ごとの決算額、項と目は settlement-moku.mjs で決めて明細書の額と照合する。
 *   歳入は「歳入歳出決算事項別明細書」の収入済額(一般会計は款、特別会計は項)、企業会計は決算報告書の収入(税込)の合計。
 *   予算の事業と会計・局・事業名が合うものは同じ番号を使い、図を切り替えても選んだ事業が残るようにする。
 * - 他年度の金額は、会計・局・事業名が完全に一致するものだけを並べる(似た名前では結ばない)。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import vm from 'node:vm';
import { assignMoku } from './settlement-moku.mjs';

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
// 事業の番号は台帳(program_ids.json)に固定する。共有された住所(?sel=prog-番号)とバブル図の配置が番号を使うので、名前を直しても番号を変えない。
// 台帳に無い事業だけに、次の番号を付けて書き足す(2026-12-30)
const IDS_FILE = new URL('data/sapporo/program_ids.json', root), IDS = JSON.parse(readFileSync(IDS_FILE, 'utf8')), newIds = [];
const idsFor = (kind, keys) => new Map([...keys].sort().map(k => {
  if (IDS[kind][k] === undefined) { IDS[kind][k] = IDS.next++; newIds.push(k); }
  return [k, IDS[kind][k]];
}));
const pidOf = idsFor('budget', amounts.keys());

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

// ── 決算の図 ──
const SETTLEMENT_YEARS = [2023, 2024, 2025];
const load = name => JSON.parse(readFileSync(new URL(`data/sapporo/${name}.json`, root), 'utf8'));
const KIGYO = load('kigyo_kessan');
const KESSAN = Object.fromEntries(SETTLEMENT_YEARS.map(y => {
  const kessan = load(`kessan_${y}`), meisai = load(`meisai_${y}`);
  return [y, { kessan, meisai, reports: KIGYO[y], place: assignMoku(y, SOURCE[y], kessan.rows, meisai.spent, KIGYO[y]) }];
}));
// 予算に同じ事業が無いものの番号も、台帳に固定する
// 目まで同じ名前の事業が2つある年度があるので(2023年度のスポーツ振興基金造成費。担当の部が違う)、資料に出てくる順の番号も付ける
const spentKeys = Object.fromEntries(SETTLEMENT_YEARS.map(y => {
  const seen = new Map();
  return [y, KESSAN[y].kessan.rows.map((r, i) => {
    const p = KESSAN[y].place[i], k = [r[0], r[1], plain(r[2]), plain(r[3]), plain(p.kou), plain(p.moku)].join('|'), n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    return n === 1 ? k : `${k}|${n}`;
  })];
}));
const extraPid = idsFor('settled', new Set(SETTLEMENT_YEARS.flatMap(y => KESSAN[y].kessan.rows.flatMap((r, i) => KESSAN[y].place[i].budget || r[4] === 0 ? [] : [spentKeys[y][i]]))));
if (new Set([...pidOf.values(), ...extraPid.values()]).size !== pidOf.size + extraPid.size) throw new Error('事業の番号が重なっている');
if (newIds.length) {
  if (process.argv.includes('--check')) throw new Error(`番号の無い事業が${newIds.length}件ある(--check なしで動かすと台帳に足す): ${newIds.slice(0, 3).join('、')}`);
  const table = o => `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${v}`).join(',\n')}\n}`;
  writeFileSync(IDS_FILE, `{"next": ${IDS.next},\n"budget": ${table(IDS.budget)},\n"settled": ${table(IDS.settled)}}\n`);
}

function buildSettlement(year) {
  const s = SOURCE[year], { kessan, meisai, reports, place } = KESSAN[year];
  const nodes = new Map(), edges = new Map();
  const add = (id, node, value) => { const found = nodes.get(id); if (found) found.value += value; else nodes.set(id, { id, ...node, value }); };
  const flow = (source, target, value) => { const k = `${source}\t${target}`, found = edges.get(k); if (found) found.value += value; else edges.set(k, { source, target, value }); };
  const revenueTotal = new Map();
  const earn = (account, name, value, category, sourceUrl) => {
    if (value < 0) throw new Error(`${year}年度 歳入が負: ${account} ${name}`);
    if (value === 0) return;
    const id = `revenue-${accountId(account)}|${name}`, found = nodes.get(id);
    if (found) found.revenueAmount += value;
    add(id, { col: 'revenue', name: withAccount(name, account), revenueAmount: value, revenueKind: revenueKind(name, account), revenueCategory: category, accountType: accountType(account), organization: account, revenueBasis: 'settlement', sourceUrl }, value);
    flow(id, accountId(account), value);
    revenueTotal.set(account, (revenueTotal.get(account) ?? 0) + value);
  };
  for (const [account, kan, kou, value, page] of meisai.revenue) { const name = account === GENERAL ? kan : kou; earn(account, name, value, name, `${meisai.url}#page=${page}`); }
  for (const [account, total, , , url] of reports) earn(account, '企業会計の収入', total, '企業会計の収入（内訳は未収録）', `${url}#page=15`);

  let matched = 0;
  for (const [i, r] of kessan.rows.entries()) {
    const [account, bureau, group, title, value, page] = r, { kan, kou, moku, mokuPage, budget } = place[i];
    if (value === 0) continue;
    if (value < 0) throw new Error(`${year}年度 歳出が負: ${r.slice(0, 4).join('・')}`);
    if (budget) matched++;
    const type = accountType(account), key = budget ? programKey(s, budget) : null, pid = budget ? pidOf.get(key) : extraPid.get(spentKeys[year][i]);
    // 予算の図と同じく、款は一般会計だけに付ける
    const top = account === GENERAL ? kan : '', common = { accountType: type, ministry: bureau, organization: account, ...(top ? { kan: top } : {}) };
    const ids = [accountId(account), `min-${bureau}`, `sec-${account}|${top}|${kou}|${bureau}`, `km-${account}|${top}|${kou}|${moku}|${bureau}`, `prog-${pid}`];
    add(ids[0], { col: 'account', name: account, accountType: type, organization: account, revenueAmount: revenueTotal.get(account) ?? 0, revenueBasis: 'settlement' }, value);
    add(ids[1], { col: 'ministry', name: bureau, ministry: bureau }, value);
    add(ids[2], { col: 'section', name: isEnterprise(account) ? withAccount(kou, account) : kou, ...common, sectionName: kou }, value);
    add(ids[3], { col: 'koumoku', name: moku || `${withAccount(kou, account)}・目の記載なし`, ...common, sectionName: kou, ...(moku ? { subItemName: moku, sourceUrl: `${meisai.url}#page=${mokuPage}` } : {}) }, value);
    const history = key ? amounts.get(key) : {};
    add(ids[4], {
      col: 'program', kind: 'rs', name: isEnterprise(account) ? withAccount(title || group, account) : title || group, projectId: pid, rsMinistry: bureau, sourceUrl: `${kessan.url}#page=${page}`,
      city: {
        account, ...(top ? { kan: top } : {}), kou, ...(moku ? { moku } : {}), ...(title && title !== group ? { group } : {}), ...(budget?.[5] ? { description: budget[5] } : {}),
        page, sourceTitle: kessan.title, history: YEARS.map(y => ({ year: y, amount: history[y] ?? null })), settled: { year, amount: value, page },
      },
    }, value);
    for (let k = 0; k < 4; k++) flow(ids[k], ids[k + 1], value);
  }
  const list = [...nodes.values()], count = col => list.filter(n => n.col === col).length;
  const gross = list.filter(n => n.col === 'account').reduce((t, n) => t + n.value, 0);
  const zero = { rs: gross, transfer: 0, debt: 0, 'local-transfer': 0, reserve: 0, personnel: 0, 'non-program': 0, unmatched: 0, outside: 0 };
  return { matched, graph: {
    metadata: {
      budgetYear: year, basis: 'settlement', basisLabel: '決算', rsMeasureLabel: '決算額', rsSheetYear: year,
      hasSpending: false, rsAmountKind: 'budget', basisBudgetType: '決算', eraLabel: `令和${year - 2018}年度`, unit: 'yen', generatedAt: '2026-12-29T00:00:00+09:00',
      totals: { gross, transfer: 0, net: gross, rsLinked: gross, rsProgram: gross, outside: 0, scaledDown: 0, byKind: zero, agency: 0, overviewNet: null },
      counts: {
        revenue: count('revenue'), account: count('account'), ministry: count('ministry'), organization: 0, section: count('section'), koumoku: count('koumoku'),
        program: count('program'), 'program-spending': 0, recipient: 0, award: 0, edges: edges.size, scaledEdges: 0,
      },
      collapsedAccounts: [], notes: [],
      documents: [
        { url: kessan.url, title: kessan.title }, { url: meisai.url, title: meisai.title.replace('札幌市', '') },
        ...reports.map(([account, , , , url]) => ({ url, title: `令和${year - 2018}年度 ${account}決算書` })),
      ],
    },
    nodes: list, edges: [...edges.values()],
  } };
}

function verifySettlement(year, { graph, matched }) {
  const problems = [], same = (label, actual, expected) => { if (actual !== expected) problems.push(`${label}: ${actual} ≠ ${expected}`); };
  const inflow = new Map(), outflow = new Map(), ids = new Set(graph.nodes.map(n => n.id));
  for (const e of graph.edges) {
    if (!ids.has(e.source) || !ids.has(e.target)) problems.push(`つながり先が無い: ${e.source} → ${e.target}`);
    outflow.set(e.source, (outflow.get(e.source) ?? 0) + e.value); inflow.set(e.target, (inflow.get(e.target) ?? 0) + e.value);
  }
  for (const n of graph.nodes) {
    if (n.col !== 'program') same(`${n.id} 流出`, outflow.get(n.id), n.value);
    if (n.col !== 'revenue') same(`${n.id} 流入`, inflow.get(n.id), n.col === 'account' ? n.revenueAmount : n.value);
  }
  const { kessan, meisai, reports } = KESSAN[year], account = new Map(graph.nodes.filter(n => n.col === 'account').map(n => [n.name, n]));
  for (const [name, total] of Object.entries(kessan.totals)) same(`${name} 歳出`, account.get(name)?.value, total);
  for (const [name, total] of Object.entries(meisai.revenueTotals)) same(`${name} 歳入`, account.get(name)?.revenueAmount, total);
  for (const [name, total, parts, [running, capital]] of reports) {
    same(`${name} 収入`, account.get(name)?.revenueAmount, total);
    same(`${name} 収入の内訳`, parts.reduce((t, p) => t + p[1], 0), total);
    for (const [kind, sum, , items] of parts) same(`${name} ${kind}の項`, items.reduce((t, v) => t + v, 0), sum);
    same(`${name} 支出`, running + capital, account.get(name)?.value);
  }
  same('会計の数', account.size, Object.keys(kessan.totals).length);
  same('事業の数', graph.metadata.counts.program, kessan.rows.filter(r => r[4] !== 0).length);
  for (const col of ['ministry', 'section', 'koumoku', 'program']) same(`${col} の列の合計`, graph.nodes.filter(n => n.col === col).reduce((t, n) => t + n.value, 0), graph.metadata.totals.gross);
  if (problems.length) throw new Error(`${year}年度の決算の照合に失敗:\n${problems.slice(0, 20).join('\n')}`);
  const c = graph.metadata.counts, revenue = [...account.values()].reduce((t, n) => t + n.revenueAmount, 0);
  console.log(`${year}年度 決算 照合OK 歳入 ${revenue.toLocaleString()}円 歳出 ${graph.metadata.totals.gross.toLocaleString()}円 / 歳入${c.revenue} 会計${c.account} 所管${c.ministry} 項${c.section} 目${c.koumoku} 事業${c.program}（予算の事業と結べた${matched}）`);
}

const write = (year, basis, graph) => {
  if (process.argv.includes('--check')) return;
  const json = JSON.stringify(graph), file = new URL(`public/data/sapporo-budget-${year}-${basis}-graph.json`, root);
  writeFileSync(file, json);
  writeFileSync(new URL(`${file}.gz`), gzipSync(json, { level: 9 }));
};
for (const year of YEARS) { const graph = build(year); verify(year, graph); write(year, 'initial', graph); }
for (const year of SETTLEMENT_YEARS) { const built = buildSettlement(year); verifySettlement(year, built); write(year, 'settlement', built.graph); }
