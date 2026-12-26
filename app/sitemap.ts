import type { MetadataRoute } from 'next';
import { PAGES } from '@/components/navigation/pages';
import { pageUrl } from '@/app/lib/site-url';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/', ...PAGES.map(p => p.href), '/terms', '/privacy'];
  return pages.map((path) => ({
    url: pageUrl(path),
    changeFrequency: 'monthly',
    priority: path === '/' || path === '/budget-sankey' ? 1 : 0.7,
  }));
}
