// FFWPU QR attendance: Cloudflare Worker (plain JavaScript, no dependencies).
//
// Auth design (see README.md for the full rationale):
//   - Staff (owner / manager / scanner): Cloudflare Access in front of the
//     staff hostname. This Worker still verifies the Access JWT
//     (signature, issuer, audience, expiry) and then looks the email up in
//     staff_users to decide the role. Access alone grants nothing.
//     If TEAM_DOMAIN / POLICY_AUD are unset (or still placeholders),
//     staff routes fail closed with 503.
//   - Visitors: no account. Self-registration lands in 'pending'; a
//     manager approves it (or it waitlists when the event is full).
//     An approved visitor receives a one-time claim code and exchanges
//     it (POST /api/pass-claims) for a short-lived opaque QR token.
//     Only SHA-256 hashes of codes/tokens are stored in D1.
//
// No secrets live in this file. Configuration comes from env vars and
// Wrangler secrets (see wrangler.toml / DEPLOY.md).

const max_body_bytes = 16384;
const staff_roles = ["owner", "manager", "scanner"];
const csv_max_rows = 5000;

let jwks_cache = { expires_at_ms: 0, keys: [] };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = check_cors(request, env);
    if (cors.error_response) {
      return with_security_headers(cors.error_response, cors.allowed_origin);
    }
    if (request.method === "OPTIONS") {
      return with_security_headers(
        new Response(null, { status: 204 }),
        cors.allowed_origin,
        true,
      );
    }
    try {
      const response = await route_request(request, env, url);
      return with_security_headers(response, cors.allowed_origin);
    } catch (error) {
      // Never echo internal error details (they may contain personal data).
      console.error("unhandled_error", error && error.name);
      return with_security_headers(
        json_response(500, "internal_error", "서버 오류가 발생했습니다."),
        cors.allowed_origin,
      );
    }
  },
};

async function route_request(request, env, url) {
  if (!env.DB) {
    return not_configured();
  }
  const path = url.pathname;
  const method = request.method;

  // Public endpoints (no Access application should cover the public host).
  if (method === "GET" && path === "/api/health") {
    return json_ok({ ok: true, server_time: new Date().toISOString() });
  }
  if (method === "GET" && path === "/api/config") {
    return handle_get_config(env, url);
  }
  if (method === "POST" && path === "/api/pass-claims") {
    return handle_post_pass_claims(request, env);
  }
  if (method === "POST" && path === "/api/registrations") {
    return handle_post_registrations(request, env);
  }

  const visitor_match = path.match(/^\/api\/visitors\/([A-Za-z0-9-]{8,64})$/);
  const visitor_action_match = path.match(
    /^\/api\/visitors\/([A-Za-z0-9-]{8,64})\/(claim-codes|approve|reject|restore|anonymise)$/,
  );
  const staff_match = path.match(/^\/api\/staff\/([A-Za-z0-9-]{8,64})$/);
  const event_match = path.match(/^\/api\/events\/([A-Za-z0-9-]{1,64})$/);
  const venue_match = path.match(/^\/api\/venues\/([A-Za-z0-9-]{8,64})$/);

  const is_staff_route =
    (method === "GET" && path === "/api/me") ||
    (method === "POST" && path === "/api/check-ins") ||
    (path === "/api/visitors" && (method === "GET" || method === "POST")) ||
    (visitor_match && (method === "PATCH" || method === "DELETE")) ||
    (visitor_action_match && method === "POST") ||
    (path === "/api/staff" && (method === "GET" || method === "POST")) ||
    (staff_match && (method === "PATCH" || method === "DELETE")) ||
    (path === "/api/events" && (method === "GET" || method === "POST")) ||
    (event_match && (method === "PATCH" || method === "DELETE")) ||
    (path === "/api/venues" && (method === "GET" || method === "POST")) ||
    (venue_match && (method === "PATCH" || method === "DELETE")) ||
    (method === "GET" && path === "/api/audit-logs") ||
    (method === "GET" &&
      ["/api/exports/visitors.csv", "/api/exports/check-ins.csv", "/api/exports/audit-logs.csv"].includes(path));

  if (!is_staff_route) {
    return json_response(404, "not_found", "요청한 경로를 찾을 수 없습니다.");
  }

  // Staff routes only answer on the hostname Cloudflare Access protects,
  // never on the public hostname. STAFF_HOSTNAME is required for staff
  // routes: without it we cannot tell the two hosts apart, so fail closed.
  if (!is_configured_value(env.STAFF_HOSTNAME)) {
    return not_configured();
  }
  if (url.hostname !== env.STAFF_HOSTNAME) {
    return json_response(404, "not_found", "요청한 경로를 찾을 수 없습니다.");
  }

  const auth = await authenticate_staff(request, env);
  if (auth.error_response) {
    return auth.error_response;
  }
  const actor = auth.actor;

  if (method === "GET" && path === "/api/me") {
    return json_ok({ staff_id: actor.id, display_name: actor.display_name, role: actor.role });
  }
  if (method === "POST" && path === "/api/check-ins") {
    return handle_post_check_ins(request, env, actor);
  }
  if (path === "/api/visitors" && method === "GET") {
    return handle_get_visitors(request, env, actor, url);
  }
  if (path === "/api/visitors" && method === "POST") {
    return handle_post_visitors(request, env, actor);
  }
  if (visitor_match && method === "PATCH") {
    return handle_patch_visitor(request, env, actor, visitor_match[1]);
  }
  if (visitor_match && method === "DELETE") {
    return handle_delete_visitor(request, env, actor, visitor_match[1]);
  }
  if (visitor_action_match && method === "POST") {
    const visitor_id = visitor_action_match[1];
    const action = visitor_action_match[2];
    if (action === "claim-codes") return handle_post_claim_code(request, env, actor, visitor_id);
    if (action === "approve") return handle_approve_visitor(request, env, actor, visitor_id);
    if (action === "reject") return handle_reject_visitor(request, env, actor, visitor_id);
    if (action === "restore") return handle_restore_visitor(request, env, actor, visitor_id);
    if (action === "anonymise") return handle_anonymise_visitor(request, env, actor, visitor_id);
  }
  if (path === "/api/staff" && method === "GET") {
    return handle_get_staff(env, actor);
  }
  if (path === "/api/staff" && method === "POST") {
    return handle_post_staff(request, env, actor);
  }
  if (staff_match && method === "PATCH") {
    return handle_patch_staff(request, env, actor, staff_match[1]);
  }
  if (staff_match && method === "DELETE") {
    return handle_delete_staff(request, env, actor, staff_match[1]);
  }
  if (path === "/api/events" && method === "GET") {
    return handle_get_events(env, actor);
  }
  if (path === "/api/events" && method === "POST") {
    return handle_post_event(request, env, actor);
  }
  if (event_match && method === "PATCH") {
    return handle_patch_event(request, env, actor, event_match[1]);
  }
  if (event_match && method === "DELETE") {
    return handle_delete_event(request, env, actor, event_match[1]);
  }
  if (path === "/api/venues" && method === "GET") {
    return handle_get_venues(env, actor);
  }
  if (path === "/api/venues" && method === "POST") {
    return handle_post_venue(request, env, actor);
  }
  if (venue_match && method === "PATCH") {
    return handle_patch_venue(request, env, actor, venue_match[1]);
  }
  if (venue_match && method === "DELETE") {
    return handle_delete_venue(request, env, actor, venue_match[1]);
  }
  if (method === "GET" && path === "/api/audit-logs") {
    return handle_get_audit_logs(env, actor, url);
  }
  if (method === "GET" && path === "/api/exports/visitors.csv") {
    return handle_export_visitors_csv(request, env, actor, url);
  }
  if (method === "GET" && path === "/api/exports/check-ins.csv") {
    return handle_export_check_ins_csv(request, env, actor, url);
  }
  if (method === "GET" && path === "/api/exports/audit-logs.csv") {
    return handle_export_audit_logs_csv(request, env, actor);
  }
  return json_response(404, "not_found", "요청한 경로를 찾을 수 없습니다.");
}

function not_configured() {
  return json_response(503, "not_configured", "서버 설정이 완료되지 않았습니다.");
}

// A value counts as configured only if present and not a leftover
// placeholder from wrangler.toml (REPLACE_WITH_... / example.org).
function is_configured_value(value) {
  return (
    typeof value === "string" &&
    value.trim() !== "" &&
    !value.includes("REPLACE_WITH") &&
    !value.includes("example.org") &&
    !value.includes("example.com")
  );
}

// ---------------------------------------------------------------------------
// Events: the events table is authoritative when a row exists. The env
// EVENT_ID / CHECK_IN_OPEN fallback keeps a single-event deployment
// working before any event row is created.
// ---------------------------------------------------------------------------

async function find_event(env, event_id) {
  if (!event_id) return null;
  return env.DB.prepare(
    `SELECT e.*, v.name AS venue_name
       FROM events e LEFT JOIN venues v ON v.id = e.venue_id
      WHERE e.id = ? AND e.deleted_at IS NULL`,
  )
    .bind(event_id)
    .first();
}

function default_event_id(env) {
  return env.EVENT_ID || "prototype-event";
}

// ---------------------------------------------------------------------------
// Public endpoints
// ---------------------------------------------------------------------------

async function handle_get_config(env, url) {
  // Deliberately minimal: no staff or visitor data.
  const event_id = clean_string(url.searchParams.get("event_id"), 64) || default_event_id(env);
  const event = await find_event(env, event_id);
  if (event) {
    return json_ok({
      event_id: event.id,
      event_name: event.name,
      venue_name: event.venue_name || null,
      starts_at: event.starts_at,
      ends_at: event.ends_at,
      check_in_open: event.check_in_open === 1,
      registration_open: event.registration_open === 1,
      privacy_notice_version: env.PRIVACY_NOTICE_VERSION || "draft-1",
      server_time: new Date().toISOString(),
    });
  }
  return json_ok({
    event_id,
    event_name: env.EVENT_NAME || "QR 출석 프로토타입",
    venue_name: null,
    event_date: env.EVENT_DATE || null,
    check_in_open: env.CHECK_IN_OPEN === "true",
    registration_open: env.REGISTRATION_OPEN === "true",
    privacy_notice_version: env.PRIVACY_NOTICE_VERSION || "draft-1",
    server_time: new Date().toISOString(),
  });
}

async function handle_post_registrations(request, env) {
  // Visitor self-registration. Lands in 'pending'; a manager must
  // approve before any claim code / QR pass can be issued.
  // Fail closed without the pepper (IP rate limiting needs it).
  if (!env.IP_HASH_PEPPER) {
    return not_configured();
  }
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  // Honeypot: a field humans never fill. Bots that fill it are refused
  // with the same shape as a validation error.
  if (body.data.website) {
    return json_response(400, "invalid_input", "입력값을 확인해 주세요.");
  }
  const turnstile = await verify_turnstile(request, env, body.data.turnstile_token);
  if (turnstile.error_response) return turnstile.error_response;

  const input = validate_visitor_input(body.data, true);
  if (input.error_response) return input.error_response;
  const event_id = clean_string(body.data.event_id, 64) || default_event_id(env);
  const event = await find_event(env, event_id);
  const registration_open = event
    ? event.registration_open === 1
    : env.REGISTRATION_OPEN === "true" && event_id === default_event_id(env);
  if (!registration_open) {
    return json_response(409, "registration_closed", "현재 신청을 받고 있지 않습니다.");
  }

  const ip_hash = await hash_ip(request, env);
  const within_limit = await check_rate_limit(env, {
    scope: "registrations_ip",
    subject: ip_hash || "unknown",
    limit: 10,
    window_seconds: 600,
  });
  if (!within_limit) return rate_limited();

  const now_iso = new Date().toISOString();
  const visitor_id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO visitors
         (id, event_id, display_name, birth_date, phone, phone_hash, status,
          consent_privacy_at, privacy_notice_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
    ).bind(
      visitor_id,
      event ? event.id : null,
      input.data.display_name,
      input.data.birth_date,
      input.data.phone,
      input.data.phone ? await hmac_hex(env.IP_HASH_PEPPER, "phone:" + input.data.phone) : null,
      now_iso,
      env.PRIVACY_NOTICE_VERSION || "draft-1",
      now_iso,
      now_iso,
    ),
    audit_statement(env, {
      actor_type: "visitor",
      actor_id: visitor_id,
      actor_role: "visitor",
      action: "registration.create",
      target_type: "visitor",
      target_id: visitor_id,
      details: { event_id },
      ip_hash,
      created_at: now_iso,
    }),
  ]);
  return json_ok({ visitor_id, event_id, status: "pending" }, 201);
}

// Optional Turnstile gate. Active only when TURNSTILE_SECRET_KEY is set
// (wrangler secret); otherwise this is a no-op placeholder.
async function verify_turnstile(request, env, token) {
  if (!env.TURNSTILE_SECRET_KEY) return {};
  if (!clean_string(token, 4096)) {
    return { error_response: json_response(400, "turnstile_required", "봇 방지 확인이 필요합니다.") };
  }
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET_KEY);
  form.append("response", token);
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) form.append("remoteip", ip);
  let result;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    result = await response.json();
  } catch (error) {
    return { error_response: json_response(503, "turnstile_unavailable", "확인 서비스를 사용할 수 없습니다.") };
  }
  if (!result || result.success !== true) {
    return { error_response: json_response(400, "turnstile_failed", "봇 방지 확인에 실패했습니다.") };
  }
  return {};
}

async function handle_post_pass_claims(request, env) {
  // Fail closed: without the pepper we cannot rate-limit by IP safely
  // (a plain hash of an IPv4 address is trivially reversible).
  if (!env.IP_HASH_PEPPER) {
    return not_configured();
  }
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const claim_code = clean_string(body.data.claim_code, 64);
  if (!claim_code) {
    return json_response(400, "invalid_input", "수령 코드가 필요합니다.");
  }

  const ip_hash = await hash_ip(request, env);
  const within_limit = await check_rate_limit(env, {
    scope: "pass_claims_ip",
    subject: ip_hash || "unknown",
    limit: 10,
    window_seconds: 600,
  });
  if (!within_limit) return rate_limited();

  const now = new Date();
  const now_iso = now.toISOString();
  const code_hash = await sha256_hex(claim_code);

  // Atomic one-time use: this UPDATE only succeeds for an unused,
  // unrevoked, unexpired code, so two simultaneous claims cannot both win.
  const claimed = await env.DB.prepare(
    `UPDATE claim_codes
        SET used_at = ?
      WHERE code_hash = ?
        AND used_at IS NULL
        AND revoked_at IS NULL
        AND expires_at > ?
      RETURNING id, visitor_id, event_id`,
  )
    .bind(now_iso, code_hash, now_iso)
    .first();

  if (!claimed) {
    // Same response for wrong / used / expired codes: do not leak which.
    return json_response(400, "invalid_claim_code", "수령 코드가 유효하지 않거나 만료되었습니다.");
  }

  const visitor = await env.DB.prepare(
    "SELECT id, display_name, status, deleted_at FROM visitors WHERE id = ?",
  )
    .bind(claimed.visitor_id)
    .first();
  if (!visitor || visitor.deleted_at || visitor.status !== "approved") {
    return json_response(400, "invalid_claim_code", "수령 코드가 유효하지 않거나 만료되었습니다.");
  }

  const qr_token = "ffwpu_qr_" + random_token(32);
  const token_hash = await sha256_hex(qr_token);
  const pass_ttl_hours = clamp_int(env.PASS_TTL_HOURS, 12, 1, 168);
  const expires_at = new Date(now.getTime() + pass_ttl_hours * 3600 * 1000).toISOString();
  const pass_id = crypto.randomUUID();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO passes (id, visitor_id, event_id, token_hash, issued_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).bind(pass_id, visitor.id, claimed.event_id, token_hash, now_iso, expires_at),
    audit_statement(env, {
      actor_type: "visitor",
      actor_id: visitor.id,
      actor_role: "visitor",
      action: "pass.claim",
      target_type: "pass",
      target_id: pass_id,
      details: { event_id: claimed.event_id },
      ip_hash,
      created_at: now_iso,
    }),
  ]);

  // The raw token is returned exactly once; it is never stored or logged.
  // The client should render it as a QR code locally and keep it out of
  // URLs that reach a server (use a fragment if a URL is unavoidable).
  return json_ok(
    { qr_token, event_id: claimed.event_id, display_name: visitor.display_name, expires_at },
    201,
  );
}

// ---------------------------------------------------------------------------
// Check-in (중복 / 대기 판정)
// ---------------------------------------------------------------------------

async function handle_post_check_ins(request, env, actor) {
  if (!has_role(actor, ["scanner", "manager", "owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const qr_token = clean_string(body.data.qr_token, 128);
  const event_id = clean_string(body.data.event_id, 64) || default_event_id(env);
  const idempotency_key = clean_string(body.data.idempotency_key, 64);
  if (!qr_token || !idempotency_key) {
    return json_response(400, "invalid_input", "qr_token과 idempotency_key가 필요합니다.");
  }

  const event = await find_event(env, event_id);
  const check_in_open = event ? event.check_in_open === 1 : env.CHECK_IN_OPEN === "true";
  if (!check_in_open) {
    return json_response(409, "check_in_closed", "현재 출석 확인이 열려 있지 않습니다.");
  }

  const within_limit = await check_rate_limit(env, {
    scope: "check_ins_actor",
    subject: actor.id,
    limit: 300,
    window_seconds: 60,
  });
  if (!within_limit) return rate_limited();

  // Retry of an already-recorded scan: return the original result.
  const existing_by_key = await find_check_in(env, "idempotency_key", idempotency_key);
  if (existing_by_key) {
    if (existing_by_key.event_id !== event_id) {
      return json_response(409, "idempotency_conflict", "이미 다른 행사에 사용된 요청 키입니다.");
    }
    return check_in_result(existing_by_key, true);
  }

  const now_iso = new Date().toISOString();
  const token_hash = await sha256_hex(qr_token);
  const pass = await env.DB.prepare(
    `SELECT p.id AS pass_id, p.visitor_id, p.event_id, p.expires_at, p.revoked_at,
            v.display_name, v.status, v.deleted_at, v.created_at AS visitor_created_at
       FROM passes p
       JOIN visitors v ON v.id = p.visitor_id
      WHERE p.token_hash = ?`,
  )
    .bind(token_hash)
    .first();

  if (
    !pass ||
    pass.revoked_at ||
    pass.deleted_at ||
    pass.event_id !== event_id ||
    pass.expires_at <= now_iso
  ) {
    // One generic message: do not reveal whether the token exists.
    return json_response(400, "invalid_pass", "QR 코드가 유효하지 않거나 만료되었습니다.");
  }

  // 중복 판정: already checked in (another scanner / another key).
  const existing = await env.DB.prepare(
    `SELECT c.id, c.event_id, c.visitor_id, c.checked_in_at, v.display_name
       FROM check_ins c JOIN visitors v ON v.id = c.visitor_id
      WHERE c.event_id = ? AND c.visitor_id = ?`,
  )
    .bind(event_id, pass.visitor_id)
    .first();
  if (existing) {
    return check_in_result(existing, true);
  }

  // 대기/승인 판정: only approved visitors may check in. The scanner
  // sees the name, status and waitlist position only.
  if (pass.status !== "approved") {
    const position =
      pass.status === "waitlisted"
        ? await waitlist_position(env, event_id, pass.visitor_created_at, pass.visitor_id)
        : null;
    return json_response(
      409,
      pass.status === "waitlisted" ? "waitlisted" : "not_approved",
      pass.status === "waitlisted"
        ? "대기 중인 방문자입니다. 자리가 나면 승인 후 출석할 수 있습니다."
        : "아직 승인되지 않은 방문자입니다.",
      {
        visitor_id: pass.visitor_id,
        display_name: pass.display_name,
        status: pass.status,
        waitlist_position: position,
      },
    );
  }

  const check_in_id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO check_ins
           (id, event_id, visitor_id, pass_id, scanner_staff_id, idempotency_key, checked_in_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(check_in_id, event_id, pass.visitor_id, pass.pass_id, actor.id, idempotency_key, now_iso),
      env.DB.prepare("UPDATE passes SET last_used_at = ? WHERE id = ?").bind(now_iso, pass.pass_id),
      audit_statement(env, {
        actor_type: "staff",
        actor_id: actor.id,
        actor_role: actor.role,
        action: "check_in.create",
        target_type: "visitor",
        target_id: pass.visitor_id,
        details: { event_id },
        ip_hash: await hash_ip(request, env),
        created_at: now_iso,
      }),
    ]);
  } catch (error) {
    // Race with a simultaneous scan of the same visitor.
    const raced = await env.DB.prepare(
      `SELECT c.id, c.event_id, c.visitor_id, c.checked_in_at, v.display_name
         FROM check_ins c JOIN visitors v ON v.id = c.visitor_id
        WHERE c.event_id = ? AND c.visitor_id = ?`,
    )
      .bind(event_id, pass.visitor_id)
      .first();
    if (raced) return check_in_result(raced, true);
    throw error;
  }

  return json_ok(
    {
      check_in_id,
      event_id,
      visitor_id: pass.visitor_id,
      display_name: pass.display_name,
      status: "approved",
      checked_in_at: now_iso,
      already_checked_in: false,
    },
    201,
  );
}

async function waitlist_position(env, event_id, created_at, visitor_id) {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS ahead FROM visitors
      WHERE event_id = ? AND status = 'waitlisted' AND deleted_at IS NULL
        AND (created_at < ? OR (created_at = ? AND id < ?))`,
  )
    .bind(event_id, created_at, created_at, visitor_id)
    .first();
  return (row ? row.ahead : 0) + 1;
}

// Promote waitlisted visitors (registration order) while capacity allows.
// Each promotion is a single conditional UPDATE, so concurrent calls
// cannot over-fill the event. Returns how many were promoted.
async function promote_waitlist(env, event_id) {
  if (!event_id) return 0;
  const event = await find_event(env, event_id);
  if (!event) return 0;
  let promoted = 0;
  for (let guard = 0; guard < 1000; guard += 1) {
    const now_iso = new Date().toISOString();
    const result = await env.DB.prepare(
      `UPDATE visitors
          SET status = 'approved', approved_at = ?, waitlisted_at = NULL, updated_at = ?
        WHERE id = (
                SELECT id FROM visitors
                 WHERE event_id = ? AND status = 'waitlisted' AND deleted_at IS NULL
                 ORDER BY created_at ASC, id ASC LIMIT 1)
          AND (? IS NULL OR
               (SELECT COUNT(*) FROM visitors
                 WHERE event_id = ? AND status = 'approved' AND deleted_at IS NULL) < ?)`,
    )
      .bind(now_iso, now_iso, event_id, event.capacity, event_id, event.capacity)
      .run();
    if (!result.meta || result.meta.changes === 0) break;
    promoted += 1;
  }
  return promoted;
}

// Decide approved vs waitlisted for one visitor, atomically against
// the event capacity. Used by approve and by manager creation.
async function apply_approval(env, visitor_id, event_id, staff_id) {
  const now_iso = new Date().toISOString();
  const event = event_id ? await find_event(env, event_id) : null;
  const capacity = event ? event.capacity : null;
  const approved = await env.DB.prepare(
    `UPDATE visitors
        SET status = 'approved', approved_at = ?, approved_by_staff_id = ?,
            waitlisted_at = NULL, updated_at = ?
      WHERE id = ? AND deleted_at IS NULL
        AND status IN ('pending', 'waitlisted')
        AND (? IS NULL OR ? IS NULL OR
             (SELECT COUNT(*) FROM visitors
               WHERE event_id = ? AND status = 'approved' AND deleted_at IS NULL) < ?)`,
  )
    .bind(now_iso, staff_id, now_iso, visitor_id, event_id, capacity, event_id, capacity)
    .run();
  if (approved.meta && approved.meta.changes > 0) return "approved";
  const waitlisted = await env.DB.prepare(
    `UPDATE visitors
        SET status = 'waitlisted', waitlisted_at = ?, updated_at = ?
      WHERE id = ? AND deleted_at IS NULL AND status IN ('pending', 'waitlisted')`,
  )
    .bind(now_iso, now_iso, visitor_id)
    .run();
  if (waitlisted.meta && waitlisted.meta.changes > 0) return "waitlisted";
  return null;
}

// ---------------------------------------------------------------------------
// Visitors (관리자 명단 / 수정 / 삭제 / 복구 / 승인)
// ---------------------------------------------------------------------------

async function handle_get_visitors(request, env, actor, url) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const limit = clamp_int(url.searchParams.get("limit"), 50, 1, 100);
  const offset = clamp_int(url.searchParams.get("offset"), 0, 0, 100000);
  const query = clean_string(url.searchParams.get("q"), 80);
  const status = clean_string(url.searchParams.get("status"), 16);
  const event_id = clean_string(url.searchParams.get("event_id"), 64);
  const include_deleted =
    url.searchParams.get("include_deleted") === "1" && actor.role === "owner";
  // Full phone / birth date only for the owner, only on explicit request,
  // and every such view is written to the audit log.
  const include_sensitive =
    url.searchParams.get("include_sensitive") === "1" && actor.role === "owner";

  let sql =
    `SELECT id, event_id, display_name, birth_date, phone, status,
            consent_privacy_at, privacy_notice_version,
            created_at, updated_at, deleted_at
       FROM visitors WHERE 1 = 1`;
  const binds = [];
  if (!include_deleted) sql += " AND deleted_at IS NULL";
  if (status && ["pending", "approved", "waitlisted", "rejected"].includes(status)) {
    sql += " AND status = ?";
    binds.push(status);
  }
  if (event_id) {
    sql += " AND event_id = ?";
    binds.push(event_id);
  }
  if (query) {
    sql += " AND display_name LIKE ? ESCAPE '\\'";
    binds.push("%" + query.replace(/[%_\\]/g, "\\$&") + "%");
  }
  sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
  binds.push(limit, offset);

  const result = await env.DB.prepare(sql).bind(...binds).all();
  const visitors = result.results.map((row) => present_visitor(row, include_sensitive));

  if (include_sensitive) {
    await audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.sensitive_view",
      target_type: "visitor",
      target_id: null,
      details: { result_count: visitors.length },
      ip_hash: await hash_ip(request, env),
      created_at: new Date().toISOString(),
    }).run();
  }
  return json_ok({ visitors, limit, offset });
}

async function handle_post_visitors(request, env, actor) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const input = validate_visitor_input(body.data, true);
  if (input.error_response) return input.error_response;
  if (input.data.phone && !env.IP_HASH_PEPPER) return not_configured();
  const within_limit = await check_rate_limit(env, {
    scope: "visitors_create_actor",
    subject: actor.id,
    limit: 60,
    window_seconds: 60,
  });
  if (!within_limit) return rate_limited();

  const event_id = clean_string(body.data.event_id, 64) || default_event_id(env);
  const event = await find_event(env, event_id);
  const now = new Date();
  const now_iso = now.toISOString();
  const visitor_id = crypto.randomUUID();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO visitors
         (id, event_id, display_name, birth_date, phone, phone_hash, status,
          consent_privacy_at, privacy_notice_version, created_by_staff_id,
          created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
    ).bind(
      visitor_id,
      event ? event.id : null,
      input.data.display_name,
      input.data.birth_date,
      input.data.phone,
      input.data.phone ? await hmac_hex(env.IP_HASH_PEPPER, "phone:" + input.data.phone) : null,
      now_iso,
      env.PRIVACY_NOTICE_VERSION || "draft-1",
      actor.id,
      now_iso,
      now_iso,
    ),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.create",
      target_type: "visitor",
      target_id: visitor_id,
      details: { fields: Object.keys(input.data).filter((key) => input.data[key] !== null), event_id },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);

  // Manager-created visitors are approved immediately, unless the
  // event is already at capacity (then they waitlist like everyone).
  const status = await apply_approval(env, visitor_id, event ? event.id : null, actor.id);

  let claim = null;
  if (status === "approved") {
    claim = await build_claim_code(env, visitor_id, event_id, actor.id, now);
    await claim.statement.run();
  }
  const row = await get_visitor_row(env, visitor_id);
  return json_ok(
    {
      visitor: present_visitor(row, false),
      // claim_code is shown once to the manager to hand to the visitor;
      // null while waitlisted.
      claim_code: claim ? claim.raw_code : null,
      claim_code_expires_at: claim ? claim.expires_at : null,
      event_id,
    },
    201,
  );
}

async function get_visitor_row(env, visitor_id) {
  return env.DB.prepare(
    `SELECT id, event_id, display_name, birth_date, phone, status,
            created_at, updated_at, deleted_at
       FROM visitors WHERE id = ?`,
  )
    .bind(visitor_id)
    .first();
}

async function handle_patch_visitor(request, env, actor, visitor_id) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const input = validate_visitor_input(body.data, false);
  if (input.error_response) return input.error_response;
  if (input.data.phone && !env.IP_HASH_PEPPER) return not_configured();
  const changed_fields = Object.keys(input.data);
  if (changed_fields.length === 0) {
    return json_response(400, "invalid_input", "수정할 항목이 없습니다.");
  }

  const now_iso = new Date().toISOString();
  const set_clauses = [];
  const binds = [];
  for (const field of changed_fields) {
    set_clauses.push(field + " = ?");
    binds.push(input.data[field]);
  }
  if (changed_fields.includes("phone")) {
    set_clauses.push("phone_hash = ?");
    binds.push(
      input.data.phone ? await hmac_hex(env.IP_HASH_PEPPER, "phone:" + input.data.phone) : null,
    );
  }
  set_clauses.push("updated_at = ?");
  binds.push(now_iso, visitor_id);

  const results = await env.DB.batch([
    env.DB.prepare(
      `UPDATE visitors SET ${set_clauses.join(", ")}
        WHERE id = ? AND deleted_at IS NULL`,
    ).bind(...binds),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.update",
      target_type: "visitor",
      target_id: visitor_id,
      details: { fields: changed_fields },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  if (!results[0].meta || results[0].meta.changes === 0) {
    return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  }
  const row = await get_visitor_row(env, visitor_id);
  return json_ok({ visitor: present_visitor(row, false) });
}

async function handle_approve_visitor(request, env, actor, visitor_id) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const visitor = await get_visitor_row(env, visitor_id);
  if (!visitor || visitor.deleted_at) {
    return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  }
  if (visitor.status === "approved") {
    return json_ok({ visitor: present_visitor(visitor, false), already_approved: true });
  }
  if (visitor.status === "rejected") {
    return json_response(409, "rejected", "반려된 신청입니다. 새로 등록해 주세요.");
  }
  const status = await apply_approval(env, visitor_id, visitor.event_id, actor.id);
  if (!status) return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  await audit_statement(env, {
    actor_type: "staff",
    actor_id: actor.id,
    actor_role: actor.role,
    action: status === "approved" ? "visitor.approve" : "visitor.waitlist",
    target_type: "visitor",
    target_id: visitor_id,
    details: { event_id: visitor.event_id },
    ip_hash: await hash_ip(request, env),
    created_at: new Date().toISOString(),
  }).run();
  const row = await get_visitor_row(env, visitor_id);
  const position =
    status === "waitlisted"
      ? await waitlist_position(env, visitor.event_id, row.created_at, visitor_id)
      : null;
  return json_ok({ visitor: present_visitor(row, false), waitlist_position: position });
}

async function handle_reject_visitor(request, env, actor, visitor_id) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const visitor = await get_visitor_row(env, visitor_id);
  if (!visitor || visitor.deleted_at) {
    return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  }
  const now_iso = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE visitors SET status = 'rejected', waitlisted_at = NULL, updated_at = ?
        WHERE id = ? AND deleted_at IS NULL`,
    ).bind(now_iso, visitor_id),
    env.DB.prepare(
      "UPDATE passes SET revoked_at = ? WHERE visitor_id = ? AND revoked_at IS NULL",
    ).bind(now_iso, visitor_id),
    env.DB.prepare(
      `UPDATE claim_codes SET revoked_at = ?
        WHERE visitor_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
    ).bind(now_iso, visitor_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.reject",
      target_type: "visitor",
      target_id: visitor_id,
      details: { event_id: visitor.event_id },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  // A rejected approved visitor frees a slot for the waitlist.
  const promoted = await promote_waitlist(env, visitor.event_id);
  const row = await get_visitor_row(env, visitor_id);
  return json_ok({ visitor: present_visitor(row, false), promoted_from_waitlist: promoted });
}

async function handle_delete_visitor(request, env, actor, visitor_id) {
  // Soft delete (owner only): passes/codes revoked, row restorable via
  // POST /restore. Permanent erasure is POST /anonymise. Consent
  // withdrawal should be handled through delete + anonymise.
  if (!has_role(actor, ["owner"])) return forbidden();
  const visitor = await get_visitor_row(env, visitor_id);
  if (!visitor || visitor.deleted_at) {
    return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  }
  const now_iso = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE visitors SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
    ).bind(now_iso, now_iso, visitor_id),
    env.DB.prepare(
      "UPDATE passes SET revoked_at = ? WHERE visitor_id = ? AND revoked_at IS NULL",
    ).bind(now_iso, visitor_id),
    env.DB.prepare(
      `UPDATE claim_codes SET revoked_at = ?
        WHERE visitor_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
    ).bind(now_iso, visitor_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.delete",
      target_type: "visitor",
      target_id: visitor_id,
      details: { event_id: visitor.event_id },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  const promoted = await promote_waitlist(env, visitor.event_id);
  return json_ok({ visitor_id, deleted_at: now_iso, promoted_from_waitlist: promoted });
}

async function handle_restore_visitor(request, env, actor, visitor_id) {
  // 복구 (owner only). Restored visitors return to 'pending' so a
  // manager re-approves them; old passes/codes stay revoked.
  if (!has_role(actor, ["owner"])) return forbidden();
  const visitor = await env.DB.prepare(
    "SELECT id, deleted_at, anonymised_at FROM visitors WHERE id = ?",
  )
    .bind(visitor_id)
    .first();
  if (!visitor || !visitor.deleted_at) {
    return json_response(404, "not_found", "삭제된 방문자를 찾을 수 없습니다.");
  }
  if (visitor.anonymised_at) {
    return json_response(409, "anonymised", "익명화된 방문자는 복구할 수 없습니다.");
  }
  const now_iso = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE visitors
          SET deleted_at = NULL, status = 'pending', approved_at = NULL,
              waitlisted_at = NULL, updated_at = ?
        WHERE id = ? AND deleted_at IS NOT NULL AND anonymised_at IS NULL`,
    ).bind(now_iso, visitor_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.restore",
      target_type: "visitor",
      target_id: visitor_id,
      details: {},
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  const row = await get_visitor_row(env, visitor_id);
  return json_ok({ visitor: present_visitor(row, false) });
}

async function handle_anonymise_visitor(request, env, actor, visitor_id) {
  // Permanent erasure (owner only, irreversible): personal fields are
  // wiped, passes/codes revoked, attendance rows kept for counts.
  if (!has_role(actor, ["owner"])) return forbidden();
  const visitor = await get_visitor_row(env, visitor_id);
  if (!visitor) return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  const now_iso = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE visitors
          SET display_name = '삭제됨', birth_date = NULL, phone = NULL,
              phone_hash = NULL, status = 'rejected',
              deleted_at = COALESCE(deleted_at, ?), anonymised_at = ?, updated_at = ?
        WHERE id = ? AND anonymised_at IS NULL`,
    ).bind(now_iso, now_iso, now_iso, visitor_id),
    env.DB.prepare(
      "UPDATE passes SET revoked_at = ? WHERE visitor_id = ? AND revoked_at IS NULL",
    ).bind(now_iso, visitor_id),
    env.DB.prepare(
      `UPDATE claim_codes SET revoked_at = ?
        WHERE visitor_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
    ).bind(now_iso, visitor_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.anonymise",
      target_type: "visitor",
      target_id: visitor_id,
      details: { event_id: visitor.event_id },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  const promoted = await promote_waitlist(env, visitor.event_id);
  return json_ok({ visitor_id, anonymised_at: now_iso, promoted_from_waitlist: promoted });
}

async function handle_post_claim_code(request, env, actor, visitor_id) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const visitor = await get_visitor_row(env, visitor_id);
  if (!visitor || visitor.deleted_at) {
    return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  }
  if (visitor.status !== "approved") {
    return json_response(409, "not_approved", "승인된 방문자에게만 수령 코드를 발급할 수 있습니다.", {
      status: visitor.status,
    });
  }
  const now = new Date();
  const now_iso = now.toISOString();
  const event_id = visitor.event_id || default_event_id(env);
  const claim = await build_claim_code(env, visitor_id, event_id, actor.id, now);
  await env.DB.batch([
    // Issuing a new code revokes every still-unused code for this visitor.
    env.DB.prepare(
      `UPDATE claim_codes SET revoked_at = ?
        WHERE visitor_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
    ).bind(now_iso, visitor_id),
    claim.statement,
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "claim_code.issue",
      target_type: "visitor",
      target_id: visitor_id,
      details: { event_id },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  return json_ok(
    { claim_code: claim.raw_code, claim_code_expires_at: claim.expires_at, event_id },
    201,
  );
}

// ---------------------------------------------------------------------------
// Staff administration (관리자 명단, owner only)
// ---------------------------------------------------------------------------

async function handle_get_staff(env, actor) {
  if (!has_role(actor, ["owner"])) return forbidden();
  const result = await env.DB.prepare(
    `SELECT id, email_lower, display_name, role, is_active, created_at, updated_at
       FROM staff_users ORDER BY created_at ASC LIMIT 200`,
  ).all();
  return json_ok({ staff: result.results });
}

async function handle_post_staff(request, env, actor) {
  if (!has_role(actor, ["owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const email = clean_string(body.data.email, 254);
  const display_name = clean_string(body.data.display_name, 80);
  const role = clean_string(body.data.role, 16);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !display_name || !staff_roles.includes(role)) {
    return json_response(400, "invalid_input", "이메일, 이름, 역할(owner/manager/scanner)이 필요합니다.");
  }
  const now_iso = new Date().toISOString();
  const staff_id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO staff_users (id, email_lower, display_name, role, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)`,
      ).bind(staff_id, email.toLowerCase(), display_name, role, now_iso, now_iso),
      audit_statement(env, {
        actor_type: "staff",
        actor_id: actor.id,
        actor_role: actor.role,
        action: "staff.create",
        target_type: "staff",
        target_id: staff_id,
        details: { role },
        ip_hash: await hash_ip(request, env),
        created_at: now_iso,
      }),
    ]);
  } catch (error) {
    return json_response(409, "duplicate_email", "이미 등록된 이메일입니다.");
  }
  return json_ok({ staff_id, email: email.toLowerCase(), display_name, role }, 201);
}

async function handle_patch_staff(request, env, actor, staff_id) {
  if (!has_role(actor, ["owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const target = await env.DB.prepare(
    "SELECT id, role, is_active FROM staff_users WHERE id = ?",
  )
    .bind(staff_id)
    .first();
  if (!target) return json_response(404, "not_found", "직원을 찾을 수 없습니다.");

  const updates = {};
  if ("display_name" in body.data) {
    const display_name = clean_string(body.data.display_name, 80);
    if (!display_name) return json_response(400, "invalid_input", "이름이 필요합니다.");
    updates.display_name = display_name;
  }
  if ("role" in body.data) {
    if (!staff_roles.includes(body.data.role)) {
      return json_response(400, "invalid_input", "역할은 owner/manager/scanner 중 하나여야 합니다.");
    }
    updates.role = body.data.role;
  }
  if ("is_active" in body.data) {
    if (typeof body.data.is_active !== "boolean") {
      return json_response(400, "invalid_input", "is_active는 true/false여야 합니다.");
    }
    updates.is_active = body.data.is_active ? 1 : 0;
  }
  if (Object.keys(updates).length === 0) {
    return json_response(400, "invalid_input", "수정할 항목이 없습니다.");
  }
  // Guard rails: never lock the system out of its last active owner,
  // and never deactivate yourself.
  const loses_owner =
    target.role === "owner" &&
    target.is_active === 1 &&
    ((updates.role && updates.role !== "owner") || updates.is_active === 0);
  if (loses_owner) {
    const owners = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM staff_users WHERE role = 'owner' AND is_active = 1",
    ).first();
    if (!owners || owners.count <= 1) {
      return json_response(409, "last_owner", "마지막 owner는 강등하거나 비활성화할 수 없습니다.");
    }
  }
  if (staff_id === actor.id && updates.is_active === 0) {
    return json_response(409, "self_deactivate", "본인 계정은 비활성화할 수 없습니다.");
  }

  const now_iso = new Date().toISOString();
  const set_clauses = Object.keys(updates).map((field) => field + " = ?");
  set_clauses.push("updated_at = ?");
  await env.DB.batch([
    env.DB.prepare(`UPDATE staff_users SET ${set_clauses.join(", ")} WHERE id = ?`).bind(
      ...Object.values(updates),
      now_iso,
      staff_id,
    ),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "staff.update",
      target_type: "staff",
      target_id: staff_id,
      details: { fields: Object.keys(updates) },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  const row = await env.DB.prepare(
    `SELECT id, email_lower, display_name, role, is_active, created_at, updated_at
       FROM staff_users WHERE id = ?`,
  )
    .bind(staff_id)
    .first();
  return json_ok({ staff: row });
}

async function handle_delete_staff(request, env, actor, staff_id) {
  // Deactivate, never hard-delete (audit/check-in references).
  if (!has_role(actor, ["owner"])) return forbidden();
  if (staff_id === actor.id) {
    return json_response(409, "self_deactivate", "본인 계정은 비활성화할 수 없습니다.");
  }
  const target = await env.DB.prepare(
    "SELECT id, role, is_active FROM staff_users WHERE id = ?",
  )
    .bind(staff_id)
    .first();
  if (!target) return json_response(404, "not_found", "직원을 찾을 수 없습니다.");
  if (target.role === "owner" && target.is_active === 1) {
    const owners = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM staff_users WHERE role = 'owner' AND is_active = 1",
    ).first();
    if (!owners || owners.count <= 1) {
      return json_response(409, "last_owner", "마지막 owner는 비활성화할 수 없습니다.");
    }
  }
  const now_iso = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE staff_users SET is_active = 0, updated_at = ? WHERE id = ?").bind(
      now_iso,
      staff_id,
    ),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "staff.deactivate",
      target_type: "staff",
      target_id: staff_id,
      details: {},
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  return json_ok({ staff_id, is_active: false });
}

// ---------------------------------------------------------------------------
// Events and venues (행사 · 장소)
// ---------------------------------------------------------------------------

function present_event(row) {
  return {
    id: row.id,
    venue_id: row.venue_id,
    venue_name: row.venue_name || null,
    name: row.name,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    capacity: row.capacity,
    check_in_open: row.check_in_open === 1,
    registration_open: row.registration_open === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function handle_get_events(env, actor) {
  if (!has_role(actor, staff_roles)) return forbidden();
  const result = await env.DB.prepare(
    `SELECT e.*, v.name AS venue_name,
            (SELECT COUNT(*) FROM visitors
              WHERE event_id = e.id AND status = 'approved' AND deleted_at IS NULL)
              AS approved_count,
            (SELECT COUNT(*) FROM visitors
              WHERE event_id = e.id AND status = 'waitlisted' AND deleted_at IS NULL)
              AS waitlisted_count,
            (SELECT COUNT(*) FROM check_ins WHERE event_id = e.id) AS check_in_count
       FROM events e LEFT JOIN venues v ON v.id = e.venue_id
      WHERE e.deleted_at IS NULL
      ORDER BY COALESCE(e.starts_at, e.created_at) DESC LIMIT 200`,
  ).all();
  return json_ok({
    events: result.results.map((row) => ({
      ...present_event(row),
      approved_count: row.approved_count,
      waitlisted_count: row.waitlisted_count,
      check_in_count: row.check_in_count,
    })),
  });
}

function validate_event_input(data, is_create) {
  const output = {};
  if (is_create || "name" in data) {
    const name = clean_string(data.name, 120);
    if (!name) return { error_response: json_response(400, "invalid_input", "행사명이 필요합니다.") };
    output.name = name;
  }
  for (const field of ["starts_at", "ends_at"]) {
    if (field in data) {
      if (data[field] === null || data[field] === "") {
        output[field] = null;
      } else if (is_valid_iso_datetime(data[field])) {
        output[field] = new Date(data[field]).toISOString();
      } else {
        return {
          error_response: json_response(400, "invalid_input", field + " 형식이 올바르지 않습니다."),
        };
      }
    } else if (is_create) {
      output[field] = null;
    }
  }
  if (output.starts_at && output.ends_at && output.ends_at < output.starts_at) {
    return { error_response: json_response(400, "invalid_input", "종료 시각이 시작 시각보다 빠릅니다.") };
  }
  if ("capacity" in data) {
    if (data.capacity === null || data.capacity === "") {
      output.capacity = null;
    } else if (Number.isInteger(data.capacity) && data.capacity >= 1 && data.capacity <= 100000) {
      output.capacity = data.capacity;
    } else {
      return { error_response: json_response(400, "invalid_input", "정원은 1 이상의 정수이거나 null이어야 합니다.") };
    }
  } else if (is_create) {
    output.capacity = null;
  }
  for (const field of ["check_in_open", "registration_open"]) {
    if (field in data) {
      if (typeof data[field] !== "boolean") {
        return { error_response: json_response(400, "invalid_input", field + "는 true/false여야 합니다.") };
      }
      output[field] = data[field] ? 1 : 0;
    } else if (is_create) {
      output[field] = 0;
    }
  }
  if ("venue_id" in data) {
    if (data.venue_id === null || data.venue_id === "") {
      output.venue_id = null;
    } else {
      const venue_id = clean_string(data.venue_id, 64);
      if (!venue_id) return { error_response: json_response(400, "invalid_input", "venue_id가 올바르지 않습니다.") };
      output.venue_id = venue_id;
    }
  } else if (is_create) {
    output.venue_id = null;
  }
  return { data: output };
}

function is_valid_iso_datetime(value) {
  return typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value));
}

async function venue_exists(env, venue_id) {
  if (!venue_id) return true;
  const row = await env.DB.prepare(
    "SELECT id FROM venues WHERE id = ? AND deleted_at IS NULL",
  )
    .bind(venue_id)
    .first();
  return Boolean(row);
}

async function handle_post_event(request, env, actor) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const input = validate_event_input(body.data, true);
  if (input.error_response) return input.error_response;
  if (!(await venue_exists(env, input.data.venue_id))) {
    return json_response(400, "invalid_input", "장소를 찾을 수 없습니다.");
  }
  // Optional caller-chosen id (slug) so QR passes / config can use a
  // stable event_id; otherwise a UUID is generated.
  let event_id = crypto.randomUUID();
  if ("id" in body.data && body.data.id !== null && body.data.id !== "") {
    const slug = clean_string(body.data.id, 64);
    if (!slug || !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(slug)) {
      return json_response(400, "invalid_input", "행사 id는 영문/숫자/하이픈만 사용할 수 있습니다.");
    }
    event_id = slug;
  }
  const now_iso = new Date().toISOString();
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO events
           (id, venue_id, name, starts_at, ends_at, capacity, check_in_open,
            registration_open, created_by_staff_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        event_id,
        input.data.venue_id,
        input.data.name,
        input.data.starts_at,
        input.data.ends_at,
        input.data.capacity,
        input.data.check_in_open,
        input.data.registration_open,
        actor.id,
        now_iso,
        now_iso,
      ),
      audit_statement(env, {
        actor_type: "staff",
        actor_id: actor.id,
        actor_role: actor.role,
        action: "event.create",
        target_type: "event",
        target_id: event_id,
        details: { fields: Object.keys(input.data) },
        ip_hash: await hash_ip(request, env),
        created_at: now_iso,
      }),
    ]);
  } catch (error) {
    return json_response(409, "duplicate_event_id", "이미 사용 중인 행사 id입니다.");
  }
  const event = await find_event(env, event_id);
  return json_ok({ event: present_event(event) }, 201);
}

async function handle_patch_event(request, env, actor, event_id) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const input = validate_event_input(body.data, false);
  if (input.error_response) return input.error_response;
  if (Object.keys(input.data).length === 0) {
    return json_response(400, "invalid_input", "수정할 항목이 없습니다.");
  }
  if ("venue_id" in input.data && !(await venue_exists(env, input.data.venue_id))) {
    return json_response(400, "invalid_input", "장소를 찾을 수 없습니다.");
  }
  const now_iso = new Date().toISOString();
  const set_clauses = Object.keys(input.data).map((field) => field + " = ?");
  set_clauses.push("updated_at = ?");
  const results = await env.DB.batch([
    env.DB.prepare(
      `UPDATE events SET ${set_clauses.join(", ")} WHERE id = ? AND deleted_at IS NULL`,
    ).bind(...Object.values(input.data), now_iso, event_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "event.update",
      target_type: "event",
      target_id: event_id,
      details: { fields: Object.keys(input.data) },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  if (!results[0].meta || results[0].meta.changes === 0) {
    return json_response(404, "not_found", "행사를 찾을 수 없습니다.");
  }
  // Raising capacity (or clearing it) promotes the waitlist in order.
  let promoted = 0;
  if ("capacity" in input.data) {
    promoted = await promote_waitlist(env, event_id);
  }
  const event = await find_event(env, event_id);
  return json_ok({ event: present_event(event), promoted_from_waitlist: promoted });
}

async function handle_delete_event(request, env, actor, event_id) {
  if (!has_role(actor, ["owner"])) return forbidden();
  const now_iso = new Date().toISOString();
  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE events SET deleted_at = ?, check_in_open = 0, registration_open = 0, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
    ).bind(now_iso, now_iso, event_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "event.delete",
      target_type: "event",
      target_id: event_id,
      details: {},
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  if (!results[0].meta || results[0].meta.changes === 0) {
    return json_response(404, "not_found", "행사를 찾을 수 없습니다.");
  }
  return json_ok({ event_id, deleted_at: now_iso });
}

async function handle_get_venues(env, actor) {
  if (!has_role(actor, staff_roles)) return forbidden();
  const result = await env.DB.prepare(
    `SELECT id, name, address, capacity, created_at, updated_at
       FROM venues WHERE deleted_at IS NULL ORDER BY name ASC LIMIT 200`,
  ).all();
  return json_ok({ venues: result.results });
}

function validate_venue_input(data, is_create) {
  const output = {};
  if (is_create || "name" in data) {
    const name = clean_string(data.name, 120);
    if (!name) return { error_response: json_response(400, "invalid_input", "장소명이 필요합니다.") };
    output.name = name;
  }
  if ("address" in data) {
    output.address =
      data.address === null || data.address === "" ? null : clean_string(data.address, 300);
    if (data.address && !output.address) {
      return { error_response: json_response(400, "invalid_input", "주소가 너무 깁니다.") };
    }
  } else if (is_create) {
    output.address = null;
  }
  if ("capacity" in data) {
    if (data.capacity === null || data.capacity === "") {
      output.capacity = null;
    } else if (Number.isInteger(data.capacity) && data.capacity >= 1 && data.capacity <= 100000) {
      output.capacity = data.capacity;
    } else {
      return { error_response: json_response(400, "invalid_input", "수용 인원은 1 이상의 정수이거나 null이어야 합니다.") };
    }
  } else if (is_create) {
    output.capacity = null;
  }
  return { data: output };
}

async function handle_post_venue(request, env, actor) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const input = validate_venue_input(body.data, true);
  if (input.error_response) return input.error_response;
  const now_iso = new Date().toISOString();
  const venue_id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO venues (id, name, address, capacity, created_by_staff_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(venue_id, input.data.name, input.data.address, input.data.capacity, actor.id, now_iso, now_iso),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "venue.create",
      target_type: "venue",
      target_id: venue_id,
      details: { fields: Object.keys(input.data) },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  return json_ok({ venue: { id: venue_id, ...input.data, created_at: now_iso, updated_at: now_iso } }, 201);
}

async function handle_patch_venue(request, env, actor, venue_id) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const body = await read_json_body(request);
  if (body.error_response) return body.error_response;
  const input = validate_venue_input(body.data, false);
  if (input.error_response) return input.error_response;
  if (Object.keys(input.data).length === 0) {
    return json_response(400, "invalid_input", "수정할 항목이 없습니다.");
  }
  const now_iso = new Date().toISOString();
  const set_clauses = Object.keys(input.data).map((field) => field + " = ?");
  set_clauses.push("updated_at = ?");
  const results = await env.DB.batch([
    env.DB.prepare(
      `UPDATE venues SET ${set_clauses.join(", ")} WHERE id = ? AND deleted_at IS NULL`,
    ).bind(...Object.values(input.data), now_iso, venue_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "venue.update",
      target_type: "venue",
      target_id: venue_id,
      details: { fields: Object.keys(input.data) },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  if (!results[0].meta || results[0].meta.changes === 0) {
    return json_response(404, "not_found", "장소를 찾을 수 없습니다.");
  }
  const row = await env.DB.prepare(
    "SELECT id, name, address, capacity, created_at, updated_at FROM venues WHERE id = ?",
  )
    .bind(venue_id)
    .first();
  return json_ok({ venue: row });
}

async function handle_delete_venue(request, env, actor, venue_id) {
  if (!has_role(actor, ["owner"])) return forbidden();
  const now_iso = new Date().toISOString();
  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE venues SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
    ).bind(now_iso, now_iso, venue_id),
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "venue.delete",
      target_type: "venue",
      target_id: venue_id,
      details: {},
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  if (!results[0].meta || results[0].meta.changes === 0) {
    return json_response(404, "not_found", "장소를 찾을 수 없습니다.");
  }
  return json_ok({ venue_id, deleted_at: now_iso });
}

// ---------------------------------------------------------------------------
// Audit logs and CSV export
// ---------------------------------------------------------------------------

async function handle_get_audit_logs(env, actor, url) {
  if (!has_role(actor, ["owner"])) return forbidden();
  const limit = clamp_int(url.searchParams.get("limit"), 50, 1, 100);
  const offset = clamp_int(url.searchParams.get("offset"), 0, 0, 100000);
  const action = clean_string(url.searchParams.get("action"), 64);
  let sql =
    `SELECT id, actor_type, actor_id, actor_role, action, target_type,
            target_id, details_json, created_at
       FROM audit_logs WHERE 1 = 1`;
  const binds = [];
  if (action) {
    sql += " AND action = ?";
    binds.push(action);
  }
  sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
  binds.push(limit, offset);
  const result = await env.DB.prepare(sql).bind(...binds).all();
  // ip_hash is intentionally not exposed through the API.
  return json_ok({ audit_logs: result.results, limit, offset });
}

// CSV cell escaping: RFC 4180 quoting plus spreadsheet formula-injection
// defence. A cell whose first non-space character is one of = + - @
// (or a tab / carriage return) is prefixed with a single quote so
// Excel/Sheets treat it as text, never as a formula.
function csv_cell(value) {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\r\n]/.test(text)) {
    text = '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

function csv_response(filename, header, rows) {
  const lines = [header.map(csv_cell).join(",")];
  for (const row of rows) {
    lines.push(row.map(csv_cell).join(","));
  }
  // BOM so Excel opens Korean text as UTF-8; CRLF line endings.
  return new Response("\ufeff" + lines.join("\r\n") + "\r\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="' + filename + '"',
    },
  });
}

function csv_filename(prefix) {
  return prefix + "-" + new Date().toISOString().slice(0, 10) + ".csv";
}

async function handle_export_visitors_csv(request, env, actor, url) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const event_id = clean_string(url.searchParams.get("event_id"), 64);
  const status = clean_string(url.searchParams.get("status"), 16);
  // Masked by default; full phone/birth date is owner-only + audited,
  // exactly like the JSON list.
  const include_sensitive =
    url.searchParams.get("include_sensitive") === "1" && actor.role === "owner";
  let sql =
    `SELECT id, event_id, display_name, birth_date, phone, status,
            created_at, updated_at
       FROM visitors WHERE deleted_at IS NULL`;
  const binds = [];
  if (event_id) {
    sql += " AND event_id = ?";
    binds.push(event_id);
  }
  if (status && ["pending", "approved", "waitlisted", "rejected"].includes(status)) {
    sql += " AND status = ?";
    binds.push(status);
  }
  sql += " ORDER BY created_at ASC LIMIT ?";
  binds.push(csv_max_rows);
  const result = await env.DB.prepare(sql).bind(...binds).all();

  await audit_statement(env, {
    actor_type: "staff",
    actor_id: actor.id,
    actor_role: actor.role,
    action: include_sensitive ? "export.visitors_sensitive" : "export.visitors",
    target_type: "visitor",
    target_id: null,
    details: { event_id, status, result_count: result.results.length },
    ip_hash: await hash_ip(request, env),
    created_at: new Date().toISOString(),
  }).run();

  const header = include_sensitive
    ? ["visitor_id", "event_id", "display_name", "status", "birth_date", "phone", "created_at", "updated_at"]
    : ["visitor_id", "event_id", "display_name", "status", "birth_year", "phone_masked", "created_at", "updated_at"];
  const rows = result.results.map((row) => {
    const presented = present_visitor(row, include_sensitive);
    return include_sensitive
      ? [row.id, row.event_id, row.display_name, row.status, presented.birth_date, presented.phone, row.created_at, row.updated_at]
      : [row.id, row.event_id, row.display_name, row.status, presented.birth_year, presented.phone_masked, row.created_at, row.updated_at];
  });
  return csv_response(csv_filename("visitors"), header, rows);
}

async function handle_export_check_ins_csv(request, env, actor, url) {
  if (!has_role(actor, ["manager", "owner"])) return forbidden();
  const event_id = clean_string(url.searchParams.get("event_id"), 64);
  let sql =
    `SELECT c.id, c.event_id, c.visitor_id, v.display_name, v.status,
            s.display_name AS scanner_name, c.checked_in_at
       FROM check_ins c
       JOIN visitors v ON v.id = c.visitor_id
       LEFT JOIN staff_users s ON s.id = c.scanner_staff_id
      WHERE 1 = 1`;
  const binds = [];
  if (event_id) {
    sql += " AND c.event_id = ?";
    binds.push(event_id);
  }
  sql += " ORDER BY c.checked_in_at ASC LIMIT ?";
  binds.push(csv_max_rows);
  const result = await env.DB.prepare(sql).bind(...binds).all();

  await audit_statement(env, {
    actor_type: "staff",
    actor_id: actor.id,
    actor_role: actor.role,
    action: "export.check_ins",
    target_type: "check_in",
    target_id: null,
    details: { event_id, result_count: result.results.length },
    ip_hash: await hash_ip(request, env),
    created_at: new Date().toISOString(),
  }).run();

  return csv_response(
    csv_filename("check-ins"),
    ["check_in_id", "event_id", "visitor_id", "display_name", "status", "scanner_name", "checked_in_at"],
    result.results.map((row) => [
      row.id, row.event_id, row.visitor_id, row.display_name, row.status, row.scanner_name, row.checked_in_at,
    ]),
  );
}

async function handle_export_audit_logs_csv(request, env, actor) {
  if (!has_role(actor, ["owner"])) return forbidden();
  const result = await env.DB.prepare(
    `SELECT id, actor_type, actor_id, actor_role, action, target_type,
            target_id, details_json, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(csv_max_rows)
    .all();
  await audit_statement(env, {
    actor_type: "staff",
    actor_id: actor.id,
    actor_role: actor.role,
    action: "export.audit_logs",
    target_type: "audit_log",
    target_id: null,
    details: { result_count: result.results.length },
    ip_hash: await hash_ip(request, env),
    created_at: new Date().toISOString(),
  }).run();
  return csv_response(
    csv_filename("audit-logs"),
    ["id", "actor_type", "actor_id", "actor_role", "action", "target_type", "target_id", "details_json", "created_at"],
    result.results.map((row) => [
      row.id, row.actor_type, row.actor_id, row.actor_role, row.action,
      row.target_type, row.target_id, row.details_json, row.created_at,
    ]),
  );
}

// ---------------------------------------------------------------------------
// Cloudflare Access authentication (관리자 인증 · 권한)
// ---------------------------------------------------------------------------

async function authenticate_staff(request, env) {
  // Fail closed with 503 until Access is really configured: missing or
  // placeholder TEAM_DOMAIN / POLICY_AUD must never fall back to
  // "trust the header" or "allow everyone".
  if (!is_configured_value(env.TEAM_DOMAIN) || !is_configured_value(env.POLICY_AUD)) {
    return { error_response: not_configured() };
  }
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) {
    return { error_response: json_response(401, "unauthorized", "로그인이 필요합니다.") };
  }
  let payload;
  try {
    payload = await verify_access_jwt(token, env);
  } catch (error) {
    return { error_response: json_response(401, "unauthorized", "로그인이 필요합니다.") };
  }
  const email = clean_string(payload.email, 254);
  if (!email) {
    // Service tokens have no email; they are not accepted for staff routes.
    return { error_response: json_response(401, "unauthorized", "로그인이 필요합니다.") };
  }
  const actor = await env.DB.prepare(
    `SELECT id, display_name, role FROM staff_users
      WHERE email_lower = ? AND is_active = 1`,
  )
    .bind(email.toLowerCase())
    .first();
  if (!actor || !staff_roles.includes(actor.role)) {
    return { error_response: forbidden() };
  }
  return { actor };
}

async function verify_access_jwt(token, env) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("malformed_token");
  const header = JSON.parse(base64_url_decode_text(parts[0]));
  const payload = JSON.parse(base64_url_decode_text(parts[1]));
  if (header.alg !== "RS256" || !header.kid) throw new Error("unexpected_alg");
  const team_domain = String(env.TEAM_DOMAIN).replace(/\/$/, "");
  if (payload.iss !== team_domain) throw new Error("bad_issuer");
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(env.POLICY_AUD)) throw new Error("bad_audience");
  const now_seconds = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= now_seconds) {
    throw new Error("expired");
  }
  if (typeof payload.nbf === "number" && payload.nbf > now_seconds + 60) {
    throw new Error("not_yet_valid");
  }

  const jwk = await find_jwk(team_domain, header.kid);
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
  const signature = base64_url_decode_bytes(parts[2]);
  const is_valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed);
  if (!is_valid) throw new Error("bad_signature");
  return payload;
}

async function find_jwk(team_domain, kid) {
  const now_ms = Date.now();
  if (jwks_cache.expires_at_ms <= now_ms) {
    await refresh_jwks(team_domain, now_ms);
  }
  let jwk = jwks_cache.keys.find((key) => key.kid === kid);
  if (!jwk) {
    // Key rotation: refresh once before giving up.
    await refresh_jwks(team_domain, now_ms);
    jwk = jwks_cache.keys.find((key) => key.kid === kid);
  }
  if (!jwk) throw new Error("unknown_kid");
  return jwk;
}

async function refresh_jwks(team_domain, now_ms) {
  const response = await fetch(team_domain + "/cdn-cgi/access/certs");
  if (!response.ok) throw new Error("jwks_fetch_failed");
  const data = await response.json();
  jwks_cache = { expires_at_ms: now_ms + 3600 * 1000, keys: data.keys || [] };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function has_role(actor, allowed_roles) {
  return allowed_roles.includes(actor.role);
}

function forbidden() {
  return json_response(403, "forbidden", "권한이 없습니다.");
}

function rate_limited() {
  const response = json_response(429, "rate_limited", "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  response.headers.set("retry-after", "60");
  return response;
}

async function find_check_in(env, column, value) {
  // column is only ever a fixed literal from this file, never user input.
  return env.DB.prepare(
    `SELECT c.id, c.event_id, c.visitor_id, c.checked_in_at, v.display_name
       FROM check_ins c JOIN visitors v ON v.id = c.visitor_id
      WHERE c.${column} = ?`,
  )
    .bind(value)
    .first();
}

function check_in_result(row, already_checked_in) {
  return json_ok({
    check_in_id: row.id,
    event_id: row.event_id,
    visitor_id: row.visitor_id,
    display_name: row.display_name,
    checked_in_at: row.checked_in_at,
    already_checked_in,
  });
}

async function build_claim_code(env, visitor_id, event_id, staff_id, now) {
  const raw_code = random_token(16); // 128 bits of entropy, shown once.
  const code_hash = await sha256_hex(raw_code);
  const ttl_hours = clamp_int(env.CLAIM_CODE_TTL_HOURS, 24, 1, 72);
  const expires_at = new Date(now.getTime() + ttl_hours * 3600 * 1000).toISOString();
  const statement = env.DB.prepare(
    `INSERT INTO claim_codes
       (id, visitor_id, event_id, code_hash, expires_at, created_by_staff_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(crypto.randomUUID(), visitor_id, event_id, code_hash, expires_at, staff_id, now.toISOString());
  return { raw_code, expires_at, statement };
}

function validate_visitor_input(data, is_create) {
  const output = {};
  if (is_create || "display_name" in data) {
    const display_name = clean_string(data.display_name, 80);
    if (!display_name) {
      return { error_response: json_response(400, "invalid_input", "이름이 필요합니다.") };
    }
    output.display_name = display_name;
  }
  if ("birth_date" in data) {
    if (data.birth_date === null || data.birth_date === "") {
      output.birth_date = null;
    } else if (is_valid_birth_date(data.birth_date)) {
      output.birth_date = data.birth_date;
    } else {
      return { error_response: json_response(400, "invalid_input", "생년월일 형식이 올바르지 않습니다.") };
    }
  } else if (is_create) {
    output.birth_date = null;
  }
  if ("phone" in data) {
    if (data.phone === null || data.phone === "") {
      output.phone = null;
    } else {
      const phone = normalise_phone(data.phone);
      if (!phone) {
        return { error_response: json_response(400, "invalid_input", "전화번호 형식이 올바르지 않습니다.") };
      }
      output.phone = phone;
    }
  } else if (is_create) {
    output.phone = null;
  }
  if (is_create && data.consent_privacy !== true) {
    return {
      error_response: json_response(400, "consent_required", "개인정보 수집·이용 동의가 필요합니다."),
    };
  }
  return { data: output };
}

function present_visitor(row, include_sensitive) {
  const presented = {
    id: row.id,
    event_id: row.event_id || null,
    display_name: row.display_name,
    status: row.status || "approved",
    // List views get the birth year and a masked phone only.
    birth_year: row.birth_date ? Number(row.birth_date.slice(0, 4)) : null,
    phone_masked: mask_phone(row.phone),
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at || null,
  };
  if (include_sensitive) {
    presented.birth_date = row.birth_date || null;
    presented.phone = row.phone || null;
  }
  return presented;
}

function mask_phone(phone) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "***";
  return "***-****-" + digits.slice(-4);
}

function normalise_phone(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^\+?[0-9][0-9\s-]{6,19}$/.test(trimmed)) return null;
  const normalised = trimmed.replace(/[\s-]/g, "");
  const digits = normalised.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return null;
  return normalised;
}

function is_valid_birth_date(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
  const year = Number(value.slice(0, 4));
  return year >= 1900 && date.getTime() <= Date.now();
}

// Fixed-window rate limiting backed by D1 (bucket_key is a hash, never a
// raw IP). For stronger edge protection also add a Cloudflare Rate
// Limiting rule on POST /api/pass-claims and /api/registrations
// (see DEPLOY.md); this in-code limiter is the always-on baseline.
async function check_rate_limit(env, options) {
  const now = new Date();
  const now_iso = now.toISOString();
  const window_start = new Date(
    Math.floor(now.getTime() / (options.window_seconds * 1000)) * options.window_seconds * 1000,
  ).toISOString();
  const expires_at = new Date(now.getTime() + options.window_seconds * 1000).toISOString();
  const bucket_key = await sha256_hex(options.scope + ":" + options.subject + ":" + window_start);
  const row = await env.DB.prepare(
    `INSERT INTO rate_limit_buckets (bucket_key, window_start, request_count, expires_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT (bucket_key) DO UPDATE SET request_count = request_count + 1
     RETURNING request_count`,
  )
    .bind(bucket_key, window_start, expires_at)
    .first();
  return row && row.request_count <= options.limit;
}

function audit_statement(env, entry) {
  return env.DB.prepare(
    `INSERT INTO audit_logs
       (id, actor_type, actor_id, actor_role, action, target_type, target_id,
        details_json, ip_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    crypto.randomUUID(),
    entry.actor_type,
    entry.actor_id,
    entry.actor_role,
    entry.action,
    entry.target_type,
    entry.target_id,
    JSON.stringify(entry.details || {}),
    entry.ip_hash || null,
    entry.created_at,
  );
}

async function hash_ip(request, env) {
  const ip = request.headers.get("cf-connecting-ip");
  if (!ip || !env.IP_HASH_PEPPER) return null;
  return hmac_hex(env.IP_HASH_PEPPER, "ip:" + ip);
}

async function read_json_body(request) {
  const content_type = request.headers.get("content-type") || "";
  if (!content_type.toLowerCase().includes("application/json")) {
    return { error_response: json_response(415, "unsupported_media_type", "JSON 요청만 지원합니다.") };
  }
  const declared_length = Number(request.headers.get("content-length") || 0);
  if (declared_length > max_body_bytes) {
    return { error_response: json_response(413, "payload_too_large", "요청 본문이 너무 큽니다.") };
  }
  const text = await request.text();
  if (text.length > max_body_bytes) {
    return { error_response: json_response(413, "payload_too_large", "요청 본문이 너무 큽니다.") };
  }
  try {
    const data = JSON.parse(text || "{}");
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("not_an_object");
    }
    return { data };
  } catch (error) {
    return { error_response: json_response(400, "invalid_json", "JSON 형식이 올바르지 않습니다.") };
  }
}

function check_cors(request, env) {
  // Restricted CORS: exactly one configured origin, never "*".
  // Same-origin deployment needs no CORS; set ALLOWED_ORIGIN only for a
  // separate trusted frontend origin. A "*" value is a misconfiguration
  // and fails closed with 503.
  const origin = request.headers.get("origin");
  const allowed_origin = env.ALLOWED_ORIGIN || null;
  if (allowed_origin === "*") {
    return { allowed_origin: null, error_response: not_configured() };
  }
  if (!origin) return { allowed_origin: null };
  if (!allowed_origin || origin !== allowed_origin) {
    return {
      allowed_origin: null,
      error_response: json_response(403, "origin_not_allowed", "허용되지 않은 출처입니다."),
    };
  }
  return { allowed_origin };
}

function with_security_headers(response, allowed_origin, is_preflight) {
  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "no-referrer");
  headers.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  headers.set("cross-origin-resource-policy", "same-site");
  headers.set("vary", "Origin");
  if (allowed_origin) {
    headers.set("access-control-allow-origin", allowed_origin);
    headers.set("access-control-allow-credentials", "true");
    if (is_preflight) {
      headers.set("access-control-allow-methods", "GET, POST, PATCH, DELETE, OPTIONS");
      headers.set("access-control-allow-headers", "content-type");
      headers.set("access-control-max-age", "600");
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function json_ok(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function json_response(status, code, message, extra) {
  const payload = { error: { code, message } };
  if (extra) Object.assign(payload, extra);
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function clean_string(value, max_length) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max_length) return null;
  return trimmed;
}

function clamp_int(value, fallback, min, max) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function random_token(byte_length) {
  const bytes = new Uint8Array(byte_length);
  crypto.getRandomValues(bytes);
  return base64_url_encode_bytes(bytes);
}

async function sha256_hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return bytes_to_hex(new Uint8Array(digest));
}

async function hmac_hex(secret, text) {
  if (!secret) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return bytes_to_hex(new Uint8Array(signature));
}

function bytes_to_hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function base64_url_encode_bytes(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64_url_decode_bytes(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function base64_url_decode_text(text) {
  return new TextDecoder().decode(base64_url_decode_bytes(text));
}
