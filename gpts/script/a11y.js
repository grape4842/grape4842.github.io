/* WCAG 2.2 AA 중 마크업만 보고 확실히 판단할 수 있는 결함을 찾습니다.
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
	const has_text = (value) => Boolean(value?.replace(/&nbsp;|&#160;|&#xa0;/gi, '').trim());

	const audit_html = (code) => {
		const elements = [];
		const collect = (nodes, parent) => {
			for (const node of nodes) {
				if (node.type !== 'element') continue;
				node.attributes = attributes_of(node.open);
				node.parent = parent;
				node.hidden = Boolean(parent?.hidden) || 'hidden' in node.attributes || node.attributes['aria-hidden'] === 'true';
				elements.push(node);
				collect(node.children, node);
			}
		};
		collect(parse_html(code), null);

		const ids = new Map();
		for (const node of elements) {
			const { id } = node.attributes;
			if (id) ids.set(id, [...(ids.get(id) ?? []), node]);
		}
		const labelled = new Set(elements.filter((node) => node.name === 'label').map((node) => node.attributes.for));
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
			const line = code.slice(0, node.start).split('\n').length;
			issues.push({ line, start: node.start, criterion, message, tag: node.open });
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
			for (const target of ids.get(attributes.id)?.slice(1) ?? []) {
				if (target === node) report(node, '4.1.2 이름·역할·값', `id="${attributes.id}"가 중복됩니다.`);
			}
			for (const reference of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
				const missing = (attributes[reference] ?? '').split(/\s+/).filter((id) => id && !ids.has(id));
				// 조각 코드는 대상이 바깥에 있을 수 있어, 문서 전체를 넣었을 때만 알립니다.
				if (missing.length && elements.some((other) => other.name === 'html')) report(node, '1.3.1 정보와 관계', `${reference}가 가리키는 id(${missing.join(', ')})가 없습니다.`);
			}

			if (node.hidden) {
				const focusable = (name === 'a' && 'href' in attributes) || ['button', 'select', 'textarea'].includes(name) || (name === 'input' && type !== 'hidden');
				if (focusable && attributes['aria-hidden'] === 'true' && attributes.tabindex !== '-1') report(node, '4.1.2 이름·역할·값', '초점을 받는 요소를 aria-hidden으로 숨겼습니다.');
				continue;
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
		return issues.sort((first, second) => first.start - second.start);
	};

	if (typeof module === 'object' && module.exports) module.exports = { audit_html };
	else window.code_audit = { audit_html };
})();
