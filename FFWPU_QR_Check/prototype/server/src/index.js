// FFWPU QR attendance prototype: Cloudflare Worker (plain JavaScript, no dependencies).
//
// Auth design (see README.md for the full rationale):
//   - Staff (owner / manager / scanner): Cloudflare Access in front of the
//     staff hostname/paths. This Worker still verifies the Access JWT
//     (signature, issuer, audience, expiry) and then looks the email up in
//     staff_users to decide the role. Access alone grants nothing.
//   - Visitors: no account. A manager issues a one-time claim code; the
//     visitor exchanges it (POST /api/pass-claims) for a short-lived opaque
//     QR token. Only SHA-256 hashes of codes/tokens are stored in D1.
//
// No secrets live in this file. Configuration comes from env vars and
// Wrangler secrets (see wrangler.toml.example).

const max_body_bytes = 16384;
const staff_roles = ["owner", "manager", "scanner"];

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
  const path = url.pathname;
  const method = request.method;
  const visitor_id_match = path.match(/^\/api\/visitors\/([A-Za-z0-9-]{8,64})$/);
  const claim_code_match = path.match(
    /^\/api\/visitors\/([A-Za-z0-9-]{8,64})\/claim-codes$/,
  );

  // Public endpoints (no Access application should cover these paths).
  if (method === "GET" && path === "/api/config") {
    return handle_get_config(env);
  }
  if (method === "POST" && path === "/api/pass-claims") {
    return handle_post_pass_claims(request, env);
  }

  const is_staff_route =
    (method === "GET" && path === "/api/me") ||
    (method === "POST" && path === "/api/check-ins") ||
    (method === "GET" && path === "/api/visitors") ||
    (method === "POST" && path === "/api/visitors") ||
    (visitor_id_match && (method === "PATCH" || method === "DELETE")) ||
    (claim_code_match && method === "POST") ||
    (method === "GET" && path === "/api/audit-logs");

  if (!is_staff_route) {
    return json_response(404, "not_found", "요청한 경로를 찾을 수 없습니다.");
  }

  // Optional but recommended: staff routes only answer on the hostname
  // that Cloudflare Access protects, never on the public hostname.
  if (env.STAFF_HOSTNAME && url.hostname !== env.STAFF_HOSTNAME) {
    return json_response(404, "not_found", "요청한 경로를 찾을 수 없습니다.");
  }

  const auth = await authenticate_staff(request, env);
  if (auth.error_response) {
    return auth.error_response;
  }
  const actor = auth.actor;

  if (method === "GET" && path === "/api/me") {
    return json_ok({
      staff_id: actor.id,
      display_name: actor.display_name,
      role: actor.role,
    });
  }
  if (method === "POST" && path === "/api/check-ins") {
    return handle_post_check_ins(request, env, actor);
  }
  if (method === "GET" && path === "/api/visitors") {
    return handle_get_visitors(request, env, actor, url);
  }
  if (method === "POST" && path === "/api/visitors") {
    return handle_post_visitors(request, env, actor);
  }
  if (visitor_id_match && method === "PATCH") {
    return handle_patch_visitor(request, env, actor, visitor_id_match[1]);
  }
  if (visitor_id_match && method === "DELETE") {
    return handle_delete_visitor(request, env, actor, visitor_id_match[1]);
  }
  if (claim_code_match && method === "POST") {
    return handle_post_claim_code(request, env, actor, claim_code_match[1]);
  }
  if (method === "GET" && path === "/api/audit-logs") {
    return handle_get_audit_logs(env, actor, url);
  }
  return json_response(404, "not_found", "요청한 경로를 찾을 수 없습니다.");
}

// ---------------------------------------------------------------------------
// Public endpoints
// ---------------------------------------------------------------------------

function handle_get_config(env) {
  // Deliberately minimal: no staff or visitor data, safe to cache briefly
  // at the edge if desired (this Worker still sends no-store).
  return json_ok({
    event_id: env.EVENT_ID || "prototype-event",
    event_name: env.EVENT_NAME || "QR 출석 프로토타입",
    event_date: env.EVENT_DATE || null,
    check_in_open: env.CHECK_IN_OPEN === "true",
    privacy_notice_version: env.PRIVACY_NOTICE_VERSION || "draft-1",
    server_time: new Date().toISOString(),
  });
}

async function handle_post_pass_claims(request, env) {
  // Fail closed: without the pepper we cannot rate-limit by IP safely
  // (a plain hash of an IPv4 address is trivially reversible).
  if (!env.IP_HASH_PEPPER) {
    return json_response(503, "not_configured", "서버 설정이 완료되지 않았습니다.");
  }
  const body = await read_json_body(request);
  if (body.error_response) {
    return body.error_response;
  }
  const claim_code = clean_string(body.data.claim_code, 64);
  if (!claim_code) {
    return json_response(400, "invalid_input", "수령 코드가 필요합니다.");
  }

  const ip_hash = await hash_ip(request, env);
  const within_limit = await check_rate_limit(env, {
    scope: "pass_claims_ip",
    subject: ip_hash,
    limit: 10,
    window_seconds: 600,
  });
  if (!within_limit) {
    return json_response(429, "rate_limited", "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }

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
    "SELECT id, display_name, deleted_at FROM visitors WHERE id = ?",
  )
    .bind(claimed.visitor_id)
    .first();
  if (!visitor || visitor.deleted_at) {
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
    {
      qr_token,
      event_id: claimed.event_id,
      display_name: visitor.display_name,
      expires_at,
    },
    201,
  );
}

// ---------------------------------------------------------------------------
// Staff endpoints
// ---------------------------------------------------------------------------

async function handle_post_check_ins(request, env, actor) {
  if (!has_role(actor, ["scanner", "manager", "owner"])) {
    return forbidden();
  }
  if (env.CHECK_IN_OPEN !== "true") {
    return json_response(409, "check_in_closed", "현재 출석 확인이 열려 있지 않습니다.");
  }
  const body = await read_json_body(request);
  if (body.error_response) {
    return body.error_response;
  }
  const qr_token = clean_string(body.data.qr_token, 128);
  const event_id = clean_string(body.data.event_id, 64) || env.EVENT_ID || "prototype-event";
  const idempotency_key = clean_string(body.data.idempotency_key, 64);
  if (!qr_token || !idempotency_key) {
    return json_response(400, "invalid_input", "qr_token과 idempotency_key가 필요합니다.");
  }

  const within_limit = await check_rate_limit(env, {
    scope: "check_ins_actor",
    subject: actor.id,
    limit: 300,
    window_seconds: 60,
  });
  if (!within_limit) {
    return json_response(429, "rate_limited", "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }

  // Retry of an already-recorded scan: return the original result.
  const existing_by_key = await find_check_in(env, "idempotency_key", idempotency_key);
  if (existing_by_key) {
    return check_in_result(existing_by_key, true);
  }

  const now_iso = new Date().toISOString();
  const token_hash = await sha256_hex(qr_token);
  const pass = await env.DB.prepare(
    `SELECT p.id AS pass_id, p.visitor_id, p.event_id, p.expires_at, p.revoked_at,
            v.display_name, v.deleted_at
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
    // UNIQUE (event_id, visitor_id): already checked in with another scan.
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
    throw error;
  }

  // Scanner sees the name and status only: no birth date, no phone.
  return json_ok(
    {
      check_in_id,
      event_id,
      visitor_id: pass.visitor_id,
      display_name: pass.display_name,
      checked_in_at: now_iso,
      already_checked_in: false,
    },
    201,
  );
}

async function handle_get_visitors(request, env, actor, url) {
  if (!has_role(actor, ["manager", "owner"])) {
    return forbidden();
  }
  const limit = clamp_int(url.searchParams.get("limit"), 50, 1, 100);
  const offset = clamp_int(url.searchParams.get("offset"), 0, 0, 100000);
  const query = clean_string(url.searchParams.get("q"), 80);
  // Full phone / birth date only for the owner, only on explicit request,
  // and every such view is written to the audit log.
  const include_sensitive =
    url.searchParams.get("include_sensitive") === "1" && actor.role === "owner";

  let sql =
    `SELECT id, display_name, birth_date, phone, consent_privacy_at,
            privacy_notice_version, created_at, updated_at
       FROM visitors WHERE deleted_at IS NULL`;
  const binds = [];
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
  if (!has_role(actor, ["manager", "owner"])) {
    return forbidden();
  }
  const body = await read_json_body(request);
  if (body.error_response) {
    return body.error_response;
  }
  const input = validate_visitor_input(body.data, true);
  if (input.error_response) {
    return input.error_response;
  }
  const within_limit = await check_rate_limit(env, {
    scope: "visitors_create_actor",
    subject: actor.id,
    limit: 60,
    window_seconds: 60,
  });
  if (!within_limit) {
    return json_response(429, "rate_limited", "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }

  const now = new Date();
  const now_iso = now.toISOString();
  const visitor_id = crypto.randomUUID();
  const event_id = env.EVENT_ID || "prototype-event";
  const claim = await build_claim_code(env, visitor_id, event_id, actor.id, now);

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO visitors
         (id, display_name, birth_date, phone, phone_hash, consent_privacy_at,
          privacy_notice_version, created_by_staff_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      visitor_id,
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
    claim.statement,
    audit_statement(env, {
      actor_type: "staff",
      actor_id: actor.id,
      actor_role: actor.role,
      action: "visitor.create",
      target_type: "visitor",
      target_id: visitor_id,
      details: { fields: Object.keys(input.data).filter((key) => input.data[key] !== null) },
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);

  // claim_code is shown once to the manager to hand to the visitor.
  return json_ok(
    {
      visitor: present_visitor(
        { id: visitor_id, ...input.data, created_at: now_iso, updated_at: now_iso },
        false,
      ),
      claim_code: claim.raw_code,
      claim_code_expires_at: claim.expires_at,
      event_id,
    },
    201,
  );
}

async function handle_patch_visitor(request, env, actor, visitor_id) {
  if (!has_role(actor, ["manager", "owner"])) {
    return forbidden();
  }
  const body = await read_json_body(request);
  if (body.error_response) {
    return body.error_response;
  }
  const input = validate_visitor_input(body.data, false);
  if (input.error_response) {
    return input.error_response;
  }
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

  const row = await env.DB.prepare(
    `SELECT id, display_name, birth_date, phone, created_at, updated_at
       FROM visitors WHERE id = ?`,
  )
    .bind(visitor_id)
    .first();
  return json_ok({ visitor: present_visitor(row, false) });
}

async function handle_delete_visitor(request, env, actor, visitor_id) {
  // Deletion is owner-only. It anonymises personal fields and revokes
  // passes/codes; attendance rows remain for counts. Consent withdrawal
  // by a visitor should be handled through this same path.
  if (!has_role(actor, ["owner"])) {
    return forbidden();
  }
  const now_iso = new Date().toISOString();
  const results = await env.DB.batch([
    env.DB.prepare(
      `UPDATE visitors
          SET display_name = '삭제됨', birth_date = NULL, phone = NULL,
              phone_hash = NULL, deleted_at = ?, updated_at = ?
        WHERE id = ? AND deleted_at IS NULL`,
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
      details: {},
      ip_hash: await hash_ip(request, env),
      created_at: now_iso,
    }),
  ]);
  if (!results[0].meta || results[0].meta.changes === 0) {
    return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  }
  return json_ok({ visitor_id, deleted_at: now_iso });
}

async function handle_post_claim_code(request, env, actor, visitor_id) {
  if (!has_role(actor, ["manager", "owner"])) {
    return forbidden();
  }
  const visitor = await env.DB.prepare(
    "SELECT id, deleted_at FROM visitors WHERE id = ?",
  )
    .bind(visitor_id)
    .first();
  if (!visitor || visitor.deleted_at) {
    return json_response(404, "not_found", "방문자를 찾을 수 없습니다.");
  }
  const now = new Date();
  const now_iso = now.toISOString();
  const event_id = env.EVENT_ID || "prototype-event";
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

async function handle_get_audit_logs(env, actor, url) {
  if (!has_role(actor, ["owner"])) {
    return forbidden();
  }
  const limit = clamp_int(url.searchParams.get("limit"), 50, 1, 100);
  const offset = clamp_int(url.searchParams.get("offset"), 0, 0, 100000);
  const result = await env.DB.prepare(
    `SELECT id, actor_type, actor_id, actor_role, action, target_type,
            target_id, details_json, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(limit, offset)
    .all();
  // ip_hash is intentionally not exposed through the API.
  return json_ok({ audit_logs: result.results, limit, offset });
}

// ---------------------------------------------------------------------------
// Cloudflare Access authentication
// ---------------------------------------------------------------------------

async function authenticate_staff(request, env) {
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD) {
    return {
      error_response: json_response(503, "not_configured", "서버 설정이 완료되지 않았습니다."),
    };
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
  if (parts.length !== 3) {
    throw new Error("malformed_token");
  }
  const header = JSON.parse(base64_url_decode_text(parts[0]));
  const payload = JSON.parse(base64_url_decode_text(parts[1]));
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("unexpected_alg");
  }
  const team_domain = String(env.TEAM_DOMAIN).replace(/\/$/, "");
  if (payload.iss !== team_domain) {
    throw new Error("bad_issuer");
  }
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(env.POLICY_AUD)) {
    throw new Error("bad_audience");
  }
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
  if (!is_valid) {
    throw new Error("bad_signature");
  }
  return payload;
}

async function find_jwk(team_domain, kid) {
  const now_ms = Date.now();
  if (jwks_cache.expires_at_ms <= now_ms) {
    const response = await fetch(team_domain + "/cdn-cgi/access/certs");
    if (!response.ok) {
      throw new Error("jwks_fetch_failed");
    }
    const data = await response.json();
    jwks_cache = { expires_at_ms: now_ms + 3600 * 1000, keys: data.keys || [] };
  }
  let jwk = jwks_cache.keys.find((key) => key.kid === kid);
  if (!jwk) {
    // Key rotation: refresh once before giving up.
    jwks_cache = { expires_at_ms: 0, keys: [] };
    const response = await fetch(team_domain + "/cdn-cgi/access/certs");
    if (!response.ok) {
      throw new Error("jwks_fetch_failed");
    }
    const data = await response.json();
    jwks_cache = { expires_at_ms: now_ms + 3600 * 1000, keys: data.keys || [] };
    jwk = jwks_cache.keys.find((key) => key.kid === kid);
  }
  if (!jwk) {
    throw new Error("unknown_kid");
  }
  return jwk;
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
  ).bind(
    crypto.randomUUID(),
    visitor_id,
    event_id,
    code_hash,
    expires_at,
    staff_id,
    now.toISOString(),
  );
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
      return {
        error_response: json_response(400, "invalid_input", "생년월일 형식이 올바르지 않습니다."),
      };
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
        return {
          error_response: json_response(400, "invalid_input", "전화번호 형식이 올바르지 않습니다."),
        };
      }
      output.phone = phone;
    }
  } else if (is_create) {
    output.phone = null;
  }
  if (is_create && data.consent_privacy !== true) {
    return {
      error_response: json_response(
        400,
        "consent_required",
        "개인정보 수집·이용 동의가 필요합니다.",
      ),
    };
  }
  return { data: output };
}

function present_visitor(row, include_sensitive) {
  const presented = {
    id: row.id,
    display_name: row.display_name,
    // List views get the birth year and a masked phone only.
    birth_year: row.birth_date ? Number(row.birth_date.slice(0, 4)) : null,
    phone_masked: mask_phone(row.phone),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  if (include_sensitive) {
    presented.birth_date = row.birth_date || null;
    presented.phone = row.phone || null;
  }
  return presented;
}

function mask_phone(phone) {
  if (!phone) {
    return null;
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) {
    return "***";
  }
  return "***-****-" + digits.slice(-4);
}

function normalise_phone(value) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!/^\+?[0-9][0-9\s-]{6,19}$/.test(trimmed)) {
    return null;
  }
  const normalised = trimmed.replace(/[\s-]/g, "");
  const digits = normalised.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) {
    return null;
  }
  return normalised;
}

function is_valid_birth_date(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(value + "T00:00:00Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return false;
  }
  const year = Number(value.slice(0, 4));
  return year >= 1900 && date.getTime() <= Date.now();
}

async function check_rate_limit(env, options) {
  const now = new Date();
  const now_iso = now.toISOString();
  const window_start = new Date(
    Math.floor(now.getTime() / (options.window_seconds * 1000)) *
      options.window_seconds *
      1000,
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
  if (!ip || !env.IP_HASH_PEPPER) {
    return null;
  }
  return hmac_hex(env.IP_HASH_PEPPER, "ip:" + ip);
}

async function read_json_body(request) {
  const content_type = request.headers.get("content-type") || "";
  if (!content_type.toLowerCase().includes("application/json")) {
    return {
      error_response: json_response(415, "unsupported_media_type", "JSON 요청만 지원합니다."),
    };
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
  // Same-origin deployment (Pages + Worker on one domain) needs no CORS;
  // set ALLOWED_ORIGIN only for a separate trusted frontend origin.
  const origin = request.headers.get("origin");
  const allowed_origin = env.ALLOWED_ORIGIN || null;
  if (!origin) {
    return { allowed_origin: null };
  }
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

function json_response(status, code, message) {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function clean_string(value, max_length) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max_length) {
    return null;
  }
  return trimmed;
}

function clamp_int(value, fallback, min, max) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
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
  if (!secret) {
    return null;
  }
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
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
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
