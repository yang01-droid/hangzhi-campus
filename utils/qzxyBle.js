/**
 * 趣智校园 V3 接口与蓝牙水表 BLE GATT 控制器（适配 uni-app Android/iOS）
 * 协议与防踩坑流程参考开源项目 yehu-imei/linyu
 */

import {
	BLE_CMD,
	calcSmsSecret,
	cmdToWireBytes,
	decryptClDataToWriteBackHex,
	encryptQzxyPassword,
	formatMacColon,
	formatMacType,
	fromHex,
	macConnectAddress,
	macLookupVariants,
	normalizeMacPlain,
	parseDeviceQueryState,
	parseWireBytes,
	signFailOrder,
	signRateOrder,
	signRecharge,
	signUploadData,
	toHex
} from '@/utils/qzxyCrypto.js';

const BASE_URL = 'https://v3-api.china-qzxy.cn';
const QZXY_APP_VERSION = '6.5.31';
const QZXY_CONFIG_KEYS = 'module_list,advertise_type,question_list,service_phone_list,banner_list_app,activity_list_app,aliCard_popup_config';
const STORAGE_AUTH = 'qzxy_auth_v1';
const STORAGE_DEVICE = 'qzxy_bound_device_v1';
const STORAGE_ACTIVE = 'qzxy_active_session_v1';
const UPLOAD_OK_CODES = [0, 206, 209];

function sleep(ms) {
	return new Promise((r) => setTimeout(r, ms));
}

function encodeForm(obj) {
	return Object.keys(obj)
		.filter((k) => obj[k] !== undefined && obj[k] !== null)
		.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(obj[k]))}`)
		.join('&');
}

function parseResp(res) {
	const raw = res && res.data;
	if (!raw) return { success: false, errorCode: -1, errorMessage: '服务器无响应', data: null };
	if (typeof raw === 'string') {
		try { return JSON.parse(raw); } catch (e) { return { success: false, errorCode: -1, errorMessage: '响应解析失败', data: null }; }
	}
	return raw;
}

export function getSavedQzxyAuth() {
	try {
		const auth = uni.getStorageSync(STORAGE_AUTH);
		return auth && auth.loginCode ? auth : null;
	} catch (e) {
		return null;
	}
}

export function saveQzxyAuth(auth) {
	uni.setStorageSync(STORAGE_AUTH, auth);
}

export function clearQzxyAuth() {
	uni.removeStorageSync(STORAGE_AUTH);
	uni.removeStorageSync(STORAGE_ACTIVE);
}

export function getSavedShowerDevice() {
	try {
		const d = uni.getStorageSync(STORAGE_DEVICE);
		return d && (d.macAddress || d.connectMac) ? d : null;
	} catch (e) {
		return null;
	}
}

export function saveShowerDevice(device) {
	uni.setStorageSync(STORAGE_DEVICE, device);
}

export function clearShowerDevice() {
	uni.removeStorageSync(STORAGE_DEVICE);
}

export function getActiveShowerSession() {
	try {
		return uni.getStorageSync(STORAGE_ACTIVE) || null;
	} catch (e) {
		return null;
	}
}

export function saveActiveShowerSession(sess) {
	if (sess) uni.setStorageSync(STORAGE_ACTIVE, sess);
	else uni.removeStorageSync(STORAGE_ACTIVE);
}

function authParams(auth) {
	return {
		loginCode: String(auth.loginCode || ''),
		userId: String(auth.userId || ''),
		accountId: String(auth.accountId || ''),
		projectId: String(auth.projectId || ''),
		telephone: String(auth.telephone || ''),
		telPhone: String(auth.telephone || ''),
		phoneSystem: 'android',
		version: QZXY_APP_VERSION
	};
}

function authHeaders(auth, extra = {}) {
	const headers = {
		'User-Agent': 'okhttp/4.2.2',
		...extra
	};
	const pid = auth && auth.projectId ? String(auth.projectId).trim() : '';
	if (pid && pid !== '0') {
		headers['Config-Project'] = pid;
		headers['Config-Keys'] = QZXY_CONFIG_KEYS;
	}
	return headers;
}

function apiGet(path, params = {}, auth = null) {
	const merged = auth ? { ...authParams(auth), ...params } : params;
	const qs = encodeForm(merged);
	return new Promise((resolve, reject) => {
		uni.request({
			url: `${BASE_URL}${path}${qs ? '?' + qs : ''}`,
			method: 'GET',
			timeout: 12000,
			header: authHeaders(auth),
			success: (res) => resolve(parseResp(res)),
			fail: (err) => reject(new Error(err && err.errMsg ? err.errMsg : '网络请求失败'))
		});
	});
}

function apiPostForm(path, params = {}, auth = null) {
	const merged = auth ? { ...authParams(auth), ...params } : params;
	return new Promise((resolve, reject) => {
		uni.request({
			url: `${BASE_URL}${path}`,
			method: 'POST',
			timeout: 15000,
			header: authHeaders(auth, { 'Content-Type': 'application/x-www-form-urlencoded' }),
			data: encodeForm(merged),
			success: (res) => resolve(parseResp(res)),
			fail: (err) => reject(new Error(err && err.errMsg ? err.errMsg : '网络请求失败'))
		});
	});
}

function normalizeAuthPayload(data, fallbackPhone) {
	const ua = data.userAccount || {};
	return {
		loginCode: String(data.loginCode || ''),
		userId: String(data.userId || ua.userId || ''),
		accountId: String(ua.accountId || data.accountId || ''),
		projectId: String(ua.projectId || data.projectId || ''),
		telephone: String(data.telephone || fallbackPhone || ''),
		name: String(ua.name || data.name || '')
	};
}

// ==================== 1. 趣智校园账号与设备 HTTP 接口 ====================

export async function qzxyLoginPassword(telephone, password) {
	const phone = String(telephone || '').trim();
	const res = await apiPostForm('/user/login', {
		telephone: phone,
		password: encryptQzxyPassword(password),
		phoneSystem: 'android',
		type: 0,
		version: QZXY_APP_VERSION
	});
	if (!res.success || !res.data || !res.data.loginCode) {
		throw new Error(res.errorMessage || '登录失败，请检查手机号或密码');
	}
	const auth = normalizeAuthPayload(res.data, phone);
	saveQzxyAuth(auth);
	return auth;
}

export async function qzxySendSmsCode(telephone) {
	const phone = String(telephone || '').trim();
	if (!/^1[3-9]\d{9}$/.test(phone)) throw new Error('请输入 11 位正确手机号');
	const res = await apiGet('/user/verification/code/get', {
		telephone: phone,
		secret: calcSmsSecret(phone),
		typeId: 3,
		platform: 1
	});
	if (!res.success && Number(res.errorCode) !== 0) {
		throw new Error(res.errorMessage || '验证码发送失败');
	}
	return res;
}

export async function qzxyLoginSms(telephone, smsCode) {
	const phone = String(telephone || '').trim();
	const res = await apiPostForm('/user/registerAndLogin', {
		telephone: phone,
		smsCode: String(smsCode || '').trim(),
		type: 5,
		phoneSystem: 'android',
		version: QZXY_APP_VERSION
	});
	if (!res.success || !res.data || !res.data.loginCode) {
		throw new Error(res.errorMessage || '验证码登录失败');
	}
	const auth = normalizeAuthPayload(res.data, phone);
	saveQzxyAuth(auth);
	return auth;
}

export async function qzxyFetchWallet(auth) {
	const res = await apiGet('/account/wallet', {}, auth);
	if (!res.success || !res.data) {
		throw new Error(res.errorMessage || '查询余额失败');
	}
	const money = res.data.money !== undefined ? Number(res.data.money).toFixed(2) : '0.00';
	return {
		money,
		realMoney: Number(res.data.accountRealMoney || 0).toFixed(2),
		givenMoney: Number(res.data.accountGivenMoney || 0).toFixed(2)
	};
}

export async function qzxyFetchRechargePackages(auth) {
	const fallback = [10, 20, 30, 50, 100].map((v) => ({
		typeId: '',
		amount: String(v),
		givenMoney: '0'
	}));
	if (!auth || !auth.loginCode) return fallback;
	try {
		const res = await apiGet('/settlement/recharge/package/list', {}, auth);
		const raw = res && res.data;
		const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.data) ? raw.data : []);
		const parsed = list
			.map((item) => ({
				typeId: String(item.typeId || ''),
				amount: item.amount !== undefined && item.amount !== null ? String(item.amount) : '',
				givenMoney: item.givenMoney !== undefined && item.givenMoney !== null ? String(item.givenMoney) : '0'
			}))
			.filter((x) => x.amount && Number(x.amount) > 0);
		return parsed.length ? parsed : fallback;
	} catch (e) {
		return fallback;
	}
}

export async function qzxyCreateAlipayRechargeOrder(rechargeMoney, auth) {
	if (!auth || !auth.loginCode || !auth.telephone) {
		throw new Error('请先登录趣智校园账号');
	}
	const amtNum = Number(rechargeMoney);
	if (!amtNum || isNaN(amtNum) || amtNum <= 0) {
		throw new Error('请输入有效的充值金额');
	}
	const moneyStr = Number.isInteger(amtNum) ? String(amtNum) : amtNum.toFixed(2);
	const tel = String(auth.telephone).trim();
	const signature = signRecharge({
		loginCode: auth.loginCode,
		payWay: '2',
		rechargeMoney: moneyStr,
		telPhone: tel
	});
	const res = await apiPostForm('/settlement/alipay/recharge/balance', {
		payWay: '2',
		rechargeMoney: moneyStr,
		signature,
		telPhone: tel
	}, auth);
	if (!res || !res.success || !res.data || typeof res.data !== 'string') {
		const codeSuffix = res && res.errorCode !== undefined && res.errorCode !== null ? ` (${res.errorCode})` : '';
		throw new Error(((res && res.errorMessage) || '创建支付宝充值订单失败') + codeSuffix);
	}
	return res.data;
}

export async function qzxyFetchBillList(monthStr, auth) {
	const res = await apiGet('/order/query/account/bill/list', {
		month: monthStr,
		billRequestType: 2
	}, auth);
	if (!res.success || !Array.isArray(res.data)) {
		return [];
	}
	return res.data.map((entry, idx) => {
		const c = entry.consumeBillDTO || entry.rechargeBillDTO || entry;
		const isRecharge = !!entry.rechargeBillDTO || String(c.description || '').includes('充值');
		const rawMoney = c.consumeMoney !== undefined ? c.consumeMoney : (c.rechargeMoney !== undefined ? c.rechargeMoney : (c.money || '0.00'));
		const num = Number(rawMoney);
		const amount = isNaN(num) ? '0.00' : Math.abs(num).toFixed(2);
		return {
			id: String(c.orderId || c.id || `${monthStr}_${idx}`),
			date: String(c.consumeDate || c.rechargeDate || c.createTime || ''),
			amount,
			isRecharge,
			description: String(c.description || (isRecharge ? '钱包充值' : '热水消费'))
		};
	});
}

export async function qzxyLookupDeviceByMac(rawMac, auth) {
	const variants = macLookupVariants(rawMac);
	for (const candidate of variants) {
		try {
			const res = await apiGet('/device/info/mac', { macAddress: candidate }, auth);
			if (res && res.success && res.data && (res.data.deviceId || res.data.snCode)) {
				return {
					deviceId: String(res.data.deviceId || ''),
					deviceName: String(res.data.deviceName || '趣智热水器'),
					snCode: String(res.data.snCode || ''),
					macAddress: String(res.data.macAddress || candidate),
					realMac: String(res.data.realMac || ''),
					connectMac: formatMacColon(rawMac) || macConnectAddress(res.data.macAddress || candidate),
					bigTypeId: Number(res.data.bigTypeId || 0),
					smallTypeId: Number(res.data.smallTypeId || 0),
					withholdMoney: Number(res.data.withholdMoney || 0)
				};
			}
		} catch (e) {}
	}
	return null;
}

// ==================== 2. Android 运行时蓝牙权限申请 ====================

export function ensureBluetoothPermissions() {
	return new Promise((resolve) => {
		// #ifdef APP-PLUS
		if (plus.os.name !== 'Android') return resolve(true);
		try {
			const Build = plus.android.importClass('android.os.Build');
			const sdkInt = Build.VERSION.SDK_INT;
			const perms = sdkInt >= 31
				? [
					'android.permission.BLUETOOTH_SCAN',
					'android.permission.BLUETOOTH_CONNECT',
					'android.permission.ACCESS_FINE_LOCATION'
				]
				: [
					'android.permission.ACCESS_FINE_LOCATION',
					'android.permission.ACCESS_COARSE_LOCATION'
				];
			plus.android.requestPermissions(
				perms,
				(result) => {
					const ok = !result.deniedAlways || result.deniedAlways.length === 0;
					resolve(ok);
				},
				() => resolve(true)
			);
		} catch (e) {
			resolve(true);
		}
		// #endif
		// #ifndef APP-PLUS
		resolve(true);
		// #endif
	});
}

// ==================== 3. BLE GATT 蓝牙水表底层连接器 ====================

class QzxyBleClient {
	constructor() {
		this.deviceId = '';
		this.serviceId = '';
		this.notifyCharId = '';
		this.writeCharId = '';
		this.ready = false;
		this.rxBuf = [];
		this.incomingQueue = [];
		this.waiters = [];
		this._valueListenerBound = false;
	}

	async openAdapter() {
		await ensureBluetoothPermissions();
		return new Promise((resolve, reject) => {
			uni.openBluetoothAdapter({
				success: () => resolve(true),
				fail: (err) => {
					if (err && err.errCode === 10001) {
						reject(new Error('请先打开手机蓝牙'));
					} else {
						reject(new Error('蓝牙初始化失败，请确认已开启蓝牙与定位权限'));
					}
				}
			});
		});
	}

	_bindNotifyListener() {
		if (this._valueListenerBound) return;
		this._valueListenerBound = true;
		uni.onBLECharacteristicValueChange((res) => {
			if (!res || !res.value) return;
			const chunk = new Uint8Array(res.value);
			this._appendBytes(chunk);
		});
	}

	_appendBytes(chunk) {
		for (let i = 0; i < chunk.length; i++) {
			const b = chunk[i];
			this.rxBuf.push(b);
			if (b === 0x0a) {
				const wire = new Uint8Array(this.rxBuf);
				this.rxBuf = [];
				const parsed = parseWireBytes(wire);
				if (parsed) {
					this._dispatchFrame(parsed);
				}
			}
		}
	}

	_dispatchFrame(parsed) {
		for (let i = 0; i < this.waiters.length; i++) {
			const w = this.waiters[i];
			if (w.replyCmd === parsed.cmd) {
				this.waiters.splice(i, 1);
				clearTimeout(w.timer);
				w.resolve(parsed.payload);
				return;
			}
		}
		this.incomingQueue.push(parsed);
	}

	drainIncoming() {
		this.incomingQueue = [];
		this.rxBuf = [];
	}

	async connect(macOrId, timeoutMs = 12000) {
		await this.openAdapter();
		await this.disconnect();
		this._bindNotifyListener();

		const targetId = formatMacColon(macOrId) || String(macOrId);
		this.deviceId = targetId;

		// 1. 建立连接
		await new Promise((resolve, reject) => {
			let settled = false;
			const timer = setTimeout(() => {
				if (!settled) { settled = true; reject(new Error('蓝牙连接超时，请靠近水表重试')); }
			}, timeoutMs);
			uni.createBLEConnection({
				deviceId: targetId,
				timeout: timeoutMs,
				success: () => {
					if (!settled) { settled = true; clearTimeout(timer); resolve(); }
				},
				fail: (err) => {
					if (!settled) {
						settled = true;
						clearTimeout(timer);
						reject(new Error((err && err.errMsg) ? '蓝牙连接失败，请靠近水表重试' : '蓝牙连接失败'));
					}
				}
			});
		});

		// 等待安卓 GATT 服务表稳定
		await sleep(350);

		// 2. 发现 FF00 服务
		const services = await new Promise((resolve, reject) => {
			uni.getBLEDeviceServices({
				deviceId: targetId,
				success: (res) => resolve(res.services || []),
				fail: () => reject(new Error('获取蓝牙服务失败'))
			});
		});
		const svc = services.find((s) => String(s.uuid || '').toUpperCase().includes('FF00'));
		if (!svc) {
			await this.disconnect();
			throw new Error('该设备不含水控服务(FF00)，请确认是否选对水表');
		}
		this.serviceId = svc.uuid;

		// 3. 发现 FF01(Notify) & FF02(Write)
		const chars = await new Promise((resolve, reject) => {
			uni.getBLEDeviceCharacteristics({
				deviceId: targetId,
				serviceId: this.serviceId,
				success: (res) => resolve(res.characteristics || []),
				fail: () => reject(new Error('获取蓝牙特征失败'))
			});
		});
		const notifyC = chars.find((c) => String(c.uuid || '').toUpperCase().includes('FF01'));
		const writeC = chars.find((c) => String(c.uuid || '').toUpperCase().includes('FF02'));
		if (!notifyC || !writeC) {
			await this.disconnect();
			throw new Error('未找到水控读写特征(FF01/FF02)');
		}
		this.notifyCharId = notifyC.uuid;
		this.writeCharId = writeC.uuid;

		// 4. 开启通知
		await new Promise((resolve, reject) => {
			uni.notifyBLECharacteristicValueChange({
				deviceId: targetId,
				serviceId: this.serviceId,
				characteristicId: this.notifyCharId,
				state: true,
				success: () => resolve(),
				fail: () => reject(new Error('开启蓝牙通知失败'))
			});
		});

		await sleep(180);
		this.ready = true;
		return true;
	}

	async disconnect() {
		this.ready = false;
		const id = this.deviceId;
		this.deviceId = '';
		this.serviceId = '';
		this.notifyCharId = '';
		this.writeCharId = '';
		this.drainIncoming();
		while (this.waiters.length) {
			const w = this.waiters.shift();
			clearTimeout(w.timer);
			w.resolve(null);
		}
		if (id) {
			await new Promise((resolve) => {
				uni.closeBLEConnection({ deviceId: id, complete: () => resolve() });
			});
		}
	}

	async writeWire(wireBytes) {
		if (!this.ready || !this.deviceId) throw new Error('蓝牙未连接');
		const CHUNK = 20;
		for (let offset = 0; offset < wireBytes.length; offset += CHUNK) {
			const slice = wireBytes.slice(offset, Math.min(offset + CHUNK, wireBytes.length));
			await new Promise((resolve, reject) => {
				uni.writeBLECharacteristicValue({
					deviceId: this.deviceId,
					serviceId: this.serviceId,
					characteristicId: this.writeCharId,
					value: slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength),
					success: () => resolve(),
					fail: (err) => reject(new Error('蓝牙写入失败: ' + (err && err.errMsg ? err.errMsg : '')))
				});
			});
			if (offset + CHUNK < wireBytes.length) await sleep(25);
		}
	}

	async sendAndAwait(cmd, dataBytes, timeoutMs = 8000) {
		if (!this.ready) throw new Error('蓝牙未就绪');
		this.drainIncoming();
		const wire = cmdToWireBytes(cmd, dataBytes);

		const waitPromise = new Promise((resolve) => {
			const timer = setTimeout(() => {
				const idx = this.waiters.indexOf(entry);
				if (idx >= 0) this.waiters.splice(idx, 1);
				resolve(null);
			}, timeoutMs);
			const entry = { replyCmd: cmd, resolve, timer };
			this.waiters.push(entry);
		});

		await this.writeWire(wire);
		return await waitPromise;
	}

	async queryState() {
		const payload = await this.sendAndAwait(BLE_CMD.QUERY, new Uint8Array([0]), 8000);
		if (!payload) return null;
		return parseDeviceQueryState(payload);
	}

	async writeRate(downBytes) {
		const payload = await this.sendAndAwait(BLE_CMD.RATE, downBytes, 8000);
		return !!(payload && payload.length > 0 && payload[0] === 0x80);
	}

	async closeValve() {
		const payload = await this.sendAndAwait(BLE_CMD.CLOSE, new Uint8Array([0]), 8000);
		return !!(payload && payload.length > 0 && payload[0] === 0x80);
	}

	async collectConsumption() {
		return await this.sendAndAwait(BLE_CMD.COLLECT, new Uint8Array([0]), 8000);
	}

	async writeBack(backBytes) {
		const payload = await this.sendAndAwait(BLE_CMD.WRITE_BACK, backBytes, 8000);
		return !!(payload && payload.length > 0 && payload[0] === 0x80);
	}
}

export const bleClient = new QzxyBleClient();

// ==================== 4. 扫描附近蓝牙水表 ====================

let _scanListenerBound = false;
let _scanSeenMap = new Map();
let _activeScanCallback = null;

export async function startScanNearbyMeters(onDeviceFound) {
	await bleClient.openAdapter();
	_scanSeenMap = new Map();
	_activeScanCallback = onDeviceFound;

	if (!_scanListenerBound) {
		_scanListenerBound = true;
		uni.onBluetoothDeviceFound((res) => {
			if (!_activeScanCallback) return;
			const list = (res && res.devices) || [];
			list.forEach((dev) => {
				const id = dev.deviceId || '';
				if (!id) return;
				const name = String(dev.name || dev.localName || '').trim();
				const advUuids = (dev.advertisServiceUUIDs || []).map((u) => String(u).toUpperCase());
				const upperName = name.toUpperCase();
				const looksLikeMeter =
					upperName.includes('KLCX') ||
					upperName.includes('WATER') ||
					upperName.includes('QZ') ||
					advUuids.some((u) => u.includes('FF00'));
				if (!looksLikeMeter) return;

				const item = {
					deviceId: id,
					rawName: name || '未知蓝牙水表',
					rssi: typeof dev.RSSI === 'number' ? dev.RSSI : -99,
					looksLikeMeter
				};
				const prev = _scanSeenMap.get(id);
				if (!prev || Math.abs(prev.rssi - item.rssi) >= 4) {
					_scanSeenMap.set(id, item);
					_activeScanCallback(Array.from(_scanSeenMap.values()).sort((a, b) => b.rssi - a.rssi));
				}
			});
		});
	}

	await new Promise((resolve, reject) => {
		uni.startBluetoothDevicesDiscovery({
			allowDuplicatesKey: false,
			success: () => resolve(),
			fail: () => reject(new Error('启动蓝牙扫描失败，请确认已开启定位权限'))
		});
	});
}

export function stopScanNearbyMeters() {
	_activeScanCallback = null;
	try {
		uni.stopBluetoothDevicesDiscovery({});
	} catch (e) {}
}

// ==================== 5. 完整业务闭环：开阀 / 补结算 / 关阀结算 ====================

async function settlePendingInternal(st, auth, onStep) {
	if (onStep) onStep('正在采集水表消费数据...');
	const collectPayload = await bleClient.collectConsumption();
	if (!collectPayload || collectPayload.length < 42 || collectPayload[0] !== 0x80) {
		throw new Error('采集水表消费数据失败，请靠近水表重试');
	}

	const xfData = toHex(collectPayload).toLowerCase();
	const signature = signUploadData({
		loginCode: auth.loginCode,
		telephone: auth.telephone,
		xfData
	});

	if (onStep) onStep('正在上传账单结算...');
	const resp = await apiPostForm('/order/upload/bluetooth/data', {
		protocolType: st.protocolType,
		randomNumber: String(st.randomNumber).toLowerCase(),
		xfData,
		signature
	}, auth);

	if (!UPLOAD_OK_CODES.includes(Number(resp.errorCode)) || !resp.data) {
		throw new Error(resp.errorMessage || `账单结算失败(${resp.errorCode})`);
	}

	// 解密 clData -> 0x86 写回清理水表本地记录（防止卡死在 state=3）
	const writeBackHex = decryptClDataToWriteBackHex(resp.data.clData);
	const backBytes = writeBackHex ? fromHex(writeBackHex) : null;
	let recordCleared = false;
	if (backBytes && backBytes.length) {
		if (onStep) onStep('正在清理水表本地记录...');
		await bleClient.writeBack(backBytes);
		await sleep(200);
		const afterSt = await bleClient.queryState();
		recordCleared = !!(afterSt && afterSt.state === 0);
	}

	const rawUpMoney = resp.data.upMoney !== undefined && resp.data.upMoney !== null ? Number(resp.data.upMoney) : null;
	return { rawUpMoney, recordCleared };
}

async function reportFailOrder(consumeDate, auth) {
	if (!consumeDate) return;
	try {
		const signature = signFailOrder({
			loginCode: auth.loginCode,
			telephone: auth.telephone,
			consumeDate
		});
		await apiPostForm('/order/upload/bluetooth/fail', { consumeDate, signature }, auth);
	} catch (e) {}
}

// ==================== 5A. 4G/TCP 联网水表云端开关阀与结算 ====================

async function tcpQueryUsing(snCode, auth) {
	return await apiPostForm('/order/tcpDevice/query/rateOrder/using', {
		xfModel: '0',
		snCode,
		deviceSncode: snCode
	}, auth);
}

async function openTcpShowerValve(device, auth, onStep) {
	const snCode = String(device.snCode || normalizeMacPlain(device.realMac || device.macAddress) || '').trim().toUpperCase();
	if (!snCode) throw new Error('水表序列号无效，请重新扫描绑定');

	if (onStep) onStep('正在查询云端水表状态...');
	const usingResp = await tcpQueryUsing(snCode, auth);
	if (usingResp && usingResp.data && usingResp.data.orderNo) {
		const isOwner = usingResp.data.isOwner !== false;
		if (!isOwner) {
			throw new Error('该水表当前正在被他人使用中');
		}
		const resumedSession = {
			mode: 'tcp',
			snCode,
			deviceId: device.deviceId,
			deviceName: device.deviceName,
			connectMac: device.connectMac || '',
			orderNo: String(usingResp.data.orderNo),
			startedAt: Date.now()
		};
		saveActiveShowerSession(resumedSession);
		return { status: 'resumed', session: resumedSession };
	}

	if (onStep) onStep('正在通过云端开启水阀...');
	const downResp = await apiPostForm('/order/tcpDevice/downRate/rateOrder', {
		xfModel: '0',
		snCode,
		deviceSncode: snCode
	}, auth);

	const downCode = Number(downResp.errorCode);
	if (!downResp.success && downCode !== 0 && downCode !== 307) {
		const codeSuffix = downResp.errorCode !== undefined && downResp.errorCode !== null ? ` (${downResp.errorCode})` : '';
		throw new Error((downResp.errorMessage || '云端开阀失败，请检查余额或稍后重试') + codeSuffix);
	}

	let orderNo = String((downResp.data && (downResp.data.orderNo || downResp.data.liquidOrderNo)) || '');
	let confirmed = false;

	if (onStep) onStep('正在确认水表出水状态...');
	for (let i = 0; i < 10; i++) {
		await sleep(900);
		try {
			const res = await apiPostForm('/order/tcpDevice/query/downRateResult', {
				xfModel: '0',
				snCode,
				deviceSncode: snCode
			}, auth);
			const d = res && res.data;
			if (res && res.success && d) {
				if (d.orderNo) orderNo = String(d.orderNo);
				if (d.state === 1 || d.state === 0 || d.result === 0 || d.orderNo) {
					confirmed = true;
					break;
				}
			}
			// 兜底查一次 using，若已有本人活跃订单也视为开阀成功
			if (i >= 2) {
				const u = await tcpQueryUsing(snCode, auth);
				if (u && u.data && u.data.orderNo && u.data.isOwner !== false) {
					orderNo = String(u.data.orderNo);
					confirmed = true;
					break;
				}
			}
		} catch (e) {}
	}

	if (!confirmed && !orderNo) {
		throw new Error('水阀开启未确认，请查看是否已出水，切勿重复点击');
	}

	// 若尚未拿到 orderNo，再查一次 using 补齐
	if (!orderNo) {
		try {
			const u = await tcpQueryUsing(snCode, auth);
			if (u && u.data && u.data.orderNo) orderNo = String(u.data.orderNo);
		} catch (e) {}
	}

	// 记住该设备支持云端直连，下次免蓝牙秒开
	try {
		const saved = getSavedShowerDevice();
		if (saved && (saved.deviceId === device.deviceId || saved.snCode === snCode) && saved.transportMode !== 'tcp') {
			saveShowerDevice({ ...saved, transportMode: 'tcp' });
		}
	} catch (e) {}

	const session = {
		mode: 'tcp',
		snCode,
		deviceId: device.deviceId,
		deviceName: device.deviceName,
		connectMac: device.connectMac || '',
		orderNo,
		startedAt: Date.now()
	};
	saveActiveShowerSession(session);
	return { status: 'opened', session };
}

async function closeTcpShowerValve(session, auth, onStep) {
	const snCode = String(session.snCode || '').trim().toUpperCase();
	if (!snCode) {
		saveActiveShowerSession(null);
		return { rawUpMoney: null, recordCleared: true, alreadyClosed: true };
	}

	if (onStep) onStep('正在核对云端用水状态...');
	let orderNo = String(session.orderNo || '');
	try {
		const u = await tcpQueryUsing(snCode, auth);
		if (u && u.success && (!u.data || !u.data.orderNo)) {
			saveActiveShowerSession(null);
			return { rawUpMoney: null, recordCleared: true, alreadyClosed: true };
		}
		if (u && u.data && u.data.orderNo) {
			orderNo = String(u.data.orderNo);
		}
	} catch (e) {}

	if (onStep) onStep('正在发送云端关阀指令...');
	const closeResp = await apiPostForm('/order/tcpDevice/closeOrder', {
		snCode,
		orderNo
	}, auth);

	const closeCode = Number(closeResp.errorCode);
	const closeMsg = String(closeResp.errorMessage || '');
	if (!closeResp.success && closeCode !== 0 && closeCode !== 307 && !closeMsg.includes('已在')) {
		throw new Error(closeMsg || '关阀请求失败，请重试');
	}

	if (onStep) onStep('正在确认水阀关闭与结算...');
	for (let i = 0; i < 9; i++) {
		await sleep(900);
		try {
			const u = await tcpQueryUsing(snCode, auth);
			if (u && (!u.data || !u.data.orderNo || (orderNo && String(u.data.orderNo) !== orderNo))) {
				break;
			}
		} catch (e) {}
	}

	saveActiveShowerSession(null);

	let rawUpMoney = null;
	if (orderNo) {
		for (let i = 0; i < 3; i++) {
			try {
				const cResp = await apiPostForm('/order/consumeOrder/result/query', { orderNo }, auth);
				if (cResp && cResp.success && cResp.data && cResp.data.consumeMoney !== undefined && cResp.data.consumeMoney !== null) {
					rawUpMoney = Number(cResp.data.consumeMoney);
					break;
				}
			} catch (e) {}
			await sleep(800);
		}
	}

	return { rawUpMoney, recordCleared: true };
}

export async function qzxySyncActiveSession(auth) {
	const sess = getActiveShowerSession();
	if (!sess) return { active: false, autoClosed: false, rawUpMoney: null };
	if (!auth || !auth.loginCode) return { active: true, autoClosed: false, rawUpMoney: null };
	if (sess.mode !== 'tcp' || !sess.snCode) {
		return { active: true, autoClosed: false, rawUpMoney: null };
	}
	try {
		const u = await tcpQueryUsing(String(sess.snCode).trim().toUpperCase(), auth);
		if (u && u.success) {
			const cloudOrderNo = u.data && u.data.orderNo ? String(u.data.orderNo) : '';
			const stillMine = !!cloudOrderNo && (!sess.orderNo || cloudOrderNo === String(sess.orderNo)) && u.data.isOwner !== false;
			if (!stillMine) {
				saveActiveShowerSession(null);
				let rawUpMoney = null;
				if (sess.orderNo) {
					try {
						const cResp = await apiPostForm('/order/consumeOrder/result/query', { orderNo: String(sess.orderNo) }, auth);
						if (cResp && cResp.success && cResp.data && cResp.data.consumeMoney !== undefined && cResp.data.consumeMoney !== null) {
							rawUpMoney = Number(cResp.data.consumeMoney);
						}
					} catch (e) {}
				}
				return { active: false, autoClosed: true, rawUpMoney };
			}
		}
	} catch (e) {}
	return { active: true, autoClosed: false, rawUpMoney: null };
}

export async function openShowerValve(device, auth, onStep) {
	if (!auth || !auth.loginCode) throw new Error('请先登录趣智校园账号');
	if (!device || !device.deviceId) throw new Error('请先扫描并绑定公寓水表');

	// 已识别为 4G/TCP 联网水表：直接走云端开阀，无需蓝牙握手
	if (device.transportMode === 'tcp') {
		return await openTcpShowerValve(device, auth, onStep);
	}

	const serverMacPlain = normalizeMacPlain(device.realMac || device.macAddress);
	if (!serverMacPlain) throw new Error('水表 MAC 地址无效');
	const connectMac = device.connectMac || macConnectAddress(device.realMac || device.macAddress);

	if (onStep) onStep('正在连接蓝牙水表...');
	try {
		await bleClient.connect(connectMac);
	} catch (bleErr) {
		// 蓝牙连不上时若设备有 snCode，尝试云端 4G/TCP 直连兜底
		if (device.snCode) {
			try {
				return await openTcpShowerValve(device, auth, onStep);
			} catch (tcpErr) {
				throw bleErr;
			}
		}
		throw bleErr;
	}

	if (onStep) onStep('正在查询水表状态...');
	const st = await bleClient.queryState();
	if (!st) {
		await bleClient.disconnect();
		throw new Error('水表无响应，请靠近水表重试');
	}

	// state=3/6：有遗留未结算记录，先自动补结算
	if (st.state === 3 || st.state === 6) {
		if (onStep) onStep('检测到遗留账单，正在自动补结算...');
		try {
			await settlePendingInternal(st, auth, onStep);
		} finally {
			await bleClient.disconnect();
		}
		return { status: 'recovered', message: '已自动结清上一笔遗留账单，请再次点击「开启热水」' };
	}

	if (st.state !== 0) {
		const existing = getActiveShowerSession();
		if (existing && existing.snCode === device.snCode) {
			return { status: 'resumed', session: existing };
		}
		await bleClient.disconnect();
		throw new Error('该水表当前正在使用中');
	}

	// protocolType=20 为 4G/TCP 联网水表：断开蓝牙并切云端直连开阀
	if (st.protocolType === '20') {
		await bleClient.disconnect();
		return await openTcpShowerValve(device, auth, onStep);
	}

	if (onStep) onStep('正在向趣智校园申请费率包...');
	const signature = signRateOrder({
		loginCode: auth.loginCode,
		telephone: auth.telephone,
		deviceId: device.deviceId,
		xfModel: '0',
		randomNumber: st.randomNumber
	});

	const ratePayload = {
		deviceId: String(device.deviceId),
		macAddress: serverMacPlain,
		macType: formatMacType(st.devType, st.a1),
		bigTypeId: String(device.bigTypeId || 0),
		smallTypeId: String(device.smallTypeId || 0),
		protocolType: st.protocolType,
		randomNumber: String(st.randomNumber).toLowerCase(),
		xfModel: '0',
		signature
	};

	let rateResp = await apiPostForm('/order/downRate/bluetooth/rateOrder', ratePayload, auth);

	// 若蓝牙通道返回 -1 / 版本错误，自动切换 4G/TCP 联网水表云端开阀通道
	if ((!rateResp.success || !rateResp.data || !rateResp.data.downData) && (Number(rateResp.errorCode) === -1 || /版本/.test(String(rateResp.errorMessage || '')))) {
		await bleClient.disconnect();
		return await openTcpShowerValve(device, auth, onStep);
	}

	if (!rateResp.success || !rateResp.data || !rateResp.data.downData) {
		await bleClient.disconnect();
		const codeSuffix = rateResp.errorCode !== undefined && rateResp.errorCode !== null ? ` (${rateResp.errorCode})` : '';
		throw new Error((rateResp.errorMessage || '获取计费费率失败，请检查余额') + codeSuffix);
	}

	const downBytes = fromHex(rateResp.data.downData);
	if (!downBytes || !downBytes.length) {
		await bleClient.disconnect();
		throw new Error('服务端返回费率包异常');
	}

	if (onStep) onStep('正在打开水阀...');
	const written = await bleClient.writeRate(downBytes);
	const session = {
		mode: 'ble',
		snCode: device.snCode,
		deviceId: device.deviceId,
		deviceName: device.deviceName,
		connectMac,
		protocolType: st.protocolType,
		randomNumber: st.randomNumber,
		consumeDate: String(rateResp.data.consumeDate || ''),
		orderNo: String(rateResp.data.orderNo || rateResp.data.liquidOrderNo || ''),
		startedAt: Date.now()
	};

	if (!written) {
		throw new Error('水阀开启未确认，请查看是否已出水，切勿重复点击');
	}

	saveActiveShowerSession(session);
	return { status: 'opened', session };
}

export async function closeAndSettleShower(session, auth, onStep) {
	if (session && session.mode === 'tcp') {
		return await closeTcpShowerValve(session, auth, onStep);
	}
	if (!session || !session.connectMac) {
		saveActiveShowerSession(null);
		return { rawUpMoney: null, recordCleared: true, alreadyClosed: true };
	}

	if (!bleClient.ready) {
		if (onStep) onStep('正在重连蓝牙水表...');
		await bleClient.connect(session.connectMac);
	}

	// 先查一次实时状态：如果水阀实际已经关了（state=0/3/6），直接清掉开启态并补结算
	if (onStep) onStep('正在核对水阀状态...');
	const preSt = await bleClient.queryState();
	if (preSt && preSt.state === 0) {
		saveActiveShowerSession(null);
		await bleClient.disconnect();
		return { rawUpMoney: null, recordCleared: true, alreadyClosed: true };
	}
	if (preSt && (preSt.state === 3 || preSt.state === 6)) {
		saveActiveShowerSession(null);
		try {
			const settled = await settlePendingInternal(preSt, auth, onStep);
			await bleClient.disconnect();
			return settled;
		} catch (e) {
			await reportFailOrder(session.consumeDate, auth);
			await bleClient.disconnect();
			return { rawUpMoney: null, recordCleared: false, partialMessage: '水阀已关闭，结算待下次连接自动补结' };
		}
	}

	if (onStep) onStep('正在关闭水阀...');
	const closed = await bleClient.closeValve();
	if (!closed) {
		// 再查一次状态确认是否其实已经关上了
		const checkSt = await bleClient.queryState();
		if (checkSt && checkSt.state !== 1) {
			saveActiveShowerSession(null);
			await bleClient.disconnect();
			return { rawUpMoney: null, recordCleared: checkSt.state === 0, partialMessage: '水阀已关闭' };
		}
		await reportFailOrder(session.consumeDate, auth);
		throw new Error('关阀未确认，请靠近水表重试');
	}

	// ✅ 物理水阀已确认关闭：立刻清除本地「开启中」会话，绝不再显示开启状态
	saveActiveShowerSession(null);

	// 按协议实测要求：关阀后先断开再重连，再采集结算（避免 226 加密校验失败）
	if (onStep) onStep('水阀已关，正在重连结算...');
	await bleClient.disconnect();
	await sleep(350);
	try {
		await bleClient.connect(session.connectMac);
	} catch (e) {
		await sleep(500);
		try {
			await bleClient.connect(session.connectMac);
		} catch (e2) {
			return { rawUpMoney: null, recordCleared: false, partialMessage: '水阀已关闭，账单将在下次连接时自动补结算' };
		}
	}

	const st = await bleClient.queryState();
	if (!st || st.state === 0) {
		await bleClient.disconnect();
		return { rawUpMoney: null, recordCleared: true, partialMessage: st ? '' : '水阀已关闭，账单待下次自动补结' };
	}

	try {
		const settled = await settlePendingInternal(st, auth, onStep);
		await bleClient.disconnect();
		return settled;
	} catch (e) {
		await reportFailOrder(session.consumeDate, auth);
		await bleClient.disconnect();
		return { rawUpMoney: null, recordCleared: false, partialMessage: '水阀已关闭，账单将在下次连接时自动补结算' };
	}
}
