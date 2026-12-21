// 보안 강화 테스트: 사람 확인(Turnstile) 응답 판정과 감사 로그 해시 체인
// 실행: npm test (server 폴더)
import { turnstile_result_ok, allowed_hostnames, human_check_enabled } from "../.test-build/security.mjs";
import { audit_row_payload, compute_audit_hash, find_audit_chain_problems } from "../.test-build/db.mjs";

let fail = 0;
const check = (name, got, expected) => {
  const ok = JSON.stringify(got) === JSON.stringify(expected);
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : `→ ${JSON.stringify(got)} (기대 ${JSON.stringify(expected)})`);
  if (!ok) fail++;
};

// --- 사람 확인 ---------------------------------------------------------
const hosts = ["grape4842.github.io"];
check("성공·같은 동작·우리 화면", turnstile_result_ok({ success: true, action: "admin_login", hostname: "grape4842.github.io" }, "admin_login", hosts), true);
check("실패 응답", turnstile_result_ok({ success: false }, "admin_login", hosts), false);
check("다른 동작에서 받은 토큰", turnstile_result_ok({ success: true, action: "pass_lookup", hostname: "grape4842.github.io" }, "admin_login", hosts), false);
check("다른 사이트에서 푼 토큰", turnstile_result_ok({ success: true, action: "admin_login", hostname: "evil.example" }, "admin_login", hosts), false);
check("시험용 키(호스트 검사 안 함)", turnstile_result_ok({ success: true, hostname: "example.com" }, "admin_login", null), true);
check("허용 호스트 목록", allowed_hostnames({ ALLOWED_ORIGINS: "https://grape4842.github.io, https://a.vercel.app,bad" }), ["grape4842.github.io", "a.vercel.app"]);
check("키 둘 다 있어야 켜짐", [
  human_check_enabled({}),
  human_check_enabled({ TURNSTILE_SITE_KEY: "s" }),
  human_check_enabled({ TURNSTILE_SITE_KEY: "s", TURNSTILE_SECRET_KEY: "k" }),
], [false, false, true]);

// --- 감사 로그 해시 체인 -------------------------------------------------
async function build_chain(key, count) {
  const rows = [];
  for (let i = 1; i <= count; i++) {
    const prev = rows[rows.length - 1];
    const row = {
      id: i, org_id: "org", actor_id: "a1", actor_name: "교회장", action: "visitor.update",
      target_label: `김*${i}`, target_id: `v${i}`, detail: "소속", created_at: `2026-12-21T00:00:0${i}Z`,
      prev_id: prev ? prev.id : null, prev_hash: prev ? prev.row_hash : "",
    };
    row.row_hash = await compute_audit_hash(audit_row_payload(row), key);
    rows.push(row);
  }
  return rows;
}
for (const key of [undefined, "server-secret"]) {
  const label = key ? "HMAC" : "SHA-256";
  const rows = await build_chain(key, 5);
  check(`${label} 해시 접두어`, rows[0].row_hash.slice(0, 3), key ? "h1:" : "s1:");
  check(`${label} 손대지 않으면 문제 없음`, await find_audit_chain_problems(rows, key), []);
  const altered = rows.map((r) => ({ ...r }));
  altered[2].detail = "삭제";
  check(`${label} 내용 수정 찾음`, await find_audit_chain_problems(altered, key), [{ id: 3, kind: "altered" }]);
  const removed = rows.filter((r) => r.id !== 3);
  check(`${label} 중간 삭제 찾음`, await find_audit_chain_problems(removed, key), [{ id: 4, kind: "previous_missing" }]);
  const legacy = [{ ...rows[0], id: 0, row_hash: null, prev_id: null }, ...rows];
  check(`${label} 체인 이전 기록은 건너뜀`, await find_audit_chain_problems(legacy, key), []);
}
const keyed = await build_chain("server-secret", 2);
check("HMAC 기록을 키 없이 검사하면 키 없음 표시", await find_audit_chain_problems(keyed, undefined), [{ id: 1, kind: "key_missing" }, { id: 2, kind: "key_missing" }]);
const forged = await build_chain(undefined, 2);
check("키 없는 위조 해시는 HMAC 체인과 다름", (await compute_audit_hash("x", "k")) !== (await compute_audit_hash("x", undefined)), true);
void forged;

if (fail) {
  console.error(`${fail}개 실패`);
  process.exit(1);
}
