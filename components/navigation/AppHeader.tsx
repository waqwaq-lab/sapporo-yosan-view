'use client';

import Link from 'next/link';
import { createContext, useContext, useId, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { ExternalLink, Landmark } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageNavMenu } from './PageNavMenu';
import { EXTERNAL_LINKS, PAGES, PRIMARY_PAGES, PRODUCT_NAME, UNOFFICIAL_LABEL, type NavPageHref } from './pages';

type HeaderConfig = { owner: string; position: 'static' | 'fixed'; hasControls: boolean; className?: string };
const DEFAULT_CONFIG: HeaderConfig = { owner: '', position: 'static', hasControls: false };
const HeaderContext = createContext<{
  slot: HTMLDivElement | null;
  configure: Dispatch<SetStateAction<HeaderConfig>>;
} | null>(null);

/** Keep navigation mounted while pages provide their own controls through a portal. */
export function AppHeaderProvider({ children }: { children: ReactNode }) {
  // ソフトキーボードで表示領域だけが縮む端末でも、固定パネルを見える範囲に収める。
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      const bottom = Math.round(viewport.offsetTop + viewport.height);
      if (viewport.scale === 1 && bottom < window.innerHeight) {
        root.style.setProperty('--visible-bottom', `${bottom}px`);
        frame = requestAnimationFrame(() => {
          const input = document.activeElement;
          if (input instanceof HTMLInputElement && input.closest('[data-search-panel]')) {
            input.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }
        });
      } else {
        root.style.removeProperty('--visible-bottom');
      }
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      root.style.removeProperty('--visible-bottom');
    };
  }, []);
  const pathname = usePathname();
  const current = PAGES.find(page => pathname === page.href || pathname.startsWith(`${page.href}/`))?.href ?? '/';
  const [config, configure] = useState(DEFAULT_CONFIG);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const context = useMemo(() => ({ slot, configure }), [slot]);
  return <HeaderContext.Provider value={context}>
    <HeaderFrame current={current} config={config} slotRef={setSlot} />
    {children}
  </HeaderContext.Provider>;
}

/**
 * 2026-12-26 札幌市版に改造: 製品名の上に非公式の表示を足し、AI ナビと、国の年度を画面どうしで引き継ぐ処理を外した。
 * 全ページ共通の浮島ヘッダー（チームみらいデザインシステム §7「固定ヘッダー」）。
 * 白い rounded-2xl のカードが warm gray の地に浮く。左にワードマークと製品名、
 * 中央（xl 以上）に主要ナビ、右に各ページ固有のコントロール（年度セレクト等）と全件メニュー。
 *
 * 実際の高さを --app-header-h に反映して、文字拡大や折り返しでも本文と重ならないようにする。
 * 狭い端末ではページ固有の操作を2段目に置く。文字拡大時は右側の操作全体が折り返す。
 * - `position="static"`（既定）: 縦 flex のページで最初の子として置く
 * - `position="fixed"`: 全画面キャンバス型ページで使う。キャンバス側は
 *   `top: var(--app-header-h)` から始める（`fixed inset-x-0 bottom-0 top-[var(--app-header-h)]`）
 */
export function AppHeader({
  children,
  position = 'static',
  className,
}: {
  current: NavPageHref | '/';
  /** 右側スロット。YearSelect・ViewSelect・「データについて」など、ページ固有のコントロール */
  children?: ReactNode;
  position?: 'static' | 'fixed';
  className?: string;
}) {
  const context = useContext(HeaderContext);
  const owner = useId();
  const hasControls = Boolean(children);
  const configure = context?.configure;
  useLayoutEffect(() => {
    if (!configure) return;
    configure({ owner, position, hasControls, className });
    return () => configure(previous => previous.owner === owner ? DEFAULT_CONFIG : previous);
  }, [configure, owner, position, hasControls, className]);

  return <>
    {/* ナビだけのページでは、計測前にも2段目の余白を取らない。タップ途中の本文の移動を防ぐ。 */}
    {position === 'static' && <div aria-hidden="true" className={cn('h-[var(--app-header-h)] shrink-0',
      !hasControls && !context?.slot && 'max-lg:h-[64px]')} />}
    {context?.slot && createPortal(children, context.slot)}
  </>;
}

/** 主要ナビの項目。右端に外部サイトへのリンクを足す（札幌市版で追加） */
const NAV_ITEMS = [...PRIMARY_PAGES, ...EXTERNAL_LINKS];

/** 主要ナビのホバーカードの幅（px） */
const HINT_WIDTH = 280;

function HeaderFrame({ current, config, slotRef }: {
  current: NavPageHref | '/';
  config: HeaderConfig;
  slotRef: (element: HTMLDivElement | null) => void;
}) {
  const frame = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const header = frame.current;
    if (!header) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--app-header-h', Math.ceil(header.getBoundingClientRect().height) + 'px');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => { observer.disconnect(); root.style.removeProperty('--app-header-h'); };
  }, []);
  // 主要ナビは右スロットの幅しだいで入り切らなくなる。文字の途中で切れないよう、
  // 収まらない項目は丸ごと隠す（全件は右端のメニューから辿れる）。768px 以上なら幅に応じて出せる分だけ出す（以前は 1280px 未満で全部隠していた）
  const navRef = useRef<HTMLElement>(null);
  const [fitCount, setFitCount] = useState<number>(NAV_ITEMS.length);
  // 主要ナビの項目にホバー・フォーカスしたとき、正式名と説明を小さなカードで出す。
  // ナビは overflow-hidden で測っているので、カードは fixed で項目の下に置く（画面右端は内側に寄せる）
  const [hint, setHint] = useState<{ index: number; left: number; top: number } | null>(null);
  const hintId = useId();
  const showHint = (index: number, element: HTMLElement) => {
    const r = element.getBoundingClientRect();
    setHint({ index, left: Math.max(8, Math.min(r.left, window.innerWidth - HINT_WIDTH - 8)), top: r.bottom + 6 });
  };
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const links = Array.from(nav.children) as HTMLElement[];
      const overflow = links.findIndex(link => link.offsetLeft + link.offsetWidth > nav.clientWidth + 0.5);
      setFitCount(overflow === -1 ? links.length : overflow);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    // Web フォント（Noto Sans JP）の読み込み後は文字幅が変わるが、ナビ自体の幅は変わらず observer が発火しないので測り直す
    let active = true;
    void document.fonts?.ready.then(() => { if (active) measure(); });
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);

  return (
    <header ref={frame}
      data-pan-disabled="true"
      className={cn(
        'pointer-events-none inset-x-0 top-0 z-40 p-3 max-lg:px-[10px] max-lg:py-[5px]',
        config.position === 'fixed' ? 'fixed' : 'absolute',
        config.className
      )}
    >
      <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 rounded-2xl border border-mirai-border bg-card px-4 shadow-xs max-lg:gap-x-1 max-lg:px-[8px] max-lg:py-[3px] min-h-[48px]">
        {/* ブランドマーク。丸地のアイコン＋製品名。市や元の開発者の公式サイトと間違われないよう、製品名の上に非公式と示す（札幌市版で追加） */}
        <Link href="/" className="flex min-h-[46px] shrink-0 items-center gap-2 max-lg:gap-1 transition-opacity hover:opacity-80" aria-label={`${UNOFFICIAL_LABEL} ${PRODUCT_NAME} トップ`}>
          <span aria-hidden="true" className="flex size-7 max-lg:size-[26px] items-center justify-center rounded-full bg-mirai-gradient text-mirai-text">
            <Landmark className="size-4" strokeWidth={2.25} />
          </span>
          <span className="flex flex-col">
            <span className="whitespace-nowrap text-[11px] leading-tight text-mirai-text-subtle">{UNOFFICIAL_LABEL}</span>
            <span className="whitespace-nowrap text-[15px] font-bold leading-tight tracking-normal text-mirai-text">{PRODUCT_NAME}</span>
          </span>
        </Link>

        <nav ref={navRef} aria-label="主要ビュー" className="relative lg:ml-2 hidden min-w-0 max-w-max items-center gap-0.5 overflow-hidden md:flex md:flex-1">
          {NAV_ITEMS.map((item, index) => {
            const isCurrent = item.href === current;
            const fits = index < fitCount;
            const external = item.href.startsWith('https://');
            return (
              <Link
                key={item.href}
                href={item.href}
                {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
                aria-current={isCurrent ? 'page' : undefined}
                aria-hidden={fits ? undefined : true}
                tabIndex={fits ? undefined : -1}
                aria-describedby={hint?.index === index ? hintId : undefined}
                onMouseEnter={e => showHint(index, e.currentTarget)}
                onMouseLeave={() => setHint(null)}
                onFocus={e => showHint(index, e.currentTarget)}
                onBlur={() => setHint(null)}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-colors',
                  !fits && 'invisible',
                  isCurrent
                    ? 'bg-mirai-surface-teal font-bold text-primary-accent'
                    : 'font-medium text-mirai-text-subtle hover:bg-mirai-surface hover:text-mirai-text'
                )}
              >
                {item.navLabel}
                {external && <ExternalLink aria-label="（外部サイト）" className="ml-1 inline size-3 align-[-1px]" />}
              </Link>
            );
          })}
        </nav>
        {hint && (
          <div
            id={hintId}
            role="tooltip"
            className="pointer-events-none fixed z-[60] rounded-xl border border-mirai-border bg-card px-3 py-2 text-xs leading-relaxed shadow-soft"
            style={{ left: hint.left, top: hint.top, width: HINT_WIDTH }}
          >
            <p className="font-bold text-mirai-text">{NAV_ITEMS[hint.index].label}</p>
            <p className="mt-0.5 text-mirai-text-subtle">{NAV_ITEMS[hint.index].description}</p>
          </div>
        )}

        {/* 文字拡大で収まらないときは年度・メニューをまとめて次の行へ。スマホではページ固有の操作だけ2段目へ。 */}
        <div className="contents sm:ml-auto sm:flex sm:max-w-full sm:items-center sm:gap-1 lg:gap-3">
          <div ref={slotRef} className={cn('order-last min-h-[46px] min-w-0 basis-full items-center gap-1 overflow-x-auto pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:order-none sm:basis-auto sm:pb-0 lg:gap-2 lg:overflow-visible',
            'max-lg:[&_select]:[field-sizing:content] max-lg:[&_select]:pl-[8px] max-lg:[&_select]:pr-[24px] max-lg:[&_select+svg]:right-[5px]',
            config.hasControls ? 'flex' : 'hidden')} />
          <div className="ml-auto flex min-h-[46px] shrink-0 items-center gap-1.5 sm:max-md:gap-1">
            <PageNavMenu current={current} />
          </div>
        </div>
      </div>
    </header>
  );
}
