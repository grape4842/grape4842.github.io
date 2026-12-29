# QR 출석 웹 시제품

빌드 도구와 프레임워크 없이, 브라우저에서 바로 열리는 순수 HTML/CSS/JS 시제품입니다.
파일을 텍스트 에디터로 열어 바로 고칠 수 있습니다.

## 실행 위치 (중요)

이 앱은 사이트 공통 파일을 새로 만들지 않고, 저장소 `root/` 폴더의 기존 파일을
그대로 불러옵니다. 불러오는 순서는 `colors.css` → `font.css` → `root.css` →
이 앱의 `css/app.css`(입구 한 파일) 입니다. `app.css`가 `css/tokens.css` → `css/base.css` →
`css/components/*.css`를 정해진 순서로 불러옵니다.

HTML의 경로는 배치 위치 `FFWPU_QR_Check/prototype/` 기준 상대 경로
(`../../root/colors.css` 등)입니다. 그래서 이 폴더만 따로 복사해 열면 공통
CSS를 찾지 못해 색과 글꼴과 본문 너비가 깨집니다. 로컬에서 확인할 때는
저장소 구조 그대로 복사해 여세요. 즉 저장소 루트 아래에 `root/` 폴더와
`FFWPU_QR_Check/prototype/` 폴더가 함께 있는 상태에서
`FFWPU_QR_Check/prototype/index.html`을 열거나, 저장소 루트에서
`python3 -m http.server 8765` 후
`http://127.0.0.1:8765/FFWPU_QR_Check/prototype/`를 여세요.

## 파일 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 첫 화면 |
| `visitor.html` | 방문자 패스 (QR, 출석 도장) |
| `scanner.html` | 현장 스캐너 (시험 스캔, 카메라) |
| `admin.html` | 관리자 명단, 등록, CSV |
| `settings.html` | 설정 목록 (항목을 누르면 항목별 페이지로 이동) |
| `settings_language.html` `settings_font_size.html` `settings_font_family.html` `settings_theme.html` `settings_access.html` | 설정 항목별 페이지 (언어, 글자 크기, 글꼴, 화면 모드·대비, 편의 설정) |
| `../../root/colors.css` `../../root/font.css` `../../root/root.css` | 사이트 공통 파일 (저장소 `root/` 폴더, 이 앱에서 수정하지 않음) |
| `css/app.css` | 앱 CSS 입구. 모든 화면이 이 파일 하나만 불러오고, 아래 파일들을 순서대로 `@import` 함 |
| `css/tokens.css` | 공통 값(색·모서리·그림자·글자 크기 등 `:root` 변수) |
| `css/base.css` | 클래스 없는 전체 규칙(body, 초점 표시, 움직임 줄이기 등) |
| `css/components/*.css` | 컴포넌트 하나 = 파일 하나 (머리말·탭 바·버튼·입력·선택지·설정 목록·카드·패스·표·대화상자·관리자·스캐너·인쇄·달력·도장 고르기·국기·테마 색 견본 등 30개) |
| `css/font_names.css` | 글꼴 고르기 화면 전용 |
| `admin_src/` | 관리자 기능 화면 27개의 원본(공통 틀·섹션·화면 목록). `npm run build:admin`으로 `admin_*.html`을 만듦 |
| `js/config.js` | 기관 이름, 서버 주소 (한 곳) |
| `js/include.js` | 공통 영역 한 곳: 건너뛰기 링크, 헤더, 공통 메뉴, 푸터 마크업 |
| `js/common.js` | 언어·글자 크기·화면 모드 적용, 일본어 문구 |
| `js/store.js` | 데모 데이터, 출석 판정, CSV |
| `js/qr.js` | QR 생성 |
| `js/visitor.js` `js/scanner.js` `js/admin.js` `js/settings.js` | 화면별 동작 |
| `server/` | Cloudflare Workers + D1 서버 코드와 배포 안내 (그대로 둠) |

공통 영역(건너뛰기 링크, 헤더, 공통 메뉴, 푸터)은 `js/include.js` 한 곳에만
있습니다. 각 `.html` 파일에는 자리 표시 요소
(`<div data-include="header"></div>`, `<div data-include="footer"></div>`)만 있고,
`include.js`가 그 자리에 마크업을 넣어 줍니다. fetch를 쓰지 않으므로 파일을
더블클릭해 `file://`로 열어도 동작합니다. 현재 페이지 표시는 각 파일의
`<body data-current-page="...">` 값으로 정해져, 메뉴의 같은 이름 항목에
`aria-current="page"`가 붙습니다. 자바스크립트를 끄면 공통 영역이 나오지 않습니다.
설정은 앱 방식입니다. `settings.html` 목록에서 항목(아이콘, 이름, 현재 값)을
누르면 항목별 페이지로 이동해 바꾸고, 뒤로 가기로 목록에 돌아옵니다.
글자 크기는 100%부터 175%까지 5%씩 마이너스/플러스 버튼이나 직접 입력으로
조절하며, 기기에 맞춤을 켜면 수동 조절이 비활성화됩니다.
선택은 브라우저에 저장되어
전 페이지에 유지됩니다. 언어는 한국어와 일본어 주요 UI 문구가 실제로 바뀝니다.
데모 데이터의 이름과 행사명은 번역하지 않습니다.

## 디자인 수정 가이드

| 바꾸고 싶은 것 | 고칠 파일과 위치 |
|---|---|
| 본문 너비 | 저장소 `root/root.css`의 `.content_width` (기본 `90dvw`, 화면 폭 87.5rem 이상 `60dvw`, 68.75rem 이상 `75dvw`, 43.75rem 이상 `80dvw`). 이 앱 전 페이지가 이 클래스를 씁니다 |
| 대표 색상 | 저장소 `root/colors.css`의 `--default_purple` 등 기존 변수. 이 앱 헤더와 기본 버튼이 `--default_purple` 배경에 `--pure_white` 글자를 씁니다 |
| 배경·글자·테두리 색 | 저장소 `root/colors.css`의 `--pure_mono`, `--invert_pure_mono`, `--placeholder`, `--high_variable_purple` 등 |
| 어두운 화면 색 | 저장소 `root/colors.css`의 `light-dark()` 값. 설정 화면의 화면 모드는 `css/base.css`에서 `color-scheme`만 바꿔 이 값을 따르게 합니다 |
| 헤더·메뉴 모양 | `css/components/app_header.css`의 `.app_header`, `css/components/tab_bar.css`의 `.menu_link` (iOS 탭 바) |
| iOS 그룹 목록 층위·둥근 정도 | `css/tokens.css`의 `--qr_page_bg`, `--qr_card_bg`, `--qr_card_radius`, `--qr_card_shadow` |
| 큰 제목 크기 | `css/components/layout.css`의 `.app_main h1` |
| 아래쪽 고정 조작 바 | `css/components/button.css`의 `.button_row` (스크롤해도 화면 아래에 붙음) |
| 설정 목록·항목 행·스위치 | `css/components/settings_list.css`의 `.settings_list`, `.settings_option`, 스위치 모양은 `css/components/form_control.css` |
| 헤더·메뉴·푸터 마크업 | `js/include.js`의 `header_html`, `footer_html` (전 페이지 공통, 한 곳) |
| 메뉴 이름·순서·링크 | `js/include.js`의 `header_html` 안 `<nav>` 부분 한 곳, 일본어는 `js/common.js`의 `menu_...` |
| 버튼 모양 | `css/components/button.css`의 `.primary_button`, `.secondary_button` |
| 첫 화면 카드 | `css/components/home_card.css`의 `.home_card`, 문구는 `index.html` |
| 패스 카드 | `css/components/pass_card.css`의 `.pass_card`, 문구는 `visitor.html` |
| 출석 도장 | `css/components/admin.css`의 `.stamp_item`, 이 앱 전용 색은 `css/tokens.css`의 `--qr_stamp_bg`, `--qr_stamp_color` |
| 명단 표 | `css/components/table.css`의 `.visitor_table`, 문구는 `admin.html` |
| 각 화면 문구 | 해당 `.html` 파일에서 한국어 문구를 직접 수정 (공통 영역 문구는 `js/include.js`), 일본어는 `js/common.js` |
| 기관 이름 | `js/config.js` 5행 `organization_name` |
| 서버 주소 | `js/config.js` 4행 `api_base_url` (비우면 데모 모드) |
| 설정 항목 순서 | `settings.html`의 목록 항목 순서 이동 |

주의: 문구를 바꿀 때 `data-i18n="..."` 속성은 지우지 마세요. 일본어 전환에 쓰입니다.

## 접근성 기준

WCAG 2.2 AAA 우선, 글자 대비 7:1 목표(최소 4.5:1), 정확한 HEX, `snake_case`,
탭 들여쓰기, CSS 단위 규칙(0.25rem 미만 px, 그 외 0.25rem 단위 rem),
`a11y-txt`, 키보드 초점 표시, PC/태블릿/모바일 대응.

## 서버

무료 범위에서 보안이 철저한 구성으로 Cloudflare Workers + D1을 골랐고,
코드와 배포 절차는 `server/README.md`에 있습니다. 가입과 배포는 하지 않았습니다.
서버를 연결할 때는 `js/config.js`의 `api_base_url`만 채우면 됩니다.

## 디자인 방향

모든 화면과 점검 환경의 기준은 iOS입니다(Apple HIG, iOS 내장 앱 모양).
csw_purple(#B03A9D)을 강조색으로, Apple 회색 바탕·그룹 목록·큰 제목·하단 탭 바·
iOS 스위치(51 × 31)와 원형 선택(22 × 22)을 씁니다. 모양은 `css/components/`의 컴포넌트별 파일이 정하고,
선택 컨트롤 규격은 `css/components/form_control.css`에 있습니다.
연한 회색 글자는 대비가 낮아 쓰지 않고 대비 7:1 이상인 값만 씁니다.
모든 화면에 iOS 홈 화면 앱 설정(apple-mobile-web-app-*, theme-color,
apple-touch-icon, 전화번호 자동 링크 끔)이 들어 있습니다.

## iOS 점검 (자동 테스트)

`FFWPU_QR_Check` 폴더에서 `node prototype/tests/controls-ios-smoke.mjs`를 실행하면
WebKit(Safari 엔진)으로 iPhone 16, iPad (gen 11) 프로필을 열어 선택 컨트롤 규격,
44pt 터치 영역, 가로 넘침, 스크립트 오류를 확인합니다. GitHub Actions도 같은
테스트를 돌립니다. 다른 엔진과 비교하려면 `TEST_BROWSER=chromium`을 붙입니다.

## 검증 결과

- 로컬 HTTP로 전 페이지와 CSS/JS 응답 확인
- 자체 `css/root.css`를 제거하고 저장소 `root/colors.css` → `root/font.css` → `root/root.css` 순서로 참조함을 확인
- 본문 너비는 기존 `root/root.css`의 `.content_width` 값(기본 90dvw, 폭별 60/75/80dvw)이 전 페이지 헤더·메뉴·본문·푸터에 적용됨을 확인
- 공통 영역 마크업이 `js/include.js` 한 곳에만 있고, 전 페이지에 같은 마크업으로 삽입되며 현재 페이지 표시(`aria-current`)만 다름을 확인
- 설정이 목록에서 항목별 페이지로 이동하는 앱 방식임을 확인
- JS 문법 검사 통과
- 디자인 적용 후 대비 재계산: 본문 라이트 19.60:1, 보조 글자 라이트 9.09:1,
  본문 카드 다크 17.01:1, 보조 글자 카드 다크 10.59:1, 선택 칩·기본 버튼 9.79:1,
  패스 카드 보조 글자 라이트 7.62:1, 도장 라이트 7.81:1로 모두 7:1 이상

확인하지 못한 것: 실제 브라우저 렌더링과 클릭, 스크린리더, 카메라 실기기 QR 인식,
서버 실배포. QR 카메라는 켜기까지만 구현했고 인식은 실기기 확인이 필요합니다.
