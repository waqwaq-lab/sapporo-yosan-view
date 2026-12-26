'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CopyPromptButton } from '@/components/analyze/CopyPromptButton';
import { MARK, StepNumber } from '@/components/analyze/parts';
import { CHAT_SERVICES, DOWNLOAD_DIR, MAIN_FILE, NOTICE, PROMPT, README_FILE, buildPromptText } from '@/app/analyze/content';

const ROW = 'grid grid-cols-[32px_minmax(0,1fr)] items-start gap-x-3.5 gap-y-2.5';
const BODY = 'col-span-2 min-w-0 sm:col-span-1 sm:col-start-2';

/**
 * /analyze の手順。2026-12-26 札幌市版に改造: 先頭に「データをダウンロードする」を足し、
 * 利用状況の計測と、依頼文を URL で外部へ渡す動きを外した。
 */
export function PromptComposer({ example }: { example: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [question, setQuestion] = useState<string>(PROMPT.question);
  const [notice, setNotice] = useState<'opened' | 'failed' | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const text = buildPromptText(question);

  // HTMLだけが先に表示された間の入力は、Reactの初期化時に例文で上書きされる。更新できるようになってから編集を有効にする
  useEffect(() => { setReady(true); }, []);
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [question]);

  const onOpen = () => {
    setNotice('opened');
    const copying = navigator.clipboard?.writeText(text);
    if (!copying) { setNotice('failed'); return; }
    copying.catch(() => setNotice('failed'));
  };
  const file = 'inline-flex min-h-11 items-center gap-2 rounded-full border border-[#b1b1b1] bg-white px-4 text-[13px] font-bold text-mirai-text hover:border-mirai-text';

  return <>
    <li className={ROW}>
      <StepNumber n={1} /><b className="text-base leading-8">データをダウンロードする</b>
      <div className={BODY + ' space-y-2'}>
        <div className="flex flex-wrap gap-2">
          <a href={DOWNLOAD_DIR + MAIN_FILE} download className={file}>当初予算（事業ごと・4年度分）CSV ↓</a>
          <a href={DOWNLOAD_DIR + README_FILE} download className={file}>データの説明 ↓</a>
        </div>
        <p className="text-[13px] leading-[1.7] text-[#4c4c4c]">契約、基金、事業評価を調べるときは、<a href="#h-data" className="text-primary-accent underline underline-offset-4">下の一覧</a>から選んでください。</p>
      </div>
    </li>
    <li className={ROW}>
      <StepNumber n={2} /><b className="text-base leading-8">この文をコピーする</b>
      <div className={BODY + ' relative'}>
        <div data-testid="prompt-text" className="flex flex-col gap-1 rounded-[14px] border border-[#e5e0d6] bg-[#f7f4f0] px-3 pb-16 pt-3.5 text-[15px] leading-[1.75] break-words sm:px-[18px]">
          <p>{PROMPT.before}</p>
          <div className="flex flex-wrap items-start gap-x-1">
            <span className="py-1.5">{PROMPT.label}</span>
            <textarea ref={textareaRef} aria-label="知りたいこと（書き換えられます）" data-testid="prompt-question" rows={1} readOnly={!ready} value={question}
              onChange={e => { setQuestion(e.target.value.replace(/[\r\n]+/g, ' ')); setNotice(null); }}
              className="min-w-[min(100%,16em)] flex-1 resize-none overflow-hidden rounded-md border border-dashed border-[#c9b800] bg-[#fffd96] px-2 py-1 text-base leading-[1.75] text-inherit outline-none [field-sizing:content] focus:border-solid focus:border-primary-accent focus:ring-2 focus:ring-primary-accent/30 sm:text-[15px]" />
          </div>
          <p>{PROMPT.after}</p>
        </div>
        <div className="absolute bottom-3 left-3"><CopyPromptButton key={text} disabled={!ready} text={text} onResult={ok => setNotice(ok ? null : 'failed')} /></div>
      </div>
    </li>
    <li className={ROW}>
      <StepNumber n={3} />
      <b className="text-base leading-8"><mark className={MARK}>色の付いたところ</mark>を、あなたの知りたいことに書き換える</b>
    </li>
    <li className={ROW}>
      <StepNumber n={4} /><b className="text-base leading-8">お使いのAIにファイルを付けて、文を貼って送る</b>
      <div className={BODY + ' flex flex-col gap-3'}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
          {CHAT_SERVICES.map(s => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" onClick={onOpen} data-testid={`open-${s.id}`}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-mirai-text px-3.5 text-[15px] font-bold text-white no-underline hover:opacity-85 sm:flex-none sm:px-[22px]">
            {s.label}を開く<span aria-hidden="true">↗</span><span className="sr-only">（新しいタブで開きます）</span></a>)}
          <p data-testid="copy-notice" aria-live="polite" className={`basis-full text-xs leading-[1.6] ${notice === 'opened' ? 'font-bold text-primary-accent' : 'text-mirai-text-muted'}`}>
            {notice === 'opened' ? `✔ ${NOTICE.opened}` : notice === 'failed' ? NOTICE.failed : NOTICE.hint}</p>
        </div>
        {notice === 'failed' && <textarea readOnly value={text} rows={5} aria-label="依頼文" data-testid="prompt-fallback" onFocus={e => e.currentTarget.select()}
          className="w-full resize-none rounded-xl border border-[#e5e0d6] bg-white px-3 py-2 text-sm leading-[1.7]" />}
        <p className="mt-1 text-[13px] leading-[1.7] text-[#4c4c4c]">たとえば、次のような答えになります（数字は、このデータを実際に集計したものです）。</p>
        {example}
      </div>
    </li>
  </>;
}
