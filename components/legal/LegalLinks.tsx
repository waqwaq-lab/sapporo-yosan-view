import Link from 'next/link';
import { DATA_IMPORTED_ON, MODIFIED_ON, PRODUCT_TITLE, SOURCE_URL, UPSTREAM_COMMIT, UPSTREAM_URL } from '@/app/lib/product';

/**
 * 暗い背景のフッターの中身（全画面共通）。
 * 2026-12-26 札幌市版に改造: 非公式であること、元のプログラムを改造したこと（AGPL-3.0 第5条）、
 * ソースコードの場所（同 第13条）を示す。連絡先は利用規約に載せる。
 */
export function SiteCredit() {
  const link = 'underline underline-offset-4 hover:text-white';
  return <>
    <p className="font-bold">{PRODUCT_TITLE}</p>
    <p className="mt-1 text-white/80">
      このサイトは市民向けの非公式な解説ページです。正式な数字は札幌市の予算書・決算書などの公表資料を、議決の内容は札幌市議会の会議録・議決結果をご確認ください。データを取り込んだ日：{DATA_IMPORTED_ON}
    </p>
    <p className="mt-1 text-white/80">
      チームみらいが公開している <a href={UPSTREAM_URL} target="_blank" rel="noopener noreferrer" className={link}>rs-vis</a>（<a
        href={`${UPSTREAM_URL}/tree/${UPSTREAM_COMMIT}`} target="_blank" rel="noopener noreferrer" className={link}>版 {UPSTREAM_COMMIT.slice(0, 7)}</a>）のプログラムを、{MODIFIED_ON}から札幌市のデータ用に改造しています。
      ライセンスは元と同じ <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener noreferrer" className={link}>AGPL-3.0</a> です。{' '}
      {SOURCE_URL
        ? <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className={link}>この札幌市版のソースコード</a>
        : 'この札幌市版のソースコードは、サイトの公開と同時に公開します。'}
    </p>
  </>;
}

export function LegalLinks() {
  return <>
    <SiteCredit />
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-white/80">
      <Link href="/terms" className="underline underline-offset-4 hover:text-white">利用規約</Link>
      <Link href="/privacy" className="underline underline-offset-4 hover:text-white">プライバシーポリシー</Link>
    </p>
  </>;
}
