# AGENTS.md — CertStudy HQ 개발 규칙

이 저장소에서 개발 오더를 수행할 때는 아래 원칙을 따릅니다.

## 프로젝트 위치 & 실행
- 루트: `C:\Users\parki\.gemini\antigravity\scratch\cert-study-hq`
- 의존성 없이 바로 실행 가능한 **PWA (HTML/CSS/ES Modules)** 구조입니다.
- 로컬 서버 실행: `node server.js` (기본 `http://localhost:4173`)
- PowerShell 환경에서는 `npm` 대신 `npm.cmd`를 사용합니다 (필요 시).

## 파일 구조
- `index.html`: 5탭 레이아웃, 실시간 세션 미니 바, AI 선생님 드로어
- `styles.css`: 반응형 디자인 시스템 (모바일 하단 탭 / 태블릿·PC 사이드바)
- `js/store.js`: 상태 관리, `localStorage` 영속화, 기호 정의(`STATUS_DEFS`), 기기 감지, 복습 스케줄러, 샘플 데이터
- `js/ai-adapter.js`: AI 선생님 어댑터 (현재 로컬 시뮬레이션 — 추후 Gemini/OpenAI 연동 시 이 파일만 교체)
- `js/app.js`: UI 렌더링, `공부하기` 실시간 세션(타이머·녹음·사진·메모·타임라인), 원클릭 기호 전환, 이벤트 바인딩
- `manifest.webmanifest`, `sw.js`, `icon.svg`: PWA 설치 및 캐시
- `server.js`: 의존성 0개 정적 서버
- `PROJECT_PLAN.md`: 살아있는 기획서 및 오더 백로그

## 도메인 규칙
1. **`□`는 "이해함"** (다시 풀어도 맞힐 수 있는 상태, `O`와 유사). `V → □` 전환이 핵심 학습 진전입니다.
2. **기호 버튼**은 설명 문구를 길게 붙이지 않고 **기호 중심 원클릭** UI를 유지합니다.
3. **`공부하기` 세션**은 다른 탭으로 이동해도 절대 끊기지 않고 상단/하단 **미니 바**로 유지되어야 합니다.
4. **통계**는 추상적인 집중도 점수 대신 **기기 × 공부 모드 × 실공부시간**을 정확히 집계합니다.
5. **AI 호출**은 항상 `js/ai-adapter.js` 경계를 통해 호출합니다.
6. 기능 추가/구조 변경 후에는 `PROJECT_PLAN.md`의 오더 백로그 상태를 함께 업데이트합니다.
