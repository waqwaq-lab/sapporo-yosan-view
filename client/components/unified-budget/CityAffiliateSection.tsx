'use client';

/** 札幌市版: サンキー図で選んだ出資団体の、支払いの内訳（2026-12-26 追加）。評価や意見は書かない */
import Link from 'next/link';
import type { CityAffiliate } from '@/types/city-pages';
import { AFFILIATE_YEARS, KIND_KEYS, PAYMENT_KINDS, paymentTotal } from '@/app/lib/city-affiliates';
import { cityYen } from '@/app/lib/city-format';
import { cn } from '@/lib/utils';
import { FactRow } from './FactRow';

const yen = (n: number) => (n === 0 ? '0円' : cityYen(n));

export function CityAffiliateSection({ affiliate: a, year }: { affiliate: CityAffiliate; year: number }) {
  const link = 'text-primary-accent underline underline-offset-2';
  const cell = (y: number) => cn('py-1 pl-3 text-right tabular-nums', y === year && 'font-bold text-mirai-text');
  return <div className="space-y-3 pb-1 text-xs text-mirai-text-secondary">
    <table className="w-full">
      <caption className="mb-1 text-left text-xs font-bold text-mirai-text">市からの支払い（決算）</caption>
      <thead><tr className="border-b border-border text-mirai-text-muted"><th scope="col" className="text-left font-normal">種類</th>
        {AFFILIATE_YEARS.map(y => <th key={y} scope="col" className={cell(y)}>{y}年度</th>)}</tr></thead>
      <tbody>
        {KIND_KEYS.map(k => <tr key={k}><th scope="row" className="py-1 text-left font-normal">{PAYMENT_KINDS[k]}</th>
          <td className={cell(AFFILIATE_YEARS[0])}>{yen(a.previous[k])}</td><td className={cell(AFFILIATE_YEARS[1])}>{yen(a.current[k])}</td></tr>)}
        <tr className="border-t border-border"><th scope="row" className="py-1 text-left font-normal">合計</th>
          <td className={cell(AFFILIATE_YEARS[0])}>{yen(paymentTotal(a.previous))}</td><td className={cell(AFFILIATE_YEARS[1])}>{yen(paymentTotal(a.current))}</td></tr>
      </tbody>
    </table>
    <p className="leading-relaxed">左の予算の内訳ではありません。どの事業から払われたかは、市が公表していないため示していません。</p>
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-border pt-3">
      <FactRow k="法人の種類" v={a.form} />
      <FactRow k="担当" v={`${a.bureau} ${a.dept}`} />
      <FactRow k="市の出資割合" v={`${a.share}%`} />
    </dl>
    <p className="flex flex-wrap gap-x-4 gap-y-1">
      <a href={a.url} target="_blank" rel="noopener noreferrer" className={link}>出典（出資団体評価シート・PDF）</a>
      <Link href={`/affiliates?id=${a.id}`} className={link}>出資団体の一覧で見る</Link>
    </p>
  </div>;
}
