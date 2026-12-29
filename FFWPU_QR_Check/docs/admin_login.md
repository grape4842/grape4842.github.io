# 관리자 로그인과 계정 인수인계

교회장님·간사님·현장 봉사자가 관리자 화면에 들어가는 방법입니다.
로그인 방식은 세 가지이고, 교회마다 쓸 방식을 고릅니다(교회장님만).

## 역할

| 역할 | 누구 | 할 수 있는 일 |
|---|---|---|
| 소유자(owner) | 교회장님 | 전부 + 관리자 계정·로그인 방식 관리 |
| 매니저(manager) | 간사님 | 명단 보기·수정, 엑셀 받기, 휴지통 복구, QR 재발급 |
| 스캐너(scanner) | 현장 봉사자 | QR 스캔·현장 도구만 (명단 화면은 못 엶) |

## 로그인 방식

| 방식 | 좋은 점 | 준비 |
|---|---|---|
| 이메일·비밀번호 | 따로 준비할 것 없음 | 없음 |
| 패스키 (Face ID·지문) | 가장 안전, 피싱 불가, 비밀번호 불필요 | 기기마다 「내 정보·보안」에서 한 번 등록 |
| Google 계정 | 교회 공용 Google 계정이면 인수인계가 쉬움 | 서버에 Google 클라이언트 ID 설정(아래, 무료) |

비용은 모두 무료입니다.

## 인수인계 순서

1. 교회장님이 식구 명단이나 「관리자 계정」에서 승인된 식구를 골라 「관리자로 지정」합니다. 식구 앱에 Google·카카오를 연결한 분은 그 계정으로 바로 로그인하고, 아니면 일회용 코드(10자리, 3일, 한 번만)가 나옵니다.
2. 받는 분은 관리자 로그인 화면의 「일회용 코드로 처음 들어오기」에 본인 이메일과 코드를 넣습니다. 처음이면 이 이메일이 로그인용 이메일이 됩니다.
3. 바로 「내 정보·보안」 화면이 열리고, 교회가 켠 방식 중 하나 이상을 등록합니다.
4. 그만두시는 분은 「관리자 해제」. 바로 로그아웃되고 관리자 권한만 없어지며, 식구 정보·출석 기록·감사 로그는 남습니다.
5. 휴대폰 분실·비밀번호 분실은 그 분 계정의 「로그인 초기화」 → 새 일회용 코드.

비밀번호를 말이나 문자로 전하지 않도록, 처음 비밀번호는 본인이 정합니다.

## 개인정보 보호 장치

- 관리자 화면(admin*.html, field*.html)은 로그인하거나 「시연으로 둘러보기」를 골라야 열립니다.
- 시연은 이 브라우저의 시연 데이터만 씁니다. 화면 위에 「시연 데이터」로 표시합니다.
- 실제 계정으로 로그인하면 명단을 서버에서 받아 **이 탭에만**(sessionStorage) 둡니다.
  탭·브라우저를 닫거나 로그아웃하면 지워집니다. 웹 시연판에서는 실제 데이터는 보기만 합니다.
- 조작이 없으면 자동 로그아웃합니다. 기본 1시간, 계정마다 30분 단위로 30분~5시간(`admin_users.session_minutes`, 마이그레이션 0005).
  - 본인: 「내 정보·보안 › 자동 로그아웃」(`PATCH /api/admin/me/session`). 소유자: 「관리자 계정」에서 다른 계정 것도 바꿈(`PATCH /api/admin/accounts/:id` 의 `session_minutes`).
  - 바꾸면 감사 로그 `admin.session_minutes`에 「이전 → 새 시간」을 남깁니다.
  - 화면 위에 「자동 로그아웃까지 약 ○분」과 「로그인 연장」 버튼(`POST /api/auth/extend`). 5분 전에 경고 대화상자를 띄우고 같은 버튼으로 연장합니다.
  - 서버도 같은 시간 동안 요청이 없는 세션을 끊습니다. 연장해도 로그인 자체의 최대 유지 시간(12시간)은 넘지 않습니다.
- 로그인 시도는 10분에 10번까지, 넘으면 10분 잠금(비밀번호·패스키·Google·일회용 코드 각각).
- 교회장님이 로그인 방식을 끌 때, 자기 계정으로 다시 들어올 방법이 없어지면 저장하지 않습니다.
- 소유자는 항상 한 명 이상. 내 계정의 역할을 스스로 낮추거나 멈출 수 없습니다.
- 서버에는 비밀번호 해시(PBKDF2), 패스키 공개키, Google 고유번호(sub), 세션·코드 해시만 저장합니다.

## 보안 강화 (무료 범위, 2026-12-21)

| 위협 | 막는 방법 | 위치 |
|---|---|---|
| 비밀번호·코드 대입 봇, 진짜 브라우저처럼 움직이는 AI 에이전트 | Cloudflare Turnstile 사람 확인. 공개 키(`TURNSTILE_SITE_KEY`, wrangler.jsonc)와 비밀 키(`TURNSTILE_SECRET_KEY`, secret)가 **둘 다** 있을 때만 켜지고, 화면은 `GET /api/auth/human-check`로 같은 상태를 받습니다 | `server/src/security.ts` `assert_human`, `prototype/js/human_check.js` |
| 감사 로그 몰래 고치기·지우기 | 해시 체인(`prev_id`·`prev_hash`·`row_hash`, 마이그레이션 0006). 비밀 키 `AUDIT_CHAIN_KEY`가 있으면 HMAC. 감사 로그 화면의 「기록 무결성 확인」(소유자, `GET /api/admin/audit/verify`) | `server/src/db.ts` `write_audit`·`verify_audit_chain` |
| 화면이 보낸 값으로 감사 로그 위조·누락 | 교회 설정 저장(`PATCH /api/admin/organization`)은 서버가 바꾸기 전·후를 비교해 항상 `org.update`로 남김 | `server/src/routes/admin.ts` |
| 다른 사이트 틀 안에 겹쳐 누르게 하기(클릭재킹) | 다른 사이트의 iframe 안이면 화면을 숨기고 맨 위 창으로 다시 엶(GitHub Pages는 응답 헤더를 못 바꿔 스크립트로) | `prototype/js/include.js` 맨 위 |
| API 응답을 다른 문서·틀에서 쓰기, HTTP 낮추기 | API 응답에 `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `Strict-Transport-Security` | `server/src/index.ts` |
| 개발용 출처가 운영에서 열려 있음 | 운영 `ALLOW_LOCALHOST_DEV=false`, 앱 웹뷰 출처는 `ALLOW_APP_WEBVIEW_ORIGINS`로 분리(지금은 false). 로컬은 `server/.dev.vars`(저장소에 안 올림, 예시는 `.dev.vars.example`) | `server/wrangler.jsonc` |
| AI 학습용 크롤러 | 사이트 `robots.txt`에서 GPTBot·ClaudeBot·CCBot·Google-Extended 등이 QR 출석 전체를 수집하지 않게 함. API는 User-Agent로도 막음 | `/robots.txt`, `security.ts` |

사람 확인을 요구하는 곳: 비밀번호 로그인, 일회용 코드, 서버 초기 설정, 기기 연결 코드, 식구 본인 등록·찾기·패스 옮기기.
패스키·Google 로그인은 그 자체가 암호 서명이라 사람 확인을 붙이지 않습니다.
앞으로 만들 네이티브 앱은 식구 등록·찾기·옮기기 화면에 Turnstile을 웹뷰로 넣거나, App Attest·Play Integrity로 바꿔 붙여야 합니다.

사람 확인 켜기·끄기: Cloudflare 대시보드 › Turnstile에서 위젯(도메인 `grape4842.github.io`, 관리형)을 만들고,
공개 키는 `wrangler.jsonc`의 `TURNSTILE_SITE_KEY`, 비밀 키는 `npx wrangler secret put TURNSTILE_SECRET_KEY`로 넣은 뒤 배포합니다.
끌 때는 `TURNSTILE_SITE_KEY`를 비우고 배포하면 화면과 서버가 함께 꺼집니다.

카카오 로그인(식구님·관리자) 켜기: 카카오디벨로퍼스에서 앱을 만들고 카카오 로그인을 켠 뒤,
REST API 키의 리다이렉트 URI에 `https://grape4842.github.io/FFWPU_QR_Check/prototype/find.html`(식구님)과 `https://grape4842.github.io/FFWPU_QR_Check/prototype/admin_login.html`(관리자)을 둘 다 등록합니다. 관리자는 다른 방법으로 먼저 로그인해 「내 정보·보안」에서 연결한 카카오 계정만 쓸 수 있습니다(이메일 자동 연결 없음).
REST API 키는 `wrangler.jsonc`의 `KAKAO_REST_API_KEY`, 클라이언트 시크릿은 `npx wrangler secret put KAKAO_CLIENT_SECRET`으로 넣고 배포합니다. 둘 다 있어야 버튼이 보입니다.

사람이 직접 해 둘 것(무료): Cloudflare·GitHub·Google 계정에 2단계 인증(가능하면 패스키), 소유자 계정은 패스키·Google 로그인 등록.

## Google 로그인 켜기 (서버 관리자용, 무료)

1. Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보 → OAuth 클라이언트 ID 만들기 → 웹 애플리케이션.
2. 승인된 자바스크립트 원본에 `https://grape4842.github.io` 를 넣습니다.
3. 나온 클라이언트 ID(공개 값)를 `server/wrangler.jsonc`의 `vars.GOOGLE_CLIENT_ID`에 넣고 배포합니다.
4. 교회장님이 「관리자 계정」에서 Google 방식을 켭니다.

### 현재 설정 (2026-12-20 완료)

- Google Cloud 프로젝트 `ffwpu-qr-check`, 결제 계정·유료 서비스 없음.
- 동의 화면: 「천승대교회 QR 출석」, 외부 대상, **프로덕션(게시 완료, 2026-12-20)**. 범위는 `openid`·`email`·`profile`만.
  로고 없이 기본 범위만 쓰므로 Google 심사 없이 게시되었습니다. 테스트 사용자 등록 없이 누구나 Google 로그인을 할 수 있고,
  관리자 화면에 들어오는 것은 서버의 관리자 계정 목록에 있는 사람뿐입니다.
  브랜딩: 홈페이지 `…/FFWPU_QR_Check/prototype/`, 개인정보처리방침 `…/prototype/privacy.html`, 승인된 도메인 `grape4842.github.io`.
  로고를 올리면 브랜드 인증 심사가 생기므로 넣지 않습니다.
- 웹 클라이언트 ID → `vars.GOOGLE_CLIENT_ID` (원본 `https://grape4842.github.io`).
- iOS 클라이언트 ID(번들 `io.github.grape4842.ffwpuqrcheck`) → `vars.GOOGLE_NATIVE_CLIENT_IDS`.
  서버는 두 ID 모두를 ID 토큰의 받는 쪽(aud)으로 인정합니다. Android 클라이언트는 SHA-1 지문이 정해지면 쉼표로 덧붙입니다.
- 웹은 Google 버튼이 주는 ID 토큰을 서버가 직접 검증하므로 **클라이언트 보안 비밀이 필요 없습니다.**
  콘솔에 넣은 리디렉션 URI(`/api/auth/google/callback`)는 지금 쓰지 않습니다. 나중에 리디렉션 방식이 필요할 때만 서버에 만듭니다.
- 데스크톱 클라이언트 ID는 아직 쓰는 곳이 없어 서버에 넣지 않았습니다.

참고: [Google ID 토큰 서버 검증](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token),
[패스키 지원 기기](https://passkeys.dev/device-support/)

## 코드 위치

| 무엇 | 어디 |
|---|---|
| 서버 로그인·계정 API | `server/src/routes/admin_auth.ts` |
| Google 토큰 검증 | `server/src/google.ts` (테스트: `server/tests/google.test.mjs`, `npm test`) |
| DB 변경 | `server/migrations/0002_admin_login_methods.sql` |
| 웹 로그인 상태·자동 로그아웃·페이지 규칙 | `prototype/js/admin_session.js` |
| 화면 | `admin_login.html`, `account.html?app=admin`(내 정보·보안), `admin_security.html`(이름·비밀번호·자동 로그아웃), `admin_accounts.html`(관리자 계정) |

## API

| 경로 | 설명 |
|---|---|
| `GET /api/auth/methods` | 켜진 로그인 방식, Google 클라이언트 ID |
| `GET /api/auth/human-check` | 사람 확인(Turnstile) 공개 키, 꺼져 있으면 `null` |
| `POST /api/auth/extend` | 로그인 연장 |
| `GET /api/admin/audit/verify` | 감사 로그 무결성 확인 (소유자) |
| `POST /api/auth/login` | 이메일·비밀번호 |
| `POST /api/auth/passkey/options`, `/verify` | 패스키 로그인 |
| `POST /api/auth/google` | Google ID 토큰 로그인 (같은 이메일 계정에 처음 한 번 자동 연결) |
| `POST /api/auth/invite` | 일회용 코드로 처음 들어오기 |
| `GET /api/admin/me/security` | 내 정보·보안 |
| `POST /api/admin/me/password` | 비밀번호 설정·변경 |
| `POST /api/admin/me/passkeys/options`, `POST /api/admin/me/passkeys`, `DELETE /api/admin/me/passkeys/:id` | 패스키 등록·삭제 |
| `POST`·`DELETE /api/admin/me/google` | Google 연결·해제 |
| `GET`·`PATCH /api/admin/login-methods` | 로그인 방식 (소유자) |
| `GET`·`POST /api/admin/accounts`, `PATCH /api/admin/accounts/:id`, `POST /api/admin/accounts/:id/reset-login` | 계정 관리 (소유자) |

## 다음 단계 후보

- 실제 데이터 수정(명단 수정·삭제 등)을 웹 화면에서 서버로 보내기. 지금은 앱에서 합니다.
