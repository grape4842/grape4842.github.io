// 백업 파일 잠그기·열기. 관리자 화면(js/backup.js)과 되살리기 도구(server/scripts/restore_backup.mjs)가 함께 씁니다.
// 비밀번호를 PBKDF2(SHA-256, 60만 번)로 늘려 AES-256-GCM 열쇠를 만듭니다. 비밀번호를 잊으면 누구도 열 수 없습니다.
(function () {
	var file_kind = "ffwpu_qr_check_backup";
	var iterations = 600000;

	function to_base64(bytes) {
		var parts = [];
		for (var i = 0; i < bytes.length; i += 32766) parts.push(btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + 32766)))); /* 3의 배수로 잘라야 이어 붙일 수 있습니다 */
		return parts.join("");
	}
	function from_base64(text) { return Uint8Array.from(atob(text), function (c) { return c.charCodeAt(0); }); }

	async function make_key(password, salt, count) {
		var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
		return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: count }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
	}

	async function lock(content, password) {
		var salt = crypto.getRandomValues(new Uint8Array(16));
		var iv = crypto.getRandomValues(new Uint8Array(12));
		var data = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, await make_key(password, salt, iterations), new TextEncoder().encode(JSON.stringify(content)));
		return JSON.stringify({ kind: file_kind, version: 1, cipher: "AES-256-GCM", kdf: "PBKDF2-SHA256", iterations: iterations, salt: to_base64(salt), iv: to_base64(iv), data: to_base64(new Uint8Array(data)) });
	}

	async function unlock(text, password) {
		var file = null;
		try { file = JSON.parse(text); } catch (error) { /* 아래에서 알립니다 */ }
		if (!file || file.kind !== file_kind || file.version !== 1 || !(file.iterations > 0 && file.iterations <= 5000000)) throw new Error("이 앱의 백업 파일이 아닙니다.");
		var plain;
		try {
			plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: from_base64(file.iv) }, await make_key(password, from_base64(file.salt), file.iterations), from_base64(file.data));
		} catch (error) {
			throw new Error("비밀번호가 다르거나 파일이 손상됐습니다.");
		}
		return JSON.parse(new TextDecoder().decode(plain));
	}

	globalThis.backup_file = { lock: lock, unlock: unlock };
})();
