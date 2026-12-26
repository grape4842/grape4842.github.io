import {
  authenticate_scanner,
  perform_check_in,
  require_org,
  serialize_visitor,
  visitor_name,
  write_audit,
} from "../db";
import {
  clean_birth_date,
  clean_locale,
  clean_phone,
  clean_text,
  create_qr_token,
  mask_name,
  read_json_body,
} from "../security";
import { notify_member } from "../notices";
import { avatar_images } from "../profile_icons";
import { ApiError, type Env, type VisitorRow } from "../types";

export async function handle_scanner(request: Request, env: Env, path: string): Promise<Response | null> {
  if (request.method === "GET" && path === "/api/scanner/roster") {
    const ctx = await authenticate_scanner(request, env);
    const org = await require_org(env.DB);
    if (ctx.org_id !== org.id) throw new ApiError(403, "FORBIDDEN", "기관 정보가 일치하지 않습니다.");
    const rows = await env.DB.prepare(
      "SELECT * FROM visitors WHERE org_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC",
    )
      .bind(org.id)
      .all<VisitorRow>();
    // 스캐너 화면용 최소 명단: 연락처·생년월일은 포함하지 않음
    return Response.json({
      visitors: rows.results.map((v) => serialize_visitor(v, false)),
    });
  }

  if (request.method === "POST" && path === "/api/scanner/check-in") {
    const ctx = await authenticate_scanner(request, env);
    const org = await require_org(env.DB);
    if (ctx.org_id !== org.id) throw new ApiError(403, "FORBIDDEN", "기관 정보가 일치하지 않습니다.");
    const body = await read_json_body(request);
    const qr_token = clean_text(body.qr_token, 128);
    if (!qr_token) throw new ApiError(400, "MISSING_QR_TOKEN", "QR 토큰이 필요합니다.");

    const raw_target = body.target && typeof body.target === "object" ? (body.target as Record<string, unknown>) : null;
    const target =
      raw_target?.kind === "schedule" && typeof raw_target.schedule_id === "string"
        ? { kind: "schedule" as const, schedule_id: clean_text(raw_target.schedule_id, 80) }
        : raw_target?.kind === "event" && typeof raw_target.event_id === "string"
          ? { kind: "event" as const, event_id: clean_text(raw_target.event_id, 80) }
          : null;

    const actor_id = ctx.kind === "admin" ? ctx.admin_id : ctx.scanner_id;
    const result = await perform_check_in(env, org, {
      qr_token,
      target,
      method: "scanner",
      actor_id,
      checked_in_at: typeof body.checked_in_at === "string" ? body.checked_in_at : undefined,
    });
    return Response.json({ ...result, avatar_images: await avatar_images(env.DB, org.id, [result.visitor?.avatar_icon]) });
  }

  if (request.method === "POST" && path === "/api/scanner/register") {
    const ctx = await authenticate_scanner(request, env);
    const org = await require_org(env.DB);
    if (ctx.org_id !== org.id) throw new ApiError(403, "FORBIDDEN", "기관 정보가 일치하지 않습니다.");
    const body = await read_json_body(request);
    const profile_raw = body.profile_data && typeof body.profile_data === "object" ? (body.profile_data as Record<string, unknown>) : {};
    const profile_data: Record<string, string> = {};
    for (const [k, v] of Object.entries(profile_raw)) {
      const ck = clean_text(k, 40);
      const cv = clean_text(v, 120);
      if (ck && cv) profile_data[ck] = cv;
    }
    if (!profile_data.f_name) throw new ApiError(400, "NAME_REQUIRED", "이름을 입력해 주세요.");

    const contact_phone = clean_phone(body.contact_phone);
    const contact_phone_alt = clean_phone(body.contact_phone_alt);
    const contact_note = clean_text(body.contact_note, 60) || null;
    const birth_date = clean_birth_date(body.birth_date);
    const preferred_locale = clean_locale(body.preferred_locale);
    const consents_raw = Array.isArray(body.consents) ? body.consents : [];
    const consents = consents_raw.filter(
      (c): c is "personal_info" | "sensitive_info" | "guardian" =>
        c === "personal_info" || c === "sensitive_info" || c === "guardian",
    );

    const now = new Date().toISOString();
    const visitor_id = crypto.randomUUID();
    const qr_token = create_qr_token();
    const actor_id = ctx.kind === "admin" ? ctx.admin_id : null;
    const actor_name = ctx.kind === "admin" ? ctx.display_name : ctx.name;

    const stmts: D1PreparedStatement[] = [
      env.DB.prepare(
        `INSERT INTO visitors (id, org_id, qr_token, qr_token_issued_at, profile_data_json, preferred_locale, contact_phone, contact_phone_alt, contact_note, birth_date, approval_status, approved_by, approved_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?)`,
      ).bind(
        visitor_id,
        org.id,
        qr_token,
        now,
        JSON.stringify(profile_data),
        preferred_locale,
        contact_phone,
        contact_phone_alt,
        contact_note,
        birth_date,
        ctx.kind === "admin" ? `admin:${ctx.admin_id}` : `scanner:${ctx.scanner_id}`,
        now,
        now,
        now,
      ),
    ];
    for (const c_type of consents) {
      stmts.push(
        env.DB.prepare(
          "INSERT INTO consents (id, visitor_id, consent_type, policy_version, agreed_at, collected_by) VALUES (?, ?, ?, ?, ?, ?)",
        ).bind(crypto.randomUUID(), visitor_id, c_type, org.privacy_policy_version, now, actor_id),
      );
    }
    await env.DB.batch(stmts);
    await write_audit(env.DB, org.id, actor_id, actor_name, "visitor.create", mask_name(profile_data.f_name), visitor_id, "현장 등록");

    const created = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(visitor_id).first<VisitorRow>();
    return Response.json({ visitor: created ? serialize_visitor(created, false) : null }, { status: 201 });
  }

  if (request.method === "POST" && path === "/api/scanner/approve") {
    const ctx = await authenticate_scanner(request, env);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const visitor_id = clean_text(body.visitor_id, 80);
    const target = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ? AND deleted_at IS NULL")
      .bind(visitor_id, org.id)
      .first<VisitorRow>();
    if (!target || target.approval_status !== "pending") {
      throw new ApiError(400, "NOT_PENDING", "승인 대기 중인 방문자가 아닙니다.");
    }
    const now = new Date().toISOString();
    const actor_id = ctx.kind === "admin" ? ctx.admin_id : null;
    const actor_name = ctx.kind === "admin" ? ctx.display_name : ctx.name;
    const approved_by = ctx.kind === "admin" ? `admin:${ctx.admin_id}` : `scanner:${ctx.scanner_id}`;

    await env.DB.prepare(
      "UPDATE visitors SET approval_status = 'approved', approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ?",
    )
      .bind(approved_by, now, now, visitor_id)
      .run();
    await write_audit(env.DB, org.id, actor_id, actor_name, "visitor.approve", mask_name(visitor_name(target)), visitor_id, "현장 승인");
    await notify_member(request, env, org.id, visitor_id, "approved");
    return Response.json({ ok: true });
  }

  return null;
}
