'use client';

/**
 * 出資団体への支払い（2026-12-26 札幌市版で追加。画面の形は基金の一覧と同じ）。
 * 市が評価シートを公表している30団体について、2つの年度の決算の支払いを並べる。予算の事業とは結び付けない。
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
import { cityDelta, cityYen } from '@/app/lib/city-format';
import { AFFILIATE_SOURCES } from '@/app/lib/city-sources';
import {
  AFFILIATES_PATH, AFFILIATE_SORTS, AFFILIATE_YEARS, KIND_FILTERS, KIND_KEYS, PAYMENT_KINDS, affiliateTotals, listAffiliates, matchesKind, paymentTotal,
  type AffiliateSort, type KindFilter, type PaymentKind,
} from '@/app/lib/city-affiliates';
import type { AffiliatePayment, CityAffiliate, CityAffiliatesFile } from '@/types/city-pages';

const NONE: CityAffiliate[] = [];
const KIND_COLORS: Record<PaymentKind, string> = { consign: 'bg-primary-accent', managed: 'bg-[#8ad3c6]', grant: 'bg-[#e0a030]' };
type Kinds = Pick<AffiliatePayment, PaymentKind>;
const sum = (k: Kinds) => k.consign + k.managed + k.grant;
const yen = (n: number) => n === 0 ? '0円' : cityYen(n);

export default function AffiliatesView() {
  const { data, retry } = useCityData<CityAffiliatesFile>(AFFILIATES_PATH);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<KindFilter | ''>('');
  const [sort, setSort] = useState<{ key: AffiliateSort; desc: boolean }>({ key: 'current', desc: true });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQ(p.get('q') ?? '');
    const k = p.get('kind'), s = p.get('sort');
    if (k && Object.hasOwn(KIND_FILTERS, k)) setKind(k as KindFilter);
    if (s && Object.hasOwn(AFFILIATE_SORTS, s)) setSort({ key: s as AffiliateSort, desc: p.get('dir') !== 'asc' });
    setSelectedId(Number(p.get('id')) || null);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (kind) p.set('kind', kind);
    if (sort.key !== 'current' || !sort.desc) p.set('sort', sort.key);
    if (!sort.desc) p.set('dir', 'asc');
    if (selectedId) p.set('id', String(selectedId));
    const s = p.toString();
    window.history.replaceState(null, '', s ? '?' + s : window.location.pathname);
  }, [ready, q, kind, sort, selectedId]);

  const all = data?.items ?? NONE;
  const rows = useMemo(() => listAffiliates(all, { q, kind, sort: sort.key, desc: sort.desc }), [all, q, kind, sort]);
  const matching = useMemo(() => listAffiliates(all, { q, kind: '', sort: 'current', desc: true }), [all, q]);
  const totals = affiliateTotals(all), shown = affiliateTotals(rows);
  const max = Math.max(1, ...all.map(a => paymentTotal(a.current)));
  const index = rows.findIndex(a => a.id === selectedId), selected = rows[index];
  const sortBy = (key: AffiliateSort) => setSort(s => ({ key, desc: s.key === key ? !s.desc : key !== 'name' }));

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
  useEffect(() => { if (selectedId) document.querySelector(`tr[data-affiliate="${selectedId}"]`)?.scrollIntoView({ block: 'nearest' }); }, [selectedId]);

  const columns: [string, AffiliateSort | null][] = [['団体', 'name'], ['2024年度の支払い', 'current'], ['内訳', null], ['2023年度の支払い', 'previous'], ['増減額', 'delta'], ['市の出資割合', 'share']];
  const cell = 'whitespace-nowrap px-2 py-1.5 text-right tabular-nums';
  return <div className="flex h-dvh flex-col bg-background text-mirai-text">
    <AppHeader current="/affiliates"><AffiliatesHelp /></AppHeader>
    <div className="shrink-0 border-b border-mirai-border bg-card px-3 py-3 sm:px-4">
      <h1 className="text-base font-bold sm:text-lg">市の出資団体への支払い</h1>
      {data && <p className="mt-1 text-xs text-mirai-text-muted sm:text-sm">
        <span className="mr-3 inline-block">{all.length}団体</span>
        <span className="mr-3 inline-block"><strong className="text-mirai-text">2024年度の支払い</strong> 計{cityYen(sum(totals.current))}</span>
        <span className="inline-block">前年度から {cityDelta(sum(totals.current) - sum(totals.previous))}</span>
      </p>}
      <DataNote period="2023・2024年度の決算" sources={AFFILIATE_SOURCES} />
    </div>
    <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4 lg:flex-row lg:overflow-hidden">
      <section className="flex min-w-0 flex-col gap-2 lg:min-h-0 lg:flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="団体名・担当局で検索" aria-label="団体を検索"
            className="min-w-[10rem] flex-1 rounded-md border border-mirai-border bg-card px-3 py-1.5 text-sm outline-none placeholder:text-mirai-text-placeholder focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/40" />
          <select value={sort.key} onChange={e => { const key = e.target.value as AffiliateSort; setSort({ key, desc: key !== 'name' }); }} aria-label="並び順" className="rounded-md border border-mirai-border bg-card px-2 py-1.5 text-sm max-sm:text-xs">
            {Object.entries(AFFILIATE_SORTS).map(([k, label]) => <option key={k} value={k}>{label}{k === 'name' ? '（昇順）' : '（大きい順）'}</option>)}</select>
          {data && <span role="status" className="tabular-nums text-mirai-text-muted">表示 {rows.length}団体・2024年度 計{yen(sum(shown.current))}</span>}
        </div>
        <div role="group" aria-label="支払いの種類で絞り込む" className="flex flex-wrap items-center gap-1">
          <span className="text-xs text-mirai-text-muted">支払いの種類</span>
          {(['', ...Object.keys(KIND_FILTERS)] as (KindFilter | '')[]).map(k => <Button key={k || 'all'} variant="outline" size="xs" aria-pressed={kind === k} onClick={() => setKind(k)}
            className={`h-7 rounded-full px-2 text-xs font-medium ${kind === k ? 'border-primary bg-mirai-surface-teal text-primary-accent hover:bg-mirai-surface-teal' : 'border-mirai-border bg-card text-mirai-text-subtle'}`}>
            {k ? KIND_FILTERS[k] : 'すべて'}<span className="ml-1 tabular-nums text-mirai-text-muted">{k ? matching.filter(a => matchesKind(a, k)).length : matching.length}</span></Button>)}
        </div>
        <Legend />
        <div className="h-[55dvh] shrink-0 overflow-auto rounded-xl border border-mirai-border bg-card shadow-soft lg:h-auto lg:min-h-0 lg:flex-1">
          {data === undefined ? <p role="status" className="p-4 text-sm text-mirai-text-muted">読み込み中…</p>
            : data === null ? <div role="alert" className="p-4 text-sm">出資団体のデータを読み込めませんでした。<Button variant="outline" size="xs" className="ml-2" onClick={retry}>再試行する</Button></div>
              : !rows.length ? <p className="p-4 text-sm text-mirai-text-muted">条件に合う団体はありません。</p>
                : <table aria-label="出資団体一覧" className="w-full min-w-[720px] text-xs">
                  <thead className="sticky top-0 z-10 bg-mirai-surface text-mirai-text-muted"><tr>{columns.map(([label, key]) =>
                    <th key={label} aria-sort={key && sort.key === key ? (sort.desc ? 'descending' : 'ascending') : undefined} className={`whitespace-nowrap px-2 py-2 font-bold ${key && key !== 'name' ? 'text-right' : 'text-left'}`}>
                      {key ? <button type="button" onClick={() => sortBy(key)} className="hover:text-mirai-text">{label}{sort.key === key && <span aria-hidden>{sort.desc ? ' ▼' : ' ▲'}</span>}</button> : label}</th>)}</tr></thead>
                  <tbody className="divide-y divide-border">{rows.map(a => <tr key={a.id} data-affiliate={a.id} aria-selected={selectedId === a.id} onClick={() => setSelectedId(a.id)}
                    className={`scroll-mt-9 cursor-pointer hover:bg-mirai-surface-teal/60 ${selectedId === a.id ? 'bg-mirai-surface-teal/60' : ''}`}>
                    <td className="max-w-[min(260px,calc(100vw-136px))] px-2 py-2"><button type="button" className="block w-full truncate text-left font-medium hover:text-primary-accent hover:underline" title={a.name}>{a.name}</button>
                      <span className="block truncate text-[10px] text-mirai-text-muted">{a.form}・{a.bureau}</span></td>
                    <td className={cell + ' font-bold'}>{yen(paymentTotal(a.current))}</td>
                    <td className="w-40 px-2 py-1.5"><KindBar payment={a.current} max={max} /></td>
                    <td className={cell}>{yen(paymentTotal(a.previous))}</td>
                    <td className={cell}>{cityDelta(paymentTotal(a.current) - paymentTotal(a.previous))}</td>
                    <td className={cell}>{a.share.toFixed(1)}%</td>
                  </tr>)}</tbody>
                </table>}
        </div>
      </section>
      {selected ? <AffiliateDetail key={selected.id} item={selected} index={index} total={rows.length} onClose={() => setSelectedId(null)}
        onPrev={rows[index - 1] && (() => setSelectedId(rows[index - 1].id))} onNext={rows[index + 1] && (() => setSelectedId(rows[index + 1].id))} />
        : data && <Overview rows={rows} filtered={!!q || !!kind} />}
    </main>
  </div>;
}

function Legend() {
  return <ul aria-label="内訳の色" className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[11px] text-mirai-text-secondary">
    {KIND_KEYS.map(k => <li key={k} className="flex items-center gap-1"><span aria-hidden="true" className={`size-2.5 rounded-sm ${KIND_COLORS[k]}`} />{PAYMENT_KINDS[k]}</li>)}</ul>;
}

/** 支払いの種類ごとに色を分けた棒。長さは max に対する割合 */
function KindBar({ payment, max }: { payment: Kinds; max: number }) {
  const label = KIND_KEYS.map(k => `${PAYMENT_KINDS[k]} ${yen(payment[k])}`).join('、');
  return <span role="img" aria-label={label} title={label} className="flex h-2.5 w-full gap-px">
    {KIND_KEYS.filter(k => payment[k] > 0).map(k => <span key={k} className={`h-full min-w-[2px] rounded-sm ${KIND_COLORS[k]}`} style={{ width: `${payment[k] / max * 100}%` }} />)}</span>;
}

/** 2つの年度の棒と、種類ごとの額の表 */
function Comparison({ previous, current }: { previous: Kinds; current: Kinds }) {
  const max = Math.max(sum(previous), sum(current), 1);
  return <>
    <ul className="m-0 mt-2 list-none space-y-1.5 p-0">{[previous, current].map((p, i) => <li key={i} className="grid grid-cols-[4rem_1fr_5rem] items-center gap-2">
      <span className="tabular-nums text-mirai-text-muted">{AFFILIATE_YEARS[i]}年度</span><KindBar payment={p} max={max} /><span className="text-right font-bold tabular-nums">{yen(sum(p))}</span></li>)}</ul>
    <table className="mt-3 w-full text-right tabular-nums"><thead><tr className="border-b border-border text-[11px] text-mirai-text-muted"><th scope="col" className="py-1 text-left">種類</th>{AFFILIATE_YEARS.map(y => <th key={y} scope="col">{y}年度</th>)}</tr></thead>
      <tbody>{KIND_KEYS.map(k => <tr key={k} className="border-b border-border"><th scope="row" className="py-1.5 text-left font-normal"><span aria-hidden="true" className={`mr-1.5 inline-block size-2.5 rounded-sm ${KIND_COLORS[k]}`} />{PAYMENT_KINDS[k]}</th><td>{yen(previous[k])}</td><td className="font-bold">{yen(current[k])}</td></tr>)}</tbody></table>
  </>;
}

function AffiliateDetail({ item: a, index, total, onClose, onPrev, onNext }: { item: CityAffiliate; index: number; total: number; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useDialogFocus(panel, onClose, useMediaQuery('(max-width: 1023px)', true));
  const parts: [string, 'negotiated' | 'unopened' | 'subcontracted'][] = [['業務委託料のうち随意契約', 'negotiated'], ['指定管理費のうち非公募', 'unopened'], ['参考：団体が再委託した額', 'subcontracted']];
  return <aside ref={panel} tabIndex={-1} aria-label={`${a.name} の詳細`}
    className="fixed inset-0 z-50 overflow-y-auto bg-card p-4 text-xs lg:static lg:z-auto lg:min-h-0 lg:w-[380px] lg:shrink-0 lg:rounded-xl lg:border lg:border-mirai-border lg:shadow-soft">
    <div className="mb-2 flex items-center gap-1 border-b border-border pb-2">
      <Button variant="outline" size="xs" onClick={onPrev} disabled={!onPrev} aria-label="前の団体" className="border-mirai-border"><ChevronUp className="size-3.5" />前</Button>
      <Button variant="outline" size="xs" onClick={onNext} disabled={!onNext} aria-label="次の団体" className="border-mirai-border"><ChevronDown className="size-3.5" />次</Button>
      <span className="ml-1 tabular-nums text-mirai-text-muted">{index + 1} / {total}</span>
      <span className="ml-auto hidden text-[10px] text-mirai-text-muted lg:inline">↑↓キーでも移れます</span>
      <Button variant="ghost" size="icon-sm" aria-label="選択を解除" onClick={onClose} className="ml-auto lg:ml-2"><X /></Button>
    </div>
    <h2 className="text-sm font-bold">{a.name}</h2>
    <p className="mt-1 leading-relaxed text-mirai-text-muted">{a.form}・市の出資割合 {a.share.toFixed(1)}%<br />担当：{a.bureau} {a.dept}</p>
    <h3 className="mt-4 font-bold text-mirai-text-secondary">市からの支払い（決算）</h3>
    <Comparison previous={a.previous} current={a.current} />
    <p className="mt-2 text-right font-bold">前年度から {cityDelta(paymentTotal(a.current) - paymentTotal(a.previous))}</p>
    <h3 className="mt-4 font-bold text-mirai-text-secondary">契約の決め方と再委託</h3>
    <table className="mt-1 w-full text-right tabular-nums"><thead><tr className="border-b border-border text-[11px] text-mirai-text-muted"><th scope="col" className="py-1 text-left">項目</th>{AFFILIATE_YEARS.map(y => <th key={y} scope="col">{y}年度</th>)}</tr></thead>
      <tbody>{parts.map(([label, k]) => <tr key={k} className="border-b border-border"><th scope="row" className="py-1.5 text-left font-normal">{label}</th>{[a.previous, a.current].map((p, i) => { const v = p[k]; return <td key={i}>{v === null ? '記載なし' : yen(v)}</td>; })}</tr>)}</tbody></table>
    <p className="mt-2 leading-relaxed text-mirai-text-muted">再委託した額は、市からの支払いの中から団体がほかへ頼んだ額です。支払いに足すことはできません。</p>
    <p className="mt-3"><a href={a.url} target="_blank" rel="noopener noreferrer" className="font-bold text-primary-accent underline underline-offset-2">市の評価シート（PDF）で確かめる ↗</a></p>
  </aside>;
}

function Overview({ rows, filtered }: { rows: CityAffiliate[]; filtered: boolean }) {
  const totals = affiliateTotals(rows);
  const changed = rows.map(a => ({ a, d: paymentTotal(a.current) - paymentTotal(a.previous) })).filter(x => x.d !== 0).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 5);
  return <aside aria-label="全体の内訳" className="min-h-0 shrink-0 rounded-xl border border-mirai-border bg-card p-4 text-xs shadow-soft lg:w-[380px] lg:overflow-y-auto">
    <h2 className="text-sm font-bold">支払いの内訳{filtered && <span className="ml-1 text-xs font-normal text-mirai-text-muted">（絞り込み中）</span>}</h2>
    <Comparison previous={totals.previous} current={totals.current} />
    {changed.length > 0 && <><h2 className="mt-4 border-t border-border pt-4 text-sm font-bold">増減が大きい団体</h2>
      <ul className="m-0 mt-2 list-none space-y-1.5 p-0">{changed.map(({ a, d }) => <li key={a.id} className="flex justify-between gap-3"><span className="min-w-0">{a.name}</span><b className="whitespace-nowrap tabular-nums">{cityDelta(d)}</b></li>)}</ul></>}
    <p className="mt-4 leading-relaxed text-mirai-text-muted">表の行を選ぶと、団体ごとの詳細が出ます。支払いが多いこと、増えたこと自体は、問題を示すものではありません。</p>
  </aside>;
}

function AffiliatesHelp() {
  return <HeaderHelp id="affiliates-help" label="出資団体への支払いの説明">
    <h2 className="mb-2 text-[13px] font-bold">出資団体とは</h2>
    <p className="text-mirai-text-subtle">市がお金を出して、設立や運営にかかわっている財団や会社などです。この画面では、市が評価シートを公表している30団体を並べています。</p>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">支払いの種類</h2>
    <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
      <li>業務委託料：市の仕事を団体に頼んで払うお金です。随意契約は、競争入札をせずに相手を決めた契約です。</li>
      <li>指定管理費：市の施設の管理を任せて払うお金です。非公募は、広く募集せずに相手を決めたものです。</li>
      <li>補助金・交付金・負担金：団体の活動を支えたり、費用を分担したりするためのお金です。</li>
    </ul>
    <h2 className="mb-2 mt-4 text-[13px] font-bold">データについて</h2>
    <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
      <li>市の「令和7年度出資団体評価シート」から読み取りました。支払いは市の決算の額で、公表されているのは2023・2024年度です。</li>
      <li>予算ではなく、実際に支払った額です。サンキー図の予算とは範囲が違うため、つないでいません。</li>
      <li>どの事業から払われたかは、この資料からは結び付けられません。「事業者」の画面の契約とも年度と範囲が違います。</li>
      <li>貸付金と損失補償は含みません。</li>
      <li>「記載なし」は、評価シートの欄が空いているものです。0円とは区別しています。</li>
    </ul>
  </HeaderHelp>;
}
