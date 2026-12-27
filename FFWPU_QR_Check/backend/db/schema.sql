-- =====================================================================
-- QR 출석 플랫폼 PostgreSQL 스키마 (PostgreSQL 15+)
-- 타입 정의: packages/shared-types/src/models.ts 와 이름을 맞춘다.
-- =====================================================================

create extension if not exists pgcrypto;  -- gen_random_uuid(), gen_random_bytes()

-- ---------------------------------------------------------------------
-- 기관(교회) 설정 · 노코드 브랜딩 · 동적 항목 스키마
-- ---------------------------------------------------------------------
create table organizations (
  id                      uuid primary key default gen_random_uuid(),
  name                    varchar(120) not null,
  logo_url                text,
  theme_hex               varchar(7)  not null default '#1d4ed8',  -- 관리자가 고른 원래 색
  accessible_bg_hex       varchar(7)  not null default '#1c4bd1',  -- 7:1 보정된 버튼 배경
  accessible_fg_hex       varchar(7)  not null default '#ffffff',  -- 보정 배경 위 글자색
  app_icon_preset         varchar(40) not null default 'default',
  welcome_template        jsonb not null default '{}'::jsonb,      -- { "ko": "{name}님, 반갑습니다!" }
  field_schemas           jsonb not null default '[]'::jsonb,      -- field_schema[]
  terminology             jsonb not null default '{"member_noun":"방문자","org_noun":"기관"}'::jsonb,
  max_passes_per_device   smallint not null default 4 check (max_passes_per_device between 1 and 10),
  duplicate_scan_minutes  smallint not null default 30 check (duplicate_scan_minutes between 0 and 1440),
  privacy_policy_version  varchar(20) not null default '2026-12-01',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint field_schemas_is_array check (jsonb_typeof(field_schemas) = 'array')
);

-- ---------------------------------------------------------------------
-- 관리자 (역할별 권한: owner > manager > scanner)
-- ---------------------------------------------------------------------
create type admin_role as enum ('owner', 'manager', 'scanner');

create table admin_users (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations(id) on delete cascade,
  email         varchar(254) not null,
  display_name  varchar(60) not null,
  role          admin_role not null default 'scanner',
  -- 사용하지 않을 때 자동 로그아웃까지 시간(분): 30분 단위, 30분~5시간, 기본 1시간
  session_minutes smallint not null default 60
    check (session_minutes between 30 and 300 and session_minutes % 30 = 0),
  created_at    timestamptz not null default now(),
  unique (org_id, email)
);

-- ---------------------------------------------------------------------
-- 방문자 마스터
-- qr_token: 추측 불가능한 난수. 이름·전화번호 등 개인정보를 QR에 넣지 않는다.
-- ---------------------------------------------------------------------
create table visitors (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references organizations(id) on delete cascade,
  qr_token            varchar(43) not null unique
                        default translate(encode(gen_random_bytes(32), 'base64'), '+/=', '-_'),
  qr_token_issued_at  timestamptz not null default now(),
  profile_data        jsonb not null default '{}'::jsonb,
  preferred_locale    varchar(5) not null default 'ko'
                        check (preferred_locale in ('ko', 'en', 'ja', 'zh-TW', 'zh-CN', 'fil')),
  attendance_count    integer not null default 0,
  last_checked_in_at  timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- 연락처: 관리자 화면에서만 열람. QR·스캔 화면·출석 스냅샷에는 넣지 않는다.
  contact_phone       varchar(16),                               -- E.164 형식 (예: +821012345678)
  contact_phone_alt   varchar(16),                               -- 보호자·가족 연락처 (선택)
  contact_note        varchar(60),                               -- 예: "딸", "배우자"
  deleted_at          timestamptz,                               -- Soft Delete (30일 휴지통)
  -- 본인 등록은 담당자(14세 미만은 보호자 또는 담당자) 확인 전까지 pending. 현장 등록은 approved
  approval_status     varchar(10) not null default 'approved' check (approval_status in ('approved', 'pending')),
  approval_reason     varchar(10) check (approval_reason in ('self', 'minor')),
  approved_by         varchar(60),                               -- 'admin:<id>' 또는 'guardian:<visitor id>'
  approved_at         timestamptz,
  deletion_requested_at timestamptz,                             -- 본인이 패스에서 삭제 요청한 시각
  constraint profile_data_is_object check (jsonb_typeof(profile_data) = 'object'),
  constraint contact_phone_e164 check (contact_phone is null or contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  constraint contact_phone_alt_e164 check (contact_phone_alt is null or contact_phone_alt ~ '^\+[1-9][0-9]{7,14}$')
);

create index visitors_org_active_idx on visitors (org_id) where deleted_at is null;
create index visitors_trash_idx      on visitors (org_id, deleted_at) where deleted_at is not null;
create index visitors_profile_gin    on visitors using gin (profile_data jsonb_path_ops);
-- 연락처 검색(동명이인 구분·중복 등록 확인)
create index visitors_contact_idx    on visitors (org_id, contact_phone) where contact_phone is not null and deleted_at is null;

-- 가족 공용 폰 대응: 한 기기에 여러 패스, 한 사람이 기기 교체 가능
create table visitor_devices (
  id          uuid primary key default gen_random_uuid(),
  visitor_id  uuid not null references visitors(id) on delete cascade,
  device_id   varchar(128) not null,
  platform      varchar(10) not null check (platform in ('android', 'ios', 'web')),
  device_model  varchar(80),   -- 예: "SM-S938N" / "iPhone16,2"  (앱이 보고하는 모델 식별자)
  device_name   varchar(80),   -- 사람이 읽는 이름. 예: "Galaxy S25 Ultra" (모델 식별자에서 변환, 없으면 null)
  os_version    varchar(40),   -- 예: "Android 16" / "iOS 26.1"
  app_version   varchar(20),   -- 예: "1.0.3"
  last_seen_at  timestamptz,   -- 마지막으로 패스를 연 시각 (오래된 기기 정리용)
  push_token    text,
  bound_at    timestamptz not null default now(),
  revoked_at  timestamptz
);
create unique index visitor_devices_active_uq on visitor_devices (visitor_id, device_id) where revoked_at is null;
create index visitor_devices_device_idx on visitor_devices (device_id) where revoked_at is null;

-- 새 휴대폰으로 패스 옮기기: 담당자가 만든 1회용 코드 (10분, 한 번만). 아이디·비밀번호 대신 쓴다
create table pass_claims (
  code        varchar(12) primary key,
  org_id      uuid not null references organizations(id) on delete cascade,
  visitor_id  uuid not null references visitors(id) on delete cascade,
  created_by  uuid,
  expires_at  timestamptz not null,
  used_at     timestamptz
);
create index pass_claims_visitor_idx on pass_claims (visitor_id) where used_at is null;

-- ---------------------------------------------------------------------
-- 행사(세션) · 출석 이력
-- ---------------------------------------------------------------------
create table attendance_events (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references organizations(id) on delete cascade,
  name       varchar(120) not null,
  starts_at  timestamptz not null,
  ends_at    timestamptz
);
create index attendance_events_org_time_idx on attendance_events (org_id, starts_at desc);

create table attendance_logs (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organizations(id) on delete cascade,
  visitor_id     uuid not null references visitors(id) on delete cascade,  -- 방문자 파기 시 이력도 파기
  event_id       uuid references attendance_events(id) on delete set null,
  scanned_by     uuid references admin_users(id) on delete set null,
  checked_in_at  timestamptz not null default now(),
  snapshot_data  jsonb not null default '{}'::jsonb
);
create index attendance_logs_visitor_idx on attendance_logs (visitor_id, checked_in_at desc);
create index attendance_logs_org_time_idx on attendance_logs (org_id, checked_in_at desc);
-- 같은 행사에 같은 사람은 한 번만 출석
create unique index attendance_logs_event_once_uq on attendance_logs (event_id, visitor_id) where event_id is not null;

-- 출석 기록과 누적 횟수를 같은 트랜잭션에서 갱신
create or replace function bump_attendance_count() returns trigger language plpgsql as $$
begin
  update visitors
     set attendance_count = attendance_count + 1,
         last_checked_in_at = new.checked_in_at,
         updated_at = now()
   where id = new.visitor_id;
  return new;
end $$;

create trigger attendance_logs_bump
  after insert on attendance_logs
  for each row execute function bump_attendance_count();

-- ---------------------------------------------------------------------
-- 개인정보 동의 (일반 / 민감정보 별도 / 법정대리인)
-- ---------------------------------------------------------------------
create type consent_type as enum ('personal_info', 'sensitive_info', 'guardian');

create table consents (
  id              uuid primary key default gen_random_uuid(),
  visitor_id      uuid not null references visitors(id) on delete cascade,
  consent_type    consent_type not null,
  policy_version  varchar(20) not null,
  agreed_at       timestamptz not null default now(),
  collected_by    uuid references admin_users(id) on delete set null,  -- 현장 등록 시 담당자
  withdrawn_at    timestamptz
);
create index consents_visitor_idx on consents (visitor_id);

-- ---------------------------------------------------------------------
-- 감사 로그 (수정·삭제·복구·CSV 다운로드·QR 재발급)
-- ---------------------------------------------------------------------
create table audit_logs (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references organizations(id) on delete cascade,
  actor_id    uuid references admin_users(id) on delete set null,
  action      varchar(40) not null,  -- visitor.update | visitor.delete | visitor.restore | csv.export | qr.reissue ...
  target_id   uuid,
  detail      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  -- 해시 체인(변조 흔적): 바로 앞 기록 id·해시와 이 기록의 해시(HMAC이면 'h1:', SHA-256이면 's1:')
  prev_id     bigint,
  prev_hash   text,
  row_hash    text
);
create index audit_logs_org_time_idx on audit_logs (org_id, created_at desc);

-- ---------------------------------------------------------------------
-- 30일 경과 휴지통 영구 파기 (매일 1회 cron / pg_cron 실행)
-- ---------------------------------------------------------------------
create or replace function purge_deleted_visitors(retention interval default interval '30 days')
returns integer language plpgsql as $$
declare
  purged integer;
begin
  delete from visitors where deleted_at is not null and deleted_at < now() - retention;
  get diagnostics purged = row_count;
  return purged;
end $$;

-- 감사 로그는 개인정보 원문을 남기지 않는다(detail에는 변경된 key 목록만 저장 권장).
