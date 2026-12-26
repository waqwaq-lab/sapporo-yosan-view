/** 札幌市版: 画面で共通の書き方と検索の比べ方（2026-12-26 追加） */
export function cityYen(yen: number | null | undefined): string {
  if (yen === null || yen === undefined) return '記載なし';
  const a = Math.abs(yen), sign = yen < 0 ? '−' : '';
  if (a >= 1e12) return `${sign}${(a / 1e12).toFixed(2)}兆円`;
  if (a >= 1e8) return `${sign}${a >= 1e10 ? Math.round(a / 1e8).toLocaleString('ja-JP') : (a / 1e8).toFixed(1)}億円`;
  if (a >= 1e4) return `${sign}${Math.round(a / 1e4).toLocaleString('ja-JP')}万円`;
  return `${sign}${a.toLocaleString('ja-JP')}円`;
}

/** 増減。符号を必ず付ける */
export function cityDelta(yen: number | null): string {
  if (yen === null) return '比べられない';
  return yen === 0 ? '増減なし' : (yen > 0 ? '+' : '') + cityYen(yen);
}

/** 増減率。前の値が0なら計算できないので null */
export function changeRate(previous: number, current: number): number | null {
  return previous === 0 ? null : (current - previous) / previous;
}

export function percentText(rate: number | null): string {
  return rate === null ? '—' : `${rate > 0 ? '+' : rate < 0 ? '−' : ''}${Math.abs(rate * 100).toLocaleString('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** 全角・半角、大文字・小文字、空白の違いを無視して比べる */
export const searchText = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
/** 空白で区切った語をすべて含むか */
export function matchesQuery(text: string, query: string): boolean {
  const t = searchText(text);
  return query.trim().split(/\s+/).every(word => t.includes(searchText(word)));
}
