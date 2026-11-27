# 가치관 경매 온라인 게임 설정 안내

게임 파일은 `FFWPU/value_auction_game/` 폴더에 모아 두었습니다. `value_auction_game.html`은 원본 설명·활동지, `participant.html`은 참가자, `moderator.html`은 사회자, `display.html`은 전광판 화면입니다. 모든 HTML은 `css/value_auction_game.css`를 기반 스타일로 불러오며, 앱 화면에는 `css/auction_app.css`도 함께 적용됩니다.

참가자용, 사회자용, 대형 화면용 페이지를 온라인에서 같은 게임 상태로 연결합니다. 데이터는 Supabase에 저장되며, 사회자는 한 번 게임을 만들고 방 코드를 참가자에게 공유합니다. 참가자는 휴대폰·태블릿·PC에서 입찰하고, 사회자는 별도 화면에서 품목을 진행하며, 대형 화면 페이지는 읽기 전용으로 현황을 보여줍니다.

## 1. Supabase 온라인 프로젝트 만들기

1. [Supabase](https://supabase.com/)에서 계정을 만들고 새 프로젝트를 생성합니다.
2. 프로젝트가 준비되면 프로젝트 대시보드의 **SQL Editor**를 엽니다.
3. `FFWPU/value_auction_game/auction_setup.sql` 파일 전체를 SQL Editor에 붙여 넣고 실행합니다. 이미 이전 SQL을 실행했다면 이 파일을 다시 실행해 권한·요청 제한·7일 보관 정책을 반영합니다. 이 스크립트는 Supabase Cron을 켜고 매시간 만료 자료 정리 작업을 예약합니다.
4. 프로젝트 설정의 **API Keys** 화면에서 Project URL과 공개용 Publishable key (`sb_publishable_...`)를 확인합니다. 이 공개 키는 웹 페이지 연결용이므로 프로젝트 소유자가 대시보드에서 받아 설정 파일에 입력합니다. 데이터베이스 비밀번호가 아니며, `service_role` 또는 `secret` 키는 브라우저 파일에 넣거나 공유하지 마세요. [Supabase 공식 API 키 안내](https://supabase.com/docs/guides/getting-started/api-keys)
5. Supabase Dashboard의 **Authentication → Sign In / Providers**에서 **Anonymous Sign-Ins**를 켭니다. 게임은 이메일·비밀번호 대신 익명 인증 세션으로 방 구독 권한을 확인합니다.

## 2. 웹 페이지에 연결 정보 넣기

`js/auction_config.js`를 열어 아래 빈 문자열 두 곳만 본인의 프로젝트 정보로 바꿉니다.

```js
window.auction_config = {
  project_url: "https://여기에-프로젝트-id.supabase.co",
  public_key: "공개용 키"
};
```

Publishable key는 브라우저에서 쓰도록 공개된 키이며, 데이터베이스 비밀번호가 아닙니다. 이 게임은 RLS와 데이터베이스 함수를 사용해 쓰기 권한을 제한합니다. `secret` 또는 기존 `service_role` 키는 절대 입력하거나 공유하지 마세요.

## 3. 온라인으로 게시

이 게임은 브라우저의 `file://` 로컬 파일 주소에서는 온라인 입찰용으로 동작하지 않습니다. GitHub Pages 같은 HTTPS 웹 호스팅에 아래 파일 변경을 게시해야 합니다.

- `participant.html` — 참가자용 입찰 화면
- `moderator.html` — 사회자 게임 관리 화면
- `display.html` — 프로젝터용 전체 현황 화면
- `js/auction_app.js`, `js/auction_config.js`, `css/auction_app.css`, `auction_setup.sql`

저장소 루트의 `root.css`가 있어야 공통 색상 토큰이 적용됩니다. 참가자 잔액은 개인 인증 토큰으로 본인 화면에서만 불러오며, 사회자와 전광판의 상태 응답에는 잔액을 포함하지 않습니다. 입찰 중에는 입찰 금액만 공개하고, 사회자가 낙찰을 확정한 뒤에 낙찰자 이름을 공개합니다. 최근 입찰 기록에도 참가자 이름을 표시하지 않습니다. 게임 상태 변경은 비공개 Realtime 채널로 전달하고, 방 멤버가 아닌 익명 사용자에게 채널 권한을 주지 않습니다.

## 4. 행사 당일 진행

1. `moderator.html`을 열고 8자 이상의 사회자 비밀번호를 입력해 새 게임을 만듭니다.
2. 화면의 방 코드와 입장 링크를 참가자에게 공유합니다.
3. 참가자가 별명을 입력하고 입장하면 사회자 화면과 프로젝터 화면에는 참가자 이름만 표시됩니다. 잔액은 각 참가자 본인 화면에서만 확인하며, 모든 참가자는 **가상 1,000,000원**으로 시작합니다.
4. 사회자가 품목을 선택하고 게임을 시작한 뒤, 품목을 하나씩 열고 낙찰을 확정합니다. 입찰은 10,000원 단위이며 보유 잔액을 넘을 수 없습니다.
5. 사회자 화면에서 **전광판 전체 품목 보기**를 눌러 프로젝터에 띄웁니다. 전체 42개 품목의 상태와 낙찰 결과가 한 화면에 표시됩니다.

매시간 생성 시각이 7일보다 오래된 게임을 정리합니다. 게임에 연결된 참가자, 입찰, 낙찰, 방 권한 기록도 함께 삭제됩니다. 이전 버전의 실시간 이벤트 행과 요청 제한 카운터도 7일보다 오래되면 정리합니다. 이 정리 작업은 수정된 `auction_setup.sql`을 Supabase SQL Editor에서 실행한 뒤에만 동작합니다.

사회자 비밀번호는 브라우저 세션에만 저장하고 URL에 넣지 않습니다. 다음 실행 화면 명칭을 통일했습니다: 방 코드, 사회자 비밀번호, 입장 링크, 참가자 화면, 사회자 화면, 공유 현황 화면. 참가자 화면에는 참가자 별명과 입찰 기록이 보이고, 잔액은 각 참가자 본인 화면에만 보입니다. 실명이나 민감한 개인정보를 입력하지 않도록 안내하세요. 확정된 낙찰 결과는 방 멤버에게 공개됩니다.

원본 `value_auction_game.html`은 이 폴더 안에 보존했습니다. 기존 42개 가치 목록과 활동지 표를 유지했고, 전광판에는 전체 품목의 출품·낙찰 현황을 표시합니다.

## 파일 역할

- `auction_setup.sql`: Supabase 데이터베이스와 안전한 게임 조작 함수
- `participant.html`: 참가자별 입찰 화면
- `moderator.html`: 사회자 진행·관리 화면
- `display.html`: 프로젝터용 공유 화면
- `js/auction_config.js`: Supabase 연결 값
- `js/auction_app.js`: 화면 동작, 입찰, 익명 세션, 비공개 실시간 상태 갱신
- `css/auction_app.css`: `root.css` 색상 토큰을 사용하는 반응형 스타일

## 접근성·대비 점검

- 라이트·다크 테마에서 기본 글자, 보조 글자, 기본 버튼, 경고, 포커스 표시, 경계 색 조합의 대비를 계산했습니다. 확인한 조합은 WCAG 2.2 AA 텍스트 대비 4.5:1 및 비텍스트 대비 3:1 기준을 넘습니다.
- 입력에는 연결된 라벨을 두고, 게임 상태와 입찰 결과는 화면 읽기 도구가 감지할 수 있는 상태 영역으로 알립니다. 키보드 초점 표시, 작은 화면 재배치, 줄임 애니메이션 설정, 강제 색상 모드도 반영했습니다.
- 실제 게임 동작은 Supabase 프로젝트 연결 후 행사 기기에서 확인해야 합니다. WCAG 전체 적합성 인증이나 실제 보조 기술 조합 검증을 의미하지는 않습니다.

## 사용한 공식 기술 문서

- [Supabase Database Functions](https://supabase.com/docs/guides/database/functions)
- [Supabase Realtime Broadcast 권한](https://supabase.com/docs/guides/realtime/authorization)
- [Supabase 익명 로그인과 남용 방지](https://supabase.com/docs/guides/auth/auth-anonymous)
- [Supabase Cron](https://supabase.com/docs/guides/cron)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

브라우저용 Supabase JavaScript SDK는 공식 저장소의 v2.119.0 릴리스를 고정해 불러옵니다. [공식 릴리스](https://github.com/supabase/supabase-js/releases/tag/v2.119.0).
