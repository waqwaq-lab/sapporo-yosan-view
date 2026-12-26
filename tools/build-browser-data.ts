/**
 * public/data の .json.gz を、ブラウザが読む .json に展開する（npm run dev / build の前に動く）。
 * 2026-12-26 札幌市版に改造: 国のデータの生成を外し、市のデータの展開だけにした。
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const directory = join(process.cwd(), 'public', 'data');
for (const file of readdirSync(directory)) {
  if (!/^sapporo-[a-z0-9-]+\.json\.gz$/.test(file)) continue;
  const gzip = join(directory, file);
  const json = gzip.slice(0, -3);
  if (existsSync(json) && statSync(json).mtimeMs >= statSync(gzip).mtimeMs) continue;
  writeFileSync(json, gunzipSync(readFileSync(gzip)));
  console.log('展開: ' + file.slice(0, -3));
}
