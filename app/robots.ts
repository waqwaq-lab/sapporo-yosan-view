import type { MetadataRoute } from 'next';
import { SITE_ORIGIN, withBase } from '@/app/lib/site-url';

// 検索エンジンが読むのは住所のいちばん上の robots.txt だけなので、GitHub Pages のリポジトリごとの住所では働かない。
// 独自の住所（ドメイン）に移したときのために残す
export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // 画面用の JSON は巡回させない。データは /downloads/ の CSV で配る
        disallow: [withBase('/data/*.json')],
      },
    ],
    sitemap: SITE_ORIGIN + withBase('/sitemap.xml'),
  };
}
