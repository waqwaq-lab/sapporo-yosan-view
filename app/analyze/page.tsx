import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { AppHeader } from '@/components/navigation/AppHeader';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { PromptComposer } from '@/components/analyze/PromptComposer';
import { DATA_IMPORTED_ON, PRODUCT_TITLE } from '@/app/lib/product';
import { pageMetadata } from '@/app/lib/page-metadata';
import { DOWNLOADS, DOWNLOAD_DIR, EXAMPLE_LINK, EXAMPLE_SERIES, PROMPT_TEXT, README_FILE, attribution } from './content';

export const metadata = pageMetadata('/analyze');

const BUBBLE = 'max-w-full rounded-[20px] rounded-br-[4px] bg-[#f0efec] px-[18px] py-2.5 text-sm leading-[1.75] text-mirai-text';
const CARD = 'rounded-[20px] border border-[#d2d2d2] bg-card p-5 sm:p-7';
const LINK = 'text-primary-accent underline underline-offset-4';

/** 答えの例の棒グラフ。最大値を 117px の高さに合わせる */
function ExampleChart() {
  const max = Math.max(...EXAMPLE_SERIES.map(s => s.thousandYen));
  return <div role="img" aria-label={`除雪の当初予算の推移。${EXAMPLE_SERIES.map(s => `${s.year}年度約${s.label}円`).join('、')}`}
    className="max-w-[520px] rounded-xl border border-[#e5e5e5] px-2 pb-3 pt-4 text-xs tabular-nums sm:px-[18px]">
    <div className="grid h-[150px] auto-cols-fr grid-flow-col items-end gap-3.5 border-b border-[#b1b1b1]">
      {EXAMPLE_SERIES.map(s => <div key={s.year} className="flex h-full flex-col items-center justify-end">
        <b className="mb-1 whitespace-nowrap">{s.label}</b><i className="block w-[70%] rounded-t-[3px] bg-primary" style={{ height: `${Math.round(s.thousandYen / max * 117)}px` }} /></div>)}
    </div>
    <div className="mt-1.5 grid auto-cols-fr grid-flow-col gap-3.5 text-center text-mirai-text-muted">{EXAMPLE_SERIES.map(s => <span key={s.year}>{s.year}</span>)}</div>
    <div className="mt-1 text-right text-mirai-text-muted">年度別の当初予算</div>
  </div>;
}

/**
 * 「自分で分析する」。2026-12-26 札幌市版に改造: 国の API・MCP・スキル・作例の案内を外し、
 * 市のデータのダウンロードと、AI に貼る依頼文にした。
 */
export default function AnalyzePage() {
  return <div className="flex min-h-screen flex-col bg-background text-mirai-text">
    <AppHeader current="/analyze" />
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-14 px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      <section aria-labelledby="h-hero" className="-mx-4 flex flex-col gap-5 bg-mirai-gradient px-4 py-6 sm:mx-0 sm:rounded-3xl sm:p-10 lg:p-14">
        <h1 id="h-hero" className="text-[28px]/[1.35] font-bold tracking-normal [word-break:auto-phrase] sm:text-[44px]/[1.35]">あなたの手元でも<br />札幌市の予算を分析してみよう。</h1>
        <p className="text-base font-medium leading-[1.9] [word-break:auto-phrase]">専門知識もプログラミングも要りません。<br />データをダウンロードして、ふだん使っているAIに渡すだけで、気になる分野の集計やグラフづくりができます。</p>
        <div className="flex flex-col gap-4 rounded-[20px] bg-white px-3 py-4 shadow-[0_12px_32px_-16px_rgba(15,94,82,.45)] sm:p-6">
          <h2 className="text-lg font-bold leading-normal">自分の知りたいことで試すには</h2>
          <ol className="flex flex-col gap-[18px]">
            <PromptComposer example={<div aria-label="答えの例" className="flex min-w-0 flex-col gap-[18px] rounded-[14px] border border-[#e5e0d6] px-3 pb-[22px] pt-5 sm:px-8">
              <p className={`${BUBBLE} self-end whitespace-pre-wrap sm:max-w-[560px]`}>{PROMPT_TEXT}</p>
              <div className="flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-primary-accent"><span aria-hidden="true" className="flex size-[26px] items-center justify-center rounded-full bg-mirai-surface-teal"><Sparkles className="size-[15px]" fill="currentColor" /></span>答えの例</span>
                <div className="flex max-w-[760px] min-w-0 flex-col gap-3.5 text-sm leading-[1.9]">
                  <p>事業名に「除雪」が入る事業の当初予算は、2023年度が<b>約190億円</b>、2024年度が約195億円、2025年度が<b>約209億円</b>、2026年度が約199億円です。ほとんどが一般会計・建設局の「道路除雪費」です。</p>
                  <ExampleChart />
                  <Link href={EXAMPLE_LINK} className={'text-[13px] font-bold ' + LINK}>2026年度の事業をサンキー図で見る</Link>
                  <p>分からないこと：事業名に「除雪」が入らない雪対策は含みません。当初予算なので、年度の途中で足した補正予算や、実際に使った額はこの集計では分かりません。</p>
                  <p className="text-xs text-mirai-text-subtle">出典：札幌市「各会計予算説明書」「局別施策の概要」（2023〜2026年度）を加工。除雪にかかわる事業は各年度4件です。</p>
                </div>
              </div>
            </div>} />
          </ol>
          <p className="border-t border-[#eee] pt-3.5 text-xs leading-[1.8] text-mirai-text-muted">
            ※ ChatGPT も Claude も、無料プランで使えます（1日に渡せるファイルの数や使える量に制限があります）。<br />
            ※ アプリを入れなくても、ブラウザで使えます。はじめて使うときは、会員登録（無料）が必要な場合があります。<br />
            ※ ファイルを読み込めるAIが必要です。どのAIで正しく動くかは、まだ確かめていません。<br />
            ※ 回答は、お使いのAIがその場で作るものです。数字や解釈の正しさを保証するものではありません。元のデータと市の資料で確かめてください。
          </p>
        </div>
      </section>

      <section aria-labelledby="h-data" className="flex flex-col gap-5">
        <div><h2 id="h-data" className="scroll-mt-24 text-2xl font-bold tracking-normal">データの一覧</h2>
          <p className="mt-2 text-[15px] leading-[1.8] text-[#4c4c4c]">表計算ソフトでも開ける CSV です。データを取り込んだ日：{DATA_IMPORTED_ON}</p></div>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {DOWNLOADS.map(d => <li key={d.file} className="flex flex-col gap-2 rounded-2xl border border-mirai-border bg-card p-5 text-sm shadow-xs">
            <h3 className="text-base font-bold">{d.title}</h3><p className="flex-1 leading-relaxed text-mirai-text-subtle">{d.detail}</p>
            <p className="text-xs text-mirai-text-muted">単位：{d.unit}・{d.rows.toLocaleString('ja-JP')}行<br />出典：{d.source}</p>
            <a href={DOWNLOAD_DIR + d.file} download className={'font-bold ' + LINK}>CSV をダウンロード ↓</a></li>)}
        </ul>
        <div className={CARD + ' text-sm leading-[1.9]'}>
          <h3 className="text-base font-bold">使うときに気を付けること</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>予算（当初）、決算、契約金額（契約期間全体の額）は別の数字です。足したり引いたりできません。</li>
            <li>予算の事業、事業評価調書の事業、契約には、共通の番号がありません。</li>
            <li>全会計の予算には、会計どうしの受け渡しが含まれます。そのまま合計すると、実際に使う額より大きくなります。</li>
            <li>2023年度の一般会計は、選挙の年のため必要最小限にしぼった「骨格予算」です。</li>
            <li>空欄は「記載なし」で、0とは区別しています。</li>
          </ul>
          <a href={DOWNLOAD_DIR + README_FILE} download className={'mt-3 inline-block font-bold ' + LINK}>データの説明（出典のURLつき）をダウンロード ↓</a>
        </div>
      </section>

      <section aria-labelledby="h-terms" className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className={CARD + ' min-w-0 space-y-3.5'}>
          <h2 id="h-terms" className="text-[22px] font-bold tracking-normal">分析を公開するときは</h2>
          <p className="text-sm leading-[1.9]">このサイトのデータを使うときは、出典と、加工したデータであることを書いてください。</p>
          <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-mirai-text p-4 font-mono text-[13px] leading-relaxed text-white">{attribution(PRODUCT_TITLE)}</pre>
          <p className="text-sm"><Link href="/terms#ip" className={LINK}>出典と利用条件</Link></p>
        </div>
        <div className={CARD + ' space-y-3 text-sm leading-[1.85]'}>
          <h2 className="text-base font-bold">よくある質問</h2>
          <p><b>AIに渡しても大丈夫？</b><br />どれも、市が公開している資料から作ったデータです。質問の文に、自分や他の人の個人情報を書かないでください。</p>
          <p><b>答えが正しいか不安</b><br />元になった事業の名前を聞き、このサイトの画面と市の資料で確かめてください。</p>
        </div>
      </section>
    </main>
    <footer className="bg-mirai-text px-4 py-7 text-xs leading-[1.9] text-white sm:px-6 lg:px-8"><div className="mx-auto max-w-6xl"><LegalLinks /></div></footer>
  </div>;
}
