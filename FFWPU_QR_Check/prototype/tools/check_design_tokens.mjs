// 디자인 값 검사: 이름이 있는 애플 규격 값을 CSS에 숫자로 직접 적은 곳, 여백 단계를 벗어난 안쪽 여백·칸 사이, 버튼에 직접 준 간격,
// 같은 파일에서 같은 대상에 같은 속성을 두 번 적은 곳(앞의 값은 쓰이지 않음)을 찾습니다.
// 실행: npm run check:design
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const css_dir = join(dirname(fileURLToPath(import.meta.url)), "..", "css");
const tokens = {
	"font-size": { "2.125rem": "--text_large_title", "1.75rem": "--text_title1", "1.375rem": "--text_title2", "1.25rem": "--text_title3", "1.0625rem": "--text_body", "1rem": "--text_callout", "0.9375rem": "--text_subhead", "0.8125rem": "--text_footnote", "0.75rem": "--text_caption", "0.625rem": "--text_tab" },
	"min-height": { "2.125rem": "--ios_button_medium", "2.75rem": "--ios_touch_min", "3.25rem": "--ios_row_min", "3.125rem": "--qr_button_height", "2.5rem": "--ios_menu_item", "2.875rem": "--ios_segment" },
	"border-radius": { "9999px": "--ios_radius_pill", "2.125rem": "--ios_radius_alert", "1.625rem": "--apple_radius_card", "0.75rem": "--apple_radius_control" }
};
const spaces = { "0.375rem": "--space_1_5", "0.625rem": "--space_2_5", "0.875rem": "--space_3_5", "0.25rem": "--space_1", "0.5rem": "--space_2", "0.75rem": "--space_3", "1rem": "--space_4", "1.25rem": "--space_5", "1.5rem": "--space_6", "2rem": "--space_8" };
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
	for (const match of text.matchAll(/(?<![\w-])((?:scroll-)?padding(?:-[a-z]+)*|gap|row-gap|column-gap)\s*:\s*([^;{}]+)/g)) {
		for (const [, value] of match[2].matchAll(/(?<![\w.-])(\d*\.?\d+rem)\b/g)) {
			if (spaces[value]) problems.push(`${file}:${line_of(match.index)} ${match[1]}: ${value} → var(${spaces[value]})`);
			else if (!Number.isInteger(parseFloat(value) * 4)) problems.push(`${file}:${line_of(match.index)} ${match[1]}: ${value} → 0.25rem 단위가 아님`);
		}
	}
	for (const match of text.matchAll(/([^{}]*\.(?:row_button|primary_button|secondary_button|danger_button|btn)\s*)\{([^{}]*)\}/g)) {
		const margin = match[2].match(/(?<![\w-])margin(?:-left|-right|-inline[a-z-]*)?:\s*(?!0\s*;|auto)[^;]+/);
		if (margin && /^margin-(left|right|inline)/.test(margin[0])) problems.push(`${file}:${line_of(match.index + match[1].length)} 버튼에 ${margin[0].trim()} → 묶는 칸의 gap: var(--button_gap)`);
	}
}

// 옛 브라우저용 대체 값(앞은 옛 방식, 뒤는 새 방식)은 일부러 두 번 적은 것이라 뺍니다.
const newer_value = /light-dark\(|color-mix\(|\d(?:dvh|svh|lvh|dvw)|-webkit-|-moz-|fit-content|max-content|stretch|safe |env\(/;
for (const file of ["tokens.css", ...files]) {
	const text = readFileSync(join(css_dir, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
	const seen = new Map();
	const stack = [];
	let start = 0;
	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		if (char === "{") {
			stack.push(text.slice(start, index).replace(/\s+/g, " ").trim());
			start = index + 1;
		} else if (char === ";" || char === "}") {
			const found = text.slice(start, index).match(/^\s*([\w-]+)\s*:\s*([\s\S]+)$/);
			if (found && stack.length && !stack.some((name) => /keyframes|font-face|@page/.test(name))) {
				const important = /!important/.test(found[2]) ? "!" : "";
				const key = stack.join(" { ") + " | " + found[1] + important;
				if (seen.has(key) && !newer_value.test(found[2])) problems.push(`${file}:${text.slice(0, index).split("\n").length} ${stack.at(-1).slice(0, 80)} 의 ${found[1]} 값이 ${seen.get(key)}줄에도 있음 → 하나로 합치기`);
				seen.set(key, text.slice(0, index).split("\n").length);
			}
			if (char === "}") stack.pop();
			start = index + 1;
		}
	}
}

if (problems.length) {
	console.error("디자인 값이 규격과 다르게 적힌 곳 " + problems.length + "곳\n" + problems.join("\n"));
	process.exit(1);
}
console.log("디자인 값이 모두 규격 이름을 씁니다.");
