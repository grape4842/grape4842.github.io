// QR 코드 생성기 (바이트 모드, 오류 정정 M, 버전 1~6 자동 선택)
// QR에는 qr_token만 담는다. 이름·전화번호 등 개인정보를 넣지 않는다.

const ecc_m_table = [
	null,
	{ total: 26, ec_per_block: 10, blocks: 1, align: [] },
	{ total: 44, ec_per_block: 16, blocks: 1, align: [6, 18] },
	{ total: 70, ec_per_block: 26, blocks: 1, align: [6, 22] },
	{ total: 100, ec_per_block: 18, blocks: 2, align: [6, 26] },
	{ total: 134, ec_per_block: 24, blocks: 2, align: [6, 30] },
	{ total: 172, ec_per_block: 16, blocks: 4, align: [6, 34] },
];

const gf_exp = new Uint8Array(512);
const gf_log = new Uint8Array(256);
{
	let x = 1;
	for (let i = 0; i < 255; i++) {
		gf_exp[i] = x;
		gf_log[x] = i;
		x <<= 1;
		if (x & 0x100) x ^= 0x11d;
	}
	for (let i = 255; i < 512; i++) gf_exp[i] = gf_exp[i - 255];
}

function gf_mul(a, b) {
	return a === 0 || b === 0 ? 0 : gf_exp[gf_log[a] + gf_log[b]];
}

function rs_divisor(degree) {
	const result = new Uint8Array(degree);
	result[degree - 1] = 1;
	let root = 1;
	for (let i = 0; i < degree; i++) {
		for (let j = 0; j < result.length; j++) {
			result[j] = gf_mul(result[j], root);
			if (j + 1 < result.length) result[j] ^= result[j + 1];
		}
		root = gf_mul(root, 0x02);
	}
	return result;
}

function rs_remainder(data, divisor) {
	const result = new Array(divisor.length).fill(0);
	for (const byte of data) {
		const factor = byte ^ result.shift();
		result.push(0);
		for (let i = 0; i < divisor.length; i++) {
			result[i] ^= gf_mul(divisor[i], factor);
		}
	}
	return result;
}

function data_capacity(version) {
	const info = ecc_m_table[version];
	return info.total - info.ec_per_block * info.blocks;
}

function encode_data(bytes, version) {
	const capacity = data_capacity(version);
	const bits = [];
	const push_bits = (value, length) => {
		for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
	};
	push_bits(0b0100, 4);
	push_bits(bytes.length, 8);
	for (const byte of bytes) push_bits(byte, 8);
	const capacity_bits = capacity * 8;
	push_bits(0, Math.min(4, capacity_bits - bits.length));
	while (bits.length % 8 !== 0) bits.push(0);
	for (let pad = 0xec; bits.length < capacity_bits; pad ^= 0xec ^ 0x11) {
		push_bits(pad, 8);
	}
	const codewords = new Uint8Array(capacity);
	bits.forEach((bit, i) => {
		codewords[i >>> 3] |= bit << (7 - (i & 7));
	});
	return codewords;
}

function add_ecc_and_interleave(data, version) {
	const info = ecc_m_table[version];
	const block_data_len = data.length / info.blocks;
	const divisor = rs_divisor(info.ec_per_block);
	const blocks = [];
	for (let i = 0; i < info.blocks; i++) {
		const block = data.slice(i * block_data_len, (i + 1) * block_data_len);
		blocks.push({ data: block, ecc: rs_remainder(block, divisor) });
	}
	const result = [];
	for (let i = 0; i < block_data_len; i++) {
		for (const block of blocks) result.push(block.data[i]);
	}
	for (let i = 0; i < info.ec_per_block; i++) {
		for (const block of blocks) result.push(block.ecc[i]);
	}
	return result;
}

function make_matrix(version) {
	const size = version * 4 + 17;
	const modules = Array.from({ length: size }, () => new Array(size).fill(null));
	const set = (x, y, value) => {
		if (0 <= x && x < size && 0 <= y && y < size) modules[y][x] = value;
	};
	// 타이밍 패턴
	for (let i = 0; i < size; i++) {
		set(6, i, i % 2 === 0);
		set(i, 6, i % 2 === 0);
	}
	// 파인더 패턴
	const finder = (cx, cy) => {
		for (let dy = -4; dy <= 4; dy++) {
			for (let dx = -4; dx <= 4; dx++) {
				const dist = Math.max(Math.abs(dx), Math.abs(dy));
				set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
			}
		}
	};
	finder(3, 3);
	finder(size - 4, 3);
	finder(3, size - 4);
	// 정렬 패턴
	const align = ecc_m_table[version].align;
	for (const y of align) {
		for (const x of align) {
			if (modules[y][x] !== null) continue;
			for (let dy = -2; dy <= 2; dy++) {
				for (let dx = -2; dx <= 2; dx++) {
					set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
				}
			}
		}
	}
	// 포맷 정보 자리 예약 (값은 마스크 결정 후 채움)
	for (let i = 0; i < 9; i++) {
		if (modules[8][i] === null) modules[8][i] = false;
		if (modules[i][8] === null) modules[i][8] = false;
	}
	for (let i = 0; i < 8; i++) {
		modules[8][size - 1 - i] = false;
		modules[size - 1 - i][8] = false;
	}
	modules[size - 8][8] = true; // 다크 모듈
	return modules;
}

function place_data(modules, codewords, version) {
	const size = modules.length;
	const bits = [];
	for (const byte of codewords) {
		for (let i = 7; i >= 0; i--) bits.push((byte >>> i) & 1);
	}
	const remainder = version === 1 ? 0 : 7;
	for (let i = 0; i < remainder; i++) bits.push(0);
	let index = 0;
	for (let right = size - 1; right >= 1; right -= 2) {
		if (right === 6) right = 5;
		for (let vert = 0; vert < size; vert++) {
			for (let j = 0; j < 2; j++) {
				const x = right - j;
				const upward = ((right + 1) & 2) === 0;
				const y = upward ? size - 1 - vert : vert;
				if (modules[y][x] === null && index < bits.length) {
					modules[y][x] = bits[index++] === 1;
				}
			}
		}
	}
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			if (modules[y][x] === null) modules[y][x] = false;
		}
	}
	return modules;
}

const mask_formulas = [
	(x, y) => (x + y) % 2 === 0,
	(x, y) => y % 2 === 0,
	(x, y) => x % 3 === 0,
	(x, y) => (x + y) % 3 === 0,
	(x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
	(x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
	(x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
	(x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function is_function_module(x, y, version, size) {
	if (x === 6 || y === 6) return true;
	if (x < 9 && y < 9) return true;
	if (x >= size - 8 && y < 9) return true;
	if (x < 9 && y >= size - 8) return true;
	const align = ecc_m_table[version].align;
	for (const cy of align) {
		for (const cx of align) {
			if (Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2) {
				const corner = (cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6);
				if (!corner) return true;
			}
		}
	}
	return false;
}

function apply_mask(modules, version, mask) {
	const size = modules.length;
	const result = modules.map((row) => row.slice());
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			if (!is_function_module(x, y, version, size) && mask_formulas[mask](x, y)) {
				result[y][x] = !result[y][x];
			}
		}
	}
	return result;
}

function format_bits(mask) {
	// 오류 정정 M = 00, 데이터 5비트 + BCH 10비트, 마스크 0x5412
	const data = mask;
	let rem = data;
	for (let i = 0; i < 10; i++) {
		rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
	}
	return ((data << 10) | rem) ^ 0x5412;
}

function draw_format(modules, mask) {
	const size = modules.length;
	const bits = format_bits(mask);
	const get = (i) => ((bits >>> i) & 1) !== 0;
	for (let i = 0; i <= 5; i++) modules[i][8] = get(i);
	modules[7][8] = get(6);
	modules[8][8] = get(7);
	modules[8][7] = get(8);
	for (let i = 9; i < 15; i++) modules[8][14 - i] = get(i);
	for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = get(i);
	for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = get(i);
	modules[size - 8][8] = true;
	return modules;
}

function penalty_score(modules) {
	const size = modules.length;
	let score = 0;
	const run_penalty = (line) => {
		let total = 0;
		let run_color = line[0];
		let run_len = 1;
		for (let i = 1; i < line.length; i++) {
			if (line[i] === run_color) {
				run_len++;
			} else {
				if (run_len >= 5) total += run_len - 2;
				run_color = line[i];
				run_len = 1;
			}
		}
		if (run_len >= 5) total += run_len - 2;
		return total;
	};
	for (let y = 0; y < size; y++) {
		score += run_penalty(modules[y]);
		score += run_penalty(modules.map((row) => row[y]));
	}
	for (let y = 0; y < size - 1; y++) {
		for (let x = 0; x < size - 1; x++) {
			const color = modules[y][x];
			if (color === modules[y][x + 1] && color === modules[y + 1][x] && color === modules[y + 1][x + 1]) {
				score += 3;
			}
		}
	}
	let dark = 0;
	for (const row of modules) for (const cell of row) if (cell) dark++;
	const percent = (dark * 100) / (size * size);
	score += Math.floor(Math.abs(percent - 50) / 5) * 10;
	return score;
}

function make_qr_matrix(text) {
	const bytes = new TextEncoder().encode(text);
	let version = 0;
	for (let v = 1; v <= 6; v++) {
		if (12 + bytes.length * 8 <= data_capacity(v) * 8) {
			version = v;
			break;
		}
	}
	if (version === 0) throw new Error("QR에 담기에는 내용이 너무 깁니다.");
	const codewords = add_ecc_and_interleave(encode_data(bytes, version), version);
	const base = place_data(make_matrix(version), codewords, version);
	let best = null;
	let best_score = Infinity;
	for (let mask = 0; mask < 8; mask++) {
		const candidate = draw_format(apply_mask(base, version, mask), mask);
		const score = penalty_score(candidate);
		if (score < best_score) {
			best_score = score;
			best = candidate;
		}
	}
	return best;
}

// target_px: 그릴 캔버스 한 변 길이(기본 320). 화면을 꽉 채우는 QR은 크게 그려야 흐려지지 않습니다.
function draw_qr(canvas, text, target_px) {
	const modules = make_qr_matrix(text);
	const size = modules.length;
	const quiet = 4;
	const target = target_px || 320;
	const scale = Math.max(4, Math.floor(target / (size + quiet * 2)));
	canvas.width = (size + quiet * 2) * scale;
	canvas.height = canvas.width;
	const context = canvas.getContext("2d");
	context.fillStyle = "#FFFFFF";
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.fillStyle = "#000000";
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			if (modules[y][x]) {
				context.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
			}
		}
	}
}

// QR 가운데 로고: 원본 앱처럼 가운데에 로고를 얹습니다(흰 바탕 포함).
function draw_qr_with_logo(canvas, text, logo_src, target_px) {
	draw_qr(canvas, text, target_px);
	if (!logo_src) return;
	var img = new Image();
	img.onload = function () {
		var ctx = canvas.getContext("2d");
		var box = Math.floor(canvas.width * 0.22);
		var x = Math.floor((canvas.width - box) / 2);
		ctx.fillStyle = "#FFFFFF";
		var pad = Math.max(4, Math.round(canvas.width / 80));
		ctx.fillRect(x - pad, x - pad, box + pad * 2, box + pad * 2);
		ctx.drawImage(img, x, x, box, box);
	};
	img.src = logo_src;
}
