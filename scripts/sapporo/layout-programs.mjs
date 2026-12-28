/**
 * バブル図の配置を作る(2026-12-28 札幌市版に追加。姫路市版と同じ方法)。
 *   public/data/sapporo-budget-2026-initial-graph.json.gz → data/sapporo/programs_map.json({ 事業の番号: [x, y] })
 * 事業名・まとまり・款項目・内訳の文字の2つ組と3つ組(TF-IDF)で似ている度合いを測り、似ているものほど近くなるよう平面に並べる(t-SNE)。
 * 乱数を使わないので、同じデータからは同じ配置になる。位置に評価の意味はない。図のデータを作り直したら、必ず動かす。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const root = new URL('../../', import.meta.url);
const items = JSON.parse(gunzipSync(readFileSync(new URL('public/data/sapporo-budget-2026-initial-graph.json.gz', root))).toString()).nodes.filter(n => n.col === 'program');
const n = items.length, K = 30, ITER = 600;

const grams = text => { const t = (text ?? '').normalize('NFKC').toLowerCase().replace(/[\d,.]+(千円|人|件)?/g, ' ').replace(/[、。・()「」『』]/g, ' '); const m = new Map(); for (const part of t.split(/\s+/)) for (const w of [2, 3]) for (let i = 0; i + w <= part.length; i++) { const g = part.slice(i, i + w); if (/^[ぁ-ん]+$/.test(g)) continue; m.set(g, (m.get(g) ?? 0) + 1); } return m; };
const docs = items.map(({ name, rsMinistry, city: c }) => { const m = new Map(); for (const [text, w] of [[name, 2], [c.group, 2], [c.moku, 1], [c.kou, 1], [rsMinistry, 1], [c.description, 1]]) for (const [g, k] of grams(text)) m.set(g, (m.get(g) ?? 0) + k * w); return m; });
const df = new Map(); for (const d of docs) for (const g of d.keys()) df.set(g, (df.get(g) ?? 0) + 1);
const post = new Map();
docs.forEach((d, i) => { let s = 0; const v = []; for (const [g, c] of d) { const f = df.get(g); if (f < 2 || f > n * 0.2) continue; const x = (1 + Math.log(c)) * Math.log(n / f); v.push([g, x]); s += x * x; } s = Math.sqrt(s) || 1; for (const [g, x] of v) { if (!post.has(g)) post.set(g, []); post.get(g).push([i, x / s]); } d.vec = v.map(([g, x]) => [g, x / s]); });
// 近い30件との結び付きの強さ
const P = Array.from({ length: n }, () => new Map());
docs.forEach((d, i) => {
  const sim = new Float64Array(n);
  for (const [g, x] of d.vec) for (const [j, y] of post.get(g)) sim[j] += x * y;
  const near = [...sim.keys()].filter(j => j !== i && sim[j] > 0).sort((a, b) => sim[b] - sim[a] || a - b).slice(0, K);
  // 距離 1-類似度 に、実効的な近傍が約15件になる幅を二分探索で当てる
  let lo = 0, hi = 1e4, beta = 10, p = [];
  for (let t = 0; t < 50 && near.length; t++) {
    const min = 1 - sim[near[0]]; p = near.map(j => Math.exp(-beta * (1 - sim[j] - min))); const s = p.reduce((a, b) => a + b, 0); p = p.map(v => v / s);
    const h = -p.reduce((a, v) => a + (v > 1e-12 ? v * Math.log(v) : 0), 0), target = Math.log(Math.min(15, near.length * 0.7));
    if (Math.abs(h - target) < 1e-4) break;
    if (h > target) { lo = beta; beta = hi === 1e4 ? beta * 2 : (beta + hi) / 2; } else { hi = beta; beta = (beta + lo) / 2; }
  }
  near.forEach((j, k) => { P[i].set(j, (P[i].get(j) ?? 0) + p[k] / (2 * n)); P[j].set(i, (P[j].get(i) ?? 0) + p[k] / (2 * n)); });
});
const src = [], dst = [], val = []; P.forEach((m, i) => { for (const [j, v] of m) { src.push(i); dst.push(j); val.push(v); } });
// 初めの位置: 局ごとに円の上へ(乱数なし)
const bureaus = [...new Set(items.map(e => e.rsMinistry))].sort();
const x = new Float64Array(n), y = new Float64Array(n), vx = new Float64Array(n), vy = new Float64Array(n), gx = new Float64Array(n), gy = new Float64Array(n);
const golden = Math.PI * (3 - Math.sqrt(5)), seen = new Map();
items.forEach((e, i) => { const c = bureaus.indexOf(e.rsMinistry), a = 2 * Math.PI * c / bureaus.length, k = seen.get(c) ?? 0; seen.set(c, k + 1); const r = 0.08 * Math.sqrt(k + 1); x[i] = Math.cos(a) + r * Math.cos(k * golden); y[i] = Math.sin(a) + r * Math.sin(k * golden); });
for (let t = 0; t < ITER; t++) {
  const ex = t < 150 ? 8 : 1, lr = n / 8, mom = t < 150 ? 0.5 : 0.8;
  gx.fill(0); gy.fill(0); let Z = 0;
  const rx = new Float64Array(n), ry = new Float64Array(n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = x[i] - x[j], dy = y[i] - y[j], q = 1 / (1 + dx * dx + dy * dy); Z += 2 * q; const f = q * q; rx[i] += f * dx; ry[i] += f * dy; rx[j] -= f * dx; ry[j] -= f * dy; }
  for (let e = 0; e < src.length; e++) { const i = src[e], j = dst[e], dx = x[i] - x[j], dy = y[i] - y[j], q = 1 / (1 + dx * dx + dy * dy), f = ex * val[e] * q; gx[i] += f * dx; gy[i] += f * dy; }
  for (let i = 0; i < n; i++) { vx[i] = mom * vx[i] - lr * 4 * (gx[i] - rx[i] / Z); vy[i] = mom * vy[i] - lr * 4 * (gy[i] - ry[i] / Z); x[i] += vx[i]; y[i] += vy[i]; }
}
const mean = a => a.reduce((s, v) => s + v, 0) / n, mx = mean(x), my = mean(y);
const R = Math.max(...x.map((v, i) => Math.hypot(v - mx, y[i] - my)));
const out = items.map((_, i) => [Number(((x[i] - mx) / R).toFixed(4)), Number(((y[i] - my) / R).toFixed(4))]);
if (out.flat().some(v => !Number.isFinite(v))) throw new Error('配置に数字でない値がある');
writeFileSync(new URL('data/sapporo/programs_map.json', root), JSON.stringify(Object.fromEntries(items.map((e, i) => [e.projectId, out[i]]))) + '\n');
// 確かめ: 平面で最も近い10件のうち、同じ局の割合
let same = 0; for (let i = 0; i < n; i++) for (const [j] of [...out.keys()].filter(j => j !== i).map(j => [j, Math.hypot(out[i][0] - out[j][0], out[i][1] - out[j][1])]).sort((a, b) => a[1] - b[1]).slice(0, 10)) same += items[i].rsMinistry === items[j].rsMinistry;
console.log(`配置OK ${n}件 結び付き${src.length} 近い10件が同じ局 ${(same / n * 10).toFixed(1)}%`);
