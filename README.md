# CertStudy HQ (자격증 공부 사령부)

안드로이드폰 · 아이패드 · 윈도우 PC에서 앱처럼 설치해 쓰는 **실시간 AI 공부 동반자 PWA** 개발 프로젝트입니다.

## 바로 실행하기
```powershell
cd C:\Users\parki\.gemini\antigravity\scratch\cert-study-hq
node server.js
```
브라우저에서 `http://localhost:4173` 을 열면 바로 실행됩니다.

> **팁**: 폰/아이패드에서 테스트할 때는 같은 와이파이에서 PC IP(`http://<PC-IP>:4173`)로 접속하거나, GitHub Pages / Vercel 등에 정적 배포하면 바로 PWA 설치가 됩니다.

## 사령부 문서
- [PROJECT_PLAN.md](./PROJECT_PLAN.md) — 기획서, 데이터 스키마, 오더 백로그
- [AGENTS.md](./AGENTS.md) — 개발 규칙 및 파일 구조

## 오더 예시
- *"오더 2번 진행해 — Gemini API 연동 준비해줘"*
- *"문제 직접 추가 모달 만들어줘"*
- *"원클릭 기호에 '틀리고 다시 볼 것' 버튼도 추가해줘"*
- *"공부하기 화면에 화면 꺼짐 방지(Wake Lock) 넣어줘"*
