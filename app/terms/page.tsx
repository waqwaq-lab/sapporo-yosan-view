import type { Metadata } from 'next';
import Link from 'next/link';
import { pageUrl } from '@/app/lib/site-url';
import { ExternalLink, LegalDocument, LegalSection } from '@/components/legal/LegalDocument';
import { LEGAL_UPDATED } from '@/app/lib/legal';
import { AFFILIATE_SOURCES, CITY_SOURCES, CONTRACT_SOURCES, EVALUATION_SOURCES, FUND_SOURCES, SETTLEMENT_SOURCE, SETTLEMENT_YEAR } from '@/app/lib/city-sources';
import { CONTACT_EMAIL, DATA_IMPORTED_ON, MODIFIED_ON, PRODUCT_NAME, PRODUCT_TITLE, SOURCE_URL, UPSTREAM_COMMIT, UPSTREAM_URL } from '@/app/lib/product';

export const metadata: Metadata = {
  title: `利用規約｜${PRODUCT_TITLE}`,
  description: `${PRODUCT_TITLE}の利用規約。`,
  alternates: { canonical: pageUrl('/terms') },
};

/**
 * 利用規約。2026-12-26 札幌市版に改造: 運営者・連絡先・出典を書き換え、意見投稿と AI 機能の条項を外し、
 * 非公式サイトであることと、元のプログラムの改造について足した。
 */
export default function TermsPage() {
  return (
    <LegalDocument
      title="利用規約"
      updated={LEGAL_UPDATED}
      lead={<p>この利用規約（以下「本規約」）は、個人（以下「運営者」）が作成したウェブサイト「{PRODUCT_NAME}」（以下「本サービス」）の利用条件を定めるものです。本サービスを利用する方（以下「ユーザー」）は、本規約に同意したものとみなします。</p>}
    >
      <LegalSection id="service" heading="第1条（本サービスの内容）">
        <ol>
          <li>本サービスは、札幌市が公開する予算、事業評価、契約、基金、出資団体の資料を運営者が編集・加工し、お金の流れや事業を図や表で見られるようにしたものです。</li>
          <li>本サービスは、市民向けの非公式な解説サイトです。札幌市とも、元のプログラムを開発したチームみらいとも関係がなく、どちらの見解も示しません。</li>
          <li>「課題と対応」の画面には、運営者の評価、提案、試算が含まれます。ほかの画面は、市の資料の数字を整理したものです。</li>
          <li>予告なく内容を変えたり、提供をやめたりすることがあります。</li>
        </ol>
      </LegalSection>

      <LegalSection id="data" heading="第2条（情報の正確性と性質）">
        <ol>
          <li>運営者は、本サービスで表示する数値・図表・文章が正確、完全、または最新であることを保証しません。市の資料（PDF）から自動で読み取っているため、取り込みや集計の過程で誤りが含まれる可能性があります。正式な情報は、札幌市の原資料をご確認ください。</li>
          <li>収録しているのは、2023〜2026年度の当初予算、2025年度に市が行った事業評価の調書（2023・2024年度の決算を含みます）、2023〜2025年度と2026年度途中までの物品・役務の契約、2024・2025年度の基金の残高、2023・2024年度の出資団体への支払い（決算）です。補正予算と工事の契約は含みません。データを取り込んだ日は{DATA_IMPORTED_ON}です。</li>
          <li>市が公表していない「事業ごとの支出先」などは、推測で補わず、示していません。</li>
        </ol>
      </LegalSection>

      <LegalSection id="prohibited" heading="第3条（禁止事項）">
        <p>ユーザーは、本サービスの利用にあたり、次の行為をしてはなりません。</p>
        <ol>
          <li>法令または公序良俗に違反する行為</li>
          <li>運営者または第三者の著作権、プライバシー、名誉、その他の権利や利益を侵害する行為</li>
          <li>本サービスの情報を改ざんし、または出典や加工の有無を偽って第三者に誤解を与える態様で用いる行為</li>
          <li>自動化された手段による過度なアクセスその他、本サービスの運営を妨げる行為</li>
          <li>運営者、札幌市、または第三者になりすます行為</li>
        </ol>
      </LegalSection>

      <LegalSection id="ip" heading="第4条（知的財産権と利用の条件）">
        <ol>
          <li>本サービスのプログラムは、チームみらいが公開している <ExternalLink href={UPSTREAM_URL}>rs-vis</ExternalLink>（<ExternalLink href={`${UPSTREAM_URL}/tree/${UPSTREAM_COMMIT}`}>版 {UPSTREAM_COMMIT.slice(0, 7)}</ExternalLink>）を、{MODIFIED_ON}から札幌市のデータ用に改造したものです。元のプログラムと同じ <ExternalLink href="https://www.gnu.org/licenses/agpl-3.0.html">AGPL-3.0</ExternalLink> のもとで利用できます。{SOURCE_URL
            ? <>札幌市版のソースコードは<ExternalLink href={SOURCE_URL}>こちら</ExternalLink>で公開しています。</>
            : '札幌市版のソースコードは、サイトの公開と同時に公開します。'}</li>
          <li>元データは、札幌市の次の資料から読み取り、運営者が編集・加工しています。元データの再利用は、札幌市の定める条件に従ってください。
            <ul className="break-words">
              {CITY_SOURCES.map(s => <li key={s.url}>{s.year}年度 <ExternalLink href={s.url}>{s.title}</ExternalLink></li>)}
              <li>{SETTLEMENT_YEAR}年度 <ExternalLink href={SETTLEMENT_SOURCE.url}>{SETTLEMENT_SOURCE.title}</ExternalLink></li>
              {[...EVALUATION_SOURCES, ...CONTRACT_SOURCES, ...FUND_SOURCES, ...AFFILIATE_SOURCES].map(s => <li key={s.url}><ExternalLink href={s.url}>{s.title}</ExternalLink></li>)}
            </ul>
          </li>
          <li>本サービスの画面、図表、集計結果、ダウンロード用のデータは、出典として「{PRODUCT_TITLE}」と本サービスの URL、元データの公開元（札幌市）、加工したデータである旨を示せば、引用・転載・加工できます。札幌市が作成したものであるかのように示すことはできません。</li>
        </ol>
      </LegalSection>

      <LegalSection id="disclaimer" heading="第5条（免責）">
        <ol>
          <li>運営者は、本サービスの利用、利用できなかったこと、表示された情報の誤りや欠落などによりユーザーまたは第三者に生じた損害について、運営者に故意または重大な過失がある場合を除き、責任を負いません。</li>
          <li>本サービスから外部のウェブサイトへのリンクは参照のために設けたもので、運営者はリンク先の内容について責任を負いません。</li>
        </ol>
      </LegalSection>

      <LegalSection id="changes" heading="第6条（本規約の変更）">
        <p>運営者は、必要と判断したときに本規約を変更することができます。変更する場合は、変更内容と効力発生日を、効力発生日より前に本サービス上に掲示します。効力発生日以後にユーザーが本サービスを利用した場合、変更に同意したものとみなします。</p>
      </LegalSection>

      <LegalSection id="contact" heading="第7条（お問い合わせ）">
        <p>お問い合わせや誤りのご指摘は、<a href={`mailto:${CONTACT_EMAIL}`} className="text-primary-accent underline underline-offset-4">{CONTACT_EMAIL}</a> までお寄せください。個人情報の取り扱いについては<Link href="/privacy" className="text-primary-accent underline underline-offset-4">プライバシーポリシー</Link>をご覧ください。</p>
      </LegalSection>

      <LegalSection id="law" heading="第8条（準拠法と管轄）">
        <p>本規約は日本法に準拠します。紛争が生じた場合の裁判所は、法令の定めに従います。</p>
      </LegalSection>
    </LegalDocument>
  );
}
