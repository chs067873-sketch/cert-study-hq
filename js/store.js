const STORAGE_KEY = 'certstudy_hq_state_v1';

// 원클릭 기호 시스템 (오더 1번에서 순서/6버튼 확장 등 언제든 변경)
export const STATUS_DEFS = [
  { code: 'V', label: '아예 모름', css: 'sym-V', days: 0.5 },
  { code: '/', label: '틀림', css: 'sym-slash', days: 1 },
  { code: '△', label: '다시 볼 것', css: 'sym-tri', days: 2 },
  { code: '□', label: '이해함', css: 'sym-box', days: 5 },
  { code: 'O', label: '아는 것', css: 'sym-O', days: 14 }
];

export const STUDY_MODES = [
  { id: 'book', title: '책 공부', desc: '교재/강의 옆에 켜두고 녹음 · 사진 · 메모' },
  { id: 'wrong', title: '오답노트', desc: 'V · 틀린 것 · 유사 유형 집중 복습' },
  { id: 'quick', title: '가볍게 풀기', desc: '자투리 시간에 빠르게 기호 원클릭' }
];

export function detectDevice() {
  const ua = navigator.userAgent || '';
  if (/iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/iPhone/i.test(ua)) return 'iPhone';
  return 'Web';
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createSeedState() {
  const now = Date.now();
  const futureDate = new Date(now + 42 * 86400000).toISOString().slice(0, 10);

  return {
    activeCertId: 'cert_info',
    certifications: [
      { id: 'cert_info', name: '정보처리기사 (샘플)', examDate: futureDate, hasEssay: true },
      { id: 'cert_custom', name: '내 자격증 추가 전', examDate: '', hasEssay: true }
    ],
    clusters: [
      {
        id: 'cl_db',
        certId: 'cert_info',
        title: '정규화 · 이상현상 묶음',
        summary: '부분/이행 함수 종속 제거 흐름으로 묶어서 이해하기'
      },
      {
        id: 'cl_os',
        certId: 'cert_info',
        title: '교착상태 · 스케줄링',
        summary: '발생 조건 4가지와 해결 기법을 키워드로 연결'
      }
    ],
    problems: [
      {
        id: 'p_1',
        certId: 'cert_info',
        type: 'mcq',
        clusterId: 'cl_db',
        question: '부분 함수적 종속을 제거하여 기본키의 모든 속성에 완전 함수적 종속이 되도록 하는 정규형은?',
        choices: ['1정규형', '2정규형', '3정규형', 'BCNF'],
        answer: '2정규형',
        keywords: ['부분 함수적 종속', '완전 함수적 종속', '2NF'],
        explanation: '1NF(원자값) → 2NF(부분 종속 제거) → 3NF(이행 종속 제거) 순서로 외우면 헷갈리지 않아요.',
        status: 'V',
        history: [{ status: 'V', at: now - 86400000 }],
        nextReviewAt: now - 1000
      },
      {
        id: 'p_2',
        certId: 'cert_info',
        type: 'essay',
        clusterId: 'cl_os',
        question: '[서술형] 교착상태(Deadlock) 발생의 4가지 필요조건을 나열하시오.',
        choices: [],
        answer: '상호배제, 점유와 대기, 비선점, 환형 대기',
        keywords: ['상호배제', '점유와 대기', '비선점', '환형 대기'],
        explanation: '하나라도 깨면 교착상태 예방! "상·점·비·환" 4글자로 연결해 두세요.',
        status: '△',
        history: [{ status: '/', at: now - 172800000 }, { status: '△', at: now - 36000000 }],
        nextReviewAt: now - 500
      },
      {
        id: 'p_3',
        certId: 'cert_info',
        type: 'mcq',
        clusterId: 'cl_db',
        question: 'A → B 이고 B → C 일 때 A → C 가 성립하는 이행 함수 종속을 제거하는 정규형은?',
        choices: ['1정규형', '2정규형', '3정규형', '4정규형'],
        answer: '3정규형',
        keywords: ['이행 함수 종속', '3NF'],
        explanation: '2NF(부분) 다음은 3NF(이행). A→B→C 고리를 끊는다고 생각하면 바로 떠오릅니다.',
        status: '□',
        history: [{ status: 'V', at: now - 259200000 }, { status: '□', at: now - 7200000 }],
        nextReviewAt: now + 3 * 86400000
      }
    ],
    notes: [
      {
        id: 'n_1',
        certId: 'cert_info',
        type: 'why',
        title: '왜 2정규형이 아니라 3정규형에서 이행 종속을 빼지?',
        body: '셀프 녹음 00:04:12에서 질문 포착됨',
        answer: '2정규형은 "복합키의 일부"에 매달린 문제부터 해결합니다. 기본키가 하나뿐이면 이미 2정규형이고, 그다음 단계인 3정규형에서 "키가 아닌 속성끼리 이어진 고리(A→B→C)"를 정리하기 때문입니다.',
        createdAt: now - 43200000
      },
      {
        id: 'n_2',
        certId: 'cert_info',
        type: 'summary',
        title: '정규화 핵심 흐름 1줄 요약',
        body: '원자값(1NF) → 부분종속 제거(2NF) → 이행종속 제거(3NF) → 결정자 후보키(BCNF)',
        answer: '',
        createdAt: now - 86400000
      }
    ],
    sessions: [
      {
        id: 's_seed_1',
        certId: 'cert_info',
        mode: 'book',
        device: 'iPad',
        startedAt: now - 90000000,
        endedAt: now - 87300000,
        durationSec: 2700,
        events: []
      },
      {
        id: 's_seed_2',
        certId: 'cert_info',
        mode: 'wrong',
        device: 'Android',
        startedAt: now - 45000000,
        endedAt: now - 43800000,
        durationSec: 1200,
        events: []
      }
    ]
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.certifications) ? parsed : createSeedState();
  } catch {
    return createSeedState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getNextReviewAt(statusCode, now = Date.now()) {
  const def = STATUS_DEFS.find((s) => s.code === statusCode) || STATUS_DEFS[0];
  return now + def.days * 86400000;
}

export function formatDuration(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatMinutes(totalSec) {
  const m = Math.round(totalSec / 60);
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}시간 ${r}분` : `${h}시간`;
}
