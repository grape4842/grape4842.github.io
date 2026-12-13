/* dialog_focus.js: [data-modal-open] 버튼으로 바로 다음 형제 <dialog>를 모달로 열고,
 * 닫히면 연 버튼으로 초점을 되돌립니다.
 *
 * 예전에는 body의 직계 자식에 inert를 직접 걸었는데,
 * dialog가 header·main 같은 요소 안에 있으면 dialog까지 inert 조상 아래에 들어가
 * 명세를 엄격히 따르는 브라우저에서 팝업 안 버튼을 누를 수 없었습니다.
 * showModal()은 브라우저가 스스로 바깥 영역을 조작 불가로 만들고 Esc 닫기·초점 가두기를 해 주므로
 * 직접 inert를 거는 처리는 뺐습니다. (원래 페이지가 걸어 둔 inert를 닫을 때 풀어 버리던 문제도 함께 사라짐) */
document.addEventListener('DOMContentLoaded', () => {
	const open_buttons = document.querySelectorAll('[data-modal-open]');
	const opener_map = new WeakMap(); // dialog → 연 버튼

	const open_dialog = (dialog, opener) => {
		opener_map.set(dialog, opener);
		dialog.showModal();

		// 팝업 안에 autofocus가 없으면 첫 번째 조작 요소로 초점 이동
		if (!dialog.querySelector('[autofocus]')) {
			const first_focusable = dialog.querySelector('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])');
			if (first_focusable) first_focusable.focus();
		}
	};

	open_buttons.forEach((button) => {
		button.addEventListener('click', () => {
			const dialog = button.nextElementSibling;
			if (dialog && dialog.tagName === 'DIALOG') {
				open_dialog(dialog, button);
			}
		});
	});

	// Esc·form[method="dialog"]·close() 어떤 방법으로 닫혀도 연 버튼으로 초점 복귀
	document.querySelectorAll('dialog').forEach((dialog) => {
		dialog.addEventListener('close', () => {
			const opener = opener_map.get(dialog);
			if (opener && opener.isConnected) opener.focus();
		});
	});
});
