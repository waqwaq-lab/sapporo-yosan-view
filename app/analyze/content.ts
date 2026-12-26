/**
 * 「自分で分析する」ページ（/analyze）の文言とデータ。
 * 2026-12-26 札幌市版に改造: AI がサイトから直接データを引く仕組み（API・MCP）は無いため、
 * 「CSV をダウンロードして、依頼文と一緒に AI に渡す」手順に替えた。
 * 答えの例の数字は yosan_jigyo_4nen.csv の「事業」に「除雪」を含む行の年度ごとの合計（tests/analyze-content.test.ts で照合）。
 */
import { withBase } from '@/app/lib/site-url';

export const DOWNLOAD_DIR = withBase('/downloads/sapporo/');
export interface CityDownload { file: string; title: string; detail: string; unit: string; rows: number; source: string }
export const DOWNLOADS: readonly CityDownload[] = [
  { file: 'yosan_jigyo_4nen.csv', title: '当初予算（事業ごと）', detail: '2023〜2026年度・全14会計', unit: '千円', rows: 5198, source: '各会計予算説明書・局別施策の概要' },
  { file: 'yosan_moku_4nen.csv', title: '当初予算（目ごと）', detail: '2023〜2026年度・一般会計', unit: '千円', rows: 431, source: '各会計予算説明書' },
  { file: 'jigyo_hyoka.csv', title: '事業評価調書', detail: '2023〜2024年度の決算、2024〜2025年度の予算、目的・内容・見直し', unit: '千円', rows: 665, source: '事業評価調書（令和7年度実施）' },
  { file: 'jigyo_shihyo.csv', title: '事業評価調書の指標', detail: '2023年度実績〜2027年度予定', unit: '指標ごと', rows: 1410, source: '事業評価調書（令和7年度実施）' },
  { file: 'keiyaku.csv', title: '物品・役務の契約', detail: '2023〜2025年度と、2026年度の途中まで', unit: '円', rows: 7998, source: '入札等結果（物品・役務）' },
  { file: 'kikin.csv', title: '基金の残高', detail: '2024・2025年度の決算', unit: '円', rows: 25, source: '令和7年度歳入歳出決算事項別明細書' },
  { file: 'dantai.csv', title: '出資団体への支払い', detail: '2023・2024年度の決算、30団体', unit: '千円', rows: 60, source: '令和7年度出資団体評価シート' },
];
export const README_FILE = 'readme.txt';
export const MAIN_FILE = DOWNLOADS[0].file;

/** 依頼文。2行目の question だけ書き換えてもらう */
export const PROMPT = {
  before: '添付した「札幌市予算ビュー（非公式）」のデータと、その説明（readme.txt）を読んで調べてください。',
  label: '知りたいこと：',
  question: '札幌市は除雪にいくら使う予定？ 2023〜2026年度の当初予算の推移をグラフにして。',
  after: '数字には、元になった年度・会計・局・事業の名前と、出典の資料名を付けてください。金額の単位に注意し、データから分かることと分からないことを分けて書いてください。',
} as const;

/** 3行の形を崩さないよう、改行は空白にまとめる。空のときは例の質問を使う */
export function buildPromptText(question: string = PROMPT.question): string {
  const q = question.replace(/\s*[\r\n]+\s*/g, ' ').trim() || PROMPT.question;
  return `${PROMPT.before}\n${PROMPT.label}${q}\n${PROMPT.after}`;
}
export const PROMPT_TEXT = buildPromptText();

/**
 * チャットの画面を開くボタン。依頼文は URL に入れない。
 * 入れると、ファイルを付ける前に自動で送信されることがあるため（元の版の ?q= は使わない）。
 */
export const CHAT_SERVICES = [
  { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'claude', label: 'Claude', url: 'https://claude.ai/new' },
] as const;

export const NOTICE = {
  hint: '押すと、依頼文をコピーして、新しいタブでチャットを開きます。',
  opened: 'チャットを開きました。ファイルを付けて、依頼文を貼り付けてください。',
  failed: 'コピーできませんでした。下の文を選んでコピーしてください',
} as const;

/** 答えの例（単位は千円） */
export const EXAMPLE_WORD = '除雪';
export const EXAMPLE_SERIES: readonly { year: number; thousandYen: number; label: string }[] = [
  { year: 2023, thousandYen: 19_047_058, label: '190億' },
  { year: 2024, thousandYen: 19_504_911, label: '195億' },
  { year: 2025, thousandYen: 20_853_705, label: '209億' },
  { year: 2026, thousandYen: 19_868_197, label: '199億' },
];
export const EXAMPLE_LINK = `/budget-sankey?year=2026&fpq=${encodeURIComponent(EXAMPLE_WORD)}&ffp=1`;
/** 出典の書き方の例 */
export const attribution = (title: string) => `出典：${title}（札幌市の公開資料を個人が加工）`;
