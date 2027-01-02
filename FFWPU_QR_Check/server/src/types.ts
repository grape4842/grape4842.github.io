export interface Env {
  DB: D1Database;
  ATTENDANCE_HUB: DurableObjectNamespace;
  ALLOWED_ORIGINS: string;
  /** "true"면 http://localhost·127.0.0.1 출처를 받습니다. 운영에서는 끄고, 로컬 개발은 .dev.vars에서 켭니다. */
  ALLOW_LOCALHOST_DEV?: string;
  /** "true"면 앱 안 웹 화면(Capacitor iOS·Android WebView) 출처를 받습니다. 그런 앱을 쓸 때만 켭니다. */
  ALLOW_APP_WEBVIEW_ORIGINS?: string;
  /** Cloudflare Turnstile(무료 사람 확인) 공개 키. 비밀 키와 둘 다 있을 때만 사람 확인을 요구합니다. */
  TURNSTILE_SITE_KEY?: string;
  /** Turnstile 비밀 키 (wrangler secret put TURNSTILE_SECRET_KEY) */
  TURNSTILE_SECRET_KEY?: string;
  /** 감사 로그 해시 체인용 비밀 키 (wrangler secret put AUDIT_CHAIN_KEY). 없으면 일반 SHA-256으로 잇습니다. */
  AUDIT_CHAIN_KEY?: string;
  /** 선택적 초기 설정 보안 키 (설정되어 있으면 /api/auth/setup 시 X-Setup-Secret 또는 body.setup_secret 일치 필요) */
  BOOTSTRAP_SECRET?: string;
  /** IP 해시용 서버 솔트 (wrangler secret put RATE_LIMIT_PEPPER 권장) */
  RATE_LIMIT_PEPPER?: string;
  /** Google 로그인용 OAuth 클라이언트 ID (공개 값, 비어 있으면 Google 로그인 비활성) */
  GOOGLE_CLIENT_ID?: string;
  /** 카카오 REST API 키(공개되는 값). 비밀 키와 둘 다 있을 때만 카카오 버튼이 보입니다. */
  KAKAO_REST_API_KEY?: string;
  /** 카카오 클라이언트 시크릿 (wrangler secret put KAKAO_CLIENT_SECRET) */
  KAKAO_CLIENT_SECRET?: string;
  /** 네이티브 앱(iOS·Android) Google 클라이언트 ID, 쉼표로 구분. ID 토큰의 aud로 함께 받습니다. */
  GOOGLE_NATIVE_CLIENT_IDS?: string;
  /** 서버 전체 요청 속도 제한(Cloudflare Rate Limiting 바인딩). 없으면 건너뜁니다. */
  API_RATE_LIMITER?: RateLimit;
  /** 본인 등록 등 쓰기 요청 전용 속도 제한. 없으면 건너뜁니다. */
  WRITE_RATE_LIMITER?: RateLimit;
}

export type LoginMethod = "password" | "passkey" | "google" | "kakao";
/** 식구님이 앱에서 수정을 요청할 수 있는 항목. 담당자가 본인을 확인하고 승인해야 반영됩니다. */
export const SELF_EDITABLE_PROFILE_KEYS: ReadonlyArray<string> = ["f_name", "f_gender", "f_citizen_no", "f_church", "f_group", "f_zone", "f_blessing"];
/** 소유자·매니저만 적는 항목: 본인 등록과 현장 등록에서 보내도 저장하지 않습니다. */
export const ADMIN_ONLY_PROFILE_KEYS: ReadonlyArray<string> = ["f_position"];
/** 헌수생은 스캐너까지만 들어올 수 있습니다(교회에서 정함, 2027-01-03). 화면의 같은 이름은 js/common.js에 있습니다. */
export const SCANNER_ONLY_POSITION = "헌수생";
/** 위와 같지만 profile_data가 아니라 visitors 표의 열에 저장되는 항목 */
export const SELF_EDITABLE_COLUMNS = ["birth_date", "contact_phone"] as const;

export interface ChangeRequestRow {
  id: string;
  org_id: string;
  visitor_id: string;
  changes_json: string;
  /** 승인할 때 남긴, 바꾸기 전 값 */
  before_json: string | null;
  status: "pending" | "approved" | "rejected" | "canceled";
  decided_by: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  reject_reason: string | null;
  created_at: string;
}

export const LOGIN_METHODS: ReadonlyArray<LoginMethod> = ["password", "passkey", "google", "kakao"];

export interface AdminUserRow {
  id: string;
  org_id: string;
  email: string;
  display_name: string;
  role: AdminRole;
  password_salt: string;
  password_hash: string;
  google_sub: string | null;
  kakao_id: string | null;
  /** 이 관리자의 식구 정보(visitors.id) */
  visitor_id: string | null;
  disabled_at: string | null;
  must_change_password: number;
  /** 사용하지 않을 때 자동 로그아웃까지 시간(분), 30분 단위 30~300 */
  session_minutes: number;
  created_at: string;
  updated_at: string;
}

export type AdminRole = "owner" | "manager" | "scanner";

export interface AdminContext {
  kind: "admin";
  admin_id: string;
  org_id: string;
  role: AdminRole;
  display_name: string;
  email: string;
  /** 이 계정의 자동 로그아웃 시간(분) */
  session_minutes: number;
}

export interface VisitorDeviceContext {
  kind: "visitor_device";
  device_row_id: string;
  visitor_id: string;
  org_id: string;
  device_id: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly extra?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export interface OrgRow {
  id: string;
  name: string;
  logo_url: string | null;
  theme_hex: string;
  accessible_bg_hex: string;
  accessible_fg_hex: string;
  app_icon_preset: string;
  welcome_template_json: string;
  field_schemas_json: string;
  terminology_json: string;
  /** 계절 테마: 기능을 없앴고 예전 값 보존용으로만 남겨 둔 열 */
  seasonal_themes_json: string;
  /** 관리자 테마 색 목록(JSON, 0007) */
  theme_palette_json?: string;
  stamp_designs_json: string;
  max_passes_per_device: number;
  duplicate_scan_minutes: number;
  /** 관리자 화면의 전화번호 표시 수준(0013): full, partial, none */
  phone_masking: string;
  /** 마지막 전체 백업 시각(0014) */
  last_backup_at?: string | null;
  privacy_policy_version: string;
  login_methods_json?: string;
  created_at: string;
  updated_at: string;
}

export interface VisitorRow {
  id: string;
  org_id: string;
  qr_token: string;
  qr_token_issued_at: string;
  pass_key: string | null;
  profile_data_json: string;
  preferred_locale: "ko" | "en" | "ja" | "zh-TW" | "zh-CN" | "fil";
  attendance_count: number;
  last_checked_in_at: string | null;
  contact_phone: string | null;
  contact_phone_alt: string | null;
  contact_note: string | null;
  birth_date: string | null;
  family_id: string | null;
  family_relation: string | null;
  google_sub: string | null;
  kakao_id: string | null;
  companion_ids_json: string;
  stamp_id: string | null;
  approval_status: "approved" | "pending";
  approval_reason: "self" | "minor" | null;
  approved_by: string | null;
  approved_at: string | null;
  deletion_requested_at: string | null;
  care_stage: string | null;
  avatar_icon: string | null;
  avatar_color: string | null;
  /** 기호 색(0018). 비어 있으면 자동 */
  avatar_icon_color: string | null;
  /** 본인이 고른 앱 테마 색(0021). 비어 있으면 교회 색 */
  theme_hex: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PlaceRow {
  id: string;
  org_id: string;
  name: string;
  place_token: string;
  rotating_qr: number;
  screen_key: string | null;
  allow_any_time: number;
  created_at: string;
  updated_at: string;
}

export interface ScheduleRow {
  id: string;
  org_id: string;
  name: string;
  weekday: number;
  start_time: string;
  end_time: string;
  grace_before_min: number;
  grace_after_min: number;
  place_id: string | null;
  stamp_id: string | null;
  companion_group: string | null;
  repeat_kind: "weekly" | "monthly";
  month_day: number | null;
  starts_on: string | null;
  ends_on: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventRow {
  id: string;
  org_id: string;
  name: string;
  starts_at: string;
  ends_at: string | null;
  place_id: string | null;
  schedule_id: string | null;
  stamp_id: string | null;
}
