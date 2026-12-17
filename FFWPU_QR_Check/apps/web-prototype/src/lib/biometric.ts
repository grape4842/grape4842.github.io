/**
 * 지문·얼굴로 패스 다시 찾기 (WebAuthn, 기기 안의 생체 인증).
 * - 지문·얼굴 정보는 휴대폰 밖으로 나가지 않는다. 앱이 받는 것은 "이 기기 주인이 맞다"는 확인뿐이다.
 * - 이 기기에는 "인증 키 ID → 방문자 ID" 연결만 저장한다 (QR 토큰·이름·전화번호는 저장하지 않음).
 * - 시제품이라 서버 검증이 없다. 실제 서비스에서는 서버가 challenge를 만들고 서명을 검증해야 한다.
 * - 보안 연결(https 또는 localhost)에서만 동작한다.
 */

import { read_storage, write_storage } from "./utils";

const STORAGE_KEY = "qr_attendance_biometric_v1";

interface biometric_link {
  credential_id: string;
  visitor_id: string;
}

const to_base64url = (buffer: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function from_base64url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const random_bytes = (length: number) => crypto.getRandomValues(new Uint8Array(new ArrayBuffer(length)));

const read_links = () => read_storage<biometric_link[]>(STORAGE_KEY, []);

/** 이 기기에서 지문·얼굴 인증을 쓸 수 있는지 */
export async function is_biometric_available(): Promise<boolean> {
  if (typeof window === "undefined" || !window.isSecureContext || !window.PublicKeyCredential) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function has_biometric_link(visitor_id?: string): boolean {
  const links = read_links();
  return visitor_id ? links.some((l) => l.visitor_id === visitor_id) : links.length > 0;
}

/** 지문·얼굴 등록. 성공하면 true */
export async function register_biometric(visitor_id: string, display_name: string, org_name: string): Promise<boolean> {
  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: random_bytes(32),
        rp: { name: org_name },
        // user.id에는 개인정보가 아닌 무작위 값을 넣는다
        user: { id: random_bytes(16), name: display_name, displayName: display_name },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
        attestation: "none",
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
    if (!credential) return false;
    const links = read_links().filter((l) => l.visitor_id !== visitor_id);
    write_storage(STORAGE_KEY, [...links, { credential_id: to_base64url(credential.rawId), visitor_id }]);
    return true;
  } catch {
    return false;
  }
}

/** 지문·얼굴로 확인하고 연결된 방문자 ID를 돌려준다. 실패·취소면 null */
export async function authenticate_biometric(): Promise<string | null> {
  const links = read_links();
  if (!links.length) return null;
  try {
    const credential = (await navigator.credentials.get({
      publicKey: {
        challenge: random_bytes(32),
        allowCredentials: links.map((l) => ({ type: "public-key" as const, id: from_base64url(l.credential_id) })),
        userVerification: "required",
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
    if (!credential) return null;
    const id = to_base64url(credential.rawId);
    return links.find((l) => l.credential_id === id)?.visitor_id ?? null;
  } catch {
    return null;
  }
}
