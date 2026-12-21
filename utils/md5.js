/**
 * Standard RFC 1321 MD5 implementation (pure JS, zero dependencies).
 */

function utf8ToBytes(str) {
	const bytes = [];
	for (let i = 0; i < str.length; i++) {
		let c = str.charCodeAt(i);
		if (c < 0x80) {
			bytes.push(c);
		} else if (c < 0x800) {
			bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
		} else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
			const c2 = str.charCodeAt(++i);
			const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
			bytes.push(
				0xf0 | (cp >> 18),
				0x80 | ((cp >> 12) & 0x3f),
				0x80 | ((cp >> 6) & 0x3f),
				0x80 | (cp & 0x3f)
			);
		} else {
			bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
		}
	}
	return bytes;
}

const MD5_S = [
	7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
	5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
	4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
	6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);

export function md5Hex(input) {
	const msg = utf8ToBytes(String(input));
	const bitLen = msg.length * 8;
	msg.push(0x80);
	while (msg.length % 64 !== 56) msg.push(0);
	for (let i = 0; i < 4; i++) msg.push((bitLen >>> (i * 8)) & 0xff);
	const hiBits = Math.floor(bitLen / 0x100000000);
	for (let i = 0; i < 4; i++) msg.push((hiBits >>> (i * 8)) & 0xff);

	let a0 = 0x67452301;
	let b0 = 0xefcdab89;
	let c0 = 0x98badcfe;
	let d0 = 0x10325476;

	for (let offset = 0; offset < msg.length; offset += 64) {
		const M = new Uint32Array(16);
		for (let j = 0; j < 16; j++) {
			const idx = offset + j * 4;
			M[j] = (msg[idx] | (msg[idx + 1] << 8) | (msg[idx + 2] << 16) | (msg[idx + 3] << 24)) >>> 0;
		}
		let A = a0, B = b0, C = c0, D = d0;
		for (let i = 0; i < 64; i++) {
			let F, g;
			if (i < 16) {
				F = (B & C) | (~B & D);
				g = i;
			} else if (i < 32) {
				F = (D & B) | (~D & C);
				g = (5 * i + 1) % 16;
			} else if (i < 48) {
				F = B ^ C ^ D;
				g = (3 * i + 5) % 16;
			} else {
				F = C ^ (B | ~D);
				g = (7 * i) % 16;
			}
			const tmp = (F + A + MD5_K[i] + M[g]) >>> 0;
			A = D;
			D = C;
			C = B;
			const rot = ((tmp << MD5_S[i]) | (tmp >>> (32 - MD5_S[i]))) >>> 0;
			B = (B + rot) >>> 0;
		}
		a0 = (a0 + A) >>> 0;
		b0 = (b0 + B) >>> 0;
		c0 = (c0 + C) >>> 0;
		d0 = (d0 + D) >>> 0;
	}

	const toLeHex = (n) => {
		let s = '';
		for (let i = 0; i < 4; i++) {
			s += ((n >>> (i * 8)) & 0xff).toString(16).padStart(2, '0');
		}
		return s;
	};
	return toLeHex(a0) + toLeHex(b0) + toLeHex(c0) + toLeHex(d0);
}
