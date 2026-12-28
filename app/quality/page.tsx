'use client';

/**
 * 評価一覧。2026-12-26 札幌市版に改造: 国の事業の AI 評価を外し、市の事業評価調書（665件）を
 * 元と同じ並び（見出し → 分布の棒と絞り込み → 表 → 詳細窓）で見せる。点数は付けない。
 */
import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { isPagePath } from '@/app/lib/site-url';
import { SlidersHorizontal } from 'lucide-react';
import { AppHeader } from '@/components/navigation/AppHeader';
import { MultiSelectDropdown } from '@/components/filters/MultiSelectDropdown';
import { Button } from '@/components/ui/button';
import { HeaderHelp } from '@/client/components/HeaderHelp';
import LoadingSpinner from '@/client/components/LoadingSpinner';
import { DataNote } from '@/client/components/city/DataNote';
import { EvaluationDialog } from '@/client/components/city/EvaluationDialog';
import { CityText, EvaluationIndicators, EvaluationTags } from '@/client/components/city/EvaluationSections';
import { IndicatorBadge } from '@/client/components/city/IndicatorBadge';
import { useCityData } from '@/client/hooks/useCityData';
import { cn } from '@/lib/utils';
import { cityDelta, cityYen } from '@/app/lib/city-format';
import { EVALUATION_SOURCES } from '@/app/lib/city-sources';
import type { CityEvaluation, CityEvaluationsFile } from '@/types/city-pages';
import {
  AMOUNT_BINS, EVALUATIONS_PATH, EVALUATION_FILTER_DEFAULT, EVALUATION_PAGE_SIZE as PAGE_SIZE, EVALUATION_SORTS, INDICATOR_RESULTS,
  amountBin, evaluationParams, filterEvaluations, indicatorResult, isTextSort, readEvaluationFilter, settledChange, sortEvaluations, whyNotComparable,
  type EvaluationFilter, type EvaluationSort,
} from '@/app/lib/city-evaluations';

const METHODS = ['直営', '一部委託', '全部委託', '補助・助成', 'その他'];
const NONE: CityEvaluation[] = [];
const COLUMNS: { label: string; key?: EvaluationSort; width: number; right?: boolean; help?: string }[] = [
  { label: '番号', key: 'id', width: 52, help: 'このサイトで付けた番号です。市の番号ではありません。' },
  { label: '事業名', key: 'name', width: 260 },
  { label: '詳細', width: 60 },
  { label: '2024年度決算', key: 'settled2024', width: 108, right: true, help: '調書に載っている2024年度（令和6年度）の事業費の決算です。' },
  { label: '前年度から', key: 'change', width: 108, right: true, help: '2024年度の決算から2023年度の決算を引いた額です。' },
  { label: '2024年度予算', key: 'budget2024', width: 108, right: true },
  { label: '2023年度決算', key: 'settled2023', width: 108, right: true },
  { label: '2025年度予算', key: 'budget2025', width: 108, right: true },
  { label: '指標', key: 'result', width: 112, help: '市が書いた2024年度の予定と実績の数字を、単純に比べた結果です。少ないほど良い指標では意味が逆になります。' },
  { label: '局', key: 'bureau', width: 130 },
  { label: '実施方法', width: 120 },
  { label: '職員', key: 'staff', width: 72, right: true, help: '2024年度決算の欄にある、正規職員の業務量（人工）です。' },
];
const select = 'cursor-pointer rounded-md border border-mirai-border bg-card px-2 py-1.5 text-xs text-mirai-text outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40';

export default function QualityPage() {
  const { data, retry } = useCityData<CityEvaluationsFile>(EVALUATIONS_PATH);
  const [filter, setFilter] = useState<EvaluationFilter>(EVALUATION_FILTER_DEFAULT);
  const [ready, setReady] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const scroll = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const restore = () => { setFilter(readEvaluationFilter(new URLSearchParams(window.location.search))); setReady(true); };
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => {
    if (!ready || !isPagePath(window.location.pathname, '/quality')) return;
    const params = evaluationParams(filter);
    const url = window.location.pathname + (params ? '?' + params : '');
    if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url);
  }, [filter, ready]);

  const all = data?.items ?? NONE;
  const change = (patch: Partial<EvaluationFilter>) => { setExpanded(null); setFilter(f => ({ ...f, page: 1, ...patch })); };
  const deferred = useDeferredValue(filter);
  const { q, bureaus, methods, results, expense, bin, sort, desc } = deferred;
  const conditions = useMemo(() => ({ ...EVALUATION_FILTER_DEFAULT, q, bureaus, methods, results, expense, bin }), [q, bureaus, methods, results, expense, bin]);
  const rows = useMemo(() => sortEvaluations(filterEvaluations(all, conditions), sort, desc), [all, conditions, sort, desc]);
  const binCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of filterEvaluations(all, conditions, true)) { const k = amountBin(e.settled2024?.total ?? null); m.set(k, (m.get(k) ?? 0) + 1); }
    return m;
  }, [all, conditions]);
  const bureauOptions = useMemo(() => [...new Set(all.map(e => e.bureau))], [all]);
  const resultCounts = useMemo(() => {
    const m = new Map<string, number>(INDICATOR_RESULTS.map(r => [r, 0]));
    for (const e of all) { const r = indicatorResult(e); m.set(r, m.get(r)! + 1); }
    return m;
  }, [all]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(filter.page, totalPages);
  const pageItems = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasFilters = !!(filter.q || filter.bureaus.length || filter.methods.length || filter.results.length || filter.expense || filter.bin);
  const clear = () => change({ q: '', bureaus: [], methods: [], results: [], expense: '', bin: '' });
  const goToPage = (n: number) => { setExpanded(null); setFilter(f => ({ ...f, page: n })); scroll.current?.scrollTo({ top: 0 }); };
  const sortBy = (key: EvaluationSort) => change({ sort: key, desc: filter.sort === key ? !filter.desc : !isTextSort(key) });
  const open = (id: number | null) => setFilter(f => ({ ...f, detail: id }));
  const detail = filter.detail ? all.find(e => e.id === filter.detail) : undefined;
  const index = detail ? rows.indexOf(detail) : -1;
  const maxBin = Math.max(1, ...binCounts.values());

  return <div className="flex h-dvh flex-col bg-background text-mirai-text">
    <AppHeader current="/quality">
      <Button variant="outline" size="sm" aria-expanded={filterOpen} onClick={() => setFilterOpen(v => !v)} className="h-9 border-mirai-border px-2.5 text-xs lg:hidden">
        <SlidersHorizontal className="size-3.5" />絞り込み</Button>
      <QualityHelp />
    </AppHeader>
    {data === undefined ? <LoadingSpinner className="flex-1" /> : data === null ? <div role="alert" className="p-6 text-sm">
      評価調書のデータを読み込めませんでした。<Button variant="outline" size="xs" className="ml-2" onClick={retry}>再試行する</Button></div> : <>
      <div className={cn('shrink-0 border-b border-mirai-border bg-card px-3 py-3', filterOpen && 'max-lg:hidden')}>
        <h1 className="text-lg font-bold">市の事業評価<span className="max-sm:sr-only">・目標と予算と決算</span></h1>
        <p className="mt-1 text-xs leading-relaxed text-mirai-text-muted">札幌市が自ら書いた事業評価調書を、そのまま一覧にしたものです。このサイトでは点数を付けていません。</p>
        <p className="mt-1 hidden flex-wrap gap-x-3 text-sm text-mirai-text-muted sm:flex">
          <span className="tabular-nums">{all.length.toLocaleString()}事業</span>
          {[...resultCounts].map(([k, n]) => <span key={k}><span className="text-mirai-text-subtle">指標：{k}</span> <span className="tabular-nums">{n}</span></span>)}
        </p>
        <DataNote period="2023〜2024年度の決算、2024〜2025年度の予算" sources={EVALUATION_SOURCES} />
      </div>

      <div className={cn('shrink-0 px-3 py-3 max-lg:max-h-[70dvh] max-lg:overflow-y-auto lg:block', filterOpen ? 'block' : 'hidden')}>
        <div className="flex items-start gap-4 max-md:flex-wrap">
          <div>
            <p className="mb-1 text-[11px] text-mirai-text-muted">2024年度決算の大きさごとの事業数（押すと絞り込み）</p>
            <div className="flex items-end gap-1">
              {AMOUNT_BINS.map(b => { const n = binCounts.get(b.key) ?? 0, active = filter.bin === b.key;
                return <button key={b.key} type="button" aria-pressed={active} aria-label={`${b.label} ${n}件`} onClick={() => change({ bin: active ? '' : b.key })}
                  className={cn('flex w-[38px] flex-col items-center rounded-md px-0.5 focus-visible:outline-2 focus-visible:outline-primary-accent sm:w-[46px]', active && 'bg-mirai-surface-teal ring-1 ring-primary')}>
                  <span className="mb-0.5 text-[10px] tabular-nums text-mirai-text-muted">{n || ''}</span>
                  <span className={cn('w-full max-w-7 rounded-sm', b.key === 'none' ? 'bg-mirai-text-muted/50' : 'bg-primary')} style={{ height: Math.max(2, n / maxBin * 56) }} />
                  <span className="mt-1 whitespace-nowrap text-[9px] tabular-nums text-mirai-text-muted">{b.label}</span>
                </button>; })}
            </div>
          </div>
          <div className="flex min-w-0 flex-auto flex-col gap-2 max-md:basis-full">
            <div className="flex flex-wrap items-center gap-2">
              <input type="search" aria-label="事業を検索" placeholder="事業名・局・目的・内容で検索..." maxLength={200} value={filter.q} onChange={e => change({ q: e.target.value })}
                className="min-w-[140px] grow rounded-md border border-mirai-border bg-card px-3 py-1.5 text-xs outline-none placeholder:text-mirai-text-placeholder focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/40 xl:text-sm" />
              <div className="w-[170px]"><MultiSelectDropdown options={bureauOptions} selected={filter.bureaus} onChange={v => change({ bureaus: v })} allLabel="局" placeholder="局：すべて" minWidth={0} placeholderTone="strong" triggerClassName={select + ' pr-10'} /></div>
              <div className="w-[170px]"><MultiSelectDropdown options={[...INDICATOR_RESULTS]} selected={filter.results} onChange={v => change({ results: v })} allLabel="指標" placeholder="指標：すべて" minWidth={0} placeholderTone="strong" triggerClassName={select + ' pr-10'}
                optionLabel={v => `${v}（${resultCounts.get(v)}）`} /></div>
              <div className="w-[170px]"><MultiSelectDropdown options={METHODS} selected={filter.methods} onChange={v => change({ methods: v })} allLabel="実施方法" placeholder="実施方法：すべて" minWidth={0} placeholderTone="strong" triggerClassName={select + ' pr-10'} /></div>
              <select aria-label="経費の種類" value={filter.expense} onChange={e => change({ expense: e.target.value })} className={select}>
                <option value="">経費：すべて</option><option>経常経費</option><option>臨時的経費</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span role="status" className="tabular-nums">表示 <strong className={rows.length !== all.length ? 'text-primary-accent' : ''} data-testid="quality-match-count">{rows.length.toLocaleString()}</strong> / {all.length.toLocaleString()}事業</span>
              <Button variant="ghost" size="xs" onClick={clear} disabled={!hasFilters} className="text-mirai-text-muted">✕ 条件をクリア</Button>
              <span className="text-mirai-text-muted">事業どうしに重なりがありうるため、金額の合計は出していません。</span>
            </div>
          </div>
        </div>
        <Button className="mt-3 w-full lg:hidden" onClick={() => setFilterOpen(false)}>結果を見る（{rows.length.toLocaleString()}件）</Button>
      </div>

      <div className={cn('flex shrink-0 flex-wrap items-center gap-2 px-3 py-2 text-xs lg:pt-0', filterOpen && 'max-lg:hidden')}>
        <input type="search" aria-label="事業を検索" placeholder="事業名・局・内容" maxLength={200} value={filter.q} onChange={e => change({ q: e.target.value })} className="w-full rounded-lg border border-mirai-border bg-card p-2 text-sm lg:hidden" />
        <span className="shrink-0 tabular-nums lg:hidden">{rows.length.toLocaleString()}件</span>
        <label htmlFor="quality-sort" className="shrink-0">並び順</label>
        <select id="quality-sort" value={filter.sort} onChange={e => { const key = e.target.value as EvaluationSort; change({ sort: key, desc: !isTextSort(key) }); }} className="min-w-0 flex-1 rounded border border-mirai-border bg-card p-2 sm:h-7 sm:flex-none sm:px-1.5 sm:py-0.5">
          {Object.entries(EVALUATION_SORTS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <Button variant="outline" size="xs" onClick={() => change({ desc: !filter.desc })}>{filter.desc ? '降順' : '昇順'}</Button>
        {hasFilters && <Button variant="ghost" size="xs" className="text-primary-accent lg:hidden" onClick={clear}>条件をクリア</Button>}
      </div>

      <div className="flex min-h-56 w-full flex-1 flex-col px-3 pb-4">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-mirai-border bg-card shadow-xs">
          <div ref={scroll} className="relative min-h-0 flex-1 overflow-auto">
            <ul aria-label="事業の評価" className="divide-y divide-mirai-border md:hidden">
              {pageItems.map(e => <li key={e.id} className="space-y-3 p-4">
                <div><p className="text-xs text-mirai-text-muted">{e.bureau} · No.{e.id}</p><h2 className="mt-1 break-words text-sm font-bold leading-relaxed">{e.name}</h2></div>
                <IndicatorBadge result={indicatorResult(e)} />
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs tabular-nums">
                  {([['2024年度決算', cityYen(e.settled2024?.total)], ['前年度から', cityDelta(settledChange(e))], ['2024年度予算', cityYen(e.budget2024?.total)], ['2025年度予算', cityYen(e.budget2025?.total)]] as const).map(([k, v]) =>
                    <div key={k}><dt className="text-mirai-text-muted">{k}</dt><dd className="mt-0.5 font-bold">{v}</dd></div>)}
                </dl>
                <Button variant="outline" size="sm" className="w-full" onClick={() => open(e.id)}>目標・市の評価の詳細</Button>
              </li>)}
            </ul>
            <table aria-label="事業の評価" className="hidden w-full table-fixed text-xs md:table" style={{ minWidth: COLUMNS.reduce((s, c) => s + c.width, 0) }}>
              <colgroup>{COLUMNS.map(c => <col key={c.label} style={{ width: c.width }} />)}</colgroup>
              <thead className="sticky top-0 z-10 bg-mirai-surface text-mirai-text-subtle"><tr>
                {COLUMNS.map(({ label, key, right, help }) => <th key={label} title={help} aria-sort={key && filter.sort === key ? (filter.desc ? 'descending' : 'ascending') : undefined}
                  className={cn('whitespace-nowrap px-2 py-2', right ? 'text-right' : label === '詳細' ? 'text-center' : 'text-left')}>
                  {key ? <button type="button" className="font-bold hover:text-mirai-text" onClick={() => sortBy(key)}>{label}{filter.sort === key && <span aria-hidden>{filter.desc ? ' ▼' : ' ▲'}</span>}</button> : label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-border">
                {pageItems.map(e => { const result = indicatorResult(e), delta = settledChange(e); const money = 'whitespace-nowrap px-2 py-1.5 text-right tabular-nums text-mirai-text-subtle';
                  return <Fragment key={e.id}>
                    <tr className="cursor-pointer transition-colors hover:bg-mirai-surface-teal/60" onClick={() => setExpanded(expanded === e.id ? null : e.id)}>
                      <td className="px-2 py-1.5 tabular-nums text-mirai-text-muted">{e.id}</td>
                      <td className="truncate px-2 py-1.5" title={e.name}>{e.name}</td>
                      <td className="px-2 py-1.5 text-center"><Button variant="outline" size="xs" aria-label={`${e.name}の詳細`} onClick={ev => { ev.stopPropagation(); open(e.id); }} className="h-6 border-primary px-2 text-[11px] font-medium text-primary-accent shadow-none">詳細</Button></td>
                      <td className={money + ' font-bold text-mirai-text'}>{cityYen(e.settled2024?.total)}</td>
                      <td className={money}>{cityDelta(delta)}</td>
                      <td className={money}>{cityYen(e.budget2024?.total)}</td>
                      <td className={money}>{cityYen(e.settled2023?.total)}</td>
                      <td className={money}>{cityYen(e.budget2025?.total)}</td>
                      <td className="px-2 py-1.5" title={result === '比べられない' ? whyNotComparable(e) : undefined}><IndicatorBadge result={result} /></td>
                      <td className="truncate px-2 py-1.5 text-mirai-text-subtle" title={e.bureau}>{e.bureau}</td>
                      <td className="truncate px-2 py-1.5 text-mirai-text-subtle" title={e.methods.join('・')}>{e.methods.join('・') || '記載なし'}</td>
                      <td className={money}>{e.settled2024 ? e.settled2024.staff : '記載なし'}</td>
                    </tr>
                    {expanded === e.id && <tr className="bg-mirai-surface-gray"><td colSpan={COLUMNS.length} className="px-4 py-3">
                      <div className="sticky left-4 w-[min(72rem,calc(100vw-4rem))] space-y-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><strong className="text-sm">{e.name}</strong><EvaluationTags item={e} /></div>
                        <div className="grid gap-5 lg:grid-cols-2">
                          <div className="space-y-3"><CityText title="どのような状態にしたいか" text={e.goal} /><CityText title="来年度以降の方向性" text={e.future} /></div>
                          <EvaluationIndicators item={e} />
                        </div>
                      </div></td></tr>}
                  </Fragment>; })}
              </tbody>
            </table>
            {!pageItems.length && <div className="px-4 py-16 text-center text-sm text-mirai-text-muted">条件に合う事業がありません
              <div><Button variant="outline" size="sm" onClick={clear} className="mt-3 border-mirai-border text-xs">すべての絞り込みを解除</Button></div></div>}
          </div>
          {totalPages > 1 && <nav aria-label="ページ" className="flex shrink-0 items-center justify-between gap-2 border-t border-mirai-border bg-mirai-surface-gray px-3 py-1.5">
            <Button variant="outline" size="xs" onClick={() => goToPage(page - 1)} disabled={page === 1} className="border-mirai-border">前へ</Button>
            <span className="text-xs tabular-nums text-mirai-text-muted">{page} / {totalPages}<span className="ml-2">{((page - 1) * PAGE_SIZE + 1).toLocaleString()}–{Math.min(page * PAGE_SIZE, rows.length).toLocaleString()} 件目</span></span>
            <Button variant="outline" size="xs" onClick={() => goToPage(page + 1)} disabled={page === totalPages} className="border-mirai-border">次へ</Button>
          </nav>}
        </div>
      </div>
    </>}
    {detail && <EvaluationDialog item={detail} position={index >= 0 ? `${index + 1} / ${rows.length}` : undefined} onClose={() => open(null)}
      onPrev={index > 0 ? () => open(rows[index - 1].id) : undefined} onNext={index >= 0 && index < rows.length - 1 ? () => open(rows[index + 1].id) : undefined} />}
  </div>;
}

function QualityHelp() {
  return <HeaderHelp id="quality-help" label="評価一覧の説明">
    <h2 className="mb-2 text-[13px] font-bold">この一覧で分かること</h2>
    <p className="text-mirai-text-subtle">札幌市が令和7年度に作った、令和6年度（2024年度）の事業の評価調書です。事業ごとの目標、予算と決算、市の評価、見直しを読めます。点数や順位は付けていません。</p>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">指標の見方</h2>
    <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
      <li>「予定以上」「予定未満」は、市が書いた2024年度の予定と実績の数字を単純に比べたものです。事業の良し悪しの判定ではありません。</li>
      <li>予定が「○○以下」と書かれた指標は、実績がそれ以下なら予定以上としています。それ以外で、少ないほど良い指標では意味が逆になります。</li>
      <li>「比べられない」の多くは、調書に数字がない、欄が空いている、単位がそろわないなどが理由です。</li>
    </ul>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">データについて</h2>
    <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
      <li>全666件のうち、文字を読み取れない1件（電気自動車普及促進費）は含みません。</li>
      <li>金額は調書の事業費です。事業どうしに重なりがありうるため、合計しても市の決算額とは一致しません。</li>
      <li>「記載なし」は数字が載っていないもので、0円とは区別しています。</li>
      <li>調書の事業と、予算の事業には共通の番号がありません。局と事業名が同じものだけを、バブル図の事業の詳細で結び付けました。名前が変わった事業などは結び付いていません。この一覧からサンキー図へのリンクはありません。</li>
      <li>文章は PDF から自動で読み取ったものです。正確な内容は、詳細から市の調書を開いて確かめてください。</li>
    </ul>
  </HeaderHelp>;
}
