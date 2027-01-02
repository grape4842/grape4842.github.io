// 관리자 기능 화면(admin_*.html 27개) 조립 스크립트
//
// 왜 필요한가: 관리자 화면들은 같은 틀(머리말·탭·섹션·대화상자)을 나눠 쓰고, 화면마다 제목과 보여 줄 섹션만 다릅니다.
// 예전에는 600여 줄짜리 파일 27개를 손으로 복사해 고쳐서 내용이 서로 어긋났습니다(한 화면에만 고친 내용이 남는 문제).
// 이제는 admin_src/ 의 원본만 고치고 이 스크립트로 27개를 다시 만듭니다.
//
// 원본 위치
//   admin_src/layout.html        공통 틀. {{title}} {{screen}} {{heading}} {{lead}} {{sections}} 자리를 채웁니다.
//   admin_src/sections/<id>.html 섹션(컴포넌트) 하나씩. 파일 이름 = 섹션 id
//   admin_src/pages.json         section_order(섹션 순서)와 pages(파일 이름·화면 섹션 id·제목·제목 글·설명)
//
// 사용법 (FFWPU_QR_Check 폴더에서)
//   npm run build:admin   원본으로 admin_*.html을 다시 만듭니다.
//   npm run check:admin   만든 결과와 지금 파일이 다르면 실패합니다(CI에서 손으로 고친 흔적을 잡습니다).
//
// 주의: admin_*.html을 직접 고치지 마세요. 다음 조립 때 원본 내용으로 덮어씁니다.
//       admin.html·admin_login.html·admin_accounts.html·admin_security.html은 틀이 달라 이 스크립트 대상이 아닙니다.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const prototype_dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const source_dir = join(prototype_dir, "admin_src");
const title_suffix = " · 천승 QR";
const generated_notice = "<!-- 자동 생성 파일: admin_src/ 원본을 고친 뒤 npm run build:admin 으로 다시 만드세요. 이 파일을 직접 고치면 덮어써집니다. -->";

function read_text(path) {
	return readFileSync(path, "utf8");
}

// 화면에 보일 섹션 하나에만 screen_only 클래스를 붙입니다(js/admin.js·css/components/admin.css가 나머지를 숨김).
function mark_screen_section(section_html, section_id) {
	const open_tag_pattern = new RegExp(`<section\\b[^>]*\\bid="${section_id}"[^>]*>`);
	const open_tag = section_html.match(open_tag_pattern);
	if (!open_tag) throw new Error(`섹션 ${section_id}의 <section id="${section_id}"> 여는 태그를 찾지 못했습니다.`);
	const marked = /\bclass="/.test(open_tag[0])
		? open_tag[0].replace(/\bclass="([^"]*)"/, (whole, value) => `class="${value} screen_only"`)
		: open_tag[0].replace(/>$/, ' class="screen_only">');
	return section_html.replace(open_tag[0], () => marked);
}

function fill(template, values) {
	return template.replace(/\{\{(\w+)\}\}/g, (whole, key) => {
		if (!(key in values)) throw new Error(`layout.html의 {{${key}}} 값이 없습니다.`);
		return values[key];
	});
}

function build_pages() {
	const layout = read_text(join(source_dir, "layout.html"));
	const { section_order, pages } = JSON.parse(read_text(join(source_dir, "pages.json")));
	const sections = new Map(section_order.map((id) => {
		const path = join(source_dir, "sections", `${id}.html`);
		if (!existsSync(path)) throw new Error(`섹션 원본이 없습니다: admin_src/sections/${id}.html`);
		return [id, read_text(path).replace(/\n$/, "")];
	}));
	return pages.map((page) => {
		if (!sections.has(page.screen)) throw new Error(`${page.file}: 화면 섹션 ${page.screen}이(가) section_order에 없습니다.`);
		const body = section_order
			.map((id) => (id === page.screen ? mark_screen_section(sections.get(id), id) : sections.get(id)))
			.join("\n\n");
		const [back_href, back_label] = page.back ?? ["admin.html", "출석 관리"];
		const html = fill(layout, {
			back_href,
			back_label,
			title: page.title + title_suffix,
			screen: page.screen,
			heading: page.heading,
			lead: page.lead,
			sections: body,
			generated_notice
		});
		return { file: page.file, html };
	});
}

const check_only = process.argv.includes("--check");
const stale = [];
for (const { file, html } of build_pages()) {
	const target = join(prototype_dir, file);
	const current = existsSync(target) ? read_text(target) : "";
	if (current === html) continue;
	if (check_only) stale.push(file);
	else writeFileSync(target, html);
}
if (check_only && stale.length) {
	console.error(`admin_src 원본과 다른 관리자 화면 ${stale.length}개: ${stale.join(", ")}\n→ admin_src/를 고친 뒤 npm run build:admin을 실행하세요.`);
	process.exit(1);
}
console.log(check_only ? "관리자 화면이 원본과 같습니다." : "관리자 화면을 원본으로 다시 만들었습니다.");
