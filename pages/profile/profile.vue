<template>
	<view
		class="page"
		@touchstart="onTouchStart"
		@touchmove="onTouchMove"
		@touchend="onTouchEnd"
	>
		<!-- 毛玻璃收起导航栏 -->
		<view class="glass-nav" :style="navBarStyle">
			<view class="nav-status"></view>
			<view class="nav-row">
				<view class="nav-collapsed-user" :style="navUserStyle" @click="handleUserClick">
					<view class="mini-avatar">
						<image v-if="userAvatar" class="mini-avatar-img" :src="userAvatar" mode="aspectFill"></image>
						<text v-else class="mini-avatar-initial">{{ avatarInitial }}</text>
					</view>
					<text class="nav-user-title">{{ userName }}</text>
				</view>

				<text class="nav-cover-btn" :class="{ 'btn-over-photo': !!bgMedia && collapseProgress < 0.5 }" @click="changeBgMedia">
					{{ bgMedia ? '更换封面' : '设置封面' }}
				</text>
			</view>
		</view>

		<!-- 视差头图（支持下拉放大回弹 + 上滑慢速视差） -->
		<view
			class="hero-stage"
			:class="{ 'is-springing': !isPulling }"
			:style="{ height: (204 + pullY) + 'px' }"
		>
			<view
				class="cover-media"
				:class="{ 'is-springing': !isPulling }"
				:style="coverTransformStyle"
			>
				<image v-if="bgMedia" :src="bgMedia" mode="aspectFill" class="cover-img"></image>
				<view v-else class="cover-default"></view>
				<view v-if="bgMedia" class="cover-scrim"></view>
			</view>

			<!-- 参考图左屏风格：大字号标题 + 头像 -->
			<view class="hero-identity" :style="heroIdentityStyle" @click="handleUserClick">
				<view class="hero-meta">
					<text class="hero-name" :class="{ 'on-photo': !!bgMedia }">{{ userName }}</text>
					<text class="hero-sub" :class="{ 'sub-on-photo': !!bgMedia }">{{ className }}</text>
				</view>
				<view class="hero-avatar" @click.stop="changeAvatar">
					<image v-if="userAvatar" class="avatar-img" :src="userAvatar" mode="aspectFill"></image>
					<text v-else class="avatar-initial">{{ avatarInitial }}</text>
				</view>
			</view>
		</view>

		<!-- 纯净无图标独立圆角列表卡片 -->
		<view class="list-container">
			<!-- 毕业离校倒计时（根据学号自动推算，点击可自定义日期） -->
			<picker mode="date" :value="graduationDate" start="2025-01-01" end="2035-12-31" @change="onGradDateChange">
				<view class="grad-band">
					<view class="grad-top">
						<view class="grad-left">
							<text class="grad-title">毕业离校倒计时</text>
							<text class="grad-sub">{{ graduationDateDisplay }} · 点击自定义</text>
						</view>
						<view class="grad-days-wrap" v-if="gradRemainingMs > 0">
							<text class="grad-days-num">{{ gradDaysInt }}</text>
							<text class="grad-days-frac">.{{ gradDaysFrac }}</text>
							<text class="grad-days-unit">天</text>
						</view>
						<text class="grad-done-text" v-else>毕业快乐</text>
					</view>
					<view class="grad-bar-row">
						<view class="grad-track">
							<view class="grad-fill" :style="{ width: gradBarWidth + '%' }">
								<view class="grad-shimmer"></view>
								<view class="grad-tip-dot"></view>
							</view>
						</view>
						<text class="grad-pct">{{ gradProgressPct }}%</text>
					</view>
				</view>
			</picker>

			<view class="item-card" @click="navToPersonalProfile">
				<view class="item-text">
					<text class="item-title">个人资料</text>
					<text class="item-desc">学号、班级、手机号与绑定宿舍 {{ dormRoom || '未绑定' }}</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="goSchedule">
				<view class="item-text">
					<text class="item-title">我的课表</text>
					<text class="item-desc">已同步 {{ courseCount }} 门课程，点击查看完整周课表</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="openOnlineCourse">
				<view class="item-text">
					<text class="item-title">网课服务</text>
					<text class="item-desc">第三方网课学习平台快捷跳转入口</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="replayGuide">
				<view class="item-text">
					<text class="item-title">使用指南</text>
					<text class="item-desc">重温首页、水电缴费、洗澡与签到快捷操作</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="openFeedbackModal">
				<view class="item-text">
					<text class="item-title">消息与反馈</text>
					<text class="item-desc">回看收到的校园通知，或随时私信管理员</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="openChatBoard">
				<view class="item-text">
					<view class="item-title-row">
						<text class="item-title">校园聊天板</text>
						<text class="feat-brand-tag tag-chat">公开</text>
					</view>
					<text class="item-desc">全校同学都能看到，说点什么吧</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="clearCache">
				<view class="item-text">
					<text class="item-title">清除缓存</text>
					<text class="item-desc">当前占用 {{ cacheSize }}，清理本地缓存与旧凭证</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="navToAbout">
				<view class="item-text">
					<view class="item-title-row">
						<text class="item-title">关于航职校园</text>
						<text class="item-update-badge" v-if="hasAppUpdate">可更新</text>
					</view>
					<text class="item-desc">
						v{{ appVersion }}{{ totalUsersCount !== null ? (' · 已有 ' + totalUsersCount + ' 位同学使用') : ' · 版本检测与使用统计' }}
					</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="item-card" @click="navToSettings">
				<view class="item-text">
					<text class="item-title">账号与设置</text>
					<text class="item-desc">查看账号安全状态或退出当前登录</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="colophon">
				<text class="colophon-text">航职校园 {{ appVersion }}</text>
			</view>
		</view>

		<FloatingTabBar current="profile" />
	</view>
</template>

<script>
	import FloatingTabBar from '@/components/FloatingTabBar.vue';
	import { checkAppUpdate, getCachedUpdateInfo, getCachedUsageStats } from '@/utils/appMeta.js';

	export default {
		components: { FloatingTabBar },
		data() {
			return {
				userName: '点击登录',
				className: '登录重庆航天职院统一身份认证',
				isLogin: false,
				dormRoom: '',
				courseCount: 0,
				cacheSize: '0KB',
				appVersion: '1.0.1',
				bgMedia: '',
				userAvatar: '',
				graduationDate: '2027-06-30',
				enrollDate: '2024-09-01',
				gradNowTick: Date.now(),
				gradBarWidth: 0,
				_gradTimer: null,
				hasAppUpdate: false,
				totalUsersCount: null,

				scrollTop: 0,
				touchStartY: 0,
				isPulling: false,
				pullY: 0
			};
		},
		computed: {
			avatarInitial() {
				if (!this.isLogin || !this.userName) return '航';
				return this.userName.slice(-1);
			},
			graduationDateDisplay() {
				return (this.graduationDate || '2027-06-30').replace(/-/g, '.');
			},
			gradRemainingMs() {
				const target = new Date((this.graduationDate || '2027-06-30').replace(/-/g, '/')).getTime();
				return Math.max(0, target - this.gradNowTick);
			},
			gradDaysInt() {
				return String(Math.floor(this.gradRemainingMs / 86400000));
			},
			/** 天的小数部分，6 位：0.000001 天 = 86.4ms，末位对应"秒后一位" */
			gradDaysFrac() {
				const s = (this.gradRemainingMs / 86400000).toFixed(6);
				return s.split('.')[1] || '000000';
			},
			gradProgressPct() {
				const start = new Date((this.enrollDate || '2024-09-01').replace(/-/g, '/')).getTime();
				const end = new Date((this.graduationDate || '2027-06-30').replace(/-/g, '/')).getTime();
				const now = this.gradNowTick;
				if (end <= start) return '100.0';
				const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
				return pct.toFixed(1);
			},
			collapseProgress() {
				return Math.min(1, Math.max(0, this.scrollTop / 108));
			},
			navBarStyle() {
				const p = this.collapseProgress;
				// 毛玻璃只在滚动收起后出现；展开时完全不模糊，避免遮挡封面图顶部
				const blurPx = Math.round(p * 18);
				return {
					backgroundColor: `rgba(255, 255, 255, ${(p * 0.96).toFixed(3)})`,
					borderBottomColor: `rgba(240, 240, 240, ${p.toFixed(3)})`,
					backdropFilter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
					webkitBackdropFilter: blurPx > 0 ? `blur(${blurPx}px)` : 'none'
				};
			},
			navUserStyle() {
				const p = this.collapseProgress;
				const ty = (1 - p) * 10;
				const sc = 0.86 + p * 0.14;
				return {
					opacity: p,
					transform: `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(3)})`,
					pointerEvents: p > 0.4 ? 'auto' : 'none'
				};
			},
			coverTransformStyle() {
				if (this.pullY > 0) {
					const scale = 1 + this.pullY / 210;
					return { transform: `scale(${scale.toFixed(3)})` };
				}
				const parallaxY = Math.min(90, this.scrollTop * 0.46);
				return { transform: `translateY(${parallaxY.toFixed(1)}px)` };
			},
			heroIdentityStyle() {
				const p = this.collapseProgress;
				const opacity = Math.max(0, 1 - p * 1.45);
				const scale = 1 - p * 0.14;
				const ty = -p * 12;
				return {
					opacity: opacity.toFixed(3),
					transform: `translateY(${ty.toFixed(1)}px) scale(${scale.toFixed(3)})`
				};
			}
		},
		onPageScroll(e) {
			this.scrollTop = e.scrollTop || 0;
		},
		onShow() {
			uni.hideTabBar({ animation: false });
			this.checkLoginStatus();
			this.calculateCache();
			this.bgMedia = uni.getStorageSync('profileBgMedia') || '';
			this.userAvatar = uni.getStorageSync('userAvatar') || '';
			this.dormRoom = uni.getStorageSync('myDormRoom') || '';
			const courses = uni.getStorageSync('myCourses');
			this.courseCount = Array.isArray(courses) ? courses.length : 0;
			this.initGraduationDate();
			this.startGradTicker();
			this.syncAppMetaBadges();
			// #ifdef APP-PLUS
			if (plus.runtime && plus.runtime.getProperty) {
				plus.runtime.getProperty(plus.runtime.appid, (wgtinfo) => {
					if (wgtinfo && wgtinfo.version) this.appVersion = wgtinfo.version;
				});
			}
			// #endif
		},
		onHide() {
			this.stopGradTicker();
		},
		onUnload() {
			this.stopGradTicker();
		},
		methods: {
			onTouchStart(e) {
				if (this.scrollTop > 2) return;
				this.touchStartY = e.touches[0].clientY;
				this.isPulling = true;
			},
			onTouchMove(e) {
				if (!this.isPulling || this.scrollTop > 2) return;
				const dy = e.touches[0].clientY - this.touchStartY;
				if (dy > 0) {
					this.pullY = Math.min(110, Math.pow(dy, 0.84) * 1.15);
				} else {
					this.pullY = 0;
				}
			},
			onTouchEnd() {
				if (!this.isPulling) return;
				this.isPulling = false;
				this.pullY = 0;
			},

			goSchedule() {
				uni.switchTab({ url: '/pages/schedule/schedule' });
			},

			replayGuide() {
				uni.setStorageSync('replayOnboarding', true);
				uni.switchTab({ url: '/pages/index/index' });
			},

			openFeedbackModal() {
				uni.navigateTo({ url: '/pages/messages/messages' });
			},

			openChatBoard() {
				uni.navigateTo({ url: '/pages/chat/chat' });
			},

			navToAbout() {
				uni.navigateTo({ url: '/pages/about/about' });
			},

			syncAppMetaBadges() {
				const cachedUpd = getCachedUpdateInfo();
				if (cachedUpd) this.hasAppUpdate = !!cachedUpd.hasUpdate;
				const cachedStats = getCachedUsageStats();
				if (cachedStats && cachedStats.totalUsers !== null) {
					this.totalUsersCount = cachedStats.totalUsers;
				}
				checkAppUpdate(false).then((info) => {
					if (info) this.hasAppUpdate = !!info.hasUpdate;
				}).catch(() => {});
			},

			initGraduationDate() {
				const stuId = String(uni.getStorageSync('stuId') || '').trim();
				const yearMatch = stuId.match(/^(20\d{2})/);
				const enrollYear = yearMatch ? parseInt(yearMatch[1], 10) : 2024;
				this.enrollDate = `${enrollYear}-09-01`;
				const savedGrad = uni.getStorageSync('graduationDate');
				this.graduationDate = savedGrad || `${enrollYear + 3}-06-30`;
			},

			onGradDateChange(e) {
				const val = e && e.detail && e.detail.value;
				if (!val) return;
				this.graduationDate = val;
				uni.setStorageSync('graduationDate', val);
				this.gradNowTick = Date.now();
				this.gradBarWidth = Number(this.gradProgressPct) || 0;
				uni.showToast({ title: '已更新毕业日期', icon: 'none' });
			},

			startGradTicker() {
				this.stopGradTicker();
				this.gradNowTick = Date.now();
				this.gradBarWidth = Number(this.gradProgressPct) || 0;
				this._gradTimer = setInterval(() => {
					this.gradNowTick = Date.now();
					this.gradBarWidth = Number(this.gradProgressPct) || 0;
				}, 100);
			},

			stopGradTicker() {
				if (this._gradTimer) {
					clearInterval(this._gradTimer);
					this._gradTimer = null;
				}
			},

			changeBgMedia() {
				uni.chooseImage({
					count: 1,
					sizeType: ['compressed'],
					sourceType: ['album', 'camera'],
					success: (res) => {
						const tempPath = res.tempFilePaths[0];
						uni.showLoading({ title: '保存中...' });
						uni.saveFile({
							tempFilePath: tempPath,
							success: (saveRes) => {
								this.bgMedia = saveRes.savedFilePath;
								uni.setStorageSync('profileBgMedia', saveRes.savedFilePath);
								uni.hideLoading();
								uni.showToast({ title: '封面已更新', icon: 'success' });
							},
							fail: () => {
								this.bgMedia = tempPath;
								uni.setStorageSync('profileBgMedia', tempPath);
								uni.hideLoading();
								uni.showToast({ title: '封面已更新', icon: 'success' });
							}
						});
					}
				});
			},

			changeAvatar() {
				uni.chooseImage({
					count: 1,
					sizeType: ['compressed'],
					sourceType: ['album', 'camera'],
					success: (res) => {
						const tempPath = res.tempFilePaths[0];
						uni.saveFile({
							tempFilePath: tempPath,
							success: (saveRes) => {
								this.userAvatar = saveRes.savedFilePath;
								uni.setStorageSync('userAvatar', saveRes.savedFilePath);
								uni.showToast({ title: '头像已更新', icon: 'success' });
							},
							fail: () => {
								this.userAvatar = tempPath;
								uni.setStorageSync('userAvatar', tempPath);
							}
						});
					}
				});
			},

			checkLoginStatus() {
				const loginFlag = uni.getStorageSync('isLogin') || uni.getStorageSync('umpToken');
				if (loginFlag) {
					this.isLogin = true;
					this.userName = uni.getStorageSync('userName') || uni.getStorageSync('stuId') || '同学';
					this.className = uni.getStorageSync('className') || '重庆航天职院';
				} else {
					this.isLogin = false;
					this.userName = '点击登录';
					this.className = '登录统一身份认证，解锁全部功能';
				}
			},

			handleUserClick() {
				if (!this.isLogin) {
					uni.navigateTo({ url: '/pages/login/login' });
				} else {
					this.navToPersonalProfile();
				}
			},

			navToPersonalProfile() {
				uni.navigateTo({ url: '/pages/personal-profile/personal-profile' });
			},

			navToSettings() {
				uni.navigateTo({ url: '/pages/settings/settings' });
			},

			openOnlineCourse() {
				uni.showModal({
					title: '服务声明与注意事项',
					content: '1. 本服务由第三方提供，本平台仅作跳转对接。\n2. 请确保您在下单时填写的账号信息准确无误。\n3. 下单后如遇售后问题，请直接联系第三方平台客服解决。\n4. 点击“同意继续”即代表您已知晓并同意以上条款。',
					confirmText: '同意继续',
					cancelText: '取消',
					confirmColor: '#222222',
					success: (res) => {
						if (res.confirm) {
							const courseUrl = 'http://wkwk.100wk.top/';
							uni.navigateTo({
								url: `/pages/webview/webview?url=${encodeURIComponent(courseUrl)}`
							});
						}
					}
				});
			},

			calculateCache() {
				try {
					const info = uni.getStorageInfoSync();
					const kb = Number(info.currentSize) || 0;
					this.cacheSize = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
				} catch (e) {
					this.cacheSize = '--';
				}
			},

			clearCache() {
				uni.showLoading({ title: '清理中...' });
				uni.removeStorageSync('secondClassToken');

				// #ifdef APP-PLUS
				plus.navigator.removeAllCookie();
				try {
					const WebStorage = plus.android.importClass('android.webkit.WebStorage');
					if (WebStorage) WebStorage.getInstance().deleteAllData();
				} catch (e) {}

				plus.cache.clear(() => {
					uni.hideLoading();
					this.cacheSize = '0KB';
					uni.showToast({ title: '缓存已清理', icon: 'success' });
				});
				// #endif

				// #ifndef APP-PLUS
				setTimeout(() => {
					uni.hideLoading();
					this.cacheSize = '0KB';
					uni.showToast({ title: '缓存已清理', icon: 'success' });
				}, 500);
				// #endif
			}
		}
	};
</script>

<style scoped>
	.page {
		min-height: 120vh;
		background-color: #FFFFFF;
		padding-bottom: 92px;
		box-sizing: border-box;
	}

	.glass-nav {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 100;
		/* 不再固定 blur，改由 navBarStyle 按滚动进度动态设置 */
		border-bottom: 1px solid transparent;
	}

	.nav-status {
		height: var(--status-bar-height, 28px);
	}

	.nav-row {
		height: 46px;
		padding: 0 18px;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.nav-collapsed-user {
		display: flex;
		align-items: center;
		gap: 9px;
		transform-origin: left center;
	}

	.mini-avatar {
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background-color: #FFFFFF;
		border: 1px solid #E5E5E5;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
	}

	.mini-avatar-img {
		width: 100%;
		height: 100%;
	}

	.mini-avatar-initial {
		font-size: 11px;
		font-weight: 700;
		color: #222222;
	}

	.nav-user-title {
		font-size: 15px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.nav-cover-btn {
		font-size: 12px;
		font-weight: 600;
		color: #555555;
		padding: 5px 12px;
		border-radius: 999px;
		background-color: rgba(255, 255, 255, 0.85);
	}

	.nav-cover-btn.btn-over-photo {
		color: #FFFFFF;
		background-color: rgba(0, 0, 0, 0.35);
	}

	.hero-stage {
		position: relative;
		width: 100%;
		overflow: hidden;
	}

	.hero-stage.is-springing {
		transition: height 0.36s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.cover-media {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		transform-origin: center center;
	}

	.cover-media.is-springing {
		transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.cover-img {
		width: 100%;
		height: 100%;
	}

	.cover-default {
		width: 100%;
		height: 100%;
		background-color: #FFFFFF;
	}

	.cover-scrim {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, rgba(0, 0, 0, 0.08) 0%, rgba(0, 0, 0, 0.54) 100%);
	}

	.hero-identity {
		position: absolute;
		left: 20px;
		right: 20px;
		bottom: 20px;
		z-index: 5;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
	}

	.hero-meta {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.hero-name {
		font-size: 26px;
		font-weight: 800;
		color: #1A1A1A;
		letter-spacing: -0.4px;
	}

	.hero-sub {
		font-size: 13px;
		color: #525B68;
	}

	.on-photo {
		color: #FFFFFF;
	}

	.sub-on-photo {
		color: rgba(255, 255, 255, 0.82);
	}

	.hero-avatar {
		width: 60px;
		height: 60px;
		border-radius: 50%;
		background-color: #222222;
		border: 2.5px solid #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		flex-shrink: 0;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
	}

	.avatar-img {
		width: 100%;
		height: 100%;
	}

	.avatar-initial {
		font-size: 22px;
		font-weight: 700;
		color: #FFFFFF;
	}

	/* 纯白无方框细线列表 */
	.list-container {
		position: relative;
		z-index: 10;
		padding: 4px 22px 0;
		border-top: 1px solid #F0F0F0;
	}

	.item-card {
		background-color: #FFFFFF;
		padding: 17px 0;
		display: flex;
		align-items: center;
		gap: 14px;
		border-bottom: 1px solid #F3F3F3;
		transition: opacity 0.14s ease;
	}

	.item-card:active {
		opacity: 0.55;
	}

	/* 聊天板入口：与首页「公寓洗澡 趣智校园」同款 —— 普通条目 + 标题后彩色小标签 */
	.feat-brand-tag {
		font-size: 10px;
		font-weight: 600;
		padding: 2px 7px;
		border-radius: 999px;
		line-height: 1.3;
	}

	.tag-chat {
		color: #184A8C;
		background-color: #E4EDFB;
	}

	.item-illus {
		width: 36px;
		height: 36px;
		flex-shrink: 0;
	}

	.item-text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.item-title-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.item-title {
		font-size: 15px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.item-update-badge {
		font-size: 10px;
		font-weight: 700;
		color: #FFFFFF;
		background-color: #DC2626;
		padding: 2px 7px;
		border-radius: 999px;
		line-height: 1.3;
	}

	.item-desc {
		font-size: 12px;
		color: #5F6B7A;
	}

	.item-arrow {
		font-size: 18px;
		color: #94A3B8;
		line-height: 1;
	}

	.colophon {
		padding: 28px 0 18px;
		text-align: center;
	}

	.colophon-text {
		font-size: 12px;
		color: #BBBBBB;
	}

	/* 毕业离校倒计时 */
	.grad-band {
		padding: 18px 0 18px;
		border-bottom: 1px solid #F3F3F3;
		transition: opacity 0.14s ease;
	}

	.grad-band:active {
		opacity: 0.6;
	}

	.grad-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.grad-left {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.grad-title-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.grad-title {
		font-size: 15px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.grad-live-clock {
		font-size: 11px;
		font-weight: 600;
		color: #1A1A1A;
		background-color: #F3F4F6;
		padding: 1px 7px;
		border-radius: 999px;
		font-variant-numeric: tabular-nums;
	}

	.grad-sub {
		font-size: 12px;
		color: #5F6B7A;
		font-variant-numeric: tabular-nums;
	}

	.grad-days-wrap {
		display: flex;
		align-items: baseline;
	}

	.grad-days-num {
		font-size: 26px;
		font-weight: 800;
		color: #1A1A1A;
		letter-spacing: -0.6px;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.grad-days-frac {
		font-size: 13px;
		font-weight: 600;
		color: #64748B;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.grad-days-unit {
		margin-left: 3px;
		font-size: 12px;
		font-weight: 600;
		color: #5F6B7A;
	}

	.grad-clock {
		margin-left: 6px;
		font-size: 11px;
		font-weight: 600;
		color: #94A3B8;
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.2px;
	}

	.grad-done-text {
		font-size: 15px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.grad-bar-row {
		margin-top: 12px;
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.grad-track {
		flex: 1;
		height: 4px;
		border-radius: 999px;
		background-color: #EFEFEF;
		position: relative;
		overflow: visible;
	}

	.grad-fill {
		position: relative;
		height: 100%;
		border-radius: 999px;
		background-color: #1A1A1A;
		transition: width 0.85s cubic-bezier(0.22, 1, 0.36, 1);
		overflow: visible;
	}

	.grad-shimmer {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		border-radius: 999px;
		overflow: hidden;
		background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.48) 50%, transparent 100%);
		background-size: 200% 100%;
		animation: gradShimmer 2.4s ease-in-out infinite;
	}

	.grad-tip-dot {
		position: absolute;
		right: -3.5px;
		top: 50%;
		width: 7px;
		height: 7px;
		margin-top: -3.5px;
		border-radius: 50%;
		background-color: #1A1A1A;
		box-shadow: 0 0 0 3px rgba(26, 26, 26, 0.16);
		animation: gradDotPulse 1.8s ease-in-out infinite;
	}

	@keyframes gradShimmer {
		0% { background-position: 150% 0; }
		100% { background-position: -50% 0; }
	}

	@keyframes gradDotPulse {
		0%, 100% { transform: scale(1); box-shadow: 0 0 0 3px rgba(26, 26, 26, 0.18); }
		50% { transform: scale(1.22); box-shadow: 0 0 0 6px rgba(26, 26, 26, 0.04); }
	}

	.grad-pct {
		font-size: 11px;
		font-weight: 600;
		color: #64748B;
		font-variant-numeric: tabular-nums;
		flex-shrink: 0;
	}
</style>
