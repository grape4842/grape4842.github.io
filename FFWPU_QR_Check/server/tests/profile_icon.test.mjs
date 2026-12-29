// 프로필 아이콘 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_account_routes as handle_admin_auth } from "../.test-build/admin_auth.mjs";
import { handle_pass } from "../.test-build/pass.mjs";
import { handle_scanner } from "../.test-build/scanner.mjs";
import { BASIC_THEME_COLORS } from "../.test-build/profile_icons.mjs";
import { handle_public_auth } from "../.test-build/public_auth.mjs";

const db = new DatabaseSync(":memory:");
const folder = new URL("../migrations/", import.meta.url);
for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
const statement = (sql, args = []) => ({
  run_now: () => db.prepare(sql).run(...args),
  // Node 22의 node:sqlite는 번호 자리(?1)를 채우지 못합니다. D1처럼 번호에 맞는 값으로 풀어 줍니다.
  bind: (...values) => {
    if (!/\?\d/.test(sql)) return statement(sql, values);
    const ordered = [];
    return statement(sql.replace(/\?(\d+)/g, (_, number) => { ordered.push(values[number - 1]); return "?"; }), ordered);
  },
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
// D1의 batch는 트랜잭션이라 중간에 다른 요청이 끼어들지 않습니다. 여기서도 한 번에 실행합니다.
const DB = { prepare: (sql) => statement(sql), batch: async (list) => list.map((item) => ({ meta: { changes: Number(item.run_now().changes) } })) };
const env = { DB, RATE_LIMIT_PEPPER: "test_only", AUDIT_CHAIN_KEY: "test_only" };
const time = new Date().toISOString();
const fill = (table, values) => {
  const names = Object.keys(values);
  db.prepare(`INSERT INTO ${table} (${names.join(",")}) VALUES (${names.map(() => "?").join(",")})`).run(...Object.values(values));
};
const org_values = { id: "org" };
for (const column of db.prepare("PRAGMA table_info(organizations)").all()) {
  if (column.notnull && column.dflt_value === null && column.name !== "id") org_values[column.name] = /INT/.test(column.type) ? 1 : /_at$/.test(column.name) ? time : "시험";
}
if (!db.prepare("SELECT id FROM organizations").get()) fill("organizations", org_values);
const org_id = db.prepare("SELECT id FROM organizations").get().id;
const get = (sql, ...args) => db.prepare(sql).get(...args);
let fails = 0;
function check(name, ok, detail = "") {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
  if (!ok) fails++;
}
const tokens = {};
for (const role of ["owner", "manager", "scanner"]) {
  fill("admin_users", { id: role, org_id, email: `${role}@example.com`, display_name: role, role, password_salt: "", password_hash: "", created_at: time, updated_at: time });
  tokens[role] = (await create_admin_session(DB, { id: role, org_id, role })).token;
}
const hash = async (text) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))).toString("hex");
const add_visitor = async (id, name, extra = {}) => {
  fill("visitors", { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: name }), approval_status: "approved", created_at: time, updated_at: time, ...extra });
  tokens[id] = await hash(id); // 실제 비밀값처럼 64자리 16진수
  fill("visitor_devices", { id: `d_${id}`, visitor_id: id, org_id, device_id: id, device_token_hash: await hash(tokens[id]), platform: "web", bound_at: time });
};
async function call(who, method, path, body, handler = handle_admin) {
  const request = new Request(`https://api.test${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens[who]}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    const response = await handler(request, env, path);
    return { status: response.status, ...(await response.json()) };
  } catch (error) { return { status: error.status ?? 500, code: error.code, message: error.message }; }
}
const pass = (who, method, path, body) => call(who, method, path, body, handle_pass);
const pick = (who, icon, color) => pass(who, "PUT", "/api/pass/me/avatar", { icon, color });
const base = "/api/admin/profile-icons";
const png = "data:image/png;base64,iVBORw0KGgo=";

// 이미 쓰고 있는 서버처럼 교회가 있는 상태에서 마이그레이션을 돌리면 기본 그림이 들어가는지 따로 봅니다.
const old = new DatabaseSync(":memory:");
for (const file of readdirSync(folder).sort()) {
  if (file.startsWith("0015")) old.prepare(`INSERT INTO organizations (${Object.keys(org_values).join(",")}) VALUES (${Object.keys(org_values).map(() => "?").join(",")})`).run(...Object.values(org_values));
  old.exec(readFileSync(new URL(file, folder), "utf8"));
}
const migrated = old.prepare("SELECT id, name, sort_order FROM profile_icons ORDER BY sort_order").all();
check("쓰던 서버에도 기본 그림 19개", migrated.length === 19, migrated.length);

const { basic_icon_statements } = await import("../.test-build/profile_icons.mjs");
await DB.batch(basic_icon_statements(DB, org_id, time));
const fresh = db.prepare("SELECT id, name, sort_order FROM profile_icons ORDER BY sort_order").all();
check("새 서버와 쓰던 서버의 기본 그림이 같음", JSON.stringify(fresh) === JSON.stringify(migrated));

await add_visitor("v1", "김하나", { family_id: "f" });
await add_visitor("v2", "김둘", { family_id: "f" });
check("스캐너 담당은 그림 관리 불가", (await call("scanner", "GET", base)).code === "FORBIDDEN");
check("식구는 그림 관리 불가", (await call("v1", "GET", base)).code === "UNAUTHORIZED");

const saved = await pick("v1", "star", "blue");
check("그림과 색 저장", saved.ok === true, saved);
const me = await pass("v1", "GET", "/api/pass/me");
check("내 정보에 바로 반영", me.visitor.avatar_icon === "star" && me.visitor.avatar_color === "blue", me.visitor);

// 관리자가 정한 테마 색도 배경색으로 고를 수 있습니다.
db.prepare("UPDATE organizations SET theme_hex = '#123456', theme_palette_json = ? WHERE id = ?").run(JSON.stringify([{ id: "a", name: "성탄 빨강", hex: "#8B1A1A" }]), org_id);
const offered = await pass("v1", "GET", "/api/pass/me/avatar");
check("추가한 색과 지금 테마 색을 알려 줌", JSON.stringify(offered.theme_colors) === JSON.stringify([{ hex: "#8B1A1A", name: "성탄 빨강" }, { hex: "#123456", name: "" }]), offered.theme_colors);
check("추가한 색·기본 테마 색 저장", (await pick("v1", "star", "#006CBA")).ok && (await pick("v1", "star", "#8B1A1A")).ok);
check("직접 고른 색 저장(대문자로 맞춤)", (await pick("v1", "star", "#abcdef")).ok === true && (await pass("v1", "GET", "/api/pass/me/avatar")).color === "#ABCDEF");
for (const bad of ["#ABC", "red;}", "#GGGGGG", "javascript:"]) check("색 코드가 아니면 거절: " + bad, (await pick("v1", "star", bad)).code === "INVALID_AVATAR_COLOR");
db.prepare("UPDATE organizations SET theme_palette_json = '[]' WHERE id = ?").run(org_id);
check("목록에서 빠져도 쓰던 색은 유지", (await pick("v1", "heart", "#8B1A1A")).ok === true);

// 기호 색도 같은 방식으로 고릅니다.
const pick_ink = (icon_color) => pass("v1", "PUT", "/api/pass/me/avatar", { icon: "star", color: "blue", icon_color });
check("기호 색 저장", (await pick_ink("#FFFFFF")).ok === true && (await pass("v1", "GET", "/api/pass/me/avatar")).icon_color === "#FFFFFF" && (await pass("v1", "GET", "/api/pass/me")).visitor.avatar_icon_color === "#FFFFFF");
check("색 코드가 아닌 기호 색은 거절", (await pick_ink("#ABCDE")).code === "INVALID_AVATAR_COLOR");
check("기호 색을 보내지 않으면 그대로", (await pick("v1", "star", "blue")).ok === true && (await pass("v1", "GET", "/api/pass/me/avatar")).icon_color === "#FFFFFF");
check("기호 색을 자동으로 되돌림", (await pick_ink("")).ok === true && (await pass("v1", "GET", "/api/pass/me/avatar")).icon_color === null);
const screen_presets = [...readFileSync(new URL("../../prototype/js/common.js", import.meta.url), "utf8").match(/var theme_color_presets = \[([\s\S]*?)\n\];/)[1].matchAll(/hex: "(#[0-9A-F]{6})"/g)].map((item) => item[1]);
check("화면의 기본 기관 색과 서버 목록이 같음", JSON.stringify(["#B03A9D", ...screen_presets]) === JSON.stringify(BASIC_THEME_COLORS), screen_presets);

await pick("v1", "star", "blue");
check("없는 색·그림은 거절", (await pick("v1", "star", "pink")).code === "INVALID_AVATAR_COLOR" && (await pick("v1", "nothing", "blue")).code === "ICON_UNAVAILABLE");

const added = await call("manager", "POST", base, { name: "교회 꽃", image: png });
const flower = added.icons?.at(-1);
check("매니저가 그림 추가", flower?.name === "교회 꽃" && flower.used === 0, added);
for (const image of ["data:image/svg+xml;base64,PHN2Zz4=", "https://example.com/a.png", "data:image/png;base64," + "A".repeat(50_000), ""]) {
  check("받지 않는 그림: " + image.slice(0, 24), (await call("owner", "POST", base, { name: "x", image })).status === 400);
}
await pick("v2", flower.id, "");
const family = await pass("v1", "GET", "/api/pass/me");
check("가족의 그림도 함께 옴", family.family.find((f) => f.id === "v2").avatar_icon === flower.id && family.avatar_images[flower.id] === png, family.family);
const scanned = await call("owner", "POST", "/api/scanner/check-in", { qr_token: "qr_v2" }, async (request, e, path) => { e.ATTENDANCE_HUB = { idFromName: () => 1, get: () => ({ notify_check_in: async () => {} }) }; return handle_scanner(request, e, path); });
check("스캔 결과에 그림이 옴", scanned.visitor?.avatar_icon === flower.id && scanned.avatar_images[flower.id] === png, scanned);
check("관리자 명단에 그림이 옴", (await call("owner", "GET", "/api/admin/bootstrap")).avatar_images?.[flower.id] === png);

await call("manager", "PATCH", `${base}/${flower.id}`, { is_active: false });
const ids = async (who) => (await pass(who, "GET", "/api/pass/me/avatar")).icons.map((icon) => icon.id);
check("끈 그림은 쓰던 분에게만 보임", (await ids("v2")).includes(flower.id) && !(await ids("v1")).includes(flower.id));
check("끈 그림은 새로 고를 수 없음", (await pick("v1", flower.id, "red")).code === "ICON_UNAVAILABLE");
check("쓰던 분은 색만 바꿔도 유지", (await pick("v2", flower.id, "red")).ok === true);

const order = (await call("owner", "GET", base)).icons.map((icon) => icon.id);
const moved = await call("owner", "PUT", `${base}/order`, { ids: [order[1], order[0], ...order.slice(2)] });
check("순서 바꾸기", moved.icons?.[0].id === order[1] && (await ids("v1"))[0] === order[1], moved);
check("빠진 목록으로는 순서를 바꾸지 않음", (await call("owner", "PUT", `${base}/order`, { ids: order.slice(1) })).code === "ICONS_CHANGED");

check("쓰는 사람 수", (await call("owner", "GET", base)).icons.find((icon) => icon.id === flower.id).used === 1);
const removed = await call("owner", "DELETE", `${base}/${flower.id}`);
const after = get("SELECT avatar_icon, avatar_color FROM visitors WHERE id = 'v2'");
check("지우면 첫 글자로, 색은 유지", removed.icons.length === 19 && after.avatar_icon === null && after.avatar_color === "red", after);

for (let i = 0; i < 48; i++) await call("owner", "POST", base, { name: `그림${i}`, image: png });
check("60개까지", (await call("owner", "POST", base, { name: "더", image: png })).code === "TOO_MANY_ICONS");

db.prepare("UPDATE admin_users SET visitor_id = 'v1' WHERE id = 'owner'").run();
const session = await call("owner", "GET", "/api/auth/me", undefined, handle_public_auth);
check("관리자 계정 버튼에 식구 앱의 그림", session.avatar?.icon === "star" && session.avatar.color === "blue" && session.avatar.image === null, session);
check("연결된 식구가 없으면 비움", (await call("manager", "GET", "/api/auth/me", undefined, handle_public_auth)).avatar === null);
// 관리자 본인 사진: 식구님과 같은 화면, 관리자만 올리기
const me_path = "/api/admin/me/avatar";
const mine = (who, method, body) => call(who, method, me_path, body, handle_admin_auth);
const shared_ids = async () => (await call("owner", "GET", base)).icons.map((icon) => icon.id);
const before_ids = await shared_ids();
check("관리자가 지금 그림을 받음", (await mine("owner", "GET")).icon === "star");
const up = await mine("owner", "PUT", { icon: "", color: "", icon_color: "", photo: png });
const photo = up.icons.find((icon) => icon.is_mine);
check("관리자가 본인 사진을 올림", up.icon === photo?.id && photo.image === png, up);
check("본인 사진은 계정 버튼과 식구 앱에 나옴", (await call("owner", "GET", "/api/auth/me", undefined, handle_public_auth)).avatar.image === png && (await pass("v1", "GET", "/api/pass/me")).avatar_images[photo.id] === png);
check("본인 사진은 관리 목록에 없고 수도 세지 않음", JSON.stringify(await shared_ids()) === JSON.stringify(before_ids));
check("다른 식구에게는 보이지 않고 고를 수도 없음", !(await pass("v2", "GET", "/api/pass/me/avatar")).icons.some((icon) => icon.id === photo.id) && (await pick("v2", photo.id, "")).code === "ICON_UNAVAILABLE");
check("다른 관리자가 그림 관리로 지울 수 없음", (await call("manager", "DELETE", `${base}/${photo.id}`)).code === "ICON_NOT_FOUND");
check("식구 앱에서는 사진을 올릴 수 없음", (await pass("v2", "PUT", "/api/pass/me/avatar", { icon: "", color: "", photo: png })).ok === true && !get("SELECT id FROM profile_icons WHERE owner_visitor_id = 'v2'"));
check("식구 화면 저장에서 내 사진 유지", (await pick("v1", photo.id, "#123456")).ok === true);
check("그림이 아닌 파일은 거절하고 전 사진 유지", (await mine("owner", "PUT", { icon: photo.id, color: "", photo: "data:image/svg+xml;base64,AA" })).status === 400 && get("SELECT avatar_icon FROM visitors WHERE id = 'v1'").avatar_icon === photo.id);
const again = await mine("owner", "PUT", { icon: "", color: "", photo: png });
check("새 사진은 전 사진을 대신함", again.icon !== photo.id && get("SELECT COUNT(*) AS n FROM profile_icons WHERE owner_visitor_id = 'v1'").n === 1);
const gone = await mine("owner", "PUT", { icon: again.icon, color: "", photo: "" });
check("사진을 지우면 이름 첫 글자로", gone.icon === null && !gone.icons.some((icon) => icon.is_mine), gone);
const first = await mine("scanner", "PUT", { icon: "", color: "", photo: png });
const scanner_visitor = get("SELECT visitor_id FROM admin_users WHERE id = 'scanner'").visitor_id;
check("식구로 연결되지 않은 관리자도 올림", first.icons?.some((icon) => icon.is_mine) && Boolean(scanner_visitor), first);
check("식구는 관리자 주소를 쓸 수 없음", (await mine("v2", "PUT", { photo: png })).status === 401);
db.prepare("DELETE FROM visitors WHERE id = ?").run(scanner_visitor);
check("식구 정보를 지우면 사진도 지움", !get("SELECT id FROM profile_icons WHERE owner_visitor_id = ?", scanner_visitor));

// 개인 테마 색: 계정에 저장해 로그인한 기기마다 같은 색이 보입니다.
const my_theme = async (who) => (await pass(who, "GET", "/api/pass/me")).theme_hex;
const set_theme = (who, theme_hex) => pass(who, "PUT", "/api/pass/me/theme", { theme_hex });
check("테마 색은 처음에 비어 있음(교회 색)", (await my_theme("v1")) === null);
check("테마 색 저장(대문자로 맞춤)", (await set_theme("v1", "#abcdef")).theme_hex === "#ABCDEF" && (await my_theme("v1")) === "#ABCDEF" && (await my_theme("v2")) === null);
check("틀린 색 코드는 거절", (await set_theme("v1", "red")).code === "INVALID_THEME_COLOR" && (await my_theme("v1")) === "#ABCDEF");
check("교회 색으로 되돌림", (await set_theme("v1", "")).theme_hex === null && (await my_theme("v1")) === null);
const admin_theme = await call("manager", "PUT", "/api/admin/me/theme", { theme_hex: "#036457" }, handle_admin_auth);
const manager_look = await call("manager", "GET", "/api/auth/me", null, handle_public_auth);
check("관리자 테마 색도 본인 식구 정보에 저장", admin_theme.theme_hex === "#036457" && manager_look.theme_hex === "#036457", { admin_theme, manager_look });
check("식구는 관리자 테마 주소를 쓸 수 없음", (await call("v2", "PUT", "/api/admin/me/theme", { theme_hex: "" }, handle_admin_auth)).status === 401);

const actions = db.prepare("SELECT DISTINCT action FROM audit_logs WHERE action LIKE 'profile_icon%'").all().map((row) => row.action).sort().join();
check("관리 작업이 모두 기록됨", actions === "profile_icon.create,profile_icon.delete,profile_icon.order,profile_icon.update", actions);

console.log(fails ? `${fails}개 실패` : "모두 통과");
process.exit(fails ? 1 : 0);
