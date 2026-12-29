# 디자인 시스템 (Apple)

One UI와 Material 디자인은 폐기했습니다. Apple HIG와 Liquid Glass 원칙을 웹으로
재해석한 앱 CSS(`css/app.css` 입구 → `tokens.css`·`base.css`·`components/`)가 단일 기준입니다. Apple 공식 앱이 아닙니다.

## 토큰

- 브랜드: `--csw_purple` `#B03A9D` 절대 유지. 주요 버튼·선택·아이콘 배경에만 사용.
  관리자 테마 변경 시 `--qr_theme_base` 하나로 전체가 따라갑니다.
- 배경: 그룹형 배경(옅은 회색/검정), 카드·목록은 불투명 표면.
- 글자: 본문 라벨과 보조 라벨 모두 대비 7:1 이상을 목표로 한 고체 색.
- 모서리: 카드 1rem, 그룹·컨트롤 0.75rem, 탭 바 알약형.
- 재질: Liquid Glass 근사는 하단 탭·앱 바꾸기·관리자 탭처럼 내비게이션에만.
  바탕은 `--glass_fill` 하나로 통일하고, 헤더와 버튼 행은 불투명 표면.
  `backdrop-filter` 미지원과 투명도 감소 설정에서는 불투명 배경으로 대체.
- 타이포그래피: Large Title 2.125rem/700, Title 1.375rem/700, 본문 1rem.
  글꼴 선택 옵션(KoddiUD 온고딕·Pretendard)은 유지.
- 모션: 0.2~0.25초, `prefers-reduced-motion`에서 제거.

## 아이콘·글꼴 라이선스

SF Symbols 앱은 macOS 전용이고 웹 재배포 권한이 명확하지 않아 내려받아 쓰지
않았습니다. SF Pro도 웹 서버에 올리지 않았습니다. 기존 인라인 SVG 아이콘을
유지하고 크기·정렬만 맞췄습니다.

## 참고

- https://developer.apple.com/design/human-interface-guidelines/
- https://developer.apple.com/design/human-interface-guidelines/materials
- https://developer.apple.com/sf-symbols/
- 첨부 인수인계서 `FFWPU_QR_Check_Apple_Design_System_Full_Handover.docx`

## QA (2026-12-20)

- 인수인계서 링크 81개를 확인했습니다(Apple HIG 본문, MDN, WCAG 등).
  SF Symbols 27 공식 팩(dmg)을 내려받았으나 macOS 전용이고 웹 재배포
  권한이 명확하지 않아 사이트에는 올리지 않았습니다.
- 실제 페이지 11개를 5가지 크기 × 라이트/다크로 점검했습니다.
  가로 넘침 0건, Axe 위반 0건(수정 전 관리자 label-content-name-mismatch
  7건을 보이는 글자로 시작하는 이름으로 수정).
- 헤더 backdrop-filter가 고정 하단 탭의 포함 블록을 만들어 탭이 헤더에
  겹치던 오류, 탭 라벨 두 줄 접힘, 검색 입력·관리자 탭 알약 반경,
  일반 .btn 규격 누락, 그룹 목록 마지막 구분선 겹침을 수정했습니다.
- 선택 컨트롤은 Apple 규격(라디오·체크 22px, 스위치 51×31px)으로
  맞췄습니다. 규격 파일은 css/components/form_control.css입니다.

## 선택 컨트롤 정정 (2026-12-20)

Apple HIG Toggles 문서 기준, 체크박스와 라디오 버튼은 macOS 컴포넌트입니다.
iOS·iPadOS에서는 켜짐·꺼짐을 목록 행의 스위치(51×31px, 손잡이 27px)로,
단일 선택을 목록 오른쪽 체크 표시로, 다중 선택을 원형 체크 표시로 보여 줍니다.
이전의 22px 라디오·체크 상자는 이 기준과 달라 폐기했습니다. 실제 input과
name/value, 키보드·스크린리더 동작은 그대로 두고 보이는 모양만 바꿨습니다.
스위치 켜짐 색은 기본 초록 대신 앱 강조색인 브랜드 컬러를 씁니다.
스캔 방식 2개와 관리자 탭은 세그먼티드 컨트롤, 요일 선택은 알약 토글로 둡니다.

참고: https://developer.apple.com/design/ ,
https://developer.apple.com/design/human-interface-guidelines/components ,
https://developer.apple.com/design/human-interface-guidelines/toggles ,
https://developer.apple.com/design/human-interface-guidelines/buttons ,
https://developer.apple.com/design/human-interface-guidelines/segmented-controls ,
https://developer.apple.com/design/human-interface-guidelines/materials ,
https://developer.apple.com/design/human-interface-guidelines/accessibility

## 색 체계 (2026-12-20)

사이트 공통 `root/colors.css`는 이 서비스에서 불러오지 않습니다. 그 파일의
purple 시리즈(#6600AA 계열)가 메인 컬러와 어울리지 않기 때문입니다.
메인 컬러는 `--csw_purple` `#B03A9D` 하나이며 절대 변경하지 않습니다.

Apple HIG Color의 의미 기반 동적 색상 구조를 그대로 따릅니다.

- 배경: grouped 계층(전체 → 그룹 → 그룹 안 그룹), 라이트·다크 자동 전환
- 글자: label / secondaryLabel / placeholder, 배경 대비 7:1 이상
- 구분선: separator / opaqueSeparator, 채움: fill, 링크: link
- 강조: accent(메인 컬러), 주요 버튼·선택·스위치 켜짐·초점 표시
- 각 값은 메인 컬러에 흰색·검정을 섞은 밝기 단계나 투명도로만 파생합니다.
  관리자 테마 변경 시 `--qr_theme_base` 하나가 바뀌어 전체가 따라갑니다.
- 오류·성공만 의미 전달을 위해 Apple 시스템 red·green 계열 고대비 값을 씁니다.
- 기존 CSS와 root.css가 참조하던 색 변수(--placeholder, --focus_ring,
  --default_purple 등)는 전부 위 의미 토큰으로 연결했습니다.
- 「대비 높이기」(설정 또는 기기의 prefers-contrast: more)에서는 `html[data-contrast="more"]`로 글자·아이콘을 7:1 이상으로 올립니다.

참고: https://developer.apple.com/design/human-interface-guidelines/color

## DESIGN-apple.md 반영 (2026-12-20)

getdesign.md의 Apple DESIGN.md를 참조했습니다. 문서의 Action Blue
자리는 메인 컬러 `--csw_purple` `#B03A9D`가 대신하며, 파랑으로
바꾸지 않습니다. 문서는 마케팅 웹 기준이라 전면 타일·히어로 배치는 앱에
맞지 않아 가져오지 않고 다음만 반영했습니다.

- 모서리: 카드 rounded.lg 18px, 버튼·검색 알약형
- 간격 토큰 4·8·12·17·24·32·48px, 카드 안쪽 여백 24px
- 제목 weight 600, 음수 자간
- 보조 버튼 투명 배경 + 메인 컬러 테두리
- 그림자는 QR 패스에만 문서의 단일 그림자, 크롬(탭 바·버튼 행·
  다이얼로그)에는 그림자 없음, 장식 그라데이션 없음
- 버튼 누름 scale(0.95), 움직임 감소 설정에서는 제거
- 본문 17px·행간 1.47은 글자 크기 옵션과 행간 150% 규칙 때문에 유지
- 전 페이지 파비콘·apple-touch-icon: 천원궁 로고

## iOS 내장 앱 스타일 정리 (2026-12-20, 2차)

결정 기록은 `docs/decisions_ios_demo.md`에 있습니다.

### 색 토큰 (css/tokens.css)

| 토큰 | 라이트 | 다크 | 쓰는 곳 |
|---|---|---|---|
| `--apple_bg` | #F2F2F7 | #1C1C1E | 화면 배경 (다크: iOS elevated 단계) |
| `--apple_bg_secondary` | #FFFFFF | #2C2C2E | 카드·목록 |
| `--apple_bg_tertiary` | #F2F2F7 | #3A3A3C | 카드 안 입력칸 |
| `--apple_label` | #000000 | #FFFFFF | 본문 글자 |
| `--apple_accent_fill` | 메인 72% + 검정 (#7F2A71) | 같음 | 흰 글자를 올리는 버튼 배경 (흰 글자 8.5:1) |
| `--apple_accent` | `--apple_accent_fill` | 메인 40% + 흰색 (#DFB0D8) | 강조 글자·링크 |
| `--apple_mark` | #B03A9D | 메인 70% + 흰색 (#C875BA) | 3:1 기준 요소 (아래) |
| `--apple_tint_bg` | 메인 12% + 흰색 | 메인 50% + #2C2C2E (#6E3366) | 선택된 항목·탭 바탕 (흰 글자 9.0:1) |
| `--apple_red` | #D70015 | #FF453A | 오류 아이콘·테두리 |
| `--apple_green` | #248A3D | #30D158 | 성공 아이콘·테두리 |

### 메인 컬러 그대로 쓰는 규칙 (3:1)

글자가 없는 요소는 WCAG 1.4.11 비텍스트 대비 3:1만 넘으면 되므로
밝은 모드에서는 메인 컬러 #B03A9D를 바꾸지 않고 씁니다(`--apple_mark`).
아이콘, 스위치 켜짐, 체크 표시, 슬라이더·진행 막대, 선택 테두리, 초점 링이 해당합니다.
대비: #F2F2F7 위 4.78, #FFFFFF 위 5.33.

다크 모드는 DESIGN-apple.md의 규칙을 따릅니다. 강조색은 하나지만 어두운 바탕에서는 밝은 변형을 씁니다
(Apple: Action Blue #0066cc → 어두운 바탕 Sky Link Blue #2997ff, "어두운 바탕에서는 사라지기 때문").
그래서 다크 모드 `--apple_mark` 는 메인 70% + 흰색 = #C875BA 입니다.
대비: #1C1C1E 위 5.44, #2C2C2E 위 4.45, #3A3A3C 위 3.63. 같은 색조라 브랜드 느낌은 유지됩니다.
같은 문서대로 순수 검정은 '빈 공간'에만 두고, 다크 화면 바탕은 iOS elevated 회색(#1C1C1E · #2C2C2E · #3A3A3C)을 씁니다.

글자(7:1)는 메인 컬러로 7:1을 만들 수 없어 `--apple_accent_fill`·`--apple_accent`를 씁니다.

### 오류·성공

Apple 시스템 red·green은 라이트 모드에서 7:1을 넘지 못합니다
(#D70015 5.38, #248A3D 4.40). 그래서 색은 아이콘·테두리·표시에만 쓰고
글자는 항상 `--apple_label`입니다. 색만으로 구분하지 않도록 아이콘 모양
(체크·시계·느낌표)과 문구를 함께 바꿉니다.

### 크롬

- 내비게이션 바: 높이 2.75rem, 제목 가운데, 배경은 화면 배경과 같음
- 탭 바: 모든 탭에 24 격자 아이콘 + 글자
- 개발용 역할 전환 바는 없앴고 `demo.html`과 설정 > 시연 메뉴로 옮겼습니다.

## iOS 기준 환경 전환 (2026-12-20)

스타일뿐 아니라 파일·점검 환경도 iOS 기준으로 바꿨습니다.

- 남아 있던 One UI·Material 파일을 정리했습니다. `material.css`(apple.css만 불러오던 빈 파일)와
  어느 화면도 쓰지 않던 `visitor-one-ui.css`를 지웠고, `controls-one-ui.css`는
  `controls-ios.css`로 이름을 바꿨습니다. 아이콘 클래스 `material_symbol`은 `ios_symbol`입니다.
  SF Symbols는 Apple 플랫폼 앱에서만 쓸 수 있어 웹에는 비슷한 둥근 채움 모양의 SVG를 씁니다.
- 옛 One UI 단일 파일 데모(`demo-open.html`)는 새 시연 첫 화면으로 넘겨 줍니다.
- 원형 선택 표시를 24px에서 iOS 규격 22px로 맞췄습니다.
- iPad 세로·분할 화면(600~699px)에서 사이드바 자리만큼 본문이 54px 가로로 넘치던 문제를 고쳤습니다.
- 모든 화면에 홈 화면 앱 설정을 넣었습니다: apple-mobile-web-app-capable·title·status-bar-style,
  theme-color(라이트 #f2f2f7 · 다크 #000), apple-touch-icon, format-detection(전화번호 자동 링크 끔).
- 자동 테스트 `tests/controls-ios-smoke.mjs`: WebKit + iPhone 16·iPad (gen 11) 프로필,
  iOS 규격(라디오·체크 22, 스위치 51 × 31), 44pt 터치 영역, 가로 넘침, 스크립트 오류.
  GitHub Actions(`ffwpu-qr-check.yml`)도 이 테스트를 돌립니다.

근거: https://developer.apple.com/design/human-interface-guidelines/toggles ,
https://developer.apple.com/design/human-interface-guidelines/accessibility ,
https://developer.apple.com/design/human-interface-guidelines/layout ,
https://developer.apple.com/documentation/webkit/configuring-your-web-application (Safari 웹 앱 메타 태그)

## 모듈화·컴포넌트 구조 (2026-12-22)

디자인 기준: 메인 색(천심원 퍼플 `#B03A9D`와 그 파생색)을 쓰는 지침 외에는 Apple HIG(iOS 26/27)를 우선합니다.

### HTML: 관리자 화면 조립
- 관리자 기능 화면 27개(`admin_*.html`)는 **직접 고치지 않습니다.** 원본은 `admin_src/`에 있습니다.
  - `admin_src/layout.html` 공통 틀(머리말·탭·대화상자·스크립트)
  - `admin_src/sections/<섹션 id>.html` 기능 섹션 하나씩
  - `admin_src/pages.json` 섹션 순서와 화면 목록(파일·보여 줄 섹션·제목·설명)
- 고친 뒤 `FFWPU_QR_Check`에서 `npm run build:admin`. CI는 `npm run check:admin`으로 손으로 고친 흔적을 잡습니다.
- 예전 복사본끼리 어긋나 있던 내용(감사 로그 무결성 확인, 행사 끝 시각, 정보 수정 요청)을 이번에 하나로 합쳤습니다.
- 공통 머리말·메뉴·푸터는 이전처럼 `js/include.js` 한 곳에 있습니다.

### CSS: 컴포넌트 파일
- 모든 화면은 `css/app.css` 하나만 불러옵니다(`/root/colors.css` → `font.css` → `root.css` 다음).
  `app.css`가 `tokens.css`(공통 값) → `base.css`(클래스 없는 전체 규칙) → `components/*.css`(컴포넌트 하나 = 파일 하나)를 `@import` 합니다.
- 예전 `common.css`·`pages.css`·`admin.css`·`features.css`·`scanner.css`·`controls-ios.css`·`apple.css`(약 7,300줄)는
  컴포넌트별로 나눠 지웠습니다. 각 파일 안의 `/* ── 출처: 예전 ○○.css ── */` 주석이 원래 위치입니다.
- 한 컴포넌트 규칙은 그 파일 한 곳에만 둡니다. 다른 파일에 같은 선택자를 덧쓰지 않습니다.
- `app.css`의 `@import` 순서가 곧 우선순위입니다. 실제 화면에서 서로 겨루는 규칙을 모두 찾아
  (예: `.content_width`보다 `.menu_nav`가 뒤) 그 관계를 지키는 순서로 정했습니다. 순서를 바꾸면 화면을 다시 확인하세요.
- 관리자 화면에만 있던 선택지 모양(`.choice_list` 격자 등)은 `:where(body[data-app="admin"])`로 관리자 화면에만 적용합니다
  (`:where()`는 명시도 0이라 우선순위가 변하지 않음). 식구님·스캐너 화면 선택지는 예전 모양 그대로입니다.
- 이번 정리로 같은 컴포넌트가 같은 모양이 된 곳: 장소 QR·서버 설정·장소 체크인·테마 색 화면의 안내 문구 여백,
  입력 칸 최소 높이(48 → 56px), 서버 설정 버튼 폭, 색 고르기 칸 테두리가 다른 관리자 화면과 같아졌습니다.

| 파일 | 컴포넌트 | 핵심 규칙 |
|---|---|---|
| `app_header.css` | 앱 머리말 | 헤더·로고·기관 이름·건너뛰기 링크·뒤로 링크 |
| `tab_bar.css` | 아래 탭 바 | `.menu_nav`·`.menu_link`. 넓은 화면은 위쪽 바 |
| `contrast.css` | 대비 높이기 | `html[data-contrast="more"]` (색은 tokens.css) |
| `welcome_panel.css` | 출석 완료 환영 화면 | `.welcome_panel` |
| `icon.css` | 아이콘 | `.ios_symbol`(Framework7 Icons, MIT. 56 격자) |
| `layout.css` | 화면 틀 | `.app_main`·큰 제목·`.visually_hidden` |
| `button.css` | 버튼 | 기본·보조·위험 버튼, `.button_row`(아래 고정 조작 바) |
| `form_control.css` | 입력 컨트롤 | input·select·textarea 자체, 라디오·체크·스위치 규격 |
| `form_field.css` | 입력 칸 묶음 | `.field`·안내 문구·검색 칸·비활성 모양 |
| `choice.css` | 선택지 | `.choice_list`·`.choice_item`·요일 고르기 |
| `settings_list.css` | 설정 목록 | iOS 그룹 목록 행·계정·글꼴 |
| `status.css` | 상태 알림·칩 | 아래 알림(`.status_line`)·상태 칩·빈 목록 |
| `dialog.css` · `disclosure.css` · `table.css` | 시트·펼침·표 | |
| `home_card.css` · `pass_card.css` · `visitor.css` | 식구님 앱 | 첫 화면 카드·출석 패스와 QR |
| `admin.css` · `feature.css` · `scanner.css` · `print.css` | 관리자·기능·스캐너·인쇄 | |
| `welcome.css` · `demo.css` · `session_bar.css` · `app_switch.css` · `app_footer.css` | 첫 실행·시연·로그인 띠·앱 바꾸기·바닥글 | |
| `shared.css` | 여러 컴포넌트 공통 | `:is(카드, 목록…)`처럼 여럿을 함께 묶은 규칙만 |
| `calendar.css` | 출석 달력 | 모든 날짜 칸에 같은 크기의 도장 자리(`.calendar_stamp_slot`)가 있어 도장 유무와 상관없이 칸 크기가 같음. 크기는 `--calendar_stamp_size` 한 곳 |
| `stamp_tile.css` | 출석 도장 고르기 | 선택하면 바탕은 그대로, 테마 색 테두리 3px + 체크 표시. 선택 안 한 타일도 투명 테두리로 크기 고정 |
| `flag_icon.css` | 언어 국기 | 바탕색 없음(헤어라인만), 국기-글자 간격 1rem |
| `tooltip.css` | 아이콘 이름 말풍선 | 마우스·키보드 초점에만, 낭독기에는 읽히지 않음 |
| `theme_swatch.css` | 테마 색 견본 | 이름 한 줄 + 색 코드 보조 줄 |

예) 달력 도장을 조금 키우려면 `css/components/calendar.css`의 `--calendar_stamp_size: 2rem;` 한 줄만 바꿉니다.

### 테마 색 후보
1. 천심원 퍼플 `#B03A9D` (기본, 늘 맨 앞)
2. 교회 지정 색 (관리자가 기본과 다른 색을 정했을 때만)
3. 기관 색: 가정연합 그린 `#036457`, HJ 포인트 블루 `#006CBA`, 선문대학교 레드 `#D31945`, 선문대학교 그린 `#006A79` (`/root/colors.css`의 `--ffwpu_green`, `--hj_point_color`, `--sunmoon_red`, `--sunmoon_green`), 가평군 블루 `#005BA6`·그린 `#99C143`·그레이 `#727171`([가평군 상징물](https://www.gp.go.kr/portal/contents.do?key=2489)의 주색 RGB 값), 정부 청색 `#003764`·적색 `#E4032E`·회색 `#575757`([정부상징](https://www.mcst.go.kr/site/s_about/intro/symbol.jsp)), 태극기 빨강 `#CD2E3A`·파랑 `#0047A0`(표준색도의 CIE 색좌표를 sRGB로 바꾼 값), 순백색 `#FFFFFF`, 순흑색 `#000000`

색 이름만 있던 예전 기본 7색(보라·남색·청록·초록·갈색·자주·검정)은 뺐고, 저장된 목록에 남아 있어도 후보에서 거릅니다.

### Apple HIG 수치 대조 (2026-12-22)
근거: [Typography](https://developer.apple.com/design/human-interface-guidelines/typography) · [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) · [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) · [Color](https://developer.apple.com/design/human-interface-guidelines/color)

| 항목 | HIG 공식 | 이 앱 |
|---|---|---|
| 본문 | Body 17pt | `base.css` body 1.0625rem(17px). `/root/root.css`의 1rem은 다른 프로젝트 공용이라 그대로 |
| 내비 바 제목 | Headline 17pt semibold | `.org_name` 1.0625rem, 600 |
| 큰 제목 | Large Title 34pt, bold | 34px, 700 |
| 누르는 영역 | 44×44pt 이상 | 모든 대상 44pt 이상, 문장 속 링크도 `min-height: 2.75rem` |
| 핵심 버튼 | 치수 없음(캡슐 권장) | 캡슐, `--qr_button_height` 56px(이 앱 접근성 기준) |
| 카드·그룹 모서리 | 치수 없음 | `--apple_radius_card`·`--apple_radius_group` 26px 한 곳에서 정의 |
| 스위치 | 치수 없음 | 64×28(`--qr_switch_inline_size`·`--qr_switch_block_size`), iOS 26 기기 실측 |
| 배경 | systemGray6 242,242,247 / 28,28,30 | 같음 |
| 탭 글자·그룹 제목 | iOS 앱 10~13pt | 16px: 이 앱 최소 글자 1rem 규칙이 우선 |
| 위험 빨강 | systemRed 기본 | 고대비 변형 #D70015: 대비 7:1 우선 |
