"use strict";
/**
 * 보기 설정을 화면이 그려지기 전에 적용합니다(깜빡임 방지).
 * <head>에서 defer 없이 불러오고, booklove.js가 같은 저장값(window.booklove_settings)을 이어서 씁니다.
 *
 * font_scale     : 글자 크기 배율(0.7 ~ 2)
 * letter_spacing : 글자 간격(em, -0.1 ~ 0.5). 보기 설정에서는 %로 보입니다(5% = 0.05em).
 * line_scale     : 줄 간격 배율(1 ~ 2). 줄 간격은 글자 크기에 비례해 자동으로 커지고, 이 값으로 더 넓힙니다.
 * theme          : system / light(크림색 종이) / dark / parchment(양피지)
 */
(function apply_saved_reader_settings() {
	const storage_key = "booklove_reader_settings";
	const default_settings = { font_scale: "1", letter_spacing: "0", line_scale: "1", font_family: "koddi", theme: "system" };
	/* 숫자 설정의 허용 범위(보기 설정의 숫자 칸 min·max와 같게) */
	const number_ranges = { font_scale: [0.7, 2], letter_spacing: [-0.1, 0.5], line_scale: [1, 2] };
	const allowed_values = {
		font_family: [
			"koddi", "pretendard", "pretendard_gov", "nanum_barun", "score_dream", "kopub_dotum", "spoqa", "chosun_gulim", "chosun_gothic",
			"serif", "kopub_batang", "chosun_myeongjo", "chosun_bold_myeongjo", "chosun_gungseo", "chosun_centennial", "system",
		],
		theme: ["system", "light", "dark", "parchment"],
	};
	let saved_settings = {};

	try {
		saved_settings = JSON.parse(localStorage.getItem(storage_key) || "{}");
	} catch (storage_error) {
		saved_settings = {};
	}

	/* 예전 "종이" 모드는 라이트(크림색 종이)로 합쳐짐 */
	if (saved_settings.theme === "paper") {
		saved_settings.theme = "light";
	}

	/* 알고 있는 항목·허용 범위 안의 값만 받아들임(예전 저장값 정리) */
	const settings = { ...default_settings };
	for (const setting_name of Object.keys(default_settings)) {
		const saved_value = saved_settings[setting_name];
		if (typeof saved_value !== "string") {
			continue;
		}
		if (number_ranges[setting_name]) {
			const [min_value, max_value] = number_ranges[setting_name];
			const number_value = Number(saved_value);
			if (Number.isFinite(number_value)) {
				settings[setting_name] = String(Math.min(max_value, Math.max(min_value, number_value)));
			}
		} else if (allowed_values[setting_name].includes(saved_value)) {
			settings[setting_name] = saved_value;
		}
	}

	const root = document.documentElement;
	root.style.setProperty("--reader_font_scale", settings.font_scale);
	root.style.setProperty("--reader_letter_spacing", settings.letter_spacing);
	root.style.setProperty("--reader_line_scale", settings.line_scale);
	root.dataset.reader_font = settings.font_family;
	root.dataset.theme = settings.theme;

	window.booklove_settings = { storage_key, default_settings, settings };
})();
