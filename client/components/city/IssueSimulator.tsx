'use client';

import { useState } from 'react';
import { GAP_2035, MEASURE_DEFAULTS, estimateEffects, type Measures } from '@/app/lib/city-issues';

const SLIDERS: readonly { key: keyof Measures; label: string; short: string; max: number; step: number; show: (v: number) => string }[] = [
  { key: 'construction', label: '建設事業費を2027年度から減らす', short: '建設費', max: 40, step: 5, show: v => `${v}%減` },
  { key: 'otherCosts', label: 'その他の経費（1,309億円）を減らす', short: 'その他の経費', max: 15, step: 1, show: v => `${v}%減` },
  { key: 'fees', label: '使用料（111億円）を上げる', short: '使用料', max: 30, step: 5, show: v => `${v}%増` },
  { key: 'tax', label: '市税が毎年伸びる', short: '市税の伸び', max: 2, step: 0.5, show: v => `年${v}%増` },
];

/** 「どこまで減らせば足りるか」の試算（2026-12-26 追加）。計算は app/lib/city-issues.ts */
export function IssueSimulator() {
  const [measures, setMeasures] = useState<Measures>(MEASURE_DEFAULTS);
  const result = estimateEffects(measures);
  const scale = Math.max(GAP_2035, result.total);
  return <div className="grid gap-6 md:grid-cols-2">
    <div className="space-y-4">
      {SLIDERS.map(s => <label key={s.key} className="block text-sm">
        <span className="flex items-baseline justify-between gap-3"><span>{s.label}</span><b className="whitespace-nowrap tabular-nums">{s.show(measures[s.key])}</b></span>
        <input type="range" min={0} max={s.max} step={s.step} value={measures[s.key]} aria-valuetext={s.show(measures[s.key])}
          onChange={e => { const value = Number(e.target.value); setMeasures(m => ({ ...m, [s.key]: value })); }}
          className="mt-1 h-8 w-full cursor-pointer accent-[var(--primary-accent)]" />
      </label>)}
    </div>
    <div>
      <p className="text-sm">2035年度に残る不足</p>
      <p role="status" className="mt-1 text-3xl font-bold tabular-nums">{result.left > 0 ? `約${(Math.round(result.left / 10) * 10).toLocaleString('ja-JP')}億円` : 'なし（計算上は足りる）'}</p>
      <div className="mt-3 flex h-5 gap-0.5 overflow-hidden rounded bg-mirai-surface-gray" aria-hidden="true">
        {SLIDERS.map(s => <i key={s.key} className="block h-full bg-primary" style={{ width: `${result[s.key] / scale * 100}%` }} />)}
      </div>
      <dl className="mt-3 space-y-1 text-sm tabular-nums">
        {SLIDERS.map(s => <div key={s.key} className="flex justify-between gap-3"><dt>{s.short}</dt><dd>約{Math.round(result[s.key])}億円</dd></div>)}
        <div className="flex justify-between gap-3 border-t border-mirai-border pt-1 font-bold"><dt>埋まる額の合計</dt><dd>約{Math.round(result.total)}億円</dd></div>
      </dl>
    </div>
  </div>;
}
