<template>
	<view class="admin-page">
		<view class="status-bar"></view>
		<view class="nav-bar">
			<text class="nav-back" @click="goBack">‹ 返回</text>
			<text class="nav-title">管理员控制台</text>
			<text class="nav-action" v-if="isVerified" @click="loadOverview">{{ isLoading ? '刷新中' : '刷新' }}</text>
			<text class="nav-space" v-else></text>
		</view>

		<!-- 页签 -->
		<view class="tab-bar" v-if="isVerified">
			<view
				class="tab-item"
				v-for="t in tabs"
				:key="t.k"
				:class="{ active: tab === t.k }"
				@click="switchTab(t.k)"
			>
				<text class="tab-text" :class="{ active: tab === t.k }">{{ t.n }}</text>
				<view class="tab-dot" v-if="t.k === 'risk' && risk.activeCount > 0"></view>
				<view class="tab-dot" v-if="t.k === 'msg' && replyUnread > 0"></view>
			</view>
		</view>

		<!-- 未验证时显示管理员密钥输入 -->
		<view class="auth-box" v-if="!isVerified">
			<text class="auth-title">管理员身份验证</text>
			<text class="auth-desc">验证通过后本机 6 小时内免输密钥；若有新设备登录管理员，旧设备将自动失效。</text>
			<input
				class="auth-input"
				type="password"
				v-model="adminTokenInput"
				placeholder="输入管理员密钥"
				confirm-type="done"
				@confirm="verifyAndEnter"
			/>
			<view class="black-btn" :class="{ disabled: isLoading }" @click="verifyAndEnter">
				<text class="black-btn-text">{{ isLoading ? '验证中...' : '进入控制台' }}</text>
			</view>
			<text class="auth-tip" v-if="!cloudReady">提示：尚未在 utils/appMeta.js 填写 apiBaseUrl，接入云服务器后即可使用。</text>
		</view>

		<!-- 已验证：控制台主体 -->
		<scroll-view scroll-y class="admin-scroll" v-else>
			<!-- ==================== 概览 ==================== -->
			<view v-if="tab === 'home'">
			<!-- 概览统计 -->
			<view class="stat-row">
				<view class="stat-cell">
					<text class="stat-num">{{ overview.totalUsers }}</text>
					<text class="stat-cap">登录用户</text>
				</view>
				<view class="stat-cell">
					<text class="stat-num">{{ overview.todayActive }}</text>
					<text class="stat-cap">今日活跃</text>
				</view>
				<view class="stat-cell">
					<text class="stat-num stat-red">{{ overview.bannedCount }}</text>
					<text class="stat-cap">已封禁</text>
				</view>
			</view>

			<!-- 快速封禁表单 -->
			<view class="sec-block">
				<text class="sec-title">封禁用户 / 设备</text>
				<input class="field-input" v-model="banForm.stuId" placeholder="输入学号（与设备 ID 至少填一项）" />
				<input class="field-input" v-model="banForm.deviceId" placeholder="输入设备 ID（可选）" />
				<input class="field-input" v-model="banForm.reason" placeholder="封禁原因（如：恶意刷接口 / 违规使用）" />
				<view class="black-btn" :class="{ disabled: submitting }" @click="submitBan">
					<text class="black-btn-text">{{ submitting ? '提交中…' : '执行封禁' }}</text>
				</view>
			</view>

			<!-- 已封禁名单 -->
			<view class="sec-block">
				<text class="sec-title">当前封禁名单（{{ (overview.bans || []).length }}）</text>
				<view class="empty-txt" v-if="!(overview.bans && overview.bans.length)">暂无封禁记录</view>
				<view class="list-row" v-for="(b, idx) in overview.bans" :key="b.id || idx">
					<view class="lr-left">
						<text class="lr-main">{{ b.stuId || b.deviceId }}</text>
						<text class="lr-sub">{{ b.reason || '违规使用' }}</text>
					</view>
					<view class="unban-pill" @click="handleUnban(b)">
						<text class="unban-text">解封</text>
					</view>				</view>
			</view>

			<!-- 最近活跃用户 -->
			<view class="sec-block" v-if="overview.recentUsers && overview.recentUsers.length">
				<text class="sec-title">最近活跃（{{ overview.recentUsers.length }}）</text>
				<view class="list-row" v-for="(u, idx) in overview.recentUsers" :key="u.deviceId || idx">
					<view class="lr-left">
						<text class="lr-main">{{ u.userName || '匿名' }} {{ u.stuId ? ('· ' + u.stuId) : '' }}</text>
						<text class="lr-sub">v{{ u.version || '-' }} · {{ u.deviceId }}</text>
					</view>
					<view class="ban-mini-pill" @click="quickFillBan(u)">
						<text class="ban-mini-text">封禁</text>
					</view>
				</view>
			</view>

			<!-- 发布新版本推送 -->
			<view class="sec-block">
				<text class="sec-title">推送线上新版本</text>
				<view class="two-col">
					<input class="field-input half" v-model="relForm.version" placeholder="版本号 如 1.0.2" />
					<input class="field-input half" type="number" v-model="relForm.versionCode" placeholder="版本码 如 102" />
				</view>
				<view class="type-row">
					<view class="type-chip" :class="{ active: relForm.type === 'wgt' }" @click="relForm.type = 'wgt'">
						<text class="type-chip-text" :class="{ active: relForm.type === 'wgt' }">WGT 热更新</text>
					</view>
					<view class="type-chip" :class="{ active: relForm.type === 'apk' }" @click="relForm.type = 'apk'">
						<text class="type-chip-text" :class="{ active: relForm.type === 'apk' }">APK 整包</text>
					</view>
				</view>
				<input class="field-input" v-model="relForm.url" placeholder="安装包直链 URL（https://...）" />
				<textarea class="field-area" v-model="relForm.notes" placeholder="更新说明（将展示给所有同学）" />
				<input class="field-input" type="password" v-model="relForm.releaseToken" placeholder="输入发布密钥（推送新包必填）" />
				<view class="black-btn" :class="{ disabled: submitting }" @click="submitRelease">
					<text class="black-btn-text">{{ submitting ? '提交中…' : '发布更新推送' }}</text>
				</view>
			</view>

			</view>

			<!-- ==================== 用户 ==================== -->
			<view v-if="tab === 'users'">
				<view class="sec-block">
					<view class="search-row">
						<input class="field-input flex-1" v-model="userQuery" placeholder="搜索学号 / 姓名 / 设备 ID" @confirm="loadUsers(1)" />
						<view class="mini-btn" @click="loadUsers(1)"><text class="mini-btn-text">搜索</text></view>
					</view>
					<text class="sec-title">设备（{{ users.total }} 台）</text>
					<view class="empty-txt" v-if="!users.rows.length">没有匹配的设备</view>
					<view class="list-row" v-for="u in users.rows" :key="u.deviceId">
						<view class="lr-left">
							<text class="lr-main">{{ u.userName || '匿名' }} {{ u.stuId ? ('· ' + u.stuId) : '' }}<text class="demo-tag" v-if="u.isDemo">演示</text></text>
							<text class="lr-sub">v{{ u.version || '-' }} · {{ u.lastSeenAt }}</text>
							<text class="lr-sub mono">{{ u.deviceId }}</text>
						</view>
						<view class="row-actions">
							<view class="mini-btn" @click="fillPush(u)"><text class="mini-btn-text">推送</text></view>
							<view class="mini-btn danger" @click="quickBan(u)"><text class="mini-btn-text danger">封禁</text></view>
						</view>
					</view>
					<view class="pager-row">
						<view class="mini-btn" :class="{ disabled: users.page <= 1 }" @click="loadUsers(users.page - 1)">
							<text class="mini-btn-text">上一页</text>
						</view>
						<text class="pager-txt">{{ users.page }} / {{ users.pages }}</text>
						<view class="mini-btn" :class="{ disabled: users.page >= users.pages }" @click="loadUsers(users.page + 1)">
							<text class="mini-btn-text">下一页</text>
						</view>
					</view>
				</view>

				<view class="sec-block" v-if="pushForm.deviceId">
					<text class="sec-title">推送更新给该设备</text>
					<text class="lr-sub mono">{{ pushForm.deviceId }}</text>
					<input class="field-input" v-model="pushForm.version" placeholder="版本号，如 1.1.0（不填=推线上最新版）" />
					<view class="two-col">
						<input class="field-input half" type="number" v-model="pushForm.versionCode" placeholder="版本码" />
						<input class="field-input half" v-model="pushForm.type" placeholder="wgt / apk" />
					</view>
					<input class="field-input" v-model="pushForm.url" placeholder="/releases/xxx.wgt 或 https 直链" />
					<input class="field-input" v-model="pushForm.sha256" placeholder="sha256（留空自动算）" />
					<view class="two-col">
						<view class="black-btn half" @click="doPush(false)"><text class="black-btn-text">推线上最新版</text></view>
						<view class="black-btn half" @click="doPush(true)"><text class="black-btn-text">推指定包</text></view>
					</view>
				</view>
			</view>

			<!-- ==================== 消息 ==================== -->
			<view v-if="tab === 'msg'">
				<view class="sec-block">
					<text class="sec-title">发送消息</text>
					<view class="type-row">
						<view class="type-chip" :class="{ active: msgForm.scope === 'all' }" @click="msgForm.scope = 'all'">
							<text class="type-chip-text" :class="{ active: msgForm.scope === 'all' }">全员公告</text>
						</view>
						<view class="type-chip" :class="{ active: msgForm.scope === 'target' }" @click="msgForm.scope = 'target'">
							<text class="type-chip-text" :class="{ active: msgForm.scope === 'target' }">定向</text>
						</view>
					</view>
					<template v-if="msgForm.scope === 'target'">
						<input class="field-input" v-model="msgForm.stuId" placeholder="学号" />
						<input class="field-input" v-model="msgForm.deviceId" placeholder="设备 ID（与学号至少一项）" />
					</template>
					<input class="field-input" v-model="msgForm.title" placeholder="标题（选填）" />
					<textarea class="field-area" v-model="msgForm.content" placeholder="正文" />
					<view class="type-row">
						<view class="type-chip" :class="{ active: msgForm.level === 'info' }" @click="msgForm.level = 'info'">
							<text class="type-chip-text" :class="{ active: msgForm.level === 'info' }">普通</text>
						</view>
						<view class="type-chip" :class="{ active: msgForm.level === 'warn' }" @click="msgForm.level = 'warn'">
							<text class="type-chip-text" :class="{ active: msgForm.level === 'warn' }">重要</text>
						</view>
					</view>
					<view class="black-btn" @click="submitMessage"><text class="black-btn-text">发送</text></view>
				</view>

				<view class="sec-block">
					<text class="sec-title">发送历史（{{ messages.length }}）</text>
					<view class="empty-txt" v-if="!messages.length">还没有发送过</view>
					<view class="list-row" v-for="m in messages" :key="m.id">
						<view class="lr-left">
							<text class="lr-main">{{ (m.level === 'warn' ? '【重要】' : '') + (m.title || '(无标题)') }}</text>
							<text class="lr-sub">{{ m.scope === 'all' ? '全员' : (m.stuId || m.deviceId) }} · 送达 {{ m.delivered }} · 回复 {{ m.replyCount }}</text>
							<text class="lr-sub">{{ statusText(m.status) }} · {{ m.createdAt }}</text>
						</view>
						<view class="mini-btn" v-if="m.status === 'active'" @click="doRevoke(m)">
							<text class="mini-btn-text">撤回</text>
						</view>
					</view>
				</view>

				<view class="sec-block">
					<text class="sec-title">用户回复（未读 {{ replyUnread }}）</text>
					<view class="row-actions" v-if="replyUnread > 0" style="margin-bottom: 8px">
						<view class="mini-btn" @click="markAllReplies"><text class="mini-btn-text">全部标为已读</text></view>
					</view>
					<view class="empty-txt" v-if="!replies.length">还没有用户回复</view>
					<view class="list-row" v-for="r in replies" :key="r.id">
						<view class="lr-left">
							<text class="lr-main">{{ r.userName || '匿名' }} {{ r.stuId ? ('· ' + r.stuId) : '' }}</text>
							<text class="lr-sub">{{ r.content }}</text>
							<text class="lr-sub">{{ r.msgTitle || '主动反馈' }} · {{ r.createdAt }}</text>
						</view>
						<view class="row-actions">
							<view class="mini-btn" @click="replyTo(r)"><text class="mini-btn-text">回复</text></view>
							<view class="mini-btn" v-if="!r.read" @click="markReplyRead(r)"><text class="mini-btn-text">已读</text></view>
						</view>
					</view>
				</view>
			</view>

			<!-- ==================== 聊天板 ==================== -->
			<view v-if="tab === 'chat'">
				<view class="sec-block">
					<text class="sec-title">最近消息（{{ chatList.length }}）</text>
					<view class="empty-txt" v-if="!chatList.length">还没有人发言</view>
					<view class="list-row" v-for="m in chatList" :key="m.id">
						<view class="lr-left">
							<text class="lr-main">{{ m.userName || '匿名' }} {{ m.stuId ? ('· ' + m.stuId) : '' }}</text>
							<text class="lr-sub">{{ m.content }}</text>
							<text class="lr-sub">{{ m.createdAt }} · {{ m.deleted ? ('已撤回·' + m.deletedBy) : '正常' }}</text>
						</view>
						<view class="mini-btn" v-if="!m.deleted" @click="doRevokeChat(m)">
							<text class="mini-btn-text">撤回</text>
						</view>
					</view>
				</view>

				<view class="sec-block">
					<text class="sec-title">当前禁言（{{ mutes.length }}）</text>
					<view class="empty-txt" v-if="!mutes.length">没有被禁言的用户</view>
					<view class="list-row" v-for="x in mutes" :key="x.id">
						<view class="lr-left">
							<text class="lr-main">{{ x.keyType === 'device' ? '设备' : '学号' }} · {{ x.keyValue }}</text>
							<text class="lr-sub">{{ x.reason }} · {{ x.permanent ? '永久' : ('剩 ' + remainMin(x.remainSec)) }}</text>
						</view>
						<view class="mini-btn" @click="doUnmute(x)">
							<text class="mini-btn-text">解除</text>
						</view>
					</view>
				</view>

				<view class="sec-block">
					<text class="sec-title">管理员名单（{{ admins.length }}）</text>
					<view class="two-col">
						<input class="field-input half" v-model="adminStuInput" placeholder="学号 6~12 位" />
						<input class="field-input half" v-model="adminNoteInput" placeholder="备注（可选）" />
					</view>
					<view class="black-btn" @click="doAddAdmin">
						<text class="black-btn-text">添加管理员</text>
					</view>
					<view class="list-row" v-for="a in admins" :key="a.stuId">
						<view class="lr-left">
							<text class="lr-main">{{ a.stuId }}{{ a.fromEnv ? '（.env）' : '' }}</text>
							<text class="lr-sub">{{ a.note || '无备注' }} · {{ a.createdAt }}</text>
						</view>
						<view class="mini-btn" v-if="!a.fromEnv" @click="doRemoveAdmin(a)">
							<text class="mini-btn-text">移除</text>
						</view>
					</view>
				</view>
			</view>

			<!-- ==================== 安全 ==================== -->
			<view v-if="tab === 'risk'">
				<view class="stat-row" style="margin-top: 16px">
					<view class="stat-cell">
						<text class="stat-num stat-red">{{ risk.activeCount }}</text>
						<text class="stat-cap">生效风控</text>
					</view>
					<view class="stat-cell">
						<text class="stat-num">{{ risk.events24h }}</text>
						<text class="stat-cap">24h 事件</text>
					</view>
				</view>

				<view class="sec-block">
					<text class="sec-title">当前风控封禁（{{ risk.blocks.length }}）</text>
					<view class="empty-txt" v-if="!risk.blocks.length">当前没有被风控拦截的对象</view>
					<view class="list-row" v-for="b in risk.blocks" :key="b.id">
						<view class="lr-left">
							<text class="lr-main">{{ b.keyType === 'ip' ? 'IP' : '设备' }} · {{ b.keyValue }}</text>
							<text class="lr-sub">{{ b.reason }} · L{{ b.level }} {{ b.levelLabel }}</text>
							<text class="lr-sub">剩余 {{ remainMin(b.remainSec) }} · {{ b.expireAt }}</text>
						</view>
						<view class="mini-btn" @click="doUnblockRisk(b)"><text class="mini-btn-text">解除</text></view>
					</view>
				</view>

				<view class="sec-block">
					<text class="sec-title">识别规则</text>
					<view class="list-row" v-for="r in risk.rules" :key="r.kind">
						<view class="lr-left">
							<text class="lr-main">{{ r.label }}</text>
							<text class="lr-sub">{{ r.keyType === 'ip' ? 'IP' : '设备' }} · {{ r.windowSec }} 秒内 {{ r.threshold }} 次</text>
						</view>
						<text class="lr-sub">{{ r.levelLabel }}</text>
					</view>
				</view>
			</view>

			<view class="logout-admin" @click="logoutAdmin">
				<text class="logout-admin-text">退出管理员密钥</text>
			</view>
		</scroll-view>
	</view>
</template>

<script>
	import {
		adminBanUser,
		adminDeleteChat,
		adminFetchAdmins,
		adminFetchChat,
		adminFetchMessages,
		adminFetchMutes,
		adminFetchOverview,
		adminFetchReplies,
		adminFetchRisk,
		adminFetchUsers,
		adminAddAdmin,
		adminMarkRepliesRead,
		adminPublishRelease,
		adminPushUpdate,
		adminRevokeMessage,
		adminRemoveAdmin,
		adminRiskUnblock,
		adminSendMessage,
		adminUnbanUser,
		adminUnmuteChat,
		clearAdminCredential,
		getAdminCredential,
		getCachedUsageStats,
		getSavedAdminToken,
		isCloudConfigured,
		saveAdminSession,
		saveAdminToken
	} from '@/utils/appMeta.js';

	export default {
		data() {
			return {
				cloudReady: isCloudConfigured(),
				adminTokenInput: '',
				isVerified: false,
				isLoading: false,
				submitting: false,
				tab: 'home',
				tabs: [
					{ k: 'home', n: '概览' },
					{ k: 'users', n: '用户' },
					{ k: 'msg', n: '消息' },
					{ k: 'chat', n: '聊天板' },
					{ k: 'risk', n: '安全' }
				],
				overview: { totalUsers: 0, todayActive: 0, bannedCount: 0, bans: [], recentUsers: [] },
				banForm: { stuId: '', deviceId: '', reason: '' },
				relForm: { version: '', versionCode: '', type: 'wgt', url: '', notes: '', releaseToken: '' },
				userQuery: '',
				users: { page: 1, size: 20, total: 0, pages: 1, rows: [] },
				pushForm: { deviceId: '', stuId: '', version: '', versionCode: '', type: 'wgt', url: '', sha256: '' },
				msgForm: { scope: 'all', stuId: '', deviceId: '', title: '', content: '', level: 'info' },
				messages: [],
				replies: [],
				replyUnread: 0,
				chatList: [],
				mutes: [],
				admins: [],
				adminStuInput: '',
				adminNoteInput: '',
				risk: { activeCount: 0, events24h: 0, blocks: [], rules: [] }
			};
		},
		onLoad() {
			const st = getCachedUsageStats();
			const canAutoEnter = (st && st.adminRole === 'super') || !!getSavedAdminToken();
			if (canAutoEnter && getAdminCredential()) this.verifyAndEnter();
		},
		methods: {
			goBack() {
				uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/profile/profile' }) });
			},
			async verifyAndEnter() {
				const typed = (this.adminTokenInput || '').trim();
				const st = getCachedUsageStats();
				const canAuto = (st && st.adminRole === 'super') || !!getSavedAdminToken();
				const token = typed || (canAuto ? getAdminCredential() : '');
				if (!token) return uni.showToast({ title: '请输入管理员密钥', icon: 'none' });
				this.isLoading = true;
				try {
					const data = await adminFetchOverview(token);
					if (data && data.adminSession) {
						saveAdminSession(data.adminSession, data.adminSessionTtl || 6 * 3600);
						saveAdminToken('');
					} else if (typed) {
						saveAdminToken(typed);
					}
					this.adminTokenInput = '';
					this.applyOverview(data);
					this.isVerified = true;
				} catch (e) {
					this.isVerified = false;
					uni.showToast({ title: e.message || '验证失败', icon: 'none', duration: 2200 });
				} finally {
					this.isLoading = false;
				}
			},
			async loadOverview() {
				if (this.isLoading) return;
				this.isLoading = true;
				try {
					const data = await adminFetchOverview();
					this.applyOverview(data);
				} catch (e) {
					if (!getAdminCredential()) this.isVerified = false;
					uni.showToast({ title: e.message || '刷新失败', icon: 'none' });
				} finally {
					this.isLoading = false;
				}
			},
			applyOverview(data) {
				this.overview = {
					totalUsers: Number(data.totalUsers) || 0,
					todayActive: Number(data.todayActive) || 0,
					bannedCount: Number(data.bannedCount) || (Array.isArray(data.bans) ? data.bans.length : 0),
					bans: Array.isArray(data.bans) ? data.bans : [],
					recentUsers: Array.isArray(data.recentUsers) ? data.recentUsers : []
				};
			},
			quickFillBan(u) {
				this.banForm.stuId = u.stuId || '';
				this.banForm.deviceId = u.deviceId || '';
				uni.showToast({ title: '已填入上方封禁表单', icon: 'none' });
			},
			async submitBan() {
				if (this.submitting) return;
				const stuId = (this.banForm.stuId || '').trim();
				const deviceId = (this.banForm.deviceId || '').trim();
				const reason = (this.banForm.reason || '').trim() || '违反应用使用规定';
				if (!stuId && !deviceId) return uni.showToast({ title: '请至少填写学号或设备 ID', icon: 'none' });
				this.submitting = true;
				try {
					await adminBanUser({ stuId, deviceId, reason });
					uni.showToast({ title: '已封禁', icon: 'success' });
					this.banForm = { stuId: '', deviceId: '', reason: '' };
					this.loadOverview();
				} catch (e) {
					uni.showToast({ title: e.message || '封禁失败', icon: 'none' });
				} finally {
					this.submitting = false;
				}
			},
			async handleUnban(b) {
				if (this.submitting) return;
				this.submitting = true;
				try {
					await adminUnbanUser({ id: b.id || '', stuId: b.stuId || '', deviceId: b.deviceId || '' });
					uni.showToast({ title: '已解封', icon: 'success' });
					this.loadOverview();
				} catch (e) {
					uni.showToast({ title: e.message || '解封失败', icon: 'none' });
				} finally {
					this.submitting = false;
				}
			},
			async submitRelease() {
				if (this.submitting) return;
				const { version, versionCode, type, url, notes, releaseToken } = this.relForm;
				if (!version.trim() || !versionCode || !url.trim()) {
					return uni.showToast({ title: '请填写版本号、版本码和下载地址', icon: 'none' });
				}
				if (!releaseToken || !releaseToken.trim()) {
					return uni.showToast({ title: '请输入发布密钥', icon: 'none' });
				}
				this.submitting = true;
				try {
					await adminPublishRelease({
						version: version.trim(),
						versionCode,
						type,
						url: url.trim(),
						notes: notes.trim(),
						releaseToken: releaseToken.trim()
					});
					this.relForm.releaseToken = '';
					uni.showToast({ title: '新版本已推送', icon: 'success' });
				} catch (e) {
					uni.showToast({ title: e.message || '发布失败', icon: 'none' });
				} finally {
					this.submitting = false;
				}
			},
			switchTab(k) {
				this.tab = k;
				if (k === 'users') this.loadUsers(1);
				if (k === 'msg') {
					this.loadMessages();
					this.loadReplies();
				}
				if (k === 'chat') this.loadChat();
				if (k === 'risk') this.loadRisk();
			},
			refreshAll() {
				this.loadOverview();
				if (this.tab === 'users') this.loadUsers(this.users.page);
				if (this.tab === 'msg') {
					this.loadMessages();
					this.loadReplies();
				}
				if (this.tab === 'chat') this.loadChat();
				if (this.tab === 'risk') this.loadRisk();
			},
			errMsg(e) {
				const m = (e && e.message) || '操作失败';
				if (/密钥|无权限|401/.test(m)) this.isVerified = false;
				return m;
			},
			async loadUsers(page) {
				const p = Math.max(1, page || 1);
				// 与网页后台一致：超出末页直接不发请求，否则会停在空列表
				if (this.users.pages > 0 && p > this.users.pages) return;
				if (this.users.pages > 0 && p === this.users.page && this.users.rows.length === 0) return;
				try {
					const data = await adminFetchUsers({ page: p, size: this.users.size, q: (this.userQuery || '').trim() });
					this.users = {
						page: data.page || p,
						size: this.users.size,
						total: Number(data.total) || 0,
						pages: Number(data.pages) || 1,
						rows: Array.isArray(data.users) ? data.users : []
					};
				} catch (e) {
					uni.showToast({ title: this.errMsg(e), icon: 'none' });
				}
			},
			fillPush(u) {
				this.pushForm = {
					deviceId: u.deviceId || '',
					stuId: u.stuId || '',
					version: '',
					versionCode: '',
					type: 'wgt',
					url: '',
					sha256: ''
				};
				uni.showToast({ title: '已选中该设备', icon: 'none' });
			},
			async doPush(useCustom) {
				const f = this.pushForm;
				if (!f.deviceId && !f.stuId) return uni.showToast({ title: '请先选中设备', icon: 'none' });
				const payload = {};
				if (f.deviceId) payload.deviceId = f.deviceId;
				else payload.stuId = f.stuId;
				if (useCustom) {
					if (!f.version || !f.versionCode || !f.url) {
						return uni.showToast({ title: '指定包需填版本号 / 版本码 / 地址', icon: 'none' });
					}
					payload.version = String(f.version).trim();
					payload.versionCode = Number(f.versionCode);
					payload.type = f.type || 'wgt';
					payload.url = String(f.url).trim();
					if (f.sha256 && String(f.sha256).trim()) payload.sha256 = String(f.sha256).trim();
				}
				uni.showLoading({ title: '推送中', mask: true });
				try {
					const r = await adminPushUpdate(payload);
					uni.hideLoading();
					uni.showToast({ title: '已推给 ' + (r.pushed || 1) + ' 台设备', icon: 'success' });
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: this.errMsg(e), icon: 'none' });
				}
			},
			async loadMessages() {
				try {
					const data = await adminFetchMessages(20);
					this.messages = Array.isArray(data.messages) ? data.messages : [];
				} catch (e) {
					uni.showToast({ title: this.errMsg(e), icon: 'none' });
				}
			},
			async loadReplies() {
				try {
					const data = await adminFetchReplies({ limit: 20 });
					this.replies = Array.isArray(data.replies) ? data.replies : [];
					this.replyUnread = Number(data.unreadCount) || 0;
				} catch (e) {
					uni.showToast({ title: this.errMsg(e), icon: 'none' });
				}
			},
			async loadRisk() {
				try {
					const data = await adminFetchRisk(20);
					this.risk = {
						activeCount: Number(data.activeCount) || 0,
						events24h: Number(data.events24h) || 0,
						blocks: Array.isArray(data.blocks) ? data.blocks : [],
						rules: Array.isArray(data.rules) ? data.rules : []
					};
				} catch (e) {
					uni.showToast({ title: this.errMsg(e), icon: 'none' });
				}
			},
			async submitMessage() {
				if (this.submitting) return;
				const f = this.msgForm;
				const title = String(f.title || '').trim();
				const content = String(f.content || '').trim();
				if (!content) return uni.showToast({ title: '请填正文', icon: 'none' });
				if (f.scope === 'target' && !String(f.stuId || '').trim() && !String(f.deviceId || '').trim()) {
					return uni.showToast({ title: '定向发送要填学号或设备 ID', icon: 'none' });
				}
				uni.showLoading({ title: '发送中', mask: true });
				this.submitting = true;
				try {
					await adminSendMessage({
						scope: f.scope,
						stuId: String(f.stuId || '').trim(),
						deviceId: String(f.deviceId || '').trim(),
						title: title,
						content: content,
						level: f.level,
						expireHours: 72
					});
					uni.hideLoading();
					f.title = '';
					f.content = '';
					uni.showToast({ title: '已发送', icon: 'success' });
					this.loadMessages();
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: this.errMsg(e), icon: 'none' });
				} finally {
					this.submitting = false;
				}
			},
			doRevoke(m) {
				const that = this;
				uni.showModal({
					title: '撤回消息',
					content: '尚未收到该消息的设备将不再弹出，已收到的收不回来。继续？',
					success: (res) => {
						if (!res.confirm) return;
						adminRevokeMessage(m.id)
							.then(() => {
								uni.showToast({ title: '已撤回', icon: 'success' });
								that.loadMessages();
							})
							.catch((e) => uni.showToast({ title: that.errMsg(e), icon: 'none' }));
					}
				});
			},
			markReplyRead(r) {
				adminMarkRepliesRead({ id: r.id })
					.then(() => this.loadReplies())
					.catch((e) => uni.showToast({ title: this.errMsg(e), icon: 'none' }));
			},
			markAllReplies() {
				adminMarkRepliesRead({ all: true })
					.then(() => {
						uni.showToast({ title: '已全部标为已读', icon: 'success' });
						this.loadReplies();
					})
					.catch((e) => uni.showToast({ title: this.errMsg(e), icon: 'none' }));
			},
			replyTo(r) {
				this.msgForm.scope = 'target';
				this.msgForm.stuId = r.stuId || '';
				this.msgForm.deviceId = r.deviceId || '';
				this.msgForm.title = '';
				this.msgForm.content = '';
				uni.showToast({ title: '已填入目标，写标题和正文后发送', icon: 'none' });
			},
			doUnblockRisk(b) {
				adminRiskUnblock(b.id)
					.then(() => {
						uni.showToast({ title: '已解除', icon: 'success' });
						this.loadRisk();
					})
					.catch((e) => uni.showToast({ title: this.errMsg(e), icon: 'none' }));
			},
			async loadChat() {
				try {
					const [c, m, a] = await Promise.all([
						adminFetchChat({ limit: 20 }, getAdminCredential()),
						adminFetchMutes(50, getAdminCredential()),
						adminFetchAdmins(getAdminCredential())
					]);
					this.chatList = Array.isArray(c && c.rows) ? c.rows : [];
					this.mutes = Array.isArray(m && m.mutes) ? m.mutes : [];
					this.admins = Array.isArray(a && a.admins) ? a.admins : [];
				} catch (e) {
					uni.showToast({ title: this.errMsg(e), icon: 'none' });
				}
			},
			doRevokeChat(m) {
				uni.showModal({
					title: '撤回消息',
					content: '撤回后显示占位，原文不再展示。',
					confirmText: '撤回',
					confirmColor: '#DC2626',
					success: (res) => {
						if (!res.confirm) return;
						adminDeleteChat(m.id, getAdminCredential())
							.then(() => {
								uni.showToast({ title: '已撤回', icon: 'success' });
								this.loadChat();
							})
							.catch((e) => uni.showToast({ title: this.errMsg(e), icon: 'none' }));
					}
				});
			},
			doUnmute(row) {
				adminUnmuteChat(row.id, getAdminCredential())
					.then(() => {
						uni.showToast({ title: '已解除', icon: 'success' });
						this.loadChat();
					})
					.catch((e) => uni.showToast({ title: this.errMsg(e), icon: 'none' }));
			},
			doAddAdmin() {
				const stuId = String(this.adminStuInput || '').trim();
				if (!/^\d{6,12}$/.test(stuId)) {
					uni.showToast({ title: '学号必须是 6~12 位数字', icon: 'none' });
					return;
				}
				adminAddAdmin(stuId, String(this.adminNoteInput || '').trim(), getAdminCredential())
					.then(() => {
						uni.showToast({ title: '已添加', icon: 'success' });
						this.adminStuInput = '';
						this.adminNoteInput = '';
						this.loadChat();
					})
					.catch((e) => uni.showToast({ title: this.errMsg(e), icon: 'none' }));
			},
			doRemoveAdmin(a) {
				uni.showModal({
					title: '移除管理员',
					content: '移除 ' + a.stuId + ' 后，对方立即失去聊天板管理权限。',
					confirmText: '移除',
					confirmColor: '#DC2626',
					success: (res) => {
						if (!res.confirm) return;
						adminRemoveAdmin(a.stuId, getAdminCredential())
							.then(() => {
								uni.showToast({ title: '已移除', icon: 'success' });
								this.loadChat();
							})
							.catch((e) => uni.showToast({ title: this.errMsg(e), icon: 'none' }));
					}
				});
			},
			statusText(s) {
				if (s === 'active') return '生效中';
				if (s === 'revoked') return '已撤回';
				if (s === 'expired') return '已过期';
				return s || '';
			},
			remainMin(sec) {
				const n = Number(sec) || 0;
				return n >= 60 ? Math.ceil(n / 60) + ' 分钟' : n + ' 秒';
			},
			logoutAdmin() {
				clearAdminCredential();
				this.adminTokenInput = '';
				this.isVerified = false;
			}
		}
	};
</script>

<style scoped>
	.admin-page {
		min-height: 100vh;
		background-color: #FFFFFF;
		display: flex;
		flex-direction: column;
	}

	.status-bar { height: var(--status-bar-height, 28px); }

	.nav-bar {
		height: 46px;
		padding: 0 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		border-bottom: 1px solid #F2F3F5;
	}

	.nav-back, .nav-action { font-size: 14px; font-weight: 500; color: #1A1A1A; width: 60px; }
	.nav-action { text-align: right; color: #475569; }
	.nav-title { font-size: 16px; font-weight: 700; color: #1A1A1A; }
	.nav-space { width: 60px; }

	.auth-box {
		padding: 40px 24px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.auth-title { font-size: 20px; font-weight: 800; color: #1A1A1A; }
	.auth-desc { font-size: 13px; color: #64748B; line-height: 1.55; }
	.auth-tip { font-size: 12px; color: #94A3B8; line-height: 1.5; }

	.auth-input, .field-input {
		height: 44px;
		background-color: #F6F7F9;
		border: 1px solid #E5E7EB;
		border-radius: 12px;
		padding: 0 14px;
		font-size: 14px;
		color: #1A1A1A;
		box-sizing: border-box;
		width: 100%;
	}

	.field-area {
		width: 100%;
		height: 82px;
		background-color: #F6F7F9;
		border: 1px solid #E5E7EB;
		border-radius: 12px;
		padding: 10px 14px;
		font-size: 13px;
		color: #1A1A1A;
		box-sizing: border-box;
	}

	.black-btn {
		height: 44px;
		border-radius: 12px;
		background-color: #1A1A1A;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.black-btn.disabled { opacity: 0.5; }
	.black-btn-text { font-size: 14px; font-weight: 600; color: #FFFFFF; }

	.admin-scroll {
		flex: 1;
		padding: 16px 20px 44px;
		box-sizing: border-box;
	}

	.stat-row {
		display: flex;
		gap: 10px;
		margin-bottom: 20px;
	}

	.stat-cell {
		flex: 1;
		background-color: #F7F8FA;
		border-radius: 14px;
		padding: 14px 10px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}

	.stat-num { font-size: 22px; font-weight: 800; color: #1A1A1A; font-variant-numeric: tabular-nums; }
	.stat-red { color: #DC2626; }
	.stat-cap { font-size: 11px; color: #64748B; }

	.sec-block {
		padding: 18px 0;
		border-top: 1px solid #F0F0F0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.sec-title { font-size: 14px; font-weight: 700; color: #1A1A1A; margin-bottom: 2px; }
	.empty-txt { font-size: 12px; color: #94A3B8; }

	.list-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 10px 0;
		border-bottom: 1px solid #F5F5F5;
	}

	.lr-left { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; padding-right: 10px; }
	.lr-main { font-size: 13px; font-weight: 600; color: #1A1A1A; }
	.lr-sub { font-size: 11px; color: #64748B; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

	.unban-pill {
		padding: 5px 12px;
		border-radius: 999px;
		background-color: #F3F4F6;
	}
	.unban-text { font-size: 12px; font-weight: 600; color: #1A1A1A; }

	.ban-mini-pill {
		padding: 5px 12px;
		border-radius: 999px;
		background-color: #FEF2F2;
	}
	.ban-mini-text { font-size: 12px; font-weight: 600; color: #DC2626; }

	.two-col { display: flex; gap: 10px; }
	.half { flex: 1; }

	.type-row { display: flex; gap: 10px; }
	.type-chip {
		flex: 1;
		height: 36px;
		border-radius: 10px;
		background-color: #F4F5F7;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.type-chip.active { background-color: #1A1A1A; }
	.type-chip-text { font-size: 12px; font-weight: 600; color: #475569; }
	.type-chip-text.active { color: #FFFFFF; }

	.logout-admin { padding: 24px 0 10px; text-align: center; }
	.logout-admin-text { font-size: 13px; color: #DC2626; font-weight: 500; }

	/* 页签 */
	.tab-bar {
		display: flex;
		gap: 6px;
		padding: 10px 20px;
		border-bottom: 1px solid #F2F3F5;
	}

	.tab-item {
		flex: 1;
		height: 34px;
		border-radius: 10px;
		background-color: #F6F7F9;
		display: flex;
		align-items: center;
		justify-content: center;
		position: relative;
	}

	.tab-item.active { background-color: #1A1A1A; }
	.tab-text { font-size: 13px; font-weight: 600; color: #475569; }
	.tab-text.active { color: #FFFFFF; }

	.tab-dot {
		position: absolute;
		top: 5px;
		right: 8px;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: #DC2626;
	}

	/* 行内小按钮 */
	.row-actions { display: flex; gap: 6px; align-items: center; }

	.mini-btn {
		padding: 5px 10px;
		border-radius: 999px;
		background-color: #F3F4F6;
	}

	.mini-btn.disabled { opacity: 0.4; }
	.mini-btn.danger { background-color: #FEF2F2; }
	.mini-btn-text { font-size: 12px; font-weight: 600; color: #1A1A1A; }
	.mini-btn-text.danger { color: #DC2626; }

	.search-row { display: flex; gap: 8px; align-items: center; }
	.flex-1 { flex: 1; }

	.pager-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
		padding-top: 10px;
	}

	.pager-txt { font-size: 12px; color: #64748B; font-variant-numeric: tabular-nums; }
	.mono { font-size: 11px; }

	.demo-tag {
		font-size: 10px;
		color: #B45309;
		background-color: #FEF3C7;
		border-radius: 6px;
		padding: 1px 5px;
		margin-left: 6px;
	}
</style>
