/* 새 알림 배지·도장 함께 쓰기·장소 QR 고르기·생년월일 8자리·뒤로 단추·기기별 모양을 시연 로그인으로 봅니다.
   실행(FFWPU_QR_Check 폴더): node prototype/tests/requests-smoke.mjs [그림을 담을 폴더]
   TEST_ONLY="이름,이름"이면 그 부분만 돌립니다. */
import { chromium } from "playwright";
import { base_path, prepare_context, start_site, stop_site } from "./test_site.mjs";

const shots = process.argv[2];
const site = await start_site();
const browser = await chromium.launch();
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36";
const android = "Mozilla/5.0 (Linux; Android 16; SM-S948N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Mobile Safari/537.36";
const errors = [];
let fails = 0;
function check(name, is_ok, detail = "") {
	console.log(is_ok ? "PASS" : "FAIL", name, is_ok ? "" : JSON.stringify(detail));
	if (!is_ok) fails += 1;
}
async function open_context(user_agent, width, height, has_touch = true) {
	const context = await browser.newContext({ userAgent: user_agent, viewport: { width, height }, hasTouch: has_touch, locale: "ko-KR", timezoneId: "Asia/Seoul", serviceWorkers: "block" });
	await prepare_context(context);
	context.setDefaultTimeout(6000);
	context.show = async (url, shot) => {
		const page = await context.newPage();
		page.on("pageerror", (error) => errors.push(url + " " + error.message));
		await page.goto(site + base_path + url);
		await page.waitForTimeout(500);
		if (shots && shot) await page.screenshot({ path: `${shots}/${shot}.png` });
		return page;
	};
	return context;
}
async function section(name, run) {
	if (process.env.TEST_ONLY && !process.env.TEST_ONLY.split(",").includes(name)) return;
	try { await run(); } catch (error) { check(name, false, error.message.slice(0, 300)); }
}

await Promise.all([
	section("기기별 모양", async () => {
		for (const [name, agent, touch, expected] of [["아이폰", iphone, true, "apple"], ["아이패드", mac, true, "apple"], ["맥", mac, false, "mac"], ["윈도", windows, false, "one_ui"], ["터치 윈도", windows, true, "one_ui"], ["안드로이드", android, true, "one_ui"]]) {
			const context = await open_context(agent, 1280, 800, touch);
			const page = await context.show("admin.html", "rq_home_" + name);
			const design = await page.evaluate(() => document.documentElement.dataset.design || "apple");
			check(`${name}: ${expected}`, design === expected, design);
			await context.close();
		}
	}),
	section("뒤로 단추와 배지", async () => {
		const context = await open_context(iphone, 390, 844);
		for (const url of ["admin_stamp.html", "scanner.html?screen=queue", "settings_language.html?app=member", "field_place.html"]) {
			const page = await context.show(url);
			const box = await page.locator(".header_inner > .settings_back").boundingBox();
			check("뒤로 단추가 머리글 왼쪽: " + url, box && box.x < 20 && box.y < 20 && box.width === 44, box);
		}
		const scan = await context.show("scanner.html");
		check("스캔 첫 화면에는 뒤로 단추 없음", !(await scan.locator(".settings_back").isVisible()));
		const page = await context.show("admin.html", "rq_badge_iphone");
		const expected = await page.evaluate(() => menu_badge_counts());
		const shown = await page.evaluate(() => [...document.querySelectorAll(".settings_item .menu_badge")].map((node) => node.closest("a").getAttribute("href") + "=" + node.innerText.replace(/\D/g, "")));
		check("승인 대기 배지", expected["admin_newcomer.html"] > 0 && shown.includes("admin_newcomer.html=" + expected["admin_newcomer.html"]), { expected, shown });
		check("심방 줄 없음", (await page.locator('a[href="admin_visit.html"]').count()) === 0);
		const link = page.locator('.settings_item[href="admin_newcomer.html"]');
		check("배지 읽는 이름", /확인할 일 \d+건/.test(await link.evaluate((node) => node.textContent)), await link.textContent());
		await context.close();
	}),
	section("도장", async () => {
		const context = await open_context(iphone, 390, 844);
		const admin = await context.show("admin_stamp.html", "rq_stamp");
		await admin.fill("#stamp_name", "성가대 도장");
		await admin.locator("#stamp_form button[type=submit]").click();
		await admin.waitForTimeout(300);
		check("도장 추가", (await admin.locator("#stamp_list").innerText()).includes("성가대 도장"));
		const event_page = await context.show("admin_event.html", "rq_event");
		check("행사에서도 고름", (await event_page.locator("#event_stamp").innerText()).includes("성가대 도장"));
		await event_page.locator("#event_list select").first().selectOption("ffwpu");
		const calendar = await context.show("calendar.html");
		const choices = () => calendar.evaluate(() => [...document.querySelectorAll('input[name="stamp_shape"], .stamp_choice input')].map((node) => node.value));
		const before = await choices();
		const used = await calendar.evaluate(() => church_stamps(false).used);
		const added = await calendar.evaluate(() => church_stamps(false).list.find((stamp) => stamp.name === "성가대 도장").id);
		check("식구님도 고름", before.includes(added), before);
		check("행사 도장은 안 보임", used.length > 0 && used.every((id) => !before.includes(id)), { used, before });
		if (shots) await calendar.screenshot({ path: `${shots}/rq_calendar.png`, fullPage: true });
		await context.close();
	}),
	section("장소 QR", async () => {
		const context = await open_context(iphone, 390, 844);
		const page = await context.show("field_place.html", "rq_place");
		check("장소 고르기가 늘 보임", await page.locator("#place_pick").isVisible());
		await page.click("#place_add_link");
		await page.waitForURL(/admin_place/);
		await page.waitForTimeout(400);
		await page.fill("#place_name", "별관 시험실");
		await page.click("#place_submit_button");
		await page.waitForURL(/field_place\.html\?place=/);
		await page.waitForTimeout(500);
		check("추가한 장소가 골라짐", (await page.locator("#place_pick option:checked").innerText()).includes("별관 시험실"));
		await context.close();
	}),
	section("행사 묶음과 시각", async () => {
		/* 서버처럼 답하는 가짜 서버: 일정을 기억하고, 요일마다 하나씩 둡니다. */
		const context = await open_context(iphone, 390, 844);
		let schedules = [], events = [], count = 0, slow = 0;
		await context.addInitScript(() => sessionStorage.setItem("ffwpu_admin_session", JSON.stringify({ mode: "server", token: "test", expires_at: new Date(Date.now() + 3600000).toISOString(), last_ping: Date.now(), last_active: Date.now(), admin: { display_name: "시험", role: "owner", email: "" } })));
		await context.route("https://ffwpu-qr-check-api.grape4842.workers.dev/**", async (route) => {
			const request = route.request(), path = new URL(request.url()).pathname, method = request.method();
			const body = request.postData() ? JSON.parse(request.postData()) : {};
			let answer = { ok: true };
			if (path === "/api/admin/schedules") {
				const row = { grace_before_min: 60, grace_after_min: 30, companion_group: null, ...body, id: body.id || "s" + (count += 1) };
				schedules = schedules.filter((one) => one.id !== row.id).concat(row);
			} else if (path.startsWith("/api/admin/schedules/")) schedules = schedules.filter((one) => one.id !== path.split("/").pop());
			else if (path === "/api/admin/events" && method === "POST") events.push({ ...body, id: "e" + (count += 1), schedule_id: null });
			else if (path === "/api/public/org") answer = { schedules, events };
			else if (path === "/api/admin/bootstrap") {
				answer = structuredClone({ organization: { name: "시험", field_schemas: [], stamp_designs: [] }, visitors: [], devices: [], events, logs: [], consents: [], audit_logs: [], schedules, places: [], scanner_devices: [], cancel_requests: [], request_count: 2, admin_visitor_ids: [], current_admin: { id: "a", display_name: "시험", role: "owner", email: "" } });
				if (slow) await new Promise((done) => setTimeout(done, slow));
			}
			await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: method === "OPTIONS" ? "" : JSON.stringify(answer) });
		});
		const page = await context.show("admin_event.html");
		await page.waitForTimeout(600);
		const titles = () => page.locator("#event_list > li").evaluateAll((items) => items.map((item) => item.innerText.replace(/\s+/g, " ")));
		const pick = async (id, value) => { await page.selectOption(`#${id}_hour`, value.slice(0, 2)); await page.selectOption(`#${id}_minute`, value.slice(3)); };
		await page.fill("#event_name", "새벽 기도회");
		await page.fill("#event_date", "2030-01-07");
		await page.selectOption("#event_repeat", "weekly");
		for (const day of [1, 3, 5]) await page.locator(`input[name=event_weekday][value="${day}"]`).check({ force: true });
		await pick("event_time", "05:30");
		await pick("event_end_time", "06:10");
		if (shots) await page.screenshot({ path: `${shots}/rq_event_form.png`, fullPage: true });
		slow = 400;
		await page.click("#event_submit_button");
		await page.evaluate(() => new Promise((done) => setTimeout(() => { admin_load_server_data(); done(); }, 500)));
		await page.waitForTimeout(1500);
		slow = 0;
		let list = await titles();
		check("새로고침 없이 한 줄로 보임", schedules.length === 3 && list.length === 1 && /월요일·수요일·금요일/.test(list[0]), { list, count: schedules.length });
		const ids = schedules.map((one) => one.id);
		await page.locator("#event_list .row_button", { hasText: "수정" }).first().click();
		check("수정 양식에 요일이 모두 체크됨", (await page.locator("input[name=event_weekday]:checked").count()) === 3 && (await page.inputValue("#event_time")) === "05:30" && (await page.inputValue("#event_end_time")) === "06:10");
		await page.fill("#event_name", "새벽 정성");
		await page.locator('input[name=event_weekday][value="5"]').evaluate((box) => box.click());
		await page.locator('input[name=event_weekday][value="2"]').evaluate((box) => box.click());
		await page.locator('input[name=event_weekday][value="4"]').evaluate((box) => box.click());
		await pick("event_time", "05:00");
		await page.click("#event_submit_button");
		await page.waitForTimeout(900);
		list = await titles();
		check("여러 요일이 한 번에 고쳐짐", list.length === 1 && schedules.length === 4 && schedules.every((one) => one.name === "새벽 정성" && one.start_time === "05:00") && [1, 2, 3, 4].every((day) => schedules.some((one) => one.weekday === day)) && ids.every((id) => schedules.some((one) => one.id === id)), { list, schedules });
		const scanner = await context.show("scanner.html");
		const scan_list = () => scanner.locator("#event_select option").allInnerTexts();
		check("스캐너에도 한 줄", (await scan_list()).filter((text) => text.includes("새벽 정성")).length === 1, await scan_list());
		events.push({ id: "late", name: "늦게 넣은 행사", starts_at: new Date(Date.now() + 7200000).toISOString(), ends_at: null, place_id: null, stamp_id: null, schedule_id: null });
		await scanner.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
		await scanner.waitForTimeout(500);
		check("스캐너 목록도 새로고침 없이 갱신", (await scan_list()).some((text) => text.includes("늦게 넣은 행사")), await scan_list());
		await page.locator("#event_list .row_button_danger").first().click();
		await page.locator("dialog[open] button", { hasText: "일정 삭제하기" }).click();
		await page.waitForTimeout(700);
		check("한 번에 삭제", schedules.length === 0, schedules);
		const today = await page.evaluate(() => {
			const now = new Date(), two = (n) => String(n).padStart(2, "0");
			const date = document.getElementById("event_date");
			date.value = now.getFullYear() + "-" + two(now.getMonth() + 1) + "-" + two(now.getDate());
			date.dispatchEvent(new Event("change", { bubbles: true }));
			return { hour: now.getHours(), hours: [...document.getElementById("event_time_hour").options].slice(1).map((one) => +one.value), minutes: [...document.getElementById("event_time_minute").options].map((one) => one.value).join() };
		});
		check("오늘은 다음 정각부터 5분 단위", (today.hour === 23 ? !today.hours.length : today.hours[0] === today.hour + 1) && today.minutes === "00,05,10,15,20,25,30,35,40,45,50,55", today);
		await context.close();
	}),
	section("부서 직접 입력", async () => {
		const context = await open_context(iphone, 390, 844);
		const page = await context.show("profile.html");
		await page.waitForTimeout(500);
		await page.selectOption("#profile_group", "other");
		await page.fill("#profile_group_name", "성가대");
		check("부서를 직접 적음", (await page.evaluate(() => read_group_fields("profile").f_group)) === "성가대");
		check("적은 부서를 다시 보여 줌", await page.evaluate(() => { mount_group_fields("profile", "성가대", "", "", ""); return read_group_fields("profile").f_group === "성가대" && document.querySelectorAll("#profile_group_name").length === 1; }));
		check("교회도 그대로", await page.evaluate(() => { const box = document.getElementById("profile_church_box"); const before = read_church("profile_church"); const pick = document.getElementById("profile_church"); pick.value = "other"; pick.dispatchEvent(new Event("change")); document.getElementById("profile_church_name").value = "가나 교회"; return Boolean(box) && before !== null && read_church("profile_church") === "가나 교회"; }));
		await context.close();
	}),
	section("직함", async () => {
		const context = await open_context(iphone, 390, 844);
		const page = await context.show("admin_register.html");
		await page.waitForTimeout(400);
		check("직함은 숨어 있음", !(await page.locator("#register_position").isVisible()));
		await page.locator("#register_position_on").check({ force: true });
		const names = await page.locator("#register_position option").allInnerTexts();
		check("공직자면 직함 목록", (await page.locator("#register_position").isVisible()) && ["교구장", "교회장", "사무장", "총무", "간사", "교사", "효짱", "헌수생", "직접 입력"].every((name) => names.includes(name)), names);
		await page.selectOption("#register_position", "other");
		await page.fill("#register_position_name", "구역장");
		await page.locator("#register_position_name").scrollIntoViewIfNeeded();
		if (shots) await page.screenshot({ path: `${shots}/rq_position.png` });
		const accounts = await context.show("admin_accounts.html");
		const name = await accounts.evaluate(() => {
			const one = get_state().visitors.find((v) => v.approval_status === "approved" && !v.deleted_at && !is_tester(v));
			update_visitor(one.id, { f_position: "헌수생" });
			return one.name;
		});
		await accounts.fill("#member_search", name);
		await accounts.locator("input[name=member_id]").first().check({ force: true });
		check("헌수생은 스캐너만 고름", await accounts.evaluate(() => document.querySelector("input[name=account_role]:checked").value === "scanner" && document.querySelectorAll("input[name=account_role]:disabled").length === 2));
		await context.close();
	}),
	section("생년월일", async () => {
		const context = await open_context(iphone, 390, 844);
		const page = await context.show("register.html", "rq_register");
		const result = await page.evaluate(() => {
			const input = document.getElementById("new_birth");
			const read = (value) => { input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); return [birth_value(input), is_birth_invalid(input)]; };
			return { good: read("19900305"), dashed: read("1990-03-05"), wrong: read("19901340"), short: read("199003"), future: read("20991231"), empty: read("") };
		});
		check("8자리 숫자", result.good[0] === "1990-03-05" && result.dashed[0] === "1990-03-05", result);
		check("잘못된 날짜 막음", ["wrong", "short", "future"].every((key) => result[key][0] === "" && result[key][1]) && !result.empty[1], result);
		for (const url of ["account_find.html", "profile.html", "scanner.html?screen=register", "server_setup.html", "admin_register.html"]) {
			const other = await context.show(url, "rq_birth_" + url.split(/[.?]/)[0]);
			check("생년월일 칸이 숫자 입력: " + url, (await other.evaluate(() => [...document.querySelectorAll("[data-birth-input], input[id$=birth_date]")].map((node) => node.type + node.inputMode).join())).startsWith("textnumeric"));
		}
		await context.close();
	}),
	section("소속과 보호자", async () => {
		const context = await open_context(iphone, 390, 844);
		const year = new Date().getFullYear();
		for (const [url, id, group, birth] of [["register.html", "new_guardian", "new", "new_birth"], ["admin_register.html", "register_guardian", "register_member", "register_birth_date"]]) {
			const page = await context.show(url);
			check("부서·구역·식구 여부·축복 자리: " + url, (await page.locator(`#${group}_group`).count()) === 1 && (await page.locator(`#${group}_blessing_choices input`).count()) > 1);
			await page.fill("#" + birth, "19900305");
			check("어른은 보호자 칸 없음: " + url, !(await page.locator(`#${id}_box`).isVisible()));
			await page.fill("#" + birth, `${year - 8}0305`);
			check("14세 미만은 보호자 칸: " + url, await page.locator(`#${id}_box`).isVisible());
			check("빈 보호자는 막음: " + url, await page.evaluate((key) => read_guardian(key) === false && document.activeElement.id === key + "_name", id));
			await page.fill(`#${id}_name`, "김보호");
			await page.fill(`#${id}_phone`, "010-1234-5678");
			await page.selectOption(`#${id}_relation`, "어머니");
			await page.locator(`#${id}_consent`).check({ force: true });
			check("다 적으면 통과: " + url, (await page.evaluate((key) => read_guardian(key).relation, id)) === "어머니");
			await page.locator(`#${id}_box`).scrollIntoViewIfNeeded();
			if (shots) await page.screenshot({ path: `${shots}/rq_guardian_${url.split(".")[0]}.png`, fullPage: true });
		}
		const scanner = await context.show("scanner.html?screen=register");
		check("현장 등록에도 같은 칸", (await scanner.locator("#register_guardian_box").count()) === 1 && (await scanner.locator("#register_group").count()) === 1);
		const profile = await context.show("profile.html");
		check("내 정보 수정에도 같은 칸", (await profile.locator("#profile_group").count()) === 1);
		await context.close();
	}),
	section("화면용 장소 QR", async () => {
		const context = await open_context(iphone, 820, 1180);
		const page = await context.show("admin_place.html");
		await page.fill("#place_name", "입구 태블릿");
		await page.locator("#place_kind_screen").check({ force: true });
		if (shots) await page.screenshot({ path: `${shots}/rq_place_form.png`, fullPage: true });
		await page.click("#place_submit_button"); // 저장하면 그 장소의 QR 화면으로 갑니다.
		await page.waitForURL(/field_place/);
		await page.waitForLoadState("load");
		const place = await page.evaluate(() => load_schedule().places.find((item) => item.name === "입구 태블릿"));
		check("화면용으로 저장", place && place.rotating_qr === true, place);
		const poster = await context.show("field_place.html?place=" + place.id);
		await poster.selectOption("#place_pick", place.id);
		check("화면용은 인쇄 대신 화면 열기", (await poster.locator("#place_screen_link").isVisible()) && !(await poster.locator("#place_print").isVisible()) && !(await poster.locator("#place_poster").isVisible()));
		if (shots) await poster.screenshot({ path: `${shots}/rq_place_screen_panel.png`, fullPage: true });
		for (const [name, width, height] of [["세로", 820, 1180], ["가로", 1180, 820]]) {
			const kiosk = await context.newPage();
			kiosk.on("pageerror", (error) => errors.push("place_screen " + error.message));
			await kiosk.setViewportSize({ width, height });
			await kiosk.goto(site + base_path + "place_screen.html?place=" + place.id);
			await kiosk.waitForTimeout(700);
			const size = await kiosk.evaluate(() => { const box = document.getElementById("place_qr").getBoundingClientRect(); return { width: box.width, bottom: box.bottom, wide: document.documentElement.scrollWidth - innerWidth, tall: document.documentElement.scrollHeight - innerHeight }; });
			check("입구 화면이 한 화면에 들어옴: " + name, size.width > 300 && size.wide <= 0 && size.tall <= 1, size);
			if (shots) await kiosk.screenshot({ path: `${shots}/rq_kiosk_${name}.png` });
		}
		const lost = await context.show("place_screen.html");
		check("주소가 없으면 안내만", (await lost.locator("#place_screen_status").isVisible()) && !(await lost.locator("#place_poster").isVisible()));
		const code = await lost.evaluate(async () => { await new Promise((done) => { const node = document.createElement("script"); node.src = "js/qr_reader.js"; node.onload = done; document.head.append(node); });
			const url = place_checkin_url("abc", "0123456789"); return [qr_reader.place_id(url), qr_reader.place_code(url), qr_reader.place_code("QRCHECK:PLACE:abc:0123456789"), qr_reader.place_code(place_checkin_url("abc"))]; });
		check("QR에서 장소와 확인 값을 읽음", code.join() === "abc,0123456789,0123456789,", code);
		await context.close();
	})
]);
check("화면 오류 없음", errors.length === 0, errors);
await browser.close();
stop_site();
process.exit(fails ? 1 : 0);
