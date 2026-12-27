// 백업 화면(admin_backup.html): 전체 자료를 받아 이 기기에서 암호화해 저장하고, 저장한 파일이 열리는지 확인합니다.
document.addEventListener("DOMContentLoaded", function () {
	var form = document.getElementById("backup_form");
	if (!form) return;
	var status = document.getElementById("backup_status");
	var last_node = document.getElementById("backup_last");
	var button = document.getElementById("backup_download");
	var session = admin_session_get();
	var is_server_mode = uses_server_data();

	function show_last(value) { last_node.textContent = value ? "마지막 백업: " + local_date(value) : "아직 백업한 적이 없습니다."; }
	function summary(content) {
		var tables = content.tables;
		return "식구 " + (tables.visitors || []).length + "명, 출석 기록 " + (tables.attendance_logs || []).length + "건";
	}

	if (session && session.admin.role !== "owner") {
		form.hidden = true;
		last_node.textContent = "전체 백업은 모든 식구의 정보가 담겨 소유자 계정만 받을 수 있습니다.";
	} else if (is_server_mode) {
		admin_api("/api/admin/backup/status").then(function (result) { show_last(result.last_backup_at); }, function (error) { last_node.textContent = error.message; });
	} else {
		last_node.textContent = "시연 중이라 예시 자료가 담깁니다.";
	}

	async function read_all() {
		if (!is_server_mode) {
			var demo = get_state();
			return { visitors: demo.visitors, attendance_logs: demo.logs };
		}
		var names = (await admin_api("/api/admin/backup/status")).tables;
		var tables = {};
		for (var i = names.length - 1; i >= 0; i--) {
			var rows = [], after = 0;
			while (after !== null) {
				var page = await admin_api("/api/admin/backup/rows?table=" + names[i] + "&after=" + after);
				rows = rows.concat(page.rows);
				after = page.next;
			}
			tables[names[i]] = rows;
		}
		return tables;
	}

	form.addEventListener("submit", async function (event) {
		event.preventDefault();
		var password = document.getElementById("backup_password");
		var again = document.getElementById("backup_password_again");
		if (password.value.length < 12) { write_status(status, "비밀번호를 12자 이상으로 적어 주세요.", "error"); password.focus(); return; }
		if (password.value !== again.value) { write_status(status, "두 비밀번호가 다릅니다. 다시 적어 주세요.", "error"); again.focus(); return; }
		button.disabled = true;
		write_status(status, "백업 파일을 만드는 중입니다. 이 화면을 닫지 마세요.");
		try {
			var content = { created_at: new Date().toISOString(), is_demo: !is_server_mode, tables: await read_all() };
			var text = await backup_file.lock(content, password.value);
			/* 저장하기 전에 정말 열리는지 확인합니다. */
			var opened = await backup_file.unlock(text, password.value);
			if (JSON.stringify(opened) !== JSON.stringify(content)) throw new Error("파일을 다시 열어 보니 내용이 달랐습니다.");
			var link = document.createElement("a");
			link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
			link.download = "ffwpu_qr_backup_" + local_date(content.created_at) + ".json";
			link.click();
			setTimeout(function () { URL.revokeObjectURL(link.href); }, 60000);
			form.reset();
			if (is_server_mode) show_last((await save_on_server("/api/admin/backup/done", "POST")).last_backup_at);
			write_status(status, "암호화한 백업 파일을 내려받았습니다(" + summary(content) + "). 파일은 안전한 곳에, 비밀번호는 다른 곳에 보관해 주세요.");
		} catch (error) {
			write_status(status, "백업하지 못했습니다. " + error.message, "error");
		}
		button.disabled = false;
	});

	document.getElementById("backup_check_form").addEventListener("submit", async function (event) {
		event.preventDefault();
		var check_status = document.getElementById("backup_check_status");
		var file = document.getElementById("backup_check_file").files[0];
		if (!file) { write_status(check_status, "백업 파일을 골라 주세요.", "error"); return; }
		write_status(check_status, "파일을 여는 중입니다.");
		try {
			var content = await backup_file.unlock(await file.text(), document.getElementById("backup_check_password").value);
			write_status(check_status, "잘 열립니다. " + local_date(content.created_at) + "에 만든 백업이고 " + summary(content) + "이 들어 있습니다.");
		} catch (error) {
			write_status(check_status, error.message, "error");
		}
		document.getElementById("backup_check_password").value = "";
	});
});
