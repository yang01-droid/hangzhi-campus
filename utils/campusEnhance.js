/**
 * 校园体验增强工具集（借鉴 adnogpu/newclass 思路，轻量化纯 JS 实现）
 * 1. 教务同步护盾（21:00–06:00 夜间静默保护 + 空课表/异常缩水保护）
 * 2. 调休与补课映射（按日期停课或按周 X 课表上课，联动课表/首页/提醒/小组件）
 * 3. 脱敏诊断报告（自动脱敏敏感信息，一键复制便于排障）
 * 4. 宿舍水电历史快照与 7/30 天趋势
 * 5. 换机偏好迁移码（不含账号密码，仅迁移作息与展示偏好）
 * 6. 快捷快递身份码跳转（淘宝/菜鸟/拼多多）
 */

const OVERRIDES_KEY = 'hz_schedule_overrides_v1';
const DIAG_ERRORS_KEY = 'hz_diag_errors_v1';
const BILL_HISTORY_KEY = 'hz_bill_history_v1';

// ==================== 1. 日期格式化与教务同步护盾 ====================

export function formatYMD(dateObj) {
	const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

/**
 * 夜间维护静默窗口（北京时间 21:00 至次日 06:00）
 */
export function isNightMaintenanceWindow(now = new Date()) {
	const h = now.getHours();
	return h >= 21 || h < 6;
}

/**
 * 校验教务同步返回的新课表，防止学校教务抽风把本地正常课表覆盖成空或残缺课表
 */
export function validateSyncedCourses(newCourses, oldCourses) {
	const nextList = Array.isArray(newCourses) ? newCourses : [];
	const prevList = Array.isArray(oldCourses) ? oldCourses : [];
	if (nextList.length === 0) {
		return {
			ok: false,
			empty: true,
			shrunk: prevList.length > 0,
			reason: prevList.length > 0
				? `教务返回空课表，已自动保留本地原有 ${prevList.length} 条课程`
				: '教务暂未返回当前学期课程'
		};
	}
	if (prevList.length >= 4 && nextList.length <= Math.floor(prevList.length * 0.5)) {
		return {
			ok: false,
			empty: false,
			shrunk: true,
			reason: `教务返回课程数由 ${prevList.length} 骤减至 ${nextList.length}，可能是学校维护导致`
		};
	}
	return { ok: true, empty: false, shrunk: false, reason: '' };
}

// ==================== 2. 调休与补课映射 ====================

export function getScheduleOverrides() {
	try {
		const raw = uni.getStorageSync(OVERRIDES_KEY);
		return raw && typeof raw === 'object' ? raw : {};
	} catch (e) {
		return {};
	}
}

export function saveScheduleOverrides(map) {
	try {
		uni.setStorageSync(OVERRIDES_KEY, map && typeof map === 'object' ? map : {});
	} catch (e) {}
}

/**
 * @param {string} dateStr YYYY-MM-DD
 * @param {{ type: 'off'|'swap', sourceDay?: number, note?: string }} rule
 */
export function setDateOverride(dateStr, rule) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return getScheduleOverrides();
	const map = { ...getScheduleOverrides() };
	if (!rule || !rule.type) {
		delete map[dateStr];
	} else {
		map[dateStr] = {
			type: rule.type === 'swap' ? 'swap' : 'off',
			sourceDay: rule.type === 'swap' ? Math.min(7, Math.max(1, Number(rule.sourceDay) || 1)) : 0,
			note: String(rule.note || '').trim().slice(0, 16)
		};
	}
	saveScheduleOverrides(map);
	return map;
}

export function removeDateOverride(dateStr) {
	const map = { ...getScheduleOverrides() };
	delete map[dateStr];
	saveScheduleOverrides(map);
	return map;
}

export const DAY_NAMES = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];

/**
 * 解析某个自然日实际应上的星期几（1~7）或是否放假停课
 */
export function resolveDayForDate(dateObj, overrides = null) {
	const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
	const ymd = formatYMD(d);
	const jsDay = d.getDay();
	const nativeDay = jsDay === 0 ? 7 : jsDay;
	const map = overrides || getScheduleOverrides();
	const rule = map && map[ymd];
	if (!rule) {
		return { dateStr: ymd, isOff: false, isSwapped: false, effectiveDayIndex: nativeDay, badge: '', note: '' };
	}
	if (rule.type === 'off') {
		return {
			dateStr: ymd,
			isOff: true,
			isSwapped: false,
			effectiveDayIndex: nativeDay,
			badge: '休',
			note: rule.note || '放假停课'
		};
	}
	const src = Math.min(7, Math.max(1, Number(rule.sourceDay) || nativeDay));
	return {
		dateStr: ymd,
		isOff: false,
		isSwapped: true,
		effectiveDayIndex: src,
		badge: `补${DAY_NAMES[src] ? DAY_NAMES[src].slice(1) : src}`,
		note: rule.note || `按${DAY_NAMES[src] || ''}上课`
	};
}

// ==================== 3. 脱敏诊断日志与报告 ====================

function sanitizeText(str) {
	return String(str || '')
		.replace(/\b1[3-9]\d{9}\b/g, (m) => m.slice(0, 3) + '****' + m.slice(-4))
		.replace(/\b20\d{6,10}\b/g, (m) => m.slice(0, 4) + '****')
		.replace(/(loginCode|token|password|pwd|cookie|signature)[=:]\s*[^\s,&"'}]+/gi, '$1=***')
		.slice(0, 160);
}

export function recordDiagError(source, message) {
	try {
		const list = uni.getStorageSync(DIAG_ERRORS_KEY);
		const arr = Array.isArray(list) ? list.slice(0, 7) : [];
		const now = new Date();
		const ts = `${formatYMD(now)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
		arr.unshift({ ts, src: String(source || 'app'), msg: sanitizeText(message) });
		uni.setStorageSync(DIAG_ERRORS_KEY, arr);
	} catch (e) {}
}

export function buildSanitizedDiagReport() {
	let sys = {};
	try { sys = uni.getSystemInfoSync() || {}; } catch (e) {}
	let appVer = 'unknown';
	let appCode = '';
	// #ifdef APP-PLUS
	try {
		appVer = plus.runtime.version || '';
		appCode = plus.runtime.versionCode || '';
	} catch (e) {}
	// #endif
	const courses = uni.getStorageSync('myCourses');
	const settings = uni.getStorageSync('scheduleSettings') || {};
	const overrides = getScheduleOverrides();
	const dorm = String(uni.getStorageSync('myDormRoom') || '');
	const customPwd = String(uni.getStorageSync('myDormPwd') || '');
	const qzDev = uni.getStorageSync('qzxy_bound_device_v1') || null;
	const qzAuth = uni.getStorageSync('qzxy_auth_v1') || null;
	const errs = uni.getStorageSync(DIAG_ERRORS_KEY);
	const errLines = Array.isArray(errs) && errs.length
		? errs.map((e) => `  - [${e.ts}] ${e.src}: ${e.msg}`).join('\n')
		: '  - 无最近报错记录';

	const maskedDorm = dorm ? (dorm.slice(0, 2) + '***' + dorm.slice(-1)) : '未绑定';
	const lines = [
		'=== 航职校园 · 脱敏诊断报告 ===',
		`生成时间: ${formatYMD(new Date())} ${new Date().toTimeString().slice(0, 8)}`,
		`应用版本: ${appVer}${appCode ? ` (${appCode})` : ''}`,
		`设备信息: ${sys.brand || ''} ${sys.model || ''} | ${sys.system || sys.osName || ''}`,
		`登录状态: CAS=${uni.getStorageSync('authToken') ? '已登录' : '未登录'} | 演示模式=${uni.getStorageSync('isDemoMode') ? '是' : '否'}`,
		`课表状态: 共 ${Array.isArray(courses) ? courses.length : 0} 条 | 开学=${settings.semesterStartDate || '默认'} | 校区作息=${settings.campusKey || 'liangjiang'}(识别:${settings.detectedCampusName || '无'}) | 调休=${Object.keys(overrides).length}条`,
		`宿舍水电: ${maskedDorm} | 密码=${customPwd && customPwd !== 'CqhtzyjsxyCwc' ? '已自定义' : '默认'}`,
		`趣智水表: 账号=${qzAuth && qzAuth.loginCode ? '已登录' : '未登录'} | 设备=${qzDev ? `${qzDev.transportMode || 'ble'}(big=${qzDev.bigTypeId},small=${qzDev.smallTypeId})` : '未绑定'}`,
		'最近报错:',
		errLines
	];
	return lines.join('\n');
}

// ==================== 4. 宿舍水电历史快照与趋势 ====================

export function recordBillSnapshot(room, amount) {
	const r = String(room || '').trim().toUpperCase();
	const val = Number(amount);
	if (!r || isNaN(val) || val < 0) return [];
	try {
		const all = uni.getStorageSync(BILL_HISTORY_KEY) || {};
		const list = Array.isArray(all[r]) ? all[r] : [];
		const today = formatYMD(new Date());
		const fixed = Number(val.toFixed(2));
		const idx = list.findIndex((it) => it && it.date === today);
		if (idx >= 0) {
			list[idx].amount = fixed;
		} else {
			list.push({ date: today, amount: fixed });
		}
		list.sort((a, b) => String(a.date).localeCompare(String(b.date)));
		const trimmed = list.slice(-30);
		all[r] = trimmed;
		uni.setStorageSync(BILL_HISTORY_KEY, all);
		return trimmed;
	} catch (e) {
		return [];
	}
}

export function getBillHistory(room, limit = 14) {
	const r = String(room || '').trim().toUpperCase();
	if (!r) return [];
	try {
		const all = uni.getStorageSync(BILL_HISTORY_KEY) || {};
		const list = Array.isArray(all[r]) ? all[r] : [];
		return list.slice(-limit);
	} catch (e) {
		return [];
	}
}

// ==================== 5. 换机偏好迁移码（不含账号密码） ====================

function utf8ToBase64(str) {
	const bytes = [];
	for (let i = 0; i < str.length; i++) {
		let c = str.charCodeAt(i);
		if (c < 0x80) bytes.push(c);
		else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
		else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
	}
	return uni.arrayBufferToBase64(new Uint8Array(bytes).buffer);
}

function base64ToUtf8(b64) {
	const buf = uni.base64ToArrayBuffer(b64);
	const bytes = new Uint8Array(buf);
	let out = '';
	for (let i = 0; i < bytes.length; ) {
		const b1 = bytes[i++];
		if (b1 < 0x80) out += String.fromCharCode(b1);
		else if ((b1 & 0xe0) === 0xc0) {
			const b2 = bytes[i++];
			out += String.fromCharCode(((b1 & 0x1f) << 6) | (b2 & 0x3f));
		} else {
			const b2 = bytes[i++];
			const b3 = bytes[i++];
			out += String.fromCharCode(((b1 & 0x0f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f));
		}
	}
	return out;
}

export function exportPrefsMigrationCode() {
	const settings = uni.getStorageSync('scheduleSettings') || {};
	const reminder = uni.getStorageSync('hz_course_reminder_enabled');
	const overrides = getScheduleOverrides();
	const payload = {
		v: 1,
		s: {
			semesterStartDate: settings.semesterStartDate || '2026-03-09',
			totalWeeks: Number(settings.totalWeeks) || 20,
			showWeekend: settings.showWeekend !== undefined ? !!settings.showWeekend : true,
			showNotThisWeek: !!settings.showNotThisWeek,
			weekStartDay: Number(settings.weekStartDay) || 1,
			morningSections: Number(settings.morningSections) || 4,
			afternoonSections: Number(settings.afternoonSections) || 6,
			eveningSections: Number(settings.eveningSections) || 4,
			campusKey: settings.campusKey || 'liangjiang',
			customTimeLocked: !!settings.customTimeLocked,
			timeMap: settings.timeMap || null
		},
		r: reminder === '' || reminder === undefined || reminder === null ? true : !!reminder,
		o: overrides
	};
	return 'HZCFG1:' + utf8ToBase64(JSON.stringify(payload));
}

export function importPrefsMigrationCode(rawCode) {
	const clean = String(rawCode || '').trim();
	if (!clean.startsWith('HZCFG1:')) {
		throw new Error('迁移码格式无效（需以 HZCFG1: 开头）');
	}
	let data = null;
	try {
		data = JSON.parse(base64ToUtf8(clean.slice(7)));
	} catch (e) {
		throw new Error('迁移码解析失败，请检查是否完整复制');
	}
	if (!data || data.v !== 1 || !data.s) {
		throw new Error('迁移码版本不支持或内容损坏');
	}
	const prev = uni.getStorageSync('scheduleSettings') || {};
	const nextSettings = { ...prev, ...data.s };
	if (!nextSettings.timeMap && prev.timeMap) nextSettings.timeMap = prev.timeMap;
	uni.setStorageSync('scheduleSettings', nextSettings);
	if (typeof data.r === 'boolean') {
		uni.setStorageSync('hz_course_reminder_enabled', data.r);
	}
	if (data.o && typeof data.o === 'object') {
		saveScheduleOverrides(data.o);
	}
	return nextSettings;
}

// ==================== 6. 快捷快递身份码跳转 ====================

export function openExpressCode(platform) {
	// #ifdef APP-PLUS
	const routes = {
		cainiao: [
			'cainiao://desktop/station_code',
			'cainiao://'
		],
		taobao: [
			'taobao://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fpages-fast.m.taobao.com%2Fwow%2Fz%2Funiapp%2F1011717%2Flast-mile-fe%2Fend-collect-platform%2Fidentity-code%3Fx-ssr%3Dtrue',
			'tbopen://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fpages-fast.m.taobao.com%2Fwow%2Fz%2Funiapp%2F1011717%2Flast-mile-fe%2Fend-collect-platform%2Fidentity-code%3Fx-ssr%3Dtrue',
			'tbopen://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fmarket.m.taobao.com%2Fapp%2Fcn-yz%2Fmulti-activity%2FauthCode.html',
			'taobao://'
		],
		pdd: [
			'pinduoduo://com.xunmeng.pinduoduo/mdkd/package?tab=ID_CODE&entry_source=11&refer_page_name=login&refer_page_sn=10169',
			'pinduoduo://com.xunmeng.pinduoduo/mdkd/package?tab=ID_CODE&entry_source=11',
			'pinduoduo://com.xunmeng.pinduoduo/mdkd/package',
			'pinduoduo://'
		]
	};
	const urls = routes[platform] || [];
	const tryNext = (idx) => {
		if (idx >= urls.length) {
			const nameMap = { cainiao: '菜鸟', taobao: '淘宝', pdd: '拼多多' };
			uni.showToast({ title: `未检测到${nameMap[platform] || '对应'}客户端`, icon: 'none' });
			return;
		}
		plus.runtime.openURL(urls[idx], () => tryNext(idx + 1));
	};
	tryNext(0);
	// #endif
	// #ifndef APP-PLUS
	uni.showToast({ title: '请在手机 App 端打开快递身份码', icon: 'none' });
	// #endif
}
