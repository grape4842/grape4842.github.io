/** 환영 음성(TTS). 지원하지 않는 브라우저에서는 조용히 넘어간다. */

import { TTS_LANGUAGE, type locale_code } from "@qr-attendance/shared-types";

export function is_speech_supported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pick_voice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const lower = lang.toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === lower) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lower.slice(0, 2))) ??
    null
  );
}

/** 이전 음성을 끊고 새로 말한다 (연속 스캔 시 겹침 방지) */
export function speak(text: string, locale: locale_code): void {
  if (!is_speech_supported() || !text) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const lang = TTS_LANGUAGE[locale];
  utterance.lang = lang;
  const voice = pick_voice(lang);
  if (voice) utterance.voice = voice;
  utterance.rate = 0.9; // 고령자 배려: 약간 천천히
  synth.speak(utterance);
}

export function stop_speaking(): void {
  if (is_speech_supported()) window.speechSynthesis.cancel();
}
