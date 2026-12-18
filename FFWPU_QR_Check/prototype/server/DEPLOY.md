# 배포 절차 — FFWPU QR 출석 서버

Cloudflare Workers + D1 + Cloudflare Access 기준입니다.
이 문서는 **로그인이 필요한 단계를 사람이 직접 수행**하는 순서입니다.
코드는 자리 표시 값이 남아 있으면 직원 API를 503으로 닫으므로,
아래 값을 다 채우기 전에는 배포해도 인증이 열리지 않습니다.

준비물:

- Cloudflare 계정과, DNS를 Cloudflare에서 관리하는 도메인 1개
  (예: `staff.내도메인` 직원용, `api.내도메인` 공개용 서브도메인 2개)
- Node.js 22 이상이 설치된 PC
- 직원 이메일 목록 (owner / manager / scanner 역할 구분)

주의: Zero Trust(Access) 무료 플랜의 인원 한도와 결제수단 등록 요구
여부는 가입 시점의 공식 요금 페이지에서 다시 확인하세요.
(README의 무료 티어 비교 참조. 2차 출처 기준 무료 50명.)

## 1. Wrangler 로그인

```sh
cd prototype/server
npx wrangler@latest login      # 브라우저가 열리고 Cloudflare 로그인
npx wrangler whoami            # 계정 ID(account_id) 확인
```

`whoami` 출력의 Account ID를 메모합니다. 로그인은 이 PC에만 저장되며
저장소에 올라가지 않습니다.

## 2. D1 데이터베이스 생성과 스키마 적용

```sh
npx wrangler d1 create ffwpu-qr-check
# 출력된 database_id 를 메모
```

신규 DB에 스키마를 적용합니다.

```sh
npx wrangler d1 execute ffwpu-qr-check --remote --file=schema.sql
npx wrangler d1 execute ffwpu-qr-check --remote \
  --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

테이블 9개(audit_logs, check_ins, claim_codes, events, passes,
rate_limit_buckets, staff_users, venues, visitors)가 보이면 성공입니다.

> 이미 구버전(v1) 스키마를 적용한 DB가 있다면 `schema.sql`을 다시
> 실행하지 말고, 백업 후 마이그레이션을 한 번만 실행하세요.
>
> ```sh
> npx wrangler d1 export ffwpu-qr-check --remote --output=backup.sql
> npx wrangler d1 execute ffwpu-qr-check --remote \
>   --file=migrations/0002_events_approval.sql
> ```

## 3. Zero Trust 활성화와 Access 애플리케이션

1. Cloudflare 대시보드 → Zero Trust를 활성화하고 팀 도메인을 정합니다.
   팀 도메인은 `https://<팀이름>.cloudflareaccess.com` 형태입니다.
2. Access → Applications → Add an application → Self-hosted.
   - Application domain: `staff.내도메인`, Path: 비워 둠(전체 경로)
   - Policy: Action = Allow, Include = 직원 이메일(또는 이메일 도메인/그룹)
3. 저장 후 애플리케이션 상세에서 **Application Audience (AUD) Tag**를
   복사합니다.
4. `api.내도메인`에는 Access 애플리케이션을 만들지 않습니다.
   공개 API(신청·패스 수령) 전용이며, 직원 API는 코드의
   `STAFF_HOSTNAME` 검사로 이 호스트에서 404를 반환합니다.

## 4. wrangler.toml 값 채우기

`wrangler.toml`에서 아래를 실제 값으로 교체합니다.

| 항목 | 값 |
|---|---|
| `account_id` | 1단계 `whoami`의 Account ID |
| `routes` 두 줄 | `staff.내도메인`, `api.내도메인` |
| `database_id` | 2단계 D1 생성 출력값 |
| `TEAM_DOMAIN` | `https://<팀이름>.cloudflareaccess.com` |
| `POLICY_AUD` | 3단계 AUD 태그 |
| `STAFF_HOSTNAME` | `staff.내도메인` |
| `ALLOWED_ORIGIN` | 프런트엔드가 다른 출처일 때만 그 출처 하나. 동일 출처면 줄 삭제. `*` 금지 |

실제 AUD·계정 ID를 저장소에 올릴지는 팀 정책으로 정하세요.
비밀값은 아니지만, 올리지 않는 편이 안전합니다.

## 5. 시크릿 등록

```sh
# 긴 무작위 값 생성 (예시)
openssl rand -base64 48
npx wrangler secret put IP_HASH_PEPPER   # 프롬프트에 위 값 붙여넣기
```

- `IP_HASH_PEPPER`는 IP·전화번호 해시에 쓰는 비밀값입니다.
  없으면 패스 수령·신청 API가 503으로 닫힙니다.
- 이 값을 바꾸면 기존 IP/전화 해시와 대조가 안 됩니다.
  유출이 의심될 때만 교체하고, 교체 사실을 기록하세요.
- (선택) 신청 폼에 Turnstile을 붙이려면 위젯을 만들고
  `npx wrangler secret put TURNSTILE_SECRET_KEY` 로 등록합니다.
  등록하면 `POST /api/registrations`가 `turnstile_token`을 요구합니다.

## 6. 최초 owner 등록

Access를 통과해도 `staff_users`에 없으면 권한이 없습니다.
최초 owner 한 명만 SQL로 직접 넣고, 나머지는 배포 후
`POST /api/staff`(owner 전용)로 추가합니다.

```sh
npx wrangler d1 execute ffwpu-qr-check --remote --command "
INSERT INTO staff_users (id, email_lower, display_name, role, is_active, created_at, updated_at)
VALUES ('owner-0001', '본인이메일@example.com', '관리자', 'owner', 1,
        strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now'));"
```

이메일은 Access 로그인에 쓰는 이메일과 같아야 하며 소문자로 넣습니다.

## 7. 배포

```sh
npm run check     # 문법 검사
npm test          # 로컬 mock D1 API 테스트 (네트워크 불필요)
npx wrangler deploy
```

`routes`의 커스텀 도메인은 배포 시 Cloudflare DNS에 자동 연결됩니다.
`workers_dev = false`이므로 `*.workers.dev` 주소로는 접속할 수 없습니다.

## 8. 배포 후 점검 체크리스트

- [ ] `https://api.내도메인/api/health` → `{"ok":true,...}`
- [ ] `https://api.내도메인/api/visitors` → 404 (직원 API가 공개 호스트에서 닫힘)
- [ ] `https://staff.내도메인/api/me` → Access 로그인 후 본인 역할 반환
- [ ] `staff_users`에 없는 이메일로 Access 로그인 → `/api/me` 403
- [ ] scanner 계정으로 `GET /api/visitors` → 403,
      `POST /api/check-ins`만 가능
- [ ] 장소·행사 생성 → 신청(`POST /api/registrations`) → 승인 →
      수령 코드 발급 → 패스 수령 → QR 출석 → 같은 QR 재스캔 시
      `already_checked_in: true`
- [ ] 정원 1명 행사에서 2명 승인 시 둘째가 `waitlisted`이고,
      첫째 삭제 시 자동 승격되는지
- [ ] 수령 코드 재사용 거부, 만료 토큰 출석 거부
- [ ] CSV 내보내기에서 전화번호가 마스킹되고, 이름이 `=...`인
      방문자가 수식으로 실행되지 않는지 (`'=...`로 표시)
- [ ] 행사 종료 후 `check_in_open` / `registration_open`을
      `PATCH /api/events/:id`로 닫았는지

## 9. 운영

- **행사 개폐**: 재배포 없이 `PATCH /api/events/:id`
  (`check_in_open`, `registration_open`, `capacity`)로 조절합니다.
  정원 증가·삭제·반려 시 대기자 자동 승격이 일어납니다.
- **백업**: 행사 전후로
  `npx wrangler d1 export ffwpu-qr-check --remote --output=backup-YYYYMMDD.sql`
  백업 파일에는 개인정보가 들어가므로 보관 장소와 기간을 정하세요.
- **보관·파기**: 보관 기간이 지난 방문자는 owner가
  `DELETE`(삭제) 후 `POST /api/visitors/:id/anonymise`(익명화)로
  파기합니다. 삭제만 한 상태는 복구 가능하므로 무기한 두지 마세요.
- **속도 제한**: 코드 내장 제한(패스 수령·신청 IP당 10회/10분 등)에
  더해, 대시보드 Rate Limiting 규칙을 `POST /api/pass-claims`와
  `POST /api/registrations`에 거는 것을 권장합니다(요금제별 규칙 수 확인).
- **정리 작업**: `rate_limit_buckets`의 만료 행은 주기적으로 지우세요.
  `DELETE FROM rate_limit_buckets WHERE expires_at < strftime('%Y-%m-%dT%H:%M:%fZ','now');`
- **사용량**: D1 행 읽기/쓰기와 Workers CPU 시간을 주기적으로
  확인하세요. 무료 한도(요청 100,000건/일, CPU 10ms/호출)를 자주
  넘으면 Workers Paid 전환을 검토합니다.
- **롤백**: `npx wrangler deployments list` 후
  `npx wrangler rollback` (스키마 변경은 롤백되지 않으므로
  마이그레이션 전 백업이 기준입니다).
- **직원 변경**: `POST/PATCH/DELETE /api/staff`(owner 전용).
  삭제는 비활성화이며, 마지막 owner는 강등·비활성화할 수 없습니다.
  Access 정책의 이메일 목록도 함께 갱신하세요.

## 남은 로그인 단계 요약

코드·스키마·설정 파일은 준비됐습니다. 사람이 직접 해야 하는 것은
① Cloudflare 로그인(`wrangler login`), ② D1 생성, ③ Zero Trust/Access
설정과 AUD 복사, ④ `wrangler.toml` 자리 표시 교체, ⑤ 시크릿 등록,
⑥ 최초 owner SQL 등록, ⑦ `wrangler deploy`와 점검 체크리스트입니다.
