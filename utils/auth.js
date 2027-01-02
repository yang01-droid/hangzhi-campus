/**
 * utils/auth.js
 * 统一身份认证（CAS）公共流程
 * 原来 login / index / schedule / personal-profile 各写了一份，参数一改就四处不同步，现在收口到这里。
 *
 * 说明：plus.* 全靠条件编译包裹，H5 / 小程序端调用会直接抛错，不会静默挂死。
 */

import { md5Hex } from '@/utils/qzxyCrypto.js';

const CAS_HOST = 'http://sc.cqepc.cn';
const CAS_HOST_PORT = 'http://sc.cqepc.cn:10001';
const CAS_SERVICE = 'http://sc.cqepc.cn:10001/ump/common/login/authSourceAuth/auth';
const UNIVERSITY_ID = '100259';

/**
 * 学号归一化：办事大厅/学工的档案里 classCode 是「班级代码」（如 240210204），
 * 经常被误当成学号。任何写 stuId 的地方都必须过这个函数。
 * @param {string} candidate 候选学号
 * @param {string} classCode 同一份档案里的 classCode（可省略，省略时自动读 storage）
 * @returns {string} 合法学号，非法返回 ''
 */
/**
 * 启动期清洗：把本地已存的错误 stuId（等于 classCode 的脏数据）清掉。
 * 在 App 启动、登录页 onLoad、个人资料页 onShow 都可以安全调用。
 */
export function sanitizeStoredStuId() {
	try {
		const cur = String(uni.getStorageSync('stuId') || '').trim();
		if (!cur) return '';
		const cc = String(uni.getStorageSync('classCode') || '').trim();
		if (cc && cur === cc) {
			console.warn('[auth] 清除脏学号（等于 classCode）:', cur);
			uni.removeStorageSync('stuId');
			return '';
		}
		return cur;
	} catch (e) {
		return '';
	}
}

export function normalizeStuId(candidate, classCode) {
	let v = String(candidate === undefined || candidate === null ? '' : candidate).trim();
	if (!/^\d{6,12}$/.test(v)) return '';
	let cc = String(classCode === undefined || classCode === null ? '' : classCode).trim();
	if (!cc) {
		try { cc = String(uni.getStorageSync('classCode') || '').trim(); } catch (e) { cc = ''; }
	}
	// 与班级代码相同 → 这是 classCode 不是学号
	if (cc && v === cc) return '';
	// 常见误填：2024 级班级代码形如 2402xxxxx（9位且以 2402 开头），学号是 2024xxxx（8位）
	// 只拦截"档案里确实存在同名 classCode"的情形，不做宽泛猜测
	return v;
}


/** uni.request 的返回值在 Vue3 / Vue2 下形状不同，统一取 body */
export function pickResData(res) {
	if (res === null || res === undefined) return null;
	if (res.data !== undefined && res.data !== null) return res.data;
	if (res[1] && res[1].data !== undefined) return res[1].data;
	return null;
}

/** body 有可能是字符串，安全 JSON.parse */
export function parseMaybeJson(data) {
	if (typeof data !== 'string') return data;
	try {
		return JSON.parse(data);
	} catch (e) {
		return null;
	}
}

export function getAuthToken() {
	return uni.getStorageSync('authToken') || '';
}

export function isLoggedIn() {
	return !!uni.getStorageSync('authToken');
}

export function isDemoAccount() {
	return !!uni.getStorageSync('isDemoMode') || uni.getStorageSync('stuId') === '20280001';
}

/**
 * 冷启动把硬盘里的凭证重新灌回原生 Cookie 池。
 * 没有 cookie 就跳过，不覆盖已有登录态。
 */
export function restoreNativeCookies() {
	// #ifdef APP-PLUS
	const cookie = uni.getStorageSync('sessionCookie');
	const token = uni.getStorageSync('authToken');
	if (cookie) {
		plus.navigator.setCookie(CAS_HOST, cookie);
		plus.navigator.setCookie(CAS_HOST_PORT, cookie);
	}
	if (token) {
		plus.navigator.setCookie(CAS_HOST_PORT, `auth_server_token=${token}`);
	}
	// #endif
}

/** 注销：抹干净所有和身份相关的键，顺便清空网页存储 */
export function clearAuthStorage() {
	[
		'isDemoMode', 'isLogin', 'authToken', 'sessionCookie', 'umpToken', 'umpTokenExpireAt', 'pcUmpToken', 'pcUmpTokenExpireAt',
		'secondClassToken', 'secondClassCache', 'xgJudgeCache', 'billCache',
		'xgLeaveCache', 'xgHolidayCache', 'examScheduleCache', 'myCourses',
		'userName', 'className', 'majorName', 'stuId', 'pwdCipher',
		'myDormRoom', 'myDormPwd', 'myPhone', 'hz_user_session', 'hz_user_session_meta',
		'hz_admin_token', 'hz_admin_session', 'hz_usage_stats_cache'
	].forEach(k => uni.removeStorageSync(k));

	// #ifdef APP-PLUS
	try { plus.navigator.removeAllCookie(); } catch (e) {}
	// #endif
}

/**
 * 开一个看不见的 webview，用正则从跳转 URL 里抠出凭证（token / ticket / code）。
 * @param {Object} opts
 * @param {string} opts.url      要加载的地址
 * @param {RegExp} opts.pattern  带一个捕获组的正则，如 /token=([^&#]+)/
 * @param {number} [opts.timeout=15000]
 * @param {number} [opts.poll=50]
 * @param {string} [opts.ua]     指定 UA
 * @returns {Promise<string>}    捕获组的内容
 */
export function grabFromHiddenWebview(opts) {
	const { url, pattern, timeout = 15000, poll = 50, ua } = opts || {};
	return new Promise((resolve, reject) => {
		// #ifdef APP-PLUS
		let wv = null;
		let done = false;
		let radar = null;
		let timer = null;

		const finish = (ok, value) => {
			if (done) return;
			done = true;
			if (radar) clearInterval(radar);
			if (timer) clearTimeout(timer);
			try { wv && wv.close(); } catch (e) {}
			ok ? resolve(value) : reject(value);
		};

		const check = (u) => {
			if (done || !u) return;
			const m = String(u).match(pattern);
			if (m && m[1]) finish(true, m[1]);
		};

		try {
			wv = plus.webview.create('', 'gwv_' + Date.now() + '_' + Math.floor(Math.random() * 100000), {
				top: '-2000px', left: '-2000px', width: '1px', height: '1px', opacity: 0
			});
		} catch (e) {
			finish(false, new Error('创建隐藏窗口失败'));
			return;
		}

		wv.overrideUrlLoading({ mode: 'reject', match: pattern.source }, (e) => check(e.url));
		wv.addEventListener('loading', (e) => check(e.url));
		radar = setInterval(() => check(wv.getURL()), poll);
		if (ua) wv.loadURL(url, { 'User-Agent': ua }); else wv.loadURL(url);
		timer = setTimeout(() => finish(false, new Error('等待跳转超时')), timeout);
		return;
		// #endif

		// #ifndef APP-PLUS
		reject(new Error('该功能只在 App 端可用'));
		// #endif
	});
}

/**
 * 开隐藏 webview 加载页面，轮询原生 Cookie 池直到出现指定关键字（教务 / 财务系统用）。
 */
export function grabCookieFromWebview(opts) {
	const { url, hosts = [], needles = [], mustContain = '', timeout = 15000, poll = 500, ua } = opts || {};
	const finalNeedles = Array.isArray(needles) && needles.length > 0
		? needles
		: (mustContain ? [String(mustContain)] : []);
	return new Promise((resolve, reject) => {
		// #ifdef APP-PLUS
		let wv = null;
		let done = false;
		let radar = null;
		let timer = null;

		const finish = (ok, value) => {
			if (done) return;
			done = true;
			if (radar) clearInterval(radar);
			if (timer) clearTimeout(timer);
			try { wv && wv.close(); } catch (e) {}
			ok ? resolve(value) : reject(value);
		};

		try {
			wv = plus.webview.create('', 'cwv_' + Date.now() + '_' + Math.floor(Math.random() * 100000), {
				top: '-2000px', left: '-2000px', width: '1px', height: '1px', opacity: 0
			});
		} catch (e) {
			finish(false, new Error('创建隐藏窗口失败'));
			return;
		}

		radar = setInterval(() => {
			const text = hosts.map(h => plus.navigator.getCookie(h) || '').join('; ');
			if (finalNeedles.length > 0 ? finalNeedles.every(n => text.indexOf(n) !== -1) : text.trim().length > 0) {
				finish(true, text);
			}
		}, poll);

		if (ua) wv.loadURL(url, { 'User-Agent': ua }); else wv.loadURL(url);
		timer = setTimeout(() => finish(false, new Error('系统响应超时，请稍后重试')), timeout);
		return;
		// #endif

		// #ifndef APP-PLUS
		reject(new Error('该功能只在 App 端可用'));
		// #endif
	});
}

const UMP_TOKEN_TTL_MS = 6 * 60 * 60 * 1000; // 6 小时缓存复用，极大降低 cas/login 触发频率

function readCookieValue(host, name) {
	// #ifdef APP-PLUS
	try {
		const raw = plus.navigator.getCookie(host) || '';
		const m = raw.match(new RegExp(`(?:^|;\\s*)${name}=([^;\\s]+)`));
		return m && m[1] ? m[1] : '';
	} catch (e) {}
	// #endif
	return '';
}

function getCachedToken(key, expireKey, cookieName = '') {
	try {
		const tok = String(uni.getStorageSync(key) || '').trim();
		const exp = Number(uni.getStorageSync(expireKey) || 0);
		if (tok && (!exp || Date.now() < exp)) {
			return tok;
		}
	} catch (e) {}
	if (cookieName) {
		const ckTok = readCookieValue(CAS_HOST_PORT, cookieName) || readCookieValue(CAS_HOST, cookieName);
		if (ckTok) return ckTok;
	}
	return '';
}

function saveCachedToken(key, expireKey, token) {
	try {
		if (token) {
			uni.setStorageSync(key, String(token));
			uni.setStorageSync(expireKey, Date.now() + UMP_TOKEN_TTL_MS);
		} else {
			uni.removeStorageSync(key);
			uni.removeStorageSync(expireKey);
		}
	} catch (e) {}
}

/**
 * 用 authToken 换办事大厅 token（优先复用本地缓存与原生 Cookie，减少 cas/login 互踢官方 App）。
 * 仅在 forceRefresh=true 或缓存缺失/过期时才走 cas/login。
 */
export async function getUmpFinalToken(authToken, forceRefresh = false) {
	if (!forceRefresh) {
		const cached = getCachedToken('umpToken', 'umpTokenExpireAt', 'ump_token_pc-officeHall');
		if (cached) return cached;
	}

	const casUrl = `${CAS_HOST_PORT}/center-auth-server/officeHallApplicationCode/cas/login?_t=${Date.now()}&service=${encodeURIComponent(CAS_SERVICE)}`;

	// #ifdef APP-PLUS
	const savedCookie = uni.getStorageSync('sessionCookie');
	if (savedCookie) {
		plus.navigator.setCookie(CAS_HOST, savedCookie);
		plus.navigator.setCookie(CAS_HOST_PORT, savedCookie);
	}
	plus.navigator.setCookie(CAS_HOST_PORT, `auth_server_token=${authToken}`);
	// #endif

	const fresh = await grabFromHiddenWebview({ url: casUrl, pattern: /token=([^&#]+)/, timeout: 15000 });
	if (fresh) saveCachedToken('umpToken', 'umpTokenExpireAt', fresh);
	return fresh;
}

/** 生成 PC 融合门户（pc-officeHall）接口签名参数 */
function buildPcSignedUrl(apiPath, extraParams = {}) {
	const params = {
		universityId: UNIVERSITY_ID,
		appKey: 'pc-officeHall',
		timestamp: Date.now(),
		nonce: String(Math.floor(Math.random() * 9e13) + 1e13),
		clientCategory: 'PC',
		...extraParams
	};
	const qs = Object.keys(params)
		.map(k => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`)
		.join('&');
	const sign = md5Hex(`${apiPath}?${qs}`).toUpperCase();
	return `${CAS_HOST_PORT}${apiPath}?${qs}&sign=${sign}`;
}

/** 用 authToken 换 PC 融合门户（pc-officeHall）的专属 token（优先缓存复用，减少 cas/login 触发） */
export async function getPcUmpToken(authToken, forceRefresh = false) {
	if (!forceRefresh) {
		const cached = getCachedToken('pcUmpToken', 'pcUmpTokenExpireAt', 'ump_token_pc-officeHall');
		if (cached) return cached;
	}

	const casUrl = `${CAS_HOST_PORT}/center-auth-server/officeHallApplicationCode/cas/login?_t=${Date.now()}&service=${encodeURIComponent(CAS_SERVICE)}`;

	// #ifdef APP-PLUS
	const savedCookie = uni.getStorageSync('sessionCookie');
	if (savedCookie) {
		plus.navigator.setCookie(CAS_HOST, savedCookie);
		plus.navigator.setCookie(CAS_HOST_PORT, savedCookie);
	}
	plus.navigator.setCookie(CAS_HOST_PORT, `auth_server_token=${authToken}`);
	const originalUA = plus.navigator.getUserAgent();
	const pcUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
	plus.navigator.setUserAgent(pcUA, false);
	// #endif

	let ticket = '';
	try {
		ticket = await grabFromHiddenWebview({ url: casUrl, pattern: /ticket=([^&#]+)/, timeout: 15000 });
	} finally {
		// #ifdef APP-PLUS
		try { plus.navigator.setUserAgent(originalUA, false); } catch (e) {}
		// #endif
	}

	const checkUrl = buildPcSignedUrl(`/ump/officeHallPageHome/uap/check/${ticket}`, { equipmentName: 'Windows' });
	const res = await uni.request({
		url: checkUrl,
		method: 'GET',
		timeout: 15000,
		header: {
			'Referer': `${CAS_HOST_PORT}/new_office_hall/`,
			'Cookie': `auth_server_token=${authToken}; ${uni.getStorageSync('sessionCookie') || ''}`
		}
	});
	const data = parseMaybeJson(pickResData(res));
	const pcToken = data && data.content && data.content.token;
	if (!pcToken) {
		console.warn('[getPcUmpToken] uap/check 返回:', JSON.stringify(data));
		throw new Error('PC大厅换取令牌失败');
	}
	saveCachedToken('pcUmpToken', 'pcUmpTokenExpireAt', pcToken);
	return pcToken;
}

/**
 * 调用 PC 融合门户官方用户信息接口 /ump/user/front/info/pc（复用 pcToken，不触发移动端 CAS，不顶掉官方 App）
 */
export async function fetchPcUserInfo(pcTokenArg = '') {
	if (isDemoAccount()) return null;
	const authToken = getAuthToken();
	if (!authToken) return null;
	let pcToken = String(pcTokenArg || uni.getStorageSync('pcUmpToken') || uni.getStorageSync('umpToken') || '').trim();
	if (!pcToken) {
		pcToken = await getPcUmpToken(authToken, false);
	}
	if (!pcToken) return null;

	const savedCookie = uni.getStorageSync('sessionCookie') || '';
	// 注意：/ump/user/front/info/pc 是 POST 接口，clientCategory 必须放在 body 里；
	// 返回 content.userInfo 是明文（content.secretUserInfo 才是 RSA 密文，无需解析）
	const doReq = async (tok) => {
		const url = `${CAS_HOST_PORT}/ump/user/front/info/pc`;
		let res = null;
		try {
			res = await uni.request({
				url,
				method: 'POST',
				data: { clientCategory: 'PC', universityId: UNIVERSITY_ID, appKey: 'pc-officeHall' },
				timeout: 12000,
				header: {
					'token': tok,
					'micToken': tok,
					'Referer': `${CAS_HOST_PORT}/new_office_hall/`,
					'Content-Type': 'application/json',
					'Cookie': `auth_server_token=${authToken}; ump_token_pc-officeHall=${tok}; _yh_office_token=${tok}; ${savedCookie}`
				}
			});
		} catch (e) {
			console.warn('[fetchPcUserInfo] 请求异常:', e);
			return { body: {}, ui: null };
		}
		const body = parseMaybeJson(pickResData(res)) || {};
		const ui = (body.content && (body.content.userInfo || body.content))
			|| (body.data && (body.data.userInfo || body.data))
			|| body.userInfo
			|| null;
		return { body, ui };
	};

	let { body, ui } = await doReq(pcToken);
	if (!ui || (!ui.userName && !ui.name && !ui.realName && !ui.staffcode)) {
		// 令牌过期时自动用 PC 通道补换一次
		pcToken = await getPcUmpToken(authToken, true);
		({ body, ui } = await doReq(pcToken));
	}
	if (ui && typeof ui === 'object') {
		const name = ui.userName || ui.name || ui.realName || '';
		const cls = ui.className || ui.classes || ui.majorName || ui.departmentName || '';
		if (name) uni.setStorageSync('userName', String(name).trim());
		if (cls) uni.setStorageSync('className', String(cls).trim());
		if (ui.majorName) uni.setStorageSync('majorName', String(ui.majorName).trim());
		if (ui.sex || ui.gender) uni.setStorageSync('gender', ui.sex || ui.gender);
		if (ui.phone || ui.mobile) uni.setStorageSync('myPhone', ui.phone || ui.mobile);
		// classCode 是班级代码（如 240210204），必须单独存下来用于排除，不能当学号
		if (ui.classCode) uni.setStorageSync('classCode', String(ui.classCode).trim());
		const officialStuId = normalizeStuId(
			ui.staffcode || ui.staffCode || ui.staffcodeNo || ui.studentNo || '',
			ui.classCode || ''
		);
		if (officialStuId) {
			uni.setStorageSync('stuId', officialStuId);
		} else {
			console.warn('[fetchPcUserInfo] staffcode 不可用或被判定为 classCode:', ui.staffcode, ui.classCode);
		}
		return ui;
	}
	return null;
}

/**
 * CAS 串行队列：避免首屏多个隐藏 WebView 并发抢 CAS 票据与 Cookie
 */
let _casQueue = Promise.resolve();
export function runCasSerial(taskFn) {
	const next = _casQueue.then(() => taskFn(), () => taskFn());
	_casQueue = next.catch(() => {});
	return next;
}

/**
 * 拿某个业务系统（教务 K5lL416 / 宿管 E80H74 / 第二课堂 kkDY458 / 学工 FTjv24）的免密跳转地址。
 * 大厅 token 失效时，用存下来的 pwdCipher 自动重登一次。
 */
export async function getOfficialRedirectUrl(appCode, preferPc = true) {
	if (isDemoAccount()) throw new Error('演示账号暂不支持跳转真实校园系统');
	return runCasSerial(async () => {
	let authToken = getAuthToken();
	if (!authToken) throw new Error('未登录');

	const MOBILE_APP_CODES = ['kkDY458', 'E80H74'];
	const useMobileChannelFirst = MOBILE_APP_CODES.includes(appCode) && !preferPc;

	const fetchUrl = async (token, forceRefresh = false) => {
		const savedCookie = uni.getStorageSync('sessionCookie') || '';
		// 统一使用 PC 融合门户令牌（不走移动端 CAS，避免顶掉官方 App）
		const pcToken = await getPcUmpToken(token, forceRefresh);

		// 1) 第二课堂(kkDY458) / 宿管(E80H74)：复用 pcToken 调移动端签票参数（不触发移动端 CAS）
		if (useMobileChannelFirst || MOBILE_APP_CODES.includes(appCode)) {
			const androidUrl = `${CAS_HOST_PORT}/ump/officeHall/getApplicationUrl?applicationCode=${appCode}&clientCategory=ANDROID&appVersion=V6.3.001&appKey=mobileplatform&_t=${Date.now()}`;
			const res1 = await uni.request({
				url: androidUrl,
				method: 'GET',
				timeout: 15000,
				header: {
					'token': pcToken,
					'micToken': pcToken,
					'Cookie': `auth_server_token=${token}; ump_token_pc-officeHall=${pcToken}; ${savedCookie}`
				}
			});
			const data1 = parseMaybeJson(pickResData(res1));
			if (data1 && data1.content && data1.content.redirectUrl) {
				return data1.content.redirectUrl;
			}
		}

		// 2) PC 融合门户签票（教务 K5lL416 / 学工 FTjv24 / 成绩 uBya367 等）
		const pcUrl = buildPcSignedUrl('/ump/officeHall/getApplicationUrl', {
			applicationCode: appCode,
			userType: 'STUDENT'
		});
		const res2 = await uni.request({
			url: pcUrl,
			method: 'GET',
			timeout: 15000,
			header: {
				'token': pcToken,
				'Referer': `${CAS_HOST_PORT}/new_office_hall/`,
				'Cookie': `auth_server_token=${token}; ump_token_pc-officeHall=${pcToken}; _yh_office_token=${pcToken}; ${savedCookie}`
			}
		});
		const data2 = parseMaybeJson(pickResData(res2));
		if (data2 && data2.content && data2.content.redirectUrl) {
			return data2.content.redirectUrl;
		}
		if (!forceRefresh) {
			saveCachedToken('pcUmpToken', 'pcUmpTokenExpireAt', '');
			return await fetchUrl(token, true);
		}
		console.warn('[getOfficialRedirectUrl] PC 签票失败:', appCode, data2 && (data2.message || data2.code));
		throw new Error('办事大厅拒签，可能是登录态过期');
	};

	try {
		return await fetchUrl(authToken, false);
	} catch (err) {
		const pwdCipher = uni.getStorageSync('pwdCipher');
		const stuId = uni.getStorageSync('stuId');
		if (!pwdCipher || !stuId) throw err;

		const loginRes = await uni.request({
			url: `${CAS_HOST_PORT}/center-auth-server/sso/doLogin`,
			method: 'POST',
			timeout: 15000,
			header: {
				'Content-Type': 'application/json',
				'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
				'Origin': CAS_HOST_PORT,
				'Referer': `${CAS_HOST_PORT}/new_office_hall/`
			},
			data: { name: stuId, pwd: pwdCipher, universityId: UNIVERSITY_ID, verifyCode: '' }
		});

		const loginData = parseMaybeJson(pickResData(loginRes));
		if (loginData && String(loginData.code) === '200' && loginData.data) {
			uni.setStorageSync('authToken', loginData.data);
			saveCachedToken('umpToken', 'umpTokenExpireAt', '');
			saveCachedToken('pcUmpToken', 'pcUmpTokenExpireAt', '');
			return await fetchUrl(loginData.data, true);
		}
		throw new Error('登录态失效，请重新登录');
	}
	});
}

/** 统一跳登录页（同时清掉脏态，避免登录页 onLoad 又把你弹回首页） */
export function redirectToLogin(message) {
	clearAuthStorage();
	if (message) uni.showToast({ title: message, icon: 'none', duration: 2000 });
	setTimeout(() => {
		uni.reLaunch({ url: '/pages/login/login' });
	}, message ? 600 : 0);
}
