/**
 * 札幌市版（2026-12-28 追加）: バブル図の丸にする範囲。本家（政府予算ビュー）のバブル図とそろえる。
 * 本家の丸は国の行政事業レビューの対象で、職員の人件費、一般的な事務費、国債費、他会計への繰入れ、予備費は入っていない。
 * 積立金はレビューの決まりに記載が無いが、本家の丸には無いので外す。
 * 予算の資料の名前で決め、事業かどうか紛らわしいもの（仕事の中身が分かる事務費、還付金、施設の管理費など）は残す。サンキー図には全部入っている。
 */
import type { CityMapProgram } from '@/types/city-pages';

const RULES: readonly (readonly [string, (p: CityMapProgram) => boolean])[] = [
  ['市のほかの会計へ移すお金', p => /会計(繰出金|出資金|貸付金)$/.test(p.city.group ?? '') || /繰出金$/.test(p.name)],
  ['基金への積立金', p => p.city.account === '基金会計'],
  ['職員の給与や、委員・議員の報酬', p => p.city.moku === '職員給与' || /^(職員費|退職手当|議員共済給付費負担金)$|報酬(及び期末手当)?$/.test(p.name)],
  ['一般的な事務費', p => /一般(事務|管理)費$|総務費$|^(総務事務費|本庁事務費|事務費|庶務関係費)$|^区保健福祉部事務費/.test(p.name)],
  ['借金の返済と利子', p => /^(公債償還元金|満期一括償還準備金|公債利子|一時借入金利子|公債諸費|公債償還費)$|^企業債償還金等/.test(p.name)],
  ['予備費', p => p.name === '予備費'],
];
/** 丸にしない理由。丸にするものは null */
export const outOfScope = (p: CityMapProgram): string | null => RULES.find(([, test]) => test(p))?.[0] ?? null;
/** 外した種類と件数（多い順）。画面の説明に出す */
export function excludedCounts(items: readonly CityMapProgram[]): { reason: string; count: number }[] {
  return RULES.map(([reason]) => ({ reason, count: items.filter(p => outOfScope(p) === reason).length })).sort((a, b) => b.count - a.count);
}
