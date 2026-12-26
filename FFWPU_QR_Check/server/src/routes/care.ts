// 관리자 돌봄·운영 기능: 엑셀 가져오기, 동의 기록, 정착 단계, 삭제 요청, 심방, 출석 취소 승인, 보호자 확인.
// handle_admin(admin.ts)이 마지막에 부릅니다.
import { require_admin, require_org, visitor_name, write_audit } from "../db";
import { clean_birth_date, clean_phone, clean_text, create_qr_token, mask_name, read_json_body } from "../security";
import { ApiError, type Env, type VisitorRow } from "../types";

export const CARE_STAGES = ["첫 만남", "첫 방문", "양육 과정", "수료", "정착"];
const CONSENT_TYPES = ["personal_info", "sensitive_info", "guardian"];
const MAX_IMPORT_ROWS = 500;

interface import_row {
  id: string;
  qr_token: string;
  name: string;
  birth_date: string | null;
  phone: string | null;
}
type import_result = { line: number; name: string; result: "new" | "exists" | "check" | "error"; reason: string };

function required_date(value: unknown): string {
  const date = clean_birth_date(value);
  if (!date) throw new ApiError(400, "DATE_REQUIRED", "날짜를 골라 주세요.");
  return date;
}

async function active_visitor(env: Env, org_id: string, id: unknown): Promise<VisitorRow> {
  const row = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ? AND deleted_at IS NULL")
    .bind(clean_text(id, 80), org_id)
    .first<VisitorRow>();
  if (!row) throw new ApiError(404, "VISITOR_NOT_FOUND", "식구를 찾을 수 없습니다. 화면을 새로 고쳐 주세요.");
  return row;
}

/** 관리자 첫 자료(bootstrap)에 함께 보내는 돌봄 기록 */
export async function load_care_records(db: D1Database, org_id: string) {
  const [visits, cancels] = await Promise.all([
    db.prepare(
      `SELECT r.id, r.visitor_id, r.visit_date, r.memo, r.status, r.created_by_name, r.created_at, r.done_at
       FROM visit_requests r JOIN visitors v ON v.id = r.visitor_id
       WHERE r.org_id = ? AND v.deleted_at IS NULL ORDER BY r.status DESC, r.created_at DESC LIMIT 200`,
    ).bind(org_id).all(),
    db.prepare(
      `SELECT r.id, r.visitor_id, r.cancel_date, r.reason, r.status, r.requested_by_name, r.decided_by_name, r.decided_at, r.created_at
       FROM attendance_cancel_requests r JOIN visitors v ON v.id = r.visitor_id
       WHERE r.org_id = ? AND v.deleted_at IS NULL ORDER BY (r.status = 'pending') DESC, r.created_at DESC LIMIT 200`,
    ).bind(org_id).all(),
  ]);
  return { visit_requests: visits.results, cancel_requests: cancels.results };
}

export async function handle_care(request: Request, env: Env, path: string): Promise<Response | null> {
  /* 엑셀(CSV) 가져오기: preview 이면 결과만 알려 주고 저장하지 않습니다.
     동의를 받지 않은 분들이라 「승인 대기」로만 넣습니다. */
  if (request.method === "POST" && path === "/api/admin/import") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request, 300_000);
    const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : [];
    if (!rows.length) throw new ApiError(400, "NO_ROWS", "가져올 식구가 없습니다.");
    if (rows.length > MAX_IMPORT_ROWS) throw new ApiError(400, "TOO_MANY_ROWS", `한 번에 ${MAX_IMPORT_ROWS}명까지 가져올 수 있습니다. 파일을 나눠 주세요.`);

    const current = await env.DB.prepare("SELECT profile_data_json, birth_date, contact_phone FROM visitors WHERE org_id = ? AND deleted_at IS NULL")
      .bind(org.id)
      .all<Pick<VisitorRow, "profile_data_json" | "birth_date" | "contact_phone">>();
    const people = new Map<string, Array<{ birth_date: string | null; phone: string | null }>>();
    const name_key = (name: string) => name.replace(/\s/g, "").toLowerCase();
    const remember = (name: string, birth_date: string | null, phone: string | null) => {
      const list = people.get(name_key(name)) ?? [];
      list.push({ birth_date, phone });
      people.set(name_key(name), list);
    };
    for (const row of current.results) {
      remember((JSON.parse(row.profile_data_json) as Record<string, string>).f_name ?? "", row.birth_date, row.contact_phone);
    }

    const to_insert: import_row[] = [];
    const results = rows.map((raw, index): import_result => {
      const line = Number(raw?.line) || index + 2;
      const name = clean_text(raw?.name, 40);
      if (!name) return { line, name: "", result: "error", reason: "이름이 비어 있습니다" };
      let birth_date: string | null;
      let phone: string | null;
      try { birth_date = clean_birth_date(raw.birth_date); } catch { return { line, name, result: "error", reason: "생년월일을 읽지 못했습니다" }; }
      try { phone = clean_phone(raw.phone); } catch { return { line, name, result: "error", reason: "전화번호를 읽지 못했습니다" }; }
      for (const same of people.get(name_key(name)) ?? []) {
        if (birth_date && same.birth_date) {
          if (birth_date === same.birth_date) return { line, name, result: "exists", reason: "이름과 생년월일이 같은 분이 있습니다" };
        } else if (phone && same.phone) {
          if (phone === same.phone) return { line, name, result: "exists", reason: "이름과 전화번호가 같은 분이 있습니다" };
        } else {
          return { line, name, result: "check", reason: "이름이 같은 분이 있어 같은 분인지 확인이 필요합니다" };
        }
      }
      remember(name, birth_date, phone);
      to_insert.push({ id: crypto.randomUUID(), qr_token: create_qr_token(), name, birth_date, phone });
      return { line, name, result: "new", reason: "" };
    });

    if (body.preview !== true && to_insert.length) {
      const now = new Date().toISOString();
      // 한 문장으로 넣어 모두 들어가거나 하나도 들어가지 않게 합니다.
      await env.DB.prepare(
        `INSERT INTO visitors (id, org_id, qr_token, qr_token_issued_at, profile_data_json, contact_phone, birth_date, approval_status, created_at, updated_at)
         SELECT json_extract(value, '$.id'), ?1, json_extract(value, '$.qr_token'), ?2, json_object('f_name', json_extract(value, '$.name')),
                json_extract(value, '$.phone'), json_extract(value, '$.birth_date'), 'pending', ?2, ?2
         FROM json_each(?3)`,
      ).bind(org.id, now, JSON.stringify(to_insert)).run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.import", `${to_insert.length}명`, null, "엑셀 가져오기 · 승인 대기");
    }
    return Response.json({ added: body.preview === true ? 0 : to_insert.length, new_count: to_insert.length, results });
  }

  const visitor_match = /^\/api\/admin\/visitors\/([a-zA-Z0-9_-]+)\/(consent|stage|deletion-request|unapprove)$/.exec(path);
  if (visitor_match && (request.method === "POST" || request.method === "DELETE")) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const visitor = await active_visitor(env, org.id, visitor_match[1]);
    const label = mask_name(visitor_name(visitor));
    const now = new Date().toISOString();
    const audit = (action: string, detail = "") => write_audit(env.DB, org.id, admin.admin_id, admin.display_name, action, label, visitor.id, detail);

    if (visitor_match[2] === "deletion-request") {
      const is_add = request.method === "POST";
      await env.DB.prepare("UPDATE visitors SET deletion_requested_at = ?, updated_at = ? WHERE id = ?").bind(is_add ? now : null, now, visitor.id).run();
      await audit(is_add ? "visitor.deletion_request" : "visitor.deletion_cancel", is_add ? "담당자 접수" : "");
      return Response.json({ ok: true });
    }
    if (request.method !== "POST") return null;

    if (visitor_match[2] === "unapprove") {
      await env.DB.prepare("UPDATE visitors SET approval_status = 'pending', approved_by = NULL, approved_at = NULL, updated_at = ? WHERE id = ?").bind(now, visitor.id).run();
      await audit("visitor.unapprove");
      return Response.json({ ok: true });
    }

    const body = await read_json_body(request);
    if (visitor_match[2] === "stage") {
      const stage = clean_text(body.stage, 20);
      if (stage && !CARE_STAGES.includes(stage)) throw new ApiError(400, "INVALID_STAGE", "정착 단계를 다시 골라 주세요.");
      await env.DB.prepare("UPDATE visitors SET care_stage = ?, updated_at = ? WHERE id = ?").bind(stage || null, now, visitor.id).run();
      await audit("visitor.stage", stage || "정하지 않음");
      return Response.json({ ok: true });
    }

    const consent_type = clean_text(body.consent_type, 20);
    if (!CONSENT_TYPES.includes(consent_type)) throw new ApiError(400, "INVALID_CONSENT", "동의 종류를 골라 주세요.");
    if (body.withdraw === true) {
      const changed = await env.DB.prepare("UPDATE consents SET withdrawn_at = ? WHERE visitor_id = ? AND consent_type = ? AND withdrawn_at IS NULL")
        .bind(now, visitor.id, consent_type)
        .run();
      if (!changed.meta.changes) throw new ApiError(404, "CONSENT_NOT_FOUND", "철회할 동의 기록이 없습니다.");
      await audit("consent.withdraw", consent_type);
    } else {
      const added = await env.DB.prepare(
        `INSERT INTO consents (id, visitor_id, consent_type, policy_version, agreed_at, collected_by)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6
         WHERE NOT EXISTS (SELECT 1 FROM consents WHERE visitor_id = ?2 AND consent_type = ?3 AND withdrawn_at IS NULL)`,
      ).bind(crypto.randomUUID(), visitor.id, consent_type, org.privacy_policy_version, now, admin.admin_id).run();
      if (added.meta.changes) await audit("consent.record", consent_type);
    }
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/admin/visits") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const visitor = await active_visitor(env, org.id, body.visitor_id);
    await env.DB.prepare("INSERT INTO visit_requests (id, org_id, visitor_id, visit_date, memo, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), org.id, visitor.id, required_date(body.visit_date), clean_text(body.memo, 300), admin.display_name, new Date().toISOString())
      .run();
    // 메모에는 사정이 담길 수 있어 감사 로그에 옮기지 않습니다.
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visit.create", mask_name(visitor_name(visitor)), visitor.id);
    return Response.json({ ok: true }, { status: 201 });
  }
  const visit_match = /^\/api\/admin\/visits\/([a-zA-Z0-9-]+)\/done$/.exec(path);
  if (request.method === "POST" && visit_match) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const changed = await env.DB.prepare("UPDATE visit_requests SET status = 'done', done_at = ? WHERE id = ? AND org_id = ? AND status = 'pending'")
      .bind(new Date().toISOString(), visit_match[1]!, org.id)
      .run();
    if (!changed.meta.changes) throw new ApiError(404, "REQUEST_NOT_FOUND", "이미 완료한 심방입니다.");
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visit.done", "심방", visit_match[1]!);
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/admin/attendance-cancels") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const visitor = await active_visitor(env, org.id, body.visitor_id);
    const cancel_date = required_date(body.cancel_date);
    const reason = clean_text(body.reason, 200);
    if (!reason) throw new ApiError(400, "REASON_REQUIRED", "사유를 입력해 주세요.");
    const added = await env.DB.prepare(
      `INSERT INTO attendance_cancel_requests (id, org_id, visitor_id, cancel_date, reason, requested_by_name, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
       WHERE NOT EXISTS (SELECT 1 FROM attendance_cancel_requests WHERE visitor_id = ?3 AND cancel_date = ?4 AND status = 'pending')`,
    ).bind(crypto.randomUUID(), org.id, visitor.id, cancel_date, reason, admin.display_name, new Date().toISOString()).run();
    if (!added.meta.changes) throw new ApiError(409, "ALREADY_REQUESTED", "같은 날짜의 취소 신청이 이미 승인을 기다리고 있습니다.");
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "attendance.cancel_request", mask_name(visitor_name(visitor)), visitor.id, cancel_date);
    return Response.json({ ok: true }, { status: 201 });
  }
  const cancel_match = /^\/api\/admin\/attendance-cancels\/([a-zA-Z0-9-]+)\/(approve|reject)$/.exec(path);
  if (request.method === "POST" && cancel_match) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const row = await env.DB.prepare("SELECT id, visitor_id, cancel_date FROM attendance_cancel_requests WHERE id = ? AND org_id = ? AND status = 'pending'")
      .bind(cancel_match[1]!, org.id)
      .first<{ id: string; visitor_id: string; cancel_date: string }>();
    if (!row) throw new ApiError(404, "REQUEST_NOT_FOUND", "대기 중인 신청이 없습니다. 이미 처리됐을 수 있습니다.");
    const visitor = await active_visitor(env, org.id, row.visitor_id);
    const now = new Date().toISOString();
    let removed = 0;
    if (cancel_match[2] === "approve") {
      // 취소 날짜는 한국 시각 하루입니다.
      const day_start = new Date(`${row.cancel_date}T00:00:00+09:00`);
      const range = [visitor.id, day_start.toISOString(), new Date(day_start.getTime() + 86_400_000).toISOString()];
      const logs = await env.DB.prepare("SELECT id, event_id, checked_in_at, method FROM attendance_logs WHERE visitor_id = ? AND checked_in_at >= ? AND checked_in_at < ?")
        .bind(...range)
        .all();
      removed = logs.results.length;
      if (!removed) throw new ApiError(409, "NO_ATTENDANCE", "그날 출석 기록이 없어 취소할 것이 없습니다. 날짜를 확인하고 반려해 주세요.");
      // 횟수는 실제로 지울 기록 수만큼만 빼므로, 두 명이 동시에 눌러도 두 번 빠지지 않습니다.
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE visitors SET updated_at = ?4, attendance_count = MAX(0, attendance_count -
             (SELECT COUNT(*) FROM attendance_logs WHERE visitor_id = ?1 AND checked_in_at >= ?2 AND checked_in_at < ?3)) WHERE id = ?1`,
        ).bind(...range, now),
        env.DB.prepare("DELETE FROM attendance_logs WHERE visitor_id = ? AND checked_in_at >= ? AND checked_in_at < ?").bind(...range),
        env.DB.prepare("UPDATE visitors SET last_checked_in_at = (SELECT MAX(checked_in_at) FROM attendance_logs WHERE visitor_id = ?1) WHERE id = ?1").bind(visitor.id),
        env.DB.prepare(
          "UPDATE attendance_cancel_requests SET status = 'approved', removed_logs_json = ?, decided_by_name = ?, decided_at = ? WHERE id = ? AND status = 'pending'",
        ).bind(JSON.stringify(logs.results), admin.display_name, now, row.id),
      ]);
    } else {
      await env.DB.prepare("UPDATE attendance_cancel_requests SET status = 'rejected', decided_by_name = ?, decided_at = ? WHERE id = ? AND status = 'pending'")
        .bind(admin.display_name, now, row.id)
        .run();
    }
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, removed ? "attendance.cancel" : "attendance.cancel_reject",
      mask_name(visitor_name(visitor)), visitor.id, removed ? `${row.cancel_date} · ${removed}건` : row.cancel_date);
    return Response.json({ ok: true, removed });
  }

  /* 어린이 보호자 확인: 입구 봉사자(scanner)도 씁니다. 어린이는 이름과 태어난 해만 보냅니다. */
  if (path === "/api/admin/guardian-checks" && (request.method === "GET" || request.method === "POST")) {
    const admin = await require_admin(request, env, ["owner", "manager", "scanner"]);
    const org = await require_org(env.DB);
    if (request.method === "GET") {
      const since = `${new Date().getUTCFullYear() - 14}-01-01`;
      const [children, checks] = await Promise.all([
        env.DB.prepare("SELECT id, profile_data_json, birth_date FROM visitors WHERE org_id = ? AND deleted_at IS NULL AND birth_date >= ? ORDER BY birth_date")
          .bind(org.id, since)
          .all<Pick<VisitorRow, "id" | "profile_data_json" | "birth_date">>(),
        env.DB.prepare(
          `SELECT g.id, g.visitor_id, g.guardian_name, g.checked_by_name, g.created_at, v.profile_data_json
           FROM guardian_checks g JOIN visitors v ON v.id = g.visitor_id
           WHERE g.org_id = ? AND v.deleted_at IS NULL AND g.created_at >= ? ORDER BY g.created_at DESC LIMIT 100`,
        ).bind(org.id, new Date(Date.now() - 86_400_000).toISOString()).all<Record<string, string>>(),
      ]);
      const name_of = (json: string) => (JSON.parse(json) as Record<string, string>).f_name ?? "";
      return Response.json({
        children: children.results.map((c) => ({ id: c.id, name: name_of(c.profile_data_json), birth_year: String(c.birth_date).slice(0, 4) })),
        checks: checks.results.map(({ profile_data_json, ...check }) => ({ ...check, child_name: name_of(profile_data_json ?? "{}") })),
      });
    }
    const body = await read_json_body(request);
    const child = await active_visitor(env, org.id, body.visitor_id);
    const guardian_name = clean_text(body.guardian_name, 40);
    const phone_last4 = clean_text(body.phone_last4, 4);
    if (!guardian_name || !/^\d{4}$/.test(phone_last4)) throw new ApiError(400, "GUARDIAN_REQUIRED", "보호자 이름과 전화번호 뒤 4자리를 입력해 주세요.");
    await env.DB.prepare("INSERT INTO guardian_checks (id, org_id, visitor_id, guardian_name, phone_last4, checked_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), org.id, child.id, guardian_name, phone_last4, admin.display_name, new Date().toISOString())
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "guardian.check", mask_name(visitor_name(child)), child.id);
    return Response.json({ ok: true }, { status: 201 });
  }

  return null;
}
