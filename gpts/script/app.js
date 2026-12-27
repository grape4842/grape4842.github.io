/* 화면 동작: 버튼, 키보드, 안내 문구 */
(() => {
	'use strict';

	const { format_css, format_html, format_xml, format_json, detect_type, tabify } = window.code_formatter;
	const { highlight } = window.code_highlighter;
	const highlight_limit = 100000;
	const beautify_url = 'https://cdnjs.cloudflare.com/ajax/libs/js-beautify/2.0.3/beautify.min.js';
	const beautify_hash = 'sha512-0z6M0XDDoh0XdejqSmvhT4mDvkdKajmr1JffJi+a7+HtFtmqUdNzpoQIELo49fPkKnfn9oBAWhujTTVXyR+hIw==';
	let beautify_loading = null;
	const get = (id) => document.getElementById(id);
	const { audit_html } = window.code_audit;
	const { split_lines } = window.code_result_view;
	const result_view = window.code_result_view.create_view(get('result_code'));
	const fold_button = get('fold_button');
	let result_text = '';
	const source_code = get('source_code');
	const keep_inline = get('keep_inline');
	const collapse_children = get('collapse_children');
	const status_message = get('status_message');
	const source_count = get('source_count');
	const result_count = get('result_count');
	const selected_type = () => get('format_type').value;
	let result_type = 'html';
	let tab_released = false;
	let result_collapsed = false;
	let status_timer = 0;

	// 같은 안내가 이어져도 화면 읽기 프로그램이 다시 읽도록 비운 뒤 넣습니다.
	const set_status = (message, state = '') => {
		status_message.textContent = '';
		status_message.dataset.state = state;
		requestAnimationFrame(() => { status_message.textContent = message; });
		// 성공·안내 문구는 코드를 가리지 않게 잠시 뒤 지웁니다. 오류는 남겨 둡니다.
		clearTimeout(status_timer);
		if (state !== 'error') status_timer = setTimeout(() => { status_message.textContent = ''; }, 5000);
	};
	const language_of = (code) => (selected_type() === 'auto' ? detect_type(code) : selected_type());

	// 색 입힌 글은 입력칸 뒤에 깔고, 스크롤 위치만 따라 옮깁니다.
	const sync_scroll = (area) => {
		area.previousElementSibling.firstElementChild.style.translate = `0 ${-area.scrollTop}px`;
	};
	// 줄마다 블록으로 감싸 CSS가 줄 번호를 붙입니다. 번호는 글자가 아니라서 복사·읽기에 들어가지 않습니다.
	const paint = (area, language) => {
		const code = area.value;
		const enabled = code.length > 0 && code.length <= highlight_limit;
		area.parentElement.classList.toggle('is_highlighted', enabled);
		area.previousElementSibling.firstElementChild.innerHTML = enabled
			? split_lines(highlight(code, language)).map((line) => `<span class="source_line">${line}</span>`).join('')
			: '';
		area.parentElement.style.setProperty('--line_digits', Math.max(2, String(code.split('\n').length).length));
		sync_scroll(area);
	};

	// JavaScript를 처음 정리할 때만 정리 도구를 불러옵니다.
	const load_beautify = () => {
		beautify_loading ??= new Promise((resolve, reject) => {
			const script = document.createElement('script');
			script.src = beautify_url;
			script.integrity = beautify_hash;
			script.crossOrigin = 'anonymous';
			script.referrerPolicy = 'no-referrer';
			script.onload = () => resolve(window.js_beautify);
			script.onerror = () => {
				script.remove();
				beautify_loading = null;
				reject(new Error('JavaScript 정리 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'));
			};
			document.head.append(script);
		});
		return beautify_loading;
	};
	const run_format = async (input, language) => {
		const options = { keep_inline: keep_inline.checked, collapse_children: collapse_children.checked };
		if (language === 'html') return format_html(input, options);
		if (language === 'xml') return format_xml(input, options);
		if (language === 'json') return format_json(input);
		if (language === 'css') return format_css(input);
		const beautify = await load_beautify();
		return beautify(input, { indent_with_tabs: true, preserve_newlines: true, max_preserve_newlines: 2, end_with_newline: false });
	};

	const run_full = (input, language) => (language === 'html' ? format_html : format_xml)(input, { keep_inline: keep_inline.checked });

	// 설정은 계속, 원본 코드는 탭을 닫을 때까지만 기억합니다.
	const settings_key = 'gpts_settings';
	const source_key = 'gpts_source';
	let store_timer = 0;
	const store_settings = () => {
		try {
			localStorage.setItem(settings_key, JSON.stringify({ type: selected_type(), keep_inline: keep_inline.checked, collapse_children: collapse_children.checked }));
		} catch { /* 저장이 막힌 브라우저에서는 이번 방문에만 적용 */ }
	};
	const store_source = () => {
		clearTimeout(store_timer);
		try {
			sessionStorage.setItem(source_key, source_code.value);
		} catch {
			// 용량을 넘으면 예전 코드가 되살아나지 않게 지웁니다.
			try { sessionStorage.removeItem(source_key); } catch { /* 저장이 막힌 브라우저 */ }
		}
	};
	const restore = () => {
		try {
			const saved = JSON.parse(localStorage.getItem(settings_key)) ?? {};
			if ([...get('format_type').options].some((option) => option.value === saved.type)) get('format_type').value = saved.type;
			keep_inline.checked = saved.keep_inline === true;
			collapse_children.checked = saved.collapse_children === true;
		} catch { /* 저장된 설정을 읽을 수 없으면 기본값 */ }
		try { source_code.value = sessionStorage.getItem(source_key) ?? source_code.value; } catch { /* 저장이 막힌 브라우저 */ }
	};

	// 좁은 화면에서는 원본 · 결과 · 점검을 탭으로 나눕니다. 넓은 화면에서는 모두 보입니다.
	const wide_query = window.matchMedia('(min-width: 64rem)');
	const tabs = [...document.querySelectorAll('.view_tab')];
	const set_view = (view) => {
		get('main_content').dataset.view = view;
		for (const tab of tabs) {
			const selected = tab.dataset.view === view;
			tab.setAttribute('aria-selected', String(selected));
			tab.tabIndex = selected ? 0 : -1;
		}
		sync_scroll(source_code);
	};
	const sync_tab_roles = () => {
		for (const tab of tabs) {
			const panel = get(tab.getAttribute('aria-controls'));
			if (wide_query.matches) panel.removeAttribute('role');
			else panel.setAttribute('role', 'tabpanel');
		}
		sync_scroll(source_code);
	};

	const update_counts = () => {
		paint(source_code, language_of(source_code.value));
		source_count.textContent = `${source_code.value.length.toLocaleString('ko-KR')}자`;
		result_count.textContent = `${result_text.length.toLocaleString('ko-KR')}자`;
		clearTimeout(store_timer);
		store_timer = setTimeout(store_source, 300);
	};

	const escape_html = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const set_result = (text) => {
		result_text = text;
		result_view.render(text, text.length <= highlight_limit ? highlight(text, result_type) : escape_html(text));
		fold_button.textContent = '모두 접기';
		update_counts();
	};

	// 원본의 해당 줄을 선택하고 보이는 곳으로 스크롤합니다.
	const go_to = (start, line) => {
		set_view('source');
		const end = source_code.value.indexOf('\n', start);
		source_code.focus({ preventScroll: true });
		source_code.setSelectionRange(start, end < 0 ? source_code.value.length : end);
		const code_element = source_code.previousElementSibling.firstElementChild;
		const row = code_element.children[line - 1];
		// 줄 번호를 그리지 않는 긴 코드는 전체 높이에서 비율로 어림합니다.
		source_code.scrollTop = row
			? row.getBoundingClientRect().top - code_element.getBoundingClientRect().top - 24
			: source_code.scrollHeight * (line - 1) / source_code.value.split('\n').length - 24;
		source_code.scrollIntoView({ block: 'center' });
	};
	const audit_limit = 200;
	const audit_groups = [['a11y', '접근성 결함'], ['markup', '마크업 오류 · 주의']];
	const reset_audit = () => {
		get('audit_card').toggleAttribute('data-idle', true);
		get('audit_summary').textContent = 'HTML 코드를 변환하면 점검 결과가 여기에 나옵니다.';
		get('audit_list').replaceChildren();
		get('audit_badge').hidden = true;
		get('audit_button').hidden = true;
	};
	const create_issue = ({ line, start, criterion, message, tag }) => {
		const item = document.createElement('li');
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'button button_small';
		button.textContent = `${line}번째 줄`;
		button.addEventListener('click', () => go_to(start, line));
		const text = document.createElement('div');
		text.innerHTML = '<strong></strong><span></span><code></code>';
		text.children[0].textContent = criterion;
		text.children[1].textContent = message;
		text.children[2].textContent = tag.length > 100 ? `${tag.slice(0, 100)}…` : tag;
		item.append(button, text);
		return item;
	};
	// 찾은 건수를 안내 문구로 돌려줍니다.
	const show_audit = (code, language) => {
		reset_audit();
		if (language !== 'html') return '';
		get('audit_card').toggleAttribute('data-idle', false);
		const issues = audit_html(code);
		const counts = [];
		for (const [kind, title] of audit_groups) {
			const group = issues.filter((issue) => issue.kind === kind);
			if (!group.length) continue;
			counts.push(`${title} ${group.length.toLocaleString('ko-KR')}건`);
			const heading = document.createElement('h3');
			heading.textContent = counts[counts.length - 1] + (group.length > audit_limit ? ` 중 앞 ${audit_limit}건` : '');
			const list = document.createElement('ul');
			list.className = 'audit_list';
			list.dataset.kind = kind;
			list.append(...group.slice(0, audit_limit).map(create_issue));
			get('audit_list').append(heading, list);
		}
		const summary = counts.join(', ');
		get('audit_summary').textContent = summary ? '줄 번호를 누르면 원본의 해당 줄로 이동합니다.' : '확인한 항목에서 문제를 찾지 못했습니다.';
		if (summary) {
			get('audit_badge').hidden = false;
			get('audit_badge').textContent = issues.length > 999 ? '999+' : issues.length;
			get('audit_button').hidden = false;
			get('audit_button').textContent = `점검 ${issues.length.toLocaleString('ko-KR')}건 보기`;
		}
		return summary;
	};

	// 원본을 통째로 바꾸기 전 상태를 하나 기억합니다. 되돌린 뒤 다시 누르면 되돌리기 전으로 돌아갑니다.
	const undo_button = get('undo_button');
	let undo_state = null;
	const take_state = () => ({ source: source_code.value, type: selected_type(), result_text, result_type, result_collapsed });
	const set_undo = (state, label = '되돌리기') => {
		undo_state = state;
		undo_button.hidden = !state;
		undo_button.textContent = label;
	};
	const replace_source = (text, type) => {
		if (source_code.value && source_code.value !== text) set_undo(take_state());
		source_code.value = text;
		if (type) get('format_type').value = type;
		set_view('source');
		reset_audit();
		result_collapsed = false;
		set_result('');
	};
	const undo = () => {
		if (!undo_state) return set_status('되돌릴 내용이 없습니다.', 'error');
		const state = undo_state;
		set_undo(take_state(), undo_button.textContent === '되돌리기' ? '다시 실행' : '되돌리기');
		source_code.value = state.source;
		get('format_type').value = state.type;
		({ result_type, result_collapsed } = state);
		set_view('source');
		set_result(state.result_text);
		if (state.result_text) show_audit(state.source, state.result_type);
		else reset_audit();
		set_status('원본 코드를 되돌렸습니다.', 'success');
		source_code.focus();
	};
	undo_button.addEventListener('click', undo);

	// 파일 열기: 확장자로 코드 종류를 고르고, UTF-8이 아니면 예전 한글 인코딩(EUC-KR)으로 읽습니다.
	const file_types = { html: 'html', htm: 'html', css: 'css', js: 'js', mjs: 'js', cjs: 'js', json: 'json', xml: 'xml', svg: 'xml', txt: 'auto' };
	const file_limit = 2 * 1024 * 1024;
	const open_files = async (files) => {
		if (!files.length) return;
		const [file] = files;
		const type = file_types[file.name.split('.').pop().toLowerCase()];
		if (files.length > 1) return set_status('파일은 한 번에 하나만 열 수 있습니다.', 'error');
		if (!type) return set_status('열 수 없는 파일입니다. HTML, CSS, JavaScript, JSON, XML, SVG, TXT 파일을 골라 주세요.', 'error');
		if (file.size > file_limit) return set_status('2MB보다 큰 파일은 열 수 없습니다.', 'error');
		try {
			const bytes = await file.arrayBuffer();
			let text;
			try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('euc-kr').decode(bytes); }
			replace_source(text, type);
			set_status(`${file.name} 파일을 열었습니다.`, 'success');
			source_code.focus();
		} catch {
			set_status('파일을 읽지 못했습니다. 다시 시도해 주세요.', 'error');
		}
	};
	get('open_button').addEventListener('click', () => get('file_input').click());
	get('file_input').addEventListener('change', (event) => {
		const files = [...event.target.files];
		event.target.value = ''; // 같은 파일을 다시 골라도 열리게 합니다.
		open_files(files);
	});
	// 페이지 어디에 놓아도 엽니다. 막지 않으면 브라우저가 파일로 이동해 입력한 코드가 사라집니다.
	const has_files = (event) => event.dataTransfer?.types.includes('Files');
	const mark_drop = (active) => get('source_card').toggleAttribute('data-drop', active);
	document.addEventListener('dragover', (event) => {
		if (!has_files(event)) return;
		event.preventDefault();
		event.dataTransfer.dropEffect = 'copy';
		mark_drop(true);
	});
	document.addEventListener('dragleave', (event) => { if (!event.relatedTarget) mark_drop(false); });
	document.addEventListener('drop', (event) => {
		if (!has_files(event)) return;
		event.preventDefault();
		mark_drop(false);
		if (document.querySelector('dialog[open]')) return;
		open_files([...event.dataTransfer.files]);
	});

	for (const tab of tabs) tab.addEventListener('click', () => set_view(tab.dataset.view));
	get('view_tabs').addEventListener('keydown', (event) => {
		const current = tabs.indexOf(event.target.closest('.view_tab'));
		const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[event.key];
		if (next === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
		event.preventDefault();
		const tab = tabs[(next + tabs.length) % tabs.length];
		set_view(tab.dataset.view);
		tab.focus();
	});
	wide_query.addEventListener('change', sync_tab_roles);
	get('audit_button').addEventListener('click', () => {
		set_view('audit');
		get('audit_title').focus({ preventScroll: true });
		get('audit_card').scrollIntoView({ block: 'start' });
	});
	get('option_button').addEventListener('click', (event) => {
		const open = get('option_panel').toggleAttribute('data-open');
		event.currentTarget.setAttribute('aria-expanded', String(open));
	});

	const format_code = async () => {
		// 스페이스 들여쓰기는 탭으로 바꾼 뒤 정리합니다. 점검 줄 위치가 어긋나지 않게 원본 칸에도 반영합니다.
		const tabbed = tabify(source_code.value);
		const converted = tabbed !== source_code.value;
		if (converted) {
			source_code.value = tabbed;
			update_counts();
		}
		const input = tabbed.trim();
		if (!input) {
			set_view('source');
			reset_audit();
			set_result('');
			set_status('정리할 코드를 입력해 주세요.', 'error');
			source_code.focus();
			return;
		}
		try {
			const language = language_of(input);
			const output = await run_format(input, language);
			result_type = language;
			// 말줄임으로 실제 내용이 빠졌는지 기억해, 원본을 덮어쓰지 못하게 합니다.
			result_collapsed = collapse_children.checked && (language === 'html' || language === 'xml')
				&& output !== await run_full(input, language);
			set_undo(null);
			set_view('result');
			set_result(output);
			const issue_summary = show_audit(source_code.value, language);
			set_status(`${result_type.toUpperCase()} 코드를 정리했습니다.${converted ? ' 스페이스 들여쓰기는 탭으로 바꿨습니다.' : ''}${result_collapsed ? ' 일부 하위 태그는 …로 줄였습니다.' : ''}${issue_summary ? ` ${issue_summary}을 찾았습니다.` : ''}`, 'success');
		} catch (error) {
			set_status(`정리 중 오류가 발생했습니다: ${error.message}`, 'error');
		}
	};

	// Tab: 들여쓰기, Shift+Tab: 내어쓰기. 여러 줄을 선택하면 줄 단위로 처리합니다.
	const edit_indent = (outdent) => {
		const { value, selectionStart: start, selectionEnd: end } = source_code;
		if (!outdent && !value.slice(start, end).includes('\n')) {
			source_code.setRangeText('\t', start, end, 'end');
		} else {
			const line_start = value.lastIndexOf('\n', start - 1) + 1;
			const block = value.slice(line_start, end);
			const next = outdent ? block.replace(/^(?:\t| {1,4})/gm, '') : block.replace(/^/gm, '\t');
			source_code.setRangeText(next, line_start, end, start === end ? 'end' : 'select');
		}
		update_counts();
	};

	source_code.addEventListener('keydown', (event) => {
		if (event.isComposing) return;
		if (event.key === 'Escape') {
			tab_released = true;
			set_status('다음 Tab 키는 다른 요소로 이동합니다.');
			return;
		}
		if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey && !tab_released) {
			event.preventDefault();
			edit_indent(event.shiftKey);
		} else if (event.key !== 'Shift') {
			tab_released = false;
		}
	});
	source_code.addEventListener('blur', () => { tab_released = false; });
	source_code.addEventListener('input', update_counts);
	document.addEventListener('keydown', (event) => {
		if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
			event.preventDefault();
			format_code();
		}
	});

	source_code.addEventListener('scroll', () => sync_scroll(source_code), { passive: true });
	fold_button.addEventListener('click', () => {
		if (!result_view.has_folds()) return set_status('접을 수 있는 부모 요소가 없습니다.', 'error');
		const closed = result_view.toggle_all();
		fold_button.textContent = closed ? '모두 펼치기' : '모두 접기';
		set_status(closed ? '부모 요소를 모두 접었습니다.' : '모두 펼쳤습니다.');
	});
	get('format_type').addEventListener('change', () => { update_counts(); store_settings(); });

	// Alt+Shift 단축키: event.code를 써서 한글 입력 상태와 Mac Option에서도 동작합니다.
	const shortcuts = {
		KeyC: () => get('copy_button').click(),
		KeyS: () => get('download_button').click(),
		KeyO: () => get('open_button').click(),
		KeyZ: undo,
		KeyU: () => get('swap_button').click(),
		KeyI: () => keep_inline.click(),
		KeyE: () => collapse_children.click(),
		KeyF: () => fold_button.click(),
		KeyK: () => document.querySelector('[data-modal-open="color_dialog"]').click(),
		KeyH: () => document.querySelector('[data-modal-open="help_dialog"]').click(),
	};
	document.addEventListener('keydown', (event) => {
		if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey || event.repeat) return;
		if (!shortcuts[event.code] || document.querySelector('dialog[open]')) return;
		event.preventDefault();
		shortcuts[event.code]();
	});

	get('format_button').addEventListener('click', format_code);
	for (const option of [keep_inline, collapse_children]) option.addEventListener('change', () => { store_settings(); if (result_text) format_code(); });

	get('copy_button').addEventListener('click', async () => {
		if (!result_text) return set_status('복사할 결과가 없습니다.', 'error');
		try {
			await navigator.clipboard.writeText(result_text);
			set_status('결과를 클립보드에 복사했습니다.', 'success');
		} catch {
			set_status('복사 권한이 없습니다. 파일 저장을 사용해 주세요.', 'error');
		}
	});
	get('paste_button').addEventListener('click', async () => {
		try {
			replace_source(await navigator.clipboard.readText());
			set_status('클립보드 내용을 붙여 넣었습니다.', 'success');
		} catch {
			set_status('클립보드를 읽을 수 없습니다. 입력 영역에 직접 붙여 넣어 주세요.', 'error');
		}
		source_code.focus();
	});
	get('swap_button').addEventListener('click', () => {
		if (!result_text) return set_status('옮길 결과가 없습니다.', 'error');
		if (result_collapsed) return set_status('말줄임한 결과는 원본을 덮어쓸 수 없습니다. 말줄임을 끄고 다시 시도해 주세요.', 'error');
		replace_source(result_text);
		set_status('결과를 입력 영역으로 옮겼습니다.', 'success');
		source_code.focus();
	});
	get('clear_button').addEventListener('click', () => {
		replace_source('');
		set_status('입력과 결과를 지웠습니다.', 'success');
		source_code.focus();
	});
	get('download_button').addEventListener('click', () => {
		if (!result_text) return set_status('저장할 결과가 없습니다.', 'error');
		const link = document.createElement('a');
		link.href = URL.createObjectURL(new Blob([result_text], { type: 'text/plain;charset=utf-8' }));
		link.download = `formatted.${result_type}`;
		document.body.append(link);
		link.click();
		link.remove();
		// iOS Safari · Firefox는 바로 해제하면 저장이 취소될 수 있습니다.
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
		set_status('결과 파일을 저장했습니다.', 'success');
	});
	window.addEventListener('pagehide', store_source);
	restore();
	reset_audit();
	sync_tab_roles();
	update_counts();
})();
