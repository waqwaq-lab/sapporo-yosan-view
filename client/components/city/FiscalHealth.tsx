import { HEALTH_CHECKED_ON, HEALTH_OUTLOOK, HEALTH_RATIOS, SURPLUS_SOURCES, healthLevel, outlookLevel, type HealthLevel, type HealthRatio } from '@/app/lib/city-health';

const LEVELS: Record<HealthLevel, { label: string; body: string; face: string; fill: string }> = {
  good: { label: '基準の内側', body: '国の基準に触れる比率はありません。', face: '笑顔', fill: '#8fdcc8' },
  permit: { label: '市債に許可が要る', body: '市債を発行するのに、国の許可が要ります。', face: '不安な顔', fill: '#dfe89a' },
  yellow: { label: 'イエローカード', body: '早期健全化団体。財政健全化計画を作る義務があります。', face: '困った顔', fill: '#ffd24d' },
  red: { label: 'レッドカード', body: '財政再生団体。国の指導の下で、市のサービスの水準などを厳しく見直します。', face: '泣き顔', fill: '#f58a80' },
};
const MOUTH: Record<HealthLevel, string> = { good: 'M30 58 Q48 78 66 58', permit: 'M31 65 Q39.5 57 48 65 T65 65', yellow: 'M32 70 Q48 56 64 70', red: 'M30 74 Q48 52 66 74' };

function Face({ level }: { level: HealthLevel }) {
  return <svg viewBox="0 0 96 96" role="img" aria-label={LEVELS[level].face} className="size-20 shrink-0 sm:size-24">
    <circle cx="48" cy="48" r="44" fill={LEVELS[level].fill} stroke="#1f2937" strokeWidth="2.5" />
    <g fill="none" stroke="#1f2937" strokeWidth="4" strokeLinecap="round">
      {level === 'good' ? <path d="M27 42 Q33 33 39 42 M57 42 Q63 33 69 42" /> : <><circle cx="33" cy="43" r="2.5" fill="#1f2937" /><circle cx="63" cy="43" r="2.5" fill="#1f2937" /></>}
      {(level === 'yellow' || level === 'red') && <path d="M25 33 L38 27 M71 33 L58 27" />}
      <path d={MOUTH[level]} />
    </g>
    {level === 'red' && <path d="M27 51 Q20 62 27 65 Q34 62 27 51 M69 51 Q62 62 69 65 Q76 62 69 51" fill="#dff1ff" stroke="#1f2937" strokeWidth="1.5" />}
  </svg>;
}

/** 赤字が無い比率は、代わりに黒字の率を書く。市が公表していない年度は、計算せずにそう書く */
function Ratio({ ratio: r, of }: { ratio: HealthRatio; of: 'value' | 'previous' }) {
  if (r[of] !== null) return <>{r[of]}%</>;
  const surplus = r.surplus?.[of], small = 'block text-xs font-normal text-mirai-text-subtle';
  return surplus ? <>黒字 {surplus}<span className={small}>赤字なし</span></> : <>赤字なし<span className={small}>黒字の率は未公表</span></>;
}

/** 「財政の顔色」。顔は国の基準だけで決まる（app/lib/city-health.ts） */
export function FiscalHealth() {
  const steps = [
    { year: 2025, when: '決算', level: healthLevel(HEALTH_RATIOS), ratio: `${HEALTH_RATIOS[2].value}%` },
    ...HEALTH_OUTLOOK.map(o => ({ year: o.year, when: '対策をしない場合', level: outlookLevel(o.over), ratio: `${o.over}%超` })),
  ];
  return <div className="space-y-4">
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{steps.map((s, i) => <li key={s.year}
      className={`flex items-center gap-4 rounded-2xl border bg-card p-4 lg:flex-col lg:text-center ${i ? 'border-dashed border-mirai-text-muted' : 'border-2 border-primary'}`}>
      <Face level={s.level} />
      <div className="min-w-0 text-sm leading-relaxed"><p className="font-bold">{s.year}年度<span className="ml-1.5 inline-block text-xs font-normal text-mirai-text-subtle">{s.when}</span></p>
        <h3 className="text-base font-bold">{LEVELS[s.level].label}</h3>
        <p className="text-xs tabular-nums text-mirai-text-subtle">実質公債費比率 {s.ratio}</p>
        <p className="mt-1 text-xs">{LEVELS[s.level].body}</p></div>
    </li>)}</ol>
    <div className="rounded-2xl border border-mirai-border bg-card p-5 sm:p-6">
      <h3 className="text-base font-bold">4つの比率と国の基準</h3>
      <div className="overflow-x-auto"><table className="mt-2 w-full text-right text-sm tabular-nums [&_td]:whitespace-nowrap max-sm:text-xs">
        <thead><tr className="border-b border-mirai-border text-xs"><th scope="col" className="py-2 text-left">比率（低いほど良い）</th><th scope="col" className="px-2 max-sm:hidden">2024年度</th><th scope="col" className="px-2">2025年度</th><th scope="col" className="px-2">イエロー<wbr />カード<span className="block font-normal">以上</span></th><th scope="col">レッド<wbr />カード<span className="block font-normal">以上</span></th></tr></thead>
        <tbody>{HEALTH_RATIOS.map(r => <tr key={r.name} className="border-b border-border"><th scope="row" className="py-2 text-left">{r.name}<span className="block text-xs font-normal text-mirai-text-subtle">{r.meaning}</span></th>
          <td className="px-2 max-sm:hidden"><Ratio ratio={r} of="previous" /></td><td className="px-2 font-bold"><Ratio ratio={r} of="value" /></td><td className="px-2">{r.yellow}%</td><td>{r.red === null ? '基準なし' : `${r.red}%`}</td></tr>)}</tbody>
      </table></div>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-relaxed text-mirai-text-subtle">
        <li>「黒字」の率は、市の標準的な収入の規模（標準財政規模）に対する黒字の割合です。ほかの比率とは逆に、大きいほど赤字から遠いことを示します。イエローカードとレッドカードの基準は赤字の割合なので、黒字ならどちらにも届きません。</li>
        <li>実質赤字比率の黒字は、市の「実質収支比率」です。連結実質赤字比率の2024年度の黒字は、市の資料にある会計ごとの率（黒字の会計の計4.61%、赤字の病院事業会計0.22%）を、このサイトで差し引きしました。2025年度の会計ごとの率は、市がまだ公表していません。出典：{SURPLUS_SOURCES.map((s, i) => <span key={s.url}>{i > 0 && '、'}<a href={s.url} target="_blank" rel="noopener noreferrer" className="text-primary-accent underline underline-offset-2">{s.title} ↗</a></span>)}</li>
        <li>顔は、国の基準だけで決めています。4つの比率のうち、いちばん悪いものに合わせます。「不安な顔」は、実質公債費比率が18%以上のときです。</li>
        <li>この4つの比率に、使える基金の残りは直接は表れません。いまが笑顔でも、貯金が減っていることは下の推計で見てください。</li>
        <li>2034年度からの顔は、市が2026年1月に公表した試算によります。対策をせず、基金が尽きたあとは返済用の積立（減債基金）を不足の穴埋めに使った場合で、市は「可能性がある」としています。</li>
        <li>イエローカードは早期健全化基準、レッドカードは財政再生基準のたとえです。2024年度の決算で基準に触れた市町村は、レッドカードの北海道夕張市だけでした。</li>
        <li>比率と基準は、{HEALTH_CHECKED_ON}に確認しました。</li>
      </ul>
    </div>
  </div>;
}
