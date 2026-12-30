import Link from 'next/link';
import { ArrowRight, Building2, ClipboardList, Landmark, Lightbulb, PiggyBank, ScatterChart, Sparkles, Waypoints, Workflow, type LucideIcon } from 'lucide-react';
import { AppHeader } from '@/components/navigation/AppHeader';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { PRIMARY_PAGES, SECONDARY_PAGES } from '@/components/navigation/pages';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

/** 各ビューの内容を表すアイコン。未登録のページは Waypoints にフォールバックする */
const PAGE_ICONS: Partial<Record<string, LucideIcon>> = {
  '/budget-sankey': Workflow,
  '/project-bubble': ScatterChart,
  '/quality': ClipboardList,
  '/vendors': Building2,
  '/funds': PiggyBank,
  '/analyze': Sparkles,
  '/affiliates': Landmark,
  '/issues': Lightbulb,
};

const GROUPS = [
  { id: 'views-heading', heading: '主なビュー', pages: PRIMARY_PAGES },
  { id: 'secondary-heading', heading: '補助ビュー', pages: SECONDARY_PAGES },
];

const EXAMPLES = [
  { question: '市の収入は何が多い？', description: '一般会計の歳入（2026年度当初予算）', href: '/budget-sankey?year=2026&sel=acct-general' },
  { question: '子ども未来局は何に使う？', description: '子ども未来局の事業（2026年度当初予算）', href: '/budget-sankey?year=2026&sel=min-子ども未来局' },
  { question: '介護保険のお金はどこから？', description: '介護保険会計の歳入（2026年度当初予算）', href: '/budget-sankey?year=2026&sel=acct-sp-介護保険会計' },
];

/**
 * 2026-12-26 札幌市版に改造: 文言と例を札幌市の予算に書き換え、国のデータの案内を外した。
 * トップページ。各ビューへの入口（gikai-home パターン: Hero + カード一覧）。
 * ツール本体は各ビューに任せ、ここは「何が見られるか」を説明するだけにする。
 */
export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-mirai-text">
      <AppHeader current="/" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-4 sm:space-y-8 sm:px-6 sm:py-6 lg:px-8">
        <section className="flex flex-col justify-between gap-4 rounded-2xl bg-mirai-gradient p-5 md:flex-row md:items-center md:gap-6 md:p-8 lg:p-10">
          <div className="max-w-2xl">
            <h1 className="text-xl font-bold tracking-normal min-[390px]:text-2xl sm:text-3xl/10">
              <span className="inline-block">札幌市の予算は、</span><span className="inline-block">どこから来て、</span><span className="inline-block">どこへ行くのか。</span>
            </h1>
            <p className="mt-2 text-sm font-medium leading-relaxed text-pretty sm:text-[15px]">
              札幌市の公開資料から、14の会計と<span className="whitespace-nowrap">1,200以上の事業</span>の当初予算（2023〜2026年度）と決算（2023〜2025年度）、事業の評価、物品・役務の契約、基金の残高を調べられます。
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row md:w-56 md:flex-col">
            <Button asChild size="lg">
              <Link href="/budget-sankey">
                サンキー図を見る <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="examples-heading" className="space-y-3">
          <h2 id="examples-heading" className="text-lg font-bold tracking-normal">気になることから調べる</h2>
          <div className="grid divide-y divide-mirai-border overflow-hidden rounded-2xl border border-mirai-border bg-card shadow-xs lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            {EXAMPLES.map(({ question, description, href }) => (
              <Link
                key={href}
                href={href}
                prefetch={false}
                className="group flex items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-mirai-surface-teal/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-accent lg:p-5"
              >
                <span>
                  <span className="block text-sm font-bold sm:text-base">{question}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-mirai-text-subtle">{description}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-primary-accent transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>

        {GROUPS.map(({ id, heading, pages }) => (
        <section key={id} aria-labelledby={id} className="space-y-3">
          <h2 id={id} className="text-lg font-bold tracking-normal">{heading}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map(p => {
              const Icon = PAGE_ICONS[p.href] ?? Waypoints;
              return (
                <Link key={p.href} href={p.href} className="group flex flex-col gap-3 rounded-2xl border border-mirai-border bg-card p-5 shadow-xs transition-colors hover:border-primary">
                  <span className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mirai-surface-teal text-primary-accent">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 text-base font-bold">{p.navLabel}</span>
                    {p.prototype && <Badge variant="muted">試作</Badge>}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed text-mirai-text-subtle">{p.description}</span>
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-primary-accent">
                    開く <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
        ))}

      </main>

      <footer className="mt-4 bg-mirai-text px-4 py-6 text-xs leading-relaxed text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <LegalLinks />
        </div>
      </footer>
    </div>
  );
}
