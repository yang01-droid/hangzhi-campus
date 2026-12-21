<script>
	import { restoreNativeCookies } from '@/utils/auth.js';
	import { scheduleCourseReminders } from '@/utils/courseReminder.js';
	// #ifdef APP-PLUS
	import { pingHzWidget } from '@/uni_modules/hz-widget';
	// #endif
	import {
		checkAppUpdate,
		downloadAndInstallUpdate,
		reportAndFetchUsageStats,
		takeNextPendingMessage,
		takePendingUpdate
	} from '@/utils/appMeta.js';

	export default {
		onLaunch: function() {
			restoreNativeCookies();
			// #ifdef APP-PLUS
			try { pingHzWidget(); } catch (e) {}
			// #endif
			setTimeout(() => {
				scheduleCourseReminders();
			}, 1200);
			// 冷启动必须强制上报一次（force=true 绕过 appMeta.js 的 5 分钟节流），
			// 否则「5 分钟内杀掉重开」会命中本地缓存、不发心跳，拿不到定向推送
			setTimeout(() => {
				checkAppUpdate(false).catch(() => {});
				reportAndFetchUsageStats(true)
					.then(() => {
						this.checkPendingUpdate();
						this.checkPendingMessage();
					})
					.catch(() => {});
			}, 1500);
			// 兜底：强制请求超时/失败时，4 秒后再读一次本地缓存
			setTimeout(() => this.checkPendingUpdate(), 4000);
			// 前台停留时每 30s 试着同步一次；内部复用 5 分钟节流，多数轮次只读缓存
			this._pendingTimer = setInterval(() => this.syncPendingUpdate(), 30000);
		},
		onShow: function() {
			// 从后台切回也走节流：超过 5 分钟会自动补一次心跳，拿到新推送就弹
			setTimeout(() => this.syncPendingUpdate(), 800);
			setTimeout(() => scheduleCourseReminders(), 1200);
		},
		onHide: function() {},
		onError: function(err) {
			console.error('[App onError]', err);
		},
		methods: {
			/**
			 * 拉一次心跳（appMeta.js 内部 5 分钟节流）再检查是否有定向推送。
			 * onShow 与 30s 定时器都走这里，所以「前台停留 5-6 分钟内必弹」成立。
			 */
			syncPendingUpdate: function() {
				return reportAndFetchUsageStats(false)
					.then(() => {
						this.checkPendingUpdate();
						this.checkPendingMessage();
					})
					.catch(() => {
						this.checkPendingUpdate();
						this.checkPendingMessage();
					});
			},
			/** 取出一条待弹的定向更新，弹居中确认框 */
			checkPendingUpdate: function() {
				if (this._pushingUpdate) return;
				const pending = takePendingUpdate();
				if (!pending) return;
				this._pushingUpdate = true;
				const notes = String(pending.notes || '').trim();
				uni.showModal({
					title: '发现新版本 v' + pending.version,
					content: notes || '有新版本可用，建议立即更新以获得最新功能。',
					showCancel: !pending.force,
					cancelText: '稍后再说',
					confirmText: '立即更新',
					success: (res) => {
						if (!res.confirm) {
							this._pushingUpdate = false;
							return;
						}
						uni.showLoading({ title: '准备下载', mask: true });
						downloadAndInstallUpdate(pending, (pct) => {
							uni.showLoading({ title: '下载中 ' + pct + '%', mask: true });
						})
							.then(() => {
								uni.hideLoading();
								this._pushingUpdate = false;
							})
							.catch((err) => {
								uni.hideLoading();
								this._pushingUpdate = false;
								uni.showToast({ title: (err && err.message) || '更新失败', icon: 'none' });
							});
					},
					fail: () => {
						this._pushingUpdate = false;
					}
				});
			},
			/**
			 * 逐条弹出服务端下发的公告/私信（使用美化透明弹窗页，支持用户直接回复管理员）。
			 * 与更新弹窗互斥：更新框在显示时先不弹消息，等下一轮。
			 */
			checkPendingMessage: function() {
				if (this._pushingUpdate || this._showingMessage) return;
				let hasMsg = false;
				try {
					const q = uni.getStorageSync('hz_pending_messages');
					hasMsg = Array.isArray(q) && q.length > 0;
				} catch (e) {}
				if (!hasMsg) return;
				const pages = getCurrentPages();
				const curRoute = pages && pages.length ? pages[pages.length - 1].route : '';
				if (curRoute === 'pages/message-modal/message-modal' || curRoute === 'pages/splash/splash') return;

				this._showingMessage = true;
				uni.navigateTo({
					url: '/pages/message-modal/message-modal',
					fail: () => {
						// 极端情况下路由不可用时降级为原生弹窗
						const msg = takeNextPendingMessage();
						if (!msg) {
							this._showingMessage = false;
							return;
						}
						const isWarn = msg.level === 'warn';
						uni.showModal({
							title: (isWarn ? '【重要】' : '') + (msg.title || '通知'),
							content: String(msg.content || ''),
							showCancel: false,
							confirmText: '我知道了',
							success: () => {
								this._showingMessage = false;
								setTimeout(() => this.checkPendingMessage(), 300);
							},
							fail: () => {
								this._showingMessage = false;
							}
						});
					}
				});
			}
		}
	};
</script>

<style>
	page {
		background-color: #FFFFFF;
		color: #1A1A1A;
		font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
		-webkit-tap-highlight-color: transparent;
		-webkit-font-smoothing: antialiased;
	}
</style>
