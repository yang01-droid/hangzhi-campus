/**
 * utils/qrScan.js
 * 统一二维码识别工具：支持系统原相机拍照识别（支持长焦变焦）、相册选图识别、实时扫码框
 */

function decodeImageQr(filePath) {
	return new Promise((resolve, reject) => {
		// #ifdef APP-PLUS
		if (!plus || !plus.barcode || !plus.barcode.scan) {
			return reject(new Error('当前环境不支持本地识码'));
		}
		plus.barcode.scan(
			filePath,
			(type, result) => {
				if (result) resolve(String(result).trim());
				else reject(new Error('未识别到二维码，请对焦清晰后重试'));
			},
			() => reject(new Error('未识别到二维码，请拉近或对焦清晰后重试')),
			[plus.barcode.QR]
		);
		return;
		// #endif
		reject(new Error('拍照识码仅支持在 App 端使用'));
	});
}

function chooseAndDecode(sourceType) {
	return new Promise((resolve, reject) => {
		uni.chooseImage({
			count: 1,
			sizeType: ['original'],
			sourceType: [sourceType],
			success: async (res) => {
				const path = res && res.tempFilePaths && res.tempFilePaths[0];
				if (!path) return reject(new Error('CANCEL'));
				uni.showLoading({ title: '正在识别二维码...', mask: true });
				try {
					const text = await decodeImageQr(path);
					uni.hideLoading();
					resolve(text);
				} catch (err) {
					uni.hideLoading();
					reject(err);
				}
			},
			fail: () => reject(new Error('CANCEL'))
		});
	});
}

function liveScan() {
	return new Promise((resolve, reject) => {
		uni.scanCode({
			onlyFromCamera: true,
			scanType: ['qrCode'],
			success: (res) => {
				if (res && res.result) resolve(String(res.result).trim());
				else reject(new Error('未识别到二维码'));
			},
			fail: () => reject(new Error('CANCEL'))
		});
	});
}

/**
 * 弹出扫码方式选择：
 * 0 - 系统原相机拍照识别（支持长焦）
 * 1 - 从相册选图识别
 * 2 - 实时扫码框
 * 用户取消时 reject(new Error('CANCEL'))
 */
export function scanQrWithOptions() {
	return new Promise((resolve, reject) => {
		uni.showActionSheet({
			itemList: ['系统原相机拍照识别（支持长焦）', '从相册选择二维码截图', '实时扫码框（前排快捷）'],
			success: async (res) => {
				try {
					if (res.tapIndex === 0) resolve(await chooseAndDecode('camera'));
					else if (res.tapIndex === 1) resolve(await chooseAndDecode('album'));
					else if (res.tapIndex === 2) resolve(await liveScan());
					else reject(new Error('CANCEL'));
				} catch (err) {
					reject(err);
				}
			},
			fail: () => reject(new Error('CANCEL'))
		});
	});
}
