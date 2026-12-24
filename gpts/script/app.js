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
	const paint = (area, language) => {
		const code = area.value;
		const enabled = code.length > 0 && code.length <= highlight_limit;
		area.parentElement.classList.toggle('is_highlighted', enabled);
		area.previousElementSibling.firstElementChild.innerHTML = enabled ? `${highlight(code, language)}\n ` : '';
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

	const update_counts = () => {
		paint(source_code, language_of(source_code.value));
		source_count.textContent = `${source_code.value.length.toLocaleString('ko-KR')}자`;
		result_count.textContent = `${result_text.length.toLocaleString('ko-KR')}자`;
	};

	const escape_html = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const set_result = (text) => {
		result_text = text;
		result_view.render(text, text.length <= highlight_limit ? highlight(text, result_type) : escape_html(text));
		fold_button.textContent = '모두 접기';
		update_counts();
	};

	// 원본의 해당 줄을 선택하고 보이는 곳으로 스크롤합니다.
	const go_to = (start) => {
		const end = source_code.value.indexOf('\n', start);
		source_code.focus({ preventScroll: true });
		source_code.setSelectionRange(start, end < 0 ? source_code.value.length : end);
		const code_element = source_code.previousElementSibling.firstElementChild;
		const walker = document.createTreeWalker(code_element, NodeFilter.SHOW_TEXT);
		let offset = start;
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (offset >= node.length) { offset -= node.length; continue; }
			const range = document.createRange();
			range.setStart(node, offset);
			range.setEnd(node, offset + 1);
			source_code.scrollTop = range.getBoundingClientRect().top - code_element.getBoundingClientRect().top - 24;
			break;
		}
		source_code.scrollIntoView({ block: 'center' });
	};
	const show_audit = (code, language) => {
		const card = get('audit_card');
		card.hidden = language !== 'html';
		if (card.hidden) return 0;
		const issues = audit_html(code);
		get('audit_summary').textContent = issues.length ? `결함 ${issues.length}건을 찾았습니다.` : '확인한 항목에서 결함을 찾지 못했습니다.';
		get('audit_list').replaceChildren(...issues.map(({ line, start, criterion, message, tag }) => {
			const item = document.createElement('li');
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'button button_small';
			button.textContent = `${line}번째 줄`;
			button.addEventListener('click', () => go_to(start));
			const text = document.createElement('div');
			text.innerHTML = '<strong></strong><span></span><code></code>';
			text.children[0].textContent = criterion;
			text.children[1].textContent = message;
			text.children[2].textContent = tag.length > 100 ? `${tag.slice(0, 100)}…` : tag;
			item.append(button, text);
			return item;
		}));
		return issues.length;
	};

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
			set_result('');
			get('audit_card').hidden = true;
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
			set_result(output);
			const issue_count = show_audit(source_code.value, language);
			set_status(`${result_type.toUpperCase()} 코드를 정리했습니다.${converted ? ' 스페이스 들여쓰기는 탭으로 바꿨습니다.' : ''}${result_collapsed ? ' 일부 하위 태그는 …로 줄였습니다.' : ''}${issue_count ? ` 접근성 결함 ${issue_count}건이 있습니다.` : ''}`, 'success');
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
	get('format_type').addEventListener('change', update_counts);

	// Alt+Shift 단축키: event.code를 써서 한글 입력 상태와 Mac Option에서도 동작합니다.
	const shortcuts = {
		KeyC: () => get('copy_button').click(),
		KeyS: () => get('download_button').click(),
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
	for (const option of [keep_inline, collapse_children]) option.addEventListener('change', () => { if (result_text) format_code(); });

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
			source_code.value = await navigator.clipboard.readText();
			update_counts();
			set_status('클립보드 내용을 붙여 넣었습니다.', 'success');
		} catch {
			set_status('클립보드를 읽을 수 없습니다. 입력 영역에 직접 붙여 넣어 주세요.', 'error');
		}
		source_code.focus();
	});
	get('swap_button').addEventListener('click', () => {
		if (!result_text) return set_status('옮길 결과가 없습니다.', 'error');
		if (result_collapsed) return set_status('말줄임한 결과는 원본을 덮어쓸 수 없습니다. 말줄임을 끄고 다시 시도해 주세요.', 'error');
		source_code.value = result_text;
		set_result('');
		get('audit_card').hidden = true;
		set_status('결과를 입력 영역으로 옮겼습니다.', 'success');
		source_code.focus();
	});
	get('clear_button').addEventListener('click', () => {
		source_code.value = '';
		set_result('');
		get('audit_card').hidden = true;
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
	update_counts();
})();
