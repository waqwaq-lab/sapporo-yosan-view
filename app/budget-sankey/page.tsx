'use client';

/**
 * 統合ビュー（メニュー名「サンキー図」）。
 *
 * 2026-12-26 札幌市版に改造: 札幌市の当初予算（2023〜2026年度）と決算（2023〜2025年度、2026-12-29 追加）を 歳入 → 会計 → 所管（局）→ 項 → 目 → 事業 で見る。
 * 事業ごとの支出先・再委託は市が公表していないため、その列は無い。
 * 右端の「出資団体」は市の決算の支払いで、予算の帯とはつながず、担当局と点線で結ぶだけ。AI 評価・AI ナビも使わない。
 * 「契約（局→事業者）」は予算とは別の図（?v=contracts）。物品・役務の契約を 局・区 → 契約の決め方 → 事業者 で見る。
 * 以下は元の rs-vis（国の予算）の説明。
 *
 * 国の歳出予算（一般会計＋特別会計）を 会計 → 所管 → 組織/勘定 → 項 → 目 → 事業区分（RS事業／非事業／未突合）
 * → 事業(支出) → 支出先 の1本のグラフで見る。列は畳み込めるので、プリセットで
 * 「RSのみ」（/sankey-svg 相当）「予算書のみ」（/mof-sankey 相当）「統合」「項→目→事業」を切り替える。
 *
 * セレクタは予算年度のみ（RSシート年度は生成時に内部で解決済み。metadata.rsSheetYear）。
 * データは事前生成の `public/data/unified-budget-{予算年度}-graph.json` をブラウザが直接読む（/sankey-svg と同じ）。
 * 変換（絞り込み → 列の畳み込み → TopN）は app/lib/unified-budget/transform.ts の純関数。
 *
 * 追加ビューとして実装しており、既存ページ（/sankey-svg・/mof-sankey 等）のコードには触れていない
 * （設計 5.2）。
 */

import LoadingSpinner from '@/client/components/LoadingSpinner';
import { useDeferredValue, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { withBase } from '@/app/lib/site-url';
import { useSearchParams } from 'next/navigation';
import { SAPPORO_BASES_BY_YEAR, UNIFIED_BASIS_MOF_MEASURE, sapporoGraphFileName, type UnifiedBasis, type UnifiedColumn, type UnifiedGraph } from '@/types/unified-budget';
import { UNIFIED_COLUMNS } from '@/types/unified-budget';
import {
  SAPPORO_PRESET_COLUMNS,
  UNIFIED_FILTER_DEFAULT,
  type UnifiedOffset,
  type UnifiedTopN,
  type UnifiedViewFilter,
} from '@/types/unified-budget-view';
import type { LabelDensity } from '@/types/mof-hierarchy';
import { applyFilter, applyTopN, collapseColumns, countByColumn, offsetToReveal, sortForDisplay, toViewGraph } from '@/app/lib/unified-budget/transform';
import { AppHeader } from '@/components/navigation/AppHeader';
import { YearSelect } from '@/components/navigation/YearSelect';
import { mergeMinistries, splitMinistriesByAccount } from '@/app/lib/unified-budget/city-accounts';
import { affiliateNodes, affiliateYearFor } from '@/app/lib/unified-budget/affiliates';
import { AFFILIATES_PATH } from '@/app/lib/city-affiliates';
import { useCityData } from '@/client/hooks/useCityData';
import type { CityAffiliatesFile, CityContractsFile } from '@/types/city-pages';
import { CONTRACTS_PATH, CONTRACT_YEARS } from '@/app/lib/city-vendors';
import { CONTRACT_COLUMNS, CONTRACT_COLUMN_LABELS, contractGraph, selectContracts } from '@/app/lib/unified-budget/contracts';
import { ContractFilterFields, ContractsHelp } from '@/client/components/unified-budget/CityContractParts';
import { DATA_IMPORTED_ON } from '@/app/lib/product';
import { formatBudgetFromYen } from '@/client/lib/formatBudget';
import { UnifiedSankeyChart } from '@/client/components/unified-budget/UnifiedSankeyChart';
import { autoLabelFontPx, LABEL_FONT_PX_FULL_HD } from '@/app/lib/unified-budget/label-font';
import { UnifiedControls } from '@/client/components/unified-budget/UnifiedControls';
import { UnifiedHelp } from '@/client/components/unified-budget/UnifiedHelp';
import { UnifiedViewSelect } from '@/client/components/unified-budget/UnifiedViewSelect';
import { UnifiedBasisSelect } from '@/client/components/unified-budget/UnifiedBasisSelect';
import { UnifiedSettings } from '@/client/components/unified-budget/UnifiedSettings';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal } from 'lucide-react';
import { useMediaQuery } from '@/client/hooks/useMediaQuery';
import { parseFilter, serializeFilter } from '@/app/lib/unified-budget/filter-url';
import { atomicMinistryOptions } from '@/app/lib/unified-budget/ministry-names';
import { cn } from '@/lib/utils';
import { FLOW_SCALE_BASE, FLOW_SCALE_DEFAULT, parseFlowScale } from '@/client/lib/unified-flow-scale';
import { resolveSelection } from '@/app/lib/unified-budget/selection';

const AVAILABLE_YEARS = Object.keys(SAPPORO_BASES_BY_YEAR).map(Number).sort((a, b) => b - a);
const LATEST_YEAR = AVAILABLE_YEARS[0];
/** 本家と同じく、決算がある年度は決算を初めに出す */
const DEFAULT_BASIS: UnifiedBasis = 'settlement';
const basesOf = (year: number): readonly UnifiedBasis[] => SAPPORO_BASES_BY_YEAR[year] ?? ['initial'];
/** 選んだ基準（null は選んでいない）を、その年度にあるものへ直す。無ければ決算、決算も無ければ当初予算。 */
const coerceBasis = (year: number, basis: UnifiedBasis | null | undefined): UnifiedBasis =>
  basis && basesOf(year).includes(basis) ? basis : basesOf(year).includes(DEFAULT_BASIS) ? DEFAULT_BASIS : 'initial';
/** 年度の指定がなければ最新の年度。 */
function yearFromParams(params: Pick<URLSearchParams, 'get'>): number {
  const year = Number(params.get('year') ?? params.get('fiscalYear'));
  return AVAILABLE_YEARS.includes(year) ? year : LATEST_YEAR;
}
/** 契約の図か。契約の年度は予算と別に持ち、指定がなければ1年分そろっている2025年度（事業者の画面と同じ） */
const isContracts = (params: Pick<URLSearchParams, 'get'>) => params.get('v') === 'contracts';
function contractYearFromParams(params: Pick<URLSearchParams, 'get'>): number {
  const year = Number(params.get('year'));
  return isContracts(params) && (CONTRACT_YEARS as readonly number[]).includes(year) ? year : 2025;
}
/** URL で選んだ基準。選ぶ余地のない年度（当初予算だけの2026年度）の URL は、選んだことにしない */
function basisFromParams(year: number, params: Pick<URLSearchParams, 'get'>): UnifiedBasis | null {
  const b = params.get('b') as UnifiedBasis | null;
  return b && basesOf(year).length > 1 && basesOf(year).includes(b) ? b : null;
}
/** 読み込んだグラフのキー */
const graphKey = (year: number, basis: UnifiedBasis) => `${year}-${basis}`;

type GraphEntry = { graph: UnifiedGraph };

/** 点数・継続年数・支出先・落札の条件は札幌市のデータに無いため、国版の URL から来ても使わない。 */
const cityFilter = (f: UnifiedViewFilter): UnifiedViewFilter => ({
  ...UNIFIED_FILTER_DEFAULT,
  ministries: f.ministries, accountTypes: f.accountTypes, nameQuery: f.nameQuery,
  budgetMin: f.budgetMin, budgetMax: f.budgetMax, projectQuery: f.projectQuery, projectRegex: f.projectRegex,
});
/** URL の条件のうち、その図で使うものだけを読む */
function filterFromParams(params: URLSearchParams): UnifiedViewFilter {
  const f = cityFilter(parseFilter(params));
  return isContracts(params) ? { ...UNIFIED_FILTER_DEFAULT, ministries: f.ministries, nameQuery: f.nameQuery } : f;
}

async function fetchGraph(year: number, basis: UnifiedBasis, signal: AbortSignal): Promise<GraphEntry> {
  // 前回の閲覧時と同じURLでも、データを直すと中身が変わるため再検証する。
  const data = await fetch(withBase(`/data/${sapporoGraphFileName(year, basis)}`), { signal, cache: 'no-cache' });
  if (!data.ok) throw new Error(`${year}年度のデータを取得できませんでした: ${data.status}`);
  return { graph: await data.json() };
}

/** 列 → URL パラメータ名の短縮（t=TopN, o=表示位置） */
const COL_KEY: Record<UnifiedColumn, string> = {
  revenue: 'rv',
  account: 'ac',
  ministry: 'mi',
  organization: 'or',
  section: 'se',
  koumoku: 'ko',
  program: 'pr',
  'program-spending': 'ps',
  recipient: 're',
  award: 'aw',
};
const KEY_COL = Object.fromEntries(Object.entries(COL_KEY).map(([c, k]) => [k, c])) as Record<string, UnifiedColumn>;

/** 事業詳細パネルの上端と左上カード行の下端の間隔(px) */
const SIDE_PANEL_GAP_PX = 8;

function parseColumns(raw: string | null): UnifiedColumn[] | null {
  if (!raw) return null;
  const cols = raw
    .split(',')
    .map(k => KEY_COL[k])
    .filter((c): c is UnifiedColumn => !!c);
  return cols.length > 0 ? UNIFIED_COLUMNS.filter(c => cols.includes(c)) : null;
}
function columnsFromParams(params: Pick<URLSearchParams, 'get'>) {
  const columns = parseColumns(params.get('cols'));
  if (columns) return columns;
  return SAPPORO_PRESET_COLUMNS.full;
}

const serializeColumns = (cols: UnifiedColumn[]) => UNIFIED_COLUMNS.filter(c => cols.includes(c)).map(c => COL_KEY[c]).join(',');

function parsePerColumn(params: URLSearchParams, prefix: 't' | 'o'): Partial<Record<UnifiedColumn, number>> {
  const out: Partial<Record<UnifiedColumn, number>> = {};
  for (const c of UNIFIED_COLUMNS) {
    const v = params.get(`${prefix}${COL_KEY[c]}`);
    if (v !== null && v !== '' && !Number.isNaN(Number(v))) out[c] = Number(v);
  }
  return out;
}


export default function UnifiedBudgetSankeyPage() {
  return (
    <Suspense fallback={<LoadingSpinner fullscreen />}>
      <UnifiedBudgetSankeyContent />
    </Suspense>
  );
}

function CenterMessage({ text, error }: { text: string; error?: boolean }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background">
      <p className={error ? 'text-sm text-destructive' : 'text-sm text-mirai-text-muted'}>{text}</p>
    </div>
  );
}

function UnifiedBudgetSankeyContent() {
  const searchParams = useSearchParams();
  const [contractsView, setContractsView] = useState(() => isContracts(searchParams));
  const [contractYear, setContractYear] = useState(() => contractYearFromParams(searchParams));
  const [year, setYear] = useState(() => yearFromParams(searchParams));
  const [basis, setBasis] = useState<UnifiedBasis | null>(() => basisFromParams(year, searchParams));
  const [visibleColumns, setVisibleColumns] = useState<UnifiedColumn[]>(() => columnsFromParams(searchParams));
  const [topN, setTopN] = useState<UnifiedTopN>(() => parsePerColumn(searchParams, 't'));
  const [offset, setOffset] = useState<UnifiedOffset>(() => parsePerColumn(searchParams, 'o'));
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('sel'));
  /** 利用者が明示した文字サイズ（URL の fs）。null は自動（画面の大きさから決める） */
  const [fontPxOverride, setFontPxOverride] = useState<number | null>(() => Number(searchParams.get('fs')) || null);
  const [autoFontPx, setAutoFontPx] = useState(LABEL_FONT_PX_FULL_HD);
  useEffect(() => {
    const update = () => setAutoFontPx(autoLabelFontPx(window.innerWidth, window.innerHeight));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const fontPx = fontPxOverride ?? autoFontPx;
  // 自動の値に戻したときは明示をやめる（URL にも載せない）
  const setFontPx = useCallback((value: number) => setFontPxOverride(value === autoFontPx ? null : value), [autoFontPx]);
  const [flowScale, setFlowScale] = useState(() => parseFlowScale(searchParams.get('th')));
  const [labelDensity, setLabelDensity] = useState<LabelDensity>(() => (searchParams.get('ld') === 'major' ? 'major' : 'all'));
  const [filterOpen, setFilterOpen] = useState(searchParams.get('ffp') === '1');
  // sm 以上: 表示数カードは左上、設定は右上の検索クラスタ内。sm 未満: 右上の 1 ボタンに両方を畳む。
  // CSS で隠すだけだと同じボタンが DOM に二重に存在するので、メディアクエリで出し分ける
  const wideControls = useMediaQuery('(min-width: 640px)');
  // 左上のカード行は列数・データで折り返して高さが変わる。詳細パネルの上端をこの行の実下端（図コンテナ基準）に合わせて被らないようにする。
  // ResizeObserver だけだと行の中身が後から増えたときに取りこぼすため、毎レンダーでも測り直す
  const controlsRowRef = useRef<HTMLDivElement>(null);
  const [controlsBottom, setControlsBottom] = useState(0);
  const measureControls = useCallback(() => {
    const el = controlsRowRef.current;
    setControlsBottom(el ? el.offsetTop + el.offsetHeight : 0);
  }, []);
  // 中身が後から増える分は毎レンダーの測り直しで、ウィンドウ幅などの変化は ResizeObserver で拾う
  useLayoutEffect(measureControls);
  useEffect(() => {
    const el = controlsRowRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureControls);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measureControls, wideControls]);
  /** sm 未満で表示数・設定を開いているか */
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [filter, setFilter] = useState<UnifiedViewFilter>(() => {
    return filterFromParams(new URLSearchParams(searchParams.toString()));
  });

  const [graphs, setGraphs] = useState<Map<string, GraphEntry>>(new Map());
  // その年度に無い基準（2026 の決算など）は当初予算で出す。選んだ基準は覚えておき、ある年度へ戻ったらまた使う
  const effectiveBasis = coerceBasis(year, basis);
  const { data: affiliates } = useCityData<CityAffiliatesFile>(contractsView ? null : AFFILIATES_PATH);
  const { data: contracts } = useCityData<CityContractsFile>(contractsView ? CONTRACTS_PATH : null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const key = graphKey(year, effectiveBasis);
    if (contractsView || graphs.has(key)) {
      setLoading(false);
      setError(null);
      return;
    }
    // 年度や基準を切り替えたら、不要になった大きなグラフの転送・解析を止める。
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError(null);
    fetchGraph(year, effectiveBasis, signal)
      .then(g => {
        if (!signal.aborted) setGraphs(prev => new Map(prev).set(key, g));
      })
      .catch((e: Error) => !signal.aborted && setError(e.message))
      .finally(() => !signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [year, effectiveBasis, graphs, contractsView]);

  const entry = graphs.get(graphKey(year, effectiveBasis));
  const graph = entry?.graph ?? null;

  // 変換パイプライン。絞り込み・畳み込みまでは browse（サイドパネル用・全件）、TopN 後が図用。
  const base = useMemo(() => (graph ? splitMinistriesByAccount(toViewGraph(graph)) : null), [graph]);

  /** この基準・年度に存在する列（支出の無い年度は事業(支出)・支出先が無い。府省庁基準は 予算総計(会計列)・府省庁・事業〜支出先） */
  const availableColumns = useMemo<UnifiedColumn[]>(() => {
    if (!base) return [...UNIFIED_COLUMNS];
    const present = new Set(base.nodes.map(n => n.details.column));
    if (affiliates) present.add('recipient');
    return UNIFIED_COLUMNS.filter(c => present.has(c));
  }, [base, affiliates]);
  const effectiveColumns = useMemo(() => {
    if (contractsView) return CONTRACT_COLUMNS;
    const cols = visibleColumns.filter(c => availableColumns.includes(c));
    // 税目から事業への架空の直接充当を作らないよう、歳入の接続先の会計は残す。
    if (cols.includes('revenue') && !cols.includes('account')) return UNIFIED_COLUMNS.filter(c => c === 'account' || cols.includes(c));
    return cols.length > 0 ? cols : availableColumns.filter(c => c === 'ministry' || c === 'section' || c === 'program');
  }, [visibleColumns, availableColumns, contractsView]);
  // 絞り込みの反映は入力より遅らせる（1 文字ごとに全ノードの絞り込みと再配置が走り、入力が引っかかるため）。
  // 入力欄は filter に直結したまま即座に反応し、図の計算は途中の値を飛ばして最新だけ行う
  const deferredFilter = useDeferredValue(filter);
  const filtered = useMemo(() => (base ? applyFilter(base, deferredFilter) : null), [base, deferredFilter]);
  // 局を会計ごとに分けたまま絞り込み・畳み込みを終え（split）、表示用に 1 つの局へ戻す（collapsed）
  const split = useMemo(() => {
    if (contractsView) return contracts ? contractGraph(selectContracts(contracts.items, contractYear, deferredFilter)) : null;
    return filtered ? collapseColumns(filtered, effectiveColumns) : null;
  }, [contractsView, contracts, contractYear, deferredFilter, filtered, effectiveColumns]);
  const collapsed = useMemo(() => (split ? mergeMinistries(split) : null), [split]);
  // 出資団体は金額の帯を持たない。applyTopN は帯の無い点を外すので、そのあとで足す
  const affiliateColumn = useMemo(
    () => (affiliates && effectiveColumns.includes('recipient') ? affiliateNodes(affiliates.items, year, deferredFilter) : []),
    [affiliates, effectiveColumns, year, deferredFilter]
  );
  const browseNodes = useMemo(() => [...(collapsed?.nodes ?? []), ...affiliateColumn], [collapsed, affiliateColumn]);
  const filteredNodes = useMemo(() => (filtered && !contractsView ? mergeMinistries(filtered).nodes : []), [filtered, contractsView]);
  const baseNodes = useMemo(() => {
    if (contractsView) return contracts ? mergeMinistries(contractGraph(selectContracts(contracts.items, contractYear, UNIFIED_FILTER_DEFAULT))).nodes : [];
    return base ? mergeMinistries(base).nodes : [];
  }, [base, contractsView, contracts, contractYear]);
  /** 選択や URL を解決できるだけのデータがそろったか */
  const ready = contractsView ? !!contracts : !!base;
  const columnCounts = useMemo(() => (collapsed ? countByColumn(collapsed) : {}), [collapsed]);
  const display = useMemo(
    () => {
      if (!collapsed) return null;
      const shown = sortForDisplay(applyTopN(collapsed, topN, offset));
      return { ...shown, nodes: [...shown.nodes, ...affiliateColumn] };
    },
    [collapsed, topN, offset, affiliateColumn]
  );
  // 読み込み中は選択を維持し、読み込み後は移動先の年度・基準にあるノードへ解決する。
  // 子の選択解除から古い年度の URL を push しないよう、描画と URL 同期にも解決済み ID を使う。
  const resolvedSelectedId = ready ? resolveSelection(selectedId, [...baseNodes, ...(display?.nodes ?? [])]) : selectedId;
  useEffect(() => {
    if (ready && resolvedSelectedId !== selectedId) setSelectedId(resolvedSelectedId);
  }, [ready, resolvedSelectedId, selectedId]);

  // 選択ノード（一覧のリンク・検索・URL から来る）が TopN の窓から溢れて図に無いときは、
  // その列の表示位置をノードが窓に入るところまで動かす。「図には出ていません」で止まらないようにする
  useEffect(() => {
    if (!resolvedSelectedId || !collapsed || !display) return;
    if (display.nodes.some(n => n.id === resolvedSelectedId)) return;
    const patch = offsetToReveal(collapsed, topN, offset, resolvedSelectedId);
    if (patch) setOffset(o => ({ ...o, ...patch }));
  }, [resolvedSelectedId, collapsed, display, topN, offset]);
  // 絞り込みの選択肢は共管（「内閣府及び厚生労働省」など）を分解した単独の省庁だけ。判定側（applyFilter）が共管を含めて残す
  const ministries = useMemo(() => (ready ? atomicMinistryOptions(baseNodes.filter(n => n.details.column === 'ministry').map(n => n.name)) : []), [ready, baseNodes]);

  // URL 同期
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams();
    if (contractsView) params.set('v', 'contracts');
    params.set('year', String(contractsView ? contractYear : year));
    if (!contractsView) params.set('b', effectiveBasis);
    // 年度による一時的な非表示を、ユーザーが列を隠した設定として保存しない。
    if (!contractsView) params.set('cols', serializeColumns(visibleColumns));
    for (const c of UNIFIED_COLUMNS) {
      if (topN[c] !== undefined) params.set(`t${COL_KEY[c]}`, String(topN[c]));
      if (offset[c]) params.set(`o${COL_KEY[c]}`, String(offset[c]));
    }
    if (resolvedSelectedId) params.set('sel', resolvedSelectedId);
    if (fontPxOverride !== null) params.set('fs', String(fontPxOverride));
    if (flowScale !== FLOW_SCALE_DEFAULT) params.set('th', String(Number((flowScale * FLOW_SCALE_BASE).toFixed(8))));
    params.set('ld', labelDensity);
    serializeFilter(params, filter);
    if (filterOpen) params.set('ffp', '1');
    const next = `?${params.toString()}`;
    if (next !== window.location.search) window.history.replaceState(null, '', next);
  }, [ready, contractsView, contractYear, year, effectiveBasis, visibleColumns, topN, offset, resolvedSelectedId, fontPxOverride, flowScale, labelDensity, filter, filterOpen]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setContractsView(isContracts(params));
      setContractYear(contractYearFromParams(params));
      const restoredYear = yearFromParams(params);
      setYear(restoredYear);
      setBasis(basisFromParams(restoredYear, params));
      setVisibleColumns(columnsFromParams(params));
      setTopN(parsePerColumn(params, 't'));
      setOffset(parsePerColumn(params, 'o'));
      setSelectedId(params.get('sel'));
      setFontPxOverride(Number(params.get('fs')) || null);
      setFlowScale(parseFlowScale(params.get('th')));
      setLabelDensity(params.get('ld') === 'major' ? 'major' : 'all');
      setFilter(filterFromParams(params));
      setFilterOpen(params.get('ffp') === '1');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const selectNode = useCallback(
    (id: string | null) => {
      if (id === selectedId) return;
      const params = new URLSearchParams(window.location.search);
      if (id) params.set('sel', id);
      else params.delete('sel');
      window.history.pushState(null, '', `?${params.toString()}`);
      setSelectedId(id);
    },
    [selectedId]
  );

  if (contractsView ? contracts === undefined : (loading && !graph) || affiliates === undefined) return <LoadingSpinner fullscreen />;
  if (error && !graph && !contractsView) return <CenterMessage text={error} error />;
  if ((!graph && !contractsView) || !display || !collapsed || !split) return <CenterMessage text="データを取得できませんでした" error />;

  const metadata = contractsView ? null : graph?.metadata;
  const shownYear = contractsView ? contractYear : year;
  const notes = contractsView
    ? ['物品・役務の契約だけです。工事と、交通局・水道局・病院局の契約は含みません。金額は契約期間全体の額で、予算の額とは比べられません。', ...(contractYear === 2026 ? ['2026年度は途中までです。'] : contractYear === 2024 ? ['2024年度には、20年分の契約1件（190.03億円）が入っています。'] : [])]
    : metadata?.notes ?? [];
  /** 予算の図と契約の図では、点も条件も別なので引き継がない */
  const switchView = (next: boolean) => {
    if (next === contractsView) return;
    setContractsView(next);
    setSelectedId(null);
    setOffset({});
    setFilter(UNIFIED_FILTER_DEFAULT);
  };
  const summary = !metadata ? `${contractYear}年度の物品・役務の契約 / 図の合計 ${formatBudgetFromYen(collapsed.nodes.reduce((s, n) => s + (n.details.column === 'award' ? n.value : 0), 0))} / データを取り込んだ日：${DATA_IMPORTED_ON}` : `${metadata.budgetYear}年度 ${metadata.basisLabel} / 全会計の${effectiveBasis === 'settlement' ? '歳出の' : ''}合計 ${formatBudgetFromYen(metadata.totals.gross)}（会計の間の繰入れなど、重なる分を含む） / データを取り込んだ日：${DATA_IMPORTED_ON}`;

  const settingsPanel = (placement: 'top-right' | 'top-auto') => (
    <UnifiedSettings
      placement={placement}
      fontPx={fontPx}
      onFontPxChange={setFontPx}
      defaultFontPx={autoFontPx}
      flowScale={flowScale}
      onFlowScaleChange={setFlowScale}
      labelDensity={labelDensity}
      onLabelDensityChange={setLabelDensity}
      visibleColumns={effectiveColumns}
      availableColumns={contractsView ? [] : availableColumns}
      onVisibleColumnsChange={columns => setVisibleColumns(previous => UNIFIED_COLUMNS.filter(c =>
        availableColumns.includes(c) ? columns.includes(c) : previous.includes(c)))}
      summary={summary}
    />
  );
  return (
    <>
    <AppHeader position="fixed" current="/budget-sankey">
      {contractsView ? <ContractsHelp /> : <UnifiedHelp documents={metadata?.documents ?? []} />}
      {!contractsView && <UnifiedBasisSelect value={effectiveBasis} available={basesOf(year)} onChange={setBasis} />}
      <UnifiedViewSelect
        visibleColumns={contractsView ? visibleColumns : effectiveColumns}
        availableColumns={availableColumns}
        onChange={(_preset, columns) => { switchView(false); setVisibleColumns(columns); }}
        contracts={contractsView}
        onContracts={() => switchView(true)}
      />
      <YearSelect value={String(shownYear)} onChange={y => {
        (contractsView ? setContractYear : setYear)(Number(y));
        setOffset({});
      }} years={contractsView ? CONTRACT_YEARS : AVAILABLE_YEARS} />
    </AppHeader>
    <h1 className="sr-only">{contractsView ? '札幌市の契約の流れ' : '札幌市の予算の流れ'}</h1>
    <div className="fixed inset-x-0 bottom-0 top-[var(--app-header-h)] overflow-hidden bg-background">
      <UnifiedSankeyChart
        key={contractsView ? `contracts-${contractYear}` : `${year}-${effectiveBasis}`}
        nodes={display.nodes}
        links={display.links}
        browseNodes={browseNodes}
        browseLinks={collapsed.links}
        splitGraph={split}
        filteredNodes={filteredNodes}
        appliedFilter={deferredFilter}
        visibleColumns={effectiveColumns}
        ministries={ministries}
        selectedId={resolvedSelectedId}
        onSelect={selectNode}
        filter={filter}
        onFilterChange={setFilter}
        filterOpen={filterOpen}
        onToggleFilterOpen={() => setFilterOpen(v => !v)}
        searchTrailing={wideControls ? settingsPanel('top-right') : undefined}
        sidePanelTopOffset={wideControls && controlsBottom > 0 ? controlsBottom + SIDE_PANEL_GAP_PX : undefined}
        fontPx={fontPx}
        flowScale={flowScale}
        labelDensity={labelDensity}
        budgetYear={shownYear}
        affiliateYear={affiliateYearFor(year)}
        contractView={contractsView ? { labels: CONTRACT_COLUMN_LABELS, filterFields: <ContractFilterFields filter={filter} onFilterChange={setFilter} bureaus={ministries} /> } : undefined}
        basisMeasureLabel={UNIFIED_BASIS_MOF_MEASURE[effectiveBasis]}
        rsMeasureLabel={metadata?.rsMeasureLabel}
        basis={effectiveBasis}
      />
      {/* 表示数のコントロールパネル。sm 以上は左上（検索・表示設定は右上）。
          sm 未満では右上の 1 ボタンに表示設定と一緒に畳み、押すと下に縦に開く */}
      {!wideControls && <div className="absolute right-3 top-3 z-30">
        <Button
          variant="outline"
          size="icon"
          aria-label="表示数と表示設定"
          aria-expanded={mobileControlsOpen}
          onClick={() => setMobileControlsOpen(v => !v)}
          className={cn('border-mirai-border', mobileControlsOpen ? 'bg-mirai-surface text-mirai-text' : 'text-mirai-text-subtle')}
        >
          <SlidersHorizontal className="size-[18px]" aria-hidden="true" />
        </Button>
      </div>}
      <div ref={controlsRowRef} className={cn('pointer-events-none absolute right-3 top-14 z-30 flex-col items-end gap-2 sm:left-3 sm:right-auto sm:top-[2px] sm:flex sm:max-w-[calc(100%-372px)] xl:max-w-[calc(100%-356px)] 2xl:max-w-[calc(100%-372px)] sm:flex-row sm:items-start xl:w-[calc(100%-356px)] 2xl:w-[calc(100%-372px)]', mobileControlsOpen ? 'flex' : 'hidden')}>
        <UnifiedControls labels={contractsView ? CONTRACT_COLUMN_LABELS : undefined} visibleColumns={contractsView ? ['award'] : effectiveColumns} topN={topN} offset={offset} columnCounts={columnCounts} onTopNChange={setTopN} onOffsetChange={setOffset} />
        {!wideControls && settingsPanel('top-right')}
      </div>

      {loading && <div className="absolute left-1/2 top-3 z-40 -translate-x-1/2 rounded bg-card px-3 py-1 text-xs text-mirai-text-muted shadow-xs">読み込み中…</div>}
      {!contractsView && affiliates === null && <div role="status" className="absolute bottom-3 left-3 z-10 rounded bg-card px-3 py-1 text-xs text-mirai-text-muted shadow-xs">出資団体のデータを読み込めませんでした。</div>}
      {/* 骨格予算など、年度を比べるときの注意。元の図の「要求→査定」の注記と同じ位置に出す */}
      {notes.length > 0 && (
        <div role="note" className="pointer-events-none absolute bottom-3 right-16 z-10 w-max max-w-[min(21rem,calc(100%-8rem))] rounded bg-stance-neutral-badge-bg px-3 py-1 text-[11px] leading-relaxed text-stance-neutral shadow-xs">
          {notes.join(' ')}
        </div>
      )}
    </div>
    </>
  );
}
