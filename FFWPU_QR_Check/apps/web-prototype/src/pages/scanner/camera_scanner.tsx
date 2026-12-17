/**
 * 카메라 자동 스캔. 셔터 없이 QR이 화면에 들어오면 바로 인식한다.
 * - BarcodeDetector(안드로이드 Chrome·삼성 인터넷 등)가 있으면 사용, 없으면 jsQR(iOS Safari·Firefox)
 * - 같은 QR은 3초 안에 다시 처리하지 않는다
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { is_embedded_preview } from "../../lib/platform";
import { Icon } from "../../components/icons";

interface camera_scanner_props {
  on_detect: (value: string) => void;
}

type scanner_state = "idle" | "starting" | "running" | "error";

interface barcode_detector_like {
  detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>;
}

const SCAN_INTERVAL_MS = 120;
const SAME_CODE_COOLDOWN_MS = 3000;

function create_native_detector(): barcode_detector_like | null {
  const ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => barcode_detector_like }).BarcodeDetector;
  if (!ctor) return null;
  try {
    return new ctor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

export function CameraScanner({ on_detect }: camera_scanner_props) {
  const video_ref = useRef<HTMLVideoElement>(null);
  const canvas_ref = useRef<HTMLCanvasElement | null>(null);
  const stream_ref = useRef<MediaStream | null>(null);
  const timer_ref = useRef<number>(0);
  const last_ref = useRef<{ value: string; at: number }>({ value: "", at: 0 });
  const on_detect_ref = useRef(on_detect);
  on_detect_ref.current = on_detect;
  const [status, set_status] = useState<scanner_state>("idle");
  const [error_message, set_error_message] = useState("");

  const stop = useCallback(() => {
    window.clearTimeout(timer_ref.current);
    stream_ref.current?.getTracks().forEach((track) => track.stop());
    stream_ref.current = null;
    if (video_ref.current) video_ref.current.srcObject = null;
    set_status("idle");
  }, []);

  useEffect(() => stop, [stop]);

  const handle_value = (value: string) => {
    const now = Date.now();
    if (value === last_ref.current.value && now - last_ref.current.at < SAME_CODE_COOLDOWN_MS) return;
    last_ref.current = { value, at: now };
    navigator.vibrate?.(80);
    on_detect_ref.current(value);
  };

  const start = async () => {
    set_error_message("");
    if (!navigator.mediaDevices?.getUserMedia) {
      set_status("error");
      set_error_message("이 브라우저는 카메라를 사용할 수 없습니다. 아래 데모 스캔을 이용해 주세요.");
      return;
    }
    set_status("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      stream_ref.current = stream;
      const video = video_ref.current;
      if (!video) return;
      video.srcObject = stream;
      video.setAttribute("playsinline", "true"); // iOS 전체 화면 방지
      await video.play();
      set_status("running");
      const detector = create_native_detector();
      // jsQR(약 47KB)은 BarcodeDetector가 없는 기기(iOS Safari·Firefox)에서 카메라를 켤 때만 내려받는다
      const js_qr = detector ? null : (await import("jsqr")).default;
      canvas_ref.current ??= document.createElement("canvas");
      const canvas = canvas_ref.current;
      const context = canvas.getContext("2d", { willReadFrequently: true });

      const tick = async () => {
        if (!stream_ref.current || !video.videoWidth) {
          timer_ref.current = window.setTimeout(tick, SCAN_INTERVAL_MS);
          return;
        }
        try {
          if (detector) {
            const codes = await detector.detect(video);
            if (codes[0]?.rawValue) handle_value(codes[0].rawValue);
          } else if (context && js_qr) {
            // 계산량을 줄이기 위해 긴 변 640px로 축소해 분석
            const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            const code = js_qr(image.data, image.width, image.height, { inversionAttempts: "dontInvert" });
            if (code?.data) handle_value(code.data);
          }
        } catch {
          /* 프레임 하나 실패는 무시 */
        }
        if (stream_ref.current) timer_ref.current = window.setTimeout(tick, SCAN_INTERVAL_MS);
      };
      void tick();
    } catch (error) {
      stop();
      set_status("error");
      const name = (error as DOMException)?.name;
      set_error_message(
        name === "NotAllowedError"
          ? "카메라 권한이 거부되었습니다. 브라우저 설정에서 카메라를 허용하거나 아래 데모 스캔을 이용해 주세요."
          : "카메라를 켤 수 없습니다. 다른 앱이 카메라를 쓰고 있는지 확인하거나 아래 데모 스캔을 이용해 주세요.",
      );
    }
  };

  return (
    <div className="stack">
      <div className="scanner_view" hidden={status !== "running" && status !== "starting"}>
        <video ref={video_ref} muted playsInline aria-label="카메라 미리보기" />
        <div className="scanner_frame" aria-hidden="true" />
      </div>
      {status === "running" ? (
        <p className="center" style={{ fontWeight: 700 }}>
          QR 코드를 네모 안에 비춰 주세요. 자동으로 인식합니다.
        </p>
      ) : null}
      {error_message ? <p className="notice notice_danger">{error_message}</p> : null}
      {is_embedded_preview() && status !== "running" ? (
        <p className="field_hint">Claude 앱 미리보기에서는 카메라가 막혀 있을 수 있습니다. 그때는 데모 스캔을 쓰거나 PC에서 실행해 주세요.</p>
      ) : null}
      {status === "running" || status === "starting" ? (
        <button type="button" className="btn btn_block" onClick={stop}>
          카메라 끄기
        </button>
      ) : (
        <button type="button" className="btn btn_primary btn_block" onClick={() => void start()}>
          <Icon name="camera" />
          <span>카메라로 자동 스캔 시작</span>
        </button>
      )}
    </div>
  );
}
