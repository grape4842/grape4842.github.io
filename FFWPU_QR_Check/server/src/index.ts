import { AttendanceHub } from "./hub";
import { handle_admin } from "./routes/admin";
import { handle_account_routes, handle_login_routes } from "./routes/admin_auth";
import { handle_pass } from "./routes/pass";
import { handle_public_auth } from "./routes/public_auth";
import { handle_scanner } from "./routes/scanner";
import { set_audit_chain_key } from "./db";
import { get_client_key, is_bot_user_agent } from "./security";
import { remember_context } from "./notices";
import { ApiError, type Env } from "./types";

export { AttendanceHub };

function is_origin_allowed(origin: string | null, env: Env): boolean {
  if (!origin) return false;
  const list = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes(origin)) return true;
  // 개발용 내 컴퓨터 주소: 운영에서는 꺼 두고 로컬 개발(.dev.vars)에서만 켭니다.
  if (env.ALLOW_LOCALHOST_DEV === "true" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  // 앱 안 웹 화면 출처: 그런 앱을 실제로 낼 때만 켭니다(Swift·Kotlin 네이티브 앱은 출처를 보내지 않아 필요 없음).
  if (env.ALLOW_APP_WEBVIEW_ORIGINS === "true" && (origin === "capacitor://localhost" || origin === "https://appassets.androidplatform.net")) {
    return true;
  }
  return false;
}

function apply_security_headers(response: Response, origin: string | null, allowed: boolean): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Cache-Control", "no-store, private");
  // API 응답은 화면이 아니므로 어떤 문서·틀 안에서도 실행·표시되지 않게 막고, 항상 HTTPS로만 오게 합니다.
  headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (origin && allowed) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Setup-Secret");
    headers.set("Access-Control-Max-Age", "86400");
    headers.set("Vary", "Origin");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** 봇·자동화 도구 1차 차단과 서버 전체 속도 제한.
 *  - 상태 확인(/api/health)은 감시 도구가 쓰도록 열어 둡니다.
 *  - 속도 제한은 IP 원문 대신 하루 단위 해시(get_client_key)로 셉니다. */
async function block_automated_request(request: Request, env: Env, path: string): Promise<Response | null> {
  if (path === "/api/health") return null;
  if (is_bot_user_agent(request)) {
    return Response.json({ error: "AUTOMATED_CLIENT_BLOCKED", message: "자동화된 요청은 받지 않습니다." }, { status: 403 });
  }
  const is_write = request.method !== "GET" && request.method !== "HEAD";
  const limiter = is_write ? env.WRITE_RATE_LIMITER : env.API_RATE_LIMITER;
  if (!limiter) return null;
  const key = (is_write ? "w:" : "r:") + (await get_client_key(request, env));
  const { success } = await limiter.limit({ key });
  if (success) return null;
  return Response.json(
    { error: "RATE_LIMITED", message: "요청이 너무 많습니다. 1분 뒤 다시 시도해 주세요.", retry_after_seconds: 60 },
    { status: 429, headers: { "Retry-After": "60" } },
  );
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    remember_context(request, ctx);
    set_audit_chain_key(env.AUDIT_CHAIN_KEY);
    const origin = request.headers.get("Origin");
    const allowed = is_origin_allowed(origin, env);

    if (request.method === "OPTIONS") {
      if (origin && !allowed) {
        return apply_security_headers(
          Response.json({ error: "ORIGIN_NOT_ALLOWED", message: "허용되지 않은 출처입니다." }, { status: 403 }),
          origin,
          false,
        );
      }
      return apply_security_headers(new Response(null, { status: 204 }), origin, allowed);
    }

    if (origin && !allowed) {
      return apply_security_headers(
        Response.json({ error: "ORIGIN_NOT_ALLOWED", message: "허용되지 않은 출처입니다." }, { status: 403 }),
        origin,
        false,
      );
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // 검색엔진·크롤러는 API 를 수집하지 않게 합니다.
    if (path === "/robots.txt") {
      return apply_security_headers(
        new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } }),
        origin,
        allowed,
      );
    }

    const blocked = await block_automated_request(request, env, path);
    if (blocked) return apply_security_headers(blocked, origin, allowed);

    // WebSocket 업그레이드 응답은 그대로 반환해야 한다 (Headers 재생성 시 webSocket 속성 유실 방지)
    if (path === "/api/pass/ws") {
      try {
        const ws_res = await handle_pass(request, env, path);
        if (ws_res) return ws_res;
      } catch (err) {
        if (err instanceof ApiError) {
          return apply_security_headers(
            Response.json({ error: err.code, message: err.message, ...(err.extra ?? {}) }, { status: err.status }),
            origin,
            allowed,
          );
        }
        console.error("ws_error", err);
        return apply_security_headers(
          Response.json({ error: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." }, { status: 500 }),
          origin,
          allowed,
        );
      }
    }

    try {
      const response =
        (await handle_login_routes(request, env, path)) ??
        (await handle_public_auth(request, env, path)) ??
        (await handle_account_routes(request, env, path)) ??
        (await handle_pass(request, env, path)) ??
        (await handle_scanner(request, env, path)) ??
        (await handle_admin(request, env, path)) ??
        Response.json({ error: "NOT_FOUND", message: "요청하신 경로를 찾을 수 없습니다." }, { status: 404 });
      return apply_security_headers(response, origin, allowed);
    } catch (err) {
      if (err instanceof ApiError) {
        return apply_security_headers(
          Response.json({ error: err.code, message: err.message, ...(err.extra ?? {}) }, { status: err.status }),
          origin,
          allowed,
        );
      }
      console.error("api_error", err);
      return apply_security_headers(
        Response.json({ error: "INTERNAL_ERROR", message: "서버 처리 중 오류가 발생했습니다." }, { status: 500 }),
        origin,
        allowed,
      );
    }
  },

  /** 매일 1회 30일 경과 휴지통 영구 파기 및 만료 세션·코드·레이트 리밋 정리 */
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    const now_iso = new Date().toISOString();
    const purge_cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const rate_cutoff = Date.now() - 24 * 3600_000;

    await env.DB.batch([
      env.DB.prepare("DELETE FROM visitors WHERE deleted_at IS NOT NULL AND deleted_at < ?").bind(purge_cutoff),
      env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").bind(now_iso),
      env.DB.prepare("DELETE FROM pass_claims WHERE expires_at <= ? OR used_at IS NOT NULL").bind(now_iso),
      env.DB.prepare("DELETE FROM family_codes WHERE expires_at <= ? OR used_at IS NOT NULL").bind(now_iso),
      env.DB.prepare("DELETE FROM link_requests WHERE expires_at <= ? OR status = 'used'").bind(now_iso),
      env.DB.prepare("DELETE FROM device_pair_codes WHERE expires_at <= ? OR used_at IS NOT NULL").bind(now_iso),
      env.DB.prepare("DELETE FROM push_subscriptions WHERE device_row_id IN (SELECT id FROM visitor_devices WHERE revoked_at IS NOT NULL)"),
      env.DB.prepare("DELETE FROM webauthn_challenges WHERE expires_at <= ?").bind(now_iso),
      env.DB.prepare("DELETE FROM admin_invites WHERE expires_at <= ? OR used_at IS NOT NULL").bind(now_iso),
      env.DB.prepare("DELETE FROM rate_limits WHERE window_started_at < ? AND locked_until < ?").bind(rate_cutoff, Date.now()),
    ]);
  },
} satisfies ExportedHandler<Env>;
