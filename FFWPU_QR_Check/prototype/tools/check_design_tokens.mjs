// 디자인 값 검사: 이름이 있는 애플 규격 값을 CSS에 숫자로 직접 적은 곳과, 버튼에 직접 준 간격을 찾습니다.
// 실행: npm run check:design
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const css_dir = join(dirname(fileURLToPath(import.meta.url)), "..", "css");
const tokens = {
	"font-size": { "2.125rem": "--text_large_title", "1.75rem": "--text_title1", "1.375rem": "--text_title2", "1.25rem": "--text_title3", "1.0625rem": "--text_body", "1rem": "--text_callout" },
	"min-height": { "2.75rem": "--ios_touch_min", "3.25rem": "--ios_row_min", "3.5rem": "--qr_button_height" },
	"border-radius": { "9999px": "--ios_radius_pill", "2.125rem": "--ios_radius_alert", "1.625rem": "--apple_radius_card", "0.75rem": "--apple_radius_control" }
};
const files = ["base.css", ...readdirSync(join(css_dir, "components")).filter((name) => name.endsWith(".css")).map((name) => join("components", name))];
const problems = [];

for (const file of files) {
	// 설명글은 줄 수를 지키면서 비웁니다.
	const text = readFileSync(join(css_dir, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
	const line_of = (index) => text.slice(0, index).split("\n").length;
	for (const match of text.matchAll(/(?<![\w-])(font-size|min-height|border-radius):\s*([^;{}]+?)(?:\s*!important)?\s*[;}]/g)) {
		const name = tokens[match[1]][match[2].trim()];
		if (name) problems.push(`${file}:${line_of(match.index)} ${match[1]}: ${match[2]} → var(${name})`);
	}
	for (const match of text.matchAll(/([^{}]*\.(?:row_button|primary_button|secondary_button|danger_button|btn)\s*)\{([^{}]*)\}/g)) {
		const margin = match[2].match(/(?<![\w-])margin(?:-left|-right|-inline[a-z-]*)?:\s*(?!0\s*;|auto)[^;]+/);
		if (margin && /^margin-(left|right|inline)/.test(margin[0])) problems.push(`${file}:${line_of(match.index + match[1].length)} 버튼에 ${margin[0].trim()} → 묶는 칸의 gap: var(--button_gap)`);
	}
}

if (problems.length) {
	console.error("디자인 값이 규격과 다르게 적힌 곳 " + problems.length + "곳\n" + problems.join("\n"));
	process.exit(1);
}
console.log("디자인 값이 모두 규격 이름을 씁니다.");
