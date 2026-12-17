/**
 * Vercel 시험 배포용 폴더(FFWPU_QR_Check/vercel_dist)를 만든다.
 * 앱 빌드 + 앱이 사이트 루트에서 가져다 쓰는 공통 파일(root/*.css, 앱이 쓰는 글꼴 woff2, 국기 6개)만 복사한다.
 * 사이트 font 폴더 전체(약 490MB)는 올리지 않는다.
 */
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FLAG_FILES } from "../../../packages/shared-types/src/locale.ts";

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, "../../../..");
const out = resolve(here, "../../../vercel_dist");

const copy = (rel) => {
  const from = join(site, rel);
  if (!existsSync(from)) throw new Error(`없는 파일: ${rel}`);
  mkdirSync(dirname(join(out, rel)), { recursive: true });
  cpSync(from, join(out, rel));
};

for (const name of ["colors", "font", "root", "map"]) copy(`root/${name}.css`);
// font.css가 가리키는 woff2만 (ttf·otf는 브라우저가 woff2를 먼저 고르므로 필요 없다)
const font_css = readFileSync(join(site, "root/font.css"), "utf8");
for (const [, rel] of font_css.matchAll(/url\("\.\.\/(font\/[^"]+\.woff2)"\)/g)) copy(rel);
for (const file of Object.values(FLAG_FILES)) copy(`icon/country_flags/${file}`);

writeFileSync(
  join(out, "vercel.json"),
  JSON.stringify(
    {
      headers: [
        {
          source: "/(.*)",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "Permissions-Policy", value: "camera=(self), geolocation=(), microphone=()" },
          ],
        },
      ],
    },
    null,
    2,
  ),
);
console.log(`vercel_dist 준비 완료: ${out}`);
