'use client';

/**
 * 基金。2026-12-26 札幌市版に改造: 市の25基金の、2つの年度の決算の残高を並べる。
 * 支出・国庫返納・終了予定・点検結果は国の基金シートの項目で、市の資料に無いため外した。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { AppHeader } from '@/components/navigation/AppHeader';
import { Button } from '@/components/ui/button';
import { HeaderHelp } from '@/client/components/HeaderHelp';
import { DataNote } from '@/client/components/city/DataNote';
import { useCityData } from '@/client/hooks/useCityData';
import { useDialogFocus } from '@/client/hooks/useDialogFocus';
import { useMediaQuery } from '@/client/hooks/useMediaQuery';
import { changeRate, cityDelta, cityYen, percentText } from '@/app/lib/city-format';
import { FUND_SOURCES } from '@/app/lib/city-sources';
import { FUND_CHANGES, FUND_SORTS, FUND_YEARS, FUNDS_PATH, fundChange, fundTotals, listFunds, type FundChange, type FundSort } from '@/app/lib/city-funds';
import type { CityFund, CityFundsFile } from '@/types/city-pages';

const NONE: CityFund[] = [];
const exact = (n: number) => `${n.toLocaleString('ja-JP')}円`;

export default function FundsView() {
  const { data, retry } = useCityData<CityFundsFile>(FUNDS_PATH);
  const [q, setQ] = useState('');
  const [change, setChange] = useState<FundChange | ''>('');
  const [sort, setSort] = useState<{ key: FundSort; desc: boolean }>({ key: 'current', desc: true });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQ(p.get('q') ?? '');
    const c = p.get('change'), s = p.get('sort');
    if (c && Object.hasOwn(FUND_CHANGES, c)) setChange(c as FundChange);
    if (s && Object.hasOwn(FUND_SORTS, s)) setSort({ key: s as FundSort, desc: p.get('dir') !== 'asc' });
    setSelectedId(Number(p.get('fund')) || null);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (change) p.set('change', change);
    if (sort.key !== 'current') p.set('sort', sort.key);
    if (!sort.desc) { p.set('sort', sort.key); p.set('dir', 'asc'); }
    if (selectedId) p.set('fund', String(selectedId));
    const s = p.toString();
    window.history.replaceState(null, '', s ? '?' + s : window.location.pathname);
  }, [ready, q, change, sort, selectedId]);

  const all = data?.items ?? NONE;
  const rows = useMemo(() => listFunds(all, { q, change, sort: sort.key, desc: sort.desc }), [all, q, change, sort]);
  const matching = useMemo(() => listFunds(all, { q, change: '', sort: 'current', desc: true }), [all, q]);
  const totals = fundTotals(all), shown = fundTotals(rows);
  const index = rows.findIndex(f => f.id === selectedId), selected = rows[index];
  const sortBy = (key: FundSort) => setSort(s => ({ key, desc: s.key === key ? !s.desc : key !== 'name' }));

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input,select,textarea,[role=dialog]') || e.defaultPrevented) return;
      if (e.key === 'Escape') { setSelectedId(null); return; }
      const next = e.key === 'ArrowDown' ? rows[index + 1] : e.key === 'ArrowUp' ? rows[index - 1] : undefined;
      if (next) { e.preventDefault(); setSelectedId(next.id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, index, rows]);
  useEffect(() => { if (selectedId) document.querySelector(`tr[data-fund="${selectedId}"]`)?.scrollIntoView({ block: 'nearest' }); }, [selectedId]);

  const columns: [string, FundSort | null][] = [['基金', 'name'], ['2025年度の残高', 'current'], ['推移', null], ['2024年度の残高', 'previous'], ['増減額', 'delta'], ['増減率', 'rate']];
  const cell = 'whitespace-nowrap px-2 py-1.5 text-right tabular-nums';
  return <div className="flex h-dvh flex-col bg-background text-mirai-text">
    <AppHeader current="/funds"><FundsHelp /></AppHeader>
    <div className="shrink-0 border-b border-mirai-border bg-card px-3 py-3 sm:px-4">
      <h1 className="text-base font-bold sm:text-lg">市の基金の残高</h1>
      {data && <p className="mt-1 text-xs text-mirai-text-muted sm:text-sm">
        <span className="mr-3 inline-block">{all.length}基金</span>
        <span className="mr-3 inline-block"><strong className="text-mirai-text">2025年度の残高</strong> 計{cityYen(totals.current)}</span>
        <span className="inline-block">前年度から {cityDelta(totals.current - totals.previous)}</span>
      </p>}
      <DataNote period="2024・2025年度の決算" sources={FUND_SOURCES} />
    </div>
    <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4 lg:flex-row lg:overflow-hidden">
      <section className="flex min-w-0 flex-col gap-2 lg:min-h-0 lg:flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="基金名で検索" aria-label="基金を検索"
            className="min-w-[10rem] flex-1 rounded-md border border-mirai-border bg-card px-3 py-1.5 text-sm outline-none placeholder:text-mirai-text-placeholder focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/40" />
          <select value={sort.key} onChange={e => { const key = e.target.value as FundSort; setSort({ key, desc: key !== 'name' }); }} aria-label="並び順" className="rounded-md border border-mirai-border bg-card px-2 py-1.5 text-sm max-sm:text-xs">
            {Object.entries(FUND_SORTS).map(([k, label]) => <option key={k} value={k}>{label}{k === 'name' ? '（昇順）' : '（大きい順）'}</option>)}</select>
          {data && <span role="status" className="tabular-nums text-mirai-text-muted">表示 {rows.length}基金・残高 計{cityYen(shown.current)}</span>}
        </div>
        <div role="group" aria-label="増減で絞り込む" className="flex flex-wrap items-center gap-1">
          <span className="text-xs text-mirai-text-muted">前年度から</span>
          {(['', ...Object.keys(FUND_CHANGES)] as (FundChange | '')[]).map(k => <Button key={k || 'all'} variant="outline" size="xs" aria-pressed={change === k} onClick={() => setChange(k)}
            className={`h-7 rounded-full px-2 text-xs font-medium ${change === k ? 'border-primary bg-mirai-surface-teal text-primary-accent hover:bg-mirai-surface-teal' : 'border-mirai-border bg-card text-mirai-text-subtle'}`}>
            {k ? FUND_CHANGES[k] : 'すべて'}<span className="ml-1 tabular-nums text-mirai-text-muted">{k ? matching.filter(f => fundChange(f) === k).length : matching.length}</span></Button>)}
        </div>
        <div className="h-[55dvh] shrink-0 overflow-auto rounded-xl border border-mirai-border bg-card shadow-soft lg:h-auto lg:min-h-0 lg:flex-1">
          {data === undefined ? <p role="status" className="p-4 text-sm text-mirai-text-muted">読み込み中…</p>
            : data === null ? <div role="alert" className="p-4 text-sm">基金のデータを読み込めませんでした。<Button variant="outline" size="xs" className="ml-2" onClick={retry}>再試行する</Button></div>
              : !rows.length ? <p className="p-4 text-sm text-mirai-text-muted">条件に合う基金はありません。</p>
                : <table aria-label="基金一覧" className="w-full min-w-[640px] text-xs">
                  <thead className="sticky top-0 z-10 bg-mirai-surface text-mirai-text-muted"><tr>{columns.map(([label, key]) =>
                    <th key={label} aria-sort={key && sort.key === key ? (sort.desc ? 'descending' : 'ascending') : undefined} className={`whitespace-nowrap px-2 py-2 font-bold ${key && key !== 'name' ? 'text-right' : 'text-left'}`}>
                      {key ? <button type="button" onClick={() => sortBy(key)} className="hover:text-mirai-text">{label}{sort.key === key && <span aria-hidden>{sort.desc ? ' ▼' : ' ▲'}</span>}</button> : label}</th>)}</tr></thead>
                  <tbody className="divide-y divide-border">{rows.map(f => <tr key={f.id} data-fund={f.id} aria-selected={selectedId === f.id} onClick={() => setSelectedId(f.id)}
                    className={`scroll-mt-9 cursor-pointer hover:bg-mirai-surface-teal/60 ${selectedId === f.id ? 'bg-mirai-surface-teal/60' : ''}`}>
                    <td className="max-w-[min(280px,calc(100vw-136px))] px-2 py-2"><button type="button" className="block w-full truncate text-left font-medium hover:text-primary-accent hover:underline" title={f.name}>{f.name}</button></td>
                    <td className={cell + ' font-bold'}>{cityYen(f.current)}</td>
                    <td className="px-2 py-1.5"><Sparkline fund={f} /></td>
                    <td className={cell}>{cityYen(f.previous)}</td>
                    <td className={cell}>{cityDelta(f.current - f.previous)}</td>
                    <td className={cell}>{percentText(changeRate(f.previous, f.current))}</td>
                  </tr>)}</tbody>
                </table>}
        </div>
      </section>
      {selected ? <FundDetail key={selected.id} fund={selected} index={index} total={rows.length} onClose={() => setSelectedId(null)}
        onPrev={rows[index - 1] && (() => setSelectedId(rows[index - 1].id))} onNext={rows[index + 1] && (() => setSelectedId(rows[index + 1].id))} />
        : data && <FundsOverview rows={matching} change={change} onChange={setChange} filtered={!!q} />}
    </main>
  </div>;
}

/** 行の「推移」列。2つの年度の残高の棒 */
function Sparkline({ fund: f }: { fund: CityFund }) {
  const max = Math.max(f.previous, f.current, 1);
  const label = `2024年度 ${cityYen(f.previous)}、2025年度 ${cityYen(f.current)}`;
  return <div role="img" aria-label={`推移：${label}`} title={label} className="flex h-5 w-8 items-end gap-0.5">
    {[f.previous, f.current].map((v, i) => <span key={i} className={`flex-1 rounded-t-sm ${i ? 'bg-primary' : 'bg-primary/35'}`} style={{ height: v ? `${Math.max(8, v / max * 100)}%` : 1 }} />)}</div>;
}

function YearBars({ values }: { values: [number, number] }) {
  const max = Math.max(...values, 1);
  return <ul className="m-0 mt-2 list-none space-y-1.5 p-0">{FUND_YEARS.map((y, i) => <li key={y} className="grid grid-cols-[4rem_1fr_5rem] items-center gap-2">
    <span className="tabular-nums text-mirai-text-muted">{y}年度</span>
    <span className="flex h-2.5"><span className={`h-full rounded-sm ${i ? 'bg-primary' : 'bg-primary/35'}`} style={{ width: `${values[i] ? Math.max(1, values[i] / max * 100) : 0}%` }} /></span>
    <span className="text-right font-bold tabular-nums">{cityYen(values[i])}</span></li>)}</ul>;
}

const DEBT_NOTE = '減債基金は、市の借金（市債）を返すために積み立てているお金です。';

function FundDetail({ fund: f, index, total, onClose, onPrev, onNext }: { fund: CityFund; index: number; total: number; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, onClose, useMediaQuery('(max-width: 1023px)', true));
  const rows: [string, string][] = [['2025年度の残高', exact(f.current)], ['2024年度の残高', exact(f.previous)],
    ['増減額', `${f.current > f.previous ? '+' : f.current < f.previous ? '−' : ''}${exact(Math.abs(f.current - f.previous))}`], ['増減率', percentText(changeRate(f.previous, f.current))]];
  return <aside ref={panel} tabIndex={-1} aria-label={`${f.name} の詳細`}
    className="fixed inset-0 z-50 overflow-y-auto bg-card p-4 text-xs lg:static lg:z-auto lg:min-h-0 lg:w-[380px] lg:shrink-0 lg:rounded-xl lg:border lg:border-mirai-border lg:shadow-soft">
    <div className="mb-2 flex items-center gap-1 border-b border-border pb-2">
      <Button variant="outline" size="xs" onClick={onPrev} disabled={!onPrev} aria-label="前の基金" className="border-mirai-border"><ChevronUp className="size-3.5" />前</Button>
      <Button variant="outline" size="xs" onClick={onNext} disabled={!onNext} aria-label="次の基金" className="border-mirai-border"><ChevronDown className="size-3.5" />次</Button>
      <span className="ml-1 tabular-nums text-mirai-text-muted">{index + 1} / {total}</span>
      <span className="ml-auto hidden text-[10px] text-mirai-text-muted lg:inline">↑↓キーでも移れます</span>
      <Button variant="ghost" size="icon-sm" aria-label="選択を解除" onClick={onClose} className="ml-auto lg:ml-2"><X /></Button>
    </div>
    <h2 className="text-sm font-bold">{f.name}</h2>
    <dl className="mt-3 grid grid-cols-2 gap-2">{rows.map(([k, v]) => <div key={k} className="rounded-xl bg-mirai-surface px-3 py-2"><dt className="text-[11px] text-mirai-text-muted">{k}</dt><dd className="break-all text-sm font-bold tabular-nums">{v}</dd></div>)}</dl>
    <h3 className="mt-4 font-bold text-mirai-text-secondary">残高の推移</h3>
    <YearBars values={[f.previous, f.current]} />
    {f.name === '減債基金' && <p className="mt-3 leading-relaxed">{DEBT_NOTE}</p>}
    {f.previous === 0 && <p className="mt-3 leading-relaxed text-mirai-text-muted">2024年度の残高が0円のため、増減率は計算できません。</p>}
    {f.name.includes('（個人名）') && <p className="mt-3 leading-relaxed text-mirai-text-muted">基金の名前に入っている個人名は、このサイトで伏せています。</p>}
    <p className="mt-3 leading-relaxed text-mirai-text-muted">積み立てた額と取り崩した額の内訳、使いみちの明細は、この資料からは取り込んでいません。</p>
  </aside>;
}

function FundsOverview({ rows, change, onChange, filtered }: { rows: CityFund[]; change: FundChange | ''; onChange: (c: FundChange | '') => void; filtered: boolean }) {
  const totals = fundTotals(rows), debt = rows.filter(f => f.name === '減債基金'), others = fundTotals(rows.filter(f => f.name !== '減債基金'));
  return <aside aria-label="全体の推移" className="hidden min-h-0 w-[380px] shrink-0 overflow-y-auto rounded-xl border border-mirai-border bg-card p-4 text-xs shadow-soft lg:block">
    <h2 className="text-sm font-bold">残高の推移{filtered && <span className="ml-1 text-xs font-normal text-mirai-text-muted">（絞り込み中）</span>}</h2>
    <YearBars values={[totals.previous, totals.current]} />
    {debt.length > 0 && rows.length > 1 && <><h3 className="mt-4 font-bold text-mirai-text-secondary">減債基金を除いた残高</h3><YearBars values={[others.previous, others.current]} />
      <p className="mt-2 leading-relaxed text-mirai-text-muted">{DEBT_NOTE}残高が大きいため、分けて示しています。</p></>}
    <h2 className="mt-4 border-t border-border pt-4 text-sm font-bold">前年度からの増減</h2>
    <p className="mt-1 text-mirai-text-muted">表の行を選ぶと、ここに基金の詳細が出ます。</p>
    <ul className="m-0 mt-2 list-none space-y-1 p-0">{(Object.keys(FUND_CHANGES) as FundChange[]).map(k => { const own = rows.filter(f => fundChange(f) === k), t = fundTotals(own);
      return <li key={k}><button type="button" aria-pressed={change === k} onClick={() => onChange(change === k ? '' : k)} className={`flex w-full justify-between gap-2 rounded-lg px-2.5 py-2 text-left ${change === k ? 'bg-mirai-surface-teal' : 'hover:bg-mirai-surface'}`}>
        <span className="font-bold">{FUND_CHANGES[k]}<span className="ml-1 font-normal text-mirai-text-muted">{own.length}基金</span></span><span className="font-bold tabular-nums">{cityDelta(t.current - t.previous)}</span></button></li>; })}</ul>
    <p className="mt-3 text-[11px] leading-relaxed text-mirai-text-muted">使いみちが決まっている基金が多く、合計額を自由に使えるわけではありません。</p>
  </aside>;
}

function FundsHelp() {
  return <HeaderHelp id="funds-help" label="基金一覧の説明">
    <h2 className="mb-2 text-[13px] font-bold">基金とは</h2>
    <p className="text-mirai-text-subtle">特定の目的のために市が積み立てているお金です。使いみちが決まっているものが多く、合計額を自由に使えるわけではありません。残高が多いこと、減っていること自体は、問題を示すものではありません。</p>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">データについて</h2>
    <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
      <li>市の「令和7年度歳入歳出決算事項別明細書」の、基金の現在高の表から読み取りました。</li>
      <li>残高は、年度が終わったあとの整理期間（出納整理期間）の増減と、決算で余ったお金の積み立てを反映した数字です。</li>
      <li>積み立てと取り崩しの内訳、事業ごとの使いみち、終了の予定は、この表に無いため出していません。</li>
      <li>基金の名前に入っている個人名（1件）は、伏せています。</li>
    </ul>
  </HeaderHelp>;
}
