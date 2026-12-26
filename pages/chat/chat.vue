<template>
	<view class="community-page">
		<view class="status-bar"></view>

		<!-- ===================== 全屏私信聊天视图（精致 1v1 视觉 + ADMIN_GUARD 接入与防骗安全守护） ===================== -->
		<view class="dm-room-wrap" v-if="activeDmRoom">
			<view class="dm-nav">
				<view class="dm-back-btn" @click="closeDmRoom">
					<text class="dm-back-txt">‹ 返回</text>
				</view>
				<view class="dm-nav-center">
					<view class="dm-nav-user">
						<view class="avatar-circle xxs" :style="{ background: avatarBg(activeDmRoom.title) }">
							<text class="avatar-txt xxs">{{ avatarChar(activeDmRoom.title) }}</text>
						</view>
						<text class="dm-nav-title">{{ activeDmRoom.title }}</text>
					</view>
				</view>
				<view class="dm-refresh-btn" @click="openDmMoreSheet">
					<text class="dm-refresh-txt">更多</text>
				</view>
			</view>

			<scroll-view
				scroll-y
				class="dm-scroll"
				:scroll-into-view="dmScrollToId"
				:scroll-with-animation="true"
			>
				<!-- 陌生人私信安全提醒 + ADMIN_GUARD 首次接入系统提示（精致轻卡片，随聊天自然上滚） -->
				<view class="dm-safety-card">
					<view class="dm-safety-head">
						<view class="dm-safety-dot"></view>
						<text class="dm-safety-title">校园私信安全提醒</text>
					</view>
					<text class="dm-safety-body">
						请警惕网络诈骗、转账借钱、刷单兼职及站外引流；严禁发送色情低俗、涉政敏感、暴恐或违法违规内容，请文明理性交流。
					</text>
				</view>

				<view class="dm-sys-pill" v-if="selfStuId !== 'ADMIN_GUARD'">
					<text class="dm-sys-pill-txt">安全守护账号 ADMIN_GUARD 已接入本次对话</text>
				</view>

				<view class="empty dm-empty" v-if="!dmMessages.length && !dmLoading">
					<text class="empty-desc">打个招呼开始对话吧</text>
				</view>

				<view
					v-for="m in dmMessages"
					:key="m.id"
					:id="'dm-' + m.id"
					class="chat-item"
					:class="{ own: m.isOwn }"
				>
					<view
						class="avatar-circle"
						v-if="!m.isOwn"
						:style="{ background: avatarBg(m.stuId || m.userName) }"
					>
						<text class="avatar-txt">{{ avatarChar(m.userName || m.displayName) }}</text>
					</view>

					<view class="chat-content-col" :class="{ own: m.isOwn }">
						<view class="msg-meta" :class="{ own: m.isOwn }">
							<text class="sup-tag" v-if="m.isSupervisor">官方守护</text>
							<text class="msg-name" v-if="!m.isOwn">{{ m.userName || m.displayName || '同学' }}</text>
							<text class="msg-time">{{ shortTime(m.createdAt) }}</text>
						</view>
						<view class="msg-img-wrap" v-if="m.imageUrl" @click="previewImages([m.imageUrl], 0)">
							<image class="msg-img" :src="m.imageUrl" mode="widthFix"></image>
						</view>
						<view class="msg-bubble" v-if="m.content" :class="{ own: m.isOwn }">
							<text class="msg-text" :class="{ own: m.isOwn }">{{ m.content }}</text>
						</view>
					</view>

					<view
						class="avatar-circle"
						v-if="m.isOwn"
						:style="{ background: avatarBg(selfStuId || 'me') }"
					>
						<text class="avatar-txt">{{ avatarChar(selfUserName || m.userName || '我') }}</text>
					</view>
				</view>
				<view class="dm-bottom-pad"></view>
			</scroll-view>

			<view class="dm-input-bar">
				<view class="img-pick-btn" :class="{ disabled: dmSending }" @click="pickAndSendDmImage">
					<image class="img-pick-ico" :src="photoBtnSvg" mode="aspectFit"></image>
				</view>
				<textarea
					class="input-box"
					v-model="dmDraft"
					placeholder="发一条私信…"
					:maxlength="500"
					:auto-height="true"
					:adjust-position="true"
					confirm-type="send"
				/>
				<view class="send-btn" :class="{ disabled: dmSending || !dmDraftText }" @click="submitDmMessage">
					<text class="send-text">{{ dmSending ? '…' : '发送' }}</text>
				</view>
			</view>
		</view>

		<!-- ===================== 社区主视图（广场第一位 / 热聊 / 私信） ===================== -->
		<view class="main-shell" v-else>
			<view class="top-header">
				<view class="seg-tabs">
					<view
						class="seg-item"
						:class="{ active: activeSubTab === 'posts' }"
						@click="switchSubTab('posts')"
					>
						<text class="seg-txt">广场</text>
					</view>
					<view
						class="seg-item"
						:class="{ active: activeSubTab === 'chat' }"
						@click="switchSubTab('chat')"
					>
						<text class="seg-txt">热聊</text>
					</view>
					<view
						class="seg-item seg-item-dm"
						:class="{ active: activeSubTab === 'dm' }"
						@click="switchSubTab('dm')"
					>
						<text class="seg-txt">私信</text>
						<view class="seg-badge" v-if="dmTotalUnread > 0">
							<text class="seg-badge-txt">{{ dmTotalUnread > 99 ? '99+' : dmTotalUnread }}</text>
						</view>
					</view>
				</view>

				<view class="header-cta" v-if="activeSubTab === 'posts'" @click="openComposeModal">
					<text class="header-cta-txt">+ 发帖</text>
				</view>
				<view class="header-cta" v-else-if="activeSubTab === 'dm'" @click="openNewDmModal">
					<text class="header-cta-txt">+ 私信</text>
				</view>
				<view class="header-ghost-btn" v-else @click="refreshAll">
					<text class="header-ghost-txt">{{ loading ? '刷新中' : '刷新' }}</text>
				</view>
			</view>

			<!-- ==================== 1. 航职校园热聊厅 ==================== -->
			<view class="sub-body" v-if="activeSubTab === 'chat'">
				<view class="group-strip">
					<view class="group-dot"></view>
					<text class="group-strip-title">航职校园热聊厅</text>
					<text class="group-strip-sub">全校公开交流 · 点头像可私信</text>
				</view>

				<scroll-view
					scroll-y
					class="chat-scroll"
					:scroll-into-view="scrollToId"
					:scroll-with-animation="true"
					@scrolltoupper="loadMore"
				>
					<view class="dm-safety-card">
						<view class="dm-safety-head">
							<view class="dm-safety-dot"></view>
							<text class="dm-safety-title">校园热聊安全提醒</text>
						</view>
						<text class="dm-safety-body">
							全校公开交流，请警惕网络诈骗、转账借钱、刷单兼职；严禁发布色情低俗、涉政敏感、暴恐及违法违规内容，管理员实时巡查维护。
						</text>
					</view>

					<view class="tip" v-if="loadingMore">
						<text class="tip-text">正在加载更早的消息…</text>
					</view>
					<view class="tip" v-if="noMore && messages.length > 0">
						<text class="tip-text">以上是全部热聊消息</text>
					</view>

					<view class="empty" v-if="!messages.length && !loading">
						<text class="empty-title">热聊厅里很安静</text>
						<text class="empty-desc">发第一条消息和全校同学打个招呼吧</text>
					</view>

					<view
						v-for="m in messages"
						:key="m.id"
						:id="'msg-' + m.id"
						class="chat-item"
						:class="{ own: m.isOwn, revoked: m.revoked }"
					>
						<view class="revoked-tip" v-if="m.revoked">
							<text class="revoked-text">该消息已被管理员撤回</text>
						</view>

						<block v-else>
							<view
								class="avatar-circle"
								v-if="!m.isOwn"
								:style="{ background: avatarBg(m.stuId || m.displayName) }"
								@click.stop="onTapChatUser(m)"
								@longpress.stop="onLongPressName(m)"
							>
								<text class="avatar-txt">{{ avatarChar(m.userName || m.displayName) }}</text>
							</view>

							<view class="chat-content-col" :class="{ own: m.isOwn }">
								<view class="msg-meta" :class="{ own: m.isOwn }">
									<text class="super-admin-badge" v-if="m.senderRole === 'super'">超管</text>
									<text class="admin-badge" v-else-if="m.senderIsAdmin">管理员</text>
									<text class="demo-badge" v-if="m.senderIsDemo">演示</text>
									<text
										class="msg-name"
										:class="{ 'admin-name': m.senderIsAdmin }"
										@click.stop="onTapChatUser(m)"
										@longpress.stop="onLongPressName(m)"
									>{{ m.displayName || m.userName || '匿名同学' }}</text>
									<text class="msg-time">{{ shortTime(m.createdAt) }}</text>
								</view>
								<view
									class="msg-img-wrap"
									v-if="m.imageUrl"
									@click="previewImages([m.imageUrl], 0)"
									@longpress="onLongPress(m)"
								>
									<image class="msg-img" :src="m.imageUrl" mode="widthFix"></image>
								</view>
								<view class="msg-bubble" v-if="m.content" :class="{ own: m.isOwn }" @longpress="onLongPress(m)">
									<text class="msg-text" :class="{ own: m.isOwn }">{{ m.content }}</text>
								</view>
							</view>

							<view
								class="avatar-circle"
								v-if="m.isOwn"
								:style="{ background: avatarBg(selfStuId || 'me') }"
							>
								<text class="avatar-txt">{{ avatarChar(selfUserName || m.userName || '我') }}</text>
							</view>
						</block>
					</view>
					<view class="chat-bottom-space"></view>
				</scroll-view>

				<view class="mute-bar" v-if="muteInfo.muted">
					<text class="mute-text">{{ muteInfo.text }}</text>
				</view>

				<view class="chat-input-dock" :class="{ 'is-kb': isChatInputFocused }">
					<view class="img-pick-btn" :class="{ disabled: sending || muteInfo.muted }" @click="pickAndSendChatImage">
						<image class="img-pick-ico" :src="photoBtnSvg" mode="aspectFit"></image>
					</view>
					<textarea
						class="input-box"
						v-model="draft"
						:placeholder="muteInfo.muted ? '禁言期间无法发言' : '在热聊厅里说点什么…'"
						:maxlength="300"
						:auto-height="true"
						:adjust-position="true"
						:disabled="muteInfo.muted"
						confirm-type="send"
						@focus="isChatInputFocused = true"
						@blur="isChatInputFocused = false"
					/>
					<view class="send-btn" :class="{ disabled: sending || !draftText || muteInfo.muted }" @click="submit">
						<text class="send-text">{{ sending ? '…' : '发送' }}</text>
					</view>
				</view>
			</view>

			<!-- ==================== 2. 校园发帖广场 ==================== -->
			<view class="sub-body" v-else-if="activeSubTab === 'posts'">
				<scroll-view scroll-x class="tag-filter-scroll" :show-scrollbar="false">
					<view class="tag-filter-row">
						<view
							v-for="tag in postFilterTags"
							:key="tag"
							class="tag-chip"
							:class="{ active: selectedPostTag === tag }"
							@click="selectPostTag(tag)"
						>
							<text class="tag-chip-txt">{{ tag }}</text>
						</view>
					</view>
				</scroll-view>

				<scroll-view scroll-y class="feed-scroll" @scrolltolower="loadMorePosts">
					<view class="empty" v-if="!posts.length && !postsLoading">
						<text class="empty-title">广场还没有帖子</text>
						<text class="empty-desc">点右上角「+ 发帖」分享图文日常、求助或失物招领</text>
					</view>

					<view class="post-card" v-for="p in posts" :key="p.id" @click="openPostDetail(p)">
						<view class="post-head">
							<view class="post-author-wrap">
								<view
									class="avatar-circle sm"
									:style="{ background: avatarBg(p.stuId || p.displayName) }"
									@click.stop="onTapPostAuthor(p)"
								>
									<text class="avatar-txt sm">{{ avatarChar(p.userName || p.displayName) }}</text>
								</view>
								<view class="post-author-meta">
									<view class="post-author-row">
										<text class="post-author">{{ p.displayName || '匿名同学' }}</text>
										<text class="super-admin-badge" v-if="p.senderRole === 'super'">超管</text>
										<text class="admin-badge" v-else-if="p.senderIsAdmin">管理员</text>
									</view>
									<text class="post-time">{{ shortDateTime(p.createdAt) }}</text>
								</view>
							</view>
							<text class="post-tag-pill">{{ p.tag }}</text>
						</view>

						<text class="post-title" v-if="p.title">{{ p.title }}</text>
						<text class="post-content" v-if="p.content">{{ p.content }}</text>

						<!-- 帖子配图网格（1 图大图，2~4 图整齐宫格，点击全屏预览） -->
						<view
							class="post-img-grid"
							v-if="p.images && p.images.length"
							:class="'grid-' + Math.min(4, p.images.length)"
							@click.stop
						>
							<image
								v-for="(imgUrl, iIdx) in p.images"
								:key="iIdx"
								class="post-img-item"
								:class="{ single: p.images.length === 1 }"
								:src="imgUrl"
								mode="aspectFill"
								@click="previewImages(p.images, iIdx)"
							></image>
						</view>

						<view class="post-foot" @click.stop>
							<view class="post-act" :class="{ liked: p.liked }" @click="handleLikePost(p)">
								<text class="post-act-txt">{{ p.liked ? '♥' : '♡' }} {{ p.likeCount || '赞' }}</text>
							</view>
							<view class="post-act" @click="openPostDetail(p)">
								<text class="post-act-txt">评论{{ p.commentCount ? ' ' + p.commentCount : '' }}</text>
							</view>
							<view
								class="post-act"
								v-if="!p.isOwn && p.stuId && p.stuId !== selfStuId"
								@click="startDmWithUser(p.stuId, p.userName || p.displayName)"
							>
								<text class="post-act-txt post-act-dm">私信</text>
							</view>
							<view
								class="post-act"
								v-if="!p.isOwn"
								@click="openReportSheet({ targetType: 'post', targetId: p.id, targetStuId: p.stuId, targetPreview: p.title || p.content || '[图文帖子]', targetLabel: p.displayName || '该帖子' })"
							>
								<text class="post-act-txt post-act-report">举报</text>
							</view>
							<view class="post-act post-act-del" v-if="p.isOwn || isAdminUser" @click="confirmRemovePost(p)">
								<text class="post-act-del-txt">删除</text>
							</view>
						</view>
					</view>

					<view class="tip" v-if="postsLoading">
						<text class="tip-text">加载中…</text>
					</view>
					<view class="tip" v-else-if="postsNoMore && posts.length > 0">
						<text class="tip-text">已经到底了</text>
					</view>
					<view class="dock-spacer"></view>
				</scroll-view>
			</view>

			<!-- ==================== 3. 私信列表（极简清爽 1v1 视觉） ==================== -->
			<view class="sub-body" v-else>
				<scroll-view scroll-y class="feed-scroll">
					<view class="block-manage-bar" v-if="blockedList.length" @click="showBlockListModal = true">
						<text class="block-manage-txt">已屏蔽 {{ blockedList.length }} 位用户 · 管理屏蔽名单 ›</text>
					</view>

					<view class="empty" v-if="!selfStuId">
						<text class="empty-title">请先登录校园账号</text>
						<text class="empty-desc">登录后即可向同学发起私信</text>
					</view>

					<view class="empty" v-else-if="!dmRooms.length && !dmRoomsLoading">
						<text class="empty-title">还没有私信对话</text>
						<text class="empty-desc">点右上角「+ 私信」找同学，或在广场/热聊点对方头像发起</text>
					</view>

					<view
						class="dm-room-card"
						v-for="room in dmRooms"
						:key="room.id"
						@click="enterDmRoom(room)"
					>
						<view class="dm-avatar-wrap">
							<view class="dm-avatar" :style="{ background: avatarBg(room.title || String(room.id)) }">
								<text class="dm-avatar-txt">{{ avatarChar(room.title) }}</text>
							</view>
							<view class="dm-unread-dot" v-if="room.unreadCount > 0">
								<text class="dm-unread-txt">{{ room.unreadCount > 99 ? '99+' : room.unreadCount }}</text>
							</view>
						</view>
						<view class="dm-room-info">
							<view class="dm-room-top">
								<text class="dm-room-name">{{ room.title }}</text>
								<text class="dm-room-time">{{ shortDateTime(room.lastMsgAt) }}</text>
							</view>
							<text class="dm-room-last" :class="{ unread: room.unreadCount > 0 }">
								{{ room.lastMsg || '点击开始对话' }}
							</text>
						</view>
					</view>

					<view class="dock-spacer"></view>
				</scroll-view>
			</view>
		</view>

		<!-- ===================== 发帖弹窗（支持最多 4 张配图） ===================== -->
		<view class="modal-mask" v-if="showComposeModal" @click="showComposeModal = false">
			<view class="modal-sheet compose-sheet" @click.stop>
				<view class="sheet-head">
					<text class="sheet-title">发布校园帖子</text>
					<text class="sheet-close" @click="showComposeModal = false">关闭</text>
				</view>

				<view class="compose-tags">
					<view
						v-for="tag in postCreateTags"
						:key="tag"
						class="tag-chip"
						:class="{ active: composeForm.tag === tag }"
						@click="composeForm.tag = tag"
					>
						<text class="tag-chip-txt">{{ tag }}</text>
					</view>
				</view>

				<input
					class="compose-title-input"
					v-model="composeForm.title"
					placeholder="标题（选填）"
					:maxlength="60"
				/>
				<textarea
					class="compose-content-input"
					v-model="composeForm.content"
					placeholder="分享校园日常、提问求助、失物招领或闲置好物…"
					:maxlength="1000"
				/>

				<!-- 图片选择预览区 -->
				<view class="compose-img-row">
					<view class="compose-img-box" v-for="(img, idx) in composeImages" :key="img._uid">
						<image class="compose-img-thumb" :src="img.localPath" mode="aspectFill" @click="previewLocalImages(idx)"></image>
						<view class="compose-img-loading" v-if="img.uploading">
							<text class="compose-img-loading-txt">上传中</text>
						</view>
						<view class="compose-img-del" @click.stop="removeComposeImage(idx)">
							<text class="compose-img-del-txt">×</text>
						</view>
					</view>
					<view class="compose-img-add" v-if="composeImages.length < 4" @click="choosePostImages">
						<text class="compose-img-plus">+</text>
						<text class="compose-img-tip">图片 {{ composeImages.length }}/4</text>
					</view>
				</view>

				<view class="compose-foot">
					<text class="compose-count">{{ composeForm.content.length }}/1000</text>
					<view
						class="compose-submit"
						:class="{ disabled: composeSubmitting || isAnyImageUploading || (!composeForm.content.trim() && !composeImages.length) }"
						@click="submitPost"
					>
						<text class="compose-submit-txt">{{ composeSubmitting ? '发布中…' : '立即发布' }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ===================== 帖子详情与可回复评论抽屉 ===================== -->
		<view class="modal-mask" v-if="detailPost" @click="closePostDetail">
			<view class="modal-sheet detail-sheet" @click.stop>
				<view class="sheet-head">
					<text class="sheet-title">帖子详情</text>
					<text class="sheet-close" @click="closePostDetail">关闭</text>
				</view>

				<scroll-view scroll-y class="detail-scroll">
					<view class="detail-post-box">
						<view class="post-head">
							<view class="post-author-wrap">
								<view class="avatar-circle sm" :style="{ background: avatarBg(detailPost.stuId || detailPost.displayName) }">
									<text class="avatar-txt sm">{{ avatarChar(detailPost.userName || detailPost.displayName) }}</text>
								</view>
								<view class="post-author-meta">
									<view class="post-author-row">
										<text class="post-author">{{ detailPost.displayName || '匿名同学' }}</text>
										<text class="super-admin-badge" v-if="detailPost.senderRole === 'super'">超管</text>
										<text class="admin-badge" v-else-if="detailPost.senderIsAdmin">管理员</text>
									</view>
									<text class="post-time">{{ shortDateTime(detailPost.createdAt) }}</text>
								</view>
							</view>
							<text class="post-tag-pill">{{ detailPost.tag }}</text>
						</view>

						<text class="post-title" v-if="detailPost.title">{{ detailPost.title }}</text>
						<text class="post-content detail-content" v-if="detailPost.content">{{ detailPost.content }}</text>

						<view
							class="post-img-grid"
							v-if="detailPost.images && detailPost.images.length"
							:class="'grid-' + Math.min(4, detailPost.images.length)"
						>
							<image
								v-for="(imgUrl, iIdx) in detailPost.images"
								:key="iIdx"
								class="post-img-item"
								:class="{ single: detailPost.images.length === 1 }"
								:src="imgUrl"
								mode="aspectFill"
								@click="previewImages(detailPost.images, iIdx)"
							></image>
						</view>

						<view class="post-foot">
							<view class="post-act" :class="{ liked: detailPost.liked }" @click="handleLikePost(detailPost)">
								<text class="post-act-txt">{{ detailPost.liked ? '♥' : '♡' }} {{ detailPost.likeCount || '赞' }}</text>
							</view>
							<view
								class="post-act"
								v-if="!detailPost.isOwn && detailPost.stuId && detailPost.stuId !== selfStuId"
								@click="startDmWithUser(detailPost.stuId, detailPost.userName || detailPost.displayName)"
							>
								<text class="post-act-txt post-act-dm">私信作者</text>
							</view>
							<view
								class="post-act"
								v-if="!detailPost.isOwn"
								@click="openReportSheet({ targetType: 'post', targetId: detailPost.id, targetStuId: detailPost.stuId, targetPreview: detailPost.title || detailPost.content || '[图文帖子]', targetLabel: detailPost.displayName || '该帖子' })"
							>
								<text class="post-act-txt post-act-report">举报</text>
							</view>
							<view class="post-act post-act-del" v-if="detailPost.isOwn || isAdminUser" @click="confirmRemovePost(detailPost)">
								<text class="post-act-del-txt">删除帖子</text>
							</view>
						</view>
					</view>

					<view class="comments-head">
						<text class="comments-title">全部评论（{{ postComments.length }}）</text>
						<text class="comments-tip">点击评论可回复</text>
					</view>

					<view class="empty-sm" v-if="!postComments.length && !commentsLoading">
						<text class="empty-desc">暂无评论，来抢个沙发吧</text>
					</view>

					<view
						class="comment-item"
						v-for="c in postComments"
						:key="c.id"
						@click="setReplyTarget(c)"
					>
						<view
							class="avatar-circle xs"
							:style="{ background: avatarBg(c.stuId || c.displayName) }"
							@click.stop="onTapCommentAuthor(c)"
						>
							<text class="avatar-txt xs">{{ avatarChar(c.userName || c.displayName) }}</text>
						</view>
						<view class="comment-body">
							<view class="comment-top">
								<view class="post-author-row">
									<text class="comment-author">{{ c.displayName || '匿名同学' }}</text>
									<text class="super-admin-badge" v-if="c.senderRole === 'super'">超管</text>
									<text class="admin-badge" v-else-if="c.senderIsAdmin">管理员</text>
									<text class="post-time">{{ shortDateTime(c.createdAt) }}</text>
								</view>
								<view class="comment-ops" @click.stop>
									<text class="comment-reply-btn" @click="setReplyTarget(c)">回复</text>
									<text class="comment-del" v-if="c.isOwn || isAdminUser" @click="confirmRemoveComment(c)">删除</text>
								</view>
							</view>
							<view class="comment-text-line">
								<text class="reply-tag" v-if="c.replyToName">回复 {{ c.replyToName }}：</text>
								<text class="comment-text">{{ c.content }}</text>
							</view>
						</view>
					</view>
				</scroll-view>

				<!-- 正在回复提示条 -->
				<view class="replying-bar" v-if="replyTarget">
					<text class="replying-txt">正在回复 {{ replyTarget.name }}</text>
					<text class="replying-cancel" @click="replyTarget = null">取消</text>
				</view>

				<view class="comment-input-bar">
					<input
						class="comment-input"
						v-model="commentDraft"
						:placeholder="replyTarget ? ('回复 ' + replyTarget.name + '…') : '写一条友善的评论…'"
						:maxlength="300"
						confirm-type="send"
						@confirm="submitComment"
					/>
					<view
						class="send-btn"
						:class="{ disabled: commentSending || !commentDraft.trim() }"
						@click="submitComment"
					>
						<text class="send-text">{{ commentSending ? '…' : (replyTarget ? '回复' : '评论') }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ===================== 发起新私信弹窗 ===================== -->
		<view class="modal-mask" v-if="showNewDmModal" @click="showNewDmModal = false">
			<view class="modal-sheet new-dm-sheet" @click.stop>
				<view class="sheet-head">
					<text class="sheet-title">发起私信</text>
					<text class="sheet-close" @click="showNewDmModal = false">关闭</text>
				</view>

				<view class="dm-search-row">
					<input
						class="dm-search-input"
						v-model="dmUserQuery"
						placeholder="搜索同学姓名或学号"
						confirm-type="search"
						@input="onDmSearchInput"
						@confirm="loadDmUsers"
					/>
					<view class="dm-search-btn" @click="loadDmUsers">
						<text class="dm-search-btn-txt">搜索</text>
					</view>
				</view>

				<view
					class="dm-direct-btn"
					v-if="dmUserQuery.trim() && /^[0-9A-Za-z]{4,20}$/.test(dmUserQuery.trim()) && dmUserQuery.trim() !== selfStuId"
					@click="startDmWithUser(dmUserQuery.trim(), '')"
				>
					<text class="dm-direct-txt">直接给学号 {{ dmUserQuery.trim() }} 发私信 →</text>
				</view>

				<scroll-view scroll-y class="dm-user-list">
					<view class="empty-sm" v-if="!dmCandidates.length && !dmUsersLoading">
						<text class="empty-desc">暂无匹配同学，可直接输入对方学号发起私信</text>
					</view>
					<view
						class="dm-user-row"
						v-for="u in dmCandidates"
						:key="u.stuId"
						@click="startDmWithUser(u.stuId, u.userName)"
					>
						<view class="avatar-circle sm" :style="{ background: avatarBg(u.stuId || u.userName) }">
							<text class="avatar-txt sm">{{ avatarChar(u.userName || u.stuId) }}</text>
						</view>
						<view class="dm-user-meta">
							<text class="dm-user-name">{{ u.userName || u.stuId }}</text>
							<text class="dm-user-id">学号 {{ u.stuId }}</text>
						</view>
						<text class="dm-user-go">私信 ›</text>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- ===================== 精致同学名片 / 私信操作抽屉（替换原生丑弹窗） ===================== -->
		<view class="modal-mask" v-if="userCardTarget" @click="userCardTarget = null">
			<view class="modal-sheet user-card-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="uc-head">
					<view class="uc-avatar" :style="{ background: avatarBg(userCardTarget.stuId || userCardTarget.displayName) }">
						<text class="uc-avatar-txt">{{ avatarChar(userCardTarget.userName || userCardTarget.displayName) }}</text>
					</view>
					<view class="uc-info">
						<view class="uc-name-row">
							<text class="uc-name">{{ userCardTarget.displayName || userCardTarget.userName || '同学' }}</text>
							<text class="super-admin-badge" v-if="userCardTarget.senderRole === 'super'">超管</text>
							<text class="admin-badge" v-else-if="userCardTarget.senderIsAdmin">管理员</text>
						</view>
						<text class="uc-sub">航职校园社区成员 · 文明交流防诈骗</text>
					</view>
				</view>

				<view class="uc-primary-btn" v-if="userCardTarget.stuId && userCardTarget.stuId !== selfStuId" @click="triggerUserCardDm">
					<text class="uc-primary-txt">发私信</text>
				</view>

				<view class="uc-secondary-btn" v-if="userCardTarget.commentObj" @click="triggerUserCardReply">
					<text class="uc-secondary-txt">回复这条评论</text>
				</view>

				<!-- 安全风控操作：举报 / 拉黑 -->
				<view class="uc-safety-row" v-if="userCardTarget.stuId && userCardTarget.stuId !== selfStuId">
					<view class="uc-safety-btn" @click="triggerUserCardReport">
						<text class="uc-safety-txt">举报违规</text>
					</view>
					<view
						class="uc-safety-btn danger"
						v-if="userCardTarget.stuId !== 'ADMIN_GUARD'"
						@click="triggerUserCardBlock"
					>
						<text class="uc-safety-txt danger">{{ isStuBlocked(userCardTarget.stuId) ? '解除拉黑' : '拉黑对方' }}</text>
					</view>
				</view>

				<!-- 管理员操作区（仅管理员可见） -->
				<view class="uc-admin-grid" v-if="isAdminUser && userCardTarget.chatMsg">
					<view class="uc-admin-chip" @click="triggerUserCardAdmin('revoke')">
						<text class="uc-admin-chip-txt">撤回消息</text>
					</view>
					<view class="uc-admin-chip" @click="triggerUserCardAdmin('mute')">
						<text class="uc-admin-chip-txt">禁言 24h</text>
					</view>
					<view class="uc-admin-chip danger" @click="triggerUserCardAdmin('ban')">
						<text class="uc-admin-chip-txt danger">封禁 24h</text>
					</view>
					<view class="uc-admin-chip" v-if="isSuperAdmin" @click="triggerUserCardAdmin('role')">
						<text class="uc-admin-chip-txt">{{ userCardTarget.senderIsAdmin ? '撤销管理' : '设为管理' }}</text>
					</view>
				</view>

				<view class="uc-cancel-btn" @click="userCardTarget = null">
					<text class="uc-cancel-txt">取消</text>
				</view>
			</view>
		</view>

		<!-- ===================== 自定义圆角底部操作抽屉（彻底替换原生 ActionSheet） ===================== -->
		<view class="modal-mask sheet-top-mask" v-if="customSheet" @click="closeCustomSheet">
			<view class="modal-sheet custom-action-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="cas-head" v-if="customSheet.title">
					<text class="cas-title">{{ customSheet.title }}</text>
					<text class="cas-sub" v-if="customSheet.subtitle">{{ customSheet.subtitle }}</text>
				</view>
				<view class="cas-list">
					<view
						class="cas-row"
						v-for="(item, idx) in customSheet.items"
						:key="idx"
						:class="{ danger: item.danger }"
						@click="onSelectCustomSheet(item)"
					>
						<view class="cas-ico-wrap" :class="{ danger: item.danger }" v-if="item.icon">
							<image class="cas-ico" :src="item.icon" mode="aspectFit"></image>
						</view>
						<view class="cas-txt-col">
							<text class="cas-label" :class="{ danger: item.danger }">{{ item.label }}</text>
							<text class="cas-desc" v-if="item.desc">{{ item.desc }}</text>
						</view>
						<text class="cas-arrow" :class="{ danger: item.danger }">›</text>
					</view>
				</view>
				<view class="uc-cancel-btn" @click="closeCustomSheet">
					<text class="uc-cancel-txt">取消</text>
				</view>
			</view>
		</view>

		<!-- ===================== 自定义居中圆角确认弹窗（彻底替换原生 Modal） ===================== -->
		<view class="confirm-mask" v-if="confirmDialog" @click="closeConfirmDialog">
			<view class="confirm-card" @click.stop>
				<text class="confirm-title">{{ confirmDialog.title }}</text>
				<text class="confirm-content" v-if="confirmDialog.content">{{ confirmDialog.content }}</text>
				<view class="confirm-actions">
					<view class="confirm-btn cancel" @click="closeConfirmDialog">
						<text class="confirm-btn-txt cancel">{{ confirmDialog.cancelText || '取消' }}</text>
					</view>
					<view class="confirm-btn ok" :class="{ danger: confirmDialog.danger }" @click="submitConfirmDialog">
						<text class="confirm-btn-txt ok">{{ confirmDialog.confirmText || '确定' }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ===================== 违规举报圆角抽屉 ===================== -->
		<view class="modal-mask sheet-top-mask" v-if="reportTarget" @click="closeReportSheet">
			<view class="modal-sheet report-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="sheet-head">
					<text class="sheet-title">举报违规内容</text>
					<text class="sheet-close" @click="closeReportSheet">关闭</text>
				</view>
				<text class="report-sub">对象：{{ reportTarget.targetLabel || '社区内容' }} · 管理员将尽快核查</text>
				<view class="report-chip-grid">
					<view
						v-for="r in reportReasons"
						:key="r"
						class="report-chip"
						:class="{ active: reportReason === r }"
						@click="reportReason = r"
					>
						<text class="report-chip-txt">{{ r }}</text>
					</view>
				</view>
				<textarea
					class="report-detail-input"
					v-model="reportDetail"
					placeholder="补充说明（选填，例如违规细节或诈骗话术…）"
					:maxlength="200"
				/>
				<view class="report-submit-btn" :class="{ disabled: reportSubmitting || !reportReason }" @click="submitReport">
					<text class="report-submit-txt">{{ reportSubmitting ? '提交中…' : '提交举报' }}</text>
				</view>
			</view>
		</view>

		<!-- ===================== 屏蔽名单管理抽屉 ===================== -->
		<view class="modal-mask sheet-top-mask" v-if="showBlockListModal" @click="showBlockListModal = false">
			<view class="modal-sheet block-list-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="sheet-head">
					<text class="sheet-title">屏蔽名单（{{ blockedList.length }}）</text>
					<text class="sheet-close" @click="showBlockListModal = false">关闭</text>
				</view>
				<view class="empty-sm" v-if="!blockedList.length">
					<text class="empty-desc">暂无已屏蔽用户</text>
				</view>
				<scroll-view scroll-y class="block-scroll" v-else>
					<view class="block-row" v-for="b in blockedList" :key="b.stuId">
						<view class="avatar-circle xs" :style="{ background: avatarBg(b.stuId || b.userName) }">
							<text class="avatar-txt xs">{{ avatarChar(b.userName || b.stuId) }}</text>
						</view>
						<view class="block-row-meta">
							<text class="block-row-name">{{ b.userName || b.stuId }}</text>
							<text class="block-row-time">{{ b.createdAt ? ('屏蔽于 ' + shortDateTime(b.createdAt)) : '' }}</text>
						</view>
						<view class="block-unblock-btn" @click="unblockUserRow(b)">
							<text class="block-unblock-txt">解除</text>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 底部悬浮液态玻璃四栏导航 -->
		<FloatingTabBar
			current="chat"
			v-if="!activeDmRoom && !showComposeModal && !detailPost && !showNewDmModal && !userCardTarget && !customSheet && !confirmDialog && !reportTarget && !showBlockListModal && !isChatInputFocused"
		/>
	</view>
</template>

<script>
	import FloatingTabBar from '@/components/FloatingTabBar.vue';
	import { consumeTabTransition, hideNativeTabBarOnce } from '@/utils/tabTransition.js';
	import {
		adminAddAdmin,
		adminBanChatUser,
		adminMuteChatUser,
		adminRemoveAdmin,
		adminRevokeChat,
		createPost,
		createPostComment,
		fetchBlockedUsers,
		fetchChatMessages,
		fetchDmMessages,
		fetchDmRooms,
		fetchDmUnread,
		fetchPostComments,
		fetchPosts,
		getAdminCredential,
		getCachedDmUnread,
		getCachedUsageStats,
		markDmRead,
		openDmRoom,
		removeChatMessage,
		removePost,
		removePostComment,
		reportAndFetchUsageStats,
		reportCommunityContent,
		searchDmUsers,
		sendChatMessage,
		sendDmMessage,
		setCachedDmUnread,
		toggleBlockUser,
		togglePostLike,
		uploadPostImage
	} from '@/utils/appMeta.js';

	const AVATAR_GRADIENTS = [
		'linear-gradient(135deg, #184A8C 0%, #3B82F6 100%)',
		'linear-gradient(135deg, #0D9488 0%, #2DD4BF 100%)',
		'linear-gradient(135deg, #4F46E5 0%, #818CF8 100%)',
		'linear-gradient(135deg, #D97706 0%, #F59E0B 100%)',
		'linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)',
		'linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)'
	];

	const PHOTO_BTN_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<rect x="3" y="4.5" width="18" height="15" rx="3.2" stroke="#475569" stroke-width="1.9"/>' +
		'<circle cx="9" cy="10" r="1.6" fill="#475569"/>' +
		'<path d="M4.2 17.2L9.4 12.6C10.1 12 11.1 12 11.8 12.6L14.8 15.2L16.8 13.5C17.4 13 18.3 13 18.9 13.6L20.8 15.6" stroke="#475569" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const ALBUM_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<rect x="3" y="4.5" width="18" height="15" rx="3.2" stroke="#184A8C" stroke-width="1.9"/>' +
		'<circle cx="9" cy="10" r="1.6" fill="#184A8C"/>' +
		'<path d="M4.2 17.2L9.4 12.6C10.1 12 11.1 12 11.8 12.6L14.8 15.2L16.8 13.5C17.4 13 18.3 13 18.9 13.6L20.8 15.6" stroke="#184A8C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const CAMERA_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<path d="M4 8.5C4 7.4 4.9 6.5 6 6.5H8.1L9.5 4.8C9.8 4.4 10.3 4.2 10.8 4.2H13.2C13.7 4.2 14.2 4.4 14.5 4.8L15.9 6.5H18C19.1 6.5 20 7.4 20 8.5V17.2C20 18.3 19.1 19.2 18 19.2H6C4.9 19.2 4 18.3 4 17.2V8.5Z" stroke="#184A8C" stroke-width="1.9" stroke-linejoin="round"/>' +
		'<circle cx="12" cy="12.8" r="3.2" stroke="#184A8C" stroke-width="1.9"/>' +
		'</svg>'
	);

	const TRASH_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<path d="M4.5 7H19.5M9.5 7V5.2C9.5 4.5 10 4 10.7 4H13.3C14 4 14.5 4.5 14.5 5.2V7M7 7L7.9 18.2C8 19.2 8.8 20 9.8 20H14.2C15.2 20 16 19.2 16.1 18.2L17 7" stroke="#DC2626" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	export default {
		components: { FloatingTabBar },
		data() {
			return {
				activeSubTab: 'posts', // 'posts' | 'chat' | 'dm'（广场第一位）
				photoBtnSvg: PHOTO_BTN_SVG,
				selfStuId: '',
				selfUserName: '',
				isAdminUser: false,
				isSuperAdmin: false,
				dmTotalUnread: getCachedDmUnread(),

				// 校园大群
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
				isChatInputFocused: false,

				// 校园发帖广场
				postFilterTags: ['全部', '日常', '求助', '失物', '吐槽', '交易', '分享'],
				postCreateTags: ['日常', '求助', '失物', '吐槽', '交易', '分享'],
				selectedPostTag: '全部',
				posts: [],
				postsLoading: false,
				postsNoMore: false,
				showComposeModal: false,
				composeSubmitting: false,
				composeForm: { tag: '日常', title: '', content: '' },
				composeImages: [], // [{ localPath, remoteUrl, uploading }]
				detailPost: null,
				postComments: [],
				commentsLoading: false,
				commentDraft: '',
				commentSending: false,
				replyTarget: null, // { id, stuId, name }

				// 私信
				dmRooms: [],
				dmRoomsLoading: false,
				activeDmRoom: null,
				dmMessages: [],
				dmLoading: false,
				dmPolling: false,
				dmPollTimer: null,
				dmNewestId: 0,
				dmScrollToId: '',
				dmDraft: '',
				dmSending: false,
				showNewDmModal: false,
				dmUserQuery: '',
				dmCandidates: [],
				dmUsersLoading: false,
				_dmSearchTimer: null,
				userCardTarget: null,
				customSheet: null,
				confirmDialog: null,
				reportTarget: null,
				reportReasons: ['诈骗引流', '色情低俗', '涉政违规', '辱骂骚扰', '广告刷屏', '其他违规'],
				reportReason: '诈骗引流',
				reportDetail: '',
				reportSubmitting: false,
				blockedList: [],
				showBlockListModal: false
			};
		},
		computed: {
			draftText() {
				return String(this.draft || '').trim();
			},
			dmDraftText() {
				return String(this.dmDraft || '').trim();
			},
			isAnyImageUploading() {
				return this.composeImages.some((x) => x.uploading);
			}
		},
		onLoad() {
			this.syncSelfRole();
			this.loadBlockedList();
			this.refreshPosts();
			uni.$on('hz_dm_unread', this.onGlobalDmUnread);
		},
		onShow() {
			hideNativeTabBarOnce();
			this.syncSelfRole();
			this.loadBlockedList();
			const trans = consumeTabTransition(2);
			try { uni.$emit('hz_tab_reset_chat', trans); } catch (e) {}

			if (this.activeDmRoom) {
				uni.__hzActiveDmRoomId = this.activeDmRoom.id;
				this.pollDmNew(true);
				this.startDmPolling();
			} else if (this.activeSubTab === 'chat') {
				this.pollNew(true);
				this.startPolling();
				fetchDmUnread().catch(() => {});
			} else if (this.activeSubTab === 'posts') {
				this.refreshPosts(true);
				fetchDmUnread().catch(() => {});
			} else if (this.activeSubTab === 'dm') {
				this.refreshDmRooms(true);
			}
		},
		onHide() {
			uni.__hzActiveDmRoomId = 0;
			try { uni.$emit('hz_tab_reset_chat'); } catch (e) {}
			this.stopPolling();
			this.stopDmPolling();
		},
		onUnload() {
			uni.__hzActiveDmRoomId = 0;
			uni.$off('hz_dm_unread', this.onGlobalDmUnread);
			this.stopPolling();
			this.stopDmPolling();
		},
		methods: {
			onGlobalDmUnread(cnt) {
				this.dmTotalUnread = Math.max(0, Number(cnt) || 0);
				if (this.activeSubTab === 'dm' && !this.activeDmRoom) {
					this.refreshDmRooms(true);
				}
			},
			avatarChar(name) {
				const s = String(name || '').replace(/^[^·]+·/, '').trim();
				return s ? s.slice(-1) : '同';
			},
			avatarBg(seed) {
				const str = String(seed || 'hz');
				let h = 0;
				for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
				return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
			},
			syncSelfRole() {
				try {
					const curStu = String(uni.getStorageSync('stuId') || '').trim();
					const stuChanged = this._lastRoleStuId !== curStu;
					this.selfStuId = curStu;
					this.selfUserName = String(uni.getStorageSync('userName') || '').trim();
					const st = getCachedUsageStats();
					if (!stuChanged && st && typeof st.adminRole === 'string') {
						this.isAdminUser = !!st.isAdmin;
						this.isSuperAdmin = st.adminRole === 'super';
					} else {
						this._lastRoleStuId = curStu;
						reportAndFetchUsageStats(true).then((fresh) => {
							if (fresh && typeof fresh.adminRole === 'string') {
								this.isAdminUser = !!fresh.isAdmin;
								this.isSuperAdmin = fresh.adminRole === 'super';
							}
						}).catch(() => {});
					}
				} catch (e) {}
			},

			switchSubTab(tab) {
				if (this.activeSubTab === tab) return;
				this.activeSubTab = tab;
				if (tab === 'chat') {
					this.pollNew(true);
					this.startPolling();
				} else {
					this.stopPolling();
					if (tab === 'posts') {
						if (!this.posts.length) this.refreshPosts();
					} else if (tab === 'dm') {
						this.refreshDmRooms();
					}
				}
			},

			/* ==================== 校园大群 ==================== */
			startPolling() {
				this.stopPolling();
				this.pollTimer = setInterval(() => {
					if (this.activeSubTab === 'chat' && !this.activeDmRoom) {
						this.pollNew();
					}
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
				if (this.sending && !force) return;
				if (!this.newestId) {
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
				} finally {
					this.polling = false;
				}
			},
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
			openImageSourceSheet(title, onPick) {
				this.customSheet = {
					title: title || '选择图片来源',
					subtitle: '发送清晰原图或现场拍照',
					items: [
						{
							label: '从手机相册选择',
							desc: '支持快速选取相册中的照片',
							icon: ALBUM_ICO_SVG,
							onTap: () => onPick('album')
						},
						{
							label: '立即拍照',
							desc: '使用相机拍摄并直接发送',
							icon: CAMERA_ICO_SVG,
							onTap: () => onPick('camera')
						}
					]
				};
			},
			closeCustomSheet() {
				this.customSheet = null;
			},
			onSelectCustomSheet(item) {
				this.customSheet = null;
				if (item && typeof item.onTap === 'function') {
					item.onTap();
				}
			},
			openConfirmDialog(opts) {
				this.confirmDialog = {
					title: opts.title || '提示',
					content: opts.content || '',
					cancelText: opts.cancelText || '取消',
					confirmText: opts.confirmText || '确定',
					danger: !!opts.danger,
					onConfirm: typeof opts.onConfirm === 'function' ? opts.onConfirm : null
				};
			},
			closeConfirmDialog() {
				this.confirmDialog = null;
			},
			submitConfirmDialog() {
				const fn = this.confirmDialog && this.confirmDialog.onConfirm;
				this.confirmDialog = null;
				if (typeof fn === 'function') fn();
			},
			async pickAndSendChatImage() {
				if (this.sending) return;
				if (this.muteInfo.muted) {
					uni.showToast({ title: this.muteInfo.text, icon: 'none' });
					return;
				}
				this.openImageSourceSheet('发送图片到热聊厅', (source) => {
					uni.chooseImage({
						count: 1,
						sizeType: ['compressed'],
						sourceType: [source],
						success: async (res) => {
							const path = res && res.tempFilePaths && res.tempFilePaths[0];
							if (!path) return;
							this.sending = true;
							uni.showLoading({ title: '发送图片…' });
							try {
								const up = await uploadPostImage(path);
								const r = await sendChatMessage('', up.url);
								this.appendLocal({
									id: Number((r && r.id) || 0),
									stuId: this.selfStuId,
									userName: this.selfUserName,
									classShort: (r && r.classShort) || '',
									displayName: (r && r.displayName) || '',
									content: '',
									imageUrl: (r && r.imageUrl) || up.absoluteUrl || up.url,
									createdAt: (r && r.createdAt) || '',
									isOwn: true,
									revoked: false
								});
								this.pollNew(true);
							} catch (e) {
								uni.showToast({ title: (e && e.message) || '发送图片失败', icon: 'none' });
							} finally {
								uni.hideLoading();
								this.sending = false;
							}
						}
					});
				});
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
					this.appendLocal({
						id: Number((r && r.id) || 0),
						stuId: this.selfStuId,
						userName: this.selfUserName,
						classShort: (r && r.classShort) || '',
						displayName: (r && r.displayName) || '',
						content: text,
						createdAt: (r && r.createdAt) || '',
						isOwn: true,
						revoked: false
					});
					this.pollNew(true);
				} catch (e) {
					this.refreshAll();
					uni.showToast({ title: e.message || '发送失败', icon: 'none', duration: 2200 });
				} finally {
					this.sending = false;
				}
			},
			onTapChatUser(m) {
				if (m.isOwn || m.revoked) return;
				if (!m.stuId || m.stuId === this.selfStuId) return;
				this.userCardTarget = {
					stuId: m.stuId,
					userName: m.userName || m.displayName || m.stuId,
					displayName: m.displayName || m.userName || m.stuId,
					senderIsAdmin: !!m.senderIsAdmin,
					senderRole: m.senderRole || '',
					chatMsg: this.isAdminUser ? m : null,
					commentObj: null
				};
			},
			onLongPressName(m) {
				if (m.isOwn || m.revoked) return;
				if (!m.stuId) {
					uni.showToast({ title: '该消息没有学号信息', icon: 'none' });
					return;
				}
				this.userCardTarget = {
					stuId: m.stuId,
					userName: m.userName || m.displayName || m.stuId,
					displayName: m.displayName || m.userName || m.stuId,
					senderIsAdmin: !!m.senderIsAdmin,
					senderRole: m.senderRole || '',
					chatMsg: this.isAdminUser ? m : null,
					commentObj: null
				};
			},
			triggerUserCardDm() {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (t && t.stuId) this.startDmWithUser(t.stuId, t.userName || t.displayName);
			},
			triggerUserCardReply() {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (t && t.commentObj) this.setReplyTarget(t.commentObj);
			},
			triggerUserCardAdmin(act) {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (!t || !t.chatMsg) return;
				if (act === 'revoke') this.doAdminRevoke(t.chatMsg);
				else if (act === 'mute') this.doAdminMute(t.chatMsg);
				else if (act === 'ban') this.doAdminBan(t.chatMsg);
				else if (act === 'role' && this.isSuperAdmin) this.toggleAdminRole(t.chatMsg);
			},
			toggleAdminRole(m) {
				const credential = getAdminCredential();
				if (!credential) {
					uni.showToast({ title: '需要管理员登录凭据', icon: 'none' });
					return;
				}
				const isTargetAdmin = !!m.senderIsAdmin;
				const title = isTargetAdmin ? '撤销管理员' : '任命管理员';
				const who = m.displayName || m.userName || m.stuId;
				this.openConfirmDialog({
					title,
					content: `确认${title}：${who}（${m.stuId}）`,
					confirmText: isTargetAdmin ? '撤销' : '任命',
					danger: isTargetAdmin,
					onConfirm: () => {
						const task = isTargetAdmin
							? adminRemoveAdmin(m.stuId, credential)
							: adminAddAdmin(m.stuId, '热聊任命', credential);
						task.then(() => {
							m.senderIsAdmin = !isTargetAdmin;
							uni.showToast({ title: isTargetAdmin ? '已撤销管理员' : '已任命为管理员', icon: 'success' });
							this.pollNew(true);
						}).catch((e) => {
							uni.showToast({ title: (e && e.message) || '操作失败', icon: 'none' });
						});
					}
				});
			},
			doAdminRevoke(m) {
				this.openConfirmDialog({
					title: '撤回消息',
					content: '撤回后原文和图片将不再展示。',
					confirmText: '确认撤回',
					danger: true,
					onConfirm: () => {
						adminRevokeChat(m.id)
							.then(() => {
								m.revoked = true;
								m.content = '该消息已被管理员撤回';
								m.imageUrl = '';
								uni.showToast({ title: '已撤回', icon: 'success' });
							})
							.catch((e) => uni.showToast({ title: e.message || '撤回失败', icon: 'none' }));
					}
				});
			},
			doAdminMute(m) {
				this.openConfirmDialog({
					title: '禁言用户',
					content: '对 ' + (m.displayName || m.stuId) + ' 禁言 24 小时？',
					confirmText: '确认禁言',
					danger: true,
					onConfirm: () => {
						adminMuteChatUser({ stuId: m.stuId, hours: 24, reason: '违反社区规则' })
							.then(() => uni.showToast({ title: '已禁言 24 小时', icon: 'success' }))
							.catch((e) => uni.showToast({ title: e.message || '禁言失败', icon: 'none' }));
					}
				});
			},
			doAdminBan(m) {
				this.openConfirmDialog({
					title: '封禁用户',
					content: '对 ' + (m.displayName || m.stuId) + ' 全站封禁 24 小时？',
					confirmText: '确认封禁',
					danger: true,
					onConfirm: () => {
						adminBanChatUser({ stuId: m.stuId, hours: 24, reason: '违反社区规则' })
							.then(() => uni.showToast({ title: '已封禁 24 小时', icon: 'success' }))
							.catch((e) => uni.showToast({ title: e.message || '封禁失败', icon: 'none' }));
					}
				});
			},
			openOwnMsgSheet(m) {
				this.customSheet = {
					title: '消息操作',
					subtitle: '仅对自己发送的消息生效',
					items: [
						{
							label: '删除这条消息',
							desc: '删除后全员不再可见',
							icon: TRASH_ICO_SVG,
							danger: true,
							onTap: () => this.doRemove(m)
						}
					]
				};
			},
			onLongPress(m) {
				if (m.revoked) return;
				if (this.isAdminUser) {
					if (m.isOwn) {
						this.openOwnMsgSheet(m);
					} else {
						this.onLongPressName(m);
					}
					return;
				}
				if (m.isOwn) {
					this.openOwnMsgSheet(m);
				} else if (m.stuId && m.stuId !== this.selfStuId) {
					this.onTapChatUser(m);
				}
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

			/* ==================== 校园发帖广场（含配图 + 评论回复） ==================== */
			selectPostTag(tag) {
				if (this.selectedPostTag === tag) return;
				this.selectedPostTag = tag;
				this.refreshPosts();
			},
			async refreshPosts(silent) {
				if (this.postsLoading) return;
				this.postsLoading = true;
				try {
					const data = await fetchPosts({ tag: this.selectedPostTag, limit: 20 });
					this.posts = data.posts || [];
					this.postsNoMore = this.posts.length < 20;
				} catch (e) {
					if (!silent) uni.showToast({ title: e.message || '加载帖子失败', icon: 'none' });
				} finally {
					this.postsLoading = false;
				}
			},
			async loadMorePosts() {
				if (this.postsLoading || this.postsNoMore || !this.posts.length) return;
				const lastId = this.posts[this.posts.length - 1].id;
				this.postsLoading = true;
				try {
					const data = await fetchPosts({ tag: this.selectedPostTag, before: lastId, limit: 20 });
					const more = data.posts || [];
					if (!more.length) {
						this.postsNoMore = true;
					} else {
						this.posts = this.posts.concat(more);
						if (more.length < 20) this.postsNoMore = true;
					}
				} catch (e) {
				} finally {
					this.postsLoading = false;
				}
			},
			openComposeModal() {
				this.composeForm = {
					tag: this.selectedPostTag === '全部' ? '日常' : this.selectedPostTag,
					title: '',
					content: ''
				};
				this.composeImages = [];
				this.showComposeModal = true;
			},
			choosePostImages() {
				const remain = 4 - this.composeImages.length;
				if (remain <= 0) return;
				this.openImageSourceSheet('添加帖子配图', (source) => {
					uni.chooseImage({
						count: remain,
						sizeType: ['compressed'],
						sourceType: [source],
						success: (res) => {
							const paths = (res && res.tempFilePaths) || [];
							paths.forEach((p, idx) => {
								if (this.composeImages.length >= 4) return;
								const uid = 'img_' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 10000);
								this.composeImages = this.composeImages.concat([{
									_uid: uid,
									localPath: p,
									remoteUrl: '',
									uploading: true
								}]);
								uploadPostImage(p)
									.then((up) => {
										this.composeImages = this.composeImages.map((x) => (
											x._uid === uid ? { ...x, remoteUrl: up.url, uploading: false } : x
										));
									})
									.catch((err) => {
										this.composeImages = this.composeImages.filter((x) => x._uid !== uid);
										uni.showToast({ title: (err && err.message) || '图片上传失败', icon: 'none' });
									});
							});
						}
					});
				});
			},
			removeComposeImage(idx) {
				this.composeImages = this.composeImages.filter((_, i) => i !== idx);
			},
			previewLocalImages(idx) {
				const urls = this.composeImages.map((x) => x.localPath);
				if (urls.length) uni.previewImage({ current: idx, urls });
			},
			previewImages(urls, idx) {
				if (!urls || !urls.length) return;
				uni.previewImage({ current: idx || 0, urls });
			},
			async submitPost() {
				if (this.composeSubmitting) return;
				if (this.isAnyImageUploading) {
					uni.showToast({ title: '图片正在上传中，请稍候…', icon: 'none' });
					return;
				}
				const content = String(this.composeForm.content || '').trim();
				const images = this.composeImages.map((x) => x.remoteUrl).filter(Boolean);
				if (!content && !images.length) {
					uni.showToast({ title: '请填写内容或添加图片', icon: 'none' });
					return;
				}
				this.composeSubmitting = true;
				try {
					const r = await createPost({ ...this.composeForm, images });
					this.showComposeModal = false;
					this.composeImages = [];
					if (r && r.post) {
						if (this.selectedPostTag === '全部' || this.selectedPostTag === r.post.tag) {
							this.posts.unshift(r.post);
						} else {
							this.selectedPostTag = '全部';
							this.refreshPosts();
						}
					} else {
						this.refreshPosts();
					}
					uni.showToast({ title: '发布成功', icon: 'success' });
				} catch (e) {
					uni.showToast({ title: e.message || '发布失败', icon: 'none' });
				} finally {
					this.composeSubmitting = false;
				}
			},
			async handleLikePost(p) {
				try {
					const r = await togglePostLike(p.id);
					p.liked = !!r.liked;
					p.likeCount = Number(r.likeCount) || 0;
				} catch (e) {
					uni.showToast({ title: e.message || '点赞失败', icon: 'none' });
				}
			},
			onTapPostAuthor(p) {
				if (p.isOwn || !p.stuId || p.stuId === this.selfStuId) return;
				this.userCardTarget = {
					stuId: p.stuId,
					userName: p.userName || p.displayName || p.stuId,
					displayName: p.displayName || p.userName || p.stuId,
					senderIsAdmin: !!p.senderIsAdmin,
					senderRole: p.senderRole || '',
					chatMsg: null,
					commentObj: null
				};
			},
			confirmRemovePost(p) {
				this.openConfirmDialog({
					title: '删除帖子',
					content: '删除后不可恢复，确认删除这条帖子？',
					confirmText: '确认删除',
					danger: true,
					onConfirm: async () => {
						try {
							await removePost(p.id, !p.isOwn && this.isAdminUser);
							this.posts = this.posts.filter((x) => x.id !== p.id);
							if (this.detailPost && this.detailPost.id === p.id) this.detailPost = null;
							uni.showToast({ title: '已删除', icon: 'success' });
						} catch (e) {
							uni.showToast({ title: e.message || '删除失败', icon: 'none' });
						}
					}
				});
			},
			async openPostDetail(p) {
				this.detailPost = p;
				this.postComments = [];
				this.commentDraft = '';
				this.replyTarget = null;
				this.commentsLoading = true;
				try {
					const r = await fetchPostComments(p.id, 80);
					this.postComments = r.comments || [];
				} catch (e) {
					uni.showToast({ title: e.message || '加载评论失败', icon: 'none' });
				} finally {
					this.commentsLoading = false;
				}
			},
			closePostDetail() {
				this.detailPost = null;
				this.postComments = [];
				this.commentDraft = '';
				this.replyTarget = null;
			},
			setReplyTarget(c) {
				this.replyTarget = {
					id: c.id,
					stuId: c.stuId || '',
					name: c.userName || c.displayName || '同学'
				};
			},
			async submitComment() {
				if (!this.detailPost || this.commentSending) return;
				const text = String(this.commentDraft || '').trim();
				if (!text) return;
				this.commentSending = true;
				try {
					const r = await createPostComment(this.detailPost.id, text, this.replyTarget);
					this.commentDraft = '';
					this.replyTarget = null;
					if (r && r.comment) this.postComments.push(r.comment);
					if (r && typeof r.commentCount === 'number') {
						this.detailPost.commentCount = r.commentCount;
					}
				} catch (e) {
					uni.showToast({ title: e.message || '评论失败', icon: 'none' });
				} finally {
					this.commentSending = false;
				}
			},
			confirmRemoveComment(c) {
				this.openConfirmDialog({
					title: '删除评论',
					content: '删除后不可恢复，确认删除这条评论？',
					confirmText: '确认删除',
					danger: true,
					onConfirm: async () => {
						try {
							const r = await removePostComment(c.id, !c.isOwn && this.isAdminUser);
							this.postComments = this.postComments.filter((x) => x.id !== c.id);
							if (this.detailPost && r && typeof r.commentCount === 'number') {
								this.detailPost.commentCount = r.commentCount;
							}
							uni.showToast({ title: '已删除', icon: 'success' });
						} catch (e) {
							uni.showToast({ title: e.message || '删除失败', icon: 'none' });
						}
					}
				});
			},
			onTapCommentAuthor(c) {
				if (c.isOwn || !c.stuId || c.stuId === this.selfStuId) return;
				this.userCardTarget = {
					stuId: c.stuId,
					userName: c.userName || c.displayName || c.stuId,
					displayName: c.displayName || c.userName || c.stuId,
					senderIsAdmin: !!c.senderIsAdmin,
					senderRole: c.senderRole || '',
					chatMsg: null,
					commentObj: c
				};
			},

			/* ==================== 私信（清爽 1v1 视觉 + 未读计数） ==================== */
			async refreshDmRooms(silent) {
				if (this.dmRoomsLoading) return;
				this.dmRoomsLoading = true;
				try {
					const r = await fetchDmRooms();
					this.dmRooms = r.rooms || [];
					if (typeof r.totalUnread === 'number') {
						this.dmTotalUnread = r.totalUnread;
						setCachedDmUnread(r.totalUnread);
					}
				} catch (e) {
					if (!silent) uni.showToast({ title: e.message || '拉取私信失败', icon: 'none' });
				} finally {
					this.dmRoomsLoading = false;
				}
			},
			openNewDmModal() {
				if (!this.selfStuId) {
					uni.showToast({ title: '请先登录校园账号后再发私信', icon: 'none' });
					return;
				}
				this.dmUserQuery = '';
				this.showNewDmModal = true;
				this.loadDmUsers();
			},
			onDmSearchInput() {
				if (this._dmSearchTimer) clearTimeout(this._dmSearchTimer);
				this._dmSearchTimer = setTimeout(() => this.loadDmUsers(), 260);
			},
			async loadDmUsers() {
				this.dmUsersLoading = true;
				try {
					const r = await searchDmUsers(this.dmUserQuery);
					this.dmCandidates = r.users || [];
				} catch (e) {
					this.dmCandidates = [];
				} finally {
					this.dmUsersLoading = false;
				}
			},
			async startDmWithUser(targetStuId, targetName) {
				if (!this.selfStuId) {
					uni.showToast({ title: '请先登录校园账号后再发私信', icon: 'none' });
					return;
				}
				if (!targetStuId || targetStuId === this.selfStuId) return;
				try {
					uni.showLoading({ title: '打开私信…' });
					const r = await openDmRoom({ targetStuId, targetName });
					uni.hideLoading();
					this.showNewDmModal = false;
					this.detailPost = null;
					this.activeSubTab = 'dm';
					if (r && r.room) {
						this.enterDmRoom(r.room);
					}
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '发起私信失败', icon: 'none' });
				}
			},
			enterDmRoom(room) {
				this.stopPolling();
				this.activeDmRoom = room;
				uni.__hzActiveDmRoomId = room.id;
				this.dmMessages = [];
				this.dmNewestId = 0;
				this.dmDraft = '';
				this.notifyFirstDmJoin(room);
				this.refreshDmMessages();
				this.startDmPolling();
			},
			notifyFirstDmJoin(room) {
				if (!room || !room.id || this.selfStuId === 'ADMIN_GUARD') return;
				try {
					const seen = uni.getStorageSync('hz_dm_seen_rooms_v2') || {};
					if (!seen[String(room.id)]) {
						seen[String(room.id)] = Date.now();
						uni.setStorageSync('hz_dm_seen_rooms_v2', seen);
						uni.showToast({
							title: '安全守护账号 ADMIN_GUARD 已接入本次私信',
							icon: 'none',
							duration: 2600
						});
					}
				} catch (e) {}
			},
			async loadBlockedList() {
				if (!this.selfStuId) { this.blockedList = []; return; }
				try {
					const r = await fetchBlockedUsers();
					this.blockedList = (r && r.blocks) || [];
				} catch (e) {}
			},
			isStuBlocked(stuId) {
				if (!stuId) return false;
				return this.blockedList.some((x) => x.stuId === stuId);
			},
			getActiveDmPeer() {
				const room = this.activeDmRoom;
				if (!room || !Array.isArray(room.members)) return null;
				const others = room.members.filter((m) => m.stuId && m.stuId !== this.selfStuId && m.stuId !== 'ADMIN_GUARD');
				if (others.length) return others[0];
				const fallback = room.members.find((m) => m.stuId && m.stuId !== this.selfStuId);
				return fallback || null;
			},
			openDmMoreSheet() {
				const peer = this.getActiveDmPeer();
				const items = [
					{
						label: '刷新对话消息',
						desc: '拉取最新私信记录',
						onTap: () => this.refreshDmMessages()
					}
				];
				if (peer && peer.stuId && peer.stuId !== this.selfStuId) {
					items.push({
						label: '举报本次对话',
						desc: '向校园管理员提交违规核查',
						onTap: () => this.openReportSheet({
							targetType: 'dm',
							targetId: this.activeDmRoom ? this.activeDmRoom.id : 0,
							targetStuId: peer.stuId,
							targetPreview: (this.dmMessages.slice(-2).map((x) => x.content || '[图片]').join(' / ')) || '私信对话',
							targetLabel: peer.name || this.activeDmRoom.title || peer.stuId
						})
					});
					if (peer.stuId !== 'ADMIN_GUARD') {
						const blocked = this.isStuBlocked(peer.stuId);
						items.push({
							label: blocked ? '解除拉黑对方' : '拉黑对方',
							desc: blocked ? '恢复接收对方私信与广场动态' : '屏蔽对方帖子、热聊发言并拒收私信',
							danger: !blocked,
							onTap: () => this.confirmToggleBlock(peer.stuId, peer.name || this.activeDmRoom.title || peer.stuId)
						});
					}
				}
				this.customSheet = {
					title: '私信安全与管理',
					subtitle: '如遇诈骗或违规言论可随时举报或拉黑',
					items
				};
			},
			openReportSheet(target) {
				this.reportTarget = target;
				this.reportReason = this.reportReasons[0];
				this.reportDetail = '';
			},
			closeReportSheet() {
				this.reportTarget = null;
				this.reportDetail = '';
			},
			async submitReport() {
				if (!this.reportTarget || !this.reportReason || this.reportSubmitting) return;
				this.reportSubmitting = true;
				try {
					const r = await reportCommunityContent({
						...this.reportTarget,
						reason: this.reportReason,
						detail: this.reportDetail
					});
					this.reportTarget = null;
					this.reportDetail = '';
					uni.showToast({ title: (r && r.message) || '举报已提交', icon: 'none', duration: 2400 });
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '举报提交失败', icon: 'none' });
				} finally {
					this.reportSubmitting = false;
				}
			},
			triggerUserCardReport() {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (!t) return;
				const isChat = !!t.chatMsg;
				const isCmt = !!t.commentObj;
				this.openReportSheet({
					targetType: isChat ? 'chat' : (isCmt ? 'comment' : 'user'),
					targetId: isChat ? t.chatMsg.id : (isCmt ? t.commentObj.id : 0),
					targetStuId: t.stuId || '',
					targetPreview: isChat ? (t.chatMsg.content || '[图片]') : (isCmt ? t.commentObj.content : (t.displayName || t.stuId)),
					targetLabel: t.displayName || t.userName || t.stuId || '该用户'
				});
			},
			triggerUserCardBlock() {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (!t || !t.stuId) return;
				this.confirmToggleBlock(t.stuId, t.displayName || t.userName || t.stuId);
			},
			confirmToggleBlock(targetStuId, targetName) {
				const blocked = this.isStuBlocked(targetStuId);
				this.openConfirmDialog({
					title: blocked ? '解除拉黑' : '拉黑对方',
					content: blocked
						? `解除拉黑「${targetName}」后，将恢复显示对方的广场帖子、热聊消息和私信。`
						: `拉黑「${targetName}」后，你将不再看到对方的帖子与热聊发言，对方也无法给你发送私信。`,
					confirmText: blocked ? '确认解除' : '确认拉黑',
					danger: !blocked,
					onConfirm: async () => {
						try {
							await toggleBlockUser({ targetStuId, targetName, action: blocked ? 'unblock' : 'block' });
							await this.loadBlockedList();
							if (!blocked) {
								this.posts = this.posts.filter((p) => p.stuId !== targetStuId);
								this.messages = this.messages.filter((m) => m.revoked || m.stuId !== targetStuId);
							} else {
								if (this.activeSubTab === 'posts') this.refreshPosts(true);
								if (this.activeSubTab === 'chat') this.refreshAll();
							}
							uni.showToast({ title: blocked ? '已解除拉黑' : '已拉黑该用户', icon: 'success' });
						} catch (e) {
							uni.showToast({ title: (e && e.message) || '操作失败', icon: 'none' });
						}
					}
				});
			},
			async unblockUserRow(b) {
				try {
					await toggleBlockUser({ targetStuId: b.stuId, targetName: b.userName, action: 'unblock' });
					await this.loadBlockedList();
					uni.showToast({ title: '已解除屏蔽', icon: 'success' });
					if (this.activeSubTab === 'posts') this.refreshPosts(true);
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '解除失败', icon: 'none' });
				}
			},
			closeDmRoom() {
				uni.__hzActiveDmRoomId = 0;
				this.stopDmPolling();
				this.activeDmRoom = null;
				this.dmMessages = [];
				this.dmNewestId = 0;
				this.refreshDmRooms(true);
				if (this.activeSubTab === 'chat') this.startPolling();
			},
			startDmPolling() {
				this.stopDmPolling();
				this.dmPollTimer = setInterval(() => {
					if (this.activeDmRoom) this.pollDmNew(false);
				}, 4000);
			},
			stopDmPolling() {
				if (this.dmPollTimer) {
					clearInterval(this.dmPollTimer);
					this.dmPollTimer = null;
				}
			},
			async syncRoomReadState(roomId, maxId) {
				if (!roomId || !maxId) return;
				try {
					await markDmRead(roomId, maxId);
					const hit = this.dmRooms.find((x) => x.id === roomId);
					if (hit) hit.unreadCount = 0;
					await fetchDmUnread();
				} catch (e) {}
			},
			async refreshDmMessages() {
				if (!this.activeDmRoom || this.dmLoading) return;
				this.dmLoading = true;
				try {
					const r = await fetchDmMessages({ roomId: this.activeDmRoom.id, limit: 40 });
					if (r.room) this.activeDmRoom = r.room;
					const list = (r.messages || []).slice().reverse();
					this.dmMessages = list;
					this.dmNewestId = list.length ? list[list.length - 1].id : 0;
					if (this.dmNewestId > 0) {
						this.syncRoomReadState(this.activeDmRoom.id, this.dmNewestId);
					}
					this.$nextTick(() => this.scrollDmBottom());
				} catch (e) {
					uni.showToast({ title: e.message || '加载私信失败', icon: 'none' });
				} finally {
					this.dmLoading = false;
				}
			},
			async pollDmNew(force) {
				if (!this.activeDmRoom || this.dmLoading || this.dmPolling) return;
				if (this.dmSending && !force) return;
				if (!this.dmNewestId) {
					if (force) await this.refreshDmMessages();
					return;
				}
				this.dmPolling = true;
				try {
					const r = await fetchDmMessages({ roomId: this.activeDmRoom.id, since: this.dmNewestId, limit: 50 });
					const fresh = (r.messages || []).slice().reverse();
					if (!fresh.length) return;
					this.dmMessages = this.dmMessages.concat(fresh.filter((m) => !this.dmMessages.some((x) => x.id === m.id)));
					this.dmNewestId = this.dmMessages[this.dmMessages.length - 1].id;
					this.syncRoomReadState(this.activeDmRoom.id, this.dmNewestId);
					this.$nextTick(() => this.scrollDmBottom());
				} catch (e) {
				} finally {
					this.dmPolling = false;
				}
			},
			scrollDmBottom() {
				if (!this.dmMessages.length) return;
				this.dmScrollToId = 'dm-' + this.dmMessages[this.dmMessages.length - 1].id;
			},
			async pickAndSendDmImage() {
				if (!this.activeDmRoom || this.dmSending) return;
				this.openImageSourceSheet('发送私信图片', (source) => {
					uni.chooseImage({
						count: 1,
						sizeType: ['compressed'],
						sourceType: [source],
						success: async (res) => {
							const path = res && res.tempFilePaths && res.tempFilePaths[0];
							if (!path) return;
							this.dmSending = true;
							uni.showLoading({ title: '发送图片…' });
							try {
								const up = await uploadPostImage(path);
								const r = await sendDmMessage(this.activeDmRoom.id, '', up.url);
								if (r && r.message && !this.dmMessages.some((x) => x.id === r.message.id)) {
									this.dmMessages.push(r.message);
									this.dmNewestId = Math.max(this.dmNewestId, r.message.id);
									this.$nextTick(() => this.scrollDmBottom());
								}
								this.pollDmNew(true);
							} catch (e) {
								uni.showToast({ title: (e && e.message) || '发送图片失败', icon: 'none' });
							} finally {
								uni.hideLoading();
								this.dmSending = false;
							}
						}
					});
				});
			},
			async submitDmMessage() {
				if (!this.activeDmRoom || this.dmSending) return;
				const text = this.dmDraftText;
				if (!text) return;
				this.dmSending = true;
				try {
					const r = await sendDmMessage(this.activeDmRoom.id, text);
					this.dmDraft = '';
					if (r && r.message && !this.dmMessages.some((x) => x.id === r.message.id)) {
						this.dmMessages.push(r.message);
						this.dmNewestId = Math.max(this.dmNewestId, r.message.id);
						this.$nextTick(() => this.scrollDmBottom());
					}
					this.pollDmNew(true);
				} catch (e) {
					uni.showToast({ title: e.message || '发送失败', icon: 'none' });
				} finally {
					this.dmSending = false;
				}
			},

			shortTime(s) {
				const t = String(s || '');
				const m = t.match(/\s(\d{2}):(\d{2})/);
				return m ? m[1] + ':' + m[2] : t;
			},
			shortDateTime(s) {
				const t = String(s || '');
				const m = t.match(/\d{4}-(\d{2}-\d{2}\s\d{2}:\d{2})/);
				return m ? m[1] : t;
			}
		}
	};
</script>

<style scoped>
	.community-page {
		height: 100vh;
		background-color: #F6F7FB;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.status-bar {
		height: var(--status-bar-height, 28px);
		background-color: #FFFFFF;
		flex-shrink: 0;
	}

	.main-shell,
	.dm-room-wrap {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}

	/* 顶部导航栏 */
	.top-header {
		height: 54px;
		padding: 0 16px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		background-color: #FFFFFF;
		border-bottom: 1px solid #F1F5F9;
		flex-shrink: 0;
	}

	.seg-tabs {
		display: flex;
		align-items: center;
		background: #F1F5F9;
		border-radius: 999px;
		padding: 3px;
		gap: 2px;
	}

	.seg-item {
		position: relative;
		padding: 6px 16px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.seg-item.active {
		background-color: #FFFFFF;
		box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
	}

	.seg-txt {
		font-size: 13.5px;
		font-weight: 600;
		color: #64748B;
	}

	.seg-item.active .seg-txt {
		color: #184A8C;
		font-weight: 800;
	}

	.seg-badge {
		min-width: 16px;
		height: 16px;
		padding: 0 4px;
		border-radius: 999px;
		background-color: #EF4444;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.seg-badge-txt {
		font-size: 9.5px;
		font-weight: 800;
		color: #FFFFFF;
		line-height: 1;
	}

	.header-cta {
		padding: 7px 14px;
		border-radius: 999px;
		background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
		box-shadow: 0 3px 10px rgba(24, 74, 140, 0.22);
	}

	.header-cta-txt { font-size: 12.5px; font-weight: 700; color: #FFFFFF; }

	.header-ghost-btn {
		padding: 6px 13px;
		border-radius: 999px;
		background-color: #F1F5F9;
	}

	.header-ghost-txt { font-size: 12px; font-weight: 600; color: #475569; }

	.sub-body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}

	/* 大群顶部轻标识条 */
	.group-strip {
		height: 36px;
		padding: 0 16px;
		background-color: #FFFFFF;
		border-bottom: 1px solid #F1F5F9;
		display: flex;
		align-items: center;
		gap: 7px;
		flex-shrink: 0;
	}

	.group-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background-color: #22C55E;
		box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.18);
	}

	.group-strip-title { font-size: 12.5px; font-weight: 700; color: #1E293B; }
	.group-strip-sub { font-size: 11px; color: #94A3B8; margin-left: auto; }

	/* 圆形渐变头像 */
	.avatar-circle {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		box-shadow: 0 2px 6px rgba(15, 23, 42, 0.10);
	}

	.avatar-circle.sm { width: 34px; height: 34px; }
	.avatar-circle.xs { width: 28px; height: 28px; }
	.avatar-circle.xxs { width: 26px; height: 26px; box-shadow: none; }
	.avatar-txt { font-size: 14px; font-weight: 800; color: #FFFFFF; }
	.avatar-txt.sm { font-size: 13px; }
	.avatar-txt.xs { font-size: 11px; }
	.avatar-txt.xxs { font-size: 11px; }

	/* 聊天消息列表 */
	.chat-scroll,
	.dm-scroll {
		flex: 1;
		min-height: 0;
		padding: 0 14px;
		box-sizing: border-box;
	}

	.chat-bottom-space { height: 18px; }
	.dm-bottom-pad { height: 22px; }
	.dock-spacer { height: calc(env(safe-area-inset-bottom, 0px) + 104px); }

	.tip { padding: 12px 0; text-align: center; }
	.tip-text { font-size: 11px; color: #94A3B8; }

	.empty {
		padding: 68px 24px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		text-align: center;
	}

	.empty-avatar {
		width: 56px;
		height: 56px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 4px;
	}

	.empty-avatar-txt { font-size: 22px; font-weight: 800; color: #FFFFFF; }
	.empty-sm { padding: 28px 16px; text-align: center; }
	.empty-title { font-size: 14.5px; font-weight: 700; color: #475569; }
	.empty-desc { font-size: 12px; color: #94A3B8; line-height: 1.5; }

	.chat-item {
		display: flex;
		align-items: flex-start;
		gap: 9px;
		margin-top: 14px;
	}

	.chat-item.own {
		justify-content: flex-end;
	}

	.chat-content-col {
		max-width: 72%;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
	}

	.chat-content-col.own {
		align-items: flex-end;
	}

	.msg-meta {
		display: flex;
		align-items: center;
		gap: 5px;
		margin-bottom: 4px;
		flex-wrap: wrap;
	}

	.msg-name { font-size: 11px; color: #64748B; font-weight: 600; }
	.msg-name.admin-name { color: #B45309; font-weight: 700; }
	.msg-time { font-size: 10px; color: #B0B7C3; }

	.admin-badge {
		font-size: 9px;
		font-weight: 700;
		color: #B45309;
		background-color: #FEF3C7;
		border-radius: 999px;
		padding: 1px 6px;
		line-height: 1.4;
	}

	.super-admin-badge {
		font-size: 9px;
		font-weight: 700;
		color: #FFFFFF;
		background: linear-gradient(135deg, #F59E0B 0%, #DC2626 100%);
		border-radius: 999px;
		padding: 1px 6px;
		line-height: 1.4;
	}

	.demo-badge {
		font-size: 9px;
		font-weight: 700;
		color: #6B7280;
		background-color: #E2E8F0;
		border-radius: 999px;
		padding: 1px 6px;
		line-height: 1.4;
	}

	.msg-bubble {
		background-color: #FFFFFF;
		border-radius: 4px 16px 16px 16px;
		padding: 10px 14px;
		max-width: 100%;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
	}

	.msg-bubble.own {
		background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
		border-radius: 16px 4px 16px 16px;
		box-shadow: 0 3px 10px rgba(24, 74, 140, 0.18);
	}

	.msg-text { font-size: 14px; line-height: 1.5; color: #0F172A; word-break: break-all; }
	.msg-text.own { color: #FFFFFF; }

	.msg-img-wrap {
		border-radius: 14px;
		overflow: hidden;
		background-color: #E2E8F0;
		box-shadow: 0 2px 10px rgba(15, 23, 42, 0.08);
		margin-bottom: 4px;
	}

	.msg-img {
		width: 176px;
		max-height: 220px;
		display: block;
		border-radius: 14px;
	}

	.img-pick-btn {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background-color: #F1F5F9;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.img-pick-btn.disabled { opacity: 0.4; }
	.img-pick-ico { width: 20px; height: 20px; display: block; }

	.revoked-tip { flex: 1; display: flex; justify-content: center; padding: 6px 0; }
	.revoked-text { font-size: 11px; color: #94A3B8; background: #E2E8F0; padding: 3px 10px; border-radius: 999px; }

	.mute-bar { background: #FEF2F2; padding: 6px 16px; text-align: center; }
	.mute-text { font-size: 11px; color: #DC2626; }

	.chat-input-dock {
		margin: 6px 14px calc(env(safe-area-inset-bottom, 0px) + 88px);
		padding: 7px 10px;
		background-color: #FFFFFF;
		border-radius: 24px;
		border: 1px solid #E2E8F0;
		box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
		display: flex;
		align-items: flex-end;
		gap: 8px;
		flex-shrink: 0;
	}

	.chat-input-dock.is-kb { margin-bottom: 10px; }

	.dm-input-bar {
		padding: 9px 14px calc(env(safe-area-inset-bottom, 0px) + 10px);
		background-color: #FFFFFF;
		border-top: 1px solid #EEF2F6;
		display: flex;
		align-items: flex-end;
		gap: 8px;
		flex-shrink: 0;
	}

	.input-box {
		flex: 1;
		min-height: 36px;
		max-height: 96px;
		padding: 7px 13px;
		font-size: 14px;
		line-height: 20px;
		background-color: #F4F6FA;
		border-radius: 18px;
		box-sizing: border-box;
		color: #0F172A;
	}

	.send-btn {
		height: 36px;
		padding: 0 16px;
		border-radius: 999px;
		background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.send-btn.disabled { opacity: 0.38; }
	.send-text { font-size: 13px; font-weight: 700; color: #FFFFFF; }

	/* 广场发帖 */
	.tag-filter-scroll {
		background-color: #FFFFFF;
		border-bottom: 1px solid #F1F5F9;
		flex-shrink: 0;
		width: 100%;
		white-space: nowrap;
	}

	.tag-filter-row {
		display: flex;
		flex-direction: row;
		flex-wrap: nowrap;
		align-items: center;
		padding: 9px 14px;
		gap: 8px;
		width: max-content;
	}

	.tag-chip {
		padding: 5px 14px;
		border-radius: 999px;
		background-color: #F1F5F9;
		flex-shrink: 0;
		white-space: nowrap;
	}

	.tag-chip.active { background-color: #184A8C; }
	.tag-chip-txt { font-size: 12px; font-weight: 600; color: #475569; white-space: nowrap; }
	.tag-chip.active .tag-chip-txt { color: #FFFFFF; }

	.feed-scroll {
		flex: 1;
		min-height: 0;
		padding: 12px 14px 0;
		box-sizing: border-box;
	}

	.post-card {
		background-color: #FFFFFF;
		border-radius: 18px;
		padding: 15px 15px 12px;
		margin-bottom: 12px;
		box-shadow: 0 2px 12px rgba(15, 23, 42, 0.04);
	}

	.post-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 10px;
	}

	.post-author-wrap {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
	}

	.post-author-meta {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}

	.post-author-row {
		display: flex;
		align-items: center;
		gap: 5px;
		flex-wrap: wrap;
	}

	.post-author { font-size: 13px; font-weight: 700; color: #0F172A; }
	.post-time { font-size: 10.5px; color: #94A3B8; }

	.post-tag-pill {
		font-size: 10.5px;
		font-weight: 700;
		color: #184A8C;
		background-color: #EFF6FF;
		padding: 3px 9px;
		border-radius: 999px;
		flex-shrink: 0;
	}

	.post-title {
		display: block;
		font-size: 15.5px;
		font-weight: 800;
		color: #0F172A;
		margin-bottom: 5px;
		line-height: 1.4;
	}

	.post-content {
		display: block;
		font-size: 14px;
		color: #334155;
		line-height: 1.62;
		word-break: break-all;
	}

	/* 帖子多图网格 */
	.post-img-grid {
		margin-top: 10px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.post-img-item {
		border-radius: 12px;
		background-color: #F1F5F9;
	}

	.post-img-grid.grid-1 .post-img-item {
		width: 100%;
		height: 200px;
	}

	.post-img-grid.grid-2 .post-img-item,
	.post-img-grid.grid-4 .post-img-item {
		width: calc((100% - 6px) / 2);
		height: 148px;
	}

	.post-img-grid.grid-3 .post-img-item {
		width: calc((100% - 12px) / 3);
		height: 106px;
	}

	.post-foot {
		margin-top: 12px;
		padding-top: 10px;
		border-top: 1px solid #F1F5F9;
		display: flex;
		align-items: center;
		gap: 18px;
	}

	.post-act { padding: 2px 4px; }
	.post-act-txt { font-size: 12.5px; font-weight: 600; color: #64748B; }
	.post-act.liked .post-act-txt { color: #E11D48; }
	.post-act-dm { color: #184A8C; }
	.post-act-del { margin-left: auto; }
	.post-act-del-txt { font-size: 12px; color: #DC2626; font-weight: 600; }

	/* 私信列表（清爽 1v1 卡片 + 红点未读） */
	.dm-room-card {
		background-color: #FFFFFF;
		border-radius: 16px;
		padding: 13px 14px;
		margin-bottom: 10px;
		display: flex;
		align-items: center;
		gap: 12px;
		box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
	}

	.dm-avatar-wrap {
		position: relative;
		flex-shrink: 0;
	}

	.dm-avatar {
		width: 46px;
		height: 46px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12);
	}

	.dm-avatar-txt { font-size: 17px; font-weight: 800; color: #FFFFFF; }

	.dm-unread-dot {
		position: absolute;
		top: -3px;
		right: -4px;
		min-width: 18px;
		height: 18px;
		padding: 0 4px;
		border-radius: 999px;
		background-color: #EF4444;
		border: 2px solid #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.dm-unread-txt { font-size: 10px; font-weight: 800; color: #FFFFFF; line-height: 1; }

	.dm-room-info { flex: 1; min-width: 0; }
	.dm-room-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.dm-room-name { font-size: 15px; font-weight: 700; color: #0F172A; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.dm-room-time { font-size: 11px; color: #94A3B8; flex-shrink: 0; }

	.dm-room-last {
		display: block;
		font-size: 13px;
		color: #64748B;
		margin-top: 4px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.dm-room-last.unread {
		color: #0F172A;
		font-weight: 600;
	}

	/* 私信聊天顶栏 */
	.dm-nav {
		height: 52px;
		padding: 0 14px;
		background-color: #FFFFFF;
		border-bottom: 1px solid #F1F5F9;
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-shrink: 0;
	}

	.dm-back-btn { width: 60px; }
	.dm-back-txt { font-size: 14px; font-weight: 600; color: #0F172A; }
	.dm-refresh-btn { width: 60px; text-align: right; }
	.dm-refresh-txt { font-size: 13px; color: #64748B; }
	.dm-nav-center { flex: 1; display: flex; justify-content: center; min-width: 0; }
	.dm-nav-user { display: flex; align-items: center; gap: 7px; max-width: 100%; }
	.dm-nav-title { font-size: 15.5px; font-weight: 700; color: #0F172A; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

	/* 陌生人私信安全守护轻卡片 + DEMO_USER 接入提示 */
	.dm-safety-card {
		margin: 12px 4px 8px;
		padding: 11px 13px;
		border-radius: 14px;
		background-color: #FFFFFF;
		border: 1px solid #E2E8F0;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
	}

	.dm-safety-head {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 4px;
	}

	.dm-safety-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: #F59E0B;
	}

	.dm-safety-title { font-size: 12px; font-weight: 700; color: #334155; }
	.dm-safety-body { display: block; font-size: 11.5px; color: #64748B; line-height: 1.55; }

	.dm-sys-pill {
		margin: 4px auto 8px;
		padding: 4px 12px;
		border-radius: 999px;
		background-color: #E2E8F0;
		align-self: center;
		text-align: center;
	}

	.dm-sys-pill-txt { font-size: 10.5px; color: #475569; font-weight: 600; }
	.dm-empty { padding: 36px 20px; }

	.sup-tag {
		font-size: 9px;
		font-weight: 700;
		color: #184A8C;
		background-color: #DBEAFE;
		border-radius: 999px;
		padding: 1px 6px;
		line-height: 1.4;
	}

	/* 精致同学名片操作抽屉（替换原生 ActionSheet） */
	.user-card-sheet {
		padding-top: 10px;
	}

	.sheet-handle {
		width: 36px;
		height: 4px;
		border-radius: 999px;
		background-color: #E2E8F0;
		margin: 0 auto 14px;
	}

	.uc-head {
		display: flex;
		align-items: center;
		gap: 13px;
		padding: 4px 4px 16px;
		border-bottom: 1px solid #F1F5F9;
		margin-bottom: 14px;
	}

	.uc-avatar {
		width: 52px;
		height: 52px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
	}

	.uc-avatar-txt { font-size: 20px; font-weight: 800; color: #FFFFFF; }
	.uc-info { flex: 1; min-width: 0; }
	.uc-name-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
	.uc-name { font-size: 16.5px; font-weight: 800; color: #0F172A; }
	.uc-sub { display: block; font-size: 12px; color: #94A3B8; margin-top: 3px; }

	.uc-primary-btn {
		height: 46px;
		border-radius: 999px;
		background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
		box-shadow: 0 6px 16px rgba(24, 74, 140, 0.24);
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 10px;
	}

	.uc-primary-txt { font-size: 15px; font-weight: 700; color: #FFFFFF; }

	.uc-secondary-btn {
		height: 42px;
		border-radius: 999px;
		background-color: #F1F5F9;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 10px;
	}

	.uc-secondary-txt { font-size: 14px; font-weight: 600; color: #1E293B; }

	.uc-admin-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 12px;
	}

	.uc-admin-chip {
		flex: 1;
		min-width: 44%;
		height: 38px;
		border-radius: 12px;
		background-color: #F8FAFC;
		border: 1px solid #E2E8F0;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.uc-admin-chip.danger {
		background-color: #FEF2F2;
		border-color: #FECACA;
	}

	.uc-admin-chip-txt { font-size: 12.5px; font-weight: 600; color: #334155; }
	.uc-admin-chip-txt.danger { color: #DC2626; }

	.uc-cancel-btn {
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.uc-cancel-txt { font-size: 14px; font-weight: 600; color: #94A3B8; }

	/* 底部抽屉弹层 */
	.modal-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(15, 23, 42, 0.45);
		z-index: 950;
		display: flex;
		align-items: flex-end;
	}

	.modal-sheet {
		width: 100%;
		background-color: #FFFFFF;
		border-radius: 24px 24px 0 0;
		padding: 18px 16px calc(env(safe-area-inset-bottom, 0px) + 16px);
		box-sizing: border-box;
		max-height: 86vh;
		display: flex;
		flex-direction: column;
	}

	.detail-sheet { height: 80vh; }
	.new-dm-sheet { height: 72vh; }

	.sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 12px;
		flex-shrink: 0;
	}

	.sheet-title { font-size: 16px; font-weight: 800; color: #0F172A; }
	.sheet-close { font-size: 13px; color: #64748B; font-weight: 600; padding: 4px 6px; }

	.compose-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 12px;
	}

	.compose-title-input {
		height: 40px;
		padding: 0 13px;
		border-radius: 12px;
		background-color: #F4F6FA;
		font-size: 14px;
		color: #0F172A;
		margin-bottom: 10px;
	}

	.compose-content-input {
		width: 100%;
		height: 120px;
		padding: 12px 13px;
		border-radius: 12px;
		background-color: #F4F6FA;
		font-size: 14px;
		line-height: 1.55;
		color: #0F172A;
		box-sizing: border-box;
	}

	/* 发帖图片选择区 */
	.compose-img-row {
		margin-top: 12px;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.compose-img-box {
		position: relative;
		width: 74px;
		height: 74px;
		border-radius: 12px;
		overflow: hidden;
		background-color: #F1F5F9;
	}

	.compose-img-thumb { width: 100%; height: 100%; display: block; }

	.compose-img-loading {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(15, 23, 42, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.compose-img-loading-txt { font-size: 10px; color: #FFFFFF; font-weight: 700; }

	.compose-img-del {
		position: absolute;
		top: 4px;
		right: 4px;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: rgba(15, 23, 42, 0.68);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.compose-img-del-txt { font-size: 12px; color: #FFFFFF; line-height: 1; font-weight: 700; }

	.compose-img-add {
		width: 74px;
		height: 74px;
		border-radius: 12px;
		border: 1.5px dashed #CBD5E1;
		background-color: #F8FAFC;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		box-sizing: border-box;
	}

	.compose-img-plus { font-size: 22px; color: #64748B; line-height: 1; }
	.compose-img-tip { font-size: 10px; color: #94A3B8; font-weight: 600; }

	.compose-foot {
		margin-top: 14px;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.compose-count { font-size: 12px; color: #94A3B8; }

	.compose-submit {
		padding: 9px 24px;
		border-radius: 999px;
		background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	}

	.compose-submit.disabled { opacity: 0.4; }
	.compose-submit-txt { font-size: 14px; font-weight: 700; color: #FFFFFF; }

	/* 帖子详情与可回复评论 */
	.detail-scroll { flex: 1; min-height: 0; }
	.detail-post-box { padding-bottom: 12px; border-bottom: 1px solid #F1F5F9; }
	.detail-content { white-space: pre-wrap; }

	.comments-head {
		padding: 12px 0 8px;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.comments-title { font-size: 13.5px; font-weight: 700; color: #1E293B; }
	.comments-tip { font-size: 11px; color: #94A3B8; }

	.comment-item {
		padding: 10px 0;
		border-bottom: 1px solid #F8FAFC;
		display: flex;
		align-items: flex-start;
		gap: 9px;
	}

	.comment-body { flex: 1; min-width: 0; }
	.comment-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
	.comment-author { font-size: 12px; font-weight: 700; color: #1E293B; }
	.comment-ops { display: flex; align-items: center; gap: 10px; }
	.comment-reply-btn { font-size: 11.5px; color: #184A8C; font-weight: 600; }
	.comment-del { font-size: 11.5px; color: #DC2626; }

	.comment-text-line { line-height: 1.55; }
	.reply-tag { font-size: 13px; font-weight: 700; color: #184A8C; }
	.comment-text { font-size: 13.5px; color: #334155; word-break: break-all; }

	.replying-bar {
		padding: 6px 12px;
		background-color: #EFF6FF;
		border-radius: 10px;
		margin-top: 8px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-shrink: 0;
	}

	.replying-txt { font-size: 12px; color: #184A8C; font-weight: 600; }
	.replying-cancel { font-size: 12px; color: #64748B; font-weight: 600; }

	.comment-input-bar {
		padding-top: 10px;
		border-top: 1px solid #F1F5F9;
		display: flex;
		align-items: center;
		gap: 8px;
		flex-shrink: 0;
	}

	.comment-input {
		flex: 1;
		height: 38px;
		padding: 0 14px;
		border-radius: 999px;
		background-color: #F4F6FA;
		font-size: 13.5px;
		color: #0F172A;
	}

	/* 新建私信弹窗 */
	.dm-search-row {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 10px;
		flex-shrink: 0;
	}

	.dm-search-input {
		flex: 1;
		height: 38px;
		padding: 0 14px;
		border-radius: 999px;
		background-color: #F4F6FA;
		font-size: 13.5px;
		color: #0F172A;
	}

	.dm-search-btn {
		height: 38px;
		padding: 0 16px;
		border-radius: 999px;
		background-color: #184A8C;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.dm-search-btn-txt { font-size: 13px; font-weight: 700; color: #FFFFFF; }

	.dm-direct-btn {
		padding: 10px 14px;
		border-radius: 12px;
		background-color: #EFF6FF;
		border: 1px solid #BFDBFE;
		margin-bottom: 10px;
		flex-shrink: 0;
	}

	.dm-direct-txt { font-size: 13px; font-weight: 700; color: #184A8C; }
	.dm-user-list { flex: 1; min-height: 0; }

	.dm-user-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 11px 4px;
		border-bottom: 1px solid #F1F5F9;
	}

	.dm-user-meta { flex: 1; min-width: 0; }
	.dm-user-name { display: block; font-size: 14px; font-weight: 700; color: #0F172A; }
	.dm-user-id { display: block; font-size: 11.5px; color: #94A3B8; margin-top: 2px; }
	.dm-user-go { font-size: 12.5px; font-weight: 700; color: #184A8C; }

	/* 自定义圆角底部操作抽屉（替换原生 ActionSheet） */
	.sheet-top-mask {
		z-index: 120;
	}

	.custom-action-sheet {
		padding: 10px 18px calc(18px + env(safe-area-inset-bottom));
		border-radius: 24px 24px 0 0;
	}

	.cas-head {
		padding: 4px 2px 12px;
	}

	.cas-title {
		display: block;
		font-size: 16px;
		font-weight: 700;
		color: #0F172A;
	}

	.cas-sub {
		display: block;
		margin-top: 3px;
		font-size: 12px;
		color: #94A3B8;
	}

	.cas-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-bottom: 12px;
	}

	.cas-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 13px 14px;
		border-radius: 16px;
		background-color: #F6F8FC;
		border: 1px solid #EEF2F7;
	}

	.cas-row:active {
		background-color: #EBF1FA;
	}

	.cas-row.danger {
		background-color: #FEF2F2;
		border-color: #FECACA;
	}

	.cas-ico-wrap {
		width: 40px;
		height: 40px;
		border-radius: 12px;
		background-color: #E8F0FE;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.cas-ico-wrap.danger {
		background-color: #FEE2E2;
	}

	.cas-ico {
		width: 21px;
		height: 21px;
	}

	.cas-txt-col {
		flex: 1;
		min-width: 0;
	}

	.cas-label {
		display: block;
		font-size: 14.5px;
		font-weight: 700;
		color: #0F172A;
	}

	.cas-label.danger {
		color: #DC2626;
	}

	.cas-desc {
		display: block;
		margin-top: 2px;
		font-size: 11.5px;
		color: #94A3B8;
	}

	.cas-arrow {
		font-size: 18px;
		color: #94A3B8;
		font-weight: 600;
	}

	.cas-arrow.danger {
		color: #F87171;
	}

	/* 自定义居中圆角确认弹窗（替换原生 Modal） */
	.confirm-mask {
		position: fixed;
		inset: 0;
		background-color: rgba(15, 23, 42, 0.44);
		z-index: 130;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 32px;
	}

	.confirm-card {
		width: 100%;
		max-width: 312px;
		background-color: #FFFFFF;
		border-radius: 22px;
		padding: 22px 20px 18px;
		box-shadow: 0 20px 48px rgba(15, 23, 42, 0.18);
		text-align: center;
	}

	.confirm-title {
		display: block;
		font-size: 16.5px;
		font-weight: 800;
		color: #0F172A;
	}

	.confirm-content {
		display: block;
		margin-top: 8px;
		font-size: 13.5px;
		line-height: 1.55;
		color: #64748B;
	}

	.confirm-actions {
		margin-top: 18px;
		display: flex;
		gap: 10px;
	}

	.confirm-btn {
		flex: 1;
		height: 42px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.confirm-btn.cancel {
		background-color: #F1F5F9;
	}

	.confirm-btn.ok {
		background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	}

	.confirm-btn.ok.danger {
		background: linear-gradient(135deg, #DC2626 0%, #EF4444 100%);
	}

	.confirm-btn-txt {
		font-size: 14px;
		font-weight: 700;
	}

	.confirm-btn-txt.cancel {
		color: #475569;
	}

	.confirm-btn-txt.ok {
		color: #FFFFFF;
	}

	/* 举报 / 拉黑安全风控样式 */
	.post-act-report {
		color: #94A3B8;
	}

	.uc-safety-row {
		display: flex;
		gap: 8px;
		margin-top: 10px;
	}

	.uc-safety-btn {
		flex: 1;
		height: 38px;
		border-radius: 12px;
		background-color: #F8FAFC;
		border: 1px solid #E2E8F0;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.uc-safety-btn.danger {
		background-color: #FEF2F2;
		border-color: #FECACA;
	}

	.uc-safety-txt {
		font-size: 13px;
		font-weight: 600;
		color: #475569;
	}

	.uc-safety-txt.danger {
		color: #DC2626;
	}

	.block-manage-bar {
		margin-bottom: 10px;
		padding: 9px 14px;
		border-radius: 12px;
		background-color: #FFFFFF;
		border: 1px solid #E2E8F0;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.block-manage-txt {
		font-size: 12.5px;
		font-weight: 600;
		color: #475569;
	}

	.report-sheet {
		padding: 10px 18px calc(18px + env(safe-area-inset-bottom));
		border-radius: 24px 24px 0 0;
	}

	.report-sub {
		display: block;
		font-size: 12px;
		color: #94A3B8;
		margin: 2px 0 12px;
	}

	.report-chip-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 12px;
	}

	.report-chip {
		padding: 8px 14px;
		border-radius: 999px;
		background-color: #F1F5F9;
		border: 1px solid #E2E8F0;
	}

	.report-chip.active {
		background-color: #EFF6FF;
		border-color: #184A8C;
	}

	.report-chip-txt {
		font-size: 13px;
		font-weight: 600;
		color: #334155;
	}

	.report-chip.active .report-chip-txt {
		color: #184A8C;
	}

	.report-detail-input {
		width: 100%;
		min-height: 76px;
		padding: 10px 12px;
		border-radius: 14px;
		background-color: #F8FAFC;
		border: 1px solid #E2E8F0;
		font-size: 13.5px;
		color: #0F172A;
		box-sizing: border-box;
		margin-bottom: 14px;
	}

	.report-submit-btn {
		height: 44px;
		border-radius: 999px;
		background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.report-submit-btn.disabled {
		opacity: 0.45;
	}

	.report-submit-txt {
		font-size: 14.5px;
		font-weight: 700;
		color: #FFFFFF;
	}

	.block-list-sheet {
		max-height: 68vh;
		padding: 10px 18px calc(18px + env(safe-area-inset-bottom));
		border-radius: 24px 24px 0 0;
		display: flex;
		flex-direction: column;
	}

	.block-scroll {
		flex: 1;
		min-height: 120px;
		max-height: 50vh;
	}

	.block-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 11px 4px;
		border-bottom: 1px solid #F1F5F9;
	}

	.block-row-meta {
		flex: 1;
		min-width: 0;
	}

	.block-row-name {
		display: block;
		font-size: 14px;
		font-weight: 700;
		color: #0F172A;
	}

	.block-row-time {
		display: block;
		font-size: 11.5px;
		color: #94A3B8;
		margin-top: 2px;
	}

	.block-unblock-btn {
		padding: 6px 14px;
		border-radius: 999px;
		background-color: #F1F5F9;
	}

	.block-unblock-txt {
		font-size: 12.5px;
		font-weight: 600;
		color: #334155;
	}
</style>
