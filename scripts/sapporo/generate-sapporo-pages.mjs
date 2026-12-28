/**
 * 評価一覧・バブル図・事業者・基金・出資団体・「自分で分析する」のデータを作る(2026-12-26 札幌市版で追加)。
 *
 *   data/sapporo/{jigyo,map,keiyaku,kikin,dantai}.js → public/data/sapporo-{evaluations,contracts,funds,affiliates}.json(.gz)
 *   2026年度の予算の事業 + data/sapporo/programs_map.json(layout-programs.mjs が決めた位置) → public/data/sapporo-programs.json(.gz)
 *   data/sapporo/csv/*.csv                     → public/downloads/sapporo/(そのまま配る)
 *
 * 元データの JS と、同じ資料から別に作った CSV を突き合わせ、1件ずつ・1円単位で一致しなければ止まる。
 * 値の補いや名寄せはしない。--check は書き出さず、作り直した中身が保存済みのものと同じかも確かめる。
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const sandbox = { window: {} };
for (const f of ['jigyo', 'map', 'keiyaku', 'kikin', 'dantai']) vm.runInNewContext(read(`data/sapporo/${f}.js`), sandbox);
const { JIGYO, MAP, KEIYAKU, KIKIN, DANTAI } = sandbox.window;

function fail(message) { throw new Error(`照合NG: ${message}`); }
const same = (a, b, message) => { if (a !== b) fail(`${message}: ${a} と ${b}`); };

function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.slice(1);
}
const csv = name => parseCsv(read(`data/sapporo/csv/${name}.csv`));

// ── 事業評価調書 ──
const money = m => m ? { total: m[0] * 1000, earmarked: m[1] * 1000, staff: m[2] } : null;
const blank = s => /^[\s\-―ー－—]*$/.test(String(s));
same(JIGYO.length, MAP.length, '調書と配置の件数');
// 調書の様式は「活動指標1・成果指標1・指標1の評価・活動指標2・成果指標2・指標2の評価」。
// 罫線の読み違いで混ざった行(市参加のチェック欄、見出しの文)を外してから、順番で欄を決める(4件を原本で確認)
const SLOTS = ['活動指標1', '成果指標1', '活動指標2', '成果指標2'];
const misread = x => x.vals.some(v => /[■□]|という活動、業務を行うことで/.test(v));
const hasContent = x => !blank(x.name) || x.vals.some(v => !blank(v));
function indicatorsOf(j) {
  const rows = j.ind.filter(x => !misread(x));
  if (rows.length < SLOTS.length || rows.slice(SLOTS.length).some(hasContent)) fail(`${j.name} の指標の数`);
  return SLOTS.map((slot, k) => ({ slot, name: rows[k].name, values: rows[k].vals })).filter((_, k) => hasContent(rows[k]));
}
const evaluations = JIGYO.map((j, i) => ({
  id: i + 1,
  name: j.name,
  bureau: j.kyoku,
  url: `https://www.city.sapporo.jp${j.url}`,
  note: j.note ?? '',
  settled2023: money(j.money['5決算']),
  budget2024: money(j.money['6予算']),
  settled2024: money(j.money['6決算']),
  budget2025: money(j.money['7予算']),
  goal: j.goal, background: j.bg, content: j.what, review: j.review, future: j.future,
  expense: j.keizoku, methods: j.how, nature: j.nature,
  indicators: indicatorsOf(j),
  comments: [j.ev[0] ?? '', j.ev[1] ?? ''],
  x: MAP[i][0], y: MAP[i][1],
}));
{
  const rows = csv('jigyo_hyoka');
  same(rows.length, evaluations.length, '調書の件数');
  rows.forEach((r, i) => {
    const e = evaluations[i];
    same(r[1], e.name, `調書${i + 1}行の事業名`);
    same(r[0], e.bureau, `${e.name} の局`);
    [e.settled2023, e.budget2024, e.settled2024, e.budget2025].forEach((m, k) =>
      same(r[3 + k], m ? String(m.total / 1000) : '', `${e.name} の金額${k + 1}`));
    same(r[11], e.url, `${e.name} の原本`);
  });
}

{
  // 配る CSV には、名前のある指標だけが入っている
  const rows = csv('jigyo_shihyo');
  const list = JIGYO.flatMap(j => j.ind.filter(x => !misread(x) && x.name.trim()).map(x => [j.kyoku, j.name, x.name, ...x.vals]));
  same(rows.length, list.length, '指標の件数');
  const text = v => blank(v) ? '' : v;
  rows.forEach((r, i) => r.forEach((v, k) => same(text(v), text(list[i][k]), `指標${i + 1}行 ${list[i][1]}`)));
}

// ── 物品・役務の契約 ──
const sources = [...new Set(KEIYAKU.map(k => k.src))];
const contracts = KEIYAKU.map(k => ({
  year: { 令和5年度: 2023, 令和6年度: 2024, 令和7年度: 2025, 令和8年度: 2026 }[k.nen] ?? fail(`知らない年度 ${k.nen}`),
  negotiated: k.kind === '特定随意契約' ? true : k.kind === '競争入札' ? false : fail(`知らない区分 ${k.kind}`),
  method: k.method, name: k.name, vendor: k.who,
  amount: Number.isSafeInteger(k.amt) ? k.amt : fail(`金額が読めない ${k.name}`),
  bureau: k.kyoku, dept: k.dept, signed: k.sign, term: k.term, page: k.page, source: sources.indexOf(k.src),
}));
{
  const rows = csv('keiyaku');
  same(rows.length, contracts.length, '契約の件数');
  rows.forEach((r, i) => {
    const c = contracts[i];
    same(r.join('|'), [`令和${c.year - 2018}年度`, c.negotiated ? '特定随意契約' : '競争入札', c.bureau, c.dept, c.name, c.vendor, c.amount, c.signed, c.term, sources[c.source], c.page].join('|'), `契約${i + 1}行`);
  });
}

// ── 基金 ──
const funds = KIKIN.map((k, i) => ({ id: i + 1, name: k.name, previous: k.prev, current: k.now }));
{
  const rows = csv('kikin');
  same(rows.length, funds.length, '基金の件数');
  rows.forEach((r, i) => same(r.join('|'), [funds[i].name, funds[i].previous, funds[i].current].join('|'), `基金${i + 1}行`));
}

// ── 出資団体への支払い(市の決算) ──
const payment = v => {
  const [consign, managed, grant, negotiated, unopened, subcontracted] = [v.consign, v.managed, v.grant, v.negotiated, v.unopened, v.sub].map(n => n === null ? null : n * 1000);
  if (negotiated > consign || unopened > managed) fail('内数が全体より大きい');
  return { consign, managed, grant, negotiated, unopened, subcontracted };
};
const affiliates = DANTAI.map((d, i) => ({ id: i + 1, name: d.name, form: d.form, bureau: d.bureau, dept: d.dept, share: d.share, url: `${d.url}#page=${d.page}`, previous: payment(d.v[2023]), current: payment(d.v[2024]) }));
{
  const rows = csv('dantai');
  same(rows.length, affiliates.length * 2, '出資団体の行数');
  const text = n => n === null ? '' : n / 1000;
  rows.forEach((r, i) => {
    const a = affiliates[i >> 1], p = i % 2 ? a.current : a.previous;
    same([...r.slice(0, 5), Number(r[5]), ...r.slice(6)].join('|'), [2023 + i % 2, a.name, a.form, a.bureau, a.dept, a.share, ...[p.consign, p.negotiated, p.managed, p.unopened, p.grant, p.subcontracted].map(text), a.url.split('#')[0]].join('|'), `出資団体${i + 1}行`);
  });
}

// ── バブル図(2026年度の予算の事業。名前が合う事業評価調書の番号を付ける) ──
// 調書と予算の事業に共通の番号は無い。局と事業名が同じものだけを結ぶ。同じ名前が複数あるときは、2025年度の予算額まで一致する1組だけを結ぶ。
// 局が違うもの、名前が少しでも違うもの(空白・中点・読点と全角半角の違いは除く)は結ばない。
const PLACES = JSON.parse(read('data/sapporo/programs_map.json'));
const programNodes = JSON.parse(gunzipSync(readFileSync(new URL('public/data/sapporo-budget-2026-initial-graph.json.gz', root))).toString()).nodes.filter(n => n.col === 'program');
const matchKey = (bureau, name) => `${bureau}|${name.normalize('NFKC').replace(/[\s・,、]/g, '')}`;
const groupBy = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (m.has(k)) m.get(k).push(x); else m.set(k, [x]); } return m; };
const sheetsByKey = groupBy(evaluations, e => matchKey(e.bureau, e.name)), programsByKey = groupBy(programNodes, n => matchKey(n.rsMinistry, n.name));
const budget2025 = n => n.city.history.find(h => h.year === 2025)?.amount ?? null;
function sheetOf(n) {
  const key = matchKey(n.rsMinistry, n.name), sheets = sheetsByKey.get(key) ?? [], twins = programsByKey.get(key);
  if (sheets.length === 1 && twins.length === 1) return sheets[0].id;
  const amount = budget2025(n);
  if (!amount) return null;
  const hits = sheets.filter(e => e.budget2025?.total === amount);
  return hits.length === 1 && twins.filter(t => budget2025(t) === amount).length === 1 ? hits[0].id : null;
}
const programs = programNodes.map(n => {
  const at = PLACES[n.projectId] ?? fail(`配置がない(layout-programs.mjs を動かし直す): ${n.name}`);
  return { id: n.projectId, name: n.name, bureau: n.rsMinistry, url: n.sourceUrl, x: at[0], y: at[1], evaluationId: sheetOf(n), city: n.city };
});
same(Object.keys(PLACES).length, programs.length, '配置と事業の件数');
{
  const linked = programs.flatMap(p => p.evaluationId === null ? [] : [p.evaluationId]);
  same(new Set(linked).size, linked.length, '同じ調書を2つの事業に付けていないか');
  console.log(`評価調書が付いた事業 ${linked.length}件 / ${programs.length}件`);
}

const outputs = {
  programs: { items: programs },
  evaluations: { items: evaluations },
  contracts: { sources, items: contracts },
  funds: { items: funds },
  affiliates: { items: affiliates },
};
const downloads = ['yosan_jigyo_4nen', 'yosan_moku_4nen', 'jigyo_hyoka', 'jigyo_shihyo', 'keiyaku', 'kikin', 'dantai'].map(n => `${n}.csv`).concat('readme.txt');
const checkOnly = process.argv.includes('--check');
if (!checkOnly) mkdirSync(new URL('public/downloads/sapporo/', root), { recursive: true });
for (const [name, data] of Object.entries(outputs)) {
  const json = JSON.stringify(data);
  const path = new URL(`public/data/sapporo-${name}.json`, root);
  const gz = new URL(`public/data/sapporo-${name}.json.gz`, root);
  if (checkOnly) same(gunzipSync(readFileSync(gz)).toString('utf8') === json, true, `${name} が元データと違う(作り直しが必要)`);
  else { writeFileSync(path, json); writeFileSync(gz, gzipSync(json, { level: 9 })); }
  console.log(`照合OK ${name}: ${data.items.length}件`);
}
for (const name of downloads) {
  const from = new URL(`data/sapporo/csv/${name}`, root), to = new URL(`public/downloads/sapporo/${name}`, root);
  if (checkOnly) same(readFileSync(from).equals(readFileSync(to)), true, name);
  else copyFileSync(from, to);
}
