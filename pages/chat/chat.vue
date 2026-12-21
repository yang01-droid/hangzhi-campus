<template>
	<view class="chat-page">
		<view class="status-bar"></view>

		<view class="nav-bar">
			<text class="nav-back" @click="goBack">‹ 返回</text>
			<text class="nav-title">校园聊天板</text>
			<text class="nav-action" @click="refreshAll">{{ loading ? '刷新中' : '刷新' }}</text>
		</view>

		<scroll-view
			scroll-y
			class="chat-scroll"
			:scroll-into-view="scrollToId"
			:scroll-with-animation="true"
			@scrolltoupper="loadMore"
		>
			<view class="tip" v-if="loadingMore">
				<text class="tip-text">正在加载更早的消息…</text>
			</view>
			<view class="tip" v-if="noMore && messages.length > 0">
				<text class="tip-text">没有更早的消息了</text>
			</view>

			<view class="empty" v-if="!messages.length && !loading">
				<text class="empty-title">还没有人发言</text>
				<text class="empty-desc">说点什么吧，大家都能看到</text>
			</view>

			<view
				v-for="m in messages"
				:key="m.id"
				:id="'msg-' + m.id"
				class="msg-row"
				:class="{ own: m.isOwn }"
			>
				<view class="msg-body" v-if="!m.revoked">
					<view class="msg-meta" :class="{ own: m.isOwn }">
						<text class="super-admin-badge" v-if="m.senderRole === 'super'">超级管理员</text>
						<text class="admin-badge" v-else-if="m.senderIsAdmin">管理员</text>
						<text class="demo-badge" v-if="m.senderIsDemo">演示</text>
						<text
							class="msg-name"
							:class="{ 'admin-name': m.senderIsAdmin }"
							@longpress.stop="onLongPressName(m)"
						>{{ m.displayName || m.userName || '匿名同学' }}</text>
						<text class="msg-time">{{ shortTime(m.createdAt) }}</text>
					</view>
					<view class="msg-bubble" :class="{ own: m.isOwn }" @longpress="onLongPress(m)">
						<text class="msg-text" :class="{ own: m.isOwn }">{{ m.content }}</text>
					</view>
				</view>
				<view class="revoked-tip" v-else>
					<text class="revoked-text">该消息已被管理员撤回</text>
				</view>
			</view>

			<view class="bottom-space"></view>
		</scroll-view>

		<view class="mute-bar" v-if="muteInfo.muted">
			<text class="mute-text">{{ muteInfo.text }}</text>
		</view>

		<view class="input-bar">
			<textarea
				class="input-box"
				v-model="draft"
				:placeholder="muteInfo.muted ? '禁言期间无法发言' : '说点什么…（300 字以内）'"
				:maxlength="300"
				:auto-height="true"
				:adjust-position="true"
				:disabled="muteInfo.muted"
				confirm-type="send"
			/>
			<view class="send-btn" :class="{ disabled: sending || !draftText || muteInfo.muted }" @click="submit">
				<text class="send-text">{{ sending ? '…' : '发送' }}</text>
			</view>
		</view>
	</view>
</template>

<script>
	import {
		adminAddAdmin,
		adminBanChatUser,
		adminMuteChatUser,
		adminRemoveAdmin,
		adminRevokeChat,
		fetchChatMessages,
		getAdminCredential,
		getCachedUsageStats,
		reportAndFetchUsageStats,
		removeChatMessage,
		sendChatMessage
	} from '@/utils/appMeta.js';

	export default {
		data() {
			return {
				messages: [],
				draft: '',
				loading: false,
				loadingMore: false,
				sending: false,
				noMore: false,
				scrollToId: '',
				newestId: 0,
				oldestId: 0,
				pollTimer: null,
				polling: false,
				muteInfo: { muted: false, text: '' },
				isAdminUser: false,
				isSuperAdmin: false
			};
		},
		computed: {
			draftText() {
				return String(this.draft || '').trim();
			}
		},
		onLoad() {
			try {
				const st = getCachedUsageStats();
				this.isAdminUser = !!(st && st.isAdmin);
				this.isSuperAdmin = String((st && st.adminRole) || '') === 'super';
				// 旧缓存可能没有 adminRole，强制拉一次最新再校正角色
				if (!st || typeof st.adminRole !== 'string') {
					reportAndFetchUsageStats(true).then((fresh) => {
						if (fresh && typeof fresh.adminRole === 'string') {
							this.isAdminUser = !!fresh.isAdmin;
							this.isSuperAdmin = fresh.adminRole === 'super';
						}
					}).catch(() => {});
				}
			} catch (e) {}
			this.refreshAll();
		},
		onShow() {
			// 回到前台先立刻拉一次，别等定时器
			this.pollNew(true);
			this.startPolling();
		},
		onHide() {
			this.stopPolling();
		},
		onUnload() {
			this.stopPolling();
		},
		methods: {
			goBack() {
				uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
			},
			startPolling() {
				this.stopPolling();
				// 5 秒增量轮询。服务端已给聊天板开了独立限速通道（600 次/分钟/IP，是主限速的 5 倍），
				// 12 台设备同校园网出口约 144 次/分钟，不会互相挤掉。
				this.pollTimer = setInterval(() => {
					this.pollNew();
				}, 5000);
			},
			stopPolling() {
				if (this.pollTimer) {
					clearInterval(this.pollTimer);
					this.pollTimer = null;
				}
			},
			async refreshAll() {
				if (this.loading) return;
				this.loading = true;
				try {
					const data = await fetchChatMessages({ limit: 30 });
					const list = (data.messages || []).slice().reverse();
					this.messages = list;
					this.noMore = list.length < 30;
					this.syncBounds();
					this.applyMute(data);
					this.$nextTick(() => this.scrollToBottom());
				} catch (e) {
					uni.showToast({ title: e.message || '加载失败', icon: 'none' });
				} finally {
					this.loading = false;
				}
			},
			async loadMore() {
				if (this.loadingMore || this.noMore || !this.oldestId) return;
				this.loadingMore = true;
				try {
					const data = await fetchChatMessages({ before: this.oldestId, limit: 30 });
					const older = (data.messages || []).slice().reverse();
					if (!older.length) {
						this.noMore = true;
					} else {
						this.messages = older.concat(this.messages);
						this.oldestId = older[0].id;
						if (older.length < 30) this.noMore = true;
					}
				} catch (e) {
					uni.showToast({ title: e.message || '加载更多失败', icon: 'none' });
				} finally {
					this.loadingMore = false;
				}
			},
			async pollNew(force) {
				if (this.loading || this.polling) return;
				// 发完消息后要立刻回显，此时 sending 仍为 true，必须允许跳过这个拦截
				if (this.sending && !force) return;
				if (!this.newestId) {
					// 列表还是空的，没有 since 基准，直接整页刷新
					if (force) await this.refreshAll();
					return;
				}
				this.polling = true;
				try {
					const data = await fetchChatMessages({ since: this.newestId, limit: 50 });
					this.applyMute(data);
					const fresh = (data.messages || []).slice().reverse();
					if (!fresh.length) return;
					this.messages = this.messages.concat(fresh.filter((m) => !this.messages.some((x) => x.id === m.id)));
					this.newestId = this.messages[this.messages.length - 1].id;
					if (!this.oldestId) this.oldestId = this.messages[0].id;
					this.$nextTick(() => this.scrollToBottom());
				} catch (e) {
					/* 轮询失败静默，不打扰用户 */
				} finally {
					this.polling = false;
				}
			},
			// 本地立即上屏，不等下一次轮询
			appendLocal(msg) {
				if (this.messages.some((m) => m.id === msg.id)) return;
				this.messages.push(msg);
				if (!this.oldestId) this.oldestId = msg.id;
				this.newestId = Math.max(this.newestId, msg.id);
				this.$nextTick(() => this.scrollToBottom());
			},
			syncBounds() {
				if (this.messages.length) {
					this.oldestId = this.messages[0].id;
					this.newestId = this.messages[this.messages.length - 1].id;
				} else {
					this.oldestId = 0;
					this.newestId = 0;
				}
			},
			applyMute(data) {
				const muted = !!(data && data.muted);
				let text = '';
				if (muted) {
					const remain = Number(data.muteRemainSec) || 0;
					const reason = data.muteReason ? '（' + data.muteReason + '）' : '';
					if (remain > 0) {
						const h = Math.max(1, Math.ceil(remain / 3600));
						text = '你已被禁言，约 ' + h + ' 小时后恢复' + reason;
					} else {
						text = '你已被永久禁言' + reason;
					}
				}
				this.muteInfo = { muted, text };
			},
			scrollToBottom() {
				if (!this.messages.length) return;
				this.scrollToId = 'msg-' + this.messages[this.messages.length - 1].id;
			},
			async submit() {
				if (this.sending) return;
				if (this.muteInfo.muted) {
					uni.showToast({ title: this.muteInfo.text, icon: 'none', duration: 2200 });
					return;
				}
				const text = this.draftText;
				if (!text) return;
				this.sending = true;
				try {
					const r = await sendChatMessage(text);
					this.draft = '';
					// 服务端已入库，本地先插一条让用户立刻看到，再异步校准
					this.appendLocal({
						id: Number((r && r.id) || 0),
						stuId: '',
						userName: '',
						classShort: (r && r.classShort) || '',
						displayName: (r && r.displayName) || '',
						content: text,
						createdAt: (r && r.createdAt) || '',
						isOwn: true,
						revoked: false
					});
					this.pollNew(true);
				} catch (e) {
					// 可能刚被禁言，刷新一次状态让输入框置灰
					this.refreshAll();
					uni.showToast({ title: e.message || '发送失败', icon: 'none', duration: 2200 });
				} finally {
					this.sending = false;
				}
			},
			/** 长按别人的名字：管理员可撤回 / 禁言 / 封禁 */
			/** 长按别人的名字：管理员可撤回 / 禁言 / 封禁 / 任命或撤销管理员 */
			/** 长按别人的名字：管理员可撤回/禁言/封禁；超级管理员额外可任命/撤销管理员 */
			onLongPressName(m) {
				if (!this.isAdminUser) return;
				if (m.isOwn || m.revoked) return;
				if (!m.stuId) {
					uni.showToast({ title: '该消息没有学号信息，无法定位用户', icon: 'none' });
					return;
				}
				const isTargetAdmin = !!m.senderIsAdmin;
				const items = ['撤回这条消息', '禁言该用户', '封禁该用户'];
				// 只有超级管理员能任命/撤销管理员
				if (this.isSuperAdmin) {
					items.push(isTargetAdmin ? '撤销该用户管理员' : '任命为管理员');
				}
				uni.showActionSheet({
					itemList: items,
					success: (res) => {
						if (res.tapIndex === 0) this.doAdminRevoke(m);
						else if (res.tapIndex === 1) this.doAdminMute(m);
						else if (res.tapIndex === 2) this.doAdminBan(m);
						else if (res.tapIndex === 3 && this.isSuperAdmin) this.toggleAdminRole(m);
					}
				});
			},

			/** 任命 / 撤销管理员（需要管理员凭据） */
			toggleAdminRole(m) {
				const credential = getAdminCredential();
				if (!credential) {
					uni.showToast({ title: '需要管理员登录凭据', icon: 'none' });
					return;
				}
				const isTargetAdmin = !!m.senderIsAdmin;
				const title = isTargetAdmin ? '撤销管理员' : '任命管理员';
				const who = m.displayName || m.userName || m.stuId;
				uni.showModal({
					title: title,
					content: `确认${title}：${who}（${m.stuId}）`,
					confirmText: isTargetAdmin ? '撤销' : '任命',
					confirmColor: isTargetAdmin ? '#DC2626' : '#184A8C',
					success: (res) => {
						if (!res.confirm) return;
						const task = isTargetAdmin
							? adminRemoveAdmin(m.stuId, credential)
							: adminAddAdmin(m.stuId, '聊天板任命', credential);
						task.then(() => {
							m.senderIsAdmin = !isTargetAdmin;
							uni.showToast({ title: isTargetAdmin ? '已撤销管理员' : '已任命为管理员', icon: 'success' });
							this.pollNew(true);
							}).catch((e) => {
							uni.showToast({ title: (e && e.message) || '操作失败', icon: 'none', duration: 2400 });
							});
					}
				});
			},
			doAdminRevoke(m) {
				uni.showModal({
					title: '撤回消息',
					content: '撤回后所有人会看到「该消息已被管理员撤回」占位，原文不再展示。',
					confirmText: '撤回',
					confirmColor: '#DC2626',
					success: (res) => {
						if (!res.confirm) return;
						adminRevokeChat(m.id)
							.then(() => {
								m.revoked = true;
								m.content = '该消息已被管理员撤回';
								m.displayName = '系统';
								uni.showToast({ title: '已撤回', icon: 'success' });
							})
							.catch((e) => uni.showToast({ title: e.message || '撤回失败', icon: 'none', duration: 2400 }));
					}
				});
			},
			doAdminMute(m) {
				uni.showModal({
					title: '禁言',
					content: '对 ' + (m.displayName || m.stuId) + ' 禁言 24 小时。只限制聊天板发言，不影响其它功能。',
					confirmText: '禁言',
					success: (res) => {
						if (!res.confirm) return;
						adminMuteChatUser({ stuId: m.stuId, hours: 24, reason: '违反聊天板规则' })
							.then(() => uni.showToast({ title: '已禁言 24 小时', icon: 'success' }))
							.catch((e) => uni.showToast({ title: e.message || '禁言失败', icon: 'none', duration: 2400 }));
					}
				});
			},
			doAdminBan(m) {
				uni.showModal({
					title: '封禁',
					content: '对 ' + (m.displayName || m.stuId) + ' 全站封禁 24 小时。该用户将被拦截无法使用 App。',
					confirmText: '封禁',
					confirmColor: '#DC2626',
					success: (res) => {
						if (!res.confirm) return;
						adminBanChatUser({ stuId: m.stuId, hours: 24, reason: '违反聊天板规则' })
							.then(() => uni.showToast({ title: '已封禁 24 小时', icon: 'success' }))
							.catch((e) => uni.showToast({ title: e.message || '封禁失败', icon: 'none', duration: 2400 }));
					}
				});
			},
			/**
			 * 长按消息气泡：
			 *  - 自己的消息：删除
			 *  - 别人的消息：撤回 / 禁言 / 封禁（超级管理员额外可任命或撤销管理员）
			 * 与长按名字（onLongPressName）保持完全一致的菜单
			 */
			onLongPress(m) {
				if (m.revoked) return;
				// 管理员通道
				if (this.isAdminUser) {
					if (m.isOwn) {
						uni.showActionSheet({
							itemList: ['删除这条消息'],
							success: (res) => {
								if (res.tapIndex === 0) this.doRemove(m);
							}
						});
					} else {
						const isTargetAdmin = !!m.senderIsAdmin;
						const items = ['撤回这条消息', '禁言该用户', '封禁该用户'];
						// 与长按名字一致：只有超级管理员能任命/撤销管理员
						if (this.isSuperAdmin) {
							items.push(isTargetAdmin ? '撤销该用户管理员' : '任命为管理员');
						}
						uni.showActionSheet({
							itemList: items,
							success: (res) => {
								if (res.tapIndex === 0) this.doAdminRevoke(m);
								else if (res.tapIndex === 1) this.doAdminMute(m);
								else if (res.tapIndex === 2) this.doAdminBan(m);
								else if (res.tapIndex === 3 && this.isSuperAdmin) this.toggleAdminRole(m);
							}
						});
					}
					return;
				}
				// 普通用户：只能删除自己的消息
				if (!m.isOwn) return;
				uni.showActionSheet({
					itemList: ['删除这条消息'],
					success: (res) => {
						if (res.tapIndex === 0) this.doRemove(m);
					}
				});
			},
			async doRemove(m) {
				try {
					await removeChatMessage(m.id);
					this.messages = this.messages.filter((x) => x.id !== m.id);
					this.syncBounds();
					uni.showToast({ title: '已删除', icon: 'success' });
				} catch (e) {
					uni.showToast({ title: e.message || '删除失败', icon: 'none' });
				}
			},
			shortTime(s) {
				const t = String(s || '');
				// "2026-11-28 11:40:00" -> "11:40"
				const m = t.match(/\s(\d{2}):(\d{2})/);
				return m ? m[1] + ':' + m[2] : t;
			}
		}
	};
</script>

<style scoped>
	.chat-page {
		min-height: 100vh;
		background-color: #F7F8FA;
		display: flex;
		flex-direction: column;
	}

	.status-bar { height: var(--status-bar-height, 28px); background-color: #FFFFFF; }

	.nav-bar {
		height: 46px;
		padding: 0 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		background-color: #FFFFFF;
		border-bottom: 1px solid #F2F3F5;
	}

	.nav-back, .nav-action { font-size: 14px; font-weight: 500; width: 60px; color: #475569; }
	.nav-back { color: #1A1A1A; }
	.nav-action { text-align: right; }
	.nav-title { font-size: 16px; font-weight: 700; color: #1A1A1A; }

	.chat-scroll {
		flex: 1;
		padding: 0 14px;
		box-sizing: border-box;
	}

	.tip { padding: 12px 0; text-align: center; }
	.tip-text { font-size: 11px; color: #94A3B8; }

	.empty {
		padding: 70px 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}

	.empty-title { font-size: 14px; font-weight: 600; color: #64748B; }
	.empty-desc { font-size: 12px; color: #94A3B8; }

	.msg-row {
		display: flex;
		justify-content: flex-start;
		margin-top: 14px;
		padding: 0 6px;
	}

	.msg-row.own {
		justify-content: flex-end;
	}

	/* 双保险：即使父级 justify-content 被覆盖，margin-left:auto 也会把自己的消息推到右边 */
	.msg-row.own .msg-body {
		margin-left: auto;
		align-items: flex-end;
	}

	.msg-body {
		max-width: 78%;
		display: flex;
		flex-direction: column;
		align-items: flex-start;   /* 关键：不 stretch，气泡宽度只跟内容走，修「别人的气泡被拉长」 */
	}

	.msg-meta {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 4px;
	}

	.msg-name { font-size: 11px; color: #64748B; font-weight: 500; }
	.msg-name.admin-name { color: #B45309; font-weight: 600; }
	.msg-time { font-size: 10px; color: #B0B7C3; }

	/* 管理员徽章：与首页品牌标签同款胶囊 */
	/* 普通管理员：黄底棕字（保持原样） */
	.admin-badge {
		font-size: 9px;
		font-weight: 700;
		color: #B45309;
		background-color: #FEF3C7;
		border-radius: 999px;
		padding: 1px 6px;
		line-height: 1.4;
	}

	/* 超级管理员：金红渐变，比管理员更醒目 */
	.super-admin-badge {
		font-size: 9px;
		font-weight: 700;
		color: #FFFFFF;
		background: linear-gradient(135deg, #F59E0B 0%, #DC2626 100%);
		border-radius: 999px;
		padding: 1px 7px;
		line-height: 1.4;
		box-shadow: 0 1px 3px rgba(220, 38, 38, 0.28);
	}

	/* 演示账号徽章：中性灰，表示不是真实用户数据 */
	.demo-badge {
		font-size: 9px;
		font-weight: 700;
		color: #6B7280;
		background-color: #F3F4F6;
		border-radius: 999px;
		padding: 1px 6px;
		line-height: 1.4;
	}

	.msg-bubble {
		background-color: #FFFFFF;
		border-radius: 4px 14px 14px 14px;
		padding: 9px 13px;
		max-width: 100%;
	}

	.msg-bubble.own {
		background-color: #184A8C;
		border-radius: 14px 4px 14px 14px;
	}

	.msg-text { font-size: 14px; line-height: 1.5; color: #1A1A1A; word-break: break-all; }
	.msg-text.own { color: #FFFFFF; }

	.revoked-tip {
		flex: 1;
		display: flex;
		justify-content: center;
		padding: 6px 0;
	}

	.revoked-text {
		font-size: 11.5px;
		color: #94A3B8;
		background-color: #EFF1F4;
		border-radius: 999px;
		padding: 4px 12px;
	}

	.mute-bar {
		background-color: #FEF2F2;
		padding: 8px 14px;
	}

	.mute-text { font-size: 12px; color: #DC2626; }

	.bottom-space { height: 14px; }

	.input-bar {
		display: flex;
		align-items: flex-end;
		gap: 8px;
		padding: 10px 14px;
		background-color: #FFFFFF;
		border-top: 1px solid #F2F3F5;
	}

	.input-box {
		flex: 1;
		min-height: 38px;
		max-height: 96px;
		background-color: #F4F5F7;
		border-radius: 12px;
		padding: 9px 12px;
		font-size: 14px;
		color: #1A1A1A;
		box-sizing: border-box;
	}

	.send-btn {
		height: 38px;
		padding: 0 18px;
		border-radius: 12px;
		background-color: #184A8C;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.send-btn.disabled { opacity: 0.4; }
	.send-text { font-size: 14px; font-weight: 600; color: #FFFFFF; }
</style>
