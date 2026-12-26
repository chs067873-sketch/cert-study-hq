const STORAGE_KEY = 'certstudy_hq_state_v3';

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
    activeCertId: 'cert_gas_practical',
    certifications: [
      { id: 'cert_gas_practical', name: '가스기능장 실기', examDate: futureDate, hasEssay: true }
    ],
    clusters: [
      {
        id: 'cl_calc',
        certId: 'cert_gas_practical',
        title: '계산 · 연소 · 저장능력',
        summary: '식·단위까지 정확히 써야 득점! 이론공기량, 저장능력, 충전량, 폭발위험도·르샤틀리에'
      },
      {
        id: 'cl_gov',
        certId: 'cert_gas_practical',
        title: '정압기 · 안전장치 · 설비',
        summary: '정압기 출구 안전장치, 안전밸브, 긴급차단장치 등 설치 기준과 기능'
      },
      {
        id: 'cl_tank',
        certId: 'cert_gas_practical',
        title: '저장탱크 · 이상현상 · 용기',
        summary: 'LNG 롤오버, BLEVE, 아세틸렌 다공성 물질, 수소취성 등 원인과 방지대책'
      },
      {
        id: 'cl_pipe',
        certId: 'cert_gas_practical',
        title: '배관 시공 · 전기방식 · 검사',
        summary: '전기방식(외부전원/희생양극), PE배관 융착, 비파괴시험(RT/UT) 핵심 기준'
      },
      {
        id: 'cl_toxic',
        certId: 'cert_gas_practical',
        title: '독성가스 · 검지 · 작업형 실무',
        summary: '제독제 매칭, 가스누출검지경보기 설치위치, 부취제 조건, 역화·선화'
      }
    ],
    problems: [
      {
        id: 'p_gp_1',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_calc',
        question: '[계산] 메탄(CH4) 1Sm³를 완전연소시키는 데 필요한 이론산소량(Sm³)과 이론공기량(Sm³)을 풀이식과 함께 구하시오.',
        choices: [],
        answer: 'CH4 + 2O2 → CO2 + 2H2O 이므로 이론산소량 = 2 Sm³, 이론공기량 = 2 / 0.21 ≈ 9.52 Sm³',
        keywords: ['CH4+2O2', '이론산소량 2', '0.21', '9.52'],
        explanation: '반응식 계수가 부피비! 산소 2Sm³가 필요하고 공기 중 산소 비율 21%(0.21)로 나누면 이론공기량이 됩니다. 단위(Sm³) 필수!',
        status: 'V',
        history: [{ status: 'V', at: now - 86400000 }],
        nextReviewAt: now - 1000
      },
      {
        id: 'p_gp_2',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_calc',
        question: '[계산] 폭발하한계(L)가 2%, 폭발상한계(U)가 10%인 가연성 가스의 폭발위험도(H)를 구하시오.',
        choices: [],
        answer: 'H = (U - L) / L = (10 - 2) / 2 = 4',
        keywords: ['(U-L)/L', '위험도 4', '단위 없음'],
        explanation: '분모는 반드시 하한계(L)! L이 작을수록, 범위(U-L)가 넓을수록 위험도 H가 커집니다. (예: 아세틸렌·수소는 매우 큼)',
        status: '□',
        history: [{ status: 'V', at: now - 200000000 }, { status: '□', at: now - 36000000 }],
        nextReviewAt: now + 3 * 86400000
      },
      {
        id: 'p_gp_3',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_calc',
        question: '[공식] 고압가스 안전관리법상 ① 액화가스 저장탱크 저장능력(W)과 ② 압축가스 저장능력(Q), ③ 용기 충전량(G) 산정식을 쓰시오.',
        choices: [],
        answer: '① 액화가스 저장능력: W = 0.9 × d × V (kg) / ② 압축가스 저장능력: Q = (10P + 1) × V (Nm³) / ③ 용기 충전량: G = V / C (kg)',
        keywords: ['W=0.9dV', 'Q=(10P+1)V', 'G=V/C'],
        explanation: '저장탱크의 액화가스 비중(d)은 상용온도 비중, 용기 충전상수(C)는 액화가스 종류별로 법령에 규정된 값입니다. 압력 P는 MPa 기준!',
        status: 'V',
        history: [{ status: 'V', at: now - 60000000 }],
        nextReviewAt: now - 900
      },
      {
        id: 'p_gp_4',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_calc',
        question: '[공식/원리] 혼합가스 폭발하한계를 구하는 르샤틀리에(Le Chatelier) 식과 적용 전제조건 2가지를 쓰시오.',
        choices: [],
        answer: '100/L = V1/L1 + V2/L2 + ... (단, V1+V2+...=100) / 전제: 각 성분 간 화학반응이 없을 것, 발열량·성질이 유사할 것 (불활성 가스 다량 혼합 시 오차 증가)',
        keywords: ['100/L', 'V1/L1', '화학반응 없음', '발열량 유사'],
        explanation: '계산 문제로 나오면 분수 역수 취하는 것(마지막에 100 ÷ 합계)을 가장 많이 실수하므로 주의하세요!',
        status: '△',
        history: [{ status: '/', at: now - 150000000 }, { status: '△', at: now - 40000000 }],
        nextReviewAt: now - 700
      },
      {
        id: 'p_gp_5',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_gov',
        question: '[서술] 도시가스 정압기 가스출구 측에 설치하는 안전장치 종류 3가지를 쓰시오.',
        choices: [],
        answer: '이상압력 통보장치, 안전밸브(방출밸브), 긴급차단장치(SSV/차단밸브)',
        keywords: ['이상압력 통보장치', '안전밸브', '긴급차단장치'],
        explanation: '출구 압력이 비정상으로 상승하면 ① 경보(통보) → ② 과압 방출(안전밸브) → ③ 그래도 안 되면 차단(긴급차단장치) 순서로 이해하면 바로 외워집니다.',
        status: '/',
        history: [{ status: '/', at: now - 50000000 }],
        nextReviewAt: now - 600
      },
      {
        id: 'p_gp_6',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_gov',
        question: '[서술] 안전밸브의 종류 2가지(작동 원리 기준)와 설치 시 주의사항을 쓰시오.',
        choices: [],
        answer: '스프링식, 파열판식 (또는 가용전식, 파이롯트식) / 주의: 분출구는 안전한 장소로 유도, 하류측 차단밸브 설치 금지(보수용 인터록 제외), 설정압력은 설계압력 이하',
        keywords: ['스프링식', '파열판식', '설계압력 이하', '안전한 장소 유도'],
        explanation: '부식성·고점도·급격한 압력상승 가스는 파열판식(또는 스프링식 직렬 조합)을 사용합니다.',
        status: '△',
        history: [{ status: '△', at: now - 40000000 }],
        nextReviewAt: now - 400
      },
      {
        id: 'p_gp_7',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_tank',
        question: '[서술] LNG 저장탱크에서 발생하는 롤오버(Rollover) 현상의 원인과 방지대책 3가지를 쓰시오.',
        choices: [],
        answer: '원인: 밀도·온도가 다른 LNG의 층상화 후 하층 과열로 급격히 상하 역전·대량 BOG 발생 / 방지: 밀도 관리(동일 조성 저장), 상·하부 주입 분리, 순환 펌프 교반, 온도·밀도 모니터링',
        keywords: ['층상화', '하층 과열', '대량 BOG', '교반', '상하부 주입 분리'],
        explanation: '원인은 "밀도차 층상화" 하나! 방지책은 모두 층상화를 막고 깨뜨리는 방법(교반, 주입구 분리, 밀도·온도 감시)으로 연결하세요.',
        status: 'V',
        history: [{ status: 'V', at: now - 70000000 }],
        nextReviewAt: now - 800
      },
      {
        id: 'p_gp_8',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_tank',
        question: '[서술] 아세틸렌 용기에 다공성 물질과 아세톤(또는 DMF)을 충전하는 이유를 쓰시오.',
        choices: [],
        answer: '고압 아세틸렌의 자체 분해폭발을 방지하기 위해, 다공성 물질로 미세 공간을 만들어 화염 전파를 차단하고 아세톤/DMF에 용해시켜 안전하게 저장한다.',
        keywords: ['자체 분해폭발 방지', '화염 전파 차단', '아세톤', 'DMF', '용해 저장'],
        explanation: '삼중결합이라 산소가 없어도 고압에서 분해폭발하는 성질 때문에 "다공성(공간 쪼개기) + 용제(녹여 압력 낮추기)" 2중 안전을 씁니다.',
        status: '/',
        history: [{ status: '/', at: now - 55000000 }],
        nextReviewAt: now - 500
      },
      {
        id: 'p_gp_9',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_tank',
        question: '[서술] BLEVE(비등액체 팽창증기 폭발)의 정의와 방지대책을 2가지 이상 쓰시오.',
        choices: [],
        answer: '정의: 인화성 액화 저장탱크가 외부 화재 등으로 가열되어 내부 액체가 과열 비등하고 용기 파열과 동시에 급격히 증기화·폭발하는 현상 / 방지: 살수장치(냉각), 방호벽·방류둑, 내화피복, 안전밸브·플레어스택',
        keywords: ['과열 비등', '용기 파열', '살수장치', '내화피복', '방류둑'],
        explanation: '핵심은 "외부 가열 → 액체 과열 → 탱크 파열 → 파이어볼"! 방지책은 탱크를 식히거나(살수) 열을 막는 것(내화피복).',
        status: '△',
        history: [{ status: '△', at: now - 30000000 }],
        nextReviewAt: now - 300
      },
      {
        id: 'p_gp_10',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_tank',
        question: '[서술] 수소취성(Hydrogen Embrittlement)의 발생 원인과 방지대책 2가지를 쓰시오.',
        choices: [],
        answer: '원인: 고온·고압 수소가 강재 내부로 침투해 탄소와 반응(메탄 생성)하거나 격자 내 축적되어 금속이 취화(균열·파괴)되는 현상 / 방지: Cr-Mo강 등 내수소강 사용, 열처리(탈수소), 운전 온도·압력 관리',
        keywords: ['수소 침투', '탄소 반응', '취화', 'Cr-Mo강', '탈수소'],
        explanation: '일반 탄소강을 쓰면 수소가 철 속 탄소를 뜯어가 메탄(CH4) 가스로 부풀려 균열을 냅니다. 그래서 합금강(Cr-Mo강)을 씁니다!',
        status: '□',
        history: [{ status: 'V', at: now - 180000000 }, { status: '□', at: now - 20000000 }],
        nextReviewAt: now + 4 * 86400000
      },
      {
        id: 'p_gp_11',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_pipe',
        question: '[서술] 매설 배관의 전기방식(Cathodic Protection) 공법 2가지를 쓰고 특징을 간단히 비교하시오.',
        choices: [],
        answer: '1) 희생양극법: 배관보다 이온화 경향이 큰 금속(Mg, Zn, Al)을 연결해 양극이 대신 부식됨(외부 전원 불필요, 유지관리 쉬움) / 2) 외부전원법: 직류전원장치(정류기)로 배관을 음극화(대전류 가능, 장거리 유리, 타 시설 간섭 주의)',
        keywords: ['희생양극법', 'Mg/Zn/Al', '외부전원법', '정류기', '간섭'],
        explanation: '"희생양극 = 배터리처럼 소모(Mg·Zn·Al)", "외부전원 = 직류 전기로 강제 보호(장거리·대전류)"로 대비해서 기억하세요.',
        status: '/',
        history: [{ status: '/', at: now - 45000000 }],
        nextReviewAt: now - 350
      },
      {
        id: 'p_gp_12',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_pipe',
        question: '[서술] 가스 용접부 비파괴시험 중 방사선투과시험(RT)과 초음파탐상시험(UT)의 특징 및 장점을 쓰시오.',
        choices: [],
        answer: 'RT: X선/γ선으로 내부 결함을 필름에 영상 기록(영구 보존, 내부 결함 판정 쉬움, 방사선 피폭 주의) / UT: 초음파 반사파로 내부 결함 검출(두꺼운 판 가능, 인체 무해, 숙련도 요구)',
        keywords: ['RT', '영상 기록', 'UT', '초음파 반사파', '두꺼운 판'],
        explanation: '내부 결함을 찾는 대표 2종! RT는 "사진으로 남김(피폭 주의)", UT는 "소리 반사(두꺼운 부재·안전)".',
        status: 'O',
        history: [{ status: '□', at: now - 250000000 }, { status: 'O', at: now - 86400000 }],
        nextReviewAt: now + 10 * 86400000
      },
      {
        id: 'p_gp_13',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_toxic',
        question: '[단답/서술] 대표 독성가스 3종(암모니아 NH3, 염소 Cl2, 황화수소 H2S)의 제독제를 각각 쓰시오.',
        choices: [],
        answer: '암모니아(NH3): 다량의 물 / 염소(Cl2): 가성소다(NaOH) 수용액 / 황화수소(H2S): 가성소다(NaOH) 수용액 (또는 탄산소다)',
        keywords: ['NH3 물', 'Cl2 가성소다', 'H2S 가성소다'],
        explanation: '염기성·수용성 큰 암모니아(NH3)는 "물"로 흡수, 산성 독성가스(Cl2, H2S)는 알칼리(NaOH)로 중화!',
        status: 'O',
        history: [{ status: 'O', at: now - 86400000 }],
        nextReviewAt: now + 12 * 86400000
      },
      {
        id: 'p_gp_14',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_toxic',
        question: '[서술] 가스누출검지경보기 설치 시 공기보다 가벼운 가스(LNG)와 무거운 가스(LPG)의 검지부 설치 위치를 구분해 쓰시오.',
        choices: [],
        answer: 'LNG(공기보다 가벼움): 천장면에서 30cm 이내 / LPG(공기보다 무거움): 바닥면에서 30cm 이내',
        keywords: ['천장 30cm', '바닥 30cm', 'LNG', 'LPG'],
        explanation: '작업형·필답형 단골! "가벼운 LNG는 천장(30cm 이내), 무거운 LPG는 바닥(30cm 이내)" 숫자 30cm 반드시 기억!',
        status: 'O',
        history: [{ status: 'O', at: now - 86400000 }],
        nextReviewAt: now + 14 * 86400000
      },
      {
        id: 'p_gp_15',
        certId: 'cert_gas_practical',
        type: 'essay',
        clusterId: 'cl_toxic',
        question: '[서술] 가스 연소 시 역화(Flashback)와 선화(Lift-off)의 차이점과 방지대책 2가지를 쓰시오.',
        choices: [],
        answer: '역화: 연소속도 > 분출속도일 때 불꽃이 버너 내부로 역류 / 선화: 분출속도 > 연소속도일 때 불꽃이 버너에서 떨어져 꺼짐 / 방지: 적정 가스압력·분출속도 유지, 염공 크기·1차 공기량 적정 조절',
        keywords: ['연소속도>분출속도', '분출속도>연소속도', '압력 조절', '1차 공기량'],
        explanation: '부등호만 기억하면 끝! 불이 안으로 빨려 들어옴(역화: 연소>분출), 불이 날아감(선화: 분출>연소).',
        status: '△',
        history: [{ status: '△', at: now - 25000000 }],
        nextReviewAt: now - 200
      }
    ],
    notes: [
      {
        id: 'n_gp_1',
        certId: 'cert_gas_practical',
        type: 'why',
        title: '왜 폭발위험도(H) 공식에서 분모가 상한계(U)가 아니라 하한계(L)지?',
        body: '셀프 녹음에서 질문 포착됨 (예시)',
        answer: '하한계(L)가 낮다는 건 아주 적은 양의 가스만 새어 나와도 바로 폭발할 수 있다는 뜻이에요. 분모에 L을 두어야 "적은 누출로도 폭발하는 위험한 가스일수록" 위험도 숫자가 크게 튀도록 평가할 수 있습니다.',
        createdAt: now - 43200000
      },
      {
        id: 'n_gp_2',
        certId: 'cert_gas_practical',
        type: 'summary',
        title: '가스기능장 실기 계산 · 숫자 핵심 요약',
        body: '• 이론공기량 = 이론산소량 ÷ 0.21 (Sm³)\n• 폭발위험도 H = (U - L) / L\n• 액화가스 저장능력 W = 0.9 × d × V / 압축가스 Q = (10P + 1) × V / 충전량 G = V / C\n• 검지경보기: LNG 천장 30cm 이내 / LPG 바닥 30cm 이내\n• 제독제: NH3 → 물 / Cl2·H2S → 가성소다(NaOH)',
        answer: '',
        createdAt: now - 86400000
      }
    ],
    sessions: [
      {
        id: 's_gp_1',
        certId: 'cert_gas_practical',
        mode: 'book',
        device: 'iPad',
        startedAt: now - 90000000,
        endedAt: now - 87300000,
        durationSec: 2700,
        events: []
      },
      {
        id: 's_gp_2',
        certId: 'cert_gas_practical',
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
