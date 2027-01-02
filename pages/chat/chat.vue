<template>
	<view class="community-page">
		<view class="status-bar"></view>

		<!-- ===================== 全屏私信聊天视图（精致 1v1 视觉 + 20241252 接入与防骗安全守护） ===================== -->
		<view class="dm-room-wrap" v-if="activeDmRoom">
			<view class="dm-nav">
				<view class="dm-nav-icon-btn" @click="closeDmRoom">
					<image class="dm-nav-ico" :src="backSvg" mode="aspectFit"></image>
				</view>
				<view class="dm-nav-center" @click="isSuperAdmin && activeDmPeerIdsText ? copyTextValue(activeDmPeerIdsText, '已复制学号') : null">
					<view class="dm-nav-user">
						<view class="avatar-circle xxs" :style="{ background: avatarBg(activeDmRoom.title) }">
							<image v-if="resolveAvatar(activeDmRoom.avatarUrl)" class="avatar-photo" :src="resolveAvatar(activeDmRoom.avatarUrl)" mode="aspectFill" @error="onAvatarError(activeDmRoom.avatarUrl)"></image>
							<text v-else class="avatar-txt xxs">{{ avatarChar(activeDmRoom.title) }}</text>
						</view>
						<view class="dm-nav-meta">
							<view class="dm-nav-title-row">
								<text class="dm-nav-title">{{ activeDmRoom.title }}</text>
								<text class="dm-friend-pill" v-if="activeDmRoom.isFriend || isStuFriend(activeDmPeerId)">好友</text>
							</view>
							<text class="dm-nav-sub" v-if="isSuperAdmin && activeDmPeerIdsText">
								学号 {{ activeDmPeerIdsText }} · {{ activeDmRoom.isFrozen ? '已封禁' : ((activeDmRoom.isFriend || isStuFriend(activeDmPeerId)) ? '好友' : '临时会话') }}
							</text>
							<text class="dm-nav-sub" v-else>{{ activeDmRoom.isFrozen ? '该对话已被封禁' : ((activeDmRoom.isFriend || isStuFriend(activeDmPeerId)) ? '校园好友 · 安全守护中' : '临时会话 · 安全守护中') }}</text>
						</view>
					</view>
				</view>
				<view class="dm-nav-icon-btn" @click="openDmMoreSheet">
					<image class="dm-nav-ico" :src="moreSvg" mode="aspectFit"></image>
				</view>
			</view>

			<scroll-view
				scroll-y
				class="dm-scroll"
				:scroll-into-view="dmScrollToId"
				:scroll-with-animation="true"
			>
				<!-- 陌生人私信安全提醒 + 20241252 首次接入系统提示（精致轻卡片，随聊天自然上滚） -->
				<view class="dm-safety-card">
					<view class="dm-safety-head">
						<image class="dm-safety-ico" :src="shieldSvg" mode="aspectFit"></image>
						<text class="dm-safety-title">校园私信安全提醒</text>
					</view>
					<text class="dm-safety-body">
						请警惕网络诈骗、转账借钱、刷单兼职及站外引流；严禁发送色情低俗、涉政敏感、暴恐或违法违规内容，请文明理性交流。
					</text>
				</view>

				<view class="dm-sys-pill" v-if="selfStuId !== '20241252'">
					<text class="dm-sys-pill-txt">安全守护账号 20241252 已接入本次对话</text>
				</view>

				<!-- 陌生人防骚扰提示条（区分发送方 3 条限流 / 接收方一键拉黑） -->
				<view
					class="dm-stranger-bar"
					:class="{ 'is-incoming': dmQuota.peerSentCount > 0 && dmQuota.mySentCount === 0 }"
					v-if="activeDmPeerId && activeDmPeerId !== '20241252' && !dmQuota.isFriend && !isStuFriend(activeDmPeerId)"
				>
					<view class="dm-stranger-left">
						<text class="dm-stranger-txt" v-if="dmQuota.peerSentCount > 0 && dmQuota.mySentCount === 0">
							对方正在向你打招呼 · 回复即畅聊，不想被打扰可一键拉黑
						</text>
						<view class="dm-quota-row" v-else-if="!dmQuota.peerReplied">
							<view class="dm-quota-dots">
								<view
									v-for="idx in dmQuota.maxBeforeReply"
									:key="idx"
									class="dm-quota-dot"
									:class="{ active: idx <= dmQuota.remaining }"
								></view>
							</view>
							<text class="dm-stranger-txt">对方回复前还可发 {{ dmQuota.remaining }} 条 · 回复后自动畅聊</text>
						</view>
						<text class="dm-stranger-txt" v-else>常联系可加为好友，头像常驻私信页顶部</text>
					</view>
					<view class="dm-stranger-acts">
						<view
							class="dm-stranger-block-btn"
							v-if="dmQuota.peerSentCount > 0 && dmQuota.mySentCount === 0"
							@click="confirmToggleBlock(activeDmPeerId, activeDmRoom.title || activeDmPeerId)"
						>
							<text class="dm-stranger-block-txt">拉黑</text>
						</view>
						<view
							class="dm-stranger-btn"
							:class="{ sent: isFriendReqSent(activeDmPeerId) }"
							@click="openFriendReqModal({ stuId: activeDmPeerId, userName: activeDmRoom.title })"
						>
							<text class="dm-stranger-btn-txt" :class="{ sent: isFriendReqSent(activeDmPeerId) }">
								{{ isFriendReqSent(activeDmPeerId) ? '已申请' : '+ 好友' }}
							</text>
						</view>
					</view>
				</view>

				<view class="empty dm-empty" v-if="!dmMessages.length && !dmLoading">
					<view class="empty-medallion sm">
						<image class="empty-medallion-ico sm" :src="emptyDmSvg" mode="aspectFit"></image>
					</view>
					<text class="empty-desc">打个招呼开始对话吧</text>
				</view>

				<view
					v-for="m in dmMessages"
					:key="m.id"
					:id="'dm-' + m.id"
					class="chat-item"
					:class="{ own: m.isOwn, revoked: m.revoked }"
				>
					<view class="revoked-tip" v-if="m.revoked">
						<text class="revoked-text">{{ m.revokedText || '该消息已撤回' }}</text>
					</view>

					<block v-else>
						<view
							class="avatar-circle"
							v-if="!m.isOwn"
							:style="{ background: avatarBg(m.stuId || m.userName) }"
						>
							<image v-if="resolveAvatar(m.avatarUrl)" class="avatar-photo" :src="resolveAvatar(m.avatarUrl)" mode="aspectFill" @error="onAvatarError(m.avatarUrl)"></image>
							<text v-else class="avatar-txt">{{ avatarChar(m.userName || m.displayName) }}</text>
						</view>

						<view class="chat-content-col" :class="{ own: m.isOwn }">
							<view class="msg-meta" :class="{ own: m.isOwn }">
								<text class="sup-tag" v-if="m.isSupervisor">官方守护</text>
								<text class="msg-name" v-if="!m.isOwn">{{ m.userName || m.displayName || '同学' }}</text>
								<text class="msg-time">{{ shortTime(m.createdAt) }}</text>
							</view>
							<view class="msg-img-wrap" v-if="m.imageUrl" @click="previewImages([m.imageUrl], 0)" @longpress="onLongPressDmMsg(m)">
								<image class="msg-img" :src="m.imageUrl" mode="widthFix"></image>
							</view>
							<view class="msg-bubble" v-if="m.content" :class="{ own: m.isOwn }" @longpress="onLongPressDmMsg(m)">
								<text class="msg-text" :class="{ own: m.isOwn }">{{ m.content }}</text>
							</view>
						</view>

						<view
							class="avatar-circle"
							v-if="m.isOwn"
							:style="{ background: avatarBg(selfStuId || 'me') }"
						>
							<image v-if="resolveAvatar(m.avatarUrl, selfAvatar)" class="avatar-photo" :src="resolveAvatar(m.avatarUrl, selfAvatar)" mode="aspectFill" @error="onAvatarError(resolveAvatar(m.avatarUrl, selfAvatar), true)"></image>
							<text v-else class="avatar-txt">{{ avatarChar(selfUserName || m.userName || '我') }}</text>
						</view>
					</block>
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

		<!-- ===================== 社区主视图（极简苹果风顶栏 + 原生横滑 广场 / 热聊 / 私信） ===================== -->
		<view class="main-shell" v-else>
			<view class="hero-header">
				<view class="hero-tabs">
					<view
						class="hero-tab"
						:class="{ active: activeSubTab === 'posts' }"
						@click="switchSubTab('posts')"
					>
						<text class="hero-tab-txt">广场</text>
					</view>
					<view
						class="hero-tab"
						:class="{ active: activeSubTab === 'chat' }"
						@click="switchSubTab('chat')"
					>
						<text class="hero-tab-txt">热聊</text>
					</view>
					<view
						class="hero-tab"
						:class="{ active: activeSubTab === 'dm' }"
						@click="switchSubTab('dm')"
					>
						<text class="hero-tab-txt">私信</text>
						<view class="seg-badge" v-if="(dmTotalUnread + friendPendingIncoming.length) > 0">
							<text class="seg-badge-txt">{{ (dmTotalUnread + friendPendingIncoming.length) > 99 ? '99+' : (dmTotalUnread + friendPendingIncoming.length) }}</text>
						</view>
					</view>
					<view
						class="hero-tab-bar"
						:style="{ transform: 'translate3d(' + (activeSubTabIndex * 66) + 'px, 0, 0)' }"
					></view>
				</view>

				<view class="hero-actions">
					<!-- 互动提醒（赞/评论/回复） -->
					<view
						class="hero-ico-btn inbox-btn"
						v-if="selfStuId"
						@click="openNotifModal"
					>
						<image class="hero-ico" :src="bellSvg" mode="aspectFit"></image>
						<view class="inbox-badge" v-if="notifUnreadCount > 0">
							<text class="inbox-badge-txt">{{ notifUnreadCount > 99 ? '99+' : notifUnreadCount }}</text>
						</view>
					</view>
					<!-- 仅管理员可见：管理员信箱（处理违规帖子、热聊发言与评论举报） -->
					<view
						class="hero-ico-btn inbox-btn"
						v-if="isAdminUser"
						@click="openAdminInbox"
					>
						<image class="hero-ico" :src="inboxSvg" mode="aspectFit"></image>
						<view class="inbox-badge" v-if="adminInboxOpenCount > 0">
							<text class="inbox-badge-txt">{{ adminInboxOpenCount > 99 ? '99+' : adminInboxOpenCount }}</text>
						</view>
					</view>
					<view
						class="hero-ico-btn"
						:class="{ active: showPostSearch }"
						v-if="activeSubTab === 'posts'"
						@click="togglePostSearch"
					>
						<image class="hero-ico" :src="searchSvg" mode="aspectFit"></image>
					</view>
					<view class="hero-live-pill" v-else-if="activeSubTab === 'chat'" @click="refreshAll">
						<view class="group-dot"></view>
						<text class="hero-live-txt">{{ loading ? '同步中' : '刷新' }}</text>
					</view>
					<view class="hero-ico-btn" v-else @click="openNewDmModal">
						<image class="hero-ico" :src="userPlusDarkSvg" mode="aspectFit"></image>
					</view>
				</view>
			</view>

			<!-- 原生级跟手左右滑动容器：广场(0) ↔ 热聊(1) ↔ 私信(2) -->
			<swiper
				class="sub-swiper"
				:current="activeSubTabIndex"
				:duration="260"
				@change="onSubSwiperChange"
			>
				<!-- ==================== 1. 校园发帖广场 ==================== -->
				<swiper-item class="sub-swiper-item">
					<view class="sub-body">
						<!-- 可展开实时搜索栏 -->
						<view class="plaza-search-wrap" v-if="showPostSearch">
							<view class="plaza-search-box">
								<image class="plaza-search-ico" :src="searchSvg" mode="aspectFit"></image>
								<input
									class="plaza-search-input"
									v-model="postSearchQuery"
									placeholder="搜索帖子标题、内容或同学…"
									confirm-type="search"
								/>
								<text class="plaza-search-clear" v-if="postSearchQuery" @click="postSearchQuery = ''">清除</text>
							</view>
						</view>

						<!-- 分类筛选胶囊栏（阻止横向手势穿透外层 swiper） -->
						<view @touchstart.stop @touchmove.stop>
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
						</view>

						<scroll-view
							scroll-y
							class="feed-scroll"
							:refresher-enabled="true"
							:refresher-triggered="postsRefreshing"
							refresher-background="transparent"
							@refresherrefresh="onPullRefreshPosts"
							@scrolltolower="loadMorePosts"
						>
							<!-- 极简排序切换条（置顶优先 · 活跃热帖自动上浮 · 我的 · 收藏） -->
							<view class="feed-sort-row">
								<text class="feed-sort-hint">{{ postSort === 'fav' ? '我收藏的校园帖子' : (postSort === 'mine' ? '我发布过的校园帖子' : (postSort === 'smart' ? '置顶与活跃热帖优先' : (postSort === 'hot' ? '按点赞与评论热度排行' : '按最新发布时间排序'))) }}</text>
								<view class="feed-sort-tabs">
									<text
										class="feed-sort-tab"
										:class="{ active: postSort === 'smart' }"
										@click="selectPostSort('smart')"
									>综合</text>
									<text class="feed-sort-sep">·</text>
									<text
										class="feed-sort-tab"
										:class="{ active: postSort === 'latest' }"
										@click="selectPostSort('latest')"
									>最新</text>
									<text class="feed-sort-sep">·</text>
									<text
										class="feed-sort-tab"
										:class="{ active: postSort === 'hot' }"
										@click="selectPostSort('hot')"
									>热榜</text>
									<text class="feed-sort-sep">·</text>
									<text
										class="feed-sort-tab"
										:class="{ active: postSort === 'mine' }"
										@click="selectPostSort('mine')"
									>我的</text>
									<text class="feed-sort-sep">·</text>
									<text
										class="feed-sort-tab"
										:class="{ active: postSort === 'fav' }"
										@click="selectPostSort('fav')"
									>收藏</text>
								</view>
							</view>

							<!-- 骨架屏加载态 -->
							<view v-if="postsLoading && !posts.length" class="skel-list">
								<view class="skel-card" v-for="n in 3" :key="n">
									<view class="skel-head">
										<view class="skel-avatar skel-shimmer"></view>
										<view class="skel-meta">
											<view class="skel-line w-40 skel-shimmer"></view>
											<view class="skel-line w-25 skel-shimmer"></view>
										</view>
									</view>
									<view class="skel-line w-85 skel-shimmer"></view>
									<view class="skel-line w-65 skel-shimmer"></view>
								</view>
							</view>

							<view class="empty" v-else-if="!displayedPosts.length && !postsLoading">
								<view class="empty-medallion">
									<image class="empty-medallion-ico" :src="emptyPostSvg" mode="aspectFit"></image>
								</view>
								<text class="empty-title">{{ postSearchQuery.trim() ? '未找到相关帖子' : (postSort === 'fav' ? '还没有收藏帖子' : (postSort === 'mine' ? '还没有发布过帖子' : '广场还没有帖子')) }}</text>
								<text class="empty-desc">{{ postSearchQuery.trim() ? '换个关键词试试看吧' : (postSort === 'fav' ? '看到实用资料、攻略或感兴趣的闲置，点收藏就能随时回看' : '分享校园新鲜事、学习求助、失物招领或闲置好物') }}</text>
								<view class="empty-cta-btn" v-if="!postSearchQuery.trim() && postSort !== 'fav'" @click="openComposeModal(false)">
									<text class="empty-cta-txt">+ 发布第一条帖子</text>
								</view>
							</view>

								<view
									class="post-card"
									:class="{ 'is-pinned-card': p.isPinned }"
									v-for="(p, pIdx) in displayedPosts"
									:key="p.id"
									@click="onTapPostCard(p)"
								>
									<!-- 双击卡片红心绽放动效 -->
									<view class="card-burst-overlay" v-if="burstHeartPostId === p.id">
										<image class="card-burst-heart" :src="bigHeartSvg" mode="aspectFit"></image>
									</view>

								<view class="post-head">
									<view class="post-author-wrap">
										<view
											class="avatar-circle sm"
											:class="{ 'is-anon-avatar': p.isAnonymous }"
											:style="{ background: p.isAnonymous ? anonAvatarBg : avatarBg(p.stuId || p.displayName) }"
											@click.stop="onTapPostAuthor(p)"
										>
											<image v-if="p.isAnonymous" class="avatar-mask-ico sm" :src="maskLightSvg" mode="aspectFit"></image>
											<image v-else-if="resolveAvatar(p.avatarUrl, p.isOwn ? selfAvatar : '')" class="avatar-photo" :src="resolveAvatar(p.avatarUrl, p.isOwn ? selfAvatar : '')" mode="aspectFill" @error="onAvatarError(resolveAvatar(p.avatarUrl, p.isOwn ? selfAvatar : ''), p.isOwn)"></image>
											<text v-else class="avatar-txt sm">{{ avatarChar(p.userName || p.displayName) }}</text>
										</view>
										<view class="post-author-meta">
											<view class="post-author-row post-author-row-single">
												<text class="pin-post-badge" v-if="p.isPinned">置顶</text>
												<text class="post-author" :class="{ 'is-anon': p.isAnonymous }">{{ p.displayName || '匿名同学' }}</text>
												<text class="anon-post-badge" v-if="p.isAnonymous">匿名</text>
												<text class="super-admin-badge" v-if="!p.isAnonymous && p.senderRole === 'super'">超管</text>
												<text class="admin-badge" v-else-if="!p.isAnonymous && p.senderIsAdmin">管理员</text>
												<view class="hot-post-badge" v-if="p.isHot">
													<image class="hot-badge-ico" :src="flameSvg" mode="aspectFit"></image>
													<text class="hot-badge-txt">热帖</text>
												</view>
											</view>
											<view class="post-meta-sub">
												<text class="post-time">{{ shortDateTime(p.createdAt) }}</text>
												<text class="audit-real-badge" v-if="p.isAnonymous && p.realDisplayName">溯源·{{ p.realDisplayName }}{{ p.realStuId ? ('(' + p.realStuId + ')') : '' }}</text>
											</view>
										</view>
									</view>

									<view class="post-head-right" @click.stop>
										<text class="post-tag-pill" :class="postTagClass(p.tag)">{{ p.tag }}</text>
										<view class="post-more-btn" @click="openPostMoreSheet(p)">
											<image class="post-more-ico" :src="moreSvg" mode="aspectFit"></image>
										</view>
									</view>
								</view>

								<view class="post-title" :class="{ 'is-resolved': p.isResolved }" v-if="p.title">
									<text class="resolved-inline-badge" v-if="p.isResolved">✓ {{ resolvedBadgeText(p.tag) }}</text>
									<text>{{ p.title }}</text>
								</view>
								<view class="post-content" :class="{ 'is-resolved': p.isResolved }" v-if="stripPostLocation(p.content)">
									<text class="resolved-inline-badge" v-if="p.isResolved && !p.title">✓ {{ resolvedBadgeText(p.tag) }}</text>
									<text>{{ stripPostLocation(p.content) }}</text>
								</view>

								<!-- 关联校园地点定位胶囊（点击直达 3D 校园地图） -->
								<view
									class="post-loc-pill"
									v-if="extractPostLocation(p)"
									@click.stop="openPostLocationOnMap(extractPostLocation(p))"
								>
									<text class="post-loc-txt">📍 {{ extractPostLocation(p) }} · 地图查看 ›</text>
								</view>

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
									<view
										class="post-act pill"
										:class="{ liked: p.liked, 'like-pop': likedAnimId === p.id }"
										@click="handleLikePost(p)"
									>
										<image class="post-act-ico" :src="p.liked ? heartActiveSvg : heartSvg" mode="aspectFit"></image>
										<text class="post-act-txt">{{ p.likeCount || '赞' }}</text>
									</view>
									<view class="post-act pill" @click="openPostDetail(p)">
										<image class="post-act-ico" :src="commentSvg" mode="aspectFit"></image>
										<text class="post-act-txt">{{ p.commentCount || '评论' }}</text>
									</view>
									<view
										class="post-act pill"
										:class="{ favorited: p.favorited }"
										@click="handleFavoritePost(p)"
									>
										<image class="post-act-ico" :src="p.favorited ? starActiveSvg : starSvg" mode="aspectFit"></image>
										<text class="post-act-txt">{{ p.favCount || '收藏' }}</text>
									</view>
									<view
										class="post-act pill dm-pill"
										v-if="!p.isOwn && !p.isResolved && p.stuId && p.stuId !== selfStuId"
										@click="startDmWithUser(p.stuId, p.userName || p.displayName)"
									>
										<image class="post-act-ico" :src="dmDarkIcoSvg" mode="aspectFit"></image>
										<text class="post-act-txt post-act-dm">私信</text>
									</view>
								</view>
							</view>

							<view class="tip" v-if="postsLoading && posts.length > 0">
								<text class="tip-text">加载更多中…</text>
							</view>
							<view class="tip" v-else-if="postsNoMore && displayedPosts.length > 0">
								<text class="tip-text">— 已经到底啦 —</text>
							</view>
							<view class="dock-spacer"></view>
						</scroll-view>
					</view>
				</swiper-item>

				<!-- ==================== 2. 航职校园热聊厅 ==================== -->
				<swiper-item class="sub-swiper-item">
					<view class="sub-body">
						<!-- 可收放校园热聊安全提醒条 -->
						<view class="chat-safety-strip" :class="{ expanded: chatSafetyExpanded }" @click="chatSafetyExpanded = !chatSafetyExpanded">
							<view class="chat-safety-row">
								<image class="dm-safety-ico" :src="shieldDarkSvg" mode="aspectFit"></image>
								<text class="chat-safety-brief">航职热聊厅 · 全校公开交流，请防范诈骗与违规内容</text>
								<text class="chat-safety-toggle">{{ chatSafetyExpanded ? '收起' : '详情' }}</text>
							</view>
							<text class="chat-safety-full" v-if="chatSafetyExpanded">
								请警惕网络诈骗、转账借钱、刷单兼职及站外引流；严禁发布色情低俗、涉政敏感、暴恐及违法违规内容，点头像可发起私信，管理员实时巡查维护。
							</text>
						</view>

						<view class="chat-scroll-stage">
							<scroll-view
								scroll-y
								class="chat-scroll"
								:scroll-into-view="scrollToId"
								:scroll-with-animation="true"
								:lower-threshold="60"
								@scroll="onChatScroll"
								@scrolltolower="onChatReachBottom"
								@scrolltoupper="loadMore"
							>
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
								:class="{ own: m.isOwn, revoked: m.revoked, 'is-highlighted': highlightMsgId === m.id }"
							>
								<view class="revoked-tip" v-if="m.revoked">
									<text class="revoked-text">{{ m.revokedText || m.content || '该消息已被管理员撤回' }}</text>
								</view>

								<block v-else>
									<view
										class="avatar-circle"
										:class="{ 'is-anon-avatar': m.isAnonymous }"
										v-if="!m.isOwn"
										:style="{ background: m.isAnonymous ? anonAvatarBg : avatarBg(m.stuId || m.displayName) }"
										@click.stop="onTapChatUser(m)"
										@longpress.stop="onLongPressName(m)"
									>
										<image v-if="m.isAnonymous" class="avatar-mask-ico" :src="maskLightSvg" mode="aspectFit"></image>
										<image v-else-if="resolveAvatar(m.avatarUrl)" class="avatar-photo" :src="resolveAvatar(m.avatarUrl)" mode="aspectFill" @error="onAvatarError(m.avatarUrl)"></image>
										<text v-else class="avatar-txt">{{ avatarChar(m.userName || m.displayName) }}</text>
									</view>

									<view class="chat-content-col" :class="{ own: m.isOwn }">
										<view class="msg-meta" :class="{ own: m.isOwn }">
											<text class="anon-mini-badge" v-if="m.isAnonymous">匿名</text>
											<text class="super-admin-badge" v-if="!m.isAnonymous && m.senderRole === 'super'">超管</text>
											<text class="admin-badge" v-else-if="!m.isAnonymous && m.senderIsAdmin">管理员</text>
											<text class="demo-badge" v-if="!m.isAnonymous && m.senderIsDemo">演示</text>
											<text
												class="msg-name"
												:class="{ 'admin-name': !m.isAnonymous && m.senderIsAdmin, 'anon-name': m.isAnonymous }"
												@click.stop="onTapChatUser(m)"
												@longpress.stop="onLongPressName(m)"
											>{{ m.displayName || m.userName || '匿名同学' }}</text>
											<text class="audit-real-badge" v-if="m.isAnonymous && m.realDisplayName">溯源·{{ m.realDisplayName }}{{ m.realStuId ? ('(' + m.realStuId + ')') : '' }}</text>
											<text class="msg-time">{{ shortTime(m.createdAt) }}</text>
										</view>
										<view
											class="msg-quote-box solo"
											v-if="m.quotePreview && !m.content"
											@click.stop="jumpToQuotedMessage(m)"
											@longpress="onLongPress(m)"
										>
											<text class="msg-quote-author">{{ m.quoteAuthor || '引用' }}</text>
											<text class="msg-quote-preview">{{ m.quotePreview }}</text>
										</view>
										<view
											class="msg-img-wrap"
											v-if="m.imageUrl"
											@click="previewImages([m.imageUrl], 0)"
											@longpress="onLongPress(m)"
										>
											<image class="msg-img" :src="m.imageUrl" mode="widthFix"></image>
										</view>
										<view
											class="msg-bubble"
											v-if="m.content"
											:class="{ own: m.isOwn, 'anon-bubble': m.isAnonymous && !m.isOwn, 'anon-own-bubble': m.isAnonymous && m.isOwn }"
											@longpress="onLongPress(m)"
										>
											<view
												class="msg-quote-box"
												:class="{ own: m.isOwn, 'anon-own': m.isOwn && m.isAnonymous, 'anon-other': !m.isOwn && m.isAnonymous }"
												v-if="m.quotePreview"
												@click.stop="jumpToQuotedMessage(m)"
											>
												<text class="msg-quote-author" :class="{ own: m.isOwn }">{{ m.quoteAuthor || '引用' }}</text>
												<text class="msg-quote-preview" :class="{ own: m.isOwn }">{{ m.quotePreview }}</text>
											</view>
											<text class="msg-text" :class="{ own: m.isOwn }">{{ m.content }}</text>
										</view>
									</view>

									<view
										class="avatar-circle"
										:class="{ 'is-anon-avatar': m.isAnonymous }"
										v-if="m.isOwn"
										:style="{ background: m.isAnonymous ? anonAvatarBg : avatarBg(selfStuId || 'me') }"
									>
										<image v-if="m.isAnonymous" class="avatar-mask-ico" :src="maskLightSvg" mode="aspectFit"></image>
										<image v-else-if="resolveAvatar(m.avatarUrl, selfAvatar)" class="avatar-photo" :src="resolveAvatar(m.avatarUrl, selfAvatar)" mode="aspectFill" @error="onAvatarError(resolveAvatar(m.avatarUrl, selfAvatar), true)"></image>
										<text v-else class="avatar-txt">{{ avatarChar(selfUserName || m.userName || '我') }}</text>
									</view>
								</block>
							</view>
							<view class="chat-bottom-space"></view>
							</scroll-view>

							<!-- 上翻历史消息时浮出的「回到底部 / 有 N 条新消息」胶囊 -->
							<view
								class="chat-jump-pill"
								:class="{ 'has-new': chatUnreadNewCount > 0 }"
								v-if="!chatAtBottom || chatUnreadNewCount > 0"
								@click="jumpChatToBottom"
							>
								<view class="chat-jump-dot" v-if="chatUnreadNewCount > 0"></view>
								<text class="chat-jump-txt" :class="{ 'has-new': chatUnreadNewCount > 0 }">
									{{ chatUnreadNewCount > 0 ? ('有 ' + chatUnreadNewCount + ' 条新消息 ↓') : '回到底部 ↓' }}
								</text>
							</view>
						</view>

						<view class="mute-bar" v-if="muteInfo.muted">
							<text class="mute-text">{{ muteInfo.text }}</text>
						</view>

						<!-- 热聊匿名状态悬浮条 -->
						<view class="anon-live-banner" v-if="chatAnon && !muteInfo.muted" @click="toggleChatAnon">
							<view class="anon-live-dot"></view>
							<image class="anon-live-ico" :src="maskLightSvg" mode="aspectFit"></image>
							<text class="anon-live-txt">匿名发言已开启 · 前台隐藏真实身份</text>
							<text class="anon-live-exit">关闭</text>
						</view>

						<!-- 引用回复预览条 -->
						<view class="chat-quote-bar" :class="{ 'is-anon': chatAnon }" v-if="chatQuote && !muteInfo.muted">
							<view class="chat-quote-bar-accent" :class="{ 'is-anon': chatAnon }"></view>
							<view class="chat-quote-bar-body">
								<text class="chat-quote-bar-author" :class="{ 'is-anon': chatAnon }">回复 {{ chatQuote.author }}</text>
								<text class="chat-quote-bar-text" :class="{ 'is-anon': chatAnon }">{{ chatQuote.preview }}</text>
							</view>
							<view class="chat-quote-bar-close" :class="{ 'is-anon': chatAnon }" @click="clearChatQuote">
								<text class="chat-quote-bar-close-txt" :class="{ 'is-anon': chatAnon }">×</text>
							</view>
						</view>

						<view class="chat-input-dock" :class="{ 'is-kb': isChatInputFocused, 'is-anon': chatAnon }">
							<view
								class="anon-dock-btn"
								:class="{ active: chatAnon, disabled: sending || muteInfo.muted }"
								@click="toggleChatAnon"
							>
								<image class="anon-dock-ico" :src="chatAnon ? maskLightSvg : maskSvg" mode="aspectFit"></image>
							</view>
							<view class="img-pick-btn" :class="{ disabled: sending || muteInfo.muted, 'is-dark': chatAnon }" @click="pickAndSendChatImage">
								<image class="img-pick-ico" :src="chatAnon ? photoLightSvg : photoBtnSvg" mode="aspectFit"></image>
							</view>
							<textarea
								class="input-box"
								:class="{ 'is-anon': chatAnon }"
								v-model="draft"
								:placeholder="muteInfo.muted ? '禁言期间无法发言' : (chatAnon ? '正在匿名发言…' : '在热聊厅里说点什么…')"
								:placeholder-style="chatAnon ? 'color: rgba(203, 213, 225, 0.65);' : ''"
								:maxlength="300"
								:auto-height="true"
								:adjust-position="true"
								:disabled="muteInfo.muted"
								confirm-type="send"
								@focus="isChatInputFocused = true"
								@blur="isChatInputFocused = false"
							/>
							<view class="send-btn" :class="{ disabled: sending || !draftText || muteInfo.muted, 'is-anon': chatAnon }" @click="submit">
								<text class="send-text">{{ sending ? '…' : (chatAnon ? '匿名发' : '发送') }}</text>
							</view>
						</view>
					</view>
				</swiper-item>

				<!-- ==================== 3. 私信列表（极简清爽 1v1 视觉） ==================== -->
				<swiper-item class="sub-swiper-item">
					<view class="sub-body">
						<scroll-view
							scroll-y
							class="feed-scroll"
							:refresher-enabled="true"
							:refresher-triggered="dmRefreshing"
							refresher-background="transparent"
							@refresherrefresh="onPullRefreshDm"
						>
							<!-- 顶部常驻圆角搜索框：知道姓名或学号，一点即搜发起私信或加好友 -->
							<view class="dm-top-search-box" v-if="selfStuId" @click="openNewDmModal">
								<image class="dm-top-search-ico" :src="searchSvg" mode="aspectFit"></image>
								<text class="dm-top-search-ph">搜索同学姓名或学号，快速发起私信...</text>
							</view>

							<!-- 有好友或新朋友申请时展示横向校园好友头像圈（点头像秒开聊，长按管理） -->
							<view
								class="friends-rail-wrap"
								v-if="selfStuId && (friendsList.length > 0 || friendPendingIncoming.length > 0 || friendPendingOutgoing.length > 0)"
							>
								<scroll-view scroll-x class="friends-rail-scroll" :show-scrollbar="false">
									<view class="friends-rail-row">
										<!-- 最左侧：+ 加好友虚线圆 -->
										<view class="frail-item" @click="openNewDmModal">
											<view class="frail-ring add">
												<image class="frail-add-ico" :src="userPlusDarkSvg" mode="aspectFit"></image>
											</view>
											<text class="frail-name add">加好友</text>
										</view>

										<!-- 有新朋友申请或待通过时展示红点头像圈 -->
										<view
											class="frail-item"
											v-if="friendPendingIncoming.length > 0 || friendPendingOutgoing.length > 0"
											@click="toggleInlineRequests"
										>
											<view class="frail-ring req">
												<image class="frail-add-ico" :src="userPlusAmberSvg" mode="aspectFit"></image>
												<view class="frail-red-dot" v-if="friendPendingIncoming.length > 0">
													<text class="frail-red-txt">{{ friendPendingIncoming.length > 99 ? '99+' : friendPendingIncoming.length }}</text>
												</view>
											</view>
											<text class="frail-name req">新朋友</text>
										</view>

										<!-- 已加校园好友圆形头像列表：单击秒开聊，长按删好友 -->
										<view
											class="frail-item"
											v-for="f in friendsList"
											:key="f.stuId"
											@click="startDmWithUser(f.stuId, f.userName)"
											@longpress="onLongPressFriendAvatar(f)"
										>
											<view class="frail-ring friend">
												<view class="frail-avatar-inner" :style="{ background: avatarBg(f.stuId || f.userName) }">
													<image v-if="resolveAvatar(f.avatarUrl)" class="avatar-photo" :src="resolveAvatar(f.avatarUrl)" mode="aspectFill" @error="onAvatarError(f.avatarUrl)"></image>
													<text v-else class="frail-avatar-txt">{{ avatarChar(f.userName || f.stuId) }}</text>
												</view>
											</view>
											<text class="frail-name">{{ f.userName || f.displayName }}</text>
										</view>
									</view>
								</scroll-view>
							</view>

							<!-- 页内直出「新朋友申请」卡片：无需弹层，一键同意 / 忽略 -->
							<view
								class="inline-req-card"
								v-if="selfStuId && (friendPendingIncoming.length > 0 || (showInlineOutgoing && friendPendingOutgoing.length > 0))"
							>
								<view class="inline-req-head">
									<text class="inline-req-title">新朋友验证</text>
									<text class="inline-req-count" v-if="friendPendingIncoming.length">{{ friendPendingIncoming.length }} 条待处理</text>
								</view>
								<view class="inline-req-row" v-for="rq in friendPendingIncoming" :key="'in-' + rq.id">
									<view class="avatar-circle sm" :style="{ background: avatarBg(rq.fromStuId || rq.fromName) }">
										<image v-if="resolveAvatar(rq.fromAvatar)" class="avatar-photo" :src="resolveAvatar(rq.fromAvatar)" mode="aspectFill" @error="onAvatarError(rq.fromAvatar)"></image>
										<text v-else class="avatar-txt sm">{{ avatarChar(rq.fromName || rq.fromStuId) }}</text>
									</view>
									<view class="friend-meta">
										<text class="friend-name">{{ rq.fromDisplay || rq.fromName }}</text>
										<text class="friend-sub">{{ rq.note || '请求添加你为校园好友' }}</text>
									</view>
									<view class="friend-acts">
										<view class="u-del-btn" @click="handleRespondFriendReq(rq, 'reject')">
											<text class="u-del-txt">忽略</text>
										</view>
										<view class="u-accept-btn" @click="handleRespondFriendReq(rq, 'accept')">
											<text class="u-accept-txt">同意</text>
										</view>
									</view>
								</view>
								<view class="inline-req-row" v-if="showInlineOutgoing" v-for="rq in friendPendingOutgoing" :key="'out-' + rq.id">
									<view class="avatar-circle sm" :style="{ background: avatarBg(rq.toStuId || rq.toName) }">
										<image v-if="resolveAvatar(rq.toAvatar)" class="avatar-photo" :src="resolveAvatar(rq.toAvatar)" mode="aspectFill" @error="onAvatarError(rq.toAvatar)"></image>
										<text v-else class="avatar-txt sm">{{ avatarChar(rq.toName || rq.toStuId) }}</text>
									</view>
									<view class="friend-meta">
										<text class="friend-name">{{ rq.toDisplay || rq.toName }}</text>
										<text class="friend-sub">已发出好友申请，等待对方通过</text>
									</view>
									<text class="u-pending-tag">待通过</text>
								</view>
							</view>

							<view class="dm-section-label-row" v-if="selfStuId && dmRooms.length">
								<text class="dm-section-label">私信消息</text>
								<text class="dm-section-count">{{ dmRooms.length }} 个会话</text>
							</view>

							<view class="block-manage-bar" v-if="blockedList.length" @click="showBlockListModal = true">
								<image class="block-manage-ico" :src="shieldSvg" mode="aspectFit"></image>
								<text class="block-manage-txt">已屏蔽 {{ blockedList.length }} 位用户 · 管理屏蔽名单 ›</text>
							</view>

							<view class="empty" v-if="!selfStuId">
								<view class="empty-medallion">
									<image class="empty-medallion-ico" :src="emptyDmSvg" mode="aspectFit"></image>
								</view>
								<text class="empty-title">请先登录校园账号</text>
								<text class="empty-desc">登录后即可向同学发起 1v1 私信</text>
							</view>

							<view class="empty" v-else-if="!dmRooms.length && !dmRoomsLoading">
								<view class="empty-medallion">
									<image class="empty-medallion-ico" :src="emptyDmSvg" mode="aspectFit"></image>
								</view>
								<text class="empty-title">还没有私信对话</text>
								<text class="empty-desc">在广场或热聊点对方头像，或直接搜索同学学号发起私信</text>
								<view class="empty-cta-btn" @click="openNewDmModal">
									<text class="empty-cta-txt">+ 发起新私信</text>
								</view>
							</view>

							<view
								class="dm-room-card"
								v-for="room in dmRooms"
								:key="room.id"
								@click="enterDmRoom(room)"
							>
								<view class="dm-avatar-wrap">
									<view
										class="dm-avatar"
										:class="{ 'has-unread': room.unreadCount > 0 }"
										:style="{ background: avatarBg(room.title || String(room.id)) }"
									>
										<image v-if="resolveAvatar(room.avatarUrl)" class="avatar-photo" :src="resolveAvatar(room.avatarUrl)" mode="aspectFill" @error="onAvatarError(room.avatarUrl)"></image>
										<text v-else class="dm-avatar-txt">{{ avatarChar(room.title) }}</text>
									</view>
									<view class="dm-unread-dot" v-if="room.unreadCount > 0">
										<text class="dm-unread-txt">{{ room.unreadCount > 99 ? '99+' : room.unreadCount }}</text>
									</view>
								</view>
								<view class="dm-room-info">
									<view class="dm-room-top">
										<view class="dm-room-name-row">
											<text class="dm-room-name">{{ room.title }}</text>
											<text class="dm-room-friend-tag" v-if="!(selfStuId === '20241252' && room.memberCount >= 3) && (room.isFriend || isStuFriend(room.peerStuId))">好友</text>
										</view>
										<text class="dm-room-time">{{ shortDateTime(room.lastMsgAt) }}</text>
									</view>
									<text class="dm-room-last" :class="{ unread: room.unreadCount > 0 }">
										{{ room.lastMsg || '点击开始对话' }}
									</text>
								</view>
								<text class="dm-room-chev">›</text>
							</view>

							<view class="dock-spacer"></view>
						</scroll-view>
					</view>
				</swiper-item>
			</swiper>

			<!-- 右下角悬浮单手炭黑行动按钮（仅广场发帖；私信页改由顶部头像圈直达更清爽） -->
			<view
				class="community-fab"
				v-if="activeSubTab === 'posts' && !showComposeModal && !detailPost && !showNewDmModal && !showFriendsModal && !friendReqTarget && !userCardTarget && !customSheet && !confirmDialog && !reportTarget && !showBlockListModal && !anonSafetyModal && !showAdminInbox && !showNotifModal"
				@click="openComposeModal(false)"
			>
				<text class="fab-plus">+</text>
				<text class="fab-label">发帖</text>
			</view>
		</view>

		<!-- ===================== 发帖弹窗（白昼纯白 ↔ 哑光炭黑隐身 + 最多 4 张配图） ===================== -->
		<view class="modal-mask" v-if="showComposeModal" @click="closeComposeModal">
			<view class="modal-sheet compose-sheet" :class="{ 'is-anon': composeForm.anonymous }" @click.stop>
				<view class="sheet-handle" :class="{ 'is-dark': composeForm.anonymous }"></view>
				<view class="sheet-head">
					<view class="compose-title-row">
						<image v-if="composeForm.anonymous" class="compose-head-mask" :src="maskLightSvg" mode="aspectFit"></image>
						<text class="sheet-title" :class="{ 'is-dark': composeForm.anonymous }">
							{{ composeForm.anonymous ? '匿名发布帖子' : '发布校园帖子' }}
						</text>
					</view>
					<text class="sheet-close" :class="{ 'is-dark': composeForm.anonymous }" @click="closeComposeModal">关闭</text>
				</view>

				<!-- 自动恢复未发送草稿提示条 -->
				<view class="compose-draft-bar" :class="{ 'is-dark': composeForm.anonymous }" v-if="draftRestoredBanner">
					<text class="compose-draft-txt" :class="{ 'is-dark': composeForm.anonymous }">已自动恢复上次未发完的草稿</text>
					<text class="compose-draft-clear" :class="{ 'is-dark': composeForm.anonymous }" @click="discardComposeDraft">清空</text>
				</view>

				<!-- 实时身份切换卡片（点击开启时必弹安全提示） -->
				<view class="anon-identity-bar" :class="{ 'is-anon': composeForm.anonymous }" @click="toggleComposeAnon">
					<view class="anon-id-left">
						<view
							class="avatar-circle xs"
							:class="{ 'is-anon-avatar': composeForm.anonymous }"
							:style="{ background: composeForm.anonymous ? anonAvatarBg : avatarBg(selfStuId || 'me') }"
						>
							<image v-if="composeForm.anonymous" class="avatar-mask-ico xs" :src="maskLightSvg" mode="aspectFit"></image>
							<image v-else-if="resolveAvatar(selfAvatar)" class="avatar-photo" :src="resolveAvatar(selfAvatar)" mode="aspectFill" @error="onAvatarError(selfAvatar, true)"></image>
							<text v-else class="avatar-txt xs">{{ avatarChar(selfUserName || '我') }}</text>
						</view>
						<view class="anon-id-meta">
							<text class="anon-id-title" :class="{ 'is-dark': composeForm.anonymous }">
								{{ composeForm.anonymous ? '匿名发布已开启 · 随机代号展示' : ('实名发布 · ' + (selfUserName || '航职同学')) }}
							</text>
							<text class="anon-id-sub" :class="{ 'is-dark': composeForm.anonymous }">
								{{ composeForm.anonymous ? '前台隐藏姓名学号 · 后台依法留痕' : '开启匿名发布，前台隐藏真实身份' }}
							</text>
						</view>
					</view>
					<view class="anon-switch-pill" :class="{ active: composeForm.anonymous }">
						<view class="anon-switch-knob"></view>
					</view>
				</view>

				<view class="compose-tags">
					<view
						v-for="tag in postCreateTags"
						:key="tag"
						class="tag-chip compose-tag-chip"
						:class="[composeForm.tag === tag ? ('active ' + postTagClass(tag)) : '', composeForm.anonymous ? 'is-dark' : '']"
						@click="composeForm.tag = tag"
					>
						<text class="tag-chip-txt">{{ tag }}</text>
					</view>
				</view>

				<input
					class="compose-title-input"
					:class="{ 'is-dark': composeForm.anonymous }"
					v-model="composeForm.title"
					:placeholder="composeForm.anonymous ? '给这条匿名心事起个标题（选填）' : '标题（选填）'"
					:placeholder-style="composeForm.anonymous ? 'color: rgba(199, 210, 254, 0.5);' : ''"
					:maxlength="60"
				/>
				<textarea
					class="compose-content-input"
					:class="{ 'is-dark': composeForm.anonymous }"
					v-model="composeForm.content"
					:placeholder="composeForm.anonymous ? '此刻戴上假面，说说不敢实名倾诉的心里话吧…' : '分享校园日常、提问求助、失物招领或闲置好物…'"
					:placeholder-style="composeForm.anonymous ? 'color: rgba(199, 210, 254, 0.5);' : ''"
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
					<view
						class="compose-img-add"
						:class="{ 'is-dark': composeForm.anonymous }"
						v-if="composeImages.length < 4"
						@click="choosePostImages"
					>
						<text class="compose-img-plus" :class="{ 'is-dark': composeForm.anonymous }">+</text>
						<text class="compose-img-tip" :class="{ 'is-dark': composeForm.anonymous }">图片 {{ composeImages.length }}/4</text>
					</view>
				</view>

				<!-- 关联校园地点（失物招领 / 闲置自提可一键挂载 3D 地图定位） -->
				<view class="compose-loc-wrap">
					<text class="compose-loc-label" :class="{ 'is-dark': composeForm.anonymous }">
						{{ composeLocationPoi ? ('📍 已关联：' + composeLocationPoi.shortName) : '📍 关联校园地点（选填，点击可直达 3D 地图）' }}
					</text>
					<scroll-view scroll-x class="compose-loc-scroll" :show-scrollbar="false">
						<view class="compose-loc-row">
							<view
								v-for="cp in campusQuickPois"
								:key="cp.id"
								class="compose-loc-chip"
								:class="{ active: composeLocationPoi && composeLocationPoi.id === cp.id, 'is-dark': composeForm.anonymous }"
								@click="toggleComposeLocation(cp)"
							>
								<text class="compose-loc-txt" :class="{ active: composeLocationPoi && composeLocationPoi.id === cp.id, 'is-dark': composeForm.anonymous }">{{ cp.shortName }}</text>
							</view>
						</view>
					</scroll-view>
				</view>

				<view class="compose-foot">
					<text class="compose-count" :class="{ 'is-dark': composeForm.anonymous }">{{ composeForm.content.length }}/1000</text>
					<view
						class="compose-submit"
						:class="{ disabled: composeSubmitting || isAnyImageUploading || (!composeForm.content.trim() && !composeImages.length), 'is-anon': composeForm.anonymous }"
						@click="submitPost"
					>
						<text class="compose-submit-txt">{{ composeSubmitting ? '发布中…' : (composeForm.anonymous ? '匿名发布' : '立即发布') }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ===================== 帖子详情与可回复评论抽屉 ===================== -->
		<view class="modal-mask" v-if="detailPost" @click="closePostDetail">
			<view class="modal-sheet detail-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="sheet-head">
					<text class="sheet-title">帖子详情</text>
					<text class="sheet-close" @click="closePostDetail">关闭</text>
				</view>

				<scroll-view scroll-y class="detail-scroll">
					<view class="detail-post-box">
						<view class="post-head">
							<view class="post-author-wrap">
								<view
									class="avatar-circle sm"
									:class="{ 'is-anon-avatar': detailPost.isAnonymous }"
									:style="{ background: detailPost.isAnonymous ? anonAvatarBg : avatarBg(detailPost.stuId || detailPost.displayName) }"
								>
									<image v-if="detailPost.isAnonymous" class="avatar-mask-ico sm" :src="maskLightSvg" mode="aspectFit"></image>
									<image v-else-if="resolveAvatar(detailPost.avatarUrl, detailPost.isOwn ? selfAvatar : '')" class="avatar-photo" :src="resolveAvatar(detailPost.avatarUrl, detailPost.isOwn ? selfAvatar : '')" mode="aspectFill" @error="onAvatarError(resolveAvatar(detailPost.avatarUrl, detailPost.isOwn ? selfAvatar : ''), detailPost.isOwn)"></image>
									<text v-else class="avatar-txt sm">{{ avatarChar(detailPost.userName || detailPost.displayName) }}</text>
								</view>
								<view class="post-author-meta">
									<view class="post-author-row post-author-row-single">
										<text class="pin-post-badge" v-if="detailPost.isPinned">置顶</text>
										<text class="post-author" :class="{ 'is-anon': detailPost.isAnonymous }">{{ detailPost.displayName || '匿名同学' }}</text>
										<text class="anon-post-badge" v-if="detailPost.isAnonymous">匿名</text>
										<text class="super-admin-badge" v-if="!detailPost.isAnonymous && detailPost.senderRole === 'super'">超管</text>
										<text class="admin-badge" v-else-if="!detailPost.isAnonymous && detailPost.senderIsAdmin">管理员</text>
										<view class="hot-post-badge" v-if="detailPost.isHot">
											<image class="hot-badge-ico" :src="flameSvg" mode="aspectFit"></image>
											<text class="hot-badge-txt">热帖</text>
										</view>
									</view>
									<view class="post-meta-sub">
										<text class="post-time">{{ shortDateTime(detailPost.createdAt) }}</text>
										<text class="audit-real-badge" v-if="detailPost.isAnonymous && detailPost.realDisplayName">溯源·{{ detailPost.realDisplayName }}{{ detailPost.realStuId ? ('(' + detailPost.realStuId + ')') : '' }}</text>
									</view>
								</view>
							</view>
							<view class="post-head-right">
								<text class="post-tag-pill" :class="postTagClass(detailPost.tag)">{{ detailPost.tag }}</text>
							</view>
						</view>

						<view class="post-title" :class="{ 'is-resolved': detailPost.isResolved }" v-if="detailPost.title">
							<text class="resolved-inline-badge" v-if="detailPost.isResolved">✓ {{ resolvedBadgeText(detailPost.tag) }}</text>
							<text>{{ detailPost.title }}</text>
						</view>
						<view class="post-content detail-content" :class="{ 'is-resolved': detailPost.isResolved }" v-if="stripPostLocation(detailPost.content)">
							<text class="resolved-inline-badge" v-if="detailPost.isResolved && !detailPost.title">✓ {{ resolvedBadgeText(detailPost.tag) }}</text>
							<text>{{ stripPostLocation(detailPost.content) }}</text>
						</view>

						<view
							class="post-loc-pill detail-loc-pill"
							v-if="extractPostLocation(detailPost)"
							@click.stop="openPostLocationOnMap(extractPostLocation(detailPost))"
						>
							<text class="post-loc-txt">📍 {{ extractPostLocation(detailPost) }} · 3D 地图导航 ›</text>
						</view>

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

						<view class="post-foot post-foot-detail">
							<view
								class="post-act pill"
								:class="{ liked: detailPost.liked, 'like-pop': likedAnimId === detailPost.id }"
								@click="handleLikePost(detailPost)"
							>
								<image class="post-act-ico" :src="detailPost.liked ? heartActiveSvg : heartSvg" mode="aspectFit"></image>
								<text class="post-act-txt">{{ detailPost.likeCount || '赞' }}</text>
							</view>
							<view
								class="post-act pill"
								:class="{ favorited: detailPost.favorited }"
								@click="handleFavoritePost(detailPost)"
							>
								<image class="post-act-ico" :src="detailPost.favorited ? starActiveSvg : starSvg" mode="aspectFit"></image>
								<text class="post-act-txt">{{ detailPost.favorited ? '已收藏' : '收藏' }}</text>
							</view>
							<view
								class="post-act pill"
								v-if="!detailPost.isOwn && detailPost.stuId && detailPost.stuId !== selfStuId"
								@click="startDmWithUser(detailPost.stuId, detailPost.userName || detailPost.displayName)"
							>
								<image class="post-act-ico" :src="dmIcoSvg" mode="aspectFit"></image>
								<text class="post-act-txt post-act-dm">私信作者</text>
							</view>
							<view
								class="post-act pill post-act-more"
								@click="openPostMoreSheet(detailPost)"
							>
								<image class="post-act-ico" :src="moreSvg" mode="aspectFit"></image>
								<text class="post-act-txt">更多</text>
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
							:class="{ 'is-anon-avatar': c.isAnonymous }"
							:style="{ background: c.isAnonymous ? anonAvatarBg : avatarBg(c.stuId || c.displayName) }"
							@click.stop="onTapCommentAuthor(c)"
						>
							<image v-if="c.isAnonymous" class="avatar-mask-ico xs" :src="maskLightSvg" mode="aspectFit"></image>
							<image v-else-if="resolveAvatar(c.avatarUrl, c.isOwn ? selfAvatar : '')" class="avatar-photo" :src="resolveAvatar(c.avatarUrl, c.isOwn ? selfAvatar : '')" mode="aspectFill" @error="onAvatarError(resolveAvatar(c.avatarUrl, c.isOwn ? selfAvatar : ''), c.isOwn)"></image>
							<text v-else class="avatar-txt xs">{{ avatarChar(c.userName || c.displayName) }}</text>
						</view>
						<view class="comment-body">
							<view class="comment-top">
								<view class="post-author-row">
									<text class="comment-author" :class="{ 'is-anon': c.isAnonymous }">{{ c.displayName || '匿名同学' }}</text>
									<text class="op-anon-badge" v-if="c.isPostAuthor && c.isAnonymous">匿名 · 楼主</text>
									<text class="op-badge" v-else-if="c.isPostAuthor">楼主</text>
									<text class="anon-mini-badge" v-else-if="c.isAnonymous">匿名</text>
									<text class="super-admin-badge" v-if="!c.isAnonymous && c.senderRole === 'super'">超管</text>
									<text class="admin-badge" v-else-if="!c.isAnonymous && c.senderIsAdmin">管理员</text>
									<text class="audit-real-badge" v-if="c.isAnonymous && c.realDisplayName">溯源·{{ c.realDisplayName }}{{ c.realStuId ? ('(' + c.realStuId + ')') : '' }}</text>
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

				<view class="comment-input-bar" :class="{ 'is-anon': commentAnon }">
					<view class="anon-cmt-btn" :class="{ active: commentAnon }" @click="toggleCommentAnon">
						<image class="anon-cmt-ico" :src="commentAnon ? maskLightSvg : maskSvg" mode="aspectFit"></image>
						<text class="anon-cmt-txt">{{ commentAnon ? '匿名中' : '匿名' }}</text>
					</view>
					<input
						class="comment-input"
						:class="{ 'is-anon': commentAnon }"
						v-model="commentDraft"
						:placeholder="commentAnon ? (detailPost && detailPost.isOwn && detailPost.isAnonymous ? (replyTarget ? ('以「匿名 · 楼主」回复 ' + replyTarget.name + '…') : '以「匿名 · 楼主」身份补充答疑…') : (replyTarget ? ('匿名回复 ' + replyTarget.name + '…') : '以匿名身份发表评论…')) : (replyTarget ? ('回复 ' + replyTarget.name + '…') : '写一条友善的评论…')"
						:placeholder-style="commentAnon ? 'color: rgba(203, 213, 225, 0.65);' : ''"
						:maxlength="300"
						confirm-type="send"
						@confirm="submitComment"
					/>
					<view
						class="send-btn"
						:class="{ disabled: commentSending || !commentDraft.trim(), 'is-anon': commentAnon }"
						@click="submitComment"
					>
						<text class="send-text">{{ commentSending ? '…' : (commentAnon ? '匿名发' : (replyTarget ? '回复' : '评论')) }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ===================== 找同学直接聊 / 加好友弹窗 ===================== -->
		<view class="modal-mask" v-if="showNewDmModal" @click="showNewDmModal = false">
			<view class="modal-sheet new-dm-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="sheet-head">
					<text class="sheet-title">找同学聊</text>
					<view class="sheet-close-circle" @click="showNewDmModal = false">
						<text class="sheet-close-x">×</text>
					</view>
				</view>

				<view class="dm-search-row">
					<view class="dm-search-input-wrap">
						<image class="dm-search-inner-ico" :src="searchSvg" mode="aspectFit"></image>
						<input
							class="dm-search-input-clean"
							v-model="dmUserQuery"
							:focus="showNewDmModal"
							placeholder="输入同学姓名（≥2字）或学号（≥6位）"
							confirm-type="search"
							@input="onDmSearchInput"
							@confirm="loadDmUsers"
						/>
					</view>
					<view class="dm-search-btn" @click="loadDmUsers">
						<text class="dm-search-btn-txt">搜索</text>
					</view>
				</view>

				<view class="privacy-hint-pill">
					<text class="privacy-hint-txt">知道姓名或学号即可直聊 · 陌生人回复前限 3 条打招呼防骚扰</text>
				</view>

				<view
					class="dm-direct-row"
					v-if="dmUserQuery.trim() && /^[0-9A-Za-z]{6,20}$/.test(dmUserQuery.trim()) && dmUserQuery.trim() !== selfStuId"
				>
					<view class="dm-direct-chip primary" @click="startDmWithUser(dmUserQuery.trim(), '')">
						<text class="dm-direct-chip-txt primary">直接给 {{ isSuperAdmin ? dmUserQuery.trim() : maskStuId(dmUserQuery.trim()) }} 发私信 ›</text>
					</view>
					<view class="dm-direct-chip" @click="openFriendReqModal({ stuId: dmUserQuery.trim(), userName: dmUserQuery.trim() })">
						<text class="dm-direct-chip-txt">+ 加好友</text>
					</view>
				</view>

				<scroll-view scroll-y class="dm-user-list">
					<view class="friends-empty-box compact" v-if="!dmCandidates.length && !dmUsersLoading">
						<view class="friends-empty-medallion blue sm">
							<image class="friends-empty-svg sm" :src="usersBlueSvg" mode="aspectFit"></image>
						</view>
						<text class="friends-empty-title">{{ dmUserQuery.trim() ? '未找到已登录同学' : '知道姓名或学号，就能直接聊' }}</text>
						<text class="friends-empty-desc">
							{{ dmUserQuery.trim() ? '可直接输入完整学号发私信，对方登录后第一时间收到' : '无需互加微信/QQ；常联系的同学可点「+ 好友」常驻顶部' }}
						</text>
					</view>
					<view
						class="dm-user-row"
						v-for="u in dmCandidates"
						:key="u.stuId"
						@click="startDmWithUser(u.stuId, u.userName)"
					>
						<view class="avatar-circle sm" :style="{ background: avatarBg(u.stuId || u.userName) }">
							<image v-if="resolveAvatar(u.avatarUrl)" class="avatar-photo" :src="resolveAvatar(u.avatarUrl)" mode="aspectFill" @error="onAvatarError(u.avatarUrl)"></image>
							<text v-else class="avatar-txt sm">{{ avatarChar(u.userName || u.stuId) }}</text>
						</view>
						<view class="dm-user-meta">
							<text class="dm-user-name">{{ u.displayName || u.userName || u.stuId }}</text>
							<text class="dm-user-id">学号 {{ isSuperAdmin ? u.stuId : (u.maskedStuId || maskStuId(u.stuId)) }}</text>
						</view>
						<view class="dm-user-acts">
							<text class="u-friend-tag" v-if="u.isFriend || isStuFriend(u.stuId)">好友</text>
							<text class="u-pending-tag" v-else-if="u.pendingSent || isFriendReqSent(u.stuId)">已申请</text>
							<view
								v-else
								class="u-dm-btn"
								@click.stop="openFriendReqModal({ stuId: u.stuId, userName: u.userName || u.displayName })"
							>
								<text class="u-dm-txt">+ 好友</text>
							</view>
							<view class="u-chat-primary-btn" @click.stop="startDmWithUser(u.stuId, u.userName)">
								<text class="u-chat-primary-txt">发私信</text>
							</view>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- ===================== 好友通讯录 & 新朋友抽屉 ===================== -->
		<view class="modal-mask" v-if="showFriendsModal" @click="showFriendsModal = false">
			<view class="modal-sheet friends-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="friends-sheet-head">
					<view class="friends-seg">
						<view
							class="friends-seg-item"
							:class="{ active: friendsTab === 'list' }"
							@click="friendsTab = 'list'"
						>
							<text class="friends-seg-txt" :class="{ active: friendsTab === 'list' }">好友</text>
							<text class="friends-seg-num" :class="{ active: friendsTab === 'list' }">{{ friendsList.length }}</text>
						</view>
						<view
							class="friends-seg-item"
							:class="{ active: friendsTab === 'requests' }"
							@click="friendsTab = 'requests'"
						>
							<text class="friends-seg-txt" :class="{ active: friendsTab === 'requests' }">新朋友</text>
							<view class="friends-seg-dot" v-if="friendPendingIncoming.length > 0">
								<text class="friends-seg-dot-txt">{{ friendPendingIncoming.length }}</text>
							</view>
						</view>
					</view>
					<view class="friends-head-right">
						<view class="friends-add-pill" @click="showFriendsModal = false; openNewDmModal()">
							<text class="friends-add-pill-txt">+ 添加</text>
						</view>
						<view class="sheet-close-circle" @click="showFriendsModal = false">
							<text class="sheet-close-x">×</text>
						</view>
					</view>
				</view>

				<!-- 好友列表 -->
				<scroll-view scroll-y class="friends-scroll" v-if="friendsTab === 'list'">
					<view class="friends-empty-box" v-if="!friendsList.length && !friendsLoading">
						<view class="friends-empty-medallion blue">
							<image class="friends-empty-svg" :src="usersBlueSvg" mode="aspectFit"></image>
						</view>
						<text class="friends-empty-title">还没有校园好友</text>
						<text class="friends-empty-desc">通过姓名或学号搜索本校同学，或在广场/热聊点击头像发起好友申请</text>
						<view class="friends-empty-cta" @click="showFriendsModal = false; openNewDmModal()">
							<text class="friends-empty-cta-txt">+ 搜索添加同学</text>
						</view>
					</view>
					<view class="friend-row" v-for="f in friendsList" :key="f.stuId">
						<view class="avatar-circle sm" :style="{ background: avatarBg(f.stuId || f.userName) }">
							<image v-if="resolveAvatar(f.avatarUrl)" class="avatar-photo" :src="resolveAvatar(f.avatarUrl)" mode="aspectFill" @error="onAvatarError(f.avatarUrl)"></image>
							<text v-else class="avatar-txt sm">{{ avatarChar(f.userName || f.stuId) }}</text>
						</view>
						<view class="friend-meta">
							<text class="friend-name">{{ f.displayName || f.userName }}</text>
							<text class="friend-sub">校园好友 · {{ shortDateTime(f.createdAt) || '已互加' }}</text>
						</view>
						<view class="friend-acts">
							<view class="u-add-btn" @click="showFriendsModal = false; startDmWithUser(f.stuId, f.userName)">
								<text class="u-add-txt">发消息</text>
							</view>
							<view class="u-del-btn" @click="confirmRemoveFriend(f.stuId, f.displayName || f.userName)">
								<text class="u-del-txt">删除</text>
							</view>
						</view>
					</view>
				</scroll-view>

				<!-- 新朋友申请 -->
				<scroll-view scroll-y class="friends-scroll" v-else>
					<text class="freq-sec-title" v-if="friendPendingIncoming.length">收到的好友申请</text>
					<view class="friend-row" v-for="rq in friendPendingIncoming" :key="'in-' + rq.id">
						<view class="avatar-circle sm" :style="{ background: avatarBg(rq.fromStuId || rq.fromName) }">
							<image v-if="resolveAvatar(rq.fromAvatar)" class="avatar-photo" :src="resolveAvatar(rq.fromAvatar)" mode="aspectFill" @error="onAvatarError(rq.fromAvatar)"></image>
							<text v-else class="avatar-txt sm">{{ avatarChar(rq.fromName || rq.fromStuId) }}</text>
						</view>
						<view class="friend-meta">
							<text class="friend-name">{{ rq.fromDisplay || rq.fromName }}</text>
							<text class="friend-sub">{{ rq.note ? ('验证留言：' + rq.note) : '请求添加你为校园好友' }}</text>
						</view>
						<view class="friend-acts">
							<view class="u-del-btn" @click="handleRespondFriendReq(rq, 'reject')">
								<text class="u-del-txt">忽略</text>
							</view>
							<view class="u-accept-btn" @click="handleRespondFriendReq(rq, 'accept')">
								<text class="u-accept-txt">同意</text>
							</view>
						</view>
					</view>

					<text class="freq-sec-title" v-if="friendPendingOutgoing.length">我发出的申请</text>
					<view class="friend-row" v-for="rq in friendPendingOutgoing" :key="'out-' + rq.id">
						<view class="avatar-circle sm" :style="{ background: avatarBg(rq.toStuId || rq.toName) }">
							<image v-if="resolveAvatar(rq.toAvatar)" class="avatar-photo" :src="resolveAvatar(rq.toAvatar)" mode="aspectFill" @error="onAvatarError(rq.toAvatar)"></image>
							<text v-else class="avatar-txt sm">{{ avatarChar(rq.toName || rq.toStuId) }}</text>
						</view>
						<view class="friend-meta">
							<text class="friend-name">{{ rq.toDisplay || rq.toName }}</text>
							<text class="friend-sub">{{ rq.note ? ('附言：' + rq.note) : '等待对方通过好友验证' }}</text>
						</view>
						<text class="u-pending-tag">待通过</text>
					</view>

					<view class="friends-empty-box" v-if="!friendPendingIncoming.length && !friendPendingOutgoing.length && !friendsLoading">
						<view class="friends-empty-medallion amber">
							<image class="friends-empty-svg" :src="userPlusAmberSvg" mode="aspectFit"></image>
						</view>
						<text class="friends-empty-title">暂无待处理申请</text>
						<text class="friends-empty-desc">收到同学的好友验证申请后会在这里红点提醒</text>
						<view class="friends-empty-cta ghost" @click="showFriendsModal = false; openNewDmModal()">
							<text class="friends-empty-cta-txt ghost">去找同校同学 ›</text>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- ===================== 发送好友验证留言弹窗 ===================== -->
		<view class="modal-mask confirm-mask" v-if="friendReqTarget" @click="friendReqTarget = null">
			<view class="freq-dialog" @click.stop>
				<view class="freq-target-head">
					<view class="avatar-circle sm" :style="{ background: avatarBg(friendReqTarget.stuId || friendReqTarget.userName) }">
						<text class="avatar-txt sm">{{ avatarChar(friendReqTarget.userName || friendReqTarget.stuId) }}</text>
					</view>
					<view class="freq-target-meta">
						<text class="freq-dialog-title">添加 {{ friendReqTarget.userName || '同学' }}</text>
						<text class="freq-dialog-sub">通过后加入通讯录并解除打招呼限制</text>
					</view>
				</view>
				<input
					class="freq-note-input"
					v-model="friendReqNote"
					placeholder="写一句验证留言（选填，最多 60 字）"
					:maxlength="60"
				/>
				<view class="freq-quick-row">
					<view
						class="freq-quick-chip"
						v-for="q in friendQuickNotes"
						:key="q"
						@click="friendReqNote = q"
					>
						<text class="freq-quick-txt">{{ q }}</text>
					</view>
				</view>
				<view class="freq-dialog-btns">
					<view class="freq-btn cancel" @click="friendReqTarget = null">
						<text class="freq-btn-txt">取消</text>
					</view>
					<view class="freq-btn submit" :class="{ disabled: friendReqSubmitting }" @click="submitFriendRequest">
						<text class="freq-btn-txt submit">{{ friendReqSubmitting ? '发送中…' : '发送申请' }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ===================== 精致同学名片 / 私信操作抽屉（替换原生丑弹窗） ===================== -->
		<view class="modal-mask user-card-mask" v-if="userCardTarget" @click="userCardTarget = null">
			<view class="modal-sheet user-card-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="uc-head">
					<view class="uc-avatar" :style="{ background: avatarBg(userCardTarget.stuId || userCardTarget.displayName) }">
						<image v-if="resolveAvatar(userCardTarget.avatarUrl)" class="avatar-photo" :src="resolveAvatar(userCardTarget.avatarUrl)" mode="aspectFill" @error="onAvatarError(userCardTarget.avatarUrl)"></image>
						<text v-else class="uc-avatar-txt">{{ avatarChar(userCardTarget.userName || userCardTarget.displayName) }}</text>
					</view>
					<view class="uc-info">
						<view class="uc-name-row">
							<text class="uc-name">{{ userCardTarget.displayName || userCardTarget.userName || '同学' }}</text>
							<text class="dm-friend-pill" v-if="isStuFriend(userCardTarget.stuId)">好友</text>
							<text class="super-admin-badge" v-if="userCardTarget.senderRole === 'super'">超管</text>
							<text class="admin-badge" v-else-if="userCardTarget.senderIsAdmin">管理员</text>
						</view>
						<text class="uc-sub" v-if="isSuperAdmin && userCardTarget.stuId" @click="copyTextValue(userCardTarget.stuId, '已复制学号')">学号 {{ userCardTarget.stuId }} · 点击复制</text>
						<text class="uc-sub" v-else>航职校园社区成员 · 文明交流防诈骗</text>
					</view>
				</view>

				<view class="uc-main-row" v-if="userCardTarget.stuId && userCardTarget.stuId !== selfStuId">
					<view class="uc-primary-btn uc-flex-btn" @click="triggerUserCardDm">
						<text class="uc-primary-txt">发私信</text>
					</view>
					<view
						class="uc-friend-btn uc-flex-btn"
						:class="{ 'is-friend': isStuFriend(userCardTarget.stuId), 'is-sent': !isStuFriend(userCardTarget.stuId) && isFriendReqSent(userCardTarget.stuId) }"
						v-if="userCardTarget.stuId !== '20241252'"
						@click="triggerUserCardFriend"
					>
						<text class="uc-friend-txt" :class="{ 'is-friend': isStuFriend(userCardTarget.stuId), 'is-sent': !isStuFriend(userCardTarget.stuId) && isFriendReqSent(userCardTarget.stuId) }">
							{{ isStuFriend(userCardTarget.stuId) ? '删除好友' : (isFriendReqSent(userCardTarget.stuId) ? '已发申请' : '+ 加好友') }}
						</text>
					</view>
				</view>

				<view class="uc-secondary-btn" v-if="userCardTarget.quoteMsg" @click="triggerUserCardQuote">
					<text class="uc-secondary-txt">引用回复这条消息</text>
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
						v-if="userCardTarget.stuId !== '20241252'"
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
		<view class="modal-mask action-top-mask" v-if="customSheet" @click="closeCustomSheet">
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

		<!-- ===================== 匿名发送安全提示弹窗（纯白极简苹果风 · 每次开启必弹 · z-index: 1260） ===================== -->
		<view class="anon-safety-mask" v-if="anonSafetyModal" @click="cancelAnonSafety">
			<view class="anon-safety-card" @click.stop>
				<view class="anon-safety-emblem">
					<image class="anon-safety-ico" :src="maskLightSvg" mode="aspectFit"></image>
				</view>
				<text class="anon-safety-title">匿名发送安全提示</text>
				<text class="anon-safety-sub">{{ anonSafetyModal.sceneLabel }} · 保护隐私，但绝非法外之地</text>

				<view class="anon-rule-list">
					<view class="anon-rule-item">
						<text class="anon-rule-num">01</text>
						<view class="anon-rule-body">
							<text class="anon-rule-head">前台隐藏真实身份</text>
							<text class="anon-rule-desc">系统自动分配匿名代号，其他同学无法查看你的姓名、学号或向你发起私信。</text>
						</view>
					</view>
					<view class="anon-rule-item">
						<text class="anon-rule-num">02</text>
						<view class="anon-rule-body">
							<text class="anon-rule-head">后台依法实名留痕</text>
							<text class="anon-rule-desc">为守护校园清朗秩序，所有匿名发言均在后台安全留痕，管理员依法可核查追溯。</text>
						</view>
					</view>
					<view class="anon-rule-item">
						<text class="anon-rule-num">03</text>
						<view class="anon-rule-body">
							<text class="anon-rule-head">严守社区安全底线</text>
							<text class="anon-rule-desc">严禁造谣诽谤、网络暴力、诈骗引流、色情低俗及涉政违法内容，违规必禁言封禁。</text>
						</view>
					</view>
				</view>

				<view class="anon-safety-actions">
					<view class="anon-safety-btn cancel" @click="cancelAnonSafety">
						<text class="anon-safety-btn-txt cancel">暂不开启</text>
					</view>
					<view class="anon-safety-btn ok" @click="confirmAnonSafety">
						<text class="anon-safety-btn-txt ok">已知晓，开启匿名</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ===================== 管理员信箱抽屉（仅管理员可见，一站式处理违规帖子/发言/评论） ===================== -->
		<view class="modal-mask sheet-top-mask" v-if="showAdminInbox" @click="showAdminInbox = false">
			<view class="modal-sheet inbox-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="sheet-head">
					<view class="inbox-head-left">
						<text class="sheet-title">管理员信箱</text>
						<text class="inbox-count-pill" v-if="adminInboxOpenCount > 0">{{ adminInboxOpenCount }} 条待处理</text>
					</view>
					<view class="inbox-head-right">
						<text class="inbox-refresh-txt" @click="loadAdminInbox">{{ adminInboxLoading ? '刷新中' : '刷新' }}</text>
						<text class="sheet-close" @click="showAdminInbox = false">关闭</text>
					</view>
				</view>

				<view class="inbox-tabs">
					<view
						v-for="tab in adminInboxTabs"
						:key="tab.value"
						class="inbox-tab"
						:class="{ active: adminInboxStatus === tab.value }"
						@click="switchAdminInboxTab(tab.value)"
					>
						<text class="inbox-tab-txt">{{ tab.label }}</text>
					</view>
				</view>

				<scroll-view scroll-y class="inbox-scroll">
					<view class="empty-sm" v-if="adminInboxLoading && !adminInboxList.length">
						<text class="empty-desc">正在拉取举报工单…</text>
					</view>
					<view class="empty-sm" v-else-if="!adminInboxList.length">
						<text class="inbox-empty-title">{{ adminInboxStatus === 'open' ? '暂无待处理的违规举报' : '暂无相关记录' }}</text>
						<text class="empty-desc">社区环境很清朗，同学提交违规举报后会第一时间出现在这里</text>
					</view>

					<view class="inbox-card" v-for="r in adminInboxList" :key="r.id">
						<view class="inbox-card-top">
							<view class="inbox-tags-row">
								<text class="inbox-reason-pill">{{ r.reason || '违规举报' }}</text>
								<text class="inbox-type-pill">{{ reportTypeLabel(r.target_type) }}</text>
								<text class="inbox-anon-pill" v-if="r.targetIsAnonymous">匿名溯源</text>
							</view>
							<text class="inbox-time">{{ shortDateTime(r.created_at) }}</text>
						</view>

						<view class="inbox-quote">
							<text class="inbox-quote-txt">{{ r.target_preview || '（无文字预览）' }}</text>
							<text class="inbox-deleted-tag" v-if="r.targetIsDeleted">原内容已删除/撤回</text>
						</view>

						<view class="inbox-meta-box">
							<text class="inbox-meta-line">
								被举报人：{{ r.realAuthorName || '未知同学' }}{{ r.realStuId ? ('（' + r.realStuId + '）') : '' }}
							</text>
							<text class="inbox-meta-line">
								举报人：{{ r.reporter_name || r.reporter_stu_id || '同学' }}{{ r.detail ? (' · 说明：' + r.detail) : '' }}
							</text>
						</view>

						<view class="inbox-actions" v-if="r.status === 'open'">
							<view class="inbox-act-btn primary" @click="handleInboxAction(r, 'delete')">
								<text class="inbox-act-txt primary">{{ r.target_type === 'chat' ? '撤回发言' : '删除内容' }}</text>
							</view>
							<view class="inbox-act-btn warn" @click="handleInboxAction(r, 'mute')">
								<text class="inbox-act-txt warn">删并禁言24h</text>
							</view>
							<view class="inbox-act-btn danger" @click="handleInboxAction(r, 'ban')">
								<text class="inbox-act-txt danger">封禁24h</text>
							</view>
							<view class="inbox-act-btn ghost" @click="handleInboxAction(r, 'ignore')">
								<text class="inbox-act-txt ghost">忽略</text>
							</view>
						</view>
						<view class="inbox-done-row" v-else>
							<text class="inbox-done-tag" :class="{ ignored: r.status === 'ignored' }">
								{{ r.status === 'ignored' ? '已忽略该举报' : '已核查处置' }}
							</text>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- ===================== 互动提醒抽屉（赞 / 评论 / 回复，点击直达原帖） ===================== -->
		<view class="modal-mask sheet-top-mask" v-if="showNotifModal" @click="showNotifModal = false">
			<view class="modal-sheet notif-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="sheet-head">
					<view class="inbox-head-left">
						<text class="sheet-title">互动提醒</text>
						<text class="notif-unread-pill" v-if="notifUnreadCount > 0">{{ notifUnreadCount }} 条未读</text>
					</view>
					<view class="inbox-head-right">
						<text class="inbox-refresh-txt" v-if="notifUnreadCount > 0" @click="markAllNotifsReadClick">全部已读</text>
						<text class="sheet-close" @click="showNotifModal = false">关闭</text>
					</view>
				</view>

				<scroll-view scroll-y class="inbox-scroll">
					<view class="empty-sm" v-if="notifLoading && !notifList.length">
						<text class="empty-desc">正在加载互动提醒…</text>
					</view>
					<view class="empty-sm" v-else-if="!notifList.length">
						<text class="inbox-empty-title">暂无互动提醒</text>
						<text class="empty-desc">当有同学点赞、评论或回复你的帖子时，会第一时间在这里提醒你</text>
					</view>

					<view
						class="notif-row"
						:class="{ unread: !n.isRead }"
						v-for="n in notifList"
						:key="n.id"
						@click="onTapNotifRow(n)"
					>
						<view
							class="avatar-circle sm"
							:class="{ 'is-anon-avatar': n.isAnonymous }"
							:style="{ background: n.isAnonymous ? anonAvatarBg : avatarBg(n.actorStuId || n.actorName) }"
						>
							<image v-if="n.isAnonymous" class="avatar-mask-ico sm" :src="maskLightSvg" mode="aspectFit"></image>
							<image v-else-if="resolveAvatar(n.actorAvatar)" class="avatar-photo" :src="resolveAvatar(n.actorAvatar)" mode="aspectFill" @error="onAvatarError(n.actorAvatar)"></image>
							<text v-else class="avatar-txt sm">{{ avatarChar(n.actorName) }}</text>
						</view>
						<view class="notif-body">
							<view class="notif-top">
								<text class="notif-actor">{{ n.actorName }}</text>
								<text class="notif-kind">{{ n.kind === 'like' ? '赞了你的帖子' : (n.kind === 'reply' ? '回复了你' : '评论了你的帖子') }}</text>
								<view class="notif-dot" v-if="!n.isRead"></view>
							</view>
							<text class="notif-content" v-if="n.kind !== 'like' && n.content">{{ n.content }}</text>
							<text class="notif-post-ref" v-if="n.postPreview">原帖：{{ n.postPreview }}</text>
							<text class="notif-time">{{ shortDateTime(n.createdAt) }}</text>
						</view>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 底部悬浮液态玻璃四栏导航 -->
		<FloatingTabBar
			current="chat"
			v-if="!activeDmRoom && !showComposeModal && !detailPost && !showNewDmModal && !userCardTarget && !customSheet && !confirmDialog && !reportTarget && !showBlockListModal && !anonSafetyModal && !showAdminInbox && !showNotifModal && !isChatInputFocused"
		/>
	</view>
</template>

<script>
	import FloatingTabBar from '@/components/FloatingTabBar.vue';
	import { consumeTabTransition, hideNativeTabBarOnce } from '@/utils/tabTransition.js';
	import { CAMPUS_POIS } from '@/utils/campusMapData.js';
	import {
		adminAddAdmin,
		adminBanChatUser,
		adminFreezeDmRoom,
		adminMuteChatUser,
		adminRemoveAdmin,
		adminRevokeChat,
		createPost,
		createPostComment,
		fetchAdminInboxReports,
		fetchBlockedUsers,
		fetchChatMessages,
		fetchCommunityNotifications,
		fetchDmMessages,
		fetchDmRooms,
		fetchDmUnread,
		fetchPostComments,
		fetchPostDetail,
		fetchPosts,
		getAdminCredential,
		getCachedDmUnread,
		getCachedUsageStats,
		markCommunityNotificationsRead,
		markDmRead,
		openDmRoom,
		pinPost,
		recallChatMessage,
		recallDmMessage,
		removeChatMessage,
		removePost,
		removePostComment,
		reportAndFetchUsageStats,
		reportCommunityContent,
		resolveAdminInboxReport,
		fetchFriendsData,
		sendFriendRequest,
		respondFriendRequest,
		removeFriend,
		fetchDmPrivacy,
		setDmPrivacy,
		resolvePostStatus,
		searchDmUsers,
		sendChatMessage,
		sendDmMessage,
		setCachedDmUnread,
		syncUserAvatar,
		toggleBlockUser,
		togglePostFavorite,
		togglePostLike,
		uploadPostImage
	} from '@/utils/appMeta.js';

	const AVATAR_GRADIENTS = [
		'linear-gradient(135deg, #1E3A5F 0%, #3B6B9B 100%)',
		'linear-gradient(135deg, #27374D 0%, #526D82 100%)',
		'linear-gradient(135deg, #2B4C7E 0%, #567EBB 100%)',
		'linear-gradient(135deg, #1F4E5F 0%, #4A8B9C 100%)',
		'linear-gradient(135deg, #334155 0%, #64748B 100%)',
		'linear-gradient(135deg, #1E293B 0%, #475569 100%)'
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

	const HEART_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M12 20.4C12 20.4 4 15.2 4 9.5C4 6.7 6.1 4.6 8.7 4.6C10.3 4.6 11.6 5.4 12 6.5C12.4 5.4 13.7 4.6 15.3 4.6C17.9 4.6 20 6.7 20 9.5C20 15.2 12 20.4 12 20.4Z" stroke="#64748B" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const HEART_ACTIVE_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M12 20.4C12 20.4 4 15.2 4 9.5C4 6.7 6.1 4.6 8.7 4.6C10.3 4.6 11.6 5.4 12 6.5C12.4 5.4 13.7 4.6 15.3 4.6C17.9 4.6 20 6.7 20 9.5C20 15.2 12 20.4 12 20.4Z" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const COMMENT_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M20 11.5C20 15.6 16.4 18.8 12 18.8C10.7 18.8 9.4 18.5 8.3 18L4 19.3L5.1 15.6C4.4 14.4 4 13 4 11.5C4 7.4 7.6 4.2 12 4.2C16.4 4.2 20 7.4 20 11.5Z" stroke="#64748B" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const DM_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M20.5 4.5L10.8 14.2M20.5 4.5L14.3 20L10.8 14.2L4.5 10.6L20.5 4.5Z" stroke="#2563EB" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const FLAG_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none">' +
		'<path d="M5 20V5.2C5 4.6 5.5 4.2 6.1 4.3C9 4.8 11.4 3.5 14.2 4.3C16.1 4.9 17.7 4.7 19 4.3V13.6C17.5 14.1 15.8 14.2 14 13.6C11.3 12.8 8.8 14 5.5 13.6" stroke="#94A3B8" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const TRASH_SM_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none">' +
		'<path d="M5 7H19M9.5 7V5.2C9.5 4.6 10 4.2 10.6 4.2H13.4C14 4.2 14.5 4.6 14.5 5.2V7M7.2 7L8 18.2C8.1 19.1 8.8 19.8 9.8 19.8H14.2C15.2 19.8 15.9 19.1 16 18.2L16.8 7" stroke="#EF4444" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const SHIELD_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none">' +
		'<path d="M12 3.2L19 6.2V11.8C19 16.4 16 19.9 12 21.2C8 19.9 5 16.4 5 11.8V6.2L12 3.2Z" fill="#FEF3C7" stroke="#D97706" stroke-width="1.9" stroke-linejoin="round"/>' +
		'<path d="M9.4 12.1L11.2 13.9L14.8 10.2" stroke="#D97706" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const BACK_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<path d="M15 6L9 12L15 18" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const MORE_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<circle cx="6" cy="12" r="1.7" fill="#334155"/><circle cx="12" cy="12" r="1.7" fill="#334155"/><circle cx="18" cy="12" r="1.7" fill="#334155"/>' +
		'</svg>'
	);

	const EMPTY_POST_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none">' +
		'<rect x="4" y="4" width="16" height="16" rx="4" stroke="#2563EB" stroke-width="1.8"/>' +
		'<path d="M8 9.5H16M8 13.5H13.5" stroke="#2563EB" stroke-width="1.8" stroke-linecap="round"/>' +
		'</svg>'
	);

	const EMPTY_DM_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none">' +
		'<path d="M20 11.5C20 15.6 16.4 18.8 12 18.8C10.7 18.8 9.4 18.5 8.3 18L4 19.3L5.1 15.6C4.4 14.4 4 13 4 11.5C4 7.4 7.6 4.2 12 4.2C16.4 4.2 20 7.4 20 11.5Z" stroke="#2563EB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
		'<circle cx="9.2" cy="11.5" r="1" fill="#2563EB"/><circle cx="12" cy="11.5" r="1" fill="#2563EB"/><circle cx="14.8" cy="11.5" r="1" fill="#2563EB"/>' +
		'</svg>'
	);

	const PHOTO_LIGHT_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<rect x="3" y="4.5" width="18" height="15" rx="3.2" stroke="#E2E8F0" stroke-width="1.9"/>' +
		'<circle cx="9" cy="10" r="1.6" fill="#E2E8F0"/>' +
		'<path d="M4.2 17.2L9.4 12.6C10.1 12 11.1 12 11.8 12.6L14.8 15.2L16.8 13.5C17.4 13 18.3 13 18.9 13.6L20.8 15.6" stroke="#E2E8F0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const MASK_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<path d="M3.2 9.2C3.2 7.5 4.6 6.2 6.4 6.2H17.6C19.4 6.2 20.8 7.5 20.8 9.2V11.2C20.8 14.8 18.1 17.6 14.7 17.6C13.5 17.6 12.6 16.9 12 15.8C11.4 16.9 10.5 17.6 9.3 17.6C5.9 17.6 3.2 14.8 3.2 11.2V9.2Z" stroke="#475569" stroke-width="1.9" stroke-linejoin="round"/>' +
		'<ellipse cx="8.6" cy="11.5" rx="1.8" ry="1.2" fill="#475569"/>' +
		'<ellipse cx="15.4" cy="11.5" rx="1.8" ry="1.2" fill="#475569"/>' +
		'</svg>'
	);

	const MASK_LIGHT_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<path d="M3.2 9.2C3.2 7.5 4.6 6.2 6.4 6.2H17.6C19.4 6.2 20.8 7.5 20.8 9.2V11.2C20.8 14.8 18.1 17.6 14.7 17.6C13.5 17.6 12.6 16.9 12 15.8C11.4 16.9 10.5 17.6 9.3 17.6C5.9 17.6 3.2 14.8 3.2 11.2V9.2Z" fill="rgba(255,255,255,0.2)" stroke="#FFFFFF" stroke-width="1.9" stroke-linejoin="round"/>' +
		'<ellipse cx="8.6" cy="11.5" rx="1.8" ry="1.25" fill="#FFFFFF"/>' +
		'<ellipse cx="15.4" cy="11.5" rx="1.8" ry="1.25" fill="#FFFFFF"/>' +
		'</svg>'
	);

	const MASK_VIOLET_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M3.2 9.2C3.2 7.5 4.6 6.2 6.4 6.2H17.6C19.4 6.2 20.8 7.5 20.8 9.2V11.2C20.8 14.8 18.1 17.6 14.7 17.6C13.5 17.6 12.6 16.9 12 15.8C11.4 16.9 10.5 17.6 9.3 17.6C5.9 17.6 3.2 14.8 3.2 11.2V9.2Z" fill="#EDE9FE" stroke="#7C3AED" stroke-width="1.9" stroke-linejoin="round"/>' +
		'<ellipse cx="8.6" cy="11.5" rx="1.8" ry="1.2" fill="#7C3AED"/>' +
		'<ellipse cx="15.4" cy="11.5" rx="1.8" ry="1.2" fill="#7C3AED"/>' +
		'</svg>'
	);

	const BIG_HEART_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 24 24" fill="none">' +
		'<defs><linearGradient id="hg" x1="2" y1="3" x2="22" y2="21" gradientUnits="userSpaceOnUse">' +
		'<stop offset="0%" stop-color="#FB7185"/><stop offset="55%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#DB2777"/>' +
		'</linearGradient></defs>' +
		'<path d="M12 20.6C12 20.6 3.6 15.1 3.6 9.3C3.6 6.3 5.9 4.1 8.7 4.1C10.4 4.1 11.6 4.9 12 6.1C12.4 4.9 13.6 4.1 15.3 4.1C18.1 4.1 20.4 6.3 20.4 9.3C20.4 15.1 12 20.6 12 20.6Z" fill="url(#hg)"/>' +
		'</svg>'
	);

	const ANON_AVATAR_BG = 'linear-gradient(135deg, #181A20 0%, #323741 100%)';

	const DM_DARK_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M20.5 4.5L10.8 14.2M20.5 4.5L14.3 20L10.8 14.2L4.5 10.6L20.5 4.5Z" stroke="#374151" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const SHIELD_DARK_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none">' +
		'<path d="M12 3.2L19 6.2V11.8C19 16.4 16 19.9 12 21.2C8 19.9 5 16.4 5 11.8V6.2L12 3.2Z" fill="#F3F4F6" stroke="#4B5563" stroke-width="1.8" stroke-linejoin="round"/>' +
		'<path d="M9.4 12.1L11.2 13.9L14.8 10.2" stroke="#4B5563" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const PIN_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<path d="M15.5 4.5L19.5 8.5L16.5 11.5L17.5 15.5L13.5 14.5L8.5 19.5L9.5 14.5L5.5 10.5L9.5 11.5L12.5 8.5L15.5 4.5Z" stroke="#111827" stroke-width="1.9" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const FLAME_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none">' +
		'<path d="M12.5 2.5C12.5 2.5 17.5 6.3 17.5 11.8C17.5 15.6 15 19 12 19.8C8.8 19 6.5 15.8 6.5 12.2C6.5 9.6 8 7.5 8.8 6.7C8.8 8.3 9.7 9.4 10.4 9.8C10.1 7.2 11.1 4.4 12.5 2.5Z" fill="#E11D48"/>' +
		'</svg>'
	);

	const INBOX_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<rect x="3" y="5" width="18" height="14" rx="3" stroke="#111827" stroke-width="1.9"/>' +
		'<path d="M4.2 7.2L11.2 12.3C11.7 12.6 12.3 12.6 12.8 12.3L19.8 7.2" stroke="#111827" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const BELL_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<path d="M18 15.5H6L7.4 13.8C7.8 13.3 8 12.7 8 12V10C8 7.5 9.8 5.5 12 5.5C14.2 5.5 16 7.5 16 10V12C16 12.7 16.2 13.3 16.6 13.8L18 15.5Z" stroke="#111827" stroke-width="1.9" stroke-linejoin="round"/>' +
		'<path d="M10 18.2C10.5 19.1 11.2 19.6 12 19.6C12.8 19.6 13.5 19.1 14 18.2" stroke="#111827" stroke-width="1.9" stroke-linecap="round"/>' +
		'</svg>'
	);

	const CHECK_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<circle cx="12" cy="12" r="8.5" stroke="#059669" stroke-width="1.9"/>' +
		'<path d="M8.5 12.3L10.9 14.7L15.6 9.8" stroke="#059669" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const SEARCH_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<circle cx="11" cy="11" r="6.8" stroke="#334155" stroke-width="2"/>' +
		'<path d="M16.2 16.2L20.2 20.2" stroke="#334155" stroke-width="2" stroke-linecap="round"/>' +
		'</svg>'
	);

	const COPY_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<rect x="9" y="9" width="11" height="11" rx="2.5" stroke="#184A8C" stroke-width="1.9"/>' +
		'<path d="M15 9V6.5C15 5.1 13.9 4 12.5 4H6.5C5.1 4 4 5.1 4 6.5V12.5C4 13.9 5.1 15 6.5 15H9" stroke="#184A8C" stroke-width="1.9" stroke-linecap="round"/>' +
		'</svg>'
	);

	const QUOTE_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<path d="M9 7L4 12L9 17" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
		'<path d="M4.5 12H14.5C17.5 12 20 14.5 20 17.5V19" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const RECALL_ICO_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<path d="M9 14L4 9L9 4" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
		'<path d="M20 20V13C20 10.8 18.2 9 16 9H4.5" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const STAR_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M6.5 4.2H17.5C18.3 4.2 19 4.9 19 5.7V20L12 15.8L5 20V5.7C5 4.9 5.7 4.2 6.5 4.2Z" stroke="#64748B" stroke-width="1.9" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const STAR_ACTIVE_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">' +
		'<path d="M6.5 4.2H17.5C18.3 4.2 19 4.9 19 5.7V20L12 15.8L5 20V5.7C5 4.9 5.7 4.2 6.5 4.2Z" fill="#F59E0B" stroke="#F59E0B" stroke-width="1.6" stroke-linejoin="round"/>' +
		'</svg>'
	);

	const USERS_BLUE_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<circle cx="9.2" cy="8.5" r="3.2" stroke="#184A8C" stroke-width="1.9"/>' +
		'<path d="M3.6 19C3.6 15.8 6.1 13.8 9.2 13.8C12.3 13.8 14.8 15.8 14.8 19" stroke="#184A8C" stroke-width="1.9" stroke-linecap="round"/>' +
		'<circle cx="16.4" cy="9.5" r="2.4" stroke="#2563EB" stroke-width="1.8"/>' +
		'<path d="M15.4 14.3C17.8 14.5 20.2 16 20.4 18.8" stroke="#2563EB" stroke-width="1.8" stroke-linecap="round"/>' +
		'</svg>'
	);

	const USER_PLUS_AMBER_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">' +
		'<circle cx="9.8" cy="8.4" r="3.3" stroke="#D97706" stroke-width="1.9"/>' +
		'<path d="M3.8 19C3.8 15.8 6.4 13.8 9.8 13.8C13.2 13.8 15.8 15.8 15.8 19" stroke="#D97706" stroke-width="1.9" stroke-linecap="round"/>' +
		'<path d="M18.4 8.2V13.4M15.8 10.8H21" stroke="#D97706" stroke-width="2" stroke-linecap="round"/>' +
		'</svg>'
	);

	const USER_PLUS_DARK_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">' +
		'<circle cx="9.8" cy="8.4" r="3.2" stroke="#111827" stroke-width="1.9"/>' +
		'<path d="M4 18.8C4 15.8 6.5 13.9 9.8 13.9C13.1 13.9 15.6 15.8 15.6 18.8" stroke="#111827" stroke-width="1.9" stroke-linecap="round"/>' +
		'<path d="M18.5 8.2V13.4M15.9 10.8H21.1" stroke="#111827" stroke-width="2" stroke-linecap="round"/>' +
		'</svg>'
	);

	const POST_DRAFT_STORAGE_KEY = 'hz_post_compose_draft_v1';

	export default {
		components: { FloatingTabBar },
		data() {
			return {
				activeSubTab: 'posts', // 'posts' | 'chat' | 'dm'（广场第一位）
				usersBlueSvg: USERS_BLUE_SVG,
				userPlusAmberSvg: USER_PLUS_AMBER_SVG,
				userPlusDarkSvg: USER_PLUS_DARK_SVG,
				friendQuickNotes: ['同校同学，认识一下~', '关于广场帖子/闲置', '约自习/学习搭子'],
				photoBtnSvg: PHOTO_BTN_SVG,
				photoLightSvg: PHOTO_LIGHT_SVG,
				maskSvg: MASK_SVG,
				maskLightSvg: MASK_LIGHT_SVG,
				maskVioletSvg: MASK_VIOLET_SVG,
				bigHeartSvg: BIG_HEART_SVG,
				anonAvatarBg: ANON_AVATAR_BG,
				dmDarkIcoSvg: DM_DARK_ICO_SVG,
				shieldDarkSvg: SHIELD_DARK_SVG,
				pinIcoSvg: PIN_ICO_SVG,
				flameSvg: FLAME_SVG,
				inboxSvg: INBOX_SVG,
				bellSvg: BELL_SVG,
				checkIcoSvg: CHECK_ICO_SVG,
				searchSvg: SEARCH_SVG,
				heartSvg: HEART_SVG,
				heartActiveSvg: HEART_ACTIVE_SVG,
				starSvg: STAR_SVG,
				starActiveSvg: STAR_ACTIVE_SVG,
				commentSvg: COMMENT_SVG,
				dmIcoSvg: DM_ICO_SVG,
				flagSvg: FLAG_SVG,
				trashSmSvg: TRASH_SM_SVG,
				shieldSvg: SHIELD_SVG,
				backSvg: BACK_SVG,
				moreSvg: MORE_SVG,
				emptyPostSvg: EMPTY_POST_SVG,
				emptyDmSvg: EMPTY_DM_SVG,
				postsRefreshing: false,
				dmRefreshing: false,
				showPostSearch: false,
				postSearchQuery: '',
				chatSafetyExpanded: false,
				likedAnimId: 0,
				burstHeartPostId: 0,
				_lastTapPostId: 0,
				_lastTapPostTime: 0,
				_singleTapTimer: null,
				chatAnon: false,
				commentAnon: false,
				anonSafetyModal: null,
				selfStuId: '',
				selfUserName: '',
				selfAvatar: '',
				failedAvatars: {},
				isAdminUser: false,
				isSuperAdmin: false,
				dmTotalUnread: getCachedDmUnread(),

				// 校园大群
				messages: [],
				draft: '',
				chatQuote: null, // { id, author, preview }
				highlightMsgId: 0,
				_highlightTimer: null,
				chatAtBottom: true,
				chatUnreadNewCount: 0,
				_chatViewportH: 520,
				_chatMaxScrollTop: 0,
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
				postSort: 'smart', // 'smart' | 'latest' | 'hot'
				posts: [],
				postsLoading: false,
				postsNoMore: false,
				showComposeModal: false,
				composeSubmitting: false,
				draftRestoredBanner: false,
				composeForm: { tag: '日常', title: '', content: '', anonymous: false },
				composeLocationPoi: null,
				campusQuickPois: CAMPUS_POIS.filter((p) => ['jingji_teaching', 'chongde_lib', 'canteen_center', 'campus_shops', 'express_station', 'dorm_female', 'dorm_tiangong', 'dorm_male', 'dorm_shenzhou', 'main_stadium', 'small_stadium', 'tuanjie_square'].includes(p.id)),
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
				showBlockListModal: false,
				// 校园好友通讯录与申请
				friendsList: [],
				friendPendingIncoming: [],
				friendPendingOutgoing: [],
				friendsLoading: false,
				showFriendsModal: false,
				showInlineOutgoing: false,
				friendsTab: 'list', // 'list' | 'requests'
				friendReqTarget: null,
				friendReqNote: '',
				friendReqSubmitting: false,
				dmFriendsOnly: false,
				dmQuota: { isFriend: true, peerReplied: true, mySentCount: 0, peerSentCount: 0, maxBeforeReply: 3, remaining: 3 },
				showAdminInbox: false,
				adminInboxLoading: false,
				adminInboxStatus: 'open',
				adminInboxOpenCount: 0,
				adminInboxList: [],
				adminInboxTabs: [
					{ label: '待处理', value: 'open' },
					{ label: '已处置', value: 'resolved' },
					{ label: '已忽略', value: 'ignored' },
					{ label: '全部', value: '' }
				],
				showNotifModal: false,
				notifLoading: false,
				notifUnreadCount: 0,
				notifList: []
			};
		},
		computed: {
			activeSubTabIndex() {
				if (this.activeSubTab === 'chat') return 1;
				if (this.activeSubTab === 'dm') return 2;
				return 0;
			},
			draftText() {
				return String(this.draft || '').trim();
			},
			dmDraftText() {
				return String(this.dmDraft || '').trim();
			},
			isAnyImageUploading() {
				return this.composeImages.some((x) => x.uploading);
			},
			displayedPosts() {
				const q = String(this.postSearchQuery || '').trim().toLowerCase();
				if (!q) return this.posts;
				return this.posts.filter((p) => {
					const hay = [p.title, p.content, p.displayName, p.tag].join(' ').toLowerCase();
					return hay.includes(q);
				});
			},
			activeDmPeerId() {
				const room = this.activeDmRoom;
				if (!room) return '';
				if (room.peerStuId) return room.peerStuId;
				if (!Array.isArray(room.members)) return '';
				const others = room.members.filter((m) => m.stuId && m.stuId !== this.selfStuId && m.stuId !== '20241252');
				if (others.length) return others[0].stuId;
				const fb = room.members.find((m) => m.stuId && m.stuId !== this.selfStuId);
				return fb ? fb.stuId : '';
			},
			activeDmPeerIdsText() {
				return this.dmRoomIdsText(this.activeDmRoom);
			}
		},
		watch: {
			'composeForm.title'() {
				if (this.showComposeModal) this.saveComposeDraft();
			},
			'composeForm.content'() {
				if (this.showComposeModal) this.saveComposeDraft();
			},
			'composeForm.tag'() {
				if (this.showComposeModal) this.saveComposeDraft();
			}
		},
		onLoad() {
			this.syncSelfRole();
			this.loadBlockedList();
			this.loadFriendsData();
			this.refreshNotifCount();
			this.refreshPosts();
			uni.$on('hz_dm_unread', this.onGlobalDmUnread);
		},
		onShow() {
			hideNativeTabBarOnce();
			this.syncSelfRole();
			this.loadBlockedList();
			this.loadFriendsData();
			this.refreshNotifCount();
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
			resolveAvatar(primary, fallback) {
				const p = String(primary || '').trim();
				if (p && !this.failedAvatars[p]) return p;
				const f = String(fallback || '').trim();
				if (f && !this.failedAvatars[f]) return f;
				return '';
			},
			onAvatarError(url, isSelf) {
				const u = String(url || '').trim();
				if (!u || this.failedAvatars[u]) return;
				this.failedAvatars = Object.assign({}, this.failedAvatars, { [u]: true });
				// 若自己的云端头像 404 且本机有头像源文件，静默触发一次重传自愈
				if (isSelf && /^https?:\/\//i.test(u) && !this._avatarReuploadTried) {
					this._avatarReuploadTried = true;
					try {
						const localAv = String(uni.getStorageSync('userAvatar') || '').trim();
						if (localAv && !/^https?:\/\//i.test(localAv)) {
							uni.removeStorageSync('userAvatarSyncedSrc');
							syncUserAvatar(localAv).then((r) => {
								if (r && r.avatarUrl) this.selfAvatar = localAv || r.avatarUrl;
							}).catch(() => {});
						}
					} catch (e) {}
				}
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
					const localAv = String(uni.getStorageSync('userAvatar') || '').trim();
					const remoteAv = String(uni.getStorageSync('userAvatarRemote') || '').trim();
					const syncedSrc = String(uni.getStorageSync('userAvatarSyncedSrc') || '').trim();
					this.selfAvatar = localAv || remoteAv;
					if (localAv && localAv !== syncedSrc && !this._avatarSyncing) {
						this._avatarSyncing = true;
						syncUserAvatar(localAv).then((r) => {
							if (r && r.avatarUrl) this.selfAvatar = localAv || r.avatarUrl;
						}).catch(() => {}).finally(() => {
							this._avatarSyncing = false;
						});
					}
					const st = getCachedUsageStats();
					if (!stuChanged && st && typeof st.adminRole === 'string') {
						this.isAdminUser = !!st.isAdmin;
						this.isSuperAdmin = st.adminRole === 'super';
						if (this.isAdminUser) this.refreshAdminInboxCount();
					} else {
						this._lastRoleStuId = curStu;
						reportAndFetchUsageStats(true).then((fresh) => {
							if (fresh && typeof fresh.adminRole === 'string') {
								this.isAdminUser = !!fresh.isAdmin;
								this.isSuperAdmin = fresh.adminRole === 'super';
								if (this.isAdminUser) this.refreshAdminInboxCount();
							}
						}).catch(() => {});
					}
				} catch (e) {}
			},

			onSubSwiperChange(e) {
				const idx = Number(e && e.detail ? e.detail.current : 0);
				const map = ['posts', 'chat', 'dm'];
				const next = map[idx] || 'posts';
				if (next !== this.activeSubTab) {
					this.switchSubTab(next);
				}
			},
			togglePostSearch() {
				this.showPostSearch = !this.showPostSearch;
				if (!this.showPostSearch) this.postSearchQuery = '';
				this.triggerLightHaptic();
			},
			switchSubTab(tab) {
				if (this.activeSubTab === tab) return;
				this.activeSubTab = tab;
				this.triggerLightHaptic();
				if (tab === 'chat') {
					this.pollNew(true);
					this.startPolling();
					this.$nextTick(() => this.measureChatViewport());
				} else {
					this.stopPolling();
					if (tab === 'posts') {
						if (!this.posts.length) this.refreshPosts();
					} else if (tab === 'dm') {
						this.refreshDmRooms();
						this.loadFriendsData();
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
					this.chatAtBottom = true;
					this.chatUnreadNewCount = 0;
					this._chatMaxScrollTop = 0;
					this.syncBounds();
					this.applyMute(data);
					this.$nextTick(() => {
						this.measureChatViewport();
						this.scrollToBottom();
					});
				} catch (e) {
					uni.showToast({ title: e.message || '加载失败', icon: 'none' });
				} finally {
					this.loading = false;
				}
			},
			measureChatViewport() {
				try {
					uni.createSelectorQuery().in(this).select('.chat-scroll').boundingClientRect((rect) => {
						if (rect && rect.height > 120) {
							this._chatViewportH = rect.height;
						}
					}).exec();
				} catch (e) {}
			},
			onChatScroll(e) {
				const d = (e && e.detail) || {};
				const st = Math.max(0, Number(d.scrollTop) || 0);
				const sh = Math.max(0, Number(d.scrollHeight) || 0);
				if (st > this._chatMaxScrollTop) this._chatMaxScrollTop = st;
				const vh = this._chatViewportH || 520;
				const distByHeight = sh > vh ? (sh - st - vh) : 0;
				const distByMax = this._chatMaxScrollTop - st;
				if (distByHeight > 140 || distByMax > 130) {
					this.chatAtBottom = false;
				} else if (distByHeight <= 70) {
					this.chatAtBottom = true;
					this.chatUnreadNewCount = 0;
				}
			},
			onChatReachBottom() {
				this.chatAtBottom = true;
				this.chatUnreadNewCount = 0;
			},
			jumpChatToBottom() {
				this.chatAtBottom = true;
				this.chatUnreadNewCount = 0;
				this.triggerLightHaptic();
				this.scrollToId = '';
				this.$nextTick(() => {
					this.scrollToBottom();
				});
			},
			setChatQuote(m) {
				if (!m || m.revoked) return;
				const author = m.displayName || m.userName || '匿名同学';
				const raw = String(m.content || '').trim() || (m.imageUrl ? '[图片]' : '');
				if (!raw) return;
				const preview = raw.length > 60 ? raw.slice(0, 60) + '…' : raw;
				this.chatQuote = {
					id: Number(m.id) || 0,
					author,
					preview
				};
				this.triggerLightHaptic();
			},
			clearChatQuote() {
				this.chatQuote = null;
			},
			flashHighlightMsg(id) {
				if (this._highlightTimer) {
					clearTimeout(this._highlightTimer);
					this._highlightTimer = null;
				}
				this.highlightMsgId = 0;
				this.$nextTick(() => {
					this.highlightMsgId = Number(id) || 0;
					this._highlightTimer = setTimeout(() => {
						if (this.highlightMsgId === Number(id)) {
							this.highlightMsgId = 0;
						}
						this._highlightTimer = null;
					}, 1800);
				});
			},
			async jumpToQuotedMessage(m) {
				const targetId = Number(m && m.quoteId) || 0;
				if (!targetId) return;
				this.triggerLightHaptic();
				let target = this.messages.find((x) => Number(x.id) === targetId);
				if (!target && !this.noMore && this.oldestId && targetId < this.oldestId) {
					uni.showLoading({ title: '定位原消息…' });
					try {
						let guard = 0;
						while (!target && !this.noMore && this.oldestId && guard < 4) {
							guard++;
							const data = await fetchChatMessages({ before: this.oldestId, limit: 50 });
							const older = (data.messages || []).slice().reverse();
							if (!older.length) {
								this.noMore = true;
								break;
							}
							const exist = new Set(this.messages.map((x) => x.id));
							const freshOlder = older.filter((x) => !exist.has(x.id));
							if (freshOlder.length) {
								this.messages = freshOlder.concat(this.messages);
								this.oldestId = this.messages[0].id;
							}
							if (older.length < 50) this.noMore = true;
							target = this.messages.find((x) => Number(x.id) === targetId);
						}
					} catch (e) {
					} finally {
						uni.hideLoading();
					}
				}
				if (!target) {
					uni.showToast({ title: '原消息已删除或已超出历史范围', icon: 'none' });
					return;
				}
				if (target.revoked) {
					uni.showToast({ title: '原消息已被管理员撤回', icon: 'none' });
				}
				const lastId = this.messages.length ? Number(this.messages[this.messages.length - 1].id) : 0;
				if (targetId !== lastId) {
					this.chatAtBottom = false;
				}
				this.scrollToId = '';
				this.$nextTick(() => {
					this.scrollToId = 'msg-' + targetId;
					this.flashHighlightMsg(targetId);
				});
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
					const added = fresh.filter((m) => !this.messages.some((x) => x.id === m.id));
					if (!added.length) return;
					this.messages = this.messages.concat(added);
					this.newestId = this.messages[this.messages.length - 1].id;
					if (!this.oldestId) this.oldestId = this.messages[0].id;
					if (this.chatAtBottom || force) {
						this.chatAtBottom = true;
						this.chatUnreadNewCount = 0;
						this.$nextTick(() => this.scrollToBottom());
					} else {
						this.chatUnreadNewCount += added.length;
					}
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
				this.chatAtBottom = true;
				this.chatUnreadNewCount = 0;
				this.scrollToId = '';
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
				try { uni.hideKeyboard(); } catch (e) {}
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
				try { uni.hideKeyboard(); } catch (e) {}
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
			triggerLightHaptic() {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
			},
			requestEnableAnon(sceneLabel, onConfirm) {
				try { uni.hideKeyboard(); } catch (e) {}
				this.triggerLightHaptic();
				this.anonSafetyModal = {
					sceneLabel: sceneLabel || '社区匿名发言',
					onConfirm
				};
			},
			cancelAnonSafety() {
				this.anonSafetyModal = null;
			},
			confirmAnonSafety() {
				const fn = this.anonSafetyModal && this.anonSafetyModal.onConfirm;
				this.anonSafetyModal = null;
				this.triggerLightHaptic();
				if (typeof fn === 'function') fn();
			},
			toggleComposeAnon() {
				if (this.composeForm.anonymous) {
					this.composeForm.anonymous = false;
					this.triggerLightHaptic();
					return;
				}
				this.requestEnableAnon('广场匿名发帖', () => {
					this.composeForm.anonymous = true;
				});
			},
			toggleChatAnon() {
				if (this.muteInfo.muted || this.sending) return;
				if (this.chatAnon) {
					this.chatAnon = false;
					this.triggerLightHaptic();
					return;
				}
				this.requestEnableAnon('热聊厅匿名发言', () => {
					this.chatAnon = true;
				});
			},
			toggleCommentAnon() {
				if (this.commentSending) return;
				if (this.commentAnon) {
					this.commentAnon = false;
					this.triggerLightHaptic();
					return;
				}
				this.requestEnableAnon('帖子匿名评论', () => {
					this.commentAnon = true;
				});
			},
			saveComposeDraft() {
				try {
					const title = String(this.composeForm.title || '').trim();
					const content = String(this.composeForm.content || '').trim();
					if (!title && !content) {
						uni.removeStorageSync(POST_DRAFT_STORAGE_KEY);
						return;
					}
					uni.setStorageSync(POST_DRAFT_STORAGE_KEY, {
						tag: this.composeForm.tag || '日常',
						title: this.composeForm.title || '',
						content: this.composeForm.content || '',
						savedAt: Date.now()
					});
				} catch (e) {}
			},
			clearComposeDraft() {
				this.draftRestoredBanner = false;
				try { uni.removeStorageSync(POST_DRAFT_STORAGE_KEY); } catch (e) {}
			},
			discardComposeDraft() {
				this.clearComposeDraft();
				this.composeForm.title = '';
				this.composeForm.content = '';
				this.triggerLightHaptic();
				uni.showToast({ title: '已清空草稿', icon: 'none' });
			},
			closeComposeModal() {
				this.saveComposeDraft();
				this.showComposeModal = false;
				this.composeForm.anonymous = false;
				this.draftRestoredBanner = false;
			},
			async pickAndSendChatImage() {
				if (this.sending) return;
				if (this.muteInfo.muted) {
					uni.showToast({ title: this.muteInfo.text, icon: 'none' });
					return;
				}
				const sendAsAnon = !!this.chatAnon;
				this.openImageSourceSheet(sendAsAnon ? '以假面匿名发送图片' : '发送图片到热聊厅', (source) => {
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
								const quote = this.chatQuote ? { ...this.chatQuote } : null;
								const up = await uploadPostImage(path);
								const r = await sendChatMessage('', up.url, sendAsAnon, quote);
								this.chatQuote = null;
								this.appendLocal({
									id: Number((r && r.id) || 0),
									stuId: sendAsAnon ? '' : this.selfStuId,
									userName: sendAsAnon ? ((r && r.displayName) || '神秘同学') : this.selfUserName,
									classShort: (r && r.classShort) || '',
									displayName: (r && r.displayName) || '',
									isAnonymous: !!(r && r.isAnonymous),
									realDisplayName: (r && r.realDisplayName) || '',
									realStuId: (r && r.realStuId) || '',
									content: '',
									imageUrl: (r && r.imageUrl) || up.absoluteUrl || up.url,
									quoteId: Number((r && r.quoteId) || (quote && quote.id) || 0),
									quoteAuthor: (r && r.quoteAuthor) || (quote && quote.author) || '',
									quotePreview: (r && r.quotePreview) || (quote && quote.preview) || '',
									createdAt: (r && r.createdAt) || '',
									createdTs: Number((r && r.createdTs) || Date.now()),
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
				const sendAsAnon = !!this.chatAnon;
				const quote = this.chatQuote ? { ...this.chatQuote } : null;
				this.sending = true;
				try {
					const r = await sendChatMessage(text, '', sendAsAnon, quote);
					this.draft = '';
					this.chatQuote = null;
					this.appendLocal({
						id: Number((r && r.id) || 0),
						stuId: sendAsAnon ? '' : this.selfStuId,
						userName: sendAsAnon ? ((r && r.displayName) || '神秘同学') : this.selfUserName,
						classShort: (r && r.classShort) || '',
						displayName: (r && r.displayName) || '',
						isAnonymous: !!(r && r.isAnonymous),
						realDisplayName: (r && r.realDisplayName) || '',
						realStuId: (r && r.realStuId) || '',
						content: text,
						quoteId: Number((r && r.quoteId) || (quote && quote.id) || 0),
						quoteAuthor: (r && r.quoteAuthor) || (quote && quote.author) || '',
						quotePreview: (r && r.quotePreview) || (quote && quote.preview) || '',
						createdAt: (r && r.createdAt) || '',
						createdTs: Number((r && r.createdTs) || Date.now()),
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
				if (m.isAnonymous) {
					if (this.isAdminUser && m.realStuId) {
						this.userCardTarget = {
							stuId: m.realStuId,
							userName: m.realDisplayName || m.displayName,
							displayName: `${m.displayName}（实名：${m.realDisplayName || m.realStuId}）`,
							senderIsAdmin: false,
							senderRole: '',
							chatMsg: { ...m, stuId: m.realStuId, displayName: m.realDisplayName || m.displayName },
							quoteMsg: m,
							commentObj: null
						};
						return;
					}
					uni.showToast({ title: '对方已开启匿名保护，长按消息可引用回复', icon: 'none' });
					return;
				}
				if (!m.stuId || m.stuId === this.selfStuId) return;
				this.userCardTarget = {
					stuId: m.stuId,
					userName: m.userName || m.displayName || m.stuId,
					displayName: m.displayName || m.userName || m.stuId,
					avatarUrl: m.avatarUrl || '',
					senderIsAdmin: !!m.senderIsAdmin,
					senderRole: m.senderRole || '',
					chatMsg: this.isAdminUser ? m : null,
					quoteMsg: m,
					commentObj: null
				};
			},
			onLongPressName(m) {
				if (m.isOwn || m.revoked) return;
				if (m.isAnonymous) {
					this.onTapChatUser(m);
					return;
				}
				if (!m.stuId) {
					uni.showToast({ title: '该消息没有学号信息', icon: 'none' });
					return;
				}
				this.userCardTarget = {
					stuId: m.stuId,
					userName: m.userName || m.displayName || m.stuId,
					displayName: m.displayName || m.userName || m.stuId,
					avatarUrl: m.avatarUrl || '',
					senderIsAdmin: !!m.senderIsAdmin,
					senderRole: m.senderRole || '',
					chatMsg: this.isAdminUser ? m : null,
					quoteMsg: m,
					commentObj: null
				};
			},
			triggerUserCardDm() {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (t && t.stuId) this.startDmWithUser(t.stuId, t.userName || t.displayName);
			},
			triggerUserCardQuote() {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (t && t.quoteMsg) this.setChatQuote(t.quoteMsg);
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
			canRecallMessage(m) {
				if (!m || !m.isOwn || m.revoked) return false;
				const ts = Number(m.createdTs) || 0;
				if (!ts) return false;
				return (Date.now() - ts) <= 120 * 1000;
			},
			openOwnMsgSheet(m) {
				const items = [
					{
						label: '引用回复这条消息',
						desc: '在输入框中带入该消息引用上下文',
						icon: QUOTE_ICO_SVG,
						onTap: () => this.setChatQuote(m)
					}
				];
				if (this.canRecallMessage(m)) {
					items.push({
						label: '撤回这条消息',
						desc: '发送 2 分钟内可撤回，全员将看到撤回提示',
						icon: RECALL_ICO_SVG,
						onTap: () => this.doRecallChat(m)
					});
				}
				items.push({
					label: '删除这条消息',
					desc: '删除后全员不再可见',
					icon: TRASH_ICO_SVG,
					danger: true,
					onTap: () => this.doRemove(m)
				});
				this.customSheet = {
					title: '消息操作',
					subtitle: m.displayName || '我的消息',
					items
				};
			},
			async doRecallChat(m) {
				try {
					const r = await recallChatMessage(m.id);
					m.revoked = true;
					m.revokedText = (r && r.revokedText) || '你撤回了一条消息';
					m.content = m.revokedText;
					m.imageUrl = '';
					m.quotePreview = '';
					m.quoteAuthor = '';
					m.quoteId = 0;
					this.triggerLightHaptic();
					uni.showToast({ title: '已撤回', icon: 'none' });
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '撤回失败', icon: 'none' });
				}
			},
			openAnonMsgSheet(m) {
				this.customSheet = {
					title: m.displayName || '匿名发言',
					subtitle: '匿名保护 · 可引用回复或提交违规举报',
					items: [
						{
							label: '引用回复这条消息',
							desc: '回复对方且不暴露任何实名信息',
							icon: QUOTE_ICO_SVG,
							onTap: () => this.setChatQuote(m)
						},
						{
							label: '举报违规发言',
							desc: '提交至管理员信箱核查处置',
							icon: FLAG_SVG,
							onTap: () => this.openReportSheet({
								targetType: 'chat',
								targetId: m.id,
								targetStuId: '',
								targetPreview: m.content || '[图片]',
								targetLabel: m.displayName || '匿名发言'
							})
						}
					]
				};
			},
			onLongPress(m) {
				if (m.revoked) return;
				this.triggerLightHaptic();
				if (m.isOwn) {
					this.openOwnMsgSheet(m);
					return;
				}
				if (m.isAnonymous && !this.isAdminUser) {
					this.openAnonMsgSheet(m);
					return;
				}
				if (this.isAdminUser) {
					this.onLongPressName(m);
					return;
				}
				if (m.stuId && m.stuId !== this.selfStuId) {
					this.onTapChatUser(m);
				} else {
					this.openAnonMsgSheet(m);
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
			postTagClass(tag) {
				const map = {
					'日常': 'tone-daily',
					'求助': 'tone-help',
					'失物': 'tone-lost',
					'吐槽': 'tone-rant',
					'交易': 'tone-trade',
					'分享': 'tone-share'
				};
				return map[tag] || 'tone-daily';
			},
			async onPullRefreshPosts() {
				this.postsRefreshing = true;
				try {
					await this.refreshPosts(true);
				} finally {
					setTimeout(() => { this.postsRefreshing = false; }, 220);
				}
			},
			async onPullRefreshDm() {
				this.dmRefreshing = true;
				try {
					await Promise.all([
						this.refreshDmRooms(true),
						this.loadBlockedList(),
						this.loadFriendsData()
					]);
				} finally {
					setTimeout(() => { this.dmRefreshing = false; }, 220);
				}
			},
			selectPostTag(tag) {
				if (this.selectedPostTag === tag) return;
				this.selectedPostTag = tag;
				this.triggerLightHaptic();
				this.refreshPosts();
			},
			selectPostSort(mode) {
				if (this.postSort === mode) return;
				this.postSort = mode;
				this.triggerLightHaptic();
				this.refreshPosts();
			},
			async refreshPosts(silent) {
				if (this.postsLoading) return;
				this.postsLoading = true;
				try {
					const isMine = this.postSort === 'mine';
					const isFav = this.postSort === 'fav';
					const data = await fetchPosts({
						tag: (isMine || isFav) ? '全部' : this.selectedPostTag,
						sort: (isMine || isFav) ? 'latest' : this.postSort,
						mine: isMine,
						fav: isFav,
						offset: 0,
						limit: 20
					});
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
				this.postsLoading = true;
				try {
					const isMine = this.postSort === 'mine';
					const isFav = this.postSort === 'fav';
					const data = await fetchPosts({
						tag: (isMine || isFav) ? '全部' : this.selectedPostTag,
						sort: (isMine || isFav) ? 'latest' : this.postSort,
						mine: isMine,
						fav: isFav,
						offset: this.posts.length,
						limit: 20
					});
					const more = data.posts || [];
					if (!more.length) {
						this.postsNoMore = true;
					} else {
						const existing = new Set(this.posts.map((x) => x.id));
						const fresh = more.filter((x) => !existing.has(x.id));
						this.posts = this.posts.concat(fresh);
						if (more.length < 20) this.postsNoMore = true;
					}
				} catch (e) {
				} finally {
					this.postsLoading = false;
				}
			},
			openComposeModal(requestAnon = false) {
				const defaultTag = this.selectedPostTag === '全部' ? '日常' : this.selectedPostTag;
				let saved = null;
				try {
					const raw = uni.getStorageSync(POST_DRAFT_STORAGE_KEY);
					if (raw && (String(raw.title || '').trim() || String(raw.content || '').trim())) {
						saved = raw;
					}
				} catch (e) {}
				this.composeForm = {
					tag: (saved && this.postCreateTags.includes(saved.tag)) ? saved.tag : defaultTag,
					title: saved ? String(saved.title || '') : '',
					content: saved ? String(saved.content || '') : '',
					anonymous: false
				};
				this.draftRestoredBanner = !!saved;
				this.composeImages = [];
				this.showComposeModal = true;
				if (requestAnon === true) {
					this.requestEnableAnon('广场匿名发帖', () => {
						this.composeForm.anonymous = true;
					});
				}
			},
			resolvedBadgeText(tag) {
				if (tag === '交易') return '已出';
				if (tag === '失物') return '已找回';
				return '已解决';
			},
			async toggleResolvePost(p) {
				if (!p || (!p.isOwn && !this.isAdminUser)) return;
				const next = !p.isResolved;
				const label = this.resolvedBadgeText(p.tag);
				try {
					await resolvePostStatus(p.id, next);
					p.isResolved = next;
					if (this.detailPost && this.detailPost.id === p.id) {
						this.detailPost.isResolved = next;
					}
					this.triggerLightHaptic();
					uni.showToast({ title: next ? ('已标记为' + label) : '已取消完成状态', icon: 'success' });
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '操作失败', icon: 'none' });
				}
			},
			openPostMoreSheet(p) {
				if (!p) return;
				try { uni.hideKeyboard(); } catch (e) {}
				const items = [
					{
						label: p.favorited ? '取消收藏' : '收藏这篇帖子',
						desc: p.favorited ? '从我的收藏夹中移除' : '保存到「广场 → 收藏」随时回看',
						icon: p.favorited ? STAR_ACTIVE_SVG : STAR_SVG,
						onTap: () => this.handleFavoritePost(p)
					}
				];
				if (p.isOwn || this.isAdminUser) {
					const stLabel = this.resolvedBadgeText(p.tag);
					items.push({
						label: p.isResolved ? ('取消「' + stLabel + '」标记') : ('标记为「' + stLabel + '」'),
						desc: p.isResolved ? '恢复为进行中状态' : '告诉同学们这件事已经完成或物品已出',
						icon: CHECK_ICO_SVG,
						onTap: () => this.toggleResolvePost(p)
					});
				}
				if (this.isAdminUser) {
					items.push({
						label: p.isPinned ? '取消置顶' : '置顶这条帖子',
						desc: p.isPinned ? '取消后恢复正常排序展示' : '固定在广场最顶部展示给全校同学',
						icon: PIN_ICO_SVG,
						onTap: () => this.togglePinPost(p)
					});
				}
				const copyText = [p.title, p.content].filter(Boolean).join('\n');
				if (copyText) {
					items.push({
						label: '复制帖子文字',
						desc: '复制标题与正文到剪贴板',
						icon: COPY_ICO_SVG,
						onTap: () => {
							uni.setClipboardData({
								data: copyText,
								success: () => uni.showToast({ title: '已复制内容', icon: 'none' })
							});
						}
					});
				}
				if (!p.isOwn) {
					items.push({
						label: '举报违规内容',
						desc: '向校园管理员提交违规核查',
						icon: FLAG_SVG,
						onTap: () => this.openReportSheet({
							targetType: 'post',
							targetId: p.id,
							targetStuId: p.stuId || '',
							targetPreview: p.title || p.content || '[图文帖子]',
							targetLabel: p.displayName || '该帖子'
						})
					});
					if (!p.isAnonymous && p.stuId && p.stuId !== this.selfStuId && p.stuId !== '20241252') {
						const blocked = this.isStuBlocked(p.stuId);
						items.push({
							label: blocked ? '解除拉黑作者' : '拉黑该作者',
							desc: blocked ? '恢复显示对方帖子与消息' : '屏蔽对方帖子、热聊发言并拒收私信',
							danger: !blocked,
							onTap: () => this.confirmToggleBlock(p.stuId, p.displayName || p.userName || p.stuId)
						});
					}
				}
				if (p.isOwn || this.isAdminUser) {
					items.push({
						label: '删除这条帖子',
						desc: '删除后不可恢复',
						icon: TRASH_ICO_SVG,
						danger: true,
						onTap: () => this.confirmRemovePost(p)
					});
				}
				this.customSheet = {
					title: '帖子操作',
					subtitle: p.displayName || '校园广场动态',
					items
				};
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
				const baseContent = String(this.composeForm.content || '').trim();
				const locSuffix = this.composeLocationPoi ? `\n📍 位置：${this.composeLocationPoi.shortName}` : '';
				const content = (baseContent + locSuffix).trim();
				const images = this.composeImages.map((x) => x.remoteUrl).filter(Boolean);
				if (!baseContent && !images.length) {
					uni.showToast({ title: '请填写内容或添加图片', icon: 'none' });
					return;
				}
				// 演示账号（20280001）纯离线：不写入线上社区，直接生成本地预览帖方便体验地点跳转等交互
				if (uni.getStorageSync('isDemoMode')) {
					const wasAnon = !!this.composeForm.anonymous;
					const localImages = this.composeImages.map((x) => x.remoteUrl || x.localPath).filter(Boolean);
					const localPost = {
						id: 'demo-local-' + Date.now(),
						title: String(this.composeForm.title || '').trim(),
						content,
						tag: this.composeForm.tag || '日常',
						images: localImages,
						anonymous: wasAnon,
						authorName: wasAnon ? '航职匿名同学' : (this.myName || '航职演示'),
						authorClass: wasAnon ? '' : (this.myClass || '24智控4'),
						authorStuId: wasAnon ? '' : '20280001',
						isDemo: true,
						isMine: true,
						likeCount: 0,
						commentCount: 0,
						favCount: 0,
						liked: false,
						faved: false,
						pinned: false,
						createdAt: '刚刚（演示预览）'
					};
					this.clearComposeDraft();
					this.showComposeModal = false;
					this.composeForm.anonymous = false;
					this.composeLocationPoi = null;
					this.composeImages = [];
					if (this.selectedPostTag !== '全部' && this.selectedPostTag !== localPost.tag) {
						this.selectedPostTag = '全部';
					}
					this.posts.unshift(localPost);
					this.triggerLightHaptic();
					uni.showToast({ title: '演示模式仅本地预览，真实发帖请用学号登录', icon: 'none', duration: 2600 });
					return;
				}
				this.composeSubmitting = true;
				try {
					const r = await createPost({ ...this.composeForm, content, images });
					const wasAnon = !!this.composeForm.anonymous;
					this.clearComposeDraft();
					this.showComposeModal = false;
					this.composeForm.anonymous = false;
					this.composeLocationPoi = null;
					this.composeImages = [];
					if (r && r.post) {
						const matchFilter =
							this.selectedPostTag === '全部' ||
							this.selectedPostTag === r.post.tag;
						if (matchFilter) {
							this.posts.unshift(r.post);
						} else {
							this.selectedPostTag = '全部';
							this.refreshPosts();
						}
					} else {
						this.refreshPosts();
					}
					this.triggerLightHaptic();
					uni.showToast({ title: wasAnon ? '匿名发布成功' : '发布成功', icon: 'success' });
				} catch (e) {
					uni.showToast({ title: e.message || '发布失败', icon: 'none' });
				} finally {
					this.composeSubmitting = false;
				}
			},
			toggleComposeLocation(poi) {
				if (this.composeLocationPoi && this.composeLocationPoi.id === poi.id) {
					this.composeLocationPoi = null;
				} else {
					this.composeLocationPoi = poi;
				}
			},
			extractPostLocation(p) {
				const raw = String((p && p.content) || '');
				const m = raw.match(/(?:^|\n)\s*📍\s*位置[:：]\s*([^\n]{1,24})\s*$/);
				return m ? m[1].trim() : '';
			},
			stripPostLocation(rawContent) {
				return String(rawContent || '').replace(/(?:^|\n)\s*📍\s*位置[:：]\s*[^\n]{1,24}\s*$/, '').trim();
			},
			openPostLocationOnMap(locName) {
				const q = String(locName || '').trim();
				if (!q) return;
				uni.navigateTo({
					url: `/pages/campus-map/campus-map?query=${encodeURIComponent(q)}&from=${encodeURIComponent('校园广场')}`
				});
			},
			onTapPostCard(p) {
				const now = Date.now();
				if (this._lastTapPostId === p.id && now - this._lastTapPostTime < 260) {
					if (this._singleTapTimer) {
						clearTimeout(this._singleTapTimer);
						this._singleTapTimer = null;
					}
					this._lastTapPostId = 0;
					this._lastTapPostTime = 0;
					this.triggerLightHaptic();
					this.burstHeartPostId = p.id;
					setTimeout(() => {
						if (this.burstHeartPostId === p.id) this.burstHeartPostId = 0;
					}, 680);
					if (!p.liked) {
						this.handleLikePost(p);
					}
					return;
				}
				this._lastTapPostId = p.id;
				this._lastTapPostTime = now;
				if (this._singleTapTimer) clearTimeout(this._singleTapTimer);
				this._singleTapTimer = setTimeout(() => {
					this._singleTapTimer = null;
					this.openPostDetail(p);
				}, 210);
			},
			async togglePinPost(p) {
				if (!p || !this.isAdminUser) return;
				const nextPin = !p.isPinned;
				try {
					await pinPost(p.id, nextPin);
					p.isPinned = nextPin;
					if (this.detailPost && this.detailPost.id === p.id) {
						this.detailPost.isPinned = nextPin;
					}
					this.triggerLightHaptic();
					uni.showToast({ title: nextPin ? '已置顶帖子' : '已取消置顶', icon: 'success' });
					this.refreshPosts(true);
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '操作失败', icon: 'none' });
				}
			},
			async handleLikePost(p) {
				try {
					const r = await togglePostLike(p.id);
					p.liked = !!r.liked;
					p.likeCount = Number(r.likeCount) || 0;
					p.hotScore = p.likeCount * 2 + (Number(p.commentCount) || 0) * 3;
					p.isHot = p.hotScore >= 5;
					if (p.liked) {
						this.triggerLightHaptic();
						this.likedAnimId = p.id;
						setTimeout(() => {
							if (this.likedAnimId === p.id) this.likedAnimId = 0;
						}, 360);
					}
				} catch (e) {
					uni.showToast({ title: e.message || '点赞失败', icon: 'none' });
				}
			},
			async handleFavoritePost(p) {
				if (!p) return;
				try {
					const r = await togglePostFavorite(p.id);
					const nextFav = !!r.favorited;
					const nextCnt = Number(r.favCount) || 0;
					p.favorited = nextFav;
					p.favCount = nextCnt;
					const hit = this.posts.find((x) => x.id === p.id);
					if (hit && hit !== p) {
						hit.favorited = nextFav;
						hit.favCount = nextCnt;
					}
					if (this.detailPost && this.detailPost.id === p.id && this.detailPost !== p) {
						this.detailPost.favorited = nextFav;
						this.detailPost.favCount = nextCnt;
					}
					if (!nextFav && this.postSort === 'fav') {
						this.posts = this.posts.filter((x) => x.id !== p.id);
					}
					this.triggerLightHaptic();
					uni.showToast({ title: nextFav ? '已加入收藏夹' : '已取消收藏', icon: 'none' });
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '收藏操作失败', icon: 'none' });
				}
			},
			onTapPostAuthor(p) {
				if (p.isOwn) return;
				if (p.isAnonymous) {
					if (this.isAdminUser && p.realStuId) {
						this.userCardTarget = {
							stuId: p.realStuId,
							userName: p.realDisplayName || p.displayName,
							displayName: `${p.displayName}（实名：${p.realDisplayName || p.realStuId}）`,
							senderIsAdmin: false,
							senderRole: '',
							chatMsg: null,
							commentObj: null
						};
						return;
					}
					uni.showToast({ title: '对方已开启假面匿名保护，无法私信', icon: 'none' });
					return;
				}
				if (!p.stuId || p.stuId === this.selfStuId) return;
				this.userCardTarget = {
					stuId: p.stuId,
					userName: p.userName || p.displayName || p.stuId,
					displayName: p.displayName || p.userName || p.stuId,
					avatarUrl: p.avatarUrl || '',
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
				this.commentAnon = false;
				this.replyTarget = null;
			},
			setReplyTarget(c) {
				this.replyTarget = {
					id: c.id,
					stuId: c.isAnonymous ? '' : (c.stuId || ''),
					name: c.displayName || c.userName || '神秘同学'
				};
			},
			async submitComment() {
				if (!this.detailPost || this.commentSending) return;
				const text = String(this.commentDraft || '').trim();
				if (!text) return;
				const sendAsAnon = !!this.commentAnon;
				this.commentSending = true;
				try {
					const r = await createPostComment(this.detailPost.id, text, this.replyTarget, sendAsAnon);
					this.commentDraft = '';
					this.replyTarget = null;
					if (r && r.comment) this.postComments.push(r.comment);
					if (r && typeof r.commentCount === 'number') {
						this.detailPost.commentCount = r.commentCount;
						this.detailPost.hotScore = (Number(this.detailPost.likeCount) || 0) * 2 + r.commentCount * 3;
						this.detailPost.isHot = this.detailPost.hotScore >= 5;
					}
					this.triggerLightHaptic();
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
				if (c.isOwn) return;
				if (c.isAnonymous) {
					if (this.isAdminUser && c.realStuId) {
						this.userCardTarget = {
							stuId: c.realStuId,
							userName: c.realDisplayName || c.displayName,
							displayName: `${c.displayName}（实名：${c.realDisplayName || c.realStuId}）`,
							senderIsAdmin: false,
							senderRole: '',
							chatMsg: null,
							commentObj: c
						};
						return;
					}
					uni.showToast({ title: '对方已开启假面匿名保护，无法私信', icon: 'none' });
					return;
				}
				if (!c.stuId || c.stuId === this.selfStuId) return;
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
				if (!room || !room.id || this.selfStuId === '20241252') return;
				try {
					const seen = uni.getStorageSync('hz_dm_seen_rooms_v2') || {};
					if (!seen[String(room.id)]) {
						seen[String(room.id)] = Date.now();
						uni.setStorageSync('hz_dm_seen_rooms_v2', seen);
						uni.showToast({
							title: '安全守护账号 20241252 已接入本次私信',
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
			/* ==================== 校园好友通讯录与申请 ==================== */
			async loadFriendsData() {
				if (!this.selfStuId || uni.getStorageSync('isDemoMode')) {
					if (!this.selfStuId) {
						this.friendsList = [];
						this.friendPendingIncoming = [];
						this.friendPendingOutgoing = [];
					}
					return;
				}
				this.friendsLoading = true;
				try {
					const r = await fetchFriendsData();
					if (r && r.ok) {
						this.friendsList = r.friends || [];
						this.friendPendingIncoming = r.pendingIncoming || [];
						this.friendPendingOutgoing = r.pendingOutgoing || [];
					}
					fetchDmPrivacy().then((pr) => {
						if (pr && typeof pr.dmFriendsOnly === 'boolean') this.dmFriendsOnly = pr.dmFriendsOnly;
					}).catch(() => {});
				} catch (e) {
				} finally {
					this.friendsLoading = false;
				}
			},
			isStuFriend(stuId) {
				if (!stuId) return false;
				return this.friendsList.some((f) => f.stuId === stuId);
			},
			isFriendReqSent(stuId) {
				if (!stuId) return false;
				return this.friendPendingOutgoing.some((r) => r.toStuId === stuId);
			},
			maskStuId(id) {
				const s = String(id || '').trim();
				if (s.length <= 4) return s;
				return s.slice(0, 2) + '****' + s.slice(-2);
			},
			copyTextValue(text, msg = '已复制') {
				const s = String(text || '').trim();
				if (!s) return;
				uni.setClipboardData({
					data: s,
					success: () => uni.showToast({ title: msg, icon: 'none' })
				});
			},
			openFriendsModal(tab = 'list') {
				if (!this.selfStuId) {
					uni.showToast({ title: '请先登录校园账号', icon: 'none' });
					return;
				}
				this.triggerLightHaptic();
				this.friendsTab = tab === 'requests' ? 'requests' : 'list';
				this.showFriendsModal = true;
				this.loadFriendsData();
			},
			toggleInlineRequests() {
				this.triggerLightHaptic();
				this.showInlineOutgoing = !this.showInlineOutgoing;
				this.loadFriendsData();
			},
			openDmPrivacySheet() {
				if (uni.getStorageSync('isDemoMode')) {
					uni.showToast({ title: '演示账号暂不支持修改隐私开关', icon: 'none' });
					return;
				}
				this.triggerLightHaptic();
				this.customSheet = {
					title: '私信防骚扰设置',
					subtitle: '自由交流的同时，你可以随时按需收紧陌生人私信权限',
					items: [
						{
							label: (!this.dmFriendsOnly ? '✓ ' : '') + '全校同学可私信（默认）',
							desc: '知道姓名或学号即可联系；陌生人回复前最多先发 3 条打招呼',
							onTap: () => this.applyDmPrivacy(false)
						},
						{
							label: (this.dmFriendsOnly ? '✓ ' : '') + '仅好友可向我发起私信（免打扰）',
							desc: '开启后陌生人无法直接私信，需先发送好友申请由你同意',
							onTap: () => this.applyDmPrivacy(true)
						}
					]
				};
			},
			async applyDmPrivacy(enabled) {
				try {
					const r = await setDmPrivacy(enabled);
					this.dmFriendsOnly = !!(r && r.dmFriendsOnly);
					this.triggerLightHaptic();
					uni.showToast({ title: (r && r.message) || '已保存设置', icon: 'none', duration: 2400 });
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '设置失败', icon: 'none' });
				}
			},
			onLongPressFriendAvatar(f) {
				if (!f || !f.stuId) return;
				this.triggerLightHaptic();
				this.customSheet = {
					title: f.displayName || f.userName || '校园好友',
					subtitle: '点击头像即可直接发起 1v1 私信',
					items: [
						{
							label: '发送私信',
							desc: '立即进入与对方的 1v1 聊天',
							onTap: () => this.startDmWithUser(f.stuId, f.userName)
						},
						{
							label: '删除好友',
							desc: '从顶部好友圈移除对方',
							danger: true,
							onTap: () => this.confirmRemoveFriend(f.stuId, f.displayName || f.userName)
						}
					]
				};
			},
			openFriendReqModal(target) {
				if (!this.selfStuId) {
					uni.showToast({ title: '请先登录校园账号', icon: 'none' });
					return;
				}
				if (!target || !target.stuId || target.stuId === this.selfStuId) return;
				if (this.isStuFriend(target.stuId)) {
					uni.showToast({ title: '你们已经是好友了', icon: 'none' });
					return;
				}
				if (uni.getStorageSync('isDemoMode')) {
					uni.showToast({ title: '演示账号仅支持本地体验，加好友请用真实学号登录', icon: 'none', duration: 2400 });
					return;
				}
				// 直接一键发送好友申请，零弹窗套娃
				this.submitFriendRequest({
					stuId: String(target.stuId).trim(),
					userName: String(target.userName || target.displayName || target.stuId).trim()
				});
			},
			async submitFriendRequest(directTarget) {
				const t = directTarget || this.friendReqTarget;
				if (!t || !t.stuId || this.friendReqSubmitting) return;
				this.friendReqSubmitting = true;
				this.friendReqTarget = null;
				try {
					const r = await sendFriendRequest({
						targetStuId: t.stuId,
						targetName: t.userName,
						note: directTarget ? '' : this.friendReqNote
					});
					this.friendReqNote = '';
					this.triggerLightHaptic();
					uni.showToast({ title: (r && r.message) || '好友申请已发送', icon: 'none', duration: 2400 });
					await this.loadFriendsData();
					if (this.showNewDmModal && this.dmUserQuery.trim()) this.loadDmUsers();
					if (this.activeDmRoom) this.refreshDmMessages();
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '发送失败', icon: 'none' });
				} finally {
					this.friendReqSubmitting = false;
				}
			},
			async handleRespondFriendReq(rq, action) {
				if (!rq || !rq.id) return;
				try {
					const r = await respondFriendRequest({ requestId: rq.id, action });
					this.triggerLightHaptic();
					uni.showToast({ title: (r && r.message) || (action === 'accept' ? '已通过好友' : '已忽略'), icon: 'success' });
					await this.loadFriendsData();
					if (action === 'accept' && this.activeDmRoom && this.activeDmPeerId && this.activeDmPeerId === rq.fromStuId) {
						this.activeDmRoom.isFriend = true;
						this.refreshDmMessages();
					}
					this.refreshDmRooms(true);
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '操作失败', icon: 'none' });
				}
			},
			confirmRemoveFriend(targetStuId, targetName) {
				if (!targetStuId) return;
				this.openConfirmDialog({
					title: '删除好友',
					content: `确认将「${targetName || targetStuId}」从校园好友通讯录移除？移除后仍可按陌生人规则私信。`,
					confirmText: '确认删除',
					danger: true,
					onConfirm: async () => {
						try {
							await removeFriend(targetStuId);
							await this.loadFriendsData();
							if (this.activeDmRoom && this.activeDmPeerId === targetStuId) {
								this.activeDmRoom.isFriend = false;
								this.refreshDmMessages();
							}
							this.refreshDmRooms(true);
							uni.showToast({ title: '已删除好友', icon: 'success' });
						} catch (e) {
							uni.showToast({ title: (e && e.message) || '删除失败', icon: 'none' });
						}
					}
				});
			},
			triggerUserCardFriend() {
				const t = this.userCardTarget;
				this.userCardTarget = null;
				if (!t || !t.stuId) return;
				if (this.isStuFriend(t.stuId)) {
					this.confirmRemoveFriend(t.stuId, t.displayName || t.userName || t.stuId);
				} else {
					this.openFriendReqModal({ stuId: t.stuId, userName: t.displayName || t.userName || t.stuId });
				}
			},
			getActiveDmPeer() {
				const room = this.activeDmRoom;
				if (!room || !Array.isArray(room.members)) return null;
				const others = room.members.filter((m) => m.stuId && m.stuId !== this.selfStuId && m.stuId !== '20241252');
				if (others.length) return others[0];
				const fallback = room.members.find((m) => m.stuId && m.stuId !== this.selfStuId);
				return fallback || null;
			},
			dmRoomIdsText(room) {
				if (!room) return '';
				if (Array.isArray(room.members) && room.members.length) {
					const nonSup = room.members.filter((m) => m && m.stuId && !m.isSupervisor && m.stuId !== this.selfStuId);
					if (nonSup.length) return nonSup.map((m) => m.stuId).join(' / ');
				}
				return room.peerStuId || '';
			},
			openDmMoreSheet() {
				const peer = this.getActiveDmPeer();
				const room = this.activeDmRoom;
				const idsText = this.activeDmPeerIdsText;
				const items = [];
				if (this.isSuperAdmin && idsText) {
					items.push({
						label: '复制对方学号 · ' + idsText,
						desc: '点击复制到剪贴板，便于后台查询或管理',
						onTap: () => this.copyTextValue(idsText, '已复制学号 ' + idsText)
					});
				}
				items.push({
					label: '刷新对话消息',
					desc: '拉取最新私信记录',
					onTap: () => this.refreshDmMessages()
				});
				if (this.isSuperAdmin && room && room.id) {
					const frozen = !!room.isFrozen;
					items.push({
						label: frozen ? '解除本次私信封禁' : '封禁本次私信对话',
						desc: frozen ? '恢复双方在该对话内正常发送消息' : '禁止该对话双方继续发送私信（仅超管可操作）',
						danger: !frozen,
						onTap: () => this.confirmToggleFreezeDmRoom(room, !frozen)
					});
				}
				if (peer && peer.stuId && peer.stuId !== this.selfStuId) {
					if (peer.stuId !== '20241252') {
						const isFri = this.isStuFriend(peer.stuId) || !!(room && room.isFriend);
						items.push({
							label: isFri ? '删除好友' : (this.isFriendReqSent(peer.stuId) ? '已发送好友申请' : '加为校园好友'),
							desc: isFri ? '从好友通讯录移除对方' : '通过后加入通讯录并解除陌生人打招呼限制',
							danger: isFri,
							onTap: () => {
								if (isFri) this.confirmRemoveFriend(peer.stuId, peer.name || room.title || peer.stuId);
								else this.openFriendReqModal({ stuId: peer.stuId, userName: peer.name || room.title || peer.stuId });
							}
						});
					}
					items.push({
						label: '举报本次对话',
						desc: '向校园管理员提交违规核查',
						onTap: () => this.openReportSheet({
							targetType: 'dm',
							targetId: room ? room.id : 0,
							targetStuId: peer.stuId,
							targetPreview: (this.dmMessages.slice(-2).map((x) => x.content || '[图片]').join(' / ')) || '私信对话',
							targetLabel: peer.name || room.title || peer.stuId
						})
					});
					if (peer.stuId !== '20241252') {
						const blocked = this.isStuBlocked(peer.stuId);
						items.push({
							label: blocked ? '解除拉黑对方' : '拉黑对方',
							desc: blocked ? '恢复接收对方私信与广场动态' : '屏蔽对方帖子、热聊发言并拒收私信',
							danger: !blocked,
							onTap: () => this.confirmToggleBlock(peer.stuId, peer.name || room.title || peer.stuId)
						});
					}
				}
				this.customSheet = {
					title: '私信安全与管理',
					subtitle: (this.isSuperAdmin && idsText) ? ('成员学号：' + idsText + ' · 如遇违规可直接封禁对话') : '如遇诈骗或违规言论可随时举报或拉黑',
					items
				};
			},
			confirmToggleFreezeDmRoom(room, freeze) {
				if (!room || !room.id) return;
				this.openConfirmDialog({
					title: freeze ? '封禁本次私信对话' : '解除私信对话封禁',
					content: freeze
						? `确认封禁「${room.title || ('会话 #' + room.id)}」？封禁后双方将无法在该对话继续发消息。`
						: `确认解除「${room.title || ('会话 #' + room.id)}」的封禁，恢复双方正常私信？`,
					confirmText: freeze ? '确认封禁' : '确认解封',
					danger: freeze,
					onConfirm: async () => {
						try {
							const r = await adminFreezeDmRoom({ roomId: room.id, frozen: freeze, reason: freeze ? '违反社区私信规范' : '' });
							if (this.activeDmRoom && this.activeDmRoom.id === room.id) {
								this.activeDmRoom.isFrozen = !!(r && r.isFrozen);
								this.activeDmRoom.frozenReason = (r && r.frozenReason) || '';
							}
							this.refreshDmRooms(true);
							uni.showToast({ title: freeze ? '已封禁该私信对话' : '已解除对话封禁', icon: 'success' });
						} catch (e) {
							uni.showToast({ title: (e && e.message) || '操作失败', icon: 'none' });
						}
					}
				});
			},
			openReportSheet(target) {
				try { uni.hideKeyboard(); } catch (e) {}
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
				const chatObj = t.chatMsg || t.quoteMsg;
				const isChat = !!chatObj;
				const isCmt = !!t.commentObj;
				this.openReportSheet({
					targetType: isChat ? 'chat' : (isCmt ? 'comment' : 'user'),
					targetId: isChat ? chatObj.id : (isCmt ? t.commentObj.id : 0),
					targetStuId: t.stuId || '',
					targetPreview: isChat ? (chatObj.content || '[图片]') : (isCmt ? t.commentObj.content : (t.displayName || t.stuId)),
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
							await this.loadFriendsData();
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
			/* ==================== 互动提醒（赞/评论/回复，点击直达原帖） ==================== */
			refreshNotifCount() {
				if (!this.selfStuId) { this.notifUnreadCount = 0; return; }
				fetchCommunityNotifications(1)
					.then((r) => {
						if (r && typeof r.unreadCount === 'number') this.notifUnreadCount = r.unreadCount;
					})
					.catch(() => {});
			},
			openNotifModal() {
				try { uni.hideKeyboard(); } catch (e) {}
				this.triggerLightHaptic();
				this.showNotifModal = true;
				this.loadNotifList();
			},
			async loadNotifList() {
				if (this.notifLoading) return;
				this.notifLoading = true;
				try {
					const r = await fetchCommunityNotifications(40);
					this.notifList = (r && r.notifications) || [];
					if (r && typeof r.unreadCount === 'number') this.notifUnreadCount = r.unreadCount;
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '加载提醒失败', icon: 'none' });
				} finally {
					this.notifLoading = false;
				}
			},
			async markAllNotifsReadClick() {
				try {
					await markCommunityNotificationsRead(0);
					this.notifUnreadCount = 0;
					this.notifList = this.notifList.map((x) => ({ ...x, isRead: true }));
					this.triggerLightHaptic();
				} catch (e) {}
			},
			async onTapNotifRow(n) {
				if (!n) return;
				if (!n.isRead) {
					n.isRead = true;
					this.notifUnreadCount = Math.max(0, this.notifUnreadCount - 1);
					markCommunityNotificationsRead(n.id).catch(() => {});
				}
				if (!n.postId) return;
				const existing = this.posts.find((p) => p.id === n.postId);
				if (existing) {
					this.showNotifModal = false;
					this.openPostDetail(existing);
					return;
				}
				try {
					uni.showLoading({ title: '打开原帖…' });
					const r = await fetchPostDetail(n.postId);
					uni.hideLoading();
					if (r && r.post) {
						this.showNotifModal = false;
						this.openPostDetail(r.post);
					} else {
						uni.showToast({ title: '原帖已删除', icon: 'none' });
					}
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: (e && e.message) || '原帖已删除', icon: 'none' });
				}
			},
			/* ==================== 管理员信箱（违规帖子/热聊/评论一键处置） ==================== */
			refreshAdminInboxCount() {
				if (!this.isAdminUser) return;
				fetchAdminInboxReports('open', 1)
					.then((r) => {
						if (r && typeof r.openCount === 'number') {
							this.adminInboxOpenCount = r.openCount;
						}
					})
					.catch(() => {});
			},
			openAdminInbox() {
				if (!this.isAdminUser) return;
				try { uni.hideKeyboard(); } catch (e) {}
				this.triggerLightHaptic();
				this.showAdminInbox = true;
				this.loadAdminInbox();
			},
			switchAdminInboxTab(val) {
				if (this.adminInboxStatus === val) return;
				this.adminInboxStatus = val;
				this.triggerLightHaptic();
				this.loadAdminInbox();
			},
			async loadAdminInbox() {
				if (!this.isAdminUser || this.adminInboxLoading) return;
				this.adminInboxLoading = true;
				try {
					const r = await fetchAdminInboxReports(this.adminInboxStatus, 60);
					this.adminInboxList = (r && r.reports) || [];
					if (r && typeof r.openCount === 'number') {
						this.adminInboxOpenCount = r.openCount;
					}
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '拉取信箱失败', icon: 'none' });
				} finally {
					this.adminInboxLoading = false;
				}
			},
			reportTypeLabel(t) {
				const map = { post: '广场帖子', chat: '热聊发言', comment: '帖子评论', dm: '私信对话', user: '用户举报' };
				return map[t] || '社区内容';
			},
			handleInboxAction(r, action) {
				if (!r || !r.id) return;
				const labelMap = {
					delete: r.target_type === 'chat' ? '撤回该热聊发言并结单' : '删除该违规内容并结单',
					mute: '删除/撤回该违规内容，并对发布者禁言 24 小时',
					ban: '删除/撤回该违规内容，并对发布者全站封禁 24 小时',
					ignore: '忽略该条举报，不删除原内容'
				};
				const who = r.realAuthorName || r.realStuId || '该用户';
				const exec = async () => {
					try {
						uni.showLoading({ title: '处置中…' });
						const res = await resolveAdminInboxReport({ id: r.id, action, hours: 24 });
						uni.hideLoading();
						this.triggerLightHaptic();
						if (res && typeof res.openCount === 'number') {
							this.adminInboxOpenCount = res.openCount;
						}
						uni.showToast({ title: (res && res.message) || '已处理', icon: 'success' });
						this.loadAdminInbox();
						if (action === 'delete' || action === 'mute' || action === 'ban') {
							if (r.target_type === 'post') this.refreshPosts(true);
							if (r.target_type === 'chat') this.refreshAll();
						}
					} catch (e) {
						uni.hideLoading();
						uni.showToast({ title: (e && e.message) || '处置失败', icon: 'none' });
					}
				};
				if (action === 'ignore') {
					exec();
					return;
				}
				this.openConfirmDialog({
					title: action === 'ban' ? '确认封禁并清理违规' : (action === 'mute' ? '确认禁言并清理违规' : '确认清理违规内容'),
					content: `对象：${who}。将执行：${labelMap[action]}，确认继续？`,
					confirmText: '确认执行',
					danger: action !== 'ignore',
					onConfirm: exec
				});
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
					if (r.strangerQuota) this.dmQuota = r.strangerQuota;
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
			onLongPressDmMsg(m) {
				if (!m || m.revoked) return;
				this.triggerLightHaptic();
				const items = [];
				if (m.content) {
					items.push({
						label: '复制文字',
						desc: '复制消息内容到剪贴板',
						icon: COPY_ICO_SVG,
						onTap: () => {
							uni.setClipboardData({
								data: m.content,
								success: () => uni.showToast({ title: '已复制', icon: 'none' })
							});
						}
					});
				}
				if (this.canRecallMessage(m)) {
					items.push({
						label: '撤回这条消息',
						desc: '发送 2 分钟内可撤回',
						icon: RECALL_ICO_SVG,
						onTap: () => this.doRecallDm(m)
					});
				}
				if (!items.length) return;
				this.customSheet = {
					title: '私信消息操作',
					subtitle: m.isOwn ? '我发送的消息' : (m.userName || '对方消息'),
					items
				};
			},
			async doRecallDm(m) {
				if (!this.activeDmRoom || !m) return;
				try {
					const r = await recallDmMessage(this.activeDmRoom.id, m.id);
					m.revoked = true;
					m.revokedText = (r && r.revokedText) || '你撤回了一条消息';
					m.content = '';
					m.imageUrl = '';
					this.triggerLightHaptic();
					uni.showToast({ title: '已撤回', icon: 'none' });
				} catch (e) {
					uni.showToast({ title: (e && e.message) || '撤回失败', icon: 'none' });
				}
			},
			async submitDmMessage() {
				if (!this.activeDmRoom || this.dmSending) return;
				const text = this.dmDraftText;
				if (!text) return;
				this.dmSending = true;
				try {
					const r = await sendDmMessage(this.activeDmRoom.id, text);
					this.dmDraft = '';
					if (r && r.strangerQuota) this.dmQuota = r.strangerQuota;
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
		background-color: #F6F7F9;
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
		position: relative;
		background-color: #F6F7F9;
	}

	/* 极简高对比杂志感顶栏 + 炭黑弹性指示条 */
	.hero-header {
		height: 54px;
		padding: 0 16px;
		background-color: #FFFFFF;
		border-bottom: 1px solid rgba(17, 24, 39, 0.05);
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-shrink: 0;
	}

	.hero-tabs {
		position: relative;
		display: flex;
		align-items: center;
		height: 44px;
	}

	.hero-tab {
		position: relative;
		width: 66px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
	}

	.hero-tab-txt {
		font-size: 16px;
		font-weight: 600;
		color: #9CA3AF;
		transition: font-size 0.22s ease, color 0.22s ease;
	}

	.hero-tab.active .hero-tab-txt {
		font-size: 20px;
		font-weight: 800;
		color: #111827;
		letter-spacing: -0.3px;
	}

	.hero-tab-bar {
		position: absolute;
		bottom: 2px;
		left: 22px;
		width: 22px;
		height: 3px;
		border-radius: 999px;
		background-color: #111827;
		transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.hero-actions {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.hero-ico-btn {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease, background-color 0.2s ease;
	}

	.hero-ico-btn:active { transform: scale(0.9); }
	.hero-ico-btn.active { background-color: #E5E7EB; }

	.hero-ico { width: 17px; height: 17px; display: block; }

	.hero-live-pill {
		height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		gap: 6px;
		transition: transform 0.14s ease;
	}

	.hero-live-pill:active { transform: scale(0.94); }
	.hero-live-txt { font-size: 12px; font-weight: 600; color: #374151; }

	/* 原生横滑容器 */
	.sub-swiper {
		flex: 1;
		min-height: 0;
		width: 100%;
	}

	.sub-swiper-item {
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	/* 广场实时搜索栏 */
	.plaza-search-wrap {
		padding: 8px 14px 4px;
		background-color: #FFFFFF;
		flex-shrink: 0;
		animation: panelIn 0.2s ease both;
	}

	.plaza-search-box {
		height: 38px;
		padding: 0 13px;
		border-radius: 999px;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.plaza-search-ico { width: 16px; height: 16px; opacity: 0.55; flex-shrink: 0; }
	.plaza-search-input { flex: 1; font-size: 13.5px; color: #111827; }
	.plaza-search-clear { font-size: 12px; font-weight: 600; color: #4B5563; padding: 2px 4px; }

	/* 广场顶部一键发帖 + 快捷匿名胶囊卡 */
	.quick-compose-card {
		background-color: #FFFFFF;
		border-radius: 18px;
		padding: 11px 12px;
		margin-bottom: 12px;
		border: 1px solid rgba(17, 24, 39, 0.05);
		box-shadow: 0 2px 10px rgba(17, 24, 39, 0.03);
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.quick-compose-prompt {
		flex: 1;
		height: 36px;
		padding: 0 13px;
		border-radius: 999px;
		background-color: #F4F5F7;
		display: flex;
		align-items: center;
		transition: background-color 0.15s ease;
	}

	.quick-compose-prompt:active { background-color: #EAECEF; }
	.quick-compose-txt { font-size: 13px; color: #6B7280; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

	.quick-anon-pill {
		height: 34px;
		padding: 0 11px;
		border-radius: 999px;
		background-color: #F3F4F6;
		border: 1px solid rgba(17, 24, 39, 0.06);
		display: flex;
		align-items: center;
		gap: 4px;
		flex-shrink: 0;
		transition: transform 0.14s ease, background-color 0.15s ease;
	}

	.quick-anon-pill:active { transform: scale(0.92); background-color: #E5E7EB; }
	.quick-anon-ico { width: 15px; height: 15px; display: block; }
	.quick-anon-txt { font-size: 12px; font-weight: 700; color: #374151; }

	.post-head-right {
		display: flex;
		align-items: center;
		gap: 4px;
		flex-shrink: 0;
	}

	.post-more-btn {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: background-color 0.15s ease;
	}

	.post-more-btn:active { background-color: #F3F4F6; }
	.post-more-ico { width: 17px; height: 17px; opacity: 0.55; display: block; }

	.post-act.pill {
		padding: 6px 13px;
		border-radius: 999px;
		background-color: #F5F6F8;
	}

	.post-act.pill.liked {
		background-color: #FEF2F2;
	}

	.post-act.pill.dm-pill {
		background-color: #F5F6F8;
		margin-left: auto;
	}

	/* 热聊可收放安全提醒条（极简浅灰统一质感） */
	.chat-safety-strip {
		margin: 8px 14px 4px;
		padding: 9px 13px;
		border-radius: 14px;
		background-color: #FFFFFF;
		border: 1px solid rgba(17, 24, 39, 0.06);
		flex-shrink: 0;
	}

	.chat-safety-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.chat-safety-brief {
		flex: 1;
		font-size: 11.5px;
		font-weight: 500;
		color: #4B5563;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.chat-safety-toggle {
		font-size: 11px;
		font-weight: 600;
		color: #374151;
		padding: 2px 8px;
		border-radius: 999px;
		background-color: #F3F4F6;
		flex-shrink: 0;
	}

	.chat-safety-full {
		display: block;
		margin-top: 7px;
		padding-top: 7px;
		border-top: 1px solid #F3F4F6;
		font-size: 11.5px;
		line-height: 1.55;
		color: #6B7280;
	}

	/* 私信顶部快捷搜索条 */
	.dm-quick-bar {
		margin-bottom: 12px;
		height: 40px;
		padding: 0 14px;
		border-radius: 999px;
		background-color: #FFFFFF;
		border: 1px solid rgba(17, 24, 39, 0.06);
		display: flex;
		align-items: center;
		gap: 8px;
		transition: transform 0.14s ease;
	}

	.dm-quick-bar:active { transform: scale(0.985); }
	.dm-quick-txt { font-size: 13px; color: #9CA3AF; font-weight: 500; }

	.dm-avatar.has-unread {
		box-shadow: 0 0 0 2px #FFFFFF, 0 0 0 3.5px rgba(17, 24, 39, 0.2);
	}

	/* 右下角悬浮单手炭黑行动按钮（与首页主按钮完全同源） */
	.community-fab {
		position: fixed;
		right: 18px;
		bottom: calc(env(safe-area-inset-bottom, 0px) + 102px);
		height: 46px;
		padding: 0 18px;
		border-radius: 999px;
		background-color: #111827;
		box-shadow: 0 10px 24px rgba(17, 24, 39, 0.24);
		display: flex;
		align-items: center;
		gap: 5px;
		z-index: 40;
		transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
		animation: fabPop 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	.community-fab:active { transform: scale(0.92); }
	.fab-plus { font-size: 19px; font-weight: 700; color: #FFFFFF; line-height: 1; margin-top: -1px; }
	.fab-label { font-size: 13.5px; font-weight: 700; color: #FFFFFF; letter-spacing: 0.2px; }

	@keyframes fabPop {
		from { opacity: 0; transform: scale(0.84) translateY(8px); }
		to { opacity: 1; transform: scale(1) translateY(0); }
	}

	/* 顶部导航栏与 120fps 滑动胶囊 */
	.top-header {
		height: 56px;
		padding: 0 16px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		background-color: #FFFFFF;
		border-bottom: 1px solid rgba(15, 23, 42, 0.05);
		flex-shrink: 0;
	}

	.seg-tabs {
		position: relative;
		width: 210px;
		height: 38px;
		display: flex;
		align-items: center;
		background-color: #F1F4F9;
		border-radius: 999px;
		padding: 3px;
		box-sizing: border-box;
	}

	.seg-slider {
		position: absolute;
		top: 3px;
		left: 3px;
		width: calc((100% - 6px) / 3);
		height: 32px;
		border-radius: 999px;
		background-color: #FFFFFF;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08), 0 0 1px rgba(15, 23, 42, 0.06);
		transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
		z-index: 1;
	}

	.seg-item {
		position: relative;
		z-index: 2;
		flex: 1;
		height: 32px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
	}

	.seg-txt {
		font-size: 13.5px;
		font-weight: 600;
		color: #64748B;
		transition: color 0.2s ease;
	}

	.seg-item.active .seg-txt {
		color: #0F172A;
		font-weight: 800;
	}

	.seg-badge {
		min-width: 16px;
		height: 16px;
		padding: 0 4px;
		border-radius: 999px;
		background-color: #F43F5E;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		box-shadow: 0 2px 6px rgba(244, 63, 94, 0.32);
	}

	.seg-badge-txt {
		font-size: 9.5px;
		font-weight: 800;
		color: #FFFFFF;
		line-height: 1;
	}

	.header-cta {
		height: 34px;
		padding: 0 15px;
		border-radius: 999px;
		background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
		box-shadow: 0 4px 12px rgba(15, 23, 42, 0.16);
		display: flex;
		align-items: center;
		gap: 4px;
		transition: transform 0.15s ease, opacity 0.15s ease;
	}

	.header-cta:active { transform: scale(0.93); opacity: 0.9; }
	.header-cta-plus { font-size: 15px; font-weight: 700; color: #FFFFFF; line-height: 1; margin-top: -1px; }
	.header-cta-txt { font-size: 12.5px; font-weight: 700; color: #FFFFFF; }

	.header-ghost-btn {
		height: 32px;
		padding: 0 14px;
		border-radius: 999px;
		background-color: #F1F4F9;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.15s ease;
	}

	.header-ghost-btn:active { transform: scale(0.94); }
	.header-ghost-txt { font-size: 12px; font-weight: 600; color: #475569; }

	.sub-body {
		height: 100%;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
	}

	.panel-anim {
		animation: panelIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes panelIn {
		from { opacity: 0.35; transform: translate3d(0, 6px, 0); }
		to { opacity: 1; transform: translate3d(0, 0, 0); }
	}

	/* 热聊厅顶部状态栏 + 呼吸绿点 */
	.group-strip {
		height: 40px;
		padding: 0 16px;
		background-color: #FFFFFF;
		border-bottom: 1px solid rgba(15, 23, 42, 0.05);
		display: flex;
		align-items: center;
		gap: 8px;
		flex-shrink: 0;
	}

	.group-dot-wrap {
		position: relative;
		width: 14px;
		height: 14px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.group-dot-ring {
		position: absolute;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background-color: rgba(34, 197, 94, 0.28);
		animation: livePulse 2s ease-out infinite;
	}

	.group-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background-color: #22C55E;
		position: relative;
		z-index: 2;
	}

	@keyframes livePulse {
		0% { transform: scale(0.65); opacity: 0.9; }
		75% { transform: scale(1.45); opacity: 0; }
		100% { transform: scale(1.45); opacity: 0; }
	}

	.group-strip-title { font-size: 13px; font-weight: 800; color: #0F172A; }
	.group-strip-sub { font-size: 11px; color: #94A3B8; margin-left: auto; }

	/* 圆形头像（支持真实照片头像、假面图标与文字降级） */
	.avatar-circle {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
	}

	.avatar-photo {
		width: 100%;
		height: 100%;
		display: block;
		border-radius: 50%;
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
		padding: 64px 28px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		text-align: center;
	}

	.empty-medallion {
		width: 68px;
		height: 68px;
		border-radius: 22px;
		background: linear-gradient(145deg, #EFF6FF 0%, #DBEAFE 100%);
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 4px;
		box-shadow: 0 6px 18px rgba(37, 99, 235, 0.10);
	}

	.empty-medallion.sm { width: 52px; height: 52px; border-radius: 16px; }
	.empty-medallion-ico { width: 32px; height: 32px; }
	.empty-medallion-ico.sm { width: 24px; height: 24px; }

	.empty-cta-btn {
		margin-top: 8px;
		padding: 10px 22px;
		border-radius: 999px;
		background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
		box-shadow: 0 6px 16px rgba(15, 23, 42, 0.16);
		transition: transform 0.15s ease;
	}

	.empty-cta-btn:active { transform: scale(0.94); }
	.empty-cta-txt { font-size: 13px; font-weight: 700; color: #FFFFFF; }

	.empty-sm { padding: 28px 16px; text-align: center; }
	.empty-title { font-size: 15.5px; font-weight: 800; color: #0F172A; }
	.empty-desc { font-size: 12.5px; color: #94A3B8; line-height: 1.55; max-width: 250px; }

	.chat-item {
		display: flex;
		align-items: flex-start;
		gap: 9px;
		margin-top: 15px;
		animation: msgIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes msgIn {
		from { opacity: 0; transform: translate3d(0, 8px, 0) scale(0.98); }
		to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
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
		background-color: #111827;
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
		border-radius: 6px 18px 18px 18px;
		padding: 10px 14px;
		max-width: 100%;
		border: 1px solid rgba(15, 23, 42, 0.05);
		box-shadow: 0 3px 10px rgba(15, 23, 42, 0.04);
	}

	/* 实名消息气泡：自己校园海蓝 / 对方纯白（与匿名炭黑/石板灰形成一眼区分） */
	.msg-bubble.own {
		background-color: #2563EB;
		border-radius: 18px 6px 18px 18px;
		border-color: transparent;
		box-shadow: 0 3px 12px rgba(37, 99, 235, 0.22);
	}

	.msg-text { font-size: 14.5px; line-height: 1.55; color: #0F172A; word-break: break-all; }
	.msg-text.own { color: #FFFFFF; }

	.msg-img-wrap {
		border-radius: 16px;
		overflow: hidden;
		background-color: #E2E8F0;
		border: 1px solid rgba(15, 23, 42, 0.06);
		box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
		margin-bottom: 4px;
	}

	.msg-img {
		width: 184px;
		max-height: 230px;
		display: block;
		border-radius: 16px;
	}

	.img-pick-btn {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background-color: #F1F4F9;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: transform 0.14s ease, background-color 0.14s ease;
	}

	.img-pick-btn:active { transform: scale(0.9); background-color: #E2E8F0; }
	.img-pick-btn.disabled { opacity: 0.4; }
	.img-pick-ico { width: 20px; height: 20px; display: block; }

	.revoked-tip { flex: 1; display: flex; justify-content: center; padding: 6px 0; }
	.revoked-text { font-size: 11px; color: #94A3B8; background: rgba(148, 163, 184, 0.16); padding: 4px 12px; border-radius: 999px; }

	.mute-bar { background: #FEF2F2; padding: 6px 16px; text-align: center; }
	.mute-text { font-size: 11px; color: #DC2626; }

	.chat-input-dock {
		margin: 6px 14px calc(env(safe-area-inset-bottom, 0px) + 88px);
		padding: 7px 9px;
		background-color: rgba(255, 255, 255, 0.96);
		border-radius: 26px;
		border: 1px solid rgba(15, 23, 42, 0.07);
		box-shadow: 0 8px 24px rgba(15, 23, 42, 0.07);
		display: flex;
		align-items: flex-end;
		gap: 8px;
		flex-shrink: 0;
	}

	.chat-input-dock.is-kb { margin-bottom: 10px; }

	.dm-input-bar {
		padding: 9px 14px calc(env(safe-area-inset-bottom, 0px) + 10px);
		background-color: #FFFFFF;
		border-top: 1px solid rgba(15, 23, 42, 0.05);
		display: flex;
		align-items: flex-end;
		gap: 8px;
		flex-shrink: 0;
	}

	.input-box {
		flex: 1;
		min-height: 36px;
		max-height: 96px;
		padding: 8px 14px;
		font-size: 14px;
		line-height: 20px;
		background-color: #F4F6FA;
		border-radius: 18px;
		box-sizing: border-box;
		color: #0F172A;
	}

	.send-btn {
		height: 36px;
		padding: 0 17px;
		border-radius: 999px;
		background-color: #111827;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: transform 0.14s ease, opacity 0.18s ease, background-color 0.2s ease;
	}

	.send-btn:active { transform: scale(0.92); }
	.send-btn.disabled { opacity: 0.35; box-shadow: none; }
	.send-text { font-size: 13px; font-weight: 700; color: #FFFFFF; }

	/* 广场分类筛选（纯白通栏 + 炭黑选中态） */
	.tag-filter-scroll {
		background-color: #FFFFFF;
		border-bottom: 1px solid rgba(17, 24, 39, 0.05);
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
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 6px 14px;
		border-radius: 999px;
		background-color: #F3F4F6;
		flex-shrink: 0;
		white-space: nowrap;
		transition: transform 0.14s ease, background-color 0.2s ease;
	}

	.tag-chip.is-anon-chip {
		background: linear-gradient(135deg, #F5F3FF 0%, #EEF2FF 100%);
		border: 1px solid rgba(124, 58, 237, 0.16);
	}

	.tag-chip.is-anon-chip .tag-chip-txt {
		color: #6D28D9;
		font-weight: 700;
	}

	.tag-chip.is-anon-chip.active {
		background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 58%, #A855F7 100%);
		border-color: transparent;
		box-shadow: 0 4px 14px rgba(124, 58, 237, 0.34);
	}

	.tag-chip.is-anon-chip.active .tag-chip-txt {
		color: #FFFFFF;
	}

	.tag-chip-mask-ico {
		width: 14px;
		height: 14px;
		display: block;
		flex-shrink: 0;
	}

	.tag-chip:active { transform: scale(0.93); }
	.tag-chip.active {
		background-color: #0F172A;
		box-shadow: 0 3px 10px rgba(15, 23, 42, 0.16);
	}
	.tag-chip-txt { font-size: 12.5px; font-weight: 600; color: #475569; white-space: nowrap; }
	.tag-chip.active .tag-chip-txt { color: #FFFFFF; font-weight: 700; }

	.feed-scroll {
		flex: 1;
		min-height: 0;
		padding: 12px 14px 0;
		box-sizing: border-box;
	}

	/* 骨架屏 */
	.skel-list { display: flex; flex-direction: column; gap: 12px; }
	.skel-card {
		background-color: #FFFFFF;
		border-radius: 20px;
		padding: 16px;
		border: 1px solid rgba(15, 23, 42, 0.04);
	}
	.skel-head { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
	.skel-avatar { width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0; }
	.skel-meta { flex: 1; display: flex; flex-direction: column; gap: 6px; }
	.skel-line { height: 12px; border-radius: 999px; margin-bottom: 8px; }
	.skel-line.w-25 { width: 26%; height: 10px; margin-bottom: 0; }
	.skel-line.w-40 { width: 42%; margin-bottom: 0; }
	.skel-line.w-65 { width: 65%; margin-bottom: 0; }
	.skel-line.w-85 { width: 88%; }
	.skel-shimmer {
		background: linear-gradient(90deg, #F1F4F9 25%, #E6EBF3 50%, #F1F4F9 75%);
		background-size: 200% 100%;
		animation: skelSweep 1.3s ease-in-out infinite;
	}
	@keyframes skelSweep {
		0% { background-position: 100% 0; }
		100% { background-position: -100% 0; }
	}

	.post-card {
		position: relative;
		overflow: hidden;
		background-color: #FFFFFF;
		border-radius: 20px;
		padding: 16px 16px 12px;
		margin-bottom: 12px;
		border: 1px solid rgba(15, 23, 42, 0.045);
		box-shadow: 0 4px 18px rgba(15, 23, 42, 0.035);
		transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.post-card.is-anon-card {
		background: linear-gradient(180deg, #F9F7FF 0%, #FFFFFF 36%);
		border: 1px solid rgba(124, 58, 237, 0.16);
		box-shadow: 0 6px 22px rgba(99, 102, 241, 0.08);
	}

	.anon-card-beam {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 3px;
		background: linear-gradient(90deg, #4F46E5 0%, #9333EA 52%, #EC4899 100%);
	}

	.card-burst-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		pointer-events: none;
		z-index: 8;
	}

	.card-burst-heart {
		width: 82px;
		height: 82px;
		animation: bigHeartBurst 0.66s cubic-bezier(0.22, 1, 0.36, 1) forwards;
		filter: drop-shadow(0 8px 18px rgba(244, 63, 94, 0.42));
	}

	@keyframes bigHeartBurst {
		0% { opacity: 0; transform: scale(0.32) rotate(-10deg); }
		28% { opacity: 1; transform: scale(1.2) rotate(5deg); }
		52% { opacity: 1; transform: scale(0.95) rotate(-2deg); }
		100% { opacity: 0; transform: scale(1.38) translateY(-18px); }
	}

	.post-card:active { transform: scale(0.988); }

	.post-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 11px;
	}

	.post-author-wrap {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.post-author-meta {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.post-author-row {
		display: flex;
		align-items: center;
		gap: 5px;
		flex-wrap: wrap;
	}

	.post-author-row-single {
		flex-wrap: nowrap;
		gap: 4px;
		min-width: 0;
	}

	.post-author-row-single .post-author {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		min-width: 0;
		flex-shrink: 1;
	}

	.post-author-row-single .pin-post-badge,
	.post-author-row-single .anon-post-badge,
	.post-author-row-single .super-admin-badge,
	.post-author-row-single .admin-badge,
	.post-author-row-single .hot-post-badge {
		flex-shrink: 0;
		white-space: nowrap;
	}

	.post-author-row-single .pin-post-badge {
		padding: 1px 5px;
	}

	.post-author-row-single .super-admin-badge,
	.post-author-row-single .admin-badge,
	.post-author-row-single .anon-post-badge {
		padding: 1px 5px;
	}

	.post-author-row-single .hot-post-badge {
		padding: 1px 5px;
	}

	.post-meta-sub {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		margin-top: 1px;
	}

	.post-author { font-size: 13.5px; font-weight: 700; color: #0F172A; }
	.post-time { font-size: 11px; color: #94A3B8; flex-shrink: 0; }

	/* 克制低饱和度帖子类型彩色标签（一眼扫清类型，不破坏整体极简底盘） */
	.post-tag-pill {
		font-size: 11px;
		font-weight: 700;
		color: #4B5563;
		background-color: #F3F4F6;
		padding: 3px 9px;
		border-radius: 999px;
		flex-shrink: 0;
	}
	.post-tag-pill.tone-daily { color: #2563EB; background-color: #EFF6FF; }
	.post-tag-pill.tone-help  { color: #B45309; background-color: #FFFBEB; }
	.post-tag-pill.tone-lost  { color: #DC2626; background-color: #FEF2F2; }
	.post-tag-pill.tone-rant  { color: #7C3AED; background-color: #F5F3FF; }
	.post-tag-pill.tone-trade { color: #059669; background-color: #ECFDF5; }
	.post-tag-pill.tone-share { color: #0E7490; background-color: #ECFEFF; }

	.compose-tag-chip.active.tone-daily { background-color: #2563EB; box-shadow: none; }
	.compose-tag-chip.active.tone-help  { background-color: #D97706; box-shadow: none; }
	.compose-tag-chip.active.tone-lost  { background-color: #DC2626; box-shadow: none; }
	.compose-tag-chip.active.tone-rant  { background-color: #7C3AED; box-shadow: none; }
	.compose-tag-chip.active.tone-trade { background-color: #059669; box-shadow: none; }
	.compose-tag-chip.active.tone-share { background-color: #0891B2; box-shadow: none; }
	.compose-tag-chip.active.is-dark .tag-chip-txt { color: #FFFFFF; }

	/* 排序栏 + 置顶徽标 + 活跃热帖标识 */
	.feed-sort-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 4px 10px;
	}

	.feed-sort-hint {
		font-size: 11.5px;
		color: #9CA3AF;
		font-weight: 500;
	}

	.feed-sort-tabs {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.feed-sort-tab {
		font-size: 12px;
		font-weight: 600;
		color: #9CA3AF;
		padding: 2px 4px;
		transition: color 0.16s ease;
	}

	.feed-sort-tab.active {
		color: #111827;
		font-weight: 800;
	}

	.feed-sort-sep {
		font-size: 11px;
		color: #D1D5DB;
	}

	.post-card.is-pinned-card {
		border-color: rgba(17, 24, 39, 0.14);
		box-shadow: 0 4px 16px rgba(17, 24, 39, 0.055);
	}

	.pin-post-badge {
		font-size: 9.5px;
		font-weight: 700;
		color: #FFFFFF;
		background-color: #111827;
		border-radius: 6px;
		padding: 1.5px 6px;
		line-height: 1.35;
	}

	.hot-post-badge {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 1px 6px;
		border-radius: 999px;
		background-color: #FFF1F2;
		border: 1px solid rgba(225, 29, 72, 0.14);
	}

	.hot-badge-ico { width: 11px; height: 11px; display: block; }
	.hot-badge-txt { font-size: 9.5px; font-weight: 700; color: #E11D48; line-height: 1.35; }

	.post-title {
		display: block;
		font-size: 16px;
		font-weight: 800;
		color: #0F172A;
		margin-bottom: 6px;
		line-height: 1.42;
		letter-spacing: -0.1px;
	}

	.post-content {
		display: block;
		font-size: 14.5px;
		color: #1E293B;
		line-height: 1.68;
		word-break: break-all;
	}

	/* 帖子多图网格 */
	.post-img-grid {
		margin-top: 11px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.post-img-item {
		border-radius: 14px;
		background-color: #F1F5F9;
		border: 1px solid rgba(15, 23, 42, 0.04);
		box-sizing: border-box;
	}

	.post-img-grid.grid-1 .post-img-item {
		width: 100%;
		height: 210px;
	}

	.post-img-grid.grid-2 .post-img-item,
	.post-img-grid.grid-4 .post-img-item {
		width: calc((100% - 6px) / 2);
		height: 152px;
	}

	.post-img-grid.grid-3 .post-img-item {
		width: calc((100% - 12px) / 3);
		height: 108px;
	}

	.post-foot {
		margin-top: 13px;
		padding-top: 11px;
		border-top: 1px solid rgba(15, 23, 42, 0.045);
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.post-act {
		display: flex;
		align-items: center;
		gap: 5px;
		padding: 3px 5px;
		border-radius: 8px;
		transition: transform 0.14s ease, background-color 0.14s ease;
	}

	.post-act:active { transform: scale(0.92); background-color: #F8FAFC; }
	.post-act-ico { width: 17px; height: 17px; display: block; flex-shrink: 0; }
	.post-act-ico.sm { width: 15px; height: 15px; }
	.post-act-txt { font-size: 12.5px; font-weight: 600; color: #64748B; }
	.post-act.liked .post-act-txt { color: #F43F5E; font-weight: 700; }
	.post-act.like-pop .post-act-ico { animation: likePop 0.34s cubic-bezier(0.22, 1, 0.36, 1); }

	@keyframes likePop {
		0% { transform: scale(1); }
		40% { transform: scale(1.38); }
		75% { transform: scale(0.92); }
		100% { transform: scale(1); }
	}

	.post-act-dm { color: #374151; }
	.post-act-del { margin-left: auto; }
	.post-act-del-txt { font-size: 12px; color: #EF4444; font-weight: 600; }

	/* 帖子详情动作行：高频互动单行胶囊 + 右侧「更多」统一收口低频/管理操作 */
	.post-foot-detail {
		flex-wrap: nowrap;
		gap: 8px;
		padding-top: 14px;
		border-top: 1px solid #F1F5F9;
	}
	.post-foot-detail .post-act {
		flex-shrink: 0;
		white-space: nowrap;
	}
	.post-foot-detail .post-act-more {
		margin-left: auto;
		background-color: #F3F4F6;
	}
	.post-foot-detail .post-act-txt,
	.post-foot-detail .post-act-del-txt {
		white-space: nowrap;
	}

	/* 私信列表（清爽 1v1 卡片 + 红点未读） */
	.dm-room-card {
		background-color: #FFFFFF;
		border-radius: 20px;
		padding: 14px 15px;
		margin-bottom: 10px;
		display: flex;
		align-items: center;
		gap: 13px;
		border: 1px solid rgba(15, 23, 42, 0.045);
		box-shadow: 0 4px 16px rgba(15, 23, 42, 0.035);
		transition: transform 0.15s ease;
	}

	.dm-room-card:active { transform: scale(0.985); }

	.dm-avatar-wrap {
		position: relative;
		flex-shrink: 0;
	}

	.dm-avatar {
		width: 48px;
		height: 48px;
		border-radius: 50%;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
	}

	.dm-avatar-txt { font-size: 18px; font-weight: 800; color: #FFFFFF; }

	.dm-unread-dot {
		position: absolute;
		top: -3px;
		right: -4px;
		min-width: 19px;
		height: 19px;
		padding: 0 5px;
		border-radius: 999px;
		background-color: #F43F5E;
		border: 2px solid #FFFFFF;
		box-shadow: 0 2px 6px rgba(244, 63, 94, 0.35);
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
	.dm-room-chev { font-size: 18px; color: #CBD5E1; font-weight: 600; flex-shrink: 0; }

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

	/* 私信聊天顶栏（圆形返回/更多按钮 + 居中人物信息） */
	.dm-nav {
		height: 56px;
		padding: 0 14px;
		background-color: #FFFFFF;
		border-bottom: 1px solid rgba(15, 23, 42, 0.05);
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-shrink: 0;
	}

	.dm-nav-icon-btn {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background-color: #F4F6FA;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: transform 0.14s ease, background-color 0.14s ease;
	}

	.dm-nav-icon-btn:active { transform: scale(0.9); background-color: #E2E8F0; }
	.dm-nav-ico { width: 19px; height: 19px; display: block; }
	.dm-nav-center { flex: 1; display: flex; justify-content: center; min-width: 0; padding: 0 8px; }
	.dm-nav-user { display: flex; align-items: center; gap: 8px; max-width: 100%; }
	.dm-nav-meta { display: flex; flex-direction: column; min-width: 0; }
	.dm-nav-title { font-size: 15px; font-weight: 800; color: #0F172A; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.25; }
	.dm-nav-sub { font-size: 10.5px; color: #16A34A; font-weight: 600; line-height: 1.2; margin-top: 1px; }

	/* 安全提醒轻暖色玻璃卡片 */
	.dm-safety-card {
		margin: 12px 2px 10px;
		padding: 12px 14px;
		border-radius: 16px;
		background: linear-gradient(135deg, #FFFDF7 0%, #FFFFFF 100%);
		border: 1px solid rgba(217, 119, 6, 0.16);
		box-shadow: 0 3px 12px rgba(217, 119, 6, 0.05);
	}

	.dm-safety-head {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 5px;
	}

	.dm-safety-ico { width: 16px; height: 16px; display: block; flex-shrink: 0; }
	.dm-safety-title { font-size: 12.5px; font-weight: 800; color: #92400E; }
	.dm-safety-body { display: block; font-size: 11.5px; color: #64748B; line-height: 1.6; }

	.dm-sys-pill {
		margin: 4px auto 10px;
		padding: 5px 13px;
		border-radius: 999px;
		background-color: rgba(15, 23, 42, 0.055);
		align-self: center;
		text-align: center;
	}

	.dm-sys-pill-txt { font-size: 11px; color: #64748B; font-weight: 600; }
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
		overflow: hidden;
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

	/* 底部抽屉弹层（丝滑渐显 + 弹簧上滑入场） */
	.modal-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(15, 23, 42, 0.44);
		z-index: 950;
		display: flex;
		align-items: flex-end;
		animation: maskFadeIn 0.2s ease-out both;
	}

	.modal-sheet {
		width: 100%;
		background-color: #FFFFFF;
		border-radius: 26px 26px 0 0;
		padding: 18px 16px calc(env(safe-area-inset-bottom, 0px) + 16px);
		box-sizing: border-box;
		max-height: 86vh;
		display: flex;
		flex-direction: column;
		box-shadow: 0 -10px 36px rgba(15, 23, 42, 0.14);
		animation: sheetSlideUp 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes maskFadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	@keyframes sheetSlideUp {
		from { transform: translate3d(0, 48px, 0); opacity: 0.65; }
		to { transform: translate3d(0, 0, 0); opacity: 1; }
	}

	@keyframes dialogPopIn {
		from { transform: scale(0.9); opacity: 0; }
		to { transform: scale(1); opacity: 1; }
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

	.post-loc-pill {
		display: inline-flex;
		align-items: center;
		margin-top: 8px;
		padding: 4px 10px;
		border-radius: 999px;
		background-color: #EFF6FF;
		border: 1px solid rgba(37, 99, 235, 0.16);
	}

	.post-loc-pill:active {
		opacity: 0.72;
	}

	.detail-loc-pill {
		margin-top: 10px;
		padding: 5px 12px;
	}

	.post-loc-txt {
		font-size: 11.5px;
		font-weight: 700;
		color: #184A8C;
	}

	.compose-loc-wrap {
		margin-top: 10px;
	}

	.compose-loc-label {
		display: block;
		font-size: 11.5px;
		font-weight: 600;
		color: #64748B;
		margin-bottom: 6px;
	}

	.compose-loc-label.is-dark {
		color: rgba(199, 210, 254, 0.78);
	}

	.compose-loc-scroll {
		width: 100%;
		white-space: nowrap;
	}

	.compose-loc-row {
		display: flex;
		flex-direction: row;
		flex-wrap: nowrap;
		gap: 7px;
		width: max-content;
		padding-right: 8px;
	}

	.compose-loc-chip {
		display: inline-flex;
		align-items: center;
		flex-shrink: 0;
		height: 28px;
		padding: 0 11px;
		border-radius: 999px;
		background-color: #F1F5F9;
	}

	.compose-loc-chip.is-dark {
		background-color: rgba(255, 255, 255, 0.10);
	}

	.compose-loc-chip.active {
		background-color: #184A8C;
	}

	.compose-loc-txt {
		font-size: 11.5px;
		font-weight: 700;
		color: #475569;
		white-space: nowrap;
	}

	.compose-loc-txt.is-dark {
		color: #E2E8F0;
	}

	.compose-loc-txt.active {
		color: #FFFFFF;
	}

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
		background-color: #111827;
		transition: background-color 0.22s ease, opacity 0.18s ease;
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

	/* 自定义圆角底部操作抽屉与分层弹层（严格高于基础 .modal-mask 的 950） */
	.user-card-mask {
		z-index: 1050;
	}

	.sheet-top-mask {
		z-index: 1080;
	}

	.action-top-mask {
		z-index: 1150;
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

	/* 自定义居中圆角确认弹窗（替换原生 Modal，永远最高层） */
	.confirm-mask {
		position: fixed;
		inset: 0;
		background-color: rgba(15, 23, 42, 0.44);
		z-index: 1250;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 32px;
		animation: maskFadeIn 0.18s ease-out both;
	}

	.confirm-card {
		width: 100%;
		max-width: 312px;
		background-color: #FFFFFF;
		border-radius: 24px;
		padding: 24px 20px 18px;
		box-shadow: 0 22px 52px rgba(15, 23, 42, 0.2);
		text-align: center;
		animation: dialogPopIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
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
		padding: 10px 14px;
		border-radius: 14px;
		background-color: #FFFFFF;
		border: 1px solid rgba(15, 23, 42, 0.06);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
	}

	.block-manage-ico { width: 15px; height: 15px; display: block; }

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

	/* ==================== 匿名隐身模式（哑光炭黑极简） & 纯白苹果风安全弹窗 ==================== */
	.avatar-circle.is-anon-avatar {
		box-shadow: 0 2px 8px rgba(17, 24, 39, 0.16);
	}

	.avatar-mask-ico { width: 20px; height: 20px; display: block; }
	.avatar-mask-ico.sm { width: 18px; height: 18px; }
	.avatar-mask-ico.xs { width: 15px; height: 15px; }

	.post-author.is-anon,
	.comment-author.is-anon,
	.msg-name.anon-name {
		color: #111827;
		font-weight: 700;
	}

	.anon-post-badge,
	.anon-mini-badge {
		font-size: 9.5px;
		font-weight: 600;
		color: #4B5563;
		background-color: #F3F4F6;
		border-radius: 999px;
		padding: 1px 7px;
		line-height: 1.45;
	}

	.audit-real-badge {
		font-size: 9px;
		font-weight: 600;
		color: #6B7280;
		background-color: #F3F4F6;
		border: 1px solid #E5E7EB;
		border-radius: 999px;
		padding: 1px 6px;
		line-height: 1.4;
	}

	/* 热聊匿名气泡与炭黑隐身底栏（与实名蓝/白气泡清晰区分） */
	.msg-bubble.anon-bubble {
		background-color: #EAECEF;
		border: 1px solid #DCE1E8;
		border-left: 3px solid #374151;
		box-shadow: none;
	}

	.msg-bubble.own.anon-own-bubble {
		background-color: #181A20;
		border-color: transparent;
		box-shadow: 0 4px 14px rgba(17, 24, 39, 0.22);
	}

	.anon-live-banner {
		margin: 4px 16px 2px;
		padding: 7px 12px;
		border-radius: 999px;
		background-color: #181A20;
		box-shadow: 0 4px 14px rgba(17, 24, 39, 0.16);
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
		animation: panelIn 0.2s ease both;
	}

	.anon-live-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: #FFFFFF;
		opacity: 0.85;
		flex-shrink: 0;
	}

	.anon-live-ico { width: 15px; height: 15px; display: block; flex-shrink: 0; }
	.anon-live-txt { flex: 1; font-size: 11.5px; font-weight: 500; color: #E5E7EB; }
	.anon-live-exit {
		font-size: 11px;
		font-weight: 600;
		color: #FFFFFF;
		background-color: rgba(255, 255, 255, 0.14);
		padding: 2px 9px;
		border-radius: 999px;
	}

	.chat-input-dock {
		transition: background-color 0.26s ease, border-color 0.26s ease, box-shadow 0.26s ease;
	}

	.chat-input-dock.is-anon {
		background-color: #181A20;
		border-color: rgba(255, 255, 255, 0.08);
		box-shadow: 0 8px 24px rgba(17, 24, 39, 0.26);
	}

	.anon-dock-btn {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: transform 0.14s ease, background-color 0.22s ease;
	}

	.anon-dock-btn:active { transform: scale(0.9); }
	.anon-dock-btn.disabled { opacity: 0.4; }
	.anon-dock-btn.active {
		background-color: #323640;
	}

	.anon-dock-ico { width: 19px; height: 19px; display: block; }

	.img-pick-btn.is-dark {
		background-color: rgba(255, 255, 255, 0.1);
	}

	.input-box.is-anon {
		background-color: rgba(255, 255, 255, 0.1);
		color: #FFFFFF;
	}

	.send-btn.is-anon {
		background: #FFFFFF;
		box-shadow: none;
	}

	.send-btn.is-anon .send-text {
		color: #111827;
	}

	/* 发帖抽屉：纯白白昼 <-> 哑光炭黑隐身（Safari 无痕质感） */
	.compose-sheet {
		position: relative;
		overflow: hidden;
		transition: background-color 0.28s ease, box-shadow 0.28s ease;
	}

	.compose-sheet.is-anon {
		background-color: #16181D;
		box-shadow: 0 -12px 36px rgba(0, 0, 0, 0.34);
	}

	.sheet-handle.is-dark {
		background-color: rgba(255, 255, 255, 0.2);
	}

	.compose-title-row {
		display: flex;
		align-items: center;
		gap: 7px;
	}

	.compose-head-mask {
		width: 19px;
		height: 19px;
		display: block;
	}

	.sheet-title.is-dark { color: #FFFFFF; }
	.sheet-close.is-dark { color: #9CA3AF; }

	.anon-identity-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 10px 12px;
		border-radius: 14px;
		background-color: #F6F7F9;
		border: 1px solid rgba(17, 24, 39, 0.05);
		margin-bottom: 12px;
		transition: background-color 0.24s ease, border-color 0.24s ease;
	}

	.anon-identity-bar:active { transform: scale(0.985); }

	.anon-identity-bar.is-anon {
		background-color: #22252D;
		border-color: rgba(255, 255, 255, 0.08);
	}

	.anon-id-left {
		display: flex;
		align-items: center;
		gap: 9px;
		flex: 1;
		min-width: 0;
	}

	.anon-id-meta { flex: 1; min-width: 0; }
	.anon-id-title { display: block; font-size: 13px; font-weight: 700; color: #111827; }
	.anon-id-title.is-dark { color: #FFFFFF; }
	.anon-id-sub { display: block; font-size: 11px; color: #6B7280; margin-top: 2px; }
	.anon-id-sub.is-dark { color: #9CA3AF; }

	.anon-switch-pill {
		width: 44px;
		height: 25px;
		border-radius: 999px;
		background-color: #D1D5DB;
		padding: 2.5px;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		flex-shrink: 0;
		transition: background-color 0.24s ease;
	}

	.anon-switch-pill.active {
		background-color: #FFFFFF;
	}

	.anon-switch-knob {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background-color: #FFFFFF;
		box-shadow: 0 2px 5px rgba(17, 24, 39, 0.18);
		transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.24s ease;
	}

	.anon-switch-pill.active .anon-switch-knob {
		transform: translate3d(19px, 0, 0);
		background-color: #111827;
	}

	.tag-chip.is-dark {
		background-color: #242730;
	}

	.tag-chip.is-dark .tag-chip-txt { color: #9CA3AF; }

	.tag-chip.is-dark.active {
		background-color: #FFFFFF;
		box-shadow: none;
	}

	.tag-chip.is-dark.active .tag-chip-txt { color: #111827; }

	.compose-title-input.is-dark,
	.compose-content-input.is-dark {
		background-color: #22252D;
		border: 1px solid rgba(255, 255, 255, 0.06);
		color: #FFFFFF;
	}

	.compose-img-add.is-dark {
		background-color: #22252D;
		border-color: rgba(255, 255, 255, 0.16);
	}

	.compose-img-plus.is-dark { color: #9CA3AF; }
	.compose-img-tip.is-dark { color: #9CA3AF; }
	.compose-count.is-dark { color: #9CA3AF; }

	.compose-submit.is-anon {
		background: #FFFFFF;
		box-shadow: none;
	}

	.compose-submit.is-anon .compose-submit-txt {
		color: #111827;
	}

	/* 帖子评论匿名开关与炭黑变形 */
	.comment-input-bar {
		transition: background-color 0.24s ease, border-color 0.24s ease;
	}

	.comment-input-bar.is-anon {
		margin: 6px -16px -16px;
		padding: 10px 16px calc(env(safe-area-inset-bottom, 0px) + 14px);
		background-color: #181A20;
		border-top-color: rgba(255, 255, 255, 0.08);
	}

	.anon-cmt-btn {
		height: 36px;
		padding: 0 11px;
		border-radius: 999px;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		gap: 4px;
		flex-shrink: 0;
		transition: transform 0.14s ease, background-color 0.22s ease;
	}

	.anon-cmt-btn:active { transform: scale(0.92); }
	.anon-cmt-btn.active {
		background-color: #323640;
	}

	.anon-cmt-ico { width: 15px; height: 15px; display: block; }
	.anon-cmt-txt { font-size: 11.5px; font-weight: 600; color: #374151; }
	.anon-cmt-btn.active .anon-cmt-txt { color: #FFFFFF; }

	.comment-input.is-anon {
		background-color: rgba(255, 255, 255, 0.1);
		color: #FFFFFF;
	}

	/* 匿名发送安全提示弹窗（纯白极简苹果风 · 每次开启必弹 · z-index: 1260） */
	.anon-safety-mask {
		position: fixed;
		inset: 0;
		background-color: rgba(17, 24, 39, 0.48);
		backdrop-filter: blur(4px);
		z-index: 1260;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 26px;
		animation: maskFadeIn 0.18s ease-out both;
	}

	.anon-safety-card {
		width: 100%;
		max-width: 332px;
		border-radius: 24px;
		padding: 24px 20px 20px;
		background-color: #FFFFFF;
		box-shadow: 0 20px 52px rgba(17, 24, 39, 0.18);
		display: flex;
		flex-direction: column;
		align-items: center;
		animation: dialogPopIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	.anon-safety-emblem {
		width: 48px;
		height: 48px;
		border-radius: 15px;
		background-color: #111827;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 12px;
	}

	.anon-safety-ico { width: 24px; height: 24px; display: block; }

	.anon-safety-title {
		font-size: 17px;
		font-weight: 800;
		color: #111827;
	}

	.anon-safety-sub {
		margin-top: 4px;
		font-size: 12px;
		color: #6B7280;
		text-align: center;
	}

	.anon-rule-list {
		width: 100%;
		margin-top: 16px;
		padding: 4px 12px;
		border-radius: 16px;
		background-color: #F7F8FA;
		box-sizing: border-box;
	}

	.anon-rule-item {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 10px 2px;
		border-bottom: 1px solid #ECEEF2;
	}

	.anon-rule-item:last-child {
		border-bottom: none;
	}

	.anon-rule-num {
		font-size: 11px;
		font-weight: 800;
		color: #111827;
		background-color: #E5E7EB;
		border-radius: 6px;
		padding: 2px 6px;
		line-height: 1.3;
		margin-top: 1px;
		flex-shrink: 0;
	}

	.anon-rule-body { flex: 1; min-width: 0; }
	.anon-rule-head { display: block; font-size: 13px; font-weight: 700; color: #111827; }
	.anon-rule-desc { display: block; margin-top: 2px; font-size: 11.5px; line-height: 1.5; color: #6B7280; }

	.anon-safety-actions {
		width: 100%;
		margin-top: 18px;
		display: flex;
		gap: 10px;
	}

	.anon-safety-btn {
		height: 43px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease;
	}

	.anon-safety-btn:active { transform: scale(0.95); }

	.anon-safety-btn.cancel {
		flex: 0.78;
		background-color: #F3F4F6;
	}

	.anon-safety-btn.ok {
		flex: 1.22;
		background-color: #111827;
	}

	.anon-safety-btn-txt { font-size: 13.5px; font-weight: 700; }
	.anon-safety-btn-txt.cancel { color: #4B5563; }
	.anon-safety-btn-txt.ok { color: #FFFFFF; }

	/* ==================== 管理员信箱（极简黑白灰 + 一键违规处置） ==================== */
	.inbox-btn {
		position: relative;
	}

	.inbox-badge {
		position: absolute;
		top: -3px;
		right: -3px;
		min-width: 16px;
		height: 16px;
		padding: 0 4px;
		border-radius: 999px;
		background-color: #EF4444;
		border: 1.5px solid #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.inbox-badge-txt {
		font-size: 9px;
		font-weight: 800;
		color: #FFFFFF;
		line-height: 1;
	}

	.inbox-sheet {
		height: 82vh;
		padding: 10px 16px calc(env(safe-area-inset-bottom, 0px) + 14px);
	}

	.inbox-head-left {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.inbox-head-right {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.inbox-count-pill {
		font-size: 11px;
		font-weight: 700;
		color: #DC2626;
		background-color: #FEF2F2;
		padding: 2px 8px;
		border-radius: 999px;
	}

	.inbox-refresh-txt {
		font-size: 13px;
		font-weight: 600;
		color: #111827;
	}

	.inbox-tabs {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 12px;
		flex-shrink: 0;
	}

	.inbox-tab {
		padding: 6px 13px;
		border-radius: 999px;
		background-color: #F3F4F6;
		transition: background-color 0.18s ease;
	}

	.inbox-tab.active {
		background-color: #111827;
	}

	.inbox-tab-txt {
		font-size: 12.5px;
		font-weight: 600;
		color: #4B5563;
	}

	.inbox-tab.active .inbox-tab-txt {
		color: #FFFFFF;
		font-weight: 700;
	}

	.inbox-scroll {
		flex: 1;
		min-height: 0;
	}

	.inbox-empty-title {
		display: block;
		font-size: 15px;
		font-weight: 700;
		color: #111827;
		margin-bottom: 6px;
	}

	.inbox-card {
		background-color: #FFFFFF;
		border: 1px solid #ECEEF2;
		border-radius: 18px;
		padding: 13px 14px;
		margin-bottom: 11px;
		box-shadow: 0 2px 10px rgba(17, 24, 39, 0.03);
	}

	.inbox-card-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 9px;
	}

	.inbox-tags-row {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.inbox-reason-pill {
		font-size: 11px;
		font-weight: 700;
		color: #DC2626;
		background-color: #FEF2F2;
		padding: 2px 8px;
		border-radius: 999px;
	}

	.inbox-type-pill {
		font-size: 11px;
		font-weight: 600;
		color: #374151;
		background-color: #F3F4F6;
		padding: 2px 8px;
		border-radius: 999px;
	}

	.inbox-anon-pill {
		font-size: 10.5px;
		font-weight: 700;
		color: #FFFFFF;
		background-color: #181A20;
		padding: 2px 7px;
		border-radius: 999px;
	}

	.inbox-time {
		font-size: 11px;
		color: #9CA3AF;
		flex-shrink: 0;
	}

	.inbox-quote {
		padding: 10px 12px;
		border-radius: 12px;
		background-color: #F6F7F9;
		border-left: 3px solid #D1D5DB;
		margin-bottom: 9px;
	}

	.inbox-quote-txt {
		display: block;
		font-size: 13.5px;
		line-height: 1.5;
		color: #111827;
		word-break: break-all;
	}

	.inbox-deleted-tag {
		display: inline-block;
		margin-top: 5px;
		font-size: 11px;
		font-weight: 600;
		color: #9CA3AF;
	}

	.inbox-meta-box {
		display: flex;
		flex-direction: column;
		gap: 3px;
		margin-bottom: 11px;
	}

	.inbox-meta-line {
		font-size: 11.5px;
		color: #6B7280;
		line-height: 1.45;
	}

	.inbox-actions {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.inbox-act-btn {
		height: 32px;
		padding: 0 11px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease;
	}

	.inbox-act-btn:active { transform: scale(0.93); }
	.inbox-act-btn.primary { background-color: #111827; }
	.inbox-act-btn.warn { background-color: #FEF3C7; }
	.inbox-act-btn.danger { background-color: #FEF2F2; }
	.inbox-act-btn.ghost { background-color: #F3F4F6; margin-left: auto; }

	.inbox-act-txt { font-size: 12px; font-weight: 700; }
	.inbox-act-txt.primary { color: #FFFFFF; }
	.inbox-act-txt.warn { color: #92400E; }
	.inbox-act-txt.danger { color: #DC2626; }
	.inbox-act-txt.ghost { color: #6B7280; font-weight: 600; }

	.inbox-done-row {
		display: flex;
		justify-content: flex-end;
	}

	.inbox-done-tag {
		font-size: 11.5px;
		font-weight: 600;
		color: #059669;
		background-color: #ECFDF5;
		padding: 3px 10px;
		border-radius: 999px;
	}

	.inbox-done-tag.ignored {
		color: #6B7280;
		background-color: #F3F4F6;
	}

	/* 已解决 / 已出 / 已找回 标题前置行内微章 */
	.resolved-inline-badge {
		display: inline-block;
		vertical-align: 1.5px;
		margin-right: 6px;
		font-size: 11px;
		font-weight: 700;
		color: #059669;
		background-color: #ECFDF5;
		border: 1px solid rgba(5, 150, 105, 0.22);
		padding: 1px 7px;
		border-radius: 6px;
		line-height: 1.45;
	}

	.post-title.is-resolved {
		color: #64748B;
	}

	.post-content.is-resolved {
		color: #64748B;
	}

	.notif-sheet {
		height: 76vh;
		padding: 10px 16px calc(env(safe-area-inset-bottom, 0px) + 14px);
	}

	.notif-unread-pill {
		font-size: 11px;
		font-weight: 700;
		color: #111827;
		background-color: #F3F4F6;
		padding: 2px 8px;
		border-radius: 999px;
	}

	.notif-row {
		display: flex;
		align-items: flex-start;
		gap: 11px;
		padding: 12px 10px;
		border-radius: 16px;
		border-bottom: 1px solid #F3F4F6;
		transition: background-color 0.15s ease;
	}

	.notif-row.unread {
		background-color: #F8FAFC;
	}

	.notif-row:active {
		background-color: #F1F5F9;
	}

	.notif-body {
		flex: 1;
		min-width: 0;
	}

	.notif-top {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.notif-actor {
		font-size: 13.5px;
		font-weight: 700;
		color: #111827;
	}

	.notif-kind {
		font-size: 12.5px;
		color: #6B7280;
	}

	.notif-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background-color: #EF4444;
		margin-left: auto;
		flex-shrink: 0;
	}

	.notif-content {
		display: block;
		margin-top: 5px;
		font-size: 13.5px;
		color: #111827;
		line-height: 1.5;
	}

	.notif-post-ref {
		display: block;
		margin-top: 5px;
		padding: 5px 9px;
		border-radius: 8px;
		background-color: #F3F4F6;
		font-size: 11.5px;
		color: #6B7280;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.notif-time {
		display: block;
		margin-top: 5px;
		font-size: 11px;
		color: #9CA3AF;
	}

	/* 热聊厅滚动区舞台 + 悬浮「回到底部 / 有 N 条新消息」胶囊 + 引用回复 + 评论楼主标识 */
	.chat-scroll-stage {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}

	.chat-jump-pill {
		position: absolute;
		right: 14px;
		bottom: 12px;
		z-index: 20;
		height: 34px;
		padding: 0 14px;
		border-radius: 999px;
		background-color: rgba(255, 255, 255, 0.96);
		border: 1px solid rgba(17, 24, 39, 0.08);
		box-shadow: 0 6px 20px rgba(17, 24, 39, 0.12);
		display: flex;
		align-items: center;
		gap: 6px;
		transition: transform 0.16s ease, background-color 0.2s ease;
	}

	.chat-jump-pill:active {
		transform: scale(0.94);
	}

	.chat-jump-pill.has-new {
		background-color: #111827;
		border-color: rgba(255, 255, 255, 0.12);
		box-shadow: 0 8px 22px rgba(17, 24, 39, 0.24);
	}

	.chat-jump-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background-color: #34D399;
		flex-shrink: 0;
	}

	.chat-jump-txt {
		font-size: 12px;
		font-weight: 700;
		color: #111827;
		letter-spacing: 0.1px;
	}

	.chat-jump-txt.has-new {
		color: #FFFFFF;
	}

	/* 气泡内引用块（适配实名/匿名/自己/他人 4 种气泡配色，支持点击定位原消息） */
	.msg-quote-box {
		margin-bottom: 7px;
		padding: 6px 9px;
		border-radius: 10px;
		background-color: #F3F4F6;
		border-left: 2.5px solid #9CA3AF;
		display: flex;
		flex-direction: column;
		gap: 2px;
		max-width: 100%;
		box-sizing: border-box;
		transition: opacity 0.14s ease, transform 0.14s ease;
	}

	.msg-quote-box:active {
		opacity: 0.72;
		transform: scale(0.985);
	}

	/* 跳转到被引用原消息时的柔和聚光高亮动效 */
	.chat-item {
		border-radius: 16px;
		transition: background-color 0.35s ease;
	}

	.chat-item.is-highlighted {
		background-color: rgba(37, 99, 235, 0.1);
		animation: quoteTargetFlash 1.75s ease-out;
	}

	@keyframes quoteTargetFlash {
		0% { background-color: rgba(37, 99, 235, 0.22); }
		35% { background-color: rgba(37, 99, 235, 0.15); }
		100% { background-color: rgba(37, 99, 235, 0); }
	}

	.msg-quote-box.solo {
		margin-bottom: 6px;
		max-width: 240px;
	}

	.msg-quote-box.anon-other {
		background-color: rgba(17, 24, 39, 0.06);
		border-left-color: #374151;
	}

	.msg-quote-box.own {
		background-color: rgba(255, 255, 255, 0.16);
		border-left-color: rgba(255, 255, 255, 0.72);
	}

	.msg-quote-box.anon-own {
		background-color: rgba(255, 255, 255, 0.1);
		border-left-color: rgba(255, 255, 255, 0.52);
	}

	.msg-quote-author {
		font-size: 11px;
		font-weight: 700;
		color: #374151;
		line-height: 1.3;
	}

	.msg-quote-author.own {
		color: #FFFFFF;
	}

	.msg-quote-preview {
		font-size: 11.5px;
		color: #6B7280;
		line-height: 1.38;
		overflow: hidden;
		text-overflow: ellipsis;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		word-break: break-all;
	}

	.msg-quote-preview.own {
		color: rgba(255, 255, 255, 0.86);
	}

	/* 输入栏上方引用预览条 */
	.chat-quote-bar {
		margin: 0 14px 4px;
		padding: 8px 10px 8px 11px;
		border-radius: 14px;
		background-color: #FFFFFF;
		border: 1px solid rgba(17, 24, 39, 0.07);
		box-shadow: 0 3px 12px rgba(17, 24, 39, 0.05);
		display: flex;
		align-items: center;
		gap: 9px;
		flex-shrink: 0;
	}

	.chat-quote-bar.is-anon {
		background-color: #1E2028;
		border-color: rgba(255, 255, 255, 0.1);
	}

	.chat-quote-bar-accent {
		width: 3px;
		align-self: stretch;
		border-radius: 999px;
		background-color: #111827;
		flex-shrink: 0;
	}

	.chat-quote-bar-accent.is-anon {
		background-color: #9CA3AF;
	}

	.chat-quote-bar-body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.chat-quote-bar-author {
		font-size: 11.5px;
		font-weight: 700;
		color: #111827;
	}

	.chat-quote-bar-author.is-anon {
		color: #F3F4F6;
	}

	.chat-quote-bar-text {
		font-size: 12px;
		color: #6B7280;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.chat-quote-bar-text.is-anon {
		color: #9CA3AF;
	}

	.chat-quote-bar-close {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.chat-quote-bar-close.is-anon {
		background-color: rgba(255, 255, 255, 0.12);
	}

	.chat-quote-bar-close-txt {
		font-size: 15px;
		font-weight: 600;
		color: #6B7280;
		line-height: 1;
	}

	.chat-quote-bar-close-txt.is-anon {
		color: #D1D5DB;
	}

	/* 评论区「楼主」与「匿名 · 楼主」精致徽标 */
	.op-anon-badge {
		font-size: 10px;
		font-weight: 700;
		color: #FFFFFF;
		background-color: #181A20;
		padding: 1.5px 7px;
		border-radius: 999px;
		letter-spacing: 0.2px;
		flex-shrink: 0;
	}

	.op-badge {
		font-size: 10px;
		font-weight: 700;
		color: #111827;
		background-color: #E5E7EB;
		padding: 1.5px 7px;
		border-radius: 999px;
		flex-shrink: 0;
	}

	/* 帖子收藏态与草稿恢复提示条 */
	.post-act.favorited {
		background-color: #FFFBEB;
		border-color: rgba(245, 158, 11, 0.22);
	}

	.post-act.favorited .post-act-txt {
		color: #D97706;
		font-weight: 700;
	}

	.compose-draft-bar {
		margin-bottom: 10px;
		padding: 7px 12px;
		border-radius: 12px;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.compose-draft-bar.is-dark {
		background-color: rgba(255, 255, 255, 0.08);
	}

	.compose-draft-txt {
		font-size: 12px;
		color: #4B5563;
	}

	.compose-draft-txt.is-dark {
		color: #D1D5DB;
	}

	.compose-draft-clear {
		font-size: 12px;
		font-weight: 700;
		color: #111827;
		padding: 2px 6px;
	}

	.compose-draft-clear.is-dark {
		color: #F9FAFB;
	}

	/* ==================== 私信顶部常驻搜索框 + 横向校园好友头像圈 & 页内验证卡 ==================== */
	.dm-top-search-box {
		height: 44px;
		padding: 0 15px;
		margin-bottom: 11px;
		border-radius: 16px;
		background-color: #FFFFFF;
		border: 1px solid rgba(15, 23, 42, 0.055);
		box-shadow: 0 4px 16px rgba(15, 23, 42, 0.035);
		display: flex;
		align-items: center;
		gap: 9px;
		box-sizing: border-box;
		transition: transform 0.14s ease, background-color 0.14s ease;
	}
	.dm-top-search-box:active {
		transform: scale(0.985);
		background-color: #F8FAFC;
	}
	.dm-top-search-ico {
		width: 16px;
		height: 16px;
		opacity: 0.55;
		flex-shrink: 0;
	}
	.dm-top-search-ph {
		font-size: 13.5px;
		color: #94A3B8;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.friends-rail-wrap {
		background-color: #FFFFFF;
		border-radius: 20px;
		padding: 12px 0 12px;
		margin-bottom: 11px;
		border: 1px solid rgba(15, 23, 42, 0.045);
		box-shadow: 0 4px 16px rgba(15, 23, 42, 0.035);
	}
	.friends-rail-scroll {
		width: 100%;
		white-space: nowrap;
	}
	.friends-rail-row {
		display: flex;
		flex-direction: row;
		flex-wrap: nowrap;
		align-items: center;
		gap: 14px;
		width: max-content;
		padding: 0 16px;
	}
	.frail-item {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		width: 60px;
		flex-shrink: 0;
	}
	.frail-item:active { opacity: 0.78; transform: scale(0.95); }
	.frail-ring {
		position: relative;
		width: 54px;
		height: 54px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}
	.frail-ring.add {
		background-color: #F8FAFC;
		border: 1.5px dashed #CBD5E1;
	}
	.frail-ring.req {
		background: linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%);
		border: 1.5px solid rgba(217, 119, 6, 0.35);
	}
	.frail-ring.friend {
		padding: 2.5px;
		background: linear-gradient(135deg, #2563EB 0%, #38BDF8 100%);
	}
	.frail-add-ico { width: 22px; height: 22px; display: block; }
	.frail-avatar-inner {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		border: 2px solid #FFFFFF;
		box-sizing: border-box;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.frail-avatar-txt { font-size: 18px; font-weight: 800; color: #FFFFFF; }
	.frail-red-dot {
		position: absolute;
		top: -2px;
		right: -2px;
		min-width: 18px;
		height: 18px;
		padding: 0 4px;
		border-radius: 999px;
		background-color: #EF4444;
		border: 2px solid #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.frail-red-txt { font-size: 10px; font-weight: 800; color: #FFFFFF; }
	.frail-name {
		margin-top: 6px;
		width: 60px;
		text-align: center;
		font-size: 11.5px;
		font-weight: 600;
		color: #334155;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.frail-name.add { color: #111827; font-weight: 700; }
	.frail-name.req { color: #D97706; font-weight: 700; }

	.frail-empty-tip {
		height: 54px;
		padding: 0 16px;
		border-radius: 27px;
		background-color: #F8FAFC;
		border: 1px solid #EEF2F6;
		display: inline-flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		flex-shrink: 0;
		margin-bottom: 18px;
	}
	.frail-empty-title { font-size: 13px; font-weight: 700; color: #1E293B; white-space: nowrap; }
	.frail-empty-sub { font-size: 11px; color: #64748B; white-space: nowrap; }

	.inline-req-card {
		margin: 0 14px 12px;
		background-color: #FFFFFF;
		border-radius: 18px;
		padding: 12px 14px 6px;
		box-shadow: 0 3px 14px rgba(15, 23, 42, 0.045), 0 0 0 1px rgba(217, 119, 6, 0.14);
	}
	.inline-req-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 4px;
	}
	.inline-req-title { font-size: 13px; font-weight: 800; color: #111827; }
	.inline-req-count {
		font-size: 11px;
		font-weight: 700;
		color: #D97706;
		background-color: #FEF3C7;
		padding: 1.5px 8px;
		border-radius: 999px;
	}
	.inline-req-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 0;
		border-top: 1px solid #F1F5F9;
	}

	.dm-section-label-row {
		margin: 2px 18px 8px;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.dm-section-label { font-size: 12px; font-weight: 700; color: #94A3B8; letter-spacing: 0.4px; }
	.dm-section-count { font-size: 11px; color: #94A3B8; }
	.dm-privacy-pill {
		padding: 4px 10px;
		border-radius: 999px;
		background-color: #FFFFFF;
		border: 1px solid rgba(15, 23, 42, 0.07);
	}
	.dm-privacy-pill.active {
		background-color: #EFF6FF;
		border-color: rgba(37, 99, 235, 0.22);
	}
	.dm-privacy-txt { font-size: 11px; font-weight: 700; color: #64748B; }
	.dm-privacy-txt.active { color: #184A8C; }
	.dm-stranger-bar.is-incoming {
		background: linear-gradient(135deg, #FFFBF5 0%, #FFF7ED 100%);
		border-color: rgba(217, 119, 6, 0.22);
	}
	.dm-stranger-acts { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
	.dm-stranger-block-btn {
		padding: 5px 10px;
		border-radius: 999px;
		background-color: #FEE2E2;
	}
	.dm-stranger-block-txt { font-size: 11.5px; font-weight: 700; color: #DC2626; }
	.u-chat-primary-btn {
		padding: 5px 12px;
		border-radius: 999px;
		background-color: #111827;
	}
	.u-chat-primary-txt { font-size: 12px; font-weight: 700; color: #FFFFFF; }

	.fe-red-badge {
		position: absolute;
		top: -5px;
		right: -5px;
		min-width: 17px;
		height: 17px;
		padding: 0 4px;
		border-radius: 999px;
		background-color: #EF4444;
		border: 1.5px solid #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.fe-red-txt { font-size: 10px; font-weight: 800; color: #FFFFFF; }

	.dm-nav-title-row, .dm-room-name-row {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	.dm-friend-pill, .dm-room-friend-tag {
		font-size: 10px;
		font-weight: 700;
		color: #184A8C;
		background-color: rgba(24, 74, 140, 0.10);
		padding: 1.5px 6px;
		border-radius: 999px;
		flex-shrink: 0;
	}
	.dm-room-stuid {
		font-size: 10.5px;
		font-weight: 600;
		color: #94A3B8;
		flex-shrink: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 120px;
	}

	.dm-stranger-bar {
		margin: 4px 14px 10px;
		padding: 10px 12px;
		border-radius: 15px;
		background: linear-gradient(135deg, #F8FAFF 0%, #EFF6FF 100%);
		border: 1px solid rgba(37, 99, 235, 0.15);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.dm-stranger-left { flex: 1; min-width: 0; }
	.dm-quota-row { display: flex; align-items: center; gap: 7px; }
	.dm-quota-dots { display: flex; align-items: center; gap: 3.5px; flex-shrink: 0; }
	.dm-quota-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: rgba(37, 99, 235, 0.18);
	}
	.dm-quota-dot.active { background-color: #2563EB; }
	.dm-stranger-txt { font-size: 12px; font-weight: 600; color: #334155; line-height: 1.4; }
	.dm-stranger-btn {
		padding: 5px 12px;
		border-radius: 999px;
		background-color: #111827;
		flex-shrink: 0;
	}
	.dm-stranger-btn.sent { background-color: #E2E8F0; }
	.dm-stranger-btn-txt { font-size: 11.5px; font-weight: 700; color: #FFFFFF; }
	.dm-stranger-btn-txt.sent { color: #64748B; }

	.sheet-close-circle {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		background-color: #F3F4F6;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}
	.sheet-close-circle:active { background-color: #E5E7EB; }
	.sheet-close-x { font-size: 18px; font-weight: 500; color: #64748B; line-height: 1; margin-top: -1px; }

	.dm-search-input-wrap {
		flex: 1;
		height: 40px;
		border-radius: 13px;
		background-color: #F3F4F6;
		padding: 0 12px;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.dm-search-inner-ico { width: 15px; height: 15px; opacity: 0.6; flex-shrink: 0; }
	.dm-search-input-clean { flex: 1; height: 40px; font-size: 13.5px; color: #111827; }

	.privacy-hint-pill {
		margin-bottom: 10px;
		padding: 6px 11px;
		border-radius: 10px;
		background-color: #F8FAFC;
	}
	.privacy-hint-txt { font-size: 11px; color: #64748B; }

	.dm-direct-row {
		display: flex;
		gap: 8px;
		margin-bottom: 10px;
	}
	.dm-direct-chip {
		flex: 1;
		height: 38px;
		border-radius: 12px;
		background-color: #F1F5F9;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.dm-direct-chip.primary { background-color: #111827; }
	.dm-direct-chip-txt { font-size: 12.5px; font-weight: 700; color: #334155; }
	.dm-direct-chip-txt.primary { color: #FFFFFF; }

	.dm-user-acts, .friend-acts {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}
	.u-add-btn {
		padding: 5px 11px;
		border-radius: 999px;
		background-color: #EFF6FF;
		border: 1px solid rgba(37, 99, 235, 0.22);
	}
	.u-add-txt { font-size: 12px; font-weight: 700; color: #184A8C; }
	.u-dm-btn {
		padding: 5px 11px;
		border-radius: 999px;
		background-color: #F3F4F6;
	}
	.u-dm-txt { font-size: 12px; font-weight: 700; color: #374151; }
	.u-accept-btn {
		padding: 5px 13px;
		border-radius: 999px;
		background-color: #111827;
	}
	.u-accept-txt { font-size: 12px; font-weight: 700; color: #FFFFFF; }
	.u-del-btn {
		padding: 5px 10px;
		border-radius: 999px;
		background-color: #F3F4F6;
	}
	.u-del-txt { font-size: 12px; font-weight: 600; color: #6B7280; }
	.u-friend-tag {
		font-size: 11px;
		font-weight: 700;
		color: #059669;
		background-color: #ECFDF5;
		padding: 4px 9px;
		border-radius: 999px;
	}
	.u-pending-tag {
		font-size: 11px;
		font-weight: 600;
		color: #64748B;
		background-color: #F1F5F9;
		padding: 4px 9px;
		border-radius: 999px;
	}

	.uc-main-row {
		display: flex;
		gap: 10px;
		margin-bottom: 10px;
	}
	.uc-flex-btn {
		flex: 1;
		margin-bottom: 0 !important;
	}
	.uc-friend-btn {
		height: 44px;
		border-radius: 14px;
		background-color: #EFF6FF;
		border: 1px solid rgba(37, 99, 235, 0.22);
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.uc-friend-btn.is-sent { background-color: #F3F4F6; border-color: transparent; }
	.uc-friend-btn.is-friend { background-color: #FEF2F2; border-color: rgba(239, 68, 68, 0.18); }
	.uc-friend-txt { font-size: 14.5px; font-weight: 700; color: #184A8C; }
	.uc-friend-txt.is-sent { color: #6B7280; }
	.uc-friend-txt.is-friend { color: #DC2626; }

	.friends-sheet {
		min-height: 48vh;
		max-height: 80vh;
		display: flex;
		flex-direction: column;
	}
	.friends-sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 14px;
		gap: 10px;
	}
	.friends-seg {
		display: flex;
		align-items: center;
		background-color: #F1F5F9;
		border-radius: 999px;
		padding: 3px;
		gap: 2px;
	}
	.friends-seg-item {
		padding: 6px 14px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		gap: 5px;
	}
	.friends-seg-item.active {
		background-color: #FFFFFF;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
	}
	.friends-seg-txt { font-size: 13px; font-weight: 700; color: #64748B; }
	.friends-seg-txt.active { color: #111827; }
	.friends-seg-num { font-size: 11.5px; font-weight: 700; color: #94A3B8; }
	.friends-seg-num.active { color: #184A8C; }
	.friends-seg-dot {
		min-width: 16px;
		height: 16px;
		padding: 0 4px;
		border-radius: 999px;
		background-color: #EF4444;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.friends-seg-dot-txt { font-size: 10px; font-weight: 800; color: #FFFFFF; }
	.friends-head-right {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.friends-add-pill {
		height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		background-color: #EFF6FF;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.friends-add-pill-txt { font-size: 12px; font-weight: 700; color: #184A8C; }
	.friends-scroll { flex: 1; min-height: 34vh; max-height: 58vh; }

	.friends-empty-box {
		padding: 34px 20px 26px;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}
	.friends-empty-box.compact { padding: 26px 16px 20px; }
	.friends-empty-medallion {
		width: 58px;
		height: 58px;
		border-radius: 20px;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 14px;
	}
	.friends-empty-medallion.sm { width: 48px; height: 48px; border-radius: 16px; margin-bottom: 10px; }
	.friends-empty-medallion.blue { background: linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%); }
	.friends-empty-medallion.amber { background: linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%); }
	.friends-empty-svg { width: 28px; height: 28px; }
	.friends-empty-svg.sm { width: 22px; height: 22px; }
	.friends-empty-title { font-size: 15.5px; font-weight: 800; color: #111827; }
	.friends-empty-desc {
		margin-top: 6px;
		font-size: 12.5px;
		color: #64748B;
		line-height: 1.55;
		max-width: 260px;
	}
	.friends-empty-cta {
		margin-top: 18px;
		height: 40px;
		padding: 0 22px;
		border-radius: 999px;
		background-color: #111827;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 6px 16px rgba(17, 24, 39, 0.16);
	}
	.friends-empty-cta.ghost {
		background-color: #F3F4F6;
		box-shadow: none;
	}
	.friends-empty-cta-txt { font-size: 13.5px; font-weight: 700; color: #FFFFFF; }
	.friends-empty-cta-txt.ghost { color: #334155; }

	.freq-sec-title {
		display: block;
		font-size: 12px;
		font-weight: 700;
		color: #64748B;
		margin: 6px 0 8px;
	}
	.friend-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 11px 4px;
		border-bottom: 1px solid #F1F5F9;
	}
	.friend-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
	.friend-name { font-size: 14.5px; font-weight: 700; color: #111827; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.friend-sub { font-size: 12px; color: #64748B; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

	.freq-dialog {
		width: 86vw;
		max-width: 348px;
		background-color: #FFFFFF;
		border-radius: 24px;
		padding: 20px 18px 16px;
		box-shadow: 0 20px 50px rgba(15, 23, 42, 0.24);
	}
	.freq-target-head {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.freq-target-meta { flex: 1; min-width: 0; }
	.freq-dialog-title { display: block; font-size: 16px; font-weight: 800; color: #111827; }
	.freq-dialog-sub { display: block; margin-top: 2px; font-size: 11.5px; color: #64748B; line-height: 1.4; }
	.freq-note-input {
		margin-top: 14px;
		height: 42px;
		padding: 0 12px;
		border-radius: 13px;
		background-color: #F8FAFC;
		border: 1px solid #E2E8F0;
		font-size: 13.5px;
		color: #0F172A;
	}
	.freq-quick-row {
		margin-top: 10px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.freq-quick-chip {
		padding: 5px 10px;
		border-radius: 999px;
		background-color: #F3F4F6;
	}
	.freq-quick-chip:active { background-color: #E5E7EB; }
	.freq-quick-txt { font-size: 11.5px; font-weight: 600; color: #475569; }
	.freq-dialog-btns {
		margin-top: 16px;
		display: flex;
		gap: 10px;
	}
	.freq-btn {
		flex: 1;
		height: 42px;
		border-radius: 13px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.freq-btn.cancel { background-color: #F1F5F9; }
	.freq-btn.submit { background-color: #111827; }
	.freq-btn.disabled { opacity: 0.5; }
	.freq-btn-txt { font-size: 14px; font-weight: 700; color: #475569; }
	.freq-btn-txt.submit { color: #FFFFFF; }
</style>
