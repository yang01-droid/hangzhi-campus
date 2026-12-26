/**
 * utils/qrcodeLite.js
 * 标准二维码（qrcode-generator ISO/IEC 18004）+ Code 128B 水平/竖向条形码渲染
 */

import qrcode from '@/utils/qrcodeVendor.js';

export function encodeQrMatrix(text) {
	const qr = qrcode(0, 'M');
	qr.addData(String(text || ''), 'Byte');
	qr.make();
	const count = qr.getModuleCount();
	const matrix = [];
	for (let r = 0; r < count; r++) {
		const row = [];
		for (let c = 0; c < count; c++) {
			row.push(qr.isDark(r, c));
		}
		matrix.push(row);
	}
	return matrix;
}

export function drawQrOnCanvas(canvasId, text, sizePx, vm) {
	if (!text) return;
	const matrix = encodeQrMatrix(text);
	const count = matrix.length;
	const quiet = 4;
	const totalModules = count + quiet * 2;
	const cell = sizePx / totalModules;

	const ctx = uni.createCanvasContext(canvasId, vm);
	ctx.setFillStyle('#FFFFFF');
	ctx.fillRect(0, 0, sizePx, sizePx);

	ctx.setFillStyle('#000000');
	for (let r = 0; r < count; r++) {
		for (let c = 0; c < count; c++) {
			if (matrix[r][c]) {
				const x = Math.floor((c + quiet) * cell);
				const y = Math.floor((r + quiet) * cell);
				const w = Math.ceil((c + quiet + 1) * cell) - x;
				const h = Math.ceil((r + quiet + 1) * cell) - y;
				ctx.fillRect(x, y, w, h);
			}
		}
	}
	ctx.draw();
}

// ==================== Code 128B 一维条形码（ISO/IEC 15417） ====================

const CODE128_PATTERNS = [
	'212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
	'221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
	'221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
	'212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
	'231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
	'231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
	'314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
	'112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
	'111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
	'214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
	'114131','311141','411131','211412','211214','211232','2331112'
];

export function encodeCode128B(text) {
	const clean = String(text || '').replace(/[^\x20-\x7e]/g, '');
	if (!clean) return '';
	const codes = [104]; // Start Code B
	let checksum = 104;
	for (let i = 0; i < clean.length; i++) {
		const val = clean.charCodeAt(i) - 32;
		codes.push(val);
		checksum += val * (i + 1);
	}
	codes.push(checksum % 103);
	codes.push(106); // Stop

	let bits = '';
	for (let i = 0; i < codes.length; i++) {
		const pat = CODE128_PATTERNS[codes[i]];
		if (!pat) continue;
		for (let j = 0; j < pat.length; j++) {
			const w = Number(pat[j]);
			const ch = j % 2 === 0 ? '1' : '0';
			bits += ch.repeat(w);
		}
	}
	return bits;
}

export function drawBarcode128OnCanvas(canvasId, text, widthPx, heightPx, vm) {
	const bits = encodeCode128B(text);
	if (!bits) return;
	const quietModules = 10;
	const totalModules = bits.length + quietModules * 2;
	const barW = widthPx / totalModules;

	const ctx = uni.createCanvasContext(canvasId, vm);
	ctx.setFillStyle('#FFFFFF');
	ctx.fillRect(0, 0, widthPx, heightPx);

	ctx.setFillStyle('#000000');
	const padY = 10;
	const barH = Math.max(20, heightPx - padY * 2);

	let i = 0;
	while (i < bits.length) {
		if (bits[i] === '1') {
			let run = 1;
			while (i + run < bits.length && bits[i + run] === '1') run++;
			const x = (quietModules + i) * barW;
			const w = Math.max(1, run * barW);
			ctx.fillRect(x, padY, w, barH);
			i += run;
		} else {
			i++;
		}
	}
	ctx.draw();
}

/**
 * 全屏竖向 90° 旋转大条形码（沿手机长边排布，横条从上到下堆叠，扫码枪识别率最高）
 */
export function drawVerticalBarcode128OnCanvas(canvasId, text, widthPx, heightPx, vm) {
	const bits = encodeCode128B(text);
	if (!bits) return;
	const quietModules = 10;
	const totalModules = bits.length + quietModules * 2;
	const barH = heightPx / totalModules;

	const ctx = uni.createCanvasContext(canvasId, vm);
	ctx.setFillStyle('#FFFFFF');
	ctx.fillRect(0, 0, widthPx, heightPx);

	ctx.setFillStyle('#000000');
	const padX = 8;
	const barW = Math.max(24, widthPx - padX * 2);

	let i = 0;
	while (i < bits.length) {
		if (bits[i] === '1') {
			let run = 1;
			while (i + run < bits.length && bits[i + run] === '1') run++;
			const y = (quietModules + i) * barH;
			const h = Math.max(1, run * barH);
			ctx.fillRect(padX, y, barW, h);
			i += run;
		} else {
			i++;
		}
	}
	ctx.draw();
}
