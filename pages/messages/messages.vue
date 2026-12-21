<template>
	<view class="msg-page">
		<view class="status-bar"></view>

		<!-- 顶部导航 -->
		<view class="nav-bar">
			<text class="nav-back" @tap="goBack">‹ 返回</text>
			<text class="nav-title">消息与反馈</text>
			<text class="nav-action" @tap="refreshPending">{{ syncing ? '同步中' : '刷新' }}</text>
		</view>

		<!-- 筛选胶囊 -->
		<view class="filter-bar">
			<view
				v-for="tab in tabs"
				:key="tab.key"
				class="filter-pill"
				:class="{ active: activeTab === tab.key }"
				@tap="activeTab = tab.key"
			>
				<text class="filter-text" :class="{ 'filter-text-active': activeTab === tab.key }">{{ tab.label }}</text>
			</view>
		</view>

		<!-- 历史列表 -->
		<scroll-view scroll-y class="msg-scroll">
			<view v-if="filteredList.length === 0" class="empty-box">
				<text class="empty-title">{{ activeTab === 'out' ? '还没有发过留言' : '暂无消息记录' }}</text>
				<text class="empty-desc">收到管理员通知或发送私信后，记录会自动保存在这里，方便随时回看。</text>
			</view>

			<view v-else class="msg-list">
				<view
					v-for="item in filteredList"
					:key="item.key"
					class="msg-card"
					:class="item.dir === 'out' ? 'card-out' : (item.level === 'warn' ? 'card-warn' : 'card-in')"
				>
					<view class="card-top">
						<view class="badge" :class="item.dir === 'out' ? 'badge-out' : (item.level === 'warn' ? 'badge-warn' : 'badge-in')">
							<text class="badge-text">
								{{ item.dir === 'out' ? '我的留言' : (item.level === 'warn' ? '重要提醒' : '校园通知') }}
							</text>
						</view>
						<text class="card-time">{{ formatTime(item.time) }}</text>
					</view>

					<text v-if="item.dir === 'in' && item.title" class="card-title">{{ item.title }}</text>
					<text v-if="item.dir === 'out' && item.replyRef" class="reply-ref">回复：{{ item.replyRef }}</text>
					<text class="card-content" selectable>{{ item.content }}</text>

					<view v-if="item.dir === 'in' && item.msgId" class="card-foot">
						<text class="foot-reply-btn" @tap="selectReplyTarget(item)">回复这条 ›</text>
					</view>
				</view>
			</view>
			<view class="bottom-spacer"></view>
		</scroll-view>

		<!-- 底部私信输入栏 -->
		<view class="composer-wrap">
			<view v-if="replyTarget" class="reply-banner">
				<text class="reply-banner-text">正在回复：{{ replyTarget.title || replyTarget.content.slice(0, 18) }}</text>
				<text class="reply-banner-close" @tap="replyTarget = null">✕</text>
			</view>
			<view class="composer-row">
				<textarea
					v-model="draft"
					class="composer-input"
					:placeholder="replyTarget ? '输入回复内容...' : '给管理员发私信或反馈问题...'"
					placeholder-style="color: #94A3B8;"
					:maxlength="500"
					:cursor-spacing="16"
					auto-height
				/>
				<view
					class="send-btn"
					:class="{ disabled: sending || !draft.trim() }"
					@tap="handleSend"
				>
					<text class="send-btn-text">{{ sending ? '...' : '发送' }}</text>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import * as appMeta from '@/utils/appMeta.js';

const HISTORY_KEY = 'hz_message_history';

function readHistory() {
	try {
		const raw = uni.getStorageSync(HISTORY_KEY);
		return Array.isArray(raw) ? raw : [];
	} catch (e) {
		return [];
	}
}

function saveHistory(list) {
	try {
		uni.setStorageSync(HISTORY_KEY, list.slice(0, 100));
	} catch (e) {}
}

function nowFormatted() {
	const d = new Date();
	const p = (n) => (n < 10 ? '0' + n : '' + n);
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export default {
	data() {
		return {
			tabs: [
				{ key: 'all', label: '全部' },
				{ key: 'in', label: '收到通知' },
				{ key: 'out', label: '我的留言' }
			],
			activeTab: 'all',
			list: [],
			draft: '',
			sending: false,
			syncing: false,
			replyTarget: null
		};
	},
	computed: {
		filteredList() {
			if (this.activeTab === 'all') return this.list;
			return this.list.filter((it) => it.dir === this.activeTab);
		}
	},
	onShow() {
		this.absorbPendingQueue();
		this.list = readHistory();
	},
	methods: {
		goBack() {
			uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/profile/profile' }) });
		},
		absorbPendingQueue() {
			try {
				const pending = uni.getStorageSync('hz_pending_messages');
				if (!Array.isArray(pending) || !pending.length) return;
				const history = readHistory();
				const seen = new Set(history.map((it) => it.key));
				let changed = false;
				for (const m of pending) {
					if (!m || !m.id) continue;
					const key = `in_${m.id}`;
					if (seen.has(key)) continue;
					history.unshift({
						key,
						dir: 'in',
						msgId: Number(m.id) || 0,
						title: String(m.title || '').trim(),
						content: String(m.content || ''),
						level: m.level === 'warn' ? 'warn' : 'info',
						time: String(m.createdAt || nowFormatted())
					});
					seen.add(key);
					changed = true;
				}
				if (changed) saveHistory(history);
				uni.removeStorageSync('hz_pending_messages');
			} catch (e) {}
		},
		async refreshPending() {
			if (this.syncing) return;
			this.syncing = true;
			try {
				await appMeta.reportAndFetchUsageStats(true, false);
				this.absorbPendingQueue();
				this.list = readHistory();
				uni.showToast({ title: '已同步最新消息', icon: 'none' });
			} catch (e) {
				uni.showToast({ title: '同步失败', icon: 'none' });
			} finally {
				this.syncing = false;
			}
		},
		selectReplyTarget(item) {
			this.replyTarget = item;
		},
		formatTime(str) {
			if (!str) return '';
			const m = String(str).match(/\d{4}-(\d{2}-\d{2}\s+\d{2}:\d{2})/);
			return m ? m[1] : String(str);
		},
		async handleSend() {
			const content = String(this.draft || '').trim();
			if (!content || this.sending) return;
			this.sending = true;
			const targetMsgId = this.replyTarget ? (Number(this.replyTarget.msgId) || 0) : 0;
			const replyRef = this.replyTarget
				? (this.replyTarget.title || this.replyTarget.content.slice(0, 20))
				: '';
			try {
				if (typeof appMeta.replyAdminMessage === 'function') {
					await appMeta.replyAdminMessage({ msgId: targetMsgId, content });
				} else {
					throw new Error('当前版本暂不支持发送');
				}
				try { uni.hideKeyboard(); } catch (e) {}
				const history = readHistory();
				history.unshift({
					key: `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
					dir: 'out',
					msgId: targetMsgId,
					replyRef,
					title: '',
					content,
					level: 'info',
					time: nowFormatted()
				});
				saveHistory(history);
				this.list = readHistory();
				this.draft = '';
				this.replyTarget = null;
				uni.showToast({ title: '已发送给管理员', icon: 'success' });
			} catch (err) {
				uni.showToast({ title: (err && err.message) || '发送失败，请稍后重试', icon: 'none' });
			} finally {
				this.sending = false;
			}
		}
	}
};
</script>

<style scoped>
.msg-page {
	min-height: 100vh;
	background: #F8FAFC;
	display: flex;
	flex-direction: column;
}

.status-bar {
	height: var(--status-bar-height, 28px);
	background: #FFFFFF;
}

.nav-bar {
	height: 46px;
	padding: 0 18px;
	background: #FFFFFF;
	display: flex;
	align-items: center;
	justify-content: space-between;
	border-bottom: 1px solid #F1F5F9;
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
	color: #0F172A;
}

.nav-action {
	width: 60px;
	text-align: right;
	font-size: 13px;
	font-weight: 500;
	color: #184A8C;
}

.filter-bar {
	display: flex;
	align-items: center;
	gap: 16rpx;
	padding: 20rpx 28rpx 12rpx;
	background: #F8FAFC;
}

.filter-pill {
	padding: 10rpx 26rpx;
	border-radius: 999rpx;
	background: #FFFFFF;
	border: 1px solid #E2E8F0;
}

.filter-pill.active {
	background: #184A8C;
	border-color: #184A8C;
}

.filter-text {
	font-size: 24rpx;
	font-weight: 500;
	color: #475569;
}

.filter-text-active {
	color: #FFFFFF;
	font-weight: 600;
}

.msg-scroll {
	flex: 1;
	padding: 12rpx 28rpx 0;
	box-sizing: border-box;
}

.empty-box {
	margin-top: 160rpx;
	padding: 0 48rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
}

.empty-title {
	font-size: 32rpx;
	font-weight: 600;
	color: #334155;
}

.empty-desc {
	margin-top: 14rpx;
	font-size: 25rpx;
	line-height: 1.6;
	color: #94A3B8;
}

.msg-list {
	display: flex;
	flex-direction: column;
	gap: 20rpx;
}

.msg-card {
	background: #FFFFFF;
	border-radius: 24rpx;
	padding: 26rpx 28rpx;
	border: 1px solid #EEF2F6;
	box-shadow: 0 4rpx 16rpx rgba(15, 23, 42, 0.03);
}

.card-warn {
	border-left: 6rpx solid #EA580C;
}

.card-in {
	border-left: 6rpx solid #184A8C;
}

.card-out {
	background: #F1F5F9;
	border-color: #E2E8F0;
}

.card-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.badge {
	padding: 4rpx 16rpx;
	border-radius: 999rpx;
}

.badge-in {
	background: rgba(24, 74, 140, 0.09);
}

.badge-warn {
	background: rgba(234, 88, 12, 0.11);
}

.badge-out {
	background: rgba(15, 23, 42, 0.08);
}

.badge-text {
	font-size: 21rpx;
	font-weight: 600;
}

.badge-in .badge-text {
	color: #184A8C;
}

.badge-warn .badge-text {
	color: #C2410C;
}

.badge-out .badge-text {
	color: #334155;
}

.card-time {
	font-size: 21rpx;
	color: #94A3B8;
}

.card-title {
	display: block;
	margin-top: 16rpx;
	font-size: 31rpx;
	font-weight: 700;
	color: #0F172A;
	line-height: 1.38;
}

.reply-ref {
	display: block;
	margin-top: 12rpx;
	font-size: 22rpx;
	color: #64748B;
	padding-left: 14rpx;
	border-left: 4rpx solid #CBD5E1;
}

.card-content {
	display: block;
	margin-top: 14rpx;
	font-size: 27rpx;
	color: #334155;
	line-height: 1.65;
	white-space: pre-wrap;
	word-break: break-word;
}

.card-foot {
	margin-top: 18rpx;
	padding-top: 14rpx;
	border-top: 1px solid #F1F5F9;
	display: flex;
	justify-content: flex-end;
}

.foot-reply-btn {
	font-size: 24rpx;
	font-weight: 600;
	color: #184A8C;
}

.bottom-spacer {
	height: 180rpx;
}

.composer-wrap {
	position: fixed;
	left: 0;
	right: 0;
	bottom: 0;
	background: #FFFFFF;
	border-top: 1px solid #E2E8F0;
	padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
	box-sizing: border-box;
}

.reply-banner {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 10rpx 18rpx;
	margin-bottom: 12rpx;
	border-radius: 12rpx;
	background: #F1F5F9;
}

.reply-banner-text {
	font-size: 22rpx;
	color: #475569;
	flex: 1;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.reply-banner-close {
	font-size: 24rpx;
	color: #94A3B8;
	padding-left: 16rpx;
}

.composer-row {
	display: flex;
	align-items: flex-end;
	gap: 16rpx;
}

.composer-input {
	flex: 1;
	min-height: 68rpx;
	max-height: 180rpx;
	padding: 14rpx 22rpx;
	background: #F8FAFC;
	border: 1px solid #E2E8F0;
	border-radius: 20rpx;
	font-size: 26rpx;
	color: #0F172A;
	line-height: 1.45;
	box-sizing: border-box;
}

.send-btn {
	height: 72rpx;
	padding: 0 30rpx;
	border-radius: 20rpx;
	background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.send-btn.disabled {
	opacity: 0.45;
}

.send-btn-text {
	font-size: 26rpx;
	font-weight: 600;
	color: #FFFFFF;
}
</style>
