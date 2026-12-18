import {
  authenticate_admin,
  get_primary_org,
  require_org,
  serialize_org,
  write_audit,
} from "../db";
import {
  assert_rate_limit,
  clean_hex,
  clean_text,
  clear_rate_limit,
  create_qr_token,
  get_client_key,
  hash_password,
  random_hex,
  read_bearer_token,
  read_json_body,
  record_rate_failure,
  sha256_hex,
  timing_safe_equal,
  verify_password,
} from "../security";
import { ApiError, type Env } from "../types";

const LOGIN_RATE_POLICY = { max_attempts: 10, window_ms: 600_000, lock_ms: 600_000 };
const PAIR_RATE_POLICY = { max_attempts: 10, window_ms: 600_000, lock_ms: 600_000 };
const SESSION_HOURS = 12;

export async function handle_public_auth(request: Request, env: Env, path: string): Promise<Response | null> {
  if (request.method === "GET" && path === "/api/health") {
    const org = await get_primary_org(env.DB);
    const admin_row = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM admin_users").first<{ cnt: number }>();
    return Response.json({
      ok: true,
      initialized: Boolean(org && (admin_row?.cnt ?? 0) > 0),
      requires_setup_secret: Boolean(env.BOOTSTRAP_SECRET),
      server_time: new Date().toISOString(),
    });
  }

  if (request.method === "GET" && path === "/api/public/org") {
    const org = await require_org(env.DB);
    const [places, schedules, events] = await Promise.all([
      env.DB.prepare("SELECT id, org_id, name, rotating_qr FROM places WHERE org_id = ? ORDER BY created_at ASC")
        .bind(org.id)
        .all<{ id: string; org_id: string; name: string; rotating_qr: number }>(),
      env.DB.prepare("SELECT * FROM event_schedules WHERE org_id = ? ORDER BY weekday ASC, start_time ASC")
        .bind(org.id)
        .all(),
      env.DB.prepare("SELECT * FROM attendance_events WHERE org_id = ? ORDER BY starts_at DESC LIMIT 100")
        .bind(org.id)
        .all(),
    ]);
    return Response.json({
      organization: serialize_org(org),
      places: places.results.map((p) => ({
        id: p.id,
        org_id: p.org_id,
        name: p.name,
        rotating_qr: Boolean(p.rotating_qr),
      })),
      schedules: schedules.results,
      events: events.results,
    });
  }

  if (request.method === "POST" && path === "/api/auth/setup") {
    const count_row = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM admin_users").first<{ cnt: number }>();
    if ((count_row?.cnt ?? 0) > 0) {
      throw new ApiError(403, "ALREADY_INITIALIZED", "초기 관리자 설정이 이미 완료되었습니다.");
    }
    const body = await read_json_body(request);
    if (env.BOOTSTRAP_SECRET) {
      const provided = request.headers.get("X-Setup-Secret") ?? String(body.setup_secret ?? "");
      if (!timing_safe_equal(provided, env.BOOTSTRAP_SECRET)) {
        throw new ApiError(403, "INVALID_SETUP_SECRET", "초기 설정 보안 키가 일치하지 않습니다.");
      }
    }

    const org_name = clean_text(body.org_name, 120) || "가정연합 천승대교회";
    const email = clean_text(body.email, 254).toLowerCase();
    const display_name = clean_text(body.display_name, 60) || "대표 관리자";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email.includes("@")) throw new ApiError(400, "INVALID_EMAIL", "올바른 이메일 주소를 입력해 주세요.");
    if (password.length < 10 || password.length > 128) {
      throw new ApiError(400, "WEAK_PASSWORD", "관리자 비밀번호는 10자 이상으로 설정해 주세요.");
    }

    const now = new Date().toISOString();
    const existing_org = await get_primary_org(env.DB);
    const org_id = existing_org?.id ?? crypto.randomUUID();

    if (!existing_org) {
      const field_schemas = Array.isArray(body.field_schemas) ? body.field_schemas : [];
      const seasonal_themes = Array.isArray(body.seasonal_themes) ? body.seasonal_themes : [];
      const stamp_designs = Array.isArray(body.stamp_designs) ? body.stamp_designs : [];
      const welcome_template =
        body.welcome_template && typeof body.welcome_template === "object" ? body.welcome_template : {};
      const terminology =
        body.terminology && typeof body.terminology === "object"
          ? body.terminology
          : { member_noun: "식구", org_noun: "교회" };
      const theme_hex = clean_hex(body.theme_hex, "#b03a9d");
      const accessible_bg_hex = clean_hex(body.accessible_bg_hex, "#8e277e");
      const accessible_fg_hex = clean_hex(body.accessible_fg_hex, "#ffffff");

      await env.DB.prepare(
        `INSERT INTO organizations (id, name, theme_hex, accessible_bg_hex, accessible_fg_hex, welcome_template_json, field_schemas_json, terminology_json, seasonal_themes_json, stamp_designs_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          org_id,
          org_name,
          theme_hex,
          accessible_bg_hex,
          accessible_fg_hex,
          JSON.stringify(welcome_template),
          JSON.stringify(field_schemas),
          JSON.stringify(terminology),
          JSON.stringify(seasonal_themes),
          JSON.stringify(stamp_designs),
          now,
          now,
        )
        .run();

      // 기본 장소 하나 자동 생성 (이미 없으면)
      await env.DB.prepare(
        "INSERT INTO places (id, org_id, name, place_token, rotating_qr, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)",
      )
        .bind(crypto.randomUUID(), org_id, "3층 대성전", create_qr_token(), now, now)
        .run();
    }

    const admin_id = crypto.randomUUID();
    const { salt, hash } = await hash_password(password);
    const session_token = random_hex(32);
    const session_hash = await sha256_hex(session_token);
    const expires_at = new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString();

    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO admin_users (id, org_id, email, display_name, role, password_salt, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, 'owner', ?, ?, ?, ?)",
      ).bind(admin_id, org_id, email, display_name, salt, hash, now, now),
      env.DB.prepare(
        "INSERT INTO admin_sessions (token_hash, admin_id, org_id, role, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, 'owner', ?, ?, ?)",
      ).bind(session_hash, admin_id, org_id, expires_at, now, now),
    ]);

    await write_audit(env.DB, org_id, admin_id, display_name, "org.setup", org_name, org_id, "초기 관리자 설정");
    return Response.json(
      {
        token: session_token,
        expires_at,
        admin: { id: admin_id, org_id, email, display_name, role: "owner" },
      },
      { status: 201 },
    );
  }

  if (request.method === "POST" && path === "/api/auth/login") {
    const client_key = await get_client_key(request, env);
    const body = await read_json_body(request);
    const email = clean_text(body.email, 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const rate_key = `login:${client_key}:${email}`;
    await assert_rate_limit(env.DB, rate_key, LOGIN_RATE_POLICY);

    const user = await env.DB.prepare(
      "SELECT id, org_id, email, display_name, role, password_salt, password_hash FROM admin_users WHERE email = ? LIMIT 1",
    )
      .bind(email)
      .first<{
        id: string;
        org_id: string;
        email: string;
        display_name: string;
        role: "owner" | "manager" | "scanner";
        password_salt: string;
        password_hash: string;
      }>();

    const valid = user ? await verify_password(password, user.password_salt, user.password_hash) : false;
    if (!user || !valid) {
      await record_rate_failure(env.DB, rate_key, LOGIN_RATE_POLICY);
      throw new ApiError(401, "INVALID_CREDENTIALS", "이메일 또는 비밀번호가 맞지 않습니다.");
    }

    await clear_rate_limit(env.DB, rate_key);
    const session_token = random_hex(32);
    const session_hash = await sha256_hex(session_token);
    const now = new Date().toISOString();
    const expires_at = new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString();
    await env.DB.prepare(
      "INSERT INTO admin_sessions (token_hash, admin_id, org_id, role, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(session_hash, user.id, user.org_id, user.role, expires_at, now, now)
      .run();

    return Response.json({
      token: session_token,
      expires_at,
      admin: { id: user.id, org_id: user.org_id, email: user.email, display_name: user.display_name, role: user.role },
    });
  }

  if (request.method === "POST" && path === "/api/auth/logout") {
    const token = read_bearer_token(request);
    if (token) {
      await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(await sha256_hex(token)).run();
    }
    return Response.json({ ok: true });
  }

  if (request.method === "GET" && path === "/api/auth/me") {
    const admin = await authenticate_admin(request, env);
    if (!admin) throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
    return Response.json({ admin });
  }

  if (request.method === "POST" && path === "/api/scanner/pair") {
    const client_key = await get_client_key(request, env);
    const rate_key = `pair:${client_key}`;
    await assert_rate_limit(env.DB, rate_key, PAIR_RATE_POLICY);

    const body = await read_json_body(request);
    const code = clean_text(body.code, 12).toUpperCase();
    if (!code) throw new ApiError(400, "INVALID_CODE", "기기 연결 코드를 입력해 주세요.");
    const code_hash = await sha256_hex(code);
    const row = await env.DB.prepare(
      "SELECT code_hash, org_id, device_name, expires_at, used_at FROM device_pair_codes WHERE code_hash = ?",
    )
      .bind(code_hash)
      .first<{ code_hash: string; org_id: string; device_name: string; expires_at: string; used_at: string | null }>();

    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      await record_rate_failure(env.DB, rate_key, PAIR_RATE_POLICY);
      throw new ApiError(400, "PAIR_CODE_INVALID", "연결 코드가 올바르지 않거나 만료되었습니다.");
    }

    await clear_rate_limit(env.DB, rate_key);
    const scanner_token = random_hex(32);
    const scanner_hash = await sha256_hex(scanner_token);
    const scanner_id = crypto.randomUUID();
    const now = new Date().toISOString();

    await env.DB.batch([
      env.DB.prepare("UPDATE device_pair_codes SET used_at = ? WHERE code_hash = ?").bind(now, code_hash),
      env.DB.prepare(
        "INSERT INTO scanner_devices (id, org_id, name, token_hash, paired_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(scanner_id, row.org_id, row.device_name, scanner_hash, now, now),
    ]);
    await write_audit(env.DB, row.org_id, null, "스캐너 기기", "scanner.pair", row.device_name, scanner_id);

    return Response.json({ scanner_id, org_id: row.org_id, name: row.device_name, scanner_token });
  }

  return null;
}
