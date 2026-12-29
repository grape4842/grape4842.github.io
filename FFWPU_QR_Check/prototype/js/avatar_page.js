// 프로필 그림 고르기(profile_icon.html). 관리자 승인 없이 저장하는 즉시 바뀝니다.
// 고를 수 있는 그림은 서버(/api/pass/me/avatar)가 알려 줍니다. 시연 중에는 기본 그림만 쓰고 이 브라우저에만 남깁니다.
var avatar_page_i18n = {
	"ko": {"pi_lead": "그림과 배경색을 고르고 저장하면 바로 바뀝니다. 가족, 담당자, 입구의 환영 화면에 보입니다.", "pi_icon": "그림", "pi_icon_color": "기호 색", "pi_auto": "자동", "pi_icon_color_hint": "배경색과 잘 구분되지 않는 색은 흐리게 보이며 고를 수 없습니다. 관리자가 올린 그림에는 적용되지 않습니다.", "pi_icon_color_reset": "배경색과 구분되지 않아 기호 색을 자동으로 바꿨습니다.", "pi_color_named": "이름이 있는 색", "pi_color_pure": "순수한 색", "pi_color": "배경색", "pi_save": "저장하기", "pi_letter": "이름 첫 글자", "pi_basic_color": "기본 색", "pi_saved": "프로필 그림을 바꿨습니다.", "pi_i_star": "별", "pi_i_heart": "하트", "pi_i_sun": "해", "pi_i_moon": "달", "pi_i_cloud": "구름", "pi_i_tree": "나무", "pi_i_drop": "물방울", "pi_i_music": "음악", "pi_i_book": "책", "pi_i_umbrella": "우산", "pi_i_airplane": "비행기", "pi_i_paw": "발바닥", "pi_i_rose": "장미", "pi_i_narcissus": "수선화", "pi_i_lily": "백합", "pi_i_azalea": "어젤리아", "pi_i_family-mark": "가정연합 마크", "pi_i_cheonilguk-mark": "천일국 마크", "pi_i_tongil-mark": "통일 마크"},
	"en": {"pi_lead": "Choose a picture and a background color, then save. Your family, staff, and the welcome screen at the entrance will show it right away.", "pi_icon": "Picture", "pi_icon_color": "Symbol color", "pi_auto": "Automatic", "pi_icon_color_hint": "Colors that are hard to see on the background are dimmed and cannot be chosen. Uploaded pictures keep their own colors.", "pi_icon_color_reset": "The symbol color was hard to see on this background, so it is now automatic.", "pi_color_named": "Named colors", "pi_color_pure": "Pure colors", "pi_color": "Background color", "pi_save": "Save", "pi_letter": "First letter of your name", "pi_basic_color": "Default color", "pi_saved": "Your profile picture has been changed.", "pi_i_star": "Star", "pi_i_heart": "Heart", "pi_i_sun": "Sun", "pi_i_moon": "Moon", "pi_i_cloud": "Cloud", "pi_i_tree": "Tree", "pi_i_drop": "Drop", "pi_i_music": "Music", "pi_i_book": "Book", "pi_i_umbrella": "Umbrella", "pi_i_airplane": "Airplane", "pi_i_paw": "Paw", "pi_i_rose": "Rose", "pi_i_narcissus": "Daffodil", "pi_i_lily": "Lily", "pi_i_azalea": "Azalea", "pi_i_family-mark": "Family Federation symbol", "pi_i_cheonilguk-mark": "Cheon Il Guk symbol", "pi_i_tongil-mark": "Unification symbol"},
	"ja": {"pi_lead": "絵と背景色を選んで保存すると、すぐに変わります。ご家族、担当者、入口の歓迎画面に表示されます。", "pi_icon": "絵", "pi_icon_color": "記号の色", "pi_auto": "自動", "pi_icon_color_hint": "背景色と見分けにくい色は薄く表示され、選べません。アップロードされた絵には適用されません。", "pi_icon_color_reset": "背景色と見分けにくいため、記号の色を自動にしました。", "pi_color_named": "名前のある色", "pi_color_pure": "純色", "pi_color": "背景色", "pi_save": "保存", "pi_letter": "名前の最初の文字", "pi_basic_color": "基本の色", "pi_saved": "プロフィールの絵を変更しました。", "pi_i_star": "星", "pi_i_heart": "ハート", "pi_i_sun": "太陽", "pi_i_moon": "月", "pi_i_cloud": "雲", "pi_i_tree": "木", "pi_i_drop": "しずく", "pi_i_music": "音楽", "pi_i_book": "本", "pi_i_umbrella": "傘", "pi_i_airplane": "飛行機", "pi_i_paw": "足あと", "pi_i_rose": "バラ", "pi_i_narcissus": "水仙", "pi_i_lily": "ユリ", "pi_i_azalea": "アザレア", "pi_i_family-mark": "家庭連合マーク", "pi_i_cheonilguk-mark": "天一国マーク", "pi_i_tongil-mark": "統一マーク"},
	"zh-TW": {"pi_lead": "選擇圖示和背景色並儲存後會立即更換。家人、負責人和入口的歡迎畫面都會顯示。", "pi_icon": "圖示", "pi_icon_color": "符號顏色", "pi_auto": "自動", "pi_icon_color_hint": "與背景色難以區分的顏色會變淡，無法選擇。上傳的圖片不適用。", "pi_icon_color_reset": "因與背景色難以區分，符號顏色已改為自動。", "pi_color_named": "有名稱的顏色", "pi_color_pure": "純色", "pi_color": "背景色", "pi_save": "儲存", "pi_letter": "姓名的第一個字", "pi_basic_color": "預設顏色", "pi_saved": "已更換個人圖示。", "pi_i_star": "星星", "pi_i_heart": "愛心", "pi_i_sun": "太陽", "pi_i_moon": "月亮", "pi_i_cloud": "雲朵", "pi_i_tree": "樹木", "pi_i_drop": "水滴", "pi_i_music": "音樂", "pi_i_book": "書本", "pi_i_umbrella": "雨傘", "pi_i_airplane": "飛機", "pi_i_paw": "腳印", "pi_i_rose": "玫瑰", "pi_i_narcissus": "水仙", "pi_i_lily": "百合", "pi_i_azalea": "西洋杜鵑", "pi_i_family-mark": "家庭聯合標誌", "pi_i_cheonilguk-mark": "天一國標誌", "pi_i_tongil-mark": "統一標誌"},
	"zh-CN": {"pi_lead": "选择图标和背景色并保存后会立即更换。家人、负责人和入口的欢迎画面都会显示。", "pi_icon": "图标", "pi_icon_color": "符号颜色", "pi_auto": "自动", "pi_icon_color_hint": "与背景色难以区分的颜色会变淡，无法选择。上传的图片不适用。", "pi_icon_color_reset": "因与背景色难以区分，符号颜色已改为自动。", "pi_color_named": "有名称的颜色", "pi_color_pure": "纯色", "pi_color": "背景色", "pi_save": "保存", "pi_letter": "姓名的第一个字", "pi_basic_color": "默认颜色", "pi_saved": "已更换个人图标。", "pi_i_star": "星星", "pi_i_heart": "爱心", "pi_i_sun": "太阳", "pi_i_moon": "月亮", "pi_i_cloud": "云朵", "pi_i_tree": "树木", "pi_i_drop": "水滴", "pi_i_music": "音乐", "pi_i_book": "书本", "pi_i_umbrella": "雨伞", "pi_i_airplane": "飞机", "pi_i_paw": "脚印", "pi_i_rose": "玫瑰", "pi_i_narcissus": "水仙", "pi_i_lily": "百合", "pi_i_azalea": "西洋杜鹃", "pi_i_family-mark": "家庭联合标志", "pi_i_cheonilguk-mark": "天一国标志", "pi_i_tongil-mark": "统一标志"},
	"fil": {"pi_lead": "Pumili ng larawan at kulay ng background, saka i-save. Makikita ito agad ng iyong pamilya, ng staff, at sa welcome screen sa pasukan.", "pi_icon": "Larawan", "pi_icon_color": "Kulay ng simbolo", "pi_auto": "Awtomatiko", "pi_icon_color_hint": "Malabo at hindi mapipili ang mga kulay na mahirap makita sa background. Hindi ito para sa mga in-upload na larawan.", "pi_icon_color_reset": "Mahirap makita ang kulay ng simbolo sa background na ito, kaya ginawa itong awtomatiko.", "pi_color_named": "Mga kulay na may pangalan", "pi_color_pure": "Mga purong kulay", "pi_color": "Kulay ng background", "pi_save": "I-save", "pi_letter": "Unang letra ng pangalan", "pi_basic_color": "Karaniwang kulay", "pi_saved": "Napalitan na ang larawan sa profile.", "pi_i_star": "Bituin", "pi_i_heart": "Puso", "pi_i_sun": "Araw", "pi_i_moon": "Buwan", "pi_i_cloud": "Ulap", "pi_i_tree": "Puno", "pi_i_drop": "Patak", "pi_i_music": "Musika", "pi_i_book": "Aklat", "pi_i_umbrella": "Payong", "pi_i_airplane": "Eroplano", "pi_i_paw": "Yapak", "pi_i_rose": "Rosas", "pi_i_narcissus": "Daffodil", "pi_i_lily": "Liryo", "pi_i_azalea": "Azalea", "pi_i_family-mark": "Simbolo ng Family Federation", "pi_i_cheonilguk-mark": "Simbolo ng Cheon Il Guk", "pi_i_tongil-mark": "Simbolo ng Unification"}
};
Object.keys(avatar_page_i18n).forEach(function (language) {
	if (i18n[language]) Object.assign(i18n[language], avatar_page_i18n[language]);
});

(function () {
	var form = document.getElementById("avatar_form");
	var is_admin = is_admin_account_page();
	var session = is_admin ? admin_session_get() : null;
	if (is_admin && !session) return;
	var is_live = is_admin ? session.mode === "server" : uses_member_data();
	/* 관리자가 올린 본인 사진: undefined는 그대로, 그림은 새 사진, ""는 지우기 */
	var photo;
	if (!is_admin && !is_live && member_uses_server()) { document.getElementById("avatar_login").hidden = false; return; }
	var icons = Object.keys(profile_icon_names).map(function (id) { return { id: id, image: null }; });
	var chosen = { icon: "", color: "", icon_color: "" };
	var server_colors = [];

	function person(icon, color, icon_color) {
		var found = icons.find(function (item) { return item.id === icon; });
		return { name: is_admin ? session.admin.display_name || "" : my_visitor().name, icon: icon, color: color, icon_color: icon_color, image: found ? found.image : "" };
	}
	/* 그림 이름: 기본 그림은 6개 언어, 관리자가 추가한 그림은 적어 둔 이름 그대로 */
	function icon_label(item) { return item.is_mine ? "내 사진" : profile_icon_names[item.id] ? t("pi_i_" + item.id) : item.name; }

	/* 순수한 색: 빛의 삼원색과 그 보색, 순백·순흑 */
	var pure_colors = ["#FF0000", "#FFFF00", "#00FF00", "#00FFFF", "#0000FF", "#FF00FF", "#FFFFFF", "#000000"];
	/* 이름이 있는 색: 기본 테마 색 + 관리자가 추가한 색 + 교회 지정 색. 순백·순흑은 순수한 색 목록에 둡니다. */
	function theme_choices() {
		return theme_choice_list(is_live ? default_theme_palette().concat(server_colors) : theme_palette_list(), church_theme_hex())
			.filter(function (item) { return item.hex !== "#FFFFFF" && item.hex !== "#000000"; });
	}

	function add_choice(box, group, value, label, shown) {
		var node = document.createElement("label");
		node.className = "avatar_choice";
		var input = document.createElement("input");
		input.type = "radio";
		input.name = "avatar_" + group;
		input.value = value;
		input.checked = chosen[group] === value;
		input.addEventListener("change", function () { chosen[group] = value; keep_visible(); show_chosen(); });
		var text = document.createElement("span");
		text.className = "visually_hidden";
		text.textContent = label;
		node.append(input, make_avatar(shown), text);
		box.appendChild(node);
	}
	/* 배경색과 기호 색이 같이 쓰는 목록: 이름이 있는 색, 순수한 색. 그 밖의 색은 「직접 고르기」로 정합니다. */
	function render_colors(group, box_id, first_label, first_shown) {
		var named_box = document.getElementById(box_id + "_named");
		var pure_box = document.getElementById(box_id + "_pure");
		named_box.textContent = "";
		pure_box.textContent = "";
		add_choice(named_box, group, "", first_label, first_shown);
		var named = theme_choices();
		named.forEach(function (item) { add_choice(named_box, group, item.hex, item.label, { name: "", color: item.hex }); });
		pure_colors.forEach(function (hex) {
			if (!named.some(function (item) { return item.hex === hex; })) add_choice(pure_box, group, hex, color_name(hex), { name: "", color: hex });
		});
	}
	/* 직접 고르기: 끄는 동안(input)은 미리보기만, 다 고르면(change) 기호가 보이는지 확인합니다. */
	["color", "icon_color"].forEach(function (group) {
		var picker = document.getElementById("avatar_" + group + "_picker");
		picker.addEventListener("input", function () { chosen[group] = picker.value.toUpperCase(); check_radio(group); show_chosen(); });
		picker.addEventListener("change", function () { chosen[group] = picker.value.toUpperCase(); check_radio(group); keep_visible(); show_chosen(); });
	});
	/* 고른 색이 목록에 있으면 그 단추를, 없으면 아무 단추도 고르지 않은 상태로 맞춥니다. */
	function check_radio(group) {
		document.querySelectorAll('input[name="avatar_' + group + '"]').forEach(function (input) { input.checked = input.value === chosen[group]; });
	}
	/* 배경을 바꿔 기호가 안 보이게 되면(3:1 미만) 기호 색을 자동으로 되돌리고 알립니다. */
	function keep_visible() {
		if (!chosen.icon_color || avatar_contrast(avatar_hex(chosen.icon_color), avatar_background_hex(chosen.color)) >= 3) return;
		chosen.icon_color = "";
		document.querySelector('input[name="avatar_icon_color"][value=""]').checked = true;
		set_status(t("pi_icon_color_reset"));
	}
	function render() {
		var icon_box = document.getElementById("avatar_icons");
		icon_box.textContent = "";
		add_choice(icon_box, "icon", "", t("pi_letter"), person("", chosen.color, chosen.icon_color));
		icons.forEach(function (item) { add_choice(icon_box, "icon", item.id, icon_label(item), person(item.id, chosen.color, chosen.icon_color)); });
		render_colors("color", "avatar_colors", t("pi_basic_color"), { name: "", color: "" });
		render_colors("icon_color", "avatar_icon_colors", t("pi_auto"), person(chosen.icon, chosen.color, ""));
		show_chosen();
	}
	/* 고를 때는 단추를 그대로 두고 동그라미만 다시 칠합니다(초점과 화살표 키 이동 유지). */
	function show_chosen() {
		/* 전에 저장한 색이 목록에서 빠졌어도 다른 색을 고를 때까지 그대로 둡니다. */
		/* 고른 것의 이름을 제목 옆에 글자로 보여 줍니다. 화면 낭독기는 단추 이름으로 이미 읽으므로 aria-hidden입니다. */
		["icon", "color", "icon_color"].forEach(function (group) {
			var input = document.querySelector('input[name="avatar_' + group + '"]:checked');
			document.getElementById("avatar_" + group + "_name").textContent = input ? input.parentNode.querySelector(".visually_hidden").textContent : group !== "icon" ? color_name(avatar_hex(chosen[group])) : "";
		});
		document.getElementById("avatar_color_picker").value = avatar_background_hex(chosen.color).toLowerCase();
		document.getElementById("avatar_icon_color_picker").value = (avatar_hex(chosen.icon_color) || avatar_ink(chosen.color, "") || "#ffffff").toLowerCase();
		["color", "icon_color"].forEach(function (group) {
			var is_listed = document.querySelector('input[name="avatar_' + group + '"]:checked');
			mark_color_picker(document.getElementById("avatar_" + group + "_picker"), is_listed ? "" : avatar_hex(chosen[group]), true);
		});
		fill_avatar(document.getElementById("avatar_preview"), person(chosen.icon, chosen.color, chosen.icon_color));
		document.querySelectorAll("#avatar_icons .avatar_choice").forEach(function (node) {
			fill_avatar(node.querySelector(".avatar"), person(node.querySelector("input").value, chosen.color, chosen.icon_color));
		});
		var background = avatar_background_hex(chosen.color);
		document.querySelectorAll('input[name="avatar_icon_color"]').forEach(function (input) {
			if (!input.value) fill_avatar(input.parentNode.querySelector(".avatar"), person(chosen.icon, chosen.color, ""));
			else input.disabled = avatar_contrast(avatar_hex(input.value), background) < 3;
		});
	}
	function open_form() {
		render();
		form.hidden = false;
		new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
	}

	/* 서버가 준 그림 목록과 지금 고른 값 */
	function use_settings(result) {
		icons = result.icons;
		server_colors = result.theme_colors || [];
		chosen = { icon: result.icon || "", color: result.color || "", icon_color: result.icon_color || "" };
		photo = undefined;
	}
	function show_photo_buttons() {
		document.getElementById("avatar_photo_remove").hidden = !icons.some(function (item) { return item.is_mine; });
	}
	if (is_admin) {
		document.getElementById("avatar_icon_manage").hidden = session.admin.role === "scanner";
		document.getElementById("avatar_photo_file").addEventListener("change", function (event) {
			var input = event.target;
			if (!input.files[0]) return;
			shrink_profile_image(input.files[0]).then(function (image) {
				photo = image;
				icons = [{ id: "my_photo", image: image, is_mine: true }].concat(icons.filter(function (item) { return !item.is_mine; }));
				chosen.icon = "my_photo";
				render();
				show_photo_buttons();
				set_status("사진을 골랐습니다. 저장하기를 누르면 바뀝니다.");
			}).catch(function (error) { input.value = ""; set_status(error.message, "error"); });
		});
		document.getElementById("avatar_photo_remove").addEventListener("click", function () {
			photo = "";
			if (icons.some(function (item) { return item.is_mine && item.id === chosen.icon; })) chosen.icon = "";
			icons = icons.filter(function (item) { return !item.is_mine; });
			document.getElementById("avatar_photo_file").value = "";
			render();
			show_photo_buttons();
			document.getElementById("avatar_photo_file").focus();
			set_status("사진을 뺐습니다. 저장하기를 누르면 지워집니다.");
		});
	}

	document.addEventListener("DOMContentLoaded", function () {
		if (is_admin && !is_live) {
			var saved = session.avatar || {};
			if (saved.image) icons.unshift({ id: "my_photo", image: saved.image, is_mine: true });
			chosen = { icon: saved.icon || "", color: saved.color || "", icon_color: saved.icon_color || "" };
			show_photo_buttons();
			open_form();
			return;
		}
		if (!is_live) {
			chosen = { icon: my_visitor().avatar_icon || "", color: my_visitor().avatar_color || "", icon_color: my_visitor().avatar_icon_color || "" };
			open_form();
			return;
		}
		(is_admin ? admin_api("/api/admin/me/avatar") : member_api("/api/pass/me/avatar")).then(function (result) {
			use_settings(result);
			if (is_admin) show_photo_buttons();
			open_form();
		}, function (error) { set_status(error.message, "error"); });
	});
	/* 관리자: 계정 버튼과 설정의 그림도 바로 바꿉니다. */
	function save_admin() {
		var button = form.querySelector("button[type=submit]");
		var body = Object.assign({}, chosen, photo === "" || (photo && chosen.icon === "my_photo") ? { photo: photo } : {});
		if (body.icon === "my_photo") body.icon = "";
		button.disabled = true;
		(is_live ? admin_api("/api/admin/me/avatar", { method: "PUT", body: body }) : Promise.resolve(null)).then(function (result) {
			if (result) { use_settings(result); render(); show_photo_buttons(); }
			var mine = icons.find(function (item) { return item.id === chosen.icon; });
			var now = admin_session_get();
			if (now) {
				now.avatar = { icon: chosen.icon, color: chosen.color, icon_color: chosen.icon_color, image: mine ? mine.image || null : null };
				now.avatar_at = Date.now();
				admin_session_save(now);
				document.dispatchEvent(new CustomEvent("admin_avatar_updated"));
			}
			document.getElementById("avatar_photo_file").value = "";
			set_status(t("pi_saved"));
		}).catch(function (error) { set_status(error.message, "error"); }).then(function () { button.disabled = false; });
	}
	form.addEventListener("submit", function (event) {
		event.preventDefault();
		if (is_admin) { save_admin(); return; }
		if (!is_live) {
			Object.assign(my_visitor(), { avatar_icon: chosen.icon, avatar_color: chosen.color, avatar_icon_color: chosen.icon_color });
			save_state();
			set_status(t("pi_saved"));
			return;
		}
		var button = form.querySelector("button[type=submit]");
		button.disabled = true;
		member_api("/api/pass/me/avatar", { method: "PUT", body: chosen }).then(function () {
			/* 같은 창에 관리자 로그인이 있으면 그쪽 계정 버튼도 다음 화면에서 새로 받습니다. */
			var session = admin_session_get();
			if (session) { session.avatar_at = 0; admin_session_save(session); }
			set_status(t("pi_saved"));
			return member_refresh().catch(function () {});
		}, function (error) { set_status(error.message, "error"); }).then(function () { button.disabled = false; });
	});
})();
