'use client';

/**
 * 統合ビューの描画（自前 SVG）。
 *
 * `/mof-sankey` の SankeyChart（パン・ズーム・ミニマップ・検索・フィルタ・左ドックのサイドパネル）を
 * 列が可変な統合グラフ向けに作り直したもの。配置計算は `app/lib/mof-sankey-layout.ts` を共有する。
 * 図に出すノード（nodes/links）は TopN で絞ったもの、サイドパネルの一覧（browseNodes/browseLinks）は
 * 絞る前のものを受け取る。
 *
 * 2026-12-26 札幌市版に改造: 国のデータを API で引く部分（政策評価・事業概要・支出先・契約・保険料・AI ナビ）を外し、
 * 事業の詳細は CityProgramSection で出す。落札の列は、データが無いため表示されない。支出先の列には出資団体（決算の支払い）を並べ、担当局と点線で結ぶ。
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { computeMOFSankeyLayout, mofRibbonPath, type MOFLayoutLink, type MOFLayoutNode } from '@/app/lib/mof-sankey-layout';
import { MAJOR_EXPENSE_NAMES, PURPOSE_NAMES, UNIFIED_LAYOUT, unifiedNodeColor } from '@/app/lib/unified-budget/constants';
import { cityColumns, cityRelatedIds } from '@/app/lib/unified-budget/city-accounts';
import { formatMinistryShare, ministryShares } from '@/app/lib/unified-budget/ministry-shares';
import { selectionPan, type SelectionAnchor } from '@/app/lib/unified-budget/selection-viewport';
import { columnIndex } from '@/app/lib/unified-budget/transform';
import { twinConnectorPath, twinConnectors, type TwinConnector } from '@/app/lib/unified-budget/twin-connectors';
import { UNIFIED_COLUMNS, unifiedColumnLabels, UNIFIED_ACCOUNT_TYPE_LABELS, UNIFIED_PROGRAM_KIND_LABELS, type UnifiedAccountType, type UnifiedBasis, type UnifiedColumn } from '@/types/unified-budget';
import { hasActiveUnifiedFilter, UNIFIED_FILTER_DEFAULT, type UnifiedViewDetails, type UnifiedViewFilter, type UnifiedViewNode } from '@/types/unified-budget-view';
import type { LabelDensity } from '@/types/mof-hierarchy';
import type { SankeyLink } from '@/types/sankey';
import { formatBudgetFromYen } from '@/client/lib/formatBudget';
import { FLOW_SCALE_BASE, FLOW_SCALE_DEFAULT } from '@/client/lib/unified-flow-scale';
import { UnifiedSearch } from './UnifiedSearch';
import type { ReactNode } from 'react';
import { UnifiedFilterFields } from './UnifiedFilterFields';
import { SidePanelChrome, SIDE_PANEL_INSET } from '@/client/components/SidePanelChrome';
import { MinimapOverlay } from '@/client/components/SankeySvg/MinimapOverlay';
import { useSidePanel } from '@/client/hooks/useSidePanel';
import { testId } from '@/client/lib/testId';
import { ChevronLeft, ChevronRight, Maximize, Minus, Plus, X, type LucideIcon } from 'lucide-react';
import { affiliateConnectors, withAffiliates } from '@/app/lib/unified-budget/affiliates';
import { CityAffiliateSection } from './CityAffiliateSection';
import { CityVendorSection } from './CityContractParts';
import { CityProgramSection } from './CityProgramSection';
import { FactRow } from './FactRow';
import { Button } from '@/components/ui/button';
import { isImeKey } from '@/client/lib/ime';
import { cn } from '@/lib/utils';
import { truncateName, Ellipsis } from './sankey-label';

export const LABEL_FONT_PX_DEFAULT = 13;

const labelSlot = (fontPx: number) => fontPx + 2;
const AGGREGATE_GAP = 14;
const ZOOM_MIN = 0.3;
/** 左上の検索クラスタが占める高さ（top 12px + 検索ボックス 34px + 余白 8px）。サイドパネルはこの下から始める */
const SEARCH_ROW_PX = 54; // sm 未満: 左上の検索ピルの行
const CONTROL_ROW_PX = 60; // sm 以上: 左上の表示数カード（1行）の行。詳細パネルはこの下から
const ZOOM_MAX = 4;
const ZOOM_STEP = 1.2;

/**
 * ポータルで body に出したもの（政策評価の詳細ダイアログ・ホバーカードなど）のイベントも、React では
 * コンポーネントの親であるこの図まで伝わる。図の DOM の外から来たホイール・ドラッグでズーム・パンしない
 */
const fromPortal = (e: React.SyntheticEvent) => !e.currentTarget.contains(e.target as Node);

const PANEL_ROW_LIMIT = 300;

export function UnifiedSankeyChart({
  nodes,
  links,
  browseNodes,
  browseLinks,
  splitGraph,
  filteredNodes,
  appliedFilter,
  visibleColumns,
  ministries,
  selectedId,
  onSelect,
  filter,
  onFilterChange,
  filterOpen,
  onToggleFilterOpen,
  fontPx = LABEL_FONT_PX_DEFAULT,
  flowScale = FLOW_SCALE_DEFAULT,
  labelDensity = 'all',
  budgetYear,
  affiliateYear,
  basisMeasureLabel,
  rsMeasureLabel,
  basis,
  contractView,
  searchTrailing,
  sidePanelTopOffset,
}: {
  nodes: UnifiedViewNode[];
  links: SankeyLink[];
  browseNodes: UnifiedViewNode[];
  browseLinks: SankeyLink[];
  /** 局を会計ごとに分けたグラフ。選択に連なる筋と金額の計算に使う（city-accounts.ts） */
  splitGraph: { nodes: UnifiedViewNode[]; links: SankeyLink[] };
  /** 図に反映済みの条件と、列を畳む前の内訳。入力欄の filter は反映待ちの場合がある。 */
  filteredNodes: UnifiedViewNode[];
  appliedFilter: UnifiedViewFilter;
  visibleColumns: UnifiedColumn[];
  ministries: string[];
  onSelect: (id: string | null) => void;
  selectedId: string | null;
  filter: UnifiedViewFilter;
  onFilterChange: (next: UnifiedViewFilter) => void;
  filterOpen: boolean;
  onToggleFilterOpen: () => void;
  /** 検索ピルの右に並べる道具（表示設定の歯車）。sm 以上で使う */
  searchTrailing?: ReactNode;
  /** 詳細パネルの上端（px）。左上に置いたコントロール行の実高さをページ側で測って渡す。未指定なら固定値 */
  sidePanelTopOffset?: number;
  fontPx?: number;
  flowScale?: number;
  labelDensity?: LabelDensity;
  budgetYear: number;
  /** 出資団体の列の決算の年度。予算の年度と違うことがある */
  affiliateYear: number;
  /** 列見出しに添える基準名（当初予算 / 補正後（改予算額） / 支出済額）。無ければ当初予算 */
  basisMeasureLabel?: string;
  /** 列見出しに添える RS事業側の測定量（当初予算 / 当初＋補正 / 執行額）。無ければ年度種別から推定 */
  rsMeasureLabel?: string;
  basis: UnifiedBasis;
  /** 札幌市版: 「契約（局→事業者）」の図のときの、列名と絞り込みの欄。金額は契約の額 */
  contractView?: { labels: Record<UnifiedColumn, string>; filterFields: ReactNode };
}) {
  const columnLabels = contractView?.labels ?? unifiedColumnLabels(basis);
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 1900, height: 900 });
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setViewport({ width: el.clientWidth, height: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const MINIMAP_W = 200;
  const [showMinimap, setShowMinimap] = useState(false);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const minimapDragging = useRef(false);
  // 既定幅 520px・上限 960px（sm 未満はボトムシートになり幅は使わない）。上端はコントロール行の下
  const sidePanel = useSidePanel({ side: 'left', viewportWidth: viewport.width, defaultWidth: 520, maxWidth: 960 });
  const panelTop = sidePanelTopOffset ?? (viewport.width >= 640 ? CONTROL_ROW_PX : SEARCH_ROW_PX);
  // 横向きでは件数の操作欄の下に見出しさえ入らない場合がある。図はシートを畳んで操作する。
  const fullHeightSheet = viewport.width > viewport.height && viewport.height - panelTop - SIDE_PANEL_INSET < 300;
  const sheetMode = fullHeightSheet ? 'full' : viewport.width < 640 ? 'adjustable' : undefined;
  // シートを表示している間、図の横幅は狭めない。
  const panelOpenWidth =
    selectedId !== null && !sidePanel.collapsed && !sheetMode ? sidePanel.effectiveWidth + SIDE_PANEL_INSET * 2 : 0;
  const [isEditingZoom, setIsEditingZoom] = useState(false);
  const [zoomInputValue, setZoomInputValue] = useState('');
  const panStart = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ distance: number; zoom: number; worldX: number; worldY: number } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const width = Math.max(viewport.width, 1300) * Math.max(1, fontPx / LABEL_FONT_PX_DEFAULT);
  const [hovered, setHovered] = useState<MOFLayoutNode<UnifiedViewDetails> | null>(null);
  const [hoveredLink, setHoveredLink] = useState<MOFLayoutLink<UnifiedViewDetails> | null>(null);
  const [hoveredTwin, setHoveredTwin] = useState<TwinConnector<MOFLayoutNode<UnifiedViewDetails>> | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  /**
   * 最後にタッチした時刻。スマホのブラウザはタップのあとに疑似の mouseenter/mousemove を送り、
   * 別の場所をタップするまで mouseleave が来ないので、タップ直後のホバーは無視する（ツールチップが残らないように）
   */
  const touchAt = useRef(-Infinity);
  const isTouchEmulated = () => performance.now() - touchAt.current < 1500;
  /** マウスのときだけ呼ぶホバーの処理 */
  const mouseOnly = <E,>(handler: (e: E) => void) => (e: E) => { if (!isTouchEmulated()) handler(e); };

  /** 表示列 → 図の列番号（畳んだ列を詰める） */
  const displayColumnIndex = useMemo(() => {
    const ordered = UNIFIED_COLUMNS.filter(c => visibleColumns.includes(c));
    return new Map<UnifiedColumn, number>(ordered.map((c, i) => [c, i]));
  }, [visibleColumns]);
  const orderedVisible = useMemo(() => UNIFIED_COLUMNS.filter(c => visibleColumns.includes(c)), [visibleColumns]);

  const related = useMemo(() => {
    if (!selectedId) return null;
    if (!nodes.some(n => n.id === selectedId)) return null;
    return withAffiliates(cityRelatedIds({ nodes, links }, splitGraph, selectedId), selectedId, nodes);
  }, [selectedId, links, nodes, splitGraph]);

  const hoveredRelated = useMemo(() => (hovered && !selectedId ? withAffiliates(cityRelatedIds({ nodes, links }, splitGraph, hovered.id), hovered.id, nodes) : null), [hovered, selectedId, links, nodes, splitGraph]);

  const visible = useMemo(() => ({ nodes, links }), [nodes, links]);

  const layout = useMemo(
    () =>
      computeMOFSankeyLayout<UnifiedViewDetails>(
        { nodes: visible.nodes, links: visible.links },
        {
          width,
          height: viewport.height,
          ...UNIFIED_LAYOUT,
        margin: { ...UNIFIED_LAYOUT.margin, top: UNIFIED_LAYOUT.margin.top + (viewport.width < 640 ? 50 : viewport.width < 1200 ? 40 : 0) },
          // 金額用の高さを確保し、ラベルの行間は別に足す。図の高さはパンで移動できる。
          flowScale: flowScale * FLOW_SCALE_BASE,
          minNodeSlot: labelDensity === 'all' ? labelSlot(fontPx) : 0,
          gapBefore: node => (node.id.startsWith('__others__') || node.id.startsWith('np-') ? AGGREGATE_GAP : 0),
          columnOf: node => displayColumnIndex.get(node.type as UnifiedColumn) ?? 0,
        }
      ),
    [visible, width, viewport.height, viewport.width, fontPx, flowScale, labelDensity, displayColumnIndex]
  );


  const minimapH = Math.round(MINIMAP_W * (layout.contentHeight / (width || 1)));

  useEffect(() => {
    if (!showMinimap) return;
    const canvas = minimapRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scaleX = MINIMAP_W / width;
    const scaleY = minimapH / layout.contentHeight;
    ctx.clearRect(0, 0, MINIMAP_W, minimapH);
    ctx.fillStyle = 'rgba(245,245,245,0.95)';
    ctx.fillRect(0, 0, MINIMAP_W, minimapH);
    for (const node of layout.nodes) {
      const color = unifiedNodeColor(node.details);
      ctx.fillStyle = color.startsWith('var(') ? getComputedStyle(container).getPropertyValue('--primary').trim() : color;
      ctx.fillRect(node.x * scaleX, node.y * scaleY, Math.max(1, node.width * scaleX), Math.max(0.5, node.height * scaleY));
    }
    const mX = -pan.x / zoom * scaleX;
    const mY = -pan.y / zoom * scaleY;
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mX, mY, container.clientWidth / zoom * scaleX, container.clientHeight / zoom * scaleY);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.08)';
    ctx.fillRect(mX, mY, container.clientWidth / zoom * scaleX, container.clientHeight / zoom * scaleY);
  }, [showMinimap, layout, width, minimapH, pan, zoom]);

  const minimapNavigate = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = minimapRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = MINIMAP_W / width;
      const scaleY = minimapH / layout.contentHeight;
      setPan({ x: container.clientWidth / 2 - (e.clientX - rect.left) / scaleX * zoom, y: container.clientHeight / 2 - (e.clientY - rect.top) / scaleY * zoom });
    },
    [width, minimapH, layout.contentHeight, zoom]
  );

  const columnX = useMemo(() => {
    const map = new Map<number, number>();
    for (const node of layout.nodes) map.set(node.column, node.x);
    return map;
  }, [layout]);
  /**
   * 列ごとのラベル最大文字数。隣の列の箱に届かない長さに収める。
   * 使える幅 = 次の列までの距離 − 箱の幅 − 余白。金額の括弧書き（"(30.04兆円)" ≒ 7em）を差し引き、
   * 残りを 1 文字 1em（和文）として数える。最右列は右余白いっぱいまで使える
   */
  const labelMaxChars = useMemo(() => {
    const xs = [...new Set(columnX.values())].sort((a, b) => a - b);
    const map = new Map<number, number>();
    for (const [index, x] of columnX) {
      const nextX = xs.find(v => v > x);
      const spanPx = (nextX ?? width) - x;
      const availableEm = (spanPx - UNIFIED_LAYOUT.nodeWidth - 16) / fontPx;
      map.set(index, Math.max(6, Math.min(18, Math.floor(availableEm - 7))));
    }
    return map;
  }, [columnX, width, fontPx]);
  /** 金額の帯が引けない 事業 → 事業(支出) の組。同じ事業だと分かるよう金額なしの点線でつなぐ */
  const twins = useMemo(() => twinConnectors(layout.nodes, layout.links), [layout]);
  /** 担当局 → 出資団体。予算の内訳ではないので、金額の帯にしない */
  const affiliateLines = useMemo(() => affiliateConnectors(layout.nodes), [layout]);
  const headerY = useMemo(() => Math.min(...layout.nodes.map(n => n.y), Number.POSITIVE_INFINITY) - 10, [layout.nodes]);
  const columnTotal = useMemo(() => {
    const map = new Map<number, number>();
    for (const node of layout.nodes) {
      if (node.details?.standalone) continue; // 擬似ノード（予算書外）は列の合計に混ぜない（会計〜項の合計が揃わなくなる）
      map.set(node.column, (map.get(node.column) ?? 0) + node.value);
    }
    return map;
  }, [layout]);
  const showsLabel = useCallback((node: MOFLayoutNode<UnifiedViewDetails>) => node.id === selectedId || labelDensity === 'all' || node.height >= labelSlot(fontPx), [selectedId, labelDensity, fontPx]);

  useEffect(() => {
    if (!selectedId) return;
    const exists = nodes.some(n => n.id === selectedId) || browseNodes.some(n => n.id === selectedId);
    if (!exists) onSelect(null);
  }, [selectedId, nodes, browseNodes, onSelect]);

  const ministryOptions = useMemo(() => [...ministries].sort((a, b) => a.localeCompare(b, 'ja')), [ministries]);

  const selectedNode = useMemo(() => layout.nodes.find(n => n.id === selectedId) ?? null, [layout.nodes, selectedId]);
  const selectedPanelNode = useMemo(() => {
    if (selectedNode) return { id: selectedNode.id, name: selectedNode.name, value: selectedNode.value, details: selectedNode.details as UnifiedViewDetails };
    return browseNodes.find(n => n.id === selectedId) ?? null;
  }, [selectedNode, browseNodes, selectedId]);
  const selectedDetails = selectedPanelNode?.details;
  const isBudgetAccount = selectedDetails?.column === 'account' && selectedDetails.revenueAmount !== undefined;

  const descendantColumns = useMemo(() => (selectedId ? cityColumns(splitGraph, selectedId, 'down') : new Map<UnifiedColumn, UnifiedViewNode[]>()), [splitGraph, selectedId]);
  const ancestorColumns = useMemo(() => (selectedId ? cityColumns(splitGraph, selectedId, 'up') : new Map<UnifiedColumn, UnifiedViewNode[]>()), [splitGraph, selectedId]);
  const relatedColumnList = useMemo(() => {
    const merged = new Map<UnifiedColumn, UnifiedViewNode[]>();
    for (const [column, items] of ancestorColumns) merged.set(column, items);
    for (const [column, items] of descendantColumns) merged.set(column, items);
    return UNIFIED_COLUMNS.filter(c => merged.has(c)).map(column => ({ column, items: merged.get(column) ?? [] }));
  }, [ancestorColumns, descendantColumns]);
  const shares = useMemo(() => ministryShares(
    selectedPanelNode, filteredNodes, browseLinks, orderedVisible, relatedColumnList,
  ), [selectedPanelNode, filteredNodes, browseLinks, orderedVisible, relatedColumnList]);
  const compactMinistry = viewport.width < 640 && shares.length > 0;
  const [expandedMinistry, setExpandedMinistry] = useState<string | null>(null);
  const isIndividualProject = !!selectedDetails &&
    (selectedDetails.column === 'program' || selectedDetails.column === 'program-spending') &&
    (!selectedDetails.kind || selectedDetails.kind === 'rs') &&
    !selectedDetails.aggregated && selectedDetails.projectId !== undefined;
  useEffect(() => {
    const onTouch = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touchAt.current = performance.now();
      if (e.type !== 'pointerdown') return;
      // タッチし始めたら出ているツールチップを閉じる
      setHovered(null);
      setHoveredLink(null);
      setHoveredTwin(null);
      setPointer(null);
    };
    window.addEventListener('pointerdown', onTouch, true);
    window.addEventListener('pointerup', onTouch, true);
    return () => {
      window.removeEventListener('pointerdown', onTouch, true);
      window.removeEventListener('pointerup', onTouch, true);
    };
  }, []);
  /**
   * パネル上段（事実表・評価・事業の詳細群・集約の内訳）に出すものがあるか。支出先などは何も無いので、
   * 空の枠（余白と罫線だけの帯）を描かない
   */
  const hasOverview = !!selectedDetails && (
    !nodeFactsEmpty(selectedDetails)
    || (isIndividualProject && selectedDetails.projectId !== undefined)
    || !!selectedDetails.affiliate
    || !!selectedDetails.vendor
    || !!selectedDetails.aggregated
    || !!selectedDetails.aggregatedTop?.length
  );
  const tabs = useMemo(() => {
    const items: { id: string; label: string; count?: number }[] = relatedColumnList.map(t => ({ id: t.column, label: columnLabels[t.column], count: t.items.length }));
    return items;
  }, [relatedColumnList, columnLabels]);
  const [searchSheetKey, setSearchSheetKey] = useState(0);
  const [panelTab, setPanelTab] = useState<string | null>(null);
  const activeTab = tabs.some(t => t.id === panelTab) ? panelTab : shares[0]?.column ?? tabs[0]?.id ?? null;
  const activeRows = relatedColumnList.find(t => t.column === activeTab);
  const share = shares.find(s => s.column === activeTab);
  /** 歳入と歳出は会計でだけつながる。会計より先の組み合わせの額は按分なので、実際の充当額と読ませない */
  const revenueSplitNote = activeTab === 'revenue' && selectedDetails && selectedDetails.column !== 'account'
    ? 'この額は、会計の歳入を支出の割合で割り振った計算上の値です。どの収入がここに使われたかを示すものではありません。'
    : selectedDetails?.column === 'revenue' && activeTab && activeTab !== 'account'
      ? 'この額は、この収入を会計の支出の割合で割り振った計算上の値です。実際に使われた先を示すものではありません。' : null;
  const filtered = hasActiveUnifiedFilter(appliedFilter);
  const warnAboutProjectFilter = share && !selectedDetails?.rsMinistry && (!appliedFilter.showNonRs
    || hasActiveUnifiedFilter({ ...appliedFilter, ministries: [], accountTypes: [] }));
  const stackShare = share && !compactMinistry && sidePanel.effectiveWidth < 320;
  const detailsRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (detailsRef.current) detailsRef.current.scrollTop = 0;
  }, [selectedId]);
  const tabPanelRef = useRef<HTMLDivElement>(null);
  // 以前のスクロール位置に新しい分母の割合だけが残らないよう、範囲の変更時は説明を見せる。
  useLayoutEffect(() => {
    if (share?.column && tabPanelRef.current) tabPanelRef.current.scrollTop = 0;
  }, [selectedId, activeTab, share?.column, share?.total, appliedFilter]);
  /** パネルのタブの1行。クリックで図のノードを選ぶ */
  const renderPanelRow = (item: UnifiedViewNode) => (
    <div key={item.id} className="relative flex w-full items-baseline gap-1 border-b border-border py-1.5">
      <Button variant="ghost" onClick={() => onSelect(item.id)}
        className={cn('flex h-auto min-w-0 flex-1 items-baseline justify-between gap-3 rounded-md px-1 py-0 text-left font-normal hover:bg-mirai-surface',
          stackShare && 'flex-col items-stretch gap-0.5')}>
        <span title={share ? item.name : undefined} className={cn('text-xs text-mirai-text-secondary',
          share ? 'line-clamp-2 min-w-0 whitespace-normal break-all' : 'truncate')}>{item.name}</span>
        <span className="flex shrink-0 items-baseline justify-end gap-2 text-[11px] tabular-nums text-mirai-text-muted">
          <span>{formatBudgetFromYen(item.value)}</span>
          {share && <span className="w-[5.5em] text-right text-xs font-semibold text-primary-accent">{formatMinistryShare(item.value, share.total)}</span>}
        </span>
      </Button>
      {share && <span aria-hidden className="pointer-events-none absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-mirai-surface">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${100 * Math.round(item.value) / share.total}%` }} />
      </span>}
    </div>
  );
  const zoomRef = useRef(1);
  useLayoutEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  const zoomAt = useCallback((factor: number, anchorX: number, anchorY: number) => {
    const prev = zoomRef.current;
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, prev * factor));
    if (next === prev) return;
    zoomRef.current = next;
    setZoom(next);
    setPan(p => ({ x: anchorX - (anchorX - p.x) * (next / prev), y: anchorY - (anchorY - p.y) * (next / prev) }));
  }, []);
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (fromPortal(e) || (e.target as HTMLElement).closest('[data-pan-disabled="true"]')) return;
      const rect = containerRef.current?.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, rect ? e.clientX - rect.left : 0, rect ? e.clientY - rect.top : 0);
    },
    [zoomAt]
  );
  const zoomFromButton = useCallback((factor: number) => zoomAt(factor, (containerRef.current?.clientWidth ?? 0) / 2, (containerRef.current?.clientHeight ?? 0) / 2), [zoomAt]);

  const selectionAnchor = useMemo<SelectionAnchor | null>(() => selectedNode ? ({
    id: selectedNode.id, x: selectedNode.x + selectedNode.width / 2,
    y: selectedNode.y + selectedNode.height / 2,
  }) : null, [selectedNode]);
  useLayoutEffect(() => {
    if (!selectionAnchor || viewport.height <= 0) return;
    setPan(p => selectionPan({ pan: p, zoom: zoomRef.current, current: selectionAnchor,
      width: viewport.width, height: viewport.height, panelWidth: panelOpenWidth }));
  }, [selectionAnchor, viewport.width, viewport.height, panelOpenWidth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !isImeKey(e)) onSelect(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSelect]);

  const amountLabel = '予算額';
  /** 執行年度（支出先まで繋がる年度）か。事業(支出)ノードがあれば執行年度 */
  const isExecutionYear = useMemo(() => nodes.some(n => n.details.column === 'program-spending'), [nodes]);
  /** 歳入列の測定量。歳入は選んだ基準のデータが無い年度は当初予算に戻るので、ノードが持つ実際の基準で表示する */
  const revenueMeasure = useMemo(() => {
    const basis = nodes.find(n => n.details.column === 'revenue')?.details.revenueBasis;
    return basis === 'settlement' ? '決算（収納済額）' : basis === 'supplementary' ? '補正後予算' : '当初予算';
  }, [nodes]);
  /**
   * 列見出し。事業〜支出先は「何年度の・何の額か」で混乱しやすいので年度と測定量を添える
   * （事業_2024 予算現額 / 事業(支出)_2024 支出額 / 支出先_2024）。会計〜目は選んだ基準（当初・補正後・決算など）の MOF の額
   */
  const columnHeader = (column: UnifiedColumn): { label: string; measure?: string } => {
    const base = columnLabels[column];
    if (contractView) return { label: `${base}_${budgetYear}`, measure: '契約の金額' };
    if (column === 'revenue') return { label: `${base}_${budgetYear}`, measure: `${revenueMeasure}・会計間の繰入含む` };
    if (column === 'program') {
      const measure = rsMeasureLabel ?? (isExecutionYear ? '歳出予算現額' : '当初予算');
      return { label: `${base}_${budgetYear}`, measure };
    }
    if (column === 'program-spending') return { label: `${base}_${budgetYear}`, measure: '支出額' };
    if (column === 'recipient') return { label: `${base}_${affiliateYear}`, measure: '団体の決算・左の額の内訳ではない' };
    if (column === 'award') return isExecutionYear
      ? { label: `${base}`, measure: '支出額のうち落札と照合できた分' }
      : { label: `${base}_${budgetYear}`, measure: '前年度の契約から推定・税込の落札価格（事業の予算まで）' };
    return { label: `${base}_${budgetYear}`, measure: basisMeasureLabel ?? '当初予算' };
  };

  const selectedMeasure = selectedDetails ? columnHeader(selectedDetails.column).measure : undefined;
  const compactHeaders = width / Math.max(1, columnX.size) < 230;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden"
      onWheel={handleWheel}
      style={{ cursor: isPanning ? 'grabbing' : 'grab', touchAction: 'none' }}
      onPointerDown={e => {
        if (e.pointerType !== 'touch' || fromPortal(e) || (e.target as Element).closest('[data-pan-disabled="true"]')) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const points = [...touches.current.values()];
        if (points.length === 1) {
          panStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
          dragged.current = false;
          setIsPanning(true);
        } else if (points.length === 2) {
          const [a, b] = points;
          const rect = e.currentTarget.getBoundingClientRect();
          pinchStart.current = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: zoomRef.current,
            worldX: ((a.x + b.x) / 2 - rect.left - pan.x) / zoomRef.current,
            worldY: ((a.y + b.y) / 2 - rect.top - pan.y) / zoomRef.current };
          dragged.current = true;
        }
      }}
      onPointerMove={e => {
        if (e.pointerType !== 'touch' || !touches.current.has(e.pointerId)) return;
        touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const points = [...touches.current.values()];
        if (points.length >= 2 && pinchStart.current) {
          const [a, b] = points;
          const start = pinchStart.current;
          const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, start.zoom * Math.hypot(a.x - b.x, a.y - b.y) / start.distance));
          const rect = e.currentTarget.getBoundingClientRect();
          zoomRef.current = next;
          setZoom(next);
          setPan({ x: (a.x + b.x) / 2 - rect.left - start.worldX * next, y: (a.y + b.y) / 2 - rect.top - start.worldY * next });
        } else if (panStart.current) {
          const start = panStart.current;
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 3) dragged.current = true;
          setPan({ x: start.panX + e.clientX - start.x, y: start.panY + e.clientY - start.y });
        }
      }}
      onPointerUp={e => {
        if (e.pointerType !== 'touch') return;
        touches.current.delete(e.pointerId);
        pinchStart.current = null;
        const remaining = [...touches.current.values()][0];
        panStart.current = remaining ? { ...remaining, panX: pan.x, panY: pan.y } : null;
        if (!remaining) setIsPanning(false);
      }}
      onPointerCancel={() => {
        touches.current.clear();
        pinchStart.current = null;
        panStart.current = null;
        setIsPanning(false);
      }}
      onMouseDown={e => {
        if (fromPortal(e) || (e.target as HTMLElement).closest('[data-pan-disabled="true"]')) return;
        panStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
        dragged.current = false;
        setIsPanning(true);
      }}
      onMouseMove={e => {
        if (!panStart.current) return;
        if (Math.abs(e.clientX - panStart.current.x) > 3 || Math.abs(e.clientY - panStart.current.y) > 3) dragged.current = true;
        setPan({ x: panStart.current.panX + (e.clientX - panStart.current.x), y: panStart.current.panY + (e.clientY - panStart.current.y) });
      }}
      onMouseUp={() => {
        panStart.current = null;
        setIsPanning(false);
      }}
      onClick={e => {
        if (dragged.current) return;
        if ((e.target as HTMLElement).closest('[data-pan-disabled="true"]')) return;
        onSelect(null);
      }}
      onMouseLeave={() => {
        panStart.current = null;
        setIsPanning(false);
        setHovered(null);
      }}
    >
      <svg data-testid={testId('unified-canvas')} width={width} height={layout.contentHeight} style={{ position: 'absolute', left: pan.x, top: pan.y, display: 'block', transform: `scale(${zoom})`, transformOrigin: '0 0' }} role="img" aria-label={contractView ? '局・区から契約の決め方を経て事業者に至る札幌市の契約の流れ' : '歳入から会計・所管・項・目を経て事業に至る札幌市の予算の流れと、市の出資団体への支払い'}>
        <g>
          {orderedVisible.map(column => {
            const index = displayColumnIndex.get(column) ?? 0;
            const x = columnX.get(index);
            if (x === undefined) return null;
            const { label, measure } = columnHeader(column);
            return (
              <g key={column}>
                <text x={x} y={headerY - (compactHeaders ? 28 : 16)} fontSize={12} fontWeight={700} style={{ fill: 'var(--mirai-text-secondary)' }}>
                  {label}
                  {measure && (
                    <tspan x={compactHeaders ? x : undefined} dy={compactHeaders ? 14 : undefined}
                      fontSize={10} fontWeight={500} style={{ fill: 'var(--mirai-text-muted)' }}>
                      {` ${measure}`}
                    </tspan>
                  )}
                </text>
                <text x={x} y={headerY} fontSize={compactHeaders && column === 'program' ? 10 : 11} style={{ fill: 'var(--mirai-text-muted)' }}>
                  {formatBudgetFromYen(columnTotal.get(index) ?? 0)}
                </text>
              </g>
            );
          })}
        </g>

        <g>
          {layout.links.map((link, i) => {
            const offSelection = related !== null && !(related.has(link.source.id) && related.has(link.target.id));
            const offHover = hoveredRelated !== null && !(hoveredRelated.has(link.source.id) && hoveredRelated.has(link.target.id));
            const dim = offSelection || offHover;
            const isHovered = hoveredLink === link;
            // 落札との照合が推定（件名が似ているだけ）の帯は、薄く塗って点線で縁取る
            const estimated = link.inferred === 'procurement';
            const color = unifiedNodeColor(link.target.details);
            return (
              <path
                key={`${link.source.id}-${link.target.id}-${i}`}
                data-testid={testId('unified-link')}
                data-estimated={estimated || undefined}
                d={mofRibbonPath(link)}
                fill={color}
                opacity={dim ? 0.06 : isHovered ? 0.5 : estimated ? 0.16 : 0.28}
                {...(estimated ? { stroke: color, strokeWidth: 1, strokeDasharray: '4 3', strokeOpacity: dim ? 0.2 : 0.9 } : {})}
                style={{ cursor: 'default' }}
                onMouseEnter={mouseOnly((e: React.MouseEvent) => {
                  setHoveredLink(link);
                  setPointer({ x: e.clientX, y: e.clientY });
                })}
                onMouseMove={mouseOnly((e: React.MouseEvent) => setPointer({ x: e.clientX, y: e.clientY }))}
                onMouseLeave={() => {
                  setHoveredLink(null);
                  setPointer(null);
                }}
              />
            );
          })}
        </g>

        <g data-testid={testId('affiliate-lines')} pointerEvents="none">
          {affiliateLines.map(({ bureau, affiliate }) => {
            const active = related ?? hoveredRelated;
            const on = active !== null && active.has(bureau.id) && active.has(affiliate.id);
            return <path key={affiliate.id} d={twinConnectorPath(bureau, affiliate)} fill="none" stroke={unifiedNodeColor(affiliate.details)}
              strokeWidth={on ? 1.5 : 1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" opacity={on ? 0.9 : active ? 0.08 : 0.4} />;
          })}
        </g>

        <g data-testid={testId('unified-twin-connectors')}>
          {twins.map(twin => {
            const { program, spending } = twin;
            const offSelection = related !== null && !(related.has(program.id) && related.has(spending.id));
            const offHover = hoveredRelated !== null && !(hoveredRelated.has(program.id) && hoveredRelated.has(spending.id));
            const dim = offSelection || offHover;
            const d = twinConnectorPath(program, spending);
            return (
              <g key={`twin-${spending.id}`} data-testid={testId('unified-twin-connector')}
                onMouseEnter={mouseOnly((e: React.MouseEvent) => {
                  setHoveredTwin(twin);
                  setPointer({ x: e.clientX, y: e.clientY });
                })}
                onMouseMove={mouseOnly((e: React.MouseEvent) => setPointer({ x: e.clientX, y: e.clientY }))}
                onMouseLeave={() => {
                  setHoveredTwin(null);
                  setPointer(null);
                }}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={8} vectorEffect="non-scaling-stroke" />
                <path d={d} fill="none" stroke="var(--mirai-text-muted)" strokeWidth={hoveredTwin === twin ? 1.5 : 1}
                  strokeDasharray="4 3" vectorEffect="non-scaling-stroke" opacity={dim ? 0.15 : 0.8} pointerEvents="none" />
              </g>
            );
          })}
        </g>

        <g>
          {layout.nodes.map(node => {
            const details = node.details;
            const color = unifiedNodeColor(details);
            // 全列ともラベルは箱の右に出す（/sankey-svg と同じ）。先頭列だけ左に出すと 1 列だけ見え方が変わる
            const labelLeft = false;
            const labelX = node.x + node.width + 6;
            const centerY = node.y + node.height / 2;
            const offSelection = related !== null && !related.has(node.id);
            const offHover = hoveredRelated !== null && !hoveredRelated.has(node.id);
            const dim = offSelection || offHover;
            const isSelected = selectedId === node.id;
            const isCategory = !!details?.kind && details.kind !== 'rs';
            return (
              <g
                key={node.id}
                data-testid={testId('unified-node')}
                data-selected={isSelected ? 'true' : undefined}
                data-column={testId(details?.column ?? '')}
                onMouseEnter={mouseOnly((e: React.MouseEvent) => {
                  setHovered(node);
                  setPointer({ x: e.clientX, y: e.clientY });
                })}
                onMouseMove={mouseOnly((e: React.MouseEvent) => setPointer({ x: e.clientX, y: e.clientY }))}
                onMouseLeave={() => {
                  setHovered(null);
                  setPointer(null);
                }}
                onClick={e => {
                  if (dragged.current) return;
                  e.stopPropagation();
                  onSelect(selectedId === node.id ? null : node.id);
                }}
                style={{ cursor: 'pointer' }}
              >
                {isSelected && <rect
                  x={node.x - 4} y={centerY - Math.max(node.height + 8, fontPx * 1.6) / 2}
                  width={node.width + 8} height={Math.max(node.height + 8, fontPx * 1.6)}
                  rx={4} fill="none" stroke="var(--primary)" strokeWidth={2}
                  vectorEffect="non-scaling-stroke" pointerEvents="none"
                />}
                <rect
                  data-testid={testId('unified-node-body')}
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx={2}
                  fill={color}
                  opacity={dim ? 0.25 : 1}
                  stroke={isSelected ? 'var(--mirai-text)' : details?.kind === 'transfer' ? 'var(--mirai-text-muted)' : undefined}
                  strokeWidth={isSelected ? 1.5 : details?.kind === 'transfer' ? 1 : undefined}
                  strokeDasharray={!isSelected && details?.kind === 'transfer' ? '3 2' : undefined}
                />
                {showsLabel(node) && (
                  <text
                    data-testid={testId('unified-label')}
                    x={labelX}
                    y={centerY}
                    textAnchor={labelLeft ? 'end' : 'start'}
                    dominantBaseline="middle"
                    fontSize={fontPx}
                    fontWeight={isSelected ? 700 : details?.aggregated || isCategory ? 400 : 500}
                    fill={details?.aggregated ? 'var(--mirai-text-muted)' : isCategory ? 'var(--mirai-text-secondary)' : 'var(--mirai-text)'}
                    stroke="var(--card)"
                    strokeWidth={3 * fontPx / LABEL_FONT_PX_DEFAULT}
                    paintOrder="stroke"
                    opacity={dim ? 0.35 : 1}
                  >
                    {(() => {
                      const { text, truncated } = truncateName(node.name, labelMaxChars.get(node.column) ?? 12);
                      // 歳入と歳出の額が違う会計は、図の上で両方読めるように3行で出す（低い箱は隣と重なるため、従来の1行のまま）
                      if (!filtered && accountTotals(details, node.value) && node.height >= fontPx * 4) {
                        return accountTotals(details, node.value)!.map((line, i) => (
                          <tspan key={line} x={labelX} dy={i === 0 ? `${-fontPx * 1.3}` : fontPx * 1.3}>{i === 0 ? <>{text}{truncated && <Ellipsis fontPx={fontPx} />}</> : line}</tspan>
                        ));
                      }
                      return (
                        <>
                          {text}
                          {truncated && <Ellipsis fontPx={fontPx} />}
                          {` (${nodeAmountText(node.value, details)})`}
                        </>
                      );
                    })()}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      {nodes.length === 0 && filtered && (
        <div data-pan-disabled="true"
          className="absolute left-1/2 top-1/2 z-10 w-max max-w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-mirai-border bg-card p-4 text-center text-sm text-mirai-text-secondary">
          <p role="status">条件に合う項目がありません。</p>
          <p className="mt-1 text-xs">「絞込」で条件を変更してください。</p>
        </div>
      )}

      {/* 図のツールチップは詳細パネル（z-25）より下に置く。パネルの上にかぶさってパネルの中身を隠さないように */}
      {hovered && pointer && <UnifiedTooltip node={hovered} x={pointer.x} y={pointer.y} amountLabel={amountLabel} labels={columnLabels} affiliateYear={affiliateYear} />}
      {!hovered && hoveredTwin && pointer && <TwinConnectorTooltip twin={hoveredTwin} x={pointer.x} y={pointer.y} />}
      {!hovered && hoveredLink && pointer && <UnifiedLinkTooltip link={hoveredLink} x={pointer.x} y={pointer.y} />}
      {/* 検索クラスタ（検索・絞込・解除）。sm 未満は左上、sm 以上は右上（左上は表示数カードと設定） */}
      <div data-pan-disabled="true" className="absolute left-3 top-3 z-30 flex items-start gap-1.5 sm:top-[2px] sm:left-auto sm:right-3">
        <UnifiedSearch
          filterQuery={filter.nameQuery}
          nodes={browseNodes}
          onSelect={node => {
            // スマホで詳細を畳んだまま同じ案件を検索し直した場合も、シートを開いて見せる。
            if (sheetMode) setSearchSheetKey(key => key + 1);
            onSelect(node.id);
          }}
          filterOpen={filterOpen}
          onToggleFilter={onToggleFilterOpen}
          onApplyQuery={nameQuery => onFilterChange({ ...filter, nameQuery })}
          labels={columnLabels}
          target={contractView ? '事業者・局' : undefined}
          filterFields={contractView?.filterFields ?? <UnifiedFilterFields filter={filter} onFilterChange={onFilterChange} ministryOptions={ministryOptions} />}
          filterActive={hasActiveUnifiedFilter(filter)}
          // 解除 × は条件だけを戻す。表示オプション（ギア側）は保つ
          onClearFilter={() => onFilterChange({ ...UNIFIED_FILTER_DEFAULT, showNonRs: filter.showNonRs, includeCollapsedAccounts: filter.includeCollapsedAccounts })}
        />
        {searchTrailing}
      </div>
      {viewport.width < 640 && width * zoom > viewport.width && !filterOpen &&
        (selectedId === null || sidePanel.collapsed) && (
          <MobileColumnPicker columns={orderedVisible} labels={columnLabels} positions={columnX} zoom={zoom} panX={pan.x}
            move={x => setPan(previous => ({ x, y: previous.y }))} />
      )}

      {selectedId !== null && (
        <SidePanelChrome
          key={searchSheetKey}
          side="left"
          topOffset={panelTop}
          sheetMode={sheetMode}
          open={!sidePanel.collapsed}
          onToggle={sidePanel.toggleCollapsed}
          width={sidePanel.effectiveWidth}
          minWidth={200}
          maxWidth={960}
          onResizeStart={sidePanel.onResizeStart}
          isResizing={sidePanel.isResizing}
          onResetWidth={sidePanel.resetWidth}
          testId={testId('unified-side-panel')}
        >
          {selectedPanelNode && selectedDetails && (
            <div ref={detailsRef} role="region" aria-label={`${selectedPanelNode.name}の詳細`}
              className={cn('flex h-full flex-col', sheetMode ? 'overflow-y-auto' : 'overflow-hidden')}>
              <div className={cn('flex-shrink-0 border-b border-border p-3 sm:px-4', sheetMode ? 'py-1.5' : 'sm:pt-4', (isBudgetAccount || compactMinistry) && 'max-sm:py-1.5')}>
                <div className={cn('flex items-start justify-between gap-3', compactMinistry && 'items-center gap-1')}>
                  <div className={cn('min-w-0', (isBudgetAccount || compactMinistry) && 'max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-2')}>
                    <div className={cn('line-clamp-2 break-all text-sm font-semibold text-mirai-text sm:line-clamp-none', sheetMode && 'leading-tight')}>{selectedPanelNode.name}</div>
                    {/* 円単位の正確な額は改行せず同じ行の右に並べる（パネルが狭いときだけ折り返す） */}
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                      {isBudgetAccount && <span className="text-xs text-mirai-text-subtle">{selectedDetails.revenueBasis === 'settlement' ? '支出済歳出額' : '歳出予算額'}</span>}
                      {selectedDetails.column === 'program' && selectedDetails.kind === 'rs' && rsMeasureLabel && (
                        <span className="text-xs text-mirai-text-subtle">{rsMeasureLabel}</span>
                      )}
                      <span className="text-lg font-bold text-mirai-text">{nodeAmountText(selectedPanelNode.value, selectedDetails)}</span>
                      {selectedPanelNode.value !== 0 && <span className="hidden text-[11px] tabular-nums text-mirai-text-muted sm:inline">{Math.round(selectedPanelNode.value).toLocaleString()}円</span>}
                    </div>
                    {!selectedNode && <div className="mt-1 text-[11px] text-stance-neutral">表示数の上限から溢れている、または非表示の列にあるため図には出ていません</div>}
                  </div>
                  {compactMinistry && hasOverview && (
                    <Button variant="outline" size="xs" className="ml-auto" aria-expanded={expandedMinistry === selectedId}
                      aria-controls="ministry-overview" onClick={() => setExpandedMinistry(expandedMinistry === selectedId ? null : selectedId)}>
                      {columnLabels.ministry}情報
                    </Button>
                  )}
                  <Button variant="ghost" size="icon-sm" title="選択を解除" aria-label="選択を解除" onClick={() => onSelect(null)} className="shrink-0 text-mirai-text-muted hover:text-mirai-text">
                    <X />
                  </Button>
                </div>

                <div className={cn('mt-2 flex flex-wrap items-center gap-1.5', isBudgetAccount && 'max-sm:mt-1', compactMinistry && 'hidden')}>
                  <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium text-white" style={{ backgroundColor: unifiedNodeColor({ ...selectedDetails, aggregated: false }) }}>
                    {columnLabels[selectedDetails.column]}
                  </span>
                  {selectedDetails.kind && selectedDetails.kind !== 'rs' && (
                    <span className="whitespace-nowrap rounded-full bg-mirai-surface-muted px-2 py-0.5 text-[11px] font-medium text-mirai-text">{UNIFIED_PROGRAM_KIND_LABELS[selectedDetails.kind]}</span>
                  )}
                  {selectedDetails.aggregated && <span className="whitespace-nowrap rounded-full border border-mirai-border bg-card px-2 py-0.5 text-[11px] font-medium text-mirai-text-subtle">集約</span>}
                  {selectedDetails.accountType && (
                    <span className="whitespace-nowrap rounded-full bg-mirai-surface-muted px-2 py-0.5 text-[11px] font-medium text-mirai-text-secondary">{UNIFIED_ACCOUNT_TYPE_LABELS[selectedDetails.accountType]}</span>
                  )}
                  {/* RS府省庁・予算事業ID は事実表の 2 行を取らず、バッジ行に 1 行で添える。各項目の途中では折り返さない（「予算事業」「ID 7」に割れないように） */}
                  {(selectedDetails.rsMinistry || selectedDetails.projectId !== undefined) && (
                    <span className="flex min-w-0 flex-nowrap gap-x-2 whitespace-nowrap text-[11px] text-mirai-text-muted">
                      {selectedDetails.rsMinistry && <span className="min-w-0 truncate" title={selectedDetails.rsMinistry}>{selectedDetails.rsMinistry}</span>}
                    </span>
                  )}
                  {selectedDetails.sourceUrl && (
                    <a href={selectedDetails.sourceUrl} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-[11px] text-primary underline underline-offset-4 hover:text-primary-accent">
                      {selectedDetails.city ? `出典（${selectedDetails.city.sourceTitle} ${selectedDetails.city.page}ページ）` : basis === 'settlement' ? '決算の資料の出典' : '予算説明書の出典'}
                    </a>
                  )}
                </div>
              </div>

              {hasOverview && <>
              {/* 上段（事業概要・評価・推移・概算要求・外部の検査・基金）の高さの配分は画面の高さで決める。フル HD では 60% で、
                  意見を閉じた状態なら基金・外部の検査・概算要求の1行があってもスクロールしない。viewport.height はキャンバス領域の高さ
                  （窓の高さ − ヘッダー）。1366×768（約 700px）では 62% で上段を収め、720px 窓（約 650px）では下段のタブが数行しか見えなくなるので 50% に抑える。文字の大きさはラベル文字サイズ（fontPx）に連動して各セクションが決める */}
              <div id={compactMinistry ? 'ministry-overview' : undefined} hidden={compactMinistry && expandedMinistry !== selectedId}
                className={cn('overflow-y-auto p-4 pb-0', tabs.length > 0 ? 'flex-shrink-0' : 'min-h-0 flex-1', (isBudgetAccount || compactMinistry) && 'max-sm:pt-2')} style={{ maxHeight: tabs.length === 0 ? undefined : sheetMode ? '35%' : viewport.height >= 900 ? '60%' : viewport.height >= 760 ? '55%' : viewport.height >= 680 ? '62%' : '50%' }}>
                <NodeFacts details={selectedDetails} />
                {/* 事業（個別）: 事業の内容・当初予算の推移・予算の区分 */}
                {selectedDetails.city && !selectedDetails.aggregated && (
                  <CityProgramSection program={selectedDetails.city} year={budgetYear} bureau={selectedDetails.rsMinistry} settlement={basis === 'settlement'} />
                )}
                {selectedDetails.vendor && <CityVendorSection key={selectedPanelNode.id} vendor={selectedDetails.vendor} year={budgetYear} />}
                {selectedDetails.affiliate && <CityAffiliateSection affiliate={selectedDetails.affiliate} year={affiliateYear} />}
                {selectedDetails.aggregated && (
                  <div className="text-xs text-mirai-text-subtle">表示数から溢れた {selectedDetails.aggregatedCount?.toLocaleString()} 件</div>
                )}
                {selectedDetails.aggregatedTop && selectedDetails.aggregatedTop.length > 0 && (
                  <div className="mt-2 border-t border-border pt-2">
                    <div className="mb-1 text-[11px] text-mirai-text-muted">内訳（金額の大きい順）</div>
                    {selectedDetails.aggregatedTop.map(member => (
                      <Button key={member.id} variant="ghost" onClick={() => onSelect(member.id)} className="flex h-auto w-full justify-between gap-3 rounded-md px-1 py-0.5 text-left text-xs font-normal text-mirai-text-secondary hover:bg-mirai-surface">
                        <span className="truncate">{member.name}</span>
                        <span className="shrink-0 tabular-nums text-mirai-text-muted">{formatBudgetFromYen(member.amount)}</span>
                      </Button>
                    ))}
                    {(selectedDetails.aggregatedCount ?? 0) > selectedDetails.aggregatedTop.length && (
                      <div className="text-[11px] text-mirai-text-muted">ほか {((selectedDetails.aggregatedCount ?? 0) - selectedDetails.aggregatedTop.length).toLocaleString()} 件</div>
                    )}
                  </div>
                )}
                {/* 下端の余白（pb-0 の代わり）。事業のセクション群で終わるときは、最後の推移セクションが自前で余白を持つので付けない */}
                {!(isIndividualProject && selectedDetails.projectId !== undefined
                  && !selectedDetails.aggregated && !selectedDetails.aggregatedTop?.length) && <div className="h-3" />}
              </div>
              </>}

              {tabs.length > 0 && (
                <div className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', hasOverview && 'border-t border-border',
                  sheetMode && 'min-h-[min(100%,12rem)]')}>
                  <div role="tablist" className={cn('grid flex-shrink-0 grid-cols-4 border-b border-border px-1 sm:flex sm:overflow-x-auto',
                    compactMinistry && 'flex overflow-x-auto')}>
                    {tabs.map(({ id, label, count }) => (
                      <Button
                        key={id}
                        variant="ghost"
                        role="tab"
                        aria-selected={activeTab === id}
                        onClick={() => setPanelTab(id)}
                        className={cn(
                          'h-auto min-h-10 flex-1 whitespace-nowrap rounded-none border-b-2 px-1 py-1.5 text-[11px] font-bold hover:bg-transparent',
                          compactMinistry ? 'min-w-11 flex-[1_0_auto] flex-col gap-0 py-0.5'
                            : 'max-sm:min-w-0 max-sm:flex-col max-sm:gap-0 max-sm:whitespace-normal max-sm:py-0.5',
                          activeTab === id ? 'border-primary text-primary-accent' : 'border-transparent text-mirai-text-muted hover:text-mirai-text-subtle'
                        )}
                      >
                        {label}
                        {count !== undefined && <span className={cn('font-normal', !compactMinistry && 'sm:ml-0.5')}>({count.toLocaleString()})</span>}
                      </Button>
                    ))}
                  </div>
                  <div ref={tabPanelRef} role="tabpanel" className={cn('min-h-0 flex-1 overflow-y-auto p-4 pt-1', compactMinistry && 'px-2')}>
                    {revenueSplitNote && <p role="note" className="mb-1 rounded-lg bg-stance-neutral-badge-bg px-2 py-1.5 text-[11px] leading-relaxed text-stance-neutral">{revenueSplitNote}</p>}
                    {share && activeRows && (
                      <div className="mb-1 rounded-lg bg-mirai-surface-teal px-2 py-1.5 text-xs leading-relaxed text-mirai-text max-sm:py-1 max-sm:leading-normal">
                        <p className="font-medium">構成比 · <span className="max-sm:hidden">{selectedPanelNode.name}の</span>表示対象額 {formatBudgetFromYen(share.total)} に占める割合</p>
                        <p className="text-[11px] text-mirai-text-secondary">
                          {filtered && '絞り込み中 · '}{budgetYear}年度 {selectedMeasure} · {share.scope}
                        </p>
                        {warnAboutProjectFilter && <p className="text-[11px]">絞り込んだ事業だけの合計とは異なる場合があります。</p>}
                        {activeRows.items.length > PANEL_ROW_LIMIT && <p className="text-[11px]">全{activeRows.items.length.toLocaleString('ja-JP')}件で計算し、上位{PANEL_ROW_LIMIT}件を表示しています。</p>}
                      </div>
                    )}
                    {activeRows?.items.slice(0, PANEL_ROW_LIMIT)
                      .map(item => renderPanelRow(item))}
                  </div>
                </div>
              )}
            </div>
          )}
        </SidePanelChrome>
      )}

      {/* 左下: ミニマップ */}
      <MinimapOverlay show={showMinimap} onShow={() => setShowMinimap(true)} onHide={() => setShowMinimap(false)} left={panelOpenWidth + 12} minimapW={MINIMAP_W} minimapH={minimapH} canvasRef={minimapRef} navigate={minimapNavigate} dragging={minimapDragging} />

      <div data-pan-disabled="true" className="absolute bottom-3 right-3 z-20 flex flex-col gap-1">
        <ZoomButton icon={Plus} title="拡大" onClick={() => zoomFromButton(ZOOM_STEP)} />
        <ZoomButton icon={Minus} title="縮小" onClick={() => zoomFromButton(1 / ZOOM_STEP)} />
        <ZoomButton
          icon={Maximize}
          title="全体を表示"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
        />
        {isEditingZoom ? (
          <input
            type="number"
            autoFocus
            min={Math.round(ZOOM_MIN * 100)}
            max={Math.round(ZOOM_MAX * 100)}
            step={1}
            aria-label="ズーム率(数値)"
            value={zoomInputValue}
            onChange={e => setZoomInputValue(e.target.value)}
            onBlur={() => {
              const v = Number(zoomInputValue);
              if (Number.isFinite(v) && v > 0) zoomFromButton(v / 100 / zoomRef.current);
              setIsEditingZoom(false);
            }}
            onKeyDown={e => {
              if (isImeKey(e.nativeEvent)) return;
              if (e.key === 'Enter') {
                (e.target as HTMLInputElement).blur();
                return;
              }
              if (e.key === 'Escape') {
                e.stopPropagation();
                setIsEditingZoom(false);
              }
            }}
            className="w-full rounded border border-mirai-border bg-card px-1 py-0.5 text-center text-[10px] text-mirai-text-secondary shadow-xs"
          />
        ) : (
          <Button
            variant="outline"
            title="クリックしてズーム率を入力"
            onClick={() => {
              setZoomInputValue(String(Math.round(zoom * 100)));
              setIsEditingZoom(true);
            }}
            className="h-auto w-full cursor-text rounded-md border-mirai-border px-1 py-0.5 text-center text-[10px] font-normal text-mirai-text-muted"
          >
            {Math.round(zoom * 100)}%
          </Button>
        )}
      </div>
    </div>
  );
}

function nodeAmountText(value: number, details?: UnifiedViewDetails) {
  if (details?.budgetAmountStatus === 'blank') return '記載なし';
  if (details?.budgetAmountStatus === 'no-row') return '年度行なし';
  if (details?.budgetAmountStatus === 'unverified') return '未確認';
  return formatBudgetFromYen(value);
}

/** 会計の [名前の行, 歳入, 歳出]。2つの額が同じ会計と、会計でない点は null */
function accountTotals(details: UnifiedViewDetails | undefined, value: number): [string, string, string] | null {
  if (details?.column !== 'account' || details.aggregated || details.revenueAmount === undefined || Math.abs(details.revenueAmount - value) < 1) return null;
  // 兆の単位だと歳入と歳出の差が見えなくなるので、大きい会計も億円で出す
  const text = (yen: number) => yen >= 1e12 ? `${(yen / 1e8).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}億円` : formatBudgetFromYen(yen);
  return ['name', `歳入 ${text(details.revenueAmount)}`, `歳出 ${text(value)}`];
}

function revenueAmountLabel(details: UnifiedViewDetails) {
  return details.revenueBasis === 'settlement' ? '収納済歳入額' : details.revenueBasis === 'supplementary' ? '歳入予算額（補正後）' : '歳入予算額';
}
/** ノードの事実表の行と、補足文を出すかどうか。事業ノードでは空になりうる（ID 等はバッジ行へ移した） */
function nodeFactContent(details: UnifiedViewDetails) {
  const rows: Array<[string, string]> = [];
  if (details.revenueCategory) rows.push(['歳入区分', details.revenueCategory]);
  if (details.column === 'revenue' && details.revenueAmount !== undefined) rows.push([`${revenueAmountLabel(details)}（全額）`, formatBudgetFromYen(details.revenueAmount)]);
  if (details.column === 'account' && details.revenueAmount !== undefined) rows.push([revenueAmountLabel(details), formatBudgetFromYen(details.revenueAmount)]);
  if (details.ministry) rows.push([details.column === 'ministry' && details.rsMinistry ? '局' : '所管', details.ministry]);
  if (details.organization && details.column !== 'account') rows.push(['会計', details.organization]);
  if (details.kan) rows.push(['款', details.kan]);
  if (details.subAccount) rows.push(['勘定', details.subAccount]);
  if (details.sectionName) rows.push(['項', `${details.sectionName}${details.sectionCode ? `（${details.sectionCode}）` : ''}`]);
  if (details.subItemName) rows.push(['目', `${details.subItemName}${details.subItemCode ? `（${details.subItemCode}）` : ''}`]);
  if (details.majorExpenseCode) rows.push(['主要経費', MAJOR_EXPENSE_NAMES[details.majorExpenseCode] ?? `コード ${details.majorExpenseCode}`]);
  if (details.purposeCode) rows.push(['使途別分類', PURPOSE_NAMES[details.purposeCode] ?? `コード ${details.purposeCode}`]);
  const hasNote = details.column === 'revenue' || details.revenueKind === 'internal-transfer'
    || (details.column === 'account' && details.revenueAmount !== undefined);
  return { rows, hasNote };
}
function nodeFactsEmpty(details: UnifiedViewDetails) {
  const { rows, hasNote } = nodeFactContent(details);
  return rows.length === 0 && !hasNote;
}
function NodeFacts({ details }: { details: UnifiedViewDetails }) {
  const { rows, hasNote } = nodeFactContent(details);
  // 空の枠で縦を取らない
  if (rows.length === 0 && !hasNote) return null;
  return (
    <div className="text-xs text-mirai-text-secondary">
      {(details.column === 'revenue' || details.revenueKind === 'internal-transfer') && (
        <p className="mb-2 border-l-2 border-mirai-border pl-2 leading-relaxed text-mirai-text">
          {details.revenueKind === 'internal-transfer' && '他の会計や基金からの繰入金です。新たな税収ではなく、市全体で合算すると重複する分を含みます。'}
          {details.column === 'revenue' && 'この収入が、どの事業にいくら使われたかを示すものではありません。'}
        </p>
      )}
      {rows.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          {rows.map(([k, v]) => (
            <FactRow key={k} k={k} v={v} />
          ))}
        </dl>
      )}
      {details.column === 'account' && details.revenueAmount !== undefined && (
        <div className="mt-1 space-y-1 leading-relaxed">
          {details.accountType === 'general' && <p>一般会計は、市税などで市の幅広い事業をまかなう基本の会計です。</p>}
          {details.accountType === 'special' && <p>特別会計は、特定の事業などの収入と支出を一般会計と分けて管理します。</p>}
          {details.accountType === 'enterprise' && <p>企業会計は、料金などの収入で運営する事業の会計です。歳入は合計額だけで、内訳は未収録です。</p>}
          <details>
            <summary className="cursor-pointer text-primary-accent">歳入・歳出と帯の太さ</summary>
            歳入と歳出が異なる場合も、金額を合わせる補正はしていません。帯の太さは両方を収めるための値です。
          </details>
        </div>
      )}
    </div>
  );
}


/** スワイプと拡大縮小の後も、画面の左端に一番近い列を現在地として示す。 */
function MobileColumnPicker({ columns, labels, positions, zoom, panX, move }: {
  columns: UnifiedColumn[];
  labels: Record<UnifiedColumn, string>;
  positions: Map<number, number>;
  zoom: number;
  panX: number;
  move: (x: number) => void;
}) {
  const stops = columns.flatMap((column, index) => {
    const x = positions.get(index);
    if (x === undefined) return [];
    return [{ column, name: labels[column], offset: UNIFIED_LAYOUT.margin.left - x * zoom }];
  });
  if (stops.length < 2) return null;
  const current = stops.reduce((near, stop, i) =>
    Math.abs(panX - stop.offset) < Math.abs(panX - stops[near].offset) ? i : near, 0);
  const step = (dir: -1 | 1) => {
    const stop = stops[current + dir];
    const Icon = dir < 0 ? ChevronLeft : ChevronRight;
    return <button type="button" disabled={!stop} onClick={() => move(stop.offset)}
      aria-label={(dir < 0 ? '左の列へ' : '右の列へ') + (stop ? ' ' + stop.name : '')}
      className={cn('flex h-9 min-w-0 flex-1 items-center gap-1 text-primary-accent disabled:text-mirai-text-muted', dir > 0 && 'flex-row-reverse')}>
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="truncate">{stop?.name ?? (dir < 0 ? '左端' : '右端')}</span>
    </button>;
  };
  return <div data-pan-disabled="true" role="group" aria-label="図の列を移動"
    className="absolute inset-x-3 top-[52px] z-10 flex items-center gap-2 rounded-xl bg-card/95 px-2 text-xs shadow-xs">
    {step(-1)}
    <select aria-label="左端に表示する列" value={current} onChange={event => move(stops[Number(event.target.value)].offset)}
      className="h-9 max-w-[48%] bg-transparent font-bold text-mirai-text">
      {stops.map(({ column, name }, index) => <option key={column} value={index}>{index + 1}/{stops.length}　{name}</option>)}
    </select>
    {step(1)}
  </div>;
}

function ZoomButton({ icon: Icon, title, onClick }: { icon: LucideIcon; title: string; onClick: () => void }) {
  return (
    <Button variant="outline" size="icon-sm" title={title} aria-label={title} onMouseDown={e => e.stopPropagation()} onClick={onClick} className="rounded-md border-mirai-border text-mirai-text-subtle">
      <Icon />
    </Button>
  );
}

const ACCOUNT_TYPE_LABELS = UNIFIED_ACCOUNT_TYPE_LABELS;

function UnifiedTooltip({ node, x, y, amountLabel, labels, affiliateYear }: {
  affiliateYear: number;
  labels: Record<UnifiedColumn, string>;
  node: MOFLayoutNode<UnifiedViewDetails>;
  x: number;
  y: number;
  amountLabel: string;
}) {
  const d = node.details;
  return (
    <div className="pointer-events-none fixed z-20 max-w-md rounded border border-mirai-border bg-card px-3 py-2 shadow-soft" style={{ left: x + 12, top: y + 12 }}>
      {d?.column && (
        <div className="text-[11px] font-medium text-mirai-text-muted">
          {labels[d.column]}
          {d.kind && d.kind !== 'rs' ? ` / ${UNIFIED_PROGRAM_KIND_LABELS[d.kind]}` : ''}
        </div>
      )}
      <div className="font-semibold text-mirai-text">{node.name}</div>
      {d?.accountType && <div className="text-xs text-mirai-text-subtle">会計区分：{ACCOUNT_TYPE_LABELS[d.accountType]}</div>}
      <div className="text-lg font-bold text-mirai-text">{nodeAmountText(node.value, d)}</div>
      {d?.column === 'account' && d.revenueAmount !== undefined && !d.aggregated && <div className="mt-1 text-xs text-mirai-text-subtle">上は歳出。{revenueAmountLabel(d)}は <b className="text-mirai-text">{formatBudgetFromYen(d.revenueAmount)}</b></div>}
      {d?.column === 'revenue' && <div className="mt-1 text-xs text-mirai-text-subtle">{revenueAmountLabel(d)}。個別事業への充当額を示すものではありません。</div>}
      {d?.revenueKind === 'internal-transfer' && <div className="mt-1 text-xs text-mirai-text-subtle">他の会計や基金からの繰入（市全体の単純合計では重複を含む）</div>}
      {d?.aggregated && <div className="mt-1 text-xs text-mirai-text-subtle">表示数から溢れた {d.aggregatedCount} 件をまとめたもの</div>}
      {d?.column === 'program' && (!d.kind || d.kind === 'rs') && d.rsMinistry && <div className="mt-1 text-xs text-mirai-text-subtle">{d.rsMinistry}（{amountLabel}）</div>}
      {d?.affiliate && <div className="mt-1 text-xs text-mirai-text-subtle">{affiliateYear}年度の決算の支払い。担当：{d.affiliate.bureau}</div>}
      {d?.vendor && <div className="mt-1 text-xs text-mirai-text-subtle">契約 {d.vendor.count.toLocaleString()}件。契約期間全体の額</div>}
      {d?.city?.group && <div className="mt-1 text-xs text-mirai-text-subtle">まとまり: {d.city.group}</div>}
      {d?.sectionName && d.column === 'koumoku' && <div className="mt-1 text-xs text-mirai-text-subtle">項: {d.sectionName}</div>}
    </div>
  );
}

function UnifiedLinkTooltip({ link, x, y }: { link: MOFLayoutLink<UnifiedViewDetails>; x: number; y: number }) {
  const accountTypes = [...new Set([link.source.details?.accountType, link.target.details?.accountType].filter((type): type is UnifiedAccountType => !!type))];
  return (
    <div data-testid={testId('unified-link-tooltip')} className="pointer-events-none fixed z-20 max-w-md rounded border border-mirai-border bg-card px-3 py-2 shadow-soft" style={{ left: x + 12, top: y + 12 }}>
      <div className="text-xs text-mirai-text-subtle">
        {link.source.name} → {link.target.name}
      </div>
      {accountTypes.length > 0 && <div className="text-xs text-mirai-text-subtle">会計区分：{accountTypes.map(type => ACCOUNT_TYPE_LABELS[type]).join(' → ')}</div>}
      <div className="text-lg font-bold text-mirai-text">{formatBudgetFromYen(link.value)}</div>
    </div>
  );
}

const TWIN_REASON_TEXT = {
  'no-budget': 'この表示基準では事業側の正の金額を確認できないため、支出への帯を描いていません。',
  'no-spending': '支出先への支出の記載がありません。',
  'both-empty': '事業と支出を結ぶ金額の帯がありません。',
} as const;

function TwinConnectorTooltip({ twin, x, y }: { twin: TwinConnector<MOFLayoutNode<UnifiedViewDetails>>; x: number; y: number }) {
  return (
    <div data-testid={testId('unified-twin-tooltip')} className="pointer-events-none fixed z-20 max-w-md rounded border border-mirai-border bg-card px-3 py-2 shadow-soft" style={{ left: x + 12, top: y + 12 }}>
      <div className="text-xs text-mirai-text-subtle">{twin.program.name}</div>
      <div className="text-sm font-bold text-mirai-text">同じ事業（金額の流れなし）</div>
      <div className="mt-1 text-xs text-mirai-text-subtle">
        事業 {nodeAmountText(twin.program.value, twin.program.details)} / 支出額 {formatBudgetFromYen(twin.spending.value)}
      </div>
      <div className="mt-1 text-xs text-mirai-text-subtle">{TWIN_REASON_TEXT[twin.reason]}</div>
    </div>
  );
}

export { columnIndex };
