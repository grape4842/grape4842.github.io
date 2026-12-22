// Google ID 토큰 검증 테스트: 직접 만든 RSA 키로 정상·변조·만료 등을 확인합니다.
// 실행: npm test (server 폴더)
import { verify_google_id_token } from "../.test-build/google.mjs";
const { subtle } = globalThis.crypto;
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const kp = await subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256" }, true, ["sign","verify"]);
const jwk = { ...(await subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
const keys = async () => [jwk];
const now = Math.floor(Date.now()/1000);
async function make(payload, kid="k1", key=kp.privateKey) {
  const h = b64u(JSON.stringify({ alg: "RS256", kid, typ: "JWT" })); const p = b64u(JSON.stringify(payload));
  const sig = await subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(h+"."+p));
  return h+"."+p+"."+b64u(sig);
}
const good = { iss: "https://accounts.google.com", aud: "cid", sub: "123", email: "A@Ex.com", email_verified: true, exp: now+600, iat: now };
const cases = [
  ["valid", await make(good), true],
  ["wrong aud", await make({ ...good, aud: "other" }), false],
  ["expired", await make({ ...good, exp: now-120 }), false],
  ["bad iss", await make({ ...good, iss: "evil.com" }), false],
  ["unknown kid", await make(good, "k2"), false],
  ["tampered", (await make(good)).replace(/\.([^.]+)\./, (m, p) => "." + b64u(JSON.stringify({ ...good, sub: "999" })) + "."), false],
  ["garbage", "a.b", false],
];
const other = await subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256" }, true, ["sign","verify"]);
cases.push(["wrong signer", await make(good, "k1", other.privateKey), false]);
let fails = 0;
// 웹 + 네이티브 앱 클라이언트 ID 목록: 목록 안의 aud는 받고, 밖의 aud와 빈 목록은 거절
cases.push(["native aud in list", await make({ ...good, aud: "ios_cid" }), true, ["cid", "ios_cid"]]);
cases.push(["aud not in list", await make({ ...good, aud: "other" }), false, ["cid", "ios_cid"]]);
cases.push(["empty audience list", await make(good), false, ["", ""]]);
for (const [name, tok, ok, audiences = "cid"] of cases) {
  try { const r = await verify_google_id_token(tok, audiences, keys); if (!ok) { fails++; console.log("FAIL accepted", name); } else console.log("ok", name, r.email, r.email_verified); }
  catch (e) { if (ok) { fails++; console.log("FAIL rejected", name, e.message); } else console.log("ok rejected", name); }
}
process.exit(fails ? 1 : 0);
