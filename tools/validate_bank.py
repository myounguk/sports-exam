#!/usr/bin/env python3
"""Validate data/questions.json and scan repository text files for banned strings."""
import json, os, re, sys
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data', 'questions.json')
PRACTICAL = os.path.join(ROOT, 'data', 'practical_oral.json')

# 원문에서 자주 나온 오타 패턴이 다시 들어오지 않도록 검증한다.
TYPO_PATTERNS = [
    '트라이센스', '렛 풀', '자리를 높', '아전', '죽였', '하도 ', '미리터리', '쇼울더',
    '백랫', '오며서', '떨어트리지', '까지 않았', ';;',
]

SUBJECTS = {
    'sociology': ('스포츠사회학', 'elective'),
    'pedagogy': ('스포츠교육학', 'elective'),
    'psychology': ('스포츠심리학', 'elective'),
    'history': ('한국체육사', 'elective'),
    'physiology': ('운동생리학', 'elective'),
    'biomechanics': ('운동역학', 'elective'),
    'ethics': ('스포츠윤리', 'elective'),
    'adapted': ('특수체육론', 'required'),
    'youth': ('유아체육론', 'required'),
    'senior': ('노인체육론', 'required'),
}
# 응시자료 제휴사 상호는 리터럴로 두지 않고 코드포인트로 구성해 저장소 내 0건을 보장한다.
BANNED = [
    ''.join(chr(c) for c in (0xC5D0, 0xB4DC, 0xC6D4)),
    'edu' + 'will',
]

def main():
    errors = []
    with open(DATA, encoding='utf-8') as f:
        qs = json.load(f)

    if len(qs) != 400:
        errors.append(f'총 문항 수가 400이 아닙니다: {len(qs)}')

    counts = Counter()
    dist = defaultdict(Counter)
    ids = set()
    stems = Counter()
    for q in qs:
        qid = q.get('id', '?')
        for key in ('id', 'subject', 'topic', 'difficulty', 'question', 'explanation', 'tip'):
            if not isinstance(q.get(key), str) or not q[key].strip():
                errors.append(f'{qid}: "{key}" 비어 있음')
        if q.get('subject') not in SUBJECTS:
            errors.append(f'{qid}: 알 수 없는 subject {q.get("subject")}')
        if q.get('difficulty') not in ('기본', '실전'):
            errors.append(f'{qid}: difficulty 값 오류 {q.get("difficulty")}')
        opts = q.get('options')
        if not isinstance(opts, list) or len(opts) != 4:
            errors.append(f'{qid}: options는 4개여야 함')
            continue
        if any(not isinstance(o, str) or not o.strip() for o in opts):
            errors.append(f'{qid}: 빈 보기 존재')
        if len(set(o.strip() for o in opts)) != 4:
            errors.append(f'{qid}: 보기 중복')
        ans = q.get('answer')
        if not isinstance(ans, int) or not (0 <= ans <= 3):
            errors.append(f'{qid}: answer 값 오류 {ans!r}')
        else:
            dist[q['subject']][ans] += 1
        if qid in ids:
            errors.append(f'id 중복: {qid}')
        ids.add(qid)
        norm = re.sub(r'\s+', '', q.get('question', ''))
        stems[norm] += 1
        counts[q['subject']] += 1

    for s in SUBJECTS:
        if counts[s] != 40:
            errors.append(f'{s}: 문항 수 {counts[s]} (40이어야 함)')
        d = dist[s]
        if sorted(d.values()) != [10, 10, 10, 10]:
            errors.append(f'{s}: 정답 분포 불균형 {dict(sorted(d.items()))}')
    dup = [k for k, v in stems.items() if v > 1]
    if dup:
        errors.append(f'중복 지문 {len(dup)}건: {dup[:3]}')

    # banned-string scan across text files in the repo
    hits = []
    exts = {'.html', '.css', '.js', '.json', '.md', '.svg', '.txt', '.webmanifest', '.py'}
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules')]
        for fn in files:
            if os.path.splitext(fn)[1].lower() not in exts:
                continue
            p = os.path.join(base, fn)
            try:
                text = open(p, encoding='utf-8', errors='ignore').read().lower()
            except OSError:
                continue
            for b in BANNED:
                if b.lower() in text:
                    hits.append(os.path.relpath(p, ROOT))
    if hits:
        errors.append(f'금지 문자열 발견: {sorted(set(hits))}')

    practical_summary = validate_practical(errors)

    print('=== 문항 은행 검증 ===')
    for s, (name, group) in SUBJECTS.items():
        d = dist[s]
        print(f'  [{group:8s}] {name:8s} {s:12s} 문항 {counts[s]:2d} | 정답분포 ①{d[0]} ②{d[1]} ③{d[2]} ④{d[3]}')
    print(f'  총 문항: {len(qs)} | 중복 지문: {len(dup)} | 금지 문자열 파일: {len(set(hits))}')
    new_ids = [q for q in qs if q.get('id', '').rsplit('-', 1)[-1].isdigit() and int(q['id'].rsplit('-', 1)[-1]) >= 21]
    print(f'  신규(21~40) 문항: {len(new_ids)} | 기존(01~20) 문항: {len(qs) - len(new_ids)}')
    print(f'=== 실기·구술 검증 ===\n  {practical_summary}')
    if errors:
        print('\n[실패]')
        for e in errors:
            print(' -', e)
        sys.exit(1)
    print('\n[통과] 10과목 × 40문항 = 400문항, 4개 보기, answer 0..3, 빈 텍스트/중복 0건, 정답 분포 균형(과목별 10/10/10/10), 실기·구술 데이터 정상, 금지 문자열 0건')


def validate_practical(errors):
    """보디빌딩 2급 실기(동작 25·모의 세트 9)·구술(30문항) 데이터와 오타 패턴 검증."""
    try:
        with open(PRACTICAL, encoding='utf-8') as f:
            raw = f.read()
        data = json.loads(raw)
    except (OSError, json.JSONDecodeError) as e:
        errors.append(f'practical_oral.json 로드 실패: {e}')
        return '로드 실패'

    events = data.get('events') or []
    bb = next((e for e in events if e.get('id') == 'bodybuilding'), None)
    if not bb or bb.get('status') != 'ready':
        errors.append('practical_oral.json: bodybuilding(ready) 이벤트 없음')
        return '이벤트 없음'
    if not any(e.get('id') == 'parkgolf' and e.get('status') == 'coming_soon' for e in events):
        errors.append('practical_oral.json: parkgolf(coming_soon) 이벤트 없음')

    items = bb.get('practical', {}).get('items') or []
    sets = bb.get('practical', {}).get('sets') or []
    by_id = {}
    for it in items:
        iid = it.get('id', '?')
        if iid in by_id:
            errors.append(f'{iid}: 실기 id 중복')
        by_id[iid] = it
        if it.get('group') not in ('upper', 'lower', 'pose'):
            errors.append(f'{iid}: 알 수 없는 group {it.get("group")}')
        cps = it.get('checkpoints')
        if not isinstance(cps, list) or not (3 <= len(cps) <= 5):
            errors.append(f'{iid}: 체크포인트는 3~5개여야 함 ({len(cps) if isinstance(cps, list) else None})')
        elif any((not isinstance(c, str)) or not c.strip() or not c.strip().endswith('?') for c in cps):
            errors.append(f'{iid}: 빈 체크포인트 또는 의문문이 아닌 항목')
    if len(items) != 25:
        errors.append(f'실기 동작 수 {len(items)} (25여야 함)')
    if sum(len(it.get('checkpoints') or []) for it in items) != 106:
        errors.append('실기 체크포인트 합계가 106이 아님')

    want_sets = ['M-3', 'M-4', 'M-5', 'M-6', 'M-7', 'M-8', 'M-9', 'M-10', 'M-11']
    if [s.get('id') for s in sets] != want_sets:
        errors.append(f'모의 세트 목록이 M-3~M-11이 아님: {[s.get("id") for s in sets]}')
    for s in sets:
        ids = s.get('items') or []
        if len(ids) != 5 or any(i not in by_id for i in ids):
            errors.append(f'{s.get("id")}: 세트 동작 5개 구성 오류')
            continue
        groups = [by_id[i]['group'] for i in ids]
        if groups != ['upper', 'upper', 'lower', 'lower', 'pose']:
            errors.append(f'{s.get("id")}: 세트 구성이 상체2·하체복부2·규정포즈1이 아님 ({groups})')

    q1, q2 = by_id.get('bb-p-q01'), by_id.get('bb-p-q02')
    if q1 and q2:
        if q1.get('checkpoints') == q2.get('checkpoints'):
            errors.append('Q2 덤벨 프레스에 Q1 덤벨 플라이 체크포인트가 그대로 복사됨')
        if '호흡은 덤벨을 내릴 때 들이마시고 올릴 때 내뱉고 있는가?' not in (q2.get('checkpoints') or []):
            errors.append('Q2 덤벨 프레스 ④ 호흡 기준이 없음')

    oral = bb.get('oral', {}).get('items') or []
    cats = {c.get('id') for c in (bb.get('oral', {}).get('categories') or [])}
    stems = set()
    for o in oral:
        oid = o.get('id', '?')
        if o.get('category') not in cats:
            errors.append(f'{oid}: 알 수 없는 구술 카테고리 {o.get("category")}')
        kw = o.get('keywords')
        if not isinstance(kw, list) or not (3 <= len(kw) <= 5) or any((not isinstance(k, str)) or not k.strip() for k in kw):
            errors.append(f'{oid}: 핵심 키워드는 3~5개여야 함')
        if not isinstance(o.get('answer'), str) or len(o.get('answer', '').strip()) < 12:
            errors.append(f'{oid}: 모범답안 누락')
        stem = re.sub(r'\s+', '', o.get('question', ''))
        if stem in stems:
            errors.append(f'{oid}: 구술 문항 중복 ({o.get("question")})')
        stems.add(stem)
    if len(oral) != 30:
        errors.append(f'구술 문항 수 {len(oral)} (30이어야 함)')
    cat_counts = Counter(o.get('category') for o in oral)
    if cat_counts != Counter({'rules': 3, 'firstaid': 3, 'training': 20, 'pedagogy': 4}):
        errors.append(f'구술 카테고리 분포 오류: {dict(cat_counts)}')

    for pat in TYPO_PATTERNS:
        if pat in raw:
            errors.append(f'실기·구술 데이터에 오타 패턴 발견: {pat!r}')
    return f'실기 동작 {len(items)}개·체크포인트 {sum(len(it.get("checkpoints") or []) for it in items)}개·모의 세트 {len(sets)}개, 구술 {len(oral)}문항({dict(cat_counts)}), 오타 패턴 0건'

if __name__ == '__main__':
    main()
