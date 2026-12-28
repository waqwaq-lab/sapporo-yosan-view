"""「令和7年度 決算 局別施策の概要」(PDF)から、事業ごとの決算額を読む(2026-12-28 追加)。

  python scripts/sapporo/read_kessan.py 資料.pdf data/sapporo/kessan_2025.json     (pymupdf が要る)
  資料: https://www.city.sapporo.jp/documents/198660/r7_kessan_kyokubetsu_1.pdf

表は「局 → 部 → まとまり → 事業」の4段で、字下げの幅で段が分かる。どの段にも決算額がある。
事業の合計 = まとまり、まとまりの合計 = 部、部の合計 = 局、局の合計 = 会計(市の一覧表の額)を1円単位で確かめ、1つでも違えば止まる。
基金の名前に入っている個人名は「（個人名）」と伏せる。
"""
import json, re, sys, unicodedata
import pymupdf

sys.stdout.reconfigure(encoding='utf-8')
NUM = re.compile(r'^△?[\d,]+$')
def fail(m): raise SystemExit('照合NG: ' + m)
def num(s): return int(s.replace(',', '').replace('△', '-'))
def clean(s): return s.replace('　', '').strip()

def lines(page):
    rows = []
    for w in sorted(page.get_text('words'), key=lambda w: ((w[1] + w[3]) / 2, w[0])):
        y = (w[1] + w[3]) / 2
        if rows and abs(rows[-1][0] - y) < 3: rows[-1][1].append(w)
        else: rows.append((y, [w]))
    return [(y, sorted(ws, key=lambda w: w[0])) for y, ws in rows]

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

# 市の一覧表(資料の3〜6ページ)の会計ごとの決算額(歳出、円)。人が原本から写した
TOTALS = {
    '一般会計': 1250210529172, '土地区画整理会計': 645672946, '駐車場会計': 448042764, '母子父子寡婦福祉資金貸付会計': 47078132,
    '国民健康保険会計': 177671081744, '後期高齢者医療会計': 36388167115, '介護保険会計': 176417090418, '基金会計': 3084145563,
    '病院事業会計': 30698958197, '中央卸売市場事業会計': 4656336991, '軌道整備事業会計': 3248848284, '高速電車事業会計': 80489354968,
    '水道事業会計': 71330340010, '下水道事業会計': 102911314557,
}

def verify(rows):
    for i, r in enumerate(rows):
        if r['level'] == 3: continue
        kids = []
        for s in rows[i + 1:]:
            if s['level'] <= r['level']: break
            kids.append(s)
        top = min((k['level'] for k in kids), default=None)
        total = sum(k['amount'] for k in kids if k['level'] == top)
        if top is None or total != r['amount']: fail(f"{r['page']}ページ {r['bureau']} {r['name']}: {r['amount']} と内訳の計 {total}")
    if {r['account'] for r in rows} != set(TOTALS): fail('会計の顔ぶれ')
    for a, t in TOTALS.items():
        for level in (0, 3):
            total = sum(r['amount'] for r in rows if r['account'] == a and r['level'] == level)
            if total != t: fail(f'{a} {total} と一覧表 {t}')

def mask(group):
    """基金の名前に入った個人名を伏せる"""
    ok = ('奨学基金繰出金', '特別奨学基金繰出金')
    return '（個人名）奨学基金繰出金' if group.endswith('奨学基金繰出金') and group not in ok else group

if __name__ == '__main__':
    rows = read(pymupdf.open(sys.argv[1]))
    verify(rows)
    out, group = [], ''
    for r in rows:
        if r['level'] == 2: group = mask(r['name'])
        elif r['level'] < 2: group = ''
        else: out.append([r['account'], r['bureau'], group, r['name'], r['amount'], r['page']])
    data = {
        'year': 2025, 'title': '令和7年度決算 局別施策の概要', 'url': 'https://www.city.sapporo.jp/documents/198660/r7_kessan_kyokubetsu_1.pdf',
        'columns': ['会計', '局', 'まとまり', '事業', '決算額(円)', 'PDFのページ'], 'totals': TOTALS,
    }
    head = json.dumps(data, ensure_ascii=False)[:-1]
    with open(sys.argv[2], 'w', encoding='utf-8', newline='\n') as f:
        f.write(head + ', "rows": [\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in out) + '\n]}\n')
    print(f'照合OK 事業{len(out)}件 合計{sum(r[4] for r in out):,}円')
