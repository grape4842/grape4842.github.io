/**
 * 한국어 조사 자동 결합.
 * 마지막 글자의 받침 유무(숫자·영문은 한국어 읽기 기준)로 조사를 고른다.
 * 받침을 판별할 수 없으면 "을(를)"처럼 병기한다.
 */

export const JOSA_PAIRS = {
  "을/를": ["을", "를"],
  "이/가": ["이", "가"],
  "은/는": ["은", "는"],
  "과/와": ["과", "와"],
  "으로/로": ["으로", "로"],
  "이나/나": ["이나", "나"],
} as const;

export type josa_pair = keyof typeof JOSA_PAIRS;

interface final_sound {
  has_batchim: boolean;
  /** 받침이 ㄹ인지 ("으로/로" 예외 처리용) */
  is_rieul: boolean;
}

const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;
const JONGSEONG_COUNT = 28;
const RIEUL_INDEX = 8;

/** 숫자 끝소리: 영 일 이 삼 사 오 육 칠 팔 구 */
const DIGIT_SOUNDS: Record<string, final_sound> = {
  "0": { has_batchim: true, is_rieul: false },
  "1": { has_batchim: true, is_rieul: true },
  "2": { has_batchim: false, is_rieul: false },
  "3": { has_batchim: true, is_rieul: false },
  "4": { has_batchim: false, is_rieul: false },
  "5": { has_batchim: false, is_rieul: false },
  "6": { has_batchim: true, is_rieul: false },
  "7": { has_batchim: true, is_rieul: true },
  "8": { has_batchim: true, is_rieul: true },
  "9": { has_batchim: false, is_rieul: false },
};

/** 영문 끝 글자 읽기(에이·비·…·엘·엠·엔·알) 기준 근사치 */
function get_latin_sound(letter: string): final_sound {
  const lower = letter.toLowerCase();
  if (lower === "l" || lower === "r") return { has_batchim: true, is_rieul: true };
  if (lower === "m" || lower === "n") return { has_batchim: true, is_rieul: false };
  return { has_batchim: false, is_rieul: false };
}

/** 끝의 공백·괄호 속 보충 설명·문장부호를 걷어낸 마지막 글자 */
function get_last_meaningful_char(word: string): string | null {
  const cleaned = word
    .normalize("NFC")
    .trim()
    .replace(/\s*[([{（【][^)\]}）】]*[)\]}）】]\s*$/u, "")
    .replace(/[\s.,!?·:;'"’”)\]}]+$/u, "");
  const chars = [...cleaned];
  return chars.length ? (chars[chars.length - 1] ?? null) : null;
}

export function get_final_sound(word: string): final_sound | null {
  const last = get_last_meaningful_char(word);
  if (!last) return null;

  const code = last.codePointAt(0) ?? 0;
  if (code >= HANGUL_FIRST && code <= HANGUL_LAST) {
    const jong = (code - HANGUL_FIRST) % JONGSEONG_COUNT;
    return { has_batchim: jong !== 0, is_rieul: jong === RIEUL_INDEX };
  }
  if (last in DIGIT_SOUNDS) return DIGIT_SOUNDS[last] ?? null;
  if (/[a-z]/i.test(last)) return get_latin_sound(last);
  return null;
}

/** 조사만 반환 */
export function pick_josa(word: string, pair: josa_pair): string {
  const [with_batchim, without_batchim] = JOSA_PAIRS[pair];
  const sound = get_final_sound(word);
  if (!sound) return `${with_batchim}(${without_batchim})`;
  if (pair === "으로/로" && sound.is_rieul) return without_batchim;
  return sound.has_batchim ? with_batchim : without_batchim;
}

/** 단어 + 조사 */
export function append_josa(word: string, pair: josa_pair = "을/를"): string {
  return `${word}${pick_josa(word, pair)}`;
}

/** 등록 마법사 질문 문구: "지구를 선택해 주세요" / "시설명을 입력해 주세요" */
export function build_field_question(label: string, input_type: "text" | "select" | "hybrid"): string {
  const verb = input_type === "text" ? "입력해 주세요" : "선택해 주세요";
  return `${append_josa(label, "을/를")} ${verb}`;
}
