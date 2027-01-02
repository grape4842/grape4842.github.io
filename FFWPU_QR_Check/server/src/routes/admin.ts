import { assert_recent_admin } from "./admin_auth";
import {
  change_request_values,
  require_admin,
  require_org,
  serialize_org,
  verify_audit_chain,
  serialize_visitor,
  visitor_name,
  write_audit,
} from "../db";
import {
  clean_birth_date,
  require_birth_date,
  clean_hex,
  clean_stamp_designs,
  clean_theme_palette,
  clean_image_data_url,
  clean_locale,
  read_guardian,
  clean_phone,
  clean_text,
  clean_multiline_text,
  create_qr_token,
  create_short_code,
  mask_name,
  read_json_body,
  sha256_hex,
} from "../security";
import { handle_backup } from "./backup";
import { handle_notice_setting, notify_member } from "../notices";
import { avatar_images, handle_profile_icons } from "../profile_icons";
import { handle_care, load_care_records, pending_request_count } from "./care";
import { handle_member_tools } from "./member_tools";
import { assert_position_fits_account } from "../position_rule";
import { ApiError, type ChangeRequestRow, type Env, type VisitorRow } from "../types";

/** 없는 장소로 저장하려 하면 알아볼 수 있는 오류를 냅니다. */
async function assert_place(db: D1Database, org_id: string, place_id: string | null): Promise<void> {
  if (!place_id) return;
  const row = await db.prepare("SELECT id FROM places WHERE id = ? AND org_id = ?").bind(place_id, org_id).first();
  if (!row) throw new ApiError(400, "PLACE_NOT_FOUND", "장소를 찾을 수 없습니다. 화면을 새로 고친 뒤 다시 골라 주세요.");
}

function clean_event(body: Record<string, unknown>) {
  const name = clean_text(body.name, 120);
  const starts = new Date(clean_text(body.starts_at, 40));
  const ends = body.ends_at ? new Date(clean_text(body.ends_at, 40)) : null;
  if (!name || Number.isNaN(starts.getTime()) || (ends && !(ends > starts))) {
    throw new ApiError(400, "INVALID_EVENT", "행사 이름과 시작·끝 시각을 확인해 주세요.");
  }
  return {
    name,
    starts_at: starts.toISOString(),
    ends_at: ends ? ends.toISOString() : null,
    place_id: body.place_id ? clean_text(body.place_id, 80) : null,
    stamp_id: body.stamp_id ? clean_text(body.stamp_id, 80) : null,
  };
}

export async function handle_admin(request: Request, env: Env, path: string): Promise<Response | null> {
  if (!path.startsWith("/api/admin/")) return null;

  if (request.method === "GET" && path === "/api/admin/bootstrap") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const [visitors, devices, events, logs, consents, audit_logs, schedules, places, scanner_devices, care] = await Promise.all([
      env.DB.prepare("SELECT * FROM visitors WHERE org_id = ? ORDER BY created_at DESC").bind(org.id).all<VisitorRow>(),
      env.DB.prepare("SELECT id, visitor_id, device_id, platform, device_model, device_name, os_version, app_version, last_seen_at, push_token, bound_at, revoked_at FROM visitor_devices WHERE org_id = ? ORDER BY bound_at DESC")
        .bind(org.id)
        .all(),
      env.DB.prepare("SELECT * FROM attendance_events WHERE org_id = ? ORDER BY starts_at DESC LIMIT 300").bind(org.id).all(),
      env.DB.prepare("SELECT * FROM attendance_logs WHERE org_id = ? ORDER BY checked_in_at DESC LIMIT 1000").bind(org.id).all(),
      env.DB.prepare(
        "SELECT c.* FROM consents c JOIN visitors v ON v.id = c.visitor_id WHERE v.org_id = ? ORDER BY c.agreed_at DESC",
      )
        .bind(org.id)
        .all(),
      env.DB.prepare("SELECT * FROM audit_logs WHERE org_id = ? ORDER BY id DESC LIMIT 500").bind(org.id).all(),
      env.DB.prepare("SELECT * FROM event_schedules WHERE org_id = ? ORDER BY weekday ASC, start_time ASC").bind(org.id).all(),
      env.DB.prepare("SELECT * FROM places WHERE org_id = ? ORDER BY created_at ASC").bind(org.id).all(),
      env.DB.prepare("SELECT id, org_id, name, paired_by, paired_at, last_seen_at, revoked_at FROM scanner_devices WHERE org_id = ? ORDER BY paired_at DESC")
        .bind(org.id)
        .all(),
      load_care_records(env.DB, org.id),
    ]);

    const admin_members = admin.role === "owner"
      ? (await env.DB.prepare("SELECT visitor_id FROM admin_users WHERE visitor_id IS NOT NULL AND disabled_at IS NULL").all<{ visitor_id: string }>()).results
      : [];

    return Response.json({
      organization: serialize_org(org),
      admin_visitor_ids: admin_members.map((row) => row.visitor_id),
      current_admin: { id: admin.admin_id, display_name: admin.display_name, role: admin.role, email: admin.email },
      visitors: visitors.results.map((v) => serialize_visitor(v, true)),
      devices: devices.results,
      events: events.results,
      logs: logs.results.map((l: Record<string, unknown>) => ({
        id: l.id,
        org_id: l.org_id,
        visitor_id: l.visitor_id,
        event_id: l.event_id,
        scanned_by: l.scanned_by,
        checked_in_at: l.checked_in_at,
        method: l.method,
        stamp_id: l.stamp_id,
        snapshot_data: JSON.parse(String(l.snapshot_data_json ?? "{}")),
      })),
      consents: consents.results,
      audit_logs: audit_logs.results.map((a: Record<string, unknown>) => ({
        id: String(a.id),
        actor_name: a.actor_name,
        action: a.action,
        target_label: a.target_label,
        detail: a.detail,
        created_at: a.created_at,
      })),
      schedules: schedules.results,
      places: places.results.map((p: Record<string, unknown>) => ({
        id: p.id,
        org_id: p.org_id,
        name: p.name,
        place_token: p.place_token,
        rotating_qr: Boolean(p.rotating_qr),
        screen_key: p.screen_key ?? null, // 화면용 QR 주소에 씁니다(소유자·매니저만 이 자료를 받습니다)
        qr_title: p.qr_title ?? "",
        qr_notice: p.qr_notice ?? "",
        address: p.address ?? "",
        note: p.note ?? "",
        allow_any_time: Boolean(p.allow_any_time),
      })),
      scanner_devices: scanner_devices.results,
      avatar_images: await avatar_images(env.DB, org.id, visitors.results.map((v) => v.avatar_icon)),
      request_count: await pending_request_count(env.DB, org.id),
      ...care,
    });
  }

  /* 감사 로그 무결성 확인(소유자): 해시 체인을 다시 계산해 고쳐지거나 지워진 기록을 찾습니다. */
  if (request.method === "GET" && path === "/api/admin/audit/verify") {
    const admin = await require_admin(request, env, ["owner"]);
    const result = await verify_audit_chain(env.DB, admin.org_id);
    return Response.json({ ...result, verified_at: new Date().toISOString() });
  }

  if (request.method === "PATCH" && path === "/api/admin/organization") {
    const admin = await require_admin(request, env, ["owner"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request, 1_500_000);
    const now = new Date().toISOString();

    const name = body.name !== undefined ? clean_text(body.name, 120) || org.name : org.name;
    const logo_url = body.logo_url !== undefined ? clean_image_data_url(body.logo_url, 500_000) : org.logo_url;
    const theme_hex = body.theme_hex !== undefined ? clean_hex(body.theme_hex, org.theme_hex) : org.theme_hex;
    const accessible_bg_hex = body.accessible_bg_hex !== undefined ? clean_hex(body.accessible_bg_hex, org.accessible_bg_hex) : org.accessible_bg_hex;
    const accessible_fg_hex = body.accessible_fg_hex !== undefined ? clean_hex(body.accessible_fg_hex, org.accessible_fg_hex) : org.accessible_fg_hex;
    const app_icon_preset = body.app_icon_preset !== undefined ? clean_text(body.app_icon_preset, 40) : org.app_icon_preset;
    const welcome_template_json =
      body.welcome_template !== undefined ? JSON.stringify(body.welcome_template) : org.welcome_template_json;
    const field_schemas_json = body.field_schemas !== undefined ? JSON.stringify(body.field_schemas) : org.field_schemas_json;
    const terminology_json = body.terminology !== undefined ? JSON.stringify(body.terminology) : org.terminology_json;
    // 계절 테마는 기능을 없앴으므로 화면이 보내도 받지 않습니다(예전 값은 열에 그대로 둡니다).
    const theme_palette_json =
      body.theme_palette !== undefined ? JSON.stringify(clean_theme_palette(body.theme_palette)) : (org.theme_palette_json ?? "[]");
    const stamp_designs_json = body.stamp_designs !== undefined ? JSON.stringify(clean_stamp_designs(body.stamp_designs)) : org.stamp_designs_json;
    const max_passes_per_device =
      body.max_passes_per_device !== undefined
        ? Math.max(1, Math.min(10, Math.floor(Number(body.max_passes_per_device) || 4)))
        : org.max_passes_per_device;
    const duplicate_scan_minutes =
      body.duplicate_scan_minutes !== undefined
        ? Math.max(0, Math.min(1440, Math.floor(Number(body.duplicate_scan_minutes) || 30)))
        : org.duplicate_scan_minutes;
    const phone_masking = ["full", "partial", "none"].includes(String(body.phone_masking)) ? String(body.phone_masking) : org.phone_masking;

    await env.DB.prepare(
      `UPDATE organizations
       SET name = ?, logo_url = ?, theme_hex = ?, accessible_bg_hex = ?, accessible_fg_hex = ?, app_icon_preset = ?,
           welcome_template_json = ?, field_schemas_json = ?, terminology_json = ?, theme_palette_json = ?, stamp_designs_json = ?,
           max_passes_per_device = ?, duplicate_scan_minutes = ?, phone_masking = ?, updated_at = ?
       WHERE id = ?`,
    )
      .bind(
        name,
        logo_url,
        theme_hex,
        accessible_bg_hex,
        accessible_fg_hex,
        app_icon_preset,
        welcome_template_json,
        field_schemas_json,
        terminology_json,
        theme_palette_json,
        stamp_designs_json,
        max_passes_per_device,
        duplicate_scan_minutes,
        phone_masking,
        now,
        org.id,
      )
      .run();

    // 목록에서 지운 도장을 쓰던 행사와 일정은 도장 미지정으로 되돌립니다.
    if (stamp_designs_json !== org.stamp_designs_json) {
      const kept = JSON.stringify((JSON.parse(stamp_designs_json) as Array<{ id: string }>).map((item) => item.id));
      await env.DB.batch(["event_schedules", "attendance_events"].map((table) =>
        env.DB.prepare(`UPDATE ${table} SET stamp_id = NULL WHERE org_id = ? AND stamp_id IS NOT NULL AND stamp_id NOT IN (SELECT value FROM json_each(?))`).bind(org.id, kept)));
    }

    // 감사 로그는 화면이 보낸 값이 아니라 서버가 바꾸기 전·후를 비교해 항상 남깁니다(기록 위조·누락 방지).
    const before_after: Array<[string, unknown, unknown]> = [
      ["이름", org.name, name],
      ["로고", org.logo_url, logo_url],
      ["테마 색", org.theme_hex, theme_hex],
      ["대비 배경색", org.accessible_bg_hex, accessible_bg_hex],
      ["대비 글자색", org.accessible_fg_hex, accessible_fg_hex],
      ["앱 아이콘", org.app_icon_preset, app_icon_preset],
      ["환영 문구", org.welcome_template_json, welcome_template_json],
      ["등록 항목", org.field_schemas_json, field_schemas_json],
      ["용어", org.terminology_json, terminology_json],
      ["테마 색 목록", org.theme_palette_json ?? "[]", theme_palette_json],
      ["도장 디자인", org.stamp_designs_json, stamp_designs_json],
      ["기기당 패스 수", org.max_passes_per_device, max_passes_per_device],
      ["중복 스캔 간격", org.duplicate_scan_minutes, duplicate_scan_minutes],
      ["전화번호 표시", org.phone_masking, phone_masking],
    ];
    const changed = before_after.filter(([, before, after]) => String(before ?? "") !== String(after ?? "")).map(([label]) => label);
    if (changed.length) {
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "org.update", name, org.id, changed.join(", "));
    }
    const updated = await require_org(env.DB);
    return Response.json({ organization: serialize_org(updated) });
  }

  if (request.method === "POST" && path === "/api/admin/visitors") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const profile_raw = body.profile_data && typeof body.profile_data === "object" ? (body.profile_data as Record<string, unknown>) : {};
    const profile_data: Record<string, string> = {};
    for (const [k, v] of Object.entries(profile_raw)) {
      const ck = clean_text(k, 40);
      const cv = clean_text(v, 120);
      if (ck && cv) profile_data[ck] = cv;
    }
    if (!profile_data.f_name) throw new ApiError(400, "NAME_REQUIRED", "이름을 입력해 주세요.");
    const birth_date = require_birth_date(body.birth_date);
    const { contact_phone_alt, contact_note } = read_guardian(body, birth_date);

    const now = new Date().toISOString();
    const visitor_id = crypto.randomUUID();
    const qr_token = create_qr_token();
    const consents_raw = Array.isArray(body.consents) ? body.consents : [];
    const consents = consents_raw.filter(
      (c): c is "personal_info" | "sensitive_info" | "guardian" =>
        c === "personal_info" || c === "sensitive_info" || c === "guardian",
    );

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
        clean_locale(body.preferred_locale),
        clean_phone(body.contact_phone),
        contact_phone_alt,
        contact_note,
        birth_date,
        `admin:${admin.admin_id}`,
        now,
        now,
        now,
      ),
    ];
    for (const c_type of consents) {
      stmts.push(
        env.DB.prepare("INSERT INTO consents (id, visitor_id, consent_type, policy_version, agreed_at, collected_by) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(crypto.randomUUID(), visitor_id, c_type, org.privacy_policy_version, now, admin.admin_id),
      );
    }
    await env.DB.batch(stmts);
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.create", mask_name(profile_data.f_name), visitor_id, "관리자 등록");
    const created = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(visitor_id).first<VisitorRow>();
    return Response.json({ visitor: created ? serialize_visitor(created, true) : null }, { status: 201 });
  }

  // 식구님 본인 정보 수정 요청: 목록·승인·거절 (승인해야 실제 정보에 반영)
  if (request.method === "GET" && path === "/api/admin/change-requests") {
    await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const rows = await env.DB.prepare(
      `SELECT r.*, v.profile_data_json, v.birth_date, v.contact_phone
       FROM visitor_change_requests r JOIN visitors v ON v.id = r.visitor_id
       WHERE r.org_id = ? AND r.status = 'pending' AND v.deleted_at IS NULL
       ORDER BY r.created_at ASC LIMIT 200`,
    )
      .bind(org.id)
      .all<ChangeRequestRow & Pick<VisitorRow, "profile_data_json" | "birth_date" | "contact_phone">>();
    // 처리한 요청: 바꾸기 전 값을 다시 볼 수 있게 최근 50건
    const decided = await env.DB.prepare(
      `SELECT r.*, v.profile_data_json
       FROM visitor_change_requests r JOIN visitors v ON v.id = r.visitor_id
       WHERE r.org_id = ? AND r.status IN ('approved', 'rejected') AND v.deleted_at IS NULL
       ORDER BY r.decided_at DESC LIMIT 50`,
    )
      .bind(org.id)
      .all<ChangeRequestRow & { profile_data_json: string }>();
    const links = await env.DB.prepare(
      `SELECT r.id, r.typed_name, r.confirm_code, r.match_kind, r.created_at, v.birth_date, v.profile_data_json
       FROM link_requests r LEFT JOIN visitors v ON v.id = r.visitor_id AND v.deleted_at IS NULL
       WHERE r.org_id = ? AND r.status = 'pending' AND r.expires_at > ? ORDER BY r.created_at ASC LIMIT 100`,
    )
      .bind(org.id, new Date().toISOString())
      .all<{ id: string; typed_name: string; confirm_code: string; match_kind: string; created_at: string; birth_date: string | null; profile_data_json: string | null }>();
    return Response.json({
      link_requests: links.results.map((row) => {
        const profile = JSON.parse(row.profile_data_json ?? "{}") as Record<string, string>;
        return {
          id: row.id,
          name: profile.f_name ?? profile.name ?? row.typed_name,
          group: profile.f_group ?? "",
          birth_date: row.birth_date,
          confirm_code: row.confirm_code,
          match_kind: row.match_kind === "one" && !row.profile_data_json ? "none" : row.match_kind,
          created_at: row.created_at,
        };
      }),
      requests: rows.results.map((row) => {
        const current = change_request_values(row);
        const changes = JSON.parse(row.changes_json) as Record<string, string>;
        return {
          id: row.id,
          visitor_id: row.visitor_id,
          name: current.f_name ?? current.name ?? "",
          changes,
          before: Object.fromEntries(Object.keys(changes).map((key) => [key, current[key] ?? ""])),
          created_at: row.created_at,
        };
      }),
      history: decided.results.map((row) => ({
        id: row.id,
        name: (JSON.parse(row.profile_data_json) as Record<string, string>).f_name ?? "",
        changes: JSON.parse(row.changes_json) as Record<string, string>,
        before: row.before_json ? (JSON.parse(row.before_json) as Record<string, string>) : null,
        status: row.status,
        decided_by_name: row.decided_by_name,
        decided_at: row.decided_at,
      })),
    });
  }
  // 새 휴대폰 연결 요청: 담당자가 본인을 확인한 뒤 승인합니다. 연결은 요청한 휴대폰이 결과를 받아 갈 때 이루어집니다.
  const link_match = /^\/api\/admin\/link-requests\/([a-zA-Z0-9-]+)\/(approve|reject)$/.exec(path);
  if (request.method === "POST" && link_match) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const row = await env.DB.prepare("SELECT id, typed_name, visitor_id FROM link_requests WHERE id = ? AND org_id = ? AND status = 'pending' AND expires_at > ?")
      .bind(link_match[1]!, org.id, new Date().toISOString())
      .first<{ id: string; typed_name: string; visitor_id: string | null }>();
    if (!row) throw new ApiError(404, "REQUEST_NOT_FOUND", "대기 중인 연결 요청이 없습니다. 이미 처리됐거나 하루가 지났습니다.");
    const approve = link_match[2] === "approve";
    if (approve && !row.visitor_id) throw new ApiError(400, "NO_MATCH", "맞는 식구를 한 분으로 정할 수 없어 승인할 수 없습니다. 식구 명단에서 옮기기 코드를 만들어 주세요.");
    const changed = await env.DB.prepare("UPDATE link_requests SET status = ? WHERE id = ? AND status = 'pending'")
      .bind(approve ? "approved" : "rejected", row.id)
      .run();
    if (!changed.meta.changes) throw new ApiError(404, "REQUEST_NOT_FOUND", "이미 처리된 요청입니다.");
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, approve ? "pass.link_approve" : "pass.link_reject", mask_name(row.typed_name), row.visitor_id ?? undefined, "새 휴대폰 연결 요청");
    return Response.json({ ok: true });
  }

  // 승인 대기 알림을 이 기기에서 받을지
  if (path === "/api/admin/notice") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    return handle_notice_setting(request, env, org.id, "admin", admin.admin_id);
  }

  const change_match = /^\/api\/admin\/change-requests\/([a-zA-Z0-9-]+)\/(approve|reject)$/.exec(path);
  if (request.method === "POST" && change_match) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const row = await env.DB.prepare("SELECT * FROM visitor_change_requests WHERE id = ? AND org_id = ? AND status = 'pending'")
      .bind(change_match[1]!, org.id)
      .first<ChangeRequestRow>();
    if (!row) throw new ApiError(404, "REQUEST_NOT_FOUND", "대기 중인 수정 요청이 없습니다. 이미 처리됐을 수 있습니다.");
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL")
      .bind(row.visitor_id)
      .first<VisitorRow>();
    if (!visitor) throw new ApiError(404, "VISITOR_NOT_FOUND", "식구를 찾을 수 없습니다.");
    const now = new Date().toISOString();
    const changes = JSON.parse(row.changes_json) as Record<string, string>;
    const label = mask_name(visitor_name(visitor));
    if (change_match[2] === "approve") {
      const current = change_request_values(visitor);
      const before = Object.fromEntries(Object.keys(changes).map((key) => [key, current[key] ?? ""]));
      const { birth_date, contact_phone, ...profile_changes } = changes;
      const profile = JSON.parse(visitor.profile_data_json) as Record<string, string>;
      for (const [key, value] of Object.entries(profile_changes)) {
        if (value) profile[key] = value;
        else delete profile[key];
      }
      // 정보 변경과 '바꾸기 전 값' 기록은 함께 저장되거나 함께 취소됩니다.
      await env.DB.batch([
        env.DB.prepare("UPDATE visitors SET profile_data_json = ?, birth_date = ?, contact_phone = ?, updated_at = ? WHERE id = ?")
          .bind(JSON.stringify(profile), birth_date ?? visitor.birth_date, contact_phone ?? visitor.contact_phone, now, visitor.id),
        env.DB.prepare(
          "UPDATE visitor_change_requests SET status = 'approved', before_json = ?, decided_by = ?, decided_by_name = ?, decided_at = ? WHERE id = ? AND status = 'pending'",
        ).bind(JSON.stringify(before), admin.admin_id, admin.display_name, now, row.id),
      ]);
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.change_approve", label, visitor.id, Object.keys(changes).join(", "));
      await notify_member(request, env, org.id, visitor.id, "changed");
    } else {
      const body = await read_json_body(request);
      const reason = clean_text(body.reason, 120) || null;
      await env.DB.prepare(
        "UPDATE visitor_change_requests SET status = 'rejected', decided_by = ?, decided_by_name = ?, decided_at = ?, reject_reason = ? WHERE id = ? AND status = 'pending'",
      )
        .bind(admin.admin_id, admin.display_name, now, reason, row.id)
        .run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.change_reject", label, visitor.id, reason ?? "");
    }
    return Response.json({ ok: true });
  }

  // 방문자 정보 수정
  const visitor_match = /^\/api\/admin\/visitors\/([a-zA-Z0-9_-]+)(?:\/([a-z-]+))?$/.exec(path);
  if (visitor_match) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const visitor_id = visitor_match[1]!;
    const sub = visitor_match[2] ?? "";
    const target = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ?")
      .bind(visitor_id, org.id)
      .first<VisitorRow>();
    if (!target) throw new ApiError(404, "VISITOR_NOT_FOUND", "방문자를 찾을 수 없습니다.");

    if (request.method === "PATCH" && !sub) {
      const body = await read_json_body(request);
      const now = new Date().toISOString();
      const changed: string[] = [];
      let profile_data = JSON.parse(target.profile_data_json) as Record<string, string>;
      if (body.profile_data && typeof body.profile_data === "object") {
        const next_prof = { ...profile_data };
        for (const [k, v] of Object.entries(body.profile_data as Record<string, unknown>)) {
          const ck = clean_text(k, 40);
          const cv = clean_text(v, 120);
          if (!ck) continue;
          if ((next_prof[ck] ?? "") !== cv) changed.push(ck);
          if (cv) next_prof[ck] = cv;
          else delete next_prof[ck];
        }
        profile_data = next_prof;
        if (changed.includes("f_position")) await assert_position_fits_account(env.DB, profile_data.f_position, [visitor_id]);
      }
      const contact_phone = body.contact_phone !== undefined ? clean_phone(body.contact_phone) : target.contact_phone;
      if (contact_phone !== target.contact_phone) changed.push("contact_phone");
      const contact_phone_alt = body.contact_phone_alt !== undefined ? clean_phone(body.contact_phone_alt) : target.contact_phone_alt;
      if (contact_phone_alt !== target.contact_phone_alt) changed.push("contact_phone_alt");
      const contact_note = body.contact_note !== undefined ? clean_text(body.contact_note, 60) || null : target.contact_note;
      if (contact_note !== target.contact_note) changed.push("contact_note");
      const birth_date = body.birth_date !== undefined ? clean_birth_date(body.birth_date) : target.birth_date;
      if (birth_date !== target.birth_date) changed.push("birth_date");
      const preferred_locale = body.preferred_locale !== undefined ? clean_locale(body.preferred_locale) : target.preferred_locale;
      const family_relation =
        body.family_relation !== undefined ? clean_text(body.family_relation, 40) || null : target.family_relation;

      await env.DB.prepare(
        `UPDATE visitors
         SET profile_data_json = ?, contact_phone = ?, contact_phone_alt = ?, contact_note = ?, birth_date = ?, preferred_locale = ?, family_relation = ?, updated_at = ?
         WHERE id = ?`,
      )
        .bind(JSON.stringify(profile_data), contact_phone, contact_phone_alt, contact_note, birth_date, preferred_locale, family_relation, now, visitor_id)
        .run();

      if (changed.length) {
        await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.update", mask_name(visitor_name(target)), visitor_id, changed.join(", "));
      }
      const updated = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(visitor_id).first<VisitorRow>();
      return Response.json({ visitor: updated ? serialize_visitor(updated, true) : null });
    }

    if (request.method === "POST" && sub === "delete") {
      const now = new Date().toISOString();
      await env.DB.prepare("UPDATE visitors SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(now, now, visitor_id).run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.delete", mask_name(visitor_name(target)), visitor_id, "30일 후 영구 삭제");
      return Response.json({ ok: true });
    }

    if (request.method === "POST" && sub === "restore") {
      const now = new Date().toISOString();
      await env.DB.prepare("UPDATE visitors SET deleted_at = NULL, updated_at = ? WHERE id = ?").bind(now, visitor_id).run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.restore", mask_name(visitor_name(target)), visitor_id);
      return Response.json({ ok: true });
    }

    if (request.method === "DELETE" && !sub) {
      await assert_recent_admin(request, env);
      await env.DB.prepare("DELETE FROM visitors WHERE id = ?").bind(visitor_id).run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.purge", mask_name(visitor_name(target)), visitor_id, "즉시 영구 삭제");
      return Response.json({ ok: true });
    }

    if (request.method === "POST" && sub === "approve") {
      const now = new Date().toISOString();
      await env.DB.prepare(
        "UPDATE visitors SET approval_status = 'approved', approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ?",
      )
        .bind(`admin:${admin.admin_id}`, now, now, visitor_id)
        .run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.approve", mask_name(visitor_name(target)), visitor_id, "담당자 승인");
      if (target.approval_status !== "approved") await notify_member(request, env, org.id, visitor_id, "approved");
      return Response.json({ ok: true });
    }

    if (request.method === "POST" && sub === "reissue-qr") {
      const now = new Date().toISOString();
      const qr_token = create_qr_token();
      await env.DB.batch([
        env.DB.prepare("UPDATE visitors SET qr_token = ?, pass_key = lower(hex(randomblob(32))), qr_token_issued_at = ?, updated_at = ? WHERE id = ?").bind(qr_token, now, now, visitor_id),
        env.DB.prepare("UPDATE visitor_devices SET revoked_at = ? WHERE visitor_id = ? AND revoked_at IS NULL").bind(now, visitor_id),
        env.DB.prepare("DELETE FROM visitor_passkeys WHERE visitor_id = ?").bind(visitor_id), // 잃어버린 휴대폰의 패스키로 다시 들어오지 못하게
        env.DB.prepare("DELETE FROM pass_claims WHERE visitor_id = ?").bind(visitor_id), // 그 휴대폰에서 만들어 둔 옮기기 코드도 못 쓰게
      ]);
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "qr.reissue", mask_name(visitor_name(target)), visitor_id, "기존 QR·기기 연결 무효화");
      return Response.json({ ok: true, qr_token });
    }

    if (request.method === "POST" && sub === "claim") {
      const code = create_short_code(8);
      const code_hash = await sha256_hex(code);
      const expires_at = new Date(Date.now() + 10 * 60_000).toISOString();
      await env.DB.batch([
        env.DB.prepare("DELETE FROM pass_claims WHERE visitor_id = ? AND used_at IS NULL").bind(visitor_id),
        env.DB.prepare("INSERT INTO pass_claims (code_hash, org_id, visitor_id, created_by, expires_at) VALUES (?, ?, ?, ?, ?)")
          .bind(code_hash, org.id, visitor_id, admin.admin_id, expires_at),
      ]);
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "pass.claim_create", mask_name(visitor_name(target)), visitor_id, "새 휴대폰으로 옮기기");
      return Response.json({ code, visitor_id, expires_at, used_at: null });
    }

    if (request.method === "POST" && sub === "family") {
      const body = await read_json_body(request);
      const other_id = clean_text(body.other_id, 80);
      const other = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ?").bind(other_id, org.id).first<VisitorRow>();
      if (!other || other.id === target.id) throw new ApiError(400, "INVALID_FAMILY_TARGET", "가족으로 묶을 대상을 확인해 주세요.");
      const family_id = target.family_id ?? other.family_id ?? crypto.randomUUID();
      const merge_ids = [target.family_id, other.family_id].filter((x): x is string => Boolean(x && x !== family_id));
      const stmts: D1PreparedStatement[] = [
        env.DB.prepare("UPDATE visitors SET family_id = ? WHERE id IN (?, ?)").bind(family_id, target.id, other.id),
      ];
      for (const old_id of merge_ids) {
        stmts.push(env.DB.prepare("UPDATE visitors SET family_id = ? WHERE org_id = ? AND family_id = ?").bind(family_id, org.id, old_id));
      }
      await env.DB.batch(stmts);
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "family.link", `${mask_name(visitor_name(target))} · ${mask_name(visitor_name(other))}`);
      return Response.json({ ok: true, family_id });
    }

    if (request.method === "DELETE" && sub === "family") {
      if (target.family_id) {
        const fid = target.family_id;
        await env.DB.prepare("UPDATE visitors SET family_id = NULL, family_relation = NULL WHERE id = ?").bind(target.id).run();
        const left = await env.DB.prepare("SELECT id FROM visitors WHERE org_id = ? AND family_id = ?").bind(org.id, fid).all<{ id: string }>();
        if (left.results.length === 1) {
          await env.DB.prepare("UPDATE visitors SET family_id = NULL WHERE id = ?").bind(left.results[0]!.id).run();
        }
        await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "family.unlink", mask_name(visitor_name(target)), visitor_id);
      }
      return Response.json({ ok: true });
    }
  }

  // 기기 연결 해제
  const dev_revoke_match = /^\/api\/admin\/devices\/([a-zA-Z0-9-]+)\/revoke$/.exec(path);
  if (request.method === "POST" && dev_revoke_match) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const device_row_id = dev_revoke_match[1]!;
    const dev = await env.DB.prepare("SELECT id, visitor_id, device_name, device_model, platform FROM visitor_devices WHERE id = ? AND org_id = ?")
      .bind(device_row_id, org.id)
      .first<{ id: string; visitor_id: string; device_name: string | null; device_model: string | null; platform: string }>();
    if (!dev) throw new ApiError(404, "DEVICE_NOT_FOUND", "기기를 찾을 수 없습니다.");
    await env.DB.prepare("UPDATE visitor_devices SET revoked_at = ? WHERE id = ?").bind(new Date().toISOString(), dev.id).run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "device.revoke", dev.visitor_id, dev.id, dev.device_name ?? dev.device_model ?? dev.platform);
    return Response.json({ ok: true });
  }

  // 스캐너 기기 페어링 코드 발급 및 해제
  if (request.method === "POST" && path === "/api/admin/scanner-pair-code") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const device_name = clean_text(body.device_name, 60) || "현장 스캐너";
    const code = create_short_code(6);
    const code_hash = await sha256_hex(code);
    const expires_at = new Date(Date.now() + 10 * 60_000).toISOString();
    await env.DB.prepare(
      "INSERT INTO device_pair_codes (code_hash, org_id, device_name, created_by, expires_at) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(code_hash, org.id, device_name, admin.admin_id, expires_at)
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "scanner.pair_code", device_name);
    return Response.json({ code, device_name, expires_at });
  }

  const scanner_revoke = /^\/api\/admin\/scanner-devices\/([a-zA-Z0-9-]+)\/revoke$/.exec(path);
  if (request.method === "POST" && scanner_revoke) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const scanner_id = scanner_revoke[1]!;
    await env.DB.prepare("UPDATE scanner_devices SET revoked_at = ? WHERE id = ? AND org_id = ?")
      .bind(new Date().toISOString(), scanner_id, org.id)
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "scanner.revoke", scanner_id, scanner_id);
    return Response.json({ ok: true });
  }

  // 장소 저장 및 QR 재발급
  if (request.method === "POST" && path === "/api/admin/places") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const id = clean_text(body.id, 80) || crypto.randomUUID();
    const name = clean_text(body.name, 80);
    if (!name) throw new ApiError(400, "INVALID_PLACE", "장소 이름을 입력해 주세요.");
    const qr_title = clean_text(body.qr_title, 60);
    const qr_notice = clean_multiline_text(body.qr_notice, 200);
    const now = new Date().toISOString();
    const existing = await env.DB.prepare("SELECT address, note, allow_any_time, rotating_qr, screen_key FROM places WHERE id = ? AND org_id = ?")
      .bind(id, org.id)
      .first<{ address: string; note: string; allow_any_time: number; rotating_qr: number; screen_key: string | null }>();
    // 이 항목을 모르는 예전 화면에서 저장해도 값이 지워지지 않게, 보내지 않은 항목은 그대로 둡니다.
    const address = body.address !== undefined ? clean_text(body.address, 120) : (existing?.address ?? "");
    const note = body.note !== undefined ? clean_text(body.note, 120) : (existing?.note ?? "");
    const allow_any_time = body.allow_any_time !== undefined ? (body.allow_any_time ? 1 : 0) : (existing?.allow_any_time ?? 0);
    const rotating_qr = body.rotating_qr !== undefined ? (body.rotating_qr ? 1 : 0) : (existing?.rotating_qr ?? 0);
    // 인쇄용으로 되돌리면 비밀값을 지우므로, 전에 열어 둔 화면은 더 이상 QR을 받지 못합니다.
    const screen_key = rotating_qr ? (existing?.screen_key ?? create_qr_token()) : null;
    if (existing) {
      await env.DB.prepare(
        "UPDATE places SET name = ?, rotating_qr = ?, screen_key = ?, qr_title = ?, qr_notice = ?, address = ?, note = ?, allow_any_time = ?, updated_at = ? WHERE id = ?",
      )
        .bind(name, rotating_qr, screen_key, qr_title, qr_notice, address, note, allow_any_time, now, id)
        .run();
    } else {
      await env.DB.prepare("INSERT INTO places (id, org_id, name, place_token, rotating_qr, screen_key, qr_title, qr_notice, address, note, allow_any_time, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, org.id, name, create_qr_token(), rotating_qr, screen_key, qr_title, qr_notice, address, note, allow_any_time, now, now)
        .run();
    }
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, existing ? "place.update" : "place.create", name, id);
    if (allow_any_time !== (existing?.allow_any_time ?? 0)) {
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, allow_any_time ? "place.any_time_on" : "place.any_time_off", name, id);
    }
    return Response.json({ ok: true, id });
  }

  // 장소 삭제: 이 장소를 쓰던 일정·행사는 장소 미지정이 되고, 인쇄해 둔 장소 QR은 더 이상 통하지 않습니다.
  const place_del = /^\/api\/admin\/places\/([a-zA-Z0-9_-]+)$/.exec(path);
  if (request.method === "DELETE" && place_del) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const id = place_del[1]!;
    const row = await env.DB.prepare("SELECT name FROM places WHERE id = ? AND org_id = ?").bind(id, org.id).first<{ name: string }>();
    if (!row) throw new ApiError(404, "PLACE_NOT_FOUND", "장소를 찾을 수 없습니다.");
    await env.DB.batch([
      env.DB.prepare("UPDATE event_schedules SET place_id = NULL WHERE place_id = ?").bind(id),
      env.DB.prepare("UPDATE attendance_events SET place_id = NULL WHERE place_id = ?").bind(id),
      env.DB.prepare("DELETE FROM places WHERE id = ?").bind(id),
    ]);
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "place.delete", row.name, id);
    return Response.json({ ok: true });
  }

  const place_reissue = /^\/api\/admin\/places\/([a-zA-Z0-9-]+)\/reissue$/.exec(path);
  if (request.method === "POST" && place_reissue) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const place_id = place_reissue[1]!;
    const place = await env.DB.prepare("SELECT name FROM places WHERE id = ? AND org_id = ?").bind(place_id, org.id).first<{ name: string }>();
    if (!place) throw new ApiError(404, "PLACE_NOT_FOUND", "장소를 찾을 수 없습니다.");
    const place_token = create_qr_token();
    await env.DB.prepare("UPDATE places SET place_token = ?, updated_at = ? WHERE id = ?")
      .bind(place_token, new Date().toISOString(), place_id)
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "place.reissue", place.name, place_id, "기존 장소 QR 무효화");
    return Response.json({ ok: true, place_token });
  }

  // 반복 일정
  if (request.method === "POST" && path === "/api/admin/schedules") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const id = clean_text(body.id, 80) || crypto.randomUUID();
    const name = clean_text(body.name, 80);
    const weekday = Math.max(0, Math.min(6, Math.floor(Number(body.weekday) || 0)));
    const start_time = clean_text(body.start_time, 5);
    const end_time = clean_text(body.end_time, 5);
    const grace_before_min = Math.max(0, Math.min(240, Math.floor(Number(body.grace_before_min) || 60)));
    const grace_after_min = Math.max(0, Math.min(240, Math.floor(Number(body.grace_after_min) || 30)));
    const place_id = body.place_id ? clean_text(body.place_id, 80) : null;
    const stamp_id = body.stamp_id ? clean_text(body.stamp_id, 80) : null;
    const companion_group = body.companion_group ? clean_text(body.companion_group, 40) : null;
    const repeat_kind = body.repeat_kind === "monthly" ? "monthly" : "weekly";
    const month_day = repeat_kind === "monthly" ? Math.floor(Number(body.month_day)) : null;
    const starts_on = body.starts_on ? clean_text(body.starts_on, 10) : null;
    const ends_on = body.ends_on ? clean_text(body.ends_on, 10) : null;
    if (month_day !== null && !(month_day >= 1 && month_day <= 31)) {
      throw new ApiError(400, "INVALID_SCHEDULE", "매월 반복할 날짜를 확인해 주세요.");
    }
    if ([starts_on, ends_on].some((day) => day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) || (starts_on && ends_on && ends_on < starts_on)) {
      throw new ApiError(400, "INVALID_SCHEDULE", "반복 시작일과 종료일을 확인해 주세요.");
    }
    await assert_place(env.DB, org.id, place_id);
    if (!name || !/^\d{2}:\d{2}$/.test(start_time) || !/^\d{2}:\d{2}$/.test(end_time)) {
      throw new ApiError(400, "INVALID_SCHEDULE", "일정 이름과 시간을 확인해 주세요.");
    }
    const now = new Date().toISOString();
    const existing = await env.DB.prepare("SELECT id FROM event_schedules WHERE id = ? AND org_id = ?").bind(id, org.id).first();
    if (existing) {
      await env.DB.prepare(
        `UPDATE event_schedules
         SET name = ?, weekday = ?, start_time = ?, end_time = ?, grace_before_min = ?, grace_after_min = ?, place_id = ?, stamp_id = ?, companion_group = ?, repeat_kind = ?, month_day = ?, starts_on = ?, ends_on = ?, updated_at = ?
         WHERE id = ?`,
      )
        .bind(name, weekday, start_time, end_time, grace_before_min, grace_after_min, place_id, stamp_id, companion_group, repeat_kind, month_day, starts_on, ends_on, now, id)
        .run();
    } else {
      await env.DB.prepare(
        `INSERT INTO event_schedules (id, org_id, name, weekday, start_time, end_time, grace_before_min, grace_after_min, place_id, stamp_id, companion_group, repeat_kind, month_day, starts_on, ends_on, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(id, org.id, name, weekday, start_time, end_time, grace_before_min, grace_after_min, place_id, stamp_id, companion_group, repeat_kind, month_day, starts_on, ends_on, now, now)
        .run();
    }
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, existing ? "schedule.update" : "schedule.create", name, id);
    return Response.json({ ok: true, id });
  }

  const sched_del = /^\/api\/admin\/schedules\/([a-zA-Z0-9-]+)$/.exec(path);
  if (request.method === "DELETE" && sched_del) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const id = sched_del[1]!;
    const row = await env.DB.prepare("SELECT name FROM event_schedules WHERE id = ? AND org_id = ?").bind(id, org.id).first<{ name: string }>();
    if (row) {
      await env.DB.prepare("DELETE FROM event_schedules WHERE id = ?").bind(id).run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "schedule.delete", row.name, id);
    }
    return Response.json({ ok: true });
  }

  // 일회성 행사
  if (request.method === "POST" && path === "/api/admin/events") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const id = crypto.randomUUID();
    const { name, starts_at, ends_at, place_id, stamp_id } = clean_event(body);
    await assert_place(env.DB, org.id, place_id);
    await env.DB.prepare(
      "INSERT INTO attendance_events (id, org_id, name, starts_at, ends_at, place_id, schedule_id, stamp_id) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)",
    )
      .bind(
        id,
        org.id,
        name,
        starts_at,
        ends_at,
        place_id,
        stamp_id,
      )
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "event.create", name, id);
    return Response.json({ ok: true, id }, { status: 201 });
  }

  // 일회성 행사 수정·삭제. 반복 일정이 만든 회차는 일정에서 고칩니다. 지워도 출석 기록(행사 이름 포함)은 남습니다.
  const event_edit = /^\/api\/admin\/events\/([a-zA-Z0-9_-]+)$/.exec(path);
  if (event_edit && (request.method === "PATCH" || request.method === "DELETE")) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const id = event_edit[1]!;
    const row = await env.DB.prepare("SELECT name FROM attendance_events WHERE id = ? AND org_id = ? AND schedule_id IS NULL")
      .bind(id, org.id)
      .first<{ name: string }>();
    if (!row) throw new ApiError(404, "EVENT_NOT_FOUND", "행사를 찾을 수 없습니다.");
    if (request.method === "DELETE") {
      await env.DB.prepare("DELETE FROM attendance_events WHERE id = ?").bind(id).run();
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "event.delete", row.name, id);
      return Response.json({ ok: true });
    }
    const { name, starts_at, ends_at, place_id, stamp_id } = clean_event(await read_json_body(request));
    await assert_place(env.DB, org.id, place_id);
    await env.DB.prepare("UPDATE attendance_events SET name = ?, starts_at = ?, ends_at = ?, place_id = ?, stamp_id = ? WHERE id = ?")
      .bind(name, starts_at, ends_at, place_id, stamp_id, id)
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "event.update", name, id);
    return Response.json({ ok: true, id });
  }

  const event_stamp = /^\/api\/admin\/events\/([a-zA-Z0-9_-]+)\/stamp$/.exec(path);
  if (request.method === "PATCH" && event_stamp) {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const id = event_stamp[1]!;
    const body = await read_json_body(request);
    const ev = await env.DB.prepare("SELECT name FROM attendance_events WHERE id = ? AND org_id = ?").bind(id, org.id).first<{ name: string }>();
    if (!ev) throw new ApiError(404, "EVENT_NOT_FOUND", "행사를 찾을 수 없습니다.");
    await env.DB.prepare("UPDATE attendance_events SET stamp_id = ? WHERE id = ?")
      .bind(body.stamp_id ? clean_text(body.stamp_id, 80) : null, id)
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "event.stamp", ev.name, id);
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/admin/audit") {
    const admin = await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    // 명단 파일은 이 기록이 남은 뒤에 화면이 내려받습니다(js/admin.js csv_button).
    if (body.action === "csv.export") await assert_recent_admin(request, env);
    await write_audit(
      env.DB,
      org.id,
      admin.admin_id,
      admin.display_name,
      clean_text(body.action, 40) || "admin.action",
      clean_text(body.target_label, 80) || org.name,
      null,
      clean_text(body.detail, 200),
    );
    return Response.json({ ok: true });
  }

  return (await handle_backup(request, env, path)) ?? (await handle_profile_icons(request, env, path)) ?? (await handle_member_tools(request, env, path)) ?? handle_care(request, env, path);
}
