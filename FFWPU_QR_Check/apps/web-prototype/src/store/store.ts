/**
 * 프로토타입 전역 상태 (서버 대신 브라우저 저장소).
 * - 변경은 모두 아래 action 함수로만 한다 → 나중에 API 호출로 바꾸기 쉽다.
 * - 같은 브라우저의 다른 탭과는 storage 이벤트 + BroadcastChannel로 실시간 동기화.
 *   (서로 다른 기기 간 동기화는 백엔드 단계에서 WebSocket으로 대체)
 */

import { useRef, useSyncExternalStore } from "react";
import {
  build_occurrence_key,
  derive_theme_tokens,
  find_active_theme,
  find_family_companions,
  find_open_schedules,
  get_schedule_window,
  is_event_open,
  is_place_code_fresh,
  normalize_input_value,
  parse_place_qr_value,
  normalize_phone_number,
  TRASH_RETENTION_DAYS,
  get_days_until_purge,
  type attendance_event,
  type consent_type,
  type event_schedule,
  type field_schema,
  type place,
  type seasonal_theme,
  type stamp_design,
  type locale_code,
  type organization,
  type profile_data,
  type visitor,
  type visitor_approval_reason,
} from "@qr-attendance/shared-types";
import { create_id, create_qr_token, read_storage, remove_storage, write_storage } from "../lib/utils";
import { to_device_name, type device_report } from "../lib/device_info";
import { get_room } from "../lib/platform";
import { create_sample_state } from "./sample_data";
import type {
  app_state,
  audit_entry,
  broadcast_check_in,
  check_in_result,
  check_in_target,
  pass_claim,
  place_check_in_result,
} from "./types";

/** v2: 일정·장소·가족·생년월일·계절 테마 추가 (v1 저장 데이터는 샘플로 새로 만든다) */
const STORAGE_KEY = "qr_attendance_proto_state_v10";
const CHANNEL_NAME = "qr_attendance_proto_events";

let state: app_state = load_state();
const listeners = new Set<() => void>();
const check_in_listeners = new Set<(event: broadcast_check_in) => void>();

const channel: BroadcastChannel | null =
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL_NAME) : null;

function load_state(): app_state {
  const saved = read_storage<app_state | null>(STORAGE_KEY, null);
  const base = saved?.version === 1 ? { ...saved, pass_claims: saved.pass_claims ?? [] } : create_sample_state();
  return purge_expired_in(base);
}

function purge_expired_in(source: app_state): app_state {
  const expired = new Set(
    source.visitors.filter((v) => v.deleted_at && get_days_until_purge(v.deleted_at) <= 0).map((v) => v.id),
  );
  if (expired.size === 0) return source;
  return remove_visitors(source, expired);
}

function remove_visitors(source: app_state, ids: Set<string>): app_state {
  return {
    ...source,
    visitors: source.visitors.filter((v) => !ids.has(v.id)),
    devices: source.devices.filter((d) => !ids.has(d.visitor_id)),
    logs: source.logs.filter((l) => !ids.has(l.visitor_id)),
    consents: source.consents.filter((c) => !ids.has(c.visitor_id)),
  };
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

function commit(next: app_state): void {
  state = next;
  write_storage(STORAGE_KEY, state);
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    state = load_state();
    emit();
  });
  channel?.addEventListener("message", (event: MessageEvent<broadcast_check_in>) => {
    if (event.data?.type === "check_in") check_in_listeners.forEach((listener) => listener(event.data));
  });
}

/* ---------------- 구독 ---------------- */

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function get_state(): app_state {
  return state;
}

function shallow_equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((item, index) => Object.is(item, b[index]));
}

/**
 * 상태 일부를 구독한다. filter()처럼 매번 새 배열을 만드는 selector도
 * 내용(요소 참조)이 같으면 이전 결과를 그대로 돌려줘 불필요한 재렌더링·무한 루프를 막는다.
 */
export function use_app_state<T>(selector: (s: app_state) => T): T {
  const cache_ref = useRef<{ source: app_state | null; selector: unknown; value: T } | null>(null);
  const get_snapshot = (): T => {
    const cached = cache_ref.current;
    if (cached && cached.source === state && cached.selector === selector) return cached.value;
    const next = selector(state);
    const value = cached && shallow_equal(cached.value, next) ? cached.value : next;
    cache_ref.current = { source: state, selector, value };
    return value;
  };
  return useSyncExternalStore(subscribe, get_snapshot, get_snapshot);
}

export function on_check_in(listener: (event: broadcast_check_in) => void): () => void {
  check_in_listeners.add(listener);
  return () => check_in_listeners.delete(listener);
}

/* ---------------- 감사 로그 ---------------- */

function with_audit(source: app_state, action: string, target_label: string, detail = ""): app_state {
  const entry: audit_entry = {
    id: create_id(),
    actor_name: source.current_admin.display_name,
    action,
    target_label,
    detail,
    created_at: new Date().toISOString(),
  };
  return { ...source, audit_logs: [entry, ...source.audit_logs].slice(0, 500) };
}

export function get_visitor_name(v: visitor | undefined | null): string {
  return v?.profile_data.f_name?.trim() || "(이름 없음)";
}

/** 감사 로그용: 이름 대신 일부만 남김 (김*수) */
function masked_name(v: visitor | undefined): string {
  const name = get_visitor_name(v);
  const chars = [...name];
  if (chars.length <= 1) return name;
  if (chars.length === 2) return `${chars[0]}*`;
  return `${chars[0]}${"*".repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}

/* ---------------- 기관 설정 ---------------- */

export function update_organization(patch: Partial<organization>, audit_action?: string): void {
  let next: app_state = {
    ...state,
    organization: { ...state.organization, ...patch, updated_at: new Date().toISOString() },
  };
  if (audit_action) next = with_audit(next, audit_action, state.organization.name);
  commit(next);
}

/** 계절·행사 테마 목록 저장. 기본 테마 색은 organization.theme_hex에도 맞춰 둔다. */
export function set_seasonal_themes(themes: seasonal_theme[], audit_detail = ""): void {
  const fallback = themes.find((t) => t.is_default) ?? themes[0];
  const tokens = fallback ? derive_theme_tokens(fallback.theme_hex) : null;
  let next: app_state = {
    ...state,
    organization: {
      ...state.organization,
      seasonal_themes: themes,
      ...(tokens ? { theme_hex: tokens.theme_bg, accessible_bg_hex: tokens.theme_bg, accessible_fg_hex: tokens.on_theme } : {}),
      updated_at: new Date().toISOString(),
    },
  };
  next = with_audit(next, "theme.update", state.organization.name, audit_detail);
  commit(next);
}

/** 오늘 적용되는 테마 */
export function get_active_theme(s: app_state = state, now = new Date()): seasonal_theme | null {
  return find_active_theme(s.organization.seasonal_themes, now);
}

export function set_stamp_designs(stamp_designs: stamp_design[]): void {
  update_organization({ stamp_designs }, "stamp.update");
}

export function set_field_schemas(field_schemas: field_schema[]): void {
  update_organization({ field_schemas });
}

/* ---------------- 방문자 ---------------- */

export interface visitor_patch {
  profile_data?: profile_data;
  contact_phone?: string | null;
  contact_phone_alt?: string | null;
  contact_note?: string | null;
  preferred_locale?: locale_code;
  birth_date?: string | null;
}

function clean_profile(profile: profile_data): profile_data {
  const cleaned: profile_data = {};
  for (const [key, value] of Object.entries(profile)) {
    const normalized = normalize_input_value(value ?? "");
    if (normalized) cleaned[key] = normalized;
  }
  return cleaned;
}

export function update_visitor(id: string, patch: visitor_patch): void {
  const target = state.visitors.find((v) => v.id === id);
  if (!target) return;
  const changed_keys: string[] = [];
  const next_visitor: visitor = { ...target, updated_at: new Date().toISOString() };

  if (patch.profile_data) {
    const cleaned = clean_profile(patch.profile_data);
    // 비활성 항목 값은 지우지 않고 보존한다
    for (const key of new Set([...Object.keys(cleaned), ...Object.keys(target.profile_data)])) {
      if ((cleaned[key] ?? "") !== (target.profile_data[key] ?? "") && key in patch.profile_data) changed_keys.push(key);
    }
    next_visitor.profile_data = { ...target.profile_data, ...cleaned };
    for (const key of Object.keys(patch.profile_data)) if (!cleaned[key]) delete next_visitor.profile_data[key];
  }
  for (const key of ["contact_phone", "contact_phone_alt"] as const) {
    if (patch[key] !== undefined) {
      const normalized = patch[key] ? normalize_phone_number(patch[key] ?? "") : null;
      if (normalized !== target[key]) changed_keys.push(key);
      next_visitor[key] = normalized;
    }
  }
  if (patch.contact_note !== undefined) {
    const note = patch.contact_note?.trim() || null;
    if (note !== target.contact_note) changed_keys.push("contact_note");
    next_visitor.contact_note = note;
  }
  if (patch.preferred_locale) next_visitor.preferred_locale = patch.preferred_locale;
  if (patch.birth_date !== undefined && patch.birth_date !== target.birth_date) {
    changed_keys.push("birth_date");
    next_visitor.birth_date = patch.birth_date;
  }

  let next: app_state = { ...state, visitors: state.visitors.map((v) => (v.id === id ? next_visitor : v)) };
  if (changed_keys.length) next = with_audit(next, "visitor.update", masked_name(target), changed_keys.join(", "));
  commit(next);
}

/** 방문자 앱의 언어 설정 (프로필 수정이 아닌 기기 환경 설정) */
export function set_visitor_locale(id: string, locale: locale_code): void {
  commit({ ...state, visitors: state.visitors.map((v) => (v.id === id ? { ...v, preferred_locale: locale } : v)) });
}

export function soft_delete_visitor(id: string): void {
  const target = state.visitors.find((v) => v.id === id);
  if (!target) return;
  const now = new Date().toISOString();
  commit(
    with_audit(
      { ...state, visitors: state.visitors.map((v) => (v.id === id ? { ...v, deleted_at: now } : v)) },
      "visitor.delete",
      masked_name(target),
      `${TRASH_RETENTION_DAYS}일 후 영구 삭제`,
    ),
  );
}

export function restore_visitor(id: string): void {
  const target = state.visitors.find((v) => v.id === id);
  if (!target) return;
  commit(
    with_audit(
      { ...state, visitors: state.visitors.map((v) => (v.id === id ? { ...v, deleted_at: null } : v)) },
      "visitor.restore",
      masked_name(target),
    ),
  );
}

export function purge_visitor(id: string): void {
  const target = state.visitors.find((v) => v.id === id);
  if (!target) return;
  commit(with_audit(remove_visitors(state, new Set([id])), "visitor.purge", masked_name(target), "즉시 영구 삭제"));
}

export function reissue_qr(id: string): void {
  const target = state.visitors.find((v) => v.id === id);
  if (!target) return;
  const now = new Date().toISOString();
  commit(
    with_audit(
      {
        ...state,
        visitors: state.visitors.map((v) => (v.id === id ? { ...v, qr_token: create_qr_token(), updated_at: now } : v)),
        // 재발급하면 기존 기기 연결도 모두 해제
        devices: state.devices.map((d) => (d.visitor_id === id && !d.revoked_at ? { ...d, revoked_at: now } : d)),
      },
      "qr.reissue",
      masked_name(target),
      "기존 QR·기기 연결 무효화",
    ),
  );
}

export function revoke_device(device_row_id: string): void {
  const device = state.devices.find((d) => d.id === device_row_id);
  if (!device) return;
  const target = state.visitors.find((v) => v.id === device.visitor_id);
  commit(
    with_audit(
      {
        ...state,
        devices: state.devices.map((d) => (d.id === device_row_id ? { ...d, revoked_at: new Date().toISOString() } : d)),
      },
      "device.revoke",
      masked_name(target),
      device.device_name ?? device.device_model ?? device.platform,
    ),
  );
}

export interface registration_input {
  profile_data: profile_data;
  contact_phone: string;
  contact_phone_alt: string;
  contact_note: string;
  consents: consent_type[];
  preferred_locale: locale_code;
  birth_date: string | null;
  /** 본인 등록이면 담당자 확인 전까지 승인 대기 (14세 미만은 보호자·담당자 승인) */
  approval_reason?: visitor_approval_reason | null;
}

export function register_visitor(input: registration_input): visitor {
  const now = new Date().toISOString();
  const id = create_id();
  const new_visitor: visitor = {
    id,
    org_id: state.organization.id,
    qr_token: create_qr_token(),
    profile_data: clean_profile(input.profile_data),
    preferred_locale: input.preferred_locale,
    attendance_count: 0,
    last_checked_in_at: null,
    contact_phone: input.contact_phone ? normalize_phone_number(input.contact_phone) : null,
    contact_phone_alt: input.contact_phone_alt ? normalize_phone_number(input.contact_phone_alt) : null,
    contact_note: input.contact_note.trim() || null,
    birth_date: input.birth_date,
    family_id: null,
    family_relation: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    ...(input.approval_reason ? { approval_status: "pending" as const, approval_reason: input.approval_reason } : {}),
  };
  const consents = input.consents.map((consent_type) => ({
    id: create_id(),
    visitor_id: id,
    consent_type,
    policy_version: "2026-12-01",
    agreed_at: now,
    collected_by: state.current_admin.id,
    withdrawn_at: null,
  }));
  commit(
    with_audit(
      { ...state, visitors: [new_visitor, ...state.visitors], consents: [...state.consents, ...consents] },
      "visitor.create",
      masked_name(new_visitor),
      input.approval_reason ? "본인 등록 (승인 대기)" : "현장 등록",
    ),
  );
  return new_visitor;
}

/* ---------------- 본인 등록 승인 ---------------- */

export function is_pending(v: visitor | null | undefined): boolean {
  return v?.approval_status === "pending";
}

export type approver = { kind: "admin" } | { kind: "guardian"; guardian_id: string };

/**
 * 승인: 담당자(관리자 웹·스캐너)나, 14세 미만이면 보호자도 할 수 있다.
 * 보호자가 승인하면 같은 가족으로 묶는다.
 */
export function approve_visitor(id: string, by: approver = { kind: "admin" }): boolean {
  const target = state.visitors.find((v) => v.id === id && !v.deleted_at);
  if (!target || !is_pending(target)) return false;
  const guardian = by.kind === "guardian" ? state.visitors.find((v) => v.id === by.guardian_id && !v.deleted_at && !is_pending(v)) : null;
  if (by.kind === "guardian" && (!guardian || target.approval_reason !== "minor")) return false;
  const now = new Date().toISOString();
  const family_id = guardian ? (guardian.family_id ?? create_id()) : target.family_id;
  const approved_by = guardian ? `guardian:${guardian.id}` : `admin:${state.current_admin.id}`;
  commit(
    with_audit(
      {
        ...state,
        visitors: state.visitors.map((v) => {
          if (v.id === id) return { ...v, approval_status: "approved", approved_by, approved_at: now, family_id, updated_at: now };
          if (guardian && v.id === guardian.id && !guardian.family_id) return { ...v, family_id, updated_at: now };
          return v;
        }),
      },
      "visitor.approve",
      masked_name(target),
      guardian ? `보호자 승인 (${masked_name(guardian)})` : "담당자 승인",
    ),
  );
  return true;
}

/** 본인이 패스에서 보낸 삭제 요청. 실제 삭제(휴지통 이동)는 담당자가 한다 */
export function request_deletion(id: string): void {
  const target = state.visitors.find((v) => v.id === id && !v.deleted_at);
  if (!target || target.deletion_requested_at) return;
  const now = new Date().toISOString();
  commit(
    with_audit(
      { ...state, visitors: state.visitors.map((v) => (v.id === id ? { ...v, deletion_requested_at: now, updated_at: now } : v)) },
      "visitor.deletion_request",
      masked_name(target),
      "본인 요청",
    ),
  );
}

/* ---------------- 새 휴대폰으로 패스 옮기기 (아이디·비밀번호 없이) ---------------- */

export const PASS_CLAIM_MINUTES = 10;
const CLAIM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 헷갈리는 0·O·1·I 제외

/**
 * 담당자가 만든 1회용 코드. 10분 안에 한 번만 쓸 수 있다.
 * 같은 분의 이전 코드는 새 코드를 만들면 바로 못 쓰게 된다.
 */
export function create_pass_claim(visitor_id: string): pass_claim | null {
  const target = state.visitors.find((v) => v.id === visitor_id && !v.deleted_at);
  if (!target) return null;
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const code = Array.from(bytes, (b) => CLAIM_ALPHABET[b % CLAIM_ALPHABET.length]).join("");
  const claim: pass_claim = {
    code,
    visitor_id,
    expires_at: new Date(Date.now() + PASS_CLAIM_MINUTES * 60_000).toISOString(),
    used_at: null,
  };
  const others = state.pass_claims.filter((c) => c.visitor_id !== visitor_id && new Date(c.expires_at).getTime() > Date.now());
  commit(with_audit({ ...state, pass_claims: [claim, ...others] }, "pass.claim_create", masked_name(target), "새 휴대폰으로 옮기기"));
  return claim;
}

export type pass_claim_result = { status: "ok"; visitor: visitor } | { status: "expired" | "used" | "unknown" };

export function redeem_pass_claim(code: string): pass_claim_result {
  const claim = state.pass_claims.find((c) => c.code === code.trim().toUpperCase());
  if (!claim) return { status: "unknown" };
  if (claim.used_at) return { status: "used" };
  if (new Date(claim.expires_at).getTime() <= Date.now()) return { status: "expired" };
  const target = state.visitors.find((v) => v.id === claim.visitor_id && !v.deleted_at);
  if (!target) return { status: "unknown" };
  const now = new Date().toISOString();
  commit(
    with_audit(
      { ...state, pass_claims: state.pass_claims.map((c) => (c === claim ? { ...c, used_at: now } : c)) },
      "pass.claim_use",
      masked_name(target),
      "새 휴대폰에서 패스 받음",
    ),
  );
  return { status: "ok", visitor: target };
}

/* ---------------- 기기 등록 ---------------- */

export type device_bind_result = "bound" | "already" | "limit" | "unknown_visitor";

export function register_device(visitor_id: string, report: device_report): device_bind_result {
  const target = state.visitors.find((v) => v.id === visitor_id && !v.deleted_at);
  if (!target) return "unknown_visitor";
  const now = new Date().toISOString();
  const existing = state.devices.find((d) => d.visitor_id === visitor_id && d.device_id === report.device_id && !d.revoked_at);
  if (existing) {
    commit({
      ...state,
      devices: state.devices.map((d) =>
        d.id === existing.id
          ? { ...d, last_seen_at: now, device_model: report.device_model ?? d.device_model, os_version: report.os_version ?? d.os_version, app_version: report.app_version }
          : d,
      ),
    });
    return "already";
  }
  const passes_on_device = state.devices.filter((d) => d.device_id === report.device_id && !d.revoked_at).length;
  if (passes_on_device >= state.organization.max_passes_per_device) return "limit";

  commit({
    ...state,
    devices: [
      ...state.devices,
      {
        id: create_id(),
        visitor_id,
        device_id: report.device_id,
        platform: report.platform,
        device_model: report.device_model,
        device_name: to_device_name(report.device_model),
        os_version: report.os_version,
        app_version: report.app_version,
        last_seen_at: now,
        push_token: null,
        bound_at: now,
        revoked_at: null,
      },
    ],
  });
  return "bound";
}

/* ---------------- 가족 ---------------- */

/** 두 사람을 같은 가족으로 묶는다. 이미 가족이 있으면 그 가족에 합친다. */
export function link_family(visitor_id: string, other_id: string): void {
  const a = state.visitors.find((v) => v.id === visitor_id);
  const b = state.visitors.find((v) => v.id === other_id);
  if (!a || !b || a.id === b.id) return;
  const family_id = a.family_id ?? b.family_id ?? create_id();
  const merge_from = new Set([a.family_id, b.family_id].filter((id): id is string => !!id && id !== family_id));
  commit(
    with_audit(
      {
        ...state,
        visitors: state.visitors.map((v) =>
          v.id === a.id || v.id === b.id || (v.family_id && merge_from.has(v.family_id)) ? { ...v, family_id } : v,
        ),
      },
      "family.link",
      `${masked_name(a)} · ${masked_name(b)}`,
    ),
  );
}

export function unlink_family(visitor_id: string): void {
  const target = state.visitors.find((v) => v.id === visitor_id);
  if (!target?.family_id) return;
  const family_id = target.family_id;
  let visitors = state.visitors.map((v) => (v.id === visitor_id ? { ...v, family_id: null, family_relation: null } : v));
  // 한 명만 남으면 그 사람도 가족 묶음을 푼다
  const left = visitors.filter((v) => v.family_id === family_id);
  if (left.length === 1) visitors = visitors.map((v) => (v.family_id === family_id ? { ...v, family_id: null } : v));
  commit(with_audit({ ...state, visitors }, "family.unlink", masked_name(target)));
}

export function set_family_relation(visitor_id: string, relation: string): void {
  commit({
    ...state,
    visitors: state.visitors.map((v) => (v.id === visitor_id ? { ...v, family_relation: relation.trim() || null } : v)),
  });
}

/** 본인이 출석 달력 도장을 고른다 (관리자가 올린 도장 중에서) */
export function set_visitor_stamp(visitor_id: string, stamp_id: string | null): void {
  commit({ ...state, visitors: state.visitors.map((v) => (v.id === visitor_id ? { ...v, stamp_id } : v)) });
}

/** 행사마다 도장을 정한다 (null이면 일정·본인 도장) */
export function set_event_stamp(event_id: string, stamp_id: string | null): void {
  const target = state.events.find((e) => e.id === event_id);
  if (!target) return;
  commit(with_audit({ ...state, events: state.events.map((e) => (e.id === event_id ? { ...e, stamp_id } : e)) }, "event.stamp", target.name));
}

/* ---------------- 장소·일정·행사 ---------------- */

export function save_place(input: place): void {
  const exists = state.places.some((p) => p.id === input.id);
  commit(
    with_audit(
      { ...state, places: exists ? state.places.map((p) => (p.id === input.id ? input : p)) : [...state.places, input] },
      exists ? "place.update" : "place.create",
      input.name,
    ),
  );
}

export function create_place(name: string): place {
  return { id: create_id(), org_id: state.organization.id, name: name.trim(), place_token: create_qr_token(), rotating_qr: false };
}

/** 장소 QR 다시 만들기 (붙여 둔 QR이 유출되었을 때) */
export function reissue_place_qr(place_id: string): void {
  const target = state.places.find((p) => p.id === place_id);
  if (!target) return;
  commit(
    with_audit(
      { ...state, places: state.places.map((p) => (p.id === place_id ? { ...p, place_token: create_qr_token() } : p)) },
      "place.reissue",
      target.name,
      "기존 장소 QR 무효화",
    ),
  );
}

export function save_schedule(input: event_schedule): void {
  const exists = state.schedules.some((s) => s.id === input.id);
  commit(
    with_audit(
      { ...state, schedules: exists ? state.schedules.map((s) => (s.id === input.id ? input : s)) : [...state.schedules, input] },
      exists ? "schedule.update" : "schedule.create",
      input.name,
    ),
  );
}

export function remove_schedule(schedule_id: string): void {
  const target = state.schedules.find((s) => s.id === schedule_id);
  if (!target) return;
  commit(with_audit({ ...state, schedules: state.schedules.filter((s) => s.id !== schedule_id) }, "schedule.delete", target.name));
}

export function add_event(name: string, starts_at: string, ends_at: string | null = null, place_id: string | null = null, stamp_id: string | null = null): string {
  const id = create_id();
  commit({
    ...state,
    events: [{ id, org_id: state.organization.id, name: name.trim(), starts_at, ends_at, place_id, schedule_id: null, stamp_id }, ...state.events],
  });
  return id;
}

/** 일정의 그날 회차 행사 (없으면 null) */
function find_occurrence(s: app_state, schedule: event_schedule, now: Date): attendance_event | null {
  const key = build_occurrence_key(schedule.id, now);
  return s.events.find((e) => e.id === key) ?? null;
}

/** 출석 처리 직전에 그날 회차 행사를 만든다 (렌더링 중에는 만들지 않는다) */
function ensure_occurrence(source: app_state, schedule: event_schedule, now: Date): { next: app_state; event: attendance_event } {
  const existing = find_occurrence(source, schedule, now);
  if (existing) return { next: source, event: existing };
  const window = get_schedule_window(schedule, now);
  const event: attendance_event = {
    id: build_occurrence_key(schedule.id, now),
    org_id: source.organization.id,
    name: schedule.name,
    starts_at: window.starts_at.toISOString(),
    ends_at: window.ends_at.toISOString(),
    place_id: schedule.place_id,
    schedule_id: schedule.id,
  };
  return { next: { ...source, events: [event, ...source.events] }, event };
}

export interface resolved_target {
  target: check_in_target;
  /** 화면 표시용 이름·장소·시간 */
  label: string | null;
  /** 자동 모드에서 같은 시간에 행사가 여럿이라 정할 수 없을 때 */
  ambiguous_names: string[];
}

/** 단말 설정 → 지금 인정할 행사 */
export function resolve_scanner_target(
  s: app_state,
  mode: "auto" | "fixed",
  place_id: string | null,
  fixed_target: string | null,
  now = new Date(),
): resolved_target {
  const place_name = (id: string | null | undefined) => s.places.find((p) => p.id === id)?.name ?? null;
  if (mode === "fixed") {
    const [kind, id] = (fixed_target ?? "").split(":");
    if (kind === "schedule") {
      const schedule = s.schedules.find((x) => x.id === id);
      if (schedule) {
        return {
          target: { kind: "schedule", schedule_id: schedule.id },
          label: [schedule.name, place_name(schedule.place_id), `${schedule.start_time}~${schedule.end_time}`].filter(Boolean).join(" · "),
          ambiguous_names: [],
        };
      }
    }
    if (kind === "event") {
      const event = s.events.find((x) => x.id === id);
      if (event) return { target: { kind: "event", event_id: event.id }, label: [event.name, place_name(event.place_id)].filter(Boolean).join(" · "), ambiguous_names: [] };
    }
    return { target: null, label: null, ambiguous_names: [] };
  }

  const open_schedules = find_open_schedules(s.schedules, now, place_id);
  const open_events = s.events.filter((e) => !e.schedule_id && is_event_open(e, now) && (!place_id || e.place_id === place_id));
  const candidates = [
    ...open_schedules.map((schedule) => ({
      target: { kind: "schedule" as const, schedule_id: schedule.id },
      label: [schedule.name, place_name(schedule.place_id), `${schedule.start_time}~${schedule.end_time}`].filter(Boolean).join(" · "),
      name: schedule.name,
    })),
    ...open_events.map((event) => ({
      target: { kind: "event" as const, event_id: event.id },
      label: [event.name, place_name(event.place_id)].filter(Boolean).join(" · "),
      name: event.name,
    })),
  ];
  if (candidates.length === 1 && candidates[0]) return { target: candidates[0].target, label: candidates[0].label, ambiguous_names: [] };
  return { target: null, label: null, ambiguous_names: candidates.length > 1 ? candidates.map((c) => c.name) : [] };
}

/**
 * 출석 처리. target이 없으면 행사 없이 기록하고 duplicate_scan_minutes 안의 재스캔은 중복으로 본다.
 */
export function check_in(qr_token: string, target: check_in_target = null, method: "scanner" | "place_qr" = "scanner"): check_in_result {
  const now = new Date();
  const now_iso = now.toISOString();
  const visitor_found = state.visitors.find((v) => v.qr_token === qr_token.trim() && !v.deleted_at);
  if (!visitor_found) return { status: "not_found", visitor: null, checked_in_at: now_iso };
  if (is_pending(visitor_found)) return { status: "pending", visitor: visitor_found, checked_in_at: now_iso };

  let source = state;
  let event: attendance_event | null = null;
  if (target?.kind === "schedule") {
    const schedule = state.schedules.find((x) => x.id === target.schedule_id);
    if (schedule) ({ next: source, event } = ensure_occurrence(state, schedule, now));
  } else if (target?.kind === "event") {
    event = state.events.find((e) => e.id === target.event_id) ?? null;
  }
  const event_id = event?.id ?? null;
  const window_ms = state.organization.duplicate_scan_minutes * 60_000;
  const previous = source.logs.find(
    (log) =>
      log.visitor_id === visitor_found.id &&
      (event_id ? log.event_id === event_id : !log.event_id && now.getTime() - new Date(log.checked_in_at).getTime() < window_ms),
  );

  if (previous) {
    if (source !== state) commit(source);
    notify_check_in({
      type: "check_in",
      visitor_id: visitor_found.id,
      status: "duplicate",
      checked_in_at: previous.checked_in_at,
      attendance_count: visitor_found.attendance_count,
    });
    return { status: "duplicate", visitor: visitor_found, checked_in_at: now_iso, first_checked_in_at: previous.checked_in_at, event_name: event?.name ?? null };
  }

  const snapshot: profile_data = {};
  if (event) snapshot.event_name = event.name;
  for (const field of state.organization.field_schemas) {
    if (field.active && field.key !== "f_name" && visitor_found.profile_data[field.key]) snapshot[field.key] = visitor_found.profile_data[field.key] ?? "";
  }

  const updated: visitor = { ...visitor_found, attendance_count: visitor_found.attendance_count + 1, last_checked_in_at: now_iso };

  // 가족 동반 출석: 영아부 예배처럼 일정에 동반 소속이 정해져 있으면 같은 가족의 그 소속도 함께 출석
  const schedule = event?.schedule_id ? state.schedules.find((x) => x.id === event.schedule_id) : undefined;
  const companions = event_id
    ? find_family_companions(source.visitors, visitor_found.id, schedule?.companion_group).filter(
        (c) => !source.logs.some((log) => log.visitor_id === c.id && log.event_id === event_id),
      )
    : [];
  const companion_updates = new Map(
    companions.map((c) => [c.id, { ...c, attendance_count: c.attendance_count + 1, last_checked_in_at: now_iso }] as const),
  );
  const make_log = (visitor_id: string, data: profile_data) => ({
    id: create_id(),
    org_id: state.organization.id,
    visitor_id,
    event_id,
    scanned_by: state.current_admin.id,
    checked_in_at: now_iso,
    snapshot_data: data,
    method,
  });
  const companion_logs = companions.map((c) => {
    const data: profile_data = { ...(event ? { event_name: event.name } : {}), with_family: "가족 동반" };
    for (const field of state.organization.field_schemas) {
      if (field.active && field.key !== "f_name" && c.profile_data[field.key]) data[field.key] = c.profile_data[field.key] ?? "";
    }
    return make_log(c.id, data);
  });

  commit({
    ...source,
    visitors: source.visitors.map((v) => (v.id === visitor_found.id ? updated : companion_updates.get(v.id) ?? v)),
    logs: [make_log(visitor_found.id, snapshot), ...companion_logs, ...source.logs],
  });
  const companion_ids = companions.map((c) => c.id);
  notify_check_in({
    type: "check_in",
    visitor_id: visitor_found.id,
    status: "ok",
    checked_in_at: now_iso,
    attendance_count: updated.attendance_count,
    ...(companion_ids.length ? { companion_ids } : {}),
  });
  for (const c of companion_updates.values()) {
    notify_check_in({ type: "check_in", visitor_id: c.id, status: "ok", checked_in_at: now_iso, attendance_count: c.attendance_count });
  }
  return { status: "ok", visitor: updated, checked_in_at: now_iso, event_name: event?.name ?? null, companions: [...companion_updates.values()] };
}

/** 방문자가 장소 QR을 찍었을 때: 찍은 시각의 일정에 맞는 행사로 출석 */
export function check_in_by_place(visitor_id: string, scanned_value: string, now = new Date()): place_check_in_result {
  const visitor_found = state.visitors.find((v) => v.id === visitor_id && !v.deleted_at);
  if (!visitor_found) return { status: "unknown_visitor", event_name: null, place_name: null };
  if (is_pending(visitor_found)) return { status: "pending", event_name: null, place_name: null };
  const parsed = parse_place_qr_value(scanned_value);
  const target_place: place | undefined = parsed ? state.places.find((p) => p.place_token === parsed.place_token) : undefined;
  if (!parsed || !target_place) return { status: "unknown_place", event_name: null, place_name: null };
  if (target_place.rotating_qr && !is_place_code_fresh(parsed.minute_code, now)) {
    return { status: "stale", event_name: null, place_name: target_place.name };
  }
  const resolved = resolve_scanner_target(state, "auto", target_place.id, null, now);
  if (!resolved.target) {
    // 같은 장소·시간에 행사가 여럿이면 가장 먼저 시작한 일정으로
    const first = find_open_schedules(state.schedules, now, target_place.id)[0];
    if (!first) return { status: "closed", event_name: null, place_name: target_place.name };
    resolved.target = { kind: "schedule", schedule_id: first.id };
  }
  const result = check_in(visitor_found.qr_token, resolved.target, "place_qr");
  return {
    status: result.status === "ok" ? "ok" : result.status === "duplicate" ? "duplicate" : "unknown_visitor",
    event_name: result.event_name ?? null,
    place_name: target_place.name,
    companion_names: (result.companions ?? []).map((c) => get_visitor_name(c)),
  };
}

function notify_check_in(event: broadcast_check_in): void {
  check_in_listeners.forEach((listener) => listener(event)); // 같은 탭
  channel?.postMessage(event); // 같은 브라우저의 다른 탭
  void get_room().then((room) => room?.emit("check_in", event)); // 다른 기기 (아티팩트로 게시된 경우)
}

/** 다른 기기에서 온 메시지는 믿을 수 없으므로 모양을 검사한 뒤에만 사용 */
function parse_check_in(data: unknown): broadcast_check_in | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (d.type !== "check_in" || typeof d.visitor_id !== "string" || typeof d.checked_in_at !== "string") return null;
  if (d.status !== "ok" && d.status !== "duplicate") return null;
  const count = Number(d.attendance_count);
  if (!Number.isFinite(count) || count < 0) return null;
  const companion_ids =
    Array.isArray(d.companion_ids) && d.companion_ids.every((x) => typeof x === "string") ? (d.companion_ids as string[]).slice(0, 20) : undefined;
  return {
    type: "check_in",
    visitor_id: d.visitor_id,
    status: d.status,
    checked_in_at: d.checked_in_at,
    attendance_count: Math.floor(count),
    ...(companion_ids?.length ? { companion_ids } : {}),
  };
}

if (typeof window !== "undefined") {
  void get_room().then((room) =>
    room?.on("check_in", (data) => {
      const event = parse_check_in(data);
      if (event) check_in_listeners.forEach((listener) => listener(event));
    }),
  );
}

/* ---------------- 감사 기록만 남기는 행위 ---------------- */

export function record_audit(action: string, target_label: string, detail = ""): void {
  commit(with_audit(state, action, target_label, detail));
}

/* ---------------- 데모 초기화 ---------------- */

export function reset_demo(): void {
  remove_storage(STORAGE_KEY);
  commit(create_sample_state());
}
