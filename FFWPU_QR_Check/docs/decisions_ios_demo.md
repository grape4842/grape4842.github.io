# 결정 기록: iOS 스타일 웹 시연판 (2026-12-20)

## 목적

- 웹 프로토타입은 **시연·소개용**입니다. 최종 제품은 네이티브 앱입니다
  (앱을 열면 바로 QR이 나와 어르신은 그것만 누르면 되도록).
- 서버 연결(config.js `api_base_url`)은 실제 서버 그대로 둡니다.
  실제 서비스 전에 데이터를 초기화합니다.
- 실제 식구 데이터는 관리자 로그인 뒤에만 보입니다(2026-12-20, `docs/admin_login.md`).
  로그인하지 않으면 「시연으로 둘러보기」로 시연 데이터만 볼 수 있습니다.

## 디자인

- 웹 시연판: 모든 기기에서 iOS 스타일. 최종 앱: 플랫폼별(iOS / One UI).
- 배경은 Apple 중립 회색, 메인 컬러 #B03A9D는 강조에만. 메인 컬러 값은 바꾸지 않습니다.
- 3:1 기준 요소는 메인 컬러 그대로, 글자는 7:1 보정 색 (DESIGN_SYSTEM.md).
- 오류·성공: Apple 색은 아이콘·표시에만, 글자는 기본 글자색.
- 글꼴: 기존 KoddiUD 온고딕·Pretendard 우선.

## 화면

- 첫 화면(index.html)은 앱을 처음 연 상태: 처음 등록하기 / 내 QR 찾기 / 언어.
  그 아래 등록된 식구의 QR 패스 미리 보기와 시연 안내로 가는 링크.
- 내 출석 QR(visitor.html)은 QR을 맨 위에. 시연용 패스 선택은 접힌 영역으로.
- 시연 안내(demo.html): 7단계 둘러보기(화면 위 안내 막대), 역할 바꾸기.
- iPhone은 웹에서 진동을 못 하므로 스캔 결과를 소리 + 화면 테두리 깜빡임으로 알립니다
  (설정 > 접근성에 안내). 앱에서는 진동합니다.

## 뺀 것

- 유료가 필요한 기능 전부(Apple Wallet 패스: Apple Developer 연 $99 필요).
- 온라인 예배 출석, 예배 전 알림: 이번에는 기존 화면 다듬기에 집중.

## 다음 단계 후보: 온라인 출석 기준

버튼만 누르는 부정을 줄이기 위해 다음 두 조건을 함께 씁니다.

1. 출석 가능 시간: 예배 시작부터 30분 뒤까지
2. 통계·명단·달력에서 현장 출석과 따로 「온라인」으로 표시

## 축복 연표

교회 「축복식 연력」 표 61개 항목을 그대로 넣었습니다 (`docs/blessing_timeline.md`).

## 출석 도장 (2026-12-20 추가)

- 도장 그림은 모두 가정연합·천일국 로고입니다. 목록은 `prototype/js/common.js`의
  `stamp_logo_catalog` 한 곳에 있고, 그림은 `prototype/img/stamps/`(256px)에 있습니다.
- 기본 도장은 천원궁 천승대교회 로고 그대로입니다.
- 예전 모양 도장(원형·해·하트·별·비둘기)은 저장된 값이 있어도 로고로 자동으로 바뀝니다.
  통일 마크·일화·천원궁·동그라미 기본 도장은 뺐습니다.
- 관리자는 로고를 고르거나, 필요하면 그림 파일을 직접 올릴 수 있습니다.

## iOS 기준 환경 (2026-12-20)

- 결정: 스타일뿐 아니라 파일 이름, 홈 화면 앱 설정, 자동 테스트까지 모두 iOS 기준으로 맞춥니다.
- 자동 테스트는 WebKit(Safari 엔진)에서 iPhone 16·iPad (gen 11) 프로필로 돕니다
  (`prototype/tests/controls-ios-smoke.mjs`, GitHub Actions 포함).
- 최종 출시 (확정): 웹은 시제품입니다. 정식 출시는 네이티브 앱 두 개입니다.
  - iOS 앱: 이 웹 시제품의 iOS 디자인을 그대로 씁니다.
  - Android 앱: One UI 디자인을 따릅니다.

## 출시 전 점검 결정 (2026-12-20, grill-me)

| # | 주제 | 결정 | 구현 위치 |
|---|---|---|---|
| 1 | 앱 첫 화면 | 이름과 큰 QR만 탭 바 위에. 교회 이름·안내는 아래로 | `visitor.html`, `css/apple.css` |
| 2 | 출석 방식 | 봉사자 스캔이 기본, 장소 QR은 보조. 스캐너는 `QRCHECK:PLACE:` 와 `ffwpu-place:` 둘 다 읽음 | `js/scanner.js` |
| 3 | 부정 출석 방지 | 장소 QR은 예배 시작 30분 전부터 끝날 때까지만 인정. 밖이면 「예배 시간이 아닙니다」 + 다음 예배 | `server/src/db.ts`, `routes/pass.ts`, `js/scanner.js` |
| 4 | 내 정보 삭제 | 앱에서 바로 지우지 않고 교회에 요청. 앱에 절차·연락처 안내 | `delete_request.html` |
| 5 | 개인정보 처리방침 | 초안 페이지. 대괄호 [ ] 는 교회가 채움 | `privacy.html` |
| 6 | 관리자 로그인 표시 | 화면 위에는 작은 배지만. 메뉴·로그아웃은 출석 관리 첫 화면 「계정·보안」에 | `js/admin_session.js` |
| 7 | 글꼴 용량 | TTF·OTF를 WOFF2로 변환(원본 유지), `root/font.css`는 WOFF2를 먼저 받음 | `font/**`, `root/font.css` |
| 8 | 도장 관리 | 한 줄 요약 목록, 누르면 「도장 고치기」 시트 | `js/admin.js` |
| 9 | 관리 화면 안내문 | 공통 문구 대신 화면마다 한 줄 설명 | `admin_*.html` |
| 10 | 파일 고르기 | 브랜드 색 버튼 + 고른 파일 이름 | `js/common.js` `enhance_file_inputs()` |
| 11 | Google 로그인 | 지금 게시(교회장님이 Google Cloud 콘솔 → OAuth 동의 화면 → 앱 게시). 관리자로 등록된 이메일만 들어옴 | 콘솔 작업 |
| 12 | 앱 패스키 연결 파일 | 자리만 만들어 둠 | `/.well-known/` |

### 출시 전에 채울 값

- `prototype/js/config.js` : `church_contact_phone`, `church_contact_email` (삭제 요청·처리방침 연락처)
- `privacy.html` : 보호책임자, 감사 로그 보관 기간, 데이터 보관 위치, 시행일
- `/.well-known/apple-app-site-association` : `APPLE_TEAM_ID` → Apple 개발자 팀 ID
- `/.well-known/assetlinks.json` : `ANDROID_SIGNING_SHA256` → Play 앱 서명 인증서 SHA-256 (패키지 이름이 다르면 함께 수정)
- 주의: Apple 심사 지침 5.1.1(v)는 앱 안에서 계정을 만들 수 있으면 앱 안에서 삭제도 시작할 수 있어야 한다고 봅니다.
  지금은 「교회에 요청」 안내라서 심사에서 거절될 수 있습니다. 그 경우 앱의 「삭제 요청 보내기」 버튼이 서버
  `/api/pass/deletion-request` 를 부르도록 바꾸면 됩니다(서버는 이미 준비됨).

## 메인 컬러 더 쓰기 (2026-12-20)

iOS에서 앱 틴트 색이 쓰이는 자리에만 csw_purple을 넓혔습니다(색 값은 그대로).
- 내 정보·현장 도구·출석 관리 목록의 아이콘 칸(설정 앱처럼 색 칸 + 흰 선 아이콘)
- 뒤로 단추의 꺾쇠(‹), 로그아웃·시연 끝내기 줄, 파일 고르기 버튼, 관리자 배지
- 글자는 기존처럼 7:1 이상인 짙은 브랜드 색(`--apple_accent`)을 씁니다.

## 봇·악성 프로그램 대비 (2026-12-20)

| 막는 것 | 방법 | 위치 |
|---|---|---|
| 대량 요청(DoS 성격) | Cloudflare 속도 제한: IP 해시당 1분에 읽기 600, 쓰기 300 | `server/wrangler.jsonc` `ratelimits`, `src/index.ts` |
| 자동화 도구·크롤러 | curl·python·헤드리스 브라우저·크롤러 User-Agent 차단(상태 확인 `/api/health` 제외) | `src/security.ts` `is_bot_user_agent()` |
| 가짜 본인 등록 | 같은 곳에서 1시간 30번, 함정 칸(`website`), 승인 대기 300명 넘으면 등록 중지 | `src/routes/pass.ts` |
| 로그인 무차별 대입 | 기존 10회/10분 잠금 + 패스키 준비 요청도 30회/10분 | `src/routes/admin_auth.ts` |
| API 검색 수집 | 서버 `/robots.txt` 전체 금지 | `src/index.ts` |
| 관리 화면 검색 노출 | `robots.txt` Disallow + 관리·현장·스캐너 화면 `noindex` | `/robots.txt`, `prototype/*.html` |

- 교회 와이파이 하나에서 스캐너 여러 대와 식구 휴대폰이 함께 써도 막히지 않도록 넉넉하게 잡았습니다.
- 더 강하게 하려면(선택): Cloudflare Turnstile(무료, 사람 확인)을 본인 등록·패스 찾기에 붙이거나,
  서버를 workers.dev 대신 교회 도메인에 연결해 WAF·Bot Fight Mode를 켤 수 있습니다.
- 테스트: `server` 폴더에서 `npm test` (봇 판별 12개, 장소 QR 시간 10개, Google 11개).

## 웹 보안 규칙 (2026-12-20)

- **eval 금지**: `eval`, `new Function`, 문자열 타이머(`setTimeout("…")`), `document.write` 를 쓰지 않습니다
  (서버·웹 전체 점검 0건). 모든 화면의 CSP에 `'unsafe-eval'` 이 없어 브라우저가 직접 막습니다.
- **CSP**: 시제품 모든 화면(`prototype/*.html`)에 `Content-Security-Policy` 메타.
  스크립트는 이 사이트와 Google 로그인(`accounts.google.com/gsi/client`)만, 인라인 스크립트·`onclick` 금지,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. 연결은 우리 서버 API와 Google 로그인만.
  출처를 더하면 모든 화면에서 같이 바꿔야 합니다.
- **쿼리**: SQL은 고정 문장 + `?` 바인딩만 씁니다. 문자열로 쿼리를 조립하던 `PATCH /api/pass/me` 도 고정 문장으로 바꿨습니다.
- **XSS**: 사용자가 입력한 값(이름 등)을 `innerHTML` 에 넣을 때는 반드시 `esc()`/`esc_attr()`.
  가족 동반 목록·축복 이름 선택·계절 띠 색 값의 이스케이프 누락을 고쳤습니다. 가능하면 `textContent` 를 씁니다.

## 추가 조정 (스캐너·글꼴·Google 버튼·국기)

| 항목 | 바뀐 점 | 파일 |
|---|---|---|
| 스캐너 바로 스캔 | 스캐너를 열면 카메라가 바로 켜지고, 카메라 화면을 맨 위에 둡니다. 연속 스캔(자동 모드)이 기본입니다. 다른 앱으로 나가면 끄고, 돌아오면 다시 켭니다. '카메라 끄기'를 누르면 다시 켜지지 않습니다. | `scanner.html`, `js/scanner.js` |
| 다크 모드 Google 버튼 | 다크 모드에서는 `filled_black`, 밝은 모드에서는 `outline`으로 그립니다. 테마·언어가 바뀌면 다시 그립니다. 시스템 다크 모드 변화도 바로 따라갑니다. | `js/admin_session.js`, `js/common.js` |
| 국기 관리 삭제 | 국기 표시 여부·그림 바꾸기는 쓰는 곳이 없어 지웠습니다. 화면 이름은 '앱 아이콘 모양'입니다. | `admin_*.html`, `js/admin.js`, `css/admin.css` |
| 언어별 글꼴 | 글꼴마다 `langs`(그 언어 글자를 모두 가진 언어)를 두고, 설정에는 지금 언어를 지원하는 글꼴만 보여 줍니다. 시스템·기본 글꼴은 언제나 보입니다. 이미 고른 글꼴은 목록에 남겨 둡니다. | `js/common.js`, `js/settings.js` |

언어별 글꼴 지원(글꼴 파일의 글자표로 확인):

| 글꼴 | 지원 언어 |
|---|---|
| Pretendard·Pretendard GOV·KoPub 돋움·바탕 | ko, en, ja, zh-TW, fil |
| 나눔바른고딕·조선일보 굴림·고딕·신명조·굵은명조·궁서 | ko, en, ja, zh-TW |
| 스포카 한 산스 | ko, en, ja, zh-TW, zh-CN, fil |
| 에스코어 드림·조선 100년체 | ko, en |
| Inter·Roboto·Google Sans | en, fil |
| BIZ UD 고딕·명조 4종 | en, ja, zh-TW, fil |

## 화면 정리 (2026-12-20, 3차)

| 항목 | 바뀐 점 | 파일 |
|---|---|---|
| 로고·파비콘 | 천승대교회 원형 로고(천원궁 사진)를 원 모양으로 잘라 배경을 투명하게 만들고 헤더·첫 화면·기본 도장·QR 가운데·파비콘에 씁니다. 홈 화면 아이콘(apple-touch-icon)만 iOS가 투명을 검정으로 채우므로 흰 바탕입니다. | `img/logo_church.png`, `img/favicon_32.png`, `img/favicon_192.png`, `img/apple_touch_icon.png` |
| 헤더 이름 | 헤더는 짧은 이름 '천원궁 천승대교회'(`organization_short_name`). 전체 이름은 개인정보 처리방침·인쇄물 등에 그대로. | `js/config.js`, `js/include.js` |
| 패스 위 띠 | 교회 이름은 헤더와 겹치므로 띠는 관리자가 문구·그림을 직접 넣었을 때만 보입니다. | `js/visitor.js` |
| 글꼴 목록 | 선택해도 굵어지지 않고(체크 표시만), 이름을 그 글꼴 모양으로 보여 줍니다. 이름 글자만 담은 작은 글꼴(20개, 모두 100KB)이라 전체 글꼴을 받지 않습니다. | `font_names/*.woff2`, `css/font_names.css` |
| 달력 오늘 | iOS 캘린더처럼 오늘 날짜 숫자를 채운 원으로, 화면 낭독기에는 `aria-current="date"`와 '오늘'. | `js/visitor.js` |
| 비밀번호 | 모든 비밀번호 칸에 눈 아이콘 보기 버튼(토글, aria-pressed). 보내기·비우기 때 다시 가립니다. | `js/common.js` |
| Google 버튼 | 다크 모드에서 버튼 뒤 흰 사각형: iframe 의 color-scheme 차이 때문이라 iframe 쪽을 light 로 고정. | `css/pages.css` |
| 셀렉트 목록 | Chromium(Chrome·Edge·Samsung Internet)은 customizable select 로 iOS 팝업 메뉴처럼 최소 250pt 너비·왼쪽 체크. iPhone·iPad Safari 는 원래 iOS 메뉴. | `css/apple.css` |
| 탭 바 배치 | HIG Tab bars: iPhone 은 세로·가로 모두 아래(가로는 아이콘 옆 글자로 낮게), iPad·컴퓨터(744px 이상, 높이 600px 이상)는 iPadOS 18처럼 위쪽 가운데. 탭 글자 1rem. | `css/apple.css` |
| QR 가로 화면 | (4차에서 바뀜) iPhone 가로에서는 QR·카메라 왼쪽, 나머지 오른쪽. | `css/apple.css` |

글꼴 이름 파일 다시 만들기(글꼴 이름을 바꿀 때):
`pyftsubset <원본.woff2> --text="<이름> " --flavor=woff2 --layout-features=* --no-hinting --desubroutinize --output-file=prototype/font_names/<id>.woff2`

## 앱 나누기 · 큰 QR과 카메라 (2026-12-20, 4차)

| 항목 | 바뀐 점 | 파일 |
|---|---|---|
| 앱 나누기 | 식구님 앱·스캐너 앱·관리자 웹은 별개의 앱입니다. 메뉴는 앱마다 따로이고, 스캐너 앱에서 관리자용 '현장 도구' 탭을 뺐습니다(스캔·설정만). 헤더 기관 이름 옆에 지금 앱 이름(식구님·스캐너·관리자)을 작게 표시합니다. | `js/include.js` |
| 앱 바꾸기 버튼 | (5차에서 헤더로 옮김) 시연용. 본문 너비 오른쪽 끝에 맞춰 화면 맨 아래에 떠 있는 버튼 하나로만 앱을 오갑니다. 누르면 세 앱 목록(지금 앱에 체크, `aria-current`). Esc·바깥 누르기로 닫힘. iPhone 은 아래 탭 바 바로 위. 버튼이 내용·포커스를 가리지 않게 body 아래 여백과 `scroll-padding-bottom`을 늘렸습니다. | `js/include.js` `app_list`, `css/apple.css` |
| 큰 QR·카메라 | 스캔이 잘 되는 것이 애플 여백 기준보다 우선입니다. 식구님 앱의 QR과 스캐너 앱의 카메라는 둘 다 헤더 바로 아래, 같은 크기의 정사각형으로 화면에 꽉 차게 둡니다. 크기 = min(본문 너비, 화면 높이 − 헤더 − 아래 탭 바·앱 바꾸기 버튼). | `js/common.js` `fit_hero_square()`, `css/apple.css` |
| QR 해상도 | 화면을 채울 만큼 커져도 흐리지 않게 식구님 앱 QR은 약 1000px로 그립니다(`draw_qr(canvas, text, target_px)`). | `js/qr.js`, `js/visitor.js` |
| 카메라 자리 | 카메라가 꺼져 있어도 같은 크기의 검은 정사각형이 자리를 지키고 안내 글을 보여 줍니다. 화면을 열 때 저절로 켜다 실패하면 아래로 옮기지 않고 그 자리에 짧은 이유를 보여 줍니다. | `scanner.html`, `js/scanner.js` |
| iPhone 가로 | 정사각형(QR·카메라)은 왼쪽, 이름·버튼 등은 오른쪽 열. 오른쪽 아래의 앱 바꾸기 버튼과 겹치지 않습니다. | `css/apple.css` |

화면별 정사각형 한 변(측정값, QR = 카메라):

| 화면 | 크기 |
|---|---|
| PC 1440×900 | 674px |
| iPad 세로 820×1180 | 656px |
| iPad 가로 1180×820 | 594px |
| iPhone 16 세로 | 354px |
| iPhone 16 가로 | 205px |
| iPhone SE 세로 | 304px |

## 점검 후 개선 (2026-12-20, 5차 · grill-me 결정)

| # | 문제·제안 | 결정 | 파일 |
|---|---|---|---|
| 1 | 떠 있는 앱 바꾸기 버튼이 이름 카드·스캐너 버튼을 가림 | 헤더 오른쪽 끝으로 옮김(iOS 내비게이션 바 오른쪽 버튼). 600px 미만은 아이콘만, 이름은 화면 낭독기에 읽힘. 목록은 버튼 아래로 펼침 | `js/include.js`, `css/apple.css` |
| 2 | 설정 같은 공통 페이지가 마지막에 쓴 앱을 따라감 | 설정 링크에 `?app=member·scanner·admin`. 세 값만 받고, 설정 안의 링크(목록·뒤로)도 같은 앱 유지 | `js/include.js` `keep_app_in_links()` |
| 3 | iPhone 가로에서 QR·카메라가 작음(205px) | 가로에서는 헤더 제목을 숨김 → 249px | `css/apple.css` |
| 3-1 | 헤더를 숨기면 앱 바꾸기 버튼도 사라짐 | 가로에서는 아래 탭 바 오른쪽 끝 아이콘 버튼. 탭 바는 그만큼 좁힘 | `css/apple.css` |
| 4 | QR 흰 여백이 큼 | 표준 4칸 여백(조용한 구역)은 지키고 그 바깥 padding 만 없앰 | `css/apple.css` |
| 5 | 스캐너 앱이 한국어뿐 | 화면·안내·오류 문구 120여 개를 6개 언어로. 축복 이름·구역·부서와 저장 값(미축복 등)은 그대로, 화면 글자만 번역. 입력 예시(placeholder)도 번역(`data-i18n-placeholder`) | `js/scanner_i18n.js`, `js/scanner.js`, `scanner*.html`, `js/common.js` |
| 6 | PC 에서 QR이 화면을 다 써 이름이 안 보임 | 넓은 화면(744px·600px 이상)은 정사각형 아래 8rem 을 남겨 이름이 첫 화면에 보이게. 카메라도 같은 값이라 크기가 같음 | `css/apple.css` `--hero_reserve`, `js/common.js` |

기타: 화면을 열 때 카메라를 저절로 켜다 실패하면 화면이 아래 결과 칸으로 내려가던 문제를 고쳐, 카메라 자리에 짧은 이유만 보여 줍니다.
스캐너 문구를 고칠 때는 `js/scanner_i18n.js`에서 6개 언어를 함께 고칩니다.

## 예배 명칭 (6차 · 천승대교회 실제 명칭 반영)

데모 데이터와 입력 예시를 천승대교회에서 실제로 쓰는 예배 명칭으로 바꿨다. 이미 저장된 데모 데이터의 옛 이름도 자동으로 새 이름으로 바뀐다.

| 위치 | 이전 | 이후 | 근거 |
|---|---|---|---|
| 행사 1 (기본 행사) | 주일예배 | 대예배 | 매주 일요일 3층 대성전 '천원궁 천승대교회 대예배' |
| 행사 2 | 수요예배 | 천심원 특별철야정성 | 수요예배는 없고, 월~금 밤 10시~새벽 1시에 천심원 특별철야정성이 있음 (사용자 확인) |
| 행사 3 | 청년 모임 | 효정 청년모임 | 교회 카페의 '순회예배 및 효정 청년모임' |
| 기본 장소 | 본당 | 3층 대성전 | 대예배·기념예배 장소 |
| 고정 장소 QR 제목 | 주일 예배 출석 | 대예배 출석 | 위와 같음 |
| 일요일 도장 | 주일예배 | 대예배 | 위와 같음 |

그 밖에 확인된 예배: 순회예배, 송년예배, 임직·창립 기념예배.

출처
- 천원궁 천승대교회 대예배 영상: https://www.youtube.com/watch?v=KSZyx7PtRYM , https://www.youtube.com/watch?v=qUKXDI8Ipc8
- 임직기념예배 영상: https://www.youtube.com/watch?v=OBz0zYePOsA
- 순회예배 및 효정 청년모임: https://m.cafe.daum.net/CBG2030/Xw29/1901
- 창립 기념예배(3층 대성전): https://m.cafe.daum.net/CBG2030/Xw27/7
- 송년예배: https://www.ffwp.org/list/blank_view_all.php?menuKey=13&subKey=67&numberKey=25362

## 달력·천력·지문·아이콘 (7차)

| 항목 | 이전 | 이후 |
|---|---|---|
| 오늘 날짜 줄 (내 출석 QR) | 오늘은 천력 14년 11월 12일입니다. | 오늘은 2026년 12월 20일 일요일 (천력 14년 11월 12일)입니다. |
| 달력 제목 | 2026년 12월 · 천력 10월 23일 (1일의 천력만) | 2026년 12월 (큰 글자) + 아래 줄 '천력 10월 23일 ~ 11월 23일' |
| 요일 머리글 | 왼쪽 정렬 | 가운데 정렬 |
| 도장 찍은 날 칸 | 머리글과 같은 보라 바탕 | 바탕색 없음. 도장 그림만으로 표시 (머리글과 헷갈리지 않게) |
| 지문 등록 | 내 정보 → 생체인증 안에만 있어 찾기 어려움. 접근성 설정의 버튼은 QR 화면으로만 이동 | 내 출석 QR 화면 아래에 '다음부터 지문으로 찾기' 권유(지문을 쓸 수 있고 아직 등록 전일 때만). 접근성 설정 버튼은 생체인증 화면으로 이동 |
| 등록 전 '지문으로 찾기' | 등록된 생체인증이 없습니다. 지문 확인이 되지 않았어요. | 어디서 등록하는지 알려 주는 안내 (6개 언어) |
| 설정 톱니 아이콘 | 이빨은 위로 치우치고 구멍만 가운데여서 찌그러져 보임 (세로 중심 10.2) | (12,12) 기준 8개 이빨을 계산해 그린 대칭 모양 |

아이콘·컴포넌트 전수 점검(67쪽 × WebKit·Chromium × 아이폰 세로·아이패드 가로): SVG 늘어남·이미지/QR 찌그러짐 없음. 치우침은 톱니 하나뿐이었다.
참고: 지문(WebAuthn)은 https 또는 localhost 에서만 동작한다. IP 주소(127.0.0.1)로 열면 등록이 실패한다.
