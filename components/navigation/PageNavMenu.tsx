'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, ExternalLink, Menu } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { EXTERNAL_LINKS, PRIMARY_PAGES, SECONDARY_PAGES, type NavPageHref } from './pages';

/** メニューに出すのは主なビューと補助ビュー */
const MENU_GROUPS = [
  { heading: '主なビュー', pages: PRIMARY_PAGES },
  { heading: '補助ビュー', pages: SECONDARY_PAGES },
].filter(group => group.pages.length > 0);

export type { NavPageHref } from './pages';

/**
 * ページ切替のハンバーガーメニュー（全ビュー一覧）。通常は AppHeader の右端に置かれる。
 * ページ一覧は ./pages.ts で AppHeader の主要ナビ・トップページと共有する。
 *
 * 見た目はチームみらいデザインシステム（.claude/skills/SKILL.md）に従う:
 * 白カード + rounded-xl + mirai-border、現在ページは primary-accent で示す。
 */
export function PageNavMenu({
  current,
}: {
  current: NavPageHref | '/';
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeAndRestoreFocus = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') closeAndRestoreFocus(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeAndRestoreFocus]);

  return (
    <div className="relative">
      <Button
        ref={triggerRef}
        variant="outline"
        size="icon"
        onClick={() => setOpen(v => !v)}
        aria-label="ページ切替メニュー"
        aria-expanded={open}
        className="border-mirai-border"
      >
        <Menu />
      </Button>
      {open && (
        <>
          {/* メニュー外クリックで閉じる。sm 未満ではメニューを画面に対して左右 12px で固定し（ボタン基準だと左右の余白が非対称になる）、sm 以上はボタンの右端に揃える */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
          <nav aria-label="全ページ" className="fixed inset-x-3 top-[calc(3rem+14px)] z-50 flex max-h-[calc(100dvh-5rem)] w-auto flex-col overflow-y-auto rounded-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:max-h-[calc(100dvh-var(--app-header-h)-8px)] sm:w-56 lg:w-64 2xl:w-72 border border-mirai-border bg-card text-sm shadow-soft">
            <div className="min-h-24 overflow-y-auto px-1.5 pb-1 pt-1.5">
              <MenuLink href="/" label="トップ" isCurrent={pathname === '/'} onSelect={() => setOpen(false)} />
              {MENU_GROUPS.map(group => (
                <div key={group.heading} className="mt-1 border-t border-border pt-1">
                  <p className="px-2.5 pb-0.5 pt-1.5 text-[11px] font-bold text-mirai-text-muted">{group.heading}</p>
                  {group.pages.map(item => (
                    <MenuLink
                      key={item.href}
                      href={item.href}
                      label={item.navLabel}
                      prototype={item.prototype}
                      isCurrent={item.href === current}
                      onSelect={() => setOpen(false)}
                    />
                  ))}
                </div>
              ))}
              <div className="mt-1 border-t border-border pt-1">
                <p className="px-2.5 pb-0.5 pt-1.5 text-[11px] font-bold text-mirai-text-muted">外部サイト</p>
                {EXTERNAL_LINKS.map(item => (
                  <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}
                    className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-mirai-text transition-colors hover:bg-mirai-surface">
                    <span className="min-w-0 flex-1">{item.navLabel}</span>
                    <ExternalLink aria-label="（外部サイト）" className="size-3.5 shrink-0 text-mirai-text-muted" />
                  </a>
                ))}
              </div>
            </div>
            <div className="mx-1.5 shrink-0 border-t border-border pb-1.5 pt-1">
              <div className="flex flex-wrap gap-x-3 gap-y-1 px-2.5 py-1 text-[11px] text-mirai-text-muted">
                <Link href="/terms" onClick={() => setOpen(false)} className="hover:text-mirai-text hover:underline">利用規約</Link>
                <Link href="/privacy" onClick={() => setOpen(false)} className="hover:text-mirai-text hover:underline">プライバシーポリシー</Link>
              </div>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}

function MenuLink({ href, label, prototype = false, isCurrent, onSelect }: {
  href: string;
  label: string;
  prototype?: boolean;
  isCurrent: boolean;
  onSelect: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onSelect}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(
        'flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 transition-colors',
        isCurrent ? 'bg-mirai-surface-teal font-bold text-primary-accent' : 'font-medium text-mirai-text hover:bg-mirai-surface'
      )}
    >
      <span className="min-w-0 flex-1">{label}</span>
      {prototype && <Badge variant="muted" className="px-1.5 text-[10px]">試作</Badge>}
      {/* チェックの枠は常に確保し、現在ページでも「試作」バッジの位置が動かないようにする */}
      <span className="flex size-3.5 shrink-0 items-center justify-center" aria-hidden="true">
        {isCurrent && <Check className="size-3.5" />}
      </span>
    </Link>
  );
}
