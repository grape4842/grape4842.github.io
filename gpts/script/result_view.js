/* 정렬 결과 보기: 줄 단위로 그려 부모 요소를 접고 펼칩니다. 원문(복사·저장)은 바뀌지 않습니다. */
(() => {
	'use strict';

	// 여러 줄에 걸친 색 span을 줄마다 닫고 다시 엽니다 (span은 겹치지 않습니다).
	const split_lines = (html) => {
		const lines = [''];
		let open = '';
		for (const part of html.split(/(<span class="[\w]+">|<\/span>|\n)/)) {
			if (part === '\n') {
				lines[lines.length - 1] += open ? '</span>' : '';
				lines.push(open);
				continue;
			}
			if (part.startsWith('<span')) open = part;
			else if (part === '</span>') open = '';
			lines[lines.length - 1] += part;
		}
		return lines;
	};

	// 다음 줄들이 더 깊게 들여쓰기된 줄이 부모입니다. 값은 마지막 자식 줄 번호입니다.
	const fold_ranges = (lines) => {
		const ranges = new Map();
		const stack = [];
		let last_filled = -1;
		lines.forEach((line, index) => {
			if (!line.trim()) return;
			const depth = line.match(/^\t*/)[0].length;
			while (stack.length && stack[stack.length - 1].depth >= depth) {
				const parent = stack.pop();
				if (last_filled > parent.index) ranges.set(parent.index, last_filled);
			}
			stack.push({ index, depth });
			last_filled = index;
		});
		for (const parent of stack) if (last_filled > parent.index) ranges.set(parent.index, last_filled);
		return ranges;
	};

	if (typeof module === 'object' && module.exports) {
		module.exports = { split_lines, fold_ranges };
		return;
	}

	const create_view = (container) => {
		let rows = [];
		let ranges = new Map();
		const folded = new Set();

		const update = () => {
			let hidden_until = -1;
			rows.forEach((row, index) => {
				row.hidden = index <= hidden_until;
				const button = row.querySelector('.fold_button');
				if (!button) return;
				const closed = folded.has(index);
				button.setAttribute('aria-expanded', String(!closed));
				row.classList.toggle('is_folded', closed);
				if (closed && !row.hidden) hidden_until = ranges.get(index);
			});
		};
		const render = (text, html) => {
			const lines = text ? text.split('\n') : [];
			const painted = split_lines(html);
			ranges = fold_ranges(lines);
			folded.clear();
			container.innerHTML = lines.map((line, index) => {
				const control = ranges.has(index)
					? `<button type="button" class="fold_button" data-line="${index}" aria-expanded="true" aria-label="${index + 1}번째 줄 하위 내용: ${line.trim().slice(0, 40).replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`)}"></button>`
					: '<span class="fold_space"></span>';
				return `<div class="code_row" data-line="${index + 1}">${control}<span class="code_line">${painted[index]}</span></div>`;
			}).join('');
			container.style.setProperty('--line_digits', Math.max(2, String(lines.length).length));
			rows = [...container.children];
			container.scrollTop = 0;
		};
		container.addEventListener('click', (event) => {
			const button = event.target.closest('.fold_button');
			if (!button) return;
			const index = Number(button.dataset.line);
			if (!folded.delete(index)) folded.add(index);
			update();
		});
		// 최상위 줄까지 접으면 아무것도 안 보이므로, 들여쓰기 1단계부터 접습니다.
		const toggle_all = () => {
			const close = !folded.size;
			folded.clear();
			if (close) {
				const keys = [...ranges.keys()];
				const inner = keys.filter((index) => rows[index].querySelector('.code_line').textContent.startsWith('\t'));
				for (const index of inner.length ? inner : keys) folded.add(index);
			}
			update();
			return close;
		};
		return { render, toggle_all, has_folds: () => ranges.size > 0 };
	};
	window.code_result_view = { create_view, split_lines };
})();
