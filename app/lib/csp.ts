/**
 * CSP（Content-Security-Policy）。目的は XSS 成立時の被害限定。
 * 2026-12-26 札幌市版に改造: 外部への送信を使わないため、許可を自オリジンだけにした。
 * GitHub Pages は応答ヘッダーを足せないので、app/layout.tsx の <meta> で渡す。
 * <meta> では効かない frame-ancestors と、ヘッダーでしか渡せない X-Content-Type-Options は外した。
 * - script-src 'unsafe-inline': Next.js の hydration のインラインスクリプトに必要（静的ページのため nonce は使えない）
 * - style-src 'unsafe-inline': コンポーネント内の <style> タグとインライン style 属性に必要
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
