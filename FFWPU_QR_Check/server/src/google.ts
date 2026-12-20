// Google 로그인: Google Identity Services가 준 ID 토큰(JWT)을 서버에서 직접 검증합니다.
// 외부 라이브러리 없이 Web Crypto(RS256)로 서명을 확인하고, 발급자·대상·만료를 봅니다.
// 참고: https://developers.google.com/identity/gsi/web/guides/verify-google-id-token

import { ApiError } from "./types";

const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];
const CLOCK_SKEW_SECONDS = 60;

export interface GoogleIdentity {
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
}

interface GoogleJwk extends JsonWebKey {
  kid?: string;
}

export type JwksFetcher = () => Promise<GoogleJwk[]>;

let jwks_cache: { keys: GoogleJwk[]; expires_at: number } | null = null;

/** Google 공개키 목록을 가져옵니다. 응답의 max-age 동안 메모리에 둡니다. */
export const fetch_google_jwks: JwksFetcher = async () => {
  if (jwks_cache && jwks_cache.expires_at > Date.now()) return jwks_cache.keys;
  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) throw new ApiError(502, "GOOGLE_UNAVAILABLE", "Google 로그인 확인 서버에 연결하지 못했습니다.");
  const body = (await response.json()) as { keys?: GoogleJwk[] };
  const max_age = Number(/max-age=(\d+)/.exec(response.headers.get("Cache-Control") ?? "")?.[1] ?? 3600);
  jwks_cache = { keys: body.keys ?? [], expires_at: Date.now() + Math.min(max_age, 86_400) * 1000 };
  return jwks_cache.keys;
};

function base64url_to_bytes(text: string): Uint8Array {
  const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function decode_json_part(part: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64url_to_bytes(part)));
    if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
  } catch {
    // 아래에서 공통 오류로 처리합니다.
  }
  throw new ApiError(401, "GOOGLE_TOKEN_INVALID", "Google 로그인 정보를 확인하지 못했습니다.");
}

function invalid(): never {
  throw new ApiError(401, "GOOGLE_TOKEN_INVALID", "Google 로그인 정보를 확인하지 못했습니다.");
}

export async function verify_google_id_token(
  id_token: string,
  client_ids: string | readonly string[],
  get_keys: JwksFetcher = fetch_google_jwks,
  now_seconds = Math.floor(Date.now() / 1000),
): Promise<GoogleIdentity> {
  const parts = id_token.split(".");
  if (parts.length !== 3 || id_token.length > 4096) invalid();
  const [header_part, payload_part, signature_part] = parts as [string, string, string];
  const header = decode_json_part(header_part);
  if (header.alg !== "RS256" || typeof header.kid !== "string") invalid();

  const jwk = (await get_keys()).find((key) => key.kid === header.kid);
  if (!jwk) invalid();
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = new TextEncoder().encode(`${header_part}.${payload_part}`);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, base64url_to_bytes(signature_part), signed);
  if (!valid) invalid();

  const payload = decode_json_part(payload_part);
  if (!GOOGLE_ISSUERS.includes(String(payload.iss))) invalid();
  const audiences = (typeof client_ids === "string" ? [client_ids] : client_ids).filter(Boolean);
  if (!audiences.includes(String(payload.aud))) invalid();
  const exp = Number(payload.exp);
  const iat = Number(payload.iat);
  if (!Number.isFinite(exp) || exp + CLOCK_SKEW_SECONDS < now_seconds) invalid();
  if (Number.isFinite(iat) && iat - CLOCK_SKEW_SECONDS > now_seconds) invalid();
  if (typeof payload.sub !== "string" || !payload.sub) invalid();

  return {
    sub: payload.sub,
    email: typeof payload.email === "string" ? payload.email.toLowerCase() : "",
    email_verified: payload.email_verified === true || payload.email_verified === "true",
    name: typeof payload.name === "string" ? payload.name : "",
  };
}
