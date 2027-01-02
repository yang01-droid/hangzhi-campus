/**
 * utils/appMeta.js
 * 云端统一接入模块：在线更新（WGT/APK）、使用人数统计、封禁校验与管理员控制接口
 *
 * 后端部署完成后，只需填写下方 `apiBaseUrl`（例如 https://api.yourdomain.com，末尾不要加 /），
 * 全部云端能力即刻生效；留空时自动保持离线模式，零报错、零启动开销。
 */

export const APP_META_CONFIG = {
	apiBaseUrl: ''
};

const STORAGE_DEVICE_ID = 'hz_anon_device_id';
const STORAGE_UPDATE_CACHE = 'hz_update_info_cache';
const STORAGE_STATS_CACHE = 'hz_usage_stats_cache';
const STORAGE_STATS_LAST_REPORT = 'hz_usage_last_report';
const STORAGE_BAN_STATE = 'hz_ban_state_cache';
const STORAGE_ADMIN_TOKEN = 'hz_admin_token';
const STORAGE_ADMIN_SESSION = 'hz_admin_session';
const STORAGE_PENDING_UPDATE = 'hz_pending_update';
const STORAGE_PENDING_MESSAGES = 'hz_pending_messages';
const STORAGE_USER_SESSION = 'hz_user_session';
const STORAGE_USER_SESSION_META = 'hz_user_session_meta';

function getBaseUrl() {
	return String(APP_META_CONFIG.apiBaseUrl || '').trim().replace(/\/+$/, '');
}

export function isCloudConfigured() {
	return !!getBaseUrl();
}

export function getOrCreateAnonDeviceId() {
	try {
		let id = uni.getStorageSync(STORAGE_DEVICE_ID);
		if (!id) {
			id = 'hz_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
			uni.setStorageSync(STORAGE_DEVICE_ID, id);
		}
		return id;
	} catch (e) {
		return 'hz_temp_' + Date.now().toString(36);
	}
}

let _cachedAppVersion = null;

export function getCurrentAppVersion() {
	if (_cachedAppVersion) {
		return Promise.resolve(_cachedAppVersion);
	}
	return new Promise((resolve) => {
		const fallback = { version: '1.0.1', versionCode: 101 };
		// #ifdef APP-PLUS
		try {
			if (plus.runtime && plus.runtime.getProperty) {
				plus.runtime.getProperty(plus.runtime.appid, (info) => {
					const ver = (info && info.version) || fallback.version;
					const code = Number(info && info.versionCode) || fallback.versionCode;
					_cachedAppVersion = { version: ver, versionCode: code };
					resolve(_cachedAppVersion);
				});
				return;
			}
		} catch (e) {}
		// #endif
		resolve(fallback);
	});
}

function parseJsonBody(raw) {
	if (!raw) return null;
	if (typeof raw === 'string') {
		try { return JSON.parse(raw); } catch (e) { return null; }
	}
	return raw;
}

function compareSemver(a, b) {
	const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
	const pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
	const len = Math.max(pa.length, pb.length);
	for (let i = 0; i < len; i++) {
		const da = pa[i] || 0;
		const db = pb[i] || 0;
		if (da > db) return 1;
		if (da < db) return -1;
	}
	return 0;
}

export function getCachedUpdateInfo() {
	try { return uni.getStorageSync(STORAGE_UPDATE_CACHE) || null; } catch (e) { return null; }
}

export function getCachedUsageStats() {
	try { return uni.getStorageSync(STORAGE_STATS_CACHE) || null; } catch (e) { return null; }
}

export function getCachedBanState() {
	try { return uni.getStorageSync(STORAGE_BAN_STATE) || null; } catch (e) { return null; }
}

const ADMIN_KEY_TTL_MS = 6 * 3600 * 1000;

export function getSavedAdminToken() {
	try {
		const raw = uni.getStorageSync(STORAGE_ADMIN_TOKEN);
		if (!raw) return '';
		if (typeof raw === 'object' && raw.token) {
			if (raw.expireAt && Date.now() > raw.expireAt) {
				uni.removeStorageSync(STORAGE_ADMIN_TOKEN);
				return '';
			}
			return String(raw.token);
		}
		return typeof raw === 'string' ? raw : '';
	} catch (e) { return ''; }
}

export function saveAdminToken(token, ttlMs = ADMIN_KEY_TTL_MS) {
	try {
		if (token) {
			uni.setStorageSync(STORAGE_ADMIN_TOKEN, {
				token: String(token).trim(),
				expireAt: Date.now() + ttlMs
			});
		} else {
			uni.removeStorageSync(STORAGE_ADMIN_TOKEN);
		}
	} catch (e) {}
}

/**
 * 管理员短期会话：输入密钥后服务端签发 6 小时单设备会话；若有新设备登录管理员，旧设备会话立刻失效。
 */
export function getSavedAdminSession() {
	try {
		const raw = uni.getStorageSync(STORAGE_ADMIN_SESSION);
		if (!raw) return '';
		if (typeof raw === 'object' && raw.session) {
			const exp = Number(raw.expireAt) || 0;
			if (exp > 0 && Date.now() > exp) {
				uni.removeStorageSync(STORAGE_ADMIN_SESSION);
				return '';
			}
			return String(raw.session);
		}
		return typeof raw === 'string' ? raw : '';
	} catch (e) { return ''; }
}

export function saveAdminSession(session, ttlSec = 6 * 3600) {
	try {
		if (session) {
			// 加固：ttl 可能被传成 0 / "0" / undefined / NaN，统一兜底到 6 小时，
			// 否则 expireAt 会等于保存时刻，会话立刻被 getSavedAdminSession 判为过期删掉
			const rawTtl = Number(ttlSec);
			const ttl = (isFinite(rawTtl) && rawTtl > 0) ? rawTtl : 6 * 3600;
			uni.setStorageSync(STORAGE_ADMIN_SESSION, {
				session: String(session).trim(),
				expireAt: Date.now() + ttl * 1000
			});
		} else {
			uni.removeStorageSync(STORAGE_ADMIN_SESSION);
		}
	} catch (e) {}
}

/** 管理接口实际使用的凭据：优先短期会话，其次手输的长期密钥。 */
export function getAdminCredential() {
	const session = getSavedAdminSession();
	if (session) return session;
	return getSavedAdminToken();
}

export function clearAdminCredential() {
	saveAdminSession('');
	saveAdminToken('');
}

/**
 * 定向推送：管理员在后台点「推送更新」后，服务端会在下一次心跳里下发 pendingUpdate。
 * 存进本地，由 App.vue 在合适的时机取出弹窗（取出即清空，不会重复弹）。
 */
export function savePendingUpdate(info) {
	try {
		if (info && info.version) uni.setStorageSync(STORAGE_PENDING_UPDATE, info);
	} catch (e) {}
}

export function takePendingUpdate() {
	try {
		const v = uni.getStorageSync(STORAGE_PENDING_UPDATE);
		if (!v || !v.version || !v.url) {
			if (v) uni.removeStorageSync(STORAGE_PENDING_UPDATE);
			return null;
		}
		uni.removeStorageSync(STORAGE_PENDING_UPDATE);
		return v;
	} catch (e) {
		return null;
	}
}

export function clearPendingUpdate() {
	try { uni.removeStorageSync(STORAGE_PENDING_UPDATE); } catch (e) {}
}

/**
 * 消息推送：心跳下发的公告/私信按 id 去重入队，App.vue 逐条弹窗。
 * 服务端已经保证「每设备每条只下发一次」，这里的去重是防御性的。
 */
export function enqueuePendingMessages(list) {
	try {
		if (!Array.isArray(list) || !list.length) return;
		const cur = uni.getStorageSync(STORAGE_PENDING_MESSAGES) || [];
		const queue = Array.isArray(cur) ? cur : [];
		const seen = {};
		queue.forEach((m) => { if (m && m.id) seen[m.id] = true; });
		for (const m of list) {
			if (m && m.id && !seen[m.id]) {
				queue.push(m);
				seen[m.id] = true;
			}
		}
		uni.setStorageSync(STORAGE_PENDING_MESSAGES, queue.slice(0, 20));
	} catch (e) {}
}

/** 取出一条待展示消息（出队，不会再弹） */
export function takeNextPendingMessage() {
	try {
		const cur = uni.getStorageSync(STORAGE_PENDING_MESSAGES) || [];
		if (!Array.isArray(cur) || !cur.length) return null;
		const first = cur.shift();
		if (cur.length) uni.setStorageSync(STORAGE_PENDING_MESSAGES, cur);
		else uni.removeStorageSync(STORAGE_PENDING_MESSAGES);
		return first || null;
	} catch (e) {
		return null;
	}
}

/**
 * 用户回复管理员消息（无需管理员密钥）。
 * 自动带上本机 deviceId / 已登录的 stuId、userName。
 *   replyAdminMessage({ msgId: 12, content: '收到，谢谢老师' })
 *   replyAdminMessage({ content: '主动反馈内容' })   // msgId 省略 = 主动反馈
 */
export function replyAdminMessage(options) {
	// 走 communityRequest：自动带 X-User-Session
	const opts = options || {};
	const content = String(opts.content || '').trim();
	if (!content) return Promise.reject(new Error('回复内容不能为空'));
	if (content.length > 500) return Promise.reject(new Error('回复内容不能超过 500 字'));
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/messages/reply', 'POST', {
		msgId: Number(opts.msgId) || 0,
		deviceId: me.deviceId,
		stuId: me.stuId,
		userName: me.userName,
		content: content
	});
}

/** 1. 检查云端最新版本：GET /api/v1/app/version */
export async function checkAppUpdate(force = false) {
	const cur = await getCurrentAppVersion();
	const base = getBaseUrl();
	if (!base) {
		return {
			configured: false,
			hasUpdate: false,
			currentVersion: cur.version,
			currentVersionCode: cur.versionCode
		};
	}

	const cached = getCachedUpdateInfo();
	const cacheMatchesCurrent = cached && cached.currentVersionCode === cur.versionCode && cached.currentVersion === cur.version;
	if (!force && cacheMatchesCurrent && Date.now() - (cached.checkedAt || 0) < 30 * 60 * 1000) {
		return cached;
	}

	try {
		const deviceId = getOrCreateAnonDeviceId();
		const res = await uni.request({
			url: `${base}/api/v1/app/version?v=${encodeURIComponent(cur.version)}&vc=${cur.versionCode}&deviceId=${encodeURIComponent(deviceId)}&_t=${Date.now()}`,
			method: 'GET',
			header: { 'X-Device-Id': deviceId },
			timeout: 8000
		});
		const body = parseJsonBody(res && res.data);
		if (!body || !body.version) {
			return { configured: true, hasUpdate: false, currentVersion: cur.version, currentVersionCode: cur.versionCode };
		}

		const remoteCode = Number(body.versionCode) || 0;
		const hasUpdate = (remoteCode > cur.versionCode) || compareSemver(body.version, cur.version) > 0;
		const info = {
			configured: true,
			hasUpdate,
			currentVersion: cur.version,
			currentVersionCode: cur.versionCode,
			version: String(body.version),
			versionCode: remoteCode,
			type: body.type === 'wgt' ? 'wgt' : 'apk',
			url: String(body.url || ''),
			force: !!body.force,
			notes: String(body.notes || ''),
			sha256: String(body.sha256 || '').toLowerCase(),
			checkedAt: Date.now()
		};
		uni.setStorageSync(STORAGE_UPDATE_CACHE, info);
		return info;
	} catch (e) {
		return {
			configured: true,
			hasUpdate: false,
			error: '检查更新失败，请稍后重试',
			currentVersion: cur.version,
			currentVersionCode: cur.versionCode
		};
	}
}

/** 下载并安装更新（自动区分 WGT 热更新与 APK 整包安装） */
/** 删除下载到一半的坏包，失败也不影响主流程 */
function removeFileQuietly(filePath) {
	try {
		plus.io.resolveLocalFileSystemURL(
			filePath,
			(entry) => { entry.remove(() => {}, () => {}); },
			() => {}
		);
	} catch (e) {}
}

/**
 * Android 原生分块计算 SHA-256（DigestInputStream，64KB 缓冲，不会爆内存）。
 * plus.android 不可用时返回空串，由调用方决定是否放行。
 */
function androidSha256(filePath) {
	try {
		if (typeof plus === 'undefined' || !plus.android) return '';
		const absPath = plus.io.convertLocalFileSystemURL(filePath);
		const FileInputStream = plus.android.importClass('java.io.FileInputStream');
		const DigestInputStream = plus.android.importClass('java.security.DigestInputStream');
		const MessageDigest = plus.android.importClass('java.security.MessageDigest');
		const ByteBuffer = plus.android.importClass('java.nio.ByteBuffer');
		const BigInteger = plus.android.importClass('java.math.BigInteger');

		const md = MessageDigest.getInstance('SHA-256');
		const dis = new DigestInputStream(new FileInputStream(absPath), md);
		const buf = ByteBuffer.allocate(64 * 1024).array();
		while (dis.read(buf) > 0) { /* 读完即完成摘要 */ }
		dis.close();
		let hex = new BigInteger(1, md.digest()).toString(16);
		while (hex.length < 64) hex = '0' + hex;
		return hex.toLowerCase();
	} catch (e) {
		return '';
	}
}

/** 计算本地安装包的 SHA-256：优先官方 uni.getFileInfo，失败回退原生实现 */
function digestFileSha256(filePath) {
	return new Promise((resolve) => {
		if (typeof uni !== 'undefined' && typeof uni.getFileInfo === 'function') {
			uni.getFileInfo({
				filePath: filePath,
				digestAlgorithm: 'sha256',
				success: (res) => {
					const d = String((res && res.digest) || '').toLowerCase();
					resolve(/^[0-9a-f]{64}$/.test(d) ? d : androidSha256(filePath));
				},
				fail: () => resolve(androidSha256(filePath))
			});
			return;
		}
		resolve(androidSha256(filePath));
	});
}

export function downloadAndInstallUpdate(updateInfo, onProgress) {
	return new Promise((resolve, reject) => {
		// #ifndef APP-PLUS
		reject(new Error('仅支持 App 端在线更新'));
		return;
		// #endif

		if (!updateInfo || !updateInfo.url) {
			reject(new Error('未提供安装包下载地址'));
			return;
		}
		const isWgt = updateInfo.type === 'wgt' || /\.wgt(\?|$)/i.test(updateInfo.url);
		let lastPct = -1;
		const dtask = plus.downloader.createDownload(
			updateInfo.url,
			{ filename: isWgt ? '_doc/update/app.wgt' : '_downloads/hangzhi_update.apk' },
			(download, status) => {
				if (status !== 200) {
					reject(new Error('下载失败，请检查网络'));
					return;
				}
				if (typeof onProgress === 'function') {
					try { onProgress(100, 'installing'); } catch (e) {}
				}
				const doInstall = () => {
					plus.runtime.install(
						download.filename,
						{ force: isWgt },
						() => {
							try { uni.removeStorageSync(STORAGE_UPDATE_CACHE); } catch (e) {}
							if (isWgt) {
								uni.showModal({
									title: '更新完成',
									content: '新版本资源已就绪，重启应用即可生效。',
									showCancel: false,
									confirmText: '立即重启',
									success: () => plus.runtime.restart()
								});
							}
							resolve({ isWgt, path: download.filename });
						},
						(err) => reject(new Error((err && err.message) || '安装失败'))
					);
				};

				const expectSha = String((updateInfo && updateInfo.sha256) || '').toLowerCase();
				if (!/^[0-9a-f]{64}$/.test(expectSha)) {
					// 历史发布记录没有 sha256，保持旧行为：直接安装
					doInstall();
					return;
				}
				digestFileSha256(download.filename).then((actual) => {
					if (!actual) {
						// 服务端已经给了合法哈希，本地却算不出来 —— 说明文件或运行环境异常。
						// 这里不能 Fail-Open 静默安装，否则校验形同虚设。
						console.warn('[update] 服务端有 sha256 但本地计算失败，中止安装');
						removeFileQuietly(download.filename);
						reject(new Error('无法校验安装包完整性，已中止安装，请重启 App 后重试'));
						return;
					}
					if (actual !== expectSha) {
						console.warn('[update] sha256 不匹配', actual, '!=', expectSha);
						removeFileQuietly(download.filename);
						reject(new Error('安装包完整性校验失败，已中止安装'));
						return;
					}
					doInstall();
				});
			}
		);

		dtask.addEventListener('statechanged', (task) => {
			if (task.state === 3 && task.totalSize > 0 && typeof onProgress === 'function') {
				const pct = Math.min(100, Math.round((task.downloadedSize / task.totalSize) * 100));
				if (pct !== lastPct) {
					lastPct = pct;
					onProgress(pct, 'downloading');
				}
			}
		});
		dtask.start();
	});
}

/**
 * 2. 心跳上报 + 人数统计 + 封禁状态实时校验：POST /api/v1/app/heartbeat
 * 如果服务端返回 banned: true，自动跳转全屏封禁拦截页
 */
export async function reportAndFetchUsageStats(force = false, enforceBanRedirect = true) {
	const base = getBaseUrl();
	if (!base) {
		return { configured: false, totalUsers: null, todayActive: null, banned: false, isAdmin: false };
	}

	const lastTs = Number(uni.getStorageSync(STORAGE_STATS_LAST_REPORT) || 0);
	const cached = getCachedUsageStats();
	if (!force && cached && Date.now() - lastTs < 5 * 60 * 1000) {
		if (enforceBanRedirect && cached.banned) {
			redirectToBannedPage(cached.banInfo);
		}
		return cached;
	}

	try {
		const cur = await getCurrentAppVersion();
		const sys = uni.getSystemInfoSync();
		// 身份绑定与管理员入口都以会话为准：心跳前先确保有 X-User-Session
		try { await ensureUserSessionIfNeeded(); } catch (e) {}
		const _usTok0 = getUserSessionToken();
		const res = await uni.request({
			url: `${base}/api/v1/app/heartbeat`,
			method: 'POST',
			header: _usTok0 ? { 'Content-Type': 'application/json', 'X-User-Session': _usTok0 } : { 'Content-Type': 'application/json' },
			data: {
				deviceId: getOrCreateAnonDeviceId(),
				stuId: String(uni.getStorageSync('stuId') || ''),
				userName: String(uni.getStorageSync('userName') || ''),
				version: cur.version,
				versionCode: cur.versionCode,
				platform: (sys && sys.platform) || 'android',
				// 登录设备管理展示用的设备名称（型号），老客户端不发则为空，服务端会兜底
				deviceName: String((sys && (sys.model || sys.brand)) || '').slice(0, 60)
			},
			timeout: 8000
		});
		const body = parseJsonBody(res && res.data);
		// 该设备被「登录设备管理」移除：清登录态并回登录页
		if (body && body.kicked) {
			handleDeviceKicked();
			return { configured: true, kicked: true, totalUsers: null, todayActive: null, banned: false, isAdmin: false };
		}
		// 必须同时满足 HTTP 200 且业务未失败，否则 429/500 的错误体会把缓存洗成空值，
		// 导致管理员入口消失、人数统计变空长达一个节流周期
		const isOk = !!(res && res.statusCode === 200 && body && body.ok !== false);
		if (isOk) {
			const banInfo = {
				banned: !!body.banned,
				reason: String(body.banReason || '违反应用使用规定'),
				expireAt: body.banExpireAt || null,
				contact: String(body.contact || '请联系管理员申诉')
			};
			const stats = {
				configured: true,
				totalUsers: body.totalUsers !== undefined ? Number(body.totalUsers) : null,
				todayActive: body.todayActive !== undefined ? Number(body.todayActive) : null,
				banned: banInfo.banned,
				banInfo,
				isAdmin: !!body.isAdmin,
				adminRole: String(body.adminRole || ''),   // 'super' | 'admin' | ''
				updatedAt: Date.now()
			};
			uni.setStorageSync(STORAGE_STATS_CACHE, stats);
			uni.setStorageSync(STORAGE_BAN_STATE, banInfo);
			uni.setStorageSync(STORAGE_STATS_LAST_REPORT, Date.now());
			// 白名单学号：服务端直接下发短期会话，控制台免密
			// 必须把服务端给的 TTL 一起存下，否则默认 6 小时会提前作废 168 小时的会话
			if (body.adminSession) saveAdminSession(body.adminSession, body.adminSessionTtl);
			// 管理员定向推送的更新，等 App.vue 弹窗
			if (body.pendingUpdate) savePendingUpdate(body.pendingUpdate);
			// 公告 / 私信入队，等 App.vue 逐条弹
			if (body.pendingMessages) enqueuePendingMessages(body.pendingMessages);

			if (enforceBanRedirect && banInfo.banned) {
				redirectToBannedPage(banInfo);
			}
			return stats;
		}
	} catch (e) {}

	return cached || { configured: true, totalUsers: null, todayActive: null, banned: false, isAdmin: false };
}

export function redirectToBannedPage(banInfo) {
	try {
		if (banInfo) uni.setStorageSync(STORAGE_BAN_STATE, banInfo);
		const pages = getCurrentPages();
		const curRoute = pages && pages.length > 0 ? pages[pages.length - 1].route : '';
		if (curRoute === 'pages/banned/banned') return;
		uni.reLaunch({ url: '/pages/banned/banned' });
	} catch (e) {}
}

/** 该设备已被移出登录设备列表：清掉本地登录态并回到登录页 */
function handleDeviceKicked() {
	try {
		[
			'isDemoMode', 'isLogin', 'authToken', 'sessionCookie', 'umpToken', 'umpTokenExpireAt', 'pcUmpToken', 'pcUmpTokenExpireAt',
			'secondClassToken', 'secondClassCache', 'xgJudgeCache', 'billCache',
			'xgLeaveCache', 'xgHolidayCache', 'examScheduleCache', 'myCourses',
			'userName', 'className', 'majorName', 'stuId', 'pwdCipher',
			'myDormRoom', 'myDormPwd', 'myPhone', 'hz_user_session', 'hz_user_session_meta',
			'hz_admin_token', 'hz_admin_session', 'hz_usage_stats_cache'
		].forEach((k) => uni.removeStorageSync(k));
		const pages = getCurrentPages();
		const cur = pages && pages.length > 0 ? pages[pages.length - 1].route : '';
		if (cur !== 'pages/login/login') {
			uni.showToast({ title: '该设备已被移出登录设备列表，请重新登录', icon: 'none', duration: 2600 });
			setTimeout(() => { try { uni.reLaunch({ url: '/pages/login/login' }); } catch (e) {} }, 600);
		}
	} catch (e) {}
}

/** 管理员通用请求封装 */
async function adminRequest(path, method = 'GET', data = null, adminToken = '', extraHeaders = {}) {
	const base = getBaseUrl();
	if (!base) throw new Error('尚未配置云服务器地址（utils/appMeta.js）');
	const token = (adminToken || getAdminCredential()).trim();
	if (!token) throw new Error('请先输入管理员密钥');

	const res = await uni.request({
		url: `${base}${path}`,
		method,
		header: {
			'Content-Type': 'application/json',
			'X-Admin-Token': token,
			'X-Device-Id': getOrCreateAnonDeviceId(),
			...extraHeaders
		},
		data: method === 'GET' ? undefined : (data || {}),
		timeout: 10000
	});
	const body = parseJsonBody(res && res.data);
	if (res.statusCode === 401) {
		clearAdminCredential();
		throw new Error((body && body.message) || '管理员密钥已失效，请重新输入');
	}
	if (res.statusCode === 403) {
		throw new Error((body && body.message) || '无权限执行此操作');
	}
	if (res.statusCode < 200 || res.statusCode >= 300 || (body && body.ok === false)) {
		throw new Error((body && body.message) || `请求失败 (${res.statusCode})`);
	}
	return body || {};
}

/** 3. 管理员总览：GET /api/v1/admin/overview */
export function adminFetchOverview(adminToken) {
	return adminRequest('/api/v1/admin/overview', 'GET', null, adminToken);
}

/** 4. 管理员封禁：POST /api/v1/admin/ban */
export function adminBanUser({ stuId = '', deviceId = '', reason = '', expireHours = 0 }, adminToken) {
	return adminRequest('/api/v1/admin/ban', 'POST', { stuId, deviceId, reason, expireHours }, adminToken);
}

/** 5. 管理员解封：POST /api/v1/admin/unban */
export function adminUnbanUser({ id = '', stuId = '', deviceId = '' }, adminToken) {
	return adminRequest('/api/v1/admin/unban', 'POST', { id, stuId, deviceId }, adminToken);
}

/** 6. 管理员发布新版本：POST /api/v1/admin/release（需额外发布密钥） */
export function adminPublishRelease({ version, versionCode, type = 'wgt', url, force = false, notes = '', releaseToken = '', sha256 = '' }, adminToken) {
	const extra = releaseToken ? { 'X-Release-Token': String(releaseToken).trim() } : {};
	return adminRequest('/api/v1/admin/release', 'POST', { version, versionCode: Number(versionCode), type, url, force: !!force, notes, releaseToken: String(releaseToken || '').trim(), sha256 }, adminToken, extra);
}

/* ---------------- 管理员扩展接口（App 内控制台其余页签用） ---------------- */

/** 设备列表 */
export function adminFetchUsers(options, adminToken) {
	const o = options || {};
	return adminRequest(
		`/api/v1/admin/users?page=${o.page || 1}&size=${o.size || 20}&q=${encodeURIComponent(o.q || '')}`,
		'GET', null, adminToken
	);
}

/** 用户名单（按学号聚合） */
export function adminFetchPeople(options, adminToken) {
	const o = options || {};
	return adminRequest(
		`/api/v1/admin/people?page=${o.page || 1}&size=${o.size || 20}&q=${encodeURIComponent(o.q || '')}`,
		'GET', null, adminToken
	);
}

/** 消息历史 */
export function adminFetchMessages(limit, adminToken) {
	return adminRequest(`/api/v1/admin/messages?limit=${limit || 20}`, 'GET', null, adminToken);
}

/** 发送全员公告 / 定向私信 */
export function adminSendMessage(payload, adminToken) {
	return adminRequest('/api/v1/admin/messages', 'POST', payload, adminToken);
}

/** 撤回消息 */
export function adminRevokeMessage(id, adminToken) {
	return adminRequest('/api/v1/admin/messages/revoke', 'POST', { id }, adminToken);
}

/** 用户回复列表 */
export function adminFetchReplies(options, adminToken) {
	const o = options || {};
	const q = o.msgId ? `&msgId=${o.msgId}` : '';
	return adminRequest(`/api/v1/admin/messages/replies?limit=${o.limit || 20}${q}`, 'GET', null, adminToken);
}

/** 标记回复已读：{ id } 或 { all: true } */
export function adminMarkRepliesRead(payload, adminToken) {
	return adminRequest('/api/v1/admin/messages/replies/read', 'POST', payload, adminToken);
}

/**
 * 定向推送更新。
 * 只给 deviceId / stuId → 推线上最新版；
 * 同时给 version + versionCode + url → 推指定的包（上传后不 release，只给特定设备，
 * 其他人完全无感知，用于「只推给管理员」）。
 */
export function adminPushUpdate(payload, adminToken) {
	return adminRequest('/api/v1/admin/push', 'POST', payload, adminToken);
}

/** 安全守护面板 */
export function adminFetchRisk(limit, adminToken) {
	return adminRequest(`/api/v1/admin/risk?limit=${limit || 20}`, 'GET', null, adminToken);
}

/** 解除风控封禁 */
export function adminRiskUnblock(id, adminToken) {
	return adminRequest('/api/v1/admin/risk/unblock', 'POST', { id }, adminToken);
}

/* ---------------- 公开聊天板块 ---------------- */

/**
 * 拉取公开聊天。
 *   fetchChatMessages({ limit: 30 })              首屏最新
 *   fetchChatMessages({ since: 120, limit: 30 })  增量（比 120 新的）
 *   fetchChatMessages({ before: 80, limit: 30 })  翻历史（比 80 旧的）
 */
export function fetchChatMessages(options) {
	const o = options || {};
	const base = getBaseUrl();
	if (!base) return Promise.reject(new Error('尚未配置云服务器地址'));
	const q = [];
	if (o.since) q.push('since=' + Number(o.since));
	if (o.before) q.push('before=' + Number(o.before));
	q.push('limit=' + (o.limit || 30));
	q.push('deviceId=' + encodeURIComponent(getOrCreateAnonDeviceId()));
	// 禁言可能是按学号下的，带上 stuId 才能查到自己的禁言状态
	let selfStuId = '';
	try {
		selfStuId = String(uni.getStorageSync('stuId') || '');
	} catch (e) {}
	if (selfStuId) q.push('stuId=' + encodeURIComponent(selfStuId));
	const admHdr = getAdminSessionHeader() || {};
	return new Promise((resolve, reject) => {
		uni.request({
			url: `${base}/api/v1/app/chat/list?${q.join('&')}`,
			method: 'GET',
			header: { ...admHdr },
			timeout: 12000,
			success: (res) => {
				const body = parseJsonBody(res && res.data);
				if (res.statusCode === 200 && body && body.ok) {
					resolve(body);
					return;
				}
				reject(new Error((body && body.message) || `拉取失败 (${res.statusCode})`));
			},
			fail: () => reject(new Error('网络异常，请检查网络'))
		});
	});
}

/** 发一条公开聊天（支持文字、图片、匿名与引用回复） */
export function sendChatMessage(content, imageUrl = '', anonymous = false, quote = null) {
	// 走 communityRequest：自动带 X-User-Session、会话失效自动重签重试
	const text = String(content === undefined || content === null ? '' : content).trim();
	const img = String(imageUrl || '').trim();
	if (!text && !img) return Promise.reject(new Error('内容和图片不能同时为空'));
	if (text.length > 300) return Promise.reject(new Error('内容不能超过 300 字'));
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/send', 'POST', {
		deviceId: me.deviceId,
		stuId: me.stuId,
		userName: me.userName,
		className: me.className,
		content: text,
		imageUrl: img,
		anonymous: !!anonymous,
		quoteId: quote && quote.id ? Number(quote.id) : 0
	});
}

/** 删除自己发的聊天（别人的删不掉，服务端返回 404） */
export function removeChatMessage(id) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/remove', 'POST', {
		id: Number(id),
		deviceId: me.deviceId,
		stuId: me.stuId
	});
}

/** 2 分钟内撤回自己发的热聊消息 */
export function recallChatMessage(id) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/recall', 'POST', {
		id: Number(id),
		deviceId: me.deviceId,
		stuId: me.stuId
	});
}

/* ---------------- 聊天板内管理（管理员，用 adminSession 鉴权） ---------------- */

function getAdminSessionHeader() {
	const cred = String(getAdminCredential() || '').trim();
	if (!cred) return null;
	// 心跳签发的 session 形如 v1.<expMs>.<deviceB64>.<stuB64>.<sigB64>
	if (/^v1\.\d+\./.test(cred)) return { 'X-Admin-Session': cred };
	// 用户手输的管理员密钥：走 X-Admin-Token
	return { 'X-Admin-Token': cred };
}

function appAdminRequest(path, body) {
	const base = getBaseUrl();
	if (!base) return Promise.reject(new Error('尚未配置云服务器地址'));
	const headers = getAdminSessionHeader();
	if (!headers) {
		return Promise.reject(new Error('请先进入管理员控制台完成验证'));
	}
	return new Promise((resolve, reject) => {
		uni.request({
			url: `${base}${path}`,
			method: 'POST',
			header: { 'Content-Type': 'application/json', ...headers },
			data: body || {},
			timeout: 12000,
			success: (res) => {
				const b = parseJsonBody(res && res.data);
				if (res.statusCode === 200 && b && b.ok) {
					resolve(b);
					return;
				}
				reject(new Error((b && b.message) || `操作失败 (${res.statusCode})`));
			},
			fail: () => reject(new Error('网络异常'))
		});
	});
}

/** 管理员撤回任意消息 */
export function adminRevokeChat(id) {
	return appAdminRequest('/api/v1/app/chat/admin/revoke', { id: Number(id) });
}

/** 管理员禁言（按学号优先，否则按设备） */
export function adminMuteChatUser(options) {
	const o = options || {};
	return appAdminRequest('/api/v1/app/chat/admin/mute', {
		stuId: String(o.stuId || ''),
		deviceId: String(o.deviceId || ''),
		reason: String(o.reason || '违反聊天板规则'),
		hours: Number(o.hours) || 24
	});
}

/** 管理员封禁（全站，按学号优先） */
export function adminBanChatUser(options) {
	const o = options || {};
	return appAdminRequest('/api/v1/app/chat/admin/ban', {
		stuId: String(o.stuId || ''),
		deviceId: String(o.deviceId || ''),
		reason: String(o.reason || '违反聊天板规则'),
		hours: Number(o.hours) || 24
	});
}
/* ---------------- 聊天板 / 管理员（App 管理台用） ---------------- */

/** 管理台拉聊天板消息 */
export function adminFetchChat(options, adminToken) {
	const o = options || {};
	return adminRequest(
		`/api/v1/admin/chat?limit=${o.limit || 30}&page=${o.page || 1}&q=${encodeURIComponent(o.q || '')}`,
		'GET', null, adminToken
	);
}

/** 管理台撤回聊天消息 */
export function adminDeleteChat(id, adminToken) {
	return adminRequest('/api/v1/admin/chat/delete', 'POST', { id }, adminToken);
}

/** 禁言列表 */
export function adminFetchMutes(limit, adminToken) {
	return adminRequest(`/api/v1/admin/chat/mutes?limit=${limit || 100}`, 'GET', null, adminToken);
}

/** 解除禁言 */
export function adminUnmuteChat(id, adminToken) {
	return adminRequest('/api/v1/admin/chat/unmute', 'POST', { id }, adminToken);
}

/** 管理员名单 */
export function adminFetchAdmins(adminToken) {
	return adminRequest('/api/v1/admin/admins', 'GET', null, adminToken);
}

/** 添加管理员 */
export function adminAddAdmin(stuId, note, adminToken) {
	return adminRequest('/api/v1/admin/admins/add', 'POST', { stuId, note }, adminToken);
}

/** 移除管理员 */
export function adminRemoveAdmin(stuId, adminToken) {
	return adminRequest('/api/v1/admin/admins/remove', 'POST', { stuId }, adminToken);
}

/** 超管专属：封禁或解封指定私信会话 */
export function adminFreezeDmRoom({ roomId, frozen = true, reason = '' }, adminToken) {
	return adminRequest('/api/v1/admin/dm/freeze', 'POST', {
		roomId: Number(roomId),
		frozen: !!frozen,
		reason: String(reason || '').trim()
	}, adminToken);
}

/* ---------------- 校园发帖广场 + 强制 20280001 三人群私信 ---------------- */

function getSelfIdentity() {
	let stuId = '';
	let userName = '';
	let className = '';
	try {
		stuId = String(uni.getStorageSync('stuId') || '').trim();
		userName = String(uni.getStorageSync('userName') || '').trim();
		className = String(uni.getStorageSync('className') || '').trim();
	} catch (e) {}
	return {
		deviceId: getOrCreateAnonDeviceId(),
		stuId,
		userName,
		className
	};
}


/* ---------------- 用户登录会话（X-User-Session） ---------------- */
let _userSessionInflight = null;
let _lastEnsureUserSessionTs = 0;

export function getUserSessionToken() {
	if (!getBaseUrl()) return '';
	try {
		const tok = String(uni.getStorageSync(STORAGE_USER_SESSION) || '').trim();
		const meta = uni.getStorageSync(STORAGE_USER_SESSION_META) || null;
		if (!tok || !meta) return '';
		if (String(meta.deviceId || '') !== getOrCreateAnonDeviceId()) return '';
		if (Number(meta.exp || 0) <= Date.now() + 60 * 1000) return '';
		return tok;
	} catch (e) {
		return '';
	}
}

export function clearUserSession() {
	try { uni.removeStorageSync(STORAGE_USER_SESSION); uni.removeStorageSync(STORAGE_USER_SESSION_META); } catch (e) {}
}

/**
 * 用学校令牌向自己的服务端换取登录会话（服务端会向学校接口验证 staffcode）。
 * 成功后更新本机 stuId/userName/className 为学校验证过的值。
 */
export async function ensureUserSession(force = false) {
	const base = getBaseUrl();
	if (!base) return '';
	if (!force) {
		const ok = getUserSessionToken();
		if (ok) return ok;
	}
	const token = String(uni.getStorageSync('pcUmpToken') || '').trim() || String(uni.getStorageSync('umpToken') || '').trim();
	if (!token) return '';
	if (_userSessionInflight) return _userSessionInflight;
	const dev = getOrCreateAnonDeviceId();
	const p = new Promise((resolve) => {
		try {
			uni.request({
				url: `${base}/api/v1/app/session`,
				method: 'POST',
				header: { 'Content-Type': 'application/json' },
				data: {
					deviceId: dev,
					token,
					authToken: String(uni.getStorageSync('authToken') || ''),
					sessionCookie: String(uni.getStorageSync('sessionCookie') || '').slice(0, 900)
				},
				timeout: 15000,
				success: (res) => {
					const body = parseJsonBody(res && res.data) || {};
					if (res && res.statusCode === 200 && body.ok && body.session) {
						uni.setStorageSync(STORAGE_USER_SESSION, body.session);
						uni.setStorageSync(STORAGE_USER_SESSION_META, { deviceId: dev, stuId: body.stuId || '', exp: Number(body.expiresAt) || 0 });
						if (body.stuId) uni.setStorageSync('stuId', body.stuId);
						if (body.userName) uni.setStorageSync('userName', body.userName);
						if (body.className) uni.setStorageSync('className', body.className);
						resolve(body.session);
						return;
					}
					resolve('');
				},
				fail: () => resolve('')
			});
		} catch (e) {
			resolve('');
		}
	});
	_userSessionInflight = p.then((r) => { _userSessionInflight = null; return r; }, () => { _userSessionInflight = null; return ''; });
	return _userSessionInflight;
}

/** 没有有效会话时才尝试换一次（带 30s 冷却，避免反复打学校接口） */
export async function ensureUserSessionIfNeeded() {
	const ok = getUserSessionToken();
	if (ok) return ok;
	const now = Date.now();
	if (now - _lastEnsureUserSessionTs < 30 * 1000) return '';
	_lastEnsureUserSessionTs = now;
	try { return await ensureUserSession(false); } catch (e) { return ''; }
}

async function communityRequest(path, method = 'GET', data = null, withAdminHeader = false, _retry = 0) {
	const base = getBaseUrl();
	if (!base) throw new Error('尚未配置云服务器地址');
	// 受保护接口需要 X-User-Session：没有或已过期时先用学校令牌换一次
	if (!getUserSessionToken()) {
		try { await ensureUserSessionIfNeeded(); } catch (e) {}
	}
	if (!_cachedAppVersion) {
		try { await getCurrentAppVersion(); } catch (e) {}
	}
	const headers = {
		'Content-Type': 'application/json',
		'X-Device-Id': getOrCreateAnonDeviceId()
	};
	if (_cachedAppVersion && _cachedAppVersion.versionCode) {
		headers['X-App-Version-Code'] = String(_cachedAppVersion.versionCode);
	}
	const _usTok = getUserSessionToken();
	if (_usTok) headers['X-User-Session'] = _usTok;
	if (withAdminHeader) {
		const ah = getAdminSessionHeader();
		if (ah) Object.assign(headers, ah);
	}
	return new Promise((resolve, reject) => {
		uni.request({
			url: `${base}${path}`,
			method,
			header: headers,
			data: method === 'GET' ? undefined : (data || {}),
			timeout: 12000,
			success: (res) => {
				const body = parseJsonBody(res && res.data);
				if (res.statusCode === 200 && body && body.ok) {
					resolve(body);
					return;
				}
				// 会话失效（换密钥 / 过期 / 被服务端作废）：清掉旧会话，用学校令牌重签一次后重试
				const msg = (body && body.message) || '';
				if (res.statusCode === 401 && /登录会话/.test(msg)) {
					if (uni.getStorageSync('isDemoMode')) {
						reject(new Error('演示账号仅支持本地体验，参与社区互动请用真实学号登录'));
						return;
					}
					if (_retry < 1) {
						clearUserSession();
						ensureUserSession(true).then((tok) => {
							if (!tok) { reject(new Error(msg)); return; }
							communityRequest(path, method, data, withAdminHeader, _retry + 1).then(resolve, reject);
						}, () => reject(new Error(msg)));
						return;
					}
				}
				reject(new Error(msg || `请求失败 (${res.statusCode})`));
			},
			fail: () => reject(new Error('网络异常，请检查网络'))
		});
	});
}

export function fetchPosts(options) {
	const o = options || {};
	const me = getSelfIdentity();
	const q = ['limit=' + (o.limit || 20)];
	if (o.mine) q.push('mine=1');
	if (o.fav) q.push('fav=1');
	if (o.tag && o.tag !== '全部') q.push('tag=' + encodeURIComponent(o.tag));
	if (o.sort) q.push('sort=' + encodeURIComponent(o.sort));
	if (o.offset) q.push('offset=' + Number(o.offset));
	if (o.before) q.push('before=' + Number(o.before));
	q.push('deviceId=' + encodeURIComponent(me.deviceId));
	if (me.stuId) q.push('stuId=' + encodeURIComponent(me.stuId));
	return communityRequest(`/api/v1/app/chat/posts/list?${q.join('&')}`, 'GET', null, !!getAdminSessionHeader());
}

export function fetchPostDetail(postId) {
	const me = getSelfIdentity();
	const q = ['postId=' + Number(postId), 'deviceId=' + encodeURIComponent(me.deviceId)];
	if (me.stuId) q.push('stuId=' + encodeURIComponent(me.stuId));
	return communityRequest(`/api/v1/app/chat/posts/detail?${q.join('&')}`, 'GET', null, !!getAdminSessionHeader());
}

export function resolvePostStatus(id, resolved = true) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/resolve', 'POST', {
		id: Number(id),
		resolved: !!resolved,
		deviceId: me.deviceId,
		stuId: me.stuId
	});
}

export function createPost({ tag = '日常', title = '', content = '', images = [], anonymous = false }) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/create', 'POST', {
		...me,
		tag,
		title: String(title || '').trim(),
		content: String(content || '').trim(),
		images: Array.isArray(images) ? images.slice(0, 4) : [],
		anonymous: !!anonymous
	});
}

export async function uploadPostImage(filePath) {
	const base = getBaseUrl();
	if (!base) throw new Error('尚未配置云服务器地址');
	try { if (!getUserSessionToken()) await ensureUserSessionIfNeeded(); } catch (e) {}
	if (!_cachedAppVersion) {
		try { await getCurrentAppVersion(); } catch (e) {}
	}
	const me = getSelfIdentity();
	const _usTok = getUserSessionToken();
	const uploadHeaders = {
		'X-Stu-Id': me.stuId || '',
		'X-Device-Id': me.deviceId || '',
		'X-User-Session': _usTok || ''
	};
	if (_cachedAppVersion && _cachedAppVersion.versionCode) {
		uploadHeaders['X-App-Version-Code'] = String(_cachedAppVersion.versionCode);
	}
	return new Promise((resolve, reject) => {
		uni.uploadFile({
			url: `${base}/api/v1/app/chat/posts/upload`,
			filePath,
			name: 'file',
			header: uploadHeaders,
			timeout: 25000,
			success: (res) => {
				const body = parseJsonBody(res && res.data);
				if (res.statusCode === 200 && body && body.ok && body.url) {
					resolve(body);
					return;
				}
				reject(new Error((body && body.message) || `图片上传失败 (${res.statusCode})`));
			},
			fail: () => reject(new Error('网络异常，图片上传失败'))
		});
	});
}

export function togglePostLike(postId) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/like', 'POST', {
		postId: Number(postId),
		deviceId: me.deviceId,
		stuId: me.stuId
	});
}

export function togglePostFavorite(postId) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/favorite', 'POST', {
		postId: Number(postId),
		deviceId: me.deviceId,
		stuId: me.stuId
	});
}

export function fetchPostComments(postId, limit = 60) {
	const me = getSelfIdentity();
	const q = [
		'postId=' + Number(postId),
		'limit=' + Number(limit),
		'deviceId=' + encodeURIComponent(me.deviceId)
	];
	if (me.stuId) q.push('stuId=' + encodeURIComponent(me.stuId));
	return communityRequest(`/api/v1/app/chat/posts/comments?${q.join('&')}`, 'GET', null, !!getAdminSessionHeader());
}

export function createPostComment(postId, content, replyTo = null, anonymous = false) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/comment', 'POST', {
		...me,
		postId: Number(postId),
		content: String(content || '').trim(),
		replyToId: replyTo && replyTo.id ? Number(replyTo.id) : 0,
		replyToStuId: replyTo && replyTo.stuId ? String(replyTo.stuId) : '',
		replyToName: replyTo && replyTo.name ? String(replyTo.name) : '',
		anonymous: !!anonymous
	});
}

export function pinPost(id, pinned = true) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/pin', 'POST', {
		id: Number(id),
		pinned: !!pinned,
		deviceId: me.deviceId,
		stuId: me.stuId
	}, true);
}

export function removePost(id, asAdmin = false) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/remove', 'POST', {
		id: Number(id),
		deviceId: me.deviceId,
		stuId: me.stuId
	}, asAdmin);
}

export function removePostComment(id, asAdmin = false) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/posts/comment/remove', 'POST', {
		id: Number(id),
		deviceId: me.deviceId,
		stuId: me.stuId
	}, asAdmin);
}

export function searchDmUsers(q = '') {
	const me = getSelfIdentity();
	const qs = ['q=' + encodeURIComponent(String(q || '').trim())];
	if (me.stuId) qs.push('stuId=' + encodeURIComponent(me.stuId));
	return communityRequest(`/api/v1/app/chat/dm/users?${qs.join('&')}`, 'GET');
}

export function fetchDmRooms() {
	const me = getSelfIdentity();
	return communityRequest(`/api/v1/app/chat/dm/rooms?stuId=${encodeURIComponent(me.stuId)}&deviceId=${encodeURIComponent(me.deviceId)}`, 'GET');
}

export function openDmRoom({ targetStuId, targetName = '' }) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/dm/open', 'POST', {
		deviceId: me.deviceId,
		stuId: me.stuId,
		userName: me.userName,
		targetStuId: String(targetStuId || '').trim(),
		targetName: String(targetName || '').trim()
	});
}

export function fetchDmMessages({ roomId, since = 0, before = 0, limit = 40 }) {
	const me = getSelfIdentity();
	const q = [
		'roomId=' + Number(roomId),
		'stuId=' + encodeURIComponent(me.stuId),
		'deviceId=' + encodeURIComponent(me.deviceId),
		'limit=' + Number(limit)
	];
	if (since) q.push('since=' + Number(since));
	if (before) q.push('before=' + Number(before));
	return communityRequest(`/api/v1/app/chat/dm/messages?${q.join('&')}`, 'GET');
}

export function sendDmMessage(roomId, content, imageUrl = '') {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/dm/send', 'POST', {
		...me,
		roomId: Number(roomId),
		content: String(content || '').trim(),
		imageUrl: String(imageUrl || '').trim()
	});
}

export function recallDmMessage(roomId, id) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/dm/recall', 'POST', {
		roomId: Number(roomId),
		id: Number(id),
		deviceId: me.deviceId,
		stuId: me.stuId
	});
}

export function markDmRead(roomId, lastReadId = 0) {
	const me = getSelfIdentity();
	if (!me.stuId) return Promise.resolve({ ok: true });
	return communityRequest('/api/v1/app/chat/dm/read', 'POST', {
		roomId: Number(roomId),
		stuId: me.stuId,
		lastReadId: Number(lastReadId) || 0
	});
}

let _cachedDmUnread = 0;

export function getCachedDmUnread() {
	return _cachedDmUnread;
}

export function setCachedDmUnread(count) {
	const next = Math.max(0, Number(count) || 0);
	_cachedDmUnread = next;
	try { uni.$emit('hz_dm_unread', next); } catch (e) {}
}

export function fetchDmUnread() {
	const me = getSelfIdentity();
	if (!me.stuId) {
		setCachedDmUnread(0);
		return Promise.resolve({ ok: true, totalUnread: 0, latestMsgId: 0, latestRoomId: 0, latestSender: '', latestPreview: '' });
	}
	return communityRequest(`/api/v1/app/chat/dm/unread?stuId=${encodeURIComponent(me.stuId)}&deviceId=${encodeURIComponent(me.deviceId)}`, 'GET').then((res) => {
		setCachedDmUnread(res && res.totalUnread ? res.totalUnread : 0);
		return res;
	});
}

export function reportCommunityContent({ targetType, targetId = 0, targetStuId = '', targetPreview = '', reason = '', detail = '' }) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/report', 'POST', {
		targetType,
		targetId: Number(targetId) || 0,
		targetStuId: String(targetStuId || ''),
		targetPreview: String(targetPreview || '').slice(0, 240),
		reason: String(reason || '').trim(),
		detail: String(detail || '').trim(),
		deviceId: me.deviceId,
		stuId: me.stuId,
		userName: me.userName
	});
}

export function fetchBlockedUsers() {
	const me = getSelfIdentity();
	if (!me.stuId) return Promise.resolve({ ok: true, blocks: [] });
	return communityRequest(`/api/v1/app/chat/blocks?stuId=${encodeURIComponent(me.stuId)}`, 'GET');
}

export function toggleBlockUser({ targetStuId, targetName = '', action = 'block' }) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/block', 'POST', {
		stuId: me.stuId,
		targetStuId: String(targetStuId || '').trim(),
		targetName: String(targetName || '').trim(),
		action
	});
}

export function fetchFriendsData() {
	const me = getSelfIdentity();
	if (!me.stuId) {
		return Promise.resolve({ ok: true, friends: [], pendingIncoming: [], pendingOutgoing: [], pendingCount: 0 });
	}
	return communityRequest(`/api/v1/app/chat/friends/list?stuId=${encodeURIComponent(me.stuId)}`, 'GET');
}

export function sendFriendRequest({ targetStuId, targetName = '', note = '' }) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/friends/request', 'POST', {
		deviceId: me.deviceId,
		stuId: me.stuId,
		targetStuId: String(targetStuId || '').trim(),
		targetName: String(targetName || '').trim(),
		note: String(note || '').trim().slice(0, 60)
	});
}

export function respondFriendRequest({ requestId, action = 'accept' }) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/friends/respond', 'POST', {
		stuId: me.stuId,
		requestId: Number(requestId) || 0,
		action
	});
}

export function removeFriend(targetStuId) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/friends/remove', 'POST', {
		stuId: me.stuId,
		targetStuId: String(targetStuId || '').trim()
	});
}

export function fetchDmPrivacy() {
	const me = getSelfIdentity();
	if (!me.stuId) return Promise.resolve({ ok: true, dmFriendsOnly: false });
	return communityRequest(`/api/v1/app/chat/dm/privacy?stuId=${encodeURIComponent(me.stuId)}`, 'GET');
}

export function setDmPrivacy(dmFriendsOnly) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/chat/dm/privacy', 'POST', {
		stuId: me.stuId,
		dmFriendsOnly: !!dmFriendsOnly
	});
}

/** 同步用户自定义头像到云端（支持传入本地路径自动上传，或已上传的远程 URL） */
export async function syncUserAvatar(filePathOrUrl) {
	const src = String(filePathOrUrl || '').trim();
	const me = getSelfIdentity();
	if (!src) {
		return communityRequest('/api/v1/app/user/avatar', 'POST', { ...me, avatarUrl: '' });
	}
	let remoteUrl = src;
	if (!/^https?:\/\//i.test(src) && !src.startsWith('/api/v1/app/chat/media/')) {
		const up = await uploadPostImage(src);
		remoteUrl = up && up.url ? up.url : '';
	}
	if (!remoteUrl) throw new Error('头像上传失败');
	const res = await communityRequest('/api/v1/app/user/avatar', 'POST', {
		...me,
		avatarUrl: remoteUrl
	});
	try {
		uni.setStorageSync('userAvatarRemote', (res && res.avatarUrl) || remoteUrl);
		uni.setStorageSync('userAvatarSyncedSrc', src);
	} catch (e) {}
	return res;
}

/** 管理员信箱：拉取社区举报/违规处理工单（校验管理员设备绑定或会话） */
export function fetchAdminInboxReports(status = '', limit = 50) {
	const me = getSelfIdentity();
	const q = [
		'status=' + encodeURIComponent(String(status || '')),
		'limit=' + Number(limit || 50),
		'deviceId=' + encodeURIComponent(me.deviceId)
	];
	if (me.stuId) q.push('stuId=' + encodeURIComponent(me.stuId));
	return communityRequest(`/api/v1/admin/reports?${q.join('&')}`, 'GET', null, true);
}

/** 管理员信箱：一键处置违规（delete / mute / ban / ignore / resolve） */
export function resolveAdminInboxReport({ id, action = 'resolve', hours = 24 }) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/admin/reports/resolve', 'POST', {
		id: Number(id),
		action,
		hours: Number(hours) || 24,
		status: action === 'ignore' ? 'ignored' : 'resolved',
		deviceId: me.deviceId,
		stuId: me.stuId
	}, true);
}

/** 社区互动提醒：拉取赞 / 评论 / 回复通知 */
export function fetchCommunityNotifications(limit = 40) {
	const me = getSelfIdentity();
	if (!me.stuId) return Promise.resolve({ ok: true, unreadCount: 0, notifications: [] });
	return communityRequest(`/api/v1/app/chat/notifications?stuId=${encodeURIComponent(me.stuId)}&limit=${Number(limit || 40)}`, 'GET');
}

/** 社区互动提醒：标记已读（不传 id 为全部已读） */
export function markCommunityNotificationsRead(id = 0) {
	const me = getSelfIdentity();
	if (!me.stuId) return Promise.resolve({ ok: true, unreadCount: 0 });
	return communityRequest('/api/v1/app/chat/notifications/read', 'POST', {
		stuId: me.stuId,
		id: Number(id) || 0
	});
}


/* ---------------- 登录设备管理（QQ 风格） ---------------- */

/** 登录设备列表 */
export function fetchLoginDevices() {
	const me = getSelfIdentity();
	return communityRequest(`/api/v1/app/devices?stuId=${encodeURIComponent(me.stuId)}&deviceId=${encodeURIComponent(me.deviceId)}`, 'GET');
}

/** 移除某台登录设备（对方下次心跳将被强制退出登录） */
export function removeLoginDevice(targetDeviceId) {
	const me = getSelfIdentity();
	return communityRequest('/api/v1/app/devices/remove', 'POST', {
		stuId: me.stuId,
		deviceId: me.deviceId,
		targetDeviceId: String(targetDeviceId || '')
	});
}
