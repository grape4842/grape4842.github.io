# CLAUDE.md — 코드 작성 규칙

현재 화면은 `prototype/`(빌드 없는 HTML/CSS/JS), 서버는 `server/`(Cloudflare Worker + D1)이다. 설계는 `docs/architecture.md`(예전 React 앱 부분은 기록용), DB는 `backend/db/schema.sql`, 공통 로직은 `packages/shared-types`가 기준이다.

**화면 작업(HTML·CSS·화면 JS·문구·아이콘)을 시작할 때마다 `.claude/skills/qr-check-apple-design/SKILL.md`를 먼저 읽고 따른다.** 애플 원본 기준과 사용자가 정한 예외가 있다. 같은 대화에서 이미 읽었으면 다시 읽지 않아도 되지만, 대화가 요약된 뒤에는 다시 읽는다.

## 반드시 지킬 것
- **공통 로직 재사용**: 조사·대비·CSV·로고 처리·항목 정렬은 `@qr-attendance/shared-types`에서 가져온다. 앱 안에서 다시 구현하지 않는다. 빌드가 없어 가져올 수 없는 `prototype/`만 예외로, 이미 있는 `prototype/js/`의 함수를 쓰고 규칙을 `shared-types`와 같게 유지한다.
- **명명**: 변수·함수·파일은 snake_case. React 컴포넌트 이름만 PascalCase(프레임워크 요구).
- **테스트**: `shared-types`에 함수를 추가·변경하면 `tests/`에 케이스를 추가하고 `npm test`, `npm run typecheck` 통과 후 마친다. `server/`를 바꾸면 `server/`에서 같은 두 명령을 실행한다.
- **레퍼런스 HTML(`docs/reference-ui/`)**: 화면 흐름 참고용. 코드를 복사하지 않는다 (문법 오류·XSS·잘못된 대비 계산 포함).

## 접근성 (WCAG 2.2 AAA 목표, 최소 AA)
- 화면 모양은 애플 원본(iOS 27 UI Kit)이 다른 규칙보다 앞선다(2026-12-26 결정). 글자 크기·보조 글자 60%(다크 70%)·입력 칸 테두리 없음도 원본대로 두고, 크게 보기는 글자 크기 설정과 확대로 돕는다. 설정의 「대비 높이기」나 기기의 대비 증가(`prefers-contrast: more`)를 켜면 `html[data-contrast="more"]`가 붙고 글자·아이콘 대비는 7:1 이상이어야 한다. 색은 `css/tokens.css`의 그 묶음에서만 바꾼다.
- 테마 색(`--csw_purple`과 파생 색)은 애플 파랑·초록으로 바꾸지 않는다. 테마 색은 `get_accessible_contrast_color()` 결과의 `background_hex`/`foreground_hex`만 사용.
- 치수는 애플 원본(iOS 27 UI Kit)을 그대로 따른다: 큰 버튼 50, 입력 칸·목록 행 52, 알림창 버튼 48·간격 8, 메뉴 항목 40, 툴바 버튼 44. 나란한 버튼 간격은 12(HIG). 값은 `css/tokens.css`, 대조표는 `docs/decisions_ios_demo.md`.
- 모든 입력에 연결된 `<label>`. 선택 버튼 그룹은 `fieldset` + `legend`, 상태는 라디오 또는 `aria-pressed`.
- 상태 변화(저장·삭제·스캔 완료)는 `role="status"`로 알림. 확인이 필요한 삭제는 대화상자.
- 언어 변경 시 `<html lang>`도 변경. 이모지 아이콘은 `aria-hidden="true"`.
- QR 영역은 다크 모드에서도 `#fff` 배경 + `#000` 모듈. `role="img"` + 이름이 포함된 `aria-label`.
- `prefers-reduced-motion: reduce`이면 애니메이션 대신 정적 체크 + 짧은 페이드.
- 확대 200%·글자 크기 175%에서 가로 스크롤·겹침·포커스 가림 없음. 130% 이상은 1열.

## CSS
- 글자 크기는 rem/% 기반(브라우저 글자 크기 설정 존중). px 고정 금지.
- 글자 단계는 애플 원본: 본문 17, 행 설명 15, 묶음 설명·세그먼트·요일 13, 툴바 부제목 12, 탭 바 10.
- 나란한 버튼은 묶는 칸(`.button_row`·`.inline_button_row`·`.pass_actions` 등)의 `gap: var(--button_gap)`으로만 띄운다. 버튼 자체에 margin을 주지 않는다. 값은 `css/tokens.css` 한 곳에서 바꾼다.
- 글자 단계(`--text_*`)·높이(`--ios_touch_min`·`--ios_row_min`·`--qr_button_height`)·모서리(`--ios_radius_*`·`--apple_radius_*`)·안쪽 여백과 칸 사이(`--space_1`~`--space_8`, 숫자×4px, `--space_1_5`·`_2_5`·`_3_5`는 6·10·14)는 숫자 대신 이름으로 쓴다. CSS를 바꾸면 `npm run check:design`을 통과시킨다.
- 부품 모양을 바꿀 때는 파일 끝에 덮어쓰는 규칙을 더하지 말고 그 부품의 원래 규칙을 고친다.
- 관리자 목록·표의 버튼은 `js/admin.js`의 `row_actions(부모)` 묶음에 넣는다.
- 단위: 0.25rem(4px) 미만은 px, 그 외는 0.25rem 간격의 rem. 애플 원본 치수(6·10·14·34·38·46·50·58 등)는 예외로 원본 그대로 쓴다.
- 한·중·일 `word-break: keep-all`, 영문 `overflow-wrap: anywhere`. 고정 `height` 대신 `min-height`.

## 크로스 브라우징
- PC·태블릿·모바일, Android·iOS의 Safari, Chrome, Firefox, Edge, Samsung Internet. IE 제외.

## 보안·개인정보
- 사용자 입력은 항상 이스케이프 (`dangerouslySetInnerHTML` 금지).
- CSV는 `build_csv()`/`build_profile_csv()`만 사용 (수식 주입 방지 포함).
- 삭제는 Soft Delete(`deleted_at`). CSV 다운로드·수정·삭제·복구·QR 재발급은 감사 로그에 기록(개인정보 원문 제외).
- QR에는 `qr_token`만 담는다. 이름·전화번호 금지.
- 연락처는 `normalize_phone_number()`로 E.164 변환 후 저장. 목록은 `mask_phone_display()`, 상세 화면(manager 이상)에서만 전체 번호. 스캐너 앱·출석 스냅샷·기본 CSV에는 포함하지 않는다(CSV 포함은 옵션 + 감사 로그).
- 기기 모델명은 앱이 OS에서 읽은 값만 저장(Android `Build.MODEL`, iOS `utsname.machine`). 광고 ID·IMEI 등 기기 고유번호는 수집하지 않는다.

## 어디서나(클라우드 포함) 일하는 방법
- 답변·보고는 한국어. 기능과 UI는 공용 부품 하나로 만들고 같은 것을 두 벌 만들지 않는다. CSS 길이는 rem 0.25 간격, 그보다 작으면 px.
- 준비: `npm ci`, `server/`에서도 `npm ci`. 클라우드에는 Playwright가 이미 있고, 없으면 `npm install --no-save playwright`.
- 화면 시험: `node prototype/tests/requests-smoke.mjs`, `visited-link-smoke.mjs`, `controls-ios-smoke.mjs`, `design-spec-smoke.mjs`(`TEST_BROWSER=chromium`, `TEST_DESIGN=apple|one_ui|mac`).
- 자동 시험은 Node 22.14.0으로 돈다. 서버 시험도 같은 버전으로 돌리고, SQL 자리 표시는 `?1` 대신 `?`를 쓴다.
- 시험은 고친 부분 한 번, 전체는 마지막에 한 번. 통과한 것은 다시 돌리지 않는다.
- 배포: 서버를 바꿨으면 `server/`에서 `npx wrangler deploy`를 먼저, 그다음 master에 병합·푸시. 반영 확인은 한 번만 한다.
- 컴퓨터가 필요한 일: 서버 배포(Cloudflare 로그인이 그 컴퓨터에만 있을 때), 로그인된 크롬·피그마, NVDA, 프린터.
- 비밀 값은 저장소와 채팅에 적지 않는다. 운영 DB에 시험 자료를 만들지 않는다.
