'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CityProgramSection } from '@/client/components/unified-budget/CityProgramSection';
import { CityText, EvaluationIndicators, EvaluationMoney, EvaluationTags } from '@/client/components/city/EvaluationSections';
import { cityDelta, cityYen } from '@/app/lib/city-format';
import { MAP_YEAR, amountOf, changeOf } from '@/app/lib/city-map-view';
import type { CityEvaluation, CityMapProgram } from '@/types/city-pages';

const LINK = 'text-primary-accent underline underline-offset-2';

/** 図を操作したまま比較できる詳細パネル。札幌市版: 上が予算の事業、下が局と名前の合う事業評価調書（2026-12-28 変更） */
export function ProjectDetailPanel({ item, evaluation, onClose }: { item: CityMapProgram; evaluation: CityEvaluation | null; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); ref.current?.focus({ preventScroll: true }); }, []);
  const now = amountOf(item, MAP_YEAR), before = amountOf(item, MAP_YEAR - 1);
  return <section ref={ref} tabIndex={-1} aria-label={`${item.name} の詳細`}
    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
    className="min-w-0 shrink-0 overflow-hidden rounded-xl border border-mirai-border bg-card shadow-soft outline-none xl:col-start-2 xl:row-start-1 xl:max-h-[calc(100dvh-var(--app-header-h)-48px)] xl:overflow-y-auto">
    <div className="flex items-start justify-between gap-2 border-b border-border p-4">
      <div className="min-w-0 space-y-1">
        <p className="text-[11px] text-mirai-text-muted">{[item.bureau, item.city.group].filter(Boolean).join(' ／ ')}</p>
        <h2 className="text-sm font-bold">{item.name}</h2>
        <p><span className="text-lg font-bold tabular-nums">{cityYen(now)}</span><span className="ml-2 text-[11px] text-mirai-text-muted">{MAP_YEAR}年度 当初予算</span></p>
        <p className="text-xs text-mirai-text-secondary">{now === null || before === null ? changeOf(item) : `前年度から ${cityDelta(now - before)}`}</p>
        <p className="flex flex-wrap gap-x-3 text-[11px]">
          <Link className={LINK} href={`/budget-sankey?year=${MAP_YEAR}&sel=prog-${item.id}`}>サンキー図で開く</Link>
          <a className={LINK} href={item.url} target="_blank" rel="noopener noreferrer">予算の資料（PDF）↗</a>
        </p>
      </div>
      <Button variant="ghost" size="icon-sm" aria-label="選択を解除" onClick={onClose}><X /></Button>
    </div>
    <div className="p-4"><CityProgramSection program={item.city} year={MAP_YEAR} /></div>
    <section aria-label="事業評価調書" className="space-y-5 border-t border-border p-4">
      <div className="space-y-1">
        <h3 className="text-sm font-bold">事業評価調書（令和7年度実施）</h3>
        {evaluation ? <>
          <EvaluationTags item={evaluation} />
          <p className="flex flex-wrap gap-x-3 text-[11px]">
            <Link className={LINK} href={`/quality?detail=${evaluation.id}`}>評価一覧で開く</Link>
            <a className={LINK} href={evaluation.url} target="_blank" rel="noopener noreferrer">市の調書（PDF）↗</a>
          </p>
          <p className="text-[11px] leading-relaxed text-mirai-text-muted">局と事業名が同じ調書を付けました。市が示した対応ではありません。
            {before !== null && evaluation.budget2025 && before !== evaluation.budget2025.total && `2025年度の予算額は、予算の資料（${cityYen(before)}）と調書（${cityYen(evaluation.budget2025.total)}）で違います。含む範囲が違う場合があります。`}</p>
        </> : <p className="text-xs leading-relaxed text-mirai-text-secondary">局と事業名が同じ調書は見つかりませんでした。名前が変わった場合などもあるため、市が評価していないとは限りません。<Link className={LINK} href="/quality">評価一覧で探す</Link></p>}
      </div>
      {evaluation && <>
        <CityText title="どのような状態にしたいか" text={evaluation.goal} />
        <CityText title="事業内容" text={evaluation.content} />
        <CityText title="見直し" text={evaluation.review} />
        <EvaluationMoney item={evaluation} />
        <EvaluationIndicators item={evaluation} />
      </>}
    </section>
  </section>;
}
