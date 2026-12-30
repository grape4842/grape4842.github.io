/* 화면 점검들이 함께 쓰는 것: 저장소를 내보내는 작은 서버, 시연 로그인, 운영 API 대신 하는 답 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

/* ../../root/*.css 를 읽으려면 저장소 최상위를 내보내야 합니다. */
const site_root = resolve(process.cwd(), "..");
export const base_path = "/FFWPU_QR_Check/prototype/";
const mime_types = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".woff2": "font/woff2"
};

const server = createServer(async (request, response) => {
	try {
		const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
		const file = resolve(site_root, "." + pathname);
		if (!file.startsWith(site_root + sep)) {
			response.writeHead(403).end("Forbidden");
			return;
		}
		const body = await readFile(file);
		response.writeHead(200, { "content-type": mime_types[extname(file)] || "application/octet-stream" });
		response.end(body);
	} catch {
		response.writeHead(404).end("Not found");
	}
});

/* 관리자·현장 화면은 로그인 게이트가 있으므로 시연 세션으로 엽니다. */
function start_demo_session() {
	try {
		sessionStorage.setItem("ffwpu_admin_session", JSON.stringify({
			mode: "demo",
			admin: { display_name: "시연 관리자", role: "owner", email: "" },
			last_active: Date.now()
		}));
	} catch (error) {}
}

export async function prepare_context(context) {
	await context.addInitScript(start_demo_session);
	/* 운영 API는 허용된 출처(github.io)만 받으므로 로컬·CI에서는 거절됩니다.
	   네트워크에 기대지 않도록 API는 '서버 점검 중'(503)으로 대신 답해, 화면이 서버 없이도 오류 없이 도는지 봅니다. */
	await context.route("https://ffwpu-qr-check-api.grape4842.workers.dev/**", (route) => route.fulfill({
		status: 503,
		contentType: "application/json",
		headers: { "access-control-allow-origin": "*" },
		body: JSON.stringify({ error: { code: "OFFLINE", message: "점검용 응답" } })
	}));
}

export async function start_site() {
	await new Promise((resolve_listen, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolve_listen);
	});
	return `http://127.0.0.1:${server.address().port}`;
}

export function stop_site() {
	server.close();
}
