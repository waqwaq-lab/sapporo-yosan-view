/**
 * 「課題と対応」（/issues）の数字と試算（2026-12-26 追加）。
 * このページだけは作成者の評価と試算を含む。ほかの画面のデータとは混ぜない。
 * 数字は 2026-12-26 に出典の原本と照合した。直すときは REVISIONS に日付と内容を書き足す。
 */

/** 記事の日付。公開するときに publishedOn を、直したときに updatedOn を入れる */
export const ISSUES_DATES: { writtenOn: string; publishedOn: string | null; updatedOn: string | null; checkedOn: string } = {
  writtenOn: '2026年12月26日', publishedOn: '2026年12月26日', updatedOn: '2026年12月28日', checkedOn: '2026年12月26日',
};
export const REVISIONS: readonly { on: string; what: string }[] = [
  { on: '2026年12月26日', what: 'はじめて書きました。' },
  { on: '2026年12月27日', what: '画面の名前を「問題と対応案」から「課題と対応」に変えました。内容は変えていません。' },
  { on: '2026年12月27日', what: '対応案ごとに、関係する市議会の議案（市議会での動き）を足しました。' },
  { on: '2026年12月27日', what: '敬老パスが2026年4月に見直されたことを書き足しました。' },
  { on: '2026年12月28日', what: '国の基準に照らした財政の状態を、顔の表情で示す「財政の顔色」を足しました。' },
  { on: '2026年12月28日', what: '対応案に、障がい福祉の給付、入札をしない契約とシステム費、ふるさと納税、観光とイベントの4つを足しました。' },
];

/** 市の「今後10年間の財政推計」（2026年1月）5ページ。対策をしない場合の一般財源、億円 */
export const OUTLOOK = [
  { year: 2026, gap: 210, debt: 991, fund: 780 }, { year: 2027, gap: 248, debt: 989, fund: 612 },
  { year: 2028, gap: 287, debt: 1073, fund: 443 }, { year: 2029, gap: 366, debt: 1144, fund: 195 },
  { year: 2030, gap: 412, debt: 1202, fund: 131 }, { year: 2031, gap: 435, debt: 1242, fund: -187 },
  { year: 2032, gap: 496, debt: 1284, fund: -566 }, { year: 2033, gap: 560, debt: 1316, fund: -1010 },
  { year: 2034, gap: 574, debt: 1345, fund: -1468 }, { year: 2035, gap: 591, debt: 1365, fund: -1945 },
] as const;
export const GAP_2035 = OUTLOOK[OUTLOOK.length - 1].gap;

/** 3市の比較。値は [札幌, 福岡, 大阪]。財政指標は2025年度、一人当たりは2024年度の決算 */
export const CITIES = ['札幌', '福岡', '大阪'] as const;
export interface CityComparison { title: string; note: string; unit: string; digits: number; values: readonly [number, number, number]; rank: string }
export const COMPARISONS: readonly CityComparison[] = [
  { title: '財政力指数', note: '高いほど、自前の収入でまかなえる', unit: '', digits: 2, values: [0.69, 0.86, 0.94], rank: '高いほうから17番目' },
  { title: '経常収支比率', note: '低いほど、自由に使えるお金がある', unit: '%', digits: 1, values: [97.7, 92.1, 88.8], rank: '低いほうから11番目' },
  { title: '実質公債費比率', note: '低いほど、借金の返済が軽い', unit: '%', digits: 1, values: [3.5, 6.9, 0], rank: '低いほうから4番目' },
  { title: '市税（一人当たり）', note: '自前の収入の中心', unit: '万円', digits: 1, values: [18.2, 23.9, 29.9], rank: '多いほうから18番目' },
  { title: '扶助費（一人当たり）', note: '福祉などの給付', unit: '万円', digits: 1, values: [21.2, 18.7, 26.7], rank: '多いほうから2番目' },
  { title: '維持補修費（一人当たり）', note: '道路の除雪などを含む', unit: '万円', digits: 1, values: [1.6, 0.8, 1.1], rank: '最も多い' },
  { title: '人件費（一人当たり）', note: '市の職員などの給与', unit: '万円', digits: 1, values: [9.0, 9.8, 11.6], rank: '最も少ない' },
  { title: '地方債残高（一人当たり）', note: '借金の残り。年度末', unit: '万円', digits: 1, values: [56.9, 66.9, 52.7], rank: '多いほうから13番目' },
  { title: '財政調整基金（一人当たり）', note: '年度間の調整に使う貯金。年度末', unit: '万円', digits: 1, values: [1.3, 2.3, 10.3], rank: '多いほうから12番目' },
];

/** 市の推計の建設事業表（9ページ）、2026〜2035年度の合計（億円） */
export const REVIEW_CANDIDATES = [
  { name: '再開発', total: 2048, status: '後年度が未定のため、2026年度と同じ額を仮置き' },
  { name: '本庁舎', total: 600, status: '時期は未定。想定の総額は900億円' },
  { name: '新MICE（会議・展示施設）', total: 592, status: '注記なし' },
  { name: '里塚斎場', total: 281, status: '実施は未定' },
  { name: '丘珠空港関連', total: 199, status: '注記なし' },
] as const;

export interface Measures { construction: number; otherCosts: number; fees: number; tax: number }
export const MEASURE_DEFAULTS: Measures = { construction: 20, otherCosts: 5, fees: 10, tax: 1 };

/** 2027〜2034年度の建設事業費（億円）。2035年度は別に数える */
const CONSTRUCTION = [1735.37, 1858.06, 1927.34, 1920.93, 1922.81, 1885.44, 1895.52, 1517.70];
/** 事業費のうち市債の割合（2029年度の内訳） */
const BOND_SHARE = 1041.81 / 1927.34;
/** 利率3.54%・30年の元利均等で、借りた額に対する1年の返済額 */
const YEARLY_PAYMENT = 0.0354 / (1 - 1.0354 ** -30);

/** 2035年度の不足がどれだけ埋まるか（億円）。引数はパーセント */
export function estimateEffects(m: Measures) {
  const cut = m.construction / 100;
  const effects = {
    // 2035年度の一般財源の負担の減 ＋ 2034年度までに借りなかった市債の返済の減
    construction: 282.08 * cut + CONSTRUCTION.reduce((a, b) => a + b, 0) * cut * BOND_SHARE * YEARLY_PAYMENT,
    otherCosts: 1309 * m.otherCosts / 100,
    fees: 110.57 * m.fees / 100,
    // 2026年度の市税3,987億円が9年間伸び、増えた分の25%が残る
    tax: 3987 * ((1 + m.tax / 100) ** 9 - 1) * 0.25,
  };
  const total = effects.construction + effects.otherCosts + effects.fees + effects.tax;
  return { ...effects, total, left: Math.max(0, GAP_2035 - total) };
}

export const ISSUE_SOURCES: readonly { group: string; items: readonly { title: string; url: string }[] }[] = [
  { group: '札幌市', items: [
    { title: '健全化判断比率・資金不足比率', url: 'https://www.city.sapporo.jp/zaisei/kohyo/zaimu/kenzenka/index.html' },
    { title: '令和7年度決算の概要', url: 'https://www.city.sapporo.jp/documents/25548/r7_kessangaiyo.pdf' },
    { title: '今後10年間の財政推計（2026年1月）', url: 'https://www.city.sapporo.jp/documents/207736/r8_zaiseisuikei_1.pdf' },
    { title: '令和9年度予算編成方針の概要（2026年10月）', url: 'https://www.city.sapporo.jp/documents/237807/r9yosanhenseihoshin_gaiyo.pdf' },
    { title: '令和9年度予算編成方針の本文（2026年10月14日）', url: 'https://www.city.sapporo.jp/documents/237807/r9yosanhenseihoshin_hon_bun.pdf' },
    { title: '市有建築物及びインフラ施設等の管理に関する基本的な方針（2024年3月改定）', url: 'https://www.city.sapporo.jp/documents/124162/shisetsukanri_kihonhoshin_1.pdf' },
    { title: '（仮称）厚別南・青葉地区義務教育学校の検討状況', url: 'https://www.city.sapporo.jp/s322/180144.html' },
    { title: '敬老優待乗車証制度の見直しについて', url: 'https://www.city.sapporo.jp/koreifukushi/ikigai/ikigai6.html' },
    { title: '敬老優待乗車証（敬老パス）とは？', url: 'https://www.city.sapporo.jp/koreifukushi/korei_riyou.html' },
    { title: '事業評価調書「敬老優待乗車証交付費」（見直し前後の割合と上限）', url: 'https://www.city.sapporo.jp/documents/213875/20251020385_1.pdf' },
  ] },
  { group: '札幌市（給付・契約・観光）', items: [
    { title: '令和6年度 局別施策の概要', url: 'https://www.city.sapporo.jp/documents/189360/r6_kyokubetsushisaku.pdf' },
    { title: '令和8年度 局別施策の概要', url: 'https://www.city.sapporo.jp/documents/207736/04_r8_kyokubetsu_1.pdf' },
    { title: '就労継続支援B型における新規事業者指定の一時停止', url: 'https://www.city.sapporo.jp/shogaifukushi/siteisidou/syuuroubteishi.html' },
    { title: '障害福祉サービス事業者の指定取消し及び指定の効力の停止', url: 'https://www.city.sapporo.jp/shogaifukushi/zigyoshasitei/torikeshi.html' },
    { title: '特定随意契約一覧（2025年度の契約）', url: 'https://www.city.sapporo.jp/documents/124726/z_kekkaichiran_ruikei07.pdf' },
    { title: '令和8年度予算 宿泊税活用事業について', url: 'https://www.city.sapporo.jp/documents/210259/r8_shukuhakuzei_shito.pdf' },
    { title: '事業評価調書「定山渓地区魅力アップ費」', url: 'https://www.city.sapporo.jp/documents/213881/20251023730_1.pdf' },
    { title: '事業評価調書「スノーリゾート推進費」', url: 'https://www.city.sapporo.jp/documents/213881/20251038332_1.pdf' },
  ] },
  { group: '札幌市議会', items: [
    { title: '議案の一覧', url: 'https://www.city.sapporo.jp/gikai/s345/210390.html' },
    { title: '議決の結果', url: 'https://www.city.sapporo.jp/gikai/s345/5907.html' },
  ] },
  { group: '総務省', items: [
    { title: '早期健全化基準と財政再生基準', url: 'https://www.soumu.go.jp/iken/zaisei/kenzenka/index3.html' },
    { title: '令和8年版 地方財政白書 健全化判断比率等の状況', url: 'https://www.soumu.go.jp/menu_seisaku/hakusyo/chihou/r08data/2026data/r08czb01-08.html' },
    { title: '令和7年度の主要財政指標', url: 'https://www.soumu.go.jp/iken/zaisei/02zaisei07_04000143.html' },
    { title: '令和6年度の市町村別決算状況調', url: 'https://www.soumu.go.jp/iken/zaisei/r06_shichouson.html' },
    { title: '普通交付税の計算', url: 'https://www.soumu.go.jp/main_sosiki/c-zaisei/kouhu.html' },
  ] },
  { group: '国（ふるさと納税・障がい福祉）', items: [
    { title: '総務省 各自治体の令和7年度受入額等（ふるさと納税）', url: 'https://www.soumu.go.jp/main_content/001084989.xlsx' },
    { title: '総務省 各自治体の令和8年度課税における住民税控除額等（ふるさと納税）', url: 'https://www.soumu.go.jp/main_content/001085012.xlsx' },
    { title: '国会会議録 参議院総務委員会（2023年3月23日、減収の75%の補填）', url: 'https://kokkai.ndl.go.jp/txt/121114601X00620230323/13' },
    { title: '厚生労働省 令和8年度予算案の概要（障害保健福祉部、負担の割合）', url: 'https://www.mhlw.go.jp/wp/yosan/yosan/26syokanyosan/dl/gaiyo-07-2.pdf' },
  ] },
  { group: '福岡市', items: [
    { title: '財政運営プラン原案（2025年3月）', url: 'https://www.city.fukuoka.lg.jp/soki/kikaku/shisei/unei-kaigi/reiwa6nendo/documents/250220_besshi_zaisei.pdf' },
  ] },
  { group: '大阪市', items: [
    { title: '今後の財政収支概算（2026年2月版）', url: 'https://www.city.osaka.lg.jp/zaisei/cmsfiles/contents/0000672/672966/R8.shuushigaisan.pdf' },
    { title: '令和7年度決算見込', url: 'https://www.city.osaka.lg.jp/hodoshiryo/zaisei/0000682765.html' },
  ] },
];
