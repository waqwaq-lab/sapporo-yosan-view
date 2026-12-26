import type { CityEvaluation, CityMoney } from '@/types/city-pages';
import { cityDelta, cityYen } from '@/app/lib/city-format';
import { INDICATOR_YEARS, indicatorState, isBlank, settledChange } from '@/app/lib/city-evaluations';

/** 札幌市版: 事業評価調書の中身（2026-12-26 追加）。評価一覧の詳細窓とバブル図の詳細欄で共用する */

const YEARS: { label: string; key: 'settled2023' | 'budget2024' | 'settled2024' | 'budget2025' }[] = [
  { label: '2023年度決算', key: 'settled2023' }, { label: '2024年度予算', key: 'budget2024' },
  { label: '2024年度決算', key: 'settled2024' }, { label: '2025年度予算', key: 'budget2025' },
];

export function EvaluationMoney({ item }: { item: CityEvaluation }) {
  const max = Math.max(1, ...YEARS.map(y => item[y.key]?.total ?? 0));
  const cell = (m: CityMoney | null, pick: (m: CityMoney) => string) => m ? pick(m) : '記載なし';
  return <div className="space-y-3">
    <ul aria-label="予算と決算" className="m-0 list-none space-y-1.5 p-0">
      {YEARS.map(({ label, key }) => { const m = item[key];
        return <li key={key} className="grid grid-cols-[6.5rem_1fr_5.5rem] items-center gap-x-2 text-xs">
          <span className="text-mirai-text-muted">{label}</span>
          <span className="flex h-3 items-center">{m && m.total > 0
            ? <span className={`h-full rounded-sm ${key.startsWith('settled') ? 'bg-primary' : 'bg-mirai-text-muted/50'}`} style={{ width: `${Math.max(1, m.total / max * 100)}%` }} />
            : <span className="h-px w-2 bg-mirai-border" />}</span>
          <span className="text-right font-bold tabular-nums">{cityYen(m?.total)}</span>
        </li>; })}
    </ul>
    <p className="flex flex-wrap gap-x-3 text-[11px] text-mirai-text-muted">
      <span className="flex items-center gap-1"><span className="inline-block h-2 w-3 rounded-sm bg-primary" />決算</span>
      <span className="flex items-center gap-1"><span className="inline-block h-2 w-3 rounded-sm bg-mirai-text-muted/50" />予算</span>
      <span>決算の前年度からの増減 {cityDelta(settledChange(item))}</span>
    </p>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[26rem] text-xs tabular-nums">
        <thead className="text-mirai-text-muted"><tr><th className="py-1 text-left font-normal" />{YEARS.map(y => <th key={y.key} className="py-1 pl-2 text-right font-normal">{y.label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">
          <tr><th className="py-1.5 text-left font-normal text-mirai-text-secondary">事業費</th>{YEARS.map(y => <td key={y.key} className="py-1.5 pl-2 text-right">{cell(item[y.key], m => `${(m.total / 1000).toLocaleString('ja-JP')}千円`)}</td>)}</tr>
          <tr><th className="py-1.5 text-left font-normal text-mirai-text-secondary">うち特定財源</th>{YEARS.map(y => <td key={y.key} className="py-1.5 pl-2 text-right">{cell(item[y.key], m => `${(m.earmarked / 1000).toLocaleString('ja-JP')}千円`)}</td>)}</tr>
          <tr><th className="py-1.5 text-left font-normal text-mirai-text-secondary">正規職員の業務量</th>{YEARS.map(y => <td key={y.key} className="py-1.5 pl-2 text-right">{cell(item[y.key], m => `${m.staff}人工`)}</td>)}</tr>
        </tbody>
      </table>
    </div>
    {item.note && <p className="rounded-md bg-mirai-surface px-3 py-2 text-xs leading-relaxed">{item.note}</p>}
  </div>;
}

export function EvaluationIndicators({ item }: { item: CityEvaluation }) {
  if (!item.indicators.length && item.comments.every(isBlank)) return <p className="text-xs text-mirai-text-muted">この事業の調書には、指標が載っていません。</p>;
  return <div className="space-y-6">
    {['1', '2'].map((no, g) => {
      const list = item.indicators.filter(x => x.slot.endsWith(no)), comment = item.comments[g];
      if (!list.length && isBlank(comment)) return null;
      return <section key={no} aria-label={`指標${no}`} className="space-y-3">
  {list.length > 0 && <ul className="m-0 list-none space-y-4 p-0">
    {list.map((x, i) => { const state = indicatorState(x);
      return <li key={i} className="space-y-2">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm font-bold"><span className="text-xs font-normal text-mirai-text-muted">{x.slot}</span>{isBlank(x.name) ? '（指標の名前は空欄）' : x.name}
          <span className="text-xs font-normal text-mirai-text-muted">{typeof state === 'string' ? `比べられない（${state}）` : state ? '2024年度：予定以上' : '2024年度：予定未満'}</span></p>
        <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-xs">
          <thead className="bg-mirai-surface text-mirai-text-muted"><tr>{INDICATOR_YEARS.map(y => <th key={y} className="px-2 py-1 text-right font-normal">{y}</th>)}</tr></thead>
          <tbody><tr>{x.values.map((v, k) => <td key={k} className={`px-2 py-1.5 text-right tabular-nums ${k === 1 || k === 2 ? 'font-bold' : ''}`}>{isBlank(v) ? '空欄' : v}</td>)}</tr></tbody>
        </table></div>
      </li>; })}
  </ul>}
        {!isBlank(comment) && <p className="text-xs leading-relaxed"><span className="font-bold text-mirai-text-secondary">市の評価（指標{no}）：</span>{comment}</p>}
      </section>; })}
    <p className="text-[11px] text-mirai-text-muted">途中で切れている指標の名前は、市の調書（PDF）で確かめてください。</p>
  </div>;
}

/** 市の文章。空欄は空欄と示す */
export function CityText({ title, text }: { title: string; text: string }) {
  return <div>
    <h3 className="mb-1 text-xs font-bold text-mirai-text-secondary">{title}</h3>
    <p className="whitespace-pre-wrap text-sm leading-relaxed">{isBlank(text) ? <span className="text-mirai-text-muted">調書の欄が空欄です。</span> : text}</p>
  </div>;
}

export function EvaluationTags({ item }: { item: CityEvaluation }) {
  return <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-mirai-text-muted lg:text-xs">
    <span className="rounded-md bg-mirai-surface-light px-1.5 py-0.5 tabular-nums text-mirai-text-subtle" title="このサイトで付けた番号（市の番号ではありません）">No.{item.id}</span>
    <span className="font-medium">{item.bureau}</span>
    {item.expense.map(v => <span key={v}>{v}</span>)}
    {item.methods.length ? <span>実施方法：{item.methods.join('・')}</span> : <span>実施方法の記載なし</span>}
  </span>;
}
