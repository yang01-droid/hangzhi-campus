<template>
	<view class="login-page" v-if="!isCheckingAuth">
		<view class="status-bar"></view>

		<!-- 顶部校徽与品牌区 -->
		<view class="brand-header">
			<view class="logo-ring">
				<image class="school-logo" src="../../static/school_logo.png" mode="aspectFit"></image>
			</view>
			<text class="brand-title">航职校园</text>
			<text class="brand-sub">账号密码与「重庆航天职院」官方完全一致</text>
		</view>

		<!-- 登录方式切换胶囊（黑白主题） -->
		<view class="mode-switch">
			<view class="mode-slider" :style="{ transform: loginMode === 'phone' ? 'translateX(100%)' : 'translateX(0%)' }"></view>
			<view class="mode-tab" @click="setMode('account')">
				<text class="mode-tab-text" :class="{ active: loginMode === 'account' }">学号登录</text>
			</view>
			<view class="mode-tab" @click="setMode('phone')">
				<text class="mode-tab-text" :class="{ active: loginMode === 'phone' }">手机号登录</text>
			</view>
		</view>

		<!-- 学号密码表单 -->
		<view class="form-section" v-if="loginMode === 'account'">
			<view class="field-group">
				<text class="field-label">学号</text>
				<view class="input-box">
					<input
						class="field-input"
						type="text"
						v-model="stuId"
						placeholder="请输入学号"
						placeholder-class="ph-style"
						confirm-type="next"
					/>
				</view>
			</view>

			<view class="field-group">
				<text class="field-label">密码</text>
				<view class="input-box pwd-box">
					<input
						class="field-input pwd-input"
						:type="isPasswordVisible ? 'text' : 'password'"
						v-model="password"
						placeholder="请输入与重庆航天职院一致的密码"
						placeholder-class="ph-style"
						confirm-type="done"
						@confirm="doNativeLogin"
					/>
					<text class="toggle-pwd" @click="isPasswordVisible = !isPasswordVisible">
						{{ isPasswordVisible ? '隐藏' : '显示' }}
					</text>
				</view>
				<text class="pwd-same-tip">提示：直接输入「重庆航天职院」官方同款学号和密码，无需另行注册</text>
			</view>
		</view>

		<!-- 手机号验证码表单 -->
		<view class="form-section" v-else>
			<view class="field-group">
				<text class="field-label">手机号</text>
				<view class="input-box">
					<input
						class="field-input"
						type="number"
						v-model="phoneNumber"
						placeholder="请输入绑定手机号"
						placeholder-class="ph-style"
						maxlength="11"
					/>
				</view>
			</view>

			<view class="field-group">
				<text class="field-label">验证码</text>
				<view class="input-box code-box">
					<input
						class="field-input code-input"
						type="number"
						v-model="verifyCode"
						placeholder="请输入短信验证码"
						placeholder-class="ph-style"
						maxlength="6"
						confirm-type="done"
						@confirm="doPhoneLogin"
					/>
					<view class="code-btn" :class="{ disabled: countdown > 0 }" @click="sendCode">
						<text class="code-btn-text" :class="{ disabled: countdown > 0 }">
							{{ countdown > 0 ? countdown + 's' : '获取验证码' }}
						</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 悬浮协议条 + 右侧黑胶囊同意按钮 -->
		<view class="agree-bar">
			<text class="agree-copy">
				请阅读并同意
				<text class="agree-bold" @click="showPolicy('terms')"> 用户协议 </text>
				和
				<text class="agree-bold" @click="showPolicy('privacy')"> 隐私权条款</text>
			</text>
			<view class="agree-pill" :class="{ 'pill-checked': agreed }" @click="agreed = !agreed">
				<text class="agree-pill-text" :class="{ 'pill-text-checked': agreed }">{{ agreed ? '已同意' : '同意' }}</text>
			</view>
		</view>

		<!-- 主登录按钮（纯黑胶囊） -->
		<button
			class="black-pill-btn"
			hover-class="btn-hover"
			@click="loginMode === 'account' ? doNativeLogin() : doPhoneLogin()"
		>
			{{ loginMode === 'account' ? '安全登录' : '验证并登录' }}
		</button>

		<LaunchReveal v-if="showLaunchReveal" @done="showLaunchReveal = false" />
	</view>
</template>

<script>
	import JSEncrypt from 'jsencrypt';
	import LaunchReveal from '@/components/LaunchReveal.vue';
	import { consumeColdLaunchReveal } from '@/utils/tabTransition.js';
	import { isLoggedIn, fetchPcUserInfo, getPcUmpToken, getUmpFinalToken, parseMaybeJson, clearAuthStorage, normalizeStuId } from '@/utils/auth.js';
	import { ensureUserSession } from '@/utils/appMeta.js';
	import { DEMO_STU_ID, DEMO_PASSWORD, seedDemoAccount } from '@/utils/demoData.js';
	const PC_CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

	export default {
		components: { LaunchReveal },
		data() {
			return {
				showLaunchReveal: !isLoggedIn() && consumeColdLaunchReveal(),
				loginMode: 'account',
				stuId: '',
				password: '',
				target: '',
				isPasswordVisible: false,
				agreed: true,
				phoneNumber: '',
				verifyCode: '',
				countdown: 0,
				timer: null,
				redirectTimer: null,
				isCheckingAuth: isLoggedIn()
			};
		},
		onLoad(options) {
			if (options && options.target) this.target = options.target;
			if (isLoggedIn()) {
				this.isCheckingAuth = true;
				uni.switchTab({
					url: '/pages/index/index',
					fail: () => uni.reLaunch({ url: '/pages/index/index' })
				});
			} else {
				this.isCheckingAuth = false;
			}
		},
		onReady() {
			// #ifdef APP-PLUS
			if (!this.isCheckingAuth && !this.showLaunchReveal) {
				try { plus.navigator.closeSplashscreen(); } catch (e) {}
			}
			// #endif
		},
		onUnload() {
			if (this.timer) { clearInterval(this.timer); this.timer = null; }
			if (this.redirectTimer) { clearTimeout(this.redirectTimer); this.redirectTimer = null; }
		},
		methods: {
			setMode(mode) {
				if (this.loginMode === mode) return;
				this.loginMode = mode;
				try { uni.vibrateShort({}); } catch (e) {}
			},

			goHome(delay = 0) {
				if (this.redirectTimer) clearTimeout(this.redirectTimer);
				this.redirectTimer = setTimeout(() => {
					uni.reLaunch({ url: '/pages/index/index' });
				}, delay);
			},

			async sendCode() {
				if (this.countdown > 0) return;
				const targetPhone = this.phoneNumber.trim();
				if (!targetPhone) return uni.showToast({ title: '请先输入手机号', icon: 'none' });
				if (!/^1[3-9]\d{9}$/.test(targetPhone)) return uni.showToast({ title: '手机号格式不正确', icon: 'none' });

				uni.showLoading({ title: '发送中...', mask: true });
				try {
					const res = await uni.request({
						url: `http://sc.cqepc.cn:10001/center-auth-server/getPhoneCode?phone=${targetPhone}`,
						method: 'GET',
						header: { 'User-Agent': PC_CHROME_UA }
					});
					uni.hideLoading();
					if (res.statusCode === 200) {
						uni.showToast({ title: '验证码已发送', icon: 'success' });
						if (this.timer) clearInterval(this.timer);
						this.countdown = 60;
						this.timer = setInterval(() => {
							this.countdown--;
							if (this.countdown <= 0) {
								clearInterval(this.timer);
								this.timer = null;
							}
						}, 1000);
					} else {
						uni.showToast({ title: '发送失败，请稍后重试', icon: 'none' });
					}
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: '网络异常，发送失败', icon: 'none' });
				}
			},

			async doPhoneLogin() {
				if (!this.agreed) return uni.showToast({ title: '请先点击同意用户协议与隐私条款', icon: 'none' });
				if (!this.phoneNumber.trim() || !this.verifyCode.trim()) {
					return uni.showToast({ title: '请输入手机号和验证码', icon: 'none' });
				}

				uni.removeStorageSync('sessionCookie');
				uni.removeStorageSync('authToken');
				uni.removeStorageSync('umpToken');
				uni.removeStorageSync('stuId');
				uni.removeStorageSync('isLogin');
				// #ifdef APP-PLUS
				plus.navigator.removeAllCookie();
				// #endif

				uni.showLoading({ title: '正在登录...', mask: true });
				try {
					const res = await uni.request({
						url: 'http://sc.cqepc.cn:10001/center-auth-server/sso/doLogin',
						method: 'POST',
						header: {
							'Content-Type': 'application/json',
							'User-Agent': PC_CHROME_UA,
							'Origin': 'http://sc.cqepc.cn:10001',
							'Referer': 'http://sc.cqepc.cn:10001/new_office_hall/',
							'Accept': 'application/json, text/plain, */*'
						},
						data: {
							name: this.phoneNumber.trim(),
							verifyCode: this.verifyCode.trim(),
							universityId: '100259',
							inSideLoginType: 'PHONE_CODE'
						}
					});

					const phoneBody = parseMaybeJson(res.data) || {};
					if (String(phoneBody.code) === '200' || phoneBody.msg === '登录成功！') {
						const authToken = phoneBody.data;
						uni.setStorageSync('authToken', authToken);

						const rawCookie = res.header['Set-Cookie'] || res.header['set-cookie'];
						if (rawCookie) {
							const cleanCookies = [];
							const cookieArr = Array.isArray(rawCookie) ? rawCookie : [rawCookie];
							cookieArr.forEach(c => {
								if (c && typeof c === 'string') cleanCookies.push(c.split(';')[0].trim());
							});
							const finalCleanCookie = cleanCookies.join('; ');
							uni.setStorageSync('sessionCookie', finalCleanCookie);
							// #ifdef APP-PLUS
							plus.navigator.setCookie('http://sc.cqepc.cn', finalCleanCookie);
							plus.navigator.setCookie('http://sc.cqepc.cn:10001', finalCleanCookie);
							// #endif
						}

						uni.setStorageSync('isLogin', true);
						let finalUmpToken = null;
						try { finalUmpToken = await getPcUmpToken(authToken, true); } catch (e) {
							try { finalUmpToken = await getUmpFinalToken(authToken, true); } catch (e2) { console.warn('大厅令牌获取失败', e2); }
						}
						if (finalUmpToken) uni.setStorageSync('umpToken', finalUmpToken);
						await this.fetchUserInfo();
						try { await ensureUserSession(true); } catch (e) {}

						uni.hideLoading();
						uni.showToast({ title: '登录成功', icon: 'success' });
						this.goHome(600);
					} else {
						throw new Error(phoneBody.msg || '验证码错误或已过期');
					}
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '网络异常', icon: 'none' });
				}
			},

			encryptPassword(rawPwd) {
				const jse = new JSEncrypt();
				const rawKey = 'MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDACwPDxYycdCiNeblZa9LjvDzbiZU1vc9gKRcG/pGjZ/DJkI4HmoUE2r/o6SfB5az3s+H5JDzmOMVQ63hD7LZQGR4k3iYWnCg3UpQZkZEtFtXBXsQHjKVJqCiEtK+gtxz4WnriDjf+e/CxJ7OD03e7sy5NY/akVmYNtghKZzz6jwIDAQAB'.trim();
				jse.setPublicKey(`-----BEGIN PUBLIC KEY-----\n${rawKey}\n-----END PUBLIC KEY-----`);
				return jse.encrypt(String(rawPwd).trim()) || '';
			},

			showPolicy(type) {
				// 完整《用户协议》/《隐私政策》在新页面展示（旧版弹窗文案已过时，2026-12 更新为 v2）
				uni.navigateTo({ url: '/pages/docs/docs?type=' + (type === 'privacy' ? 'privacy' : 'terms') });
			},

			async doNativeLogin() {
				if (!this.agreed) return uni.showToast({ title: '请先点击同意用户协议与隐私条款', icon: 'none' });
				if (!this.stuId.trim() || !this.password) return uni.showToast({ title: '请输入学号和密码', icon: 'none' });

				clearAuthStorage();

				// 内置演示账号（20280001 / admin）：纯离线模拟数据，不请求学校真实服务器
				if (this.stuId.trim() === DEMO_STU_ID && String(this.password).trim() === DEMO_PASSWORD) {
					seedDemoAccount();
					uni.showToast({ title: '已进入演示账号', icon: 'success' });
					this.goHome(500);
					return;
				}

				uni.showLoading({ title: '正在登录...', mask: true });
				try {
					const cipher = this.encryptPassword(this.password);
					if (!cipher) throw new Error('密码加密失败，请重试');
					const finalPwd = encodeURIComponent(JSON.stringify([cipher]));
					uni.setStorageSync('pwdCipher', finalPwd);

					const res = await uni.request({
						url: 'http://sc.cqepc.cn:10001/center-auth-server/sso/doLogin',
						method: 'POST',
						header: {
							'Content-Type': 'application/json',
							'User-Agent': PC_CHROME_UA,
							'Origin': 'http://sc.cqepc.cn:10001',
							'Referer': 'http://sc.cqepc.cn:10001/new_office_hall/',
							'Accept': 'application/json, text/plain, */*'
						},
						data: { name: this.stuId.trim(), pwd: finalPwd, universityId: '100259', verifyCode: '' }
					});

					const loginBody = parseMaybeJson(res.data) || {};
					if (String(loginBody.code) === '200' || loginBody.msg === '登录成功！') {
						const authToken = loginBody.data;
						uni.setStorageSync('authToken', authToken);
						const rawCookie = res.header['Set-Cookie'] || res.header['set-cookie'];
						if (rawCookie) {
							const cleanCookies = [];
							const cookieArr = Array.isArray(rawCookie) ? rawCookie : [rawCookie];
							cookieArr.forEach(c => {
								if (c && typeof c === 'string') cleanCookies.push(c.split(';')[0].trim());
							});
							const finalCleanCookie = cleanCookies.join('; ');
							uni.setStorageSync('sessionCookie', finalCleanCookie);
							// #ifdef APP-PLUS
							plus.navigator.setCookie('http://sc.cqepc.cn', finalCleanCookie);
							plus.navigator.setCookie('http://sc.cqepc.cn:10001', finalCleanCookie);
							// #endif
						}
						// 输入值先放 pending，等档案接口给出 staffcode 再落盘；
						// 直接写会让「用户把班级代码当学号输」永久生效
						uni.setStorageSync('pendingStuId', this.stuId.trim());
						uni.setStorageSync('isLogin', true);

						let finalUmpToken = null;
						try { finalUmpToken = await getPcUmpToken(authToken, true); } catch (e) {
							try { finalUmpToken = await getUmpFinalToken(authToken, true); } catch (e2) { console.warn('大厅令牌获取失败', e2); }
						}
						if (finalUmpToken) uni.setStorageSync('umpToken', finalUmpToken);
						await this.fetchUserInfo();
						try { await ensureUserSession(true); } catch (e) {}

						uni.hideLoading();
						uni.showToast({ title: '登录成功', icon: 'success' });
						this.goHome(600);
					} else {
						throw new Error(loginBody.msg || '学号或密码错误');
					}
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '网络异常', icon: 'none' });
				}
			},

			async fetchUserInfo() {
				try {
					const savedToken = uni.getStorageSync('pcUmpToken') || uni.getStorageSync('umpToken');
					const pcUi = await fetchPcUserInfo(savedToken);
					if (pcUi && (pcUi.userName || pcUi.name || pcUi.realName)) {
						return;
					}
					const savedCookie = uni.getStorageSync('sessionCookie');
					if (!savedToken) return;
					const res = await uni.request({
						url: 'http://sc.cqepc.cn:10001/ump/user/front/info',
						method: 'POST',
						timeout: 12000,
						header: {
							'User-Agent': PC_CHROME_UA,
							'Referer': 'http://sc.cqepc.cn:10001/new_office_hall/',
							'Accept': 'application/json, text/plain, */*',
							'Content-Type': 'application/x-www-form-urlencoded',
							'Cache-Control': 'no-cache',
							'token': savedToken,
							'micToken': savedToken,
							'Cookie': savedCookie || ''
						},
						data: { appCode: 'officeHallApplicationCode', clientCategory: 'ANDROID', appVersion: 'V6.3.001', appKey: 'mobileplatform' }
					});
					const resData = parseMaybeJson(res.data) || {};
					const userInfo = (resData.content && resData.content.userInfo) || (resData.data && resData.data.userInfo) || resData.userInfo;
					if (userInfo && (String(resData.code) === '200' || String(resData.code) === '40001')) {
						uni.setStorageSync('userName', userInfo.userName || userInfo.name || userInfo.realName || '同学');
						uni.setStorageSync('className', userInfo.className || userInfo.classes || userInfo.majorName || userInfo.departmentName || '');
						uni.setStorageSync('majorName', userInfo.majorName || '');
						if (userInfo.sex || userInfo.gender) uni.setStorageSync('gender', userInfo.sex || userInfo.gender);
						if (userInfo.phone || userInfo.mobile) uni.setStorageSync('myPhone', userInfo.phone || userInfo.mobile);

						// classCode 是班级代码（如 240210204），必须单独存下来用于排除，不能当学号
						if (userInfo.classCode) uni.setStorageSync('classCode', String(userInfo.classCode).trim());
						const officialStuId = normalizeStuId(
							userInfo.staffcode || userInfo.staffCode || userInfo.staffcodeNo || '',
							userInfo.classCode || ''
						);
						if (officialStuId) {
							const prev = String(uni.getStorageSync('stuId') || '');
							uni.setStorageSync('stuId', officialStuId);
							uni.removeStorageSync('pendingStuId');
							console.log('[login] 学号已按办事大厅 staffcode 校正:', prev, '->', officialStuId);
						} else {
							console.warn('[login] staffcode 不可用或被判定为 classCode:', userInfo.staffcode, userInfo.classCode);
						}
					}
				} catch (e) {
					console.error('档案同步异常:', e);
				} finally {
					// 兜底：档案接口没给出 staffcode 时，退回用户输入值，
					// 但必须排除 classCode（班级代码），否则 240210204 会被当学号存下来
					try {
						if (!uni.getStorageSync('stuId')) {
							const pending = normalizeStuId(uni.getStorageSync('pendingStuId'));
							if (pending) {
								uni.setStorageSync('stuId', pending);
								uni.removeStorageSync('pendingStuId');
								console.log('[login] 档案未返回 staffcode，退回输入值:', pending);
							}
						}
					} catch (e2) {}
				}
			}
		}
	};
</script>

<style scoped>
	.login-page {
		min-height: 100vh;
		background-color: #FFFFFF;
		padding: 0 28px 44px;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
	}

	.status-bar {
		height: var(--status-bar-height, 28px);
	}

	/* 顶部校徽与标题区 */
	.brand-header {
		margin-top: 48px;
		margin-bottom: 34px;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.logo-ring {
		width: 78px;
		height: 78px;
		border-radius: 24px;
		background-color: #F7F7F7;
		border: 1px solid #EFEFEF;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 18px;
	}

	.school-logo {
		width: 56px;
		height: 56px;
	}

	.brand-title {
		font-size: 25px;
		font-weight: 700;
		color: #1A1A1A;
		letter-spacing: 0.5px;
		margin-bottom: 6px;
	}

	.brand-sub {
		font-size: 13px;
		color: #525B68;
		font-weight: 400;
	}

	/* 极简底线滑动切换（避免满屏黑白胶囊） */
	.mode-switch {
		position: relative;
		height: 40px;
		border-bottom: 1px solid #ECEFF3;
		display: flex;
		align-items: center;
		margin-bottom: 26px;
	}

	.mode-slider {
		position: absolute;
		bottom: -1px;
		left: 0;
		width: 50%;
		height: 2.5px;
		display: flex;
		justify-content: center;
		transition: transform 0.28s cubic-bezier(0.28, 1.42, 0.56, 1);
		z-index: 1;
	}

	.mode-slider::after {
		content: '';
		display: block;
		width: 44px;
		height: 2.5px;
		border-radius: 999px;
		background-color: #1A1A1A;
	}

	.mode-tab {
		position: relative;
		z-index: 2;
		flex: 1;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.mode-tab-text {
		font-size: 14px;
		font-weight: 500;
		color: #64748B;
		transition: color 0.2s ease;
	}

	.mode-tab-text.active {
		color: #111827;
		font-weight: 700;
	}

	/* 表单输入区 */
	.form-section {
		display: flex;
		flex-direction: column;
		gap: 18px;
		margin-bottom: 26px;
	}

	.field-group {
		display: flex;
		flex-direction: column;
		gap: 7px;
	}

	.field-label {
		font-size: 12px;
		font-weight: 600;
		color: #555555;
		padding-left: 2px;
	}

	.input-box {
		position: relative;
		height: 50px;
		background-color: #F6F6F6;
		border: 1px solid #EFEFEF;
		border-radius: 14px;
		padding: 0 16px;
		display: flex;
		align-items: center;
		box-sizing: border-box;
	}

	.field-input {
		flex: 1;
		height: 50px;
		font-size: 15px;
		font-weight: 600;
		color: #1A1A1A;
		background: transparent;
	}

	.pwd-input {
		padding-right: 44px;
	}

	.ph-style {
		color: #B8B8B8;
		font-size: 14px;
		font-weight: 400;
	}

	.toggle-pwd {
		position: absolute;
		right: 14px;
		font-size: 12px;
		font-weight: 500;
		color: #888888;
		padding: 6px 4px;
	}

	.code-box {
		padding-right: 6px;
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
		transition: opacity 0.16s ease, transform 0.14s ease;
	}

	.code-btn:active {
		transform: scale(0.95);
		opacity: 0.85;
	}

	.code-btn.disabled {
		background-color: #E5E5E5;
	}

	.code-btn-text {
		font-size: 12px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.code-btn-text.disabled {
		color: #999999;
	}

	/* 悬浮协议条 + 右侧「同意」黑胶囊 */
	.agree-bar {
		background-color: #FFFFFF;
		border-radius: 14px;
		padding: 12px 14px 12px 16px;
		box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
		border: 1px solid #F2F2F2;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 20px;
	}

	.agree-copy {
		flex: 1;
		font-size: 12px;
		color: #888888;
		line-height: 1.5;
	}

	.agree-bold {
		color: #1A1A1A;
		font-weight: 600;
	}

	.agree-pill {
		height: 28px;
		padding: 0 13px;
		border-radius: 999px;
		background-color: #F2F2F2;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: background-color 0.2s ease, transform 0.14s ease;
	}

	.agree-pill:active {
		transform: scale(0.92);
	}

	.agree-pill.pill-checked {
		background-color: #1A1A1A;
	}

	.agree-pill-text {
		font-size: 11px;
		font-weight: 600;
		color: #666666;
	}

	.pill-text-checked {
		color: #FFFFFF;
	}

	/* 纯黑胶囊主按钮 */
	.black-pill-btn {
		width: 100%;
		height: 52px;
		line-height: 52px;
		border-radius: 999px;
		background-color: #1A1A1A;
		color: #FFFFFF;
		font-size: 15px;
		font-weight: 600;
		letter-spacing: 0.8px;
		border: none;
	}

	.black-pill-btn::after {
		border: none;
	}

	.btn-hover {
		opacity: 0.84;
	}

	.pwd-same-tip {
		display: block;
		margin-top: 8px;
		font-size: 12px;
		color: #184A8C;
		font-weight: 500;
		line-height: 1.5;
	}
</style>
