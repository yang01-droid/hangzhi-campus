<template>
	<view class="page">
		<view class="list-card">
			<view class="list-item" @click="navToPersonalProfile">
				<text class="item-title">个人资料</text>
				<text class="item-arrow">›</text>
			</view>

			<view class="list-item" @click="checkAccount">
				<text class="item-title">账号与安全</text>
				<text class="item-arrow">›</text>
			</view>

			<view class="list-item" @click="navToDevices">
				<view class="item-col">
					<text class="item-title">登录设备管理</text>
					<text class="item-sub">查看已登录设备，移除陌生设备</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="list-item">
				<view class="item-col">
					<text class="item-title">课前 30 分钟提醒</text>
					<text class="item-sub">上课前 30 分钟发送本地通知提醒</text>
				</view>
				<switch :checked="reminderOn" color="#184A8C" @change="onToggleReminder" />
			</view>

			<view class="list-item">
				<view class="item-col">
					<text class="item-title">仅好友可向我发起私信</text>
					<text class="item-sub">开启后仅好友可新发起私信，已回复过的旧对话不受影响</text>
				</view>
				<switch :checked="dmFriendsOnly" color="#184A8C" @change="onToggleDmPrivacy" />
			</view>

			<view class="list-item" @click="testReminder">
				<text class="item-title">测试上课提醒通知</text>
				<text class="item-arrow">›</text>
			</view>

			<view class="list-item" @click="refreshWidget">
				<view class="item-col">
					<text class="item-title">刷新桌面课表小组件</text>
					<text class="item-sub">长按手机桌面添加「航职今日课表」小组件</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="list-item" @click="openMigrationModal">
				<view class="item-col">
					<text class="item-title">换机配置迁移码</text>
					<text class="item-sub">导出或导入作息、调休与课表偏好（不含账号密码）</text>
				</view>
				<text class="item-arrow">›</text>
			</view>

			<view class="list-item no-border" @click="openDiagModal">
				<view class="item-col">
					<text class="item-title">脱敏诊断报告</text>
					<text class="item-sub">自动隐藏学号与密码，一键复制便于反馈排障</text>
				</view>
				<text class="item-arrow">›</text>
			</view>
		</view>

		<!-- 脱敏诊断报告弹窗 -->
		<view class="s-mask" v-if="showDiagModal" @click="showDiagModal = false">
			<view class="s-card" @click.stop>
				<text class="s-title">脱敏诊断报告</text>
				<text class="s-sub">已自动隐藏学号、手机号、密码与 Token</text>
				<scroll-view scroll-y class="s-diag-box">
					<text class="s-diag-text" selectable>{{ diagReportText }}</text>
				</scroll-view>
				<view class="s-btn-row">
					<view class="s-btn s-btn-ghost" @click="showDiagModal = false"><text class="s-btn-ghost-txt">关闭</text></view>
					<view class="s-btn s-btn-primary" @click="copyDiagReport"><text class="s-btn-primary-txt">一键复制</text></view>
				</view>
			</view>
		</view>

		<!-- 换机配置迁移码弹窗 -->
		<view class="s-mask" v-if="showMigrationModal" @click="showMigrationModal = false">
			<view class="s-card" @click.stop>
				<text class="s-title">换机配置迁移码</text>
				<text class="s-sub">仅迁移校区作息、调休与显示偏好，不含登录凭据</text>
				<view class="s-mig-export" @click="copyMigrationCode">
					<text class="s-mig-export-txt">复制本机配置迁移码</text>
				</view>
				<textarea
					class="s-mig-input"
					v-model="migrationInput"
					placeholder="换机导入：在此粘贴 HZCFG1:... 迁移码"
					placeholder-style="color:#94A3B8"
					maxlength="2000"
				/>
				<view class="s-btn-row">
					<view class="s-btn s-btn-ghost" @click="showMigrationModal = false"><text class="s-btn-ghost-txt">关闭</text></view>
					<view class="s-btn s-btn-primary" @click="doImportMigration"><text class="s-btn-primary-txt">导入并应用</text></view>
				</view>
			</view>
		</view>

		<view class="logout-wrap">
			<button class="logout-btn" hover-class="logout-hover" @click="logout">退出当前账号</button>
		</view>
	</view>
</template>

<script>
	import { clearAuthStorage } from '@/utils/auth.js';
	import { fetchDmPrivacy, setDmPrivacy } from '@/utils/appMeta.js';
	import {
		isCourseReminderEnabled,
		scheduleCourseReminders,
		setCourseReminderEnabled,
		syncScheduleWidget,
		triggerTestCourseReminder
	} from '@/utils/courseReminder.js';
	import {
		buildSanitizedDiagReport,
		exportPrefsMigrationCode,
		importPrefsMigrationCode
	} from '@/utils/campusEnhance.js';

	export default {
		data() {
			return {
				reminderOn: true,
				dmFriendsOnly: false,
				showDiagModal: false,
				diagReportText: '',
				showMigrationModal: false,
				migrationInput: ''
			};
		},
		onShow() {
			this.reminderOn = isCourseReminderEnabled();
			if (!uni.getStorageSync('isDemoMode')) {
				fetchDmPrivacy().then((r) => {
					if (r && typeof r.dmFriendsOnly === 'boolean') this.dmFriendsOnly = r.dmFriendsOnly;
				}).catch(() => {});
			}
		},
		methods: {
			async onToggleDmPrivacy(e) {
				const on = !!(e && e.detail && e.detail.value);
				if (uni.getStorageSync('isDemoMode')) {
					this.dmFriendsOnly = false;
					uni.showToast({ title: '演示账号暂不支持修改隐私设置', icon: 'none' });
					return;
				}
				this.dmFriendsOnly = on;
				try {
					const r = await setDmPrivacy(on);
					this.dmFriendsOnly = !!(r && r.dmFriendsOnly);
					uni.showToast({ title: (r && r.message) || (on ? '已开启仅好友可私信' : '已恢复全校可私信'), icon: 'none' });
				} catch (err) {
					this.dmFriendsOnly = !on;
					uni.showToast({ title: (err && err.message) || '保存失败', icon: 'none' });
				}
			},
			onToggleReminder(e) {
				const on = !!(e && e.detail && e.detail.value);
				this.reminderOn = on;
				setCourseReminderEnabled(on);
				uni.showToast({ title: on ? '已开启课前 30 分钟提醒' : '已关闭上课提醒', icon: 'none' });
			},
			testReminder() {
				const ok = triggerTestCourseReminder();
				uni.showToast({
					title: ok ? '2 秒后将弹出测试提醒，请留意通知栏' : '请在手机 App 端测试通知',
					icon: 'none'
				});
			},
			refreshWidget() {
				syncScheduleWidget();
				scheduleCourseReminders();
				uni.showToast({ title: '已同步今日课表到桌面小组件', icon: 'none' });
			},
			openDiagModal() {
				this.diagReportText = buildSanitizedDiagReport();
				this.showDiagModal = true;
			},
			copyDiagReport() {
				uni.setClipboardData({
					data: this.diagReportText,
					success: () => uni.showToast({ title: '诊断报告已复制', icon: 'none' })
				});
			},
			openMigrationModal() {
				this.migrationInput = '';
				this.showMigrationModal = true;
			},
			copyMigrationCode() {
				try {
					const code = exportPrefsMigrationCode();
					uni.setClipboardData({
						data: code,
						success: () => uni.showToast({ title: '本机配置迁移码已复制', icon: 'none' })
					});
				} catch (e) {
					uni.showToast({ title: '生成迁移码失败', icon: 'none' });
				}
			},
			doImportMigration() {
				if (!this.migrationInput || !this.migrationInput.trim()) {
					return uni.showToast({ title: '请先粘贴配置迁移码', icon: 'none' });
				}
				try {
					importPrefsMigrationCode(this.migrationInput);
					this.reminderOn = isCourseReminderEnabled();
					scheduleCourseReminders();
					syncScheduleWidget();
					this.showMigrationModal = false;
					uni.showToast({ title: '偏好配置已导入并生效', icon: 'none' });
				} catch (e) {
					uni.showToast({ title: e.message || '导入失败', icon: 'none' });
				}
			},
			navToPersonalProfile() {
				uni.navigateTo({ url: '/pages/personal-profile/personal-profile' });
			},

			checkAccount() {
				const stuId = uni.getStorageSync('stuId') || '未登录';
				const hasToken = !!uni.getStorageSync('authToken');
				const hasPwd = !!uni.getStorageSync('pwdCipher');
				uni.showModal({
					title: '账号与安全',
					content: `学号：${stuId}\n登录态：${hasToken ? '有效' : '未登录'}\n自动重登：${hasPwd ? '已开启（本地密文）' : '未开启'}\n\n本地仅保存加密后的密文，退出登录时将全部清除。`,
					showCancel: false,
					confirmText: '知道了'
				});
			},

			navToDevices() {
				uni.navigateTo({ url: '/pages/devices/devices' });
			},

			logout() {
				uni.showModal({
					title: '退出登录',
					content: '确定退出当前账号吗？退出后需重新登录。',
					confirmColor: '#DC2626',
					success: (res) => {
						if (!res.confirm) return;
						clearAuthStorage();

						// #ifdef APP-PLUS
						try {
							const WebStorage = plus.android.importClass('android.webkit.WebStorage');
							if (WebStorage) WebStorage.getInstance().deleteAllData();
						} catch (e) {}
						plus.cache.clear();
						// #endif

						uni.showToast({ title: '已退出登录', icon: 'none' });
						uni.reLaunch({ url: '/pages/login/login' });
					}
				});
			}
		}
	};
</script>

<style scoped>
	.page {
		min-height: 100vh;
		background-color: #FFFFFF;
		padding: 8px 22px 40px;
		box-sizing: border-box;
	}

	.list-card {
		background-color: #FFFFFF;
		margin-bottom: 28px;
		border-bottom: 1px solid #EBEEF2;
	}

	.list-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 18px 0;
		border-bottom: 1px solid #F2F4F7;
	}

	.list-item:active {
		background-color: #F5F6F8;
	}

	.no-border {
		border-bottom: none;
	}

	.item-title {
		font-size: 15px;
		font-weight: 500;
		color: #111318;
	}

	.item-col {
		display: flex;
		flex-direction: column;
	}

	.item-sub {
		margin-top: 3px;
		font-size: 12px;
		color: #8A94A6;
	}

	.item-arrow {
		font-size: 18px;
		color: #C4C9D4;
		line-height: 1;
	}

	.logout-wrap {
		margin-top: 8px;
	}

	.logout-btn {
		width: 100%;
		height: 46px;
		line-height: 46px;
		background-color: #F5F6F8;
		color: #D92D20;
		border-radius: 10px;
		font-size: 15px;
		font-weight: 600;
		border: none;
	}

	.logout-btn::after {
		border: none;
	}

	.logout-hover {
		opacity: 0.7;
	}

	.s-mask {
		position: fixed;
		left: 0;
		right: 0;
		top: 0;
		bottom: 0;
		background-color: rgba(15, 23, 42, 0.45);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 24px;
		z-index: 999;
	}

	.s-card {
		width: 100%;
		background-color: #FFFFFF;
		border-radius: 20px;
		padding: 20px;
		box-sizing: border-box;
	}

	.s-title {
		display: block;
		font-size: 17px;
		font-weight: 700;
		color: #111827;
	}

	.s-sub {
		display: block;
		margin-top: 4px;
		font-size: 12px;
		color: #6B7280;
	}

	.s-diag-box {
		margin-top: 12px;
		max-height: 240px;
		background-color: #F8FAFC;
		border-radius: 12px;
		padding: 12px;
		box-sizing: border-box;
	}

	.s-diag-text {
		font-size: 11px;
		line-height: 1.6;
		color: #334155;
		white-space: pre-wrap;
		word-break: break-all;
	}

	.s-mig-export {
		margin-top: 14px;
		height: 42px;
		border-radius: 12px;
		background-color: #EFF6FF;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.s-mig-export-txt {
		font-size: 14px;
		font-weight: 600;
		color: #1D4ED8;
	}

	.s-mig-input {
		margin-top: 12px;
		width: 100%;
		height: 88px;
		background-color: #F8FAFC;
		border-radius: 12px;
		padding: 10px 12px;
		box-sizing: border-box;
		font-size: 12px;
		color: #111827;
	}

	.s-btn-row {
		margin-top: 14px;
		display: flex;
		gap: 10px;
	}

	.s-btn {
		flex: 1;
		height: 42px;
		border-radius: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.s-btn-ghost {
		background-color: #F3F4F6;
	}

	.s-btn-ghost-txt {
		font-size: 14px;
		font-weight: 600;
		color: #374151;
	}

	.s-btn-primary {
		background-color: #111827;
	}

	.s-btn-primary-txt {
		font-size: 14px;
		font-weight: 600;
		color: #FFFFFF;
	}
</style>
