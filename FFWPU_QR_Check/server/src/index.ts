import { AttendanceHub } from "./hub";
import { handle_admin } from "./routes/admin";
import { handle_account_routes, handle_login_routes } from "./routes/admin_auth";
import { handle_pass } from "./routes/pass";
import { handle_public_auth } from "./routes/public_auth";
import { handle_scanner } from "./routes/scanner";
import { ApiError, type Env } from "./types";

export { AttendanceHub };

function is_origin_allowed(origin: string | null, env: Env): boolean {
  if (!origin) return false;
  const list = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes(origin)) return true;
  if (env.ALLOW_LOCALHOST_DEV === "true") {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
    if (origin === "capacitor://localhost" || origin === "https://appassets.androidplatform.net") return true;
  }
  return false;
}

function apply_security_headers(response: Response, origin: string | null, allowed: boolean): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Cache-Control", "no-store, private");
  if (origin && allowed) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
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
      env.DB.prepare("DELETE FROM device_pair_codes WHERE expires_at <= ? OR used_at IS NOT NULL").bind(now_iso),
      env.DB.prepare("DELETE FROM webauthn_challenges WHERE expires_at <= ?").bind(now_iso),
      env.DB.prepare("DELETE FROM admin_invites WHERE expires_at <= ? OR used_at IS NOT NULL").bind(now_iso),
      env.DB.prepare("DELETE FROM rate_limits WHERE window_started_at < ? AND locked_until < ?").bind(rate_cutoff, Date.now()),
    ]);
  },
} satisfies ExportedHandler<Env>;
