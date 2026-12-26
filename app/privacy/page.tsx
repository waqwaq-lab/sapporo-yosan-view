import type { Metadata } from 'next';
import Link from 'next/link';
import { pageUrl } from '@/app/lib/site-url';
import { ExternalLink, LegalDocument, LegalSection } from '@/components/legal/LegalDocument';
import { PRIVACY_UPDATED } from '@/app/lib/legal';
import { CONTACT_EMAIL, PRODUCT_NAME, PRODUCT_TITLE } from '@/app/lib/product';

export const metadata: Metadata = {
  title: `プライバシーポリシー｜${PRODUCT_TITLE}`,
  description: `${PRODUCT_TITLE}における個人情報・利用情報の取り扱い。`,
  alternates: { canonical: pageUrl('/privacy') },
};

/**
 * プライバシーポリシー。2026-12-26 札幌市版に改造: アクセス解析・意見投稿・AI 機能を使わないため、
 * それらの項目を外した。実装を変えるときは本文も更新する。
 */
export default function PrivacyPage() {
  return (
    <LegalDocument
      title="プライバシーポリシー"
      updated={PRIVACY_UPDATED}
      lead={<p>個人が作成したウェブサイト「{PRODUCT_NAME}」（以下「本サービス」）における個人情報およびその他の利用情報を、次のとおり取り扱います。</p>}
    >
      <LegalSection id="collected" heading="1. 取得する情報と利用目的">
        <p>本サービスは会員登録を求めません。意見の投稿や AI との対話の機能もありません。</p>
        <ul>
          <li><strong>お問い合わせ。</strong>メールでお問い合わせいただいた場合、メールアドレスと内容を、返信と内容の確認だけに使います。</li>
          <li><strong>アクセスの記録。</strong>本サービスは GitHub Pages で公開します。GitHub は、安全のために、訪問した人の IP アドレスを記録して保存します（<ExternalLink href="https://docs.github.com/ja/pages/getting-started-with-github-pages/what-is-github-pages">GitHub の説明</ExternalLink>）。運営者は、個人を特定する目的でアクセスの記録を利用しません。</li>
        </ul>
      </LegalSection>

      <LegalSection id="analytics" heading="2. アクセス解析とブラウザ内の保存">
        <ul>
          <li>アクセス解析は使いません。</li>
          <li>文字の大きさなど表示の設定を、お使いのブラウザの中に保存することがあります。運営者には送信されず、ブラウザの設定で削除できます。</li>
        </ul>
      </LegalSection>

      <LegalSection id="third-party" heading="3. 第三者への提供">
        <p>お問い合わせで取得した情報は、本人の同意がある場合と、法令に基づく場合を除き、第三者に提供しません。</p>
      </LegalSection>

      <LegalSection id="retention" heading="4. 保管と削除">
        <p>お問い合わせの内容は、必要がなくなったときに削除します。開示、訂正、削除を希望する場合は、次の連絡先までお知らせください。</p>
      </LegalSection>

      <LegalSection id="contact" heading="5. お問い合わせ">
        <p>個人情報の取り扱いに関するお問い合わせは、<a href={`mailto:${CONTACT_EMAIL}`} className="text-primary-accent underline underline-offset-4">{CONTACT_EMAIL}</a> までご連絡ください。本サービスの利用条件は<Link href="/terms" className="text-primary-accent underline underline-offset-4">利用規約</Link>をご覧ください。</p>
      </LegalSection>

      <LegalSection id="changes" heading="6. 改定">
        <p>取り扱いを変えるときは、本ポリシーを改定し、内容と日付を本サービス上に掲示します。</p>
      </LegalSection>
    </LegalDocument>
  );
}
