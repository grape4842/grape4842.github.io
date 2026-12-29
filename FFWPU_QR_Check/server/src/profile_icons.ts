// 프로필 아이콘: 식구님은 그림과 배경색을 고르고, 소유자·매니저는 고를 수 있는 그림을 관리합니다.
import { require_admin, require_org, write_audit } from "./db";
import { clean_image_data_url, clean_text, read_json_body } from "./security";
import { ApiError, type Env } from "./types";

/** 배경색 이름. 실제 색은 화면의 css/components/profile_icon.css 에 있습니다. */
export const AVATAR_COLORS = ["red", "brown", "green", "teal", "blue", "indigo", "plum", "gray"];
/** 화면(js/common.js theme_default_hex, theme_color_presets)과 같은 기본 테마 색 */
export const BASIC_THEME_COLORS = ["#B03A9D", "#036457", "#006CBA", "#D31945", "#006A79", "#005BA6", "#99C143", "#727171",
  "#003764", "#E4032E", "#575757", "#CD2E3A", "#0047A0", "#FFFFFF", "#000000"];
export const BASIC_ICONS: ReadonlyArray<readonly [string, string]> = [
  ["star", "별"], ["heart", "하트"], ["sun", "해"], ["moon", "달"], ["cloud", "구름"], ["tree", "나무"],
  ["drop", "물방울"], ["music", "음악"], ["book", "책"], ["umbrella", "우산"], ["airplane", "비행기"], ["paw", "발바닥"],
];
const MAX_ICONS = 32;
const MAX_IMAGE_CHARS = 40_000;

interface IconRow { id: string; name: string; image_data: string | null; is_active: number; sort_order: number }
const icon_for_screen = (row: IconRow) => ({ id: row.id, name: row.name, image: row.image_data, is_active: Boolean(row.is_active) });

/** 새 서버의 초기 설정에서 기본 그림을 넣습니다. */
export function basic_icon_statements(db: D1Database, org_id: string, now: string): D1PreparedStatement[] {
  return BASIC_ICONS.map(([id, name], index) =>
    db.prepare("INSERT OR IGNORE INTO profile_icons (id, org_id, name, sort_order, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, org_id, name, index + 1, now));
}

/** 응답에 나온 분들이 쓰는 추가 그림만 { id: 그림 } 으로 모읍니다. 같은 그림을 사람 수만큼 되풀이해 보내지 않습니다. */
export async function avatar_images(db: D1Database, org_id: string, used: ReadonlyArray<string | null | undefined>): Promise<Record<string, string>> {
  const custom = new Set(used.filter((id): id is string => Boolean(id) && !BASIC_ICONS.some(([basic]) => basic === id)));
  if (!custom.size) return {};
  const rows = await db.prepare("SELECT id, image_data FROM profile_icons WHERE org_id = ? AND image_data IS NOT NULL").bind(org_id).all<{ id: string; image_data: string }>();
  return Object.fromEntries(rows.results.filter((row) => custom.has(row.id)).map((row) => [row.id, row.image_data]));
}

/** 관리자 계정에 연결된 식구가 고른 그림. 관리자·스캐너 화면의 계정 버튼에 씁니다. */
export async function admin_avatar(db: D1Database, admin_id: string, org_id: string) {
  const row = await db.prepare("SELECT v.avatar_icon, v.avatar_color, v.avatar_icon_color FROM admin_users a JOIN visitors v ON v.id = a.visitor_id WHERE a.id = ? AND v.deleted_at IS NULL")
    .bind(admin_id)
    .first<{ avatar_icon: string | null; avatar_color: string | null; avatar_icon_color: string | null }>();
  if (!row) return null;
  const images = await avatar_images(db, org_id, [row.avatar_icon]);
  return { icon: row.avatar_icon, color: row.avatar_color, icon_color: row.avatar_icon_color, image: row.avatar_icon ? (images[row.avatar_icon] ?? null) : null };
}

/** 식구님이 고를 수 있는 그림: 켜 둔 그림과, 꺼졌더라도 본인이 이미 쓰는 그림 */
export async function choosable_icons(db: D1Database, org_id: string, current: string | null) {
  const rows = await db.prepare("SELECT * FROM profile_icons WHERE org_id = ? AND (is_active = 1 OR id = ?) ORDER BY sort_order ASC")
    .bind(org_id, current ?? "")
    .all<IconRow>();
  return rows.results.map(icon_for_screen);
}

/** 배경색으로 고를 수 있는 교회 테마 색: 지금 쓰는 색(이름 없음)과 관리자가 추가한 색. 기본 테마 색은 화면이 이미 알고 있습니다. */
export async function choosable_theme_colors(db: D1Database, org_id: string): Promise<Array<{ hex: string; name: string }>> {
  const org = await db.prepare("SELECT theme_hex, theme_palette_json FROM organizations WHERE id = ?").bind(org_id).first<{ theme_hex: string; theme_palette_json: string | null }>();
  let palette: Array<{ hex: string; name: string }> = [];
  try { palette = JSON.parse(org?.theme_palette_json || "[]"); } catch { /* 깨진 목록은 비운 것으로 봅니다. */ }
  const colors = new Map<string, string>();
  for (const item of [...palette, { hex: org?.theme_hex ?? "", name: "" }]) {
    const hex = String(item?.hex ?? "").toUpperCase();
    if (/^#[0-9A-F]{6}$/.test(hex) && !BASIC_THEME_COLORS.includes(hex) && !colors.has(hex)) colors.set(hex, String(item.name ?? ""));
  }
  return [...colors].map(([hex, name]) => ({ hex, name }));
}

/** 식구님이 고른 값을 저장합니다. 빈 값은 이름 첫 글자 또는 기본 색으로 되돌립니다. */
export async function save_avatar(db: D1Database, org_id: string, visitor_id: string, icon_value: unknown, color_value: unknown, icon_color_value?: unknown) {
  const icon = clean_text(icon_value, 80) || null;
  const color = clean_text(color_value, 20) || null;
  const now = await db.prepare("SELECT avatar_color, avatar_icon_color FROM visitors WHERE id = ? AND org_id = ?").bind(visitor_id, org_id)
    .first<{ avatar_color: string | null; avatar_icon_color: string | null }>();
  // 기호 색을 모르는 예전 화면에서 저장하면 전에 고른 기호 색을 그대로 둡니다.
  const icon_color = icon_color_value === undefined ? (now?.avatar_icon_color ?? null) : clean_text(icon_color_value, 20) || null;
  const unlisted = [[color, now?.avatar_color], [icon_color, now?.avatar_icon_color]]
    .filter(([value, current]) => value && value !== current && !AVATAR_COLORS.includes(value) && !BASIC_THEME_COLORS.includes(value));
  if (unlisted.length) {
    // 관리자가 목록에서 뺀 색이라도 본인이 이미 쓰고 있으면 그대로 둘 수 있습니다.
    const listed = await choosable_theme_colors(db, org_id);
    if (unlisted.some(([value]) => !listed.some((item) => item.hex === value))) throw new ApiError(400, "INVALID_AVATAR_COLOR", "고를 수 없는 색입니다.");
  }
  // 고르는 사이에 관리자가 끄거나 지운 그림이 들어가지 않게 저장하는 문장에서 함께 확인합니다.
  const result = await db.prepare(
    `UPDATE visitors SET avatar_icon = ?1, avatar_color = ?2, avatar_icon_color = ?6, updated_at = ?3 WHERE id = ?4 AND org_id = ?5
     AND (?1 IS NULL OR EXISTS (SELECT 1 FROM profile_icons i WHERE i.id = ?1 AND i.org_id = ?5 AND (i.is_active = 1 OR i.id = visitors.avatar_icon)))`,
  )
    .bind(icon, color, new Date().toISOString(), visitor_id, org_id, icon_color)
    .run();
  if (!result.meta.changes) throw new ApiError(409, "ICON_UNAVAILABLE", "지금은 고를 수 없는 그림입니다. 다른 그림을 골라 주세요.");
}

export async function handle_profile_icons(request: Request, env: Env, path: string): Promise<Response | null> {
  const match = /^\/api\/admin\/profile-icons(?:\/([a-z0-9-]{1,80}))?$/.exec(path);
  if (!match) return null;
  const admin = await require_admin(request, env, ["owner", "manager"]);
  const org = await require_org(env.DB);
  const id = match[1];
  const log = (action: string, name: string, detail?: string) =>
    write_audit(env.DB, org.id, admin.admin_id, admin.display_name, action, name, id ?? null, detail);
  const list = async () => {
    const rows = await env.DB.prepare(
      `SELECT i.*, (SELECT COUNT(*) FROM visitors v WHERE v.org_id = i.org_id AND v.avatar_icon = i.id AND v.deleted_at IS NULL) AS used
       FROM profile_icons i WHERE i.org_id = ? ORDER BY i.sort_order ASC`,
    )
      .bind(org.id)
      .all<IconRow & { used: number }>();
    return Response.json({ icons: rows.results.map((row) => ({ ...icon_for_screen(row), used: row.used })) });
  };

  if (!id && request.method === "GET") return list();

  if (!id && request.method === "POST") {
    const body = await read_json_body(request, 60_000);
    const name = clean_text(body.name, 20);
    if (!name) throw new ApiError(400, "NAME_REQUIRED", "그림 이름을 입력해 주세요.");
    const image = clean_image_data_url(body.image, MAX_IMAGE_CHARS);
    if (!image) throw new ApiError(400, "IMAGE_REQUIRED", "그림 파일을 골라 주세요.");
    const added = await env.DB.prepare(
      `INSERT INTO profile_icons (id, org_id, name, image_data, sort_order, created_at)
       SELECT ?1, ?2, ?3, ?4, COALESCE(MAX(sort_order), 0) + 1, ?5 FROM profile_icons WHERE org_id = ?2 HAVING COUNT(*) < ?6`,
    )
      .bind(crypto.randomUUID(), org.id, name, image, new Date().toISOString(), MAX_ICONS)
      .run();
    if (!added.meta.changes) throw new ApiError(409, "TOO_MANY_ICONS", `그림은 ${MAX_ICONS}개까지 둘 수 있습니다. 쓰지 않는 그림을 지워 주세요.`);
    await log("profile_icon.create", name);
    return list();
  }

  // 순서 바꾸기: 화면에 보이는 순서대로 id를 모두 보냅니다.
  if (id === "order" && request.method === "PUT") {
    const body = await read_json_body(request);
    const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
    const saved = await env.DB.prepare("SELECT id FROM profile_icons WHERE org_id = ?").bind(org.id).all<{ id: string }>();
    if (ids.length !== saved.results.length || new Set(ids).size !== ids.length || saved.results.some((row) => !ids.includes(row.id))) {
      throw new ApiError(409, "ICONS_CHANGED", "그사이 그림 목록이 바뀌었습니다. 화면을 새로 고친 뒤 다시 해 주세요.");
    }
    await env.DB.batch(ids.map((item, index) => env.DB.prepare("UPDATE profile_icons SET sort_order = ? WHERE id = ? AND org_id = ?").bind(index + 1, item, org.id)));
    await log("profile_icon.order", "프로필 그림");
    return list();
  }

  if (id && (request.method === "PATCH" || request.method === "DELETE")) {
    const icon = await env.DB.prepare("SELECT * FROM profile_icons WHERE id = ? AND org_id = ?").bind(id, org.id).first<IconRow>();
    if (!icon) throw new ApiError(404, "ICON_NOT_FOUND", "그림을 찾을 수 없습니다.");
    if (request.method === "PATCH") {
      const body = await read_json_body(request);
      if (typeof body.is_active !== "boolean") throw new ApiError(400, "INVALID_VALUE", "켜고 끄는 값이 올바르지 않습니다.");
      await env.DB.prepare("UPDATE profile_icons SET is_active = ? WHERE id = ?").bind(body.is_active ? 1 : 0, id).run();
      await log("profile_icon.update", icon.name, body.is_active ? "켜기" : "끄기");
    } else {
      const [cleared] = await env.DB.batch([
        env.DB.prepare("UPDATE visitors SET avatar_icon = NULL WHERE org_id = ? AND avatar_icon = ?").bind(org.id, id),
        env.DB.prepare("DELETE FROM profile_icons WHERE id = ? AND org_id = ?").bind(id, org.id),
      ]);
      await log("profile_icon.delete", icon.name, `쓰던 ${cleared?.meta.changes ?? 0}명은 이름 첫 글자로`);
    }
    return list();
  }
  return null;
}
