import type { CityProgram } from './unified-budget';

/** 札幌市版: 評価一覧・バブル図・事業者・基金・出資団体の型（2026-12-26 追加）。金額は円。null は「記載なし」で、0円と区別する */
export interface CityMoney {
  /** 事業費 */
  total: number;
  /** うち特定財源（国や道の補助金など、使いみちが決まっている財源） */
  earmarked: number;
  /** 正規職員の業務量（人工） */
  staff: number;
}

export interface CityIndicator {
  /** 調書の欄（活動指標1・成果指標1・活動指標2・成果指標2） */
  slot: string;
  name: string;
  /** 2023年度実績・2024年度予定・2024年度実績・2025年度予定・2026年度予定・2027年度予定 */
  values: string[];
}

export interface CityEvaluation {
  /** このサイトで付けた番号（市の番号ではない） */
  id: number;
  name: string;
  bureau: string;
  url: string;
  note: string;
  settled2023: CityMoney | null;
  budget2024: CityMoney | null;
  settled2024: CityMoney | null;
  budget2025: CityMoney | null;
  goal: string;
  background: string;
  content: string;
  review: string;
  future: string;
  /** 臨時的経費・経常経費 */
  expense: string[];
  /** 直営・一部委託・全部委託・補助・助成・その他 */
  methods: string[];
  nature: string[];
  indicators: CityIndicator[];
  /** 「指標1の評価」と「指標2の評価」。それぞれ活動指標と成果指標の両方にかかる */
  comments: [string, string];
  /** 説明文の言葉の近さによる配置 */
  x: number;
  y: number;
}

export interface CityContract {
  year: number;
  /** 特定随意契約なら true、競争入札なら false */
  negotiated: boolean;
  method: string;
  name: string;
  vendor: string;
  amount: number;
  bureau: string;
  dept: string;
  signed: string;
  term: string;
  page: number;
  source: number;
}

export interface CityFund { id: number; name: string; previous: number; current: number }

/** 出資団体への1年度分の支払い（市の決算、円） */
export interface AffiliatePayment {
  /** 業務委託料 */
  consign: number;
  /** 指定管理費 */
  managed: number;
  /** 補助金・交付金・負担金 */
  grant: number;
  /** 業務委託料のうち随意契約 */
  negotiated: number;
  /** 指定管理費のうち非公募 */
  unopened: number;
  /** 団体が市の仕事をほかへ再委託した額（参考）。null は記載なし */
  subcontracted: number | null;
}
export interface CityAffiliate {
  id: number; name: string;
  /** 株式会社・公益財団法人・一般財団法人・組合 */
  form: string;
  bureau: string; dept: string;
  /** 市の出資割合（%） */
  share: number;
  url: string; previous: AffiliatePayment; current: AffiliatePayment;
}

export interface CityEvaluationsFile { items: CityEvaluation[] }
export interface CityContractsFile { sources: string[]; items: CityContract[] }
export interface CityFundsFile { items: CityFund[] }
export interface CityAffiliatesFile { items: CityAffiliate[] }

/** バブル図の事業（2026年度当初予算）。evaluationId は、局と事業名が合う事業評価調書の番号 */
export interface CityMapProgram {
  /** 予算の図の番号（サンキー図の prog-番号） */
  id: number;
  name: string; bureau: string; url: string; x: number; y: number;
  evaluationId: number | null;
  city: CityProgram;
}
export interface CityProgramsFile { items: CityMapProgram[] }

/** バブル図の丸1つ分 */
export interface CityMapPoint { pid: string; name: string; bureau: string; x: number; y: number; item: CityMapProgram; evaluation: CityEvaluation | null }
