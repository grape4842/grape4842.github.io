// 인터넷이 없거나 느려도 내 출석 QR이 열리게 화면 파일을 휴대폰에 저장합니다(서비스 워커).
// - 늘 새 파일을 먼저 받습니다. 못 받거나 2.5초 넘게 걸릴 때만 저장해 둔 파일을 씁니다(고친 내용이 늦게 보이지 않게).
// - 저장하는 것은 화면 파일(html·css·js·그림·글꼴)뿐입니다. 서버 응답과 개인정보는 저장하지 않습니다.
//   내 QR 정보는 지금처럼 js/member_server.js가 이 휴대폰에 저장한 것을 씁니다.
// - 주소의 ? 뒤(로그인 코드 등)는 저장하지 않습니다.
// - 관리자·스캐너 화면은 서버가 있어야 하므로 다루지 않습니다.
const cache_name = "ffwpu_qr_check_files_v1";
const slow_network_ms = 2500;
const scope_url = new URL("./", self.location.href);
const site_url = new URL("../../", scope_url);
const home_page = new URL("visitor.html", scope_url).href;
const first_pages = ["index.html", "visitor.html", "calendar.html", "settings.html", "home_screen.html"];
/* 한 번 느리면 30초 동안은 기다리지 않고 저장된 파일을 바로 씁니다(파일마다 2.5초씩 쌓이지 않게). */
let slow_until = 0;
const online_only_page = /\/(admin|field|scanner|server_setup|demo)[^/]*$/;

function file_key(url) {
	const clean = new URL(url);
	clean.search = "";
	clean.hash = "";
	return clean.href;
}
function is_cdn(url) {
	return url.origin === "https://cdn.jsdelivr.net";
}
function is_screen_file(url) {
	if (is_cdn(url)) return true;
	return url.origin === self.location.origin
		&& [scope_url.pathname, site_url.pathname + "root/", site_url.pathname + "font/"].some((path) => url.pathname.startsWith(path));
}
function is_font(url) {
	return /\.(woff2?|ttf|otf)$/.test(url.pathname);
}

async function save_file(cache, key, response) {
	if (response.ok && !response.redirected && response.type !== "opaque") await cache.put(key, response.clone());
	return response;
}
async function add_file(cache, url) {
	const key = file_key(url);
	const response = await fetch(url, is_cdn(new URL(url)) ? { mode: "cors", credentials: "omit" } : { cache: "no-cache" });
	await save_file(cache, key, response);
	return response;
}

/* 첫 저장: 화면마다 쓰는 css·js·그림을 파일에서 직접 찾아, 파일이 늘어도 목록을 고칠 필요가 없습니다. */
async function save_first_pages() {
	const cache = await caches.open(cache_name);
	const files = new Set();
	const css_url = new URL("css/app.css", scope_url).href;
	await Promise.all(first_pages.map(async (page) => {
		const page_url = new URL(page, scope_url).href;
		const response = await add_file(cache, page_url);
		if (!response.ok) throw new Error(page);
		for (const match of (await response.text()).matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)="([^"#?]+)"/g)) {
			const url = new URL(match[1], page_url);
			if (is_screen_file(url)) files.add(url.href);
		}
	}));
	files.add(new URL("img/logo_church.png", scope_url).href);
	const css = await (await fetch(css_url, { cache: "no-cache" })).text();
	for (const match of css.matchAll(/@import url\("([^"]+)"\)/g)) files.add(new URL(match[1], css_url).href);
	const results = await Promise.all([...files].map((url) => add_file(cache, url)));
	if (results.some((response) => !response.ok)) throw new Error("screen files");
}

self.addEventListener("install", (event) => {
	self.skipWaiting();
	event.waitUntil(save_first_pages());
});
self.addEventListener("activate", (event) => {
	event.waitUntil((async () => {
		for (const name of await caches.keys()) {
			if (name.startsWith("ffwpu_qr_check_files_") && name !== cache_name) await caches.delete(name);
		}
		await self.clients.claim();
	})());
});

/* 화면이 실제로 쓴 글꼴·그림도 저장합니다(js/home_app.js가 목록을 보냅니다). */
self.addEventListener("message", (event) => {
	if (!event.data || event.data.type !== "save_files" || !Array.isArray(event.data.urls)) return;
	event.waitUntil((async () => {
		const cache = await caches.open(cache_name);
		await Promise.allSettled(event.data.urls.slice(0, 300).map(async (text) => {
			const url = new URL(text);
			if (!is_screen_file(url) || online_only_page.test(url.pathname)) return;
			if (!(await cache.match(file_key(url)))) await add_file(cache, url.href);
		}));
	})());
});

async function answer(event, url) {
	const cache = await caches.open(cache_name);
	const key = file_key(url);
	const saved = await cache.match(key, { ignoreVary: true });
	if (saved && is_font(url)) return saved;
	const from_network = fetch(is_cdn(url) ? new Request(url.href, { mode: "cors", credentials: "omit" }) : event.request)
		.then((response) => save_file(cache, key, response));
	event.waitUntil(from_network.catch(() => {}));
	if (!saved) {
		try {
			return await from_network;
		} catch (error) {
			/* 저장해 두지 않은 식구님 화면을 인터넷 없이 열면 내 QR로 보냅니다. */
			if (event.request.mode === "navigate" && await cache.match(home_page)) return Response.redirect(home_page);
			throw error;
		}
	}
	if (Date.now() < slow_until) return saved;
	let timer = 0;
	const wait = new Promise((resolve) => {
		timer = setTimeout(() => {
			slow_until = Date.now() + 30000;
			resolve(saved);
		}, slow_network_ms);
	});
	const fresh = from_network.then((response) => response.status >= 500 ? saved : response, () => saved).finally(() => clearTimeout(timer));
	return Promise.race([fresh, wait]);
}

self.addEventListener("fetch", (event) => {
	const request = event.request;
	if (request.method !== "GET" || request.headers.has("range")) return;
	const url = new URL(request.url);
	if (!is_screen_file(url)) return;
	if (request.mode === "navigate" && online_only_page.test(url.pathname)) return;
	event.respondWith(answer(event, url));
});

/* 승인 알림: 서버(server/src/notices.ts)가 보낸 문구를 그대로 띄웁니다. 누르면 해당 화면을 엽니다. */
self.addEventListener("push", (event) => {
	let notice = {};
	try { notice = event.data.json(); } catch (error) { /* 내용을 못 읽어도 알림은 띄워야 합니다(브라우저 규칙) */ }
	event.waitUntil(self.registration.showNotification(notice.title || "천승 QR", {
		body: notice.body || "",
		tag: notice.tag || "notice",
		icon: new URL("img/favicon_192.png", scope_url).href,
		data: { page: ["admin_newcomer.html", "admin_change.html"].includes(notice.page) ? notice.page : "visitor.html" }
	}));
});
self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const page = new URL(event.notification.data.page, scope_url).href;
	event.waitUntil(self.clients.matchAll({ type: "window" }).then((windows) => {
		const opened = windows.find((item) => file_key(item.url) === page);
		return opened ? opened.focus() : self.clients.openWindow(page);
	}));
});
