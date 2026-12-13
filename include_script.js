/* ==========================================================================
   include_script.js: 공통 HTML 조각(header·footer 등) 불러오기
   사용법
     <div w3-include-html="footer.html"></div>
     <div w3-include-html="header.html" w3-remove-container="true"></div> ← 감싼 div 없이 내용만 넣기
     <script>include_html();</script>  (예전 이름 includeHTML()도 그대로 동작)

   · fetch로 같은 단계의 조각을 한꺼번에 불러옵니다. 조각 안에 또 조각이 있으면 이어서 불러옵니다.
   · 다 넣은 뒤 document에 'include_html_done' 이벤트를 보냅니다.
     (root.js가 이 이벤트로 건너뛰기 링크 등을 다시 확인합니다.)
   · 불러오지 못하면 그 자리에 안내 문구를 넣고 콘솔에 원인을 남깁니다.
   · 조각 안의 <script>는 실행되지 않습니다(예전과 같음).
   ========================================================================== */
(() => {
	'use strict';

	const include_attr = 'w3-include-html';
	const remove_attr = 'w3-remove-container';
	let running_job = null;

	const load_fragment = async (holder) => {
		const file = holder.getAttribute(include_attr);
		const remove_container = holder.getAttribute(remove_attr) === 'true';
		holder.removeAttribute(include_attr);

		let html;
		try {
			const response = await fetch(file);
			if (!response.ok) throw new Error(`${response.status} ${file}`);
			html = await response.text();
		} catch (error) {
			console.warn('[include_script] 조각을 불러오지 못했습니다:', error);
			const not_found = /^404\b/.test(error.message);
			html = `<p class="include_error">${not_found ? '페이지를 찾지 못했습니다.' : '내용을 불러오지 못했습니다. 새로고침해 주세요.'}</p>`;
		}

		holder.insertAdjacentHTML(remove_container ? 'afterend' : 'beforeend', html);
		if (remove_container) holder.remove();
	};

	const include_html = () => {
		if (running_job) return running_job;
		running_job = (async () => {
			let holders = document.querySelectorAll(`[${include_attr}]`);
			while (holders.length) {
				await Promise.all([...holders].map(load_fragment));
				holders = document.querySelectorAll(`[${include_attr}]`);
			}
			document.dispatchEvent(new CustomEvent('include_html_done'));
		})().finally(() => {
			running_job = null;
		});
		return running_job;
	};

	window.include_html = include_html;
	window.includeHTML = include_html; // 기존 페이지 호환
})();
