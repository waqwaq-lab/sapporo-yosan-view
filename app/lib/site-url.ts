/**
 * サイトの公開場所。2026-12-26 札幌市版に改造: GitHub Pages のリポジトリごとの住所
 * （https://組織名.github.io/リポジトリの名前/）に置くため、住所の途中（BASE_PATH）を足した。
 *
 * - 公開場所を変えるときは、この 2 つと product.ts の SOURCE_URL を直す（リポジトリの名前と BASE_PATH は必ず同じにする）
 * - 開発中も同じ BASE_PATH で動かす（公開したときだけ起きる住所の間違いを、手元で見つけるため）
 * - next/link のリンクには Next.js が BASE_PATH を付ける。fetch と <a download> には付かないので withBase を使う
 */
export const SITE_ORIGIN = 'https://waqwaq-lab.github.io';
export const BASE_PATH = '/sapporo-yosan-view';

/** サイトの中のファイル（/data/… や /downloads/…）の住所 */
export const withBase = (path: string): string => BASE_PATH + path;

/** 画面の正式な住所（canonical・OGP・sitemap 用）。trailingSlash に合わせて最後に / を付ける */
export const pageUrl = (path: string): string => SITE_ORIGIN + BASE_PATH + (path.endsWith('/') ? path : `${path}/`);

/** ブラウザの住所（location.pathname）が、その画面かどうか */
export const isPagePath = (pathname: string, page: string): boolean => pathname.replace(/\/$/, '') === withBase(page);
