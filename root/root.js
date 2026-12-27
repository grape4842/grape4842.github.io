/* ==========================================================================
   root.js: 사이트 공통 스크립트 (root.css와 짝)
   연결: root.css 바로 다음 줄에 <script src="…/root/root.js" defer></script>

   1. details 열기·닫기 모션
      Safari·Firefox는 CSS만으로 auto 높이를 보간하지 못해(interpolate-size 미지원) 높이가 툭 바뀝니다.
      그래서 모든 브라우저에서 Web Animations API로 같은 모션(높이 + 페이드 + 슬라이드)을 냅니다.
      이 스크립트가 동작하면 <html class="js_details_motion">이 붙고, root.css의 CSS 모션은 꺼집니다.
      (스크립트를 못 불러오면 root.css의 CSS 모션이 그대로 동작합니다.)
   2. dialog 닫기 모션
      Safari·Firefox는 닫힌 dialog를 최상위 레이어에 잠시 남겨 두는 overlay 전환이 없어
      닫는 순간 배경이 사라집니다. 그래서 close()·form[method="dialog"]·Esc 모두
      닫기 애니메이션(.is_closing)이 끝난 뒤에 실제로 닫습니다.
      @starting-style 미지원 구형 브라우저에서는 여는 모션도 JS로 냅니다.
   3. dialog[closedby="any"] 폴리필: 미지원 브라우저에서도 배경(backdrop) 클릭으로 닫기
   4. 페이지 안 링크(#id, 건너뛰기 링크 등) 이동 시 도착 지점으로 키보드 초점 이동
   5. .table_scroll: 표가 실제로 넘칠 때만 tabindex="0"을 붙여 키보드로 스크롤 가능하게
   6. 새 창 링크(target="_blank"): 숨김 텍스트 "새 창으로 열기" + rel="noopener", title 중복 안내 정리
   7. 건너뛰기 링크가 없는 페이지에 "본문 바로가기" 자동 추가 (목적지: main 직계 헤딩, 없으면 main)
   8. 새로고침 아이콘(.icon_refresh, .refresh_icon)이 든 버튼을 누르면 아이콘이 한 바퀴 회전
   9. summary의 접고 펴는 화살표가 내용을 가리면 화살표를 뺌(.summary_marker_hidden)
   + 모달 초점 관리와 [data-modal-open] 버튼 (예전 dialog_focus.js)

   · 동작 줄이기(prefers-reduced-motion: reduce) 사용자에게는 모션을 넣지 않습니다.
   · include_script.js 등으로 나중에 들어온 요소에도 동작하도록 문서 단위 이벤트 위임을 씁니다.
   ========================================================================== */
(() => {
	'use strict';

	if (window.root_js_loaded) return;
	window.root_js_loaded = true;

	const html_el = document.documentElement;
	const reduce_motion_query = window.matchMedia('(prefers-reduced-motion: reduce)');
	const is_reduced_motion = () => reduce_motion_query.matches;
	const can_animate = typeof Element.prototype.animate === 'function';

	const motion_ease = 'cubic-bezier(0.4, 0, 0.2, 1)';
	const spring_ease = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
	const details_duration = 300;
	const details_fade_duration = 250;
	const dialog_duration = 250;
	const slide_offset = '0 -0.5rem';

	const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

	/* 문서와 나중에 추가되는 요소(include_script.js 조각 등)에 한 번씩 적용할 함수 목록 */
	const root_watchers = [];
	const query_all = (scope, selector) => {
		const found = scope.matches && scope.matches(selector) ? [scope] : [];
		if (scope.querySelectorAll) found.push(...scope.querySelectorAll(selector));
		return found;
	};

	/* ======================================================================
	   1. details 열기·닫기 모션
	   ====================================================================== */
	const details_state = new WeakMap(); // details → { closing, animations }
	const self_toggling = new WeakSet(); // root.js가 직접 open을 바꾼 details (감시 대상에서 제외)

	if (can_animate) {
		html_el.classList.add('js_details_motion');
	}

	const get_summary = (details) => {
		for (const child of details.children) {
			if (child.tagName === 'SUMMARY') return child;
		}
		return null;
	};

	const get_content_items = (details) => [...details.children].filter((child) => child.tagName !== 'SUMMARY');

	const get_height = (element) => element.getBoundingClientRect().height;

	/* 닫혔을 때의 높이 = details 윗변 ~ summary 아랫변 + summary 아래 여백 + details 아래 안쪽 여백·테두리 */
	const get_closed_height = (details, summary) => {
		const details_style = getComputedStyle(details);
		const summary_style = getComputedStyle(summary);
		const summary_bottom = summary.getBoundingClientRect().bottom - details.getBoundingClientRect().top;
		return summary_bottom
			+ parseFloat(summary_style.marginBottom || 0)
			+ parseFloat(details_style.paddingBottom || 0)
			+ parseFloat(details_style.borderBottomWidth || 0);
	};

	const stop_details_animation = (details) => {
		const state = details_state.get(details);
		if (!state) return;
		state.animations.forEach((animation) => animation.cancel());
		details_state.delete(details);
		details.style.removeProperty('overflow');
	};

	const animate_details = (details, from_height, to_height, is_opening, on_finish) => {
		const items = get_content_items(details);
		const animations = [];
		const state = { closing: !is_opening, animations };
		details_state.set(details, state);

		/* 내용이 떠 있는(absolute) 드롭다운이면 높이가 그대로라 높이 애니메이션은 건너뜁니다. */
		if (Math.abs(from_height - to_height) > 1) {
			details.style.overflow = 'clip';
			animations.push(details.animate(
				[{ height: `${from_height}px` }, { height: `${to_height}px` }],
				{ duration: details_duration, easing: motion_ease, fill: 'forwards' }
			));
		}

		items.forEach((item) => {
			animations.push(item.animate(
				is_opening
					? [{ opacity: 0, translate: slide_offset }, { opacity: 1, translate: '0 0' }]
					: [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: slide_offset }],
				{ duration: is_opening ? details_duration : details_fade_duration, easing: motion_ease, fill: 'forwards' }
			));
		});

		Promise.all(animations.map((animation) => animation.finished)).then(() => {
			if (details_state.get(details) !== state) return; // 중간에 다시 눌러 다른 애니메이션으로 바뀜
			if (on_finish) on_finish();
			stop_details_animation(details);
		}).catch(() => { /* cancel()로 취소된 경우 */ });
	};

	const open_details = (details) => {
		const from_height = get_height(details);
		stop_details_animation(details);

		/* name이 같은 묶음(한 번에 하나만 열리는 아코디언): 브라우저가 다른 항목을 즉시 닫지 않도록
		 * 여는 동안 name을 잠시 떼고, 다른 항목은 닫기 모션으로 닫은 뒤 name을 되돌립니다. */
		const group_name = details.getAttribute('name');
		const closing_jobs = [];
		if (group_name) {
			details.removeAttribute('name');
			document.querySelectorAll('details[open]').forEach((other) => {
				if (other !== details && other.getAttribute('name') === group_name) {
					closing_jobs.push(close_details(other));
				}
			});
		}

		if (!details.open) {
			self_toggling.add(details); // 닫는 도중 다시 여는 경우엔 이미 open이라 속성 변화가 없음
			details.open = true;
		}
		const to_height = get_height(details);
		animate_details(details, from_height, to_height, true);

		if (group_name) {
			Promise.all(closing_jobs).then(() => wait(details_duration)).then(() => {
				details.setAttribute('name', group_name);
			});
		}
	};

	const close_details = (details) => new Promise((resolve) => {
		const summary = get_summary(details);
		const from_height = get_height(details);
		stop_details_animation(details);
		const to_height = summary ? get_closed_height(details, summary) : 0;
		animate_details(details, from_height, to_height, false, () => {
			if (details.open) {
				self_toggling.add(details);
				details.open = false;
			}
			resolve();
		});
	});

	/* 페이지 스크립트가 details.open = true로 직접 열 때도 여는 모션을 붙입니다.
	 * MutationObserver는 화면을 그리기 전에 실행되어 한 프레임 깜빡임이 없습니다.
	 * (직접 닫을 때는 내용이 이미 숨겨진 뒤라 모션 없이 닫힙니다.) */
	if (can_animate && 'MutationObserver' in window) {
		new MutationObserver((mutations) => {
			mutations.forEach(({ target }) => {
				if (target.tagName !== 'DETAILS') return;
				if (self_toggling.has(target)) {
					self_toggling.delete(target);
					return;
				}
				if (!target.open || details_state.has(target) || is_reduced_motion()) return;
				const summary = get_summary(target);
				if (!summary) return;
				const to_height = get_height(target);
				animate_details(target, get_closed_height(target, summary), to_height, true);
			});
		}).observe(html_el, { attributes: true, attributeFilter: ['open'], subtree: true });
	}

	document.addEventListener('click', (event) => {
		if (!can_animate || is_reduced_motion() || event.defaultPrevented) return;

		const summary = event.target.closest('summary');
		if (!summary) return;
		const details = summary.parentElement;
		if (!details || details.tagName !== 'DETAILS' || get_summary(details) !== summary) return;

		/* summary 안의 링크·버튼·입력 요소는 그 요소 고유 동작을 따릅니다. */
		const interactive = event.target.closest('a[href], button, input, select, textarea, label');
		if (interactive && interactive !== summary && summary.contains(interactive)) return;

		event.preventDefault();

		const state = details_state.get(details);
		const is_opening = state ? state.closing : !details.open;
		if (is_opening) {
			open_details(details);
		} else {
			close_details(details);
		}
	});

	/* ======================================================================
	   2. dialog 열기·닫기 모션
	   ====================================================================== */
	const dialog_proto = window.HTMLDialogElement && HTMLDialogElement.prototype;

	if (dialog_proto) {
		const native_close = dialog_proto.close;
		const native_show_modal = dialog_proto.showModal;
		const native_show = dialog_proto.show;
		const closing_dialogs = new WeakSet();
		const supports_starting_style = 'CSSStartingStyleRule' in window;

		/* dialog 자신의 CSS 전환(opacity·scale·translate)이 끝날 때까지 기다리되, 최대 dialog_duration + 여유 */
		const wait_dialog_transition = (dialog) => new Promise((resolve) => {
			requestAnimationFrame(() => {
				const transitions = typeof dialog.getAnimations === 'function'
					? dialog.getAnimations().filter((animation) => animation.effect && animation.effect.target === dialog)
					: [];
				Promise.race([
					Promise.all(transitions.map((animation) => animation.finished.catch(() => {}))),
					wait(dialog_duration + 150)
				]).then(resolve);
			});
		});

		const animate_dialog_close = (dialog, return_value) => {
			if (!dialog.open || closing_dialogs.has(dialog)) return;

			if (!can_animate || is_reduced_motion()) {
				native_close.call(dialog, return_value);
				return;
			}

			closing_dialogs.add(dialog);
			dialog.classList.add('is_closing');

			wait_dialog_transition(dialog).then(() => {
				if (!closing_dialogs.has(dialog)) return; // 닫는 도중 다시 열림
				closing_dialogs.delete(dialog);
				dialog.classList.remove('is_closing');
				if (dialog.open) {
					if (return_value === undefined) {
						native_close.call(dialog);
					} else {
						native_close.call(dialog, return_value);
					}
				}
			});
		};

		/* 닫는 도중 다시 열면 닫기를 취소하고 연 상태로 되돌립니다. */
		const cancel_closing = (dialog) => {
			if (!closing_dialogs.has(dialog)) return false;
			closing_dialogs.delete(dialog);
			dialog.classList.remove('is_closing');
			return true;
		};

		/* @starting-style 미지원 브라우저(Safari 17.4 이하 등)용 여는 모션 */
		const animate_dialog_open = (dialog, is_modal) => {
			if (supports_starting_style || !can_animate || is_reduced_motion()) return;
			dialog.animate(
				[{ opacity: 0, scale: 0.92, translate: '0 0.5rem' }, { opacity: 1, scale: 1, translate: '0 0' }],
				{ duration: dialog_duration, easing: spring_ease }
			);
			if (is_modal) {
				try {
					dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dialog_duration, pseudoElement: '::backdrop' });
				} catch (error) { /* ::backdrop 애니메이션 미지원 */ }
			}
		};

		/* ------------------------------------------------------------------
		   모달 초점 관리 (예전 dialog_focus.js를 합침)
		   · 열기 전에 초점이 있던 요소를 기억했다가, 닫히면 그 요소로 초점을 돌려줍니다.
		     (Safari 등 일부 브라우저는 스스로 돌려주지 않습니다.)
		   · 열린 뒤 초점이 dialog 밖에 있으면 dialog 안 첫 번째 초점 가능 요소로 옮깁니다.
		   · [data-modal-open] 버튼: 값으로 dialog id를 주거나(data-modal-open="my_dialog"),
		     aria-controls로 가리키거나, 바로 다음 형제 dialog를 엽니다.
		   ------------------------------------------------------------------ */
		const dialog_openers = new WeakMap();
		const dialog_focus_selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

		function remember_opener(dialog) {
			const active = document.activeElement;
			if (active && active !== document.body && !dialog.contains(active)) {
				dialog_openers.set(dialog, active);
			}
		}

		const focus_inside_dialog = (dialog) => {
			if (!dialog.open || dialog.contains(document.activeElement)) return;
			const first = dialog.querySelector('[autofocus]')
				|| [...dialog.querySelectorAll(dialog_focus_selector)].find((element) => element.getClientRects().length > 0);
			if (first) {
				first.focus();
			} else {
				if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
				dialog.focus();
			}
		};

		document.addEventListener('close', (event) => {
			const dialog = event.target;
			if (!(dialog instanceof HTMLDialogElement)) return;
			const opener = dialog_openers.get(dialog);
			dialog_openers.delete(dialog);
			const active = document.activeElement;
			const focus_lost = !active || active === document.body || dialog.contains(active);
			if (opener && opener.isConnected && focus_lost) opener.focus();
		}, true);

		const find_modal_target = (trigger) => {
			const ids = [trigger.getAttribute('data-modal-open'), trigger.getAttribute('aria-controls')];
			for (const id of ids) {
				const element = id && document.getElementById(id.trim());
				if (element instanceof HTMLDialogElement) return element;
			}
			const sibling = trigger.nextElementSibling;
			return sibling instanceof HTMLDialogElement ? sibling : null;
		};

		/* 페이지가 onclick 등으로 이미 열었다면 다시 열지 않고 초점만 맞춥니다. */
		document.addEventListener('click', (event) => {
			const trigger = event.target.closest('[data-modal-open]');
			if (!trigger || trigger.matches(':disabled')) return;
			const dialog = find_modal_target(trigger);
			if (!dialog) return;
			if (!dialog.open) {
				trigger.focus();
				dialog.showModal();
			}
			dialog_openers.set(dialog, trigger);
			focus_inside_dialog(dialog);
		});

		const mark_modal_triggers = (scope) => {
			query_all(scope, '[data-modal-open]:not([aria-haspopup])').forEach((trigger) => {
				trigger.setAttribute('aria-haspopup', 'dialog');
			});
		};
		root_watchers.push(mark_modal_triggers);

		dialog_proto.close = function (return_value) {
			animate_dialog_close(this, return_value);
		};

		dialog_proto.showModal = function () {
			if (cancel_closing(this)) return;
			if (!this.open) remember_opener(this);
			native_show_modal.call(this);
			animate_dialog_open(this, true);
		};

		dialog_proto.show = function () {
			if (cancel_closing(this)) return;
			native_show.call(this);
			animate_dialog_open(this, false);
		};

		/* form[method="dialog"] 제출 → 닫기 모션 후 닫기 (returnValue도 원래대로 넘김) */
		document.addEventListener('submit', (event) => {
			if (event.defaultPrevented) return;
			const form = event.target;
			if (!(form instanceof HTMLFormElement)) return;
			const submitter = event.submitter || null;
			const method = ((submitter && submitter.getAttribute('formmethod')) || form.getAttribute('method') || '').toLowerCase();
			if (method !== 'dialog') return;
			const dialog = form.closest('dialog');
			if (!dialog || !dialog.open) return;
			event.preventDefault();
			const return_value = submitter && submitter.hasAttribute('value') ? submitter.value : undefined;
			animate_dialog_close(dialog, return_value);
		});

		/* Esc·closedby·requestClose()로 발생하는 cancel 이벤트
		 * cancel은 버블링되지 않아 캡처 단계에서 받되, 페이지가 dialog에 단 cancel 처리(닫기 막기 등)가
		 * 먼저 실행되도록 dialog 자신에게 한 번짜리 리스너를 붙여 판단합니다. */
		document.addEventListener('cancel', (event) => {
			const dialog = event.target;
			if (!(dialog instanceof HTMLDialogElement)) return;
			dialog.addEventListener('cancel', (target_event) => {
				if (target_event.defaultPrevented || !can_animate || is_reduced_motion()) return;
				target_event.preventDefault();
				animate_dialog_close(dialog);
			}, { once: true });
		}, true);

		/* ==================================================================
		   3. dialog[closedby="any"] 폴리필: 배경(backdrop) 클릭으로 닫기
		   (지원 브라우저는 브라우저가 처리하고, 위 cancel 처리로 닫기 모션이 붙습니다.)
		   ================================================================== */
		if (!('closedBy' in dialog_proto)) {
			document.addEventListener('click', (event) => {
				const dialog = event.target;
				if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return;
				if ((dialog.getAttribute('closedby') || '').toLowerCase() !== 'any') return;
				if (event.clientX === 0 && event.clientY === 0) return; // 키보드로 발생한 click
				const rect = dialog.getBoundingClientRect();
				const is_inside = event.clientX >= rect.left && event.clientX <= rect.right
					&& event.clientY >= rect.top && event.clientY <= rect.bottom;
				if (!is_inside) dialog.close();
			});
		}
	}

	/* ======================================================================
	   4. 페이지 안 링크 이동 시 도착 지점으로 키보드 초점 이동
	   스크롤만 되고 초점은 링크에 남아, Tab을 누르면 다시 위로 돌아가는 문제를 막습니다.
	   ====================================================================== */
	const focusable_selector = 'a[href], area[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable="true"]';

	document.addEventListener('click', (event) => {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const link = event.target.closest('a[href^="#"]');
		if (!link || link.hash.length < 2) return;

		let target_id = link.hash.slice(1);
		try { target_id = decodeURIComponent(target_id); } catch (error) { /* 잘못된 인코딩은 그대로 */ }
		const target = document.getElementById(target_id);
		if (!target || target === link) return;

		requestAnimationFrame(() => {
			if (!target.matches(focusable_selector)) {
				target.setAttribute('tabindex', '-1');
				target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
			}
			target.focus({ preventScroll: true });
		});
	});

	/* ======================================================================
	   5. .table_scroll: 넘칠 때만 키보드 초점(tabindex="0")
	   작성자가 tabindex를 직접 단 경우에는 건드리지 않습니다.
	   ====================================================================== */
	const update_table_scroll = (box) => {
		const is_overflowing = box.scrollWidth > box.clientWidth + 1;
		if (is_overflowing && !box.hasAttribute('tabindex')) {
			box.setAttribute('tabindex', '0');
			box.dataset.root_js_tabindex = 'true';
		} else if (!is_overflowing && box.dataset.root_js_tabindex === 'true') {
			box.removeAttribute('tabindex');
			delete box.dataset.root_js_tabindex;
		}
	};

	const table_scroll_observer = 'ResizeObserver' in window
		? new ResizeObserver((entries) => entries.forEach((entry) => update_table_scroll(entry.target)))
		: null;
	const watched_boxes = new WeakSet();

	const watch_table_scrolls = (scope) => {
		query_all(scope, '.table_scroll').forEach((box) => {
			if (watched_boxes.has(box)) return;
			watched_boxes.add(box);
			update_table_scroll(box);
			if (table_scroll_observer) table_scroll_observer.observe(box);
		});
	};
	root_watchers.push(watch_table_scrolls);

	/* ======================================================================
	   6. 새 창 링크(target="_blank") 안내
	   · 링크 끝에 숨김 텍스트 "새 창으로 열기"를 붙여 화면 낭독기가 함께 읽게 합니다.
	   · aria-label이 있는 링크는 숨김 텍스트가 무시되므로 aria-label 끝에 덧붙입니다.
	   · 이미 "새 창" 안내가 있으면 덧붙이지 않습니다.
	   · title에 든 "새 창" 안내는 숨김 텍스트와 겹쳐 두 번 읽히므로 그 문구를 title에서 뺍니다.
	     남은 title이 비거나 링크 글자와 같으면 title 자체를 지웁니다.
	   · rel="noopener"를 붙여 열린 페이지가 이 페이지를 조작하지 못하게 합니다.
	   ====================================================================== */
	const new_window_text = '새 창으로 열기';
	const new_window_test = /새\s*창/;
	const new_window_phrase = /[\s,·|:\-–—]*[(\[]?\s*새\s*창(?:\s*(?:으로|에서))?(?:\s*(?:열기|열림|열립니다|이동|띄우기|보기))?\s*[)\]]?/g;
	const normalize_text = (text) => text.replace(/\s+/g, ' ').trim();

	const mark_new_window_link = (link) => {
		if (link.dataset.root_js_new_window) return;
		link.dataset.root_js_new_window = 'true';

		const rel_list = new Set((link.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
		rel_list.add('noopener');
		link.setAttribute('rel', [...rel_list].join(' '));

		if (link.hasAttribute('title')) {
			const title = link.getAttribute('title');
			if (new_window_test.test(title)) {
				const rest = normalize_text(title.replace(new_window_phrase, ' '));
				if (!rest || rest === normalize_text(link.textContent)) {
					link.removeAttribute('title');
				} else {
					link.setAttribute('title', rest);
				}
			}
		}

		if (link.hasAttribute('aria-labelledby')) return; // 이름을 다른 요소가 정하는 경우는 그대로 둠
		if (link.hasAttribute('aria-label')) {
			const label = link.getAttribute('aria-label');
			if (!new_window_test.test(label)) link.setAttribute('aria-label', `${normalize_text(label)} ${new_window_text}`);
			return;
		}
		const has_notice = new_window_test.test(link.textContent)
			|| [...link.querySelectorAll('img[alt]')].some((image) => new_window_test.test(image.alt));
		if (has_notice) return;

		const notice = document.createElement('span');
		notice.className = 'sr_only';
		notice.textContent = ` ${new_window_text}`;
		link.append(notice);
	};

	root_watchers.push((scope) => query_all(scope, 'a[href][target="_blank" i]').forEach(mark_new_window_link));

	/* ======================================================================
	   7. 건너뛰기 링크 자동 추가
	   · 건너뛰기 링크가 없고 <main>이 있는 페이지에 body 맨 앞에 "본문 바로가기"를 넣습니다.
	   · 목적지: main의 직계 자식 중 첫 헤딩(h1~h6), 없으면 main 자체
	   · 모양은 root.css의 #skip_nav 스타일을 씁니다.
	   ====================================================================== */
	const skip_link_ids = ['skipnav', 'jumpnav', 'jump_main_content', 'skip_nav', 'jump_nav', 'nav_skip'];
	const skip_link_text = /본문\s*(?:바로\s*)?가기|본문으로|건너뛰기|skip\s*to/i;

	const unique_id = (base) => {
		let id = base;
		for (let count = 2; document.getElementById(id); count += 1) id = `${base}_${count}`;
		return id;
	};

	const add_skip_link = () => {
		if (!document.body || skip_link_ids.some((id) => document.getElementById(id))) return;
		const has_skip_link = [...document.querySelectorAll('a[href^="#"]')].some((link) => skip_link_text.test(link.textContent));
		if (has_skip_link) return;
		const main = document.querySelector('main:not([hidden])');
		if (!main) return;

		const heading = [...main.children].find((child) => /^H[1-6]$/.test(child.tagName));
		const target = heading || main;
		if (!target.id) target.id = unique_id(heading ? 'main_heading' : 'main_content');

		const link = document.createElement('a');
		link.id = 'skip_nav';
		link.href = `#${target.id}`;
		link.textContent = '본문 바로가기';
		document.body.prepend(link);
	};

	/* ======================================================================
	   8. 새로고침 아이콘 회전
	   .icon_refresh·.refresh_icon이 든 버튼을 누를 때마다 한 바퀴 돌립니다(root.css의 .is_spinning).
	   ====================================================================== */
	html_el.classList.add('root_js_ready');

	document.addEventListener('click', (event) => {
		const control = event.target.closest && event.target.closest('button, [role="button"], a[href], summary');
		const icon = control && control.querySelector('.icon_refresh, .refresh_icon');
		if (!icon || is_reduced_motion()) return;
		icon.classList.remove('is_spinning');
		void icon.getBoundingClientRect(); // 연달아 눌러도 처음부터 다시 돌도록 다시 그리기
		icon.classList.add('is_spinning');
		icon.addEventListener('animationend', () => icon.classList.remove('is_spinning'), { once: true });
	});

	/* ======================================================================
	   9. summary 화살표가 내용을 가리면 화살표 빼기
	   아이콘만 있는 작은 summary 버튼 등에서 오른쪽 화살표(::after)가 글자·아이콘 위에 겹치면
	   .summary_marker_hidden을 붙입니다. 크기가 바뀔 때마다 다시 잽니다.
	   ====================================================================== */
	const marker_hidden_class = 'summary_marker_hidden';

	const marker_covers_content = (summary) => {
		const marker_style = getComputedStyle(summary, '::after');
		if (marker_style.content === 'none' || marker_style.position !== 'absolute') return false;
		const summary_rect = summary.getBoundingClientRect();
		if (summary_rect.width === 0) return false;

		/* 45도 돌린 네모 화살표가 차지하는 칸 */
		const box_size = parseFloat(marker_style.width) + parseFloat(marker_style.borderRightWidth || 0) * 2;
		const half_size = box_size * 0.75;
		const center_x = summary_rect.right - parseFloat(marker_style.right || 0) - box_size / 2;
		const center_y = summary_rect.top + summary_rect.height / 2;
		const marker_box = { left: center_x - half_size - 2, right: center_x + half_size + 2, top: center_y - half_size, bottom: center_y + half_size };

		const range = document.createRange();
		range.selectNodeContents(summary);
		return [...range.getClientRects()].some((rect) => (rect.width > 1 || rect.height > 1)
			&& rect.left < marker_box.right && rect.right > marker_box.left
			&& rect.top < marker_box.bottom && rect.bottom > marker_box.top);
	};

	const check_summary_marker = (summary) => {
		summary.classList.remove(marker_hidden_class);
		if (marker_covers_content(summary)) summary.classList.add(marker_hidden_class);
	};

	const summary_size_observer = 'ResizeObserver' in window
		? new ResizeObserver((entries) => entries.forEach(({ target }) => check_summary_marker(target)))
		: null;

	root_watchers.push((scope) => query_all(scope, 'summary').forEach((summary) => {
		if (summary_size_observer) summary_size_observer.observe(summary);
		else check_summary_marker(summary);
	}));
	/* 웹 글꼴이 늦게 들어오면 글자 폭이 바뀌므로 한 번 더 */
	if (document.fonts && document.fonts.ready) {
		document.fonts.ready.then(() => document.querySelectorAll('summary').forEach(check_summary_marker));
	}

	/* ======================================================================
	   시작: 문서 전체에 한 번 적용하고, 이후 추가되는 요소에도 적용
	   ====================================================================== */
	const start_watching = () => {
		root_watchers.forEach((watcher) => watcher(document));
		add_skip_link();
		document.addEventListener('include_html_done', add_skip_link);
		if ('MutationObserver' in window) {
			new MutationObserver((mutations) => {
				mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
					if (node.nodeType === 1) root_watchers.forEach((watcher) => watcher(node));
				}));
			}).observe(document.body, { childList: true, subtree: true });
		}
	};

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start_watching, { once: true });
	} else {
		start_watching();
	}
})();
