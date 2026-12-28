'use client';

/**
 * バブル図。2026-12-26 札幌市版に改造: 2026年度当初予算の事業（給与や返済などを除く）を、名前と説明の言葉の近さで並べる。
 * 2026-12-28: 丸を事業評価調書から予算の事業に変え、局と名前が合う調書を詳細に付けた。
 * AI 評価の色分け・支出先のつながり・事業グループ名は、市のデータに無いため外した。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { AppHeader } from '@/components/navigation/AppHeader';
import { MultiSelectDropdown } from '@/components/filters/MultiSelectDropdown';
import { Button } from '@/components/ui/button';
import { HeaderHelp } from '@/client/components/HeaderHelp';
import LoadingSpinner from '@/client/components/LoadingSpinner';
import { BubbleCanvas } from '@/client/components/ProjectMap/BubbleCanvas';
import { ProjectDetailPanel } from '@/client/components/ProjectMap/ProjectDetailPanel';
import { DataNote } from '@/client/components/city/DataNote';
import { useCityData } from '@/client/hooks/useCityData';
import { useFloatPosition } from '@/client/hooks/useFloatPosition';
import { isImeKey } from '@/client/lib/ime';
import { cn } from '@/lib/utils';
import { cityYen, matchesQuery } from '@/app/lib/city-format';
import { CITY_SOURCES, EVALUATION_SOURCES, SETTLEMENT_SOURCE } from '@/app/lib/city-sources';
import { EVALUATIONS_PATH, indicatorResult } from '@/app/lib/city-evaluations';
import {
  COLOR_MODE_LABELS, MAP_YEAR, NO_SHEET, PROGRAMS_PATH, SIZE_METRIC_LABELS, buildLegend, buildSizeScale, changeOf, legendKeyOf as resolveLegendKey, sizeCaption, sizeValue, toMapPoints,
  type ColorMode, type LegendEntry, type SizeMetric,
} from '@/app/lib/city-map-view';
import { excludedCounts } from '@/app/lib/city-map-scope';
import type { CityEvaluationsFile, CityMapPoint, CityMapProgram, CityProgramsFile } from '@/types/city-pages';

const SOURCES = [...CITY_SOURCES.filter(s => s.year === MAP_YEAR), SETTLEMENT_SOURCE, ...EVALUATION_SOURCES];

export default function ProjectMapPage() {
  const programs = useCityData<CityProgramsFile>(PROGRAMS_PATH), evaluations = useCityData<CityEvaluationsFile>(EVALUATIONS_PATH);
  // 調書だけ読めないときに「調書なし」と見せないよう、2つそろってから描く
  const data = programs.data === null || evaluations.data === null ? null : programs.data && evaluations.data ? programs.data : undefined;
  const retry = () => { if (programs.data === null) programs.retry(); if (evaluations.data === null) evaluations.retry(); };
  const [colorMode, setColorMode] = useState<ColorMode>('bureau');
  const [sizeMetric, setSizeMetric] = useState<SizeMetric>('y2026');
  const [showRegions, setShowRegions] = useState(true);
  const [showTable, setShowTable] = useState(false);
  /** 狭い画面で絞り込みの列（ボトムシート）を開いているか */
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [bureaus, setBureaus] = useState<string[]>([]);
  const [amount, setAmount] = useState<Range>({ min: '', max: '' });
  const [query, setQuery] = useState('');
  /** 評価調書がある事業だけにするか */
  const [sheetOnly, setSheetOnly] = useState(false);
  const [hover, setHover] = useState<{ p: CityMapPoint; x: number; y: number } | null>(null);
  const [selectedPid, setSelectedPid] = useState<string | null>(null);
  const [legendHover, setLegendHover] = useState<string | null>(null);
  const [legendLock, setLegendLock] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // URL同期（元と同じ流儀: 短いキー・既定値は省略・replaceState）
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get('c'), s = p.get('s'), bd = p.get('bd');
    if (c && Object.hasOwn(COLOR_MODE_LABELS, c)) setColorMode(c as ColorMode);
    if (s && Object.hasOwn(SIZE_METRIC_LABELS, s)) setSizeMetric(s as SizeMetric);
    if (p.get('rg') === '0') setShowRegions(false);
    if (p.get('tb') === '1') setShowTable(true);
    if (p.get('ev') === '1') setSheetOnly(true);
    setBureaus(p.getAll('m'));
    if (bd) { const [min = '', max = ''] = bd.split('-'); setAmount({ min, max }); }
    setQuery(p.get('q') ?? '');
    setLegendLock(p.get('hl'));
    setSelectedPid(p.get('pid'));
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    const p = new URLSearchParams();
    if (colorMode !== 'bureau') p.set('c', colorMode);
    if (sizeMetric !== 'y2026') p.set('s', sizeMetric);
    if (!showRegions) p.set('rg', '0');
    if (showTable) p.set('tb', '1');
    if (sheetOnly) p.set('ev', '1');
    for (const m of bureaus) p.append('m', m);
    if (amount.min || amount.max) p.set('bd', `${amount.min}-${amount.max}`);
    if (query) p.set('q', query);
    if (legendLock) p.set('hl', legendLock);
    if (selectedPid) p.set('pid', selectedPid);
    const qs = p.toString();
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }, [hydrated, colorMode, sizeMetric, showRegions, showTable, bureaus, amount, query, sheetOnly, legendLock, selectedPid]);

  const allPoints = useMemo(() => data ? toMapPoints(data.items, evaluations.data?.items ?? []) : [], [data, evaluations.data]);
  const bounds = useMemo(() => ({
    minX: Math.min(...allPoints.map(p => p.x)), maxX: Math.max(...allPoints.map(p => p.x)),
    minY: Math.min(...allPoints.map(p => p.y)), maxY: Math.max(...allPoints.map(p => p.y)),
  }), [allPoints]);
  // 凡例と大きさは常に全件から作る。絞り込んでも色や大きさが変わらない
  const legend = useMemo(() => buildLegend(allPoints, colorMode), [allPoints, colorMode]);
  const legendKeyOf = useCallback((p: CityMapPoint) => resolveLegendKey(p, colorMode, legend), [colorMode, legend]);
  const colorOf = useCallback((p: CityMapPoint) => legend.find(e => e.key === legendKeyOf(p))!.color, [legend, legendKeyOf]);
  const bureauLegend = useMemo(() => buildLegend(allPoints, 'bureau').filter(e => !e.isOther), [allPoints]);
  const regionKeyOf = useCallback((p: CityMapPoint) => bureauLegend.some(e => e.key === p.bureau) ? p.bureau : null, [bureauLegend]);
  const bureauOptions = useMemo(() => [...new Set(allPoints.map(p => p.bureau))], [allPoints]);
  const sizeScale = useMemo(() => buildSizeScale(allPoints, sizeMetric), [allPoints, sizeMetric]);
  const filtered = useMemo(() => {
    const lo = amount.min.trim() === '' ? null : Number(amount.min) * 1e8, hi = amount.max.trim() === '' ? null : Number(amount.max) * 1e8;
    return allPoints.filter(p => {
      const v = sizeValue(p, 'y2026');
      return (!bureaus.length || bureaus.includes(p.bureau)) && (!sheetOnly || p.evaluation !== null)
        && (lo === null || (v !== null && v >= lo)) && (hi === null || (v !== null && v <= hi))
        && (!query.trim() || matchesQuery([p.name, p.item.city.group, p.item.city.moku, p.item.city.description, p.evaluation?.goal, p.evaluation?.background, p.evaluation?.content].join(' '), query));
    });
  }, [allPoints, bureaus, amount, query, sheetOnly]);
  const selected = allPoints.find(p => p.pid === selectedPid) ?? null;
  const highlightKey = legendLock ?? legendHover;
  const hasFilter = sheetOnly || bureaus.length > 0 || query.trim() !== '' || !!amount.min || !!amount.max;
  const clearFilters = () => { setBureaus([]); setAmount({ min: '', max: '' }); setQuery(''); setSheetOnly(false); };
  const selectPoint = useCallback((p: CityMapPoint | null) => setSelectedPid(p?.pid ?? null), []);
  const cardCls = (extra = '') => cn('shrink-0 rounded-xl border border-mirai-border bg-card text-xs shadow-soft', extra, selected && !mobilePanelOpen && 'max-lg:hidden');
  const selectCls = 'h-7 w-full cursor-pointer rounded-md border border-mirai-border bg-card px-1.5 text-mirai-text outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40';

  return <div data-search-panel className="flex h-[var(--visible-bottom,100dvh)] flex-col bg-background text-mirai-text">
    <AppHeader position="static" current="/project-bubble"><BubbleHelp items={data?.items ?? []} points={allPoints} /></AppHeader>
    <div className="relative min-h-0 w-full flex-1 overflow-hidden">
      <h1 className="sr-only">事業のバブル図</h1>
      <div className="absolute inset-0">
        {data && allPoints.length > 0 && <>
          <BubbleCanvas points={filtered} bounds={bounds} colorOf={colorOf} radiusOf={sizeScale.radius} legendKeyOf={legendKeyOf} highlightKey={highlightKey}
            selectedPid={selectedPid} onHover={(p, s) => setHover(p && s ? { p, x: s.x, y: s.y } : null)} onSelect={selectPoint} dark={false}
            showRegions={showRegions} regionEntries={bureauLegend} regionKeyOf={regionKeyOf} regionPoints={allPoints} />
          {hover && <Tooltip point={hover.p} x={hover.x} y={hover.y} color={colorOf(hover.p)} metric={sizeMetric} />}
        </>}
        {data === undefined && <LoadingSpinner className="h-full" />}
        {data === null && <div role="alert" className="flex h-full items-center justify-center gap-2 text-sm">事業のデータを読み込めませんでした。
          <Button variant="outline" size="xs" onClick={retry}>再試行する</Button></div>}
      </div>

      {/* 左の列: 絞り込みと表示切替。lg 未満ではボトムシートにして、左上のボタンで開閉する */}
      <div className={cn('pointer-events-none absolute z-30 flex-col gap-2 overflow-y-auto [&>*]:pointer-events-auto', 'inset-x-3 bottom-3',
        mobilePanelOpen ? 'max-h-[calc(100%-76px)] overscroll-contain max-lg:pointer-events-auto' : selected ? 'max-h-[60%] lg:max-h-[calc(100%-24px)]' : 'max-h-[calc(100%-24px)]',
        'lg:bottom-auto lg:left-3 lg:right-auto lg:top-3 lg:flex lg:max-h-[calc(100%-24px)] lg:w-[360px]',
        selected ? 'xl:grid xl:w-[700px] xl:grid-cols-[268px_424px] xl:items-start xl:overflow-visible' : 'xl:w-[268px]',
        mobilePanelOpen || selected ? 'flex' : 'hidden')}>
        <div className="contents xl:col-start-1 xl:flex xl:min-w-0 xl:flex-col xl:gap-2">
          {data && <div className={cardCls('p-3')}>
            <div className="flex flex-col gap-1.5">
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} enterKeyHint="search" aria-label="事業を検索" placeholder="事業名・目的・内容で検索"
                onKeyDown={e => { if (e.key === 'Enter' && !isImeKey(e.nativeEvent) && mobilePanelOpen) { e.currentTarget.blur(); setMobilePanelOpen(false); } }}
                className="h-10 w-full rounded-md border border-mirai-border bg-card px-2 text-base outline-none transition-colors placeholder:text-mirai-text-placeholder focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/40 lg:h-7 lg:text-xs" />
              <MultiSelectDropdown options={bureauOptions} selected={bureaus} onChange={setBureaus} allLabel="局" placeholder="局：すべて" placeholderTone="strong" minWidth={240} />
              <RangeInput label="予算(億円)" value={amount} onChange={setAmount} width={54} />
              <label className="flex cursor-pointer items-center gap-1"><input type="checkbox" checked={sheetOnly} onChange={e => setSheetOnly(e.target.checked)} className="accent-primary" /><span className="text-mirai-text-muted">評価調書がある事業だけ</span></label>
              <div className="flex items-center justify-between">
                {hasFilter ? <Button variant="ghost" size="xs" onClick={clearFilters} className="h-auto rounded-md px-1.5 py-1 font-normal text-mirai-text-muted">✕ 条件をクリア</Button> : <span />}
                <span role="status" className="text-[11px] tabular-nums text-mirai-text-muted"><strong className="text-mirai-text-secondary">{filtered.length}</strong> / {allPoints.length} 事業</span>
              </div>
            </div>
          </div>}
          <div className={cardCls()}>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 px-3 py-2">
              <span className="text-mirai-text-subtle">丸の色</span>
              <select aria-label="色の塗り分け" value={colorMode} onChange={e => { setColorMode(e.target.value as ColorMode); setLegendLock(null); }} className={selectCls}>
                {Object.entries(COLOR_MODE_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
              <span className="text-mirai-text-subtle">大きさ</span>
              <select aria-label="バブルの大きさ" value={sizeMetric} onChange={e => setSizeMetric(e.target.value as SizeMetric)} className={selectCls}>
                {Object.entries(SIZE_METRIC_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border px-3 py-2">
              <label className="flex cursor-pointer items-center gap-1"><input type="checkbox" checked={showRegions} onChange={e => setShowRegions(e.target.checked)} className="accent-primary" /><span className="text-mirai-text-muted">局ごとの分布</span></label>
              <label className="flex cursor-pointer items-center gap-1"><input type="checkbox" checked={showTable} onChange={e => { setShowTable(e.target.checked); setMobilePanelOpen(false); }} className="accent-primary" /><span className="text-mirai-text-muted">表で見る</span></label>
            </div>
            <p className="border-t border-border px-3 pt-2 leading-relaxed text-mirai-text-secondary">{sizeCaption(sizeMetric)}</p>
            <div className="flex flex-wrap items-center justify-between gap-x-1 px-3 py-1.5 text-mirai-text-muted">
              {sizeScale.ticks.map(t => <span key={t.label} className="flex items-center gap-0.5 whitespace-nowrap">
                <svg width={Math.ceil(t.radius * 2) + 2} height={Math.ceil(t.radius * 2) + 2} aria-hidden="true" className="shrink-0"><circle cx={t.radius + 1} cy={t.radius + 1} r={t.radius} fill="none" stroke="currentColor" /></svg>
                <span className="text-[9px] tabular-nums">{t.label}</span></span>)}
            </div>
            <div className="border-t border-border px-3 py-2"><DataNote period="2026年度の当初予算（給与や借金の返済などを除く）と、2025年度の決算額（12月28日に取り込み）。詳細に付けた評価調書は令和7年度実施" sources={SOURCES} /></div>
          </div>
        </div>
        {selected && <ProjectDetailPanel key={selected.pid} item={selected.item} evaluation={selected.evaluation} onClose={() => setSelectedPid(null)} />}
      </div>

      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start gap-2 sm:right-[308px] lg:hidden">
        <Button variant="outline" size="sm" aria-label={mobilePanelOpen ? '絞り込みと表示切替を閉じる' : '絞り込みと表示切替'} aria-expanded={mobilePanelOpen}
          onClick={() => { setSelectedPid(null); setMobilePanelOpen(v => !v); }}
          className={cn('pointer-events-auto h-11 shrink-0 gap-1.5 rounded-full border-mirai-border px-3', mobilePanelOpen || hasFilter ? 'bg-mirai-surface-teal text-primary-accent' : 'text-mirai-text-subtle')}>
          <SlidersHorizontal className="size-[18px]" aria-hidden="true" />{mobilePanelOpen ? '閉じる' : '絞り込み'}
          {data && (mobilePanelOpen || hasFilter) && <span className="tabular-nums">{filtered.length}事業</span>}
        </Button>
        {data && !mobilePanelOpen && !selected && !showTable && <div role="note" aria-label="図の読み方" className="min-w-0 rounded-lg bg-background/90 px-1 text-xs leading-[1.45] text-mirai-text-secondary">
          <p><span className="font-bold">丸は事業</span>、色は{COLOR_MODE_LABELS[colorMode]}</p><p>{sizeCaption(sizeMetric)}</p></div>}
      </div>

      {data && <aside className={cn('pointer-events-none absolute right-3 top-3 z-30 hidden max-h-[calc(100%-134px)] w-72 flex-col gap-2 overflow-y-auto [&>*]:pointer-events-auto sm:flex', (mobilePanelOpen || selected) && 'max-lg:!hidden')}>
        <Legend entries={legend} mode={colorMode} activeKey={highlightKey} lockedKey={legendLock} onHover={setLegendHover} onToggle={key => setLegendLock(k => k === key ? null : key)} />
      </aside>}

      {data && showTable && <div className={cn('absolute inset-x-3 bottom-3 z-30 lg:right-[308px]', mobilePanelOpen && 'max-lg:hidden')}>
        <TableView points={filtered} metric={sizeMetric} onSelect={p => { selectPoint(p); setShowTable(false); }} onClose={() => setShowTable(false)} />
      </div>}
    </div>
  </div>;
}

function BubbleHelp({ items, points }: { items: readonly CityMapProgram[]; points: readonly CityMapPoint[] }) {
  return <HeaderHelp id="bubble-help" label="この図の説明">
    <h2 className="mb-2 text-[13px] font-bold">この図の読み方</h2>
    <dl className="space-y-2 text-mirai-text-subtle">
      <div><dt className="font-bold text-mirai-text">丸</dt><dd>丸1つが、2026年度当初予算の事業1つです。一般会計、特別会計、企業会計の事業を入れました。病院、交通、水道などの企業会計は、市の資料の区分が大きいため、運営の費用（職員の給与などを含む）が1つの丸になっています。</dd></div>
      <div><dt className="font-bold text-mirai-text">入れていないもの</dt><dd>チームみらいの政府予算ビューのバブル図にそろえ、{excludedCounts(items).map(e => `${e.reason}（${e.count}件）`).join('、')}は丸にしていません。市の資料の名前で分けました。これらも含めた予算の全体は、サンキー図で見られます。</dd></div>
      <div><dt className="font-bold text-mirai-text">配置</dt><dd>事業名、まとまり、項・目、局、説明の言葉が似ているものほど近くに置いています。位置と距離は目安で、上下左右の向きに意味はありません。重なりを減らすため、少しずらして描いています。</dd></div>
      <div><dt className="font-bold text-mirai-text">大きさ</dt><dd>予算額の順位が高い事業ほど大きく表示します。金額に比例した面積ではありません。同じ名前の事業がない年度や、決算が「記載なし」の事業は、最も小さい丸になります。</dd></div>
      <div><dt className="font-bold text-mirai-text">2025年度の決算</dt><dd>市が事業ごとに公表している、実際に使った額です。会計・局・事業名が予算と同じものだけに付け、合わない事業は「記載なし」にしました（丸にした{points.length.toLocaleString('ja-JP')}件のうち{points.filter(p => !p.item.city.settled).length}件）。予算とは別の数字なので、足し合わせられません。</dd></div>
      <div><dt className="font-bold text-mirai-text">色と背景</dt><dd>色は担当する局です（切り替えられます）。背景の淡い色は、その局の事業が集まっている所です。「前年度との違い」は、会計・局・事業名が完全に同じものだけを比べています。名前や局が変わった事業は「前年度に同じ名前がない」に入り、新しい事業とは限りません。</dd></div>
      <div><dt className="font-bold text-mirai-text">事業評価調書</dt><dd>市が令和7年度に作った665件の調書のうち、予算の事業と局・名前が同じものを詳細に付けました（同じ名前が複数あるときは、2025年度の予算額も一致するもの）。共通の番号が無いため、名前が変わった事業などには付いていません。「対応する評価調書なし」は、市が評価していないという意味ではありません。すべての調書は評価一覧で見られます。「指標」の色は、市が書いた2024年度の予定と実績を単純に比べた結果で、良し悪しの判定ではありません。点数は付けていません。</dd></div>
      <div><dt className="font-bold text-mirai-text">操作</dt><dd>丸にカーソルを合わせると概要、押すと詳細が出ます。右の凡例を押すと、その区分だけを前に出します。ドラッグで移動、ホイールやピンチで拡大・縮小できます。</dd></div>
    </dl>
  </HeaderHelp>;
}

type Range = { min: string; max: string };

/**
 * 数値の範囲入力。
 * components/filters/MinMaxInput は金額表記のパース前提かつ配色がライト固定なので、
 * 素の数値を扱うこのページでは使わず、ここで小さく持つ。
 */
function RangeInput({
  label, value, onChange, width,
}: {
  label: string;
  value: Range;
  onChange: (next: Range) => void;
  width: number;
}) {
  // type=number のスピナーはこの幅では場所を食うだけなので消す
  const cls = 'h-7 rounded-md border border-mirai-border bg-card px-1.5 text-xs tabular-nums text-mirai-text placeholder:text-mirai-text-placeholder outline-none transition-colors focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
  return (
    <span className="flex items-center gap-1">
      <span className="shrink-0 whitespace-nowrap text-mirai-text-subtle">{label}</span>
      <input
        type="number" inputMode="numeric" value={value.min} placeholder="下限"
        aria-label={`${label} 下限`} style={{ width }} className={cls}
        onChange={e => onChange({ ...value, min: e.target.value })}
      />
      <span className="text-mirai-text-placeholder">–</span>
      <input
        type="number" inputMode="numeric" value={value.max} placeholder="上限"
        aria-label={`${label} 上限`} style={{ width }} className={cls}
        onChange={e => onChange({ ...value, max: e.target.value })}
      />
      {(value.min || value.max) && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onChange({ min: '', max: '' })}
          aria-label={`${label}の条件をクリア`}
          className="size-5 text-mirai-text-muted hover:bg-transparent hover:text-mirai-text-secondary"
        >✕</Button>
      )}
    </span>
  );
}

/** ホバー時の読み取り */
function Tooltip({ point, x, y, color, metric }: { point: CityMapPoint; x: number; y: number; color: string; metric: SizeMetric }) {
  const ref = useRef<HTMLDivElement>(null);
  const { left, top } = useFloatPosition(ref, x, y, -60);
  return <div ref={ref} className="pointer-events-none absolute z-50 w-72 rounded-xl border border-mirai-border bg-card p-2.5 text-xs shadow-soft" style={{ left, top }}>
    <div className="flex items-start gap-1.5"><span className="mt-1 size-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" /><span className="font-bold leading-snug">{point.name}</span></div>
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-mirai-text-muted [&_dd]:text-mirai-text">
      <dt>局</dt><dd>{point.bureau}</dd>
      <dt>2026年度の予算</dt><dd className="tabular-nums">{cityYen(sizeValue(point, 'y2026'))}</dd>
      <dt>2025年度の決算</dt><dd className="tabular-nums">{cityYen(sizeValue(point, 's2025'))}</dd>
      {metric !== 'y2026' && metric !== 's2025' && metric !== 'uniform' && <><dt>{SIZE_METRIC_LABELS[metric]}</dt><dd className="tabular-nums">{cityYen(sizeValue(point, metric))}</dd></>}
      <dt>前年度から</dt><dd>{changeOf(point.item)}</dd>
      <dt>指標</dt><dd>{sheetText(point)}</dd>
    </dl>
    <p className="mt-1 text-[10px] text-mirai-text-muted">クリックで詳細</p>
  </div>;
}

const sheetText = (p: CityMapPoint) => p.evaluation ? indicatorResult(p.evaluation) : NO_SHEET;

/** 凡例。色だけで同定できない区分数なので、ここが実質の絞り込み UI を兼ねる */
function Legend({
  entries, mode, activeKey, lockedKey, onHover, onToggle,
}: {
  entries: LegendEntry[];
  mode: ColorMode;
  activeKey: string | null;
  lockedKey: string | null;
  onHover: (key: string | null) => void;
  onToggle: (key: string) => void;
}) {
  return (
    <div className="rounded-xl border border-mirai-border bg-card p-3 shadow-soft">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-[11px] font-bold tracking-wide text-mirai-text-muted">
          {COLOR_MODE_LABELS[mode]}
        </h2>
        {lockedKey && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => onToggle(lockedKey)}
            className="h-auto rounded-md px-1 py-0.5 text-[10px] font-normal text-mirai-text-muted hover:bg-mirai-surface hover:text-mirai-text"
          >
            ✕ 強調を解除
          </Button>
        )}
      </div>
      <ul className="max-h-[45dvh] space-y-px overflow-y-auto text-xs" onMouseLeave={() => onHover(null)}>
        {entries.map(e => {
          const active = activeKey === e.key;
          return (
            <li key={e.key}>
              <Button
                variant="ghost"
                onMouseEnter={() => onHover(e.key)}
                onFocus={() => onHover(e.key)}
                onBlur={() => onHover(null)}
                onClick={() => onToggle(e.key)}
                aria-pressed={lockedKey === e.key}
                className={cn(
                  'h-auto w-full justify-start gap-2 rounded-md px-1.5 py-1 text-left text-xs font-normal transition-opacity hover:bg-mirai-surface',
                  active
                    ? 'bg-primary/10 text-primary-accent hover:bg-primary/10'
                    : activeKey !== null && 'opacity-40',
                )}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: e.color }}
                  aria-hidden="true"
                />
                <span className={`flex-1 truncate ${e.isOther ? 'text-mirai-text-muted' : 'text-mirai-text-secondary'}`}>
                  {e.label}
                </span>
                <span className="tabular-nums text-[11px] text-mirai-text-muted">
                  {e.count.toLocaleString('ja-JP')}
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 border-t border-border pt-2 text-[10px] leading-relaxed text-mirai-text-muted">
        クリックでその区分だけを前面に。もう一度押すと戻ります。
      </p>
    </div>
  );
}

/** 図と同じ内容を色に依存せず読むための表 */
function TableView({ points, metric, onSelect, onClose }: { points: CityMapPoint[]; metric: SizeMetric; onSelect: (p: CityMapPoint) => void; onClose: () => void }) {
  const LIMIT = 200;
  const key: SizeMetric = metric === 'uniform' ? 'y2026' : metric;
  const rows = useMemo(() => [...points].sort((a, b) => (sizeValue(b, key) ?? -1) - (sizeValue(a, key) ?? -1)).slice(0, LIMIT), [points, key]);
  return <div className="overflow-hidden rounded-xl border border-mirai-border bg-card shadow-soft">
    <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
      <h2 className="text-[11px] font-bold text-mirai-text-muted">表で見る</h2>
      <div className="flex items-center gap-2 text-[11px] text-mirai-text-muted">
        {SIZE_METRIC_LABELS[key]}の大きい順・上位{rows.length}件{points.length > LIMIT && `（該当 ${points.length}件）`}
        <Button variant="ghost" size="icon-sm" onClick={onClose} className="size-6" aria-label="表を閉じる"><X className="size-3.5" /></Button>
      </div>
    </div>
    <div className="max-h-[38dvh] overflow-auto">
      <table className="w-full text-xs"><thead className="sticky top-0 bg-mirai-surface text-left text-mirai-text-subtle"><tr>
        {['事業名', '局', '2026年度の予算', ...(key === 'y2026' ? [] : [SIZE_METRIC_LABELS[key]]), '指標'].map((h, i) => <th key={h} className={cn('whitespace-nowrap px-2 py-1.5 font-bold', i > 1 && h !== '指標' && 'text-right')}>{h}</th>)}
      </tr></thead><tbody className="divide-y divide-border">
        {rows.map(p => <tr key={p.pid} className="hover:bg-mirai-surface-teal/60">
          <td className="max-w-[22rem] truncate px-2 py-1"><button type="button" onClick={() => onSelect(p)} title={p.name} className="underline-offset-4 hover:text-primary-accent hover:underline">{p.name}</button></td>
          <td className="whitespace-nowrap px-2 py-1 text-mirai-text-subtle">{p.bureau}</td>
          <td className="whitespace-nowrap px-2 py-1 text-right tabular-nums">{cityYen(sizeValue(p, 'y2026'))}</td>
          {key !== 'y2026' && <td className="whitespace-nowrap px-2 py-1 text-right tabular-nums">{cityYen(sizeValue(p, key))}</td>}
          <td className="whitespace-nowrap px-2 py-1 text-mirai-text-subtle">{sheetText(p)}</td>
        </tr>)}
      </tbody></table>
    </div>
  </div>;
}
