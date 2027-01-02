import {
  ADMIN_SESSION_MINUTES_DEFAULT,
  authenticate_admin,
  get_primary_org,
  require_org,
  serialize_org,
  write_audit,
} from "../db";
import {
  clean_hex,
  clean_text,
  create_qr_token,
  hash_password,
  random_hex,
  read_bearer_token,
  read_json_body,
  sha256_hex,
  timing_safe_equal,
  assert_human,
  human_check_enabled,
  require_birth_date,
  clean_phone,
} from "../security";
import { admin_look, basic_icon_statements } from "../profile_icons";
import { place_screen_code } from "../place_screen";
import { ApiError, type Env, type PlaceRow } from "../types";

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

  /* 모든 화면이 쓰는 교회 모습(테마 색·추가한 색·로고·도장). 로그인하지 않은 분의 첫 화면에도 나옵니다. */
  if (request.method === "GET" && path === "/api/public/look") {
    const { id, theme_hex, theme_palette, logo_url, stamp_designs } = serialize_org(await require_org(env.DB));
    // 행사나 반복 일정에 정해 둔 도장. 식구님이 고르는 목록에서는 뺍니다.
    const used = await env.DB.prepare(
      `SELECT stamp_id FROM event_schedules WHERE org_id = ?1 AND stamp_id IS NOT NULL
       UNION SELECT stamp_id FROM attendance_events WHERE org_id = ?1 AND schedule_id IS NULL AND stamp_id IS NOT NULL`,
    ).bind(id).all<{ stamp_id: string }>();
    return Response.json({ theme_hex, theme_palette, logo_url, stamp_designs, used_stamp_ids: used.results.map((row) => row.stamp_id) });
  }

  /* 입구 태블릿의 화면용 장소 QR(place_screen.html). 로그인 대신 장소마다 다른 비밀값으로 확인합니다. */
  if (request.method === "POST" && path === "/api/public/place-screen") {
    const org = await require_org(env.DB);
    const screen_key = clean_text((await read_json_body(request)).screen_key, 128);
    const place = screen_key
      ? await env.DB.prepare("SELECT * FROM places WHERE org_id = ? AND screen_key = ? AND rotating_qr = 1")
          .bind(org.id, screen_key)
          .first<PlaceRow & { qr_title: string; qr_notice: string }>()
      : null;
    if (!place?.screen_key) throw new ApiError(404, "SCREEN_CLOSED", "더 이상 쓰지 않는 화면 주소입니다. 관리자 화면의 「장소 QR」에서 다시 열어 주세요.");
    const { code, expires_in_ms } = await place_screen_code(place.screen_key, place.id);
    return Response.json({ name: place.name, qr_title: place.qr_title, qr_notice: place.qr_notice, place_token: place.place_token, code, expires_in_ms });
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
    await assert_human(request, env, body.turnstile_token, "admin_setup");
    if (env.BOOTSTRAP_SECRET) {
      const provided = request.headers.get("X-Setup-Secret") ?? String(body.setup_secret ?? "");
      if (!timing_safe_equal(provided, env.BOOTSTRAP_SECRET)) {
        throw new ApiError(403, "INVALID_SETUP_SECRET", "초기 설정 보안 키가 일치하지 않습니다.");
      }
    }

    const org_name = clean_text(body.org_name, 120) || "가정연합 천승대교회";
    const email = clean_text(body.email, 254).toLowerCase();
    // 첫 소유자도 식구이므로 신규 등록과 같은 정보와 동의를 함께 받습니다.
    const display_name = clean_text(body.display_name, 60);
    const contact_phone = clean_phone(body.contact_phone);
    const church = clean_text(body.church, 60);
    const consents = Array.isArray(body.consents) ? body.consents : [];
    if (!display_name) throw new ApiError(400, "NAME_REQUIRED", "이름을 입력해 주세요.");
    const birth_date = require_birth_date(body.birth_date);
    if (!consents.includes("personal_info") || !consents.includes("sensitive_info")) {
      throw new ApiError(400, "CONSENT_REQUIRED", "본인의 필수 개인정보 및 민감정보 동의가 필요합니다.");
    }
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
        `INSERT INTO organizations (id, name, theme_hex, accessible_bg_hex, accessible_fg_hex, welcome_template_json, field_schemas_json, terminology_json, stamp_designs_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          JSON.stringify(stamp_designs),
          now,
          now,
        )
        .run();
      await env.DB.batch(basic_icon_statements(env.DB, org_id, now));

      // 기본 장소 하나 자동 생성 (이미 없으면)
      await env.DB.prepare(
        "INSERT INTO places (id, org_id, name, place_token, rotating_qr, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)",
      )
        .bind(crypto.randomUUID(), org_id, "3·4층 대성전", create_qr_token(), now, now)
        .run();
    }

    const admin_id = crypto.randomUUID();
    const { salt, hash } = await hash_password(password);
    const session_token = random_hex(32);
    const session_hash = await sha256_hex(session_token);
    const expires_at = new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString();

    const visitor_id = crypto.randomUUID();
    const policy_version = (await require_org(env.DB)).privacy_policy_version;
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO visitors (id, org_id, qr_token, qr_token_issued_at, profile_data_json, contact_phone, birth_date, approval_status, approved_by, approved_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?)`,
      ).bind(visitor_id, org_id, create_qr_token(), now, JSON.stringify({ f_name: display_name, ...(church ? { f_church: church } : {}) }), contact_phone, birth_date, `admin:${admin_id}`, now, now, now),
      ...["personal_info", "sensitive_info"].map((type) =>
        env.DB.prepare("INSERT INTO consents (id, visitor_id, consent_type, policy_version, agreed_at, collected_by) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(crypto.randomUUID(), visitor_id, type, policy_version, now, admin_id),
      ),
      env.DB.prepare(
        "INSERT INTO admin_users (id, org_id, email, display_name, role, password_salt, password_hash, visitor_id, created_at, updated_at) VALUES (?, ?, ?, ?, 'owner', ?, ?, ?, ?, ?)",
      ).bind(admin_id, org_id, email, display_name, salt, hash, visitor_id, now, now),
      env.DB.prepare(
        "INSERT INTO admin_sessions (token_hash, admin_id, org_id, role, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, 'owner', ?, ?, ?)",
      ).bind(session_hash, admin_id, org_id, expires_at, now, now),
    ]);

    await write_audit(env.DB, org_id, admin_id, display_name, "org.setup", org_name, org_id, "초기 관리자 설정");
    return Response.json(
      {
        token: session_token,
        expires_at,
        admin: { id: admin_id, org_id, email, display_name, role: "owner", session_minutes: ADMIN_SESSION_MINUTES_DEFAULT },
      },
      { status: 201 },
    );
  }

  // 로그인(/api/auth/login 등)은 routes/admin_auth.ts에서 처리합니다.

  if (request.method === "POST" && path === "/api/auth/logout") {
    const token = read_bearer_token(request);
    if (token) {
      await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(await sha256_hex(token)).run();
    }
    return Response.json({ ok: true });
  }

  /* 로그인 연장: 인증하면서 마지막 사용 시각이 지금으로 바뀌므로, 계정별 시간만큼 다시 늘어납니다. */
  if (request.method === "POST" && path === "/api/auth/extend") {
    const admin = await authenticate_admin(request, env);
    if (!admin) throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
    const idle_expires_at = new Date(Date.now() + admin.session_minutes * 60_000).toISOString();
    return Response.json({ ok: true, session_minutes: admin.session_minutes, idle_expires_at });
  }

  /* 사람 확인(Turnstile) 공개 키: 서버가 사람 확인을 요구할 때만 값이 있습니다. 화면은 이 값으로 확인 칸을 띄웁니다. */
  if (request.method === "GET" && path === "/api/auth/human-check") {
    return Response.json({ site_key: human_check_enabled(env) ? env.TURNSTILE_SITE_KEY : null });
  }

  if (request.method === "GET" && path === "/api/auth/me") {
    const admin = await authenticate_admin(request, env);
    if (!admin) throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
    return Response.json({ admin, ...(await admin_look(env.DB, admin.admin_id, admin.org_id)) });
  }

  return null;
}
