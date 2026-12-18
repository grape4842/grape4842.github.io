/**
 * 앱에서만 완전히 되는 기기 기능의 웹 대체.
 * - 진동: navigator.vibrate (안드로이드 Chrome·삼성 인터넷. iOS Safari는 지원하지 않아 조용히 넘어감)
 * - 화면 꺼짐 방지: Screen Wake Lock API (지원 브라우저만)
 * - 배터리: navigator.getBattery (Chromium 계열만. 모르면 "알 수 없음")
 * - 화면 밝기 최대화는 웹에서 할 수 없다 → 앱에서 구현 (Android WindowManager.LayoutParams.screenBrightness, iOS UIScreen.brightness)
 */

import { useEffect, useState } from "react";
import { get_prefs } from "../store/prefs";
import { native_brightness_boost, native_haptic } from "./app_bridge";

const SUCCESS_PATTERN = [180];
const FAILURE_PATTERN = [80, 60, 80];

function vibrate(pattern: number[], kind: "success" | "failure"): void {
  if (!get_prefs().vibration) return;
  if (native_haptic(kind)) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* 지원하지 않는 브라우저 */
  }
}

export function vibrate_success(): void {
  vibrate(SUCCESS_PATTERN, "success");
}

/** 실패(등록 안 됨, 출석 시간 아님)는 짧게 두 번 */
export function vibrate_failure(): void {
  vibrate(FAILURE_PATTERN, "failure");
}

export const LOW_BATTERY_LEVEL = 0.2;

export type screen_boost_status = "off" | "on" | "low_battery" | "unsupported";

interface battery_like {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

interface wake_lock_like {
  release: () => Promise<void>;
}

/**
 * QR을 보는 동안 화면 밝게·꺼짐 방지. 배터리가 20% 미만이면 하지 않는다.
 */
export function use_screen_boost(enabled: boolean): screen_boost_status {
  const [status, set_status] = useState<screen_boost_status>("off");

  useEffect(() => {
    if (!enabled) {
      set_status("off");
      return;
    }
    let cancelled = false;
    let lock: wake_lock_like | null = null;
    let battery: battery_like | null = null;

    const release = () => {
      native_brightness_boost(false);
      void lock?.release().catch(() => undefined);
      lock = null;
    };

    const apply = async () => {
      if (cancelled) return;
      if (battery && battery.level < LOW_BATTERY_LEVEL) {
        release();
        set_status("low_battery");
        return;
      }
      if (document.visibilityState === "visible" && native_brightness_boost(true)) {
        if (!cancelled) set_status("on");
        return;
      }
      const wake = (navigator as unknown as { wakeLock?: { request: (type: "screen") => Promise<wake_lock_like> } }).wakeLock;
      if (!wake || document.visibilityState !== "visible") {
        set_status(wake ? "off" : "unsupported");
        return;
      }
      try {
        if (!lock) lock = await wake.request("screen");
        if (!cancelled) set_status("on");
      } catch {
        if (!cancelled) set_status("unsupported");
      }
    };

    const on_visibility = () => {
      if (document.visibilityState === "visible") {
        lock = null; // 화면을 떠나면 브라우저가 자동으로 해제한다
        void apply();
      }
    };

    const get_battery = (navigator as unknown as { getBattery?: () => Promise<battery_like> }).getBattery;
    void (get_battery ? get_battery.call(navigator).catch(() => null) : Promise.resolve(null)).then((result) => {
      battery = result;
      battery?.addEventListener("levelchange", apply);
      battery?.addEventListener("chargingchange", apply);
      void apply();
    });
    document.addEventListener("visibilitychange", on_visibility);

    return () => {
      cancelled = true;
      release();
      battery?.removeEventListener("levelchange", apply);
      battery?.removeEventListener("chargingchange", apply);
      document.removeEventListener("visibilitychange", on_visibility);
    };
  }, [enabled]);

  return status;
}
