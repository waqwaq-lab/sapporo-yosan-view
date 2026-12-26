'use client';

/** 札幌市版: サンキー図の「契約（局→事業者）」で使う、事業者の詳細・絞り込み・説明（2026-12-26 追加）。評価や意見は書かない */
import { useState } from 'react';
import Link from 'next/link';
import type { CityVendor } from '@/app/lib/city-vendors';
import { CONTRACT_KINDS } from '@/app/lib/city-vendors';
import { CONTRACT_SOURCES } from '@/app/lib/city-sources';
import { cityYen } from '@/app/lib/city-format';
import { DATA_IMPORTED_ON } from '@/app/lib/product';
import { UNIFIED_FILTER_DEFAULT, type UnifiedViewFilter } from '@/types/unified-budget-view';
import { MultiSelectDropdown } from '@/components/filters/MultiSelectDropdown';
import { Button } from '@/components/ui/button';
import { HeaderHelp } from '@/client/components/HeaderHelp';

const LINK = 'text-primary-accent underline underline-offset-2';
const PAGE = 20;

export function CityVendorSection({ vendor: v, year }: { vendor: CityVendor; year: number }) {
  const [limit, setLimit] = useState(PAGE);
  return <div className="space-y-3 pb-1 text-xs text-mirai-text-secondary">
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
      {([['bid', v.bidCount, v.bidAmount], ['negotiated', v.negotiatedCount, v.negotiatedAmount]] as const).map(([k, count, amount]) =>
        <div key={k} className="contents"><dt className="text-mirai-text-muted">{CONTRACT_KINDS[k]}</dt><dd>{count.toLocaleString()}件・{count === 0 ? '0円' : cityYen(amount)}</dd></div>)}
    </dl>
    <p className="leading-relaxed">金額は契約期間全体の額です。複数年分を含むことがあり、{year}年度の予算や支出の額ではありません。</p>
    <section aria-label="契約の一覧" className="border-t border-border pt-3">
      <h3 className="mb-1 font-bold text-mirai-text">契約（金額の大きい順）</h3>
      <ul className="m-0 list-none divide-y divide-border p-0">
        {v.contracts.slice(0, limit).map((c, i) => <li key={i} className="py-1.5">
          <div className="flex items-baseline justify-between gap-3"><span className="min-w-0 text-mirai-text">{c.name}</span><span className="shrink-0 tabular-nums">{cityYen(c.amount)}</span></div>
          <div className="text-[11px] text-mirai-text-muted">{c.bureau} · {c.method}{c.term && ` · ${c.term}`}</div>
        </li>)}
      </ul>
      {v.contracts.length > limit && <Button variant="outline" size="xs" className="mt-2 w-full" onClick={() => setLimit(n => n + 100)}>続きを見る（残り{(v.contracts.length - limit).toLocaleString()}件）</Button>}
    </section>
    <p><Link href={`/vendors?${new URLSearchParams({ fiscalYear: String(year), vendor: v.name })}`} className={LINK}>事業者の一覧で見る（出典つき）</Link></p>
  </div>;
}

export function ContractFilterFields({ filter, onFilterChange, bureaus }: { filter: UnifiedViewFilter; onFilterChange: (next: UnifiedViewFilter) => void; bureaus: string[] }) {
  return <div className="flex flex-col gap-3 p-3 text-xs text-mirai-text-subtle">
    <div>
      <div className="mb-1 font-medium">局・区</div>
      <MultiSelectDropdown options={bureaus} selected={filter.ministries} onChange={ministries => onFilterChange({ ...filter, ministries })}
        allLabel="局・区" placeholder="局・区：すべて" placeholderTone="strong" minWidth={0} triggerClassName="h-7 w-full border-mirai-border text-xs" />
    </div>
    <div>
      <div className="mb-1 font-medium">名前</div>
      <input type="text" value={filter.nameQuery} onChange={e => onFilterChange({ ...filter, nameQuery: e.target.value })}
        placeholder="事業者・契約・局の名前…" aria-label="名前で絞り込み"
        className="h-7 w-full rounded-md border border-mirai-border bg-card px-2 text-xs text-mirai-text placeholder:text-mirai-text-placeholder transition-colors focus-visible:border-primary" />
      <p className="mt-1 text-[11px] leading-relaxed text-mirai-text-muted">条件に合う契約だけで、図の金額を計算し直します。</p>
    </div>
    <Button variant="link" onClick={() => onFilterChange(UNIFIED_FILTER_DEFAULT)} className="self-start text-[11px] font-medium">絞り込みを既定に戻す</Button>
  </div>;
}

export function ContractsHelp() {
  return <HeaderHelp id="sankey-help" label="この図の説明">
    <h2 className="mb-2 text-[13px] font-bold">この図の読み方</h2>
    <dl className="space-y-2 text-mirai-text-subtle">
      <div><dt className="font-bold text-mirai-text">流れ</dt>
        <dd>左から、契約を担当した局・区 → 契約の決め方 → 契約の相手の事業者 の順です。帯の太さが契約の金額です。</dd></div>
      <div><dt className="font-bold text-mirai-text">予算の図とは別の図です</dt>
        <dd>契約と予算の事業には共通の番号がないため、結び付けていません。金額は契約期間全体の額（単価契約は支出予定の総額）で、複数年分を含むことがあり、その年度の予算や支出の額とは一致しません。</dd></div>
      <div><dt className="font-bold text-mirai-text">契約の決め方</dt>
        <dd>競争入札は、複数の事業者に金額などを競わせて相手を決める契約です。特定随意契約は、入札をせずに市が相手を決める契約です。割合が高いこと自体は、不適切さを示すものではありません。</dd></div>
      <div><dt className="font-bold text-mirai-text">事業者</dt>
        <dd>金額の大きい順に上位だけを出し、残りは1つにまとめます。上部のバーで件数と位置を変えられます。事業者を押すと、契約の一覧が出ます。名前は市の一覧の表記どおりに数えています。</dd></div>
    </dl>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">データについて</h2>
    <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
      <li>物品・役務の契約です。工事の契約と、交通局・水道局・病院局の契約は含みません。</li>
      <li>2026年度は、年度の途中までです。</li>
      <li>2024年度には、20年分の契約1件（190.03億円、札幌総合情報センター株式会社のソフトウェアの利用許諾）が入っています。</li>
      <li>契約の相手が個人とみられる3件は、名前を伏せています。</li>
      <li>随意契約は、公表の対象になる金額が2026年度から変わりました（2025年度までは100万円超、物を借りる契約は80万円超。2026年度は200万円超、同150万円超）。2026年度の件数や金額は、それより前の年度と単純には比べられません。</li>
      <li>局・区は、一覧の担当課の表記から分けたものです。</li>
      <li>市の出資団体との契約も含みます。予算の図の「出資団体」の列（決算の支払い）と重なるため、2つの図の金額は足せません。</li>
      <li>データを取り込んだ日：{DATA_IMPORTED_ON}　出典：{CONTRACT_SOURCES.map(s => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className={LINK}>札幌市「{s.title}」</a>)}</li>
    </ul>
    <p className="mt-3 text-mirai-text-subtle"><Link href="/vendors" className={LINK}>事業者の一覧</Link>では、契約を並べ替えて比べられます。</p>
  </HeaderHelp>;
}
