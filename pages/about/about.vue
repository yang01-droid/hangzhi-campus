<template>
	<view class="about-page">
		<view class="status-bar"></view>

		<!-- 顶部极简导航 -->
		<view class="nav-bar">
			<text class="nav-back" @click="goBack">‹ 返回</text>
			<text class="nav-title">关于航职校园</text>
			<text class="nav-space"></text>
		</view>

		<scroll-view scroll-y class="about-scroll">
			<!-- 品牌居中区 -->
			<view class="brand-hero">
				<image class="brand-icon" src="/static/app_icon.png" mode="aspectFill"></image>
				<text class="brand-name">航职校园</text>
				<view class="ver-row">
					<text class="ver-pill" @click="onVersionTap">v{{ currentVersion }}</text>
					<text class="update-pill" v-if="updateInfo && updateInfo.hasUpdate">可更新至 v{{ updateInfo.version }}</text>
				</view>
				<view class="admin-entry" v-if="isSuperAdmin" @click="openAdminPanel">
					<text class="admin-entry-text">管理员控制台 ›</text>
				</view>
				<text class="brand-slogan">重庆航天职业技术学院 · 极简校园助手</text>
			</view>

			<!-- 使用人数统计双列 -->
			<view class="stats-band">
				<view class="stats-head">
					<text class="stats-title">校园使用统计</text>
					<text class="stats-action" @click="refreshStats">{{ isLoadingStats ? '同步中...' : '刷新' }}</text>
				</view>
				<view class="stats-cols">
					<view class="stats-col">
						<view class="stats-num-row">
							<text class="stats-num">{{ stats.totalUsers !== null ? stats.totalUsers : '--' }}</text>
							<text class="stats-unit">人</text>
						</view>
						<text class="stats-cap">累计使用同学</text>
					</view>
					<view class="stats-vline"></view>
					<view class="stats-col">
						<view class="stats-num-row">
							<text class="stats-num">{{ stats.todayActive !== null ? stats.todayActive : '--' }}</text>
							<text class="stats-unit">人</text>
						</view>
						<text class="stats-cap">今日活跃</text>
					</view>
				</view>
				<text class="stats-hint" v-if="!stats.configured">云端统计接口尚未配置，接入后自动展示全校实时人数</text>
			</view>

			<!-- 版本更新区 -->
			<view class="update-band">
				<view class="u-head">
					<text class="u-title">版本更新</text>
					<text class="u-tag" v-if="updateInfo && updateInfo.hasUpdate">{{ updateInfo.type === 'wgt' ? '支持热更新' : '安装包更新' }}</text>
					<text class="u-tag u-tag-muted" v-else>{{ updateInfo && !updateInfo.configured ? '待接入云端' : '已是最新' }}</text>
				</view>

				<text class="u-notes" v-if="updateInfo && updateInfo.hasUpdate && updateInfo.notes">{{ updateInfo.notes }}</text>
				<text class="u-notes" v-else-if="updateInfo && !updateInfo.configured">已内置 WGT 秒级热更新与 APK 整包升级引擎，在 utils/appMeta.js 填入云端版本地址即可推送更新。</text>
				<text class="u-notes" v-else>当前已是最新版本，新功能推送后会在这里自动提醒。</text>

				<view class="dl-bar-wrap" v-if="isDownloading">
					<view class="dl-track">
						<view class="dl-fill" :style="{ width: downloadPct + '%' }"></view>
					</view>
					<text class="dl-pct">{{ downloadPct }}%</text>
				</view>

				<view class="u-btn-row">
					<view class="u-btn-sec" :class="{ disabled: isChecking || isDownloading }" @click="doCheckUpdate(true)">
						<text class="u-btn-sec-text">{{ isChecking ? '检查中...' : '检查更新' }}</text>
					</view>
					<view class="u-btn" v-if="updateInfo && updateInfo.hasUpdate" :class="{ disabled: isChecking || isDownloading }" @click="handleUpdateAction">
						<text class="u-btn-text">
							{{ isDownloading ? ('正在下载 ' + downloadPct + '%') : '立即更新' }}
						</text>
					</view>
				</view>
			</view>

			<!-- 细线信息列表 -->
			<view class="info-list">
				<view class="info-row">
					<text class="info-k">适用院校</text>
					<text class="info-v">重庆航天职业技术学院</text>
				</view>
				<view class="info-row">
					<text class="info-k">更新机制</text>
					<text class="info-v">WGT 热更新 / APK 整包</text>
				</view>
				<view class="info-row">
					<text class="info-k">隐私说明</text>
					<text class="info-v">人数按匿名设备 ID 去重</text>
				</view>
				<view class="info-row" @click="openDoc('terms')">
					<text class="info-k">用户协议</text>
					<text class="info-v">查看 ›</text>
				</view>
				<view class="info-row" :class="{ 'no-border': !isSuperAdmin }" @click="openDoc('privacy')">
					<text class="info-k">隐私政策</text>
					<text class="info-v">查看 ›</text>
				</view>
				<view class="info-row no-border" v-if="isSuperAdmin" @click="openAdminPanel">
					<text class="info-k">管理员控制台</text>
					<text class="info-v">封禁管理与推送更新 ›</text>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script>
	import {
		checkAppUpdate,
		downloadAndInstallUpdate,
		getCachedUpdateInfo,
		getCachedUsageStats,
		getCurrentAppVersion,
		reportAndFetchUsageStats
	} from '@/utils/appMeta.js';

	export default {
		data() {
			return {
				currentVersion: '1.0.1',
				updateInfo: null,
				stats: { configured: false, totalUsers: null, todayActive: null, isAdmin: false, adminRole: '' },
				isChecking: false,
				isLoadingStats: false,
				isDownloading: false,
				downloadPct: 0,
				_verTapCount: 0,
				_verTapTimer: null
			};
		},
		computed: {
			isSuperAdmin() {
				return !!(this.stats && this.stats.adminRole === 'super');
			}
		},
		async onLoad() {
			const ver = await getCurrentAppVersion();
			this.currentVersion = ver.version;
			const cachedUpd = getCachedUpdateInfo();
			if (cachedUpd) this.updateInfo = cachedUpd;
			const cachedStats = getCachedUsageStats();
			if (cachedStats) this.stats = cachedStats;
			this.doCheckUpdate(false);
			this.refreshStats();
		},
		methods: {
			goBack() {
				uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/profile/profile' }) });
			},
			openAdminPanel() {
				uni.navigateTo({ url: '/pages/admin/admin' });
			},
			openDoc(type) {
				uni.navigateTo({ url: '/pages/docs/docs?type=' + (type || 'terms') });
			},
			onVersionTap() {
				this._verTapCount += 1;
				if (this._verTapTimer) clearTimeout(this._verTapTimer);
				this._verTapTimer = setTimeout(() => { this._verTapCount = 0; }, 3000);
				if (this._verTapCount >= 3) {
					this._verTapCount = 0;
					this.openAdminPanel();
				}
			},
			async doCheckUpdate(showToast = false) {
				if (this.isChecking) return;
				this.isChecking = true;
				try {
					const info = await checkAppUpdate(showToast);
					this.updateInfo = info;
					if (showToast) {
						if (!info.configured) {
							uni.showToast({ title: '尚未配置云端更新地址', icon: 'none' });
						} else if (info.hasUpdate) {
							uni.showToast({ title: '发现新版本 v' + info.version, icon: 'none' });
						} else if (info.error) {
							uni.showToast({ title: info.error, icon: 'none' });
						} else {
							uni.showToast({ title: '当前已是最新版本', icon: 'none' });
						}
					}
				} finally {
					this.isChecking = false;
				}
			},
			async refreshStats() {
				if (this.isLoadingStats) return;
				this.isLoadingStats = true;
				try {
					this.stats = await reportAndFetchUsageStats(true);
				} finally {
					this.isLoadingStats = false;
				}
			},
			async handleUpdateAction() {
				if (this.isChecking || this.isDownloading) return;
				if (!this.updateInfo || !this.updateInfo.hasUpdate) {
					return this.doCheckUpdate(true);
				}
				this.isDownloading = true;
				this.downloadPct = 0;
				try {
					await downloadAndInstallUpdate(this.updateInfo, (pct) => {
						this.downloadPct = pct;
					});
				} catch (e) {
					uni.showToast({ title: e.message || '更新失败', icon: 'none' });
				} finally {
					this.isDownloading = false;
				}
			}
		}
	};
</script>

<style scoped>
	.about-page {
		min-height: 100vh;
		background-color: #FFFFFF;
		display: flex;
		flex-direction: column;
	}

	.status-bar {
		height: var(--status-bar-height, 28px);
		background-color: #FFFFFF;
	}

	.nav-bar {
		height: 46px;
		padding: 0 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		border-bottom: 1px solid #F2F3F5;
	}

	.nav-back {
		width: 60px;
		font-size: 14px;
		font-weight: 500;
		color: #1A1A1A;
	}

	.nav-title {
		font-size: 16px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.nav-space {
		width: 60px;
	}

	.about-scroll {
		flex: 1;
		padding: 0 22px 40px;
		box-sizing: border-box;
	}

	.brand-hero {
		padding: 34px 0 28px;
		display: flex;
		flex-direction: column;
		align-items: center;
		border-bottom: 1px solid #F2F3F5;
	}

	.brand-icon {
		width: 72px;
		height: 72px;
		border-radius: 18px;
		box-shadow: 0 8px 24px rgba(15, 23, 42, 0.1);
		margin-bottom: 14px;
	}

	.brand-name {
		font-size: 20px;
		font-weight: 800;
		color: #1A1A1A;
	}

	.ver-row {
		margin-top: 8px;
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.ver-pill {
		font-size: 11px;
		font-weight: 600;
		color: #475569;
		background-color: #F4F5F7;
		padding: 2px 9px;
		border-radius: 999px;
		font-variant-numeric: tabular-nums;
	}

	.update-pill {
		font-size: 11px;
		font-weight: 700;
		color: #FFFFFF;
		background-color: #DC2626;
		padding: 2px 9px;
		border-radius: 999px;
	}

	.brand-slogan {
		margin-top: 10px;
		font-size: 12px;
		color: #64748B;
	}

	.admin-entry {
		margin-top: 14px;
		padding: 9px 22px;
		background-color: #184A8C;
		border-radius: 999px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.admin-entry-text {
		font-size: 13px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.stats-band {
		padding: 22px 0;
		border-bottom: 1px solid #F2F3F5;
	}

	.stats-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 14px;
	}

	.stats-title {
		font-size: 14px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.stats-action {
		font-size: 12px;
		font-weight: 600;
		color: #64748B;
	}

	.stats-cols {
		display: flex;
		align-items: center;
	}

	.stats-col {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.stats-vline {
		width: 1px;
		height: 34px;
		background-color: #ECEEF2;
		margin: 0 18px;
	}

	.stats-num-row {
		display: flex;
		align-items: baseline;
		gap: 4px;
	}

	.stats-num {
		font-size: 28px;
		font-weight: 800;
		color: #1A1A1A;
		font-variant-numeric: tabular-nums;
		line-height: 1.05;
	}

	.stats-unit {
		font-size: 12px;
		color: #64748B;
		font-weight: 600;
	}

	.stats-cap {
		font-size: 12px;
		color: #64748B;
	}

	.stats-hint {
		display: block;
		margin-top: 12px;
		font-size: 11px;
		color: #94A3B8;
	}

	.update-band {
		padding: 22px 0;
		border-bottom: 1px solid #F2F3F5;
	}

	.u-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}

	.u-title {
		font-size: 14px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.u-tag {
		font-size: 11px;
		font-weight: 600;
		color: #DC2626;
		background-color: #FEF2F2;
		padding: 2px 8px;
		border-radius: 999px;
	}

	.u-tag-muted {
		color: #64748B;
		background-color: #F4F5F7;
	}

	.u-notes {
		display: block;
		font-size: 13px;
		color: #5F6B7A;
		line-height: 1.6;
		white-space: pre-line;
	}

	.dl-bar-wrap {
		margin-top: 14px;
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.dl-track {
		flex: 1;
		height: 5px;
		border-radius: 999px;
		background-color: #EFEFEF;
		overflow: hidden;
	}

	.dl-fill {
		height: 100%;
		background-color: #1A1A1A;
		border-radius: 999px;
		transition: width 0.15s linear;
	}

	.dl-pct {
		font-size: 11px;
		font-weight: 600;
		color: #1A1A1A;
		font-variant-numeric: tabular-nums;
	}

	.u-btn-row {
		margin-top: 16px;
		display: flex;
		gap: 10px;
	}

	.u-btn-sec {
		flex: 1;
		height: 44px;
		border-radius: 14px;
		background-color: #F4F5F7;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease, opacity 0.14s ease;
	}

	.u-btn-sec:active {
		transform: scale(0.98);
		opacity: 0.85;
	}

	.u-btn-sec.disabled {
		opacity: 0.5;
	}

	.u-btn-sec-text {
		font-size: 14px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.u-btn {
		flex: 1.3;
		height: 44px;
		border-radius: 14px;
		background-color: #1A1A1A;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease, opacity 0.14s ease;
	}

	.u-btn:active {
		transform: scale(0.98);
		opacity: 0.88;
	}

	.u-btn.disabled {
		opacity: 0.5;
	}

	.u-btn-text {
		font-size: 14px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.info-list {
		padding-top: 8px;
	}

	.info-row {
		padding: 15px 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		border-bottom: 1px solid #F3F3F3;
	}

	.info-row.no-border {
		border-bottom: none;
	}

	.info-k {
		font-size: 14px;
		color: #1A1A1A;
		font-weight: 500;
	}

	.info-v {
		font-size: 13px;
		color: #64748B;
	}
</style>
