/* WCAG 2.2 AA 중 마크업만 보고 확실히 판단할 수 있는 결함(kind: a11y)과 HTML 문법 오류·주의(kind: markup)를 찾습니다.
 * 색 대비·초점 순서·자막 내용처럼 화면이나 사람의 판단이 필요한 항목은 검사하지 않습니다. */
(() => {
	'use strict';

	const { parse_html } = typeof module === 'object' && module.exports ? require('./formatter.js') : window.code_formatter;

	const attributes_of = (tag) => {
		const result = {};
		const body = tag.replace(/^<\/?[^\s/>]+/, '').replace(/\/?>$/, '');
		for (const [, name, double, single, bare] of body.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
			result[name.toLowerCase()] ??= double ?? single ?? bare ?? '';
		}
		return result;
	};
	// 닫는 태그를 생략해도 되는 요소: 오류가 아니라 주의로 한 번만 알립니다.
	const optional_close = new Set(['p', 'li', 'dt', 'dd', 'option', 'optgroup', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'colgroup', 'caption', 'rt', 'rp']);
	const never_closed = new Set(['html', 'head', 'body', 'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
	const list_children = ['li', 'script', 'template'];
	const allowed_children = {
		ul: list_children,
		ol: list_children,
		menu: list_children,
		dl: ['dt', 'dd', 'div', 'script', 'template'],
		table: ['caption', 'colgroup', 'thead', 'tbody', 'tfoot', 'tr', 'script', 'template'],
		tr: ['td', 'th', 'script', 'template'],
	};
	const roles = new Set('alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading image img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem'.split(' '));
	// 스스로 조작을 받거나, 누르는 동작을 덧붙여도 키보드 문제가 되지 않는 요소입니다.
	const click_ready = new Set(['a', 'area', 'button', 'input', 'select', 'textarea', 'label', 'summary', 'option', 'html', 'body', 'form', 'dialog', 'video', 'audio', 'iframe']);
	const has_text = (value) => Boolean(value?.replace(/&nbsp;|&#160;|&#xa0;/gi, '').trim());

	const audit_html = (code) => {
		const elements = [];
		const stray_tags = [];
		const collect = (nodes, parent) => {
			for (const node of nodes) {
				if (node.stray) stray_tags.push(node);
				if (node.type !== 'element') continue;
				node.attributes = attributes_of(node.open);
				node.parent = parent;
				node.foreign = Boolean(parent?.foreign) || node.name === 'svg' || node.name === 'math';
				node.hidden = Boolean(parent?.hidden) || 'hidden' in node.attributes || node.attributes['aria-hidden'] === 'true';
				elements.push(node);
				collect(node.children, node);
			}
		};
		collect(parse_html(code), null);

		const ids = new Map();
		for (const node of elements) {
			const { id } = node.attributes;
			if (!id) continue;
			if (ids.has(id)) ids.get(id).push(node);
			else ids.set(id, [node]);
		}
		const labelled = new Set(elements.filter((node) => node.name === 'label').map((node) => node.attributes.for));
		const referenced = new Set(elements.flatMap(({ attributes }) => ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls'].flatMap((name) => (attributes[name] ?? '').split(/\s+/))));
		const is_document = elements.some((node) => node.name === 'html');
		const ancestor = (node, name) => {
			for (let current = node.parent; current; current = current.parent) if (current.name === name) return current;
			return null;
		};

		// 접근 가능한 이름이 있는지 확인합니다 (aria → 내용 → title).
		const content_name = (node) => node.children.some((child) => {
			if (child.type === 'text') return has_text(child.text);
			if (child.type !== 'element' || child.attributes['aria-hidden'] === 'true' || 'hidden' in child.attributes) return false;
			if (has_text(child.attributes['aria-label']) || has_text(child.attributes['aria-labelledby'])) return true;
			if (child.name === 'img') return has_text(child.attributes.alt) || has_text(child.attributes.title);
			return content_name(child) || has_text(child.attributes.title);
		}) || has_text(node.raw);
		const aria_name = ({ attributes }) => has_text(attributes['aria-label']) || has_text(attributes['aria-labelledby']) || has_text(attributes.title);

		const issues = [];
		const report = (node, criterion, message) => {
			issues.push({ kind: 'a11y', start: node.start, criterion, message, tag: node.open });
		};
		const report_markup = (node, criterion, message) => {
			issues.push({ kind: 'markup', start: node.start, criterion, message, tag: node.open ?? node.text });
		};
		const is_control = ({ name, attributes }) => (name === 'a' && 'href' in attributes) || ['button', 'select', 'textarea', 'iframe'].includes(name)
			|| (name === 'input' && attributes.type?.toLowerCase() !== 'hidden') || (['video', 'audio'].includes(name) && 'controls' in attributes);
		const contains_control = (node) => node.children.some((child) => child.type === 'element' && (is_control(child) || contains_control(child)));

		const omitted = new Map();
		const check_markup = (node) => {
			const { name, attributes, parent } = node;
			if (!node.foreign && !never_closed.has(name)) {
				if (node.open.endsWith('/>')) {
					report_markup(node, '오류 · 닫는 태그', `HTML에서 <${name}/>는 닫힌 것으로 처리되지 않습니다. </${name}>을 쓰세요.`);
				} else if (!node.close) {
					if (optional_close.has(name)) omitted.set(name, { first: omitted.get(name)?.first ?? node, count: (omitted.get(name)?.count ?? 0) + 1 });
					else report_markup(node, '오류 · 닫는 태그', `${name}의 닫는 태그가 없습니다.`);
				}
			}
			const allowed = parent && allowed_children[parent.name];
			if (allowed && !allowed.includes(name)) report_markup(node, '오류 · 포함 관계', `${parent.name} 바로 아래에 ${name}을(를) 둘 수 없습니다.`);
			if (is_control(node) || name === 'a') {
				const outer = ancestor(node, 'a') ?? ancestor(node, 'button');
				if (outer) report_markup(node, '오류 · 포함 관계', `${outer.name} 안에 조작 요소 ${name}을(를) 넣을 수 없습니다.`);
			}
			// {{role}} 같은 템플릿 문법은 실제 값을 알 수 없어 건너뜁니다.
			if (attributes.role && !/[{<$]/.test(attributes.role)) {
				const wrong = attributes.role.toLowerCase().split(/\s+/).filter((role) => role && !roles.has(role) && !/^(doc|graphics)-/.test(role));
				if (wrong.length) report_markup(node, '오류 · role', `role="${wrong.join(' ')}"은(는) 없는 역할이라 무시됩니다.`);
			}
			if (Number(attributes.tabindex) > 0) report_markup(node, '주의 · 초점 순서', `tabindex="${attributes.tabindex}"는 초점 순서를 뒤바꿉니다. 0이나 -1을 쓰세요.`);
			if (attributes.id && ids.get(attributes.id)[0] !== node) {
				const message = `id="${attributes.id}"가 중복됩니다.`;
				if (referenced.has(attributes.id)) report(node, '4.1.2 이름·역할·값', `${message} 레이블이나 설명이 다른 요소에 연결될 수 있습니다.`);
				else report_markup(node, '오류 · id', message);
			}
		};

		for (const node of elements) {
			const { name, attributes } = node;
			const type = (attributes.type ?? '').toLowerCase();

			if (name === 'html' && !has_text(attributes.lang)) report(node, '3.1.1 페이지 언어', 'html에 lang 속성이 없습니다.');
			if (name === 'head' && !elements.some((other) => other.name === 'title' && other.parent === node && other.children.some((child) => has_text(child.text)))) {
				report(node, '2.4.2 페이지 제목', 'head에 내용이 있는 title이 없습니다.');
			}
			if (name === 'meta' && attributes.name?.toLowerCase() === 'viewport') {
				const content = attributes.content ?? '';
				const scale = content.match(/maximum-scale\s*=\s*([\d.]+)/i);
				if (/user-scalable\s*=\s*(no|0)\b/i.test(content) || (scale && Number(scale[1]) < 2)) report(node, '1.4.4 글자 크기 조정', '화면 확대를 막고 있습니다.');
			}
			if (name === 'meta' && attributes['http-equiv']?.toLowerCase() === 'refresh' && !/^\s*0\s*(;|$)/.test(attributes.content ?? '')) {
				report(node, '2.2.1 시간 조절', '시간이 지나면 자동으로 새로고침하거나 이동합니다.');
			}
			if (name === 'marquee' || name === 'blink') report(node, '2.2.2 일시정지·정지', `${name}는 움직임을 멈출 수 없습니다.`);
			check_markup(node);
			for (const reference of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
				const missing = (attributes[reference] ?? '').split(/\s+/).filter((id) => id && !ids.has(id));
				// 조각 코드는 대상이 바깥에 있을 수 있어, 문서 전체를 넣었을 때만 알립니다.
				if (missing.length && is_document) report(node, '1.3.1 정보와 관계', `${reference}가 가리키는 id(${missing.join(', ')})가 없습니다.`);
			}

			if (node.hidden) {
				const focusable = (name === 'a' && 'href' in attributes) || ['button', 'select', 'textarea'].includes(name) || (name === 'input' && type !== 'hidden');
				if (focusable && attributes['aria-hidden'] === 'true' && attributes.tabindex !== '-1') report(node, '4.1.2 이름·역할·값', '초점을 받는 요소를 aria-hidden으로 숨겼습니다.');
				continue;
			}

			if ('onclick' in attributes && !click_ready.has(name) && !node.foreign && !contains_control(node)) {
				if (!('tabindex' in attributes)) report(node, '2.1.1 키보드', `onclick이 있는 ${name}에 키보드로 갈 수 없습니다. button을 쓰세요.`);
				else if (!has_text(attributes.role)) report(node, '4.1.2 이름·역할·값', `onclick이 있는 ${name}에 role이 없습니다. button을 쓰세요.`);
			}
			if (name === 'img' && !('alt' in attributes) && !aria_name(node) && !['presentation', 'none'].includes(attributes.role)) {
				report(node, '1.1.1 텍스트 아닌 콘텐츠', 'img에 alt 속성이 없습니다. 장식이면 alt=""를 넣으세요.');
			}
			if (name === 'area' && 'href' in attributes && !has_text(attributes.alt) && !aria_name(node)) report(node, '1.1.1 텍스트 아닌 콘텐츠', 'area에 alt가 없습니다.');
			if (name === 'svg' && attributes.role === 'img' && !aria_name(node) && !node.children.some((child) => child.name === 'title' && content_name(child))) {
				report(node, '1.1.1 텍스트 아닌 콘텐츠', 'role="img"인 svg에 이름(title · aria-label)이 없습니다.');
			}
			if (name === 'iframe' && !aria_name(node)) report(node, '4.1.2 이름·역할·값', 'iframe에 title이 없습니다.');
			if (name === 'a') {
				if (!('href' in attributes)) {
					// 내용 없는 name·id 앵커는 이동 위치 표시라 제외합니다.
					const is_target = (attributes.id || attributes.name) && !content_name(node);
					if (!is_target) report(node, '2.1.1 키보드', 'a에 href가 없어 키보드로 쓸 수 없습니다. 동작 버튼이면 button을 쓰세요.');
				} else if (!aria_name(node) && !content_name(node)) {
					report(node, '2.4.4 링크 목적', '링크에 이름이 없습니다.');
				}
			}
			if ((name === 'button' || attributes.role === 'button') && !aria_name(node) && !content_name(node)) report(node, '4.1.2 이름·역할·값', '버튼에 이름이 없습니다.');
			if (name === 'input' && type === 'image' && !has_text(attributes.alt) && !aria_name(node)) report(node, '1.1.1 텍스트 아닌 콘텐츠', '이미지 버튼에 alt가 없습니다.');
			if (name === 'input' && type === 'button' && !has_text(attributes.value) && !aria_name(node)) report(node, '4.1.2 이름·역할·값', '버튼에 이름(value)이 없습니다.');
			const is_field = name === 'select' || name === 'textarea' || (name === 'input' && !['hidden', 'submit', 'reset', 'button', 'image'].includes(type));
			if (is_field && !aria_name(node) && !ancestor(node, 'label') && !(attributes.id && labelled.has(attributes.id))) {
				report(node, '3.3.2 레이블', `${name}에 연결된 label이 없습니다. placeholder는 레이블을 대신할 수 없습니다.`);
			}
			if (/^h[1-6]$/.test(name) && !aria_name(node) && !content_name(node)) report(node, '2.4.6 제목과 레이블', `${name} 제목이 비어 있습니다.`);
		}
		for (const node of stray_tags) {
			const hint = node.stray === 'p' ? ' p 안에 블록 요소를 넣으면 p가 먼저 닫힙니다.' : '';
			report_markup(node, '오류 · 닫는 태그', `</${node.stray}>에 맞는 여는 태그가 없습니다.${hint}`);
		}
		for (const [name, { first, count }] of omitted) {
			report_markup(first, '주의 · 닫는 태그', `${name}의 닫는 태그를 ${count}곳에서 생략했습니다. 문법상 허용될 수 있지만 의도한 것인지 확인하세요.`);
		}
		issues.sort((first, second) => first.start - second.start);
		// 줄 번호는 앞에서부터 한 번만 셉니다.
		let line = 1;
		let offset = 0;
		for (const issue of issues) {
			for (let next = code.indexOf('\n', offset); next >= 0 && next < issue.start; next = code.indexOf('\n', offset)) {
				line += 1;
				offset = next + 1;
			}
			issue.line = line;
		}
		return issues;
	};

	if (typeof module === 'object' && module.exports) module.exports = { audit_html };
	else window.code_audit = { audit_html };
})();
