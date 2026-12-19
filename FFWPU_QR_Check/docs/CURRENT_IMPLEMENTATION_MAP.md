# 현재 구현 구조 — 디자인 작업 기준선

> 이 문서는 2026-12-19 기준으로 확인한 저장소 문서와 일부 핵심 파일을 바탕으로 작성했다. 전체 페이지·컴포넌트 소스의 완전한 코드 감사 결과는 아니다. 세부 페이지 동작과 CSS 선택자는 실제 수정 전에 추가 조사한다.

## 1. 프로젝트 구성

- 모노레포: npm workspaces.
- 웹 프로토타입: `apps/web-prototype`, React 19 + TypeScript + Vite.
- 공통 타입·유틸: `packages/shared-types`.
- DB 스키마: `backend/db/schema.sql`.
- 아키텍처 기준: `docs/architecture.md`.
- 코딩 규칙: `CLAUDE.md`.

## 2. 웹 앱 진입 구조

- `src/main.tsx`: 앱 시작점 및 스타일 로드.
- `src/app.tsx`: 라우팅, 공통 헤더, 접근성 스킵 링크, 설정, 페이지 lazy loading.
- 화면 모듈: pass, scanner, admin, print.
- 현재 라우트는 홈, 방문자 패스, 현장 스캐너, 관리자, 인쇄 화면을 포함한다.
- 방문자 패스·스캐너·관리자·인쇄 화면은 lazy import로 분리되어 있다.

## 3. 스타일·접근성 기반

- `src/styles.css`: 앱 전용 CSS, Light/Dark 토큰, 레이아웃, 버튼, 폼, 표, QR, 포커스, 반응형 스타일.
- 사이트 공통 CSS: `/root/colors.css`, `/root/font.css`, `/root/root.css`.
- `--csw_purple`를 브랜드 기준색으로 사용한다.
- `--font_scale`, `data-theme`, `data-font` 등 기존 사용자 설정이 존재한다.
- skip link, `:focus-visible`, `.a11y_txt`, `role=status`, 56px 기본 버튼, reduced-motion, 강제 색상 모드 관련 처리가 확인된다.
- `contrast.ts`: WCAG 대비 계산과 테마색 보정 함수 제공.

## 4. 상태·데이터

- `src/store/store.ts`: 브라우저 localStorage 중심의 프로토타입 상태 저장 및 탭 간 동기화.
- 현재 GitHub Pages 프로토타입은 실제 중앙 서버에 연결된 운영 서비스가 아니다.
- `backend/db/schema.sql`은 데이터베이스 구조 정의이며 웹 프로토타입과 실시간 연동 중이라고 간주하지 않는다.

## 5. 별도 레거시 프로토타입 주의

`FFWPU_QR_Check/prototype/`에는 HTML/JS 기반의 별도 프로토타입이 존재한다. 해당 프로토타입에는 `prototype/css/material.css`가 있으며 Material Design 3 Expressive 계열의 색·표면·둥근 모서리·반투명 효과와 Galaxy/One UI에서 관찰한 패턴을 혼합한 스타일이 적용되어 있다.

이 파일은 `apps/web-prototype/src/styles.css`와 별개다. 이번 디자인 전환의 직접 대상은 React 웹 프로토타입 전체다. 레거시 CSS를 그대로 복사하거나 React 앱의 One UI 공식 규격으로 간주하지 않는다. 두 프로토타입 간 기능 차이와 향후 유지 여부는 별도 조사한다.

## 6. 다음 코드 조사 대상

- 각 페이지 컴포넌트와 하위 컴포넌트 전체
- `src/components`의 공통 컴포넌트 및 dialog/announcer
- `src/store`와 prefs·theme 적용 흐름
- 라우터·페이지 제목 포커스 처리
- `vite.config.ts`, package scripts, 테스트 및 빌드 결과
- 현재 React 프로토타입의 실제 DOM 구조와 기존 CSS 클래스 사용량

## 7. 디자인 작업 전제

기존 구현을 기준으로 점진적으로 적용한다. 새 디자인 토큰을 도입하더라도 기존 CSS 변수와 소비처를 조사하고 매핑한 뒤 전환한다. 기능을 삭제하거나 데이터 구조·저장 로직을 변경하지 않는다.
