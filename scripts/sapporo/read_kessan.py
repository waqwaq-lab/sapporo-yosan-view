"""「決算 局別施策の概要」(PDF)から、事業ごとの決算額を読む(2026-12-28 追加、2026-12-29 に2023〜2025年度へ広げた)。

  python scripts/sapporo/read_kessan.py 年度 資料.pdf data/sapporo/kessan_年度.json     (pymupdf が要る。2023年度だけ fonttools と Windows の書体も要る)
  資料の住所は下の SOURCES。

表は「局 → 部 → まとまり → 事業」の4段で、字下げの幅で段が分かる。どの段にも決算額がある。
事業の合計 = まとまり、まとまりの合計 = 部、部の合計 = 局、局の合計 = 会計(市の一覧表の額)を1円単位で確かめ、1つでも違えば止まる。
2023年度の資料は、文字の番号が書体の中の番号のまま入っていて、そのままでは化ける。Windows の同じ書体で文字に戻し、太字の二重の重なりを1つにする。
基金の名前に入っている個人名は「（個人名）」と伏せる。
"""
import functools, json, re, sys, unicodedata
import pymupdf

sys.stdout.reconfigure(encoding='utf-8')
NUM = re.compile(r'^△?[\d,]+$')
def fail(m): raise SystemExit('照合NG: ' + m)
def num(s): return int(s.replace(',', '').replace('△', '-'))
def clean(s): return s.replace('　', '').strip()

def lines(page):
    if any(f[3].endswith('90ms-RKSJ-H') for f in page.get_fonts()): return raw_lines(page)
    rows = []
    for w in sorted(page.get_text('words'), key=lambda w: ((w[1] + w[3]) / 2, w[0])):
        y = (w[1] + w[3]) / 2
        if rows and abs(rows[-1][0] - y) < 3: rows[-1][1].append(w)
        else: rows.append((y, [w]))
    return [(y, sorted(ws, key=lambda w: w[0])) for y, ws in rows]

@functools.lru_cache(None)
def glyphs(file):
    """書体の中の番号 → 文字"""
    from fontTools.ttLib import TTCollection
    font = TTCollection('C:\\Windows\\Fonts\\' + file + '.ttc').fonts[0]
    number = font.getReverseGlyphMap()
    out = {}
    for u, name in font.getBestCmap().items(): out.setdefault(number[name], chr(u))
    return out

def raw_lines(page):
    """化ける書体のページ。(x0, y0, x1, y1, 文字列) の並びにして lines と同じ形で返す"""
    chars, seen = [], {}
    for span in page.get_texttrace():
        garbled = 'RKSJ' in span['font']
        table = glyphs('msgothic' if '\x83S\x83V' in span['font'] else 'msmincho') if garbled else {}
        for u, gid, _, box in span['chars']:
            c = table.get(gid, '〓') if garbled else chr(u)
            if c in ' \xa0': continue
            near = [o for o in seen.get(c, []) if abs(box[0] - o[0]) < 1.2 and abs(box[1] - o[1]) < 1.5]
            if near: continue
            seen.setdefault(c, []).append(box)
            chars.append((*box, c))
    rows = []
    for c in sorted(chars, key=lambda c: ((c[1] + c[3]) / 2, c[0])):
        y = (c[1] + c[3]) / 2
        if rows and abs(rows[-1][0] - y) < 3: rows[-1][1].append(c)
        else: rows.append((y, [c]))
    out = []
    for y, cs in rows:
        segs = []
        for c in sorted(cs, key=lambda c: c[0]):
            digit = c[4] in '0123456789,△'
            if segs and c[0] - segs[-1][2] < (2.5 if digit else 6) and digit == segs[-1][5]: segs[-1][2] = c[2]; segs[-1][4] += c[4]
            else: segs.append([*c, digit])
        out.append((y, [tuple(s[:5]) for s in segs]))
    return out

def read(doc):
    account, out = '一般会計', []
    for no, page in enumerate(doc, 1):
        rows = lines(page)
        head = next((i for i, (_, ws) in enumerate(rows) if any(w[4] == '決算額' for w in ws) and any(w[4] == '執行率' for w in ws)), None)
        if head is None: continue
        y0, hw = rows[head]
        if (t := next((clean(''.join(w[4] for w in ws)) for y, ws in rows[:head] if clean(''.join(w[4] for w in ws)).endswith('会計')), None)): account = t
        bureau = re.search(r'<(.+?)>', ''.join(w[4] for w in hw)).group(1)
        # 表の左の罫線からの字下げで段を決める(縮めて印刷したページがあるため、幅の割合で見る)
        xs = [x for d in page.get_drawings() for x in (d['rect'].x0, d['rect'].x1) if d['rect'].height > 100 or d['rect'].width > 100]
        left, right = min(xs), max(xs)
        width = right - left
        cut = left + width * 0.367  # 名前の欄と決算額の欄の境
        end = left + width * 0.545  # 決算額の欄の右端
        names, amounts, budgets = [], [], []
        for y, ws in rows[head + 1:]:
            if re.fullmatch(r'-\d+-', ''.join(w[4] for w in ws)): continue
            name = [w for w in ws if w[0] < cut]
            if name: names.append((y, name[0][0] - left, ''.join(w[4] for w in name)))
            nums = [w for w in ws if w[0] >= cut and w[2] <= end + 1 and NUM.match(w[4])]
            if len(nums) > 1: fail(f'{no}ページ 決算額が2つ {[w[4] for w in nums]}')
            if nums: amounts.append((y, num(nums[0][4])))
        blocks = []
        for y, dx, t in names:
            r = dx / width
            level = 0 if r < 0.013 else 1 if r < 0.034 else 2 if r < 0.053 else 3
            if blocks and blocks[-1]['level'] == level and y - blocks[-1]['y1'] < 15: blocks[-1]['name'] += t; blocks[-1]['y1'] = y
            else: blocks.append({'level': level, 'name': t, 'y0': y, 'y1': y})
        for b in blocks:
            hit = [a for a in amounts if b['y0'] - 3 <= a[0] <= b['y1'] + 3]
            if len(hit) != 1: fail(f"{no}ページ {b['name']} の決算額が{len(hit)}個")
            amounts.remove(hit[0])
            out.append({'account': account, 'bureau': bureau, 'level': b['level'], 'name': clean(b['name']), 'amount': hit[0][1], 'page': no})
        if amounts: fail(f'{no}ページ 名前のない額 {amounts}')
    return out

B = 'https://www.city.sapporo.jp/documents/'
SOURCES = {
    2023: B + '180197/r5kessankyokubetushisaku.pdf',
    2024: B + '189360/r6_kessan_kyokubetsu.pdf',
    2025: B + '198660/r7_kessan_kyokubetsu_1.pdf',
}
NAMES = ['一般会計', '土地区画整理会計', '駐車場会計', '母子父子寡婦福祉資金貸付会計', '国民健康保険会計', '後期高齢者医療会計', '介護保険会計', '基金会計',
         '病院事業会計', '中央卸売市場事業会計', '軌道整備事業会計', '高速電車事業会計', '水道事業会計', '下水道事業会計']
# 市の一覧表(資料の初めの「各会計予算との比較表」)の会計ごとの決算額(歳出、円)。人が原本から写した
TOTALS = {y: dict(zip(NAMES, v)) for y, v in {
    2023: [1201095316076, 523643165, 141698460, 119321305, 183405626675, 30678026845, 165750656687, 2142463808, 33208629909, 4376596649, 3159744044, 72199919855, 66299419062, 88122319670],
    2024: [1230300034368, 819831686, 160714896, 44979260, 180418406496, 33654277520, 171404687310, 2170676626, 30348708473, 4077915467, 3755961276, 69359844237, 67377750368, 95543814968],
    2025: [1250210529172, 645672946, 448042764, 47078132, 177671081744, 36388167115, 176417090418, 3084145563, 30698958197, 4656336991, 3248848284, 80489354968, 71330340010, 102911314557],
}.items()}

def verify(rows, totals):
    for i, r in enumerate(rows):
        if r['level'] == 3: continue
        kids = []
        for s in rows[i + 1:]:
            if s['level'] <= r['level']: break
            kids.append(s)
        top = min((k['level'] for k in kids), default=None)
        total = sum(k['amount'] for k in kids if k['level'] == top)
        if top is None or total != r['amount']: fail(f"{r['page']}ページ {r['bureau']} {r['name']}: {r['amount']} と内訳の計 {total}")
    if {r['account'] for r in rows} != set(totals): fail('会計の顔ぶれ')
    for a, t in totals.items():
        for level in (0, 3):
            total = sum(r['amount'] for r in rows if r['account'] == a and r['level'] == level)
            if total != t: fail(f'{a} {total} と一覧表 {t}')

def mask(group):
    """基金の名前に入った個人名を伏せる"""
    ok = ('奨学基金繰出金', '特別奨学基金繰出金')
    return '（個人名）奨学基金繰出金' if group.endswith('奨学基金繰出金') and group not in ok else group

if __name__ == '__main__':
    year = int(sys.argv[1])
    rows = read(pymupdf.open(sys.argv[2]))
    verify(rows, TOTALS[year])
    out, group = [], ''
    for r in rows:
        if r['level'] == 2: group = mask(r['name'])
        elif r['level'] < 2: group = ''
        else: out.append([r['account'], r['bureau'], group, r['name'], r['amount'], r['page']])
    data = {
        'year': year, 'title': f'令和{year - 2018}年度決算 局別施策の概要', 'url': SOURCES[year],
        'columns': ['会計', '局', 'まとまり', '事業', '決算額(円)', 'PDFのページ'], 'totals': TOTALS[year],
    }
    head = json.dumps(data, ensure_ascii=False)[:-1]
    with open(sys.argv[3], 'w', encoding='utf-8', newline='\n') as f:
        f.write(head + ', "rows": [\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in out) + '\n]}\n')
    print(f'{year}年度 照合OK 事業{len(out)}件 合計{sum(r[4] for r in out):,}円')
