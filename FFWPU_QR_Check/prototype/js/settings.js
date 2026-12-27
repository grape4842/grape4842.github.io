// 설정 동작: 앱 설정 방식입니다. settings.html 목록에서 항목을 누르면
// 항목별 페이지(settings_*.html)로 이동해 바꾸고, 이 파일이 모든 페이지에서 동작합니다.
(function () {
	var prefs = load_prefs();

	function save_and_apply() {
		save_prefs(prefs);
		apply_prefs(prefs);
		set_status(t("settings_saved"));
	}

	/* 설정 목록: 항목마다 현재 값을 보여 줍니다. */
	var language_names = { ko: "한국어", en: "English", ja: "日本語", "zh-TW": "繁體中文(台灣)", "zh-CN": "简体中文", fil: "Filipino" };
	/* 이 기기의 내 패스(식구님). 설정 맨 위 계정 카드에 이름을 보여 줍니다. */
	function my_visitor() {
		if (typeof get_state !== "function") return null;
		var my_id = "";
		try { my_id = localStorage.getItem("my_pass_id") || ""; } catch (error) {}
		var list = get_state().visitors.filter(function (v) { return !v.deleted_at; });
		return list.find(function (v) { return v.id === my_id; }) || list[0] || null;
	}

	function current_value(key) {
		if (key === "language") return language_names[prefs.language] || prefs.language;
		if (key === "font_size") {
			if (prefs.font_scale === "system") return t("settings_font_system") + " (" + device_font_percent() + "%)";
			return normalize_font_percent(prefs.font_scale_manual) + "%";
		}
		if (key === "font_family") {
			var font_entry = font_family_entry(prefs.font_family);
			return font_entry ? font_family_label(font_entry) : t("settings_font_ud");
		}
		if (key === "theme") return t("settings_mode_" + prefs.theme);
		if (key === "contrast") return t(prefs.contrast || device_wants_contrast() ? "settings_on" : "settings_off");
		if (key === "bio") return typeof has_biometric_link === "function" && has_biometric_link() ? t("settings_on") : t("settings_off");
		if (key === "access") {
			var on = [prefs.auto_open_pass, prefs.boost_brightness, prefs.vibration].filter(Boolean).length;
			return on + " / 3";
		}
		if (key === "admin_name") {
			var session = typeof admin_session_get === "function" ? admin_session_get() : null;
			var admin_name = session && session.admin ? session.admin.display_name || "" : "";
			return admin_name;
		}
		if (key === "member_name") {
			var me = my_visitor();
			return me ? me.name : t("account_title");
		}
		if (key === "theme_color") return current_theme_color_name();
		return "";
	}
	/* 설정 목록에 보이는 테마 색 이름: 기본은 천심원 퍼플, 교회가 바꾼 색이면 "교회 지정 색",
	 * 이 기기에서 고른 색이면 목록 이름(없으면 색 코드). */
	function current_theme_color_name() {
		if (typeof user_theme_hex !== "function") return "";
		var church_hex = church_theme_hex();
		var shown = user_theme_hex() || church_hex;
		if (shown === theme_default_hex) return t("theme_name_default");
		if (shown === church_hex) return t("theme_color_church");
		var found = theme_palette_list().filter(function (item) { return item.hex === shown; })[0];
		return found ? theme_palette_label(found) : color_name(shown);
	}
	function render_current_values() {
		document.querySelectorAll("[data-settings-value]").forEach(function (node) {
			node.textContent = current_value(node.getAttribute("data-settings-value"));
		});
		document.querySelectorAll("[data-avatar_of]").forEach(function (node) {
			var me = node.getAttribute("data-avatar_of") === "member" ? my_visitor() : null;
			var session = me ? null : admin_session_get();
			if (me) fill_avatar(node, avatar_person(me));
			else if (session && node.getAttribute("data-avatar_of") === "admin") fill_avatar(node, Object.assign({}, session.avatar, { name: session.admin.display_name || "" }));
		});
	}
	/* 설정 맨 위: 로그인한 식구님(또는 시연)은 계정 카드, 아니면 로그인·처음 등록하기.
	   예시 식구의 이름이 내 이름처럼 보이지 않게 합니다. */
	(function show_member_login() {
		var state = !app_config.api_base_url || admin_session_is_demo() || has_member_login() ? "in" : "out";
		document.querySelectorAll("[data-member-login]").forEach(function (node) {
			node.hidden = node.getAttribute("data-member-login") !== state;
		});
	})();
	render_current_values();
	/* 다른 기기나 관리자가 고친 내 이름이 서버에서 오면 계정 카드도 바로 바꿉니다. */
	document.addEventListener("member_updated", render_current_values);
	document.addEventListener("device_font_changed", render_current_values);

	/* 글꼴 화면: 목록을 font_family_catalog에서 묶음별로 만듭니다(설정 항목은 iOS 그룹 목록 모양). */
	function render_font_family_options() {
		var holder = document.getElementById("font_family_groups");
		if (!holder) return;
		holder.textContent = "";
		font_family_groups.forEach(function (group) {
			/* 지금 언어의 글자가 없는 글꼴은 숨깁니다. 이미 고른 글꼴은 표시가 남도록 그대로 둡니다. */
			var entries = font_family_catalog.filter(function (entry) {
				return entry.group === group && (font_family_supports(entry, prefs.language) || entry.id === prefs.font_family);
			});
			if (!entries.length) return;
			var title_id = "font_group_" + group;
			var title = document.createElement("h2");
			title.className = "font_group_title";
			title.id = title_id;
			title.textContent = t("font_group_" + group);
			var card = document.createElement("div");
			card.className = "settings_card";
			card.setAttribute("role", "radiogroup");
			card.setAttribute("aria-labelledby", title_id);
			entries.forEach(function (entry) {
				var row = document.createElement("label");
				row.className = "settings_option";
				var text = document.createElement("span");
				text.className = "settings_option_label";
				var name = document.createElement("span");
				name.textContent = font_family_label(entry);
				name.className = "font_option_name";
				/* 이름을 그 글꼴 모양으로 보여 줍니다. 저장소 글꼴은 이름 글자만 담은 작은 파일(css/font_names.css)을 써서
				   목록을 열어도 전체 글꼴(수 MB)을 받지 않습니다. 시스템은 기기 글꼴, 기본은 앱 기본 글꼴 그대로입니다. */
				if (entry.id === "system") name.style.fontFamily = entry.stack;
				else if (entry.stack) name.style.fontFamily = '"font_name_' + entry.id + '", ' + font_family_stack(entry);
				if (entry.group === "japanese") name.setAttribute("lang", "ja");
				text.appendChild(name);
				if (entry.size_mb >= 2) {
					var note = document.createElement("span");
					note.className = "font_size_note";
					note.textContent = t("font_size_note", { size: entry.size_mb });
					text.appendChild(note);
				}
				var radio = document.createElement("input");
				radio.type = "radio";
				radio.name = "font_family";
				radio.value = entry.id;
				row.appendChild(text);
				row.appendChild(radio);
				card.appendChild(row);
			});
			holder.appendChild(title);
			holder.appendChild(card);
		});
	}

	/* 미리 보기: 고른 글꼴이 실제로 받아졌는지 확인하고 알려 줍니다. */
	function show_font_preview() {
		var preview = document.getElementById("font_preview_text");
		if (!preview) return;
		var entry = font_family_entry(prefs.font_family);
		var stack = font_family_stack(entry);
		if (stack) preview.style.fontFamily = stack;
		else preview.style.removeProperty("font-family");
		if (entry && entry.stack && document.fonts && document.fonts.load) {
			var first_family = entry.stack.split(",")[0];
			set_status(t("font_loading"));
			document.fonts.load("1rem " + first_family, preview.textContent).then(function () {
				set_status(t("settings_saved"));
			}, function () { set_status(t("settings_saved")); });
		}
	}

	render_font_family_options();
	show_font_preview();

	/* 라디오 항목(언어, 글꼴, 화면 모드): 고르면 바로 저장합니다.
	   선택 상태는 색만 바뀌고 행 높이와 배치는 고정이라 흔들리지 않습니다. */
	["language", "font_family", "theme"].forEach(function (name) {
		var nodes = document.querySelectorAll('input[type="radio"][name="' + name + '"]');
		nodes.forEach(function (node) {
			node.checked = node.value === String(prefs[name]);
			node.addEventListener("change", function () {
				if (!node.checked) return;
				// 언어는 iOS 순정 설정처럼 한 번 더 묻고 바꿉니다.
				if (name === "language" && node.value !== prefs.language) {
					var dialog = document.getElementById("language_confirm");
					var text = document.getElementById("language_confirm_text");
					if (dialog && text) {
						text.textContent = language_names[node.value] + "로 변경하시겠습니까?";
						dialog.showModal();
						document.getElementById("language_cancel").onclick = function () {
							dialog.close();
							nodes.forEach(function (n) { n.checked = n.value === String(prefs.language); });
						};
						document.getElementById("language_apply").onclick = function () {
							dialog.close();
							prefs.language = node.value;
							save_and_apply();
						};
						return;
					}
				}
				prefs[name] = node.value;
				save_and_apply();
				if (name === "font_family") show_font_preview();
			});
		});
	});

	/* 진동을 지원하지 않는 브라우저(아이폰 사파리 등)에서는 대체 알림을 안내합니다. */
	var vibration_hint = document.getElementById("vibration_hint");
	if (vibration_hint && !navigator.vibrate) vibration_hint.hidden = false;

	/* 편의 스위치 */
	["contrast", "auto_open_pass", "boost_brightness", "vibration"].forEach(function (name) {
		var node = document.getElementById(name);
		if (!node) return;
		node.checked = Boolean(prefs[name]);
		node.addEventListener("change", function () {
			prefs[name] = node.checked;
			save_and_apply();
		});
	});

	/* 기기에서 대비를 높여 두었으면 여기서 끌 수 없으므로 켜진 채로 두고 이유를 알립니다. */
	var contrast_node = document.getElementById("contrast");
	if (contrast_node && device_wants_contrast()) {
		contrast_node.checked = true;
		contrast_node.disabled = true;
		document.getElementById("contrast_device").hidden = false;
	}

	/* 생체인증 자리: 상태 표시와 해제. 등록은 내 출석 QR 화면에서 합니다. */
	var bio_status = document.getElementById("bio_status");
	var bio_unregister = document.getElementById("bio_unregister");
	if (bio_status && bio_unregister) {
		var render_bio = function () {
			is_biometric_available().then(function (available) {
				if (!available) bio_status.textContent = t("bio_unsupported");
				else if (has_biometric_link()) bio_status.textContent = "✓ " + t("bio_setup_on");
				else bio_status.textContent = t("bio_none");
			});
		};
		bio_unregister.addEventListener("click", function () {
			unregister_biometric(null);
			bio_status.textContent = t("bio_unregistered");
		});
		render_bio();
	}

	/* 글자 크기: 기기에 맞춤 스위치와 슬라이더, 초기화 버튼.
	   75~250%, 5% 단위. 기기에 맞춤을 켜면 슬라이더는 비활성화됩니다. */
	var font_system = document.getElementById("font_system");
	var font_slider = document.getElementById("font_percent_slider");
	var font_value = document.getElementById("font_percent_value");
	var font_reset = document.getElementById("font_reset");
	if (font_system && font_slider) {
		function render_font_size() {
			var system = prefs.font_scale === "system";
			var percent = current_font_percent(prefs);
			font_system.checked = system;
			font_slider.value = percent;
			font_slider.disabled = system;
			if (font_value) font_value.textContent = percent + "%";
			if (font_reset) font_reset.disabled = system && percent === 100;
		}
		function set_percent(percent) {
			prefs.font_scale = "manual";
			prefs.font_scale_manual = normalize_font_percent(percent);
			save_and_apply();
			render_font_size();
		}
		font_system.addEventListener("change", function () {
			prefs.font_scale = font_system.checked ? "system" : "manual";
			save_and_apply();
			render_font_size();
		});
		font_slider.addEventListener("input", function () { set_percent(font_slider.value); });
		if (font_reset) font_reset.addEventListener("click", function () { set_percent(100); });
		document.addEventListener("device_font_changed", render_font_size);
		render_font_size();
	}
	/* ---------- 테마 색 (settings_theme_color.html): 이 기기에서만 바꿉니다 ---------- */
	var theme_form = document.getElementById("theme_color_form");
	if (theme_form) {
		var options_node = document.getElementById("theme_color_options");
		var picker = document.getElementById("theme_color_picker");
		var code_input = document.getElementById("theme_color_code");
		var theme_status = document.querySelector("[data-status]");
		/* 순서: ① 기본 색(천심원 퍼플 #B03A9D) ② 교회가 바꾼 색(기본과 다를 때만) ③ 관리자 목록의 기관 색
		 * 값 ""은 "교회 색 따르기", 그 밖에는 이 기기에서 고른 색입니다. 같은 색은 한 번만 보입니다. */
		var church_hex = church_theme_hex();
		var church_differs = church_hex !== theme_default_hex;
		var choices = [{ value: church_differs ? theme_default_hex : "", label: t("theme_name_default"), hex: theme_default_hex }];
		if (church_differs) choices.push({ value: "", label: t("theme_color_church"), hex: church_hex });
		theme_palette_list().forEach(function (item) {
			if (item.hex === theme_default_hex || item.hex === church_hex) return;
			choices.push({ value: item.hex, label: theme_palette_label(item), hex: item.hex });
		});
		choices.forEach(function (choice) {
			var label = document.createElement("label");
			label.className = "settings_option theme_color_option";
			var swatch = document.createElement("span");
			swatch.className = "theme_swatch";
			swatch.setAttribute("aria-hidden", "true");
			swatch.style.background = choice.hex;
			var text = document.createElement("span");
			text.className = "settings_option_label";
			/* 이름 한 줄 + 색 코드는 아래 줄 보조 글자(iOS 목록의 부제처럼). 색 코드가 중간에서 끊기지 않습니다. */
			var name_node = document.createElement("span");
			name_node.className = "theme_color_name";
			name_node.textContent = choice.label;
			var hex_node = document.createElement("span");
			hex_node.className = "theme_color_hex";
			hex_node.textContent = choice.hex;
			text.appendChild(name_node);
			text.appendChild(hex_node);
			var radio = document.createElement("input");
			radio.type = "radio";
			radio.name = "theme_color";
			radio.value = choice.value;
			label.appendChild(swatch);
			label.appendChild(text);
			label.appendChild(radio);
			options_node.appendChild(label);
		});
		function sync_theme_inputs() {
			var own = user_theme_hex();
			/* 교회 색과 같은 색을 고른 것은 "교회 색 따르기"와 같게 봅니다(같은 색 라디오가 둘 켜지지 않게). */
			if (own && own === church_hex) own = "";
			var matched = false;
			options_node.querySelectorAll('input[name="theme_color"]').forEach(function (radio) {
				radio.checked = radio.value === own;
				if (radio.checked) matched = true;
			});
			if (!matched && own) options_node.querySelectorAll('input[name="theme_color"]').forEach(function (radio) { radio.checked = false; });
			var shown = own || church_theme_hex();
			picker.value = shown.toLowerCase();
			document.getElementById("theme_color_name").textContent = color_name(shown);
			if (document.activeElement !== code_input) code_input.value = shown;
		}
		function choose(hex) {
			save_user_theme_hex(hex && hex.toUpperCase() === church_hex ? "" : hex);
			sync_theme_inputs();
			write_status(theme_status, t("theme_color_saved"));
		}
		options_node.addEventListener("change", function (event) {
			if (event.target && event.target.name === "theme_color") choose(event.target.value);
		});
		picker.addEventListener("input", function () { document.getElementById("theme_color_name").textContent = color_name(picker.value); });
		picker.addEventListener("change", function () { choose(picker.value.toUpperCase()); });
		code_input.addEventListener("change", function () {
			var value = code_input.value.trim();
			if (value && value.charAt(0) !== "#") value = "#" + value;
			if (!/^#[0-9A-Fa-f]{6}$/.test(value)) { write_status(theme_status, t("theme_color_invalid"), "error"); code_input.focus(); return; }
			choose(value.toUpperCase());
		});
		sync_theme_inputs();
	}
})();
