# 스포츠지도사 필기 온라인 모의고사

스포츠지도사 **2급 전문·생활**(선택 7과목)과 **장애인·유소년·노인 2급**(필수 3과목) 필기시험을 대비하는 정적(서버리스) 웹앱입니다.
10개 과목 × 40문항 = **총 400문항**을 학술 개념을 바탕으로 **자체 신규 출제**한 학습용 문제은행입니다. 공식 기출문제가 아닙니다.

- 배포 주소: <https://myounguk.github.io/sports-exam/>
- 저장소: <https://github.com/myounguk/sports-exam>
- 외부 유료 API·백엔드 없음(필기 기능은 정적). 오답노트·북마크·응시 기록·체크리스트는 브라우저 `localStorage`에만 저장됩니다.
- **v1.5.0**: 실기·구술 원문은 공개 저장소에서 완전히 제거하고, 비공개 Google Sheets + Apps Script(`no-store`)에서 실시간으로만 불러옵니다.

## 과목 구성

| 구분 | 과목 ID | 과목명 | 문항 수 |
|---|---|---|---|
| 선택 7과목 (2급 전문·생활) | `sociology` | 스포츠사회학 | 40 |
| | `pedagogy` | 스포츠교육학 | 40 |
| | `psychology` | 스포츠심리학 | 40 |
| | `history` | 한국체육사 | 40 |
| | `physiology` | 운동생리학 | 40 |
| | `biomechanics` | 운동역학 | 40 |
| | `ethics` | 스포츠윤리 | 40 |
| 필수 3과목 (장애인·유소년·노인 2급) | `adapted` | 특수체육론 | 40 |
| | `youth` | 유아체육론 | 40 |
| | `senior` | 노인체육론 | 40 |

## 기능

1. **실전 모의고사**
   - 선택 5과목(선택 7과목 자유 선택 / 장애인·유소년·노인 2급 프리셋: 필수 1 + 선택 4)과 문항 수(정식 100문항·100분 / 단축 50문항·50분) 선택
   - 빠른 설정 프리셋(기본 5과목·장애인·유소년·노인 2급)은 **한국체육사 포함** 구성이며, 운동생리학 등 다른 과목은 자유롭게 바꿀 수 있음
   - 실시간 카운트다운 타이머, 진행률, OMR 문제 이동 시트(풀이·검토·현재 색상 구분)
   - 제출 시 합격/불합격 자동 판정: **전 과목 평균 60점 이상 AND 모든 과목 40점 이상**, 40점 미만은 **과락** 표시
   - 과목별 점수 막대, 결과 텍스트 복사, 오답 바로 확인, 틀린 문제 자동 오답노트 저장
2. **과목별 연습**
   - 선택 7과목 / 필수 3과목 섹션별 카드(최근 정답률·저장된 오답 수)
   - 순서대로 / 무작위, 전체(40문항) / 기본 / 실전 범위 선택
   - 실전 모의고사는 과목별 40문항 풀에서 20문항(정식) 또는 10문항(단축)을 무작위 추출
   - 보기 선택 즉시 정오답·정답 해설·실전 팁 표시, 헷갈림 북마크
3. **오답노트 · 기록**
   - 오답 문항 / 북마크 문항 탭, 과목별 필터, 마스터(제거)
   - 틀린 문제만 다시 풀기(재도전에서 맞히면 마스터 처리 옵션)
   - 최근 모의고사 응시 이력(날짜·과목·평균·합/불)
   - 학습 기록 초기화(확인 모달 후 오답노트·북마크·과목별 최근 정답률·응시 이력 삭제, 체크리스트는 유지)
4. **시험 가이드**
   - 필기시험 합격 기준, 실기·구술 구조와 합격 기준(구술 배점: 규정 2문항 40점 · 지도방법 2문항 40점 · 태도 20점, 만점의 70% 이상)
   - 실기·구술 6단계 진행 흐름
   - 응시 체크리스트(`localStorage` 저장)
   - 국민체육진흥공단(KSPO) 공식 기출·최종정답 확인 링크 안내
5. **실기·구술** (비공개 서버 연동 · v1.5.0)
   - 공개 저장소에 원문이 없습니다. 비공개 Google Sheets(`스포츠지도사_실기구술_관리`) + Apps Script가 내려주는 자료만 메모리에 표시합니다.
   - **실기 체크리스트 & 모의 세트**: 종목·동작·체크포인트·`M-3 ~ M-11`(남자) 5동작 모의 세트를 시트의 `실기` 탭에서 실시간 조회
   - **구술 플래시카드 & 모의 구술**: 시트의 `구술` 탭 30문항(규정 · 응급처치 · 운동·트레이닝 · 생활체육), 카테고리 필터, 모범답안 보기/숨기기, 핵심 키워드 칩, 자신 있음/다시 보기 표시, 랜덤 4문항 모의 구술
   - 실기·구술 탭을 열 때마다 `fetch(API_URL, { cache: 'no-store' })`로 실시간 재조회. 관리자가 `enabled=FALSE`로 바꾸면 즉시 비워지고 “현재 공개 중인 실기·구술 자료가 없습니다.”를 표시
   - 학생 PIN(`studentPin`)을 설정하면 PIN 입력 후 열람. PIN은 메모리에만 두고 저장하지 않음
   - 실기·구술 원문은 `localStorage`·`sessionStorage`·서비스워커 캐시(`sw.js` Network Only)에 저장하지 않으며, 탭을 닫거나 백그라운드로 가면 메모리에서 즉시 비움
   - 실기·구술 영역만 복사 방지 보조(`user-select: none`, `contextmenu` 억제). 필기·오답노트·가이드 탭은 그대로
   - 하단 `🔐 관리자` → 관리자 PIN 입력 → `전체 공개 ON/OFF` 토글 · `상태 새로고침` · Google Sheets 바로가기(URL 표시)
   - 실기·구술 기록만 따로 초기화(필기 학습 기록은 유지)

## 파일 구조

```
index.html          화면 뼈대
style.css           스타일(모바일 우선, PC 반응형)
config.js           공개 설정(apiUrl = Apps Script 웹 앱 URL, sheetUrl = 비공개 시트 주소) — PIN 없음
app.js              앱 로직(모의고사·연습·실기·구술 서버 연동·오답노트·가이드)
data/questions.json 400문항 문제은행 (실기·구술 원문은 저장소에 없음)
manifest.json       PWA 매니페스트
sw.js               오프라인 캐시(network-first, v1.5.0 / 비공개 API는 Network Only)
icons/              앱 아이콘
tools/validate_bank.py  문항 은행·공개 저장소 실기·구술 원문 0건·금지 문자열 검증 스크립트
```

## 문제 데이터 스키마

```json
{
  "id": "soc-01",
  "subject": "sociology",
  "topic": "스포츠사회학의 연구 대상",
  "difficulty": "기본",
  "question": "...",
  "options": ["...", "...", "...", "..."],
  "answer": 1,
  "explanation": "...",
  "tip": "..."
}
```

## 로컬 실행 · 검증

```bash
python3 -m http.server 8811        # 저장소 루트에서 실행 후 http://localhost:8811/
python3 tools/validate_bank.py     # 10과목 × 40문항 + 공개 트리 실기·구술 원문 0건 + 금지 문자열 검증
```

## 실기·구술 비공개 서버 구조 (v1.5.0)

실기·구술 원문은 공개 저장소에 두지 않습니다. 비공개 Google Sheets `스포츠지도사_실기구술_관리`(소유자 `divingtv.holic@gmail.com`만 접근)의 3개 탭을 Apps Script가 JSON으로 내려줍니다.

- `설정` 탭: `enabled`(TRUE/FALSE) · `notice` · `studentPin` · `adminPin`(비움; 실제 PIN은 스크립트 속성 `ADMIN_PIN`) · `sheetUrl`
- `실기` 탭: `id`, `sport`, `set`(예: `M-6,M-11`), `qno`, `title`, `category`, `cuePoints`(줄바꿈 구분), `active`
- `구술` 탭: `id`, `sport`, `category`, `question`, `answer`, `keywords`(줄바꿈 구분), `active`

### 배포 순서
1. 비공개 시트 → 확장 프로그램 → Apps Script에 `downloads/sports-exam-sheets-Code.txt` 전체 붙여넣기
2. 프로젝트 설정 → 스크립트 속성 → `ADMIN_PIN` 등록 (코드·시트·저장소에 적지 않음)
3. 배포 → 새 배포 → 웹 앱 / 실행 계정: 나 / 액세스: 모든 사용자(Anyone)
4. 웹 앱 URL(`https://script.google.com/macros/s/.../exec`)을 `config.js`의 `apiUrl`에 입력 → 커밋·푸시
5. `<웹 앱 URL>?action=status`로 `{"ok":true,"enabled":true,"version":"1.5.0"}` 확인

### API
- `GET ?action=status` → `{ ok, enabled, version, ts }`
- `GET ?action=content[&pin=학생PIN]` → `enabled=FALSE`이면 `{ ok:true, enabled:false, practical:[], oral:[] }` / PIN 불일치면 `{ ok:true, enabled:true, pinRequired:true, practical:[], oral:[] }`
- `POST` (본문 `text/plain` JSON, `adminPin` 검증):
  - `{ action:'setEnabled', adminPin, enabled }`
  - `{ action:'setItemActive', adminPin, tab:'실기'|'구술', id, active }`
  - `{ action:'deleteAll', adminPin }` (실기·구술 데이터 행 전체 비움 — 되돌릴 수 없음)

보디빌딩 실기·구술 자료의 원본 백업은 저장소 밖 `downloads/sports-exam-private-seed.json`과 비공개 시트에 보관합니다.
