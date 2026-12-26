const STORAGE_KEY = 'certstudy_hq_state_v2';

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
  const futureDate = new Date(now + 60 * 86400000).toISOString().slice(0, 10);

  return {
    activeCertId: 'cert_gas_master',
    certifications: [
      { id: 'cert_gas_master', name: '가스기능장', examDate: futureDate, hasEssay: true }
    ],
    clusters: [
      {
        id: 'cl_comb',
        certId: 'cert_gas_master',
        title: '연소 · 폭발범위 (르샤틀리에)',
        summary: '혼합가스 폭발한계 계산 공식과 온도·압력 변화에 따른 폭발범위 변화 묶기'
      },
      {
        id: 'cl_storage',
        certId: 'cert_gas_master',
        title: '저장 · 충전 · 이상현상',
        summary: 'LNG 롤오버, BLEVE, 아세틸렌 다공성 물질 등 위험 현상과 방지대책 연결'
      },
      {
        id: 'cl_toxic',
        certId: 'cert_gas_master',
        title: '독성가스 · 제독제 · 안전장치',
        summary: '주요 독성가스 제독제·제거방법과 안전밸브/긴급차단장치 핵심 키워드 암기'
      }
    ],
    problems: [
      {
        id: 'p_gas_1',
        certId: 'cert_gas_master',
        type: 'mcq',
        clusterId: 'cl_comb',
        question: '혼합가스의 폭발하한계(L)를 구하는 르샤틀리에(Le Chatelier) 식의 전제 조건으로 옳지 않은 것은?',
        choices: ['각 성분이 서로 화학반응을 하지 않을 것', '혼합가스의 발열량이 같거나 유사할 것', '각 성분의 폭발하한계 농도가 주어질 것', '불활성 가스가 다량 혼합되어 있을 것'],
        answer: '불활성 가스가 다량 혼합되어 있을 것',
        keywords: ['르샤틀리에', '폭발하한계', '화학반응 없음', '혼합가스'],
        explanation: '르샤틀리에 식 100/L = V1/L1 + V2/L2 + ... 은 성분 간 화학반응이 없고 발열량이 유사한 가연성 혼합가스에 적용합니다. CO2·N2 등 불활성 가스가 많으면 오차가 커집니다.',
        status: 'V',
        history: [{ status: 'V', at: now - 86400000 }],
        nextReviewAt: now - 1000
      },
      {
        id: 'p_gas_2',
        certId: 'cert_gas_master',
        type: 'essay',
        clusterId: 'cl_storage',
        question: '[서술형/실기] LNG 저장탱크에서 발생하는 롤오버(Rollover) 현상의 정의와 방지대책을 3가지 이상 쓰시오.',
        choices: [],
        answer: '서로 다른 밀도·온도의 LNG가 층을 이루었다가 하층이 과열되어 급격히 상하 역전·대량 증발하는 현상. 방지: 밀도 관리(상·하부 주입 구분), 교반(순환 펌프), 탱크 내 온도·밀도 모니터링, 동일 산지/조성 LNG 혼합 저장.',
        keywords: ['층상화(밀도차)', '과열', '급격한 혼합·대량 BOG', '교반·순환', '상하부 주입'],
        explanation: '"밀도차 층상화 → 하층 과열 → 급반전(대량 BOG 발생)" 흐름으로 이해하고, 방지책은 원인(층상화)을 깨는 것(교반, 주입 위치 분리, 밀도 관리)으로 묶어 외우세요.',
        status: '△',
        history: [{ status: '/', at: now - 172800000 }, { status: '△', at: now - 36000000 }],
        nextReviewAt: now - 500
      },
      {
        id: 'p_gas_3',
        certId: 'cert_gas_master',
        type: 'mcq',
        clusterId: 'cl_storage',
        question: '고압가스 안전관리법상 아세틸렌을 용기에 충전할 때 사용하는 용제로 가장 대표적인 것은?',
        choices: ['벤젠', '아세톤 또는 DMF', '톨루엔', '메탄올'],
        answer: '아세톤 또는 DMF',
        keywords: ['아세틸렌', '아세톤', 'DMF', '다공성 물질'],
        explanation: '아세틸렌은 고압에서 자체 분해폭발 위험이 있으므로 다공성 물질(규조토·목탄 등)을 채우고 아세톤 또는 DMF(디메틸포름아미드)에 용해시켜 안전하게 저장합니다.',
        status: '□',
        history: [{ status: 'V', at: now - 259200000 }, { status: '□', at: now - 7200000 }],
        nextReviewAt: now + 3 * 86400000
      },
      {
        id: 'p_gas_4',
        certId: 'cert_gas_master',
        type: 'essay',
        clusterId: 'cl_storage',
        question: '[서술형/실기] 아세틸렌 용기에 다공성 물질과 아세톤(또는 DMF)을 충전하는 이유를 쓰시오.',
        choices: [],
        answer: '아세틸렌의 자체 분해폭발을 방지하기 위해, 다공성 물질로 미세 공간을 만들어 화염 전파(폭발)를 차단하고 아세톤/DMF에 용해시켜 고압 충전의 안전성을 확보한다.',
        keywords: ['자체 분해폭발 방지', '화염 전파 차단', '용해 저장', '안전성 확보'],
        explanation: '앞의 객관식 문제(아세톤/DMF)와 한 묶음으로 외우면 필기·실기가 동시에 해결됩니다!',
        status: '/',
        history: [{ status: '/', at: now - 50000000 }],
        nextReviewAt: now - 200
      },
      {
        id: 'p_gas_5',
        certId: 'cert_gas_master',
        type: 'mcq',
        clusterId: 'cl_toxic',
        question: '독성가스인 염소(Cl2)가 누출되었을 때 제독제로 가장 적절한 것은?',
        choices: ['물(다량)', '가성소다(NaOH) 수용액', '희석 황산', '에탄올'],
        answer: '가성소다(NaOH) 수용액',
        keywords: ['염소(Cl2)', '가성소다(NaOH)', '중화 제독'],
        explanation: '암모니아(NH3)는 수용성이 매우 커서 물로 흡수, 염소(Cl2)·황화수소(H2S) 등 산성 가스는 가성소다(NaOH) 등 알칼리성 수용액으로 중화 제독합니다.',
        status: 'O',
        history: [{ status: '□', at: now - 300000000 }, { status: 'O', at: now - 86400000 }],
        nextReviewAt: now + 10 * 86400000
      }
    ],
    notes: [
      {
        id: 'n_gas_1',
        certId: 'cert_gas_master',
        type: 'why',
        title: '왜 아세틸렌은 압축해서 저장하지 않고 아세톤/DMF에 녹여서 저장하지?',
        body: '셀프 녹음에서 질문 포착됨 (예시)',
        answer: '아세틸렌(C2H2)은 분자 내 삼중결합 때문에 불안정해서 산소가 없어도 압력이 높아지면 스스로 분해하며 폭발(분해폭발)할 수 있어요. 그래서 다공성 물질로 화염 전파 공간을 잘게 쪼개고, 아세톤/DMF에 녹여 압력을 낮춰 안전하게 충전합니다.',
        createdAt: now - 43200000
      },
      {
        id: 'n_gas_2',
        certId: 'cert_gas_master',
        type: 'summary',
        title: '가스기능장 연소 · 제독 핵심 1줄 요약',
        body: '• 폭발범위 확대 조건: 온도↑ · 압력↑(일반) · 산소농도↑\n• 제독제: 암모니아(NH3) → 물 / 염소(Cl2)·황화수소(H2S) → 가성소다(NaOH)\n• 롤오버 방지: 밀도관리 · 상하부 주입분리 · 교반(순환)',
        answer: '',
        createdAt: now - 86400000
      }
    ],
    sessions: [
      {
        id: 's_gas_1',
        certId: 'cert_gas_master',
        mode: 'book',
        device: 'iPad',
        startedAt: now - 90000000,
        endedAt: now - 87300000,
        durationSec: 2700,
        events: []
      },
      {
        id: 's_gas_2',
        certId: 'cert_gas_master',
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
