'use client';

/**
 * 事業者。2026-12-26 札幌市版に改造: 国の支出先のかわりに、市の物品・役務の契約結果を事業者ごとに並べる。
 * 1者応札・落札率・補助金・事業との結び付きは、市の一覧に無いため外した。
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { isPagePath } from '@/app/lib/site-url';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { AppHeader } from '@/components/navigation/AppHeader';
import { YearSelect } from '@/components/navigation/YearSelect';
import { Button } from '@/components/ui/button';
import { HeaderHelp } from '@/client/components/HeaderHelp';
import { DataNote } from '@/client/components/city/DataNote';
import { useCityData } from '@/client/hooks/useCityData';
import { useDialogFocus } from '@/client/hooks/useDialogFocus';
import { useMediaQuery } from '@/client/hooks/useMediaQuery';
import { isImeKey } from '@/client/lib/ime';
import { cityYen } from '@/app/lib/city-format';
import { CONTRACT_SOURCES } from '@/app/lib/city-sources';
import {
  CONTRACT_KINDS, CONTRACT_YEARS, CONTRACTS_PATH, VENDOR_FILTER_DEFAULT, VENDOR_PAGE_SIZE, VENDOR_SORTS,
  filterContracts, groupVendors, negotiatedShare, readVendorFilter, sortVendors, vendorParams,
  type CityVendor, type ContractKind, type VendorFilter, type VendorSort,
} from '@/app/lib/city-vendors';
import type { CityContract, CityContractsFile } from '@/types/city-pages';

const control = 'min-w-0 rounded-md border border-mirai-border bg-card px-2 py-1.5 text-sm max-sm:h-[34px] max-sm:py-0 max-sm:text-xs';
const input = control + ' flex-1 text-mirai-text placeholder:text-mirai-text-placeholder outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/40';
const yearLabel = (y: number | null) => y === null ? '2023〜2026年度' : `${y}年度${y === 2026 ? '（途中まで）' : ''}`;
const share = (v: CityVendor) => `${Math.round(negotiatedShare(v) * 100)}%`;
const NONE: CityContract[] = [];

export default function VendorsView() {
  const { data, retry } = useCityData<CityContractsFile>(CONTRACTS_PATH);
  const [filter, setFilter] = useState<VendorFilter>(VENDOR_FILTER_DEFAULT);
  const [ready, setReady] = useState(false);
  const table = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const restore = () => { setFilter(readVendorFilter(new URLSearchParams(window.location.search))); setReady(true); };
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => {
    if (!ready || !isPagePath(window.location.pathname, '/vendors')) return;
    const url = window.location.pathname + '?' + vendorParams(filter);
    if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url);
  }, [filter, ready]);

  const all = data?.items ?? NONE;
  const { year, q, work, bureau, kind, sort, desc } = useDeferredValue(filter);
  const conditions = useMemo(() => ({ ...VENDOR_FILTER_DEFAULT, year, q, work, bureau, kind }), [year, q, work, bureau, kind]);
  const contracts = useMemo(() => filterContracts(all, conditions), [all, conditions]);
  const rows = useMemo(() => sortVendors(groupVendors(contracts), sort, desc), [contracts, sort, desc]);
  const kinds = useMemo(() => {
    const list = filterContracts(all, conditions, true);
    return (Object.keys(CONTRACT_KINDS) as ContractKind[]).map(k => {
      const own = list.filter(c => c.negotiated === (k === 'negotiated'));
      return { key: k, count: own.length, vendors: new Set(own.map(c => c.vendor)).size, amount: own.reduce((s, c) => s + c.amount, 0) };
    });
  }, [all, conditions]);
  const bureaus = useMemo(() => [...new Set(all.map(c => c.bureau))], [all]);
  const totalPages = Math.max(1, Math.ceil(rows.length / VENDOR_PAGE_SIZE));
  const page = Math.min(filter.page, totalPages);
  const index = filter.vendor ? rows.findIndex(v => v.name === filter.vendor) : -1;
  const selected = index >= 0 ? rows[index] : null;
  const change = (patch: Partial<VendorFilter>) => setFilter(f => ({ ...f, page: 1, vendor: '', ...patch }));
  const changeSort = (key: VendorSort) => change({ sort: key, desc: filter.sort === key ? !filter.desc : key !== 'name' });
  /** 前後の事業者がほかのページにあれば、そのページへ移る */
  const select = (i: number) => setFilter(f => rows[i] ? { ...f, vendor: rows[i].name, page: Math.floor(i / VENDOR_PAGE_SIZE) + 1 } : { ...f, vendor: '' });
  const total = contracts.reduce((s, c) => s + c.amount, 0);
  const narrowed = q || work || bureau || kind;

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.defaultPrevented || isImeKey(e) || t?.closest('input,select,textarea,[role=dialog]')) return;
      const next = e.key === 'Escape' ? -1 : e.key === 'ArrowDown' ? index + 1 : e.key === 'ArrowUp' ? index - 1 : null;
      if (next === null || next >= rows.length || (next < 0 && e.key !== 'Escape')) return;
      e.preventDefault();
      setFilter(f => next < 0 ? { ...f, vendor: '' } : { ...f, vendor: rows[next].name, page: Math.floor(next / VENDOR_PAGE_SIZE) + 1 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, index, rows]);
  useEffect(() => { table.current?.querySelector('tr[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [filter.vendor]);
  useEffect(() => { table.current?.scrollTo({ top: 0 }); }, [page, sort, desc, conditions]);

  return <div className="flex h-dvh flex-col bg-background text-mirai-text">
    <AppHeader current="/vendors">
      <VendorsHelp />
      <YearSelect value={filter.year === null ? 'all' : String(filter.year)} years={[...CONTRACT_YEARS, 'all']} labelForYear={y => yearLabel(y === 'all' ? null : Number(y))}
        onChange={y => change({ year: y === 'all' ? null : Number(y), vendor: filter.vendor })} />
    </AppHeader>
    <main className="min-h-0 flex-1 overflow-y-auto lg:flex lg:flex-col">
      <div className="shrink-0 border-b border-mirai-border bg-card px-3 py-2 sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-base font-bold sm:text-lg">事業者別の契約（物品・役務）</h1>
          <span className="text-xs text-mirai-text-secondary">{yearLabel(filter.year)} · 工事の契約は含みません</span>
        </div>
        {data && <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-mirai-text-muted">
          <span><strong className="text-mirai-text">契約金額</strong> 計{cityYen(total)}</span>
          {kinds.filter(k => !kind || kind === k.key).map(k => <span key={k.key}><strong className="text-mirai-text">{CONTRACT_KINDS[k.key]}</strong> {k.count.toLocaleString()}件・計{cityYen(k.amount)}</span>)}
        </p>}
        <p className="mt-1 text-xs leading-relaxed text-mirai-text-secondary">金額は契約期間全体の額で、複数年分を含みます。その年度に支払った額や予算とは一致しません。どの事業の契約かは、市の資料からは結び付けられません。</p>
        <DataNote period="2023〜2025年度と、2026年度（年度の途中まで）の契約" sources={CONTRACT_SOURCES} />
      </div>
      <div className="flex flex-col gap-3 px-3 pb-3 pt-2 sm:p-4 lg:min-h-[28rem] lg:flex-1 lg:flex-row lg:overflow-hidden">
        <section className="flex min-w-0 flex-col gap-1.5 sm:gap-2 lg:min-h-0 lg:flex-1">
          <div className="grid grid-cols-2 items-center gap-1.5 text-xs sm:flex sm:flex-wrap">
            <input type="search" value={filter.q} maxLength={200} onChange={e => change({ q: e.target.value })} placeholder="事業者名" aria-label="事業者名で検索" className={input + ' sm:min-w-[10rem]'} />
            <input type="search" value={filter.work} maxLength={200} onChange={e => change({ work: e.target.value })} placeholder="契約の名称（例：清掃）" aria-label="契約の名称で検索" className={input + ' sm:min-w-[10rem]'} />
            <select value={filter.bureau} onChange={e => change({ bureau: e.target.value })} aria-label="局・区" className={control}>
              <option value="">全部の局・区</option>{bureaus.map(b => <option key={b}>{b}</option>)}</select>
            <select value={filter.sort} onChange={e => { const key = e.target.value as VendorSort; change({ sort: key, desc: key !== 'name' }); }} aria-label="並び順" className={control}>
              {Object.entries(VENDOR_SORTS).map(([k, label]) => <option key={k} value={k}>{label}{k === 'name' ? '（昇順）' : '（大きい順）'}</option>)}</select>
          </div>
          <div role="group" aria-label="契約の決め方で絞り込む" className="flex flex-wrap items-center gap-1">
            <span className="text-xs text-mirai-text-muted">決め方</span>
            {[null, ...kinds].map(k => { const active = filter.kind === (k?.key ?? '');
              return <Button key={k?.key ?? 'all'} variant="outline" size="xs" aria-pressed={active} onClick={() => change({ kind: k?.key ?? '' })}
                className={`h-7 rounded-full px-2 text-xs font-medium ${active ? 'border-primary bg-mirai-surface-teal text-primary-accent hover:bg-mirai-surface-teal' : 'border-mirai-border bg-card text-mirai-text-subtle'}`}>
                {k ? CONTRACT_KINDS[k.key] : 'すべて'}<span className="ml-1 tabular-nums text-mirai-text-muted">{(k ? k.count : kinds.reduce((s, x) => s + x.count, 0)).toLocaleString()}件</span></Button>; })}
            {narrowed && <Button variant="ghost" size="xs" className="text-primary-accent" onClick={() => setFilter({ ...VENDOR_FILTER_DEFAULT, year: filter.year })}><X className="size-3" />条件をクリア</Button>}
          </div>
          {data && filter.vendor && !selected && <p className="text-xs text-mirai-text-secondary">選んだ事業者は、この条件の一覧に含まれていません。
            <button type="button" className="ml-1 text-primary-accent underline" onClick={() => select(-1)}>選択を解除</button></p>}
          {data && <div role="status" aria-label="事業者の絞り込み結果" className="text-xs tabular-nums text-mirai-text-secondary">表示 {rows.length.toLocaleString()}事業者・契約{contracts.length.toLocaleString()}件・計{total.toLocaleString('ja-JP')}円</div>}
          <div ref={table} className="h-[55dvh] overflow-auto rounded-xl border border-mirai-border bg-card shadow-soft lg:h-auto lg:min-h-0 lg:flex-1">
            {data === undefined ? <p role="status" className="p-4 text-sm text-mirai-text-muted">読み込み中…</p>
              : data === null ? <div role="alert" className="p-4 text-sm">契約のデータを読み込めませんでした。<Button variant="outline" size="xs" className="ml-2" onClick={retry}>再試行する</Button></div>
                : !rows.length ? <p className="p-4 text-sm text-mirai-text-secondary">この条件に合う事業者はありません。</p>
                  : <VendorTable rows={rows.slice((page - 1) * VENDOR_PAGE_SIZE, page * VENDOR_PAGE_SIZE)} filter={filter} onSort={changeSort} onSelect={name => setFilter(f => ({ ...f, vendor: name, page }))} />}
          </div>
          {totalPages > 1 && <Pagination page={page} total={rows.length} onPage={n => change({ page: n })} />}
        </section>
        {selected && data ? <VendorDetail key={selected.name} vendor={selected} sources={data.sources} period={yearLabel(filter.year)} index={index} total={rows.length} onSelect={select} />
          : data && <aside aria-label="契約の決め方の内訳" className="hidden overflow-y-auto rounded-xl border border-mirai-border bg-card p-4 text-xs shadow-soft lg:block lg:w-[400px] lg:shrink-0">
            <h2 className="text-sm font-bold">契約の決め方ごとの内訳</h2>
            <p className="mt-1 text-mirai-text-muted">表の行を選ぶと、ここに事業者の契約の一覧が出ます（↑↓キーで前後に移れます）。</p>
            <ul className="mt-3 space-y-1">{kinds.map(k => <li key={k.key}><button type="button" aria-pressed={filter.kind === k.key} onClick={() => change({ kind: filter.kind === k.key ? '' : k.key })}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-mirai-surface-teal/60 ${filter.kind === k.key ? 'bg-mirai-surface-teal/60' : ''}`}>
              <span><span className="font-bold">{CONTRACT_KINDS[k.key]}</span><span className="ml-1 text-mirai-text-muted">{k.vendors.toLocaleString()}事業者・{k.count.toLocaleString()}件</span></span>
              <span className="shrink-0 font-bold tabular-nums">{cityYen(k.amount)}</span></button></li>)}</ul>
            <p className="mt-3 text-[11px] leading-relaxed text-mirai-text-muted">特定随意契約は、入札をせずに市が相手を決めた契約です。その相手にしかできない仕事なども含まれ、件数や金額が多いこと自体は、不適切さを示すものではありません。</p>
          </aside>}
      </div>
    </main>
  </div>;
}

function VendorTable({ rows, filter, onSort, onSelect }: { rows: CityVendor[]; filter: VendorFilter; onSort: (k: VendorSort) => void; onSelect: (name: string) => void }) {
  const columns: [string, VendorSort][] = [['事業者・主な局', 'name'], ['契約金額', 'amount'], ['件数', 'count'], ['競争入札', 'bidAmount'], ['特定随意契約', 'negotiatedAmount'], ['随意契約の割合', 'share'], ['局の数', 'bureaus']];
  const cell = 'whitespace-nowrap px-2 py-1.5 text-right tabular-nums';
  const amount = (yen: number, count: number) => count ? <>{cityYen(yen)}<span className="ml-1 text-mirai-text-muted">（{count}件）</span></> : '—';
  return <table aria-label="事業者一覧" className="w-full text-xs sm:min-w-[820px]">
    <thead className="sticky top-0 z-10 bg-mirai-surface text-mirai-text-muted"><tr>{columns.map(([label, key]) =>
      <th key={key} aria-sort={filter.sort === key ? (filter.desc ? 'descending' : 'ascending') : undefined} className={`whitespace-nowrap px-2 py-2 font-bold ${key === 'name' ? 'text-left' : 'text-right'} ${key !== 'name' && key !== 'amount' ? 'max-sm:hidden' : ''}`}>
        <button type="button" onClick={() => onSort(key)} className="hover:text-mirai-text">{label}{filter.sort === key && <span aria-hidden>{filter.desc ? ' ▼' : ' ▲'}</span>}</button></th>)}</tr></thead>
    <tbody className="divide-y divide-border">{rows.map(v => { const on = filter.vendor === v.name;
      return <tr key={v.name} aria-selected={on} onClick={() => onSelect(v.name)} className={`scroll-mt-9 cursor-pointer hover:bg-mirai-surface-teal/60 ${on ? 'bg-mirai-surface-teal/60' : ''}`}>
        <td className="max-w-[min(300px,calc(100vw-150px))] px-2 py-1.5"><button type="button" title={v.name} className="block w-full truncate text-left font-medium hover:text-primary-accent hover:underline">{v.name}</button>
          <div className="truncate text-[11px] text-mirai-text-muted">{v.bureaus[0].name}{v.bureaus.length > 1 && ` ほか${v.bureaus.length - 1}`}<span className="sm:hidden"> · {v.count}件 · 随意契約 {share(v)}</span></div></td>
        <td className={cell + ' font-bold'}>{cityYen(v.amount)}</td>
        <td className={cell + ' max-sm:hidden'}>{v.count}件</td>
        <td className={cell + ' max-sm:hidden'}>{amount(v.bidAmount, v.bidCount)}</td>
        <td className={cell + ' max-sm:hidden'}>{amount(v.negotiatedAmount, v.negotiatedCount)}</td>
        <td className={cell + ' max-sm:hidden'}>{share(v)}</td>
        <td className={cell + ' max-sm:hidden'}>{v.bureaus.length}</td>
      </tr>; })}</tbody>
  </table>;
}

function VendorDetail({ vendor: v, sources, period, index, total, onSelect }: {
  vendor: CityVendor; sources: string[]; period: string; index: number; total: number; onSelect: (index: number) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(50);
  const close = () => onSelect(-1);
  useDialogFocus(panel, close, useMediaQuery('(max-width: 1023px)', true));
  const tiles: [string, string][] = [[`契約金額（${period}）`, cityYen(v.amount)], ['契約の件数', `${v.count}件`],
    ['競争入札', v.bidCount ? `${cityYen(v.bidAmount)} · ${v.bidCount}件` : '—'], ['特定随意契約', v.negotiatedCount ? `${cityYen(v.negotiatedAmount)} · ${v.negotiatedCount}件` : '—']];
  return <aside ref={panel} tabIndex={-1} aria-label={`${v.name} の詳細`}
    className="fixed inset-0 z-50 overflow-y-auto bg-card p-4 text-xs lg:static lg:z-auto lg:min-h-0 lg:w-[400px] lg:shrink-0 lg:rounded-xl lg:border lg:border-mirai-border lg:shadow-soft min-[1700px]:w-[460px]">
    <div className="sticky -top-4 z-10 -mx-1 mb-2 flex items-center gap-1 border-b border-border bg-card px-1 py-2">
      <Button variant="outline" size="xs" onClick={() => onSelect(index - 1)} disabled={index <= 0} aria-label="前の事業者" className="border-mirai-border"><ChevronUp className="size-3.5" />前</Button>
      <Button variant="outline" size="xs" onClick={() => onSelect(index + 1)} disabled={index >= total - 1} aria-label="次の事業者" className="border-mirai-border"><ChevronDown className="size-3.5" />次</Button>
      <span className="ml-1 tabular-nums text-mirai-text-muted">{index + 1} / {total}</span>
      <span className="ml-auto hidden text-[10px] text-mirai-text-muted lg:inline">↑↓キーでも移れます</span>
      <Button variant="ghost" size="icon-sm" aria-label="選択を解除" onClick={close} className="ml-auto lg:ml-2"><X /></Button>
    </div>
    <h2 className="mt-1 text-sm font-bold">{v.name}</h2>
    <p className="mt-1 text-[11px] text-mirai-text-muted">市の一覧の表記どおりに集計しています。表記が違う同じ会社や、同じ名前の別の会社を見分けていません。</p>
    <dl className="mt-3 grid grid-cols-2 gap-2">{tiles.map(([k, value]) => <div key={k} className="rounded-xl bg-mirai-surface px-3 py-2"><dt className="text-[11px] text-mirai-text-muted">{k}</dt><dd className="text-sm font-bold tabular-nums">{value}</dd></div>)}</dl>
    <h3 className="mb-1 mt-4 font-bold text-mirai-text-secondary">契約した局・区</h3>
    <ul className="m-0 list-none space-y-0.5 p-0">{v.bureaus.map(b => <li key={b.name} className="flex justify-between gap-2"><span className="text-mirai-text-subtle">{b.name}<span className="ml-1 text-mirai-text-muted">{b.count}件</span></span><span className="tabular-nums">{cityYen(b.amount)}</span></li>)}</ul>
    <h3 className="mb-1 mt-4 font-bold text-mirai-text-secondary">契約の一覧（金額の大きい順）</h3>
    <ul className="m-0 list-none space-y-1 p-0">{v.contracts.slice(0, limit).map((c, i) => <li key={i} className="rounded-lg bg-mirai-surface px-2 py-1.5">
      <div className="flex items-start justify-between gap-2"><span className="min-w-0 break-words">{c.name}</span><span className="shrink-0 font-bold tabular-nums" title={`${c.amount.toLocaleString('ja-JP')}円`}>{cityYen(c.amount)}</span></div>
      <div className="mt-0.5 text-[11px] leading-relaxed text-mirai-text-muted">{c.year}年度 · {c.method} · {c.dept}<br />契約日 {c.signed} · 期間 {c.term} · <a href={`${sources[c.source]}#page=${c.page}`} target="_blank" rel="noopener noreferrer" className="text-primary-accent underline underline-offset-2">市の一覧 {c.page}ページ ↗</a></div>
    </li>)}</ul>
    {v.contracts.length > limit && <Button variant="outline" size="xs" className="mt-2 w-full" onClick={() => setLimit(n => n + 100)}>続きを見る（残り{v.contracts.length - limit}件）</Button>}
  </aside>;
}

function Pagination({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const size = VENDOR_PAGE_SIZE, pages = Math.ceil(total / size);
  return <nav aria-label="ページ" className="flex flex-wrap items-center justify-between gap-2 text-xs">
    <span className="tabular-nums text-mirai-text-muted">{((page - 1) * size + 1).toLocaleString()}〜{Math.min(page * size, total).toLocaleString()} / {total.toLocaleString()}事業者</span>
    <span className="flex flex-wrap items-center gap-1">
      <Button variant="outline" size="xs" disabled={page <= 1} onClick={() => onPage(1)}>最初</Button>
      <Button variant="outline" size="xs" disabled={page <= 1} onClick={() => onPage(page - 1)}>前の{size}件</Button>
      <span className="px-1 tabular-nums text-mirai-text-muted">{page} / {pages}</span>
      <Button variant="outline" size="xs" disabled={page >= pages} onClick={() => onPage(page + 1)}>次の{size}件</Button>
      <Button variant="outline" size="xs" disabled={page >= pages} onClick={() => onPage(pages)}>最後</Button>
    </span>
  </nav>;
}

function VendorsHelp() {
  return <HeaderHelp id="vendors-help" label="事業者一覧の説明">
    <h2 className="mb-2 text-[13px] font-bold">この一覧で分かること</h2>
    <p className="text-mirai-text-subtle">市が公表している物品・役務の契約結果（入札結果一覧と特定随意契約一覧）を、契約の相手ごとにまとめたものです。</p>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">契約の決め方</h2>
    <dl className="space-y-1.5 text-mirai-text-subtle">
      <div><dt className="inline font-bold text-mirai-text">競争入札：</dt><dd className="inline">複数の事業者に金額などを競わせて相手を決める契約です。</dd></div>
      <div><dt className="inline font-bold text-mirai-text">特定随意契約：</dt><dd className="inline">入札をせずに市が相手を決める契約です。割合が高いこと自体は、不適切さを示すものではありません。</dd></div>
    </dl>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">データについて</h2>
    <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
      <li>工事の契約と、交通局・水道局・病院局の契約は含みません。</li>
      <li>随意契約は、公表の対象になる金額が2026年度から変わりました（2025年度までは100万円超、物を借りる契約は80万円超。2026年度は200万円超、同150万円超）。2026年度の件数や金額は、それより前の年度と単純には比べられません。</li>
      <li>2026年度は、年度の途中までです。</li>
      <li>2024年度には、20年分の契約1件（190.03億円、札幌総合情報センター株式会社のソフトウェアの利用許諾）が入っています。</li>
      <li>契約の相手が個人とみられる3件は、名前を伏せています。</li>
      <li>金額は契約期間全体の額（単価契約は支出予定の総額）です。複数年分を含むため、その年度の支出額や予算額とは一致しません。</li>
      <li>応札した会社の数、落札率、補助金、再委託先は、この一覧に載っていないため出していません。</li>
      <li>契約とサンキー図の事業には共通の番号がないため、結び付けていません。</li>
      <li>局・区は、一覧の担当課の表記から分けたものです。</li>
    </ul>
  </HeaderHelp>;
}
