"""「札幌市歳入歳出決算事項別明細書」(PDF)から、歳入の款・項の収入済額と、歳出の款・項・目の支出済額を読む(2026-12-29 追加)。

  python scripts/sapporo/read_meisai.py 年度 資料.pdf data/sapporo/meisai_年度.json     (pymupdf が要る)

見開き2ページで1組。左に科目と予算、右に決算の額がある。科目の番号の字下げ(款・項・目)で段が分かる。
目の合計 = 項、項の合計 = 款、款の合計 = 会計の合計行を1円単位で確かめ、「決算 局別施策の概要」の一覧表の歳入・歳出の額とも比べる。1つでも違えば止まる。
基金の名前に入っている個人名は「（個人名）」と伏せる。
公債会計は、予算の図に入れていない(局別施策の概要にも無い)ので読まない。
"""
import json, re, sys
import pymupdf
from read_kessan import NAMES, TOTALS, fail, lines, num

SOURCES = {
    2023: '180197/r5kessanjikoubetsumeisai.pdf',
    2024: '189360/r6_kessan_jikobetsu.pdf',
    2025: '198660/r7_kessan_jikobetsu_1.pdf',
}
# 「各会計予算との比較表」の会計ごとの歳入の決算額(円)。人が原本から写した。一般会計から基金会計まで
INCOME = {y: dict(zip(NAMES, v)) for y, v in {
    2023: [1210316693029, 523643165, 151108167, 162243696, 183934324142, 32005923427, 165820134006],
    2024: [1240188317114, 819846686, 160714896, 148768696, 181041924494, 35171902314, 171427374069],
    2025: [1262303053685, 645752946, 448042764, 260834073, 178744766146, 37989828185, 177155146664],
}.items()}
NUM = re.compile(r'^△?[\d,]+$')
PAGE = re.compile(r'^[-－ー−]*[０-９\d]*[-－ー−]+$')
CODE = [(53, 56), (70, 73), (88, 91)]  # 番号の右端と、名前の左端(款・項・目)

def read(doc, year):
    account, side, left, out = '一般会計', None, None, []
    for no, page in enumerate(doc, 1):
        rows = lines(page)
        text = [''.join(w[4] for w in ws).replace('　', '') for _, ws in rows]
        joined = ''.join(text)
        if len(rows) < 9 and (t := next((re.sub('歳入歳出決算.*$', '', t) for t in text if re.search('会計(歳入歳出決算事項別明細書)?$', t)), None)): account = t
        head = next((t for t in text if re.match(r'[（(]歳[入出][）)]', t)), None)
        total = next((k for k in ('歳入合計', '歳出合計') if any(t.startswith(k) for t in text)), None)
        if account not in NAMES: continue
        if head is None and not total: left = None; continue
        kind = head[1:3] if head else total[:2]
        body = [(y, ws) for y, ws in rows if y > 150 and y < 800]
        if '科目' in joined.replace(' ', '')[:200] and '当初' in joined:
            marks = []
            for y, ws in body:
                name = [w for w in ws if w[0] < 180 and not NUM.match(w[4]) and not PAGE.match(w[4])]
                code = next((w for w in ws if w[0] < 90 and re.fullmatch(r'\d{1,2}', w[4])), None)
                word = ''.join(w[4] for w in name)
                if word == kind + '合計': marks.append([y, 3, word]); continue
                if code:
                    level = next((i for i, (x, _) in enumerate(CODE) if abs(code[2] - x) < 4), None)
                    if level is None or not word: fail(f'{no}ページ 科目が読めない {[w[4] for w in ws]}')
                    marks.append([y, level, word])
                elif word and marks and y - marks[-1][0] < 26: marks[-1][2] += word
                elif word: fail(f'{no}ページ 続きの名前が浮いている {word}')
            left = (no, kind, marks); continue
        if left is None or left[0] != no - 1: continue
        edge = (326 if year == 2025 else 321) if kind == '歳入' else 237
        amounts = [(y, w) for y, ws in body for w in ws if NUM.match(w[4]) and abs(w[2] - edge) < 5]
        for y, level, name in left[2]:
            hit = [w for yy, w in amounts if abs(yy - y) < 3.5]
            if len(hit) != 1: fail(f'{no}ページ {account} {kind} {name} の額が{len(hit)}個')
            out.append({'account': account, 'kind': kind, 'level': level, 'name': name, 'amount': num(hit[0][4]), 'page': no})
        left = None
    return out

def verify(rows, year):
    seen = set()
    for i, r in enumerate(rows):
        key = (r['account'], r['kind'])
        if r['level'] == 3:
            seen.add(key)
            total = sum(s['amount'] for s in rows if (s['account'], s['kind']) == key and s['level'] == 0)
            official = (INCOME[year] if r['kind'] == '歳入' else TOTALS[year]).get(r['account'])
            if official is not None and r['amount'] != official: fail(f"{key} 合計 {r['amount']} と一覧表 {official}")
        elif r['level'] == 2: continue
        else:
            total = 0
            for s in rows[i + 1:]:
                if s['level'] <= r['level'] or s['level'] == 3 or (s['account'], s['kind']) != key: break
                if s['level'] == r['level'] + 1: total += s['amount']
        if total != r['amount']: fail(f"{r['page']}ページ {key} {r['name']}: {r['amount']} と内訳の計 {total}")
    want = {(a, k) for a in NAMES[:8] for k in ('歳入', '歳出')}
    if seen != want: fail(f'会計の顔ぶれ {seen ^ want}')

def mask(name):
    """基金の名前に入った個人名を、予算のデータと同じ形に伏せる"""
    m = re.search('奨学基金.*$', name)
    return '（個人名）' + m.group(0) if m and name[:m.start()] not in ('', '特別') else name

if __name__ == '__main__':
    year = int(sys.argv[1])
    rows = read(pymupdf.open(sys.argv[2]), year)
    verify(rows, year)
    income, spent, kan, kou = [], [], '', ''
    for r in rows:
        r['name'] = mask(r['name'])
        if r['level'] == 0: kan = r['name']
        if r['level'] == 1: kou = r['name']
        if r['kind'] == '歳入' and r['level'] == 1: income.append([r['account'], kan, kou, r['amount'], r['page']])
        if r['kind'] == '歳出' and r['level'] == 2: spent.append([r['account'], kan, kou, r['name'], r['amount'], r['page']])
    data = {
        'year': year, 'title': f'令和{year - 2018}年度 札幌市歳入歳出決算事項別明細書', 'url': 'https://www.city.sapporo.jp/documents/' + SOURCES[year],
        'revenueColumns': ['会計', '款', '項', '収入済額(円)', 'PDFのページ'], 'spentColumns': ['会計', '款', '項', '目', '支出済額(円)', 'PDFのページ'],
        'revenueTotals': {r['account']: r['amount'] for r in rows if r['level'] == 3 and r['kind'] == '歳入'},
    }
    dump = lambda rs: '[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rs) + '\n]'
    with open(sys.argv[3], 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(data, ensure_ascii=False)[:-1] + ', "revenue": ' + dump(income) + ', "spent": ' + dump(spent) + '}\n')
    print(f"{year}年度 照合OK 歳入{len(income)}項 {sum(r[3] for r in income):,}円 歳出{len(spent)}目 {sum(r[4] for r in spent):,}円")
