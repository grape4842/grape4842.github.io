/* 구문 색 바꾸기: 라이트·다크를 따로 저장합니다 (배경이 달라 같은 색은 잘 안 보입니다). */
(() => {
	'use strict';

	// 보라 계열이 기본, 문자열·숫자만 호박색·청록색(적록·청황 색각에서도 보라와 구분). 굵기·밑줄은 formatter.css에서 더합니다.
	const groups = [
		['tag', '태그 · 선택자 · 함수', '#5b0a9c', '#e2c2ff'],
		['id', 'id', '#8e0e7a', '#ffb3ee'],
		['class', 'class', '#4a35b8', '#b9b3ff'],
		['attribute', '속성 · 키', '#6b3f8f', '#cfa8e8'],
		['value', '속성값', '#874300', '#ffc46b'],
		['keyword', '키워드 · 선언', '#7500b0', '#d59bff'],
		['string', '문자열', '#874300', '#ffc46b'],
		['number', '숫자 · 색 코드', '#00606a', '#6fdbe0'],
		['comment', '주석', '#5c5c63', '#a9a9af'],
	];
	const storage_key = 'gpts_syntax_colors_v2';
	const code_backgrounds = ['#f7f7f8', '#0e0e10']; // formatter.css의 --code_background
	const dark_query = window.matchMedia('(prefers-color-scheme: dark)');
	const list = document.getElementById('color_list');
	let saved = {};
	try { saved = JSON.parse(localStorage.getItem(storage_key)) || {}; } catch { saved = {}; }

	const pick = (name, scheme, fallback) => {
		const value = saved[`${name}_${scheme}`];
		return /^#[\da-f]{6}$/i.test(value) ? value : fallback;
	};
	const luminance = (hex) => [1, 3, 5]
		.map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
		.map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
		.reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
	const contrast = (first, second) => {
		const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
		return (light + 0.05) / (dark + 0.05);
	};

	const apply = () => {
		const scheme = dark_query.matches ? 1 : 0;
		for (const [name, , light, dark] of groups) {
			const colors = [pick(name, 0, light), pick(name, 1, dark)];
			document.documentElement.style.setProperty(`--syntax_${name}`, `light-dark(${colors[0]}, ${colors[1]})`);
			const input = document.getElementById(`color_${name}`);
			input.value = colors[scheme];
			const ratio = contrast(colors[scheme], code_backgrounds[scheme]);
			const note = document.getElementById(`contrast_${name}`);
			note.textContent = `대비 ${ratio.toFixed(1)}:1${ratio < 4.5 ? ' · 낮음' : ''}`;
			note.dataset.low = ratio < 4.5;
		}
		document.getElementById('color_scheme_name').textContent = scheme ? '다크' : '라이트';
	};
	const store = () => {
		try { localStorage.setItem(storage_key, JSON.stringify(saved)); } catch { /* 저장이 막힌 브라우저에서는 이번 방문에만 적용 */ }
		apply();
	};

	for (const [name, label] of groups) {
		const row = document.createElement('li');
		row.innerHTML = `<label for="color_${name}"><span class="color_name token_${name}">${label}</span></label><span id="contrast_${name}" class="color_contrast"></span><input id="color_${name}" type="color" aria-describedby="contrast_${name}">`;
		list.append(row);
		row.querySelector('input').addEventListener('input', (event) => {
			saved[`${name}_${dark_query.matches ? 1 : 0}`] = event.target.value;
			store();
		});
	}
	document.getElementById('reset_colors').addEventListener('click', () => { saved = {}; store(); });
	dark_query.addEventListener('change', apply);

	// 색맹 지원(굵기·밑줄·기울임)은 기본으로 켜 두고, 끈 선택만 기억합니다.
	const assist = document.getElementById('color_assist');
	const assist_key = 'gpts_color_assist';
	const apply_assist = () => document.documentElement.toggleAttribute('data-assist_off', !assist.checked);
	try { assist.checked = localStorage.getItem(assist_key) !== 'off'; } catch { /* 저장이 막혀 있으면 켠 상태 */ }
	assist.addEventListener('change', () => {
		try { localStorage.setItem(assist_key, assist.checked ? 'on' : 'off'); } catch { /* 이번 방문에만 적용 */ }
		apply_assist();
	});
	apply_assist();
	apply();
})();
