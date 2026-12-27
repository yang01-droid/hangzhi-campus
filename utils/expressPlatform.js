/**
 * utils/expressPlatform.js
 * 方案二：应用内直接出示多平台身份码 & 同步菜鸟待取包裹
 * 协议链路参考开源项目 njpemo/MaShangQu-APP（MIT）与 Alansmaolt/SchedR
 * - 淘宝 / 菜鸟：H5 WebView 登录取 Cookie + MTOP H5 签名直调身份码与多驿站包裹
 * - 顺丰：纯本地公式生成伪动态身份码（零网络、导入一次永久可用）
 * - 拼多多：应用内 WebView 直开多多驿站身份码页（无需跳出 App）
 */

import { md5Hex } from '@/utils/qzxyCrypto.js';
import { PDD_MOD_8OXB, PDD_MOD_FBEZ } from '@/utils/pddAntiModules.js';

const KEY_TB_CRED = 'hz_express_tb_cred_v1';
const KEY_SF_STATIC = 'hz_express_sf_static_v1';
const KEY_SF_CRED = 'hz_express_sf_cred_v1';
const KEY_PDD_CRED = 'hz_express_pdd_cred_v1';
const KEY_JD_CRED = 'hz_express_jd_cred_v1';

const MTOP_GATEWAY = 'https://h5api.m.taobao.com/h5/';
const MTOP_APP_KEY = '12574478';
const MTOP_REFERER = 'https://pages-fast.m.taobao.com/';
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

// ==================== 1. Cookie 工具 ====================

function parseCookieString(str) {
	const map = {};
	String(str || '').split(';').forEach((pair) => {
		const idx = pair.indexOf('=');
		if (idx <= 0) return;
		const k = pair.slice(0, idx).trim();
		const v = pair.slice(idx + 1).trim();
		if (k) map[k] = v;
	});
	return map;
}

function serializeCookies(map) {
	return Object.keys(map)
		.filter((k) => map[k] !== undefined && map[k] !== null && map[k] !== '')
		.map((k) => `${k}=${map[k]}`)
		.join('; ');
}

function extractSetCookieVal(headers, name) {
	if (!headers) return '';
	const raw = headers['Set-Cookie'] || headers['set-cookie'] || '';
	const list = Array.isArray(raw) ? raw : String(raw).split(/,(?=[^;,=\s]+=)/);
	for (const line of list) {
		const pair = String(line || '').split(';')[0].trim();
		if (pair.startsWith(name + '=')) {
			return pair.slice(name.length + 1);
		}
	}
	return '';
}

// ==================== 2. 淘宝 / 菜鸟凭据与登录 ====================

export function getTaobaoCred() {
	try {
		return uni.getStorageSync(KEY_TB_CRED) || null;
	} catch (e) {
		return null;
	}
}

export function saveTaobaoCred(cred) {
	try {
		if (cred) uni.setStorageSync(KEY_TB_CRED, cred);
		else uni.removeStorageSync(KEY_TB_CRED);
	} catch (e) {}
}

export function clearTaobaoCred() {
	saveTaobaoCred(null);
}

/**
 * 打开应用内可见 WebView 进行淘宝 H5 登录，拿到 cookie2 + unb 自动收尾
 */
export function openTaobaoWebLogin() {
	return new Promise((resolve, reject) => {
		// #ifndef APP-PLUS
		reject(new Error('淘宝网页登录仅支持手机 App 端'));
		return;
		// #endif

		// #ifdef APP-PLUS
		let done = false;
		let pollTimer = null;
		let wv = null;

		const cleanup = () => {
			if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
			try { wv && wv.close(); } catch (e) {}
			wv = null;
		};

		const readMergedTaobaoCookies = () => {
			const merged = {};
			const urls = [
				'https://h5api.m.taobao.com/',
				'https://m.taobao.com/',
				'https://login.m.taobao.com/',
				'https://pages-fast.m.taobao.com/'
			];
			urls.forEach((u) => {
				try {
					const raw = plus.navigator.getCookie(u) || '';
					Object.assign(merged, parseCookieString(raw));
				} catch (e) {}
			});
			return merged;
		};

		try {
			const topBarHeight = (uni.getSystemInfoSync().statusBarHeight || 28) + 44;
			wv = plus.webview.create(
				'https://login.m.taobao.com/login.htm',
				'hz_tb_login_wv',
				{
					top: `${topBarHeight}px`,
					bottom: '0px',
					background: '#FFFFFF',
					titleNView: {
						titleText: '淘宝登录（完成后自动返回）',
						titleColor: '#0F172A',
						backgroundColor: '#FFFFFF',
						autoBackButton: true
					}
				}
			);
			try {
				wv.overrideUrlLoading({ mode: 'reject', match: '^(?!https?://).*' }, () => {});
			} catch (e) {}

			wv.addEventListener('close', () => {
				if (!done) {
					done = true;
					if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
					reject(new Error('已取消淘宝登录'));
				}
			});

			wv.show('slide-in-bottom', 220);

			pollTimer = setInterval(() => {
				if (done) return;
				const cookies = readMergedTaobaoCookies();
				if (cookies.cookie2 && cookies.unb) {
					done = true;
					const cred = {
						cookie: serializeCookies(cookies),
						unb: cookies.unb,
						tracknick: decodeURIComponent(cookies.tracknick || ''),
						mh5Tk: cookies._m_h5_tk || '',
						savedAt: Date.now()
					};
					saveTaobaoCred(cred);
					cleanup();
					resolve(cred);
				}
			}, 800);
		} catch (e) {
			cleanup();
			reject(new Error('无法打开淘宝登录页：' + (e.message || e)));
		}
		// #endif
	});
}

// ==================== 3. 淘宝 MTOP H5 直调 ====================

async function mtopRequest(api, version, dataObj, opts = {}) {
	let cred = getTaobaoCred();
	if (!cred || !cred.cookie) {
		const err = new Error('请先登录淘宝账号');
		err.needLogin = true;
		throw err;
	}

	const method = String(opts.method || 'GET').toUpperCase();
	const referer = opts.referer || MTOP_REFERER;
	const dataStr = typeof dataObj === 'string' ? dataObj : JSON.stringify(dataObj || {});
	let retried = false;

	while (true) {
		const cookieMap = parseCookieString(cred.cookie);
		const tkRaw = cred.mh5Tk || cookieMap._m_h5_tk || '';
		const token = tkRaw.split('_')[0] || '';
		const t = String(Date.now());
		const sign = md5Hex(`${token}&${t}&${MTOP_APP_KEY}&${dataStr}`);

		let url =
			`${MTOP_GATEWAY}${api.toLowerCase()}/${version.toLowerCase()}/` +
			`?jsv=2.6.1&appKey=${MTOP_APP_KEY}` +
			`&t=${t}&sign=${sign}` +
			`&api=${encodeURIComponent(api)}&v=${encodeURIComponent(version)}` +
			`&needLogin=true&type=originaljson&dataType=json`;
		if (opts.ecode) url += '&ecode=1';
		if (method === 'GET') {
			url += `&data=${encodeURIComponent(dataStr)}`;
		}

		const headers = {
			Cookie: serializeCookies(cookieMap),
			Referer: referer,
			'User-Agent': MOBILE_UA
		};
		if (method === 'POST') {
			headers['Content-Type'] = 'application/x-www-form-urlencoded';
		}

		const res = await new Promise((resolve, reject) => {
			uni.request({
				url,
				method,
				header: headers,
				data: method === 'POST' ? `data=${encodeURIComponent(dataStr)}` : undefined,
				timeout: 12000,
				success: resolve,
				fail: reject
			});
		});

		const newTk = extractSetCookieVal(res.header, '_m_h5_tk');
		const newTkEnc = extractSetCookieVal(res.header, '_m_h5_tk_enc');
		if (newTk) {
			cookieMap._m_h5_tk = newTk;
			if (newTkEnc) cookieMap._m_h5_tk_enc = newTkEnc;
			cred = { ...cred, mh5Tk: newTk, cookie: serializeCookies(cookieMap) };
			saveTaobaoCred(cred);
		}

		let body = res.data;
		if (typeof body === 'string') {
			try { body = JSON.parse(body); } catch (e) { body = null; }
		}
		const retStr = (body && Array.isArray(body.ret) && body.ret[0]) ? String(body.ret[0]) : '';

		if (retStr.startsWith('SUCCESS')) {
			return body;
		}
		if ((retStr.includes('TOKEN_EMPTY') || retStr.includes('TOKEN_EXPIRED') || retStr.includes('TOKEN_EXOIRED')) && !retried) {
			retried = true;
			continue;
		}
		if (retStr.includes('SESSION_EXPIRED') || retStr.includes('TOKEN_')) {
			const err = new Error('淘宝登录态已过期，请重新登录');
			err.needLogin = true;
			throw err;
		}
		if (retStr.includes('waybill-5026') || retStr.includes('手淘用户不存在')) {
			throw new Error('该淘宝账号尚未在菜鸟驿站激活档案，请先在淘宝 App 打开一次菜鸟驿站');
		}
		throw new Error(`菜鸟接口返回异常：${retStr || '网络错误'}`);
	}
}

/**
 * 直调获取淘宝菜鸟实时身份码（XNST...）
 */
export async function fetchTaobaoIdentityCode() {
	const json = await mtopRequest('mtop.cainiao.pickup.identity.getIdentityMessage', '1.0', '{}');
	const inner = json && json.data && json.data.data ? json.data.data : {};
	const code = String(inner.identityCode || '').trim();
	if (!code) {
		throw new Error('未获取到身份码，请稍后重试');
	}
	return {
		platform: 'taobao',
		code,
		accountName: inner.accountName || '',
		phone: inner.phone || '',
		expireAt: Date.now() + 180 * 1000
	};
}

function normalizeUrl(u) {
	const s = String(u || '').trim();
	if (!s) return '';
	if (s.startsWith('//')) return 'https:' + s;
	return s;
}

function extractPickupCodeFromText(text) {
	const s = String(text || '');
	if (!s) return '';
	const m = s.match(/(?:取件码|提货码|取货码|凭码|开箱码)[\s:：为是「【\[]*([A-Za-z0-9]{1,6}(?:[-－—][A-Za-z0-9]{1,6}){0,3})/);
	if (m && m[1] && /\d/.test(m[1]) && !/^1[3-9]\d{9}$/.test(m[1])) {
		return m[1].replace(/[－—]/g, '-');
	}
	return '';
}

function extractStationFromTbText(text) {
	const s = String(text || '');
	if (!s) return '';
	const m1 = s.match(/(?:到达|放至|放入|存放在|投递至|送达|暂存)([^，。,；;\n!！"'\\]{2,22}?(?:驿站|快递柜|丰巢|代收点|快递超市|服务站|柜))/);
	if (m1 && m1[1]) return m1[1].replace(/^(您的|你的|包裹|快件)+/, '').trim();
	const m2 = s.match(/【([^】]{2,22}(?:驿站|快递柜|丰巢|代收点|柜))】/);
	if (m2 && m2[1]) return m2[1].trim();
	if (/丰巢/.test(s)) return '丰巢快递柜';
	if (/快递柜|自提柜|蜂巢/.test(s)) return '快递柜';
	if (/菜鸟驿站/.test(s)) return '菜鸟驿站';
	return '';
}

/**
 * 递归扫描淘宝物流详情 JSON（mtop.taobao.logistics.detailorlist.query），提取运单号/承运商/取件码/驿站/状态
 */
function parseTaobaoLogisticsDetail(json) {
	const info = { trackingNo: '', carrier: '', code: '', station: '', status: '', latestDesc: '', timeStr: '' };
	const texts = [];
	const walk = (node, depth = 0) => {
		if (!node || depth > 12) return;
		if (typeof node === 'string') {
			if (node.length >= 2 && node.length <= 240) texts.push(node);
			return;
		}
		if (Array.isArray(node)) {
			node.forEach((it) => walk(it, depth + 1));
			return;
		}
		if (typeof node === 'object') {
			Object.keys(node).forEach((k) => {
				const v = node[k];
				if (typeof v === 'string' && v.trim()) {
					const val = v.trim();
					if (!info.trackingNo && /^(mailNo|waybillNo|logisticsNo|expressNo)$/i.test(k) && /^[A-Za-z0-9]{8,24}$/.test(val)) {
						info.trackingNo = val;
					}
					if (!info.carrier && /^(cpName|partnerName|companyName|logisticsName|expressCompanyName)$/i.test(k) && val.length <= 24) {
						info.carrier = val;
					}
					if (!info.code && /^(pickupCode|gotCode|takeCode|pickCode|extractCode)$/i.test(k) && val !== '***' && val.length <= 20) {
						info.code = val;
					}
					if (!info.station && /^(stationName|cabinetName|siteName|pointName|deliveryPointName)$/i.test(k) && val.length <= 36) {
						info.station = val;
					}
					if (!info.latestDesc && /^(standerdDesc|desc|traceDesc|statusDesc|logisticsDesc|latestTraceDesc)$/i.test(k) && val.length >= 4) {
						info.latestDesc = val;
					}
					if (!info.timeStr && /^(time|operateTime|collectionTime|signTime)$/i.test(k) && /20\d{2}/.test(val)) {
						info.timeStr = val;
					}
				}
				walk(v, depth + 1);
			});
		}
	};
	walk(json && json.data ? json.data : json);

	const joined = texts.join(' | ');
	if (!info.code) info.code = extractPickupCodeFromText(joined);
	if (!info.station) info.station = extractStationFromTbText(joined);
	if (info.code || /待取件|等待取件|请凭取件码|已放入.*柜|已到达.*驿站|暂存/.test(joined)) {
		info.status = 'wait';
	} else if (/已签收|签收成功|已取出|本人签收|代签收/.test(joined)) {
		info.status = 'picked';
	} else {
		info.status = 'transit';
	}
	return info;
}

/**
 * 安全离屏 WebView（正向 left: '2000px'，绝不遮挡前台也不拦截触摸，与 PDD anti-content 同款机制）
 * 拉取淘宝 H5「待收货」订单：精准区分 待取件 / 运输中 / 已签收，并提取真实商品图与取件码
 */
function fetchTaobaoOrdersOffscreen() {
	return new Promise((resolve, reject) => {
		// #ifndef APP-PLUS
		resolve([]);
		return;
		// #endif
		// #ifdef APP-PLUS
		const cred = getTaobaoCred();
		if (!cred || !cred.cookie) {
			resolve([]);
			return;
		}
		let finished = false;
		let wv = null;
		let pollTimer = null;
		let injected = false;
		let waited = 0;

		const cleanup = () => {
			if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
			try { wv && wv.close(); } catch (e) {}
			wv = null;
		};
		const finishOk = (items) => {
			if (finished) return;
			finished = true;
			cleanup();
			resolve(items || []);
		};
		const finishErr = (err) => {
			if (finished) return;
			finished = true;
			cleanup();
			reject(err);
		};

		try {
			// 与 utils/auth.js 完全一致的静默后台 WebView：绝不调用 wv.show()，绝不抢占导航栈或遮挡触摸！
			wv = plus.webview.create(
				'',
				'hz_tb_olist_wv_' + Date.now(),
				{
					top: '-2000px',
					left: '-2000px',
					width: '1px',
					height: '1px',
					opacity: 0,
					blockNetworkImage: true
				}
			);
			try { wv.overrideUrlLoading({ mode: 'reject', match: '^(?!https?://).*' }, () => {}); } catch (e) {}
			wv.loadURL('https://main.m.taobao.com/olist/index.html?tabCode=waitConfirm');

			const runnerScript = `(function(){
				if (window.__hzTbV4) return;
				window.__hzTbV4 = true;
				if (location.href.indexOf('login.m.taobao.com') >= 0 || location.href.indexOf('login.taobao.com') >= 0) {
					document.title = 'HZTB_NEEDLOGIN';
					return;
				}
				function normUrl(u){
					u = String(u || '').trim().replace(/^["']|["']$/g, '');
					if (!u || u.indexOf('data:') === 0) return '';
					if (u.indexOf('//') === 0) return 'https:' + u;
					return u;
				}
				function richText(val, depth){
					if (val == null || (depth || 0) > 6) return '';
					if (typeof val === 'string') {
						var s = val.trim();
						if (!s || s.indexOf('http://') === 0 || s.indexOf('https://') === 0 || s.indexOf('//') === 0) return '';
						return s;
					}
					if (typeof val === 'number') return String(val);
					if (Array.isArray(val)) {
						var parts = [];
						for (var i = 0; i < val.length; i++) {
							var p = richText(val[i], (depth || 0) + 1);
							if (p) parts.push(p);
						}
						return parts.join('');
					}
					if (typeof val === 'object') {
						var direct = val.text || val.content || val.value || val.title || val.desc || val.name || val.cpName || val.statusDesc || val.subTitle;
						if (direct !== undefined && direct !== null) {
							var dStr = richText(direct, (depth || 0) + 1);
							if (dStr) return dStr;
						}
						var ks = Object.keys(val);
						var arr = [];
						for (var j = 0; j < ks.length; j++) {
							var k = ks[j];
							if (/^(url|pic|img|icon|color|style|size|font|id|type|tag|action|event|spm|scm|ut|track)/i.test(k)) continue;
							var sub = richText(val[k], (depth || 0) + 1);
							if (sub) arr.push(sub);
						}
						return arr.join(' ');
					}
					return '';
				}
				function getCode(text){
					var s = String(text || '');
					var m = s.match(/(?:取件码|取件密码|提货码|提货密码|取货码|提取码|开箱码|凭码|取件编号)[\\s:：为是「【\\[（(]*([A-Za-z0-9]{1,6}(?:[-－—][A-Za-z0-9]{1,6}){0,3})/);
					if (m && m[1] && /\\d/.test(m[1]) && !/^1[3-9]\\d{9}$/.test(m[1])) return m[1].replace(/[－—]/g, '-');
					var m2 = s.match(/凭[\\s「【\\[]*(\\d{4,8}|[A-Za-z0-9]{1,4}[-－—][A-Za-z0-9]{1,5}(?:[-－—][A-Za-z0-9]{1,5})?)[\\s」】\\]]*(?:取|到|至|在|开|领)/);
					if (m2 && m2[1] && !/^1[3-9]\\d{9}$/.test(m2[1])) return m2[1].replace(/[－—]/g, '-');
					var m3 = s.match(/(?:快递柜|丰巢|驿站|自提柜|代收点)[^，。,；;\\n]{0,16}?(?:密码|码)[\\s:：为是「【\\[]*([A-Za-z0-9]{4,10})/);
					if (m3 && m3[1] && /\\d/.test(m3[1]) && !/^1[3-9]\\d{9}$/.test(m3[1])) return m3[1];
					return '';
				}
				function getStation(text){
					var s = String(text || '');
					var m1 = s.match(/(?:到达|放至|放入|存放在|投递至|送达|暂存)([^，。,；;\\n!！"'\\\\]{2,22}?(?:驿站|快递柜|丰巢|代收点|快递超市|服务站|柜))/);
					if (m1 && m1[1]) return m1[1].replace(/^(您的|你的|包裹|快件)+/, '').trim();
					var m2 = s.match(/【([^】]{2,22}(?:驿站|快递柜|丰巢|代收点|柜))】/);
					if (m2 && m2[1]) return m2[1].trim();
					if (/丰巢/.test(s)) return '丰巢快递柜';
					if (/快递柜|自提柜|蜂巢/.test(s)) return '快递柜';
					if (/菜鸟驿站/.test(s)) return '菜鸟驿站';
					return '';
				}
				function classifyStatus(latestText, allText, code){
					var top = String(latestText || '');
					var all = String(allText || '');
					if (/已签收|签收成功|本人签收|他人代收|已取出|交易成功|已确认收货/.test(top)) return 'picked';
					if (/待取件|等待取件|请凭.*取件|取件码/.test(top)) return 'wait';
					if (/运输中|派送中|揽收|已揽件|预计.*送达/.test(top) && !code) return 'transit';
					if (/已签收|签收成功|本人签收|他人代收|已取出|交易成功/.test(all)) return 'picked';
					if (code || /待取件|等待取件|请凭.*取件|取件码|已放入.*柜|已到达.*驿站|暂存/.test(all)) return 'wait';
					return 'transit';
				}
				function callMtop(api, v, data, usePost, ecodeVal, ttidVal){
					return new Promise(function(res, rej){
						var done = false;
						var tm = setTimeout(function(){ if (!done) { done = true; rej('timeout'); } }, 4500);
						try {
							if (!window.lib || !window.lib.mtop || !window.lib.mtop.request) { clearTimeout(tm); return rej('no_mtop'); }
							var reqObj = {
								api: api,
								v: v,
								data: data,
								ecode: ecodeVal !== undefined ? ecodeVal : 1,
								needLogin: true,
								H5Request: true,
								AntiCreep: false,
								AntiFlood: false,
								LoginRequest: false,
								type: usePost ? 'POST' : 'GET',
								dataType: usePost ? 'json' : 'jsonp',
								timeout: 4000
							};
							if (ttidVal) reqObj.ttid = ttidVal;
							window.lib.mtop.request(reqObj,
								function(r){ if (!done) { done = true; clearTimeout(tm); res(r); } },
								function(e){ if (!done) { done = true; clearTimeout(tm); rej(e); } });
						} catch(ex) { if (!done) { done = true; clearTimeout(tm); rej(ex); } }
					});
				}
				function parseDetail(json){
					var info = { tn: '', cp: '', code: '', st: '', status: '', desc: '', headStatus: '', pic: '' };
					var root = (json && json.data) ? json.data : {};
					var cmap = (root.data && typeof root.data === 'object' && !Array.isArray(root.data)) ? root.data : null;
					var allTexts = [];
					var topStepText = '';
					var firstStepText = '';

					if (cmap) {
						Object.keys(cmap).forEach(function(ck){
							var c = cmap[ck];
							if (!c || typeof c !== 'object') return;
							var f = c.fields || {};
							var lk = ck.toLowerCase();
							// 1. 快递公司与运单号（babel_logisticsinfo_company / popupBodyCompony）
							if (lk.indexOf('company') >= 0 || lk.indexOf('compony') >= 0) {
								var cpCand = richText(f.name || f.cpName || f.title || '');
								if (!info.cp && cpCand && cpCand.length <= 24) info.cp = cpCand;
								var tnCand = richText(f.mailNo || f.waybillNo || '');
								if (!info.tn && tnCand && /^[A-Za-z0-9]{8,24}$/.test(tnCand)) info.tn = tnCand;
							}
							// 2. 包裹主状态卡（logsticsinfo_package_detail / logisticslist_package / generalLogisticsDetail）
							if (lk.indexOf('package') >= 0 || lk === 'generallogisticsdetail' || lk === 'logisticsdetail') {
								var pt = [richText(f.title), richText(f.subTitle), richText(f.desc), richText(f.statusDesc), richText(f.statusText)].filter(Boolean).join(' ').trim();
								if (pt) {
									info.headStatus = (info.headStatus ? info.headStatus + ' ' : '') + pt;
									if (!info.desc) info.desc = richText(f.subTitle || f.desc || f.title || '');
								}
								if (!info.pic && typeof f.pic === 'string') info.pic = normUrl(f.pic);
							}
							// 3. 地址/驿站卡（babel_logsticsinfo_adress）
							if (lk.indexOf('adress') >= 0 || lk.indexOf('address') >= 0 || lk.indexOf('station') >= 0) {
								var at = [richText(f.title), richText(f.subtitle), richText(f.subTitle), richText(f.desc)].filter(Boolean).join(' ');
								var stHit = getStation(at);
								if (stHit && !info.st) info.st = stHit;
							}
							// 4. 物流最新步骤节点（babel_logisticsinfo_step / logisticsDetailLine_*）
							if (lk.indexOf('detailline') >= 0 || lk.indexOf('step') >= 0 || lk.indexOf('trace') >= 0 || lk.indexOf('node') >= 0) {
								var stepStr = [richText(f.title), richText(f.subTitle), richText(f.desc), richText(f.text), richText(f.content), richText(f.standerdDesc), richText(f.statusDesc)].filter(Boolean).join(' ').trim();
								if (stepStr) {
									if ((String(f.nodeType) === '1' || f.isFirst === true || f.isFirst === 'true') && !topStepText) topStepText = stepStr;
									if (!firstStepText) firstStepText = stepStr;
								}
							}
							if (!info.tn) {
								var tnRaw = richText(f.mailNo || f.waybillNo || '');
								if (tnRaw && /^[A-Za-z0-9]{8,24}$/.test(tnRaw)) info.tn = tnRaw;
							}
							var directCode = richText(f.pickupCode || f.pickUpCode || f.gotCode || f.takeCode || f.takeOutCode || f.pickCode || f.fetchCode || f.openCode || f.cabinetCode || '');
							if (!info.code && directCode && directCode !== '***' && directCode.length <= 20) {
								info.code = directCode;
							}
						});
					}

					function walk(n, d){
						if (!n || d > 10) return;
						if (typeof n === 'string') { if (n.length >= 2 && n.length <= 240 && n.indexOf('http') !== 0) allTexts.push(n); return; }
						if (Array.isArray(n)) { for (var i = 0; i < n.length; i++) walk(n[i], d + 1); return; }
						if (typeof n === 'object') {
							var ks = Object.keys(n);
							for (var j = 0; j < ks.length; j++) {
								var k = ks[j], v = n[k];
								if (typeof v === 'string' && v.trim()) {
									var val = v.trim();
									if (!info.tn && /^(mailNo|waybillNo|logisticsNo)$/i.test(k) && /^[A-Za-z0-9]{8,24}$/.test(val)) info.tn = val;
									if (!info.cp && /^(cpName|partnerName|companyName|logisticsName)$/i.test(k) && val.length <= 24) info.cp = val;
									if (!info.code && /^(pickupCode|pickUpCode|gotCode|takeCode|takeOutCode|pickCode|fetchCode|openCode|cabinetCode)$/i.test(k) && val !== '***' && val.length <= 20) info.code = val;
									if (!info.st && /^(stationName|cabinetName|siteName)$/i.test(k) && val.length <= 36) info.st = val;
								}
								walk(v, d + 1);
							}
						}
					}
					walk(root, 0);

					var latestStep = topStepText || firstStepText;
					var topStr = [latestStep, info.headStatus].filter(Boolean).join(' ');
					var allStr = allTexts.join(' ');
					if (!info.code) info.code = getCode(topStr) || getCode(allStr);
					if (!info.st) info.st = getStation(topStr) || getStation(allStr);
					if (!info.desc) info.desc = latestStep || info.headStatus || '';
					info.status = classifyStatus(topStr, allStr, info.code);
					if (info.status === 'picked') info.code = '';
					info.rawHint = (latestStep || allTexts.filter(function(t){ return /(取件|待取|快递柜|丰巢|驿站|899|码|存放|到达)/.test(t); }).slice(0, 3).join(' / ')).slice(0, 140);
					return info;
				}
				function parseUltronOrders(ultron){
					if (!ultron || !ultron.data || typeof ultron.data !== 'object') return [];
					var compMap = ultron.data;
					var structure = (ultron.hierarchy && ultron.hierarchy.structure) ? ultron.hierarchy.structure : null;
					var orders = [];

					function buildOrderFromSubtree(keys, fallbackOid){
						var b = { oid: fallbackOid || '', title: '', pic: '', sku: '', shop: '', headStatus: '', code: '', st: '', tn: '', cp: '' };
						keys.forEach(function(ck){
							var c = compMap[ck];
							if (!c || typeof c !== 'object') return;
							var f = c.fields || {};
							var flatNode = '';
							try { flatNode = JSON.stringify(c); } catch(e) {}
							// 提取 15~22 位真实淘宝订单号（覆盖 fields / detailUrl / events.click URL）
							if (!b.oid) {
								var cand = String(f.orderId || f.mainOrderId || f.bizOrderId || c.id || '').trim();
								var dm = cand.match(/(\\d{15,22})/);
								if (dm && dm[1]) b.oid = dm[1];
							}
							if (!b.oid && flatNode) {
								var em = flatNode.match(/(?:bizOrderId|mainOrderId|orderId)[^0-9]{1,8}(\\d{15,22})/);
								if (em && em[1]) b.oid = em[1];
							}
							// 1. 精确读取 fields.seller / fields.batchenable / fields.status（淘宝 DinamicX 官方路径）
							var sellerObj = f.seller || f.batchenable;
							if (sellerObj && typeof sellerObj === 'object') {
								if (!b.shop) b.shop = String(sellerObj.shopName || sellerObj.nick || '').trim();
								if (sellerObj.text) b.headStatus = (b.headStatus ? b.headStatus + ' ' : '') + String(sellerObj.text).trim();
							}
							if (f.status && typeof f.status === 'object' && f.status.text) {
								b.headStatus = (b.headStatus ? b.headStatus + ' ' : '') + String(f.status.text).trim();
							}
							// 2. 精确读取 fields.item（淘宝 DinamicX 官方商品路径：item.title + item.pic！）
							if (f.item && typeof f.item === 'object') {
								if (!b.title && f.item.title) b.title = String(f.item.title).trim();
								if (!b.pic && f.item.pic) b.pic = normUrl(f.item.pic);
								if (!b.sku && f.item.skuText) b.sku = String(f.item.skuText).trim();
							}
							// 兼容部分组件直接在 fields 上挂 title/pic（仅当非 seller/shop 节点时读取）
							var lk = ck.toLowerCase();
							if (lk.indexOf('item') >= 0 && lk.indexOf('seller') < 0) {
								if (!b.title && typeof f.title === 'string' && f.title.length >= 3) b.title = f.title.trim();
								if (!b.pic && typeof f.pic === 'string') b.pic = normUrl(f.pic);
							}
							var fText = richText(f);
							if (!b.code) b.code = getCode(fText) || getCode(flatNode);
							if (!b.st) b.st = getStation(fText) || getStation(flatNode);
						});
						return b;
					}

					if (structure) {
						// 淘宝 olist 真实分组键为 "Main_<orderId>"（也兼容 mainGroup_ / mainOrder_）
						var groupKeys = Object.keys(structure).filter(function(k){
							return /^(Main_|mainGroup_|mainOrder_)/i.test(k);
						});
						groupKeys.forEach(function(gk){
							var subKeys = [];
							var stack = [gk];
							var visited = {};
							while (stack.length) {
								var cur = stack.pop();
								if (visited[cur]) continue;
								visited[cur] = true;
								subKeys.push(cur);
								var ch = structure[cur];
								if (Array.isArray(ch)) {
									for (var i = ch.length - 1; i >= 0; i--) stack.push(ch[i]);
								}
							}
							var km = gk.match(/(\\d{14,24})/);
							var b = buildOrderFromSubtree(subKeys, km ? km[1] : '');
							if (b.title || b.pic) orders.push(b);
						});
					}

					// 去重（按 oid 或 title）
					var uniq = [];
					var seen = {};
					orders.forEach(function(b){
						var k = b.oid || b.title;
						if (!k || seen[k]) return;
						seen[k] = true;
						uniq.push(b);
					});
					return uniq.slice(0, 8);
				}
				async function run(){
					var ultron = window.currentUltronData || (window.__Ultron_Data__ && window.__Ultron_Data__.ultronContext && window.__Ultron_Data__.ultronContext.getData ? window.__Ultron_Data__.ultronContext.getData() : null);
					var orders = parseUltronOrders(ultron);
					if (!orders.length) {
						try {
							var r1 = await callMtop('mtop.taobao.order.queryboughtlistV2', '1.0', {
								tabCode: 'waitConfirm', page: 1, OrderType: 'OrderList',
								templateConfigVersion: '0', appName: 'tborder', appVersion: '3.0',
								condition: JSON.stringify({ appChannel: '' })
							}, true);
							orders = parseUltronOrders(r1 && r1.data ? r1.data : r1);
						} catch(e1) {}
					}
					var finalList = [];
					for (var i = 0; i < orders.length; i++) {
						var b = orders[i];
						var status = classifyStatus(b.headStatus, b.headStatus, b.code);
						var desc = b.headStatus || '';
						if (b.oid && /^\\d{14,24}$/.test(b.oid)) {
							// 淘宝官方 H5 物流详情接口（与 h5-tb-logistics/0.0.26/web/home.js 完全一致：POST + json + ecode=1 + ttid）
							try {
								var ld1 = await callMtop(
									'mtop.taobao.logistics.detailorlist.query',
									'1.0',
									{ orderId: b.oid },
									true,
									1,
									'1@h5_android_1.0.0##h5'
								);
								var d1 = parseDetail(ld1);
								if (d1.tn || d1.code || d1.desc || d1.headStatus) {
									if (d1.tn) b.tn = d1.tn;
									if (d1.cp) b.cp = d1.cp;
									if (d1.st) b.st = d1.st;
									if (d1.status) status = d1.status;
									if (d1.status === 'picked') b.code = '';
									else if (d1.code) b.code = d1.code;
									if (d1.desc || d1.headStatus) desc = d1.desc || d1.headStatus;
								}
							} catch(e1) {}
						}
						finalList.push({
							oid: b.oid,
							title: (b.title || b.shop || '淘宝包裹').slice(0, 48),
							pic: b.pic,
							shop: b.shop.slice(0, 20),
							code: b.code,
							st: b.st,
							tn: b.tn,
							cp: b.cp,
							status: status,
							desc: (desc || b.sku || '').slice(0, 60)
						});
					}
					document.title = 'HZTB_OK:' + JSON.stringify(finalList);
				}
				var waitedMs = 0;
				var iv = setInterval(function(){
					waitedMs += 250;
					if (location.href.indexOf('login.m.taobao.com') >= 0 || location.href.indexOf('login.taobao.com') >= 0) {
						clearInterval(iv);
						document.title = 'HZTB_NEEDLOGIN';
						return;
					}
					var hasUltron = !!(window.currentUltronData && window.currentUltronData.data && window.currentUltronData.hierarchy);
					var hasMtop = !!(window.lib && window.lib.mtop && window.lib.mtop.request);
					if (hasUltron || (hasMtop && waitedMs >= 1800) || waitedMs >= 3600) {
						clearInterval(iv);
						run().catch(function(){ document.title = 'HZTB_OK:[]'; });
					}
				}, 250);
			})();`;

			wv.addEventListener('loaded', () => {
				if (!injected && !finished) {
					injected = true;
					try { wv.evalJS(runnerScript); } catch (e) {}
				}
			});

			pollTimer = setInterval(() => {
				waited += 250;
				try {
					const curUrl = (wv.getURL && wv.getURL()) || '';
					if (curUrl.includes('login.m.taobao.com') || curUrl.includes('login.taobao.com')) {
						const err = new Error('淘宝登录态已过期，请重新登录');
						err.needLogin = true;
						finishErr(err);
						return;
					}
					if (!injected && waited >= 2000 && curUrl.includes('taobao.com')) {
						injected = true;
						try { wv.evalJS(runnerScript); } catch (e) {}
					}
					const title = (wv.getTitle && wv.getTitle()) || '';
					if (title === 'HZTB_NEEDLOGIN') {
						const err = new Error('淘宝登录态已过期，请重新登录');
						err.needLogin = true;
						finishErr(err);
						return;
					}
					if (title.startsWith('HZTB_OK:')) {
						let arr = [];
						try { arr = JSON.parse(title.slice(8)); } catch (e) { arr = []; }
						const mapped = (Array.isArray(arr) ? arr : []).map((b) => {
							const st = b.status || (b.code ? 'wait' : 'transit');
							const stationName = b.st || (st === 'wait' ? '淘宝待取快递' : (st === 'picked' ? '淘宝已签收' : '淘宝运输中'));
							return {
								id: `exp_tb_${b.tn || b.oid}`,
								orderId: String(b.oid || '').trim(),
								code: String(b.code || '').trim(),
								trackingNo: String(b.tn || '').trim(),
								station: stationName,
								carrier: b.cp ? `淘宝 · ${b.cp}` : (b.shop ? `淘宝 · ${b.shop}` : '淘宝快递'),
								platform: 'taobao',
								summary: b.title || b.desc || b.shop || '淘宝包裹',
								imageUrl: normalizeUrl(b.pic || ''),
								rawBody: b.desc || (b.tn ? `运单号：${b.tn}` : '淘宝待收货订单'),
								dateMs: Date.now(),
								source: 'taobao_order',
								status: st,
								picked: st === 'picked',
								pickedAt: st === 'picked' ? Date.now() : 0
							};
						});
						finishOk(mapped);
						return;
					}
				} catch (e) {}
				if (waited >= 12000) {
					finishOk([]);
				}
			}, 250);
		} catch (e) {
			finishOk([]);
		}
		// #endif
	});
}

/**
 * 直调获取淘宝菜鸟多驿站包裹列表（校园 XY + 社会菜鸟驿站 YZ）+ 安全离屏淘宝 H5 待收货订单 + 物流详情
 */
export async function fetchTaobaoPendingParcels() {
	const items = [];
	const seen = new Set();
	let authErr = null;
	let firstErr = null;
	let anySuccess = false;

	for (const stType of ['XY', 'YZ']) {
		try {
			for (let pageNo = 1; pageNo <= 2; pageNo++) {
				const json = await mtopRequest(
					'mtop.cainiao.pickup.search.queryMultiStationPackages',
					'1.0',
					{ stationType: stType, pageNo, pageSize: 20 }
				);
				anySuccess = true;
				const assemble = (json && json.data && json.data.data && Array.isArray(json.data.data.stationPackageAssembleList))
					? json.data.data.stationPackageAssembleList
					: [];
				if (!assemble.length) break;

				let pageCount = 0;
				assemble.forEach((station) => {
					const meta = station.stationMessageDTO || {};
					const stationName = meta.stationName || meta.name || station.stationName || '菜鸟驿站';
					const groups = Array.isArray(station.groupList) ? station.groupList : [];
					const pkgLists = [];
					if (groups.length) {
						groups.forEach((g) => {
							['certainPickupWaybillList', 'cabinetPackageList', 'smartPackageList', 'packageList'].forEach((k) => {
								if (Array.isArray(g[k])) pkgLists.push(...g[k]);
							});
						});
					}
					['certainPickupWaybillList', 'cabinetPackageList', 'smartPackageList', 'packageList', 'waybillList'].forEach((k) => {
						if (Array.isArray(station[k])) pkgLists.push(...station[k]);
					});
					pkgLists.forEach((pkg) => {
						const waybillNo = String(pkg.waybillNo || pkg.mailNo || '').trim();
						const code = String(pkg.pickupCode || pkg.gotCode || '').trim();
						if (!waybillNo && !code) return;
						const dedupeKey = waybillNo || code;
						if (seen.has(dedupeKey)) return;
						seen.add(dedupeKey);
						pageCount += 1;

						const statusStr = String(pkg.status || '');
						const isPicked = statusStr === '4' || statusStr === '5' || !!pkg.signTime || pkg.pickedWaybill === true || pkg.pickedWaybill === 'true';
						const isTransit = !isPicked && (statusStr === '1' || statusStr === '2' || (!code && statusStr !== '3'));
						const st = isPicked ? 'picked' : (isTransit ? 'transit' : 'wait');
						let dateMs = Date.now();
						if (pkg.collectionTime) {
							const parsed = new Date(String(pkg.collectionTime).replace(/-/g, '/')).getTime();
							if (!isNaN(parsed)) dateMs = parsed;
						}
						items.push({
							id: `exp_tb_${waybillNo || code}`,
							code: code === '***' ? '' : code,
							trackingNo: waybillNo,
							station: stationName,
							carrier: pkg.upCpCode ? `菜鸟 · ${pkg.upCpCode}` : '淘宝菜鸟',
							platform: 'taobao',
							summary: pkg.goodsName || pkg.itemTitle || (pkg.upCpCode ? `承运：${pkg.upCpCode}` : ''),
							imageUrl: normalizeUrl(pkg.inStorePicUrl || pkg.picUrl || pkg.itemPicUrl || pkg.goodsPicUrl || ''),
							rawBody: waybillNo ? `运单号：${waybillNo}` : '来自淘宝菜鸟实时同步',
							dateMs,
							source: 'taobao_mtop',
							status: st,
							picked: st === 'picked',
							pickedAt: st === 'picked' ? dateMs : 0
						});
					});
				});
				if (pageCount < 20) break;
			}
		} catch (e) {
			if (e && e.needLogin) authErr = e;
			else if (!firstErr) firstErr = e;
		}
	}

	// ② 安全离屏拉取淘宝 H5「待收货」订单 + 同上下文菜鸟物流详情（过 baxia 校验，精准分三态 + 取件码 + 运单号）
	try {
		const orderItems = await fetchTaobaoOrdersOffscreen();
		if (orderItems.length > 0) anySuccess = true;
		orderItems.forEach((oi) => {
			const match = items.find((x) =>
				(oi.trackingNo && x.trackingNo && x.trackingNo === oi.trackingNo) ||
				(oi.code && x.code && x.code === oi.code)
			);
			if (match) {
				if (oi.summary && (!match.summary || match.summary.startsWith('承运：'))) match.summary = oi.summary;
				if (oi.imageUrl && !match.imageUrl) match.imageUrl = oi.imageUrl;
				if (oi.code && !match.code) match.code = oi.code;
				if (oi.trackingNo && !match.trackingNo) match.trackingNo = oi.trackingNo;
			} else {
				items.push(oi);
			}
		});
	} catch (e) {
		if (e && e.needLogin) authErr = e;
	}

	if (!anySuccess && (authErr || firstErr)) throw (authErr || firstErr);
	return items;
}

// ==================== 4. 顺丰 MIMP 登录 + 本地离线身份码 + 待取包裹 ====================

const SF_EPOCH_OFFSET = 1640010000;
const SF_MIMP_BASE = 'https://mcs-mimp-web.sf-express.com';
const SF_MIMP_SECRET = 'wwesldfs29aniversaryvdld29';
const SF_MIMP_SYS_CODE = 'MCS-MIMP-CORE';

export function getSfCred() {
	try {
		return uni.getStorageSync(KEY_SF_CRED) || null;
	} catch (e) {
		return null;
	}
}

export function saveSfCred(cred) {
	try {
		if (cred) uni.setStorageSync(KEY_SF_CRED, cred);
		else uni.removeStorageSync(KEY_SF_CRED);
	} catch (e) {}
}

export function clearSfAll() {
	saveSfCred(null);
	saveSfStaticSeg('');
}

export function getSfStaticSeg() {
	try {
		return String(uni.getStorageSync(KEY_SF_STATIC) || '').trim();
	} catch (e) {
		return '';
	}
}

export function saveSfStaticSeg(rawInput) {
	const clean = String(rawInput || '').trim().toUpperCase();
	if (!clean) {
		try { uni.removeStorageSync(KEY_SF_STATIC); } catch (e) {}
		return '';
	}
	let seg = clean;
	const acsIdx = clean.indexOf('ACS');
	if (acsIdx >= 0) {
		seg = clean.slice(acsIdx + 3).trim();
	}
	if (!/^[A-Z0-9]{6,16}$/.test(seg)) {
		throw new Error('顺丰身份码格式无效，请扫一次顺丰身份码或输入 ACS 后的静态段');
	}
	try { uni.setStorageSync(KEY_SF_STATIC, seg); } catch (e) {}
	return seg;
}

export function generateSfIdentityCode() {
	const seg = getSfStaticSeg();
	if (!seg) return null;
	const tsPart = Math.floor(Date.now() / 1000) - SF_EPOCH_OFFSET;
	return {
		platform: 'sf',
		code: `${tsPart}ACS${seg}`,
		staticSeg: seg,
		generatedAt: Date.now()
	};
}

async function sfMimpPost(path, cookieHeader) {
	const ts = String(Date.now());
	const signature = md5Hex(`token=${SF_MIMP_SECRET}&timestamp=${ts}&sysCode=${SF_MIMP_SYS_CODE}`);
	const res = await new Promise((resolve, reject) => {
		uni.request({
			url: SF_MIMP_BASE + path,
			method: 'POST',
			header: {
				'Content-Type': 'application/json;charset=UTF-8',
				'Accept': 'application/json, text/plain, */*',
				'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
				'timestamp': ts,
				'signature': signature,
				'sysCode': SF_MIMP_SYS_CODE,
				'channel': 'weixin',
				'platform': 'OTHER',
				'Origin': SF_MIMP_BASE,
				'Referer': `${SF_MIMP_BASE}/origin/a/mimp-member-right/campusZoneId`,
				'Cookie': cookieHeader
			},
			data: '{}',
			timeout: 12000,
			success: resolve,
			fail: reject
		});
	});
	let data = res.data;
	if (typeof data === 'string') {
		try { data = JSON.parse(data); } catch (e) { data = {}; }
	}
	return data || {};
}

export async function sfFetchStaticSegByCookie(cookieHeader) {
	const data = await sfMimpPost('/mcs-mimp/commonPost/~memberManage~studentService~createIdentityCode', cookieHeader);
	const code = String(data.obj || '').trim();
	if (data.success && code) {
		const seg = saveSfStaticSeg(code);
		return { code, staticSeg: seg };
	}
	throw new Error(data.errorMessage || '获取顺丰身份码失败，请确认已在顺丰登录');
}

export async function fetchSfPendingParcels() {
	const cred = getSfCred();
	if (!cred || !cred.cookie) return [];
	const data = await sfMimpPost('/mcs-mimp/commonPost/~memberManage~studentService~queryStudentWaittingWaybill', cred.cookie);
	if (data.success !== true) {
		const err = new Error('登录态失效');
		err.needLogin = true;
		throw err;
	}
	const arr = Array.isArray(data.obj) ? data.obj : [];
	return arr.map((it) => {
		const store = String(it.storeName || '').trim();
		const code = String(it.pickUpCode || it.pickupCode || '').trim();
		const isFengchao = String(it.waitingPickType || '') === '1';
		const station = isFengchao ? `${store || '顺丰'}（丰巢柜）` : (store || '顺丰驿站');
		const parts = [];
		if (it.originateContacts) parts.push(`寄 ${it.originateContacts}`);
		if (it.destinationContacts) parts.push(`收 ${it.destinationContacts}`);
		const summary = parts.join(' · ') || (isFengchao ? '丰巢柜扫码取件' : '顺丰校园待取包裹');
		const key = [store, code, it.waitingPickType || ''].join('|') || 'sf_campus';
		return {
			id: `exp_sf_${it.waybillNo || key}`,
			code,
			trackingNo: String(it.waybillNo || '').trim(),
			station,
			carrier: isFengchao ? '丰巢快递柜' : '顺丰速运',
			platform: 'sf',
			summary,
			imageUrl: '',
			rawBody: summary,
			dateMs: Number(it.inStoreTime) || Date.now(),
			source: 'sf_mimp',
			status: 'wait',
			picked: false,
			pickedAt: 0
		};
	});
}

/**
 * 顺丰 MIMP 网页登录（含官方极验滑块 + 短信验证码，登完自动抓取永久静态段）
 */
export function openSfWebLogin() {
	return new Promise((resolve, reject) => {
		// #ifndef APP-PLUS
		reject(new Error('顺丰登录仅支持手机 App 端'));
		return;
		// #endif
		// #ifdef APP-PLUS
		let done = false;
		let pollTimer = null;
		let wv = null;
		const cleanup = () => {
			if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
			try { wv && wv.close(); } catch (e) {}
			wv = null;
		};
		try {
			const topBarHeight = (uni.getSystemInfoSync().statusBarHeight || 28) + 44;
			wv = plus.webview.create(`${SF_MIMP_BASE}/login`, 'hz_sf_login_wv', {
				top: `${topBarHeight}px`,
				bottom: '0px',
				background: '#FFFFFF',
				titleNView: {
					titleText: '顺丰短信登录（完成后自动返回）',
					titleColor: '#0F172A',
					backgroundColor: '#FFFFFF',
					autoBackButton: true
				}
			});
			try { wv.overrideUrlLoading({ mode: 'reject', match: '^(?!https?://).*' }, () => {}); } catch (e) {}
			wv.addEventListener('close', () => {
				if (!done) {
					done = true;
					if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
					reject(new Error('已取消顺丰登录'));
				}
			});
			wv.show('slide-in-bottom', 220);

			pollTimer = setInterval(async () => {
				if (done) return;
				const raw = plus.navigator.getCookie(`${SF_MIMP_BASE}/`) || '';
				const cookies = parseCookieString(raw);
				if (cookies._login_user_id_ || (cookies.sessionId && cookies._login_mobile_)) {
					done = true;
					const cookieStr = serializeCookies(cookies);
					const cred = { cookie: cookieStr, mobile: cookies._login_mobile_ || '', savedAt: Date.now() };
					saveSfCred(cred);
					cleanup();
					try {
						const info = await sfFetchStaticSegByCookie(cookieStr);
						resolve({ cred, staticSeg: info.staticSeg });
					} catch (e) {
						resolve({ cred, staticSeg: getSfStaticSeg(), warn: e.message });
					}
				}
			}, 800);
		} catch (e) {
			cleanup();
			reject(new Error('无法打开顺丰登录页：' + (e.message || e)));
		}
		// #endif
	});
}

// ==================== 4b. 京东登录（pt_key/pin）+ 直出 JDM 身份码 ====================

const JD_IDENTITY_URL = 'https://lop-proxy.jd.com/generateIdentityCode';

export function getJdCred() {
	try {
		return uni.getStorageSync(KEY_JD_CRED) || null;
	} catch (e) {
		return null;
	}
}

export function saveJdCred(cred) {
	try {
		if (cred) uni.setStorageSync(KEY_JD_CRED, cred);
		else uni.removeStorageSync(KEY_JD_CRED);
	} catch (e) {}
}

export function clearJdCred() {
	saveJdCred(null);
}

export function saveJdManualCookie(rawText) {
	const map = parseCookieString(rawText);
	const ptKey = map.pt_key || '';
	const ptPin = map.pt_pin || map.pin || '';
	if (!ptKey || !ptPin) {
		throw new Error('未识别到 pt_key 和 pt_pin（格式如 pt_key=xxx; pt_pin=xxx;）');
	}
	const cred = { ptKey, ptPin, savedAt: Date.now() };
	saveJdCred(cred);
	return cred;
}

export function openJdWebLogin() {
	return new Promise((resolve, reject) => {
		// #ifndef APP-PLUS
		reject(new Error('京东登录仅支持手机 App 端'));
		return;
		// #endif
		// #ifdef APP-PLUS
		let done = false;
		let pollTimer = null;
		let wv = null;
		const cleanup = () => {
			if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
			try { wv && wv.close(); } catch (e) {}
			wv = null;
		};
		try {
			const topBarHeight = (uni.getSystemInfoSync().statusBarHeight || 28) + 44;
			wv = plus.webview.create('https://plogin.m.jd.com/login/login?appid=300&returnurl=https%3A%2F%2Fm.jd.com%2F', 'hz_jd_login_wv', {
				top: `${topBarHeight}px`,
				bottom: '0px',
				background: '#FFFFFF',
				titleNView: {
					titleText: '京东登录（完成后自动返回）',
					titleColor: '#0F172A',
					backgroundColor: '#FFFFFF',
					autoBackButton: true
				}
			});
			try { wv.overrideUrlLoading({ mode: 'reject', match: '^(?!https?://).*' }, () => {}); } catch (e) {}
			wv.addEventListener('close', () => {
				if (!done) {
					done = true;
					if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
					reject(new Error('已取消京东登录'));
				}
			});
			wv.show('slide-in-bottom', 220);

			pollTimer = setInterval(() => {
				if (done) return;
				const merged = {};
				['https://m.jd.com/', 'https://plogin.m.jd.com/', 'https://home.m.jd.com/'].forEach((u) => {
					try { Object.assign(merged, parseCookieString(plus.navigator.getCookie(u) || '')); } catch (e) {}
				});
				if (merged.pt_key && (merged.pt_pin || merged.pin)) {
					done = true;
					const cred = {
						ptKey: merged.pt_key,
						ptPin: merged.pt_pin || merged.pin,
						savedAt: Date.now()
					};
					saveJdCred(cred);
					cleanup();
					resolve(cred);
				}
			}, 800);
		} catch (e) {
			cleanup();
			reject(new Error('无法打开京东登录页：' + (e.message || e)));
		}
		// #endif
	});
}

/**
 * 京东 LOP 网关直出 JDM 身份码（零签名，有效期 1200 秒）
 */
export async function fetchJdIdentityCode() {
	const cred = getJdCred();
	if (!cred || !cred.ptKey || !cred.ptPin) {
		const err = new Error('请先登录京东账号');
		err.needLogin = true;
		throw err;
	}
	const res = await new Promise((resolve, reject) => {
		uni.request({
			url: JD_IDENTITY_URL,
			method: 'POST',
			header: {
				'Content-Type': 'application/json',
				'ClientInfo': '{"client":"m"}',
				'AppParams': '{"appid":"2410","ticket_type":"m"}',
				'LOP-DN': 'convenient-h5.jd.com',
				'Cookie': `pt_key=${cred.ptKey}; pin=${cred.ptPin}; pt_pin=${cred.ptPin};`,
				'User-Agent': MOBILE_UA
			},
			data: '[{"source":"ConvenientH5","jdPin":-1}]',
			timeout: 12000,
			success: resolve,
			fail: reject
		});
	});
	const rawText = typeof res.data === 'string' ? res.data : JSON.stringify(res.data || {});
	const m = rawText.match(/"identityCode"\s*:\s*"([^"]+)"/);
	if (m && m[1]) {
		return {
			platform: 'jd',
			code: m[1].trim(),
			expireAt: Date.now() + 1200 * 1000
		};
	}
	if (/未登录|请登录|重新登录|登录失效|notlogin|nologin/i.test(rawText)) {
		const err = new Error('京东登录态已过期，请重新登录');
		err.needLogin = true;
		throw err;
	}
	throw new Error('未获取到京东身份码，请稍后重试');
}

// ==================== 5. 拼多多 anti-content + 扫码登录 + 直出身份码 ====================

const PDD_PROXY_BASE = 'https://mobile.yangkeduo.com/proxy/api/';
const PDD_QR_SCENE = 'AUTH_LOGIN';
const PDD_QR_APP_ID = 512;

let _pddAntiWv = null;
let _pddAntiReady = false;

export function getPddCred() {
	try {
		return uni.getStorageSync(KEY_PDD_CRED) || null;
	} catch (e) {
		return null;
	}
}

export function savePddCred(cred) {
	try {
		if (cred) uni.setStorageSync(KEY_PDD_CRED, cred);
		else uni.removeStorageSync(KEY_PDD_CRED);
	} catch (e) {}
}

export function clearPddCred() {
	savePddCred(null);
}

function fetchPddServerTime() {
	return new Promise((resolve) => {
		uni.request({
			url: 'https://api.pinduoduo.com/api/server/_stm',
			method: 'GET',
			timeout: 5000,
			success: (res) => {
				const st = res && res.data && res.data.server_time;
				resolve(String(st || Date.now()));
			},
			fail: () => resolve(String(Date.now()))
		});
	});
}

function ensurePddAntiWebview() {
	return new Promise((resolve, reject) => {
		// #ifndef APP-PLUS
		reject(new Error('仅支持 Android App 端'));
		return;
		// #endif
		// #ifdef APP-PLUS
		if (_pddAntiWv && _pddAntiReady) {
			resolve(_pddAntiWv);
			return;
		}
		try {
			if (_pddAntiWv) {
				try { _pddAntiWv.close(); } catch (e) {}
				_pddAntiWv = null;
			}
			const html = [
				'<!DOCTYPE html><html><body><script>',
				'var registry={};',
				'var SHIM=' + JSON.stringify(PDD_MOD_8OXB) + ';',
				'var FBEZ=' + JSON.stringify(PDD_MOD_FBEZ) + ';',
				'function req(key){',
				'  if(registry[key]) return registry[key].exports;',
				'  var mod=registry[key]={i:key,l:false,exports:{}};',
				'  if(key==="8oxB"){ new Function("e","t",SHIM)(mod.exports,mod); }',
				'  else { var make=new Function("return ("+FBEZ+");"); make()(mod,mod.exports,req); }',
				'  mod.l=true; return mod.exports;',
				'}',
				'window.startAnti=function(st){',
				'  document.title="HZAC_WAIT";',
				'  try{',
				'    var C=req("fbeZ");',
				'    new C({serverTime:String(st)}).messagePackSync().then(function(v){',
				'      document.title="HZAC:"+String(v);',
				'    },function(e){',
				'      document.title="HZAC_ERR:"+String(e);',
				'    });',
				'  }catch(e){ document.title="HZAC_ERR:"+String(e); }',
				'};',
				'document.title="HZAC_READY";',
				'<\/script></body></html>'
			].join('\n');

			const wv = plus.webview.create('', 'hz_pdd_anti_wv_' + Date.now(), {
				top: '-2000px',
				left: '-2000px',
				width: '1px',
				height: '1px',
				opacity: 0
			});
			wv.loadData(html, {
				baseURL: 'https://mdkd.pinduoduo.com/weixin/package',
				mimeType: 'text/html',
				encoding: 'utf-8'
			});
			_pddAntiWv = wv;

			let waited = 0;
			const t = setInterval(() => {
				waited += 100;
				try {
					const title = wv.getTitle() || '';
					if (title === 'HZAC_READY') {
						clearInterval(t);
						_pddAntiReady = true;
						resolve(wv);
						return;
					}
				} catch (e) {}
				if (waited >= 6000) {
					clearInterval(t);
					_pddAntiReady = true;
					resolve(wv);
				}
			}, 100);
		} catch (e) {
			reject(new Error('初始化拼多多环境失败：' + (e.message || e)));
		}
		// #endif
	});
}

export async function generatePddAntiContent() {
	const [wv, serverTime] = await Promise.all([ensurePddAntiWebview(), fetchPddServerTime()]);
	return new Promise((resolve, reject) => {
		try {
			wv.evalJS(`window.startAnti(${JSON.stringify(serverTime)})`);
		} catch (e) {
			reject(new Error('执行 anti-content 失败'));
			return;
		}
		let waited = 0;
		const timer = setInterval(() => {
			waited += 120;
			try {
				const title = wv.getTitle() || '';
				if (title.startsWith('HZAC:') && title.length > 55) {
					clearInterval(timer);
					resolve(title.slice(5));
					return;
				}
				if (title.startsWith('HZAC_ERR:')) {
					clearInterval(timer);
					reject(new Error('anti-content 异常：' + title.slice(9)));
					return;
				}
			} catch (e) {}
			if (waited >= 10000) {
				clearInterval(timer);
				reject(new Error('生成 anti-content 超时'));
			}
		}, 120);
	});
}

const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function pddPostApi(path, bodyObj, accessToken = '', extraQuery = '', explicitAc = '') {
	const ac = explicitAc || (await generatePddAntiContent());
	const headers = {
		'Content-Type': 'application/json;charset=UTF-8',
		'anti-content': ac,
		'Referer': 'https://mobile.yangkeduo.com/login.html',
		'User-Agent': DESKTOP_UA
	};
	if (accessToken) headers.accesstoken = accessToken;

	const payload = { ...(bodyObj || {}) };
	if (payload.anti_content === '__AUTO__') payload.anti_content = ac;

	const res = await new Promise((resolve, reject) => {
		uni.request({
			url: PDD_PROXY_BASE + path.replace(/^\//, '') + (extraQuery || ''),
			method: 'POST',
			header: headers,
			data: JSON.stringify(payload),
			timeout: 12000,
			success: resolve,
			fail: reject
		});
	});
	let data = res.data;
	if (typeof data === 'string') {
		try { data = JSON.parse(data); } catch (e) { data = {}; }
	}
	return { data: data || {}, header: res.header || {}, statusCode: res.statusCode };
}

/**
 * 1. 生成拼多多扫码登录二维码（不踢 App 下线）
 */
export async function pddGenLoginQr() {
	const { data } = await pddPostApi('api/cupid/query_qr_code', {
		pdd_biz_scene: PDD_QR_SCENE,
		anti_content: '__AUTO__',
		scene_data: { app_id: PDD_QR_APP_ID }
	}, '', '?pdduid=0');
	const secretKey = String(data.secret_key || '').trim();
	const qrContent = String(data.data || '').trim();
	if (!secretKey || !qrContent) {
		throw new Error(data.error_msg || '生成拼多多登录二维码失败');
	}
	return { secretKey, qrContent };
}

/**
 * 2. 轮询扫码状态：waiting / expired / ticket
 */
export async function pddCheckLoginQr(secretKey) {
	const { data } = await pddPostApi('api/cupid/login/check_qr_code', {
		secret_key: secretKey,
		anti_content: '__AUTO__',
		pdd_biz_scene: PDD_QR_SCENE
	}, '', '?pdduid=0');
	if (data.ticket) {
		return { status: 'ticket', ticket: String(data.ticket) };
	}
	if (String(data.error_code || '') === '60020') {
		return { status: 'expired', ticket: '' };
	}
	return { status: 'waiting', ticket: '' };
}

/**
 * 3. 用 ticket 换取 PDDAccessToken（约 1 年有效）；支持传入二次验证通过后的 vat + status=1
 */
export async function pddAuthTicket(ticket, secretKey, vat = '', status = null) {
	const payload = {
		ticket,
		secret_key: secretKey,
		add_cookie: true,
		anti_content: '__AUTO__'
	};
	if (vat) payload.verify_auth_token = vat;
	if (status !== null && status !== undefined) payload.status = status;

	const { data, header } = await pddPostApi('api/sigerus/auth/ticket', payload, '', '?pdduid=0');
	const token = extractSetCookieVal(header, 'PDDAccessToken') || String(data.access_token || '').trim();
	if (token) {
		const uid = extractSetCookieVal(header, 'pdd_user_id') || String(data.uid || '');
		const cred = { token, uid, savedAt: Date.now() };
		savePddCred(cred);
		return { ok: true, cred };
	}
	if (String(data.error_code || '') === '54002' && data.verify_auth_token) {
		return {
			ok: false,
			needVerify: true,
			verifyAuthToken: String(data.verify_auth_token)
		};
	}
	throw new Error(data.error_msg || `换取拼多多登录态失败 (${data.error_code || ''})`);
}

// ==================== 5b. 拼多多 54002 二次安全验证（RSA+AES / 9宫格知识题 / 短信） ====================

const PDD_RSA_N_HEX =
	'00B5F32E7F62AC544E16C185366CC4D743A28C6D23D94648862530A1A984090ED6B59C6C8F04C487424' +
	'5F26C9693C8085AE5E36A411D29D769C2210FFEDFE330254812D88C559E9618AE945FD4AD197FE8E4C148B439F3C277E78B38B90058759C8EAC3E67C7A6EB4B3B76650971BCA6B6E41FC74437A4012ECE410D8B0AD194C1B5CDD8BED891670274A4F88AAA4438361A384A5CA89EA6DBAB27E7934A5B82EFD5854D114803195572EAC50908C9335A523B81AD0C5AFA8E50C626B403965F2622CF38BDD2246A807B552D7344D6EE1A6E30A4E3B3A4A94C6CA76C3A96782639521FF91D3C0C076150F117DEE1E36E0A35E8A50AC1A465686DAD1AB7078592C1';
const PDD_KEY_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

let _pddVerifySession = null; // { key, iv }

function randomPddKey16() {
	let s = '';
	for (let i = 0; i < 16; i++) {
		s += PDD_KEY_CHARSET[Math.floor(Math.random() * PDD_KEY_CHARSET.length)];
	}
	return s;
}

function pddAesEncrypt(plainStr, keyStr, ivStr) {
	// #ifdef APP-PLUS
	const JString = plus.android.importClass('java.lang.String');
	const Cipher = plus.android.importClass('javax.crypto.Cipher');
	const SecretKeySpec = plus.android.importClass('javax.crypto.spec.SecretKeySpec');
	const IvParameterSpec = plus.android.importClass('javax.crypto.spec.IvParameterSpec');
	const Base64 = plus.android.importClass('android.util.Base64');

	const cipher = Cipher.getInstance('AES/CBC/PKCS5Padding');
	const kBytes = new JString(keyStr).getBytes('UTF-8');
	const ivBytes = new JString(ivStr).getBytes('UTF-8');
	const pBytes = new JString(String(plainStr)).getBytes('UTF-8');
	cipher.init(1, new SecretKeySpec(kBytes, 'AES'), new IvParameterSpec(ivBytes));
	return String(Base64.encodeToString(cipher.doFinal(pBytes), 2));
	// #endif
	// #ifndef APP-PLUS
	return '';
	// #endif
}

function pddAesDecrypt(b64Str, keyStr, ivStr) {
	// #ifdef APP-PLUS
	const JString = plus.android.importClass('java.lang.String');
	const Cipher = plus.android.importClass('javax.crypto.Cipher');
	const SecretKeySpec = plus.android.importClass('javax.crypto.spec.SecretKeySpec');
	const IvParameterSpec = plus.android.importClass('javax.crypto.spec.IvParameterSpec');
	const Base64 = plus.android.importClass('android.util.Base64');

	const cipher = Cipher.getInstance('AES/CBC/PKCS5Padding');
	const kBytes = new JString(keyStr).getBytes('UTF-8');
	const ivBytes = new JString(ivStr).getBytes('UTF-8');
	cipher.init(2, new SecretKeySpec(kBytes, 'AES'), new IvParameterSpec(ivBytes));
	const raw = cipher.doFinal(Base64.decode(String(b64Str), 2));
	return String(new JString(raw, 'UTF-8'));
	// #endif
	// #ifndef APP-PLUS
	return '';
	// #endif
}

function pddRsaEncrypt(plainStr) {
	// #ifdef APP-PLUS
	const JString = plus.android.importClass('java.lang.String');
	const BigInteger = plus.android.importClass('java.math.BigInteger');
	const KeyFactory = plus.android.importClass('java.security.KeyFactory');
	const RSAPublicKeySpec = plus.android.importClass('java.security.spec.RSAPublicKeySpec');
	const Cipher = plus.android.importClass('javax.crypto.Cipher');
	const Base64 = plus.android.importClass('android.util.Base64');

	const mod = new BigInteger(PDD_RSA_N_HEX, 16);
	const exp = new BigInteger('65537', 10);
	const pub = KeyFactory.getInstance('RSA').generatePublic(new RSAPublicKeySpec(mod, exp));
	const cipher = Cipher.getInstance('RSA/ECB/PKCS1Padding');
	cipher.init(1, pub);
	const pBytes = new JString(String(plainStr)).getBytes('UTF-8');
	return String(Base64.encodeToString(cipher.doFinal(pBytes), 2));
	// #endif
	// #ifndef APP-PLUS
	return '';
	// #endif
}

function pddDecryptEnvelope(outer, key, iv) {
	if (!outer || typeof outer !== 'object') return null;
	if (!outer.e) return outer;
	if (!outer.content) return null;
	try {
		return JSON.parse(pddAesDecrypt(outer.content, key, iv));
	} catch (e) {
		return null;
	}
}

export async function pddStartVerifyChallenge(vat) {
	const key = randomPddKey16();
	const iv = randomPddKey16();
	_pddVerifySession = { key, iv };

	// 1. vc_pre_ck
	const ac1 = await generatePddAntiContent();
	const preParams = JSON.stringify({
		anti_content: ac1,
		sdk_type: 1,
		client_time: Date.now()
	});
	const preBody = {
		e: true,
		verify_auth_token: vat,
		content: pddAesEncrypt(preParams, key, iv),
		a: pddRsaEncrypt(key),
		v: pddRsaEncrypt(iv)
	};
	const preResp = await pddPostApi('api/phantom/vc_pre_ck', preBody, '', '?pdduid=0', ac1);
	const preData = pddDecryptEnvelope(preResp.data, key, iv);
	if (!preData || !preData.salt) {
		throw new Error('安全验证初始化失败，请改用手机网页登录');
	}
	const salt = String(preData.salt);

	// 2. obtain_captcha
	const ac2 = await generatePddAntiContent();
	const capParams = JSON.stringify({
		anti_content: ac2,
		verify_auth_token: vat,
		captcha_collect: '',
		salt,
		wp: false
	});
	const capResp = await pddPostApi('api/phantom/obtain_captcha', {
		e: true,
		verify_auth_token: vat,
		content: pddAesEncrypt(capParams, key, iv)
	}, '', '?pdduid=0', ac2);
	const capData = pddDecryptEnvelope(capResp.data, key, iv);
	const type = capData && capData.code === 0 ? Number(capData.type) : -1;

	if (type === 101) {
		const quiz = await pddFetchQuizQuestion(vat, salt);
		return { type: 101, salt, quiz };
	}
	if (type === 1 || type === 2 || type === 3) {
		return { type, salt, quiz: null };
	}
	return { type, salt, quiz: null };
}

export async function pddFetchQuizQuestion(vat, salt) {
	if (!_pddVerifySession) throw new Error('验证会话已失效，请重新扫码');
	const { key, iv } = _pddVerifySession;
	const ac = await generatePddAntiContent();
	const params = JSON.stringify({
		anti_content: ac,
		verify_auth_token: vat,
		salt
	});
	const resp = await pddPostApi('api/phantom/challenge_captcha', {
		e: true,
		verify_auth_token: vat,
		content: pddAesEncrypt(params, key, iv)
	}, '', '?pdduid=0', ac);
	const data = pddDecryptEnvelope(resp.data, key, iv) || resp.data;
	if (!data || Number(data.code) !== 0 || !data.options) {
		throw new Error('获取安全验证题目失败');
	}
	const options = Object.keys(data.options).map((k) => {
		const val = String(data.options[k] || '');
		return { key: k, value: val, isImage: /^https?:\/\//i.test(val) };
	});
	return {
		questionId: Number(data.question_id),
		desc: String(data.question_desc || '请选择正确答案'),
		style: String(data.question_style || ''),
		correctAnswerCnt: Math.max(1, Number(data.correct_answer_cnt) || 1),
		questionOrder: Number(data.question_order) || 1,
		options
	};
}

export async function pddSubmitQuizAnswer(vat, salt, questionId, optionKeys, orderNum) {
	const resp = await pddPostApi('api/phantom/challenge_verify', {
		anti_content: '__AUTO__',
		verify_auth_token: vat,
		useNativeAntiToken: true,
		salt,
		question_id: questionId,
		user_options: optionKeys,
		question_order_number: orderNum
	}, '', '?pdduid=0');
	return Number(resp.data && resp.data.code !== undefined ? resp.data.code : -1);
}

export async function pddSubmitVerifySms(vat, salt, smsCode) {
	if (!_pddVerifySession) throw new Error('验证会话已失效');
	const { key, iv } = _pddVerifySession;
	const ac = await generatePddAntiContent();
	const params = JSON.stringify({
		anti_content: ac,
		verify_auth_token: vat,
		salt,
		captcha_collect: '',
		verify_code: String(smsCode || '').trim()
	});
	const resp = await pddPostApi('api/phantom/user_verify', {
		e: true,
		verify_auth_token: vat,
		content: pddAesEncrypt(params, key, iv)
	}, '', '?pdduid=0', ac);
	const data = pddDecryptEnvelope(resp.data, key, iv) || resp.data;
	return !!(data && Number(data.code) === 0);
}

/**
 * 直调获取拼多多实时身份码（wx...，0.3s 极速直出！）
 */
export async function fetchPddIdentityCode() {
	const cred = getPddCred();
	if (!cred || !cred.token) {
		const err = new Error('请先登录拼多多账号');
		err.needLogin = true;
		throw err;
	}
	const { data } = await pddPostApi('api/express_trackbox/generate_identification_code', {
		entry_source: 'WX'
	}, cred.token);
	if (String(data.error_code || '') === '40001') {
		const err = new Error('拼多多登录态已失效，请重新扫码登录');
		err.needLogin = true;
		throw err;
	}
	const result = data.result || {};
	const code = String(result.identification_code || '').trim();
	if (!code) {
		throw new Error(data.error_msg || '未获取到拼多多身份码');
	}
	const expireAt = Number(result.expire_mills) > Date.now()
		? Number(result.expire_mills)
		: (Date.now() + 300 * 1000);
	return { platform: 'pdd', code, expireAt };
}

function extractPddStationFromDesc(desc) {
	const s = String(desc || '');
	if (!s) return '';
	const mArrive = s.match(/到达\[([^\]]+)\]([^，。\s]{2,25})/);
	if (mArrive) return (mArrive[1] + mArrive[2]).trim();
	if (/投递|派送|代收|驿站|放至|存放/.test(s)) {
		const mBr = s.match(/【([^】]+)】/);
		if (mBr && mBr[1]) return mBr[1].trim();
	}
	return '';
}

function parsePddTimeMs(val) {
	if (!val) return Date.now();
	if (typeof val === 'number') return val < 1e12 ? val * 1000 : val;
	const s = String(val).trim();
	if (/^\d+$/.test(s)) {
		const n = Number(s);
		return n < 1e12 ? n * 1000 : n;
	}
	const parsed = new Date(s.replace(/-/g, '/')).getTime();
	return isNaN(parsed) ? Date.now() : parsed;
}

/**
 * 直调获取拼多多双源包裹列表（1:1 对齐 SchedR PddAdapter）：
 * ① 快递助手 express_trackbox/list（全驿站聚合：待取件 400 / 运输中 200 / 已签收 500 + 商品名图）
 * ② 多多驿站 station/package（combine_list[].combine_track_list[] 门店在架实况互补）
 */
export async function fetchPddPendingParcels() {
	const cred = getPddCred();
	if (!cred || !cred.token) return [];

	const out = [];
	const byTn = new Map();
	let authExpired = false;

	// ① 快递助手（全驿站待取件 + 运输中 + 已签收）
	try {
		for (let page = 0; page < 2; page++) {
			const offset = page * 20;
			const { data } = await pddPostApi('api/express_trackbox/list', {
				offset,
				count: 20,
				channel: 'express',
				entry_source: 'assistant_search',
				status_type: 0,
				query_type: 0
			}, cred.token);
			if (String(data.error_code || '') === '40001') {
				authExpired = true;
				break;
			}
			const list = (data.result && Array.isArray(data.result.track_info_list))
				? data.result.track_info_list
				: [];
			list.forEach((t) => {
				const tn = String(t.tracking_number || '').trim();
				if (!tn || byTn.has(tn)) return;
				const stType = Number(t.status_type);
				let status = 'transit';
				if (stType === 400) status = 'wait';
				else if (stType === 500) status = 'picked';
				const rawCode = String(t.pick_code || '').replace(/^取件码\s*/, '').trim();
				const station = extractPddStationFromDesc(t.track_desc) || String(t.status_type_desc || '').trim() || '拼多多快递';
				const item = {
					id: `exp_pdd_${tn}`,
					code: rawCode,
					trackingNo: tn,
					station,
					carrier: String(t.shipping_name || '拼多多快递').trim(),
					platform: 'pdd',
					summary: String(t.goods_name || t.shipping_name || '').trim(),
					imageUrl: String(t.pic_url || '').trim(),
					rawBody: String(t.track_desc || t.goods_name || `运单号：${tn}`).trim(),
					dateMs: parsePddTimeMs(t.last_track_time || t.operation_time || t.create_time),
					source: 'pdd_assistant',
					status,
					picked: status === 'picked',
					pickedAt: status === 'picked' ? Date.now() : 0
				};
				byTn.set(tn, item);
				out.push(item);
			});
			if (list.length < 20) break;
			await new Promise((r) => setTimeout(r, 1200));
		}
	} catch (e) {}

	if (authExpired) {
		const err = new Error('登录态失效');
		err.needLogin = true;
		throw err;
	}

	await new Promise((r) => setTimeout(r, 600));

	// ② 多多驿站门店实况（combine_list[].combine_track_list[] 字段互补）
	try {
		const { data } = await pddPostApi('api/express_trackbox/station/package', { entry_source: 'WX' }, cred.token);
		if (String(data.error_code || '') === '40001') {
			const err = new Error('登录态失效');
			err.needLogin = true;
			throw err;
		}
		const res = data.result || {};
		const groups = Array.isArray(res.combine_list) ? res.combine_list : [];
		groups.forEach((grp) => {
			const stationName = String(grp.company_name || grp.station_name || grp.address || '多多驿站').trim();
			const tracks = Array.isArray(grp.combine_track_list)
				? grp.combine_track_list
				: (Array.isArray(grp.package_list) ? grp.package_list : []);
			tracks.forEach((t) => {
				const tn = String(t.tracking_number || '').trim();
				const rawCode = String(t.pick_code || t.pickup_code || '').replace(/^取件码\s*/, '').trim();
				if (!tn && !rawCode) return;
				const dateMs = parsePddTimeMs(t.operation_time);
				if (tn && byTn.has(tn)) {
					const exist = byTn.get(tn);
					exist.code = exist.code || rawCode;
					exist.station = stationName;
					if (t.operation_time) exist.dateMs = dateMs;
					if (exist.status !== 'picked') {
						exist.status = 'wait';
						exist.picked = false;
					}
					if (!exist.summary && t.shipping_name) exist.summary = t.shipping_name;
					if (!exist.imageUrl && t.pic_url) exist.imageUrl = t.pic_url;
				} else {
					const item = {
						id: `exp_pdd_${tn || rawCode}`,
						code: rawCode,
						trackingNo: tn,
						station: stationName,
						carrier: String(t.shipping_name || '多多驿站').trim(),
						platform: 'pdd',
						summary: String(t.goods_name || t.shipping_name || '').trim(),
						imageUrl: String(t.pic_url || '').trim(),
						rawBody: tn ? `运单号：${tn}` : '来自多多驿站实时同步',
						dateMs,
						source: 'pdd_station',
						status: 'wait',
						picked: false,
						pickedAt: 0
					};
					if (tn) byTn.set(tn, item);
					out.push(item);
				}
			});
		});
	} catch (e) {
		if (e && e.needLogin) throw e;
	}

	return out;
}

/**
 * 兜底：网页手机登录（隐藏红色「打开拼多多APP」按钮）
 */
export function openPddWebLogin() {
	return new Promise((resolve, reject) => {
		// #ifndef APP-PLUS
		reject(new Error('拼多多登录仅支持手机 App 端'));
		return;
		// #endif
		// #ifdef APP-PLUS
		let done = false;
		let pollTimer = null;
		let wv = null;
		const cleanup = () => {
			if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
			try { wv && wv.close(); } catch (e) {}
			wv = null;
		};
		try {
			const topBarHeight = (uni.getSystemInfoSync().statusBarHeight || 28) + 44;
			wv = plus.webview.create('https://mobile.yangkeduo.com/login.html', 'hz_pdd_login_wv', {
				top: `${topBarHeight}px`,
				bottom: '0px',
				background: '#FFFFFF',
				titleNView: {
					titleText: '拼多多手机登录（请点「手机登录」）',
					titleColor: '#0F172A',
					backgroundColor: '#FFFFFF',
					autoBackButton: true
				}
			});
			try { wv.overrideUrlLoading({ mode: 'reject', match: '^(?!https?://).*' }, () => {}); } catch (e) {}
			wv.addEventListener('close', () => {
				if (!done) {
					done = true;
					if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
					reject(new Error('已取消拼多多登录'));
				}
			});
			wv.show('slide-in-bottom', 220);
			pollTimer = setInterval(() => {
				if (done) return;
				const cookies = parseCookieString(plus.navigator.getCookie('https://mobile.yangkeduo.com/') || '');
				if (cookies.PDDAccessToken) {
					done = true;
					const cred = { token: cookies.PDDAccessToken, uid: cookies.pdd_user_id || '', savedAt: Date.now() };
					savePddCred(cred);
					cleanup();
					resolve(cred);
				}
			}, 800);
		} catch (e) {
			cleanup();
			reject(new Error('无法打开拼多多登录页'));
		}
		// #endif
	});
}

export function openPddInAppIdCode() {
	// #ifdef APP-PLUS
	const url = 'https://mobile.yangkeduo.com/mdkd/package?tab=ID_CODE';
	uni.navigateTo({
		url: `/pages/webview/webview?url=${encodeURIComponent(url)}&title=${encodeURIComponent('拼多多驿站身份码')}`
	});
	// #endif
	// #ifndef APP-PLUS
	uni.showToast({ title: '请在手机 App 端打开', icon: 'none' });
	// #endif
}
