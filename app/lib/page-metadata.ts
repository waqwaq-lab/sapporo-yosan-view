import type { Metadata } from 'next';
import { PAGES } from '@/components/navigation/pages';
import { PRODUCT_TITLE } from './product';
import { pageUrl } from './site-url';

export const SHARE_PAGES = [
  { href: '/', label: '札幌市の予算の流れを見る', description: '札幌市の当初予算（2023〜2026年度）と決算（2023〜2025年度）を、歳入から事業まで図でたどる。市民向けの非公式な解説サイト。' },
  ...PAGES,
];

export function pageMetadata(path: string): Metadata {
  const page = SHARE_PAGES.find(page => page.href === path);
  if (!page) throw new Error(`Unknown public page: ${path}`);
  const title = `${page.label}｜${PRODUCT_TITLE}`;
  const url = pageUrl(path);
  // 元の共有用画像（/og）は国版の名前が入っているため使わない
  return {
    title, description: page.description, alternates: { canonical: url },
    openGraph: { title, description: page.description, url, siteName: PRODUCT_TITLE, locale: 'ja_JP', type: 'website'},
    twitter: { card: 'summary', title, description: page.description },
  };
}
