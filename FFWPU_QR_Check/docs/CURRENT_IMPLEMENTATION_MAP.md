# 현재 구현 구조 — 디자인 작업 기준선

> 2026-12-22: 예전 React 시제품(`apps/web-prototype`)과 빌드(`app/`)는 지웠습니다. 지금 화면은 `prototype/`, 서버는 `server/`입니다. 아래 내용 중 예전 앱에 관한 부분은 기록용입니다.

> 기준 브랜치 `docs/one-ui-design-system`. 2026-12-19 코드 조사 및 초기 토큰 브리지 반영 결과. 저장소 파일을 확인했으나 이 환경에서는 npm 빌드·브라우저·보조기기 테스트를 직접 실행하지 못했다. 통과 여부는 별도 검증 전까지 미확인이다.

## 1. 프로젝트 구성

- 모노레포: npm workspaces, Node.js `>=22`.
- 웹 프로토타입: `apps/web-prototype`, React 19 + TypeScript + Vite.
- 공통 타입·유틸: `packages/shared-types`.
- DB 스키마: `backend/db/schema.sql`.
- 아키텍처 기준: `docs/architecture.md`.
- 코딩 규칙: `CLAUDE.md`.

## 2. 진입·라우팅

- `src/main.tsx`: React 진입점. `styles.css` 다음에 `one_ui_tokens.css`를 불러온다.
- `src/app.tsx`: 라우팅, 공통 헤더, 스킵 링크, 설정, 상태 알림, 화면별 lazy loading.
- 페이지: `pages/home_page.tsx`, `pages/pass/`, `pages/scanner/`, `pages/admin/`.
- 인쇄 페이지: `pages/admin/print_tags_page.tsx`.
- 패스·스캐너·관리자·인쇄 페이지는 lazy import로 분리되어 있다.
- 현재 앱 경로는 홈, 방문자 패스, 현장 스캐너, 관리자 하위 탭, 인쇄를 포함한다.

## 3. 화면·컴포넌트 구성

### 방문자 패스
- `pass_page.tsx`: 패스 초기 진입·선택 분기.
- `pass_onboarding.tsx`: 등록·정보 찾기·언어 선택 흐름.
- `pass_view.tsx`: 패스 본 화면, QR, 출석 달력, 설정, 가족/보호자 관련 대화상자, 장소 QR 촬영, 생체 인증 관련 컴포넌트 연결.
- `welcome_panel.tsx`, `attendance_calendar.tsx`, `qr_code.tsx`, `biometric_setup.tsx` 등 공통 요소를 사용한다.

### 현장 스캐너
- `scanner_page.tsx`: 스캐너 상태·행사/장소 선택·결과·데모 흐름.
- `camera_scanner.tsx`: 카메라 프리뷰 및 QR 인식.
- `registration_wizard.tsx`: 현장 등록 흐름.
- `announcer.tsx`를 통한 상태 알림 사용.

### 관리자
- `admin_page.tsx`: 방문자·휴지통·항목·브랜딩·행사·감사 로그 탭.
- `visitors_tab.tsx`: 검색·필터·정렬·목록·수정.
- `trash_tab.tsx`: 삭제 항목 및 복구.
- `fields_tab.tsx`: 등록 항목 설정.
- `branding_tab.tsx`: 로고·테마·패스 표시 설정.
- `events_tab.tsx`: 장소·일회성 행사·일정·출석 로그 등.
- `audit_tab.tsx`: 감사 로그.
- `print_tags_page.tsx`: QR 명찰·스티커·장소 QR 인쇄.

### 공통 컴포넌트
- `modal_dialog.tsx`: 네이티브 `<dialog>`와 `showModal()` 기반.
- `announcer.tsx`: `role=status` 라이브 리전.
- `settings_layer.tsx`: 설정 펼침 레이어, Escape 및 바깥 클릭 닫기.
- `display_settings.tsx`: 글자 크기·테마 등 표시 설정.
- `use_page_title.ts`: 페이지 제목 포커스 처리.
- `icons.tsx`, `qr_code.tsx`, `reveal.tsx`, `theme_band.tsx` 등.

## 4. CSS·디자인 토큰

- `src/styles.css`: 앱 전용 공통 CSS. Light/Dark, 반응형, QR, 카메라, 표, 폼, 인쇄, 테마 띠, 달력, 온보딩 등 스타일 포함.
- 사이트 공통 CSS는 `index.html`에서 `/root/colors.css`, `/root/font.css`, `/root/root.css` 순으로 로드한다.
- `root/colors.css`: 색상과 `--csw_purple: #B03A9D` 등 브랜드 변수를 정의한다.
- `root/root.css`: `--space_*`, `--radius_*`, `--duration_*`, `--ease_*`, `--shadow_md` 등 공통 토큰을 정의한다.
- 앱 기본 스타일에는 `--bg_page`, `--bg_card`, `--text_main`, `--text_muted`, `--border_strong`, `--theme_bg` 등이 이미 있다.
- `src/one_ui_tokens.css`는 사이트 공통 토큰과 기존 앱 접근성 변수를 `--ui-*` 이름으로 연결하는 브리지다. 별도 색상 팔레트를 중복 생성하지 않는다.
- `main.tsx`가 이 브리지를 `styles.css` 다음에 로드한다.
- 초기 매핑은 body, header, card, button, input/select/textarea, focus, selected/pressed controls에 적용했다.
- `app.tsx`의 기본 주요 조작 색은 `get_accessible_contrast_color()`로 보정해 AAA 7:1 이상을 확보하도록 수정했다. `styles.css`에도 첫 렌더링용 보정 보라 `#933083` fallback을 지정했다. 원본 브랜드 `--csw_purple: #B03A9D`는 별도로 보존한다. 공통 대비 테스트 샘플에도 `#B03A9D`를 추가했으며 테스트 실행은 미완료다.
- 기존 `styles.css` 하단에는 이미 One UI 8 스타일을 참고한 컴포넌트 계층이 있다(카드, 알약 버튼, 선택 타일, segmented control, notice, 표 등).
- `src/one_ui_components.css`는 기존 계층의 `--surface_container`, `--choice_on_bg`, `--radius_card` 등의 변수를 신규 `--ui-*` 토큰에 연결한다. 두 번째 디자인 계층을 중복해서 덧씌우지 않는다.
- reduced-motion 환경에서는 환영 애니메이션·confetti 및 공통 전환을 제거하도록 보강했다.
- 모바일(48rem 이하)에서는 기존 네 개의 주 탐색 링크를 safe-area를 고려한 하단 고정 내비게이션으로 배치한다. 링크 URL과 `aria-current` 로직은 유지한다.
- 위 변경은 표현 계층에 한정되며 페이지별 세부 레이아웃 전환과 실제 브라우저 렌더링 검증은 남아 있다.

## 5. 접근성 관련 구현 확인

- 공통 앱에 skip link와 main landmark가 있다.
- 라우트 변경 시 페이지 제목으로 초점을 이동한다.
- `ModalDialog`는 네이티브 `<dialog>`의 modal 동작을 사용하고 닫힐 때 이전 초점으로 복귀한다.
- `Announcer`는 `role=status` 라이브 리전을 제공한다.
- 입력 폼은 label·fieldset·legend·오류 설명 연결 패턴을 사용한다.
- 관리자 목록은 caption·table header·aria-sort를 사용하는 부분이 확인된다.
- QR은 별도 컴포넌트로 렌더링되고 CSS에서 흰색 바탕·검정 QR 영역을 유지한다.
- 기본 버튼·입력은 56px 높이이며 `.btn_small`은 44px 높이다.
- `prefers-reduced-motion`, `forced-colors`, 글자 배율 및 `.reflow` 처리가 일부 존재한다.
- 기존 One UI 스타일 계층의 주석은 One UI 8 참고라고 명시한다. 최신 One UI 공개 원칙에 맞는지 실제 Galaxy 화면과 대조해 단계적으로 갱신하되, 확인하지 않은 버전을 공식 규격처럼 표기하지 않는다.
- 주의: SettingsLayer는 비모달 레이어다. 디자인 변경 시 임의로 modal/focus trap으로 바꾸지 말고 현재 의도와 키보드 흐름을 확인한다.

## 6. 상태·데이터·실행 스크립트

- `src/store/store.ts`: 프로토타입 상태 관리 및 브라우저 저장·탭 동기화.
- `src/store/prefs.ts`: 글자 크기, 색상 모드, 글꼴, 패스 선택, 자동 열기, 진동, 스캐너 설정 등 기기 보기 설정.
- 웹 프로토타입은 현재 localStorage 중심의 시제품이며 운영용 중앙 서버와 실시간 연결된 것으로 간주하지 않는다.
- `backend/db/schema.sql`은 DB 구조 정의이며 프론트엔드 연동 완료를 의미하지 않는다.
- 루트 `npm test`는 `packages/shared-types`의 테스트만 실행한다.
- 루트 `npm run typecheck`도 공통 타입 패키지의 typecheck를 실행한다.
- 웹 앱 타입 검사: `npm run typecheck --workspace apps/web-prototype`.
- 웹 앱 빌드: 루트 `npm run build` 또는 `npm run build --workspace apps/web-prototype`. 웹 앱 build 스크립트는 TypeScript 검사 후 Vite 빌드를 실행한다.
- 웹 앱 전용 test script는 현재 `apps/web-prototype/package.json`에서 확인되지 않았다.

## 7. 크로스브라우저 기준

- Vite build target: `es2022`, `safari16`, `chrome111`, `firefox114`, `edge111`.
- 실제 지원 선언은 Samsung Internet 및 실제 기기에서 카메라·CSS fallback 검증 후 확정한다.
- CSS에 `:has()`, `light-dark()`, `100dvh`, `backdrop-filter` 등 기능이 포함되어 있으므로 fallback과 실제 브라우저 검증이 필요하다.
- IE는 지원 대상이 아니다.

## 8. 레거시 HTML 프로토타입

`FFWPU_QR_Check/prototype/`는 React 앱과 별도인 HTML/JS 프로토타입이다. 해당 `prototype/css/apple.css`(iOS 기준)를 React 앱 스타일로 그대로 복사하지 않는다. 두 구현의 기능 차이와 유지 여부는 별도 판단한다.

## 9. 다음 작업

1. 초기 토큰 브리지·공통 스타일의 빌드·렌더링 확인.
2. 공통 헤더·탐색·페이지 제목·카드·폼·버튼·탭·다이얼로그의 세부 상태 정리.
3. 방문자 패스의 QR 우선 레이아웃.
4. 스캐너의 카메라 우선 레이아웃.
5. 관리자 테이블·필터·모바일 재배치.
6. 접근성·기능 회귀 및 지원 브라우저 실기기 검증.

모든 단계에서 기능과 저장 구조는 보존하고 디자인 표현 계층을 중심으로 변경한다.
