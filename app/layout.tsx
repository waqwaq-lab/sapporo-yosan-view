import type { Metadata, Viewport } from "next";
import { Lexend_Giga, Noto_Sans_JP } from "next/font/google";
import { CSP } from "@/app/lib/csp";
import { SITE_ORIGIN } from "@/app/lib/site-url";
import { pageMetadata } from '@/app/lib/page-metadata';
import { AppHeaderProvider } from '@/components/navigation/AppHeader';
import "./globals.css";

// 和文フォント。Noto Sans JP は可変フォントなので、太さを列挙せず 100〜900 の範囲（variable）で読む。
// 太さを列挙すると Google Fonts が太さごとの @font-face を返し（同じファイルを指す）、900 を足した後は
// ビルド時の取得が断続的に失敗した（next/font の "Cannot read properties of null (reading '1')"）。
// 範囲で読めば @font-face は字形の分割ごとに1つになり、400〜900 のどの太さも同じファイルで描ける
const notoSansJP = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
});

// 数字・ロゴ周辺のアクセント英字（デザインシステム 2.2.4）。2026-12-26 札幌市版: 上と同じ理由で、太さは列挙せず範囲で読む
const lexendGiga = Lexend_Giga({
  variable: "--font-lexend-giga",
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  ...pageMetadata('/'),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2aa693",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" suppressHydrationWarning>
      {/* dev は HMR/React Refresh が eval・ws を使うため付けない（本番のみ） */}
      <head>{process.env.NODE_ENV === "production" && <meta httpEquiv="Content-Security-Policy" content={CSP} />}</head>
      <body
        className={`${notoSansJP.variable} ${lexendGiga.variable} font-sans antialiased bg-background text-foreground`}
        suppressHydrationWarning
      >
        <AppHeaderProvider>{children}</AppHeaderProvider>
        {/* 札幌市版: アクセス解析は使わない（元のコードの既定値は、元の開発者の解析に送る設定のため外した） */}
      </body>
    </html>
  );
}
