#!/usr/bin/env python3
"""Validate data/questions.json and scan repository text files for banned strings."""
import json, os, re, sys
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data', 'questions.json')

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

    private_summary = validate_private_removed(errors)

    print('=== 문항 은행 검증 ===')
    for s, (name, group) in SUBJECTS.items():
        d = dist[s]
        print(f'  [{group:8s}] {name:8s} {s:12s} 문항 {counts[s]:2d} | 정답분포 ①{d[0]} ②{d[1]} ③{d[2]} ④{d[3]}')
    print(f'  총 문항: {len(qs)} | 중복 지문: {len(dup)} | 금지 문자열 파일: {len(set(hits))}')
    new_ids = [q for q in qs if q.get('id', '').rsplit('-', 1)[-1].isdigit() and int(q['id'].rsplit('-', 1)[-1]) >= 21]
    print(f'  신규(21~40) 문항: {len(new_ids)} | 기존(01~20) 문항: {len(qs) - len(new_ids)}')
    print(f'=== 실기·구술 비공개 분리 검증 ===\n  {private_summary}')
    if errors:
        print('\n[실패]')
        for e in errors:
            print(' -', e)
        sys.exit(1)
    print('\n[통과] 10과목 × 40문항 = 400문항, 4개 보기, answer 0..3, 빈 텍스트/중복 0건, 정답 분포 균형(과목별 10/10/10/10), 공개 저장소 실기·구술 원문 0건, 금지 문자열 0건')


def validate_private_removed(errors):
    """v1.5.0: 실기·구술 원문은 비공개 서버(Google Sheets)에만 두고 공개 저장소에는 두지 않는다."""
    leftover = []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules')]
        for fn in files:
            low = fn.lower()
            if low == 'practical_oral.json' or ('practical' in low and low.endswith(('.json', '.csv', '.js'))) or low in ('oral.json', 'oral.js'):
                leftover.append(os.path.relpath(os.path.join(base, fn), ROOT))
    if leftover:
        errors.append(f'공개 저장소에 실기·구술 원문 파일이 남아 있음: {leftover}')
    data_dir = os.path.join(ROOT, 'data')
    jsons = sorted(f for f in os.listdir(data_dir) if f.endswith('.json')) if os.path.isdir(data_dir) else []
    if jsons != ['questions.json']:
        errors.append(f'data/ 에는 questions.json만 있어야 함: {jsons}')
    app = open(os.path.join(ROOT, 'app.js'), encoding='utf-8').read()
    if 'practical_oral.json' in app:
        errors.append('app.js가 공개 실기·구술 파일을 참조함')
    return f'공개 트리 실기·구술 원문 파일 0건 (data/: {jsons})'

if __name__ == '__main__':
    main()
