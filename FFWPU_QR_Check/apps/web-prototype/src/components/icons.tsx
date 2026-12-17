/**
 * 아이콘: 사이트 icon 폴더의 Material Symbols Rounded (채움 FILL 1 · 굵기 700).
 * 쓰는 기호만 남긴 글꼴(src/assets/fonts/material_symbols_rounded.woff2, 약 4KB)을 코드포인트로 그린다.
 * 새 아이콘은 CODEPOINTS와 scripts/build_icon_font.py의 NAMES에 같이 넣고 글꼴을 다시 만든다.
 * 색은 글자색을 따르고, 장식용이라 항상 aria-hidden. 버튼 이름은 글자나 aria-label로 따로 준다.
 */

const CODEPOINTS = {
  settings: 0xe8b8,
  edit: 0xe150,
  delete: 0xe872,
  close: 0xe14c,
  add: 0xe145,
  calendar: 0xebcc, // calendar_month
  filter: 0xe152, // filter_list
  restore: 0xe28e, // history
  image: 0xe251,
  check: 0xe5ca,
  lock: 0xe88d,
  print: 0xe555,
  download: 0xe171,
  badge: 0xea67,
  sort: 0xe5d7, // unfold_more
  sort_up: 0xe5d8, // arrow_upward
  sort_down: 0xe5db, // arrow_downward
  pending: 0xea5b, // hourglass_top
  send_to_phone: 0xe702, // mobile_arrow_right
  language: 0xe894,
  person: 0xe7fd,
  person_add: 0xe7fe,
  search: 0xe8b6,
  timer: 0xe425,
  family: 0xf1a2, // family_restroom
  camera: 0xe3b0, // photo_camera
  wallet: 0xf8ff,
  child: 0xeb41, // child_care
  volume: 0xe050, // volume_up
  fingerprint: 0xe90d,
  ok: 0xe86c, // check_circle
  fail: 0xe5c9, // cancel
  next: 0xe409, // chevron_right
  prev: 0xe408, // chevron_left
  scanner: 0xf206, // qr_code_scanner
} as const;

export type icon_name = keyof typeof CODEPOINTS;

interface icon_props {
  name: icon_name;
  /** rem 단위 크기 (기본 1.5rem = 24px) */
  size?: number;
}

export function Icon({ name, size = 1.5 }: icon_props) {
  return (
    <span className="icon material_symbol" style={{ fontSize: `${size}rem` }} aria-hidden="true">
      {String.fromCodePoint(CODEPOINTS[name])}
    </span>
  );
}
