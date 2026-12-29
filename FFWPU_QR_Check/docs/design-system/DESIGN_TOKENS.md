# 디자인 토큰

> 2026-12-22: 예전 React 시제품(`apps/web-prototype`)과 빌드(`app/`)는 지웠습니다. 지금 화면은 `prototype/`, 서버는 `server/`입니다. 아래 내용 중 예전 앱에 관한 부분은 기록용입니다.

## 1. 원칙

토큰은 화면별 CSS에 중복 선언하지 않고 앱 공통 레이어에서 관리한다. 현재 구현된 토큰과 제안 토큰을 구분한다. 아래 제안 토큰은 코드 적용 및 대비 검증 전까지 확정된 구현값이 아니다.

## 2. 기존 토큰·기반

| 토큰/기반 | 현재 확인된 의미 | 변경 정책 |
|---|---|---|
| `--csw_purple` | 교회 브랜드 보라, `#B03A9D` | 브랜드 기준색으로 보존 |
| `--bg_page` | 페이지 배경 | Light/Dark별 대비 검증 |
| `--bg_card` | 카드 표면 | 표면 위계에 맞춰 확장 |
| `--text_main` | 기본 본문 | AAA 7:1 목표 |
| `--text_muted` | 보조 본문 | AAA 목표, 최소 AA |
| `--border_strong` | 입력 경계 | 비텍스트 대비 3:1 이상 |
| `--border_soft` | 장식 구분선 | 정보 전달에 단독 사용 금지 |
| `--theme_bg`, `--theme_fg` | 테마 강조 배경·전경 | 대비 계산 결과 사용 |
| `--focus_inner`, `--focus_outer` | 이중 초점 표시 | 모든 배경에서 식별 가능 |
| `--font_scale` | 사용자 글자 크기 배율 | 기존 설정 유지 |
| `--accent` | 행사·선택 강조 | 상태 의미를 색만으로 전달하지 않음 |

기반 파일: `apps/web-prototype/src/styles.css`, `apps/web-prototype/src/app.tsx`, `packages/shared-types/src/contrast.ts`, 사이트 공통 `root/colors.css` 등.

## 3. 제안 토큰 네임스페이스

기존 변수명을 즉시 제거하지 않는다. 새 토큰을 추가할 경우 아래 네임스페이스를 기준으로 기존 변수를 매핑하고 점진적으로 이전한다.

### 색상

- `--ui-color-brand`
- `--ui-color-on-brand`
- `--ui-color-brand-container`
- `--ui-color-on-brand-container`
- `--ui-color-surface`
- `--ui-color-surface-low`
- `--ui-color-surface-raised`
- `--ui-color-surface-high`
- `--ui-color-on-surface`
- `--ui-color-on-surface-muted`
- `--ui-color-outline`
- `--ui-color-outline-variant`
- `--ui-color-success`, `--ui-color-warning`, `--ui-color-danger`
- `--ui-color-focus`, `--ui-color-focus-halo`

각 색상은 Light/Dark 쌍으로 정의하고 실제 전경·배경 조합의 대비를 테스트한다. 반투명 색상은 합성된 최종 배경을 기준으로 대비를 계산한다.

### 모서리

- `--ui-radius-xs`: 보조 배지·작은 요소
- `--ui-radius-sm`: 입력 필드·작은 컨트롤
- `--ui-radius-md`: 버튼·일반 카드
- `--ui-radius-lg`: 주요 카드·패널
- `--ui-radius-xl`: 다이얼로그·큰 시트
- `--ui-radius-pill`: 칩·알약형 컨트롤

초기 제안값(확정 전): 0.25rem, 0.5rem, 0.75rem, 1rem, 1.5rem, 9999px. 기존 디자인 및 화면 밀도와 비교해 검증한다.

### 간격

- `--ui-space-1`부터 `--ui-space-8`까지 0.25rem 배수로 정의한다.
- 기존 코드의 0.25rem 단위 규칙을 유지한다.
- 0.25rem 미만의 미세 조정만 px를 허용한다.

### 타이포그래피

- `--ui-type-label`, `--ui-type-body`, `--ui-type-title`, `--ui-type-display`
- 실제 크기는 rem 기반으로 정의하고 사용자 브라우저 글자 크기 설정을 존중한다.
- 본문 최소 크기는 현재 프로젝트 기준 1rem을 유지한다.
- 한국어·일본어·영어 글꼴 fallback과 줄바꿈 정책을 유지한다.

### 높이·터치

- 높이는 iOS 27 UI Kit 원본을 따른다: 큰 버튼 50, 입력 칸·목록 행 52, 알림창 버튼 48, 툴바 버튼 44, 메뉴 항목 40.
- 아이콘 단독 버튼에도 접근 가능한 이름과 충분한 터치 영역을 제공한다.

## 4. 색상 계산·브랜드 보존

1. 브랜드 원본 `#B03A9D`와 적용 가능한 테마 배경색을 별도 보관한다. 기본 주요 조작 배경은 `get_accessible_contrast_color()`가 산출한 보정색을 사용하며 현재 초기 fallback은 `#933083`(흰색 글자 약 7.02:1)이다.
2. 본문·버튼 전경색은 고정 흰색으로 가정하지 않는다.
3. `get_accessible_contrast_color()` 결과의 `background_hex`와 `foreground_hex`를 사용한다.
4. 카드·표면색을 브랜드색에서 파생하는 경우도 텍스트·경계 대비를 별도로 검사한다.
5. 그라데이션·이미지·반투명 레이어 위 텍스트는 최악의 지점에서 대비를 확인한다.
6. 대비를 맞추기 위해 브랜드 원본 자체를 덮어쓰지 않는다.

## 5. 구현 전 검증

- 토큰별 Light/Dark 대비표 자동 생성.
- 색상 조합별 WCAG 2.2 AA/AAA 계산 테스트.
- Windows 고대비/강제 색상 모드에서 포커스·경계·상태 확인.
- 토큰 미지원 브라우저에서도 기본 배경·글자색으로 읽을 수 있는 fallback 제공.

## 6. 코드 반영 상태

실제 초기 토큰 브리지(`src/one_ui_tokens.css`)에서 사용 중인 이름은 다음과 같다.

- 색상: `--ui-color-brand`, `--ui-color-primary-action`, `--ui-color-on-primary-action`, `--ui-color-surface`, `--ui-color-surface-container`, `--ui-color-surface-subtle`, `--ui-color-surface-container-low`, `--ui-color-surface-container-high`, `--ui-color-selected-bg`, `--ui-color-on-selected`, `--ui-color-on-surface`, `--ui-color-on-surface-variant`, `--ui-color-outline`, `--ui-color-outline-variant`, `--ui-color-focus`, `--ui-color-focus-halo`, `--ui-color-danger`, `--ui-color-success`, `--ui-color-accent`.
- 모서리·간격: `--ui-radius-control`, `--ui-radius-card`, `--ui-radius-dialog`, `--ui-radius-item`, `--ui-radius-field`, `--ui-radius-pill`, `--ui-space-1`~`--ui-space-8`(실제 정의는 1, 2, 3, 4, 6, 8).
- 조작·모션: `--ui-control-min-height`, `--ui-control-compact-min-height`, `--ui-motion-duration-fast`, `--ui-motion-duration-normal`, `--ui-motion-easing-standard`, `--ui-motion-easing-emphasized`, `--ui-elevation-shadow`.

- `apps/web-prototype/src/one_ui_tokens.css`에 초기 토큰 브리지를 추가했다.
- 이 브리지는 `/root/root.css`의 `--space_*`, `--radius_*`, `--duration_*`, `--ease_*`, `--shadow_md`와 앱의 기존 색상·대비 변수를 참조한다.
- `src/main.tsx`에서 `styles.css` 다음에 불러온다.
- body, header, card, button, form control, focus, selected/pressed control에 일부 적용했다.
- 아직 화면 전반의 One UI 시각 전환이 완료된 것은 아니다. 이후 컴포넌트별로 토큰을 확대 적용한다.
- 현재 브리지 추가는 기존 값에 대한 alias이므로 의도된 시각 변경은 없다. 실제 빌드와 렌더링 비교가 끝나기 전까지 무회귀를 확정하지 않는다.

## 애플 규격 값 (2026-12-26, 현재 기준)

값은 `prototype/css/tokens.css` 맨 위 한 곳에 있습니다. 부품 CSS에 숫자를 직접 적으면 `npm run check:design`(GitHub 자동 검사 포함)에서 걸립니다.

| 이름 | 값 | 근거와 쓰는 곳 |
|---|---|---|
| `--text_large_title` | 34 | HIG Typography, 화면 큰 제목 |
| `--text_title1` / `--text_title2` / `--text_title3` | 28 / 22 / 20 | HIG Typography, 제목·묶음 제목 |
| `--text_body` | 17 | HIG Typography, 본문·행 제목·입력 칸 |
| `--text_callout` | 16 | HIG Typography |
| `--text_subhead` · `_footnote` · `_caption` · `_tab` | 15·13·12·10 | UI Kit 행 설명 · 묶음 설명·세그먼트·요일 · 툴바 부제목 · 탭 바 |
| `--line_body` · `_subhead` · `_footnote` | 17/22 · 15/20 · 13/18 | UI Kit 행간. 글자를 키우면 비율이 줄어듭니다(HIG Dynamic Type) |
| `--apple_field_bg` | 회색 16%·12% | UI Kit Text Field Background |
| `--ios_touch_min` | 44 | 최소 터치 영역, 툴바 버튼 |
| `--ios_button_medium` | 34 | 목록 안 작은 버튼 |
| `--ios_search_field` | 48 | 검색 칸 |
| `--ios_row_min` | 52 | UI Kit Row |
| `--qr_button_height` | 50 | UI Kit 큰 버튼 |
| `--ios_alert_button` | 48 | UI Kit Alert 버튼 |
| `--ios_menu_item` | 40 | UI Kit Menu 항목 |
| `--ios_segment` | 46 | UI Kit Segmented Control(전체 50) |
| `--ios_row_tall` | 68 | UI Kit Row(Tall) |
| `--ios_radius_sheet_top` · `_bottom` | 38 · 58 | UI Kit Sheet |
| `--space_1_5` `_2_5` `_3_5` | 6·10·14 | UI Kit이 쓰는 값. 0.25rem 단위의 예외 |
| `--button_gap` | 12 | 나란한 버튼 사이(접근성 규칙) |
| `--space_1` `_2` `_3` `_4` `_5` `_6` `_8` | 4·8·12·16·20·24·32 | 안쪽 여백(padding)과 칸 사이(gap). 목록 행·카드 좌우 16은 UI Kit Row, 입력 칸 좌우 16, 버튼 좌우 24. 탭 바를 비켜 가는 화면 아래 여백(72~120)과 입력 칸 아이콘 자리(44)는 그 자리의 값으로 둠 |
| `--ios_radius_pill` | 캡슐 | 버튼·탭 바 |
| `--ios_radius_alert` | 34 | UI Kit Alert |
| `--apple_radius_card` / `--apple_radius_control` | 26 / 12 | 인셋 그룹 / 그 안쪽 칸 |
| `--qr_switch_*`, `--qr_choice_control_size` | 64×28, 22 | 스위치, 체크·라디오 |

규격 밖으로 남긴 글자 크기: 멀리서 읽는 패스 이름·통계 숫자·포스터 제목·확인 번호(24~36), 프로필 머리글자(24).
