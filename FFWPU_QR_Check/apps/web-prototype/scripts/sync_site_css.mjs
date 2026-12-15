// 사이트 공통 CSS(colors → font → root)와 이 앱이 쓰는 글꼴만 public/site로 복사한다.
// 사용: npm run sync:site  (이 프로젝트는 사이트 폴더 안 FFWPU_QR_Check/에 있으므로 기본값은 세 단계 위. 다른 위치면 SITE_DIR=경로)
// - font.css의 Pretendard CDN @import는 지운다: 앱이 pretendard 패키지로 직접 묶어 외부 요청이 없다.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app_dir = join(dirname(fileURLToPath(import.meta.url)), "..");
// apps/web-prototype → FFWPU_QR_Check → 사이트 루트
const site_dir = process.env.SITE_DIR ?? resolve(app_dir, "..", "..", "..");
const out_dir = join(app_dir, "public", "site");

const font_files = [
  ...["Regular", "Bold", "ExtraBold"].flatMap((w) => [`KoddiUDOnGothic/KoddiUDOnGothic-${w}.woff2`, `KoddiUDOnGothic/KoddiUDOnGothic-${w}.woff`]),
  "BIZ-UD/BIZ-UDPGothic.ttf",
  "BIZ-UD/BIZ-UDPGothic-Bold.ttf",
];

rmSync(out_dir, { recursive: true, force: true });
mkdirSync(join(out_dir, "font"), { recursive: true });

for (const name of ["colors.css", "root.css"]) cpSync(join(site_dir, name), join(out_dir, name));

const font_css = readFileSync(join(site_dir, "font.css"), "utf8").replace(
  /^@import url\("https:\/\/cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard[^\n]*\n/m,
  "/* Pretendard: 앱이 pretendard 패키지로 직접 불러온다 (sync_site_css.mjs가 CDN @import를 지움) */\n",
);
writeFileSync(join(out_dir, "font.css"), font_css);

for (const file of font_files) {
  mkdirSync(dirname(join(out_dir, "font", file)), { recursive: true });
  cpSync(join(site_dir, "font", file), join(out_dir, "font", file));
}
cpSync(join(site_dir, "font", "yakuhanjps_5.2.5"), join(out_dir, "font", "yakuhanjps_5.2.5"), { recursive: true });
console.log(`site CSS synced: ${site_dir} → ${out_dir}`);
