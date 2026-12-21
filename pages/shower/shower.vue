<template>
	<view class="shower-page">
		<view class="status-bar"></view>

		<!-- 顶部极简导航栏 -->
		<view class="top-bar">
			<view class="back-btn" @click="goBack">
				<text class="back-icon">‹</text>
			</view>
			<text class="bar-title">公寓洗澡</text>
			<view class="bar-right" @click="handleLogoutQzxy" v-if="auth">
				<text class="bar-right-text">切换账号</text>
			</view>
			<view class="bar-right" v-else></view>
		</view>

		<!-- 未登录趣智校园：黑白极简登录区 -->
		<view class="login-wrap" v-if="!auth">
			<view class="login-head">
				<text class="login-title">连接趣智校园</text>
				<text class="login-sub">登录后靠近公寓蓝牙水表即可一键开水、关水与自动结算</text>
			</view>

			<view class="mode-tabs">
				<view class="mode-line" :style="{ transform: loginMode === 'pwd' ? 'translateX(100%)' : 'translateX(0%)' }"></view>
				<view class="mode-item" @click="loginMode = 'sms'">
					<text class="mode-text" :class="{ active: loginMode === 'sms' }">验证码登录</text>
				</view>
				<view class="mode-item" @click="loginMode = 'pwd'">
					<text class="mode-text" :class="{ active: loginMode === 'pwd' }">密码登录</text>
				</view>
			</view>

			<view class="form-body">
				<view class="field-box">
					<input
						class="field-input"
						type="number"
						maxlength="11"
						v-model="phone"
						placeholder="请输入趣智校园手机号"
						placeholder-class="ph"
					/>
				</view>

				<view class="field-box code-row" v-if="loginMode === 'sms'">
					<input
						class="field-input"
						type="number"
						maxlength="6"
						v-model="smsCode"
						placeholder="请输入短信验证码"
						placeholder-class="ph"
					/>
					<view class="code-btn" :class="{ disabled: smsCountdown > 0 }" @click="handleSendSms">
						<text class="code-btn-text" :class="{ disabled: smsCountdown > 0 }">
							{{ smsCountdown > 0 ? smsCountdown + 's' : '获取验证码' }}
						</text>
					</view>
				</view>

				<view class="field-box" v-else>
					<input
						class="field-input"
						type="password"
						v-model="password"
						placeholder="请输入趣智校园密码"
						placeholder-class="ph"
					/>
				</view>
			</view>

			<button class="primary-pill" hover-class="btn-hover" :disabled="isLoggingIn" @click="handleLogin">
				{{ isLoggingIn ? '正在连接...' : '登录并连接' }}
			</button>
		</view>

		<!-- 已登录：蓝牙水控主控台 -->
		<view class="console-wrap" v-else>
			<!-- 余额与账号概览（纯白开放排版） -->
			<view class="wallet-row" @click="refreshWallet">
				<view class="wallet-left">
					<text class="wallet-kicker">趣智钱包余额 · {{ maskedPhone }}</text>
					<view class="wallet-val-row">
						<text class="wallet-unit">¥</text>
						<text class="wallet-num">{{ walletMoney }}</text>
						<text class="wallet-month-pill" v-if="billList.length">本月已用 ¥{{ monthlySpendTotal }}</text>
					</view>
				</view>
				<view class="wallet-actions">
					<text class="wallet-refresh">{{ isLoadingWallet ? '同步中...' : '刷新' }}</text>
					<view class="recharge-pill" @click.stop="openAlipayRecharge">
						<text class="recharge-pill-text">去充值</text>
					</view>
				</view>
			</view>

			<!-- 已绑定水表卡片（全页唯一浅灰块） -->
			<view class="device-panel" @click="openScanModal">
				<view class="dp-left">
					<view class="dp-title-row">
						<text class="dp-label">当前水表</text>
						<text class="dp-badge" v-if="boundDevice">{{ boundDevice.transportMode === 'tcp' ? '云端直连' : '蓝牙直连' }}</text>
					</view>
					<text class="dp-name">{{ boundDevice ? boundDevice.deviceName : '尚未绑定公寓水表' }}</text>
					<text class="dp-mac">{{ boundDevice ? boundDevice.connectMac : '点击打开蓝牙扫描附近水表' }}</text>
				</view>
				<text class="dp-action">{{ boundDevice ? '更换 ›' : '去扫描 ›' }}</text>
			</view>

			<!-- 常用水表快速切换（最多保存 4 台，换宿舍/去公共澡堂免重新扫描） -->
			<view class="fav-devices-wrap" v-if="favoriteDevices.length > 0">
				<text class="fav-devices-label">常用水表</text>
				<scroll-view class="fav-devices-scroll" scroll-x>
					<view class="fav-devices-row">
						<view
							class="fav-chip"
							:class="{ active: isSameDevice(dev, boundDevice) }"
							v-for="(dev, idx) in favoriteDevices"
							:key="dev.connectMac || dev.deviceId || idx"
							@click="switchFavoriteDevice(dev)"
						>
							<text class="fav-chip-name">{{ shortDeviceName(dev.deviceName) }}</text>
							<text
								class="fav-chip-del"
								v-if="!isSameDevice(dev, boundDevice)"
								@click.stop="removeFavoriteDevice(dev)"
							>×</text>
						</view>
					</view>
				</scroll-view>
			</view>

			<!-- 中央核心水阀开关 -->
			<view class="valve-stage">
				<view class="valve-ring-outer" :class="{ 'ring-running': isRunning, 'ring-busy': isOperating }"></view>
				<view
					class="valve-btn"
					:class="{ 'valve-running': isRunning, 'valve-busy': isOperating }"
					@click="handleToggleValve"
				>
					<text class="valve-timer" v-if="isRunning">{{ elapsedText }}</text>
					<text class="valve-main-text">
						{{ isOperating ? '处理中' : (isRunning ? '关闭并结算' : '开启热水') }}
					</text>
					<text class="valve-sub-text">
						{{ isOperating ? statusText : (isRunning ? '正在出水 · 点击关阀' : '请靠近水表并开启蓝牙') }}
					</text>
				</view>
			</view>

			<!-- 状态提示 / 上次结算结果 -->
			<view class="status-foot">
				<text class="status-msg" v-if="statusText">{{ statusText }}</text>
				<text class="last-settle" v-else-if="lastSettleText">{{ lastSettleText }}</text>
				<text class="status-tip" v-else>关水后将自动采集用量并写回水表清账</text>
			</view>

			<!-- 月度用水账单（可一键收纳/展开，记忆偏好） -->
			<view class="bill-section">
				<view class="bill-head" @click="toggleBillPanel">
					<view class="bill-head-left">
						<text class="bill-title">用水账单</text>
						<text class="bill-sum" v-if="billList.length">本月 ¥{{ monthlySpendTotal }} · {{ billList.length }}笔</text>
						<text class="bill-sum" v-else-if="!isLoadingBills">{{ billMonthLabel }} 无记录</text>
					</view>
					<view class="bill-toggle">
						<text class="bill-toggle-text">{{ billExpanded ? '收起' : '展开' }}</text>
						<text class="bill-chevron" :class="{ open: billExpanded }">›</text>
					</view>
				</view>

				<view class="bill-body" v-if="billExpanded">
					<view class="bill-subbar">
						<text class="bill-subbar-tip">按月查看消费与充值明细</text>
						<view class="month-nav">
							<text class="month-arrow" @click.stop="shiftBillMonth(-1)">‹</text>
							<text class="month-label">{{ billMonthLabel }}</text>
							<text class="month-arrow" :class="{ disabled: isCurrentMonth }" @click.stop="shiftBillMonth(1)">›</text>
						</view>
					</view>

					<view class="bill-empty" v-if="isLoadingBills && !billList.length">
						<text class="bill-empty-text">正在加载账单...</text>
					</view>
					<view class="bill-empty" v-else-if="!billList.length">
						<text class="bill-empty-text">{{ billMonthLabel }} 暂无用水记录</text>
					</view>
					<view class="bill-rows" v-else>
						<view class="bill-row" v-for="(b, idx) in billList" :key="b.id" :class="{ 'no-border': idx === billList.length - 1 }">
							<view class="bill-row-left">
								<text class="bill-desc">{{ formatBillDesc(b.description) }}</text>
								<text class="bill-time">{{ formatBillDate(b.date) }}</text>
							</view>
							<text class="bill-amt" :class="{ 'amt-in': b.isRecharge }">
								{{ b.isRecharge ? '+' : '-' }}¥{{ b.amount }}
							</text>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- 附近蓝牙水表扫描弹窗 -->
		<view class="scan-mask" v-if="showScanModal" @click="closeScanModal">
			<view class="scan-card" @click.stop>
				<view class="scan-head">
					<view>
						<text class="scan-title">扫描附近水表</text>
						<text class="scan-sub">{{ isScanning ? '请靠近宿舍热水表（按信号强弱排序）' : '点击下方设备完成绑定' }}</text>
					</view>
					<text class="scan-rescan" @click="startScan">{{ isScanning ? '扫描中...' : '重扫' }}</text>
				</view>

				<scroll-view scroll-y class="scan-list">
					<view class="scan-empty" v-if="!scannedDevices.length">
						<text class="scan-empty-text">{{ isScanning ? '正在搜索附近蓝牙水表...' : '暂未发现蓝牙设备，请开启蓝牙与定位权限后重试' }}</text>
					</view>
					<view
						class="scan-item"
						v-for="item in scannedDevices"
						:key="item.deviceId"
						@click="bindScannedDevice(item)"
					>
						<view class="scan-item-left">
							<text class="scan-dev-name">{{ getScanDisplayName(item) }}</text>
							<text class="scan-dev-mac">{{ item.deviceId }}</text>
						</view>
						<view class="scan-item-right">
							<text class="scan-rssi">{{ item.rssi }} dBm</text>
							<text class="scan-bind-txt">绑定 ›</text>
						</view>
					</view>
				</scroll-view>

				<view class="scan-close-btn" @click="closeScanModal">
					<text class="scan-close-text">关闭</text>
				</view>
			</view>
		</view>

		<!-- 支付宝直充弹窗（按当前登录趣智账号直接下单，不受支付宝手机号影响） -->
		<view class="scan-mask" v-if="showRechargeModal" @click="closeRechargeModal">
			<view class="scan-card recharge-card" @click.stop>
				<view class="scan-head">
					<view>
						<text class="scan-title">支付宝直充</text>
						<text class="scan-sub">直充当前账号 {{ maskedPhone }}，不受支付宝手机号影响</text>
					</view>
				</view>

				<view class="rc-grid">
					<view
						class="rc-tier"
						v-for="tier in rechargeTiers"
						:key="tier.amount"
						:class="{ active: !customRechargeAmount && selectedRechargeAmount === tier.amount }"
						@click="selectRechargeTier(tier.amount)"
					>
						<text class="rc-tier-amt">¥{{ tier.amount }}</text>
						<text class="rc-tier-give" v-if="Number(tier.givenMoney) > 0">送{{ tier.givenMoney }}元</text>
					</view>
				</view>

				<view class="rc-custom-row">
					<text class="rc-custom-label">自定义金额</text>
					<input
						class="rc-custom-input"
						type="digit"
						v-model="customRechargeAmount"
						placeholder="输入其他金额（元）"
						placeholder-style="color:#94A3B8"
					/>
				</view>

				<view class="rc-pay-btn" :class="{ disabled: isCreatingRecharge }" @click="submitAlipayDirectRecharge">
					<text class="rc-pay-text">{{ isCreatingRecharge ? '正在创建订单...' : `支付宝立即充值 ¥${effectiveRechargeAmount}` }}</text>
				</view>

				<view class="scan-close-btn" style="margin-top: 10px;" @click="closeRechargeModal">
					<text class="scan-close-text">取消</text>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import {
		bleClient,
		clearQzxyAuth,
		closeAndSettleShower,
		getActiveShowerSession,
		getSavedQzxyAuth,
		getSavedShowerDevice,
		openShowerValve,
		qzxyCreateAlipayRechargeOrder,
		qzxyFetchBillList,
		qzxyFetchRechargePackages,
		qzxyFetchWallet,
		qzxyLoginPassword,
		qzxyLoginSms,
		qzxyLookupDeviceByMac,
		qzxySendSmsCode,
		qzxySyncActiveSession,
		saveShowerDevice,
		startScanNearbyMeters,
		stopScanNearbyMeters
	} from '@/utils/qzxyBle.js';

	export default {
		data() {
			return {
				auth: null,
				loginMode: 'sms',
				phone: '',
				smsCode: '',
				password: '',
				smsCountdown: 0,
				smsTimer: null,
				isLoggingIn: false,

				walletMoney: '--',
				isLoadingWallet: false,
				boundDevice: null,
				favoriteDevices: [],
				activeSession: null,

				isOperating: false,
				statusText: '',
				lastSettleText: '',

				elapsedSec: 0,
				elapsedTimer: null,

				showScanModal: false,
				isScanning: false,
				scannedDevices: [],
				resolvedDeviceMap: {},
				_resolvingMacs: {},

				billYear: new Date().getFullYear(),
				billMonth: new Date().getMonth() + 1,
				billList: [],
				isLoadingBills: false,
				billExpanded: false,

				showRechargeModal: false,
				rechargeTiers: [
					{ typeId: '', amount: '10', givenMoney: '0' },
					{ typeId: '', amount: '20', givenMoney: '0' },
					{ typeId: '', amount: '30', givenMoney: '0' },
					{ typeId: '', amount: '50', givenMoney: '0' },
					{ typeId: '', amount: '100', givenMoney: '0' }
				],
				selectedRechargeAmount: '20',
				customRechargeAmount: '',
				isCreatingRecharge: false
			};
		},
		computed: {
			isRunning() {
				return !!this.activeSession;
			},
			maskedPhone() {
				const t = (this.auth && this.auth.telephone) || '';
				if (t.length === 11) return `${t.slice(0, 3)}****${t.slice(-4)}`;
				return t || '已连接';
			},
			elapsedText() {
				const m = Math.floor(this.elapsedSec / 60).toString().padStart(2, '0');
				const s = (this.elapsedSec % 60).toString().padStart(2, '0');
				return `${m}:${s}`;
			},
			billMonthStr() {
				return `${this.billYear}-${String(this.billMonth).padStart(2, '0')}`;
			},
			billMonthLabel() {
				return `${this.billYear}年${this.billMonth}月`;
			},
			isCurrentMonth() {
				const now = new Date();
				return this.billYear === now.getFullYear() && this.billMonth === now.getMonth() + 1;
			},
			monthlySpendTotal() {
				const sum = this.billList
					.filter((b) => !b.isRecharge)
					.reduce((acc, b) => acc + (parseFloat(b.amount) || 0), 0);
				return sum.toFixed(2);
			},
			effectiveRechargeAmount() {
				const c = String(this.customRechargeAmount || '').trim();
				if (c && Number(c) > 0) return c;
				return this.selectedRechargeAmount || '20';
			}
		},
		onLoad() {
			const cachedPhone = uni.getStorageSync('myPhone');
			if (cachedPhone && /^1[3-9]\d{9}$/.test(String(cachedPhone))) {
				this.phone = String(cachedPhone);
			}
			const savedExpanded = uni.getStorageSync('qzxy_bill_expanded');
			if (typeof savedExpanded === 'boolean') this.billExpanded = savedExpanded;
		},
		onShow() {
			this.initState();
		},
		onUnload() {
			stopScanNearbyMeters();
			if (this.smsTimer) { clearInterval(this.smsTimer); this.smsTimer = null; }
			if (this.elapsedTimer) { clearInterval(this.elapsedTimer); this.elapsedTimer = null; }
		},
		methods: {
			goBack() {
				uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
			},

			initState() {
				this.auth = getSavedQzxyAuth();
				this.boundDevice = getSavedShowerDevice();
				this.loadFavoriteDevices();
				if (this.boundDevice) {
					this.rememberFavoriteDevice(this.boundDevice);
				}
				this.activeSession = getActiveShowerSession();
				if (this.activeSession) {
					this.startElapsedTicker();
				}
				if (this.auth) {
					this.refreshWallet();
					this.fetchBills();
				}
			},

			startElapsedTicker() {
				if (this.elapsedTimer) clearInterval(this.elapsedTimer);
				let pollCount = 0;
				const checkAutoClose = async () => {
					if (this.isOperating || !this.activeSession || !this.auth) return;
					const sync = await qzxySyncActiveSession(this.auth);
					if (sync && sync.autoClosed) {
						this.activeSession = null;
						this.stopElapsedTicker();
						this.statusText = '';
						if (sync.rawUpMoney !== null && !isNaN(sync.rawUpMoney)) {
							const yuan = (sync.rawUpMoney / 1000).toFixed(2);
							this.lastSettleText = `水表已自动关闭，扣费 ¥${yuan}`;
							uni.showToast({ title: `水表已自动关闭 · 扣费 ¥${yuan}`, icon: 'none', duration: 2600 });
						} else {
							this.lastSettleText = '水表已自动关闭并结算';
							uni.showToast({ title: '水表已自动关闭并结算', icon: 'none', duration: 2400 });
						}
						this.refreshWallet();
						this.fetchBills();
					}
				};
				const update = () => {
					if (!this.activeSession || !this.activeSession.startedAt) {
						this.elapsedSec = 0;
						return;
					}
					this.elapsedSec = Math.max(0, Math.floor((Date.now() - this.activeSession.startedAt) / 1000));
					pollCount++;
					if (pollCount % 15 === 0) checkAutoClose();
				};
				update();
				checkAutoClose();
				this.elapsedTimer = setInterval(update, 1000);
			},

			stopElapsedTicker() {
				if (this.elapsedTimer) { clearInterval(this.elapsedTimer); this.elapsedTimer = null; }
				this.elapsedSec = 0;
			},

			async handleSendSms() {
				if (this.smsCountdown > 0) return;
				const p = this.phone.trim();
				if (!/^1[3-9]\d{9}$/.test(p)) {
					return uni.showToast({ title: '请输入 11 位手机号', icon: 'none' });
				}
				uni.showLoading({ title: '发送中...', mask: true });
				try {
					await qzxySendSmsCode(p);
					uni.hideLoading();
					uni.showToast({ title: '验证码已发送', icon: 'success' });
					this.smsCountdown = 60;
					if (this.smsTimer) clearInterval(this.smsTimer);
					this.smsTimer = setInterval(() => {
						this.smsCountdown--;
						if (this.smsCountdown <= 0) {
							clearInterval(this.smsTimer);
							this.smsTimer = null;
						}
					}, 1000);
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '发送失败', icon: 'none' });
				}
			},

			async handleLogin() {
				const p = this.phone.trim();
				if (!/^1[3-9]\d{9}$/.test(p)) {
					return uni.showToast({ title: '请输入正确手机号', icon: 'none' });
				}
				if (this.loginMode === 'sms' && !this.smsCode.trim()) {
					return uni.showToast({ title: '请输入短信验证码', icon: 'none' });
				}
				if (this.loginMode === 'pwd' && !this.password) {
					return uni.showToast({ title: '请输入密码', icon: 'none' });
				}

				this.isLoggingIn = true;
				try {
					const auth = this.loginMode === 'sms'
						? await qzxyLoginSms(p, this.smsCode.trim())
						: await qzxyLoginPassword(p, this.password);
					this.auth = auth;
					this.smsCode = '';
					this.password = '';
					uni.showToast({ title: '趣智校园已连接', icon: 'success' });
					this.refreshWallet();
				} catch (e) {
					uni.showToast({ title: e.message || '登录失败', icon: 'none' });
				} finally {
					this.isLoggingIn = false;
				}
			},

			handleLogoutQzxy() {
				if (this.isRunning) {
					return uni.showToast({ title: '请先关闭热水并结算', icon: 'none' });
				}
				uni.showModal({
					title: '切换趣智校园账号',
					content: '将退出当前趣智校园会话（不影响航职校园登录状态）。',
					confirmText: '退出',
					success: async (res) => {
						if (res.confirm) {
							await bleClient.disconnect();
							clearQzxyAuth();
							this.auth = null;
							this.walletMoney = '--';
							this.statusText = '';
						}
					}
				});
			},

			async openAlipayRecharge() {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				if (!this.auth || !this.auth.loginCode) {
					return uni.showToast({ title: '请先登录趣智校园账号', icon: 'none' });
				}
				this.customRechargeAmount = '';
				this.showRechargeModal = true;
				try {
					const tiers = await qzxyFetchRechargePackages(this.auth);
					if (tiers && tiers.length) {
						this.rechargeTiers = tiers;
						if (!tiers.some((t) => t.amount === this.selectedRechargeAmount)) {
							this.selectedRechargeAmount = tiers[0].amount;
						}
					}
				} catch (e) {}
			},

			closeRechargeModal() {
				if (this.isCreatingRecharge) return;
				this.showRechargeModal = false;
			},

			selectRechargeTier(amt) {
				this.selectedRechargeAmount = String(amt);
				this.customRechargeAmount = '';
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
			},

			async submitAlipayDirectRecharge() {
				if (this.isCreatingRecharge) return;
				const amt = Number(this.effectiveRechargeAmount);
				if (!amt || isNaN(amt) || amt <= 0) {
					return uni.showToast({ title: '请输入大于 0 的充值金额', icon: 'none' });
				}
				if (amt > 500) {
					return uni.showToast({ title: '单次充值金额不超过 500 元', icon: 'none' });
				}
				this.isCreatingRecharge = true;
				try {
					const orderStr = await qzxyCreateAlipayRechargeOrder(amt, this.auth);
					// #ifdef APP-PLUS
					const payUrl = `alipays://platformapi/startApp?appId=20000125&orderSuffix=${encodeURIComponent(orderStr)}`;
					plus.runtime.openURL(payUrl, () => {
						uni.showToast({ title: '未检测到支付宝客户端', icon: 'none' });
					});
					this.showRechargeModal = false;
					// #endif
					// #ifndef APP-PLUS
					uni.showToast({ title: '请在手机 App 端使用支付宝充值', icon: 'none' });
					// #endif
				} catch (e) {
					uni.showToast({ title: e.message || '创建充值订单失败', icon: 'none', duration: 2600 });
				} finally {
					this.isCreatingRecharge = false;
				}
			},

			toggleBillPanel() {
				this.billExpanded = !this.billExpanded;
				uni.setStorageSync('qzxy_bill_expanded', this.billExpanded);
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				if (this.billExpanded && !this.billList.length) {
					this.fetchBills();
				}
			},

			async fetchBills() {
				if (!this.auth || this.isLoadingBills) return;
				this.isLoadingBills = true;
				try {
					this.billList = await qzxyFetchBillList(this.billMonthStr, this.auth);
				} catch (e) {
					this.billList = [];
				} finally {
					this.isLoadingBills = false;
				}
			},

			shiftBillMonth(delta) {
				if (delta > 0 && this.isCurrentMonth) return;
				let y = this.billYear;
				let m = this.billMonth + delta;
				if (m < 1) { m = 12; y--; }
				if (m > 12) { m = 1; y++; }
				this.billYear = y;
				this.billMonth = m;
				this.fetchBills();
			},

			formatBillDesc(desc) {
				return String(desc || '热水消费')
					.replace(/^热水器[:：]/, '')
					.replace(/重庆航天职业学院新校区-?/, '');
			},

			formatBillDate(d) {
				const s = String(d || '');
				// 2026-11-26 09:39:12 -> 11-26 09:39
				if (s.length >= 16) return s.slice(5, 16);
				return s;
			},

			async refreshWallet() {
				if (!this.auth || this.isLoadingWallet) return;
				this.isLoadingWallet = true;
				try {
					const w = await qzxyFetchWallet(this.auth);
					this.walletMoney = w.money;
				} catch (e) {
					const msg = String(e.message || '');
					if (msg.includes('登录') || msg.includes('失效') || msg.includes('过期')) {
						uni.showToast({ title: '趣智登录已过期，请重新登录', icon: 'none' });
						clearQzxyAuth();
						this.auth = null;
					}
				} finally {
					this.isLoadingWallet = false;
				}
			},

			openScanModal() {
				if (this.isRunning) {
					return uni.showToast({ title: '正在用水中，请先关阀', icon: 'none' });
				}
				this.showScanModal = true;
				this.startScan();
			},

			closeScanModal() {
				stopScanNearbyMeters();
				this.isScanning = false;
				this.showScanModal = false;
			},

			getScanDisplayName(item) {
				const resolved = this.resolvedDeviceMap[item.deviceId];
				if (resolved && resolved.deviceName) return resolved.deviceName;
				return item.rawName || '识别中...';
			},

			resolveScannedDeviceInfo(mac) {
				if (!mac || !this.auth || this.resolvedDeviceMap[mac] || this._resolvingMacs[mac]) return;
				this._resolvingMacs[mac] = true;
				qzxyLookupDeviceByMac(mac, this.auth)
					.then((info) => {
						if (info && info.deviceName) {
							this.resolvedDeviceMap = { ...this.resolvedDeviceMap, [mac]: info };
						}
					})
					.catch(() => {})
					.finally(() => {
						delete this._resolvingMacs[mac];
					});
			},

			async startScan() {
				this.scannedDevices = [];
				this.isScanning = true;
				try {
					await startScanNearbyMeters((list) => {
						this.scannedDevices = list;
						list.forEach((dev) => this.resolveScannedDeviceInfo(dev.deviceId));
					});
					setTimeout(() => {
						if (this.isScanning) {
							stopScanNearbyMeters();
							this.isScanning = false;
						}
					}, 12000);
				} catch (e) {
					this.isScanning = false;
					uni.showToast({ title: e.message || '蓝牙扫描失败', icon: 'none' });
				}
			},

			loadFavoriteDevices() {
				try {
					const saved = uni.getStorageSync('qzxy_favorite_devices_v1');
					this.favoriteDevices = Array.isArray(saved) ? saved.slice(0, 4) : [];
				} catch (e) {
					this.favoriteDevices = [];
				}
			},

			deviceIdentity(dev) {
				if (!dev) return '';
				return String(dev.connectMac || dev.deviceId || dev.deviceName || '').toUpperCase();
			},

			isSameDevice(a, b) {
				const ka = this.deviceIdentity(a);
				const kb = this.deviceIdentity(b);
				return !!ka && ka === kb;
			},

			shortDeviceName(name) {
				const s = String(name || '水表')
					.replace(/^热水表-?/, '')
					.replace(/重庆航天职业(技术)?学院(新校区)?-?/, '');
				return s.length > 18 ? s.slice(-18) : s;
			},

			rememberFavoriteDevice(dev) {
				if (!dev) return;
				const key = this.deviceIdentity(dev);
				if (!key) return;
				const next = [dev, ...this.favoriteDevices.filter((d) => this.deviceIdentity(d) !== key)].slice(0, 4);
				this.favoriteDevices = next;
				try { uni.setStorageSync('qzxy_favorite_devices_v1', next); } catch (e) {}
			},

			switchFavoriteDevice(dev) {
				if (!dev || this.isSameDevice(dev, this.boundDevice)) return;
				if (this.isRunning || this.isOperating) {
					return uni.showToast({ title: '请先关闭当前水阀再切换水表', icon: 'none' });
				}
				saveShowerDevice(dev);
				this.boundDevice = dev;
				this.rememberFavoriteDevice(dev);
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				uni.showToast({ title: `已切换到 ${this.shortDeviceName(dev.deviceName)}`, icon: 'none' });
			},

			removeFavoriteDevice(dev) {
				const key = this.deviceIdentity(dev);
				const next = this.favoriteDevices.filter((d) => this.deviceIdentity(d) !== key);
				this.favoriteDevices = next;
				try { uni.setStorageSync('qzxy_favorite_devices_v1', next); } catch (e) {}
			},

			async bindScannedDevice(item) {
				stopScanNearbyMeters();
				this.isScanning = false;
				const cached = this.resolvedDeviceMap[item.deviceId];
				if (cached) {
					saveShowerDevice(cached);
					this.boundDevice = cached;
					this.rememberFavoriteDevice(cached);
					this.showScanModal = false;
					try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
					uni.showToast({ title: `已绑定 ${cached.deviceName}`, icon: 'none' });
					return;
				}
				uni.showLoading({ title: '正在识别水表...', mask: true });
				try {
					const info = await qzxyLookupDeviceByMac(item.deviceId, this.auth);
					uni.hideLoading();
					if (!info) {
						return uni.showToast({ title: '未在趣智系统查到该设备，请选宿舍水表', icon: 'none', duration: 2400 });
					}
					this.resolvedDeviceMap = { ...this.resolvedDeviceMap, [item.deviceId]: info };
					saveShowerDevice(info);
					this.boundDevice = info;
					this.rememberFavoriteDevice(info);
					this.showScanModal = false;
					try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
					uni.showToast({ title: `已绑定 ${info.deviceName}`, icon: 'none' });
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '识别设备失败', icon: 'none' });
				}
			},

			async handleToggleValve() {
				if (this.isOperating) return;
				if (!this.boundDevice) {
					return this.openScanModal();
				}

				try { uni.vibrateShort({ type: 'medium' }); } catch (e) {}
				this.isOperating = true;
				this.lastSettleText = '';

				try {
					if (!this.isRunning) {
						const res = await openShowerValve(this.boundDevice, this.auth, (step) => {
							this.statusText = step;
						});
						if (res.status === 'recovered') {
							this.statusText = '';
							uni.showToast({ title: res.message, icon: 'none', duration: 2400 });
							this.refreshWallet();
						} else if (res.session) {
							this.activeSession = res.session;
							this.statusText = '';
							this.startElapsedTicker();
							uni.showToast({ title: '水阀已开启', icon: 'success' });
						}
					} else {
						const res = await closeAndSettleShower(this.activeSession, this.auth, (step) => {
							this.statusText = step;
						});
						this.activeSession = null;
						this.stopElapsedTicker();
						this.statusText = '';
						if (res && res.rawUpMoney !== null && !isNaN(res.rawUpMoney)) {
							const yuan = (res.rawUpMoney / 1000).toFixed(2);
							this.lastSettleText = `本次用水已结清，扣费 ¥${yuan}`;
							uni.showToast({ title: `已关闭 · 扣费 ¥${yuan}`, icon: 'none', duration: 2400 });
						} else if (res && res.partialMessage) {
							this.lastSettleText = res.partialMessage;
							uni.showToast({ title: '水阀已关闭', icon: 'none', duration: 2000 });
						} else {
							this.lastSettleText = '水阀已关闭并完成结算';
							uni.showToast({ title: '已关闭并结算', icon: 'none', duration: 2000 });
						}
						this.refreshWallet();
						this.fetchBills();
					}
				} catch (e) {
					this.activeSession = getActiveShowerSession();
					if (!this.activeSession) this.stopElapsedTicker();
					this.statusText = '';
					uni.showToast({ title: e.message || '操作失败，请靠近水表重试', icon: 'none', duration: 2600 });
				} finally {
					this.isOperating = false;
				}
			}
		}
	};
</script>

<style scoped>
	.shower-page {
		min-height: 100vh;
		background-color: #FFFFFF;
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
	}

	.status-bar {
		height: var(--status-bar-height, 28px);
	}

	.top-bar {
		height: 48px;
		padding: 0 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.back-btn {
		width: 48px;
		height: 40px;
		display: flex;
		align-items: center;
	}

	.back-icon {
		font-size: 28px;
		color: #1A1A1A;
		line-height: 1;
	}

	.bar-title {
		font-size: 16px;
		font-weight: 700;
		color: #111827;
	}

	.bar-right {
		min-width: 48px;
		text-align: right;
	}

	.bar-right-text {
		font-size: 13px;
		font-weight: 600;
		color: #525B68;
	}

	/* 未登录区 */
	.login-wrap {
		padding: 32px 28px 40px;
	}

	.login-head {
		margin-bottom: 32px;
	}

	.login-title {
		display: block;
		font-size: 24px;
		font-weight: 800;
		color: #111827;
		margin-bottom: 8px;
	}

	.login-sub {
		display: block;
		font-size: 13px;
		color: #5F6B7A;
		line-height: 1.5;
	}

	.mode-tabs {
		position: relative;
		height: 40px;
		border-bottom: 1px solid #ECEFF3;
		display: flex;
		margin-bottom: 24px;
	}

	.mode-line {
		position: absolute;
		bottom: -1px;
		left: 0;
		width: 50%;
		height: 2.5px;
		display: flex;
		justify-content: center;
		transition: transform 0.28s cubic-bezier(0.28, 1.42, 0.56, 1);
	}

	.mode-line::after {
		content: '';
		display: block;
		width: 42px;
		height: 2.5px;
		border-radius: 999px;
		background-color: #1A1A1A;
	}

	.mode-item {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.mode-text {
		font-size: 14px;
		color: #64748B;
		font-weight: 500;
	}

	.mode-text.active {
		color: #111827;
		font-weight: 700;
	}

	.form-body {
		display: flex;
		flex-direction: column;
		gap: 14px;
		margin-bottom: 28px;
	}

	.field-box {
		height: 50px;
		background-color: #F6F7F9;
		border: 1px solid #ECEFF3;
		border-radius: 14px;
		padding: 0 16px;
		display: flex;
		align-items: center;
		box-sizing: border-box;
	}

	.code-row {
		padding-right: 6px;
	}

	.field-input {
		flex: 1;
		height: 50px;
		font-size: 15px;
		font-weight: 600;
		color: #111827;
	}

	.ph {
		color: #9CA3AF;
		font-weight: 400;
	}

	.code-btn {
		height: 36px;
		padding: 0 14px;
		border-radius: 10px;
		background-color: #1A1A1A;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.code-btn.disabled {
		background-color: #E5E7EB;
	}

	.code-btn-text {
		font-size: 12px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.code-btn-text.disabled {
		color: #9CA3AF;
	}

	.primary-pill {
		width: 100%;
		height: 50px;
		line-height: 50px;
		border-radius: 999px;
		background-color: #1A1A1A;
		color: #FFFFFF;
		font-size: 15px;
		font-weight: 600;
		border: none;
	}

	.primary-pill::after {
		border: none;
	}

	.btn-hover {
		opacity: 0.85;
	}

	/* 已登录主控台 */
	.console-wrap {
		flex: 1;
		padding: 12px 22px 36px;
		display: flex;
		flex-direction: column;
	}

	.wallet-row {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		padding: 12px 0 22px;
		border-bottom: 1px solid #F0F0F0;
	}

	.wallet-kicker {
		display: block;
		font-size: 12px;
		color: #525B68;
		font-weight: 600;
		margin-bottom: 6px;
	}

	.wallet-val-row {
		display: flex;
		align-items: baseline;
		gap: 3px;
	}

	.wallet-unit {
		font-size: 16px;
		font-weight: 700;
		color: #111827;
	}

	.wallet-num {
		font-size: 34px;
		font-weight: 800;
		color: #111827;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.wallet-actions {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-bottom: 2px;
	}

	.wallet-refresh {
		font-size: 12px;
		font-weight: 600;
		color: #4B5563;
	}

	.recharge-pill {
		height: 30px;
		padding: 0 14px;
		border-radius: 999px;
		background-color: #1A1A1A;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease, opacity 0.14s ease;
	}

	.recharge-pill:active {
		transform: scale(0.94);
		opacity: 0.85;
	}

	.recharge-pill-text {
		font-size: 12px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.device-panel {
		margin-top: 22px;
		background-color: #F6F7F9;
		border-radius: 18px;
		padding: 16px 18px;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.device-panel:active {
		opacity: 0.78;
	}

	.dp-left {
		flex: 1;
		padding-right: 12px;
	}

	.dp-title-row {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 6px;
	}

	.dp-label {
		font-size: 12px;
		font-weight: 600;
		color: #525B68;
	}

	.dp-badge {
		font-size: 10px;
		font-weight: 600;
		color: #15803D;
		background-color: #DCFCE7;
		padding: 2px 7px;
		border-radius: 999px;
	}

	.dp-name {
		display: block;
		font-size: 15px;
		font-weight: 700;
		color: #111827;
		margin-bottom: 3px;
	}

	.dp-mac {
		display: block;
		font-size: 11px;
		color: #64748B;
		font-variant-numeric: tabular-nums;
	}

	.dp-action {
		font-size: 13px;
		font-weight: 600;
		color: #1F2937;
		flex-shrink: 0;
	}

	/* 中央核心开阀开关 */
	.valve-stage {
		flex: 1;
		min-height: 280px;
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.valve-ring-outer {
		position: absolute;
		width: 204px;
		height: 204px;
		border-radius: 50%;
		border: 1.5px solid #EAECEF;
		transition: all 0.35s ease;
	}

	.valve-ring-outer.ring-running {
		border-color: rgba(220, 38, 38, 0.35);
		background: radial-gradient(circle, rgba(239, 68, 68, 0.14) 0%, rgba(239, 68, 68, 0) 70%);
		animation: valvePulse 2.2s ease-in-out infinite;
	}

	.valve-ring-outer.ring-busy {
		border-color: rgba(26, 26, 26, 0.25);
		animation: valvePulse 1.2s ease-in-out infinite;
	}

	@keyframes valvePulse {
		0%, 100% { transform: scale(0.96); opacity: 0.7; }
		50% { transform: scale(1.08); opacity: 1; }
	}

	.valve-btn {
		position: relative;
		z-index: 2;
		width: 168px;
		height: 168px;
		border-radius: 50%;
		background-color: #1A1A1A;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 0 18px;
		box-sizing: border-box;
		text-align: center;
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.16);
		transition: transform 0.18s cubic-bezier(0.28, 1.4, 0.56, 1), background-color 0.28s ease;
	}

	.valve-btn:active {
		transform: scale(0.93);
	}

	.valve-btn.valve-running {
		background-color: #DC2626;
		box-shadow: 0 18px 42px rgba(220, 38, 38, 0.32);
	}

	.valve-btn.valve-busy {
		background-color: #374151;
	}

	.valve-timer {
		font-size: 28px;
		font-weight: 800;
		color: #FFFFFF;
		font-variant-numeric: tabular-nums;
		margin-bottom: 4px;
		line-height: 1.1;
	}

	.valve-main-text {
		font-size: 18px;
		font-weight: 700;
		color: #FFFFFF;
		letter-spacing: 0.4px;
	}

	.valve-sub-text {
		margin-top: 6px;
		font-size: 11px;
		color: rgba(255, 255, 255, 0.76);
		line-height: 1.35;
	}

	.status-foot {
		text-align: center;
		padding-bottom: 16px;
	}

	.status-msg {
		font-size: 13px;
		font-weight: 600;
		color: #111827;
	}

	.last-settle {
		font-size: 13px;
		font-weight: 600;
		color: #15803D;
	}

	.status-tip {
		font-size: 12px;
		color: #64748B;
	}

	/* 月度用水账单 */
	.bill-section {
		margin-top: 12px;
		padding-top: 20px;
		border-top: 1px solid #F0F0F0;
	}

	.bill-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 4px 0 10px;
	}

	.bill-head:active {
		opacity: 0.65;
	}

	.bill-toggle {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.bill-toggle-text {
		font-size: 12px;
		font-weight: 600;
		color: #4B5563;
	}

	.bill-chevron {
		font-size: 16px;
		color: #64748B;
		line-height: 1;
		display: inline-block;
		transform: rotate(90deg);
		transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.bill-chevron.open {
		transform: rotate(-90deg);
	}

	.bill-body {
		animation: billReveal 0.24s cubic-bezier(0.22, 1, 0.36, 1);
	}

	@keyframes billReveal {
		0% { opacity: 0; transform: translateY(-6px); }
		100% { opacity: 1; transform: translateY(0); }
	}

	.bill-subbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 6px 0 8px;
	}

	.bill-subbar-tip {
		font-size: 11px;
		color: #94A3B8;
	}

	.bill-head-left {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}

	.bill-title {
		font-size: 15px;
		font-weight: 700;
		color: #111827;
	}

	.bill-sum {
		font-size: 12px;
		color: #525B68;
		font-variant-numeric: tabular-nums;
	}

	.month-nav {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.month-arrow {
		font-size: 18px;
		color: #1F2937;
		padding: 2px 6px;
		line-height: 1;
	}

	.month-arrow.disabled {
		color: #D1D5DB;
	}

	.month-label {
		font-size: 12px;
		font-weight: 600;
		color: #374151;
		font-variant-numeric: tabular-nums;
	}

	.bill-empty {
		padding: 28px 0 18px;
		text-align: center;
	}

	.bill-empty-text {
		font-size: 13px;
		color: #64748B;
	}

	.bill-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 14px 0;
		border-bottom: 1px solid #F1F3F5;
	}

	.bill-row.no-border {
		border-bottom: none;
	}

	.bill-row-left {
		flex: 1;
		padding-right: 12px;
	}

	.bill-desc {
		display: block;
		font-size: 14px;
		font-weight: 600;
		color: #111827;
		margin-bottom: 3px;
	}

	.bill-time {
		display: block;
		font-size: 12px;
		color: #64748B;
		font-variant-numeric: tabular-nums;
	}

	.bill-amt {
		font-size: 15px;
		font-weight: 700;
		color: #111827;
		font-variant-numeric: tabular-nums;
		flex-shrink: 0;
	}

	.bill-amt.amt-in {
		color: #15803D;
	}

	/* 扫描弹窗 */
	.scan-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1200;
		background-color: rgba(0, 0, 0, 0.38);
		backdrop-filter: blur(4px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 28px;
		box-sizing: border-box;
	}

	.scan-card {
		width: 100%;
		max-width: 332px;
		background-color: #FFFFFF;
		border-radius: 24px;
		padding: 22px 20px 18px;
		box-sizing: border-box;
		box-shadow: 0 24px 56px rgba(0, 0, 0, 0.18);
	}

	.scan-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		margin-bottom: 16px;
	}

	.scan-title {
		display: block;
		font-size: 18px;
		font-weight: 700;
		color: #111827;
	}

	.scan-sub {
		display: block;
		margin-top: 4px;
		font-size: 12px;
		color: #64748B;
	}

	.scan-rescan {
		font-size: 13px;
		font-weight: 600;
		color: #1F2937;
		padding-top: 2px;
	}

	.scan-list {
		max-height: 260px;
		margin-bottom: 16px;
	}

	.scan-empty {
		padding: 34px 10px;
		text-align: center;
	}

	.scan-empty-text {
		font-size: 13px;
		color: #64748B;
		line-height: 1.5;
	}

	.scan-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 13px 0;
		border-bottom: 1px solid #F1F3F5;
	}

	.scan-item:active {
		opacity: 0.6;
	}

	.scan-item-left {
		flex: 1;
		padding-right: 10px;
	}

	.scan-dev-name {
		display: block;
		font-size: 14px;
		font-weight: 600;
		color: #111827;
	}

	.scan-dev-mac {
		display: block;
		margin-top: 2px;
		font-size: 11px;
		color: #64748B;
		font-variant-numeric: tabular-nums;
	}

	.scan-item-right {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.scan-rssi {
		font-size: 11px;
		color: #64748B;
		font-variant-numeric: tabular-nums;
	}

	.scan-bind-txt {
		font-size: 13px;
		font-weight: 600;
		color: #111827;
	}

	.scan-close-btn {
		height: 44px;
		border-radius: 14px;
		background-color: #F4F4F4;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.scan-close-text {
		font-size: 14px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.recharge-card {
		padding-bottom: 18px;
	}

	.rc-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin: 14px 0 12px;
	}

	.rc-tier {
		width: calc((100% - 20px) / 3);
		box-sizing: border-box;
		padding: 12px 6px;
		border-radius: 14px;
		background-color: #F6F7F9;
		border: 1.5px solid transparent;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.rc-tier.active {
		background-color: #EFF6FF;
		border-color: #1677FF;
	}

	.rc-tier-amt {
		font-size: 17px;
		font-weight: 700;
		color: #111827;
		font-variant-numeric: tabular-nums;
	}

	.rc-tier.active .rc-tier-amt {
		color: #1677FF;
	}

	.rc-tier-give {
		margin-top: 3px;
		font-size: 10px;
		font-weight: 600;
		color: #EA580C;
	}

	.rc-custom-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		background-color: #F6F7F9;
		border-radius: 14px;
		padding: 10px 14px;
		margin-bottom: 14px;
	}

	.rc-custom-label {
		font-size: 13px;
		font-weight: 600;
		color: #374151;
		margin-right: 10px;
	}

	.rc-custom-input {
		flex: 1;
		text-align: right;
		font-size: 14px;
		font-weight: 600;
		color: #111827;
	}

	.rc-pay-btn {
		height: 46px;
		border-radius: 14px;
		background-color: #1677FF;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.rc-pay-btn.disabled {
		opacity: 0.6;
	}

	.rc-pay-text {
		font-size: 15px;
		font-weight: 700;
		color: #FFFFFF;
	}

	/* 钱包本月消费胶囊 & 常用水表快切 */
	.wallet-month-pill {
		margin-left: 8px;
		padding: 3px 8px;
		border-radius: 999px;
		background: #F1F5F9;
		font-size: 11px;
		font-weight: 600;
		color: #475569;
		align-self: center;
	}

	.fav-devices-wrap {
		margin-top: 10px;
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.fav-devices-label {
		font-size: 11px;
		font-weight: 600;
		color: #94A3B8;
		flex-shrink: 0;
	}

	.fav-devices-scroll {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
	}

	.fav-devices-row {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 2px 0;
	}

	.fav-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border-radius: 999px;
		background: #F3F4F6;
	}

	.fav-chip.active {
		background: #111827;
	}

	.fav-chip-name {
		font-size: 11px;
		font-weight: 600;
		color: #374151;
	}

	.fav-chip.active .fav-chip-name {
		color: #FFFFFF;
	}

	.fav-chip-del {
		font-size: 13px;
		color: #9CA3AF;
		padding: 0 2px;
	}
</style>
