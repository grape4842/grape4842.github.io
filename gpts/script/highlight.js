/* 구문 색상: 코드를 글자 하나 바꾸지 않고 <span class="token_종류">로 감쌉니다. */
(() => {
	'use strict';

	const { find_tag_end } = typeof module === 'object' && module.exports ? require('./formatter.js') : window.code_formatter;
	const escape_html = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const span = (type, text) => (text ? `<span class="token_${type}">${escape_html(text)}</span>` : '');
	// 따옴표는 무채색으로 두고 안쪽 글자에만 색을 입힙니다.
	const paint = (type, text) => {
		const quote = text && type !== 'comment' ? text.match(/^["'`]/)?.[0] : undefined;
		if (!quote) return span(type, text);
		const closed = text.length > 1 && text.endsWith(quote);
		return span('punct', quote) + span(type, text.slice(1, closed ? -1 : undefined)) + (closed ? span('punct', quote) : '');
	};

	// 정규식에 맞는 부분만 색을 입히고 나머지는 그대로 둡니다.
	const scan = (code, pattern, pick) => {
		let result = '';
		let last = 0;
		for (const match of code.matchAll(pattern)) {
			result += escape_html(code.slice(last, match.index)) + pick(match);
			last = match.index + match[0].length;
		}
		return result + escape_html(code.slice(last));
	};

	const selector_pattern = /(\/\*[\s\S]*?(?:\*\/|$))|("(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)|(@[\w-]+|::?[\w-]+)|(#[^\s.#:[\]()>+~,{]+)|(\.-?[^\s\d.#:[\]()>+~,{][^\s.#:[\]()>+~,{]*)|(\[[^\]\n]*\]?)|(\d+(?:\.\d+)?(?:%|[a-z]+)?)|([a-zA-Z][\w-]*)/g;
	const declaration_pattern = /(\/\*[\s\S]*?(?:\*\/|$))|("(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)|(@[\w-]+)|(![\w-]+)|(#[\da-fA-F]{3,8}\b|-?(?:\d*\.)?\d+(?:%|[a-zA-Z]+)?)|(-{0,2}[a-zA-Z_][\w-]*)/g;

	const paint_selector = (text) => scan(text, selector_pattern, ([all, comment, string, keyword, id, class_name, attribute, number]) => {
		const type = comment ? 'comment' : string ? 'string' : keyword ? 'keyword' : id ? 'id' : class_name ? 'class' : attribute ? 'attribute' : number ? 'number' : 'tag';
		return paint(type, all);
	});

	const paint_declaration = (text) => {
		const colon = text.indexOf(':');
		const is_property = colon >= 0 && !text.trimStart().startsWith('@');
		const value = (part) => scan(part, declaration_pattern, ([all, comment, string, at, important, number]) => {
			const type = comment ? 'comment' : string ? 'string' : at || important ? 'keyword' : number ? 'number' : 'value';
			return paint(type, all);
		});
		if (!is_property) return value(text);
		const name = text.slice(0, colon);
		const painted = scan(name, /(\/\*[\s\S]*?(?:\*\/|$))|([\w-]+)/g, ([all, comment]) => paint(comment ? 'comment' : 'attribute', all));
		return `${painted}:${value(text.slice(colon + 1))}`;
	};

	// 다음 구분 기호가 {이면 선택자, 아니면 선언입니다.
	const highlight_css = (code) => {
		let result = '';
		let start = 0;
		for (const match of code.matchAll(/\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?|\([^()]*\)|[{};]/g)) {
			if (!'{};'.includes(match[0])) continue;
			const part = code.slice(start, match.index);
			result += (match[0] === '{' ? paint_selector(part) : paint_declaration(part)) + match[0];
			start = match.index + 1;
		}
		return result + paint_declaration(code.slice(start));
	};

	const keywords = 'async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|static|super|switch|this|throw|true|try|typeof|undefined|var|void|while|with|yield';
	const script_pattern = new RegExp(`(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$))|("(?:\\\\[\\s\\S]|[^"\\\\\\n])*"?|'(?:\\\\[\\s\\S]|[^'\\\\\\n])*'?|\`(?:\\\\[\\s\\S]|[^\`\\\\])*\`?)(?=(\\s*:)?)|((?<=[=(,:[!&|?{};]\\s*)\\/(?![/*])(?:\\\\.|\\[(?:\\\\.|[^\\]\\\\\\n])*\\]|[^/\\\\\\n[])+\\/[a-z]*)|\\b(${keywords})\\b|(\\b\\d[\\w.]*)|([A-Za-z_$][\\w$]*)(?=\\s*\\()`, 'g');
	const highlight_script = (code) => scan(code, script_pattern, ([all, comment, string, key, regex, keyword, number]) => {
		const type = comment ? 'comment' : string ? (key ? 'attribute' : 'string') : regex ? 'string' : keyword ? 'keyword' : number ? 'number' : 'tag';
		return paint(type, all);
	});

	const paint_tag = (tag) => {
		const head = tag.match(/^<\/?[^\s/>]+/)[0];
		const slash = head[1] === '/' ? 2 : 1;
		const attributes = scan(tag.slice(head.length), /([^\s"'=<>/]+)(?:(\s*=\s*)("[^"]*"?|'[^']*'?|[^\s>]+))?/g, ([, name, equals, value]) => {
			const lower = name.toLowerCase();
			const type = lower === 'id' || lower === 'class' ? lower : 'value';
			return paint('attribute', name) + (equals ? escape_html(equals) + paint(type, value) : '');
		});
		return escape_html(head.slice(0, slash)) + paint('tag', head.slice(slash)) + attributes;
	};

	const highlight_markup = (code, xml) => {
		let result = '';
		let index = 0;
		const starts = /<(?:!--|!\[CDATA\[|!|\?|\/?[\p{L}_:])/gu;
		while (index < code.length) {
			starts.lastIndex = index;
			const match = starts.exec(code);
			if (!match) break;
			result += escape_html(code.slice(index, match.index));
			const start = match.index;
			if (match[0] === '<!--' || match[0] === '<![CDATA[') {
				const close = match[0] === '<!--' ? '-->' : ']]>';
				const end = code.indexOf(close, start + match[0].length);
				index = end < 0 ? code.length : end + close.length;
				result += paint(close === '-->' ? 'comment' : 'string', code.slice(start, index));
				continue;
			}
			index = find_tag_end(code, start);
			const tag = code.slice(start, index);
			if (/^<[!?]/.test(tag)) { result += paint('keyword', tag); continue; }
			result += paint_tag(tag);
			const raw = !xml && tag.match(/^<(script|style|textarea)\b/i);
			if (raw) {
				const close = new RegExp(`</${raw[1]}(?=[\\s/>])`, 'ig');
				close.lastIndex = index;
				const found = close.exec(code);
				const stop = found ? found.index : code.length;
				const body = code.slice(index, stop);
				const name = raw[1].toLowerCase();
				result += name === 'style' ? highlight_css(body) : name === 'script' ? highlight_script(body) : escape_html(body);
				index = stop;
			}
		}
		return result + escape_html(code.slice(index));
	};

	const highlight = (code, language) => {
		if (language === 'html') return highlight_markup(code, false);
		if (language === 'xml') return highlight_markup(code, true);
		if (language === 'css') return highlight_css(code);
		return highlight_script(code);
	};

	if (typeof module === 'object' && module.exports) module.exports = { highlight };
	else window.code_highlighter = { highlight };
})();
