/* 스포츠지도사 필기 온라인 모의고사 — 앱 로직 */
(function () {
  'use strict';

  var SUBJECTS = [
    { id: 'sociology', name: '스포츠사회학', group: 'elective' },
    { id: 'pedagogy', name: '스포츠교육학', group: 'elective' },
    { id: 'psychology', name: '스포츠심리학', group: 'elective' },
    { id: 'history', name: '한국체육사', group: 'elective' },
    { id: 'physiology', name: '운동생리학', group: 'elective' },
    { id: 'biomechanics', name: '운동역학', group: 'elective' },
    { id: 'ethics', name: '스포츠윤리', group: 'elective' },
    { id: 'adapted', name: '특수체육론', group: 'required' },
    { id: 'youth', name: '유아체육론', group: 'required' },
    { id: 'senior', name: '노인체육론', group: 'required' }
  ];

  var SUBJECT_BY_ID = {};
  SUBJECTS.forEach(function (s) { SUBJECT_BY_ID[s.id] = s; });

  var ELECTIVE_IDS = SUBJECTS.filter(function (s) { return s.group === 'elective'; }).map(function (s) { return s.id; });
  var REQUIRED_IDS = SUBJECTS.filter(function (s) { return s.group === 'required'; }).map(function (s) { return s.id; });

  var CIRCLED = ['①', '②', '③', '④'];
  var EXAM_SIZE = 5;
  var DEFAULT_SUBJECTS = ['sociology', 'pedagogy', 'psychology', 'history', 'ethics'];
  var PRESET_ELECTIVES = ['sociology', 'pedagogy', 'psychology', 'history'];

  var LS = {
    wrong: 'sportsExam.v1.wrong',
    bookmarks: 'sportsExam.v1.bookmarks',
    practice: 'sportsExam.v1.practice',
    history: 'sportsExam.v1.history',
    checklist: 'sportsExam.v1.checklist',
    practicalChecks: 'sportsExam.v1.practicalChecks',
    oralMarks: 'sportsExam.v1.oralMarks'
  };

  var CHECKLIST = [
    { id: 'id', label: '신분증 준비', hint: '사진이 있는 신분증(주민등록증·운전면허증 등)' },
    { id: 'ticket', label: '수험표 챙기기', hint: '출력본 또는 모바일 수험표' },
    { id: 'dress', label: '복장·신발 준비', hint: '종목별 공고에 맞는 복장과 운동화' },
    { id: 'rules', label: '규정·경기운영 키워드 정리', hint: '경기 규칙, 경기 운영, 심판·기록 관련 용어' },
    { id: 'firstaid', label: '응급처치·지도방법 키워드 정리', hint: '응급처치, 영양섭취, 지도대상별 지도방법' },
    { id: 'doping', label: '도핑 방지 규정 키워드 정리', hint: '금지 약물, 치료목적사용면책(TUE), 검사 절차' },
    { id: 'notice', label: '최신 공고 확인', hint: '종목·일정·장소·변경 사항을 공식 공고에서 확인' },
    { id: 'practice', label: '실기 동작 연습', hint: '정확한 동작과 호흡, 근육 수축 시 1~3초 멈춤' }
  ];

  var state = {
    questions: [],
    byId: {},
    bySubject: {},
    view: 'exam',
    examSelection: new Set(DEFAULT_SUBJECTS),
    examMode: 'full',
    exam: null,
    examResult: null,
    practiceOptions: { order: 'seq', difficulty: 'all' },
    practice: null,
    notesTab: 'wrong',
    notesSubject: 'all',
    practical: {
      eventId: 'bodybuilding',
      sub: 'practical',
      pGroup: 'all',
      pSet: null,
      oCat: 'all',
      oReveal: {},
      mock: null,
      adminOpen: false
    }
  };

  /* ---------- 실기·구술 비공개 서버 상태 (모두 메모리 전용 · 저장소에 남기지 않음) ---------- */
  let livePractical = [];   // 서버가 내려준 실기 행 — 오직 메모리에만 보관
  let liveOral = [];        // 서버가 내려준 구술 행 — 오직 메모리에만 보관
  let liveStatus = 'idle';  // idle | loading | ready | off | pin | error | unconfigured
  let liveNotice = '';
  let liveError = '';
  let livePin = '';         // 학생 PIN (메모리 전용, 저장 금지)
  let livePinError = false;
  let liveFetchSeq = 0;
  let adminPinMemory = '';  // 관리자 PIN (메모리 전용, 저장 금지)
  let adminEnabled = null;  // 서버 status 결과 (null = 미확인)
  let adminMsg = '';
  let adminBusy = false;

  var els = {};
  var toastTimer = null;

  /* ---------- 유틸 ---------- */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function fmtClock(sec) {
    sec = Math.max(0, sec);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return pad2(m) + ':' + pad2(s);
  }

  function fmtUsed(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    if (m === 0) return s + '초';
    return m + '분 ' + pad2(s) + '초';
  }

  function fmtDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function getJSON(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  function setJSON(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 저장 실패 시 무시 */ }
  }

  function subjectName(id) {
    return SUBJECT_BY_ID[id] ? SUBJECT_BY_ID[id].name : id;
  }

  function subjectGroup(id) {
    return SUBJECT_BY_ID[id] ? SUBJECT_BY_ID[id].group : 'elective';
  }

  function groupBadge(id) {
    return subjectGroup(id) === 'required'
      ? '<span class="badge badge-required">필수</span>'
      : '<span class="badge badge-elective">선택</span>';
  }

  function diffBadge(diff) {
    return diff === '실전'
      ? '<span class="badge badge-real">실전</span>'
      : '<span class="badge badge-basic">기본</span>';
  }

  /* ---------- 토스트 · 모달 ---------- */
  function toast(message) {
    var el = els.toast;
    el.textContent = message;
    el.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function closeModal() {
    els.modalRoot.hidden = true;
    els.modalRoot.innerHTML = '';
  }

  function openModal(opts) {
    var root = els.modalRoot;
    root.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<h3 id="modal-title">' + esc(opts.title) + '</h3>' +
        '<p>' + opts.body + '</p>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-ghost" data-modal="cancel" data-testid="modal-cancel">' + esc(opts.cancelLabel || '취소') + '</button>' +
          '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-modal="ok" data-testid="modal-confirm">' + esc(opts.confirmLabel || '확인') + '</button>' +
        '</div>' +
      '</div>';
    root.hidden = false;
    var cancelBtn = root.querySelector('[data-modal="cancel"]');
    var okBtn = root.querySelector('[data-modal="ok"]');
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (okBtn) {
      okBtn.addEventListener('click', function () {
        var fn = opts.onConfirm;
        closeModal();
        if (fn) fn();
      });
    }
    root.onclick = function (e) { if (e.target === root) closeModal(); };
    if (okBtn) okBtn.focus();
  }

  /* ---------- 저장소 ---------- */
  function wrongStore() { return getJSON(LS.wrong, {}); }
  function bookmarkStore() { return getJSON(LS.bookmarks, {}); }
  function practiceStore() { return getJSON(LS.practice, {}); }
  function historyStore() { var h = getJSON(LS.history, []); return Array.isArray(h) ? h : []; }
  function checklistStore() { return getJSON(LS.checklist, {}); }

  function addWrong(qid, selected) {
    var store = wrongStore();
    var cur = store[qid] || { count: 0 };
    store[qid] = { qid: qid, lastAnswer: selected, count: (cur.count || 0) + 1, updatedAt: Date.now() };
    setJSON(LS.wrong, store);
  }

  function removeWrong(qid) {
    var store = wrongStore();
    if (store[qid]) {
      delete store[qid];
      setJSON(LS.wrong, store);
    }
  }

  function toggleBookmark(qid) {
    var store = bookmarkStore();
    if (store[qid]) {
      delete store[qid];
      setJSON(LS.bookmarks, store);
      return false;
    }
    store[qid] = { qid: qid, updatedAt: Date.now() };
    setJSON(LS.bookmarks, store);
    return true;
  }

  function recordPractice(subjectId, correct) {
    var store = practiceStore();
    var cur = store[subjectId] || { attempted: 0, correct: 0 };
    cur.attempted += 1;
    if (correct) cur.correct += 1;
    cur.lastAt = Date.now();
    store[subjectId] = cur;
    setJSON(LS.practice, store);
  }

  function addHistory(entry) {
    var list = historyStore();
    list.unshift(entry);
    if (list.length > 30) list = list.slice(0, 30);
    setJSON(LS.history, list);
  }

  // 학습 기록(오답노트·북마크·과목별 정답률·응시 이력)만 삭제하고 체크리스트는 유지
  function resetRecords() {
    [LS.wrong, LS.bookmarks, LS.practice, LS.history].forEach(function (key) {
      try { window.localStorage.removeItem(key); } catch (e) { /* 삭제 실패 시 무시 */ }
    });
    state.examResult = null;
    state.notesSubject = 'all';
    renderNotesView();
    toast('학습 기록이 초기화되었습니다.');
  }

  function requestResetRecords() {
    openModal({
      title: '학습 기록 초기화',
      body: '이 기기에 저장된 아래 기록이 모두 삭제됩니다.<br>' +
        '· 오답노트<br>' +
        '· 북마크<br>' +
        '· 과목별 최근 정답률<br>' +
        '· 모의고사 응시 이력<br>' +
        '<span class="modal-note">시험 가이드의 응시 체크리스트는 그대로 유지됩니다. 삭제한 기록은 되돌릴 수 없습니다.</span>',
      cancelLabel: '취소',
      confirmLabel: '전체 초기화',
      danger: true,
      onConfirm: resetRecords
    });
  }

  function wrongCountFor(subjectId) {
    var store = wrongStore();
    var count = 0;
    Object.keys(store).forEach(function (qid) {
      var q = state.byId[qid];
      if (q && (subjectId === 'all' || q.subject === subjectId)) count += 1;
    });
    return count;
  }

  function bookmarkCountFor(subjectId) {
    var store = bookmarkStore();
    var count = 0;
    Object.keys(store).forEach(function (qid) {
      var q = state.byId[qid];
      if (q && (subjectId === 'all' || q.subject === subjectId)) count += 1;
    });
    return count;
  }

  /* ---------- 데이터 로드 ---------- */
  function loadQuestions(data) {
    state.questions = data.slice();
    state.byId = {};
    state.bySubject = {};
    SUBJECTS.forEach(function (s) { state.bySubject[s.id] = []; });
    state.questions.forEach(function (q) {
      state.byId[q.id] = q;
      if (state.bySubject[q.subject]) state.bySubject[q.subject].push(q);
    });
  }

  function filterSubjectQuestions(subjectId, difficulty) {
    var list = state.bySubject[subjectId] || [];
    if (difficulty && difficulty !== 'all') {
      list = list.filter(function (q) { return q.difficulty === difficulty; });
    }
    return list.slice();
  }

  /* ---------- 탭/뷰 ---------- */
  function switchView(view) {
    state.view = view;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      var active = tab.getAttribute('data-view') === view;
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.view'), function (sec) {
      sec.classList.toggle('is-active', sec.id === 'view-' + view);
    });
    if (view === 'practical') {
      // 실기·구술 탭을 열 때마다 비공개 서버에서 실시간 재조회
      refreshLiveContent();
    } else {
      // 다른 탭으로 넘어가면 메모리와 화면에 있던 원문을 즉시 비움
      clearLiveContent();
      if (els.viewPractical) els.viewPractical.innerHTML = '';
      livePin = '';
      liveStatus = 'idle';
      state.practical.adminOpen = false;
      adminPinMemory = '';
      adminEnabled = null;
      adminMsg = '';
      renderView(view);
    }
    window.scrollTo(0, 0);
  }

  function renderView(view) {
    if (view === 'exam') renderExamView();
    else if (view === 'practice') renderPracticeView();
    else if (view === 'practical') renderPracticalView();
    else if (view === 'notes') renderNotesView();
    else if (view === 'guide') renderGuideView();
  }

  /* =========================================================
     실전 모의고사
     ========================================================= */
  function renderExamView() {
    if (state.exam) renderExamSession();
    else if (state.examResult) renderExamResult();
    else renderExamSetup();
  }

  function renderExamSetup() {
    var selected = state.examSelection;
    var count = selected.size;
    var chips = '';
    chips += '<div class="small muted" style="font-weight:800; margin-top:2px">선택 7과목 · 2급 전문·생활</div>';
    chips += '<div class="chips" data-group="elective">';
    ELECTIVE_IDS.forEach(function (id) {
      chips += '<button type="button" class="chip" data-action="toggle-subject" data-subject="' + id + '" aria-pressed="' + (selected.has(id) ? 'true' : 'false') + '" data-testid="chip-' + id + '"><span class="dot"></span>' + esc(subjectName(id)) + '</button>';
    });
    chips += '</div>';
    chips += '<div class="small muted" style="font-weight:800; margin-top:12px">필수 3과목 · 장애인·유소년·노인 2급</div>';
    chips += '<div class="chips" data-group="required">';
    REQUIRED_IDS.forEach(function (id) {
      chips += '<button type="button" class="chip is-required" data-action="toggle-subject" data-subject="' + id + '" aria-pressed="' + (selected.has(id) ? 'true' : 'false') + '" data-testid="chip-' + id + '"><span class="dot"></span>' + esc(subjectName(id)) + '</button>';
    });
    chips += '</div>';

    els.viewExam.innerHTML =
      '<p class="page-lead">선택 5과목과 문항 수를 정해 시작하세요. 제출하면 과목별 점수, 과락 여부, 합격 여부가 자동으로 판정됩니다.</p>' +
      '<section class="card" data-testid="exam-setup">' +
        '<div class="section-title" style="margin-top:0">응시 유형 빠른 설정</div>' +
        '<div class="preset-row">' +
          '<button type="button" class="preset" data-action="preset" data-preset="general" data-testid="preset-general">2급 전문·생활 기본 5과목</button>' +
          '<button type="button" class="preset" data-action="preset" data-preset="adapted" data-testid="preset-adapted">장애인 2급 (특수체육론 + 선택 4)</button>' +
          '<button type="button" class="preset" data-action="preset" data-preset="youth" data-testid="preset-youth">유소년 2급 (유아체육론 + 선택 4)</button>' +
          '<button type="button" class="preset" data-action="preset" data-preset="senior" data-testid="preset-senior">노인 2급 (노인체육론 + 선택 4)</button>' +
        '</div>' +
        '<div class="notice">장애인·유소년·노인 2급은 <b>필수 1과목 + 선택 4과목</b> 구조입니다. 프리셋을 누르면 해당 필수 과목과 선택 4과목이 자동으로 체크되며, 과목은 자유롭게 바꿀 수 있습니다.</div>' +

        '<div class="section-title">과목 선택 <span class="count" data-testid="select-count">' + count + ' / ' + EXAM_SIZE + ' 선택</span></div>' +
        chips +

        '<div class="section-title">문항 수</div>' +
        '<div class="mode-cards">' +
          '<button type="button" class="mode-card" data-action="set-mode" data-mode="full" aria-pressed="' + (state.examMode === 'full' ? 'true' : 'false') + '" data-testid="mode-full"><strong>정식 100문항</strong><span>과목당 20문항 · 100분</span></button>' +
          '<button type="button" class="mode-card" data-action="set-mode" data-mode="short" aria-pressed="' + (state.examMode === 'short' ? 'true' : 'false') + '" data-testid="mode-short"><strong>단축 50문항</strong><span>과목당 10문항 · 50분</span></button>' +
        '</div>' +

        '<div class="notice amber" style="margin-top:12px">합격 기준: 전 과목 <b>평균 60점 이상</b> AND 모든 과목 <b>40점 이상</b>. 40점 미만 과목은 <b>과락</b>으로 불합격입니다.</div>' +
        '<button type="button" class="btn btn-primary btn-block" data-action="start-exam" data-testid="start-exam" style="margin-top:14px"' + (count === EXAM_SIZE ? '' : ' disabled') + '>' + (count === EXAM_SIZE ? '모의고사 시작' : '과목을 5개 선택하세요') + '</button>' +
      '</section>';
  }

  function applyPreset(name) {
    var list;
    if (name === 'general') list = DEFAULT_SUBJECTS.slice();
    else if (name === 'adapted') list = ['adapted'].concat(PRESET_ELECTIVES);
    else if (name === 'youth') list = ['youth'].concat(PRESET_ELECTIVES);
    else if (name === 'senior') list = ['senior'].concat(PRESET_ELECTIVES);
    else list = DEFAULT_SUBJECTS.slice();
    state.examSelection = new Set(list);
    renderExamSetup();
    toast('5과목이 선택되었습니다. 필요하면 과목을 바꿀 수 있습니다.');
  }

  function toggleExamSubject(id) {
    var selected = state.examSelection;
    if (selected.has(id)) {
      selected.delete(id);
    } else {
      if (selected.size >= EXAM_SIZE) {
        toast('과목은 최대 5개까지 선택할 수 있습니다. 다른 과목을 먼저 해제하세요.');
        return;
      }
      selected.add(id);
    }
    renderExamSetup();
  }

  function startExam() {
    if (state.examSelection.size !== EXAM_SIZE) {
      toast('과목을 5개 선택해야 시작할 수 있습니다.');
      return;
    }
    var perSubject = state.examMode === 'full' ? 20 : 10;
    var totalSeconds = state.examMode === 'full' ? 100 * 60 : 50 * 60;
    var subjects = SUBJECTS.map(function (s) { return s.id; }).filter(function (id) { return state.examSelection.has(id); });
    var items = [];
    subjects.forEach(function (sid) {
      var bank = state.bySubject[sid] || [];
      var picked;
      if (perSubject >= bank.length) {
        picked = bank.slice();
      } else {
        picked = shuffle(bank).slice(0, perSubject);
        // 원래 문제 번호 순으로 정렬해 과목 안에서 순서가 자연스럽게 보이도록 함
        var orderMap = {};
        bank.forEach(function (q, i) { orderMap[q.id] = i; });
        picked.sort(function (a, b) { return orderMap[a.id] - orderMap[b.id]; });
      }
      picked.forEach(function (q) { items.push(q.id); });
    });

    state.examResult = null;
    state.exam = {
      mode: state.examMode,
      subjects: subjects,
      items: items,
      answers: {},
      marks: {},
      index: 0,
      remaining: totalSeconds,
      totalSeconds: totalSeconds,
      startedAt: Date.now(),
      timerId: null
    };
    state.exam.timerId = window.setInterval(examTick, 1000);
    renderExamSession();
    window.scrollTo(0, 0);
  }

  function examTick() {
    var exam = state.exam;
    if (!exam) return;
    exam.remaining -= 1;
    if (exam.remaining <= 0) {
      exam.remaining = 0;
      updateExamTimerOnly();
      submitExam(true);
      return;
    }
    updateExamTimerOnly();
  }

  function updateExamTimerOnly() {
    var exam = state.exam;
    if (!exam) return;
    var timerEl = document.getElementById('exam-timer');
    if (!timerEl) return;
    timerEl.textContent = fmtClock(exam.remaining);
    timerEl.classList.toggle('warn', exam.remaining <= 300);
  }

  function renderExamSession() {
    var exam = state.exam;
    els.viewExam.innerHTML =
      '<div class="exam-bar">' +
        '<div class="timer" id="exam-timer" data-testid="exam-timer">' + fmtClock(exam.remaining) + '</div>' +
        '<div class="exam-progress-text" id="exam-progress-text" data-testid="exam-progress-text">0 / ' + exam.items.length + ' 응답</div>' +
        '<div class="spacer"></div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="submit-exam" data-testid="submit-exam">제출</button>' +
      '</div>' +
      '<div class="exam-progress-wrap"><div class="progress-track"><div class="progress-fill" id="exam-progress-fill" style="width:0%"></div></div></div>' +
      '<div class="exam-session-grid">' +
        '<div class="card" id="exam-qcard"></div>' +
        '<div class="card omr-card" id="exam-omr"></div>' +
      '</div>';
    updateExamUI();
  }

  function examAnsweredCount() {
    var exam = state.exam;
    if (!exam) return 0;
    return exam.items.filter(function (qid) { return exam.answers[qid] !== undefined; }).length;
  }

  function updateExamUI() {
    var exam = state.exam;
    if (!exam) return;
    var qid = exam.items[exam.index];
    var q = state.byId[qid];

    var timerEl = document.getElementById('exam-timer');
    if (timerEl) {
      timerEl.textContent = fmtClock(exam.remaining);
      timerEl.classList.toggle('warn', exam.remaining <= 300);
    }
    var answered = examAnsweredCount();
    var progEl = document.getElementById('exam-progress-text');
    if (progEl) progEl.textContent = answered + ' / ' + exam.items.length + ' 응답';
    var fillEl = document.getElementById('exam-progress-fill');
    if (fillEl) fillEl.style.width = (exam.items.length ? Math.round(answered / exam.items.length * 100) : 0) + '%';

    var qcard = document.getElementById('exam-qcard');
    if (qcard && q) {
      var selectedOpt = exam.answers[qid];
      var marked = !!exam.marks[qid];
      var optionsHtml = q.options.map(function (opt, i) {
        var cls = 'option' + (selectedOpt === i ? ' selected' : '');
        return '<button type="button" class="' + cls + '" data-action="exam-opt" data-opt="' + i + '" aria-pressed="' + (selectedOpt === i ? 'true' : 'false') + '" data-testid="option-' + i + '">' +
          '<span class="opt-idx">' + CIRCLED[i] + '</span><span>' + esc(opt) + '</span></button>';
      }).join('');
      qcard.innerHTML =
        '<div class="q-meta">' +
          '<span class="badge ' + (subjectGroup(q.subject) === 'required' ? 'badge-required' : 'badge-elective') + '">' + esc(subjectName(q.subject)) + '</span>' +
          diffBadge(q.difficulty) +
          '<span class="q-topic">' + esc(q.topic) + '</span>' +
        '</div>' +
        '<div class="q-head">' +
          '<span class="q-num">문제 ' + (exam.index + 1) + ' / ' + exam.items.length + '</span>' +
          '<button type="button" class="mark-btn" data-action="toggle-mark" aria-pressed="' + marked + '" data-testid="toggle-mark">' + (marked ? '★ 검토 표시됨' : '☆ 검토 표시') + '</button>' +
        '</div>' +
        '<h2 class="q-text" data-testid="exam-question">' + esc(q.question) + '</h2>' +
        '<div class="options" role="group" aria-label="보기">' + optionsHtml + '</div>' +
        '<div class="q-nav">' +
          '<button type="button" class="btn btn-ghost" data-action="exam-prev" data-testid="exam-prev"' + (exam.index === 0 ? ' disabled' : '') + '>이전</button>' +
          '<span class="pos">' + (exam.index + 1) + ' / ' + exam.items.length + '</span>' +
          '<button type="button" class="btn btn-primary" data-action="exam-next" data-testid="exam-next"' + (exam.index === exam.items.length - 1 ? ' disabled' : '') + '>다음</button>' +
        '</div>';
    }

    var omr = document.getElementById('exam-omr');
    if (omr) {
      var html = '<div class="omr-head"><h3>OMR 문제 이동</h3></div>' +
        '<div class="omr-legend"><span><i class="lg-done"></i>풀이</span><span><i class="lg-mark"></i>검토</span><span><i class="lg-cur"></i>현재</span></div>';
      var idx = 0;
      exam.subjects.forEach(function (sid) {
        var subItems = [];
        while (idx < exam.items.length && state.byId[exam.items[idx]].subject === sid) {
          subItems.push({ qid: exam.items[idx], num: idx + 1, idx: idx });
          idx += 1;
        }
        html += '<div class="omr-subject">' + esc(subjectName(sid)) + '</div><div class="omr-grid">';
        subItems.forEach(function (it) {
          var cls = 'omr-btn';
          if (exam.answers[it.qid] !== undefined) cls += ' answered';
          if (exam.marks[it.qid]) cls += ' marked';
          if (it.idx === exam.index) cls += ' current';
          html += '<button type="button" class="' + cls + '" data-action="goto" data-idx="' + it.idx + '" aria-label="' + it.num + '번 문제로 이동" data-testid="omr-' + it.num + '">' + it.num + '</button>';
        });
        html += '</div>';
      });
      omr.innerHTML = html;
    }
  }

  function answerExam(opt) {
    var exam = state.exam;
    if (!exam) return;
    var qid = exam.items[exam.index];
    exam.answers[qid] = opt;
    updateExamUI();
  }

  function gotoExam(idx) {
    var exam = state.exam;
    if (!exam) return;
    if (idx < 0 || idx >= exam.items.length) return;
    exam.index = idx;
    updateExamUI();
    var qcard = document.getElementById('exam-qcard');
    if (qcard && qcard.scrollIntoView) qcard.scrollIntoView({ block: 'start', behavior: 'auto' });
  }

  function toggleExamMark() {
    var exam = state.exam;
    if (!exam) return;
    var qid = exam.items[exam.index];
    if (exam.marks[qid]) delete exam.marks[qid];
    else exam.marks[qid] = true;
    updateExamUI();
  }

  function requestSubmitExam() {
    var exam = state.exam;
    if (!exam) return;
    var unanswered = exam.items.length - examAnsweredCount();
    var body;
    if (unanswered > 0) {
      body = '아직 풀지 않은 문제가 <b>' + unanswered + '문항</b> 있습니다.<br>그대로 제출하고 채점할까요?';
    } else {
      body = '모든 문제를 풀었습니다.<br>답안을 제출하고 채점할까요?';
    }
    openModal({
      title: '답안 제출 확인',
      body: body,
      cancelLabel: '계속 풀기',
      confirmLabel: unanswered > 0 ? '미풀이 포함 제출' : '제출하기',
      onConfirm: function () { submitExam(false); }
    });
  }

  function submitExam(auto) {
    var exam = state.exam;
    if (!exam) return;
    if (exam.timerId) window.clearInterval(exam.timerId);

    var scores = {};
    var totalCorrect = 0;
    var wrongList = [];
    exam.subjects.forEach(function (sid) {
      var items = exam.items.filter(function (qid) { return state.byId[qid].subject === sid; });
      var correct = 0;
      items.forEach(function (qid) {
        var q = state.byId[qid];
        var ans = exam.answers[qid];
        if (ans === q.answer) correct += 1;
        else wrongList.push({ qid: qid, selected: ans === undefined ? null : ans });
      });
      var score = items.length ? Math.round(correct / items.length * 100) : 0;
      scores[sid] = { correct: correct, total: items.length, score: score };
      totalCorrect += correct;
    });
    var subjectIds = exam.subjects;
    var sum = subjectIds.reduce(function (acc, sid) { return acc + scores[sid].score; }, 0);
    var avg = subjectIds.length ? Math.round(sum / subjectIds.length * 10) / 10 : 0;
    var failSubjects = subjectIds.filter(function (sid) { return scores[sid].score < 40; });
    var passed = avg >= 60 && failSubjects.length === 0;
    var usedSeconds = Math.max(0, exam.totalSeconds - exam.remaining);

    // 틀린 문제는 자동으로 오답노트에 저장
    wrongList.forEach(function (w) { addWrong(w.qid, w.selected); });

    var result = {
      mode: exam.mode,
      subjects: subjectIds,
      scores: scores,
      avg: avg,
      passed: passed,
      failSubjects: failSubjects,
      correct: totalCorrect,
      total: exam.items.length,
      usedSeconds: usedSeconds,
      date: Date.now(),
      wrong: wrongList
    };
    state.examResult = result;
    state.exam = null;

    addHistory({
      id: result.date,
      date: result.date,
      mode: result.mode,
      subjects: subjectIds.slice(),
      avg: avg,
      passed: passed,
      failSubjects: failSubjects.slice(),
      correct: totalCorrect,
      total: result.total
    });

    renderExamResult();
    window.scrollTo(0, 0);
    if (auto) toast('시험 시간이 종료되어 자동으로 제출되었습니다.');
    else toast('채점이 완료되었습니다. 틀린 문제는 오답노트에 저장되었습니다.');
  }

  function modeLabel(mode) {
    return mode === 'full' ? '정식 100문항 (과목당 20 · 100분)' : '단축 50문항 (과목당 10 · 50분)';
  }

  function buildResultText(result) {
    var lines = [];
    lines.push('[스포츠지도사 필기 온라인 모의고사 결과]');
    lines.push('응시일시: ' + fmtDate(result.date));
    lines.push('유형: ' + modeLabel(result.mode));
    lines.push('결과: ' + (result.passed ? '합격' : '불합격') + ' (평균 ' + result.avg + '점)');
    lines.push('맞힌 문항: ' + result.correct + ' / ' + result.total);
    lines.push('- 과목별 점수 -');
    result.subjects.forEach(function (sid) {
      var sc = result.scores[sid];
      lines.push(subjectName(sid) + ': ' + sc.score + '점 (' + sc.correct + '/' + sc.total + ')' + (sc.score < 40 ? ' [과락]' : ''));
    });
    lines.push('과락 과목: ' + (result.failSubjects.length ? result.failSubjects.map(subjectName).join(', ') : '없음'));
    lines.push('합격 기준: 전 과목 평균 60점 이상 AND 모든 과목 40점 이상');
    lines.push('사용 시간: ' + fmtUsed(result.usedSeconds));
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function scoreClass(score) {
    if (score < 40) return 'gap';
    if (score >= 60) return 'good';
    return 'mid';
  }

  function renderResultReviewHtml(result) {
    if (!result.wrong.length) return '';
    var html = '<div class="section-title" style="margin-top:4px">틀린 문제 바로 확인 <span class="count">' + result.wrong.length + '문항</span></div>';
    result.wrong.forEach(function (w, i) {
      var q = state.byId[w.qid];
      if (!q) return;
      html += buildReviewCard(q, w.selected, i + 1);
    });
    return html;
  }

  function buildReviewCard(q, selected, num) {
    var opts = q.options.map(function (opt, i) {
      var cls = 'option';
      var tag = '';
      if (i === q.answer) { cls += ' correct'; tag = '<span class="badge badge-pass" style="margin-left:auto">정답</span>'; }
      else if (selected === i) { cls += ' wrong'; tag = '<span class="badge badge-fail" style="margin-left:auto">내 답</span>'; }
      return '<div class="' + cls + '"><span class="opt-idx">' + CIRCLED[i] + '</span><span>' + esc(opt) + '</span>' + tag + '</div>';
    }).join('');
    return '<article class="note-item" data-testid="review-card">' +
      '<div class="meta-row">' +
        '<span class="badge ' + (subjectGroup(q.subject) === 'required' ? 'badge-required' : 'badge-elective') + '">' + esc(subjectName(q.subject)) + '</span>' +
        diffBadge(q.difficulty) +
        '<span class="q-topic">' + esc(q.topic) + '</span>' +
      '</div>' +
      '<p class="q-text">' + (num ? '<span class="q-num">' + num + '. </span>' : '') + esc(q.question) + '</p>' +
      '<div class="options">' + opts + '</div>' +
      '<div class="feedback" style="border-top:0; padding-top:8px">' +
        '<div class="explain"><span class="label">정답 해설</span>' + esc(q.explanation) + '</div>' +
        '<div class="tipbox"><span class="label">실전 팁</span>' + esc(q.tip) + '</div>' +
      '</div>' +
    '</article>';
  }

  function renderExamResult() {
    var r = state.examResult;
    if (!r) return;
    var verdict = r.passed ? '합격' : '불합격';
    var subNote = '';
    if (r.failSubjects.length) {
      subNote = '과락 과목: ' + r.failSubjects.map(subjectName).join(', ');
    } else if (!r.passed) {
      subNote = '평균 60점 미만';
    } else {
      subNote = '모든 과목 40점 이상 · 평균 60점 이상 충족';
    }
    var rows = r.subjects.map(function (sid) {
      var sc = r.scores[sid];
      var gap = sc.score < 40;
      return '<div class="score-row" data-testid="score-row-' + sid + '">' +
        '<span class="score-name">' + esc(subjectName(sid)) + '</span>' +
        '<span class="score-bar" aria-hidden="true"><span class="score-fill ' + scoreClass(sc.score) + '" style="width:' + sc.score + '%"></span></span>' +
        '<span class="score-val">' + sc.score + '점</span>' +
        (gap ? '<span class="badge badge-gap" data-testid="failgap-' + sid + '">과락</span>' : '<span class="badge badge-pass">통과</span>') +
      '</div>';
    }).join('');

    els.viewExam.innerHTML =
      '<div class="result-hero ' + (r.passed ? 'pass' : 'fail') + '" data-testid="result-hero">' +
        '<div class="verdict" data-testid="result-verdict">' + verdict + '</div>' +
        '<div class="result-avg">평균 <strong data-testid="result-avg">' + r.avg + '</strong>점</div>' +
        '<p>' + esc(subNote) + '</p>' +
        '<p>합격 기준: 전 과목 평균 60점 이상 AND 과목당 40점 이상 (40점 미만 과락)</p>' +
      '</div>' +
      '<div class="stat-grid">' +
        '<div class="stat"><b data-testid="result-correct">' + r.correct + ' / ' + r.total + '</b><span>맞힌 문항</span></div>' +
        '<div class="stat"><b>' + r.avg + '점</b><span>평균 점수</span></div>' +
        '<div class="stat"><b>' + fmtUsed(r.usedSeconds) + '</b><span>사용 시간</span></div>' +
      '</div>' +
      '<section class="card">' +
        '<h2 class="section-title" style="margin-top:0">과목별 점수 <span class="count">' + esc(modeLabel(r.mode)) + '</span></h2>' +
        rows +
      '</section>' +
      '<div class="result-actions">' +
        '<button type="button" class="btn btn-primary" data-action="copy-result" data-testid="copy-result">결과 복사</button>' +
        '<button type="button" class="btn btn-emerald" data-action="review-wrong" data-testid="review-wrong">오답 바로 확인</button>' +
        '<button type="button" class="btn btn-ghost" data-action="retry-wrong" data-testid="result-retry-wrong"' + (r.wrong.length ? '' : ' disabled') + '>틀린 문제 다시 풀기</button>' +
        '<button type="button" class="btn btn-ghost" data-action="new-exam" data-testid="new-exam">새 모의고사</button>' +
      '</div>' +
      '<div id="result-review" data-testid="result-review">' + renderResultReviewHtml(r) + '</div>';
  }

  /* =========================================================
     과목별 연습
     ========================================================= */
  function renderPracticeView() {
    if (state.practice) renderPracticeSession();
    else renderPracticeList();
  }

  function renderPracticeList() {
    var opts = state.practiceOptions;
    var pstore = practiceStore();
    function cards(ids) {
      return ids.map(function (sid) {
        var st = pstore[sid];
        var accHtml = st && st.attempted
          ? '<span class="acc">최근 정답률 ' + Math.round(st.correct / st.attempted * 100) + '%</span>'
          : '<span class="acc none">최근 정답률 —</span>';
        var wc = wrongCountFor(sid);
        return '<button type="button" class="subject-card" data-action="start-practice" data-subject="' + sid + '" data-testid="subject-card-' + sid + '">' +
          '<h4>' + esc(subjectName(sid)) + '</h4>' +
          '<span class="meta">' + ((state.bySubject[sid] || []).length) + '문항 · ' + accHtml + '</span>' +
          '<span class="wrong-cnt">저장된 오답 <b>' + wc + '</b>문항</span>' +
        '</button>';
      }).join('');
    }

    els.viewPractice.innerHTML =
      '<p class="page-lead">과목을 고르면 보기를 선택하는 즉시 정답·해설이 표시되고, 틀린 문제는 자동으로 오답노트에 쌓입니다.</p>' +
      '<section class="card">' +
        '<div class="setting-row">' +
          '<span class="setting-label">순서</span>' +
          '<div class="seg" role="group" aria-label="출제 순서">' +
            '<button type="button" data-action="practice-order" data-value="seq" aria-pressed="' + (opts.order === 'seq' ? 'true' : 'false') + '" data-testid="order-seq">순서대로</button>' +
            '<button type="button" data-action="practice-order" data-value="random" aria-pressed="' + (opts.order === 'random' ? 'true' : 'false') + '" data-testid="order-random">무작위 섞기</button>' +
          '</div>' +
          '<span class="setting-label" style="margin-left:4px">범위</span>' +
          '<div class="seg" role="group" aria-label="난이도 범위">' +
            '<button type="button" data-action="practice-diff" data-value="all" aria-pressed="' + (opts.difficulty === 'all' ? 'true' : 'false') + '" data-testid="diff-all">전체</button>' +
            '<button type="button" data-action="practice-diff" data-value="기본" aria-pressed="' + (opts.difficulty === '기본' ? 'true' : 'false') + '" data-testid="diff-basic">기본</button>' +
            '<button type="button" data-action="practice-diff" data-value="실전" aria-pressed="' + (opts.difficulty === '실전' ? 'true' : 'false') + '" data-testid="diff-real">실전</button>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<div class="section-title">선택 7과목 <span class="badge badge-elective">2급 전문·생활 선택</span></div>' +
      '<div class="subject-grid" data-testid="elective-grid">' + cards(ELECTIVE_IDS) + '</div>' +
      '<div class="section-title">필수 3과목 <span class="badge badge-required">장애인·유소년·노인 2급 필수</span></div>' +
      '<div class="subject-grid" data-testid="required-grid">' + cards(REQUIRED_IDS) + '</div>';
  }

  function startPractice(subjectId) {
    var list = filterSubjectQuestions(subjectId, state.practiceOptions.difficulty);
    if (!list.length) {
      toast('선택한 범위에 해당하는 문항이 없습니다. 범위를 바꿔 보세요.');
      return;
    }
    if (state.practiceOptions.order === 'random') list = shuffle(list);
    state.practice = {
      subject: subjectId,
      title: subjectName(subjectId),
      mode: 'normal',
      items: list.map(function (q) { return q.id; }),
      index: 0,
      answers: {},
      mastered: {},
      finished: false,
      order: state.practiceOptions.order,
      difficulty: state.practiceOptions.difficulty
    };
    renderPracticeSession();
    window.scrollTo(0, 0);
  }

  function startRetryPractice(qids) {
    if (!qids.length) {
      toast('다시 풀 문제가 없습니다.');
      return;
    }
    state.practice = {
      subject: null,
      title: '틀린 문제 다시 풀기',
      mode: 'retry',
      items: qids.slice(),
      index: 0,
      answers: {},
      mastered: {},
      finished: false
    };
    state.view = 'practice';
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      var active = tab.getAttribute('data-view') === 'practice';
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.view'), function (sec) {
      sec.classList.toggle('is-active', sec.id === 'view-practice');
    });
    renderPracticeSession();
    window.scrollTo(0, 0);
  }

  function renderPracticeSession() {
    var p = state.practice;
    if (!p) { renderPracticeList(); return; }
    if (p.finished) { renderPracticeSummary(); return; }
    var qid = p.items[p.index];
    var q = state.byId[qid];
    if (!q) { state.practice = null; renderPracticeList(); return; }
    var selected = p.answers[qid];
    var answered = selected !== undefined;
    var bookmarked = !!bookmarkStore()[qid];

    var optionsHtml = q.options.map(function (opt, i) {
      var cls = 'option';
      if (answered) {
        if (i === q.answer) cls += ' correct';
        else if (i === selected) cls += ' wrong';
      }
      return '<button type="button" class="' + cls + '" data-action="practice-opt" data-opt="' + i + '"' +
        (answered ? ' disabled' : '') + ' data-testid="option-' + i + '">' +
        '<span class="opt-idx">' + CIRCLED[i] + '</span><span>' + esc(opt) + '</span></button>';
    }).join('');

    var feedbackHtml = '';
    if (answered) {
      var ok = selected === q.answer;
      var actions = '';
      if (ok && p.mode === 'retry' && !p.mastered[qid]) {
        actions += '<button type="button" class="btn btn-emerald grow-2" data-action="master-wrong" data-qid="' + qid + '" data-testid="master-wrong">✓ 마스터 처리 — 오답노트에서 제거</button>';
      }
      if (ok && p.mode === 'retry' && p.mastered[qid]) {
        actions += '<div class="notice" style="flex:1 1 100%; margin-bottom:8px" data-testid="mastered-note">오답노트에서 제거되었습니다.</div>';
      }
      actions += '<button type="button" class="btn btn-ghost" data-action="toggle-bookmark" data-qid="' + qid + '" data-testid="bookmark-toggle" aria-pressed="' + bookmarked + '">' + (bookmarked ? '★ 북마크됨' : '☆ 헷갈림 북마크') + '</button>';
      actions += '<button type="button" class="btn btn-primary" data-action="practice-next" data-testid="practice-next">' + (p.index === p.items.length - 1 ? '결과 보기' : '다음 문제') + '</button>';

      feedbackHtml =
        '<div class="feedback" data-testid="feedback">' +
          '<p class="fb-title ' + (ok ? 'ok' : 'ng') + '" data-testid="feedback-title">' + (ok ? '정답입니다.' : '오답입니다. 정답은 ' + CIRCLED[q.answer] + '입니다.') + '</p>' +
          '<div class="explain"><span class="label">정답 해설</span>' + esc(q.explanation) + '</div>' +
          '<div class="tipbox"><span class="label">실전 팁</span>' + esc(q.tip) + '</div>' +
          '<div class="feedback-actions">' + actions + '</div>' +
        '</div>';
    }

    els.viewPractice.innerHTML =
      '<div class="exam-bar">' +
        '<span class="badge ' + (subjectGroup(q.subject) === 'required' ? 'badge-required' : 'badge-elective') + '">' + esc(p.mode === 'retry' ? '오답 재도전' : subjectName(q.subject)) + '</span>' +
        '<div class="exam-progress-text" data-testid="practice-pos">' + (p.index + 1) + ' / ' + p.items.length + '</div>' +
        '<div class="spacer"></div>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="practice-exit" data-testid="practice-exit">' + (p.mode === 'retry' ? '그만두기' : '과목 목록') + '</button>' +
      '</div>' +
      '<div class="exam-progress-wrap"><div class="progress-track"><div class="progress-fill" style="width:' + Math.round((p.index + (answered ? 1 : 0)) / p.items.length * 100) + '%"></div></div></div>' +
      '<section class="card">' +
        '<div class="q-meta">' +
          '<span class="badge ' + (subjectGroup(q.subject) === 'required' ? 'badge-required' : 'badge-elective') + '">' + esc(subjectName(q.subject)) + '</span>' +
          diffBadge(q.difficulty) +
          '<span class="q-topic">' + esc(q.topic) + '</span>' +
        '</div>' +
        '<div class="q-head"><span class="q-num">' + (p.mode === 'retry' ? '오답 재도전 ' : '연습 ') + (p.index + 1) + ' / ' + p.items.length + '</span></div>' +
        '<h2 class="q-text" data-testid="practice-question">' + esc(q.question) + '</h2>' +
        '<div class="options" role="group" aria-label="보기">' + optionsHtml + '</div>' +
        feedbackHtml +
      '</section>';
  }

  function choosePractice(opt) {
    var p = state.practice;
    if (!p || p.finished) return;
    var qid = p.items[p.index];
    if (p.answers[qid] !== undefined) return;
    var q = state.byId[qid];
    p.answers[qid] = opt;
    var ok = opt === q.answer;
    if (p.mode === 'normal' && q.subject) recordPractice(q.subject, ok);
    if (!ok) addWrong(qid, opt);
    renderPracticeSession();
  }

  function nextPractice() {
    var p = state.practice;
    if (!p) return;
    if (p.index >= p.items.length - 1) {
      p.finished = true;
      renderPracticeSummary();
      window.scrollTo(0, 0);
    } else {
      p.index += 1;
      renderPracticeSession();
      window.scrollTo(0, 0);
    }
  }

  function renderPracticeSummary() {
    var p = state.practice;
    if (!p) { renderPracticeList(); return; }
    var answered = 0;
    var correct = 0;
    p.items.forEach(function (qid) {
      var q = state.byId[qid];
      if (!q) return;
      if (p.answers[qid] !== undefined) {
        answered += 1;
        if (p.answers[qid] === q.answer) correct += 1;
      }
    });
    var rate = answered ? Math.round(correct / answered * 100) : 0;
    var masteredCount = Object.keys(p.mastered).length;
    els.viewPractice.innerHTML =
      '<div class="result-hero ' + (rate >= 60 ? 'pass' : 'fail') + '" data-testid="practice-summary">' +
        '<div class="verdict">' + (p.mode === 'retry' ? '오답 재도전 완료' : '연습 완료') + '</div>' +
        '<div class="result-avg"><strong data-testid="practice-rate">' + rate + '%</strong></div>' +
        '<p>' + esc(p.title) + ' · ' + correct + ' / ' + answered + '문항 정답</p>' +
        (p.mode === 'retry' ? '<p>오답노트에서 제거(마스터)된 문항: ' + masteredCount + '개</p>' : '') +
      '</div>' +
      '<div class="result-actions">' +
        (p.mode === 'retry'
          ? '<button type="button" class="btn btn-primary" data-action="practice-list" data-testid="practice-list">오답노트로 돌아가기</button>'
          : '<button type="button" class="btn btn-primary" data-action="practice-again" data-testid="practice-again">다시 풀기</button>' +
            '<button type="button" class="btn btn-ghost" data-action="practice-list" data-testid="practice-list">과목 목록</button>') +
      '</div>';
  }

  function exitPractice() {
    var p = state.practice;
    if (!p) return;
    var wasRetry = p.mode === 'retry';
    state.practice = null;
    if (wasRetry) switchView('notes');
    else renderPracticeList();
    window.scrollTo(0, 0);
  }

  /* =========================================================
     오답노트 · 기록
     ========================================================= */
  function notesFilteredIds(tab) {
    var store = tab === 'wrong' ? wrongStore() : bookmarkStore();
    var list = Object.keys(store).map(function (qid) { return store[qid]; })
      .filter(function (entry) { return !!state.byId[entry.qid]; })
      .filter(function (entry) {
        if (state.notesSubject === 'all') return true;
        return state.byId[entry.qid].subject === state.notesSubject;
      });
    list.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    return list;
  }

  function renderNotesView() {
    var tab = state.notesTab;
    var wrongAll = wrongCountFor('all');
    var bmAll = bookmarkCountFor('all');
    var entries = notesFilteredIds(tab);
    var filterSubjects = [];
    var storeAll = tab === 'wrong' ? wrongStore() : bookmarkStore();
    Object.keys(storeAll).forEach(function (qid) {
      var q = state.byId[qid];
      if (q && filterSubjects.indexOf(q.subject) === -1) filterSubjects.push(q.subject);
    });
    filterSubjects.sort(function (a, b) {
      return SUBJECTS.map(function (s) { return s.id; }).indexOf(a) - SUBJECTS.map(function (s) { return s.id; }).indexOf(b);
    });
    if (state.notesSubject !== 'all' && filterSubjects.indexOf(state.notesSubject) === -1) {
      state.notesSubject = 'all';
      entries = notesFilteredIds(tab);
    }

    var filterHtml = '<div class="chips" style="margin-top:10px">' +
      '<button type="button" class="chip" data-action="notes-filter" data-subject="all" aria-pressed="' + (state.notesSubject === 'all' ? 'true' : 'false') + '" data-testid="notes-filter-all">전체</button>';
    filterSubjects.forEach(function (sid) {
      filterHtml += '<button type="button" class="chip" data-action="notes-filter" data-subject="' + sid + '" aria-pressed="' + (state.notesSubject === sid ? 'true' : 'false') + '" data-testid="notes-filter-' + sid + '">' + esc(subjectName(sid)) + ' <b>' + (tab === 'wrong' ? wrongCountFor(sid) : bookmarkCountFor(sid)) + '</b></button>';
    });
    filterHtml += '</div>';

    var listHtml = '';
    if (!entries.length) {
      listHtml = '<div class="card"><div class="empty-state"><b>' + (tab === 'wrong' ? '저장된 오답이 없습니다.' : '북마크한 문항이 없습니다.') + '</b>' +
        (tab === 'wrong'
          ? '모의고사를 제출하거나 과목별 연습에서 틀린 문제가 자동으로 이곳에 쌓입니다.'
          : '연습 중 헷갈리는 문제의 ☆ 헷갈림 북마크를 누르면 이곳에서 다시 볼 수 있습니다.') +
        '</div></div>';
    } else {
      if (tab === 'wrong') {
        listHtml += '<button type="button" class="btn btn-primary btn-block" data-action="retry-wrong" data-testid="retry-wrong" style="margin-bottom:12px">틀린 문제만 다시 풀기 (' + entries.length + '문항)</button>';
      }
      listHtml += entries.map(function (entry) {
        var q = state.byId[entry.qid];
        var bookmarked = !!bookmarkStore()[entry.qid];
        var optionsHtml = q.options.map(function (opt, i) {
          var cls = 'option';
          var tag = '';
          if (i === q.answer) { cls += ' correct'; tag = '<span class="badge badge-pass" style="margin-left:auto">정답</span>'; }
          else if (tab === 'wrong' && entry.lastAnswer === i) { cls += ' wrong'; tag = '<span class="badge badge-fail" style="margin-left:auto">내 답</span>'; }
          return '<div class="' + cls + '"><span class="opt-idx">' + CIRCLED[i] + '</span><span>' + esc(opt) + '</span>' + tag + '</div>';
        }).join('');
        var keyLine = tab === 'wrong'
          ? '<p class="small muted" style="margin:0 0 8px">최근 오답 ' + (typeof entry.lastAnswer === 'number' ? CIRCLED[entry.lastAnswer] : '미응답') + ' · 틀린 횟수 ' + (entry.count || 1) + '회</p>'
          : '';
        var actions = tab === 'wrong'
          ? '<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-bookmark" data-qid="' + q.id + '">' + (bookmarked ? '★ 북마크됨' : '☆ 북마크') + '</button>' +
            '<button type="button" class="btn btn-danger btn-sm" data-action="remove-wrong" data-qid="' + q.id + '" data-testid="remove-wrong-' + q.id + '">마스터(제거)</button>'
          : '<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-bookmark" data-qid="' + q.id + '" data-testid="unbookmark-' + q.id + '">★ 북마크 해제</button>';
        return '<article class="note-item" data-testid="note-item-' + q.id + '">' +
          '<div class="meta-row">' +
            '<span class="badge ' + (subjectGroup(q.subject) === 'required' ? 'badge-required' : 'badge-elective') + '">' + esc(subjectName(q.subject)) + '</span>' +
            diffBadge(q.difficulty) +
            '<span class="q-topic">' + esc(q.topic) + '</span>' +
          '</div>' +
          '<p class="q-text">' + esc(q.question) + '</p>' +
          keyLine +
          '<div class="options">' + optionsHtml + '</div>' +
          '<div class="feedback" style="border-top:0; padding-top:8px">' +
            '<div class="explain"><span class="label">정답 해설</span>' + esc(q.explanation) + '</div>' +
            '<div class="tipbox"><span class="label">실전 팁</span>' + esc(q.tip) + '</div>' +
          '</div>' +
          '<div class="note-actions">' + actions + '</div>' +
        '</article>';
      }).join('');
    }

    var history = historyStore();
    var historyHtml = '';
    if (!history.length) {
      historyHtml = '<div class="empty-state"><b>아직 응시 이력이 없습니다.</b>실전 모의고사를 제출하면 날짜·선택과목·평균·합격 여부가 기록됩니다.</div>';
    } else {
      historyHtml = history.map(function (h) {
        var subNames = (h.subjects || []).map(subjectName).join(', ');
        var failNote = (h.failSubjects && h.failSubjects.length) ? ' · 과락: ' + h.failSubjects.map(subjectName).join(', ') : '';
        return '<div class="history-item" data-testid="history-item">' +
          '<div class="h-left">' +
            '<b>' + fmtDate(h.date) + ' · ' + (h.mode === 'full' ? '정식 100문항' : '단축 50문항') + '</b>' +
            '<div class="h-meta">' + esc(subNames) + failNote + '</div>' +
          '</div>' +
          '<div class="h-right">' +
            '<span class="h-avg">' + h.avg + '점</span>' +
            '<span class="badge ' + (h.passed ? 'badge-pass' : 'badge-fail') + '">' + (h.passed ? '합격' : '불합격') + '</span>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    els.viewNotes.innerHTML =
      '<p class="page-lead">틀린 문제와 헷갈림 북마크를 모아 다시 풀고, 최근 모의고사 응시 이력을 확인합니다. 모든 기록은 이 기기의 브라우저에만 저장됩니다.</p>' +
      '<div class="subtabs" role="group" aria-label="오답노트 구분">' +
        '<button type="button" data-action="notes-tab" data-tab="wrong" aria-pressed="' + (tab === 'wrong' ? 'true' : 'false') + '" data-testid="notes-tab-wrong">오답 문항 (' + wrongAll + ')</button>' +
        '<button type="button" data-action="notes-tab" data-tab="bookmark" aria-pressed="' + (tab === 'bookmark' ? 'true' : 'false') + '" data-testid="notes-tab-bookmark">북마크 문항 (' + bmAll + ')</button>' +
      '</div>' +
      (filterSubjects.length ? filterHtml : '') +
      '<div style="margin-top:12px" data-testid="notes-list">' + listHtml + '</div>' +
      '<section class="card" style="margin-top:18px">' +
        '<h2 class="section-title" style="margin-top:0">최근 모의고사 응시 이력 <span class="count">' + history.length + '건</span></h2>' +
        '<div data-testid="history-list">' + historyHtml + '</div>' +
      '</section>' +
      '<section class="card reset-card" style="margin-top:18px" data-testid="reset-section">' +
        '<h2 class="section-title" style="margin-top:0">학습 기록 초기화</h2>' +
        '<p class="small muted" style="margin:0 0 12px; line-height:1.55; word-break:keep-all">오답노트, 북마크, 과목별 최근 정답률, 모의고사 응시 이력이 이 기기에서 삭제됩니다. 시험 가이드 체크리스트는 그대로 유지됩니다.</p>' +
        '<button type="button" class="btn btn-danger btn-block" data-action="reset-records" data-testid="reset-records">기록 초기화</button>' +
      '</section>';
  }

  /* =========================================================
     시험 가이드
     ========================================================= */
  function renderGuideView() {
    var checked = checklistStore();
    var doneCount = CHECKLIST.filter(function (c) { return !!checked[c.id]; }).length;

    var checklistHtml = CHECKLIST.map(function (c) {
      var isChecked = !!checked[c.id];
      return '<label class="check-item' + (isChecked ? ' is-checked' : '') + '">' +
        '<input type="checkbox" data-action="guide-check" data-id="' + c.id + '"' + (isChecked ? ' checked' : '') + ' data-testid="check-' + c.id + '">' +
        '<span>' + esc(c.label) + '<small>' + esc(c.hint) + '</small></span>' +
      '</label>';
    }).join('');

    els.viewGuide.innerHTML =
      '<p class="page-lead">필기 합격 기준, 실기·구술 시험 구조와 진행 순서, 응시 전 체크리스트를 한 화면에 정리했습니다.</p>' +

      '<section class="card guide-card" data-testid="guide-written">' +
        '<h3><span class="g-num">1</span>필기시험 합격 기준</h3>' +
        '<table class="mini-table">' +
          '<tbody>' +
            '<tr><th>응시 과목</th><td>선택 5과목 (2급 전문·생활: 선택 7과목 중 5과목 / 장애인·유소년·노인 2급: 필수 1과목 + 선택 4과목)</td></tr>' +
            '<tr><th>문항 수·시간</th><td>과목당 20문항, 총 100문항(4지선다) · 100분</td></tr>' +
            '<tr><th>과락</th><td>과목별 100점 환산 <b>40점 미만</b></td></tr>' +
            '<tr><th>합격</th><td>전 과목 <b>평균 60점 이상</b> AND 모든 과목 <b>40점 이상</b></td></tr>' +
          '</tbody>' +
        '</table>' +
        '<ul class="guide-list">' +
          '<li>40점 미만인 과목이 하나라도 있으면 평균이 60점 이상이어도 <b>과락으로 불합격</b>입니다.</li>' +
          '<li>이 앱의 정식 모의고사(100문항·100분)와 단축 모의고사(50문항·50분)에 같은 합격 기준을 적용해 판정합니다.</li>' +
          '<li>실제 시험의 문항 수·배점·일정은 해당 연도 공고를 확인하세요.</li>' +
        '</ul>' +
      '</section>' +

      '<section class="card guide-card" data-testid="guide-practical">' +
        '<h3><span class="g-num">2</span>실기·구술 시험 구조 &amp; 합격 기준</h3>' +
        '<table class="mini-table">' +
          '<tbody>' +
            '<tr><th>실기</th><td>종목별로 정해진 과제(동작)를 정확한 방법과 호흡으로 수행. 동작 수·배점·과제는 종목마다 다릅니다.</td></tr>' +
            '<tr><th>구술</th><td>규정 <b>2문항 40점</b> · 지도방법 <b>2문항 40점</b> · 태도 <b>20점</b> = 100점</td></tr>' +
            '<tr><th>합격 기준</th><td>실기·구술 각각 <b>만점의 70% 이상</b></td></tr>' +
          '</tbody>' +
        '</table>' +
        '<ul class="guide-list">' +
          '<li><b>규정(40점)</b>: 경기 운영과 경기 규칙 등 규정 전반</li>' +
          '<li><b>지도방법(40점)</b>: 응급처치, 영양 섭취, 대상별 지도 방법 등</li>' +
          '<li><b>태도(20점)</b>: 질문 이해도, 목소리·표현력, 자세·신념, 복장·용모 등</li>' +
          '<li>구술은 응시자가 영역별 문제지를 직접 추첨해 시험위원과 질의응답으로 평가받습니다.</li>' +
        '</ul>' +
        '<div class="notice amber" style="margin-top:10px">종목별 실기 과제·배점·합격 기준은 시험 공고에 따라 달라질 수 있으므로, 응시 전 <b>해당 종목의 최신 공고</b>를 반드시 확인하세요.</div>' +
      '</section>' +

      '<section class="card guide-card" data-testid="guide-flow">' +
        '<h3><span class="g-num">3</span>실기·구술 6단계 진행 흐름</h3>' +
        '<ol class="step-list">' +
          '<li class="step"><span class="num">1</span><div><b>시험장 도착·신분증/수험표 확인</b><p>시험장 위치와 도착 시간을 확인하고, 운영요원의 확인을 받은 뒤 대기합니다.</p></div></li>' +
          '<li class="step"><span class="num">2</span><div><b>호명·입장 및 인사</b><p>호명되면 입장하며 먼저 인사하고, 수험번호와 이름을 말한 뒤 수험표를 제출합니다.</p></div></li>' +
          '<li class="step"><span class="num">3</span><div><b>문제지 추첨</b><p>영역별 문제지를 본인이 추첨합니다. 시험장에 따라 번호를 말하고 직접 읽거나, 감독관이 읽어 주고 답하는 방식이 있습니다.</p></div></li>' +
          '<li class="step"><span class="num">4</span><div><b>실기 수행</b><p>동작의 정확성과 호흡을 시험위원이 볼 수 있게 보여 주는 것이 포인트입니다. 근육을 수축할 때는 1~3초간 멈춰 자세를 확인시킵니다.</p></div></li>' +
          '<li class="step"><span class="num">5</span><div><b>구술 질의응답</b><p>아는 범위에서 크고 당당한 목소리로 답합니다. 답하지 못하고 시간이 흐르면 다음 문제로 넘어가거나 면접이 끝날 수 있습니다.</p></div></li>' +
          '<li class="step"><span class="num">6</span><div><b>마무리 인사</b><p>모든 과정을 마치면 단정하게 인사하고 퇴장합니다.</p></div></li>' +
        '</ol>' +
      '</section>' +

      '<section class="card guide-card" data-testid="guide-checklist">' +
        '<h3><span class="g-num">4</span>응시 체크리스트</h3>' +
        '<div class="check-head">' +
          '<span class="check-progress" data-testid="check-progress">' + doneCount + ' / ' + CHECKLIST.length + ' 완료</span>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="checklist-reset" data-testid="checklist-reset">체크 초기화</button>' +
        '</div>' +
        '<div class="check-list">' + checklistHtml + '</div>' +
      '</section>' +

      '<section class="card guide-card" data-testid="guide-official">' +
        '<h3><span class="g-num">5</span>공식 기출·최종정답 확인</h3>' +
        '<div class="link-box">' +
          '국민체육진흥공단(KSPO) 스포츠지도사 시험 사이트에서 공식 기출문제와 최종정답을 확인할 수 있습니다.' +
          '<a class="url" href="https://sqms.kspo.or.kr/exam/wrQnaList.kspo" target="_blank" rel="noopener noreferrer" data-testid="kspo-link">https://sqms.kspo.or.kr/exam/wrQnaList.kspo</a>' +
          '<div style="margin-top:8px"><a href="https://sqms.kspo.or.kr/exam/wrQnaList.kspo" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">KSPO 시험 사이트 열기</a></div>' +
        '</div>' +
        '<div class="notice amber" style="margin-top:10px"><b>정답 가안이 아닌 최종정답 기준으로 확인하는 것을 권장합니다.</b> 가안과 최종정답이 달라지는 문항이 있을 수 있으므로, 복습은 최종정답 공고를 기준으로 하세요.</div>' +
        '<div class="notice" style="margin-top:8px">이 앱의 400문항(10과목 × 40문항)은 학습용으로 새로 출제한 자체 문제은행이며 공식 기출문제가 아닙니다.</div>' +
      '</section>';
  }

  function onChecklistChange(input) {
    var id = input.getAttribute('data-id');
    var store = checklistStore();
    if (input.checked) store[id] = Date.now();
    else delete store[id];
    setJSON(LS.checklist, store);
    var label = input.closest('.check-item');
    if (label) label.classList.toggle('is-checked', input.checked);
    var done = CHECKLIST.filter(function (c) { return !!store[c.id]; }).length;
    var prog = els.viewGuide.querySelector('[data-testid="check-progress"]');
    if (prog) prog.textContent = done + ' / ' + CHECKLIST.length + ' 완료';
  }

  /* =========================================================
     실기·구술 (보디빌딩 2급 · 종목 선택 확장 구조)
     ========================================================= */
  var CIRCLED5 = ['①', '②', '③', '④', '⑤', '⑥'];

  function practicalCheckStore() {
    var v = getJSON(LS.practicalChecks, {});
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  }

  function oralMarkStore() {
    var v = getJSON(LS.oralMarks, {});
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  }

  function isPracChecked(store, itemId, idx) {
    var arr = store[itemId];
    return !!(arr && arr[idx]);
  }

  function pracItemDone(store, item) {
    var n = 0;
    for (var i = 0; i < item.checkpoints.length; i++) {
      if (isPracChecked(store, item.id, i)) n += 1;
    }
    return n;
  }

  /* ---------- 비공개 서버 연결 · 메모리 상태 ---------- */
  function getApiUrl() {
    var cfg = window.SPORTS_EXAM_CONFIG || {};
    return String(cfg.apiUrl || '').trim();
  }

  function getSheetUrl() {
    var cfg = window.SPORTS_EXAM_CONFIG || {};
    return String(cfg.sheetUrl || '').trim();
  }

  // 메모리에 있는 실기·구술 원문을 즉시 비운다 (저장소에는 아무것도 남기지 않음)
  function clearLiveContent() {
    livePractical = [];
    liveOral = [];
  }

  // 실기·구술 탭을 열 때마다 비공개 서버(Apps Script)에서 실시간 재조회 — 캐시 금지
  function refreshLiveContent(opts) {
    opts = opts || {};
    var api = getApiUrl();
    var seq = ++liveFetchSeq;
    clearLiveContent();
    liveError = '';
    liveNotice = '';
    if (!opts.keepPinError) livePinError = false;
    if (!api) {
      liveStatus = 'unconfigured';
      if (state.view === 'practical') renderPracticalView();
      return;
    }
    liveStatus = 'loading';
    if (state.view === 'practical') renderPracticalView();
    var url = api + (api.indexOf('?') >= 0 ? '&' : '?') + 'action=content';
    if (livePin) url += '&pin=' + encodeURIComponent(livePin);
    fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow', credentials: 'omit' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        if (seq !== liveFetchSeq) return;
        if (!data || data.ok !== true) throw new Error((data && (data.message || data.error)) || '응답 형식 오류');
        liveNotice = String(data.notice || '');
        if (!data.enabled) {
          clearLiveContent();
          liveStatus = 'off';
          livePin = '';
          livePinError = false;
        } else if (data.pinRequired) {
          clearLiveContent();
          liveStatus = 'pin';
          if (opts.keepPinError) { livePinError = true; livePin = ''; }
        } else {
          livePractical = Array.isArray(data.practical) ? data.practical : [];
          liveOral = Array.isArray(data.oral) ? data.oral : [];
          liveStatus = 'ready';
          livePinError = false;
        }
        if (state.view === 'practical') renderPracticalView();
      })
      .catch(function (err) {
        if (seq !== liveFetchSeq) return;
        clearLiveContent();
        liveStatus = 'error';
        liveError = String(err && err.message ? err.message : err);
        if (state.view === 'practical') renderPracticalView();
      });
  }

  /* ---------- 서버 행 → 화면 모델 (메모리 전용) ---------- */
  var SPORT_META = {
    '보디빌딩': { id: 'bodybuilding', name: '보디빌딩', level: '2급' },
    'bodybuilding': { id: 'bodybuilding', name: '보디빌딩', level: '2급' }
  };
  var PRAC_GROUP_META = {
    '상체': { id: 'upper', name: '상체' }, 'upper': { id: 'upper', name: '상체' },
    '하체·복부': { id: 'lower', name: '하체·복부' }, 'lower': { id: 'lower', name: '하체·복부' },
    '규정포즈': { id: 'pose', name: '규정포즈' }, 'pose': { id: 'pose', name: '규정포즈' }
  };
  var ORAL_CAT_META = {
    '규정': { id: 'rules', name: '규정', score: '규정 40점' }, 'rules': { id: 'rules', name: '규정', score: '규정 40점' },
    '지도·실기': { id: 'coaching', name: '지도·실기', score: '지도방법 40점' }, 'coaching': { id: 'coaching', name: '지도·실기', score: '지도방법 40점' },
    '응급처치': { id: 'firstaid', name: '응급처치', score: '지도방법 40점' }, 'firstaid': { id: 'firstaid', name: '응급처치', score: '지도방법 40점' },
    '운동·트레이닝': { id: 'training', name: '운동·트레이닝', score: '지도방법 40점' }, '운동': { id: 'training', name: '운동·트레이닝', score: '지도방법 40점' }, 'training': { id: 'training', name: '운동·트레이닝', score: '지도방법 40점' },
    '생활체육': { id: 'pedagogy', name: '생활체육', score: '지도방법 40점' }, 'pedagogy': { id: 'pedagogy', name: '생활체육', score: '지도방법 40점' }
  };
  var ORAL_CAT_ORDER = ['rules', 'coaching', 'firstaid', 'training', 'pedagogy'];

  function hashStr(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function slugId(text, prefix) {
    var s = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s || (prefix + '-' + hashStr(String(text || '')));
  }

  function splitTitle(title) {
    var m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(String(title || ''));
    if (m && m[1].trim() && m[2].trim()) return { name: m[1].trim(), en: m[2].trim() };
    return { name: String(title || '').trim(), en: '' };
  }

  function setSortKey(id) {
    var m = /(\d+)\s*$/.exec(String(id));
    return m ? parseInt(m[1], 10) : 9999;
  }

  // livePractical / liveOral(메모리)을 기존 화면 모델로 변환한다. 결과도 저장하지 않는다.
  function liveEvents() {
    var events = [];
    var bySport = {};
    function ensureEvent(sport) {
      var key = String(sport || '').trim() || '기타';
      if (bySport[key]) return bySport[key];
      var meta = SPORT_META[key] || { id: slugId(key, 'sport'), name: key, level: '' };
      var ev = {
        id: meta.id, name: meta.name, level: meta.level || '', status: 'ready', summary: '',
        practical: { groups: [], items: [], sets: [] },
        oral: { categories: [], items: [] },
        _setMap: {}
      };
      bySport[key] = ev;
      events.push(ev);
      return ev;
    }
    livePractical.forEach(function (row) {
      if (!row || !row.id) return;
      var ev = ensureEvent(row.sport);
      var gmeta = PRAC_GROUP_META[row.category] || { id: slugId(row.category, 'group'), name: String(row.category || '기타').trim() || '기타' };
      var hasGroup = ev.practical.groups.some(function (g) { return g.id === gmeta.id; });
      if (!hasGroup) ev.practical.groups.push({ id: gmeta.id, name: gmeta.name });
      var t = splitTitle(row.title);
      var checkpoints = Array.isArray(row.cuePoints) ? row.cuePoints.slice() : [];
      ev.practical.items.push({
        id: String(row.id),
        code: String(row.qno || '').trim() || String(row.id),
        name: t.name,
        en: t.en,
        group: gmeta.id,
        checkpoints: checkpoints,
        correction: null
      });
      var setIds = String(row.set || '').split(/[,\s|]+/).map(function (x) { return x.trim(); }).filter(Boolean);
      setIds.forEach(function (sid) {
        if (!ev._setMap[sid]) ev._setMap[sid] = [];
        ev._setMap[sid].push(String(row.id));
      });
    });
    events.forEach(function (ev) {
      Object.keys(ev._setMap).sort(function (a, b) {
        return setSortKey(a) - setSortKey(b) || (a < b ? -1 : a > b ? 1 : 0);
      }).forEach(function (sid) {
        var gender = /^M/i.test(sid) ? '남자' : (/^F/i.test(sid) ? '여자' : '');
        ev.practical.sets.push({ id: sid, label: sid + (gender ? ' (' + gender + ')' : ''), gender: gender, items: ev._setMap[sid].slice() });
      });
      delete ev._setMap;
    });
    liveOral.forEach(function (row) {
      if (!row || !row.id) return;
      var ev = ensureEvent(row.sport);
      var cmeta = ORAL_CAT_META[row.category] || { id: slugId(row.category, 'cat'), name: String(row.category || '기타').trim() || '기타', score: '' };
      var hasCat = ev.oral.categories.some(function (c) { return c.id === cmeta.id; });
      if (!hasCat) ev.oral.categories.push({ id: cmeta.id, name: cmeta.name, score: cmeta.score });
      ev.oral.items.push({
        id: String(row.id),
        no: ev.oral.items.length + 1,
        category: cmeta.id,
        question: String(row.question || ''),
        answer: String(row.answer || ''),
        keywords: Array.isArray(row.keywords) ? row.keywords.slice() : []
      });
    });
    events.forEach(function (ev) {
      ev.oral.categories.sort(function (a, b) {
        var ia = ORAL_CAT_ORDER.indexOf(a.id); var ib = ORAL_CAT_ORDER.indexOf(b.id);
        if (ia < 0) ia = 99;
        if (ib < 0) ib = 99;
        return ia - ib;
      });
    });
    return events;
  }

  function practicalEvent(eventId, events) {
    var list = events || liveEvents();
    if (!list.length) return null;
    var id = eventId || state.practical.eventId;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0];
  }

  function practicalGroupName(ev, groupId) {
    var groups = (ev.practical && ev.practical.groups) || [];
    for (var i = 0; i < groups.length; i++) {
      if (groups[i].id === groupId) return groups[i].name;
    }
    return groupId;
  }

  function practicalById(ev, id) {
    var items = (ev && ev.practical && ev.practical.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) return items[i];
    }
    return null;
  }

  function oralCategory(ev, catId) {
    var cats = (ev && ev.oral && ev.oral.categories) || [];
    for (var i = 0; i < cats.length; i++) {
      if (cats[i].id === catId) return cats[i];
    }
    return { id: catId, name: catId, score: '' };
  }

  function oralById(ev, id) {
    var items = (ev && ev.oral && ev.oral.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) return items[i];
    }
    return null;
  }

  function oralAnswerHtml(text) {
    return esc(text).replace(/\n/g, '<br>');
  }

  function oralMarkBadge(mark) {
    if (mark === 'confident') return '<span class="omark omark-conf">자신 있음</span>';
    if (mark === 'review') return '<span class="omark omark-review">다시 보기</span>';
    return '';
  }

  function renderKeywords(o, testid) {
    return '<div class="kw-row" data-testid="' + esc(testid) + '">' +
      '<span class="kw-label">핵심 키워드</span>' +
      o.keywords.map(function (k) { return '<span class="kw-chip">' + esc(k) + '</span>'; }).join('') +
    '</div>';
  }

  /* ---------- 관리자 ON/OFF (앱스 스크립트 POST) ---------- */
  function adminFixedEnabled() {
    if (adminEnabled !== null) return adminEnabled;
    return liveStatus === 'ready' || liveStatus === 'pin';
  }

  function adminPost(payload) {
    var api = getApiUrl();
    return fetch(api, {
      method: 'POST',
      // Apps Script는 OPTIONS(preflight)를 지원하지 않으므로 JSON을 text/plain 본문으로 보낸다
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      cache: 'no-store',
      redirect: 'follow',
      credentials: 'omit'
    }).then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); });
  }

  function loadAdminStatus() {
    var api = getApiUrl();
    if (!api) { renderPracticalView(); return; }
    adminBusy = true;
    adminMsg = '서버 상태를 확인하는 중…';
    renderPracticalView();
    var url = api + (api.indexOf('?') >= 0 ? '&' : '?') + 'action=status&_=' + Date.now();
    fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow', credentials: 'omit' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        adminBusy = false;
        if (data && data.ok) {
          adminEnabled = !!data.enabled;
          adminMsg = '서버 상태: ' + (adminEnabled ? '전체 공개 ON' : '전체 공개 OFF') + ' · 서버 v' + (data.version || '-');
        } else {
          adminMsg = '상태를 확인하지 못했습니다.';
        }
        if (state.view === 'practical') renderPracticalView();
      })
      .catch(function () {
        adminBusy = false;
        adminMsg = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
        if (state.view === 'practical') renderPracticalView();
      });
  }

  function adminToggleEnabled() {
    var api = getApiUrl();
    if (!api) return;
    if (!adminPinMemory) { adminMsg = '관리자 PIN을 입력해 주세요.'; renderPracticalView(); return; }
    if (adminBusy) return;
    var desired = !adminFixedEnabled();
    adminBusy = true;
    adminMsg = desired ? '전체 공개 ON으로 바꾸는 중…' : '전체 공개 OFF로 바꾸는 중…';
    renderPracticalView();
    adminPost({ action: 'setEnabled', adminPin: adminPinMemory, enabled: desired })
      .then(function (data) {
        adminBusy = false;
        if (data && data.ok) {
          adminEnabled = !!data.enabled;
          adminMsg = adminEnabled ? '전체 공개를 ON으로 바꿨습니다.' : '전체 공개를 OFF로 바꿨습니다. 학생 기기에는 다음 조회부터 바로 숨겨집니다.';
          refreshLiveContent();
        } else if (data && data.error === 'unauthorized') {
          adminPinMemory = '';
          adminMsg = '관리자 PIN이 올바르지 않습니다.';
          if (state.view === 'practical') renderPracticalView();
        } else if (data && data.error === 'admin_not_configured') {
          adminMsg = '서버에 ADMIN_PIN이 아직 등록되지 않았습니다. Apps Script 프로젝트 속성을 확인해 주세요.';
          if (state.view === 'practical') renderPracticalView();
        } else {
          adminMsg = '변경하지 못했습니다: ' + ((data && (data.message || data.error)) || '알 수 없는 오류');
          if (state.view === 'practical') renderPracticalView();
        }
      })
      .catch(function () {
        adminBusy = false;
        adminMsg = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
        if (state.view === 'practical') renderPracticalView();
      });
  }

  function renderAdminSection() {
    var api = getApiUrl();
    var sheetUrl = getSheetUrl();
    var open = !!state.practical.adminOpen;
    var html = '<section class="admin-zone" data-testid="admin-zone">' +
      '<button type="button" class="btn btn-ghost btn-sm admin-toggle" data-action="admin-toggle" data-testid="admin-toggle" aria-expanded="' + (open ? 'true' : 'false') + '">🔐 관리자</button>';
    if (open) {
      html += '<div class="card admin-panel" data-testid="admin-panel">' +
        '<h3 class="prac-h3">관리자 설정</h3>';
      if (!api) {
        html += '<p class="small muted admin-waiting" data-testid="admin-waiting" style="margin:8px 0 0; line-height:1.55">관리자 서버 연결 대기 중 — Apps Script 배포 후 <b>config.js</b>의 <b>apiUrl</b>에 웹 앱 주소를 넣으면 여기서 전체 공개 ON/OFF를 바꿀 수 있습니다.</p>';
      } else {
        var onOff = adminFixedEnabled();
        html += '<p class="small admin-state" data-testid="admin-status" style="margin:8px 0 10px">현재 상태: <b>' + esc(onOff ? '전체 공개 ON' : '전체 공개 OFF') + '</b>' + (adminEnabled === null ? ' <span class="muted">(서버 확인 필요)</span>' : '') + '</p>' +
          '<label class="admin-label" for="admin-pin-input">관리자 PIN</label>' +
          '<input type="password" id="admin-pin-input" class="admin-input" data-testid="admin-pin-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="관리자 PIN" value="' + esc(adminPinMemory) + '">' +
          '<div class="admin-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="admin-toggle-enabled" data-testid="admin-toggle-enabled"' + (adminBusy ? ' disabled' : '') + '>' + (onOff ? '전체 공개 OFF' : '전체 공개 ON') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="admin-status-refresh" data-testid="admin-status-refresh"' + (adminBusy ? ' disabled' : '') + '>새로고침</button>' +
          '</div>' +
          '<div class="small admin-msg" data-testid="admin-msg" aria-live="polite" style="margin-top:8px; min-height:18px">' + esc(adminMsg) + '</div>';
      }
      if (sheetUrl) {
        html += '<div class="admin-sheet"><div class="small muted">Google Sheets · 비공개 관리 시트</div>' +
          '<a class="url" href="' + esc(sheetUrl) + '" target="_blank" rel="noopener noreferrer" data-testid="admin-sheet-link">' + esc(sheetUrl) + '</a></div>';
      }
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function renderPracticalView() {
    var host = els.viewPractical;
    if (!host) return;

    if (liveStatus === 'loading' || liveStatus === 'idle') {
      host.innerHTML = '<section class="card" data-testid="practical-loading"><div class="empty-state"><b>실기·구술 자료를 불러오는 중입니다.</b>비공개 서버에서 최신 공개 상태를 확인하고 있습니다.</div></section>' + renderAdminSection();
      return;
    }

    if (liveStatus === 'unconfigured') {
      host.innerHTML = '<section class="card" data-testid="practical-waiting"><div class="empty-state"><b>관리자 서버 연결 대기 중</b>실기·구술 자료는 비공개 서버에서 실시간으로 불러옵니다.<br>관리자가 서버를 연결하면 이 화면에서 바로 열람할 수 있습니다.</div></section>' + renderAdminSection();
      return;
    }

    if (liveStatus === 'error') {
      host.innerHTML = '<section class="card" data-testid="practical-error"><div class="empty-state"><b>실기·구술 자료를 불러오지 못했습니다.</b>인터넷 연결을 확인한 뒤 다시 시도해 주세요.' +
        '<br><span class="small muted">' + esc(liveError) + '</span>' +
        '<div style="margin-top:10px"><button type="button" class="btn btn-primary btn-sm" data-action="retry-live" data-testid="retry-live">다시 시도</button></div></div></section>' + renderAdminSection();
      return;
    }

    if (liveStatus === 'pin') {
      host.innerHTML = '<section class="card pin-card" data-testid="practical-pin">' +
        '<h2 class="prac-h2">실기·구술 자료 열람</h2>' +
        '<p class="small muted" style="margin:6px 0 10px; line-height:1.55">관리자가 설정한 열람 PIN을 입력하면 실기·구술 자료가 표시됩니다.</p>' +
        '<div class="pin-row">' +
          '<input type="password" class="pin-input" data-testid="student-pin-input" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="열람 PIN" aria-label="열람 PIN">' +
          '<button type="button" class="btn btn-primary" data-action="submit-pin" data-testid="student-pin-submit">열람하기</button>' +
        '</div>' +
        (livePinError ? '<div class="notice amber" style="margin-top:10px" data-testid="student-pin-error"><b>PIN이 올바르지 않습니다.</b> 다시 입력해 주세요.</div>' : '') +
      '</section>' + renderAdminSection();
      return;
    }

    if (liveStatus === 'off') {
      host.innerHTML = '<section class="card" data-testid="practical-off"><div class="empty-state"><b>현재 공개 중인 실기·구술 자료가 없습니다.</b>자료가 다시 공개되면 이 화면에서 바로 확인할 수 있습니다.</div></section>' + renderAdminSection();
      return;
    }

    var events = liveEvents();
    if (!events.length) {
      host.innerHTML = '<section class="card" data-testid="practical-off"><div class="empty-state"><b>현재 공개 중인 실기·구술 자료가 없습니다.</b>자료가 다시 공개되면 이 화면에서 바로 확인할 수 있습니다.</div></section>' + renderAdminSection();
      return;
    }

    var ev = practicalEvent(null, events);
    var p = state.practical;
    // 실기 자료 없이 구술만 있는 종목은 구술 화면을 바로 연다
    if (ev && !(ev.practical.items || []).length && (ev.oral.items || []).length) p.sub = 'oral';
    var html = '<p class="page-lead">종목별 <b>실기 체크포인트</b>와 <b>구술 모범답안</b>으로 실기·구술 시험을 연습합니다. 체크한 항목과 자신 있음·다시 보기 표시는 이 기기에 저장됩니다.</p>';
    html += '<div class="prac-protect" data-testid="practical-ready">';
    if (liveNotice) html += '<div class="notice" data-testid="live-notice">' + esc(liveNotice) + '</div>';
    html += renderPracticalEventCard(ev, events);
    if (!ev || ev.status !== 'ready') {
      html += '<section class="card" data-testid="practical-coming-soon"><div class="empty-state"><b>' + esc(ev ? ev.name : '종목') + ' 실기·구술 자료 준비 중</b>자료가 준비되면 이 종목을 바로 열 수 있습니다.</div></section>';
      html += '</div>' + renderAdminSection();
      host.innerHTML = html;
      return;
    }
    html += p.sub === 'oral' ? renderOralPane(ev) : renderPracticalPane(ev);
    html += '<section class="card reset-card" data-testid="practical-reset-section">' +
      '<p class="small muted" style="margin:0 0 8px"><b>실기·구술 기록 초기화</b> — 체크포인트 체크와 구술 자신 있음·다시 보기 표시만 지웁니다. 필기 학습 기록은 그대로 유지됩니다.</p>' +
      '<button type="button" class="btn btn-danger btn-block" data-action="reset-practical" data-testid="reset-practical">실기·구술 기록 초기화</button>' +
    '</section>';
    html += '</div>';
    html += renderAdminSection();
    host.innerHTML = html;
  }

  function renderPracticalEventCard(ev, events) {
    var list = events || liveEvents();
    var chips = list.map(function (e) {
      var ready = e.status === 'ready';
      var pressed = ev && e.id === ev.id;
      var oralCount = (e.oral && e.oral.items || []).length;
      var badge = ready
        ? (e.level ? '<span class="badge badge-level">' + esc(e.level) + '</span>'
          : '<span class="badge badge-level">구술 ' + oralCount + '문항</span>')
        : '<span class="badge badge-soon">자료 준비 중</span>';
      return '<button type="button" class="chip' + (ready ? '' : ' chip-soon') + '" data-action="pevent" data-event="' + esc(e.id) + '" aria-pressed="' + (pressed ? 'true' : 'false') + '"' + (ready ? '' : ' disabled') + ' data-testid="event-' + esc(e.id) + '">' + esc(e.name) + ' ' + badge + '</button>';
    }).join('');
    var sub = state.practical.sub;
    var hasPrac = !!(ev && (ev.practical.items || []).length);
    return '<section class="card" data-testid="event-card">' +
      '<div class="prac-label">종목 선택</div>' +
      '<div class="chips" data-testid="event-chips">' + chips + '</div>' +
      '<div class="seg sub-seg' + (hasPrac ? '' : ' single') + '" role="group" aria-label="실기·구술 구분">' +
        (hasPrac ? '<button type="button" data-action="psub" data-sub="practical" aria-pressed="' + (sub === 'practical' ? 'true' : 'false') + '" data-testid="sub-practical">실기 체크리스트 &amp; 모의 세트</button>' : '') +
        '<button type="button" data-action="psub" data-sub="oral" aria-pressed="' + (sub === 'oral' ? 'true' : 'false') + '" data-testid="sub-oral">구술 플래시카드 &amp; 모의 구술</button>' +
      '</div>' +
      (hasPrac ? '' : '<p class="small muted sub-note" data-testid="sub-note" style="margin:8px 0 0">이 종목은 구술 자료만 제공합니다.</p>') +
    '</section>';
  }

  function renderPracticalCard(ev, item, store, opts) {
    opts = opts || {};
    var prefix = opts.prefix || 'pcheck';
    var testPrefix = opts.testPrefix || 'prac-item';
    var progPrefix = opts.progressPrefix || 'prac-progress';
    var notePrefix = opts.notePrefix || 'prac-note';
    var code = String(item.id || '').split('-').pop().toLowerCase();
    var done = pracItemDone(store, item);
    var labels = item.checkpoints.map(function (cp, idx) {
      var checked = isPracChecked(store, item.id, idx);
      return '<label class="check-item' + (checked ? ' is-checked' : '') + '">' +
        '<input type="checkbox" data-action="pcheck" data-item="' + esc(item.id) + '" data-idx="' + idx + '"' + (checked ? ' checked' : '') + ' data-testid="' + prefix + '-' + code + '-' + idx + '">' +
        '<span>' + CIRCLED5[idx] + ' ' + esc(cp) + '</span>' +
      '</label>';
    }).join('');
    return '<article class="prac-item" data-testid="' + testPrefix + '-' + code + '">' +
      '<div class="prac-item-head">' +
        '<span class="qcode">' + esc(item.code) + '</span>' +
        '<h4 class="prac-name">' + esc(item.name) + (item.en ? ' <span class="prac-en">' + esc(item.en) + '</span>' : '') + '</h4>' +
        '<span class="badge badge-group badge-group-' + esc(item.group) + '">' + esc(practicalGroupName(ev, item.group)) + '</span>' +
        '<span class="prac-done' + (done === item.checkpoints.length ? ' is-full' : '') + '" data-testid="' + progPrefix + '-' + code + '">' + done + ' / ' + item.checkpoints.length + '</span>' +
      '</div>' +
      (item.correction ? '<div class="notice prac-note" data-testid="' + notePrefix + '-' + code + '"><b>정정 안내</b> · ' + esc(item.correction) + '</div>' : '') +
      '<div class="check-list prac-checks">' + labels + '</div>' +
    '</article>';
  }

  function renderPracticalPane(ev) {
    var store = practicalCheckStore();
    var items = (ev.practical && ev.practical.items) || [];
    var groups = (ev.practical && ev.practical.groups) || [];
    var sets = (ev.practical && ev.practical.sets) || [];
    var totalCp = 0, doneCp = 0;
    items.forEach(function (it) { totalCp += it.checkpoints.length; doneCp += pracItemDone(store, it); });
    var pct = totalCp ? Math.round(doneCp / totalCp * 100) : 0;
    var g = state.practical.pGroup;
    var filtered = g === 'all' ? items : items.filter(function (it) { return it.group === g; });
    var setRange = sets.length ? (sets[0].id + ' ~ ' + sets[sets.length - 1].id + ' ' + (sets[0].gender || '')) : '';

    var html = '<section class="card prac-summary" data-testid="practical-summary">' +
      '<div class="prac-summary-head">' +
        '<div>' +
          '<h2 class="prac-h2">' + esc(ev.name + (ev.level ? ' ' + ev.level : '') + ' 실기 체크리스트') + '</h2>' +
          '<p class="small muted prac-summary-sub">동작 ' + items.length + '개 · 체크포인트 ' + totalCp + '개 · 모의 세트 ' + sets.length + '개(' + esc(setRange) + ')</p>' +
        '</div>' +
        '<div class="prac-total"><b data-testid="practical-total-progress">' + doneCp + ' / ' + totalCp + '</b><span>전체 체크</span></div>' +
      '</div>' +
      '<div class="progress-track" style="margin-top:10px"><div class="progress-fill" data-testid="practical-total-bar" style="width:' + pct + '%"></div></div>' +
    '</section>';

    html += '<section class="card mock-set-card" data-testid="mock-set-card">' +
      '<div class="mock-set-head">' +
        '<div>' +
          '<h3 class="prac-h3">랜덤 실기 모의 세트</h3>' +
          '<p class="small muted" style="margin:2px 0 0">실제 시험처럼 5개 동작(상체 2 · 하체·복부 2 · 규정포즈 1)을 한 세트로 뽑아 점검합니다.</p>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="draw-set" data-testid="draw-set">' + (state.practical.pSet ? '다시 뽑기' : '세트 뽑기') + '</button>' +
      '</div>';
    if (state.practical.pSet) {
      var ms = state.practical.pSet;
      var setItems = ms.items.map(function (id) { return practicalById(ev, id); }).filter(Boolean);
      var sTotal = 0, sDone = 0;
      setItems.forEach(function (it) { sTotal += it.checkpoints.length; sDone += pracItemDone(store, it); });
      html += '<div class="mock-result" data-testid="mock-set-result">' +
        '<div class="mock-set-title"><b data-testid="mock-set-id">' + esc(ms.id) + '</b><span>' + esc((ms.gender || '') + ' 세트 · ' + setItems.length + '개 동작') + '</span><span class="prac-done' + (sDone === sTotal ? ' is-full' : '') + '" data-testid="mock-set-progress">' + sDone + ' / ' + sTotal + ' 체크</span></div>' +
        setItems.map(function (it) {
          return renderPracticalCard(ev, it, store, { prefix: 'mcheck', testPrefix: 'mock-item', progressPrefix: 'mock-progress', notePrefix: 'mock-note' });
        }).join('') +
        '<button type="button" class="btn btn-ghost btn-sm mock-clear" data-action="clear-set" data-testid="clear-set">세트 닫기</button>' +
      '</div>';
    }
    html += '</section>';

    html += '<div class="section-title">동작별 체크리스트 <span class="count">' + filtered.length + '개 표시</span></div>';
    html += '<div class="chips" data-testid="pgroup-chips">';
    var filterDefs = [{ id: 'all', name: '전체' }].concat(groups);
    filterDefs.forEach(function (f) {
      var cnt = f.id === 'all' ? items.length : items.filter(function (it) { return it.group === f.id; }).length;
      html += '<button type="button" class="chip" data-action="pgroup" data-group="' + esc(f.id) + '" aria-pressed="' + (g === f.id ? 'true' : 'false') + '" data-testid="pgroup-' + esc(f.id) + '">' + esc(f.name) + ' <b>' + cnt + '</b></button>';
    });
    html += '</div>';
    html += '<div class="prac-list" data-testid="prac-list">' + filtered.map(function (it) {
      return renderPracticalCard(ev, it, store, {});
    }).join('') + '</div>';
    if (!filtered.length) html += '<div class="card"><div class="empty-state">표시할 동작이 없습니다.</div></div>';
    return html;
  }

  function renderOralPane(ev) {
    var p = state.practical;
    var items = (ev.oral && ev.oral.items) || [];
    var cats = (ev.oral && ev.oral.categories) || [];
    var marks = oralMarkStore();
    var shown = p.oCat === 'all' ? items : items.filter(function (o) { return o.category === p.oCat; });
    var confCount = 0, reviewCount = 0;
    items.forEach(function (o) {
      if (marks[o.id] === 'confident') confCount += 1;
      else if (marks[o.id] === 'review') reviewCount += 1;
    });
    var allRevealed = shown.length > 0 && shown.every(function (o) { return !!p.oReveal[o.id]; });
    var catSummary = cats.map(function (c) {
      var n = items.filter(function (o) { return o.category === c.id; }).length;
      return c.name + ' ' + n;
    }).join(' · ');

    var html = '<section class="card oral-summary" data-testid="oral-summary">' +
      '<div class="prac-summary-head">' +
        '<div>' +
          '<h2 class="prac-h2">' + esc(ev.name + (ev.level ? ' ' + ev.level : '') + ' 구술 플래시카드') + '</h2>' +
          '<p class="small muted prac-summary-sub">문항 ' + items.length + '개 · ' + esc(catSummary) + '</p>' +
        '</div>' +
        '<div class="prac-total"><b><span data-testid="oral-conf-count">' + confCount + '</span> / <span data-testid="oral-review-count">' + reviewCount + '</span></b><span>자신 있음 / 다시 보기</span></div>' +
      '</div>' +
      '<div class="oral-summary-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="otoggle-all" data-testid="oral-toggle-all">' + (allRevealed ? '모범답안 모두 숨기기' : '모범답안 모두 보기') + '</button>' +
      '</div>' +
    '</section>';

    html += '<section class="card mock-oral-card" data-testid="mock-oral-card">';
    if (!p.mock) {
      html += '<h3 class="prac-h3">랜덤 4문항 모의 구술</h3>' +
        '<p class="small muted" style="margin:4px 0 10px">실제 구술 배점처럼 <b>규정 2문항 40점</b> + <b>지도방법(' + esc(cats.filter(function (c) { return c.id !== 'rules'; }).map(function (c) { return c.name; }).join('·') || '지도방법') + ') 2문항 40점</b>을 자동으로 뽑아 한 문제씩 연습합니다.</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-action="start-mock" data-testid="start-mock">4문항 모의 구술 시작</button>';
    } else if (p.mock.done) {
      html += renderMockOralResult(ev, p.mock);
    } else {
      html += renderMockOralSession(ev, p.mock);
    }
    html += '</section>';

    html += '<div class="section-title">구술 문항 <span class="count">' + shown.length + '개 표시</span></div>';
    html += '<div class="chips" data-testid="ocat-chips">';
    var catDefs = [{ id: 'all', name: '전체' }].concat(cats);
    catDefs.forEach(function (c) {
      var cnt = c.id === 'all' ? items.length : items.filter(function (o) { return o.category === c.id; }).length;
      html += '<button type="button" class="chip" data-action="ocat" data-cat="' + esc(c.id) + '" aria-pressed="' + (p.oCat === c.id ? 'true' : 'false') + '" data-testid="ocat-' + esc(c.id) + '">' + esc(c.name) + ' <b>' + cnt + '</b></button>';
    });
    html += '</div>';

    html += '<div class="oral-list" data-testid="oral-list">' + shown.map(function (o) {
      var cat = oralCategory(ev, o.category);
      var revealed = !!p.oReveal[o.id];
      var mark = marks[o.id] || '';
      var no = (o.no < 10 ? '0' : '') + o.no;
      return '<article class="oral-card' + (mark ? ' is-' + mark : '') + '" data-testid="oral-card-' + no + '">' +
        '<div class="oral-card-top">' +
          '<span class="obadge obadge-' + esc(o.category) + '">' + esc(cat.name) + '</span>' +
          '<span class="badge badge-score">' + esc(cat.score) + '</span>' +
          oralMarkBadge(mark) +
        '</div>' +
        '<h3 class="oral-q" data-testid="oral-question-' + no + '">' + esc(o.question) + '</h3>' +
        renderKeywords(o, 'oral-keywords-' + no) +
        '<div class="oral-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="oreveal" data-id="' + esc(o.id) + '" aria-expanded="' + (revealed ? 'true' : 'false') + '" data-testid="oral-reveal-' + no + '">' + (revealed ? '모범답안 숨기기' : '모범답안 보기') + '</button>' +
          '<button type="button" class="btn btn-sm omark-btn omark-conf-btn" data-action="omark" data-id="' + esc(o.id) + '" data-mark="confident" aria-pressed="' + (mark === 'confident' ? 'true' : 'false') + '" data-testid="oral-conf-' + no + '">자신 있음</button>' +
          '<button type="button" class="btn btn-sm omark-btn omark-review-btn" data-action="omark" data-id="' + esc(o.id) + '" data-mark="review" aria-pressed="' + (mark === 'review' ? 'true' : 'false') + '" data-testid="oral-review-' + no + '">다시 보기</button>' +
        '</div>' +
        (revealed ? '<div class="oral-answer" data-testid="oral-answer-' + no + '">' + oralAnswerHtml(o.answer) + '</div>' : '') +
      '</article>';
    }).join('') + '</div>';
    if (!shown.length) html += '<div class="card"><div class="empty-state">표시할 구술 문항이 없습니다.</div></div>';
    return html;
  }

  function renderMockOralSession(ev, mock) {
    var id = mock.ids[mock.index];
    var o = oralById(ev, id);
    if (!o) return '';
    var cat = oralCategory(ev, o.category);
    var revealed = !!mock.revealedMap[id];
    var mark = mock.marks[id] || '';
    var isLast = mock.index === mock.ids.length - 1;
    return '<div class="mock-oral-session" data-testid="mock-oral-session">' +
      '<div class="mock-oral-top">' +
        '<span class="obadge obadge-' + esc(o.category) + '">' + esc(cat.name) + '</span>' +
        '<span class="badge badge-score">' + esc(cat.score) + '</span>' +
        '<span class="mock-oral-pos" data-testid="mock-oral-pos">' + (mock.index + 1) + ' / ' + mock.ids.length + '</span>' +
      '</div>' +
      '<h3 class="oral-q" data-testid="mock-oral-question">' + esc(o.question) + '</h3>' +
      renderKeywords(o, 'mock-oral-keywords') +
      (revealed
        ? '<div class="oral-answer" data-testid="mock-oral-answer">' + oralAnswerHtml(o.answer) + '</div>' +
          '<div class="omark-row" role="group" aria-label="자기 점검">' +
            '<button type="button" class="btn btn-sm omark-btn omark-conf-btn" data-action="mock-mark" data-mark="confident" aria-pressed="' + (mark === 'confident' ? 'true' : 'false') + '" data-testid="mock-conf">자신 있음</button>' +
            '<button type="button" class="btn btn-sm omark-btn omark-review-btn" data-action="mock-mark" data-mark="review" aria-pressed="' + (mark === 'review' ? 'true' : 'false') + '" data-testid="mock-review">다시 보기</button>' +
          '</div>'
        : '<button type="button" class="btn btn-primary btn-block" data-action="mock-reveal" data-testid="mock-reveal">모범답안 보기</button>') +
      '<div class="mock-oral-nav">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="mock-prev" data-testid="mock-prev"' + (mock.index === 0 ? ' disabled' : '') + '>이전</button>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="mock-next" data-testid="mock-next">' + (isLast ? '결과 보기' : '다음 문제') + '</button>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm mock-close-btn" data-action="mock-close" data-testid="mock-close">모의 구술 그만두기</button>' +
    '</div>';
  }

  function renderMockOralResult(ev, mock) {
    var conf = 0, review = 0;
    var rows = mock.ids.map(function (id, i) {
      var o = oralById(ev, id);
      if (!o) return '';
      var cat = oralCategory(ev, o.category);
      var mark = mock.marks[id] || '';
      if (mark === 'confident') conf += 1;
      else if (mark === 'review') review += 1;
      return '<li class="mock-review-item" data-testid="mock-review-item-' + (i + 1) + '">' +
        '<div class="mock-review-head"><span class="obadge obadge-' + esc(o.category) + '">' + esc(cat.name) + '</span> <span class="badge badge-score">' + esc(cat.score) + '</span> ' + oralMarkBadge(mark) + '</div>' +
        '<p class="mock-review-q">' + esc(o.question) + '</p>' +
        '<details class="mock-review-details"><summary>모범답안 보기</summary><div class="oral-answer">' + oralAnswerHtml(o.answer) + '</div></details>' +
      '</li>';
    }).join('');
    return '<div data-testid="mock-oral-result">' +
      '<h3 class="prac-h3">4문항 모의 구술 완료</h3>' +
      '<p class="small muted" style="margin:4px 0 8px" data-testid="mock-oral-result-summary">자신 있음 ' + conf + '문항 · 다시 보기 ' + review + '문항 · 미표시 ' + (mock.ids.length - conf - review) + '문항</p>' +
      '<ol class="mock-review-list">' + rows + '</ol>' +
      '<div class="mock-oral-nav">' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="start-mock" data-testid="mock-restart">다시 뽑기</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="mock-close" data-testid="mock-close-back">플래시카드로 돌아가기</button>' +
      '</div>' +
    '</div>';
  }

  function startMockOral(ev) {
    var items = (ev.oral && ev.oral.items) || [];
    var rules = items.filter(function (o) { return o.category === 'rules'; });
    var others = items.filter(function (o) { return o.category !== 'rules'; });
    var picked = shuffle(rules).slice(0, 2).concat(shuffle(others).slice(0, 2));
    var marks = oralMarkStore();
    var mock = { ids: picked.map(function (o) { return o.id; }), index: 0, revealedMap: {}, marks: {}, done: false };
    picked.forEach(function (o) { if (marks[o.id]) mock.marks[o.id] = marks[o.id]; });
    state.practical.mock = mock;
  }

  function resetPracticalRecords() {
    [LS.practicalChecks, LS.oralMarks].forEach(function (key) {
      try { window.localStorage.removeItem(key); } catch (e) { /* 삭제 실패 시 무시 */ }
    });
    state.practical.pSet = null;
    state.practical.oReveal = {};
    state.practical.mock = null;
    renderPracticalView();
    toast('실기·구술 기록이 초기화되었습니다.');
  }

  function requestResetPractical() {
    openModal({
      title: '실기·구술 기록 초기화',
      body: '이 기기에 저장된 아래 기록이 모두 삭제됩니다.<br>' +
        '· 실기 체크포인트 체크<br>' +
        '· 구술 자신 있음 / 다시 보기 표시<br>' +
        '<span class="modal-note">필기 학습 기록(오답노트·북마크·응시 이력)은 그대로 유지됩니다. 삭제한 기록은 되돌릴 수 없습니다.</span>',
      cancelLabel: '취소',
      confirmLabel: '전체 초기화',
      danger: true,
      onConfirm: resetPracticalRecords
    });
  }

  function onPracticalClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var p = state.practical;
    var ev = practicalEvent();
    if (action === 'retry-live') {
      refreshLiveContent();
      return;
    }
    if (action === 'submit-pin') {
      var pinInput = els.viewPractical.querySelector('[data-testid="student-pin-input"]');
      var pinVal = pinInput ? pinInput.value.trim() : '';
      if (!pinVal) { toast('열람 PIN을 입력해 주세요.'); return; }
      livePin = pinVal;
      refreshLiveContent({ keepPinError: true });
      return;
    }
    if (action === 'admin-toggle') {
      p.adminOpen = !p.adminOpen;
      adminMsg = '';
      adminBusy = false;
      if (p.adminOpen) {
        if (!getApiUrl()) renderPracticalView();
        else loadAdminStatus();
      } else {
        adminPinMemory = '';
        renderPracticalView();
      }
      return;
    }
    if (action === 'admin-status-refresh') {
      loadAdminStatus();
      return;
    }
    if (action === 'admin-toggle-enabled') {
      adminToggleEnabled();
      return;
    }
    if (action === 'pevent') {
      var eid = btn.getAttribute('data-event');
      var evs = liveEvents();
      var target = null;
      for (var i = 0; i < evs.length; i++) if (evs[i].id === eid) target = evs[i];
      if (!target || target.status !== 'ready') return;
      p.eventId = eid;
      p.pSet = null;
      p.pGroup = 'all';
      p.oCat = 'all';
      p.oReveal = {};
      p.mock = null;
      if (!(target.practical.items || []).length && (target.oral.items || []).length) p.sub = 'oral';
      renderPracticalView();
    }
    else if (action === 'psub') {
      var nextSub = btn.getAttribute('data-sub');
      if (nextSub === 'practical' && ev && !(ev.practical.items || []).length) nextSub = 'oral';
      p.sub = nextSub;
      renderPracticalView();
      window.scrollTo(0, 0);
    }
    else if (action === 'draw-set') {
      if (!ev) return;
      var sets = (ev.practical && ev.practical.sets) || [];
      if (!sets.length) { toast('뽑을 모의 세트가 없습니다.'); return; }
      var pool = sets.filter(function (s) { return !p.pSet || s.id !== p.pSet.id; });
      var pick = pool[Math.floor(Math.random() * pool.length)] || sets[0];
      p.pSet = { id: pick.id, label: pick.label, gender: pick.gender, items: pick.items.slice() };
      renderPracticalView();
      toast(pick.label + ' 모의 세트를 뽑았습니다.');
    }
    else if (action === 'clear-set') {
      p.pSet = null;
      renderPracticalView();
    }
    else if (action === 'pgroup') {
      p.pGroup = btn.getAttribute('data-group');
      renderPracticalView();
    }
    else if (action === 'ocat') {
      p.oCat = btn.getAttribute('data-cat');
      renderPracticalView();
    }
    else if (action === 'oreveal') {
      var oid = btn.getAttribute('data-id');
      if (p.oReveal[oid]) delete p.oReveal[oid]; else p.oReveal[oid] = true;
      renderPracticalView();
    }
    else if (action === 'otoggle-all') {
      var items = (ev.oral && ev.oral.items) || [];
      var shown = p.oCat === 'all' ? items : items.filter(function (o) { return o.category === p.oCat; });
      var allOn = shown.length > 0 && shown.every(function (o) { return !!p.oReveal[o.id]; });
      shown.forEach(function (o) { if (allOn) delete p.oReveal[o.id]; else p.oReveal[o.id] = true; });
      renderPracticalView();
    }
    else if (action === 'omark') {
      var mid = btn.getAttribute('data-id');
      var mm = btn.getAttribute('data-mark');
      var marks = oralMarkStore();
      if (marks[mid] === mm) delete marks[mid]; else marks[mid] = mm;
      setJSON(LS.oralMarks, marks);
      renderPracticalView();
    }
    else if (action === 'start-mock') {
      if (!ev) return;
      startMockOral(ev);
      renderPracticalView();
    }
    else if (action === 'mock-reveal') {
      if (!p.mock) return;
      p.mock.revealedMap[p.mock.ids[p.mock.index]] = true;
      renderPracticalView();
    }
    else if (action === 'mock-mark') {
      if (!p.mock) return;
      var cid = p.mock.ids[p.mock.index];
      var dm = btn.getAttribute('data-mark');
      var ostore = oralMarkStore();
      // 모의 구술에서는 누른 표시를 그대로 적용(같은 버튼을 다시 눌러도 해제하지 않음)
      p.mock.marks[cid] = dm;
      ostore[cid] = dm;
      setJSON(LS.oralMarks, ostore);
      renderPracticalView();
    }
    else if (action === 'mock-prev') {
      if (p.mock && p.mock.index > 0) { p.mock.index -= 1; renderPracticalView(); }
    }
    else if (action === 'mock-next') {
      if (!p.mock) return;
      if (p.mock.index < p.mock.ids.length - 1) p.mock.index += 1;
      else p.mock.done = true;
      renderPracticalView();
    }
    else if (action === 'mock-close') {
      p.mock = null;
      renderPracticalView();
    }
    else if (action === 'reset-practical') {
      requestResetPractical();
    }
  }

  function onPracticalInput(e) {
    var t = e.target;
    if (t && t.id === 'admin-pin-input') adminPinMemory = t.value;
  }

  function onPracticalChange(e) {
    var target = e.target;
    if (!target || !target.matches || !target.matches('input[data-action="pcheck"]')) return;
    var ev = practicalEvent();
    var itemId = target.getAttribute('data-item');
    var idx = parseInt(target.getAttribute('data-idx'), 10);
    var item = practicalById(ev, itemId);
    if (!item || isNaN(idx)) return;
    var store = practicalCheckStore();
    var arr = (store[itemId] && store[itemId].slice) ? store[itemId].slice() : [];
    while (arr.length < item.checkpoints.length) arr.push(false);
    arr[idx] = !!target.checked;
    store[itemId] = arr;
    setJSON(LS.practicalChecks, store);
    renderPracticalView();
  }

  /* =========================================================
     이벤트 처리
     ========================================================= */
  function onExamClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (action === 'preset') applyPreset(btn.getAttribute('data-preset'));
    else if (action === 'toggle-subject') toggleExamSubject(btn.getAttribute('data-subject'));
    else if (action === 'set-mode') { state.examMode = btn.getAttribute('data-mode'); renderExamSetup(); }
    else if (action === 'start-exam') startExam();
    else if (action === 'exam-opt') answerExam(parseInt(btn.getAttribute('data-opt'), 10));
    else if (action === 'exam-prev') gotoExam(state.exam ? state.exam.index - 1 : 0);
    else if (action === 'exam-next') gotoExam(state.exam ? state.exam.index + 1 : 0);
    else if (action === 'toggle-mark') toggleExamMark();
    else if (action === 'goto') gotoExam(parseInt(btn.getAttribute('data-idx'), 10));
    else if (action === 'submit-exam') requestSubmitExam();
    else if (action === 'copy-result') {
      if (!state.examResult) return;
      copyText(buildResultText(state.examResult)).then(function (ok) {
        toast(ok ? '결과가 클립보드에 복사되었습니다.' : '복사에 실패했습니다. 결과 화면을 길게 눌러 복사해 주세요.');
      });
    }
    else if (action === 'review-wrong') {
      if (!state.examResult) return;
      if (!state.examResult.wrong.length) { toast('틀린 문제가 없습니다.'); return; }
      var box = document.getElementById('result-review');
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    else if (action === 'retry-wrong') {
      if (!state.examResult) return;
      var r = state.examResult;
      var qids = r.wrong.map(function (w) { return w.qid; });
      state.examResult = null;
      startRetryPractice(qids);
    }
    else if (action === 'new-exam') {
      state.examResult = null;
      renderExamSetup();
      window.scrollTo(0, 0);
    }
  }

  function onPracticeClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (action === 'practice-order') {
      state.practiceOptions.order = btn.getAttribute('data-value');
      renderPracticeList();
    }
    else if (action === 'practice-diff') {
      state.practiceOptions.difficulty = btn.getAttribute('data-value');
      renderPracticeList();
    }
    else if (action === 'start-practice') startPractice(btn.getAttribute('data-subject'));
    else if (action === 'practice-opt') choosePractice(parseInt(btn.getAttribute('data-opt'), 10));
    else if (action === 'practice-next') nextPractice();
    else if (action === 'practice-exit') exitPractice();
    else if (action === 'toggle-bookmark') {
      var qid = btn.getAttribute('data-qid');
      var on = toggleBookmark(qid);
      toast(on ? '헷갈림 북마크에 저장했습니다.' : '북마크를 해제했습니다.');
      if (state.practice) renderPracticeSession();
    }
    else if (action === 'master-wrong') {
      var mqid = btn.getAttribute('data-qid');
      removeWrong(mqid);
      if (state.practice) {
        state.practice.mastered[mqid] = true;
        renderPracticeSession();
      }
      toast('오답노트에서 제거했습니다.');
    }
    else if (action === 'practice-again') {
      var p = state.practice;
      if (!p) return;
      var oldSubject = p.subject;
      state.practice = null;
      startPractice(oldSubject);
    }
    else if (action === 'practice-list') {
      var wasRetry = state.practice && state.practice.mode === 'retry';
      state.practice = null;
      if (wasRetry) switchView('notes');
      else { renderPracticeList(); window.scrollTo(0, 0); }
    }
  }

  function onNotesClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (action === 'notes-tab') {
      state.notesTab = btn.getAttribute('data-tab');
      state.notesSubject = 'all';
      renderNotesView();
    }
    else if (action === 'notes-filter') {
      state.notesSubject = btn.getAttribute('data-subject');
      renderNotesView();
    }
    else if (action === 'retry-wrong') {
      var entries = notesFilteredIds('wrong');
      startRetryPractice(entries.map(function (en) { return en.qid; }));
    }
    else if (action === 'remove-wrong') {
      removeWrong(btn.getAttribute('data-qid'));
      toast('오답노트에서 제거했습니다.');
      renderNotesView();
    }
    else if (action === 'toggle-bookmark') {
      var qid = btn.getAttribute('data-qid');
      var on = toggleBookmark(qid);
      toast(on ? '헷갈림 북마크에 저장했습니다.' : '북마크를 해제했습니다.');
      renderNotesView();
    }
    else if (action === 'reset-records') {
      requestResetRecords();
    }
  }

  function onGuideClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.getAttribute('data-action') === 'checklist-reset') {
      setJSON(LS.checklist, {});
      renderGuideView();
      toast('체크리스트를 초기화했습니다.');
    }
  }

  function onGuideChange(e) {
    var target = e.target;
    if (target && target.matches && target.matches('input[data-action="guide-check"]')) {
      onChecklistChange(target);
    }
  }

  function bindTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      tab.addEventListener('click', function () { switchView(tab.getAttribute('data-view')); });
    });
    els.viewExam.addEventListener('click', onExamClick);
    els.viewPractice.addEventListener('click', onPracticeClick);
    els.viewPractical.addEventListener('click', onPracticalClick);
    els.viewPractical.addEventListener('change', onPracticalChange);
    els.viewPractical.addEventListener('input', onPracticalInput);
    els.viewPractical.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !e.target || !e.target.matches) return;
      if (e.target.matches('[data-testid="student-pin-input"]')) {
        e.preventDefault();
        var pinBtn = els.viewPractical.querySelector('[data-action="submit-pin"]');
        if (pinBtn) pinBtn.click();
      }
    });
    // 실기·구술 영역 복사 방지 보조 (다른 탭에는 적용하지 않음)
    els.viewPractical.addEventListener('contextmenu', function (e) {
      if (e.target && e.target.closest && e.target.closest('.prac-protect')) e.preventDefault();
    });
    els.viewPractical.addEventListener('dragstart', function (e) {
      if (e.target && e.target.closest && e.target.closest('.prac-protect')) e.preventDefault();
    });
    els.viewNotes.addEventListener('click', onNotesClick);
    els.viewGuide.addEventListener('click', onGuideClick);
    els.viewGuide.addEventListener('change', onGuideChange);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !els.modalRoot.hidden) closeModal();
    });
    // 탭을 닫거나 앱이 백그라운드로 가면 메모리의 원문을 즉시 비운다
    window.addEventListener('pagehide', function () {
      clearLiveContent();
      if (els.viewPractical) els.viewPractical.innerHTML = '';
      livePin = '';
      adminPinMemory = '';
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearLiveContent();
        if (els.viewPractical) els.viewPractical.innerHTML = '';
      } else if (state.view === 'practical') {
        refreshLiveContent();
      }
    });
  }

  /* ---------- 초기화 ---------- */
  function init() {
    els.viewExam = document.getElementById('view-exam');
    els.viewPractice = document.getElementById('view-practice');
    els.viewPractical = document.getElementById('view-practical');
    els.viewNotes = document.getElementById('view-notes');
    els.viewGuide = document.getElementById('view-guide');
    els.modalRoot = document.getElementById('modal-root');
    els.toast = document.getElementById('toast');

    bindTabs();

    fetch('data/questions.json', { cache: 'no-cache' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('문제 데이터 형식 오류');
        loadQuestions(data);
        renderView('exam');
        if ('serviceWorker' in navigator) {
          var registerSw = function () {
            navigator.serviceWorker.register('./sw.js').catch(function () { /* 오프라인 캐시는 선택 사항 */ });
          };
          if (document.readyState === 'complete') registerSw();
          else window.addEventListener('load', registerSw);
        }
      })
      .catch(function (err) {
        els.viewExam.innerHTML = '<div class="card"><div class="empty-state"><b>문제 데이터를 불러오지 못했습니다.</b>' + esc(String(err && err.message ? err.message : err)) + '<br>인터넷 연결을 확인한 뒤 새로고침해 주세요.</div></div>';
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
