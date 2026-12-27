// 카카오 로그인: 화면이 받은 인가 코드를 서버가 토큰으로 바꾸고 회원번호만 확인합니다.
// 이름·이메일·전화번호는 요청하지 않으며, 카카오 토큰도 저장하지 않습니다.
// 참고: https://developers.kakao.com/docs/latest/ko/kakaologin/rest-api

import { ApiError, type Env } from "./types";

/** 카카오를 쓸 수 있을 때만 공개 키(REST API 키)를 돌려줍니다. 비밀 값이 없으면 꺼진 것으로 봅니다. */
export function kakao_client_id(env: Env): string | null {
  return (env.KAKAO_CLIENT_SECRET && env.KAKAO_REST_API_KEY) || null;
}

/** 카카오가 거절한 이유 코드(KOE010 = 클라이언트 시크릿이 다름 등)만 꺼냅니다. 설명 문장에는 인가 코드가 섞일 수 있어 쓰지 않습니다. */
async function kakao_error_code(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error_code?: unknown } | null;
  const code = String(body?.error_code ?? "");
  return /^KOE\d{3}$/.test(code) ? code : "";
}

export async function verify_kakao_code(env: Env, code: string, redirect_uri: string): Promise<string> {
  const fail = (reason = "") =>
    new ApiError(401, "KAKAO_LOGIN_FAILED", `카카오 로그인을 확인하지 못했습니다. 다시 시도해 주세요.${reason ? ` (${reason})` : ""}`);
  if (!code || code.length > 1024 || !redirect_uri) throw fail();
  let token_response: Response;
  let info_response: Response;
  try {
    token_response = await fetch("https://kauth.kakao.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: env.KAKAO_REST_API_KEY ?? "",
        client_secret: env.KAKAO_CLIENT_SECRET ?? "",
        redirect_uri,
        code,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!token_response.ok) throw fail(await kakao_error_code(token_response));
    const token = (await token_response.json()) as { access_token?: string };
    if (!token.access_token) throw fail();
    info_response = await fetch("https://kapi.kakao.com/v1/user/access_token_info", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!info_response.ok) throw fail();
    const info = (await info_response.json()) as { id?: number };
    if (!info.id) throw fail();
    return String(info.id);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "KAKAO_UNAVAILABLE", "카카오 로그인 확인 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  }
}
