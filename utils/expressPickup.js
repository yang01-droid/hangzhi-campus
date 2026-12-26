/**
 * utils/expressPickup.js
 * 校园快递取件助手（纯本地离线解析，不上传任何短信内容）
 * - Android 原生收件箱读取近 N 天取件短信（需 READ_SMS 权限）
 * - 剪贴板 / 手动粘贴短信自动解析取件码、驿站、快递公司
 * - 本地去重存储、标记已取、7 大平台快捷直达
 */

const STORAGE_PARCELS_KEY = 'hz_express_parcels_v1';
const STORAGE_LAST_SYNC_KEY = 'hz_express_last_sms_sync_v1';

// ==================== 1. 7 大平台快捷直达 ====================

export const EXPRESS_PLATFORMS = [
	{
		id: 'cainiao',
		name: '菜鸟身份码',
		short: '菜鸟',
		sub: '菜鸟驿站',
		icon: '/static/icons/cainiao.png',
		accent: '#2563EB',
		bg: '#EFF6FF',
		urls: [
			'cainiao://desktop/station_code',
			'cainiao://'
		]
	},
	{
		id: 'taobao',
		name: '淘宝身份码',
		short: '淘宝码',
		sub: '淘系驿站码',
		icon: '/static/icons/taobao.png',
		accent: '#EA580C',
		bg: '#FFF7ED',
		urls: [
			'taobao://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fpages-fast.m.taobao.com%2Fwow%2Fz%2Funiapp%2F1011717%2Flast-mile-fe%2Fend-collect-platform%2Fidentity-code%3Fx-ssr%3Dtrue',
			'tbopen://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fpages-fast.m.taobao.com%2Fwow%2Fz%2Funiapp%2F1011717%2Flast-mile-fe%2Fend-collect-platform%2Fidentity-code%3Fx-ssr%3Dtrue',
			'tbopen://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fmarket.m.taobao.com%2Fapp%2Fcn-yz%2Fmulti-activity%2FauthCode.html',
			'taobao://'
		]
	},
	{
		id: 'pdd',
		name: '拼多多身份码',
		short: '拼多多码',
		sub: '多多驿站码',
		icon: '/static/icons/pdd.png',
		accent: '#E11D48',
		bg: '#FFF1F2',
		urls: [
			'pinduoduo://com.xunmeng.pinduoduo/mdkd/package?tab=ID_CODE&entry_source=11&refer_page_name=login&refer_page_sn=10169',
			'pinduoduo://com.xunmeng.pinduoduo/mdkd/package?tab=ID_CODE&entry_source=11',
			'pinduoduo://com.xunmeng.pinduoduo/mdkd/package',
			'pinduoduo://'
		]
	},
	{
		id: 'taobao_pending',
		name: '淘宝待取',
		short: '淘宝待取',
		sub: '包裹列表',
		icon: '/static/icons/taobao.png',
		accent: '#C2410C',
		bg: '#FFEDD5',
		urls: [
			'taobao://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fpages-fast.m.taobao.com%2Fwow%2Fz%2Funiapp%2F1100333%2Flast-mile-fe%2Fm-end-school-tab%2Fhome',
			'tbopen://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fpages-fast.m.taobao.com%2Fwow%2Fz%2Funiapp%2F1100333%2Flast-mile-fe%2Fm-end-school-tab%2Fhome',
			'taobao://'
		]
	},
	{
		id: 'pdd_pending',
		name: '拼多多待取',
		short: '拼多多待取',
		sub: '待取列表',
		icon: '/static/icons/pdd.png',
		accent: '#BE123C',
		bg: '#FFE4E6',
		urls: [
			'pinduoduo://com.xunmeng.pinduoduo/mdkd/package',
			'pinduoduo://'
		]
	},
	{
		id: 'jd',
		name: '京东待取',
		short: '京东',
		sub: '京东订单',
		monogram: '京',
		accent: '#DC2626',
		bg: '#FEF2F2',
		urls: [
			'openjd://virtual?params=%7B%22category%22%3A%22jump%22%2C%22des%22%3A%22orderlist%22%7D',
			'openjd://'
		]
	},
	{
		id: 'xhs',
		name: '小红书',
		short: '小红书',
		sub: '待取快递',
		monogram: '红',
		accent: '#E11D48',
		bg: '#FFF1F2',
		urls: [
			'xhsdiscover://'
		]
	}
];

export function openExpressPlatform(platformId) {
	const item = EXPRESS_PLATFORMS.find((p) => p.id === platformId);
	if (!item) return;
	// #ifdef APP-PLUS
	const urls = item.urls || [];
	const tryNext = (idx) => {
		if (idx >= urls.length) {
			uni.showToast({ title: `未检测到 ${item.short} 客户端`, icon: 'none' });
			return;
		}
		plus.runtime.openURL(urls[idx], () => tryNext(idx + 1));
	};
	tryNext(0);
	// #endif
	// #ifndef APP-PLUS
	uni.showToast({ title: '请在手机 App 端打开对应客户端', icon: 'none' });
	// #endif
}

// ==================== 2. 短信取件码正则解析 ====================

const EXPRESS_KEYWORDS = [
	'取件码', '提货码', '取货码', '取件', '凭码', '驿站', '快递柜',
	'丰巢', '菜鸟', '兔喜', '妈妈驿站', '多多买菜', '多多驿站',
	'速递易', '中邮', '代收点', '快递超市', '包裹已到', '已放至', '已投递', '已入库'
];

const IGNORE_KEYWORDS = [
	'验证码', '动态码', '校验码', '登录密码', '支付密码', '银行卡', '余额变动', '消费人民币', '退款成功', '话费'
];

const CARRIER_RULES = [
	{ name: '菜鸟驿站', platform: 'cainiao', re: /菜鸟/ },
	{ name: '多多驿站', platform: 'pdd', re: /多多买菜|多多驿站|拼多多/ },
	{ name: '兔喜生活', platform: 'cainiao', re: /兔喜/ },
	{ name: '妈妈驿站', platform: '', re: /妈妈驿站/ },
	{ name: '丰巢快递柜', platform: '', re: /丰巢/ },
	{ name: '顺丰速运', platform: '', re: /顺丰/ },
	{ name: '京东快递', platform: 'jd', re: /京东/ },
	{ name: '中通快递', platform: '', re: /中通/ },
	{ name: '圆通速递', platform: '', re: /圆通/ },
	{ name: '韵达快递', platform: '', re: /韵达/ },
	{ name: '申通快递', platform: '', re: /申通/ },
	{ name: '极兔速递', platform: '', re: /极兔/ },
	{ name: '中国邮政', platform: '', re: /邮政|EMS|中邮速递易/i },
	{ name: '德邦快递', platform: '', re: /德邦/ }
];

function extractStation(text) {
	// 优先匹配短信开头的【签名】
	const sigMatch = text.match(/【([^】]{2,20})】/);
	let sig = sigMatch ? sigMatch[1].trim() : '';

	// 尝试提取具体地址/驿站名，如「已到航职D区菜鸟驿站」「放至3号楼丰巢柜」
	const locPatterns = [
		/(?:已到|到达|已放入|放至|存放在|投递至|送达|请到|请至|前往)([^，。,；;\n!！]{2,22}?(?:驿站|快递柜|丰巢|代收点|快递超市|快递点|服务站|柜|门卫|收发室))/,
		/([^，。,；;\n!！【】]{2,18}(?:菜鸟驿站|多多驿站|妈妈驿站|兔喜生活|兔喜快递超市|丰巢快递柜|快递柜|代收点))/
	];
	for (const re of locPatterns) {
		const m = text.match(re);
		if (m && m[1]) {
			const cleaned = m[1].replace(/^(您的|你的|包裹|快件|快递)+/, '').trim();
			if (cleaned.length >= 2) return cleaned;
		}
	}
	if (sig) return sig;
	return '校园驿站';
}

function extractCodes(text) {
	const results = [];
	const seen = new Set();
	const addCode = (raw) => {
		const c = String(raw || '').trim().replace(/[，。,；;\]】）)]+$/, '');
		if (!c || c.length < 3 || c.length > 18) return;
		// 过滤手机号、年份日期、纯价格
		if (/^1[3-9]\d{9}$/.test(c)) return;
		if (/^20\d{2}[-/]\d{1,2}/.test(c)) return;
		const key = c.toUpperCase();
		if (!seen.has(key)) {
			seen.add(key);
			results.push(c);
		}
	};

	// 1. 强关键词后紧跟取件码（支持多码用、或,分隔，如「取件码12-3-4567、12-3-4568」）
	const kwPatterns = [
		/(?:取件码|提货码|取货码|提取码|取件密码|提货密码|凭取件码|凭码|开箱码|取件编号)[\s:：为是「【\[]*([A-Za-z0-9]+(?:[-－—][A-Za-z0-9]+){0,3}(?:[、,，\s]+[A-Za-z0-9]+(?:[-－—][A-Za-z0-9]+){1,3})*)/g,
		/(?:凭)[\s「【\[]*(\d{4,8}|[A-Za-z0-9]{1,4}[-－—][A-Za-z0-9]{1,5}(?:[-－—][A-Za-z0-9]{1,5})?)[\s」】\]]*(?:到|至|来|取|开|领)/g,
		/(?:丰巢|快递柜|自提柜|驿站)[^，。,；;\n]{0,16}?(?:密码|码)[\s:：为是「【\[]*([A-Za-z0-9]{4,10})/g
	];
	for (const re of kwPatterns) {
		let m;
		while ((m = re.exec(text)) !== null) {
			const group = m[1].replace(/[－—]/g, '-');
			group.split(/[、,，\s]+/).forEach((part) => {
				if (/\d/.test(part)) addCode(part);
			});
		}
	}

	// 2. 兜底匹配典型货架号格式（如 12-3-4567、A-2-108、3-1024）
	if (results.length === 0) {
		const rackRe = /\b([A-Za-z0-9]{1,3}-[A-Za-z0-9]{1,4}(?:-[A-Za-z0-9]{1,5})?)\b/g;
		let m;
		while ((m = rackRe.exec(text)) !== null) {
			if (/\d/.test(m[1]) && m[1].length >= 4) addCode(m[1]);
		}
	}

	return results;
}

export function parsePickupSms(body, dateMs = Date.now(), source = 'sms') {
	const text = String(body || '').trim();
	if (!text || text.length < 6) return [];

	// 过滤明显非快递的验证码/银行短信（但如果明确出现取件码/驿站则放行）
	const hasExpressKw = EXPRESS_KEYWORDS.some((kw) => text.includes(kw));
	if (!hasExpressKw) return [];
	const hasIgnoreKw = IGNORE_KEYWORDS.some((kw) => text.includes(kw));
	if (hasIgnoreKw && !text.includes('取件码') && !text.includes('提货码') && !text.includes('驿站')) {
		return [];
	}

	const codes = extractCodes(text);
	if (!codes.length) return [];

	let carrier = '快递包裹';
	let platform = '';
	for (const rule of CARRIER_RULES) {
		if (rule.re.test(text)) {
			carrier = rule.name;
			platform = rule.platform;
			break;
		}
	}
	const station = extractStation(text);
	if (!platform) {
		if (/菜鸟/.test(station)) platform = 'cainiao';
		else if (/多多/.test(station)) platform = 'pdd';
		else if (/京东/.test(station)) platform = 'jd';
	}

	return codes.map((code) => ({
		id: `exp_${code.toUpperCase()}_${dateMs}`,
		code,
		trackingNo: '',
		station,
		carrier,
		platform,
		summary: '',
		imageUrl: '',
		rawBody: text.slice(0, 140),
		dateMs: Number(dateMs) || Date.now(),
		source,
		status: 'wait',
		picked: false,
		manualPicked: false,
		pickedAt: 0
	}));
}

export function parsePickupFromText(rawText) {
	const clean = String(rawText || '').trim();
	if (!clean) return [];
	const blocks = clean.split(/\n{2,}|(?=【)/).map((s) => s.trim()).filter(Boolean);
	const all = [];
	const now = Date.now();
	blocks.forEach((b, idx) => {
		const parsed = parsePickupSms(b, now - idx * 1000, 'paste');
		all.push(...parsed);
	});
	// 若整段拆开没命中，尝试整段解析
	if (!all.length) {
		all.push(...parsePickupSms(clean, now, 'paste'));
	}
	return all;
}

// ==================== 3. Android 原生读取近 N 天短信 ====================

function requestSmsPermissionAndroid() {
	return new Promise((resolve) => {
		// #ifdef APP-PLUS
		try {
			plus.android.requestPermissions(
				['android.permission.READ_SMS'],
				(res) => {
					const granted = res && Array.isArray(res.granted) && res.granted.length > 0;
					resolve({ granted, deniedAlways: !!(res && res.deniedAlways && res.deniedAlways.length) });
				},
				() => resolve({ granted: false, deniedAlways: false })
			);
		} catch (e) {
			resolve({ granted: false, deniedAlways: false });
		}
		// #endif
		// #ifndef APP-PLUS
		resolve({ granted: false, deniedAlways: false });
		// #endif
	});
}

export async function readRecentPickupSms(days = 3) {
	// #ifdef APP-PLUS
	const perm = await requestSmsPermissionAndroid();
	if (!perm.granted) {
		const err = new Error(
			perm.deniedAlways
				? '未开启短信权限，请在系统设置中允许读取短信，或使用「粘贴短信」功能'
				: '需要短信读取权限才能自动提取取件码，也可使用「粘贴短信」功能'
		);
		err.code = 'NO_PERMISSION';
		throw err;
	}

	const main = plus.android.runtimeMainActivity();
	const cr = main.getContentResolver();
	const Uri = plus.android.importClass('android.net.Uri');
	const smsUri = Uri.parse('content://sms/inbox');
	const sinceMs = Date.now() - Math.max(1, Number(days) || 3) * 86400000;
	const projection = ['address', 'body', 'date'];
	const selection = 'date >= ?';
	const selectionArgs = [String(sinceMs)];
	const cursor = cr.query(smsUri, projection, selection, selectionArgs, 'date DESC');

	const found = [];
	let scannedCount = 0;
	if (cursor) {
		try {
			const idxBody = cursor.getColumnIndex('body');
			const idxDate = cursor.getColumnIndex('date');
			while (cursor.moveToNext() && scannedCount < 160) {
				scannedCount += 1;
				const body = cursor.getString(idxBody) || '';
				const dateVal = Number(cursor.getLong(idxDate)) || Date.now();
				const parsed = parsePickupSms(body, dateVal, 'sms');
				if (parsed.length) {
					found.push(...parsed);
				}
			}
		} finally {
			try { cursor.close(); } catch (e) {}
		}
	}
	try { uni.setStorageSync(STORAGE_LAST_SYNC_KEY, Date.now()); } catch (e) {}
	return { parcels: found, scannedCount };
	// #endif

	// #ifndef APP-PLUS
	throw new Error('短信读取仅支持 Android App，请使用「粘贴短信」功能');
	// #endif
}

// ==================== 4. 本地缓存与去重管理 ====================

function normalizeParcel(p) {
	const status = p.manualPicked
		? 'picked'
		: (p.status || (p.picked ? 'picked' : 'wait'));
	return {
		...p,
		code: String(p.code || '').trim(),
		trackingNo: String(p.trackingNo || '').trim(),
		station: String(p.station || '校园驿站').trim(),
		carrier: String(p.carrier || '快递包裹').trim(),
		platform: String(p.platform || '').trim(),
		summary: String(p.summary || '').trim(),
		imageUrl: String(p.imageUrl || '').trim(),
		status,
		picked: status === 'picked',
		manualPicked: !!p.manualPicked
	};
}

export function loadExpressParcels() {
	try {
		const raw = uni.getStorageSync(STORAGE_PARCELS_KEY);
		return Array.isArray(raw) ? raw.map(normalizeParcel) : [];
	} catch (e) {
		return [];
	}
}

export function saveExpressParcels(list) {
	try {
		uni.setStorageSync(STORAGE_PARCELS_KEY, Array.isArray(list) ? list.slice(0, 160) : []);
	} catch (e) {}
}

export function getLastSmsSyncTime() {
	try {
		return Number(uni.getStorageSync(STORAGE_LAST_SYNC_KEY)) || 0;
	} catch (e) {
		return 0;
	}
}

export function getPendingParcelCount() {
	return loadExpressParcels().filter((p) => p.status === 'wait').length;
}

function isGenericStation(name) {
	return !name || name === '校园驿站' || name === '拼多多快递' || name === '未知驿站' || name === '快递包裹';
}

export function mergeParsedParcels(incoming) {
	let existing = loadExpressParcels();
	// 保留旧淘宝订单上的手动标记/短信合并取件码，再替换旧淘宝订单列表
	const oldTbMap = {};
	const hasFreshTbOrder = (incoming || []).some((x) => x && x.source === 'taobao_order');
	if (hasFreshTbOrder) {
		existing.forEach((x) => {
			if (x && x.source === 'taobao_order') {
				if (x.trackingNo) oldTbMap[x.trackingNo.toUpperCase()] = x;
				if (x.id) oldTbMap[x.id] = x;
			}
		});
		existing = existing.filter((x) => !(x && x.source === 'taobao_order'));
	}
	const list = existing.slice();
	let addedCount = 0;

	const isSameLockerOrStation = (a, b) => {
		const aText = `${a.station || ''} ${a.rawBody || ''}`;
		const bText = `${b.station || ''} ${b.rawBody || ''}`;
		if (/丰巢/.test(aText) && /丰巢/.test(bText)) return true;
		const aTail = a.trackingNo && a.trackingNo.length >= 4 ? a.trackingNo.slice(-4) : '';
		const bTail = b.trackingNo && b.trackingNo.length >= 4 ? b.trackingNo.slice(-4) : '';
		if (aTail && bText.includes(aTail)) return true;
		if (bTail && aText.includes(bTail)) return true;
		if (a.station && b.station && !isGenericStation(a.station) && !isGenericStation(b.station)) {
			if (a.station === b.station || a.station.includes(b.station) || b.station.includes(a.station)) return true;
		}
		return false;
	};

	const findMatchIndex = (item) => {
		const tn = item.trackingNo.toUpperCase();
		const code = item.code.toUpperCase();
		if (tn) {
			const idx = list.findIndex((x) => x.trackingNo && x.trackingNo.toUpperCase() === tn);
			if (idx >= 0) return idx;
		}
		if (code) {
			const idx = list.findIndex((x) => x.code && x.code.toUpperCase() === code);
			if (idx >= 0) return idx;
		}
		if (item.id) {
			const idx = list.findIndex((x) => x.id === item.id);
			if (idx >= 0) return idx;
		}
		// 跨源补码：短信有取件码无单号 ↔ 平台待取包裹有单号无取件码（如丰巢自提柜）
		if (item.source === 'sms' && item.code && !item.trackingNo && item.status === 'wait') {
			const idx = list.findIndex((x) => x.source !== 'sms' && x.status === 'wait' && !x.code && isSameLockerOrStation(item, x));
			if (idx >= 0) return idx;
		}
		if (item.source !== 'sms' && !item.code && item.status === 'wait') {
			const idx = list.findIndex((x) => x.source === 'sms' && x.status === 'wait' && x.code && !x.trackingNo && isSameLockerOrStation(item, x));
			if (idx >= 0) return idx;
		}
		return -1;
	};

	(incoming || []).forEach((raw) => {
		if (!raw) return;
		const item = normalizeParcel(raw);
		if (!item.code && !item.trackingNo && !item.id) return;
		if (item.source === 'taobao_order') {
			const prevTb = (item.trackingNo && oldTbMap[item.trackingNo.toUpperCase()]) || oldTbMap[item.id];
			if (prevTb) {
				if (prevTb.manualPicked) {
					item.manualPicked = true;
					item.status = 'picked';
					item.picked = true;
					item.pickedAt = prevTb.pickedAt || Date.now();
				}
				if (!item.code && prevTb.code && item.status === 'wait') {
					item.code = prevTb.code;
				}
			}
		}

		const idx = findMatchIndex(item);
		if (idx < 0) {
			list.push(item);
			addedCount += 1;
		} else {
			const prev = list[idx];
			const nextStatus = prev.manualPicked
				? 'picked'
				: (item.source && item.source !== 'sms' ? item.status : prev.status);
			list[idx] = {
				...prev,
				id: item.source !== 'sms' ? (item.id || prev.id) : prev.id,
				source: item.source !== 'sms' ? item.source : prev.source,
				code: item.code || prev.code,
				trackingNo: item.trackingNo || prev.trackingNo,
				station: (!isGenericStation(item.station) && (isGenericStation(prev.station) || item.source !== 'sms'))
					? item.station
					: prev.station,
				carrier: (prev.carrier === '快递包裹' && item.carrier) ? item.carrier : (item.carrier || prev.carrier),
				platform: prev.platform || item.platform,
				summary: item.summary || prev.summary,
				imageUrl: item.imageUrl || prev.imageUrl,
				rawBody: (item.rawBody && item.source !== 'sms') ? item.rawBody : (prev.rawBody || item.rawBody),
				dateMs: Math.max(Number(prev.dateMs) || 0, Number(item.dateMs) || 0) || Date.now(),
				status: nextStatus,
				picked: nextStatus === 'picked',
				pickedAt: nextStatus === 'picked' ? (prev.pickedAt || item.pickedAt || Date.now()) : 0
			};
		}
	});

	const merged = list.sort((a, b) => (b.dateMs || 0) - (a.dateMs || 0));
	saveExpressParcels(merged);
	return { list: merged, addedCount };
}

export function toggleParcelPicked(id) {
	const list = loadExpressParcels();
	const next = list.map((p) => {
		if (p.id !== id) return p;
		const picked = !p.picked;
		return {
			...p,
			status: picked ? 'picked' : 'wait',
			picked,
			manualPicked: picked,
			pickedAt: picked ? Date.now() : 0
		};
	});
	saveExpressParcels(next);
	return next;
}

export function deleteParcelById(id) {
	const next = loadExpressParcels().filter((p) => p.id !== id);
	saveExpressParcels(next);
	return next;
}

export function clearPickedParcels() {
	const next = loadExpressParcels().filter((p) => p.status !== 'picked');
	saveExpressParcels(next);
	return next;
}
