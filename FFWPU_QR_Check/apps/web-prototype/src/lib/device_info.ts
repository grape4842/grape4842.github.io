/**
 * 이 브라우저(기기)의 식별자와 모델 정보.
 * - device_id: 기기마다 한 번 만든 난수 (기기 고유번호 아님)
 * - 모델명: Chromium 계열(Android Chrome·삼성 인터넷·Edge)은 User-Agent Client Hints로 제공.
 *   iOS Safari·Firefox는 제공하지 않으므로 null. 네이티브 앱에서는 Build.MODEL / utsname.machine 사용.
 */

import { create_id, read_storage, write_storage } from "./utils";
import { read_native_device_payload } from "./app_bridge";

const DEVICE_ID_KEY = "qr_attendance_device_id";

export interface device_report {
  device_id: string;
  platform: "android" | "ios" | "web";
  device_model: string | null;
  os_version: string | null;
  app_version: string;
}

export const APP_VERSION = "0.1.0-web";

export function get_device_id(): string {
  const existing = read_storage<string | null>(DEVICE_ID_KEY, null);
  if (existing) return existing;
  const created = create_id();
  write_storage(DEVICE_ID_KEY, created);
  return created;
}

interface ua_data_values {
  model?: string;
  platform?: string;
  platformVersion?: string;
}

interface navigator_ua_data {
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<ua_data_values>;
}

function guess_os_from_user_agent(ua: string): string | null {
  const android = /Android\s([\d.]+)/.exec(ua);
  if (android) return `Android ${android[1]}`;
  const ios = /OS (\d+)[_.](\d+)/.exec(ua);
  if (/iPhone|iPad|iPod/.test(ua) && ios) return `iOS ${ios[1]}.${ios[2]}`;
  return null;
}

export async function collect_device_report(): Promise<device_report> {
  const native = read_native_device_payload();
  if (native) {
    return {
      device_id: get_device_id(),
      platform: native.platform ?? "android",
      device_model: native.device_model ?? null,
      os_version: native.os_version ?? null,
      app_version: native.app_version ?? APP_VERSION,
    };
  }
  const ua = navigator.userAgent;
  const ua_data = (navigator as Navigator & { userAgentData?: navigator_ua_data }).userAgentData;
  let device_model: string | null = null;
  let os_version: string | null = guess_os_from_user_agent(ua);

  if (ua_data?.getHighEntropyValues) {
    try {
      const values = await ua_data.getHighEntropyValues(["model", "platformVersion"]);
      device_model = values.model?.trim() || null;
      if (values.platform && values.platformVersion) os_version = `${values.platform} ${values.platformVersion}`;
    } catch {
      /* 거부되면 null 유지 */
    }
  }

  const is_ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (is_ios && !device_model) device_model = /iPad/.test(ua) ? "iPad" : "iPhone";

  return { device_id: get_device_id(), platform: "web", device_model, os_version, app_version: APP_VERSION };
}

/** 대표 모델 코드 → 사람이 읽는 이름 (프로토타입용 일부 목록, 실제 서비스는 서버 매핑 표 사용) */
const MODEL_NAMES: Record<string, string> = {
  "SM-S938N": "Galaxy S25 Ultra",
  "SM-S936N": "Galaxy S25+",
  "SM-S931N": "Galaxy S25",
  "SM-S928N": "Galaxy S24 Ultra",
  "SM-S926N": "Galaxy S24+",
  "SM-S921N": "Galaxy S24",
};

export function to_device_name(model: string | null): string | null {
  if (!model) return null;
  return MODEL_NAMES[model] ?? null;
}
