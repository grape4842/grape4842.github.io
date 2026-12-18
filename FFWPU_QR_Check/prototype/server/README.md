# FFWPU QR 출석 프로토타입 — 서버 설계

Cloudflare Workers + D1 기준 프로토타입입니다. 실제 가입·배포는 하지 않았으며, 이 폴더의 코드와 문서만 작성했습니다.

- `src/index.js` — 의존성 없는 순수 JavaScript Worker (snake_case)
- `schema.sql` — D1(SQLite) 스키마
- `wrangler.toml.example` — 설정 예시 (실제 값·비밀 없음)

## 1. 무료 티어 비교 (2026-12-18 확인)

| 항목 | Cloudflare Workers + D1 (Free) | Supabase (Free) | Firebase Spark (무료) |
|---|---|---|---|
| 요청/호출 | Workers 100,000건/일, 호출당 CPU 10ms | API 요청 무제한 표기, Auth 50,000 MAU | Firestore 읽기 50,000/일, 쓰기·삭제 각 20,000/일 |
| 데이터베이스 | D1 행 읽기 5,000,000/일, 행 쓰기 100,000/일, 저장 5GB(계정 합계), DB 10개 | Postgres 500MB/프로젝트, 활성 프로젝트 2개 | Firestore 저장 1GiB, 송신 10GiB/월 |
| 파일/송신 | Workers 송신 요금 없음(공식 가격 문서) | 파일 1GB, egress 5GB | Hosting 10GB 저장·360MB/일 전송(2차 출처) |
| 비활성 중단 | 없음(일일 한도 초과 시 오류) | **1주 비활성 시 프로젝트 일시정지** | 일일 쿼터 초과 시 해당 제품 중단 |
| 서버 코드 | Workers 포함 | Edge Functions 500,000회/월(2차 출처) | Cloud Functions·Cloud Storage는 Spark 불가, Blaze 필요(2차 출처) |
| 인증 | Access(Zero Trust) 무료 50명까지(2차 출처, 아래 참조) | Auth 포함(50,000 MAU) | Auth 50,000 MAU 수준 |
| 백업 | D1 내보내기 수동 운영 필요 | 자동 백업 없음(2차 출처) | 별도 구성 필요 |

출처:

- Cloudflare Workers/D1 공식 가격: https://developers.cloudflare.com/workers/platform/pricing/ — Free 100,000건/일·CPU 10ms, D1 읽기 5,000,000행/일·쓰기 100,000행/일·저장 5GB·DB 10개.
- Supabase 공식 가격: https://supabase.com/pricing — 500MB DB, 50,000 MAU, egress 5GB, 파일 1GB, 활성 프로젝트 2개, 1주 비활성 시 일시정지. 보조 확인: https://supabase.com/docs/guides/platform/billing-faq
- Firebase 공식 가격: https://firebase.google.com/pricing 및 https://firebase.google.com/docs/firestore/pricing — Firestore 1GiB, 읽기 50,000/일, 쓰기·삭제 각 20,000/일, 송신 10GiB/월.
- Cloudflare Access 무료 50명: 공식 페이지에서 직접 확인하지 못해 2026-12-15 확인된 2차 출처로 표기합니다. https://zerometric.net/research/cloudflare-zero-trust-free-plan-limits-2026/ (51명부터 사용자당 월 $7, 무료 로그 보관 24시간). 배포 전 공식 Zero Trust 요금 페이지에서 재확인이 필요합니다. 무료 활성화 시 결제수단 등록을 요구할 수 있다는 2차 보고도 있어, 가입 단계에서 확인해야 합니다.
- Access JWT 검증 방식 공식 문서: https://developers.cloudflare.com/changelog/product-group/developer-platform/22 — `Cf-Access-Jwt-Assertion` 헤더를 팀 도메인 JWKS와 AUD 태그로 검증.

### 이 용도에 대한 판단

- **Cloudflare(채택)**: 주 1회 행사처럼 간헐적으로 쓰는 출석 시스템은 Supabase 무료 프로젝트의 1주 비활성 일시정지와 정면으로 충돌합니다. 행사 당일 아침에 프로젝트가 멈춰 있는 상황이 가장 나쁜 실패입니다. Cloudflare는 비활성 중단이 없고, 아래 규모 추정으로는 일일 한도에 한참 못 미칩니다.
- **Supabase**: Postgres·Auth·RLS가 갖춰져 있어 개발은 편하지만, 무료 티어의 일시정지와 자동 백업 부재 때문에 실데이터 운영에는 Pro(월 $25부터, 2차 출처)가 사실상 필요합니다.
- **Firebase**: Firestore 쿼터 자체는 충분하지만, 서버 측 검증 로직(토큰 해시 대조, 감사 로그, 역할 검사)을 둘 Cloud Functions가 Spark에 없어 Blaze(종량제, 결제수단 필요)로 가야 합니다. 보안 규칙만으로 이 설계를 구현하면 감사 로그와 일회성 코드의 원자적 소모를 보장하기 어렵습니다.

### 규모 추정 (예시)

방문자 500명, 스캐너 4대, 행사 1일 기준: 출석 1건당 D1 쓰기는 출석 행 + 패스 갱신 + 감사 로그 + 속도 제한 카운터와 인덱스를 포함해 대략 6~8행입니다. 500건이면 약 4,000행으로 일일 쓰기 한도 100,000행의 4% 수준입니다. 요청 수도 수천 건 수준으로 100,000건/일에 못 미칩니다. 다만 무료 CPU 한도 10ms/호출은 Access JWT의 RSA 검증이 포함되므로, 실배포 후 Workers 로그로 CPU 시간을 측정해야 합니다. 초과가 잦으면 Workers Paid(월 $5부터)가 다음 단계입니다.

## 2. 인증 설계 — Cloudflare Access 채택

**선택: 직원(owner/manager/scanner)은 Cloudflare Access, 방문자는 계정 없는 단기 QR 토큰.** 자체 서명 JWT(비밀번호 로그인 직접 구현)는 채택하지 않았습니다.

근거:

- 직원은 최대 수십 명이라 Access 무료 50명 안에 들어갑니다. 비밀번호를 저장·재설정·유출 대응할 필요가 없어지고, 이메일 일회용 코드나 기존 IdP(Google 등)의 MFA를 그대로 씁니다.
- 자체 JWT 방식은 로그인, 비밀번호 해싱, 재설정 메일, 토큰 폐기, 무차별 대입 방어를 전부 직접 만들어야 하며, 개인정보를 다루는 시스템에서 가장 사고가 나기 쉬운 부분입니다.
- 방문자에게 계정을 만들게 하지 않으므로 Access 좌석을 소모하지 않고, 방문자 개인정보 수집도 이름 수준으로 줄일 수 있습니다.
- 단점: 경로별 Access 정책에는 커스텀 도메인이 필요하고(아래 배치 참조), 51번째 직원부터 요금 절벽(전원 유료)이 있습니다. 무료 로그 보관이 24시간뿐이라 감사 로그는 D1에 자체 보관합니다.

배치:

- `staff.example.org` — 이 Worker 연결 + Access 애플리케이션이 전체 경로 보호. 직원 화면과 직원 API 전용.
- `api.example.org` — 이 Worker 연결, Access 없음. 공개 API(`GET /api/config`, `POST /api/pass-claims`) 전용. `STAFF_HOSTNAME` 설정 때문에 직원 API는 이 호스트에서 404로 응답합니다.
- Worker는 Access 뒤에서도 `Cf-Access-Jwt-Assertion` JWT의 서명(RS256, 팀 JWKS)·`iss`·`aud`·만료를 직접 검증하고, 이메일이 `staff_users`에 활성 상태로 있을 때만 역할을 부여합니다. Access 정책에 들어 있어도 `staff_users`에 없으면 권한이 없습니다. 서비스 토큰(이메일 없음)은 직원 API에서 거부합니다.
- CORS는 `ALLOWED_ORIGIN`에 지정한 정확한 출처 하나만 허용합니다(`*` 금지). 동일 출처 배포면 설정하지 않는 편이 좋습니다.

## 3. 역할과 권한

| 역할 | 할 수 있는 일 |
|---|---|
| `owner` | 전부. 방문자 삭제(익명화), 전화·생년월일 전체 조회(감사 로그 기록), 감사 로그 조회 |
| `manager` | 방문자 등록·수정, 마스킹된 목록 조회, 수령 코드 발급, 출석 확인 |
| `scanner` | 출석 확인만. 응답에는 이름과 상태만 포함(생년월일·전화 없음) |
| `visitor` | 계정 없음. 일회성 수령 코드로 QR 패스 수령만 가능 |

## 4. API

| 메서드·경로 | 권한 | 설명 |
|---|---|---|
| `GET /api/config` | 공개 | 행사명·날짜·출석 개폐·개인정보 고지 버전만 반환 |
| `POST /api/pass-claims` | 공개(속도 제한) | `{claim_code}` → 일회성 소모 후 QR 토큰 1회 반환 |
| `POST /api/check-ins` | scanner 이상 | `{qr_token, event_id, idempotency_key}`. 중복 스캔은 `already_checked_in: true` |
| `GET /api/visitors` | manager 이상 | `q`, `limit`(최대 100), `offset`. 전화는 마스킹, 생년월일은 연도만. `include_sensitive=1`은 owner만, 감사 로그 기록 |
| `POST /api/visitors` | manager 이상 | `{display_name, birth_date?, phone?, consent_privacy: true}`. 응답에 일회성 `claim_code` 포함 |
| `PATCH /api/visitors/:id` | manager 이상 | `display_name`, `birth_date`, `phone`만 수정 가능(허용 목록) |
| `DELETE /api/visitors/:id` | owner | 개인정보 익명화 + 패스·코드 폐기. 출석 행은 집계용으로 유지 |
| `POST /api/visitors/:id/claim-codes` | manager 이상 | 수령 코드 재발급(기존 미사용 코드는 폐기) |
| `GET /api/audit-logs` | owner | 최신순. `ip_hash`는 API로 노출하지 않음 |
| `GET /api/me` | 직원 | 본인 역할 확인(프런트엔드용 보조) |

오류 응답은 `{error: {code, message}}` 형식이며, 토큰·코드가 틀린 경우와 만료·폐기된 경우를 구분해 알려 주지 않습니다.

## 5. 토큰 만료와 개인정보 보호

- **수령 코드**: 128비트 무작위, 기본 24시간(최대 72시간) 만료, 1회 사용. DB에는 SHA-256 해시만 저장합니다. 재발급하면 기존 코드는 폐기됩니다.
- **QR 패스 토큰**: 256비트 무작위 불투명 토큰, 기본 12시간(최대 168시간) 만료, 행사(`event_id`) 범위 제한, 해시만 저장. DB가 유출돼도 QR을 복원할 수 없습니다. QR에는 토큰 자체를 넣거나, URL이 필요하면 서버로 전송되지 않는 프래그먼트(`#`) 뒤에 넣으세요. 쿼리 문자열에 넣으면 로그에 남습니다.
- **최소 수집**: 이름만 필수입니다. 생년월일·전화는 선택 항목이며, 목적이 동명이인 구분이나 연령대 확인이라면 전체 생년월일 대신 출생 연도나 연령대만 받는 쪽을 권합니다. 자유 서술 메모 칸은 의도적으로 만들지 않았습니다. 등록 시 `consent_privacy: true`와 고지 버전을 기록합니다.
- **마스킹**: 목록에서는 전화 뒷 4자리와 출생 연도만 보입니다. 전체 조회는 owner 전용이며 감사 로그에 남습니다.
- **감사 로그**: 등록·수정(변경 필드 이름만)·삭제·민감정보 조회·코드 발급·패스 수령·출석을 기록합니다. IP는 원본이 아니라 `IP_HASH_PEPPER` 비밀값으로 HMAC한 해시만 저장합니다. D1 자체는 변조 방지를 보장하지 않으므로, 필요하면 주기적으로 내보내 별도 보관하세요.
- **보관·파기**: 행사 종료 후 보관 기간을 정해 두고, 기간이 지나면 방문자 행을 익명화하거나 DB를 내보낸 뒤 삭제하는 절차가 필요합니다(자동화는 미구현). 동의 철회 요청은 owner의 `DELETE`로 처리합니다.
- **법적 검토 필요**: 한국 개인정보보호법상 수집 목적·보관 기간·제3자 제공/처리위탁·국외 이전(Cloudflare) 고지 문안은 실제 운영 전에 담당자가 검토해야 합니다. 이 문서는 법률 자문이 아닙니다.
- 필드 단위 암호화(전화·생년월일 AES-GCM)는 프로토타입에서 구현하지 않았습니다. D1의 저장 시 암호화와 접근 통제·마스킹으로 대신하며, 실운영 전환 시 키 관리·검색 요건과 함께 재검토하세요.

## 6. 속도 제한

- 코드 내장(D1 고정 윈도우): 패스 수령은 IP 해시 기준 10회/10분, 출석은 직원당 300회/분, 방문자 등록은 직원당 60회/분. `IP_HASH_PEPPER`가 없으면 패스 수령은 503으로 닫힙니다(IPv4 해시는 페퍼 없이는 역추적이 쉬움).
- 배포 시 추가 권장: Cloudflare 대시보드의 Rate Limiting 규칙을 `POST /api/pass-claims`에 걸고(요금제별 규칙 수 확인 필요), 수령 화면에 Turnstile을 붙이는 것을 검토하세요. 둘 다 이 프로토타입에는 포함하지 않았습니다.
- 요청 본문은 16KB로 제한하고, JSON이 아닌 요청은 거부합니다. 모든 응답에 `no-store`, `nosniff`, `referrer-policy: no-referrer`를 붙입니다.

## 7. 배포 절차 (실행하지 않음 — 순서만 기록)

1. Cloudflare 계정에서 Zero Trust를 활성화하고 팀 도메인을 정합니다. Access 애플리케이션을 `staff.example.org` 전체 경로로 만들고, 직원 이메일/그룹만 허용하는 정책을 겁니다. 애플리케이션의 AUD 태그를 복사합니다.
2. `wrangler.toml.example`을 `wrangler.toml`로 복사해 도메인·`TEAM_DOMAIN`·`POLICY_AUD`·`STAFF_HOSTNAME`을 채웁니다. 비밀값은 파일에 넣지 않습니다.
3. D1 데이터베이스를 만들고(`npx wrangler d1 create ...`) 반환된 `database_id`를 설정에 넣은 뒤, `npx wrangler d1 execute <DB명> --remote --file=schema.sql`로 스키마를 적용합니다.
4. `npx wrangler secret put IP_HASH_PEPPER`로 긴 무작위 비밀값을 등록합니다.
5. 최초 owner를 직접 등록합니다(예시 이메일은 실제 값으로 교체):
   `INSERT INTO staff_users (id, email_lower, display_name, role, is_active, created_at, updated_at) VALUES ('owner-1', 'owner@example.org', '관리자', 'owner', 1, '2026-12-18T00:00:00.000Z', '2026-12-18T00:00:00.000Z');`
6. `npx wrangler deploy` 후, 두 호스트네임을 Worker에 연결합니다. 행사 시간에만 `CHECK_IN_OPEN`을 `"true"`로 바꿔 재배포하거나 대시보드에서 변경합니다.
7. 점검: 공개 호스트에서 직원 API가 404인지, Access 로그인 후 `/api/me`가 역할을 반환하는지, scanner 계정으로 `GET /api/visitors`가 403인지, 수령 코드 재사용이 거부되는지, 만료 토큰 출석이 거부되는지 확인합니다.
8. 운영 중: D1 사용량(행 읽기/쓰기)과 Workers CPU 시간을 주기적으로 확인하고, `rate_limit_buckets`의 만료 행과 보관 기간이 지난 개인정보를 정리하는 정기 작업을 마련하세요.

## 8. 미구현·주의

- 프런트엔드(스캐너 화면, 수령 화면), Turnstile, 정기 정리/백업 자동화, 필드 암호화는 포함하지 않았습니다.
- 단일 행사(`EVENT_ID`) 전제입니다. 여러 행사를 동시에 운영하려면 행사 테이블과 행사별 권한이 필요합니다.
- Access 무료 50명·결제수단 요구 여부는 2차 출처 기준이라 가입 시 공식 요금으로 재확인이 필요합니다.
- 이 코드는 구문 검사만 마쳤고, 실제 Cloudflare 환경에서의 동작 검증은 배포 단계에서 해야 합니다.
