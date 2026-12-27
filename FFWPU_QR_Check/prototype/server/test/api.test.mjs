// Local API tests: mock D1 on top of node:sqlite + a real RS256
// Cloudflare Access JWT signed with a throwaway keypair, JWKS served
// by a stubbed fetch. No network, no Wrangler, no Cloudflare account.
// Run: npm test   (Node >= 22)
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";

// --- mock D1 -------------------------------------------------------------
function make_mock_d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const prepare = (sql) => {
    let binds = [];
    const stmt = {
      bind(...values) {
        binds = values;
        return stmt;
      },
      async first() {
        return db.prepare(sql).get(...binds) ?? null;
      },
      async all() {
        return { results: db.prepare(sql).all(...binds) };
      },
      async run() {
        const info = db.prepare(sql).run(...binds);
        return { meta: { changes: Number(info.changes) } };
      },
      _exec() {
        if (/RETURNING/i.test(sql)) {
          const rows = db.prepare(sql).all(...binds);
          return { results: rows, meta: { changes: rows.length } };
        }
        const info = db.prepare(sql).run(...binds);
        return { results: [], meta: { changes: Number(info.changes) } };
      },
    };
    return stmt;
  };
  return {
    _db: db,
    prepare,
    async batch(statements) {
      db.exec("BEGIN");
      try {
        const results = statements.map((statement) => statement._exec());
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

// --- Access JWT ----------------------------------------------------------
const team_domain = "https://test-team.cloudflareaccess.com";
const policy_aud = "test-aud-tag";
let private_key;
let public_jwk;

function base64_url(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

async function sign_jwt(email) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64_url(JSON.stringify({ alg: "RS256", kid: "test-key-1", typ: "JWT" }));
  const payload = base64_url(
    JSON.stringify({ iss: team_domain, aud: [policy_aud], email, exp: now + 3600, nbf: now - 10 }),
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    private_key,
    new TextEncoder().encode(header + "." + payload),
  );
  return header + "." + payload + "." + base64_url(new Uint8Array(signature));
}

let env;
let tokens = {};

function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body;
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  if (options.token) headers["cf-access-jwt-assertion"] = options.token;
  if (options.ip) headers["cf-connecting-ip"] = options.ip;
  const host = options.host || "staff.ffwpu.test";
  return worker.fetch(
    new Request("https://" + host + path, { method: options.method || "GET", headers, body }),
    options.env || env,
  );
}

before(async () => {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  private_key = pair.privateKey;
  public_jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "test-key-1", alg: "RS256" };
  globalThis.fetch = async (url) => {
    if (String(url) === team_domain + "/cdn-cgi/access/certs") {
      return Response.json({ keys: [public_jwk] });
    }
    throw new Error("unexpected fetch in test: " + url);
  };

  env = {
    DB: make_mock_d1(),
    TEAM_DOMAIN: team_domain,
    POLICY_AUD: policy_aud,
    STAFF_HOSTNAME: "staff.ffwpu.test",
    ALLOWED_ORIGIN: "https://app.ffwpu.test",
    IP_HASH_PEPPER: "test-pepper-not-a-real-secret",
    EVENT_ID: "prototype-event",
    CHECK_IN_OPEN: "false",
    REGISTRATION_OPEN: "false",
    PRIVACY_NOTICE_VERSION: "test-1",
  };
  const now = new Date().toISOString();
  const insert_staff = env.DB._db.prepare(
    "INSERT INTO staff_users (id, email_lower, display_name, role, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
  );
  insert_staff.run("owner-0001", "owner@test.local", "소유자", "owner", now, now);
  insert_staff.run("manager-01", "manager@test.local", "관리자", "manager", now, now);
  insert_staff.run("scanner-01", "scanner@test.local", "스캐너", "scanner", now, now);
  tokens.owner = await sign_jwt("owner@test.local");
  tokens.manager = await sign_jwt("manager@test.local");
  tokens.scanner = await sign_jwt("scanner@test.local");
  tokens.unknown = await sign_jwt("unknown@test.local");
});

test("health and config are public and minimal", async () => {
  const health = await request("/api/health", { host: "api.ffwpu.test" });
  assert.equal(health.status, 200);
  const config = await (await request("/api/config", { host: "api.ffwpu.test" })).json();
  assert.equal(config.check_in_open, false);
  assert.equal(config.display_name, undefined);
});

test("staff routes fail closed: 503 unconfigured, 404 wrong host, 401 no token, 403 unknown staff", async () => {
  const unconfigured = await request("/api/me", {
    token: tokens.owner,
    env: { ...env, TEAM_DOMAIN: "https://REPLACE_WITH_TEAM_NAME.cloudflareaccess.com" },
  });
  assert.equal(unconfigured.status, 503);
  const wrong_host = await request("/api/me", { token: tokens.owner, host: "api.ffwpu.test" });
  assert.equal(wrong_host.status, 404);
  assert.equal((await request("/api/me")).status, 401);
  assert.equal((await request("/api/me", { token: tokens.unknown })).status, 403);
  const me = await (await request("/api/me", { token: tokens.scanner })).json();
  assert.equal(me.role, "scanner");
});

test("CORS allows exactly one origin", async () => {
  const denied = await request("/api/config", {
    host: "api.ffwpu.test",
    headers: { origin: "https://evil.test" },
  });
  assert.equal(denied.status, 403);
  const allowed = await request("/api/config", {
    host: "api.ffwpu.test",
    headers: { origin: "https://app.ffwpu.test" },
  });
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://app.ffwpu.test");
});

test("venue, event (capacity 1), registration, approval and waitlist", async () => {
  const venue = await (
    await request("/api/venues", {
      method: "POST",
      token: tokens.manager,
      body: { name: "테스트 장소", address: "서울", capacity: 10 },
    })
  ).json();
  assert.ok(venue.venue.id);

  const event_response = await request("/api/events", {
    method: "POST",
    token: tokens.manager,
    body: {
      id: "test-event",
      venue_id: venue.venue.id,
      name: "테스트 행사",
      capacity: 1,
      check_in_open: true,
      registration_open: true,
    },
  });
  assert.equal(event_response.status, 201);

  // Scanner may not create events or list visitors.
  assert.equal(
    (await request("/api/events", { method: "POST", token: tokens.scanner, body: { name: "x" } })).status,
    403,
  );
  assert.equal((await request("/api/visitors", { token: tokens.scanner })).status, 403);

  const register = (name, ip) =>
    request("/api/registrations", {
      method: "POST",
      host: "api.ffwpu.test",
      ip,
      body: { event_id: "test-event", display_name: name, phone: "010-1234-5678", consent_privacy: true },
    });
  const first = await (await register("첫째", "203.0.113.1")).json();
  const second = await (await register("둘째", "203.0.113.2")).json();
  assert.equal(first.status, "pending");

  const approve_first = await (
    await request(`/api/visitors/${first.visitor_id}/approve`, { method: "POST", token: tokens.manager, body: {} })
  ).json();
  assert.equal(approve_first.visitor.status, "approved");
  assert.equal(approve_first.visitor.phone_masked, "***-****-5678");
  assert.equal(approve_first.visitor.phone, undefined);

  const approve_second = await (
    await request(`/api/visitors/${second.visitor_id}/approve`, { method: "POST", token: tokens.manager, body: {} })
  ).json();
  assert.equal(approve_second.visitor.status, "waitlisted");
  assert.equal(approve_second.waitlist_position, 1);

  // Waitlisted visitors cannot receive a claim code.
  assert.equal(
    (
      await request(`/api/visitors/${second.visitor_id}/claim-codes`, {
        method: "POST",
        token: tokens.manager,
        body: {},
      })
    ).status,
    409,
  );
  env._first_visitor = first.visitor_id;
  env._second_visitor = second.visitor_id;
});

test("pass claim stores only the token hash; check-in, duplicate and waitlist verdicts", async () => {
  const claim = await (
    await request(`/api/visitors/${env._first_visitor}/claim-codes`, {
      method: "POST",
      token: tokens.manager,
      body: {},
    })
  ).json();
  assert.ok(claim.claim_code);

  const pass = await (
    await request("/api/pass-claims", {
      method: "POST",
      host: "api.ffwpu.test",
      ip: "203.0.113.9",
      body: { claim_code: claim.claim_code },
    })
  ).json();
  assert.ok(pass.qr_token.startsWith("ffwpu_qr_"));

  // Only the SHA-256 hash is in the database, never the raw token/code.
  const stored = env.DB._db.prepare("SELECT token_hash FROM passes").get();
  assert.notEqual(stored.token_hash, pass.qr_token);
  assert.match(stored.token_hash, /^[0-9a-f]{64}$/);
  const stored_code = env.DB._db.prepare("SELECT code_hash, used_at FROM claim_codes").get();
  assert.notEqual(stored_code.code_hash, claim.claim_code);
  assert.ok(stored_code.used_at);

  // Claim code is one-time.
  assert.equal(
    (
      await request("/api/pass-claims", {
        method: "POST",
        host: "api.ffwpu.test",
        ip: "203.0.113.10",
        body: { claim_code: claim.claim_code },
      })
    ).status,
    400,
  );

  const check_in = (key) =>
    request("/api/check-ins", {
      method: "POST",
      token: tokens.scanner,
      body: { qr_token: pass.qr_token, event_id: "test-event", idempotency_key: key },
    });
  const first_scan = await check_in("scan-key-0001");
  assert.equal(first_scan.status, 201);
  const first_body = await first_scan.json();
  assert.equal(first_body.already_checked_in, false);
  assert.equal(first_body.phone, undefined);

  // 중복: same key (retry) and a different key both report already.
  const retry = await (await check_in("scan-key-0001")).json();
  assert.equal(retry.already_checked_in, true);
  const duplicate = await (await check_in("scan-key-0002")).json();
  assert.equal(duplicate.already_checked_in, true);
  assert.equal(duplicate.check_in_id, first_body.check_in_id);

  // 대기 판정: simulate a pass holder who fell back to the waitlist.
  env.DB._db
    .prepare("UPDATE visitors SET status = 'waitlisted' WHERE id = ?")
    .run(env._second_visitor);
  // Give the waitlisted visitor a pass directly (hash only) to reach the gate.
  const waitlist_token = "ffwpu_qr_waitlist-test-token";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(waitlist_token));
  const token_hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  env.DB._db
    .prepare(
      "INSERT INTO passes (id, visitor_id, event_id, token_hash, issued_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      "pass-waitlist-1",
      env._second_visitor,
      "test-event",
      token_hash,
      new Date().toISOString(),
      new Date(Date.now() + 3600_000).toISOString(),
    );
  const waitlisted_scan = await request("/api/check-ins", {
    method: "POST",
    token: tokens.scanner,
    body: { qr_token: waitlist_token, event_id: "test-event", idempotency_key: "scan-key-0003" },
  });
  assert.equal(waitlisted_scan.status, 409);
  const waitlisted_body = await waitlisted_scan.json();
  assert.equal(waitlisted_body.error.code, "waitlisted");
  assert.equal(waitlisted_body.waitlist_position, 1);
});

test("delete promotes waitlist, restore returns to pending, anonymise is final", async () => {
  const deleted = await (
    await request(`/api/visitors/${env._first_visitor}`, { method: "DELETE", token: tokens.owner })
  ).json();
  assert.equal(deleted.promoted_from_waitlist, 1);
  const second = env.DB._db.prepare("SELECT status FROM visitors WHERE id = ?").get(env._second_visitor);
  assert.equal(second.status, "approved");

  // Manager cannot delete or restore; owner can restore.
  assert.equal(
    (await request(`/api/visitors/${env._first_visitor}/restore`, { method: "POST", token: tokens.manager, body: {} })).status,
    403,
  );
  const restored = await (
    await request(`/api/visitors/${env._first_visitor}/restore`, { method: "POST", token: tokens.owner, body: {} })
  ).json();
  assert.equal(restored.visitor.status, "pending");
  assert.equal(restored.visitor.display_name, "첫째");

  const anonymised = await request(`/api/visitors/${env._first_visitor}/anonymise`, {
    method: "POST",
    token: tokens.owner,
    body: {},
  });
  assert.equal(anonymised.status, 200);
  const row = env.DB._db.prepare("SELECT display_name, phone FROM visitors WHERE id = ?").get(env._first_visitor);
  assert.equal(row.display_name, "삭제됨");
  assert.equal(row.phone, null);
  assert.equal(
    (await request(`/api/visitors/${env._first_visitor}/restore`, { method: "POST", token: tokens.owner, body: {} })).status,
    409,
  );
});

test("CSV export masks phone and neutralises formula injection", async () => {
  const created = await request("/api/visitors", {
    method: "POST",
    token: tokens.manager,
    body: {
      event_id: "test-event",
      display_name: "=2+5",
      phone: "010-9999-0000",
      consent_privacy: true,
    },
  });
  // Event capacity is 1 and already full, so this visitor waitlists
  // and no claim code is issued.
  const created_body = await created.json();
  assert.equal(created_body.visitor.status, "waitlisted");
  assert.equal(created_body.claim_code, null);

  const csv_response = await request("/api/exports/visitors.csv?event_id=test-event", {
    token: tokens.manager,
  });
  assert.equal(csv_response.status, 200);
  assert.match(csv_response.headers.get("content-type"), /text\/csv/);
  const csv_bytes = new Uint8Array(await csv_response.arrayBuffer());
  assert.deepEqual([...csv_bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], "UTF-8 BOM for Excel");
  const csv = new TextDecoder().decode(csv_bytes);
  assert.ok(csv.includes("'=2+5"), "formula cell must be quote-prefixed");
  assert.ok(!csv.includes("01099990000"), "raw phone must not appear");
  assert.ok(csv.includes("***-****-0000"));

  // Scanner cannot export; check-ins CSV works for manager.
  assert.equal((await request("/api/exports/visitors.csv", { token: tokens.scanner })).status, 403);
  const check_ins_csv = await (await request("/api/exports/check-ins.csv", { token: tokens.manager })).text();
  assert.ok(check_ins_csv.includes("checked_in_at"));
});

test("staff administration and audit logs are owner-only", async () => {
  assert.equal((await request("/api/staff", { token: tokens.manager })).status, 403);
  const created = await request("/api/staff", {
    method: "POST",
    token: tokens.owner,
    body: { email: "NewScanner@Test.Local", display_name: "새 스캐너", role: "scanner" },
  });
  assert.equal(created.status, 201);
  const duplicate = await request("/api/staff", {
    method: "POST",
    token: tokens.owner,
    body: { email: "newscanner@test.local", display_name: "중복", role: "scanner" },
  });
  assert.equal(duplicate.status, 409);

  assert.equal((await request("/api/audit-logs", { token: tokens.manager })).status, 403);
  const logs = await (await request("/api/audit-logs?action=check_in.create", { token: tokens.owner })).json();
  assert.ok(logs.audit_logs.length >= 1);
  assert.equal(logs.audit_logs[0].ip_hash, undefined);
});

test("pass-claim rate limit returns 429", async () => {
  let last_status = 0;
  for (let i = 0; i < 11; i += 1) {
    const response = await request("/api/pass-claims", {
      method: "POST",
      host: "api.ffwpu.test",
      ip: "203.0.113.200",
      body: { claim_code: "wrong-code-" + i },
    });
    last_status = response.status;
  }
  assert.equal(last_status, 429);
});
