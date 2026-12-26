'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CityText, EvaluationIndicators, EvaluationMoney, EvaluationTags } from '@/client/components/city/EvaluationSections';
import { cityYen } from '@/app/lib/city-format';
import type { CityEvaluation } from '@/types/city-pages';

/** 図を操作したまま比較できる詳細パネル。2026-12-26 札幌市版に改造: 中身を市の事業評価調書にした */
export function ProjectDetailPanel({ item, onClose }: { item: CityEvaluation; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); ref.current?.focus({ preventScroll: true }); }, []);
  return <section ref={ref} tabIndex={-1} aria-label={`${item.name} の詳細`}
    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
    className="min-w-0 shrink-0 overflow-hidden rounded-xl border border-mirai-border bg-card shadow-soft outline-none xl:col-start-2 xl:row-start-1 xl:max-h-[calc(100dvh-var(--app-header-h)-48px)] xl:overflow-y-auto">
    <div className="flex items-start justify-between gap-2 border-b border-border p-4">
      <div className="min-w-0 space-y-1">
        <EvaluationTags item={item} />
        <h2 className="text-sm font-bold">{item.name}</h2>
        <p><span className="text-lg font-bold tabular-nums">{cityYen(item.settled2024?.total)}</span><span className="ml-2 text-[11px] text-mirai-text-muted">2024年度決算</span></p>
        <p className="flex flex-wrap gap-x-3 text-[11px]">
          <Link className="text-primary-accent underline underline-offset-2" href={`/quality?detail=${item.id}`}>評価一覧で開く</Link>
          <a className="text-primary-accent underline underline-offset-2" href={item.url} target="_blank" rel="noopener noreferrer">市の調書（PDF）↗</a>
        </p>
      </div>
      <Button variant="ghost" size="icon-sm" aria-label="選択を解除" onClick={onClose}><X /></Button>
    </div>
    <div className="space-y-5 p-4">
      <CityText title="どのような状態にしたいか" text={item.goal} />
      <CityText title="事業内容" text={item.content} />
      <EvaluationMoney item={item} />
      <EvaluationIndicators item={item} />
    </div>
  </section>;
}
