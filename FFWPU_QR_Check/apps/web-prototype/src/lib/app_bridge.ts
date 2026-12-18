/**
 * 네이티브 웹뷰 앱(Android WebView / iOS WKWebView)과 웹 브라우저 사이의 공통 브릿지.
 * - 앱으로 감쌀 때 window.QRCheckNative 또는 webkit.messageHandlers.qrCheckNative 를 연결하면
 *   화면 밝기 최대화, 네이티브 햅틱, 기기 모델명, 푸시 토큰, 지갑 추가, 뒤로 가기 버튼이 자동으로 동작한다.
 * - 웹 브라우저(프로토타입)에서는 Web API로 안전하게 폴백한다.
 */

export interface native_device_payload {
  platform?: "android" | "ios";
  device_model?: string | null;
  os_version?: string | null;
  app_version?: string | null;
  push_token?: string | null;
}

interface android_native_bridge {
  vibrate?: (kind: "success" | "failure") => void;
  setBrightnessBoost?: (enabled: boolean) => void;
  getDeviceInfo?: () => string;
  openWallet?: (payload_json: string) => boolean;
}

interface ios_message_handler {
  postMessage: (message: unknown) => void;
}

interface bridge_window extends Window {
  QRCheckNative?: android_native_bridge;
  webkit?: {
    messageHandlers?: {
      qrCheckNative?: ios_message_handler;
    };
  };
  __qrCheckNativeDevice?: native_device_payload;
  __qrCheckHandleBack?: () => boolean;
}

function win(): bridge_window | null {
  return typeof window !== "undefined" ? (window as unknown as bridge_window) : null;
}

export function is_native_webview(): boolean {
  const w = win();
  return Boolean(w?.QRCheckNative || w?.webkit?.messageHandlers?.qrCheckNative || w?.__qrCheckNativeDevice);
}

export function native_haptic(kind: "success" | "failure"): boolean {
  const w = win();
  if (!w) return false;
  try {
    if (w.QRCheckNative?.vibrate) {
      w.QRCheckNative.vibrate(kind);
      return true;
    }
    if (w.webkit?.messageHandlers?.qrCheckNative) {
      w.webkit.messageHandlers.qrCheckNative.postMessage({ type: "haptic", kind });
      return true;
    }
  } catch {
    /* 네이티브 호출 실패 시 웹 폴백 */
  }
  return false;
}

export function native_brightness_boost(enabled: boolean): boolean {
  const w = win();
  if (!w) return false;
  try {
    if (w.QRCheckNative?.setBrightnessBoost) {
      w.QRCheckNative.setBrightnessBoost(enabled);
      return true;
    }
    if (w.webkit?.messageHandlers?.qrCheckNative) {
      w.webkit.messageHandlers.qrCheckNative.postMessage({ type: "brightness_boost", enabled });
      return true;
    }
  } catch {
    /* 웹 폴백 */
  }
  return false;
}

export function read_native_device_payload(): native_device_payload | null {
  const w = win();
  if (!w) return null;
  if (w.__qrCheckNativeDevice) return w.__qrCheckNativeDevice;
  try {
    const raw = w.QRCheckNative?.getDeviceInfo?.();
    if (raw) return JSON.parse(raw) as native_device_payload;
  } catch {
    /* 무시 */
  }
  return null;
}

export function native_open_wallet(payload: { visitor_id: string; qr_token: string; org_name: string }): boolean {
  const w = win();
  if (!w) return false;
  try {
    if (w.QRCheckNative?.openWallet) {
      return Boolean(w.QRCheckNative.openWallet(JSON.stringify(payload)));
    }
    if (w.webkit?.messageHandlers?.qrCheckNative) {
      w.webkit.messageHandlers.qrCheckNative.postMessage({ type: "open_wallet", ...payload });
      return true;
    }
  } catch {
    /* 무시 */
  }
  return false;
}

/**
 * Android WebView 등에서 하드웨어 뒤로 가기 키를 눌렀을 때
 * 열려 있는 설정 레이어·대화상자를 먼저 닫도록 핸들러 스택을 관리한다.
 */
const back_handlers: Array<() => boolean> = [];

export function register_back_handler(handler: () => boolean): () => void {
  back_handlers.push(handler);
  return () => {
    const idx = back_handlers.lastIndexOf(handler);
    if (idx >= 0) back_handlers.splice(idx, 1);
  };
}

export function handle_hardware_back(): boolean {
  for (let i = back_handlers.length - 1; i >= 0; i -= 1) {
    const fn = back_handlers[i];
    if (fn && fn()) return true;
  }
  return false;
}

if (typeof window !== "undefined") {
  (window as unknown as bridge_window).__qrCheckHandleBack = handle_hardware_back;
}
