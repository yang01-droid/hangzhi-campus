/**
 * utils/qzxyBle.js (Open-Source Stub)
 *
 * 为遵守第三方硬件/服务合规要求并防止接口风控，本开源仓库不包含商业水控设备（趣智校园）的
 * 私有通信协议、加签密钥与蓝牙/云端控阀实现。
 *
 * 完整编译与离线演示不受影响；如需在私有发行版中启用公寓洗澡控阀，请替换本文件并提供
 * 对应的私有协议适配实现。
 */

const PRIVATE_MODULE_MSG = '开源版不包含第三方商业水控私有协议，请使用官方发行版或自行接入私有适配模块';

const KEY_AUTH = 'qzxy_auth_v1';
const KEY_DEVICE = 'qzxy_device_v1';
const KEY_SESSION = 'qzxy_active_session_v1';

export function getSavedQzxyAuth() {
	try {
		return uni.getStorageSync(KEY_AUTH) || null;
	} catch (e) {
		return null;
	}
}

export function saveQzxyAuth(auth) {
	try { uni.setStorageSync(KEY_AUTH, auth); } catch (e) {}
}

export function clearQzxyAuth() {
	try { uni.removeStorageSync(KEY_AUTH); } catch (e) {}
}

export function getSavedShowerDevice() {
	try {
		return uni.getStorageSync(KEY_DEVICE) || null;
	} catch (e) {
		return null;
	}
}

export function saveShowerDevice(device) {
	try { uni.setStorageSync(KEY_DEVICE, device); } catch (e) {}
}

export function clearShowerDevice() {
	try { uni.removeStorageSync(KEY_DEVICE); } catch (e) {}
}

export function getActiveShowerSession() {
	try {
		return uni.getStorageSync(KEY_SESSION) || null;
	} catch (e) {
		return null;
	}
}

export function saveActiveShowerSession(sess) {
	try {
		if (sess) uni.setStorageSync(KEY_SESSION, sess);
		else uni.removeStorageSync(KEY_SESSION);
	} catch (e) {}
}

export async function qzxyLoginPassword() {
	throw new Error(PRIVATE_MODULE_MSG);
}

export async function qzxySendSmsCode() {
	throw new Error(PRIVATE_MODULE_MSG);
}

export async function qzxyLoginSms() {
	throw new Error(PRIVATE_MODULE_MSG);
}

export async function qzxyFetchWallet() {
	return { money: '--' };
}

export async function qzxyFetchRechargePackages() {
	return [];
}

export async function qzxyCreateAlipayRechargeOrder() {
	throw new Error(PRIVATE_MODULE_MSG);
}

export async function qzxyFetchBillList() {
	return [];
}

export async function qzxyLookupDeviceByMac() {
	return null;
}

export function ensureBluetoothPermissions() {
	return Promise.resolve(false);
}

export const bleClient = {
	async disconnect() {}
};

export async function startScanNearbyMeters() {
	throw new Error(PRIVATE_MODULE_MSG);
}

export async function stopScanNearbyMeters() {}

export async function qzxySyncActiveSession() {
	return { autoClosed: false, rawUpMoney: null };
}

export async function openShowerValve() {
	throw new Error(PRIVATE_MODULE_MSG);
}

export async function closeAndSettleShower() {
	throw new Error(PRIVATE_MODULE_MSG);
}
