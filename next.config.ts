import type { NextConfig } from "next";
import { BASE_PATH } from "./app/lib/site-url";

/** 2026-12-26 札幌市版に改造: GitHub Pages に置く固定のファイルを out/ に書き出す。CSP は app/lib/csp.ts */
const isDev = process.env.NODE_ENV !== 'production';

const nextConfig: NextConfig = {
  basePath: BASE_PATH,
  // 画面ごとに フォルダ/index.html を作る。トップの住所（/リポジトリの名前/）と画面の移動が GitHub Pages でそろう
  trailingSlash: true,
  turbopack: { root: process.cwd() },
  ...(isDev
    // 開発中だけ、http://localhost:3000 を開いたらサイトのトップへ送る（公開版では使えない機能のため）
    ? { redirects: async () => [{ source: '/', destination: `${BASE_PATH}/`, basePath: false as const, permanent: false }] }
    : { output: 'export' as const }),
};

export default nextConfig;
