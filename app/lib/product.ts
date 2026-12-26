/**
 * サイトの製品名。ヘッダー・ページタイトル・OGP・利用規約・E2E テストなど、
 * 名前を出す場所はすべてここを参照する（今後も変わる可能性があるため直書きしない）。
 */
export const PRODUCT_NAME = '札幌市予算ビュー';

/** 2026-12-26 札幌市版で追加。画面の題名の上に出す */
export const UNOFFICIAL_LABEL = '市民向けの非公式な解説サイト';
/** ブラウザのタブ・検索結果・共有時の題名（画面の外では上の表示が見えないため、非公式と付ける） */
export const PRODUCT_TITLE = `${PRODUCT_NAME}（非公式）`;
export const CONTACT_EMAIL = '86imagine@ymail.ne.jp';
/** 元のサイトの製品名 */
export const UPSTREAM_PRODUCT_NAME = '政府予算ビュー';
export const UPSTREAM_URL = 'https://github.com/team-mirai-volunteer/rs-vis';
export const UPSTREAM_COMMIT = '6952c04c611ec415a32661342af3be33f1ab5b09';
export const MODIFIED_ON = '2026年12月26日';
/** 市の資料からデータを取り込んだ日 */
export const DATA_IMPORTED_ON = '2026年12月26日';
/** 札幌市版のソースコードの公開場所。公開するときに必ず入れる（AGPL-3.0 第13条） */
export const SOURCE_URL: string | null = 'https://github.com/waqwaq-lab/sapporo-yosan-view';
