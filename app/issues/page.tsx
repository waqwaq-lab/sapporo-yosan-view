import type { ReactNode } from 'react';
import { AppHeader } from '@/components/navigation/AppHeader';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { ExternalLink } from '@/components/legal/LegalDocument';
import { FiscalHealth } from '@/client/components/city/FiscalHealth';
import { pageMetadata } from '@/app/lib/page-metadata';
import { COUNCIL_CHECKED_ON, COUNCIL_ENTRIES, COUNCIL_SITE, councilBillUrl, type CouncilEntry, type CouncilKey } from '@/app/lib/council-bills';
import { CITIES, COMPARISONS, EFFECTS, GAP_2035, ISSUES_DATES, ISSUE_SOURCES, OUTLOOK, REVIEW_CANDIDATES, REVISIONS } from '@/app/lib/city-issues';

export const metadata = pageMetadata('/issues');

const CARD = 'rounded-2xl border border-mirai-border bg-card p-5 sm:p-6';
const NOTE = 'text-xs leading-relaxed text-mirai-text-subtle';
const oku = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('ja-JP')}億円`;

const PROBLEMS: readonly { title: string; body: ReactNode }[] = [
  { title: '不足が広がる主な原因は、借金の返済です。', body: '2035年度までに、不足は381億円広がります。同じ期間に公債費（借金の返済）は374億円増え、市税などの一般財源は約100億円減る見込みです（ほかの経費は、合わせて約95億円減る見込みです）。市は、公債費が増える理由に、建設事業の増加と金利の上昇を挙げています。' },
  { title: '借金が、計画で目指した水準を大きく上回る見込みです。', body: '建設のための借金の残高は、2024年3月の計画では、対策をしたうえでピークを9,129億円に抑えるとしていました。2026年1月の推計では、対策をしない場合のピークが1兆1,975億円です。対策の有無が違うため単純には比べられませんが、計画の水準に戻すには大きな見直しが要ります。' },
  { title: 'このままでは、国の基準に触れるおそれがあります。', body: '市の推計では、実質公債費比率が2034年度に18%を超え、市債の発行に許可が要る団体になる可能性があります。2037年度には25%を超え、財政健全化計画が義務になる可能性があります。基金が尽きたあと、返済用の積立（減債基金）を不足の穴埋めに使った場合の推計です。' },
  { title: '自前の収入が少なく、支出は多い構造です。', body: '20の政令市の中で、市民一人当たりの市税は18番目です。一方、福祉などの扶助費は2番目、除雪を含む維持補修費は最も多い額です。' },
  { title: '自由に減らせる部分が小さいです。', body: '一般財源の90%は、職員費・公債費・扶助費と、除雪などそれに準じる経費です（市の分類、2026年度予算）。市民一人当たりの人件費は、すでに20市で最も少ない額です。' },
];

const PROPOSALS: readonly { title: string; body: string; city?: string; cityOn?: string; council: CouncilKey }[] = [
  { title: '建設事業を絞り、先に延ばす。', council: 'construction', body: '毎年の建設費と市債の発行額に上限を決めます。老朽化した学校や清掃工場の更新を優先し、下の表の事業から時期と規模を見直します。', city: '2027年度のはじめの予算には、契約済みや着手済みの建設事業だけを入れ、政策の判断が要るものは選挙のあとの補正予算で検討するとしています。' },
  { title: '建て替えに合わせて、学校をまとめる。', council: 'schools', body: '市の施設は、全体では市民一人当たり2.86㎡で、20市の平均3.23㎡より少なめです。ただし学校は1.16㎡で、平均の1.07㎡や福岡市の0.95㎡より広めです（面積は2021年3月末）。統合や、ほかの施設との複合化を進めます。通学の距離への配慮が条件です。' },
  { title: '事業に終わりの期限を付ける。', council: 'sunset', body: '期限が来たら効果を確かめ、確かめられない事業は縮小か廃止にします。補助金だけでなく、ほかの事業にも広げます。', city: '法律で決まったもの以外のすべての補助金に、終了か見直しの年度を決めるよう、各局に求めています。' },
  { title: '障がい福祉の給付を点検する。', council: 'benefits', body: '必要な人への給付は減らさず、事業所の運営と請求の点検を強めます。グループホームや就労継続支援などに使う「訓練等給付費」の予算は、2024年度の390億円から2026年度の530億円へ、36%増えました。負担の割合は、国が2分の1、道と市が4分の1ずつです。1%適正にできた場合、市の負担は約1.3億円減ります（試算）。', cityOn: '2026年12月28日に確認', city: '就労継続支援B型は、サービスの供給量が計画の見込みを超えたため、2026年1月から新しい事業所の指定を原則止めています。不正な請求をした事業所の指定の取り消しも行っています。' },
  { title: '入札をしない契約とシステム費を、比べられるようにする。', council: 'contracts', body: '2025年度の物品・役務の契約740億円のうち、332億円（45%）が、相手を特定して結ぶ特定随意契約です。提案を公募して選んだものも含まれ、多いこと自体は問題ではありません。公募したかどうかと再委託の割合が一目で分かる欄を市の一覧に加え、金額の大きいものから必要性を確かめます。国の制度に合わせるシステム標準化の予算は、2024年度の7億円から2026年度の45億円に増えました。移行したあとに毎年かかる費用も示します。', cityOn: '2026年12月28日に確認', city: '特定随意契約の相手と理由は、契約ごとに一覧で公表しています。2027年度の予算に向けて、委託する仕事の中身を点検し、出資団体への補助金の廃止や縮減など、できるものを反映するよう各局に求めています。' },
  { title: '利用者の負担を見直す。', council: 'fees', body: '使用料や敬老パス（市の一般財源の負担は、2026年度予算で38億円）が対象です。所得の低い人への配慮が条件です。敬老パスは、2026年4月に見直しが始まっています。対象は70歳以上から75歳以上に、利用者の負担は10〜24.3%から一律50%に、チャージの上限は年7万円から4万円に変わりました。2026年3月末までに持っていた人や申請を済ませた人には、経過措置があります。市は、5年後をめどに検証するとしています。' },
  { title: '税収を育てる。', council: 'revenue', body: '企業誘致などに取り組みます。ただし、増えた市税の75%は地方交付税の計算に入るため、手元に残るのは原則25%ほどです。' },
  { title: 'ふるさと納税で、手元に残る額を増やす。', council: 'furusato', body: '市民がほかの自治体などに寄附したことによる市民税の控除は、2026年度の課税分で109.7億円です。減った分の75%は地方交付税で補われるため、市の実際の負担は約27億円です（試算）。一方、市が2025年度に受け取った寄附は40.9億円で、募集の費用19.5億円を引くと21.4億円が残ります。受け入れを増やし、寄附額の48%にあたる費用の割合を下げます。この収支を毎年まとめて示すことも提案します。', city: '事業を行うときは、ふるさと納税などの活用を検討するよう、各局に求めています。' },
  { title: '観光とイベントは、成果を確かめてから増やす。', council: 'tourism', body: '2026年度の予算は、雪まつり8.3億円、観光の推進組織（DMO）6.2億円、定山渓5.4億円、スノーリゾート2.3億円で、合わせて22億円です。このうち11億円は、観光の振興に使いみちが決まっている宿泊税なので、減らしても市全体の不足を埋める効果は小さいです。ねらいは、使い方の質を上げることです。定山渓の宿泊者数と市内スキー場の来場者数は、2024年度の実績が市の予定に届きませんでした。事業ごとに目標と結果を公表し、届かなければ中身を変えます。', cityOn: '2026年度予算', city: '宿泊税を使う事業と金額の一覧を公表しています。雪まつりでは、収益を確保する方法の検討と、運営体制の見直しを進めています。' },
  { title: '基金の下限を決めて守る。', council: 'reserves', body: '貯金を使い切らないよう、残す額を先に決めます。除雪など、寒冷地に特有の費用への財政措置は国に求めます。' },
];

function Section({ id, title, lead, children }: { id: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return <section aria-labelledby={id} className="space-y-3">
    <h2 id={id} className="scroll-mt-24 text-xl font-bold tracking-normal sm:text-2xl">{title}</h2>
    {lead && <p className="text-sm leading-relaxed text-mirai-text-subtle">{lead}</p>}
    {children}
  </section>;
}

/** 対応案に関係する市議会の議案。題名を押すと、札幌市議会版（公開前は市の公式PDF）を新しいタブで開く */
function CouncilBills({ entry }: { entry: CouncilEntry }) {
  return <div className="mt-3 border-l-4 border-primary/40 pl-3">
    <h4 className="text-sm font-bold">市議会での動き</h4>
    {entry.bills.length > 0 && <ul className="mt-1 space-y-2">{entry.bills.map(b => <li key={b.id} className="leading-relaxed">
      <ExternalLink href={councilBillUrl(b)}>{b.title}</ExternalLink><span className="ml-2 inline-block text-xs text-mirai-text-subtle">{b.decided}</span>
      <p className={NOTE}>{b.relation}</p></li>)}</ul>}
    {entry.note && <p className={`${entry.bills.length ? 'mt-2' : 'mt-1'} ${NOTE}`}>{entry.note}</p>}
  </div>;
}

function Points({ items }: { items: readonly { title: string; body: ReactNode; city?: string; cityOn?: string; council?: CouncilKey }[] }) {
  return <ol className={`${CARD} space-y-5`}>
    {items.map((p, i) => <li key={p.title} className="flex gap-3">
      <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-mirai-surface-teal text-sm font-bold text-primary-accent">{i + 1}</span>
      <div className="min-w-0 text-sm leading-[1.9]"><h3 className="text-base font-bold">{p.title}</h3><p>{p.body}</p>
        {p.city && <p className="mt-1 text-mirai-text-subtle"><b>市の動き（{p.cityOn ?? '2026年10月'}）：</b>{p.city}</p>}
        {p.council && <CouncilBills entry={COUNCIL_ENTRIES[p.council]} />}</div>
    </li>)}
  </ol>;
}

/** 「課題と対応」。このページだけは作成者の評価・提案・試算を含む（2026-12-26 追加） */
export default function IssuesPage() {
  const { writtenOn, publishedOn, updatedOn, checkedOn } = ISSUES_DATES;
  return <div className="flex min-h-screen flex-col bg-background text-mirai-text">
    <AppHeader current="/issues" />
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
      <header className="space-y-3">
        <div className="rounded-2xl bg-mirai-gradient p-5 md:p-8 lg:p-10">
          <p className="text-sm font-bold">課題と対応</p>
          <h1 className="mt-1 text-2xl font-bold tracking-normal [word-break:auto-phrase] sm:text-3xl/10">借金の指標は良いが、貯金が尽きる見通し</h1>
          <p className="mt-2 text-sm font-medium leading-relaxed sm:text-[15px]">札幌市は毎年の不足を、貯金にあたる基金で埋めています。市の推計では、対策をしないと2031年度に使える基金がなくなります。福岡市・大阪市と比べると、先行きがいちばん厳しいと評価します。</p>
        </div>
        <div className={`${CARD} text-sm leading-relaxed`}>
          <p><b>このページは分析です。</b>ほかの画面は市の資料の数字を整理したものですが、ここには作成者の評価、対応案、概算が入っています。概算には「試算」と書きました。札幌市の見解ではありません。</p>
          <p className="mt-2 text-xs text-mirai-text-subtle">書いた日：{writtenOn}{publishedOn && `　公開日：${publishedOn}`}{updatedOn && `　更新日：${updatedOn}`}　資料を確認した日：{checkedOn}</p>
        </div>
      </header>

      <Section id="health" title="財政の顔色：いまは笑顔、このままなら泣き顔へ" lead="国が決めた財政の基準に触れるかどうかを、顔の表情で表しました。"><FiscalHealth /></Section>

      <Section id="outlook" title="不足は10年で210億円から591億円へ" lead="札幌市が2026年1月に公表した推計で、対策をしない場合の一般会計の収支不足です。">
        <div className={CARD}>
          <ul className="space-y-1.5 text-sm tabular-nums">
            {OUTLOOK.map(o => <li key={o.year}>
              {o.year === 2031 && <p className="mb-1.5 mt-2 border-t border-dashed border-mirai-text-muted pt-1.5 text-xs font-bold">ここから、使える基金の残高がマイナスになる計算です</p>}
              <div className="grid grid-cols-[5em_minmax(0,1fr)_5em] items-center gap-2"><span>{o.year}年度</span>
                <span className="block h-4 rounded-r bg-primary" style={{ width: `${o.gap / GAP_2035 * 100}%` }} aria-hidden="true" /><b className="text-right">{oku(o.gap)}</b></div>
            </li>)}
          </ul>
          <details className="mt-4 text-sm"><summary className="cursor-pointer font-bold text-primary-accent">公債費と基金の残高も表で見る</summary>
            <div className="overflow-x-auto"><table className="mt-2 w-full whitespace-nowrap text-right tabular-nums">
              <thead><tr className="border-b border-mirai-border text-xs"><th scope="col" className="py-1.5 text-left">年度</th><th scope="col" className="px-2">収支不足</th><th scope="col" className="px-2">公債費</th><th scope="col">使える基金</th></tr></thead>
              <tbody>{OUTLOOK.map(o => <tr key={o.year} className="border-b border-border"><th scope="row" className="py-1.5 text-left font-normal">{o.year}</th><td className="px-2">{oku(o.gap)}</td><td className="px-2">{oku(o.debt)}</td><td>{oku(o.fund)}</td></tr>)}</tbody>
            </table></div>
            <p className={`mt-2 ${NOTE}`}>公債費は一般財源の分です。使える基金は、財政調整基金と、まちづくり推進基金・土地開発基金の現金分の合計で、年度末の残高です。</p>
          </details>
        </div>
        <div className={`${CARD} text-sm leading-[1.9]`}><h3 className="text-base font-bold">推計のあとに分かったこと（2026年10月）</h3>
          <p>2026年度末の使える基金は、推計の780億円から865億円へ、85億円よくなる見込みです。それでも市は、2031年度に基金がなくなるおそれがあるとしています。2025年度の決算では、財政調整基金の取り崩しが過去最大の81億円でした。</p></div>
      </Section>

      <Section id="problems" title="問題点"><Points items={PROBLEMS} /></Section>

      <Section id="proposals" title="対応案（優先する順）" lead="順番と内容は、作成者の考えです。"><Points items={PROPOSALS} />
        <p className={NOTE}>「市議会での動き」は、2026年の議案・意見書など208件から、作成者が関係すると判断したものです（{COUNCIL_CHECKED_ON}に確認）。題名を押すと{COUNCIL_SITE ? '札幌市議会版（非公式）の議案ページ' : '市の公式の議案PDF'}が開きます。議案が対応案に賛成しているという意味ではありません。</p>
        <div className={CARD}><h3 className="text-base font-bold">時期や規模を見直す候補</h3>
          <div className="overflow-x-auto"><table className="mt-2 w-full min-w-[30rem] text-left text-sm">
            <thead><tr className="border-b border-mirai-border text-xs"><th scope="col" className="py-2">事業</th><th scope="col" className="px-3 text-right">10年の合計</th><th scope="col">市の推計での扱い</th></tr></thead>
            <tbody>{REVIEW_CANDIDATES.map(r => <tr key={r.name} className="border-b border-border"><th scope="row" className="py-2 font-bold">{r.name}</th><td className="whitespace-nowrap px-3 text-right tabular-nums">{oku(r.total)}</td><td>{r.status}</td></tr>)}</tbody>
          </table></div>
          <p className={`mt-2 ${NOTE}`}>市の推計表の2026〜2035年度の合計です。国の補助金や市債を含む事業費で、市の一般財源の負担額ではありません。「見直す候補」としたのは作成者の判断です。</p></div>
      </Section>

      <Section id="simulation" title="どの対策がどれくらい効くか（試算）" lead={`2035年度の不足${GAP_2035}億円に対する、効果の大きさの目安です。小さな節約を重ねるだけでは足りず、建設費の見直しが欠かせません。`}>
        <div className={CARD}>
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-mirai-border text-xs"><th scope="col" className="py-2">対策</th><th scope="col" className="px-2 text-right">1年の効果</th><th scope="col" className="text-right">不足に占める割合</th></tr></thead>
            <tbody>{EFFECTS.map(e => <tr key={e.name} className="border-b border-border"><th scope="row" className="py-2 font-bold">{e.name}
              <span aria-hidden="true" className="mt-1 block h-2 rounded-r bg-primary" style={{ width: `max(2px, ${e.yearly / EFFECTS[0].yearly * 100}%)` }} /></th>
              <td className="whitespace-nowrap px-2 text-right tabular-nums">約{e.yearly < 10 ? e.yearly.toFixed(1) : Math.round(e.yearly)}億円</td><td className="whitespace-nowrap text-right tabular-nums">約{e.yearly / GAP_2035 < 0.01 ? (e.yearly / GAP_2035 * 100).toFixed(1) : Math.round(e.yearly / GAP_2035 * 100)}%</td></tr>)}</tbody>
          </table>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            <li>減らす割合は、大きさを比べるために置いたものです。実現できるという意味ではなく、市民の暮らしへの影響も入っていません。</li>
            <li>建設費の効果は多めに出ています。返済額が減ると地方交付税も減りますが、それを引いていません。</li>
          </ul>
          <details className="mt-4 text-sm"><summary className="cursor-pointer font-bold text-primary-accent">計算の前提</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-mirai-text-subtle">
              <li>建設費：市の推計額を2027年度から一律に減らした場合の、2035年度の効果です。財源に占める割合は市債54%、一般財源19%（どちらも市の推計から計算）。市債は利率3.54%、30年の元利均等で返すと置きました。</li>
              <li>その他の経費：2026年度予算の「その他一般経費」817億円、「指定管理委託料」154億円、「その他政策経費」338億円の合計です。</li>
              <li>使用料：2024年度決算の110.6億円に、利用が減らないと置いて掛けました。</li>
              <li>訓練等給付費：2026年度予算の530億円のうち、市が負担する4分の1で計算しました。</li>
              <li>ほかの対応案は、効果を計算できる根拠が足りないため、載せていません。</li>
            </ul></details></div>
      </Section>

      <Section id="comparison" title="福岡市・大阪市との比較" lead="緑が札幌市です。上の3つは2025年度の決算、一人当たりの額は2024年度の普通会計決算を2025年1月1日の人口で割ったものです。順位は20の政令市の中での札幌市の位置です。">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{COMPARISONS.map(c => { const max = Math.max(...c.values); return <div key={c.title} className="rounded-2xl border border-mirai-border bg-card p-4">
          <h3 className="text-sm font-bold">{c.title}</h3><p className={NOTE}>{c.note}</p>
          <ul className="mt-2 space-y-1 text-sm tabular-nums">{c.values.map((v, i) => <li key={CITIES[i]} className={`grid grid-cols-[2.5em_minmax(0,1fr)_4.8em] items-center gap-2 ${i === 0 ? 'font-bold' : ''}`}><span>{CITIES[i]}</span>
            <span aria-hidden="true" className={`block h-3 rounded-r ${i === 0 ? 'bg-primary' : 'bg-[#b1b1b1]'}`} style={{ width: `${v / max * 100}%` }} /><span className="text-right">{v.toFixed(c.digits)}{c.unit}</span></li>)}</ul>
          <p className={`mt-2 ${NOTE}`}>札幌市は{c.rank}</p></div>; })}</div>
        <div className={CARD}><dl className="space-y-3 text-sm leading-relaxed">
          <div><dt className="font-bold">札幌市：借金は軽いが、これから重くなる</dt><dd>自前の収入も貯金も、3市で最も弱い状態です。</dd></div>
          <div><dt className="font-bold">福岡市：借金は3市で最も重いが、改善中</dt><dd>公債費は、2025年度の912億円から2032年度の809億円へ減る見通しです。</dd></div>
          <div><dt className="font-bold">大阪市：3市で最も体力がある</dt><dd>10年間、毎年52億〜260億円の不足を見込みますが、財政調整基金が約3,100億円あります。</dd></div>
          </dl><p className={`mt-3 ${NOTE}`}>将来の推計は、市ごとに前提が違います。大阪市は税収の伸びを見込み、札幌市は見込んでいません。不足額をそのまま比べることはできません。</p>
        </div>
      </Section>

      <Section id="unknown" title="確認できていないこと"><ul className={`${CARD} list-disc space-y-2 !pl-9 text-sm leading-relaxed`}>
        <li>市の推計には、実施が決まっていない事業の仮の金額が入っています。2027年度以降の物価や人件費単価の上昇は見込んでいません。</li>
        <li>市は2026年度に「見直しの方向性を示すことを検討する」としています。まとまった形で公表されたものは、2026年12月26日の時点では見つけられませんでした。</li>
        <li>対応案が市民の暮らしに与える影響は、事業ごとには調べていません。</li>
        <li>障がい福祉の給付、契約、観光の提案は、金額の増え方や大きさから見た点検の候補です。無駄だと確かめたものではありません。</li>
        <li>市議会は、2026年の議案だけを調べました。議員の質問と市の答弁、2025年以前の議案は調べていません。</li>
      </ul></Section>

      <Section id="sources" title="出典と更新の記録"><div className={`${CARD} space-y-3 text-sm leading-relaxed`}>
        {ISSUE_SOURCES.map(g => <div key={g.group}><h3 className="font-bold">{g.group}</h3><ul className="list-disc pl-5">{g.items.map(s => <li key={s.url}><ExternalLink href={s.url}>{s.title}</ExternalLink></li>)}</ul></div>)}
        <div className="border-t border-mirai-border pt-3"><h3 className="font-bold">更新の記録</h3><ul>{REVISIONS.map(r => <li key={r.on + r.what}>{r.on}　{r.what}</li>)}</ul></div>
      </div></Section>
    </main>
    <footer className="mt-4 bg-mirai-text px-4 py-6 text-xs leading-relaxed text-white sm:px-6 lg:px-8"><div className="mx-auto max-w-6xl"><LegalLinks /></div></footer>
  </div>;
}
