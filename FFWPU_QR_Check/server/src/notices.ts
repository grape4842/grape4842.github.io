// 승인 알림(웹 푸시). 식구님께는 승인됐을 때, 소유자·매니저께는 승인할 것이 생겼을 때만 보냅니다.
// 잠금 화면에 보이므로 이름 같은 개인정보는 넣지 않습니다. 규격: RFC 8030(전송)·8188·8291(암호화)·8292(VAPID).
import { clean_locale, clean_text, read_json_body } from "./security";
import { ApiError, type Env } from "./types";

type Audience = "member" | "admin";
export type NoticeKind = "approved" | "changed" | "newcomer" | "request";
interface SubscriptionRow { id: string; endpoint: string; p256dh: string; auth: string; locale: string }
interface KeyRow { public_key: string; private_jwk: string }

const MAX_ADMIN_DEVICES = 10;
const MAX_SEND = 40;
// 받을 주소는 브라우저 회사의 알림 서버만 받습니다(다른 곳으로 요청을 보내게 하는 악용 방지).
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

const TEXTS: Record<string, Record<"approved" | "changed", [string, string]>> = {
  ko: { approved: ["등록이 승인되었습니다", "이제 내 QR로 출석할 수 있습니다."], changed: ["정보 수정이 승인되었습니다", "바뀐 내 정보를 확인해 주세요."] },
  en: { approved: ["Registration approved", "You can now check in with your QR."], changed: ["Your changes were approved", "Open the app to see your updated information."] },
  ja: { approved: ["登録が承認されました", "自分のQRで出席できます。"], changed: ["情報の変更が承認されました", "変更後の情報をご確認ください。"] },
  "zh-TW": { approved: ["註冊已核准", "現在可以使用您的 QR 簽到。"], changed: ["資料修改已核准", "請查看更新後的資料。"] },
  "zh-CN": { approved: ["注册已批准", "现在可以使用您的 QR 签到。"], changed: ["资料修改已批准", "请查看更新后的资料。"] },
  fil: { approved: ["Naaprubahan ang rehistro", "Magagamit mo na ang QR mo sa pag-check in."], changed: ["Naaprubahan ang pagbabago", "Tingnan ang na-update mong impormasyon."] },
};

const encoder = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
const to_base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function from_base64url(text: string): Bytes {
  const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function join_bytes(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

/** 서버 열쇠. 처음 쓸 때 한 번 만들어 DB에 두며 화면에는 공개 키만 보냅니다. */
async function push_key(env: Env, org_id: string): Promise<KeyRow> {
  const find = () => env.DB.prepare("SELECT public_key, private_jwk FROM push_keys WHERE org_id = ?").bind(org_id).first<KeyRow>();
  const saved = await find();
  if (saved) return saved;
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const public_key = to_base64url(new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer));
  const private_jwk = JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey));
  // 두 요청이 함께 만들어도 먼저 저장된 하나만 씁니다.
  await env.DB.prepare("INSERT OR IGNORE INTO push_keys (org_id, public_key, private_jwk, created_at) VALUES (?, ?, ?, ?)")
    .bind(org_id, public_key, private_jwk, new Date().toISOString())
    .run();
  return (await find())!;
}

async function vapid_header(env: Env, key: KeyRow, endpoint: string): Promise<string> {
  const part = (value: object) => to_base64url(encoder.encode(JSON.stringify(value)));
  const contact = (env.ALLOWED_ORIGINS ?? "").split(",")[0]?.trim() || "https://example.com";
  const body = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contact })}`;
  const private_key = await crypto.subtle.importKey("jwk", JSON.parse(key.private_jwk) as JsonWebKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, private_key, encoder.encode(body));
  return `vapid t=${body}.${to_base64url(new Uint8Array(signature))}, k=${key.public_key}`;
}

async function hkdf(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

/** 받는 기기만 풀 수 있게 암호화합니다(RFC 8291). */
export async function encrypt_notice(text: string, p256dh: string, auth: string): Promise<Bytes> {
  const receiver = from_base64url(p256dh);
  const receiver_key = await crypto.subtle.importKey("raw", receiver, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const sender = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  // 표준 이름은 public입니다. Workers 형식 정의만 $public으로 적혀 있습니다.
  const algorithm = { name: "ECDH", public: receiver_key } as unknown as Parameters<typeof crypto.subtle.deriveBits>[0];
  const shared = new Uint8Array(await crypto.subtle.deriveBits(algorithm, pair.privateKey, 256));
  const secret = await hkdf(shared, from_base64url(auth), join_bytes(encoder.encode("WebPush: info\0"), receiver, sender), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const content_key = await hkdf(secret, salt, join_bytes(encoder.encode("Content-Encoding: aes128gcm\0")), 16);
  const nonce = await hkdf(secret, salt, join_bytes(encoder.encode("Content-Encoding: nonce\0")), 12);
  const aes = await crypto.subtle.importKey("raw", content_key, "AES-GCM", false, ["encrypt"]);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, join_bytes(encoder.encode(text), new Uint8Array([2]))));
  const record_size = new Uint8Array([0, 0, 16, 0]); // 4096
  return join_bytes(salt, record_size, new Uint8Array([sender.length]), sender, sealed);
}

async function send_one(env: Env, key: KeyRow, row: SubscriptionRow, kind: NoticeKind): Promise<void> {
  const [title, body] = kind === "newcomer" ? ["새로 등록한 분이 있습니다", "확인하고 승인해 주세요."]
    : kind === "request" ? ["승인을 기다리는 요청이 있습니다", "정보 수정이나 휴대폰 연결 요청을 확인해 주세요."] : (TEXTS[row.locale] ?? TEXTS.ko!)[kind];
  const page = kind === "newcomer" ? "admin_newcomer.html" : kind === "request" ? "admin_change.html" : "visitor.html";
  const response = await fetch(row.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapid_header(env, key, row.endpoint),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Topic: kind, // 꺼져 있던 기기에 같은 알림이 쌓이지 않고 마지막 하나만 갑니다.
    },
    body: await encrypt_notice(JSON.stringify({ title, body, page, tag: kind }), row.p256dh, row.auth),
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  });
  // 앱을 지웠거나 알림 권한을 거둔 기기입니다.
  if (response.status === 404 || response.status === 410) await env.DB.prepare("DELETE FROM push_subscriptions WHERE id = ?").bind(row.id).run();
  else if (!response.ok) console.error("notice_failed", new URL(row.endpoint).host, response.status);
}

async function send_all(env: Env, org_id: string, kind: NoticeKind, visitor_id: string | null): Promise<void> {
  try {
    const found = visitor_id
      ? await env.DB.prepare(
          `SELECT s.id, s.endpoint, s.p256dh, s.auth, s.locale FROM push_subscriptions s JOIN visitor_devices d ON d.id = s.device_row_id
           WHERE s.org_id = ? AND s.audience = 'member' AND d.visitor_id = ? AND d.revoked_at IS NULL LIMIT ${MAX_SEND}`,
        ).bind(org_id, visitor_id).all<SubscriptionRow>()
      : await env.DB.prepare(
          `SELECT s.id, s.endpoint, s.p256dh, s.auth, s.locale FROM push_subscriptions s JOIN admin_users a ON a.id = s.admin_id
           WHERE s.org_id = ? AND s.audience = 'admin' AND a.role IN ('owner', 'manager') AND a.disabled_at IS NULL LIMIT ${MAX_SEND}`,
        ).bind(org_id).all<SubscriptionRow>();
    if (!found.results.length) return;
    const key = await push_key(env, org_id);
    const results = await Promise.allSettled(found.results.map((row) => send_one(env, key, row, kind)));
    for (const result of results) if (result.status === "rejected") console.error("notice_error", String(result.reason));
  } catch (error) {
    console.error("notice_error", String(error)); // 알림이 실패해도 승인·등록은 그대로 끝나야 합니다.
  }
}

const contexts = new WeakMap<Request, ExecutionContext>();
/** 응답을 먼저 보내고 알림은 뒤에서 보내도록 요청의 실행 문맥을 기억합니다(src/index.ts). */
export function remember_context(request: Request, ctx: ExecutionContext): void {
  contexts.set(request, ctx);
}
async function send_after(request: Request, work: Promise<void>): Promise<void> {
  const ctx = contexts.get(request);
  if (ctx) ctx.waitUntil(work);
  else await work;
}
export const notify_member = (request: Request, env: Env, org_id: string, visitor_id: string, kind: "approved" | "changed") =>
  send_after(request, send_all(env, org_id, kind, visitor_id));
export const notify_admins = (request: Request, env: Env, org_id: string, kind: "newcomer" | "request") => send_after(request, send_all(env, org_id, kind, null));

/** 이 기기의 알림 켜기·끄기. owner_id는 식구님이면 연결된 기기, 관리자면 계정입니다. */
export async function handle_notice_setting(request: Request, env: Env, org_id: string, audience: Audience, owner_id: string): Promise<Response> {
  const column = audience === "member" ? "device_row_id" : "admin_id";
  if (request.method === "GET") {
    const mine = await env.DB.prepare(`SELECT endpoint FROM push_subscriptions WHERE audience = ? AND ${column} = ?`).bind(audience, owner_id).all<{ endpoint: string }>();
    return Response.json({ public_key: (await push_key(env, org_id)).public_key, endpoints: mine.results.map((row) => row.endpoint) });
  }
  const body = await read_json_body(request);
  const endpoint = clean_text(body.endpoint, 1000);
  if (request.method === "DELETE") {
    await env.DB.prepare(`DELETE FROM push_subscriptions WHERE audience = ? AND ${column} = ? AND endpoint = ?`).bind(audience, owner_id, endpoint).run();
    return Response.json({ ok: true });
  }
  if (request.method !== "PUT") throw new ApiError(405, "METHOD_NOT_ALLOWED", "지원하지 않는 요청입니다.");
  const p256dh = clean_text(body.p256dh, 120);
  const auth = clean_text(body.auth, 60);
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || url.username || !PUSH_HOSTS.test(url.hostname)) throw new Error("host");
    if (from_base64url(auth).length !== 16) throw new Error("auth");
    await crypto.subtle.importKey("raw", from_base64url(p256dh), { name: "ECDH", namedCurve: "P-256" }, false, []);
  } catch {
    throw new ApiError(400, "INVALID_SUBSCRIPTION", "이 브라우저의 알림 주소를 쓸 수 없습니다. 다른 브라우저에서 켜 주세요.");
  }
  // 같은 기기에서 다른 분이 켜면 그분 것으로 바뀝니다. 식구님은 기기마다 하나, 관리자는 최근 것부터 정해진 수만 둡니다.
  const keep = audience === "member" ? 1 : MAX_ADMIN_DEVICES;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM push_subscriptions WHERE audience = ? AND endpoint = ?").bind(audience, endpoint),
    env.DB.prepare(`INSERT INTO push_subscriptions (id, org_id, audience, ${column}, endpoint, p256dh, auth, locale, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), org_id, audience, owner_id, endpoint, p256dh, auth, clean_locale(body.locale), new Date().toISOString()),
    env.DB.prepare(
      `DELETE FROM push_subscriptions WHERE audience = ? AND ${column} = ? AND id NOT IN
       (SELECT id FROM push_subscriptions WHERE audience = ? AND ${column} = ? ORDER BY created_at DESC, rowid DESC LIMIT ${keep})`,
    ).bind(audience, owner_id, audience, owner_id),
  ]);
  return Response.json({ ok: true });
}
