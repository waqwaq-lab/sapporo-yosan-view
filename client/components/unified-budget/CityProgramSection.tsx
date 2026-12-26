'use client';

/**
 * 札幌市版: 事業の詳細（事業の内容・当初予算の推移・予算の区分）。2026-12-26 追加。
 * 元の rs-vis の UnifiedProjectSections（政策評価・事業概要・予算推移など、国のデータを API で引く）の代わり。
 * データは「局別施策の概要」から読み取ったもので、生成済みグラフのノードに入っている。
 */
import type { CityProgram } from '@/types/unified-budget';
import { formatBudgetFromYen } from '@/client/lib/formatBudget';
import { cn } from '@/lib/utils';
import { FactRow } from './FactRow';

export function CityProgramSection({ program, year, bureau }: { program: CityProgram; year: number; bureau?: string }) {
  const max = Math.max(1, ...program.history.map(h => h.amount ?? 0));
  const missing = program.history.some(h => h.amount === null);
  return <div className="space-y-3 pb-3 text-xs text-mirai-text-secondary">
    <section aria-label="事業の内容">
      <h3 className="mb-1 text-xs font-bold text-mirai-text">事業の内容</h3>
      <p className="leading-relaxed">{program.description || '市の資料に説明の記載がありません。'}</p>
      {program.description && <p className="mt-1 text-[11px] text-mirai-text-muted">
        「{program.sourceTitle}」{program.page}ページから自動で読み取った文です。表の数字は並び順が崩れることがあるため、原本で確かめてください。
      </p>}
    </section>
    <section aria-label="当初予算の推移" className="border-t border-border pt-3">
      <h3 className="mb-1 text-xs font-bold text-mirai-text">当初予算の推移</h3>
      <dl className="space-y-1">
        {program.history.map(h => <div key={h.year} className="grid grid-cols-[4.5rem_1fr_6rem] items-center gap-2">
          <dt className={cn('tabular-nums', h.year === year && 'font-bold text-mirai-text')}>{h.year}年度</dt>
          <dd aria-hidden className="h-2.5 rounded-full bg-mirai-surface">
            {h.amount !== null && <span className={cn('block h-full rounded-full', h.year === year ? 'bg-primary' : 'bg-primary/40')} style={{ width: `${Math.max(1, 100 * h.amount / max)}%` }} />}
          </dd>
          <dd className={cn('text-right tabular-nums', h.year === year && 'font-bold text-mirai-text')}>{h.amount === null ? '—' : formatBudgetFromYen(h.amount)}</dd>
        </div>)}
      </dl>
      <p className="mt-1 text-[11px] leading-relaxed text-mirai-text-muted">
        会計・局・事業名が完全に同じものを並べています。2023年度は骨格予算です。
        {missing && '「—」は同じ名前の事業がない年度です。名前や担当の局が変わった場合も含み、0円とは限りません。'}
      </p>
    </section>
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-border pt-3">
      {bureau && <FactRow k="所管" v={bureau} />}
      {program.group && <FactRow k="事業のまとまり" v={program.group} />}
      <FactRow k="会計" v={program.account} />
      {program.kan && <FactRow k="款" v={program.kan} />}
      <FactRow k="項" v={program.kou} />
      {program.moku && <FactRow k="目" v={program.moku} />}
    </dl>
    <p className="text-[11px] leading-relaxed text-mirai-text-muted">この事業の支出先は、市が事業ごとに公表していないため示していません。</p>
  </div>;
}
