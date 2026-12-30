/**
 * 決算の事業を、款・項・目に振り分ける（2026-12-29 追加）。
 *
 * 市の「決算 局別施策の概要」には事業ごとの決算額があるが、項と目は書かれていない。「歳入歳出決算事項別明細書」には目ごとの額がある。
 * 次の順で決め、最後に、振り分けた事業の合計がすべての目で明細書の額と1円単位で一致することを確かめる。一致しなければ止まる。
 *   1. 同じ年度の予算に、会計・局・事業名が同じ事業が1つだけあれば、その目（同じ名前が複数あれば、まとまりも同じ1つ）
 *   2. まだ決まらない事業のうち、まとまりが同じ仲間がすべて1つの目に入っているか、目の名前が事業名・まとまりと同じなら、その目（額が残りを超えるときは決めない）
 *   3. 目の残りの額と、まだ決まらない事業の額の合計が、1円単位で一致する組み合わせ
 * 企業会計は明細書が無いので、予算の図と同じ「項」（収益的支出・建設改良費・企業債償還金等など）までとし、収益的支出とそれ以外の合計を決算報告書の額と比べる。
 */
export const plain = name => (name ?? '').normalize('NFKC').replace(/[\s・,、－ー\-]/g, '');
const groupBy = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (m.has(k)) m.get(k).push(x); else m.set(k, [x]); } return m; };
const shared = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
/** 当初予算に無く、年度の途中でできた企業会計の「項」。決算報告書の項の名前と額で確かめた（2025年度は高速電車事業会計の第４項 8,085,455円） */
const NEW_KOU = { 2025: ['高速電車事業会計|国庫補助金返還金'] };
const isEnterprise = name => name.endsWith('事業会計');

/** 合計がちょうど target になる組（2つ以上の答えがあれば null）。半分ずつの和を突き合わせる */
function exactSubset(items, target, amount) {
  const usable = items.filter(x => amount(x) > 0 && amount(x) <= target);
  if (usable.length > 34) return null;
  const half = usable.length >> 1, sums = list => { let out = [[0, 0]]; list.forEach((x, i) => { out = out.concat(out.map(([s, bits]) => [s + amount(x), bits + 2 ** i])); }); return out; };
  const left = new Map(); for (const [s, b] of sums(usable.slice(0, half))) left.set(s, left.has(s) ? null : b);
  const hits = [];
  for (const [s, b] of sums(usable.slice(half))) if (left.has(target - s)) hits.push([left.get(target - s), b]);
  if (hits.length !== 1 || hits[0][0] === null) return null;
  const has = (bits, i) => Math.floor(bits / 2 ** i) % 2 === 1;
  return usable.filter((_, i) => i < half ? has(hits[0][0], i) : has(hits[0][1], i - half));
}

/**
 * budget: { acc, moku: [会計, 款, 項, 目, 額][], jigyo: [目, 局, まとまり, 事業, …][] }、rows: 決算 [会計, 局, まとまり, 事業, 円, ページ][]、
 * spent: 明細書 [会計, 款, 項, 目, 円, ページ][]、reports: 決算報告書 [会計, 収入, 内訳, [収益的支出, 資本的支出], 住所][]
 * 返り値: rows と同じ順の { kan, kou, moku, mokuPage, budget: 予算の事業 | null }
 */
export function assignMoku(year, budget, rows, spent, reports) {
  const account = j => budget.acc[budget.moku[j[0]][0]];
  const nameKey = (a, bureau, name) => [a, bureau, plain(name)].join('|');
  const planned = groupBy(budget.jigyo, j => nameKey(account(j), j[1], j[3] || j[2])), twins = groupBy(rows, r => nameKey(r[0], r[1], r[3]));
  const own = groupBy(spent.map(m => ({ m, left: m[4] })), t => t.m[0]);
  const fail = message => { throw new Error(`${year}年度 決算の目: ${message}`); };
  // 予算のデータの目の名前には、隣の欄の文字が混ざったり途中で切れたりしたものがある。明細書の正しい名前に読み替える
  const officialMoku = cache(m => {
    const list = own.get(budget.acc[m[0]]), kou = plain(m[2]), moku = plain(m[3]);
    const exact = list.filter(t => plain(t.m[2]) === kou && plain(t.m[3]) === moku);
    if (exact.length === 1) return exact[0];
    const near = list.filter(t => shared(plain(t.m[2]), kou) >= Math.min(4, kou.length) && shared(plain(t.m[3]), moku) >= Math.min(3, plain(t.m[3]).length));
    const best = Math.max(...near.map(t => shared(plain(t.m[3]), moku) * 100 + shared(plain(t.m[2]), kou)));
    const top = near.filter(t => shared(plain(t.m[3]), moku) * 100 + shared(plain(t.m[2]), kou) === best);
    return top.length === 1 ? top[0] : fail(`予算の目「${m[2]}・${m[3]}」が明細書に見つからない`);
  });
  const place = new Map(), found = new Map();
  const put = (r, t) => { place.set(r, t); t.left -= r[4]; };
  for (const r of rows) {
    const key = nameKey(r[0], r[1], r[3]), hits = planned.get(key) ?? [], same = twins.get(key);
    const group = plain(r[2]), narrow = hits.filter(j => plain(j[2]) === group);
    const hit = hits.length === 1 && same.length === 1 ? hits[0] : narrow.length === 1 && same.filter(x => plain(x[2]) === group).length === 1 ? narrow[0] : null;
    if (!hit) continue;
    found.set(r, hit);
    if (!isEnterprise(r[0])) put(r, officialMoku(budget.moku[hit[0]]));
  }
  const open = () => rows.filter(r => !isEnterprise(r[0]) && !place.has(r));
  const siblings = groupBy(rows, r => [r[0], r[1], r[2]].join('|'));
  for (const r of open()) {
    const list = own.get(r[0]), mates = new Set(siblings.get([r[0], r[1], r[2]].join('|')).map(x => place.get(x)).filter(Boolean));
    const named = list.filter(t => [plain(r[3]), plain(r[2])].includes(plain(t.m[3])));
    const pick = mates.size === 1 ? [...mates][0] : named.length === 1 ? named[0] : null;
    if (pick && pick.left >= r[4]) put(r, pick);
  }
  for (let moved = true; moved;) {
    moved = false;
    for (const [a, list] of own) for (const t of list.filter(x => x.left > 0)) {
      const items = exactSubset(open().filter(r => r[0] === a), t.left, r => r[4]);
      if (items) { items.forEach(r => put(r, t)); moved = true; }
    }
  }
  if (open().length) fail(`決まらない事業 ${open().map(r => `${r[3]} ${r[4]}`).join('、')}`);
  for (const t of [...own.values()].flat()) if (t.left !== 0) fail(`${t.m.slice(0, 4).join('・')} が ${t.left}円合わない`);

  const kous = groupBy(budget.moku.filter(m => isEnterprise(budget.acc[m[0]])), m => budget.acc[m[0]]);
  const result = rows.map(r => {
    const hit = found.get(r) ?? null, t = place.get(r);
    if (t) return { kan: t.m[1], kou: t.m[2], moku: t.m[3], mokuPage: t.m[5], budget: hit };
    const names = [...new Set(kous.get(r[0]).map(m => m[2]))];
    const kou = hit ? budget.moku[hit[0]][2] : names.find(k => plain(k) === plain(r[3])) ?? (/償還金$/.test(r[3]) ? names.find(k => k === '企業債償還金等') : NEW_KOU[year]?.includes(`${r[0]}|${r[3]}`) ? r[3] : null)
      ?? [...new Set(siblings.get([r[0], r[1], r[2]].join('|')).filter(x => found.has(x)).map(x => budget.moku[found.get(x)[0]][2]))].find((_, i, l) => l.length === 1) ?? fail(`${r[0]} ${r[2]} ${r[3]} の項が決まらない`);
    return { kan: '', kou, moku: '', mokuPage: null, budget: hit };
  });
  for (const [a, , , [running, capital]] of reports) {
    const sum = test => rows.reduce((s, r, i) => s + (r[0] === a && test(result[i].kou) ? r[4] : 0), 0);
    if (sum(k => k === '収益的支出') !== running) fail(`${a} 収益的支出 ${sum(k => k === '収益的支出')} と決算報告書 ${running}`);
    if (sum(k => k !== '収益的支出') !== capital) fail(`${a} 資本的支出が決算報告書と合わない`);
  }
  return result;
}
function cache(fn) { const m = new Map(); return x => { if (!m.has(x)) m.set(x, fn(x)); return m.get(x); }; }
