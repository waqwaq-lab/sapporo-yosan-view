'use client';

import { useRef } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDialogFocus } from '@/client/hooks/useDialogFocus';
import { useMediaQuery } from '@/client/hooks/useMediaQuery';
import { DetailNav, DetailSection, useDetailNav } from '@/client/components/quality/project-detail/DetailSection';
import type { CityEvaluation } from '@/types/city-pages';
import { cityYen } from '@/app/lib/city-format';
import { CityText, EvaluationIndicators, EvaluationMoney, EvaluationTags } from './EvaluationSections';

const NAV = [
  { id: 'pd-money', label: '予算と決算' }, { id: 'pd-indicators', label: '指標と市の評価' },
  { id: 'pd-about', label: '目的と内容' }, { id: 'pd-review', label: '見直しと今後' },
] as const;

/** 事業の詳細窓。元の ScoreDetailDialog の枠と目次をそのまま使い、中身を市の調書にした（2026-12-26 札幌市版） */
export function EvaluationDialog({ item, position, onClose, onPrev, onNext }: {
  item: CityEvaluation; position?: string; onClose: () => void; onPrev?: () => void; onNext?: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, onClose);
  const nav = useDetailNav(scrollRef, NAV, String(item.id));
  const desktop = useMediaQuery('(min-width: 1024px)', true);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
    <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${item.name} の詳細`} onClick={e => e.stopPropagation()}
      className="mx-4 flex max-h-[92dvh] w-full min-w-0 max-w-6xl flex-col rounded-3xl border border-mirai-border bg-card shadow-soft">
      <header className="flex shrink-0 items-start justify-between gap-2 rounded-t-3xl border-b border-mirai-border bg-mirai-surface-gray px-3 py-3 min-[360px]:px-6 lg:px-8 lg:py-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="m-0 text-sm font-bold leading-snug text-mirai-text lg:text-xl">{item.name}</h1>
            {position && <span className="flex items-center gap-1 text-xs">
              <Button variant="outline" size="xs" onClick={onPrev} disabled={!onPrev} aria-label="前の事業" className="border-mirai-border"><ChevronUp className="size-3.5" />前</Button>
              <Button variant="outline" size="xs" onClick={onNext} disabled={!onNext} aria-label="次の事業" className="border-mirai-border"><ChevronDown className="size-3.5" />次</Button>
              <span className="tabular-nums text-mirai-text-muted">{position}</span>
            </span>}
          </div>
          <EvaluationTags item={item} />
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs lg:text-sm">
            <span><span className="text-mirai-text-muted">2024年度決算 </span><strong className="tabular-nums">{cityYen(item.settled2024?.total)}</strong></span>
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-primary-accent hover:underline">市の調書（PDF）で確かめる ↗</a>
          </p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="閉じる（Esc）" title="閉じる（Esc）" className="shrink-0 text-mirai-text-muted"><X className="size-4" /></Button>
      </header>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        {!desktop && <DetailNav nav={nav} variant="bar" />}
        <div className="lg:flex lg:items-stretch">
          {desktop && <div className="w-44 shrink-0 border-r border-mirai-border"><DetailNav nav={nav} variant="side" /></div>}
          <div className="min-w-0 lg:flex-1">
            <DetailSection id="pd-money" title="予算と決算"><EvaluationMoney item={item} /></DetailSection>
            <DetailSection id="pd-indicators" title="指標と市の評価"><EvaluationIndicators item={item} /></DetailSection>
            <DetailSection id="pd-about" title="目的と内容"><div className="space-y-4">
              <CityText title="どのような状態にしたいか" text={item.goal} /><CityText title="事業の背景" text={item.background} /><CityText title="事業内容" text={item.content} />
            </div></DetailSection>
            <DetailSection id="pd-review" title="見直しと今後"><div className="space-y-4">
              <CityText title="今年度の見直し" text={item.review} /><CityText title="来年度以降の方向性" text={item.future} />
              <p className="text-xs leading-relaxed text-mirai-text-muted">文章は、市の調書（PDF）から自動で読み取ったものです。読み取りの誤りがありうるため、正確な内容は原本で確かめてください。</p>
            </div></DetailSection>
          </div>
        </div>
      </div>
    </div>
  </div>;
}
