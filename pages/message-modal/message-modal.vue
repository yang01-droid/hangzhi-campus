<template>
	<view class="modal-mask" :class="{ 'mask-show': visible }" @tap.stop="onMaskTap">
		<view
			class="modal-card"
			:class="[{ 'card-show': visible }, isWarn ? 'is-warn' : 'is-info']"
			@tap.stop
		>
			<!-- 顶部色条 -->
			<view class="card-accent"></view>

			<!-- 头部徽章与时间 -->
			<view class="card-header">
				<view class="badge-row">
					<view class="level-badge" :class="isWarn ? 'badge-warn' : 'badge-info'">
						<view class="badge-dot"></view>
						<text class="badge-text">{{ isCompose ? '私信管理员' : (isWarn ? '重要提醒' : '校园通知') }}</text>
					</view>
					<text v-if="!isCompose && remainCount > 0" class="queue-pill">还有 {{ remainCount }} 条</text>
				</view>
				<text v-if="!isCompose && msg.createdAt" class="time-text">{{ formatTime(msg.createdAt) }}</text>
			</view>

			<!-- 标题（留空时不显示标题行） -->
			<text v-if="isCompose || msg.title" class="card-title">{{ isCompose ? '给管理员留言' : msg.title }}</text>

			<!-- 正文（可滚动，保留换行） -->
			<scroll-view class="card-body-scroll" scroll-y>
				<text class="card-content" selectable>{{ isCompose ? '遇到问题、功能建议或需要协助，可直接在这里留言，管理员收到后会通过消息弹窗回复你。' : (msg.content || '') }}</text>
			</scroll-view>

			<!-- 回复已发送提示 -->
			<view v-if="replied" class="replied-banner">
				<text class="replied-icon">✓</text>
				<text class="replied-text">{{ isCompose ? '留言已送达管理员，请留意后续消息回复' : '回复已送达管理员' }}</text>
			</view>

			<!-- 可折叠回复输入区 -->
			<view v-if="showReply && !replied" class="reply-box">
				<textarea
					v-model="replyText"
					class="reply-input"
					:placeholder="isCompose ? '请输入想对管理员说的话...' : '写下你想回复给管理员的内容...'"
					placeholder-style="color: #94A3B8;"
					:maxlength="500"
					:focus="showReply"
					:cursor-spacing="28"
					auto-height
				/>
				<view class="reply-meta">
					<text class="reply-hint">会附带你的学号与姓名便于管理员联系</text>
					<text class="reply-count">{{ replyText.length }}/500</text>
				</view>
			</view>

			<!-- 底部操作栏 -->
			<view class="card-actions">
				<template v-if="showReply && !replied">
					<view class="btn btn-ghost" @tap="isCompose ? closeModal() : cancelReply()">
						<text class="btn-ghost-text">取消</text>
					</view>
					<view
						class="btn btn-primary"
						:class="[{ 'btn-disabled': sending || !replyText.trim() }, isWarn ? 'btn-warn' : 'btn-info']"
						@tap="submitReply"
					>
						<text class="btn-primary-text">{{ sending ? '发送中...' : (isCompose ? '发送私信' : '发送回复') }}</text>
					</view>
				</template>
				<template v-else>
					<view v-if="!isCompose && !replied && msg.id" class="btn btn-ghost" @tap="openReply">
						<text class="btn-ghost-text">回复管理员</text>
					</view>
					<view
						class="btn btn-primary"
						:class="[isWarn ? 'btn-warn' : 'btn-info', (isCompose || !msg.id || replied) ? 'btn-full' : '']"
						@tap="isCompose ? closeModal() : handleDone()"
					>
						<text class="btn-primary-text">{{ isCompose ? '完成' : (remainCount > 0 ? '下一条' : '我知道了') }}</text>
					</view>
				</template>
			</view>
		</view>
	</view>
</template>

<script>
import * as appMeta from '@/utils/appMeta.js';

export default {
	data() {
		return {
			visible: true,
			isCompose: false,
			msg: {
				id: 0,
				title: '',
				content: '',
				level: 'info',
				createdAt: ''
			},
			remainCount: 0,
			showReply: false,
			replyText: '',
			sending: false,
			replied: false
		};
	},
	computed: {
		isWarn() {
			return !this.isCompose && this.msg && this.msg.level === 'warn';
		}
	},
	onLoad(options) {
		if (options && options.mode === 'compose') {
			this.isCompose = true;
			this.showReply = true;
			this.msg = { id: 0, title: '', content: '', level: 'info', createdAt: '' };
			this.visible = true;
			return;
		}
		this.loadNextMessage(true);
	},
	onBackPress() {
		// 拦截物理返回键，统一走关闭/下一条逻辑，避免锁死 _showingMessage
		this.handleDone();
		return true;
	},
	onUnload() {
		try {
			const app = getApp();
			if (app) app._showingMessage = false;
		} catch (e) {}
	},
	methods: {
		appendHistory(entry) {
			try {
				const raw = uni.getStorageSync('hz_message_history');
				const list = Array.isArray(raw) ? raw : [];
				if (entry.key && list.some((it) => it && it.key === entry.key)) return;
				list.unshift(entry);
				uni.setStorageSync('hz_message_history', list.slice(0, 100));
			} catch (e) {}
		},
		loadNextMessage(isFirst) {
			const next = appMeta.takeNextPendingMessage ? appMeta.takeNextPendingMessage() : null;
			if (!next) {
				this.closeModal();
				return;
			}
			this.msg = {
				id: Number(next.id) || 0,
				title: String(next.title || '').trim(),
				content: String(next.content || ''),
				level: next.level === 'warn' ? 'warn' : 'info',
				createdAt: String(next.createdAt || '')
			};
			if (this.msg.id) {
				this.appendHistory({
					key: `in_${this.msg.id}`,
					dir: 'in',
					msgId: this.msg.id,
					title: this.msg.title,
					content: this.msg.content,
					level: this.msg.level,
					time: this.msg.createdAt || ''
				});
			}
			this.showReply = false;
			this.replyText = '';
			this.sending = false;
			this.replied = false;
			this.refreshRemainCount();

			if (isFirst) {
				setTimeout(() => {
					this.visible = true;
				}, 30);
			}
		},
		refreshRemainCount() {
			try {
				const q = uni.getStorageSync('hz_pending_messages');
				this.remainCount = Array.isArray(q) ? q.length : 0;
			} catch (e) {
				this.remainCount = 0;
			}
		},
		formatTime(str) {
			if (!str) return '';
			// 2026-11-27 06:20:00 -> 11-27 06:20
			const m = String(str).match(/\d{4}-(\d{2}-\d{2}\s+\d{2}:\d{2})/);
			return m ? m[1] : String(str);
		},
		onMaskTap() {
			// 正在输入回复时点遮罩不误关
			if (this.showReply && this.replyText.trim()) return;
			this.handleDone();
		},
		openReply() {
			this.showReply = true;
		},
		cancelReply() {
			this.showReply = false;
			this.replyText = '';
		},
		async submitReply() {
			const content = String(this.replyText || '').trim();
			if (!content || this.sending) return;
			const targetMsgId = this.isCompose ? 0 : (Number(this.msg.id) || 0);
			if (!this.isCompose && !targetMsgId) {
				uni.showToast({ title: '该消息暂不支持回复', icon: 'none' });
				return;
			}
			this.sending = true;
			try {
				if (typeof appMeta.replyAdminMessage === 'function') {
					await appMeta.replyAdminMessage({ msgId: targetMsgId, content });
				} else {
					const base = String((appMeta.APP_META_CONFIG && appMeta.APP_META_CONFIG.apiBaseUrl) || '').replace(/\/+$/, '');
					if (!base) throw new Error('未配置服务器地址');
					const res = await uni.request({
						url: `${base}/api/v1/app/messages/reply`,
						method: 'POST',
						header: { 'Content-Type': 'application/json' },
						data: {
							msgId: targetMsgId,
							deviceId: appMeta.getOrCreateAnonDeviceId(),
							stuId: String(uni.getStorageSync('stuId') || ''),
							userName: String(uni.getStorageSync('userName') || ''),
							content
						},
						timeout: 10000
					});
					const body = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
					if (res.statusCode < 200 || res.statusCode >= 300 || !body || body.ok === false) {
						throw new Error((body && body.message) || `发送失败 (${res.statusCode})`);
					}
				}
				try { uni.hideKeyboard(); } catch (e) {}
				const d = new Date();
				const p = (n) => (n < 10 ? '0' + n : '' + n);
				const nowStr = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
				this.appendHistory({
					key: `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
					dir: 'out',
					msgId: targetMsgId,
					replyRef: this.isCompose ? '' : (this.msg.title || this.msg.content.slice(0, 20)),
					title: '',
					content,
					level: 'info',
					time: nowStr
				});
				this.replied = true;
				this.showReply = false;
				this.replyText = '';
				uni.showToast({ title: '已发送给管理员', icon: 'success' });
			} catch (err) {
				uni.showToast({ title: (err && err.message) || '发送失败，请稍后重试', icon: 'none' });
			} finally {
				this.sending = false;
			}
		},
		handleDone() {
			if (this.isCompose) {
				this.closeModal();
				return;
			}
			this.refreshRemainCount();
			if (this.remainCount > 0) {
				this.loadNextMessage(false);
				return;
			}
			this.closeModal();
		},
		closeModal() {
			try { uni.hideKeyboard(); } catch (e) {}
			try {
				const app = getApp();
				if (app) app._showingMessage = false;
			} catch (e) {}
			uni.navigateBack({ delta: 1, fail: () => {} });
		}
	}
};
</script>

<style>
html, body, page, uni-page-body {
	background: transparent !important;
	background-color: transparent !important;
}
</style>

<style scoped>
.modal-mask {
	position: fixed;
	top: 0;
	right: 0;
	bottom: 0;
	left: 0;
	width: 100%;
	height: 100%;
	background: rgba(15, 23, 42, 0.52);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 48rpx 40rpx;
	box-sizing: border-box;
	opacity: 1;
}

.mask-show {
	opacity: 1;
}

.modal-card {
	width: 100%;
	max-width: 640rpx;
	background: #FFFFFF;
	border-radius: 32rpx;
	overflow: hidden;
	box-shadow: 0 24rpx 64rpx rgba(15, 23, 42, 0.22);
	animation: cardPop 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes cardPop {
	from {
		transform: scale(0.95) translateY(14rpx);
		opacity: 0;
	}
	to {
		transform: scale(1) translateY(0);
		opacity: 1;
	}
}

.card-accent {
	height: 8rpx;
	width: 100%;
}

.is-info .card-accent {
	background: linear-gradient(90deg, #184A8C 0%, #3B82F6 100%);
}

.is-warn .card-accent {
	background: linear-gradient(90deg, #EA580C 0%, #EF4444 100%);
}

.card-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 32rpx 36rpx 0;
}

.badge-row {
	display: flex;
	align-items: center;
	gap: 12rpx;
}

.level-badge {
	display: inline-flex;
	align-items: center;
	gap: 10rpx;
	padding: 8rpx 20rpx;
	border-radius: 999rpx;
}

.badge-info {
	background: rgba(24, 74, 140, 0.09);
}

.badge-warn {
	background: rgba(234, 88, 12, 0.11);
}

.badge-dot {
	width: 12rpx;
	height: 12rpx;
	border-radius: 50%;
}

.badge-info .badge-dot {
	background: #184A8C;
}

.badge-warn .badge-dot {
	background: #EA580C;
}

.badge-text {
	font-size: 23rpx;
	font-weight: 600;
	letter-spacing: 0.5rpx;
}

.badge-info .badge-text {
	color: #184A8C;
}

.badge-warn .badge-text {
	color: #C2410C;
}

.queue-pill {
	font-size: 22rpx;
	color: #64748B;
	background: #F1F5F9;
	padding: 6rpx 16rpx;
	border-radius: 999rpx;
}

.time-text {
	font-size: 22rpx;
	color: #94A3B8;
}

.card-title {
	display: block;
	padding: 24rpx 36rpx 0;
	font-size: 36rpx;
	font-weight: 700;
	color: #0F172A;
	line-height: 1.38;
}

.card-body-scroll {
	max-height: 440rpx;
	padding: 20rpx 36rpx 8rpx;
	box-sizing: border-box;
}

.card-content {
	display: block;
	font-size: 29rpx;
	color: #334155;
	line-height: 1.72;
	white-space: pre-wrap;
	word-break: break-word;
}

.replied-banner {
	margin: 20rpx 36rpx 0;
	padding: 16rpx 22rpx;
	border-radius: 16rpx;
	background: #ECFDF5;
	display: flex;
	align-items: center;
	gap: 12rpx;
}

.replied-icon {
	font-size: 26rpx;
	font-weight: 700;
	color: #059669;
}

.replied-text {
	font-size: 25rpx;
	font-weight: 500;
	color: #047857;
}

.reply-box {
	margin: 22rpx 36rpx 0;
	padding: 20rpx 22rpx 16rpx;
	background: #F8FAFC;
	border: 2rpx solid #E2E8F0;
	border-radius: 20rpx;
}

.reply-input {
	width: 100%;
	min-height: 112rpx;
	max-height: 220rpx;
	font-size: 27rpx;
	color: #0F172A;
	line-height: 1.55;
}

.reply-meta {
	margin-top: 10rpx;
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.reply-hint {
	font-size: 21rpx;
	color: #94A3B8;
}

.reply-count {
	font-size: 21rpx;
	color: #64748B;
}

.card-actions {
	display: flex;
	align-items: center;
	gap: 18rpx;
	padding: 32rpx 36rpx 36rpx;
}

.btn {
	flex: 1;
	height: 84rpx;
	border-radius: 20rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	transition: opacity 0.15s ease, transform 0.12s ease;
}

.btn:active {
	opacity: 0.85;
	transform: scale(0.98);
}

.btn-full {
	flex: 1;
}

.btn-ghost {
	background: #F1F5F9;
}

.btn-ghost-text {
	font-size: 28rpx;
	font-weight: 600;
	color: #334155;
}

.btn-primary.btn-info {
	background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	box-shadow: 0 8rpx 20rpx rgba(24, 74, 140, 0.24);
}

.btn-primary.btn-warn {
	background: linear-gradient(135deg, #EA580C 0%, #DC2626 100%);
	box-shadow: 0 8rpx 20rpx rgba(220, 38, 38, 0.24);
}

.btn-primary-text {
	font-size: 28rpx;
	font-weight: 600;
	color: #FFFFFF;
}

.btn-disabled {
	opacity: 0.45;
}
</style>
