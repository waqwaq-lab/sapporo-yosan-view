import type { IndicatorResult } from '@/app/lib/city-evaluations';

/** 指標の予定と実績を比べた結果。良し悪しの色は付けない（少ないほど良い指標では意味が逆になるため） */
export function IndicatorBadge({ result }: { result: IndicatorResult }) {
  const cls = result === '比べられない' ? 'border-mirai-border bg-mirai-surface text-mirai-text-muted'
    : result === 'すべて予定以上' ? 'border-primary bg-mirai-surface-teal text-primary-accent' : 'border-mirai-text-muted bg-card text-mirai-text';
  return <span className={`inline-block whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${cls}`}>{result}</span>;
}
