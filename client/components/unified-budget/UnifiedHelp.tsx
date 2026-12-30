'use client';

/**
 * サンキー図（/budget-sankey）のヘッダーの「説明」。図の読み方とデータの出典をまとめる。
 * 2026-12-26 札幌市版に改造: 国のデータ・AI 評価の説明を、札幌市の当初予算の説明に書き換えた。
 */
import Link from 'next/link';
import { DATA_IMPORTED_ON } from '@/app/lib/product';
import { HeaderHelp } from '@/client/components/HeaderHelp';

export function UnifiedHelp({ documents }: { documents: ReadonlyArray<{ url: string; title: string }> }) {
  return <HeaderHelp id="sankey-help" label="この図の説明">
        <h2 className="mb-2 text-[13px] font-bold">この図の読み方</h2>
        <dl className="space-y-2 text-mirai-text-subtle">
          <div><dt className="font-bold text-mirai-text">流れ</dt>
            <dd>左から、歳入 → 会計 → 所管（局）→ 項 → 目 → 事業 の順に、お金がどこからどこへ流れるかを1本の図で示します。帯の太さが金額です。目の列は、はじめは隠しています。列は右上の歯車（表示設定）で出し入れできます。</dd></div>
          <div><dt className="font-bold text-mirai-text">「当初予算」と「決算」</dt>
            <dd>上の欄で切り替えます。当初予算は、年度の初めに立てた見込みです。決算は、年度が終わったあとの、実際に入った額と使った額です。途中で足した予算や、前の年度から繰り越したお金も入るため、2つの額は大きく違うことがあります。2026年度は年度の途中なので、決算はまだありません。</dd></div>
          <div><dt className="font-bold text-mirai-text">表示件数と「N件」</dt>
            <dd>各列は金額の大きい順に上位だけを出し、残りは「1,234事業」のような集約ノードにまとめます。上部のバーで表示件数と表示位置を変えられます。</dd></div>
          <div><dt className="font-bold text-mirai-text">詳細パネル</dt>
            <dd>ノードをクリックすると左に詳細が出ます。事業なら、事業の内容、4年度の当初予算、決算額、款・項・目、出典のページを確認できます。</dd></div>
          <div><dt className="font-bold text-mirai-text">右端の「出資団体」</dt>
            <dd>市が出資する30団体のうち、その年度に支払いがあった団体と金額です。市の決算の額（業務委託料、指定管理費、補助金・交付金・負担金）で、左の予算の内訳ではありません。どの事業から払ったかは公表されていないため、金額の帯ではつながず、担当の局と団体を点線で結んでいます。市の評価シートの「本市の財政的関与」の額なので、担当の局だけが払ったとは限りません。公表は2023・2024年度の決算だけなので、2025・2026年度の図には2024年度の額を並べます。<Link href="/affiliates" className="text-primary-accent underline underline-offset-2">出資団体の一覧</Link>で内訳を比べられます。</dd></div>
          <div><dt className="font-bold text-mirai-text">事業ごとの支出先がない理由</dt>
            <dd>札幌市は、事業ごとの支出先や再委託を一覧で公表していません。推測で埋めず、列を設けていません。</dd></div>
        </dl>
        <h2 className="mb-2 mt-4 text-[13px] font-bold">データについて</h2>
        <ul className="m-0 list-disc space-y-1 pl-4 text-mirai-text-subtle">
          <li>2023〜2026年度の当初予算と、2023〜2025年度の決算です。一般会計、特別会計、企業会計の14会計が入っています。補正予算だけの図はありません。当初予算の図でも、事業の詳細に2025年度の決算額を出します。会計・局・事業名が合わない事業は「記載なし」です。データを取り込んだ日：{DATA_IMPORTED_ON}</li>
          <li>決算の図では、会計に入った額と使った額が一致しません。残ったお金は、次の年度へ繰り越したり、積み立てたりします。企業会計は、使った額のほうが大きいことがあり、足りない分は、手元に残してあるお金などで補います。</li>
          <li>決算の事業の「項」と「目」は、市の資料に直接は書かれていません。同じ年度の予算の事業と結び、事業の額を足すと市の明細書の目の額と1円単位で一致することを確かめて決めました。企業会計は「項」までです。</li>
          <li>国や市の「普通会計」の決算とは、会計の範囲が違うため、額が一致しません。</li>
          <li>全会計の合計には、会計の間の繰入れなど、同じお金を重ねて数えた分が含まれます。市が実際に使う額より大きくなります。</li>
          <li>会計から先の帯は、歳入の種類ごとの使い道を示すものではありません。どの収入がどの事業に使われたかは、この図からは分かりません。</li>
          <li>企業会計（病院、中央卸売市場、軌道整備、高速電車、水道、下水道）の歳入は、合計額だけです。</li>
          <li>複数の局が使う項と目は、局ごとに分けています。同じ名前の項が並ぶことがあります。</li>
          <li>2023年度は市長・市議会議員の選挙の年のため、必要最小限の「骨格予算」です。ほかの年度と単純には比べられません。</li>
          <li>市の資料（PDF）から自動で読み取り、会計ごとの歳入・歳出の合計を照合しています。決算は3年度とも、市の「各会計予算との比較表」、事項別明細書、企業会計の決算報告書の額と一致しました。引用するときは原本を確かめてください。</li>
        </ul>
        {documents.length > 0 && <>
          <h2 className="mb-2 mt-4 text-[13px] font-bold">この年度の出典</h2>
          <ul className="m-0 list-disc space-y-1 pl-4">
            {documents.map(d => <li key={d.url}><a href={d.url} target="_blank" rel="noopener noreferrer" className="text-primary-accent underline underline-offset-2">札幌市「{d.title}」（PDF）</a></li>)}
          </ul>
        </>}
        <h2 className="mb-2 mt-4 text-[13px] font-bold">このサイトについて</h2>
        <p className="text-mirai-text-subtle">市民向けの非公式な解説サイトです。札幌市の公開資料を加工したもので、札幌市やチームみらいが作成したものではありません。元のプログラムとソースコードについては<Link href="/terms#ip" className="text-primary-accent underline underline-offset-2">利用規約</Link>をご覧ください。</p>
  </HeaderHelp>;
}
