/**
 * 국기 그림: 사이트 공통 icon/country_flags 폴더의 파일을 그대로 쓴다 (언어마다 하나로 고정, LOCALE_FLAG).
 * 이모지 국기는 윈도우에서 글자로만 보이므로 쓰지 않는다.
 * 장식용: 화면 읽기 프로그램은 옆의 언어 이름만 읽는다.
 */

import { FLAG_FILES, LOCALE_FLAG, type locale_code } from "@qr-attendance/shared-types";

export function FlagIcon({ locale }: { locale: locale_code }) {
  const file = FLAG_FILES[LOCALE_FLAG[locale]];
  return <img className="flag_icon flag_icon_image" src={`/icon/country_flags/${file}`} alt="" aria-hidden="true" width={24} height={16} decoding="async" />;
}
