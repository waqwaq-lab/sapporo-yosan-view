'use client';

/**
 * ノード検索とフィルタの入り口。ノード名（全列・正規化した部分一致・空白区切りは AND）で探す。
 * 2026-12-26 札幌市版に改造: 落札・再委託先・事業の内容の全文検索（国のデータと API を使う）を外した。
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { UNIFIED_COLUMN_LABELS, type UnifiedColumn } from '@/types/unified-budget';
import { normalizeText, queryTerms } from '@/app/lib/unified-budget/node-search';
import type { UnifiedViewNode } from '@/types/unified-budget-view';
import { formatBudgetFromYen } from '@/client/lib/formatBudget';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isImeKey } from '@/client/lib/ime';
import { cn } from '@/lib/utils';

const MAX_RESULTS = 30;
const MIN_QUERY_LENGTH = 2;

export function UnifiedSearch({
  nodes,
  filterQuery,
  onSelect,
  filterFields,
  filterOpen,
  onToggleFilter,
  onApplyQuery,
  filterActive = false,
  onClearFilter,
  labels = UNIFIED_COLUMN_LABELS,
  target = '事業・局・項',
}: {
  labels?: Record<UnifiedColumn, string>;
  /** 何を探せるか（入力欄の案内） */
  target?: string;
  nodes: UnifiedViewNode[];
  filterQuery: string;
  onSelect: (node: UnifiedViewNode) => void;
  filterFields: ReactNode;
  filterOpen: boolean;
  onToggleFilter: () => void;
  onApplyQuery: (query: string) => void;
  /** 絞り込み条件が有効か。有効なら「絞込」を強調し、隣に解除 × を出す（独立アイコンをピルの外に置かない） */
  filterActive?: boolean;
  onClearFilter?: () => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  // 「絞込」に移した検索語をパネル側で編集したとき、開き直しても古い語で上書きしない。
  const lastFilter = useRef(filterQuery);
  useEffect(() => {
    const previous = lastFilter.current;
    if (previous === filterQuery) return;
    lastFilter.current = filterQuery;
    setQuery(current => current && current.trim() === previous ? filterQuery : current);
    setCursor(-1);
  }, [filterQuery]);

  // 絞り込みパネルは、外（図のノードや他のコントロール）を押したら閉じる。
  // 開いたまま残ると図の左上を塞ぎ続けて邪魔になるため。中の入力操作では閉じない
  useEffect(() => {
    if (!filterOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      // 所管のドロップダウンは body 直下（portal）に描かれるので contains では拾えない。中を押しても閉じない
      if ((e.target as Element).closest?.('[data-keep-open="true"]')) return;
      onToggleFilter();
    };
    // capture 段階で拾う。図のノードは mousedown の伝播を止めるので、バブリングでは document に届かない
    document.addEventListener('mousedown', onPointerDown, true);
    return () => document.removeEventListener('mousedown', onPointerDown, true);
  }, [filterOpen, onToggleFilter]);

  const names = useMemo(() => nodes.filter(n => !n.details.aggregated)
    .map(n => ({ n, norm: normalizeText(n.name) })), [nodes]);
  const terms = useMemo(() => queryTerms(query), [query]);
  const searchable = terms.join('').length >= MIN_QUERY_LENGTH;

  const results = useMemo(() => {
    if (!searchable) return [];
    const joined = terms.join('');
    const rank = (norm: string) => norm === joined ? 0 : norm.startsWith(terms[0]) ? 1 : 2;
    return names
      .filter(({ norm }) => terms.every(t => norm.includes(t)))
      .sort((a, b) => rank(a.norm) - rank(b.norm) || b.n.value - a.n.value)
      .slice(0, MAX_RESULTS)
      .map(({ n }) => n);
  }, [names, terms, searchable]);

  useEffect(() => {
    if (cursor >= 0) listRef.current?.querySelector('[data-cursor="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const resetResults = () => {
    setCursor(-1);
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  const choose = (node: UnifiedViewNode) => {
    onSelect(node);
    if (filterOpen) onToggleFilter();
    if (window.matchMedia('(pointer: coarse)').matches) rootRef.current?.querySelector('input')?.blur();
    setOpen(false);
    setQuery('');
    resetResults();
  };

  return (
    // スマホは左右の余白と右端の表示設定ボタンを避け、解除ボタンまで押せる幅にする。
    <div ref={rootRef} className="relative max-sm:max-w-[calc(100vw-4.25rem)]" data-pan-disabled="true" data-search-panel
      onFocus={() => window.clearTimeout(closeTimer.current)}
      onBlur={e => {
        // 候補へTabで移った場合は閉じない。
        if (!e.currentTarget.contains(e.relatedTarget)) closeTimer.current = window.setTimeout(() => setOpen(false), 120);
      }}
      onKeyDown={e => {
        if (e.key === 'Escape' && open && searchable && !isImeKey(e.nativeEvent)) {
          e.preventDefault();
          e.stopPropagation();
          rootRef.current?.querySelector('input')?.focus();
          setOpen(false);
        }
      }}
    >
      <div className="flex items-center gap-1 rounded-full border border-mirai-border bg-card px-2.5 shadow-xs">
        <Search className="size-3.5 shrink-0 text-mirai-text-muted" aria-hidden="true" />
        <input
          type="search"
          value={query}
          placeholder={`${target}を検索`}
          aria-label={`${target}を検索`}
          onChange={e => {
            setQuery(e.target.value);
            setOpen(true);
            resetResults();
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => {
            if (isImeKey(e.nativeEvent)) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setCursor(c => Math.min(results.length - 1, c + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setCursor(c => Math.max(-1, c - 1));
            } else if (e.key === 'Enter' && open && results.length > 0) {
              // 未選択の Enter は先頭の候補を選ぶ
              choose(results[cursor] ?? results[0]);
            }
          }}
          enterKeyHint="search"
          className="h-8 w-44 min-w-0 bg-transparent xl:w-40 2xl:w-44 text-base sm:text-xs placeholder:text-xs text-mirai-text placeholder:text-mirai-text-placeholder outline-none"
        />
        <Button
          variant="ghost"
          size="xs"
          title={filterOpen ? '絞り込みを閉じる' : '絞り込みを開く'}
          aria-label={filterOpen ? '絞り込みを閉じる' : '絞り込みを開く'}
          aria-expanded={filterOpen}
          onClick={() => {
            const value = query.trim();
            setOpen(false);
            // パネルを開いたまま検索欄に入力したときも「絞込」で適用する。
            const apply = value && (open || !filterOpen);
            if (apply) onApplyQuery(value);
            resetResults();
            onToggleFilter();
          }}
          className={cn('h-6 px-1.5 text-[11px]', filterOpen || filterActive ? 'bg-mirai-surface-teal text-primary-accent' : 'text-mirai-text-muted')}
        >
          絞込{filterActive && <span aria-hidden="true" className="ml-0.5 inline-block size-1.5 rounded-full bg-primary-accent align-middle" />}
        </Button>
        {filterActive && onClearFilter && (
          <Button variant="ghost" size="icon-sm" title="絞り込みを解除" aria-label="絞り込みを解除" onClick={() => {
            setQuery('');
            setOpen(false);
            resetResults();
            onClearFilter();
          }}
            className="size-5 text-mirai-text-muted hover:bg-mirai-surface-teal hover:text-mirai-text">
            <X className="size-3" aria-hidden="true" />
          </Button>
        )}
      </div>
      {open && searchable && (
        <div
          className="absolute left-0 top-9 z-40 flex max-h-[min(24rem,calc(var(--visible-bottom,100dvh)-var(--app-header-h)-60px))] w-96 max-w-[calc(100vw-1.5rem)] flex-col rounded-xl border border-mirai-border bg-card p-1 shadow-soft sm:left-auto sm:right-0"
          onMouseDown={e => e.preventDefault()}
        >
          <div ref={listRef} className="min-h-0 overflow-y-auto overscroll-contain">
            {results.map((n, i) => (
              <Button
                key={n.id}
                variant="ghost"
                data-cursor={i === cursor}
                onClick={() => choose(n)}
                className={cn('flex h-auto w-full items-baseline justify-between gap-2 rounded-md px-2 py-1 text-left text-xs font-normal hover:bg-mirai-surface', i === cursor && 'bg-mirai-surface-teal')}
              >
                <span className="min-w-0 truncate text-mirai-text-secondary">
                  <span className="mr-1 text-[10px] text-mirai-text-muted">{labels[n.details.column]}</span>
                  {n.name}
                </span>
                <span className="shrink-0 tabular-nums text-mirai-text-muted">{formatBudgetFromYen(n.value)}</span>
              </Button>
            ))}
            {results.length === 0 && <div className="px-2 py-1.5 text-[11px] text-mirai-text-muted">一致する候補はありません</div>}
          </div>
        </div>
      )}
      {filterOpen && !(open && searchable) && (
        <div className="absolute left-0 top-9 z-40 max-h-[calc(var(--visible-bottom,100dvh)-var(--app-header-h)-60px)] w-[26rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain sm:left-auto sm:right-0 rounded-xl border border-mirai-border bg-card p-1 shadow-soft" data-pan-disabled="true">
          {filterFields}
        </div>
      )}
    </div>
  );
}
