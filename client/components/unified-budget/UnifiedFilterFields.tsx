'use client';

/**
 * 統合ビューの絞り込み入力欄。
 * 上段は `/mof-sankey` の FilterFields と同じ（会計・所管・名前。表示オプションはギアの UnifiedSettings へ移した）、
 * 下段は `/sankey-svg` から移植した事業・支出先単位の絞り込み（事業名・予算額・支出額・再委託・支出先名・政策評価スコア）。
 * 2026-12-26 札幌市版: 市のデータに無い 落札・支出・支出先・再委託・継続年数・評価スコアの欄を外し、企業会計を足した。
 * 判定は app/lib/unified-budget/transform.ts の applyFilter（純関数）。ここは入力欄だけ。
 */

import { UNIFIED_FILTER_DEFAULT, type UnifiedViewFilter } from '@/types/unified-budget-view';
import type { UnifiedAccountType } from '@/types/unified-budget';
import { Button } from '@/components/ui/button';
import { MinMaxInput } from '@/components/filters/MinMaxInput';
import { MultiSelectDropdown } from '@/components/filters/MultiSelectDropdown';
import { RegexTextFilter } from '@/client/components/mof-kou/RegexTextFilter';


const ACCOUNT_OPTIONS: Array<{ value: UnifiedAccountType; label: string }> = [
  { value: 'general', label: '一般会計' },
  { value: 'special', label: '特別会計' },
  { value: 'enterprise', label: '企業会計' },
];

const INPUT_CLASS =
  'h-7 w-full rounded-md border border-mirai-border bg-card px-2 text-xs text-mirai-text placeholder:text-mirai-text-placeholder transition-colors focus-visible:border-primary';

export function UnifiedFilterFields({
  filter,
  onFilterChange,
  ministryOptions,
}: {
  filter: UnifiedViewFilter;
  onFilterChange: (next: UnifiedViewFilter) => void;
  ministryOptions: string[];
}) {
  const set = (patch: Partial<UnifiedViewFilter>) => onFilterChange({ ...filter, ...patch });
  const toggleAccount = (value: UnifiedAccountType) =>
    set({ accountTypes: filter.accountTypes.includes(value) ? filter.accountTypes.filter(a => a !== value) : [...filter.accountTypes, value] });

  return (
    <div className="flex flex-col gap-3 p-3 text-xs text-mirai-text-subtle">
      {/* 「非事業支出・未突合のノードを出す」「国債整理基金特会・交付税特会を含める」は表示設定（ギア）へ移した */}
      <div>
        <div className="mb-1 font-medium">会計</div>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {ACCOUNT_OPTIONS.map(({ value, label }) => (
            <label key={value} className="flex cursor-pointer items-center gap-1.5">
              <input type="checkbox" checked={filter.accountTypes.includes(value)} onChange={() => toggleAccount(value)} className="h-3.5 w-3.5 cursor-pointer accent-primary" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 font-medium">所管</div>
        {/* 評価一覧・バブルチャートと同じドロップダウン。チェックボックスの一覧を並べると 40 件近くで縦スクロールが要り、
            まとめて外す手段も無かった。ドロップダウンは「すべて解除」と × のクリアを持つ */}
        <div className="flex">
          <MultiSelectDropdown
            options={ministryOptions}
            selected={filter.ministries}
            onChange={ministries => set({ ministries })}
            allLabel="所管"
            placeholder="所管：すべて"
            placeholderTone="strong"
            minWidth={0}
            triggerClassName="h-7 w-full border-mirai-border text-xs"
          />
        </div>
      </div>
      <div>
        <div className="mb-1 font-medium">名前</div>
        <input
          type="text"
          value={filter.nameQuery}
          onChange={e => set({ nameQuery: e.target.value })}
          placeholder="歳入・会計・局・項・事業の名前…"
          aria-label="名前で絞り込み"
          className={INPUT_CLASS}
        />
      </div>

      {/* ---- /sankey-svg から移植: 事業単位の絞り込み ---- */}
      <div className="flex flex-col gap-2 border-t border-mirai-border pt-3">
        <div className="font-medium">事業（条件に合わない事業は図から除く）</div>
        <p className="text-[11px] leading-relaxed text-mirai-text-muted">この2つの条件では、歳入から目までの額は全体のまま変わりません。</p>
        <RegexTextFilter
          label="事業名"
          note="事業の名前で絞り込む。`.*` で正規表現（大文字小文字を区別しない）"
          value={filter.projectQuery}
          onChange={v => set({ projectQuery: v })}
          useRegex={filter.projectRegex}
          onToggleRegex={v => set({ projectRegex: v })}
        />
        <AmountRow label="予算額" title="事業列の値（当初予算）の下限・上限。例: 1億、100億">
          <MinMaxInput minVal={filter.budgetMin} maxVal={filter.budgetMax} onMinChange={v => set({ budgetMin: v })} onMaxChange={v => set({ budgetMax: v })} />
        </AmountRow>
      </div>

      <Button variant="link" onClick={() => onFilterChange(UNIFIED_FILTER_DEFAULT)} className="self-start text-[11px] font-medium">
        絞り込みを既定に戻す
      </Button>
    </div>
  );
}

function AmountRow({ label, title, children }: { label: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-14 shrink-0 font-medium" title={title}>
        {label}
      </span>
      {children}
    </div>
  );
}
