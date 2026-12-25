/* HTML · CSS 정리 로직 (화면과 분리: node에서 require해 검사할 수 있습니다) */
(() => {
	'use strict';

	const indent = (depth) => '\t'.repeat(Math.max(0, depth));
	// \s는 줄바꿈 없는 공백(U+00A0)까지 지우므로 HTML 공백만 따로 정합니다.
	const collapse = (text) => text.replace(/[ \t\r\n\f]+/g, ' ');
	const trim_html = (text) => collapse(text).replace(/^ | $/g, '');

	const void_tags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
	const raw_tags = new Set(['pre', 'textarea', 'script', 'style']);
	const inline_tags = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'button', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'img', 'input', 'kbd', 'label', 'mark', 'q', 's', 'samp', 'select', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr']);
	const closes_p = ['address', 'article', 'aside', 'blockquote', 'details', 'dialog', 'div', 'dl', 'fieldset', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'main', 'menu', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul'];

	// 닫는 태그를 생략할 수 있는 요소: 새 태그 이름 → [자동으로 닫을 요소, 탐색을 멈출 요소]
	const auto_close = {
		li: [['li'], ['ul', 'ol', 'menu']],
		dt: [['dt', 'dd'], ['dl']],
		dd: [['dt', 'dd'], ['dl']],
		tr: [['tr'], ['table']],
		td: [['td', 'th'], ['tr', 'table']],
		th: [['td', 'th'], ['tr', 'table']],
		thead: [['thead', 'tbody', 'tfoot'], ['table']],
		tbody: [['thead', 'tbody', 'tfoot'], ['table']],
		tfoot: [['thead', 'tbody', 'tfoot'], ['table']],
		option: [['option'], ['select', 'datalist', 'optgroup']],
		optgroup: [['optgroup'], ['select']],
	};
	for (const name of closes_p) auto_close[name] = [['p'], ['div', 'section', 'article', 'li', 'td', 'th', 'button', 'body']];

	const format_css = (code, base_depth = 0) => {
		const lines = [];
		let depth = base_depth;
		let token = '';
		let paren_depth = 0;
		const push = (text) => lines.push(`${indent(depth)}${text}`);
		const take = () => { const value = token.trim(); token = ''; return value; };
		const format_declaration = (value) => {
			if (value.startsWith('@')) return value;
			const colon = value.indexOf(':');
			if (colon < 0) return value;
			return `${value.slice(0, colon).trim()}: ${value.slice(colon + 1).trim()}`;
		};
		for (let index = 0; index < code.length; index += 1) {
			const character = code[index];
			if (character === '/' && code[index + 1] === '*') {
				const end = code.indexOf('*/', index + 2);
				const stop = end < 0 ? code.length : end + 2;
				const comment = code.slice(index, stop);
				if (token.trim()) token += comment;
				else push(comment);
				index = stop - 1;
			} else if (character === '"' || character === "'") {
				let end = index + 1;
				while (end < code.length && code[end] !== character && code[end] !== '\n') end += code[end] === '\\' ? 2 : 1;
				token += code.slice(index, end + 1);
				index = end;
			} else if (character === '\\') {
				token += character + (code[index + 1] ?? '');
				index += 1;
			} else if (/\s/.test(character)) {
				if (token && !token.endsWith(' ')) token += ' ';
			} else if (character === '(') {
				paren_depth += 1;
				token += character;
			} else if (character === ')') {
				paren_depth -= 1;
				token += character;
			} else if (paren_depth > 0) {
				// url(data:…;base64,…) 처럼 괄호 안의 ; , { } 는 그대로 둡니다.
				token += character;
			} else if (character === '{') {
				// 선택자의 콜론(a:hover, ::before)은 건드리지 않고, @규칙 조건의 콜론만 띄웁니다.
				let prelude = take();
				if (/^@(media|supports|container)/i.test(prelude)) prelude = prelude.replace(/\(\s*([\w-]+)\s*:\s*/g, '($1: ');
				push(prelude ? `${prelude} {` : '{');
				depth += 1;
			} else if (character === ';') {
				const value = take();
				if (value) push(`${format_declaration(value)};`);
			} else if (character === '}') {
				const value = take();
				if (value) push(`${format_declaration(value)};`);
				depth = Math.max(base_depth, depth - 1);
				push('}');
			} else if (character === ',') {
				token = `${token.trimEnd()}, `;
			} else {
				token += character;
			}
		}
		const rest = take();
		if (rest) push(format_declaration(rest));
		return lines.join('\n');
	};

	// 따옴표 안의 >를 태그 끝으로 보지 않도록 한 글자씩 읽습니다.
	const find_tag_end = (code, start) => {
		let quote = '';
		let after_equals = false;
		for (let index = start + 1; index < code.length; index += 1) {
			const character = code[index];
			if (quote) {
				if (character === quote) quote = '';
			} else if (after_equals && (character === '"' || character === "'")) {
				quote = character;
				after_equals = false;
			} else if (character === '>') {
				return index + 1;
			} else if (character === '=') {
				after_equals = true;
			} else if (!/\s/.test(character)) {
				after_equals = false;
			}
		}
		return code.length;
	};

	const parse_html = (code, xml = false) => {
		const root = { type: 'element', name: '', children: [] };
		const stack = [root];
		const add = (node) => stack[stack.length - 1].children.push(node);
		const add_text = (text) => {
			const siblings = stack[stack.length - 1].children;
			const last = siblings[siblings.length - 1];
			if (last?.type === 'text') last.text += text;
			else add({ type: 'text', text });
		};
		let index = 0;
		while (index < code.length) {
			const rest_start = code.slice(index, index + 4);
			if (rest_start === '<!--') {
				const end = code.indexOf('-->', index + 4);
				const stop = end < 0 ? code.length : end + 3;
				add({ type: 'comment', text: code.slice(index, stop) });
				index = stop;
				continue;
			}
			if (code.startsWith('<![CDATA[', index)) {
				const end = code.indexOf(']]>', index + 9);
				const stop = end < 0 ? code.length : end + 3;
				add({ type: 'comment', text: code.slice(index, stop) });
				index = stop;
				continue;
			}
			if (!/^<(?:[\p{L}_:]|\/[\p{L}_:]|!|\?)/u.test(rest_start)) {
				const next = code.indexOf('<', index + 1);
				const stop = next < 0 ? code.length : next;
				add_text(code.slice(index, stop));
				index = stop;
				continue;
			}
			const stop = find_tag_end(code, index);
			const tag = code.slice(index, stop);
			index = stop;
			if (/^<[!?]/.test(tag)) { add({ type: 'comment', text: tag }); continue; }
			const written = tag.match(/^<\/?([^\s/>]+)/)[1];
			// XML은 대소문자를 구분하고, HTML의 빈 요소·생략 규칙이 없습니다.
			const name = xml ? written : written.toLowerCase();
			if (tag[1] === '/') {
				const found = stack.map((node) => node.name).lastIndexOf(name);
				if (found > 0) { stack[found].close = tag; stack.length = found; } else add({ type: 'comment', text: tag, stray: name, start: index - tag.length });
				continue;
			}
			const rule = !xml && auto_close[name];
			if (rule) {
				for (let level = stack.length - 1; level > 0; level -= 1) {
					if (rule[0].includes(stack[level].name)) { stack.length = level; break; }
					if (rule[1].includes(stack[level].name)) break;
				}
			}
			const node = { type: 'element', name, open: tag, close: '', children: [], start: index - tag.length };
			add(node);
			if (!xml && raw_tags.has(name)) {
				const close_pattern = new RegExp(`</${name}(?=[\\s/>])[^>]*>`, 'ig');
				close_pattern.lastIndex = index;
				const match = close_pattern.exec(code);
				node.raw = code.slice(index, match ? match.index : code.length);
				node.close = match ? match[0] : '';
				index = match ? close_pattern.lastIndex : code.length;
			} else if (!(!xml && void_tags.has(name)) && !tag.endsWith('/>')) {
				stack.push(node);
			}
		}
		return root.children;
	};

	const is_inline = (node) => {
		if (node.type !== 'element') return true;
		return inline_tags.has(node.name) && node.children.every(is_inline);
	};

	const inline_string = (node) => {
		if (node.type === 'text') return collapse(node.text);
		if (node.type === 'comment') return node.text;
		return node.open + node.children.map(inline_string).join('') + node.close;
	};

	const format_raw = (node, depth) => {
		const { name, open, close, raw } = node;
		// pre · textarea는 공백 한 칸도 화면에 나타나므로 앞뒤에 아무것도 넣지 않습니다.
		if (name === 'pre' || name === 'textarea') return `${indent(depth)}${open}${raw}${close}`;
		if (!raw.trim()) return `${indent(depth)}${open}${close}`;
		let body;
		if (name === 'style') {
			body = format_css(raw, depth + 1);
		} else {
			const source = raw.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd();
			// 여러 줄 문자열(백틱, 줄 끝 \)이 있으면 들여쓰기를 바꾸는 순간 값이 달라져 원문 그대로 둡니다.
			if (/`|\\\r?\n/.test(source)) {
				body = source;
			} else {
				const rows = source.split(/\r?\n/);
				const margins = rows.filter((row) => row.trim()).map((row) => row.match(/^[ \t]*/)[0].length);
				const margin = Math.min(...margins);
				body = rows.map((row) => (row.trim() ? indent(depth + 1) + row.slice(margin) : '')).join('\n');
			}
		}
		return [`${indent(depth)}${open}`, body, close && `${indent(depth)}${close}`].filter(Boolean).join('\n');
	};

	// 부모 태그만으로 뜻이 전달되는 요소 → 말줄임해도 남길 하위 태그(접근 가능한 이름·자막)
	const collapsible = new Map([['svg', ['title', 'desc']], ['iframe', []], ['canvas', []], ['object', []], ['map', []], ['video', ['track']], ['audio', ['track']]]);
	const collapse_nodes = (nodes) => {
		for (const node of nodes) {
			if (node.type !== 'element') continue;
			const keep = collapsible.get(node.name);
			if (!keep) { collapse_nodes(node.children); continue; }
			const kept = node.children.filter((child) => keep.includes(child.name));
			const hidden = node.children.some((child) => !kept.includes(child) && (child.type !== 'text' || child.text.trim()));
			if (!hidden) continue;
			node.children = [...kept, { type: 'text', text: '…' }];
			node.collapsed = !kept.length;
		}
		return nodes;
	};

	const format_html = (code, { keep_inline = false, collapse_children = false } = {}) => {
		const lines = [];
		const render = (nodes, depth) => {
			let run = [];
			const flush = () => {
				const text = run.map(inline_string).join('').replace(/^[ \n]+|[ \n]+$/g, '');
				if (text) lines.push(indent(depth) + text);
				run = [];
			};
			for (const node of nodes) {
				if (keep_inline && is_inline(node)) { run.push(node); continue; }
				flush();
				if (node.type === 'text') {
					const text = trim_html(node.text);
					if (text) lines.push(indent(depth) + text);
				} else if (node.type === 'comment') {
					lines.push(indent(depth) + node.text);
				} else if (node.collapsed) {
					lines.push(`${indent(depth)}${node.open}…${node.close}`);
				} else if (node.raw !== undefined) {
					lines.push(format_raw(node, depth));
				} else if (keep_inline && node.children.length && node.children.every(is_inline)) {
					lines.push(indent(depth) + node.open + node.children.map(inline_string).join('').replace(/^ | $/g, '') + node.close);
				} else {
					lines.push(indent(depth) + node.open);
					render(node.children, depth + 1);
					if (node.close) lines.push(indent(depth) + node.close);
				}
			}
			flush();
		};
		const tree = parse_html(code);
		render(collapse_children ? collapse_nodes(tree) : tree, 0);
		return lines.join('\n');
	};

	// XML: 글자만 든 요소는 값이 바뀌지 않도록 한 줄에 원문 그대로 둡니다.
	const format_xml = (code, { collapse_children = false } = {}) => {
		const lines = [];
		const render = (nodes, depth) => {
			for (const node of nodes) {
				if (node.type !== 'element') {
					const text = node.type === 'text' ? node.text.trim() : node.text;
					if (text) lines.push(indent(depth) + text);
				} else if (node.children.every((child) => child.type === 'text')) {
					lines.push(indent(depth) + node.open + node.children.map((child) => child.text).join('') + node.close);
				} else {
					lines.push(indent(depth) + node.open);
					render(node.children, depth + 1);
					if (node.close) lines.push(indent(depth) + node.close);
				}
			}
		};
		const tree = parse_html(code, true);
		render(collapse_children ? collapse_nodes(tree) : tree, 0);
		return lines.join('\n');
	};

	// JSON.stringify는 큰 정수와 1.0 같은 표기를 바꾸므로, 검사만 하고 원문 토큰을 다시 배치합니다.
	const format_json = (code) => {
		JSON.parse(code);
		const tokens = code.match(/"(?:\\.|[^"\\])*"|[{}[\]:,]|[^\s{}[\]:,"]+/g);
		let result = '';
		let depth = 0;
		tokens.forEach((token, index) => {
			if (token === '{' || token === '[') {
				depth += 1;
				const empty = tokens[index + 1] === '}' || tokens[index + 1] === ']';
				result += empty ? token : `${token}\n${indent(depth)}`;
			} else if (token === '}' || token === ']') {
				depth -= 1;
				const empty = tokens[index - 1] === '{' || tokens[index - 1] === '[';
				result += empty ? token : `\n${indent(depth)}${token}`;
			} else if (token === ',') {
				result += `,\n${indent(depth)}`;
			} else {
				result += token === ':' ? ': ' : token;
			}
		});
		return result;
	};

	// 스페이스로 들여쓴 코드를 탭으로 바꿉니다. 공백이 곧 내용인 pre · textarea · 백틱 문자열 안은 그대로 둡니다.
	const tabify = (code) => {
		const kept = [...code.matchAll(/<(pre|textarea)\b[\s\S]*?<\/\1\s*>|`(?:\\[\s\S]|[^`\\])*`/gi)].map((match) => [match.index, match.index + match[0].length]);
		let offset = 0;
		const lines = code.split('\n').map((text) => {
			const line = { text, protected: kept.some(([start, end]) => offset > start && offset < end) };
			offset += text.length + 1;
			return line;
		});
		const widths = lines.filter((line) => !line.protected).map((line) => line.text.match(/^ *(?=\S)/)?.[0].length ?? 0).filter((width) => width > 1);
		if (!widths.length) return code;
		const unit = Math.min(...widths, 8);
		return lines.map((line) => (line.protected ? line.text : line.text.replace(/^[ \t]+/, (margin) => {
			const columns = [...margin].reduce((sum, character) => sum + (character === '\t' ? unit : 1), 0);
			// 1칸짜리(주석의 ' *' 등)처럼 남는 칸은 스페이스로 둡니다.
			return '\t'.repeat(Math.floor(columns / unit)) + ' '.repeat(columns % unit);
		}))).join('\n');
	};

	const detect_type = (code) => {
		const text = code.trim();
		if (/^<(\?xml|svg|rss|feed)[\s>]/i.test(text)) return 'xml';
		if (text.startsWith('<')) return 'html';
		if (/^[{[]/.test(text)) {
			try { JSON.parse(text); return 'json'; } catch { /* JSON이 아니면 아래에서 다시 판단 */ }
		}
		if (/(^|[\n;{}])\s*(const|let|var|function|import|export|class|async|return|if|for|while)\b|=>|\bconsole\.|^\s*\/\/|^\s*\(/.test(text)) return 'js';
		return 'css';
	};

	const api = { format_css, format_html, format_xml, format_json, detect_type, find_tag_end, parse_html, tabify };
	if (typeof module === 'object' && module.exports) module.exports = api;
	else window.code_formatter = api;
})();
