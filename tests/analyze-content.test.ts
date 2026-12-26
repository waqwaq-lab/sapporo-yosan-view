/** 「自分で分析する」（札幌市版）の案内が、配るファイルと食い違っていないか */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CHAT_SERVICES, DOWNLOADS, EXAMPLE_SERIES, EXAMPLE_WORD, PROMPT, PROMPT_TEXT, README_FILE, buildPromptText } from '../app/analyze/content';

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const read = (file: string) => readFileSync(`public/downloads/sapporo/${file}`, 'utf8');

test('依頼文は3行で、書き換えても形が崩れず、空なら例の質問に戻る', () => {
  assert.deepEqual(PROMPT_TEXT.split('\n'), [PROMPT.before, PROMPT.label + PROMPT.question, PROMPT.after]);
  assert.equal(buildPromptText('基金は\r\n  いくら？').split('\n')[1], `${PROMPT.label}基金は いくら？`);
  assert.equal(buildPromptText('  \n '), PROMPT_TEXT);
  assert.ok(PROMPT.before.includes(README_FILE));
});

test('配るファイルの一覧・行数・説明が実物と一致する', () => {
  assert.deepEqual(readdirSync('public/downloads/sapporo').sort(), [...DOWNLOADS.map(d => d.file), README_FILE].sort());
  const readme = read(README_FILE);
  for (const d of DOWNLOADS) {
    assert.equal(parseCsv(read(d.file)).length - 1, d.rows, d.file);
    assert.ok(readme.includes(d.file) && readme.includes(`${d.rows.toLocaleString('ja-JP')}行`), d.file);
  }
});

test('答えの例の数字は、配る CSV を集計した値と同じ', () => {
  const rows = parseCsv(read('yosan_jigyo_4nen.csv')).slice(1).filter(r => r[7].includes(EXAMPLE_WORD));
  for (const s of EXAMPLE_SERIES) {
    const own = rows.filter(r => r[0] === String(s.year));
    assert.equal(own.reduce((t, r) => t + Number(r[8]), 0), s.thousandYen);
    assert.equal(own.length, 4);
    assert.equal(s.label, `${Math.round(s.thousandYen / 100_000)}億`);
    assert.ok(own.every(r => r[1] === '一般会計'));
    assert.ok(own.find(r => r[2] === '建設局' && r[7] === '道路除雪費' && Number(r[8]) > s.thousandYen * 0.9));
  }
});

test('依頼文を外部の URL に入れない（ファイルを付ける前に送信されるのを防ぐ）', () => {
  for (const s of CHAT_SERVICES) assert.equal(new URL(s.url).search, '');
});
