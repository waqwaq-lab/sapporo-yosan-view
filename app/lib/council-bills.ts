/**
 * 「課題と対応」の対応案ごとに、関係する札幌市議会の議案を並べるためのデータ（2026-12-27 追加）。
 * 令和8年（2026年）の議案・意見書案・報告など208件の題名と提案理由を読み、対応案の中身に関わるものを選んで、
 * 議案の原本（市の公式PDF）と照合した。議員の質問と市の答弁は調べていない。
 */

/**
 * 札幌市議会版（みらい議会＠札幌市）の住所。公開したらここに入れると、リンク先が市の公式PDFから市議会版の議案ページに変わる。
 * 例: 'https://waqwaq-lab.github.io/（リポジトリの名前）'
 */
export const COUNCIL_SITE: string | null = 'https://waqwaq-lab.github.io/mirai-gikai-sapporo';

export const COUNCIL_CHECKED_ON = '2026年12月28日';

export interface CouncilBill {
  /** 札幌市議会版の議案の番号。ページの住所 /bills/番号/ に使う */
  id: string;
  title: string;
  /** 議決した日と結果 */
  decided: string;
  /** 対応案とどう関係するか */
  relation: string;
  pdf: string;
}
export interface CouncilEntry { bills: readonly CouncilBill[]; note?: string }

const DOC = 'https://www.city.sapporo.jp/documents';

/** 並びは対応案（app/issues/page.tsx の PROPOSALS）と同じ */
export const COUNCIL_ENTRIES = {
  construction: {
    bills: [
      { id: 'r8-1t-g1', title: '2026年度の一般会計予算', decided: '2026年3月26日 可決', relation: '一般会計で2026年度に発行できる市債の上限を、合計928億4,600万円と決めました。', pdf: `${DOC}/213136/08_1t_g01.pdf` },
    ],
    note: '一つひとつの工事の契約は、数が多いため載せていません。',
  },
  schools: {
    bills: [
      { id: 'r8-2t-g15', title: '彩輝高等学校の新築工事の契約', decided: '2026年5月28日 可決', relation: '藻岩高校と啓北商業高校を再編してつくる学校の校舎です。主体工事の契約額は51億7,000万円です。', pdf: `${DOC}/234960/08_2t_g15.pdf` },
      { id: 'r8-2t-g13', title: '厚別南・青葉地区の義務教育学校の新築工事の契約', decided: '2026年5月28日 可決', relation: '新札幌わかば小学校と青葉中学校を再編し、小学校の敷地に整備します。主体工事の契約額は25億2,861万円です。', pdf: `${DOC}/234960/08_2t_g13.pdf` },
    ],
  },
  sunset: {
    bills: [
      { id: 'r8-3t-g12', title: '高齢者のホームヘルプなど2つの事業の廃止に伴う条例の改正', decided: '2026年10月8日 可決', relation: '高齢者生活支援型ホームヘルプサービスと、身体障がい者の自動車運転訓練費の補助金の廃止に合わせた改正です。', pdf: `${DOC}/241348/08_3t_g12_1.pdf` },
      { id: 'r8-3t-g15', title: '札幌留学生交流センターを廃止する条例', decided: '2026年10月8日 可決', relation: '2028年4月1日に廃止します。', pdf: `${DOC}/241348/08_3t_g15_1.pdf` },
      { id: 'r8-3t-g20', title: '札幌国際ユースホステルを廃止する条例', decided: '2026年10月8日 可決', relation: '2028年4月1日に廃止します。', pdf: `${DOC}/241348/08_3t_g20_1.pdf` },
    ],
    note: '3件とも、効果を確かめたうえでの廃止かどうかは、議案に書かれていません。事業に期限を付けるルールそのものの議案は、見つけられませんでした。',
  },
  benefits: {
    bills: [
      { id: 'r8-4t-i3', title: '診療・介護・障害福祉の報酬の引き上げを国に求める意見書', decided: '2026年12月9日 可決', relation: '障害福祉の報酬も、さらに引き上げるよう求めました。報酬は給付費のもとになる単価なので、上がれば給付費は増えます。', pdf: `${DOC}/210390/08_4t_i03.pdf` },
    ],
    note: '給付の点検を強める議案は、見つけられませんでした。',
  },
  contracts: { bills: [], note: '随意契約やシステム費の見直しについての議案は、見つけられませんでした。' },
  fees: {
    bills: [
      { id: 'r8-1t-g23', title: '市立札幌病院の使用料と手数料の改定', decided: '2026年3月26日 可決', relation: '駐車場の使用料と、文書料の上限（7,700円から11,000円へ）を引き上げます。', pdf: `${DOC}/213136/08_1t_g23.pdf` },
      { id: 'r8-4t-g26', title: '夜間休日急病センターの診療費の改定', decided: '2026年12月9日 可決', relation: '日本の国籍がなく、公的な医療保険にも入っていない人の診療費を、通常の計算の3倍にします。', pdf: `${DOC}/210390/08_4t_g26_1.pdf` },
    ],
    note: '敬老パスの負担を変える議案は、見つけられませんでした。',
  },
  revenue: {
    bills: [
      { id: 'r8-3t-g14', title: '会社などが払う市民税の特例の税率（8.2%）を5年延長', decided: '2026年10月8日 可決', relation: '理由に「厳しい財政事情」への対処を挙げ、地下鉄建設の市債の返済と、下水道の維持管理の財源の一部に充てるとしています。', pdf: `${DOC}/241348/08_3t_g14_1.pdf` },
    ],
    note: '企業誘致についての議案は、見つけられませんでした。',
  },
  furusato: { bills: [], note: 'ふるさと納税の受け入れや費用についての議案は、見つけられませんでした。' },
  tourism: {
    bills: [
      { id: 'r8-1t-g17', title: '観光振興基金をつくる条例の改正', decided: '2026年3月26日 可決', relation: '観光の振興に使うお金を積み立てる基金を、2026年4月1日に設けました。', pdf: `${DOC}/213136/08_1t_g17.pdf` },
    ],
  },
  reserves: {
    bills: [
      { id: 'r8-4t-g4', title: '借金の返済に備える基金への積み立て', decided: '2026年12月9日 可決', relation: '公債会計の補正予算で、基金への積み立てを86億5,009万円増やしました。', pdf: `${DOC}/210390/08_4t_g04_1.pdf` },
      { id: 'r8-3t-i1', title: '道路の整備や除排雪の予算を国に求める意見書', decided: '2026年10月30日 可決', relation: '除排雪を含む維持管理に必要な予算を確保するよう、国に求めました。', pdf: `${DOC}/241348/08_3t_i01.pdf` },
    ],
    note: '残す額（基金の下限）を決める議案は、見つけられませんでした。',
  },
} as const satisfies Record<string, CouncilEntry>;

export type CouncilKey = keyof typeof COUNCIL_ENTRIES;

export const councilBillUrl = (bill: Pick<CouncilBill, 'id' | 'pdf'>, site: string | null = COUNCIL_SITE) =>
  site ? `${site.replace(/\/$/, '')}/bills/${bill.id}/` : bill.pdf;
