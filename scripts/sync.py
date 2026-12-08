#!/usr/bin/env python3
"""구글 시트(원본) → data/data.json 동기화.

시트의 4개 탭(항목·자료·시기·설정)을 CSV로 내려받아 검사한 뒤 data/data.json을 씁니다.
검사에 실패하면 파일을 바꾸지 않고 오류로 끝납니다(웹페이지는 직전 버전 유지).

설정: sync-config.json 의 sheet_id 와 탭별 gid
사용: python3 scripts/sync.py            # 시트에서 받아 반영
      python3 scripts/sync.py --local x.json   # 로컬 JSON으로 검사·변환(시험용)
"""
import csv, io, json, re, sys, urllib.request, datetime, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = json.load(open(os.path.join(ROOT, 'sync-config.json'), encoding='utf-8'))
OUT = os.path.join(ROOT, 'data', 'data.json')

COLS = {
    '항목': ['ID', '영역', '번호', '항목명', '학교급', '개요', '근거', '절차', '담당부서', '담당자', '2027 반영', '수정일', '비고'],
    '자료': ['항목ID', '구분', '자료명', '링크', '비고'],
    '시기': ['항목ID', '시기', '할 일', '확인'],
    '설정': ['키', '값', '설명'],
}
AREAS = ['교무업무', '교육과정 운영', '학생평가', '담임 업무']
LEVELS = ['공통', '중', '고']
MONTHS = [str(i) for i in range(1, 13)] + ['상시']
KINDS = ['지침·계획', '서식·예시', '참고자료']


def fetch(tab):
    url = f"https://docs.google.com/spreadsheets/d/{CFG['sheet_id']}/export?format=csv&gid={CFG['gid'][tab]}"
    req = urllib.request.Request(url, headers={'User-Agent': 'gyomu-sync'})
    with urllib.request.urlopen(req, timeout=30) as r:
        text = r.read().decode('utf-8-sig')
    if text.lstrip().startswith('<'):
        raise SystemExit(f'[{tab}] CSV 대신 HTML이 왔습니다. 시트 공유를 「링크가 있는 모든 사용자: 뷰어」로 했는지 확인하세요.')
    return list(csv.DictReader(io.StringIO(text)))


def clean(rows, tab):
    out = []
    for r in rows:
        r = {k.strip(): (v or '').strip() for k, v in r.items() if k}
        if not any(r.values()):
            continue
        out.append({c: r.get(c, '') for c in COLS[tab]})
    return out


def validate(d):
    err, warn = [], []
    for tab, cols in COLS.items():
        if not d[tab] and tab != '설정':
            err.append(f'[{tab}] 행이 없습니다.')
    ids = [i['ID'] for i in d['항목']]
    for i in d['항목']:
        where = f"[항목 {i['ID'] or '(ID 없음)'}]"
        if not re.fullmatch(r'[A-Z]\d{2}', i['ID']): err.append(f'{where} ID 형식은 A01처럼 써야 합니다.')
        if not i['항목명']: err.append(f'{where} 항목명이 비었습니다.')
        if i['영역'] not in AREAS: err.append(f"{where} 영역 「{i['영역']}」은 목록에 없습니다.")
        if i['학교급'] not in LEVELS: warn.append(f"{where} 학교급 「{i['학교급']}」 → 공통으로 처리"); i['학교급'] = '공통'
    dup = {x for x in ids if ids.count(x) > 1}
    if dup: err.append(f'[항목] ID 중복: {", ".join(sorted(dup))}')
    idset = set(ids)
    for k, r in enumerate(d['자료'], 2):
        if r['항목ID'] not in idset: err.append(f"[자료 {k}행] 항목ID 「{r['항목ID']}」가 항목 탭에 없습니다.")
        if r['링크'] and not re.match(r'https?://', r['링크']): err.append(f"[자료 {k}행] 링크는 http로 시작해야 합니다.")
        if r['구분'] not in KINDS: r['구분'] = '참고자료'
    for k, r in enumerate(d['시기'], 2):
        if r['항목ID'] not in idset: err.append(f"[시기 {k}행] 항목ID 「{r['항목ID']}」가 항목 탭에 없습니다.")
        m = r['시기'].replace('월', '').strip()
        if m.endswith('.0'): m = m[:-2]
        if m not in MONTHS: err.append(f"[시기 {k}행] 시기 「{r['시기']}」는 1~12 또는 상시로 씁니다.")
        r['시기'] = m
    # 실수로 시트를 지웠을 때 웹페이지가 비지 않도록
    if os.path.exists(OUT):
        prev = json.load(open(OUT, encoding='utf-8'))
        if len(d['항목']) < len(prev.get('items', [])) * 0.7:
            err.append(f"[항목] 행 수가 {len(prev['items'])} → {len(d['항목'])}로 크게 줄었습니다. 의도한 것이면 sync.py --force 로 반영하세요.")
    return err, warn


def to_json(d):
    st = {r['키']: r['값'] for r in d['설정']}
    show = st.get('담당자 공개', '아니오') == '예'
    items = []
    for i in d['항목']:
        items.append({
            'id': i['ID'], 'area': i['영역'], 'no': int(float(i['번호'] or 0)), 'title': i['항목명'], 'level': i['학교급'],
            'overview': i['개요'], 'basis': i['근거'], 'body': i['절차'], 'dept': i['담당부서'],
            'staff': i['담당자'] if show else '', 'status': i['2027 반영'] or '작성 전', 'updated': i['수정일'],
        })
    order = {a: n for n, a in enumerate(AREAS)}
    items.sort(key=lambda x: (order.get(x['area'], 9), x['no'], x['id']))
    res = [{'item': r['항목ID'], 'kind': r['구분'], 'name': r['자료명'], 'url': r['링크']} for r in d['자료'] if r['자료명']]
    tim = [{'item': r['항목ID'], 'month': r['시기'], 'todo': r['할 일']} for r in d['시기']]
    return {
        'generated': datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%d %H:%M'),
        'settings': {'year': st.get('학년도', ''), 'title': st.get('사이트 제목', '중등 교무학사 도움자료'), 'notice': st.get('공지', ''),
                     'qna': st.get('Q&A 링크', ''), 'contact': st.get('문의', '')},
        'items': items, 'resources': res, 'timing': tim,
    }


def main():
    args = sys.argv[1:]
    if '--local' in args:
        src = json.load(open(args[args.index('--local') + 1], encoding='utf-8'))
        d = {t: [{c: str(r.get(c, '')) for c in COLS[t]} for r in src[t]] for t in COLS}
    else:
        if not re.fullmatch(r'[A-Za-z0-9_-]{20,}', CFG.get('sheet_id', '')):
            print('sync-config.json에 시트 ID가 아직 없습니다. 동기화를 건너뜁니다.'); return
        d = {t: clean(fetch(t), t) for t in COLS}
    err, warn = validate(d)
    for w in warn: print('주의:', w)
    if err and '--force' not in args:
        print('반영하지 않았습니다. 시트를 고친 뒤 다시 실행하세요.')
        for e in err: print(' -', e)
        sys.exit(1)
    data = to_json(d)
    old = None
    if os.path.exists(OUT):
        old = json.load(open(OUT, encoding='utf-8')); old.pop('generated', None)
    cmp = dict(data); cmp.pop('generated')
    if old == cmp:
        print('바뀐 내용 없음'); return
    json.dump(data, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"반영: 항목 {len(data['items'])}, 자료 {len(data['resources'])}, 시기 {len(data['timing'])}")


if __name__ == '__main__':
    main()
