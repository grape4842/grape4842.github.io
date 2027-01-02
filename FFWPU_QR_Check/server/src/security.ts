import { ApiError, type Env } from "./types";

const PBKDF2_ITERATIONS = 100_000;
const CLAIM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const LOCALES = new Set(["ko", "en", "ja", "zh-TW", "zh-CN", "fil"]);
const E164_PATTERN = /^\+[1-9][0-9]{7,14}$/;
const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

function to_hex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function random_hex(byte_count = 32): string {
  return to_hex(crypto.getRandomValues(new Uint8Array(byte_count)));
}

export function create_qr_token(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function create_short_code(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CLAIM_ALPHABET[b % CLAIM_ALPHABET.length] ?? "A").join("");
}

/** 중요한 동작은 본인임을 확인한 지 5분 안에만 됩니다. 화면은 REAUTH_REQUIRED 를 받으면 확인 창을 띄웁니다(js/reauth.js). */
export const REAUTH_WINDOW_MS = 5 * 60_000;
export function is_recently_verified(verified_at: string): boolean {
  return Date.now() - Date.parse(verified_at) < REAUTH_WINDOW_MS;
}

export async function sha256_hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  return to_hex(await crypto.subtle.digest("SHA-256", data));
}

export function timing_safe_equal(left: string, right: string): boolean {
  const enc = new TextEncoder();
  const a = enc.encode(left);
  const b = enc.encode(right);
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export async function hash_password(password: string, existing_salt?: string): Promise<{ salt: string; hash: string }> {
  const salt = existing_salt ?? random_hex(16);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt_bytes = Uint8Array.from(salt.match(/../g) ?? [], (pair) => parseInt(pair, 16));
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt_bytes, iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return { salt, hash: to_hex(bits) };
}

export async function verify_password(password: string, salt: string, expected_hash: string): Promise<boolean> {
  const { hash } = await hash_password(password, salt);
  return timing_safe_equal(hash, expected_hash);
}

/** IP 원문을 저장하지 않고 일별 솔트로 해시한다 (개인정보 최소화) */
export async function get_client_key(request: Request, env: Env): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ?? "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const pepper = env.RATE_LIMIT_PEPPER ?? "ffwpu-qr-default-pepper";
  return sha256_hex(`${day}:${pepper}:${ip}`);
}

/** 한국 날짜로 만 14세가 안 됐는지. birth_date는 YYYY-MM-DD */
export function is_under_14(birth_date: string): boolean {
  const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
  const birthday_14 = `${Number(birth_date.slice(0, 4)) + 14}${birth_date.slice(4)}`;
  return today < birthday_14;
}

export interface RateLimitPolicy {
  max_attempts: number;
  window_ms: number;
  lock_ms: number;
}

/** D1 기반 무차별 대입 차단 확인 */
export async function assert_rate_limit(db: D1Database, key: string, policy: RateLimitPolicy): Promise<void> {
  const now = Date.now();
  const row = await db.prepare("SELECT count, window_started_at, locked_until FROM rate_limits WHERE limit_key = ?").bind(key).first<{
    count: number;
    window_started_at: number;
    locked_until: number;
  }>();
  if (!row) return;
  if (row.locked_until > now) {
    const seconds = Math.ceil((row.locked_until - now) / 1000);
    throw new ApiError(429, "RATE_LIMITED", `요청이 많아 잠시 잠겼습니다. ${seconds}초 뒤 다시 시도해 주세요.`, {
      retry_after_seconds: seconds,
    });
  }
  if (now - row.window_started_at < policy.window_ms && row.count >= policy.max_attempts) {
    const locked_until = now + policy.lock_ms;
    await db.prepare("UPDATE rate_limits SET locked_until = ? WHERE limit_key = ?").bind(locked_until, key).run();
    const seconds = Math.ceil(policy.lock_ms / 1000);
    throw new ApiError(429, "RATE_LIMITED", `시도 횟수를 넘겨 잠시 잠겼습니다. ${seconds}초 뒤 다시 시도해 주세요.`, {
      retry_after_seconds: seconds,
    });
  }
}

export async function record_rate_failure(db: D1Database, key: string, policy: RateLimitPolicy): Promise<{ attempts_left: number; locked_seconds: number }> {
  const now = Date.now();
  const row = await db.prepare("SELECT count, window_started_at, locked_until FROM rate_limits WHERE limit_key = ?").bind(key).first<{
    count: number;
    window_started_at: number;
    locked_until: number;
  }>();
  if (!row || now - row.window_started_at >= policy.window_ms) {
    await db
      .prepare("INSERT OR REPLACE INTO rate_limits (limit_key, count, window_started_at, locked_until) VALUES (?, 1, ?, 0)")
      .bind(key, now)
      .run();
    return { attempts_left: Math.max(0, policy.max_attempts - 1), locked_seconds: 0 };
  }
  const next_count = row.count + 1;
  const locked_until = next_count >= policy.max_attempts ? now + policy.lock_ms : 0;
  await db
    .prepare("UPDATE rate_limits SET count = ?, locked_until = ? WHERE limit_key = ?")
    .bind(next_count, locked_until, key)
    .run();
  return {
    attempts_left: Math.max(0, policy.max_attempts - next_count),
    locked_seconds: locked_until > now ? Math.ceil((locked_until - now) / 1000) : 0,
  };
}

export async function clear_rate_limit(db: D1Database, key: string): Promise<void> {
  await db.prepare("DELETE FROM rate_limits WHERE limit_key = ?").bind(key).run();
}

export function clean_text(value: unknown, max_len = 120): string {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim()
    .slice(0, max_len);
}

/** 여러 줄 글(안내 문구 등): 줄바꿈만 남기고 나머지 제어·방향 문자는 지웁니다. */
export function clean_multiline_text(value: unknown, max_len = 200): string {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max_len);
}

export function clean_locale(value: unknown): "ko" | "en" | "ja" | "zh-TW" | "zh-CN" | "fil" {
  const s = typeof value === "string" ? value.trim() : "";
  return LOCALES.has(s) ? (s as "ko" | "en" | "ja" | "zh-TW" | "zh-CN" | "fil") : "ko";
}

export function clean_phone(value: unknown): string | null {
  const raw = clean_text(value, 24).replace(/[\s\-()]/g, "");
  if (!raw) return null;
  let normalized = raw;
  if (raw.startsWith("01") && /^0\d{8,10}$/.test(raw)) normalized = `+82${raw.slice(1)}`;
  else if (!raw.startsWith("+") && /^\d{8,15}$/.test(raw)) normalized = `+${raw}`;
  if (!E164_PATTERN.test(normalized)) throw new ApiError(400, "INVALID_PHONE", "올바른 전화번호 형식이 아닙니다.");
  return normalized;
}

/** 만 14세 미만은 보호자의 이름·연락처·관계·동의를 꼭 받습니다. 본인 등록·현장 등록·관리자 등록이 함께 씁니다.
 *  보호자 전화번호는 contact_phone_alt, 이름과 관계는 contact_note에 적습니다(식구님 기기와 스캐너에는 보내지 않는 열). */
export function read_guardian(body: Record<string, unknown>, birth_date: string): { contact_phone_alt: string | null; contact_note: string | null } {
  const guardian = (body.guardian && typeof body.guardian === "object" ? body.guardian : {}) as Record<string, unknown>;
  if (!is_under_14(birth_date)) {
    return { contact_phone_alt: clean_phone(body.contact_phone_alt), contact_note: clean_text(body.contact_note, 60) || null };
  }
  const name = clean_text(guardian.name, 30);
  const relation = clean_text(guardian.relation, 20);
  const contact_phone_alt = clean_phone(guardian.phone);
  if (!name || !relation || !contact_phone_alt || !Array.isArray(body.consents) || !body.consents.includes("guardian")) {
    throw new ApiError(400, "GUARDIAN_REQUIRED", "만 14세 미만은 보호자의 이름, 연락처, 관계와 동의가 필요합니다.");
  }
  return { contact_phone_alt, contact_note: `${name} (${relation})` };
}

/** 본인 화면용 가림 처리: 010-****-5678 (shared-types mask_phone_display와 같은 규칙) */
export function mask_phone(e164: string | null | undefined): string {
  if (!e164) return "";
  const korean_mobile = /^\+82(1\d)(\d{3,4})(\d{4})$/.exec(e164);
  if (korean_mobile) return `0${korean_mobile[1]}-${"*".repeat(korean_mobile[2]!.length)}-${korean_mobile[3]}`;
  return e164.length > 4 ? `${"*".repeat(e164.length - 4)}${e164.slice(-4)}` : e164;
}

export function clean_birth_date(value: unknown): string | null {
  const raw = clean_text(value, 16);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ApiError(400, "INVALID_BIRTH_DATE", "생년월일 형식이 올바르지 않습니다.");
  const [y, m, d] = raw.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== (m ?? 1) - 1 || dt.getUTCDate() !== d) {
    throw new ApiError(400, "INVALID_BIRTH_DATE", "존재하지 않는 날짜입니다.");
  }
  return raw;
}

/** 등록할 때의 생년월일: 꼭 있어야 하고 오늘보다 늦을 수 없습니다. 만 14세 미만을 가려내고 휴대폰을 바꿨을 때 본인을 확인하는 데 씁니다. */
export function require_birth_date(value: unknown): string {
  const birth_date = clean_birth_date(value);
  if (!birth_date) throw new ApiError(400, "BIRTH_DATE_REQUIRED", "생년월일을 입력해 주세요.");
  const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
  if (birth_date > today) throw new ApiError(400, "INVALID_BIRTH_DATE", "생년월일이 오늘보다 늦습니다.");
  return birth_date;
}

export function clean_hex(value: unknown, fallback: string): string {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  return HEX_PATTERN.test(raw) ? raw : fallback;
}

export const THEME_PALETTE_MAX = 12;
export const THEME_PALETTE_NAME_MAX = 20;
export interface theme_palette_item {
  id: string;
  name: string;
  hex: string;
  name_key?: string;
}

/**
 * 관리자 테마 색 목록 검증: 배열 최대 12개, 이름 1~20자(필수), #RRGGBB, 같은 색 중복 금지.
 * 잘못된 값은 조용히 고치지 않고 400으로 돌려보내 화면이 사용자에게 알리게 합니다.
 */
export function clean_theme_palette(value: unknown): theme_palette_item[] {
  if (!Array.isArray(value)) throw new ApiError(400, "INVALID_THEME_PALETTE", "테마 색 목록 형식이 올바르지 않습니다.");
  if (value.length > THEME_PALETTE_MAX) {
    throw new ApiError(400, "THEME_PALETTE_TOO_MANY", `테마 색은 ${THEME_PALETTE_MAX}개까지 둘 수 있습니다.`);
  }
  const seen_ids = new Set<string>();
  const seen_hex = new Set<string>();
  return value.map((raw) => {
    const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const hex = clean_hex(item.hex, "");
    if (!hex) throw new ApiError(400, "INVALID_THEME_HEX", "색 코드는 #B03A9D처럼 # 뒤에 여섯 자리로 입력해 주세요.");
    if (seen_hex.has(hex)) throw new ApiError(400, "DUPLICATE_THEME_HEX", "같은 색이 목록에 두 번 있습니다.");
    seen_hex.add(hex);
    const name = clean_text(item.name, THEME_PALETTE_NAME_MAX);
    const name_key = typeof item.name_key === "string" && /^theme_name_[a-z]{1,20}$/.test(item.name_key) ? item.name_key : "";
    if (!name && !name_key) throw new ApiError(400, "THEME_NAME_REQUIRED", "테마 색 이름을 입력해 주세요.");
    let id = typeof item.id === "string" && /^[a-z0-9_-]{1,40}$/.test(item.id) ? item.id : `color_${hex.slice(1)}`;
    if (seen_ids.has(id)) id = `color_${hex.slice(1)}`;
    seen_ids.add(id);
    const cleaned: theme_palette_item = { id, name, hex: hex.toUpperCase() };
    if (name_key) cleaned.name_key = name_key;
    return cleaned;
  });
}

/** 로고/도장 이미지 URL 검증: 안전한 data:image/(png|jpeg|webp)만 허용 (SVG 스크립트 및 외부 임의 URL 차단) */
export function clean_image_data_url(value: unknown, max_bytes = 350_000): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") throw new ApiError(400, "INVALID_IMAGE", "이미지 형식이 올바르지 않습니다.");
  const trimmed = value.trim();
  if (trimmed.length > max_bytes) throw new ApiError(400, "IMAGE_TOO_LARGE", "이미지 크기가 너무 큽니다.");
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    throw new ApiError(400, "INVALID_IMAGE", "PNG, JPG, WebP 이미지만 등록할 수 있습니다.");
  }
  return trimmed;
}

export function mask_name(name: string): string {
  const chars = [...(name.trim() || "(이름 없음)")];
  if (chars.length <= 1) return chars[0] ?? "*";
  if (chars.length === 2) return `${chars[0]}*`;
  return `${chars[0]}${"*".repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}

export function read_bearer_token(request: Request): string | null {
  const auth = request.headers.get("Authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  return token.length >= 24 && token.length <= 256 ? token : null;
}

export async function read_json_body<T extends Record<string, unknown>>(request: Request, max_bytes = 512_000): Promise<T> {
  const content_length = Number(request.headers.get("Content-Length") ?? 0);
  if (content_length > max_bytes) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "요청 본문이 너무 큽니다.");
  const text = await request.text();
  if (text.length > max_bytes) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "요청 본문이 너무 큽니다.");
  if (!text.trim()) return {} as T;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new ApiError(400, "INVALID_JSON", "JSON 객체 형식이어야 합니다.");
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(400, "INVALID_JSON", "요청 본문을 해석할 수 없습니다.");
  }
}

/** 성공·실패와 상관없이 요청마다 세는 제한(본인 등록처럼 맞혀야 할 답이 없는 요청용).
 *  창(window_ms) 안에 max_attempts 를 넘으면 lock_ms 동안 막습니다. */
export async function count_rate_request(db: D1Database, key: string, policy: RateLimitPolicy): Promise<void> {
  await assert_rate_limit(db, key, policy);
  await record_rate_failure(db, key, policy);
}

/** 자동화 도구·크롤러가 흔히 쓰는 User-Agent. 정상 앱·브라우저는 해당하지 않습니다.
 *  (속이기 쉬운 값이라 1차 거름망일 뿐이고, 실제 방어는 속도 제한·기기 인증이 맡습니다.) */
const BOT_USER_AGENT = /(curl|wget|python-requests|python-urllib|aiohttp|httpx|go-http-client|java\/|okhttp\/[0-2]\.|libwww-perl|scrapy|httpclient|node-fetch|axios\/|postmanruntime|insomnia|headlesschrome|phantomjs|selenium|puppeteer|playwright|crawler|spider|bot\b|gptbot|ccbot|claudebot|bytespider|petalbot|semrush|ahrefs|mj12bot|dotbot|masscan|zgrab|nikto|sqlmap|nmap)/i;

export function is_bot_user_agent(request: Request): boolean {
  const ua = request.headers.get("User-Agent") ?? "";
  if (!ua.trim()) return true;
  return BOT_USER_AGENT.test(ua);
}

// ---------------------------------------------------------------------
// Cloudflare Turnstile (무료 사람 확인)
// - 공개 키·비밀 키가 둘 다 있을 때만 요구합니다(없으면 그냥 통과).
// - 화면은 GET /api/auth/human-check 로 공개 키를 받아 같은 상태로 맞춥니다.
// - 토큰은 한 번만 쓸 수 있어 서버가 Cloudflare에 직접 확인합니다(화면 쪽 확인만으로는 막을 수 없음).
// ---------------------------------------------------------------------
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** Cloudflare가 시험용으로 공개한 비밀 키(항상 통과/실패). 이때는 hostname을 검사하지 않습니다. */
const TURNSTILE_TEST_SECRETS = new Set([
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
]);

export interface TurnstileResult {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export function human_check_enabled(env: Env): boolean {
  return Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
}

/** 허용된 화면 주소(ALLOWED_ORIGINS)의 호스트 이름 목록 */
export function allowed_hostnames(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((origin) => {
      try {
        return new URL(origin).hostname;
      } catch {
        return "";
      }
    })
    .filter(Boolean);
}

/** Siteverify 응답이 이 요청에 맞는지: 성공 + 같은 동작 이름 + 우리 화면에서 풀었는지 */
export function turnstile_result_ok(result: TurnstileResult, expected_action: string, hostnames: string[] | null): boolean {
  if (!result || result.success !== true) return false;
  if (result.action && result.action !== expected_action) return false;
  if (hostnames && hostnames.length && (!result.hostname || !hostnames.includes(result.hostname))) return false;
  return true;
}

export async function assert_human(request: Request, env: Env, token: unknown, action: string): Promise<void> {
  if (!human_check_enabled(env)) return;
  const response = typeof token === "string" ? token.trim() : "";
  if (!response || response.length > 2048) {
    throw new ApiError(403, "HUMAN_CHECK_REQUIRED", "사람 확인이 끝난 뒤 다시 눌러 주세요.");
  }
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET_KEY ?? "");
  form.append("response", response);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) form.append("remoteip", ip);
  form.append("idempotency_key", crypto.randomUUID());
  let result: TurnstileResult;
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, { method: "POST", body: form, signal: AbortSignal.timeout(5000) });
    result = (await res.json()) as TurnstileResult;
  } catch {
    throw new ApiError(503, "HUMAN_CHECK_UNAVAILABLE", "사람 확인 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  }
  const hostnames = TURNSTILE_TEST_SECRETS.has(env.TURNSTILE_SECRET_KEY ?? "") ? null : allowed_hostnames(env);
  if (!turnstile_result_ok(result, action, hostnames)) {
    throw new ApiError(403, "HUMAN_CHECK_FAILED", "사람 확인을 통과하지 못했습니다. 확인을 다시 한 뒤 눌러 주세요.");
  }
}

export interface stamp_design { id: string; name: string; logo_id: string; image_url: string }
const STAMPS_MAX = 30;
/** 도장 목록: 행사와 식구님 달력이 함께 씁니다. 첫 번째가 기본 도장입니다. 올린 그림은 40,000자까지(화면이 줄여서 보냅니다). */
export function clean_stamp_designs(value: unknown): stamp_design[] {
  if (!Array.isArray(value) || !value.length) throw new ApiError(400, "INVALID_STAMPS", "도장은 하나 이상 있어야 합니다.");
  if (value.length > STAMPS_MAX) throw new ApiError(400, "STAMPS_TOO_MANY", `도장은 ${STAMPS_MAX}개까지 둘 수 있습니다.`);
  const seen = new Set<string>();
  return value.map((raw) => {
    const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const id = String(item.id ?? "");
    const logo_id = String(item.logo_id ?? "");
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id) || seen.has(id) || !/^[a-z0-9_]{1,40}$/.test(logo_id)) {
      throw new ApiError(400, "INVALID_STAMPS", "도장 목록 형식이 올바르지 않습니다. 화면을 새로 고쳐 주세요.");
    }
    seen.add(id);
    const name = clean_text(item.name, 30);
    if (!name) throw new ApiError(400, "STAMP_NAME_REQUIRED", "도장 이름을 입력해 주세요.");
    return { id, name, logo_id, image_url: clean_image_data_url(item.image_url, 40_000) ?? "" };
  });
}
