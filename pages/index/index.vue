<template>
	<view
		v-if="isAuthReady"
		class="page"
		@touchstart="onTouchStart"
		@touchmove="onTouchMove"
		@touchend="onTouchEnd"
	>
		<!-- 日出下拉刷新 -->
		<view
			class="sunrise-stage"
			:class="{ 'is-springing': !isPulling }"
			:style="{ height: pullHeight + 'px', opacity: pullProgress > 0.04 ? 1 : 0 }"
		>
			<view class="sunrise-sky" :style="{ opacity: Math.min(1, pullProgress * 1.1) }"></view>
			<view class="sun-wrapper" :style="sunStyle">
				<view class="sun-halo" :class="{ 'sun-pulse': isRefreshing }"></view>
				<view class="sun-disc"></view>
			</view>
			<view class="horizon-line"></view>
			<text class="sunrise-hint">{{ refreshHint }}</text>
		</view>

		<view class="tab-scene" :class="{ 'launch-scene-standby': showLaunchReveal && !launchRevealStarted, 'launch-scene-enter': launchRevealStarted }">
		<view class="status-bar"></view>

		<!-- 顶部极简导航栏 -->
		<view class="top-nav">
			<view class="nav-left" @click="goToProfile">
				<view class="mini-avatar">
					<image v-if="userAvatar" class="avatar-img" :src="userAvatar" mode="aspectFill"></image>
					<text v-else class="avatar-initial">{{ avatarInitial }}</text>
				</view>
				<view class="brand-col">
					<text class="brand-name">{{ greetingTitle }}</text>
					<text class="brand-sub">航职校园 · {{ dateText }}</text>
				</view>
			</view>
			<view class="nav-right-group">
				<view v-if="isNewYear" class="ny-festive-pill" @click="triggerNewYearWish">
					<text class="ny-pill-star">✦</text>
					<text class="ny-pill-txt">{{ newYearNum }} 元旦</text>
				</view>
				<view class="nav-right-btn" @click="goSettings">
					<text class="nav-right-text">设置</text>
				</view>
			</view>
		</view>

		<!-- 吸顶可长按滑动切换的丝滑胶囊标签栏 -->
		<view class="sticky-cats" :class="{ 'is-stuck': isTabStuck }">
			<view
				id="cat-track"
				class="cat-track"
				@touchstart.stop="onCatTouchStart"
				@touchmove.stop.prevent="onCatTouchMove"
				@touchend.stop="onCatTouchEnd"
				@touchcancel.stop="onCatTouchEnd"
			>
				<!-- 丝滑滑动黑色胶囊指示器 -->
				<view
					class="cat-slider-pill"
					:class="{ 'is-dragging': isCatDragging }"
					:style="catSliderStyle"
				></view>

				<view
					class="cat-item"
					v-for="(cat, idx) in categories"
					:key="cat.key"
					@click="selectCategory(idx)"
				>
					<text class="cat-text" :class="{ 'cat-text-active': activeIndex === idx }">{{ cat.label }}</text>
				</view>
			</view>
		</view>

		<!-- 开放式极简排版（大幅减少方框，仅保留 1 块柔和功能面，其余直接落于纯白画布） -->
		<view class="content-flow" :key="gridAnimKey" :class="gridAnimClass">
			<!-- 学业焦点：无课休息=整栏安全绿柔光；未到上课=黄色光效粒子；正在上课=红色光效粒子+左下角打怪动画 -->
			<view id="guide-hero" class="open-hero" :class="{ 'is-rest-hero': uiMainText === '休息', 'is-upcoming-hero': isUpcomingClass, 'is-inclass-hero': uiInClass }" v-if="showCard('study')" @click="goToSchedule" @longpress="cycleHeroPreview">
				<view class="rest-glow-stage" v-if="uiMainText === '休息'">
					<view class="rest-orb rest-orb-1"></view>
					<view class="rest-orb rest-orb-2"></view>
					<view class="rest-orb rest-orb-3"></view>
				</view>
				<view class="class-particles" v-if="isUpcomingClass || uiInClass">
					<view class="spark-dot spark-1" :class="uiInClass ? 'spark-red' : 'spark-amber'"></view>
					<view class="spark-dot spark-2" :class="uiInClass ? 'spark-red' : 'spark-amber'"></view>
					<view class="spark-dot spark-3" :class="uiInClass ? 'spark-red' : 'spark-amber'"></view>
					<view class="spark-dot spark-4" :class="uiInClass ? 'spark-red' : 'spark-amber'"></view>
					<view class="spark-dot spark-5" :class="uiInClass ? 'spark-red' : 'spark-amber'"></view>
					<view class="spark-dot spark-6" :class="uiInClass ? 'spark-red' : 'spark-amber'"></view>
				</view>
				<view class="hero-kicker-row">
					<view class="hero-kicker-left">
						<text class="hero-kicker" :class="{ 'kicker-amber': isUpcomingClass, 'kicker-red': uiInClass }">{{ uiInClass ? '正在上课' : '下一节课' }} · 第 {{ currentWeekNum }} / {{ totalWeeksNum }} 周</text>
						<text class="hero-preview-pill" v-if="heroPreviewMode !== 'real'" @click.stop="heroPreviewMode = 'real'">演示效果 · 恢复</text>
					</view>
					<text class="hero-link">课表 ›</text>
				</view>
				<view class="hero-val-row" :class="{ 'is-rest-row': uiMainText === '休息' || isUpcomingClass || uiInClass }">
					<text class="hero-big" :class="{ 'hero-big-rest': uiMainText === '休息', 'hero-big-amber': isUpcomingClass, 'hero-big-red': uiInClass }">{{ uiMainText }}</text>
					<view class="rest-beacon" v-if="uiMainText === '休息'">
						<view class="rest-ring"></view>
						<view class="rest-dot"></view>
					</view>
					<view class="amber-beacon" v-if="isUpcomingClass">
						<view class="amber-ring"></view>
						<view class="amber-dot"></view>
					</view>
					<view class="class-beacon" v-if="uiInClass">
						<view class="class-ring"></view>
						<view class="class-dot"></view>
					</view>
					<text class="hero-unit" :class="{ 'unit-amber': isUpcomingClass, 'unit-red': uiInClass }" v-if="uiUnitText">{{ uiUnitText }}</text>

					<!-- 无课休息右侧留白区：同款极简小人安心躺平打盹 + 绿色 z Z z 飘字 -->
					<view class="sleep-stage" v-if="uiMainText === '休息'">
						<view class="zzz-wrap">
							<text class="zzz-char zzz-1">z</text>
							<text class="zzz-char zzz-2">Z</text>
							<text class="zzz-char zzz-3">z</text>
						</view>
						<view class="sleep-hero">
							<view class="sleep-head"></view>
							<view class="sleep-body"></view>
							<view class="sleep-mat"></view>
						</view>
					</view>

					<!-- 未到上课右侧留白区：跑道向左延伸，小人位置随上课倒计时逐步逼近最右边小怪（上课才开打） -->
					<view class="run-stage" v-if="isUpcomingClass">
						<view class="run-ground-line"></view>
						<view class="runner-track">
							<view class="runner-mover" :style="runnerPosStyle">
								<view class="run-trails">
									<view class="speed-line sl-1"></view>
									<view class="speed-line sl-2"></view>
								</view>
								<view class="dust-wrap">
									<view class="run-dust dust-1"></view>
									<view class="run-dust dust-2"></view>
								</view>
								<view class="runner-hero">
									<view class="runner-head"></view>
									<view class="runner-torso-wrap">
										<view class="runner-pack"></view>
										<view class="runner-body"></view>
										<view class="runner-blade"></view>
									</view>
									<view class="runner-legs">
										<view class="runner-leg leg-a"></view>
										<view class="runner-leg leg-b"></view>
									</view>
								</view>
							</view>
						</view>
						<view class="wait-monster-wrap">
							<view class="wait-monster">
								<view class="monster-eye eye-l"></view>
								<view class="monster-eye eye-r"></view>
							</view>
						</view>
					</view>

					<!-- 正在上课右侧留白区极简打怪小动画（不占额外行高） -->
					<view class="battle-stage" v-if="uiInClass">
						<view class="battle-hero">
							<view class="hero-head"></view>
							<view class="hero-body"></view>
							<view class="hero-sword"></view>
						</view>
						<view class="battle-slash"></view>
						<view class="battle-monster-wrap">
							<view class="monster-hp-track">
								<view class="monster-hp-fill"></view>
							</view>
							<text class="battle-dmg">-99</text>
							<view class="battle-monster">
								<view class="monster-eye eye-l"></view>
								<view class="monster-eye eye-r"></view>
							</view>
						</view>
					</view>
				</view>
				<text class="hero-desc">{{ uiTitle }}{{ uiLocation ? ' · ' + uiLocation : '' }}（已同步 {{ syncedCourseCount }} 门课）</text>

				<!-- 正在上课实时进度条 -->
				<view class="hero-progress-wrap" v-if="uiInClass && classRemainMins > 0">
					<view class="hero-progress-track">
						<view class="hero-progress-fill" :style="{ width: classProgressPct + '%' }"></view>
					</view>
					<text class="hero-progress-txt">已上 {{ classProgressPct }}% · 距下课 {{ classRemainMins }} 分钟</text>
				</view>

				<!-- 今日课程原地展开胶囊 + 教室一键 3D 导航 -->
				<view class="hero-quick-row" v-if="todayCoursesList.length > 0 || uiLocation">
					<view class="hero-today-toggle" v-if="todayCoursesList.length > 0" @click.stop="heroTodayExpanded = !heroTodayExpanded">
						<text class="hero-today-toggle-txt">今日 {{ todayCoursesList.length }} 节课 · {{ heroTodayExpanded ? '收起 ▴' : '展开全部 ▾' }}</text>
					</view>
					<view class="hero-map-pill" v-if="uiLocation" @click.stop="locateRoomOnMap(uiLocation, '首页课程')">
						<text class="hero-map-pill-txt">去上课导航 ›</text>
					</view>
				</view>
				<view class="hero-today-list" v-if="heroTodayExpanded && todayCoursesList.length > 0" @click.stop>
					<view class="hero-today-item" :class="'ht-' + tc.status" v-for="(tc, idx) in todayCoursesList" :key="idx" @click="tc.room && locateRoomOnMap(tc.room, '今日课表')">
						<view class="ht-time-col">
							<text class="ht-time">{{ tc.start || ('第' + tc.startSection + '节') }}</text>
							<text class="ht-time-end" v-if="tc.end">{{ tc.end }}</text>
						</view>
						<view class="ht-dot"></view>
						<view class="ht-info">
							<text class="ht-name">{{ tc.name }}</text>
							<text class="ht-room">{{ tc.room || '教室待定' }}</text>
						</view>
						<text class="ht-badge" v-if="tc.status === 'now'">上课中</text>
						<text class="ht-badge ht-badge-done" v-else-if="tc.status === 'done'">已上</text>
						<text class="ht-map-go" v-else-if="tc.room">导航 ›</text>
					</view>
				</view>
			</view>

			<!-- 期末考试倒计时置顶条（未来 14 天内有考试时自动浮现） -->
			<view class="exam-countdown-bar" v-if="showCard('study') && upcomingExams.length > 0" @click="goToExamPage">
				<view class="ecb-left">
					<view class="ecb-badge" :class="{ urgent: upcomingExams[0].daysLeft <= 2 }">
						<text class="ecb-badge-num">{{ upcomingExams[0].daysLeft === 0 ? '今天' : upcomingExams[0].daysLeft + '天' }}</text>
					</view>
					<view class="ecb-info">
						<text class="ecb-title">期末倒计时 · {{ upcomingExams[0].kcmc }}</text>
						<text class="ecb-sub">{{ upcomingExams[0].kssj || '时间待定' }}{{ upcomingExams[0].cdmc ? ' · ' + upcomingExams[0].cdmc : '' }}{{ upcomingExams[0].zwh ? ' ' + upcomingExams[0].zwh + '座' : '' }}</text>
					</view>
				</view>
				<view class="ecb-right-col">
					<view class="ecb-map-pill" v-if="upcomingExams[0].cdmc" @click.stop="locateRoomOnMap(upcomingExams[0].cdmc, '期末考场')">
						<text class="ecb-map-txt">看考场</text>
					</view>
					<text class="ecb-more">{{ upcomingExams.length > 1 ? '共' + upcomingExams.length + '场 ›' : '详情 ›' }}</text>
				</view>
			</view>

			<!-- 宿舍水电：全页唯一浅灰柔和面板（多批次时支持向上抽起并放到最后面的堆叠切卡动效） -->
			<view id="guide-bill" class="bill-stack-wrap" :class="{ 'has-stack': billDetails.length > 1 }" v-if="showCard('life')">
				<view class="bill-stack-layer layer-back-2" :class="{ 'layer-recoil': isBillFlipping }" v-if="billDetails.length > 2"></view>
				<view class="bill-stack-layer layer-back-1" :class="{ 'layer-recoil': isBillFlipping }" v-if="billDetails.length > 1"></view>

				<!-- 向上抬起并收进牌堆最后面的离场卡片 -->
				<view class="single-panel bill-ghost-card" v-if="outgoingBillCard">
					<view class="sp-top">
						<view class="sp-left">
							<text class="sp-title">宿舍水电</text>
							<text class="sp-room">{{ dormRoom || '点击绑定' }}</text>
							<text class="sp-batch-tag" v-if="outgoingBillCard.tagText">{{ outgoingBillCard.tagText }}</text>
						</view>
						<text class="sp-refresh">刷新</text>
					</view>
					<view class="sp-main">
						<view class="sp-amount-row">
							<text class="sp-currency val-debt">¥</text>
							<text class="sp-num val-debt">{{ outgoingBillCard.amount }}</text>
						</view>
						<view class="sp-pill-btn">
							<text class="sp-pill-text">{{ outgoingBillCard.btnText }}</text>
						</view>
					</view>
					<view class="sp-debt" v-if="outgoingBillCard.batchText">
						<view class="debt-row">
							<text class="debt-label">{{ outgoingBillCard.batchText }}</text>
							<text class="debt-amount">¥{{ outgoingBillCard.batchAmount }} ›</text>
						</view>
					</view>
				</view>

				<view
					class="single-panel"
					:class="{ 'panel-deck-rise': isBillFlipping }"
					@click="handleBillAction($event)"
					@longpress="cycleBillBatchPreview"
				>
					<view class="sp-top">
						<view class="sp-left" @click.stop="openBindModal">
							<text class="sp-title">宿舍水电</text>
							<text class="sp-room">{{ dormRoom || '点击绑定' }}</text>
							<text class="sp-batch-tag" :class="{ 'tag-total': !pinnedBillItem }" v-if="billDetails.length > 1">
								{{ pinnedBillItem ? (pinnedBillIndex + 1) + '/' + billDetails.length : '总' }}
							</text>
						</view>
						<text class="sp-refresh" @click.stop="fetchWaterAndElecBill(0, true)">{{ isFetchingBillUi ? '查询中...' : '刷新' }}</text>
					</view>

					<view class="sp-main">
						<view class="sp-amount-row">
							<text class="sp-currency" v-if="showBillUnit" :class="{ 'val-debt': hasDebt }">¥</text>
							<text class="sp-num" :class="{ 'val-debt': hasDebt, 'val-small': !showBillUnit }">{{ displayBillAmount }}</text>
						</view>
						<view id="pay-action-btn" class="sp-pill-btn" :class="{ 'sp-btn-idle': !hasDebt && billAmount !== '去绑定' }" @click.stop="handleBillAction($event, true)">
							<text class="sp-pill-text" :class="{ 'sp-text-idle': !hasDebt && billAmount !== '去绑定' }">
								{{ billAmount === '去绑定' ? '绑定宿舍' : (billAmount === '财务维护中' || billAmount === '查询失败' || billAmount === '网络异常' ? '重试查询' : (hasDebt ? (pinnedBillItem ? '缴此批次' : '立即缴费') : '无需缴费')) }}
							</text>
						</view>
					</view>
					<text class="sp-status-hint" v-if="billStatusHint">{{ billStatusHint }}</text>

					<view class="sp-debt" v-if="hasDebt">
						<swiper
							class="debt-swiper"
							vertical="true"
							:autoplay="pinnedBillIndex < 0 && billDetails.length > 1"
							circular="true"
							interval="3000"
							duration="350"
							:current="pinnedBillIndex >= 0 ? pinnedBillIndex : 0"
						>
							<swiper-item v-for="(item, index) in billDetails" :key="index">
								<view class="debt-row">
									<text class="debt-label">
										{{ pinnedBillIndex === index ? '当前预览批次' : '待缴批次' }} {{ item.batch }}
									</text>
									<text class="debt-amount">¥{{ item.amount }} ›</text>
								</view>
							</swiper-item>
						</swiper>
					</view>

					<!-- 宿舍水电近 7/30 天历史趋势条 -->
					<view class="sp-trend" v-if="billTrendBars.length >= 2" @click.stop="showBillTrendDetail">
						<text class="sp-trend-label">近 {{ billHistory.length }} 次记录</text>
						<view class="sp-trend-bars">
							<view
								class="sp-trend-bar"
								v-for="(bar, bIdx) in billTrendBars"
								:key="bIdx"
								:style="{ height: bar.heightPx + 'px' }"
								:class="{ latest: bIdx === billTrendBars.length - 1 }"
							></view>
						</view>
						<text class="sp-trend-hint">趋势 ›</text>
					</view>
				</view>
			</view>

			<!-- 公寓洗澡（趣智校园蓝牙水控）：生活区极简无框入口行 + 右侧直控快捷开关 -->
			<view id="guide-shower" class="shower-entry" v-if="showCard('life')" @click="goToShower">
				<view class="srv-left shower-left">
					<view class="shower-title-row">
						<text class="srv-name">公寓洗澡</text>
						<text class="shower-live-dot" v-if="showerRunning">{{ showerElapsedText }}</text>
						<text class="shower-busy-tag" v-else-if="showerOperating">{{ showerStatusText || '处理中...' }}</text>
						<text class="feat-brand-tag tag-qzxy" v-else>趣智校园</text>
					</view>
					<text class="srv-desc">
						{{ showerOperating && showerRunning ? (showerStatusText || '正在关阀结算...') : (showerDeviceName ? showerDeviceName : '点击绑定趣智校园与蓝牙水表') }}
					</text>
				</view>
				<view
					class="quick-switch-shell"
					:class="{ 'sw-shell-busy': showerOperating }"
					@click.stop="handleQuickShowerToggle"
				>
					<view class="sw-ring-runner" :class="{ 'sw-ring-closing': showerRunning }" v-if="showerOperating"></view>
					<view
						class="quick-switch"
						:class="{ 'sw-on': showerRunning, 'sw-busy': showerOperating, 'sw-disabled': !showerReady }"
					>
						<view class="quick-switch-thumb"></view>
					</view>
				</view>
			</view>

			<!-- 快捷快递取件（短信取件码解析 + 7 平台身份码直达） -->
			<view class="shower-entry" v-if="showCard('life')" @click="openExpressPicker">
				<view class="srv-left shower-left">
					<view class="shower-title-row">
						<text class="srv-name">快递取件</text>
						<text class="feat-brand-tag tag-express">{{ pendingExpressCount > 0 ? '待取 ' + pendingExpressCount + ' 件' : '取件码 / 身份码' }}</text>
					</view>
					<text class="srv-desc">短信自动提码、亮屏大字展示、菜鸟/淘宝/拼多多直达</text>
				</view>
				<view class="express-go-pill">
					<text class="express-go-txt">进入</text>
				</view>
			</view>

			<!-- 第二课堂：开放式双指标行（仅「学业」页展示） -->
			<view class="open-ledger" v-if="activeCategory === 'study'" @click="fetchSecondClassData(true)">
				<view class="ledger-head">
					<text class="ledger-title">第二课堂</text>
					<text class="ledger-action">{{ isLoadingSecondClass ? '同步中...' : '刷新' }}</text>
				</view>
				<view class="ledger-cols">
					<view class="ledger-col">
						<view class="ledger-num-row">
							<text class="ledger-num">{{ displayScore }}</text>
							<text class="ledger-unit">分</text>
						</view>
						<text class="ledger-cap">累计学分</text>
					</view>
					<view class="ledger-vline"></view>
					<view class="ledger-col">
						<view class="ledger-num-row">
							<text class="ledger-num">{{ displayHours }}</text>
							<text class="ledger-unit">小时</text>
						</view>
						<text class="ledger-cap">累计学时</text>
					</view>
				</view>
			</view>

			<!-- 成绩查询：正方教务 N305005 直连 + 学工成绩自动兜底（仅「学业」页展示） -->
			<view class="open-ledger" v-if="activeCategory === 'study'" @click="openGrades()">
				<view class="ledger-head">
					<view class="ledger-title-row">
						<text class="ledger-title">我的成绩</text>
						<text class="grade-new-pill" v-if="newGradeKeys.length">{{ newGradeKeys.length }} 门新出分</text>
					</view>
					<text class="ledger-action">{{ isLoadingGrades ? '同步中...' : '查看 ›' }}</text>
				</view>
				<view class="ledger-cols">
					<view class="ledger-col">
						<view class="ledger-num-row">
							<text class="ledger-num">{{ gradeStats.avg }}</text>
							<text class="ledger-unit">分</text>
						</view>
						<text class="ledger-cap">平均分</text>
					</view>
					<view class="ledger-vline"></view>
					<view class="ledger-col">
						<view class="ledger-num-row">
							<text class="ledger-num">{{ gradeStats.total }}</text>
							<text class="ledger-unit">门</text>
						</view>
						<text class="ledger-cap">已考课程</text>
					</view>
				</view>
				<view class="grade-brief" v-if="grades.length">
					<text class="grade-brief-text">最近：{{ grades[0].course }} · {{ grades[0].score }}</text>
				</view>
			</view>

			<!-- 综合测评：学工系统实时同步（仅「学业」页展示） -->
			<view class="open-ledger" v-if="activeCategory === 'study'" @click="openJudgeModal">
				<view class="ledger-head">
					<view class="ledger-title-row">
						<text class="ledger-title">综合测评</text>
						<text class="ledger-year-tag" v-if="latestJudge && latestJudge.year">{{ latestJudge.year }}</text>
					</view>
					<text class="ledger-action" @click.stop="fetchXgJudgeData(true)">{{ isLoadingXgJudge ? '同步中...' : '刷新' }}</text>
				</view>
				<view class="ledger-cols">
					<view class="ledger-col">
						<view class="ledger-num-row">
							<text class="ledger-num">{{ latestJudge ? latestJudge.score : '--' }}</text>
							<text class="ledger-unit">分</text>
						</view>
						<text class="ledger-cap">综合成绩</text>
					</view>
					<view class="ledger-vline"></view>
					<view class="ledger-col">
						<view class="ledger-num-row">
							<text class="ledger-num">{{ latestJudge ? latestJudge.classRank : '--' }}</text>
						</view>
						<text class="ledger-cap">{{ latestJudge && latestJudge.majorRank ? ('班级排名 · 专业 ' + latestJudge.majorRank) : '班级排名' }}</text>
					</view>
				</view>
			</view>

			<!-- 推荐页：在线课程（默认进智慧职教，页面内可切学习通） -->
			<view id="guide-study" class="shower-entry" v-if="activeCategory === 'all'" @click="goToSignin">
				<view class="srv-left shower-left">
					<view class="shower-title-row">
						<text class="srv-name">在线课程</text>
						<text class="feat-brand-tag tag-icve">职教云</text>
						<text class="feat-brand-tag tag-cx">超星</text>
					</view>
					<text class="srv-desc">智慧职教 · 学习通　签到 / 作业 / 考试</text>
				</view>
				<view class="feat-go-pill">
					<text class="feat-go-text">进入</text>
				</view>
			</view>

			<!-- 学业页：智慧职教（独立入口） -->
			<view class="shower-entry" v-if="activeCategory === 'study'" @click="goToSignin">
				<view class="srv-left shower-left">
					<view class="shower-title-row">
						<text class="srv-name">智慧职教</text>
						<text class="feat-brand-tag tag-icve">职教云</text>
					</view>
					<text class="srv-desc">签到 · 作业 · 考试 · 学分进度</text>
				</view>
				<view class="feat-go-pill">
					<text class="feat-go-text">进入</text>
				</view>
			</view>

			<!-- 学业页：学习通（独立入口） -->
			<view class="shower-entry" v-if="activeCategory === 'study'" @click="goToChaoxing">
				<view class="srv-left shower-left">
					<view class="shower-title-row">
						<text class="srv-name">学习通</text>
						<text class="feat-brand-tag tag-cx">超星</text>
					</view>
					<text class="srv-desc">签到 · 作业 · 考试 · 在修课程</text>
				</view>
				<view class="feat-go-pill">
					<text class="feat-go-text">进入</text>
				</view>
			</view>

			<!-- 教务与学工合并入口（仅推荐页，位于课堂签到下方） -->
			<view class="shower-entry" v-if="activeCategory === 'all'" @click="openPortalDialog($event)">
				<view class="srv-left shower-left">
					<view class="shower-title-row">
						<text class="srv-name">教务与学工</text>
						<text class="feat-brand-tag tag-portal">官方系统</text>
					</view>
					<text class="srv-desc">成绩选课 · 宿管与日常事务免密直达</text>
				</view>
				<view id="portal-action-btn" class="feat-go-pill">
					<text class="feat-go-text">进入</text>
				</view>
			</view>

			<!-- 推荐页高频工具快捷栏（仅「推荐」页展示） -->
			<view id="guide-tools" class="rec-quick-sec" v-if="activeCategory === 'all'">
				<view class="rec-quick-head">
					<text class="rec-quick-label">常用工具</text>
					<text class="rec-quick-more" @click="selectCategory(3)">全部服务 ›</text>
				</view>
				<view class="rec-quick-grid">
					<view class="rec-quick-pill rec-quick-map" @click="navTo('校园地图')">
						<view class="rec-quick-top">
							<text class="rec-quick-t">校园地图</text>
							<text class="rec-quick-badge">3D</text>
						</view>
						<text class="rec-quick-s">昼夜导览 / 步行路线</text>
					</view>
					<view class="rec-quick-pill" @click="navTo('空教室')">
						<text class="rec-quick-t">空教室查询</text>
						<text class="rec-quick-s">实时找自习室</text>
					</view>
					<view class="rec-quick-pill" @click="navTo('日常请假')">
						<text class="rec-quick-t">请假与去向</text>
						<text class="rec-quick-s">日常请假 / 假期</text>
					</view>
					<view class="rec-quick-pill" @click="navTo('校历作息')">
						<text class="rec-quick-t">校历与考试</text>
						<text class="rec-quick-s">教学周 / 考期</text>
					</view>
				</view>
			</view>

			<!-- 校园直达：极简纯文字细线列表（仅「服务」页展示） -->
			<view class="open-services" v-if="activeCategory === 'service'">
				<text class="open-sec-label">校园服务</text>
				<view class="srv-row" @click="navTo('校园地图')">
					<view class="srv-left">
						<text class="srv-name">3D 校园地图</text>
						<text class="srv-desc">两江校区昼夜实景导览、楼栋检索与步行导航</text>
					</view>
					<text class="srv-arrow">›</text>
				</view>
				<view class="srv-row" @click="navTo('教务系统')">
					<view class="srv-left">
						<text class="srv-name">教务系统</text>
						<text class="srv-desc">成绩查询与选课安排</text>
					</view>
					<text class="srv-arrow">›</text>
				</view>
				<view class="srv-row" @click="navTo('学工系统')">
					<view class="srv-left">
						<text class="srv-name">学工系统</text>
						<text class="srv-desc">宿管与日常事务</text>
					</view>
					<text class="srv-arrow">›</text>
				</view>
				<view class="srv-row" @click="navTo('日常请假')">
					<view class="srv-left">
						<text class="srv-name">请假与去向</text>
						<text class="srv-desc">日常请假申请与节假日去向登记</text>
					</view>
					<text class="srv-arrow">›</text>
				</view>
				<view class="srv-row" @click="navTo('第二课堂')">
					<view class="srv-left">
						<text class="srv-name">第二课堂平台</text>
						<text class="srv-desc">校园活动报名与明细</text>
					</view>
					<text class="srv-arrow">›</text>
				</view>
				<view class="srv-row" @click="navTo('空教室')">
					<view class="srv-left">
						<text class="srv-name">空教室查询</text>
						<text class="srv-desc">按周次与节次实时检索空闲自习室</text>
					</view>
					<text class="srv-arrow">›</text>
				</view>
				<view class="srv-row no-border" @click="navTo('校历作息')">
					<view class="srv-left">
						<text class="srv-name">校历与考试</text>
						<text class="srv-desc">教学周月历、考试安排倒计时与作息时间表</text>
					</view>
					<text class="srv-arrow">›</text>
				</view>
			</view>
		</view>
		</view>

		<!-- 右下角黑色圆形 + 快捷悬浮按钮 -->
		<view class="fab-btn" @click="showQuickMenu = true">
			<text class="fab-plus">+</text>
		</view>

		<!-- 快捷操作菜单抽屉 -->
		<view class="modal-mask" v-if="showQuickMenu" @click="showQuickMenu = false">
			<view class="modal-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="modal-head">
					<text class="modal-title">快捷操作</text>
					<text class="modal-close" @click="showQuickMenu = false">关闭</text>
				</view>
				<view class="quick-list">
					<view class="quick-row" @click="showQuickMenu = false; openLocalSearch()">
						<view class="quick-text">
							<text class="quick-name">全局本地搜索</text>
							<text class="quick-desc">搜索课程名、教室、老师或校园功能</text>
						</view>
						<text class="quick-arrow">›</text>
					</view>
					<view class="quick-row" @click="showQuickMenu = false; openExpressPicker()">
						<view class="quick-text">
							<text class="quick-name">快递身份码</text>
							<text class="quick-desc">一键打开菜鸟 / 淘宝 / 拼多多取件身份码</text>
						</view>
						<text class="quick-arrow">›</text>
					</view>
					<view class="quick-row" @click="showQuickMenu = false; openBindModal()">
						<view class="quick-text">
							<text class="quick-name">绑定或修改宿舍号</text>
							<text class="quick-desc">当前：{{ dormRoom || '未绑定' }}</text>
						</view>
						<text class="quick-arrow">›</text>
					</view>
					<view class="quick-row" @click="showQuickMenu = false; refreshAllData()">
						<view class="quick-text">
							<text class="quick-name">刷新全部校园数据</text>
							<text class="quick-desc">同步水电账单、第二课堂与课表状态</text>
						</view>
						<text class="quick-arrow">›</text>
					</view>
					<view class="quick-row no-border" @click="showQuickMenu = false; goToSchedule()">
						<view class="quick-text">
							<text class="quick-name">进入周课表</text>
							<text class="quick-desc">查看排课或从教务处同步课表</text>
						</view>
						<text class="quick-arrow">›</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 快捷快递身份码精装底部抽屉 -->
		<view class="modal-mask" v-if="showExpressModal" @click="showExpressModal = false">
			<view class="modal-sheet express-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="modal-head">
					<text class="modal-title">快递身份码</text>
					<text class="modal-close" @click="showExpressModal = false">关闭</text>
				</view>
				<text class="modal-sub">选择取件平台，一键直达扫码取件页面</text>

				<view class="exp-cards">
					<view class="exp-card" @click="launchExpress('cainiao')">
						<image class="exp-icon-img" src="/static/icons/cainiao.png" mode="aspectFill" />
						<view class="exp-body">
							<view class="exp-title-row">
								<text class="exp-name">菜鸟取件身份码</text>
								<text class="exp-badge exp-badge-cn">常用</text>
							</view>
							<text class="exp-desc">直达菜鸟 App 驿站身份码，扫码秒出柜</text>
						</view>
						<text class="exp-arrow">›</text>
					</view>

					<view class="exp-card" @click="launchExpress('taobao')">
						<image class="exp-icon-img" src="/static/icons/taobao.png" mode="aspectFill" />
						<view class="exp-body">
							<view class="exp-title-row">
								<text class="exp-name">淘宝 · 菜鸟身份码</text>
								<text class="exp-badge exp-badge-tb">免装菜鸟</text>
							</view>
							<text class="exp-desc">直接在淘宝内打开菜鸟取件身份码</text>
						</view>
						<text class="exp-arrow">›</text>
					</view>

					<view class="exp-card" @click="launchExpress('pdd')">
						<image class="exp-icon-img" src="/static/icons/pdd.png" mode="aspectFill" />
						<view class="exp-body">
							<view class="exp-title-row">
								<text class="exp-name">拼多多驿站身份码</text>
								<text class="exp-badge exp-badge-pdd">多多驿站</text>
							</view>
							<text class="exp-desc">直达拼多多取件身份码页面</text>
						</view>
						<text class="exp-arrow">›</text>
					</view>
				</view>

				<text class="exp-foot-tip">提示：需手机已安装对应 App，跳转后可一键亮码取件</text>
			</view>
		</view>

		<!-- 全局本地搜索弹窗 -->
		<view class="modal-mask" v-if="showSearchModal" @click="showSearchModal = false">
			<view class="modal-sheet search-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="modal-head">
					<text class="modal-title">全局本地搜索</text>
					<text class="modal-close" @click="showSearchModal = false">关闭</text>
				</view>
				<input
					class="modal-input search-box-input"
					v-model="searchKeyword"
					placeholder="搜课名、教室、教师，或输入洗澡/水电/快递/设置"
					placeholder-class="ph"
					focus
				/>
				<scroll-view scroll-y class="search-result-list">
					<view class="search-empty" v-if="!localSearchResults.length">
						<text class="search-empty-txt">{{ searchKeyword.trim() ? '没有匹配的结果' : '输入关键词即可检索本地课表与常用功能' }}</text>
					</view>
					<view
						class="search-item"
						v-for="(hit, idx) in localSearchResults"
						:key="idx"
						@click="handleSearchHit(hit)"
					>
						<view class="search-item-left">
							<text class="search-item-title">{{ hit.title }}</text>
							<text class="search-item-sub">{{ hit.sub }}</text>
						</view>
						<text class="search-item-tag">{{ hit.tag }}</text>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 绑定宿舍抽屉 -->
		<view class="modal-mask" v-if="showBindModal" @click="showBindModal = false">
			<view class="modal-sheet" @click.stop>
				<view class="sheet-handle"></view>
				<view class="modal-head">
					<text class="modal-title">绑定宿舍</text>
					<text class="modal-close" @click="showBindModal = false">取消</text>
				</view>
				<text class="modal-sub">输入宿舍号以查询当前宿舍水电欠费</text>

				<view class="modal-field">
					<text class="modal-label">宿舍号（如 D21615）</text>
					<input class="modal-input" placeholder="请输入宿舍号" placeholder-class="ph" v-model="bindForm.room" />
				</view>

				<view class="modal-field" style="margin-top: 12px;">
					<text class="modal-label">水电查询密码（未改过请留空）</text>
					<input class="modal-input" password placeholder="使用默认密码，改过密码再填写" placeholder-class="ph" v-model="bindForm.pwd" />
				</view>

				<view class="auto-fetch-row" @click="runGhostAgent(false)">
					<text class="auto-fetch-text">从宿管系统自动获取宿舍号</text>
				</view>

				<button class="modal-primary-btn" hover-class="btn-hover" @click="saveBind">保存并刷新</button>
			</view>
		</view>

		<!-- 教务 / 学工系统选择弹窗（复刻立即缴费弹簧缩放动效） -->
		<view
			class="pay-dialog-mask"
			:class="{ 'mask-open': portalModalAnim === 'open' }"
			v-if="showPortalModal"
			@click="closePortalDialog"
		>
			<view class="pay-dialog-card" :style="portalDialogStyle" @click.stop>
				<text class="pd-title">选择官方系统</text>
				<text class="pd-sub">已自动保持登录态，点击即可免密直达</text>

				<view class="portal-cards">
					<view class="portal-item" @click="enterPortalFromDialog('教务系统')">
						<view class="portal-item-left">
							<text class="portal-item-name">教务系统</text>
							<text class="portal-item-desc">成绩查询、课表与选课安排</text>
						</view>
						<text class="portal-item-go">进入 ›</text>
					</view>
					<view class="portal-item" @click="enterPortalFromDialog('学工系统')">
						<view class="portal-item-left">
							<text class="portal-item-name">学工系统</text>
							<text class="portal-item-desc">宿管、综测与日常事务</text>
						</view>
						<text class="portal-item-go">进入 ›</text>
					</view>
				</view>

								<view class="pd-actions" style="margin-top: 16px;">
					<view class="pd-btn-cancel" style="flex: 1;" @click="closePortalDialog">
						<text class="pd-btn-cancel-text">取消</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 确认缴费弹窗（从点击按钮位置 0.3s 先快后慢带回弹展开） -->
		<view
			class="pay-dialog-mask"
			:class="{ 'mask-open': payModalAnim === 'open' }"
			v-if="showNativePayModal"
			@click="closePayDialog"
		>
			<view class="pay-dialog-card" :style="payDialogStyle" @click.stop>
				<text class="pd-title">确认缴费</text>
				<text class="pd-sub">确认后将自动获取微信支付二维码</text>

				<view class="pd-rows">
					<view class="pd-row">
						<text class="pd-label">宿舍</text>
						<text class="pd-val">{{ dormRoom || '--' }}</text>
					</view>
					<view class="pd-row">
						<text class="pd-label">批次</text>
						<text class="pd-val">{{ currentBillItem ? currentBillItem.batch : '--' }}</text>
					</view>
					<view class="pd-row">
						<text class="pd-label">应缴金额</text>
						<text class="pd-val pd-val-amount">¥{{ currentBillItem ? currentBillItem.amount : '0.00' }}</text>
					</view>
				</view>

				<!-- 多笔欠费时提供简洁批次切换 -->
				<scroll-view scroll-x class="pd-batch-scroll" v-if="billDetails.length > 1">
					<view class="pd-batch-chips">
						<view
							class="pd-chip"
							v-for="(item, index) in billDetails"
							:key="index"
							:class="{ active: selectedBatchIndex === index }"
							@click="selectedBatchIndex = index"
						>
							<text class="pd-chip-text" :class="{ active: selectedBatchIndex === index }">
								{{ item.batch }} · ¥{{ item.amount }}
							</text>
						</view>
					</view>
				</scroll-view>

				<view class="pd-actions">
					<view class="pd-btn-cancel" @click="closePayDialog">
						<text class="pd-btn-cancel-text">再想想</text>
					</view>
					<view class="pd-btn-confirm" @click="executeHeadlessPayment">
						<text class="pd-btn-confirm-text">确认</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 微信支付二维码居中弹窗（同款极简纯白风格） -->
		<view class="pay-dialog-mask mask-open" v-if="qrPayModal.visible" @click="closeQrPayModal">
			<view class="pay-dialog-card qr-dialog-card" @click.stop>
				<text class="pd-title">微信支付</text>
				<text class="pd-sub">宿舍 {{ dormRoom || '--' }} · 批次 {{ qrPayModal.batch || '--' }}</text>

				<view class="qr-img-box">
					<image class="qr-img" :src="qrPayModal.localPath" mode="aspectFit"></image>
				</view>
				<text class="qr-amount-text">¥{{ qrPayModal.amount || '0.00' }}</text>
				<text class="qr-tip-text" v-if="qrPayModal.payLink">可直接保存扫码，或不授权相册复制下方链接去微信支付</text>
				<text class="qr-tip-text" v-else>可直接用另一台手机扫码，或保存后打开微信扫一扫</text>

				<view class="pd-actions">
					<view class="pd-btn-cancel" @click="finishQrPayAndRefresh">
						<text class="pd-btn-cancel-text">已支付·刷新</text>
					</view>
					<view class="pd-btn-confirm" @click="saveQrAndOpenWechat">
						<text class="pd-btn-confirm-text">保存并去微信</text>
					</view>
				</view>

				<!-- 支付链接直达条（二维码原生解码，无需相册权限） -->
				<view class="qr-link-box" v-if="qrPayModal.payLink" @click="copyPayLinkAndOpenWechat">
					<text class="qr-link-text">{{ qrPayModal.payLink }}</text>
					<text class="qr-link-copy">复制并打开微信</text>
				</view>
			</view>
		</view>

		<!-- 历年综合测评成绩明细弹窗 -->
		<view class="pay-dialog-mask mask-open" v-if="showJudgeModal" @click="showJudgeModal = false">
			<view class="pay-dialog-card judge-dialog-card" @click.stop>
				<text class="pd-title">综合测评成绩</text>
				<text class="pd-sub">数据实时同步自学校学工系统</text>

				<scroll-view scroll-y class="judge-list-scroll" v-if="xgJudgeList.length > 0">
					<view class="judge-item" v-for="(item, idx) in xgJudgeList" :key="idx">
						<view class="judge-item-top">
							<text class="judge-item-year">{{ item.year }}</text>
							<text class="judge-item-score">{{ item.score }} 分</text>
						</view>
						<view class="judge-item-ranks">
							<text class="judge-rank-pill">班级 {{ item.classRank || '--' }}</text>
							<text class="judge-rank-pill">专业 {{ item.majorRank || '--' }}</text>
							<text class="judge-rank-pill">全校 {{ item.schoolRank || '--' }}</text>
						</view>
					</view>
				</scroll-view>
				<view class="judge-empty" v-else>
					<text class="judge-empty-text">{{ isLoadingXgJudge ? '正在同步综合测评记录...' : '暂无综合测评记录，点击下方刷新重试' }}</text>
				</view>

				<view class="pd-actions">
					<view class="pd-btn-cancel" @click="fetchXgJudgeData(true)">
						<text class="pd-btn-cancel-text">{{ isLoadingXgJudge ? '同步中...' : '重新同步' }}</text>
					</view>
					<view class="pd-btn-confirm" @click="showJudgeModal = false">
						<text class="pd-btn-confirm-text">知道了</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 成绩单弹层（置于顶层节点，避免被底栏与悬浮按钮遮挡） -->
		<view class="grades-mask" v-if="showGradesModal" @click="closeGradesModal">
			<view class="grades-sheet" @click.stop>
				<view class="grades-sheet-head">
					<view class="grades-head-left">
						<text class="grades-sheet-title">我的成绩</text>
						<text class="grades-src-tag" v-if="gradeSource === 'jw'">正方教务直连</text>
					</view>
					<view class="grades-head-right">
						<text class="grades-official-link" @click="openOfficialGradesPage">教务原页 ›</text>
						<text class="grades-sheet-close" @click="closeGradesModal">✕</text>
					</view>
				</view>
				<view class="grades-stats">
					<view class="grades-stat">
						<text class="grades-stat-num">{{ filteredGradeStats.avg }}</text>
						<text class="grades-stat-label">平均分</text>
					</view>
					<view class="grades-stat">
						<text class="grades-stat-num">{{ filteredGradeStats.gpa }}</text>
						<text class="grades-stat-label">{{ filteredGradeStats.hasOfficialGpa ? '加权绩点' : '估算绩点' }}</text>
					</view>
					<view class="grades-stat">
						<text class="grades-stat-num">{{ filteredGradeStats.total }}</text>
						<text class="grades-stat-label">已考课程</text>
					</view>
					<view class="grades-stat">
						<text class="grades-stat-num">{{ filteredGradeStats.pass }}</text>
						<text class="grades-stat-label">及格</text>
					</view>
				</view>
				<scroll-view class="grade-term-bar" scroll-x :show-scrollbar="false" v-if="gradeTermOptions.length > 2">
					<view class="grade-term-inner">
						<view
							class="grade-term-chip"
							:class="{ active: selectedGradeTerm === term }"
							v-for="term in gradeTermOptions"
							:key="term"
							@click="selectedGradeTerm = term"
						>
							<text class="grade-term-txt">{{ term }}</text>
						</view>
					</view>
				</scroll-view>
				<scroll-view class="grades-scroll" scroll-y>
					<view class="grade-row" :class="{ 'is-new': isNewGrade(g) }" v-for="(g, i) in filteredGrades" :key="i">
						<view class="grade-left">
							<view class="grade-name-row">
								<text class="grade-tag-new" v-if="isNewGrade(g)">新出分</text>
								<text class="grade-name">{{ g.course }}</text>
							</view>
							<text class="grade-meta">
								{{ [g.year, g.term].filter(Boolean).join('-') }}{{ g.credit ? (' · ' + g.credit + '学分') : '' }}{{ g.gpa ? (' · 绩点 ' + g.gpa) : '' }}
							</text>
						</view>
						<view class="grade-right">
							<text class="grade-tag-exc" v-if="isGradeExcellent(g.score)">优</text>
							<text class="grade-score" :class="{ 'grade-fail': isGradeFail(g.score), 'grade-exc': isGradeExcellent(g.score) }">{{ g.score }}</text>
						</view>
					</view>
					<view class="grades-empty" v-if="!filteredGrades.length">
						<text class="grades-empty-text">{{ isLoadingGrades ? '正在同步正方教务成绩...' : '暂无成绩数据' }}</text>
						<text class="grades-retry" v-if="!isLoadingGrades" @click="fetchGrades(true)">点击重试</text>
					</view>
				</scroll-view>
			</view>
		</view>

		<OnboardingGuide
			:visible="showOnboarding"
			:stepIndex="onboardingStep"
			:totalSteps="onboardingSteps.length"
			:stepDone="onboardingStepDone"
			:step="onboardingSteps[onboardingStep] || {}"
			:rect="onboardingRect"
			@try-step="handleOnboardingTry"
			@next="nextOnboardingStep"
			@prev="prevOnboardingStep"
			@skip="finishOnboarding"
		/>
		<FloatingTabBar current="index" />
		<NewYearFX v-if="isNewYear" :burst-key="newYearBurstKey" theme="light" />
		<LaunchReveal
			v-if="showLaunchReveal"
			@reveal-start="launchRevealStarted = true"
			@done="onLaunchRevealDone"
		/>
	</view>
	<view v-else class="auth-redirect-cover">
		<view class="auth-redirect-crest">
			<image class="auth-redirect-crest-img" src="/static/splash_crest.png" mode="aspectFit"></image>
		</view>
	</view>
</template>

<script>
	import JSEncrypt from 'jsencrypt';
	import FloatingTabBar from '@/components/FloatingTabBar.vue';
	import LaunchReveal from '@/components/LaunchReveal.vue';
	import OnboardingGuide from '@/components/OnboardingGuide.vue';
	import NewYearFX, { isNewYearSeason, getNewYearNumber } from '@/components/NewYearFX.vue';
	import { consumeColdLaunchReveal, consumeTabTransition, hideNativeTabBarOnce } from '@/utils/tabTransition.js';
	import { fetchPcUserInfo, getUmpFinalToken, getOfficialRedirectUrl, grabCookieFromWebview, pickResData, parseMaybeJson, isDemoAccount, isLoggedIn, restoreNativeCookies } from '@/utils/auth.js';
	import { scheduleCourseReminders } from '@/utils/courseReminder.js';
	import { getActiveTimeMap, syncCampusTimeMapIfNeeded } from '@/utils/campusSchedule.js';
	import {
		DAY_NAMES,
		getBillHistory,
		isNightMaintenanceWindow,
		openExpressCode,
		recordBillSnapshot,
		recordDiagError,
		resolveDayForDate,
		validateSyncedCourses
	} from '@/utils/campusEnhance.js';
	import { getPendingParcelCount } from '@/utils/expressPickup.js';
	import {
		closeAndSettleShower,
		getActiveShowerSession,
		getSavedQzxyAuth,
		getSavedShowerDevice,
		openShowerValve,
		qzxySyncActiveSession
	} from '@/utils/qzxyBle.js';

	export default {
		components: { FloatingTabBar, LaunchReveal, OnboardingGuide, NewYearFX },
		data() {
			const authed = isLoggedIn();
			const shouldPlayReveal = authed ? consumeColdLaunchReveal() : false;
			return {
				isAuthReady: authed,
				isNewYear: isNewYearSeason(),
				newYearNum: getNewYearNumber(),
				newYearBurstKey: 0,
				showLaunchReveal: shouldPlayReveal,
				launchRevealStarted: false,
				userName: '未登录',
				className: '',
				userAvatar: '',
				dateText: '',
				greetingPrefix: 'Hi',
				nextMainText: '暂无',
				nextUnitText: '',
				nextTitle: '近七天暂无排课',
				nextLocation: '',
				isInClass: false,
				minsUntilClass: 999,
				classProgressPct: 0,
				classRemainMins: 0,
				todayCoursesList: [],
				heroTodayExpanded: false,
				upcomingExams: [],
				selectedGradeTerm: '全部',
				heroPreviewMode: 'real',
				timer: null,

				currentWeekNum: 1,
				totalWeeksNum: 20,
				syncedCourseCount: 0,
				isSyncingCourses: false,

				isLoadingSecondClass: false,
				grades: [],
				gradeStats: { total: 0, avg: '--', pass: 0, fail: 0 },
				gradeSource: '',
				newGradeKeys: [],
				isLoadingGrades: false,
				showGradesModal: false,
				lastGradesFetch: 0,
				secondClassData: { score: '--', hours: '--' },
				animatedScore: null,
				animatedHours: null,
				animatedBill: null,

				isLoadingXgJudge: false,
				xgJudgeList: [],
				lastXgJudgeFetch: 0,
				showJudgeModal: false,

				dormRoom: '',
				showerDeviceName: '',
				showerReady: false,
				showerRunning: false,
				showerOperating: false,
				showerStatusText: '',
				showerElapsedSec: 0,
				showerTimer: null,
				billAmount: '--',
				billDetails: [],
				isFetchingBillUi: false,
				billStatusHint: '',
				pinnedBillIndex: -1,
				isBillFlipping: false,
				outgoingBillCard: null,
				_billFlipTimer: null,
				_justLongPressedBill: false,
				lastFetchBillTime: 0,
				lastSecondClassFetch: 0,
				cwSessionCookie: '',

				showQuickMenu: false,
				showExpressModal: false,
				pendingExpressCount: 0,
				showSearchModal: false,
				searchKeyword: '',
				billHistory: [],
				showBindModal: false,
				bindForm: { room: '', pwd: '' },
				showOnboarding: false,
				onboardingStep: 0,
				onboardingStepDone: false,
				onboardingRect: { top: 140, left: 20, width: 320, height: 130 },
				onboardingSteps: [
					{
						key: 'hero',
						selector: '#guide-hero',
						trigger: 'longpress',
						actionHint: '长按这里试试三态动效',
						tryLabel: '直接演示',
						title: '课表三态状态卡',
						desc: '自动同步教务课表并展示休息、即将上课与上课中；课表设置里支持开启「课前 30 分钟提醒」与桌面小组件。'
					},
					{
						key: 'bill',
						selector: '#guide-bill',
						trigger: 'longpress',
						actionHint: '长按这里试试翻卡',
						tryLabel: '直接演示',
						title: '宿舍水电一键查缴',
						desc: '自动识别宿舍号并同步水电账单，多笔欠费时长按卡片可逐笔翻看，点「立即缴费」直接出微信支付码。'
					},
					{
						key: 'shower',
						selector: '#guide-shower',
						trigger: 'tap',
						actionHint: '点击这里预览流光开关',
						tryLabel: '预览动效',
						title: '趣智校园蓝牙洗澡',
						desc: '绑定蓝牙水表后，首页直接点右侧开关即可开水或关阀结算，操作时开关外圈会跑流光进度条。'
					},
					{
						key: 'study',
						selector: '#guide-study',
						trigger: 'tap',
						actionHint: '点击这里了解学习平台',
						tryLabel: '知道了',
						title: '智慧职教 & 学习通',
						desc: '双平台独立入口，支持系统原相机长焦拍照识码签到，以及作业（含原生详情页）、考试与课程学分一站查看。'
					},
					{
						key: 'tools',
						selector: '#guide-tools',
						trigger: 'tap',
						actionHint: '点击这里继续',
						tryLabel: '知道了',
						title: '校园高频工具与分类',
						desc: '请假与去向支持应用内直接填写提交，还有空教室实时查询、校历考试倒计时与快递取件码；顶部分类可切换「学业 / 生活 / 服务」。'
					},
					{
						key: 'chat',
						selector: '#hz-tab-chat',
						tabKey: 'chat',
						trigger: 'tap',
						actionHint: '进入社区',
						tryLabel: '知道了',
						title: '社区：广场 / 热聊 / 私信',
						desc: '底部「社区」里有广场（发帖、匿名、评论点赞、举报拉黑）、热聊（全校聊天厅，可匿名、发图）和私信（按姓名或完整学号找同学，还能先给没用过 App 的学号留言，对方以后首次登录就能看到）；发帖、私信都以登录会话为准。'
					},
					{
						key: 'profile',
						selector: '#hz-tab-profile',
						tabKey: 'profile',
						trigger: 'tap',
						actionHint: '进入我的',
						tryLabel: '知道了',
						title: '我的：使用指南与登录设备管理',
						desc: '「我的 → 设置 → 登录设备管理」可查看已登录设备的型号、地点与在线状态，并一键移除陌生设备（移除后该设备立即退出、会话作废）；「我的 → 使用指南」可随时重看这份教程。'
					}
				],

				_isGhostRunning: false,
				_isFetchingBill: false,
				_isPaying: false,

				showNativePayModal: false,
				payModalAnim: 'closed',
				payOriginDx: 0,
				payOriginDy: 0,
				_payCloseTimer: null,
				showPortalModal: false,
				portalModalAnim: 'closed',
				portalOriginDx: 0,
				portalOriginDy: 0,
			portalMode: 'system',
				_portalCloseTimer: null,
				selectedBatchIndex: 0,
				qrPayModal: {
					visible: false,
					localPath: '',
					rawFilePath: '',
					payLink: '',
					batch: '',
					amount: ''
				},

				cachedUmpToken: '',
				cachedUmpTokenExpire: 0,

				// 可长按滑动切换的胶囊标签
				activeIndex: 0,
				categories: [
					{ key: 'all', label: '推荐' },
					{ key: 'study', label: '学业' },
					{ key: 'life', label: '生活' },
					{ key: 'service', label: '服务' }
				],
				trackLeft: 16,
				trackWidth: 340,
				isCatDragging: false,
				dragOffsetPct: 0,
				gridAnimKey: 0,
				gridAnimDir: 'right',

				_scrollTop: 0,
				isTabStuck: false,

				// 日出下拉刷新
				touchStartY: 0,
				isPulling: false,
				pullHeight: 0,
				isRefreshing: false
			};
		},
		computed: {
			gradeTermOptions() {
				const set = new Set();
				(this.grades || []).forEach((g) => {
					const label = [g.year, g.term].filter(Boolean).join('-');
					if (label) set.add(label);
				});
				return ['全部', ...Array.from(set).sort((a, b) => (a < b ? 1 : -1))];
			},
			filteredGrades() {
				const base = (!this.selectedGradeTerm || this.selectedGradeTerm === '全部')
					? (this.grades || [])
					: (this.grades || []).filter((g) => [g.year, g.term].filter(Boolean).join('-') === this.selectedGradeTerm);
				if (!this.newGradeKeys || !this.newGradeKeys.length) return base;
				const newSet = new Set(this.newGradeKeys);
				return base.slice().sort((a, b) => {
					const an = newSet.has(this.gradeRowKey(a)) ? 1 : 0;
					const bn = newSet.has(this.gradeRowKey(b)) ? 1 : 0;
					return bn - an;
				});
			},
			filteredGradeStats() {
				const list = this.filteredGrades || [];
				const PASS_WORDS = ['优秀', '良好', '中等', '及格', '合格', '通过', '达标'];
				const FAIL_WORDS = ['不及格', '不合格', '未通过', '缺考', '作弊', '违纪'];
				let sum = 0;
				let cnt = 0;
				let pass = 0;
				let gpaSum = 0;
				let gpaCnt = 0;
				let wGpaSum = 0;
				let wCreditSum = 0;
				for (let k = 0; k < list.length; k += 1) {
					const row = list[k];
					const rawScore = String(row.score || '').trim();
					const num = parseFloat(rawScore);
					const xf = parseFloat(row.credit);
					const jd = parseFloat(row.gpa);
					if (!isNaN(xf) && xf > 0 && !isNaN(jd) && jd >= 0) {
						wGpaSum += xf * jd;
						wCreditSum += xf;
					}
					if (!isNaN(num) && /^\d+(\.\d+)?$/.test(rawScore)) {
						sum += num;
						cnt += 1;
						if (num >= 60) pass += 1;
						let gp = 0;
						if (num >= 90) gp = 4.0;
						else if (num >= 85) gp = 3.7;
						else if (num >= 82) gp = 3.3;
						else if (num >= 78) gp = 3.0;
						else if (num >= 75) gp = 2.7;
						else if (num >= 72) gp = 2.3;
						else if (num >= 68) gp = 2.0;
						else if (num >= 64) gp = 1.5;
						else if (num >= 60) gp = 1.0;
						gpaSum += gp;
						gpaCnt += 1;
						continue;
					}
					const isFail = FAIL_WORDS.some((w) => rawScore.includes(w));
					if (isFail) {
						gpaCnt += 1;
						continue;
					}
					const isPass = PASS_WORDS.some((w) => rawScore.includes(w));
					if (isPass || rawScore) {
						pass += 1;
						if (rawScore.includes('优')) { gpaSum += 4.0; gpaCnt += 1; }
						else if (rawScore.includes('良')) { gpaSum += 3.3; gpaCnt += 1; }
						else if (rawScore.includes('中')) { gpaSum += 2.5; gpaCnt += 1; }
						else if (rawScore.includes('及格') || rawScore.includes('合格') || rawScore.includes('通过')) { gpaSum += 1.5; gpaCnt += 1; }
					}
				}
				const hasOfficialGpa = wCreditSum > 0;
				return {
					total: list.length,
					avg: cnt > 0 ? (sum / cnt).toFixed(1) : '--',
					gpa: hasOfficialGpa ? (wGpaSum / wCreditSum).toFixed(2) : (gpaCnt > 0 ? (gpaSum / gpaCnt).toFixed(2) : '--'),
					hasOfficialGpa,
					pass
				};
			},
			billTrendBars() {
				const list = (this.billHistory || []).slice(-10);
				if (list.length < 2) return [];
				const maxVal = Math.max(1, ...list.map((it) => Number(it.amount) || 0));
				return list.map((it) => ({
					date: it.date,
					amount: Number(it.amount) || 0,
					heightPx: Math.max(4, Math.round(((Number(it.amount) || 0) / maxVal) * 20))
				}));
			},
			localSearchResults() {
				const kw = String(this.searchKeyword || '').trim().toLowerCase();
				const tools = [
					{ title: '公寓洗澡（趣智校园）', sub: '开关水阀、余额查询、支付宝直充', tag: '功能', action: 'shower' },
					{ title: '快递身份码', sub: '一键直达菜鸟 / 淘宝 / 拼多多驿站身份码', tag: '功能', action: 'express' },
					{ title: '宿舍水电与绑定', sub: '查看水电欠费、趋势或修改宿舍密码', tag: '功能', action: 'bind' },
					{ title: '周课表与调休补课', sub: '查看全学期课表、设置调休与导出壁纸', tag: '功能', action: 'schedule' },
					{ title: '设置 / 脱敏诊断 / 换机迁移', sub: '提醒设置、诊断报告与换机配置迁移码', tag: '功能', action: 'settings' }
				];
				const results = [];
				tools.forEach((t) => {
					if (!kw || t.title.toLowerCase().includes(kw) || t.sub.toLowerCase().includes(kw)) {
						results.push(t);
					}
				});
				if (kw) {
					const courses = uni.getStorageSync('myCourses') || [];
					const seen = new Set();
					courses.forEach((c) => {
						const name = String(c.kcmc || '');
						const room = String(c.cdmc || '');
						const teacher = String(c.xm || '');
						if (name.toLowerCase().includes(kw) || room.toLowerCase().includes(kw) || teacher.toLowerCase().includes(kw)) {
							const key = `${name}|${c.dayIndex}|${c.startSection}`;
							if (seen.has(key)) return;
							seen.add(key);
							results.push({
								title: name,
								sub: `${DAY_NAMES[c.dayIndex] || ''} 第${c.startSection}节 · ${room || '教室待定'}${teacher ? ' · ' + teacher : ''}`,
								tag: '课程',
								action: 'schedule'
							});
						}
					});
				}
				return results.slice(0, 15);
			},
			activeCategory() {
				return this.categories[this.activeIndex].key;
			},
			catSliderStyle() {
				const pct = this.isCatDragging ? this.dragOffsetPct : this.activeIndex * 100;
				const scale = this.isCatDragging ? 0.96 : 1;
				return {
					transform: `translateX(${pct}%) scale(${scale})`
				};
			},
			gridAnimClass() {
				if (this.gridAnimKey === 0) return '';
				return this.gridAnimDir === 'right' ? 'slide-in-right' : 'slide-in-left';
			},
			showerElapsedText() {
				const m = Math.floor(this.showerElapsedSec / 60).toString().padStart(2, '0');
				const s = (this.showerElapsedSec % 60).toString().padStart(2, '0');
				return `${m}:${s}`;
			},
			avatarInitial() {
				if (!this.userName || this.userName === '未登录') return '航';
				return this.userName.slice(-1);
			},
			greetingTitle() {
				const name = (this.userName && this.userName !== '未登录') ? this.userName : '同学';
				const prefix = this.greetingPrefix || 'Hi';
				return `${prefix}，${name}`;
			},
			latestJudge() {
				return (this.xgJudgeList && this.xgJudgeList.length > 0) ? this.xgJudgeList[0] : null;
			},
			showBillUnit() {
				return /^\d+(\.\d+)?$/.test(String(this.billAmount || '').trim());
			},
			uiInClass() {
				if (this.heroPreviewMode === 'inclass') return true;
				if (this.heroPreviewMode === 'upcoming' || this.heroPreviewMode === 'rest') return false;
				return this.isInClass;
			},
			uiMainText() {
				if (this.heroPreviewMode === 'inclass') return '09:00';
				if (this.heroPreviewMode === 'upcoming') return '14:00';
				if (this.heroPreviewMode === 'rest') return '休息';
				if (this.isSyncingCourses && this.syncedCourseCount === 0) return '同步中';
				return this.nextMainText;
			},
			uiUnitText() {
				if (this.heroPreviewMode === 'inclass') return '进行中';
				if (this.heroPreviewMode === 'upcoming') return '65分后';
				if (this.heroPreviewMode === 'rest') return '';
				return this.nextUnitText;
			},
			uiMinsUntilClass() {
				if (this.heroPreviewMode === 'upcoming') return 65;
				if (this.heroPreviewMode === 'inclass') return 0;
				return this.minsUntilClass;
			},
			runnerPosStyle() {
				// 距离上课 120 分钟以上在最左侧(0%)，随倒计时逐步右移逼近小怪，最多到 68%（永不碰怪，上课才开打）
				const maxWindow = 120;
				const mins = Math.max(1, Number(this.uiMinsUntilClass) || maxWindow);
				const ratio = Math.max(0, Math.min(1, 1 - Math.min(mins, maxWindow) / maxWindow));
				const leftPct = (ratio * 66).toFixed(1);
				return {
					left: `${leftPct}%`
				};
			},
			uiTitle() {
				if (this.heroPreviewMode === 'inclass') return 'PLC控制系统应用';
				if (this.heroPreviewMode === 'upcoming') return '工业机器人编程与操作';
				if (this.heroPreviewMode === 'rest') return '近七天暂无排课';
				if (this.isSyncingCourses && this.syncedCourseCount === 0) return '正在从教务系统同步本学期课表...';
				return this.nextTitle;
			},
			uiLocation() {
				if (this.heroPreviewMode === 'inclass') return '实训楼 B302';
				if (this.heroPreviewMode === 'upcoming') return '教学楼 A204';
				if (this.heroPreviewMode === 'rest') return '';
				return this.nextLocation;
			},
			hasUpcomingClass() {
				return this.uiMainText && this.uiMainText !== '休息' && this.uiMainText !== '暂无';
			},
			isUpcomingClass() {
				return this.hasUpcomingClass && !this.uiInClass;
			},
			hasDebt() {
				const num = parseFloat(this.billAmount);
				return !isNaN(num) && num > 0 && this.billDetails && this.billDetails.length > 0;
			},
			pinnedBillItem() {
				if (this.pinnedBillIndex < 0 || !this.billDetails || !this.billDetails[this.pinnedBillIndex]) return null;
				return this.billDetails[this.pinnedBillIndex];
			},
			displayBillAmount() {
				if (!this.showBillUnit) return this.billAmount;
				if (this.pinnedBillItem) {
					return this.animatedBill !== null ? this.animatedBill : this.pinnedBillItem.amount;
				}
				return this.animatedBill !== null ? this.animatedBill : this.billAmount;
			},
			displayScore() {
				if (this.secondClassData.score === '--') return '--';
				return this.animatedScore !== null ? this.animatedScore : this.secondClassData.score;
			},
			displayHours() {
				if (this.secondClassData.hours === '--') return '--';
				return this.animatedHours !== null ? this.animatedHours : this.secondClassData.hours;
			},
			pullProgress() {
				return Math.min(1, this.pullHeight / 86);
			},
			sunStyle() {
				const p = this.pullProgress;
				const translateY = 34 - p * 44;
				const scale = 0.72 + p * 0.34;
				return {
					transform: `translateY(${translateY}px) scale(${scale})`,
					opacity: Math.min(1, p * 1.4)
				};
			},
			refreshHint() {
				if (this.isRefreshing) return '正在同步校园数据…';
				if (this.pullProgress >= 0.88) return '松开刷新';
				return '下拉唤醒晨光';
			},
			currentBillItem() {
				if (!this.billDetails || !this.billDetails.length) return null;
				return this.billDetails[this.selectedBatchIndex] || this.billDetails[0];
			},
			payDialogStyle() {
				const dx = this.payOriginDx;
				const dy = this.payOriginDy;
				if (this.payModalAnim === 'open') {
					return {
						transform: 'translate3d(0px, 0px, 0px) scale(1)',
						opacity: 1,
						transition: 'transform 0.32s cubic-bezier(0.28, 1.56, 0.56, 1), opacity 0.18s ease-out'
					};
				}
				if (this.payModalAnim === 'closing') {
					return {
						transform: `translate3d(${dx}px, ${dy}px, 0px) scale(0.18)`,
						opacity: 0,
						transition: 'transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease-in'
					};
				}
				return {
					transform: `translate3d(${dx}px, ${dy}px, 0px) scale(0.18)`,
					opacity: 0,
					transition: 'none'
				};
			},
			portalDialogStyle() {
				const dx = this.portalOriginDx;
				const dy = this.portalOriginDy;
				if (this.portalModalAnim === 'open') {
					return {
						transform: 'translate3d(0px, 0px, 0px) scale(1)',
						opacity: 1,
						transition: 'transform 0.32s cubic-bezier(0.28, 1.56, 0.56, 1), opacity 0.18s ease-out'
					};
				}
				if (this.portalModalAnim === 'closing') {
					return {
						transform: `translate3d(${dx}px, ${dy}px, 0px) scale(0.18)`,
						opacity: 0,
						transition: 'transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease-in'
					};
				}
				return {
					transform: `translate3d(${dx}px, ${dy}px, 0px) scale(0.18)`,
					opacity: 0,
					transition: 'none'
				};
			}
		},
		onLoad() {
			hideNativeTabBarOnce();
			restoreNativeCookies();
			if (!isLoggedIn()) {
				this.isAuthReady = false;
				this.showLaunchReveal = false;
				// 不提前关原生屏，交由登录页 LaunchReveal 无缝接管播放校徽开屏动效
				uni.reLaunch({ url: '/pages/login/login' });
				return;
			}
			this.isAuthReady = true;
		},
		onReady() {
			if (!this.isAuthReady) return;
			if (!this.showLaunchReveal) {
				// #ifdef APP-PLUS
				try { plus.navigator.closeSplashscreen(); } catch (e) {}
				// #endif
			}
			this.measureCatTrack();
			if (!uni.getStorageSync('hasSeenOnboarding_v3')) {
				setTimeout(() => {
					this.startOnboarding();
				}, this.showLaunchReveal ? 950 : 500);
			}
		},
		onPageScroll(e) {
			const top = e.scrollTop || 0;
			this._scrollTop = top;
			const stuck = top > 48;
			if (stuck !== this.isTabStuck) {
				this.isTabStuck = stuck;
			}
		},
		onShow() {
			hideNativeTabBarOnce();
			if (!isLoggedIn()) {
				this.isAuthReady = false;
				return;
			}
			this.isAuthReady = true;
			const trans = consumeTabTransition(0);
			try { uni.$emit('hz_tab_reset_index', trans); } catch (e) {}
			// 首次进入立即同步；后续切 Tab 延后 220ms 执行重型刷新，保证切页首帧 0 阻塞丝滑
			if (this._onShowDeferTimer) clearTimeout(this._onShowDeferTimer);
			if (this._hasShownOnce && trans) {
				this._onShowDeferTimer = setTimeout(() => { this.runIndexOnShowWork(); }, 220);
			} else {
				this._hasShownOnce = true;
				this.runIndexOnShowWork();
			}
		},
		onHide() {
			try { uni.$emit('hz_tab_reset_index'); } catch (e) {}
			if (this._onShowDeferTimer) { clearTimeout(this._onShowDeferTimer); this._onShowDeferTimer = null; }
			if (this.timer) { clearInterval(this.timer); this.timer = null; }
			if (this.showerTimer) { clearInterval(this.showerTimer); this.showerTimer = null; }
		},
		onUnload() {
			if (this._onShowDeferTimer) { clearTimeout(this._onShowDeferTimer); this._onShowDeferTimer = null; }
			if (this.timer) { clearInterval(this.timer); this.timer = null; }
			if (this.showerTimer) { clearInterval(this.showerTimer); this.showerTimer = null; }
			if (this._payCloseTimer) { clearTimeout(this._payCloseTimer); this._payCloseTimer = null; }
			if (this._portalCloseTimer) { clearTimeout(this._portalCloseTimer); this._portalCloseTimer = null; }
			if (this._billFlipTimer) { clearTimeout(this._billFlipTimer); this._billFlipTimer = null; }
		},
		methods: {
			onLaunchRevealDone() {
				this.showLaunchReveal = false;
				this.launchRevealStarted = false;
				if (this.isNewYear && !this._playedOpeningNewYear) {
					this._playedOpeningNewYear = true;
					setTimeout(() => { this.newYearBurstKey += 1; }, 180);
				}
			},
			triggerNewYearWish() {
				this.newYearBurstKey += 1;
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				const wishes = [
					`${this.newYearNum} 元旦快乐 · 新岁顺遂，期末全过 ✨`,
					`${this.newYearNum} 万事胜意 · 崇德精技，前程似锦 ✦`,
					`${this.newYearNum} 新年新气象 · 愿每一程都有星光相伴 ✨`
				];
				const tip = wishes[this.newYearBurstKey % wishes.length];
				uni.showToast({ title: tip, icon: 'none', duration: 2400 });
			},
			runIndexOnShowWork() {
			this.updateDateText();
			this.isNewYear = isNewYearSeason();
			this.newYearNum = getNewYearNumber();
			if (this.isNewYear && !this.showLaunchReveal && !this._playedOpeningNewYear) {
				this._playedOpeningNewYear = true;
				setTimeout(() => { this.newYearBurstKey += 1; }, 350);
			}

			// #ifdef APP-PLUS
			try {
				// 使用标准 Android Chrome UA（不带官方 YhkjApp 标识防 CAS 互踢，同时保证宿舍水电/宿管等移动端页面正常）
				plus.navigator.setUserAgent('Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36', false);
			} catch (e) {}
			// #endif


			// 成绩 Session 保活（静默续期，缓解 CAS 互踢官方 App）
			this.keepGradeSessionAlive();
			const isLogged = !!(uni.getStorageSync('isLogin') || uni.getStorageSync('authToken'));
			const savedName = uni.getStorageSync('userName');
			const savedStuId = uni.getStorageSync('stuId');
			const currentUserName = savedName || (isLogged ? (savedStuId || '同学') : '未登录');
			if (this.userName !== '未登录' && this.userName !== currentUserName) {
				uni.removeStorageSync('secondClassToken');
				uni.removeStorageSync('secondClassCache');
				uni.removeStorageSync('xgJudgeCache');
				uni.removeStorageSync('xgJudgePageUrl');
				uni.removeStorageSync('billCache');
				uni.removeStorageSync('myDormRoom');
				uni.removeStorageSync('myDormPwd');
				uni.removeStorageSync('myPhone');
				this.secondClassData.score = '--';
				this.secondClassData.hours = '--';
				this.animatedScore = null;
				this.animatedHours = null;
				this.xgJudgeList = [];
				this.lastXgJudgeFetch = 0;
				this.dormRoom = '';
				this.billAmount = '--';
				this.billDetails = [];
				this.pinnedBillIndex = -1;
				this.lastFetchBillTime = 0;
				this.lastSecondClassFetch = 0;
				this.cwSessionCookie = '';
				this.cachedUmpToken = '';
				this.cachedUmpTokenExpire = 0;
			}

			this.userName = currentUserName;
			this.className = uni.getStorageSync('className') || '';
			this.userAvatar = uni.getStorageSync('userAvatar') || '';
			// 若已登录但缺少姓名或班级，后台静默走 PC 融合门户 /ump/user/front/info/pc 补齐（不顶官方 App）
			if (isLogged && !isDemoAccount() && (!savedName || !this.className) && !this._triedPcUserInfo) {
				this._triedPcUserInfo = true;
				fetchPcUserInfo().then((ui) => {
					if (ui) {
						this.userName = uni.getStorageSync('userName') || this.userName;
						this.className = uni.getStorageSync('className') || this.className;
					}
				}).catch(() => { this._triedPcUserInfo = false; });
			}
			this.syncShowerQuickState();
			this.pendingExpressCount = getPendingParcelCount();

			this.calculateNextCourse();
			this.loadUpcomingExams();
			// P0 优先级 1：首次登录无课表时自动静默同步，不让用户首屏看到「暂无」
			const cachedCourses = uni.getStorageSync('myCourses');
			if (isLogged && !isDemoAccount() && (!Array.isArray(cachedCourses) || cachedCourses.length === 0)) {
				this.syncCoursesInBackground();
			}

			// 第二课堂与综合测评仅在首屏读缓存展示，P1 延后至切到「学业」Tab 或 P0 完成后再同步，不再抢首屏资源
			const scCache = uni.getStorageSync('secondClassCache');
			if (scCache && scCache.score !== undefined && scCache.hours !== undefined && this.secondClassData.score === '--') {
				this.secondClassData.score = scCache.score;
				this.secondClassData.hours = scCache.hours;
			}
			const judgeCache = uni.getStorageSync('xgJudgeCache');
			if (Array.isArray(judgeCache) && judgeCache.length > 0 && this.xgJudgeList.length === 0) {
				this.xgJudgeList = judgeCache;
			}
			if (this.activeCategory === 'study') {
				this.fetchSecondClassData();
				this.fetchXgJudgeData();
			} else if (isLogged && !isDemoAccount()) {
				// 首屏渲染后 1.5s 静默后台预热「第二课堂 + 综合测评」，切到「学业」Tab 时直接秒出
				if (this._studyPrewarmTimer) clearTimeout(this._studyPrewarmTimer);
				this._studyPrewarmTimer = setTimeout(async () => {
					try { await this.fetchSecondClassData(false); } catch (e) {}
					try { await this.fetchXgJudgeData(false); } catch (e) {}
				}, 1500);
			}

			// P0 优先级 2：宿舍号与水电账单
			this.checkAndDeployGhostAgent();

			const cachedRoom = uni.getStorageSync('myDormRoom');
			if (cachedRoom && !this.dormRoom) {
				this.dormRoom = cachedRoom;
			}
			if (cachedRoom) {
				this.billHistory = getBillHistory(cachedRoom, 14);
			}
			const billCache = uni.getStorageSync('billCache');
			if (billCache && billCache.room === cachedRoom && this.billAmount === '--') {
				this.billAmount = billCache.amount;
				this.billDetails = Array.isArray(billCache.details) ? billCache.details : [];
			}
			if (isLogged || cachedRoom) {
				const now = Date.now();
				if (now - this.lastFetchBillTime > 300000) {
					this.fetchWaterAndElecBill();
				}
			}

			if (this.timer) clearInterval(this.timer);
			this.timer = setInterval(() => { this.calculateNextCourse(); }, 60000);

			if (uni.getStorageSync('replayOnboarding')) {
				uni.removeStorageSync('replayOnboarding');
				setTimeout(() => {
					this.startOnboarding();
				}, 320);
			}
			},
			measureCatTrack() {
				this.$nextTick(() => {
					try {
						const q = uni.createSelectorQuery().in(this);
						q.select('#cat-track').boundingClientRect(rect => {
							if (rect && rect.width > 0) {
								this.trackLeft = rect.left;
								this.trackWidth = rect.width;
							}
						}).exec();
					} catch (e) {}
				});
			},

			// 悬浮底栏各项的估算区域（selector 查不到子组件节点时兜底）
			getTabRect(key) {
				const sys = uni.getSystemInfoSync();
				const winW = sys.windowWidth || 375;
				const winH = sys.windowHeight || 800;
				let safeB = 0;
				try { safeB = Number((sys.safeAreaInsets && sys.safeAreaInsets.bottom) || 0); } catch (e) {}
				if (!safeB) { try { if (sys.safeArea && sys.screenHeight) safeB = Math.max(0, sys.screenHeight - sys.safeArea.bottom); } catch (e) {} }
				const pillW = Math.min(336, Math.max(256, winW - 36));
				const pillLeft = (winW - pillW) / 2;
				const pillTop = winH - safeB - 18 - 60;
				const itemW = (pillW - 10) / 4;
				const order = { index: 0, schedule: 1, chat: 2, profile: 3 };
				const idx = order[key] || 0;
				return { top: pillTop + 5, left: pillLeft + 5 + itemW * idx, width: itemW, height: 50 };
			},

			startOnboarding() {
				this.activeIndex = 0;
				this.onboardingStep = 0;
				this.onboardingStepDone = false;
				uni.pageScrollTo({ scrollTop: 0, duration: 150 });
				setTimeout(() => {
					this.showOnboarding = true;
					this.focusOnboardingStep(0);
				}, 180);
			},

			handleOnboardingTry() {
				const step = this.onboardingSteps[this.onboardingStep];
				if (!step) return;
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				if (step.key === 'hero') {
					this.cycleHeroPreview();
					this.onboardingStepDone = true;
				} else if (step.key === 'bill') {
					if (this.billDetails && this.billDetails.length > 1) {
						this.cycleBillBatchPreview();
					} else {
						uni.showToast({ title: '多笔欠费时长按可逐笔翻卡查看', icon: 'none' });
					}
					this.onboardingStepDone = true;
				} else if (step.key === 'shower') {
					if (!this.showerOperating) {
						this.showerOperating = true;
						this.showerStatusText = '演示流光进度...';
						setTimeout(() => {
							this.showerOperating = false;
							this.showerStatusText = '';
						}, 1600);
					}
					this.onboardingStepDone = true;
				} else if (step.key === 'study') {
					uni.showToast({ title: '全部掌握！随时下拉首页刷新数据', icon: 'none' });
					this.onboardingStepDone = true;
				} else if (step.key === 'tools') {
					uni.showToast({ title: '快递取件码、空教室等在首页下方可直接使用', icon: 'none' });
					this.onboardingStepDone = true;
				} else if (step.key === 'chat') {
					uni.showToast({ title: '社区在底部导航：广场 / 热聊 / 私信', icon: 'none' });
					this.onboardingStepDone = true;
				} else if (step.key === 'profile') {
					uni.showToast({ title: '「我的」里有使用指南与登录设备管理', icon: 'none' });
					this.onboardingStepDone = true;
				}
			},

			focusOnboardingStep(idx) {
				const step = this.onboardingSteps[idx];
				if (!step) return;
				this.$nextTick(() => {
					const measure = (allowScroll) => {
						try {
							const q = uni.createSelectorQuery().in(this);
							q.select(step.selector).boundingClientRect((rect) => {
								if (!rect || rect.width <= 0) {
									if (step.tabKey) this.onboardingRect = this.getTabRect(step.tabKey);
									return;
								}
								const sys = uni.getSystemInfoSync();
								const winH = sys.windowHeight || 800;
								if (allowScroll && (rect.bottom > winH - 180 || rect.top < 76)) {
									const targetScroll = Math.max(0, (this._scrollTop || 0) + rect.top - 120);
									uni.pageScrollTo({ scrollTop: targetScroll, duration: 220 });
									setTimeout(() => measure(false), 260);
									return;
								}
								this.onboardingRect = {
									top: rect.top,
									left: rect.left,
									width: rect.width,
									height: rect.height
								};
							}).exec();
						} catch (e) {}
					};
					measure(true);
				});
			},

			nextOnboardingStep() {
				if (this.onboardingStep < this.onboardingSteps.length - 1) {
					this.onboardingStep += 1;
					this.onboardingStepDone = false;
					this.focusOnboardingStep(this.onboardingStep);
				} else {
					this.finishOnboarding();
				}
			},

			prevOnboardingStep() {
				if (this.onboardingStep > 0) {
					this.onboardingStep -= 1;
					this.onboardingStepDone = false;
					this.focusOnboardingStep(this.onboardingStep);
				}
			},

			finishOnboarding() {
				this.showOnboarding = false;
				this.onboardingStepDone = false;
				this.heroPreviewMode = 'real';
				uni.setStorageSync('hasSeenOnboarding_v3', true);
				uni.pageScrollTo({ scrollTop: 0, duration: 200 });
			},

			// 长按/按住横向滑动丝滑切换标签
			onCatTouchStart(e) {
				this.measureCatTrack();
				this.isCatDragging = true;
				this.updateCatByClientX(e.touches[0].clientX, false);
			},
			onCatTouchMove(e) {
				if (!this.isCatDragging) return;
				this.updateCatByClientX(e.touches[0].clientX, true);
			},
			onCatTouchEnd() {
				this.isCatDragging = false;
			},
			updateCatByClientX(clientX, isMove) {
				const count = this.categories.length;
				const relX = Math.max(0, Math.min(this.trackWidth, clientX - this.trackLeft));
				const itemW = this.trackWidth / count;
				// 实时跟随手指的连续百分比位置（中心对齐）
				const rawPos = (relX - itemW / 2) / itemW;
				const clamped = Math.max(0, Math.min(count - 1, rawPos));
				this.dragOffsetPct = clamped * 100;

				const targetIdx = Math.max(0, Math.min(count - 1, Math.floor(relX / itemW)));
				if (targetIdx !== this.activeIndex) {
					this.switchCategoryIndex(targetIdx);
				} else if (!isMove) {
					this.dragOffsetPct = this.activeIndex * 100;
				}
			},
			cycleHeroPreview() {
				const order = ['real', 'rest', 'upcoming', 'inclass'];
				const nextIdx = (order.indexOf(this.heroPreviewMode) + 1) % order.length;
				this.heroPreviewMode = order[nextIdx];
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
			},

			selectCategory(idx) {
				if (idx === this.activeIndex) return;
				this.switchCategoryIndex(idx);
			},
			switchCategoryIndex(idx) {
				this.gridAnimDir = idx > this.activeIndex ? 'right' : 'left';
				this.activeIndex = idx;
				this.gridAnimKey += 1;
				try { uni.vibrateShort({}); } catch (e) {}
				// P1 懒加载：切到「学业」Tab 时再静默同步第二课堂与综合测评
				if (this.categories[idx] && this.categories[idx].key === 'study') {
					this.fetchSecondClassData();
					this.fetchXgJudgeData();
					this.fetchGrades();
				}
			},

			async syncCoursesInBackground() {
				// #ifndef APP-PLUS
				return;
				// #endif
				if (this.isSyncingCourses || this._triedBgCourseSync || isDemoAccount()) return;
				// 教务同步护盾：21:00–06:00 学校夜间维护窗口，若本地已有课表则只读本地不打扰教务
				const localExisting = uni.getStorageSync('myCourses');
				if (isNightMaintenanceWindow() && Array.isArray(localExisting) && localExisting.length > 0) {
					this._triedBgCourseSync = true;
					return;
				}
				this._triedBgCourseSync = true;
				this.isSyncingCourses = true;
				const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 10; Mobile Safari/537.36)';
				try {
					const jwUrl = await getOfficialRedirectUrl('K5lL416');
					const jwCookie = await grabCookieFromWebview({
						url: jwUrl,
						hosts: ['http://jw.cqepc.cn/jwglxt/', 'http://jw.cqepc.cn'],
						needles: ['JSESSIONID'],
						timeout: 18000,
						poll: 450,
						ua: GLOBAL_UA
					});
					const now = new Date();
					const y = now.getFullYear();
					const m = now.getMonth() + 1;
					const startYear = String(m < 8 ? y - 1 : y);
					const isSpring = m >= 2 && m <= 7;
					const terms = isSpring
						? [{ xnm: startYear, xqm: '12' }, { xnm: startYear, xqm: '2' }, { xnm: startYear, xqm: '3' }]
						: [{ xnm: startYear, xqm: '3' }, { xnm: startYear, xqm: '1' }];
					terms.push({ xnm: '', xqm: '' });

					let kbList = [];
					let successTerm = null;
					for (const term of terms) {
						const res = await uni.request({
							url: 'http://jw.cqepc.cn/jwglxt/kbcx/xskbcx_cxXsKb.html?gnmkdm=N2151',
							method: 'POST',
							header: {
								'Cookie': jwCookie,
								'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
								'User-Agent': GLOBAL_UA
							},
							data: term,
							timeout: 12000
						});
						const rawData = pickResData(res);
						if (typeof rawData === 'string' && rawData.includes('login.js')) {
							throw new Error('教务登录态失效');
						}
						const parsed = parseMaybeJson(rawData);
						if (parsed && Array.isArray(parsed.kbList) && parsed.kbList.length > 0) {
							kbList = parsed.kbList;
							successTerm = term;
							break;
						}
					}

					if (kbList.length > 0) {
						const initialList = [];
						kbList.forEach((raw) => {
							if (!raw.kcmc || !raw.xqj || !raw.jcs || !raw.zcd) return;
							const jcMatch = String(raw.jcs).match(/(\d+)-(\d+)/);
							const start = jcMatch ? parseInt(jcMatch[1], 10) : parseInt(raw.jcs, 10);
							const end = jcMatch ? parseInt(jcMatch[2], 10) : start;
							const dayIdx = parseInt(raw.xqj, 10);
							if (isNaN(start) || isNaN(end) || isNaN(dayIdx)) return;
							initialList.push({
								kcmc: String(raw.kcmc).trim(),
								xm: raw.xm ? String(raw.xm).trim() : '',
								cdmc: raw.cdmc ? String(raw.cdmc).trim() : '',
								dayIndex: dayIdx,
								startSection: start,
								endSection: end,
								zcd: raw.zcd
							});
						});
						initialList.sort((a, b) => a.dayIndex - b.dayIndex || a.startSection - b.startSection);
						const mergedList = [];
						if (initialList.length > 0) {
							let cur = initialList[0];
							for (let i = 1; i < initialList.length; i++) {
								const nxt = initialList[i];
								if (cur.kcmc === nxt.kcmc && cur.dayIndex === nxt.dayIndex && cur.zcd === nxt.zcd && cur.endSection + 1 === nxt.startSection) {
									cur.endSection = nxt.endSection;
								} else {
									mergedList.push(cur);
									cur = nxt;
								}
							}
							mergedList.push(cur);
						}
						const palette = ['#4F7CFF', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#3B82F6', '#EF4444'];
						const customColors = uni.getStorageSync('customCourseColors') || {};
						const processed = mergedList.map((item, idx) => {
							let hash = 0;
							for (let i = 0; i < item.kcmc.length; i++) hash = item.kcmc.charCodeAt(i) + ((hash << 5) - hash);
							const colorIndex = Math.abs(hash) % palette.length;
							return {
								id: 'c_' + idx,
								kcmc: item.kcmc,
								cdmc: item.cdmc,
								xm: item.xm,
								zcd: item.zcd,
								dayIndex: item.dayIndex,
								startSection: item.startSection,
								span: Math.max(1, item.endSection - item.startSection + 1),
								bgColor: customColors[item.kcmc] || palette[colorIndex]
							};
						});
						// 教务同步护盾：空课表或课程数异常骤减时，绝不静默覆盖本地课表
						const prevLocal = uni.getStorageSync('myCourses');
						const guard = validateSyncedCourses(processed, prevLocal);
						if (!guard.ok && Array.isArray(prevLocal) && prevLocal.length > 0) {
							recordDiagError('bg_course_guard', guard.reason);
							return;
						}
						uni.setStorageSync('myCourses', processed);

						// 自动识别校区并同步对应作息时间（两江校区默认 09:00，其他校区自动拉取教务后台作息）
						try {
							await syncCampusTimeMapIfNeeded({
								kbList,
								jwCookie,
								term: successTerm,
								userAgent: GLOBAL_UA
							});
						} catch (e) {}

						// 同步开学日期，确保首屏教学周与课程倒计时准确
						try {
							if (successTerm && successTerm.xnm) {
								const dateRes = await uni.request({
									url: 'http://jw.cqepc.cn/jwglxt/kbcx/xskbcxZccx_cxZcByXnxq.html?gnmkdm=N2154',
									method: 'POST',
									timeout: 12000,
									header: {
										'Cookie': jwCookie,
										'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
										'User-Agent': GLOBAL_UA
									},
									data: successTerm
								});
								const dateData = parseMaybeJson(pickResData(dateRes));
								if (Array.isArray(dateData) && dateData.length > 0) {
									const firstWeekObj = dateData.find((item) => String(item.zs) === '1' || String(item.zsmc) === '1') || dateData[0];
									let startDate = null;
									if (firstWeekObj.rq) {
										startDate = String(firstWeekObj.rq).split('/')[0];
									} else if (firstWeekObj.zcrq) {
										const match = String(firstWeekObj.zcrq).match(/(\d{4}-\d{2}-\d{2})/);
										if (match) startDate = match[1];
									} else if (firstWeekObj.ksrq) {
										const match = String(firstWeekObj.ksrq).match(/(\d{4}-\d{2}-\d{2})/);
										if (match) startDate = match[1];
									}
									if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
										const d = new Date(startDate.replace(/-/g, '/'));
										const day = d.getDay() || 7;
										d.setDate(d.getDate() - day + 1);
										const sy = d.getFullYear();
										const sm = String(d.getMonth() + 1).padStart(2, '0');
										const sd = String(d.getDate()).padStart(2, '0');
										const prevSettings = uni.getStorageSync('scheduleSettings') || {};
										uni.setStorageSync('scheduleSettings', { ...prevSettings, semesterStartDate: `${sy}-${sm}-${sd}` });
									}
								}
							}
						} catch (e) {}

						this.calculateNextCourse();
			this.loadUpcomingExams();
						scheduleCourseReminders();
					} else {
						this._triedBgCourseSync = false;
					}
				} catch (e) {
					this._triedBgCourseSync = false;
					console.warn('[首页自动同步课表] 失败:', e && e.message);
				} finally {
					this.isSyncingCourses = false;
				}
			},

			showCard(group) {
				return this.activeCategory === 'all' || this.activeCategory === group;
			},

			onTouchStart(e) {
				if ((this._scrollTop || 0) > 2 || this.isRefreshing) return;
				const cy = e && e.touches && e.touches[0] ? e.touches[0].clientY : 0;
				const wh = this._winH || (this._winH = (uni.getSystemInfoSync().windowHeight || 800));
				if (cy > wh - 110) return;
				this.touchStartY = cy;
				this.isPulling = true;
			},
			onTouchMove(e) {
				if (!this.isPulling || (this._scrollTop || 0) > 2 || this.isRefreshing) return;
				const dy = e.touches[0].clientY - this.touchStartY;
				if (dy <= 0) {
					this.isPulling = false;
					if (this.pullHeight !== 0) this.pullHeight = 0;
					return;
				}
				const nextH = Math.min(112, Math.pow(dy, 0.84) * 1.15);
				if (Math.abs(nextH - this.pullHeight) >= 2) {
					this.pullHeight = nextH;
				}
			},
			async onTouchEnd() {
				if (!this.isPulling) return;
				this.isPulling = false;
				if (this.pullHeight >= 74 && !this.isRefreshing) {
					this.isRefreshing = true;
					this.pullHeight = 76;
					try { uni.vibrateShort({}); } catch (e) {}
					await this.refreshAllData();
					setTimeout(() => {
						this.isRefreshing = false;
						this.pullHeight = 0;
					}, 400);
				} else {
					this.pullHeight = 0;
				}
			},

			async refreshAllData() {
				this.calculateNextCourse();
			this.loadUpcomingExams();
				const tasks = [
					this.fetchWaterAndElecBill().catch(() => {}),
					this.fetchSecondClassData(true).catch(() => {}),
					this.fetchXgJudgeData(true).catch(() => {})
				];
				if (this.syncedCourseCount === 0) {
					this._triedBgCourseSync = false;
					tasks.push(this.syncCoursesInBackground().catch(() => {}));
				}
				await Promise.all(tasks);
				uni.showToast({ title: '已更新数据', icon: 'none' });
			},

			animateNumber(targetVal, decimals, setter) {
				const end = parseFloat(targetVal);
				if (isNaN(end)) { setter(null); return; }
				const steps = 20;
				let step = 0;
				const iv = setInterval(() => {
					step++;
					const progress = 1 - Math.pow(1 - step / steps, 3);
					const cur = end * progress;
					setter(decimals > 0 ? cur.toFixed(decimals) : String(Math.round(cur)));
					if (step >= steps) {
						clearInterval(iv);
						setter(decimals > 0 ? end.toFixed(decimals) : String(end));
					}
				}, 24);
			},

			updateDateText() {
				const d = new Date();
				const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
				this.dateText = `${d.getMonth() + 1}月${d.getDate()}日 ${weeks[d.getDay()]}`;
				const h = d.getHours();
				if (h >= 5 && h < 11) this.greetingPrefix = '早上好';
				else if (h >= 11 && h < 14) this.greetingPrefix = '中午好';
				else if (h >= 14 && h < 18) this.greetingPrefix = '下午好';
				else if (h >= 18 && h < 24) this.greetingPrefix = '晚上好';
				else this.greetingPrefix = 'Hi';
			},

			syncShowerQuickState() {
				const auth = getSavedQzxyAuth();
				const dev = getSavedShowerDevice();
				const sess = getActiveShowerSession();
				this.showerDeviceName = dev && dev.deviceName ? dev.deviceName : '';
				this.showerReady = !!(auth && dev);
				this.showerRunning = !!sess;
				if (this.showerTimer) {
					clearInterval(this.showerTimer);
					this.showerTimer = null;
				}
				if (sess && sess.startedAt) {
					let pollCount = 0;
					const checkAutoClose = async () => {
						if (this.showerOperating || !this.showerRunning) return;
						const curAuth = getSavedQzxyAuth();
						const sync = await qzxySyncActiveSession(curAuth);
						if (sync && sync.autoClosed) {
							this.syncShowerQuickState();
			this.pendingExpressCount = getPendingParcelCount();
							const yuan = sync.rawUpMoney !== null && !isNaN(sync.rawUpMoney)
								? `¥${(sync.rawUpMoney / 1000).toFixed(2)}`
								: '';
							uni.showToast({
								title: yuan ? `水表已自动关闭 · 扣费 ${yuan}` : '水表已自动关闭并结算',
								icon: 'none',
								duration: 2600
							});
						}
					};
					const tick = () => {
						this.showerElapsedSec = Math.max(0, Math.floor((Date.now() - sess.startedAt) / 1000));
						pollCount++;
						if (pollCount % 15 === 0) checkAutoClose();
					};
					tick();
					checkAutoClose();
					this.showerTimer = setInterval(tick, 1000);
				} else {
					this.showerElapsedSec = 0;
				}
			},

			async handleQuickShowerToggle() {
				if (this.showerOperating) return;
				const auth = getSavedQzxyAuth();
				const dev = getSavedShowerDevice();
				if (!auth || !dev) {
					return this.goToShower();
				}

				try { uni.vibrateShort({ type: 'medium' }); } catch (e) {}
				this.showerOperating = true;
				this.showerStatusText = this.showerRunning ? '正在关阀...' : '正在连接...';

				try {
					if (!this.showerRunning) {
						const res = await openShowerValve(dev, auth, (step) => {
							this.showerStatusText = step;
						});
						this.showerStatusText = '';
						if (res.status === 'recovered') {
							uni.showToast({ title: res.message, icon: 'none', duration: 2200 });
						} else if (res.session) {
							this.syncShowerQuickState();
			this.pendingExpressCount = getPendingParcelCount();
							uni.showToast({ title: '热水已开启', icon: 'success' });
						}
					} else {
						const sess = getActiveShowerSession();
						const res = await closeAndSettleShower(sess, auth, (step) => {
							this.showerStatusText = step;
						});
						this.showerStatusText = '';
						this.syncShowerQuickState();
			this.pendingExpressCount = getPendingParcelCount();
						const yuan = res && res.rawUpMoney !== null && !isNaN(res.rawUpMoney)
							? `¥${(res.rawUpMoney / 1000).toFixed(2)}`
							: '';
						uni.showToast({ title: yuan ? `已关闭 · 扣费 ${yuan}` : '已关闭并结算', icon: 'none', duration: 2400 });
					}
				} catch (e) {
					this.showerStatusText = '';
					this.syncShowerQuickState();
			this.pendingExpressCount = getPendingParcelCount();
					uni.showToast({ title: e.message || '操作失败，请靠近水表重试', icon: 'none', duration: 2400 });
				} finally {
					this.showerOperating = false;
				}
			},

			goToSignin() {
				uni.navigateTo({ url: '/pages/signin/signin' });
			},
			goToChaoxing() {
				uni.navigateTo({ url: '/pages/chaoxing/chaoxing' });
			},

			goToShower() {
				uni.navigateTo({ url: '/pages/shower/shower' });
			},

			openExpressPicker() {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				uni.navigateTo({ url: '/pages/express/express' });
			},

			launchExpress(platform) {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				this.showExpressModal = false;
				openExpressCode(platform);
			},

			openLocalSearch() {
				this.searchKeyword = '';
				this.showSearchModal = true;
			},

			handleSearchHit(hit) {
				this.showSearchModal = false;
				if (!hit) return;
				if (hit.action === 'shower') this.goToShower();
				else if (hit.action === 'express') this.openExpressPicker();
				else if (hit.action === 'bind') this.openBindModal();
				else if (hit.action === 'schedule') this.goToSchedule();
				else if (hit.action === 'settings') this.goSettings();
			},

			showBillTrendDetail() {
				const list = (this.billHistory || []).slice(-10);
				if (!list.length) return;
				const lines = list.map((it) => `${it.date}：¥${Number(it.amount).toFixed(2)}`);
				uni.showModal({
					title: `${this.dormRoom || '宿舍'} 水电历史记录`,
					content: lines.join('\n'),
					showCancel: false,
					confirmText: '知道了'
				});
			},

			goToSchedule() { uni.switchTab({ url: '/pages/schedule/schedule' }); },
			goToProfile() { uni.switchTab({ url: '/pages/profile/profile' }); },
			goSettings() { uni.navigateTo({ url: '/pages/settings/settings' }); },
			locateRoomOnMap(roomText, fromLabel = '首页') {
				const q = String(roomText || '').replace(/^@+/, '').trim();
				if (!q) return;
				uni.navigateTo({
					url: `/pages/campus-map/campus-map?query=${encodeURIComponent(q)}&from=${encodeURIComponent(fromLabel)}&autoRoute=1`
				});
			},
			openBindModal() {
				this.bindForm.room = uni.getStorageSync('myDormRoom') || '';
				const savedPwd = uni.getStorageSync('myDormPwd') || '';
				this.bindForm.pwd = (savedPwd && savedPwd !== 'CqhtzyjsxyCwc') ? savedPwd : '';
				this.showBindModal = true;
			},

			preloadSystems() {
				if (isDemoAccount()) return;
				if (this._isPreloadingUmp) return;
				const authToken = uni.getStorageSync('authToken');
				const storedUmp = uni.getStorageSync('umpToken');
				const needRefresh = !this.cachedUmpToken && !storedUmp;
				if (authToken && (needRefresh || (this.cachedUmpTokenExpire && Date.now() > this.cachedUmpTokenExpire))) {
					this._isPreloadingUmp = true;
					this.getUmpFinalToken(authToken)
						.then((t) => {
							if (t) {
								this.cachedUmpToken = t;
								this.cachedUmpTokenExpire = Date.now() + 20 * 60 * 1000;
								uni.setStorageSync('umpToken', t);
							}
						})
						.catch(e => { console.warn('大厅令牌预热失败', e); })
						.finally(() => { this._isPreloadingUmp = false; });
				}
			},

			checkAndDeployGhostAgent() {
				if (isDemoAccount()) return;
				const isLogin = uni.getStorageSync('isLogin');
				const dormRoom = uni.getStorageSync('myDormRoom');
				const myPhone = uni.getStorageSync('myPhone');
				if (!isLogin) return;
				if (!dormRoom || dormRoom === '未绑定' || !myPhone || myPhone === '未绑定') {
					this.runGhostAgent(true);
				}
			},

			cycleBillBatchPreview() {
				this._justLongPressedBill = true;
				setTimeout(() => { this._justLongPressedBill = false; }, 350);

				if (!this.billDetails || !this.billDetails.length) return;
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}

				if (this.billDetails.length === 1) return;

				// 拍下当前卡片快照，执行「向上抬起 -> 收到最后面」的真实堆叠切卡动效
				const curItem = this.pinnedBillItem || this.billDetails[0];
				const ghostSnapshot = {
					amount: this.pinnedBillItem ? this.pinnedBillItem.amount : this.billAmount,
					tagText: this.pinnedBillItem ? `${this.pinnedBillIndex + 1}/${this.billDetails.length}` : '总',
					btnText: this.pinnedBillItem ? '缴此批次' : '立即缴费',
					batchText: curItem ? `${this.pinnedBillItem ? '当前预览批次' : '待缴批次'} ${curItem.batch}` : '',
					batchAmount: curItem ? curItem.amount : ''
				};

				if (this._billFlipTimer) clearTimeout(this._billFlipTimer);
				this.outgoingBillCard = null;
				this.isBillFlipping = false;

				// -1(汇总) -> 0 -> 1 -> ... -> -1
				const next = this.pinnedBillIndex + 1;
				if (next >= this.billDetails.length) {
					this.pinnedBillIndex = -1;
					this.animateNumber(this.billAmount, 2, v => { this.animatedBill = v; });
				} else {
					this.pinnedBillIndex = next;
					const item = this.billDetails[next];
					this.animateNumber(item.amount, 2, v => { this.animatedBill = v; });
				}

				this.$nextTick(() => {
					this.outgoingBillCard = ghostSnapshot;
					this.isBillFlipping = true;
					this._billFlipTimer = setTimeout(() => {
						this.outgoingBillCard = null;
						this.isBillFlipping = false;
						this._billFlipTimer = null;
					}, 540);
				});
			},

			handleBillAction(e, fromBtn = false) {
				if (this._justLongPressedBill && !fromBtn) return;
				if (this.billAmount === '去绑定') {
					this.openBindModal();
				} else if (this.billAmount === '财务维护中' || this.billAmount === '查询失败' || this.billAmount === '网络异常') {
					this.fetchWaterAndElecBill(0, true);
				} else if (this.billDetails && this.billDetails.length > 0) {
					this.selectedBatchIndex = this.pinnedBillIndex >= 0 && this.pinnedBillIndex < this.billDetails.length ? this.pinnedBillIndex : 0;
					this.openPayDialog(e, fromBtn);
				} else {
					uni.showToast({ title: '当前无欠费', icon: 'none' });
				}
			},

			openPayDialog(e, fromBtn = false) {
				if (this._payCloseTimer) {
					clearTimeout(this._payCloseTimer);
					this._payCloseTimer = null;
				}
				const sys = uni.getSystemInfoSync();
				const centerX = sys.windowWidth / 2;
				const centerY = sys.windowHeight / 2;

				const launchFrom = (ox, oy) => {
					this.payOriginDx = Math.round(ox - centerX);
					this.payOriginDy = Math.round(oy - centerY);
					this.payModalAnim = 'enter-from';
					this.showNativePayModal = true;
					try { uni.vibrateShort({ type: 'light' }); } catch (err) {}
					this.$nextTick(() => {
						setTimeout(() => {
							this.payModalAnim = 'open';
						}, 24);
					});
				};

				const q = uni.createSelectorQuery().in(this);
				q.select('#pay-action-btn').boundingClientRect((rect) => {
					if (rect && rect.width > 0) {
						launchFrom(rect.left + rect.width / 2, rect.top + rect.height / 2);
					} else if (e && e.detail && typeof e.detail.x === 'number') {
						launchFrom(e.detail.x, e.detail.y);
					} else {
						launchFrom(centerX + 80, centerY - 60);
					}
				}).exec();
			},

			closePayDialog() {
				if (!this.showNativePayModal || this.payModalAnim === 'closing') return;
				this.payModalAnim = 'closing';
				this._payCloseTimer = setTimeout(() => {
					this.showNativePayModal = false;
					this.payModalAnim = 'closed';
					this._payCloseTimer = null;
				}, 230);
			},

			openPortalDialog(e) {
				if (this._portalCloseTimer) {
					clearTimeout(this._portalCloseTimer);
					this._portalCloseTimer = null;
				}
				const sys = uni.getSystemInfoSync();
				const centerX = sys.windowWidth / 2;
				const centerY = sys.windowHeight / 2;

				const launchFrom = (ox, oy) => {
					this.portalOriginDx = Math.round(ox - centerX);
					this.portalOriginDy = Math.round(oy - centerY);
					this.portalModalAnim = 'enter-from';
					this.showPortalModal = true;
					try { uni.vibrateShort({ type: 'light' }); } catch (err) {}
					this.$nextTick(() => {
						setTimeout(() => {
							this.portalModalAnim = 'open';
						}, 24);
					});
				};

				const q = uni.createSelectorQuery().in(this);
				q.select('#portal-action-btn').boundingClientRect((rect) => {
					if (rect && rect.width > 0) {
						launchFrom(rect.left + rect.width / 2, rect.top + rect.height / 2);
					} else if (e && e.detail && typeof e.detail.x === 'number') {
						launchFrom(e.detail.x, e.detail.y);
					} else {
						launchFrom(centerX + 80, centerY + 60);
					}
				}).exec();
			},

			closePortalDialog() {
				if (!this.showPortalModal || this.portalModalAnim === 'closing') return;
				this.portalModalAnim = 'closing';
				this._portalCloseTimer = setTimeout(() => {
					this.showPortalModal = false;
					this.portalModalAnim = 'closed';
					this._portalCloseTimer = null;
				}, 230);
			},

			enterPortalFromDialog(targetName) {
				this.closePortalDialog();
				setTimeout(() => {
					this.navTo(targetName);
				}, 180);
			},

			executeHeadlessPayment() {
				// #ifndef APP-PLUS
				this.closePayDialog();
				return uni.showToast({ title: '缴费功能仅支持 App 端', icon: 'none' });
				// #endif
				if (this._isPaying) return;
				this._isPaying = true;

				const targetIndex = this.selectedBatchIndex;
				const targetItem = (this.billDetails && this.billDetails[targetIndex]) || {};
				const targetBatch = String(targetItem.batch || '').replace(/['"\\]/g, '');
				const targetAmount = String(targetItem.amount || '0.00');
				this.closePayDialog();
				uni.showLoading({ title: '正在进入财务系统...', mask: true });

				const payUrl = 'http://cw.cqepc.cn:9001/main.aspx';
				const originalUA = plus.navigator.getUserAgent();
				const pcUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
				plus.navigator.setUserAgent(pcUserAgent, false);

				const wv = plus.webview.create(payUrl, 'headless_wv_' + Date.now(), {
					top: '-1000px', left: '-1000px', width: '1px', height: '1px', opacity: 0
				});

				let isFinished = false;
				let radarInterval = null;
				let hardTimeout = null;
				const cleanupPayment = () => {
					if (radarInterval) { clearInterval(radarInterval); radarInterval = null; }
					if (hardTimeout) { clearTimeout(hardTimeout); hardTimeout = null; }
					plus.navigator.setUserAgent(originalUA, false);
					this._isPaying = false;
				};

				wv.overrideUrlLoading({ mode: 'reject', match: '.*MakeQRCode.aspx\\?data=.*|.*catchqr://.*|.*paystep://.*' }, (e) => {
					if (e.url && e.url.indexOf('paystep://') !== -1) {
						const stepMsg = decodeURIComponent((e.url.split('msg=')[1] || '').split('&')[0]);
						if (stepMsg && !isFinished) uni.showLoading({ title: stepMsg, mask: true });
						return;
					}
					if (isFinished) return;
					isFinished = true;
					cleanupPayment();

					let qrImageUrl = e.url;
					if (qrImageUrl.indexOf('catchqr://') !== -1) {
						qrImageUrl = decodeURIComponent(qrImageUrl.split('url=')[1]);
					}
					if (!qrImageUrl.startsWith('http')) {
						qrImageUrl = 'http://cw.cqepc.cn:9001/' + (qrImageUrl.startsWith('/') ? qrImageUrl.substring(1) : qrImageUrl);
					}

					try { wv.close(); } catch (err) {}
					this.handleQrCodePayment(qrImageUrl, targetBatch, targetAmount);
				});

				wv.show();

				const runRadar = () => {
					if (isFinished) return;
					wv.evalJS(`
						(function() {
							try {
								function reportStep(msg) {
									if (window.top._lastStep === msg) return;
									window.top._lastStep = msg;
									setTimeout(function() {
										try { window.top.location.href = 'paystep://?msg=' + encodeURIComponent(msg); } catch(e) {}
									}, 20);
								}
								function safeClick(el, cooldownMs) {
									if(el.getAttribute('data-bot-clicked') === 'true') return false;
									el.setAttribute('data-bot-clicked', 'true');
									window.top._botCooldownUntil = Date.now() + (cooldownMs || 900);
									el.click();
									return true;
								}
								// 最高优先级：无视冷却，只要任意 frame 出现 MakeQRCode 图片立刻提取
								function findQrInAll(win) {
									try {
										var doc = win.document;
										if (doc) {
											var imgs = doc.getElementsByTagName('img');
											for (var m = 0; m < imgs.length; m++) {
												if (imgs[m].src && imgs[m].src.indexOf('MakeQRCode') !== -1) {
													window.top.location.href = 'catchqr://?url=' + encodeURIComponent(imgs[m].src);
													return true;
												}
											}
										}
									} catch(e) {}
									try {
										for (var i = 0; i < win.frames.length; i++) {
											if (findQrInAll(win.frames[i])) return true;
										}
									} catch(e) {}
									return false;
								}
								if (findQrInAll(window)) return;

								// 全局冷却保护，防止前一步请求尚未返回时重复触发其它按钮导致中断
								if (window.top._botCooldownUntil && Date.now() < window.top._botCooldownUntil) return;

								function traverse(win) {
									var doc = win.document;
									if(!doc || !doc.body) return false;
									if (!doc.getElementById('bot-mute-script')) {
										var script = doc.createElement('script');
										script.id = 'bot-mute-script';
										script.textContent = "window.alert = function(){}; window.confirm = function(){ return true; };";
										doc.documentElement.appendChild(script);
									}
									var btns = doc.querySelectorAll('input[type="submit"], input[type="button"], button, a.btn, a.button');
									var btnTexts = [];
									for(var i=0; i<btns.length; i++) {
										var txt = (btns[i].value || btns[i].innerText || btns[i].id || '').trim();
										if (txt) btnTexts.push({el: btns[i], txt: txt});
									}
									for(var i=0; i<btnTexts.length; i++) {
										if(btnTexts[i].txt.indexOf('确认支付') !== -1 || btnTexts[i].txt.indexOf('btn_wx') !== -1) {
											if (safeClick(btnTexts[i].el, 2500)) {
												reportStep('正在生成微信支付码...');
												return true;
											}
										}
									}
									for(var i=0; i<btnTexts.length; i++) {
										if(btnTexts[i].txt === '下一步' || btnTexts[i].txt.indexOf('下一步') !== -1) {
											if (safeClick(btnTexts[i].el, 1000)) {
												reportStep('正在确认缴费单...');
												return true;
											}
										}
									}
									for(var i=0; i<btnTexts.length; i++) {
										if(btnTexts[i].txt === '交费业务单' || btnTexts[i].txt === '业务单明细查看') {
											if (safeClick(btnTexts[i].el, 900)) return true;
										}
									}
									var checkboxes = doc.querySelectorAll('input[type="checkbox"]');
									if (checkboxes.length > 0) {
										var validBoxes = [];
										for(var i=0; i<checkboxes.length; i++) {
											if(checkboxes[i].id.indexOf('All') === -1 && checkboxes[i].id.indexOf('selectAll') === -1) {
												validBoxes.push(checkboxes[i]);
											}
										}
										if(validBoxes.length === 0) validBoxes = checkboxes;
										// 优先按批次号精准匹配对应行，避免接口顺序与表格顺序不一致导致勾错
										var wantBatch = '${targetBatch}';
										var targetIdx = -1;
										if (wantBatch) {
											for (var k = 0; k < validBoxes.length; k++) {
												var row = validBoxes[k].closest ? validBoxes[k].closest('tr') : validBoxes[k].parentElement;
												if (row && (row.innerText || '').indexOf(wantBatch) !== -1) {
													targetIdx = k;
													break;
												}
											}
										}
										if (targetIdx === -1) targetIdx = ${targetIndex};
										if(targetIdx >= validBoxes.length) targetIdx = 0;
										reportStep('正在匹配欠费批次...');
										var stateChanged = false;
										for(var j=0; j<validBoxes.length; j++) {
											if (j === targetIdx) {
												if (!validBoxes[j].checked) { validBoxes[j].click(); stateChanged = true; }
											} else {
												if (validBoxes[j].checked) { validBoxes[j].click(); stateChanged = true; }
											}
										}
										if(stateChanged) return true;
										for(var i=0; i<btnTexts.length; i++) {
											if(btnTexts[i].txt.indexOf('进入缴费') !== -1 || btnTexts[i].txt === '支付' || btnTexts[i].txt === '交费') {
												if (safeClick(btnTexts[i].el, 900)) return true;
											}
										}
									}
									var allLinks = doc.querySelectorAll('a, li, span, div');
									for(var i=0; i<allLinks.length; i++) {
										var stxt = (allLinks[i].innerText || '').trim();
										if(stxt === '其他费用') {
											if (safeClick(allLinks[i], 800)) return true;
										}
									}
									return false;
								}
								function runAll(win) {
									try { if(traverse(win)) return true; } catch(e){}
									try {
										for(var i=0; i<win.frames.length; i++) {
											if(runAll(win.frames[i])) return true;
										}
									} catch(e){}
									return false;
								}
								runAll(window);
							} catch(e) {}
						})();
					`);
				};

				wv.addEventListener('loaded', runRadar);
				radarInterval = setInterval(runRadar, 100);

				wv.addEventListener('close', () => {
					cleanupPayment();
				});

				hardTimeout = setTimeout(() => {
					if (!isFinished) {
						isFinished = true;
						uni.hideLoading();
						cleanupPayment();
						try { wv.close(); } catch (err) {}
						uni.showToast({ title: '响应超时，请重试', icon: 'none' });
					}
				}, 45000);
			},

			handleQrCodePayment(qrImageUrl, batch = '', amount = '') {
				// #ifndef APP-PLUS
				return uni.showToast({ title: '二维码提取仅支持 App 端', icon: 'none' });
				// #endif
				uni.showLoading({ title: '正在加载支付码...', mask: true });
				const cookieStr = this.cwSessionCookie || '';

				const dtask = plus.downloader.createDownload(qrImageUrl, {
					method: 'GET',
					filename: '_downloads/qr_pay_' + Date.now() + '.png'
				}, (download, status) => {
					uni.hideLoading();
					if (status === 200) {
						const localPath = plus.io.convertLocalFileSystemURL(download.filename);
						this.qrPayModal = {
							visible: true,
							localPath: localPath.startsWith('file://') ? localPath : ('file://' + localPath),
							rawFilePath: download.filename,
							payLink: '',
							batch: batch || (this.billDetails[this.selectedBatchIndex] ? this.billDetails[this.selectedBatchIndex].batch : ''),
							amount: amount || (this.billDetails[this.selectedBatchIndex] ? this.billDetails[this.selectedBatchIndex].amount : '0.00')
						};
						try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
						// 原生离线解码二维码 PNG，拿到真实支付链接（不申请任何权限）
						try {
							if (typeof plus !== 'undefined' && plus.barcode && typeof plus.barcode.scan === 'function') {
								plus.barcode.scan(download.filename, (type, result) => {
									const decoded = String(result || '').trim();
									if (decoded && this.qrPayModal.rawFilePath === download.filename) {
										this.qrPayModal.payLink = decoded;
									}
								}, () => {}, [plus.barcode.QR]);
							}
						} catch (e) {}
					} else {
						uni.showToast({ title: '获取二维码失败，请重试', icon: 'none' });
					}
				});

				if (cookieStr) dtask.setRequestHeader('Cookie', cookieStr);
				dtask.start();
			},

			closeQrPayModal() {
				this.qrPayModal.visible = false;
			},

			finishQrPayAndRefresh() {
				this.qrPayModal.visible = false;
				this.lastFetchBillTime = 0;
				this.fetchWaterAndElecBill();
			},

			openWechatApp(preferScanner = false, notFoundMsg = '当前设备未安装微信') {
				// #ifndef APP-PLUS
				return;
				// #endif
				const openFallback = () => {
					plus.runtime.openURL('weixin://', () => {
						plus.runtime.launchApplication({ pname: 'com.tencent.mm' }, () => {
							uni.showToast({ title: notFoundMsg, icon: 'none', duration: 2400 });
						});
					});
				};
				if (plus.os.name === 'Android') {
					if (preferScanner) {
						try {
							const main = plus.android.runtimeMainActivity();
							const Intent = plus.android.importClass('android.content.Intent');
							const intent = new Intent();
							intent.setClassName('com.tencent.mm', 'com.tencent.mm.ui.LauncherUI');
							intent.putExtra('LauncherUI.From.Scaner.Shortcut', true);
							intent.addFlags(268435456 | 67108864);
							main.startActivity(intent);
							return;
						} catch (e) {}
					}
					openFallback();
				} else {
					if (preferScanner) {
						plus.runtime.openURL('weixin://scanqrcode', openFallback);
					} else {
						openFallback();
					}
				}
			},

			copyPayLinkOnly() {
				const link = this.qrPayModal.payLink;
				if (!link) return;
				uni.setClipboardData({
					data: link,
					success: () => {
						uni.showToast({ title: '支付链接已复制，在微信粘贴即可支付', icon: 'none', duration: 2200 });
					}
				});
			},

			copyPayLinkAndOpenWechat() {
				const link = this.qrPayModal.payLink;
				if (!link) return this.saveQrAndOpenWechat();
				uni.setClipboardData({
					data: link,
					success: () => {
						uni.showToast({ title: '链接已复制，正在打开微信...', icon: 'none', duration: 1500 });
						setTimeout(() => {
							this.openWechatApp(false, '链接已复制，当前设备未安装微信');
						}, 220);
					},
					fail: () => {
						this.openWechatApp(false, '当前设备未安装微信');
					}
				});
			},

			saveQrAndOpenWechat() {
				// #ifndef APP-PLUS
				return;
				// #endif
				const filePath = this.qrPayModal.rawFilePath || this.qrPayModal.localPath;
				if (!filePath) {
					return this.openWechatApp(true, '当前设备未安装微信');
				}
				plus.gallery.save(filePath, () => {
					uni.showToast({ title: '已存相册，正在打开微信...', icon: 'none', duration: 1500 });
					setTimeout(() => this.openWechatApp(true, '二维码已存相册，当前设备未安装微信'), 220);
				}, () => {
					this.openWechatApp(true, '当前设备未安装微信');
				});
			},

			saveBind() {
				const room = (this.bindForm.room || '').trim().toUpperCase();
				const customPwd = (this.bindForm.pwd || '').trim();
				if (!room) {
					uni.showToast({ title: '请输入宿舍号', icon: 'none' });
					return;
				}
				uni.setStorageSync('myDormRoom', room);
				uni.setStorageSync('myDormPwd', customPwd || 'CqhtzyjsxyCwc');
				this.showBindModal = false;
				this.billAmount = '--';
				this.lastFetchBillTime = 0;
				this.fetchWaterAndElecBill();
			},

			async runGhostAgent(isSilent = true) {
				if (this._isGhostRunning) return;
				this._isGhostRunning = true;
				if (!isSilent) uni.showLoading({ title: '正在获取宿舍信息...', mask: true });

				try {
					const entryUrl = await this.getOfficialRedirectUrl('E80H74');
					const authCode = await new Promise((resolve, reject) => {
						// #ifndef APP-PLUS
						reject('非APP环境'); return;
						// #endif
						const wv = plus.webview.create(entryUrl, 'sync_spy_wv_' + Date.now(), { top: '-1000px', width: '1px', height: '1px' });
						let resolved = false;
						const timeout = setTimeout(() => {
							if (!resolved) { resolved = true; wv.close(); reject('获取授权码超时'); }
						}, 12000);
						const radar = setInterval(() => {
							if (resolved) { clearInterval(radar); return; }
							const currentUrl = wv.getURL() || '';
							const match = currentUrl.match(/code=([^&#]+)/);
							if (match && match[1]) {
								resolved = true;
								clearInterval(radar);
								clearTimeout(timeout);
								wv.close();
								resolve(match[1]);
							}
						}, 50);
					});

					const loginRes = await uni.request({
						url: `http://sg.cqepc.cn/PhoneAPI/api/Account/AppLogin?code=${authCode}&function_id=null&authTime=null&ticket=null`,
						method: 'GET',
						timeout: 10000
					});
					const loginData = parseMaybeJson(pickResData(loginRes));
					if (!loginData || !loginData.Token) throw new Error('令牌换取失败');
					const loginToken = loginData.Token;

					await new Promise(resolve => setTimeout(resolve, 400));
					try {
						const personRes = await uni.request({
							url: 'http://sg.cqepc.cn/PhoneAPI/api/PublicFun/GetPersonInfo?LoginStatus=' + loginToken,
							method: 'GET',
							timeout: 10000
						});
						const rawP = pickResData(personRes);
						const pData = (typeof rawP === 'string' && rawP.trim().startsWith('<')) ? null : parseMaybeJson(rawP);
						if (pData && pData.MoveTel) uni.setStorageSync('myPhone', pData.MoveTel);
					} catch (e) {}

					await new Promise(resolve => setTimeout(resolve, 400));
					const roomRes = await uni.request({
						url: 'http://sg.cqepc.cn/PhoneAPI/api/RoomInfo/GetMyRoomInfo?LoginStatus=' + loginToken,
						method: 'GET',
						timeout: 10000
					});
					let roomData = pickResData(roomRes);
					if (typeof roomData === 'string' && roomData.trim().startsWith('<')) throw new Error('请求被拦截');
					roomData = parseMaybeJson(roomData);

					if (roomData && roomData.MyRoomInfo && roomData.MyRoomInfo.RoomName) {
						const cleanRoom = roomData.MyRoomInfo.RoomName.replace(/[\u4e00-\u9fa5\-\s]/g, '').toUpperCase();
						uni.setStorageSync('myDormRoom', cleanRoom);
						if (!uni.getStorageSync('myDormPwd')) {
							uni.setStorageSync('myDormPwd', 'CqhtzyjsxyCwc');
						}
						this.dormRoom = cleanRoom;
						this.showBindModal = false;
						if (!isSilent) {
							uni.hideLoading();
							uni.showToast({ title: '同步成功', icon: 'success' });
						}
						this.fetchWaterAndElecBill();
					} else {
						throw new Error('未查到宿舍信息');
					}
				} catch (e) {
					if (!uni.getStorageSync('myDormRoom')) {
						this.billAmount = '去绑定';
					}
					if (!isSilent) {
						uni.hideLoading();
						uni.showToast({ title: '自动获取失败，请手动输入', icon: 'none' });
					}
				} finally {
					this._isGhostRunning = false;
				}
			},

			async fetchWaterAndElecBill(retryCount = 0, isManual = false) {
				if (isDemoAccount()) {
					const billCache = uni.getStorageSync('billCache');
					if (billCache) {
						this.billAmount = billCache.amount;
						this.billDetails = Array.isArray(billCache.details) ? billCache.details : [];
					}
					return;
				}
				if (this._isFetchingBill) return;
				const retries = typeof retryCount === 'number' ? retryCount : 0;
				const manual = !!isManual;
				this._isFetchingBill = true;
				this.isFetchingBillUi = true;

				const cwUrl = 'http://cw.cqepc.cn:9001/aAppPage/index.aspx?type=1';
				const targetRoomId = uni.getStorageSync('myDormRoom') || '';
				const targetPwd = uni.getStorageSync('myDormPwd') || 'CqhtzyjsxyCwc';

				if (!targetRoomId) {
					this.dormRoom = '';
					this.billAmount = this._isGhostRunning ? '同步中' : '去绑定';
					this.billDetails = [];
					this.billStatusHint = '';
					this._isFetchingBill = false;
					this.isFetchingBillUi = false;
					return;
				}

				const hadValidBill = this.showBillUnit && this.billAmount !== '--';
				const scheduleRetryOrFail = (msg = '查询失败') => {
					if (retries < 1) {
						setTimeout(() => { this.fetchWaterAndElecBill(retries + 1, manual); }, 600);
					} else if (!hadValidBill) {
						this.billAmount = msg;
					}
				};

				try {
					if (!hadValidBill) this.billAmount = '--';
					this.dormRoom = targetRoomId;

					// 优化 1：优先纯 HTTP 直取 RSATemp / RandomStr / Cookie（零 WebView，~0.3s）；若端口不可达直接快速失败，不再干等 WebView
					let httpUnreachable = false;
					let spyData = await (async () => {
						try {
							const pageRes = await uni.request({ url: cwUrl, method: 'GET', timeout: 6000 });
							if (!pageRes || (pageRes.statusCode && pageRes.statusCode >= 500)) {
								httpUnreachable = true;
								return null;
							}
							const html = typeof pageRes.data === 'string' ? pageRes.data : '';
							const rsaMatch = html.match(/id=["']RSATemp["'][^>]*value=["']([^"']+)["']/i) || html.match(/value=["']([^"']+)["'][^>]*id=["']RSATemp["']/i);
							const rndMatch = html.match(/id=["']RandomStr["'][^>]*value=["']([^"']+)["']/i) || html.match(/value=["']([^"']+)["'][^>]*id=["']RandomStr["']/i);
							const rawCookie = (pageRes.header && (pageRes.header['Set-Cookie'] || pageRes.header['set-cookie'])) || '';
							const cookieArr = Array.isArray(rawCookie) ? rawCookie : (rawCookie ? [rawCookie] : []);
							const cookieStr = cookieArr.map(c => String(c).split(';')[0].trim()).filter(Boolean).join('; ');
							if (rsaMatch && rsaMatch[1] && rndMatch && rndMatch[1] && cookieStr) {
								return { rsa: rsaMatch[1], random: rndMatch[1], cookie: cookieStr };
							}
						} catch (e) {
							httpUnreachable = true;
						}
						return null;
					})();

					if (!spyData && httpUnreachable) {
						const nightHint = isNightMaintenanceWindow() ? '学校财务系统夜间维护/暂未开放' : '学校财务系统暂不可连接';
						if (!hadValidBill) {
							this.billAmount = '财务维护中';
							this.billStatusHint = `${nightHint}，请稍后再试`;
						} else {
							this.billStatusHint = `${nightHint}，当前显示上次缓存`;
						}
						if (manual) {
							uni.showToast({
								title: hadValidBill ? `${nightHint}，已保留上次账单` : `${nightHint}，请稍后再试`,
								icon: 'none',
								duration: 2400
							});
						}
						return;
					}

					if (!spyData) {
						spyData = await new Promise((resolve) => {
							// #ifndef APP-PLUS
							resolve(null); return;
							// #endif
							const wv = plus.webview.create(cwUrl, 'hidden_login_' + Date.now(), { top: '-1000px', width: '1px', height: '1px' });
							let isFinished = false;
							const timeout = setTimeout(() => {
								if (!isFinished) { isFinished = true; try { wv.close(); } catch (e) {} resolve(null); }
							}, 15000);
							wv.addEventListener('titleUpdate', (e) => {
								if (e.title && e.title.startsWith('CQ_SPY|')) {
									if (isFinished) return;
									isFinished = true;
									clearTimeout(timeout);
									const parts = e.title.split('|');
									const readCookieAndFinish = (attempt = 0) => {
										const nativeCookie = plus.navigator.getCookie('http://cw.cqepc.cn:9001') || plus.navigator.getCookie('http://cw.cqepc.cn') || '';
										const cookie = nativeCookie || (parts[3] || '');
										if (!cookie && attempt < 3) {
											setTimeout(() => readCookieAndFinish(attempt + 1), 220);
											return;
										}
										try { wv.close(); } catch (err) {}
										resolve({ rsa: parts[1], random: parts[2], cookie });
									};
									readCookieAndFinish(0);
								}
							});
							wv.addEventListener('loaded', () => {
								wv.evalJS(`
									var rsa = document.getElementById('RSATemp') ? document.getElementById('RSATemp').value : '未找到';
									var rnd = document.getElementById('RandomStr') ? document.getElementById('RandomStr').value : '未找到';
									document.title = 'CQ_SPY|' + rsa + '|' + rnd + '|' + (document.cookie || '');
								`);
							});
						});
					}

					if (!spyData || spyData.rsa === '未找到') {
						scheduleRetryOrFail('查询失败');
						return;
					}

					const sessionStr = spyData.cookie;
					if (!sessionStr) { scheduleRetryOrFail('查询失败'); return; }

					const safeCookie = String(sessionStr).replace(/[^\x20-\x7E]/g, '').trim();
					this.cwSessionCookie = safeCookie;
					// #ifdef APP-PLUS
					plus.navigator.setCookie('http://cw.cqepc.cn', safeCookie);
					plus.navigator.setCookie('http://cw.cqepc.cn:9001', safeCookie);
					// #endif

					const ASN1_HEADER = '30819f300d06092a864886f70d010101050003818d0030818902818100';
					const ASN1_FOOTER = '0203010001';
					const fullHex = ASN1_HEADER + spyData.rsa + ASN1_FOOTER;
					const bufferView = new Uint8Array(fullHex.length / 2);
					for (let i = 0; i < fullHex.length; i += 2) bufferView[i / 2] = parseInt(fullHex.substr(i, 2), 16);
					const base64Pem = uni.arrayBufferToBase64(bufferView.buffer);
					const finalPem = '-----BEGIN PUBLIC KEY-----\n' + (base64Pem.match(/.{1,64}/g) || []).join('\n') + '\n-----END PUBLIC KEY-----';

					const encryptor = new JSEncrypt();
					encryptor.setPublicKey(finalPem);
					const encryptedPwd = encryptor.encrypt(targetPwd + spyData.random) || '';

					const postHeaders = { 'Content-Type': 'application/json; charset=utf-8', 'Cookie': safeCookie };
					const safeParse = (data) => {
						if (!data) return null;
						const parsedStr = typeof data === 'string' ? data : JSON.stringify(data);
						try {
							const obj = JSON.parse(parsedStr);
							return obj.d ? (typeof obj.d === 'string' ? JSON.parse(obj.d) : obj.d) : obj;
						} catch (e) { return null; }
					};

					const loginRes = await uni.request({
						url: 'http://cw.cqepc.cn:9001/aAppPage/index.aspx/Login',
						method: 'POST',
						timeout: 10000,
						header: postHeaders,
						data: { reqData: { xh: targetRoomId, pwd: encryptedPwd, rsaStr: spyData.random, ltyp: 'id' } }
					});
					const loginResult = safeParse(loginRes.data || (loginRes[1] && loginRes[1].data));
					if (!loginResult || loginResult.code !== '0000') {
						uni.showToast({ title: '宿舍号或水电密码错误，如改过密码请点「绑定宿舍」填写', icon: 'none', duration: 2800 });
						this.billAmount = '去绑定';
						return;
					}

					const billRes = await uni.request({
						url: 'http://cw.cqepc.cn:9001/aAppPage/index.aspx/BaseInfo',
						method: 'POST',
						timeout: 10000,
						header: postHeaders,
						data: { jsonStr: '', methodName: 'ht01' }
					});
					const billResult = safeParse(billRes.data || (billRes[1] && billRes[1].data));

					if (billResult && billResult.code === '0000') {
						let totalDebt = '0.00';
						if (billResult.context && billResult.context.length > 0) {
							totalDebt = billResult.context[0].qfzje || billResult.context[0].OracleQfZje || '0.00';
						}
						this.billAmount = totalDebt;
						this.billHistory = recordBillSnapshot(targetRoomId, totalDebt);
						this.pinnedBillIndex = -1;
						this.animateNumber(totalDebt, 2, v => { this.animatedBill = v; });

						const detailRes = await uni.request({
							url: 'http://cw.cqepc.cn:9001/aAppPage/index.aspx/BaseInfo',
							method: 'POST',
							timeout: 10000,
							header: postHeaders,
							data: { jsonStr: '', methodName: 'ht03' }
						});
						const detailResult = safeParse(detailRes.data || (detailRes[1] && detailRes[1].data));
						if (detailResult && detailResult.code === '0000' && detailResult.context) {
							this.billDetails = detailResult.context.map(item => {
								let actualAmount = '0.00';
								if (item.detil && item.detil.length > 0) actualAmount = item.detil[0].qfje || item.detil[0].sfbz || '0.00';
								return { batch: item.sfpch || '未知', amount: actualAmount };
							});
						} else {
							this.billDetails = [];
						}
						this.lastFetchBillTime = Date.now();
						this.billStatusHint = '';
						uni.setStorageSync('billCache', { room: targetRoomId, amount: totalDebt, details: this.billDetails });
					} else {
						this.billAmount = '0.00';
						this.billDetails = [];
						this.billStatusHint = '';
						uni.setStorageSync('billCache', { room: targetRoomId, amount: '0.00', details: [] });
					}
				} catch (error) {
					scheduleRetryOrFail('网络异常');
				} finally {
					this._isFetchingBill = false;
					this.isFetchingBillUi = false;
				}
			},

			getUmpFinalToken(authToken) { return getUmpFinalToken(authToken); },
			getOfficialRedirectUrl(appCode, preferPc) { return getOfficialRedirectUrl(appCode, preferPc); },

			/** 拿第二课堂数据中台的 JWT（只用一个极小 WebView 抓 ticket，抓到立刻关） */
			async getSecondClassJwtToken() {
				const ticketUrl = await this.getOfficialRedirectUrl('kkDY458');
				return new Promise((resolve, reject) => {
					// #ifndef APP-PLUS
					reject('非APP环境');
					return;
					// #endif
					let wv = null;
					try {
						wv = plus.webview.create('', 'sc-jwt-' + Date.now(), { top: '0px', left: '0px', width: '1px', height: '1px', opacity: 0 });
					} catch (e) {
						reject('创建隐藏窗口失败');
						return;
					}
					let done = false;
					let timer = null;
					let hardTimer = null;
					const finish = (ok, val) => {
						if (done) return;
						done = true;
						if (timer) { clearInterval(timer); timer = null; }
						if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
						try { wv.stop(); } catch (e) {}
						try { wv.close(); } catch (e) {}
						ok ? resolve(val) : reject(val);
					};
					const handleUrl = (u) => {
						if (!u || done) return;
						const m = String(u).match(/ticket=(ST-[^&#]+)/);
						if (!m) return;
						finish(true, m[1]);
					};
					try {
						wv.overrideUrlLoading({ mode: 'reject', match: '.*ticket=ST-.*' }, (e) => handleUrl(e && e.url));
						wv.addEventListener('loading', (e) => handleUrl(e && e.url));
					} catch (e) {}
					timer = setInterval(() => {
						if (done) return;
						try { handleUrl(wv.getURL()); } catch (e) {}
					}, 20);
					try { wv.loadURL(ticketUrl); } catch (e) { finish(false, '加载失败'); return; }
					hardTimer = setTimeout(() => finish(false, 'ticket 超时'), 10000);
				}).then((ticket) => new Promise((resolve, reject) => {
					uni.request({
						url: 'http://appas.sc.cqepc.cn:17456/api/authorize',
						method: 'POST',
						header: { 'Content-Type': 'application/json' },
						data: {
							redirect: '/m/dashboard/app/17',
							authmode: 'cas',
							ticket: ticket,
							backurl: 'http://appas.sc.cqepc.cn:17456/m/oauth/succ?redirect=%2Fm%2Fdashboard%2Fapp%2F17&authmode=cas'
						},
						timeout: 12000,
						success: (res) => {
							let b = res.data || (res[1] && res[1].data);
							if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) {} }
							if (b && Number(b.code) === 200 && b.data && b.data.token) {
								uni.setStorageSync('secondClassToken', b.data.token);
								resolve(b.data.token);
							} else {
								reject('授权失败');
							}
						},
						fail: () => reject('网络异常')
					});
				}));
			},

			/** ES 聚合直查：单次请求毫秒级拿到总学分/总学时 */
			async fetchSecondClassByEs() {
				// 整体 7 秒硬超时：任意一步卡住快速回退，不让 UI 久等
				return Promise.race([
					this._fetchSecondClassByEsInner(),
					new Promise((resolve) => setTimeout(() => resolve(null), 7000))
				]);
			},

			async _fetchSecondClassByEsInner() {
				let token = '';
				try { token = String(uni.getStorageSync('secondClassToken') || ''); } catch (e) { token = ''; }
				if (!token) token = await this.getSecondClassJwtToken();

				const url = 'http://appas.sc.cqepc.cn:17456/api/manager/data/es/07908a937479422d926dac9793c6b2bd/_search?t=' + Date.now() + '&appid=17&formid=116';
				const res = await new Promise((resolve) => {
					uni.request({
						url,
						method: 'POST',
						header: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
						data: {
							size: 0,
							aggs: {
								'y:总学分:sum': { sum: { field: 'format_number_1755135830341' } },
								'y:总学时:sum': { sum: { field: 'format_number_1755135831086' } }
							},
							query: { bool: { must: [] } }
						},
						timeout: 6000,
						success: (r) => resolve(r),
						fail: () => resolve(null)
					});
				});
				const pick = (r, label) => {
					if (!r) return null;
					try {
						let b = r.data || (r[1] && r[1].data);
						if (typeof b === 'string') b = JSON.parse(b);
						if (b && b.aggregations && b.aggregations['y:' + label + ':sum']) {
							const v = b.aggregations['y:' + label + ':sum'].value;
							return (v === null || v === undefined || isNaN(v)) ? null : Number(v);
						}
					} catch (e) {}
					return null;
				};

				const score = pick(res, '总学分');
				const hours = pick(res, '总学时');
				if (score === null && hours === null) {
					// token 可能过期，清掉让下次重取
					try { uni.removeStorageSync('secondClassToken'); } catch (e) {}
					return null;
				}
				return { score, hours };
			},

			/** 查成绩应用的 appCode（办事大厅 searchApp） */
			async findGradeAppCode() {
				// 已确认：办事大厅里成绩查询的 applicationCode（从官方 App 的 getApplicationUrl 请求抓到）
				return 'uBya367';
			},

			async findGradeAppCodeBySearch() {
				let umpToken = '';
				try { umpToken = String(uni.getStorageSync('umpToken') || ''); } catch (e) { umpToken = ''; }
				if (!umpToken) {
					const authToken = String(uni.getStorageSync('authToken') || '');
					if (!authToken) return '';
					try { umpToken = await this.getUmpFinalToken(authToken); } catch (e) { umpToken = ''; }
				}
				if (!umpToken) return '';
				const keywords = ['成绩', '学生成绩', '成绩查询', '我的成绩'];
				for (let ki = 0; ki < keywords.length; ki += 1) {
					try {
						const res = await uni.request({
							url: 'http://sc.cqepc.cn:10001/ump/serveCenter/searchApp',
							method: 'GET',
							header: { token: umpToken, micToken: umpToken },
							data: { keyword: keywords[ki], clientCategory: 'PC', appKey: 'pc-officeHall' },
							timeout: 15000
						});
						const body = res.data || (res[1] && res[1].data);
						const content = body && body.content;
						const list = Array.isArray(content) ? content
							: (content && (content.list || content.records || content.rows || content.data)) || [];
						console.log('[成绩] searchApp(' + keywords[ki] + ') code=' + (body && body.code) + ' 条数=' + list.length);
						for (let i = 0; i < list.length; i += 1) {
							const it = list[i] || {};
							const name = String(it.applicationName || it.name || it.appName || '');
							const code = String(it.applicationCode || it.code || it.appCode || '');
							if (code && (/成绩/.test(name) || /成绩/.test(String(it.applicationUrl || '')))) {
								console.log('[成绩] 命中应用:', name, '->', code);
								return code;
							}
						}
					} catch (e) {
						console.warn('[成绩] searchApp 异常:', e);
					}
				}
				return '';
			},

			/**
			 * PC 端换应用跳转地址（clientCategory=PC）。
			 * 关键：PC 与 ANDROID 是不同客户端类型，不共用 CAS 会话，因此不会顶掉官方 App 的登录态。
			 * 实测服务端不校验 sign，可省略。
			 */
			async getOfficialRedirectUrlPc(appCode) {
				const authToken = String(uni.getStorageSync('authToken') || '');
				let umpToken = '';
				try { umpToken = String(uni.getStorageSync('umpToken') || ''); } catch (e) { umpToken = ''; }
				if (!umpToken) {
					if (!authToken) throw new Error('无主系统Token');
					umpToken = await this.getUmpFinalToken(authToken);
				}
				if (!umpToken) throw new Error('大厅令牌缺失');
				const ts = Date.now();
				const nonce = String(Math.floor(Math.random() * 90000000000000) + 10000000000000);
				const url = 'http://sc.cqepc.cn:10001/ump/officeHall/getApplicationUrl'
					+ '?universityId=100259&appKey=pc-officeHall'
					+ '&timestamp=' + ts + '&nonce=' + nonce
					+ '&clientCategory=PC&applicationCode=' + appCode + '&userType=STUDENT';
				const res = await uni.request({
					url: url,
					method: 'GET',
					header: {
						token: umpToken,
						micToken: umpToken,
						Cookie: 'auth_server_token=' + authToken
					},
					timeout: 15000
				});
				const body = pickResData(res);
				const parsed = parseMaybeJson(body) || {};
				if (parsed && parsed.content && parsed.content.redirectUrl) {
					return parsed.content.redirectUrl;
				}
				throw new Error('办事大厅拒签:' + (parsed && parsed.code));
			},

			/** 走 CAS 免密拿成绩系统 Session（先用 appCode 换跳转地址） */
			async grabGradeSessionByCas() {
				let appCode = '';
				try { appCode = String(uni.getStorageSync('gradeAppCode') || ''); } catch (e) { appCode = ''; }
				if (!appCode) {
					appCode = await this.findGradeAppCode();
					if (appCode) { try { uni.setStorageSync('gradeAppCode', appCode); } catch (e) {} }
				}
				if (!appCode) {
					console.warn('[成绩] 未找到成绩应用 appCode');
					return '';
				}
				// 优先 PC 端：与官方 App 的 ANDROID 会话隔离，不会互相顶掉
				try {
					const pcUrl = await this.getOfficialRedirectUrlPc(appCode);
					if (pcUrl) {
						const sidPc = await this.grabSessionFromUrl(pcUrl);
						if (sidPc) return sidPc;
					}
				} catch (e) {
					console.warn('[成绩] PC 端跳转失败，回退移动端:', e);
				}
				// 回退：移动端 CAS（可能会与官方 App 互踢，仅作兜底）
				try {
					const casUrl = await this.getOfficialRedirectUrl(appCode);
					if (!casUrl) return '';
					return await this.grabSessionFromUrl(casUrl);
				} catch (e) {
					console.warn('[成绩] 移动端 CAS 也失败:', e);
					return '';
				}
			},

			/** 用给定 URL 开隐藏 WebView，抓 ASP.NET_SessionId */
			async grabSessionFromUrl(startUrl) {
				return new Promise((resolve) => {
					// #ifndef APP-PLUS
					resolve('');
					return;
					// #endif
					let wv = null;
					let done = false;
					let timer = null;
					let hardTimer = null;
					const readCookie = () => {
						try {
							const ck = plus.navigator.getCookie('http://app.sc.cqepc.cn:11026');
							const m = String(ck || '').match(/ASP\.NET_SessionId=([^;]+)/);
							return m ? m[1] : '';
						} catch (e) { return ''; }
					};
					const finish = (sid) => {
						if (done) return;
						done = true;
						if (timer) { clearInterval(timer); timer = null; }
						if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
						const s = sid || readCookie();
						if (s) uni.setStorageSync('gradeSessionId', s);
						try { wv && wv.close(); } catch (e) {}
						console.log('[成绩] Session:', s ? s.slice(0, 8) + '...' : '(空)');
						resolve(s);
					};
					try {
						wv = plus.webview.create('', 'grade_cas_' + Date.now(), {
							top: '-2000px', left: '-2000px', width: '900px', height: '900px', opacity: 0
						});
					} catch (e) {
						return finish('');
					}
					try {
						wv.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
					} catch (e) {}
					timer = setInterval(() => {
						if (done) return;
						const s = readCookie();
						if (s) return finish(s);
						let cur = '';
						try { cur = wv.getURL() || ''; } catch (e) {}
						// 落到成绩系统任意页面时就认为签权完成
						if (cur.indexOf('app.sc.cqepc.cn') !== -1) {
							const s2 = readCookie();
							if (s2) finish(s2);
						}
					}, 350);
					try { wv.loadURL(startUrl); } catch (e) { return finish(''); }
					hardTimer = setTimeout(() => finish(''), 15000);
				});
			},

			/** 解析 Default.aspx 的 [[{key,value}]] 结构 */
			parseGradePayload(raw) {
				if (!raw) return null;
				let parsed = raw;
				if (typeof raw === 'string') {
					const t = raw.trim();
					if (!t || t.charAt(0) === '<') return null;
					try { parsed = JSON.parse(t); } catch (e) { return null; }
				}
				if (!Array.isArray(parsed)) return null;
				const list = [];
				for (let i = 0; i < parsed.length; i += 1) {
					const arr = parsed[i];
					if (!Array.isArray(arr)) continue;
					const obj = {};
					for (let j = 0; j < arr.length; j += 1) {
						const kv = arr[j];
						if (kv && kv.key) obj[kv.key] = kv.value;
					}
					if (!obj.KCMC) continue;
					list.push({
						year: String(obj.XN || '').trim(),
						term: String(obj.XQMC || '').trim(),
						course: String(obj.KCMC || '').trim(),
						score: String(obj.CJ === undefined || obj.CJ === null ? '' : obj.CJ).trim(),
						stuId: String(obj.XH || '').trim()
					});
				}
				return list.length ? list : null;
			},

			/** 用 WebView 加载 Default.aspx 读 JSON（uni.request 在 App 端不允许自定义 Cookie 头） */

			/** 用 plus.net.XMLHttpRequest 直连 Default.aspx（原生 XHR 支持自定义 Cookie 头） */

			/** 查成绩：uni.request 直连（WebView 已建立 Cookie，底层自动携带） */
			async queryGradeRows(sid) {
				try {
					const res = await uni.request({
					url: 'http://app.sc.cqepc.cn:11026/Default.aspx',
					method: 'GET',
					header: {
						'X-Requested-With': 'XMLHttpRequest',
						'Referer': 'http://app.sc.cqepc.cn:11026/Default.html',
						'Accept': 'application/json, text/javascript, */*; q=0.01'
					},
					timeout: 15000
					});
					const raw = pickResData(res);
					if (typeof raw === 'string' && raw.trim().charAt(0) === '<') {
						try { uni.removeStorageSync('gradeSessionId'); } catch (e) {}
						return null;
					}
					const list = this.parseGradePayload(raw);
					if (list && list.length) return list;
					// 兜底：会话可能没建立，交给下一次 CAS
					try { uni.removeStorageSync('gradeSessionId'); } catch (e) {}
					return null;
				} catch (e) {
					return null;
				}
			},

			gradeRowKey(g) {
				if (!g) return '';
				return `${String(g.year || '').trim()}|${String(g.term || '').trim()}|${String(g.course || '').trim()}`;
			},
			isNewGrade(g) {
				if (!this.newGradeKeys || !this.newGradeKeys.length) return false;
				return this.newGradeKeys.includes(this.gradeRowKey(g));
			},
			/** 把成绩行写进 state + 统计 + 缓存 + 自动识别新出分 */
			applyGradeRows(list, source = '') {
				const PASS_WORDS = ['优秀', '良好', '中等', '及格', '合格', '通过', '达标'];
				const FAIL_WORDS = ['不及格', '不合格', '未通过', '缺考', '作弊', '违纪'];
				let sum = 0;
				let cnt = 0;
				let pass = 0;
				let fail = 0;
				for (let k = 0; k < list.length; k += 1) {
					const rawScore = String(list[k].score || '').trim();
					const num = parseFloat(rawScore);
					if (!isNaN(num) && /^\d+(\.\d+)?$/.test(rawScore)) {
						sum += num;
						cnt += 1;
						if (num >= 60) pass += 1; else fail += 1;
						continue;
					}
					let isFail = false;
					for (let wi = 0; wi < FAIL_WORDS.length; wi += 1) {
						if (rawScore.indexOf(FAIL_WORDS[wi]) !== -1) { isFail = true; break; }
					}
					if (isFail) { fail += 1; continue; }
					let isPass = false;
					for (let wi = 0; wi < PASS_WORDS.length; wi += 1) {
						if (rawScore.indexOf(PASS_WORDS[wi]) !== -1) { isPass = true; break; }
					}
					if (isPass || rawScore) pass += 1;
				}
				// 比对上次本地缓存，标出新出分课程（首次拉取不全部标新）
				try {
					const prev = uni.getStorageSync('hz_grades');
					if (prev && Array.isArray(prev.list) && prev.list.length > 0) {
						const prevMap = {};
						prev.list.forEach((p) => { prevMap[this.gradeRowKey(p)] = String(p.score || '').trim(); });
						const freshKeys = [];
						list.forEach((row) => {
							const rk = this.gradeRowKey(row);
							const sc = String(row.score || '').trim();
							if (rk && (prevMap[rk] === undefined || (sc && prevMap[rk] !== sc))) {
								freshKeys.push(rk);
							}
						});
						if (freshKeys.length) {
							const merged = Array.from(new Set([...(this.newGradeKeys || []), ...freshKeys]));
							this.newGradeKeys = merged;
							uni.setStorageSync('hz_grades_new_keys', merged);
						}
					}
				} catch (e) {}

				this.grades = list;
				if (source) this.gradeSource = source;
				this.gradeStats = {
					total: list.length,
					avg: cnt > 0 ? (sum / cnt).toFixed(1) : '--',
					pass: pass,
					fail: fail
				};
				try {
					uni.setStorageSync('hz_grades', { list: list, stats: this.gradeStats, source: this.gradeSource, ts: Date.now() });
				} catch (e) {}
				console.log('[成绩] 同步成功:', list.length, '门, 均分', this.gradeStats.avg, '来源:', this.gradeSource);
			},
			/** 直连正方教务学生成绩接口（N305005） */
			async queryJwGradesWithCookie(jwCookie) {
				if (!jwCookie) return null;
				const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';
				const stuId = String(uni.getStorageSync('stuId') || '').trim();
				const suPart = stuId ? `&su=${encodeURIComponent(stuId)}` : '';
				const endpoints = [
					`http://jw.cqepc.cn/jwglxt/cjcx/cjcx_cxXsgrcj.html?doType=query&gnmkdm=N305005${suPart}`,
					`http://jw.cqepc.cn/jwglxt/cjcx/cjcx_cxDgXscj.html?doType=query&gnmkdm=N305005${suPart}`
				];
				const body = `xnm=&xqm=&sfzgcj=&_search=false&nd=${Date.now()}&queryModel.showCount=300&queryModel.currentPage=1&queryModel.sortName=&queryModel.sortOrder=asc&time=0`;
				for (const url of endpoints) {
					try {
						const res = await uni.request({
							url,
							method: 'POST',
							header: {
								'Cookie': jwCookie,
								'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
								'X-Requested-With': 'XMLHttpRequest',
								'Referer': `http://jw.cqepc.cn/jwglxt/cjcx/cjcx_cxDgXscj.html?gnmkdm=N305005&layout=default${suPart}`,
								'User-Agent': GLOBAL_UA
							},
							data: body,
							timeout: 12000
						});
						const parsed = parseMaybeJson(pickResData(res));
						if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
							const rows = parsed.items
								.filter((it) => it && (it.kcmc || it.KCMC))
								.map((it) => {
									const rawTerm = String(it.xqmmc || it.XQMMC || it.xqm || '').trim();
									const termNorm = rawTerm === '3' ? '1' : (rawTerm === '12' ? '2' : rawTerm);
									return {
										year: String(it.xnmmc || it.XNMMC || it.xnm || '').trim(),
										term: termNorm,
										course: String(it.kcmc || it.KCMC || '').trim(),
										score: String(it.cj !== undefined && it.cj !== null ? it.cj : (it.bfzcj !== undefined ? it.bfzcj : '')).trim(),
										credit: String(it.xf !== undefined && it.xf !== null ? it.xf : '').trim(),
										gpa: String(it.jd !== undefined && it.jd !== null ? it.jd : '').trim(),
										nature: String(it.kcxzmc || '').trim(),
										examType: String(it.ksxz || '').trim(),
										stuId: String(it.xh || '').trim()
									};
								})
								.sort((a, b) => {
									const ka = `${a.year}-${a.term}`;
									const kb = `${b.year}-${b.term}`;
									return ka < kb ? 1 : (ka > kb ? -1 : 0);
								});
							if (rows.length) return rows;
						}
					} catch (e) {}
				}
				return null;
			},
			async fetchJwGradesDirect() {
				// #ifndef APP-PLUS
				return null;
				// #endif
				const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';
				try {
					let jwCookie = '';
					try { jwCookie = String(uni.getStorageSync('hz_jw_cookie') || '').trim(); } catch (e) {}
					if (jwCookie) {
						const rows = await this.queryJwGradesWithCookie(jwCookie);
						if (rows && rows.length) return rows;
						try { uni.removeStorageSync('hz_jw_cookie'); } catch (e) {}
					}
					const jwUrl = await getOfficialRedirectUrl('K5lL416');
					jwCookie = await grabCookieFromWebview({
						url: jwUrl,
						hosts: ['http://jw.cqepc.cn/jwglxt/', 'http://jw.cqepc.cn'],
						needles: ['JSESSIONID'],
						timeout: 15000,
						poll: 400,
						ua: GLOBAL_UA
					});
					if (!jwCookie) return null;
					try { uni.setStorageSync('hz_jw_cookie', jwCookie); } catch (e) {}
					return await this.queryJwGradesWithCookie(jwCookie);
				} catch (e) {
					return null;
				}
			},
			async openOfficialGradesPage() {
				try {
					uni.showLoading({ title: '正在免密打开教务成绩...', mask: true });
					const ssoUrl = await getOfficialRedirectUrl('K5lL416');
					// 先通过隐藏 WebView 建立教务 Cookie，再直接打开成绩原页（N305005）
					const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';
					const ck = await grabCookieFromWebview({
						url: ssoUrl,
						hosts: ['http://jw.cqepc.cn/jwglxt/', 'http://jw.cqepc.cn'],
						needles: ['JSESSIONID'],
						timeout: 14000,
						poll: 450,
						ua: GLOBAL_UA
					}).catch(() => '');
					if (ck) {
						try { uni.setStorageSync('hz_jw_cookie', ck); } catch (e) {}
						await new Promise((r) => setTimeout(r, 450));
					}
					uni.hideLoading();
					const stuId = String(uni.getStorageSync('stuId') || '').trim();
					const targetUrl = ck
						? `http://jw.cqepc.cn/jwglxt/cjcx/cjcx_cxDgXscj.html?gnmkdm=N305005&layout=default${stuId ? '&su=' + encodeURIComponent(stuId) : ''}`
						: ssoUrl;
					uni.navigateTo({
						url: `/pages/webview/webview?url=${encodeURIComponent(targetUrl)}&title=${encodeURIComponent('正方教务 · 学生成绩查询')}`
					});
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: '打开教务成绩页失败，请重试', icon: 'none' });
				}
			},

			/** 开一个隐藏 WebView 访问成绩系统，抓 ASP.NET_SessionId */
			async grabGradeSession() {
				return new Promise((resolve) => {
					// #ifndef APP-PLUS
					resolve('');
					return;
					// #endif
					let wv = null;
					let done = false;
					let timer = null;
					let hardTimer = null;
					const finish = (val) => {
						if (done) return;
						done = true;
						if (timer) { clearInterval(timer); timer = null; }
						if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
						let sid = val || '';
						if (!sid) {
							try {
								const ck = plus.navigator.getCookie('http://app.sc.cqepc.cn:11026');
								const m = String(ck || '').match(/ASP\.NET_SessionId=([^;]+)/);
								if (m) sid = m[1];
							} catch (e) {}
						}
						if (sid) uni.setStorageSync('gradeSessionId', sid);
						try { wv && wv.close(); } catch (e) {}
						resolve(sid);
					};
					try {
						wv = plus.webview.create('', 'grade_wv_' + Date.now(), {
							top: '-2000px', left: '-2000px', width: '900px', height: '900px', opacity: 0
						});
					} catch (e) {
						return finish('');
					}
					// 桌面 UA：该站按 UA 决定是否跳到 CAS 登录页
					try {
						wv.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
					} catch (e) {}
					timer = setInterval(() => {
						if (done) return;
						let cur = '';
						try { cur = wv.getURL() || ''; } catch (e) {}
						if (cur.indexOf('app.sc.cqepc.cn') === -1) return;
						try {
							const ck = plus.navigator.getCookie('http://app.sc.cqepc.cn:11026');
							const m = String(ck || '').match(/ASP\.NET_SessionId=([^;]+)/);
							if (m) finish(m[1]);
						} catch (e) {}
					}, 300);
					try {
						wv.loadURL('http://app.sc.cqepc.cn:11026/Default.html');
					} catch (e) {
						return finish('');
					}
					hardTimer = setTimeout(() => finish(''), 12000);
				});
			},

			/** 教务/学工成绩查询：直连 Default.aspx（ASP.NET 会话） */
			/** 成绩诊断上报（排障期用，直接进 app_debug 表） */

			/** 成绩 Session 保活：静默续期 ASP.NET 滑动过期，避免频繁 CAS 互踢官方 App */
			keepGradeSessionAlive() {
				let sid = '';
				try { sid = String(uni.getStorageSync('gradeSessionId') || ''); } catch (e) { sid = ''; }
				if (!sid) return;
				// 注意：只续期，失败就静默清掉，绝不在保活里触发 CAS（会踢官方 App）
				this.queryGradeRows(sid).then((list) => {
					if (!list) {
						try { uni.removeStorageSync('gradeSessionId'); } catch (e) {}
					}
				}).catch(() => {});
			},

			/** 展开成绩单 */
			openGrades() {
				this.showGradesModal = true;
				this.fetchGrades(true);
			},
			closeGradesModal() {
				this.showGradesModal = false;
				if (this.newGradeKeys && this.newGradeKeys.length) {
					this.newGradeKeys = [];
					try { uni.removeStorageSync('hz_grades_new_keys'); } catch (e) {}
				}
			},

			/** 判断是否不及格：纯数字 < 60，或文字含「不及格/不合格/未通过/缺考」 */
			isGradeFail(score) {
				const raw = String(score || '').trim();
				if (!raw) return false;
				const num = parseFloat(raw);
				if (!isNaN(num) && /^\d+(\.\d+)?$/.test(raw)) return num < 60;
				const FAIL_WORDS = ['不及格', '不合格', '未通过', '缺考', '作弊', '违纪'];
				for (let i = 0; i < FAIL_WORDS.length; i += 1) {
					if (raw.indexOf(FAIL_WORDS[i]) !== -1) return true;
				}
				return false;
			},

			async fetchGrades(force) {
				if (isDemoAccount()) return;
				if (this.isLoadingGrades) return;
				if (!force && Date.now() - (this.lastGradesFetch || 0) < 1800000 && this.grades.length) return;
				this.lastGradesFetch = Date.now();
				this.isLoadingGrades = true;
				const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 10; Mobile Safari/537.36)';
				try {
					// 1. 优先直连正方教务官方成绩接口（N305005，含真实学分与绩点、出分最快）
					const jwRows = await this.fetchJwGradesDirect();
					if (jwRows && jwRows.length) {
						this.applyGradeRows(jwRows, 'jw');
						return;
					}

					// 2. 教务接口未命中时自动回退到原学工成绩镜面（Default.aspx），确保零降级
					let sid = '';
					try { sid = String(uni.getStorageSync('gradeSessionId') || ''); } catch (e) { sid = ''; }
					if (sid) {
						const cached = await this.queryGradeRows(sid);
						if (cached && cached.length) {
							this.applyGradeRows(cached, 'xg');
							return;
						}
						try { uni.removeStorageSync('gradeSessionId'); } catch (e) {}
						sid = '';
					}

					sid = await this.grabGradeSessionByCas();
					if (!sid) throw new Error('未获取到成绩系统会话');

					const list = await this.queryGradeRows(sid);
					if (!list || !list.length) throw new Error('成绩查询无数据');

					this.applyGradeRows(list, 'xg');
				} catch (e) {
					console.warn('[成绩] 同步失败:', e);
					this.lastGradesFetch = 0;
				} finally {
					this.isLoadingGrades = false;
				}
			},

			async fetchSecondClassFromWebview() {
				const officialCasUrl = await this.getOfficialRedirectUrl('kkDY458');
				return new Promise((resolve, reject) => {
					// #ifdef APP-PLUS
					const wv = plus.webview.create('', 'sc-dash-' + Date.now(), {
						top: '-2000px', left: '-2000px', width: '375px', height: '812px', opacity: 0
					});
					let done = false;
					let timer = null;
					let hardTimer = null;
					const finish = (ok, val) => {
						if (done) return;
						done = true;
						if (timer) { clearInterval(timer); timer = null; }
						if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
						try { wv.stop(); } catch (e) {}
						try { wv.close(); } catch (e) {}
						ok ? resolve(val) : reject(val);
					};

					wv.overrideUrlLoading({ mode: 'reject', match: '.*catchscdata://.*' }, (e) => {
						try {
							const payload = decodeURIComponent((e.url.split('data=')[1] || '').split('&')[0]);
							const obj = JSON.parse(payload);
							if (obj && (obj.score !== null || obj.hours !== null)) {
								return finish(true, obj);
							}
						} catch (err) {}
					});

					timer = setInterval(() => {
						if (done) return;
						const curUrl = wv.getURL() || '';
						if (curUrl.indexOf('appas.sc.cqepc.cn:17456') === -1) return;
						wv.evalJS(`(function(){
							try {
								var txt = (document.body && document.body.innerText) ? document.body.innerText.replace(/\\s+/g, ' ').trim() : '';
								if (!txt || txt.length < 6) return;
								if (!window.__clickedPortrait && txt.indexOf('学生画像') !== -1) {
									var els = document.querySelectorAll('div, span, a, p, li');
									for (var i = els.length - 1; i >= 0; i--) {
										if ((els[i].innerText || '').trim() === '学生画像') {
											window.__clickedPortrait = true;
											els[i].click();
											if (els[i].parentElement) els[i].parentElement.click();
											return;
										}
									}
								}
								var sm = txt.match(/(?:总学分|累计学分|已获学分|已修学分|学分总计)[^0-9]{0,14}(\\d+(?:\\.\\d+)?)/) || txt.match(/(\\d+(?:\\.\\d+)?)\\s*(?:分)?\\s*(?:总学分|累计学分|已获学分|已修学分)/);
								var hm = txt.match(/(?:总学时|累计学时|已获学时|已修学时|学时总计|学时)[^0-9]{0,14}(\\d+(?:\\.\\d+)?)/) || txt.match(/(\\d+(?:\\.\\d+)?)\\s*(?:小时|时)?\\s*(?:总学时|累计学时|已获学时|已修学时)/);
								if (sm || hm) {
									var res = { score: sm ? Number(sm[1]) : null, hours: hm ? Number(hm[1]) : null };
									window.location.href = 'catchscdata://?data=' + encodeURIComponent(JSON.stringify(res));
								}
							} catch(e) {}
						})();`);
					}, 250);

					wv.loadURL(officialCasUrl);
					hardTimer = setTimeout(() => { finish(false, '超时'); }, 13000);
					// #endif
					// #ifndef APP-PLUS
					reject('非APP环境');
					// #endif
				});
			},

			async fetchSecondClassData(force) {
				if (isDemoAccount()) {
					if (force) uni.showToast({ title: '演示数据已刷新', icon: 'none' });
					return;
				}
				// 并发互斥锁：避免短时间重复触发多个隐藏 WebView
				if (this.isLoadingSecondClass) return;
				// 有缓存数据时 30 分钟内不自动重复拉取（手动点刷新不受限）
				if (!force && Date.now() - (this.lastSecondClassFetch || 0) < 1800000 && this.secondClassData.score !== '--') return;
				this.lastSecondClassFetch = Date.now();

				if (!uni.getStorageSync('authToken')) {
					this.secondClassData.score = '--';
					this.secondClassData.hours = '--';
					return;
				}
				this.isLoadingSecondClass = true;

				const applyResult = (s, h) => {
					const scoreStr = s !== null && !isNaN(s) ? Number(s).toFixed(2) : this.secondClassData.score;
					const hoursNum = h !== null && !isNaN(h) ? Number(h) : null;
					const hoursStr = hoursNum !== null ? (Number.isInteger(hoursNum) ? String(hoursNum) : hoursNum.toFixed(2)) : this.secondClassData.hours;
					this.secondClassData.score = scoreStr;
					this.secondClassData.hours = hoursStr;
					this.animatedScore = null;
					this.animatedHours = null;
					uni.setStorageSync('secondClassCache', { score: scoreStr, hours: hoursStr });
					if (scoreStr !== '--') this.animateNumber(scoreStr, 1, v => { this.animatedScore = v; });
					if (hoursStr !== '--') this.animateNumber(hoursStr, Number.isInteger(Number(hoursStr)) ? 0 : 1, v => { this.animatedHours = v; });
				};

				try {
					// 快路径：ES 聚合直查（毫秒级，只用一个极小的 WebView 换 ticket）
					let esRes = null;
					try {
						esRes = await this.fetchSecondClassByEs();
					} catch (e) {
						console.warn('[第二课堂] ES 直查失败，回退页面解析:', e);
						esRes = null;
					}
					if (esRes && (esRes.score !== null || esRes.hours !== null)) {
						applyResult(esRes.score, esRes.hours);
						console.log('[第二课堂] ES 直查成功:', esRes.score, '分 /', esRes.hours, '小时');
					} else {
						// 慢路径回退：整页 WebView 抓文本（兼容数据中台结构变更）
						const dashRes = await this.fetchSecondClassFromWebview();
						if (dashRes && (dashRes.score !== null || dashRes.hours !== null)) {
							applyResult(dashRes.score, dashRes.hours);
							console.log('[第二课堂] 页面解析成功:', dashRes.score, '分 /', dashRes.hours, '小时');
						} else {
							this.lastSecondClassFetch = 0;
						}
					}
				} catch (e) {
					console.warn('[第二课堂] 获取失败:', e);
					this.lastSecondClassFetch = 0;
				} finally {
					this.isLoadingSecondClass = false;
				}
			},

			openJudgeModal() {
				this.showJudgeModal = true;
				if (this.xgJudgeList.length === 0 && !this.isLoadingXgJudge) {
					this.fetchXgJudgeData(true);
				}
			},

			/** 综合测评纯 HTTP 快路径：复用 xg.cqepc.cn Cookie 与缓存页面地址，零 WebView ~200ms 秒出 */
			async fetchXgJudgeByHttpFast() {
				// #ifdef APP-PLUS
				try {
					const pageUrl = String(uni.getStorageSync('xgJudgePageUrl') || '').trim();
					const cookie = plus.navigator.getCookie('http://xg.cqepc.cn') || '';
					if (!pageUrl || !cookie || pageUrl.indexOf('StuJudgeScore.aspx') === -1) return null;
					const res = await new Promise((resolve) => {
						uni.request({
							url: pageUrl,
							method: 'GET',
							timeout: 5000,
							header: {
								'Cookie': cookie,
								'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
							},
							success: (r) => resolve(r),
							fail: () => resolve(null)
						});
					});
					const html = res && typeof res.data === 'string' ? res.data : '';
					if (!html || html.indexOf('GridView1') === -1) return null;
					const tableMatch = html.match(/<table[^>]*id=["']GridView1["'][^>]*>([\s\S]*?)<\/table>/i);
					if (!tableMatch) return null;
					const trMatches = tableMatch[1].match(/<tr[\s\S]*?<\/tr>/gi) || [];
					if (trMatches.length < 2) return null;
					const cleanCell = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').trim();
					const rows = [];
					for (let r = 1; r < trMatches.length; r++) {
						const tdMatches = trMatches[r].match(/<td[\s\S]*?<\/td>/gi) || [];
						if (tdMatches.length >= 10) {
							rows.push({
								stuId: cleanCell(tdMatches[0]),
								name: cleanCell(tdMatches[1]),
								className: cleanCell(tdMatches[2]),
								major: cleanCell(tdMatches[3]),
								score: cleanCell(tdMatches[5]),
								classRank: cleanCell(tdMatches[6]),
								majorRank: cleanCell(tdMatches[7]),
								schoolRank: cleanCell(tdMatches[8]),
								year: cleanCell(tdMatches[9])
							});
						}
					}
					return rows.length > 0 ? rows : null;
				} catch (e) {
					return null;
				}
				// #endif
				return null;
			},

			async fetchXgJudgeFromWebview() {
				const oneLoginUrl = await this.getOfficialRedirectUrl('FTjv24', true);
				return await new Promise((resolve, reject) => {
					// #ifdef APP-PLUS
					let wv = null;
					let done = false;
					let timer = null;
					let hardTimer = null;
					const finish = (ok, val) => {
						if (done) return;
						done = true;
						if (timer) clearInterval(timer);
						if (hardTimer) clearTimeout(hardTimer);
						try { wv && wv.close(); } catch (e) {}
						ok ? resolve(val) : reject(val);
					};

					try {
						wv = plus.webview.create('', 'xg_judge_wv_' + Date.now(), {
							top: '-2000px', left: '-2000px', width: '900px', height: '900px', opacity: 0
						});
					} catch (e) {
						return finish(false, '创建隐藏窗口失败');
					}

					wv.overrideUrlLoading({ mode: 'reject', match: '.*catchxgjudge://.*' }, (e) => {
						try {
							const payload = decodeURIComponent((e.url.split('data=')[1] || '').split('&')[0]);
							const parsed = JSON.parse(payload);
							if (Array.isArray(parsed)) {
								return finish(true, parsed);
							}
							if (parsed && Array.isArray(parsed.rows)) {
								if (parsed.url && String(parsed.url).indexOf('StuJudgeScore.aspx') !== -1) {
									try { uni.setStorageSync('xgJudgePageUrl', String(parsed.url)); } catch (se) {}
								}
								return finish(true, parsed.rows);
							}
						} catch (err) {}
					});

					timer = setInterval(() => {
						if (done) return;
						const curUrl = wv.getURL() || '';
						if (curUrl.indexOf('xg.cqepc.cn') === -1) return;
						wv.evalJS(`(function(){
							try {
								// 1) 在 SSO 中转页通过点击 .xsjy 触发子系统签权后再跳入 main.htm
								if (location.href.indexOf('SSO/Account/Login') !== -1) {
									if (!window.__xgJump1) {
										window.__xgJump1 = true;
										window.open = function(u){ if (u) location.href = u; };
										var a = document.querySelector('.xsjy a');
										if (!a) {
											var ls = document.querySelectorAll('a');
											for (var k = 0; k < ls.length; k++) {
												if ((ls[k].innerText || '').indexOf('学工管理') !== -1) { a = ls[k]; break; }
											}
										}
										if (a) {
											a.removeAttribute('target');
											a.click();
											if (a.parentElement) a.parentElement.click();
										}
									}
									return;
								}
								// 2) 递归扫描所有 frame：找到 #GridView1 就解析并回报；否则直取 StuJudgeScore.aspx 链接或点击菜单
								function scan(win) {
									var doc = win.document;
									if (!doc) return false;
									var table = doc.getElementById('GridView1');
									if (table) {
										var trs = table.querySelectorAll('tr');
										if (trs.length >= 2) {
											var rows = [];
											for (var r = 1; r < trs.length; r++) {
												var tds = trs[r].querySelectorAll('td');
												if (tds.length >= 10) {
													rows.push({
														stuId: (tds[0].innerText || '').trim(),
														name: (tds[1].innerText || '').trim(),
														className: (tds[2].innerText || '').trim(),
														major: (tds[3].innerText || '').trim(),
														score: (tds[5].innerText || '').trim(),
														classRank: (tds[6].innerText || '').trim(),
														majorRank: (tds[7].innerText || '').trim(),
														schoolRank: (tds[8].innerText || '').trim(),
														year: (tds[9].innerText || '').trim()
													});
												}
											}
											window.top.location.href = 'catchxgjudge://?data=' + encodeURIComponent(JSON.stringify({ url: win.location.href, rows: rows }));
											return true;
										}
									}
									// 优先直接从 DOM 源码/属性里抠出 StuJudgeScore.aspx 地址直接跳转（免点菜单，最快最稳）
									if (!window.top.__jumpedJudgeUrl) {
										var allA = doc.querySelectorAll('a');
										for (var k = 0; k < allA.length; k++) {
											var href = allA[k].getAttribute('href') || '';
											var oc = allA[k].getAttribute('onclick') || '';
											var txt = (allA[k].innerText || '').replace(/\\s+/g, '');
											if (href.indexOf('StuJudgeScore.aspx') !== -1) {
												window.top.__jumpedJudgeUrl = true;
												window.top.location.href = allA[k].href;
												return true;
											}
											var m = oc.match(/['"]([^'"]*StuJudgeScore\\.aspx[^'"]*)['"]/i);
											if (m && m[1]) {
												window.top.__jumpedJudgeUrl = true;
												var u = m[1];
												if (u.indexOf('http') !== 0) {
													u = u.indexOf('/') === 0 ? ('http://xg.cqepc.cn' + u) : ('http://xg.cqepc.cn/sys/SystemForm/' + u.replace(/^\\.\\.?\\//, ''));
												}
												window.top.location.href = u;
												return true;
											}
											if (txt === '我的综合测评成绩') {
												window.top.__jumpedJudgeUrl = true;
												allA[k].click();
												return true;
											}
										}
										var html = (doc.documentElement && doc.documentElement.innerHTML) || '';
										var hm = html.match(/['"]([^'"]*StuJudgeScore\\.aspx[^'"]*)['"]/i);
										if (hm && hm[1]) {
											window.top.__jumpedJudgeUrl = true;
											var hu = hm[1];
											if (hu.indexOf('http') !== 0) {
												hu = hu.indexOf('/') === 0 ? ('http://xg.cqepc.cn' + hu) : ('http://xg.cqepc.cn/sys/SystemForm/' + hu.replace(/^\\.\\.?\\//, ''));
											}
											window.top.location.href = hu;
											return true;
										}
									}
									if (!window.top.__clickedJudgeMenu) {
										var menus = doc.querySelectorAll('a, span, li');
										for (var j = menus.length - 1; j >= 0; j--) {
											var mt = (menus[j].innerText || '').replace(/\\s+/g, '');
											if (mt === '综合测评管理') {
												window.top.__clickedJudgeMenu = true;
												menus[j].click();
												if (menus[j].parentElement) menus[j].parentElement.click();
												return true;
											}
										}
									}
									for (var f = 0; f < win.frames.length; f++) {
										try { if (scan(win.frames[f])) return true; } catch(e) {}
									}
									return false;
								}
								scan(window);
							} catch(e) {}
						})();`);
					}, 180);

					wv.loadURL(oneLoginUrl);
					hardTimer = setTimeout(() => finish(false, '超时'), 18000);
					// #endif
					// #ifndef APP-PLUS
					reject('非APP环境');
					// #endif
				});
			},

			async fetchXgJudgeData(force) {
				if (isDemoAccount()) {
					if (force) uni.showToast({ title: '演示数据已刷新', icon: 'none' });
					return;
				}
				if (this.isLoadingXgJudge) return;
				if (!force && Date.now() - (this.lastXgJudgeFetch || 0) < 1800000 && this.xgJudgeList.length > 0) return;
				if (!uni.getStorageSync('authToken')) return;

				this.lastXgJudgeFetch = Date.now();
				this.isLoadingXgJudge = true;
				try {
					let list = await this.fetchXgJudgeByHttpFast();
					if (!list || !list.length) {
						list = await this.fetchXgJudgeFromWebview();
					}
					if (Array.isArray(list) && list.length > 0) {
						this.xgJudgeList = list;
						uni.setStorageSync('xgJudgeCache', list);
						console.log('[综合测评] 实时同步成功:', list.length, '条', list[0].year, list[0].score);
					} else {
						this.lastXgJudgeFetch = 0;
					}
				} catch (e) {
					console.warn('[综合测评] 同步失败:', e);
					this.lastXgJudgeFetch = 0;
				} finally {
					this.isLoadingXgJudge = false;
				}
			},

			async navTo(targetName) {
				if (targetName === '校园地图') {
					uni.navigateTo({
						url: '/pages/campus-map/campus-map',
						fail: () => uni.showToast({ title: '校园地图打开失败，请重试', icon: 'none' })
					});
					return;
				}
				if (targetName === '空教室') {
					uni.navigateTo({ url: '/pages/empty-room/empty-room' });
					return;
				}
				if (targetName === '校历作息') {
					uni.navigateTo({ url: '/pages/calendar/calendar' });
					return;
				}
				if (targetName === '日常请假') {
					uni.navigateTo({ url: '/pages/xg-leave/xg-leave?tab=leave' });
					return;
				}
				if (targetName === '节假日去向') {
					uni.navigateTo({ url: '/pages/xg-leave/xg-leave?tab=holiday' });
					return;
				}
				if (targetName === '学工系统') {
					uni.showLoading({ title: '正在进入学工系统...', mask: true });
					try {
						const url = await this.getOfficialRedirectUrl('FTjv24', true);
						uni.hideLoading();
						uni.navigateTo({ url: `/pages/webview/webview?url=${encodeURIComponent(url)}&autoEnterXg=1` });
					} catch (e) {
						uni.hideLoading();
						uni.navigateTo({ url: `/pages/webview/webview?url=${encodeURIComponent('http://xg.cqepc.cn/Sys/UserLogin.aspx')}` });
					}
				} else if (targetName === '第二课堂') {
					uni.showLoading({ title: '正在进入...', mask: true });
					try {
						const officialCasUrl = await this.getOfficialRedirectUrl('kkDY458');
						uni.hideLoading();
						uni.navigateTo({ url: `/pages/webview/webview?url=${encodeURIComponent(officialCasUrl)}` });
					} catch (e) {
						uni.hideLoading();
						uni.showToast({ title: '进入失败，请重试', icon: 'none' });
					}
				} else if (targetName === '教务系统') {
					uni.showLoading({ title: '正在进入...', mask: true });
					try {
						const url = await this.getOfficialRedirectUrl('K5lL416');
						uni.hideLoading();
						setTimeout(() => {
							uni.navigateTo({ url: `/pages/webview/webview?url=${encodeURIComponent(url)}` });
						}, 200);
					} catch (err) {
						uni.hideLoading();
						uni.showToast({ title: '登录态失效，请重试', icon: 'none' });
					}
				}
			},

			isGradeExcellent(score) {
				const raw = String(score || '').trim();
				if (raw.includes('优')) return true;
				const num = parseFloat(raw);
				return !isNaN(num) && /^\d+(\.\d+)?$/.test(raw) && num >= 90;
			},

			loadUpcomingExams() {
				try {
					const cache = uni.getStorageSync('examScheduleCache');
					const items = cache && Array.isArray(cache.items) ? cache.items : [];
					if (!items.length) {
						this.upcomingExams = [];
						return;
					}
					const today = new Date();
					today.setHours(0, 0, 0, 0);
					const t0 = today.getTime();
					const list = [];
					items.forEach((ex) => {
						const m = String(ex.kssj || '').match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
						if (!m) return;
						const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
						const daysLeft = Math.round((d.getTime() - t0) / 86400000);
						if (daysLeft >= 0 && daysLeft <= 14) {
							list.push({
								kcmc: ex.kcmc || '期末考试',
								kssj: ex.kssj || '',
								cdmc: ex.cdmc || '',
								zwh: ex.zwh || '',
								daysLeft
							});
						}
					});
					list.sort((a, b) => a.daysLeft - b.daysLeft);
					this.upcomingExams = list;
				} catch (e) {
					this.upcomingExams = [];
				}
			},

			goToExamPage() {
				uni.navigateTo({ url: '/pages/calendar/calendar?tab=exam' });
			},

			calculateNextCourse() {
				const courses = uni.getStorageSync('myCourses');
				const settings = uni.getStorageSync('scheduleSettings') || {};
				this.isInClass = false;
				this.classProgressPct = 0;
				this.classRemainMins = 0;
				this.todayCoursesList = [];
				this.nextLocation = '';
				this.syncedCourseCount = Array.isArray(courses) ? courses.length : 0;

				const now = new Date();
				const start = new Date((settings.semesterStartDate || '2026/03/09').replace(/-/g, '/'));
				start.setHours(0, 0, 0, 0);
				this.totalWeeksNum = Number(settings.totalWeeks) || 20;
				const diffDays = Math.floor((now.getTime() - start.getTime()) / 86400000);
				this.currentWeekNum = Math.max(1, Math.min(Math.floor(diffDays / 7) + 1, this.totalWeeksNum));

				if (!courses || !courses.length) {
					this.nextMainText = '暂无';
					this.nextUnitText = '';
					this.nextTitle = '未同步课表';
					return;
				}

				const timeMap = getActiveTimeMap(settings);
				const curMinsNow = now.getHours() * 60 + now.getMinutes();
				const resolveCourseSpan = (c) => {
					const sSec = c.startSection || parseInt((c.jcs || '1').split('-')[0]) || 1;
					const jcsParts = String(c.jcs || '').split('-');
					const eSec = c.endSection || (jcsParts.length > 1 ? parseInt(jcsParts[1]) : (c.span ? sSec + c.span - 1 : sSec));
					const sStr = timeMap[sSec]?.start || '';
					const eStr = timeMap[eSec]?.end || timeMap[sSec]?.end || '';
					let sMins = -1;
					let eMins = -1;
					if (sStr) {
						const [sh, sm] = sStr.split(':').map(Number);
						sMins = sh * 60 + sm;
					}
					if (eStr) {
						const [eh, em] = eStr.split(':').map(Number);
						eMins = eh * 60 + em;
					}
					return { sSec, eSec, sStr, eStr, sMins, eMins };
				};

				for (let offset = 0; offset < 7; offset++) {
					const tDate = new Date(now.getTime() + offset * 86400000);
					const tWeek = Math.floor((tDate.getTime() - start.getTime()) / 86400000 / 7) + 1;
					if (tWeek < 1 || tWeek > this.totalWeeksNum) continue;

					const ov = resolveDayForDate(tDate);
					if (ov.isOff) continue;
					const tDay = ov.effectiveDayIndex;
					let dayC = courses.filter(c => {
						if (c.dayIndex !== tDay) return false;
						if (!c.zcd) return true;
						return c.zcd.replace(/周/g, '').split(',').some(p => {
							const range = p.replace(/[单双]/g, '').split('-');
							const s = parseInt(range[0]);
							const e = range.length > 1 ? parseInt(range[1]) : s;
							return tWeek >= s && tWeek <= e && (!p.includes('单') || tWeek % 2 !== 0) && (!p.includes('双') || tWeek % 2 === 0);
						});
					}).map(c => {
						c.startSection = c.startSection || parseInt((c.jcs || '1').split('-')[0]);
						return c;
					}).sort((a, b) => a.startSection - b.startSection);

					if (offset === 0) {
						this.todayCoursesList = dayC.map((c) => {
							const span = resolveCourseSpan(c);
							let status = 'upcoming';
							if (span.sMins >= 0 && span.eMins >= 0) {
								if (curMinsNow >= span.sMins && curMinsNow <= span.eMins) status = 'now';
								else if (curMinsNow > span.eMins) status = 'done';
							}
							return {
								name: c.kcmc || '课程',
								room: c.cdmc || c.xm || '',
								startSection: span.sSec,
								start: span.sStr,
								end: span.eStr,
								status
							};
						});
						dayC = dayC.filter(c => {
							const span = resolveCourseSpan(c);
							if (span.eMins < 0) return true;
							return span.eMins > curMinsNow;
						});
					}

					if (dayC.length > 0) {
						const nC = dayC[0];
						const span = resolveCourseSpan(nC);
						const sStr = span.sStr;
						let isNow = false;
						if (offset === 0 && span.sMins >= 0 && span.eMins >= 0) {
							isNow = curMinsNow >= span.sMins && curMinsNow <= span.eMins;
							if (isNow) {
								const totalDur = Math.max(1, span.eMins - span.sMins);
								this.classProgressPct = Math.max(2, Math.min(99, Math.round(((curMinsNow - span.sMins) / totalDur) * 100)));
								this.classRemainMins = Math.max(1, span.eMins - curMinsNow);
							}
						}

						this.isInClass = isNow;
						if (span.sMins >= 0) {
							this.minsUntilClass = isNow ? 0 : Math.max(1, offset * 1440 + span.sMins - curMinsNow);
						} else {
							this.minsUntilClass = 999;
						}
						this.nextMainText = sStr || '即将';
						this.nextUnitText = offset === 0 ? (isNow ? '进行中' : (this.minsUntilClass <= 120 ? `${this.minsUntilClass}分后` : '今天')) : offset === 1 ? '明天' : '周' + ['日', '一', '二', '三', '四', '五', '六'][tDate.getDay()];
						this.nextTitle = nC.kcmc;
						this.nextLocation = nC.cdmc || nC.xm || '';
						return;
					}
				}

				this.nextMainText = '休息';
				this.nextUnitText = '';
				this.nextTitle = '近七天暂无排课';
			}
		}
	};
</script>

<style scoped>
	.page {
		min-height: 100vh;
		background-color: #FFFFFF;
		padding-bottom: 112px;
		box-sizing: border-box;
	}

	/* 日出下拉刷新 */
	.sunrise-stage {
		position: relative;
		width: 100%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		padding-bottom: 10px;
		box-sizing: border-box;
	}

	.sunrise-stage.is-springing {
		transition: height 0.36s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease;
	}

	.sunrise-sky {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, #FFFBF2 0%, #FFF3DB 100%);
		pointer-events: none;
	}

	.sun-wrapper {
		position: relative;
		width: 30px;
		height: 30px;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 4px;
	}

	.sun-halo {
		position: absolute;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(245, 158, 11, 0.28) 0%, rgba(245, 158, 11, 0) 72%);
	}

	.sun-halo.sun-pulse {
		animation: sunPulse 1.2s ease-in-out infinite;
	}

	@keyframes sunPulse {
		0%, 100% { transform: scale(1); opacity: 0.9; }
		50% { transform: scale(1.32); opacity: 0.45; }
	}

	.sun-disc {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: linear-gradient(180deg, #FCD34D 0%, #F59E0B 100%);
	}

	.horizon-line {
		position: relative;
		z-index: 2;
		width: 80px;
		height: 1px;
		background-color: #E2C89D;
		margin-bottom: 5px;
	}

	.sunrise-hint {
		position: relative;
		z-index: 2;
		font-size: 11px;
		color: #9A7B4F;
		font-weight: 500;
	}

	.status-bar {
		height: var(--status-bar-height, 28px);
	}

	/* 顶部栏 */
	.top-nav {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 12px 18px 10px;
	}

	.nav-left {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.mini-avatar {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		background-color: #FFFFFF;
		border: 1px solid #EAEAEA;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
	}

	.avatar-img {
		width: 100%;
		height: 100%;
	}

	.avatar-initial {
		font-size: 13px;
		font-weight: 700;
		color: #222222;
	}

	.brand-col {
		display: flex;
		flex-direction: column;
	}

	.brand-name {
		font-size: 17px;
		font-weight: 700;
		color: #1A1A1A;
		line-height: 1.2;
	}

	.brand-sub {
		font-size: 12px;
		color: #525B68;
		margin-top: 2px;
	}

	.nav-right-group {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}

	.ny-festive-pill {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 28px;
		padding: 0 10px;
		border-radius: 999px;
		background: linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%);
		border: 1px solid rgba(217, 119, 6, 0.24);
		box-shadow: 0 2px 8px rgba(217, 119, 6, 0.12);
	}

	.ny-festive-pill:active {
		transform: scale(0.95);
		opacity: 0.85;
	}

	.ny-pill-star {
		font-size: 11px;
		color: #D97706;
		line-height: 1;
	}

	.ny-pill-txt {
		font-size: 11.5px;
		font-weight: 700;
		color: #92400E;
		letter-spacing: 0.2px;
		white-space: nowrap;
	}

	.nav-right-btn {
		padding: 6px 10px;
		border-radius: 8px;
		background-color: transparent;
	}

	.nav-right-btn:active {
		opacity: 0.6;
	}

	.nav-right-text {
		font-size: 13px;
		font-weight: 600;
		color: #1F2937;
	}

	/* 吸顶可按住滑动的极简底线指示标签栏（非黑白胶囊，更透气） */
	.sticky-cats {
		position: sticky;
		top: 0;
		z-index: 40;
		background-color: #FFFFFF;
		padding: 4px 20px 0;
		border-bottom: 1px solid #EFEFEF;
		transition: padding-top 0.2s ease;
	}

	.sticky-cats.is-stuck {
		padding-top: calc(var(--status-bar-height, 28px) + 4px);
	}

	.cat-track {
		position: relative;
		height: 40px;
		background-color: transparent;
		display: flex;
		align-items: center;
	}

	.cat-slider-pill {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 25%;
		height: 3px;
		z-index: 1;
		display: flex;
		justify-content: center;
		transition: transform 0.3s cubic-bezier(0.28, 1.42, 0.56, 1);
	}

	.cat-slider-pill::after {
		content: '';
		display: block;
		width: 26px;
		height: 3px;
		border-radius: 999px;
		background-color: #1A1A1A;
	}

	.cat-slider-pill.is-dragging {
		transition: none;
	}

	.cat-item {
		position: relative;
		z-index: 2;
		flex: 1;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.cat-text {
		font-size: 14px;
		font-weight: 500;
		color: #64748B;
		transition: color 0.2s ease, font-weight 0.2s ease;
	}

	.cat-text-active {
		color: #111827;
		font-weight: 700;
	}

	/* 丝滑方向性切换动画 */
	.slide-in-right {
		animation: slideRight 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	.slide-in-left {
		animation: slideLeft 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes slideRight {
		0% { opacity: 0; transform: translateX(18px); }
		100% { opacity: 1; transform: translateX(0); }
	}

	@keyframes slideLeft {
		0% { opacity: 0; transform: translateX(-18px); }
		100% { opacity: 1; transform: translateX(0); }
	}

	/* 开放式无方框内容流 */
	.content-flow {
		padding: 4px 22px 16px;
	}

	.open-hero {
		position: relative;
		padding: 18px 0 24px;
		border-bottom: 1px solid #F0F0F0;
	}

	.open-hero.is-rest-hero {
		margin: 10px -14px 0;
		padding: 18px 14px 20px;
		border-radius: 18px;
		border-bottom: none;
		overflow: hidden;
		background-color: #F7FDF9;
	}

	.open-hero:active {
		opacity: 0.72;
	}

	/* 撑满整栏的不规则回荡安全绿柔光场（三层互质周期有机漂移） */
	.rest-glow-stage {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		overflow: hidden;
		border-radius: 18px;
		pointer-events: none;
		z-index: 0;
	}

	.rest-orb {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
		will-change: transform, opacity;
	}

	.rest-orb-1 {
		width: 240px;
		height: 180px;
		top: -55px;
		left: -40px;
		background: radial-gradient(circle, rgba(34, 197, 94, 0.30) 0%, rgba(22, 163, 74, 0.12) 45%, rgba(22, 163, 74, 0) 74%);
		animation: orbDriftA 7.3s ease-in-out infinite;
	}

	.rest-orb-2 {
		width: 260px;
		height: 190px;
		bottom: -70px;
		right: -50px;
		background: radial-gradient(circle, rgba(16, 185, 129, 0.26) 0%, rgba(16, 185, 129, 0.10) 48%, rgba(16, 185, 129, 0) 74%);
		animation: orbDriftB 9.7s ease-in-out infinite;
	}

	.rest-orb-3 {
		width: 210px;
		height: 160px;
		top: -20px;
		left: 30%;
		background: radial-gradient(circle, rgba(74, 222, 128, 0.24) 0%, rgba(52, 211, 153, 0.08) 46%, rgba(52, 211, 153, 0) 72%);
		animation: orbDriftC 11.9s ease-in-out infinite;
	}

	@keyframes orbDriftA {
		0%   { transform: translate3d(0px, 0px, 0) scale(1); opacity: 0.85; }
		28%  { transform: translate3d(115px, 26px, 0) scale(1.16); opacity: 1; }
		62%  { transform: translate3d(48px, 44px, 0) scale(0.92); opacity: 0.72; }
		84%  { transform: translate3d(140px, -10px, 0) scale(1.08); opacity: 0.94; }
		100% { transform: translate3d(0px, 0px, 0) scale(1); opacity: 0.85; }
	}

	@keyframes orbDriftB {
		0%   { transform: translate3d(0px, 0px, 0) scale(1.04); opacity: 0.8; }
		33%  { transform: translate3d(-125px, -28px, 0) scale(0.9); opacity: 0.96; }
		67%  { transform: translate3d(-52px, -48px, 0) scale(1.18); opacity: 0.74; }
		100% { transform: translate3d(0px, 0px, 0) scale(1.04); opacity: 0.8; }
	}

	@keyframes orbDriftC {
		0%   { transform: translate3d(0px, 0px, 0) scale(0.95); opacity: 0.7; }
		25%  { transform: translate3d(-80px, 32px, 0) scale(1.15); opacity: 0.95; }
		55%  { transform: translate3d(88px, 18px, 0) scale(0.88); opacity: 0.78; }
		80%  { transform: translate3d(-24px, -22px, 0) scale(1.1); opacity: 0.9; }
		100% { transform: translate3d(0px, 0px, 0) scale(0.95); opacity: 0.7; }
	}

	.hero-kicker-row {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 10px;
	}

	.hero-kicker {
		font-size: 12px;
		color: #525B68;
		font-weight: 600;
	}

	.hero-link {
		font-size: 13px;
		color: #1F2937;
		font-weight: 600;
	}

	.hero-val-row {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin-bottom: 8px;
	}

	.hero-val-row.is-rest-row {
		align-items: center;
	}

	.hero-big {
		position: relative;
		z-index: 2;
		font-size: 34px;
		font-weight: 800;
		color: #111111;
		letter-spacing: -0.8px;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}

	.hero-big-rest {
		color: #15803D;
		text-shadow: 0 0 18px rgba(22, 163, 74, 0.30);
	}

	.hero-big-amber {
		color: #D97706;
		text-shadow: 0 0 14px rgba(245, 158, 11, 0.28);
	}

	.hero-big-red {
		color: #DC2626;
		text-shadow: 0 0 14px rgba(220, 38, 38, 0.24);
	}

	.kicker-amber {
		color: #B45309;
	}

	.kicker-red {
		color: #B91C1C;
	}

	.unit-amber {
		color: #D97706;
	}

	.unit-red {
		color: #DC2626;
	}

	/* 未到上课（黄）/ 正在上课（红）的不规则光效粒子（不撑满背景，轻盈漂浮） */
	.class-particles {
		position: absolute;
		top: 6px;
		left: 0;
		right: 0;
		bottom: 6px;
		overflow: hidden;
		pointer-events: none;
		z-index: 1;
	}

	.spark-dot {
		position: absolute;
		border-radius: 50%;
		will-change: transform, opacity;
	}

	.spark-amber {
		background: radial-gradient(circle, rgba(245, 158, 11, 0.95) 0%, rgba(217, 119, 6, 0.45) 55%, rgba(217, 119, 6, 0) 100%);
		box-shadow: 0 0 10px rgba(245, 158, 11, 0.58);
	}

	.spark-red {
		background: radial-gradient(circle, rgba(239, 68, 68, 0.92) 0%, rgba(220, 38, 38, 0.45) 55%, rgba(220, 38, 38, 0) 100%);
		box-shadow: 0 0 10px rgba(239, 68, 68, 0.55);
	}

	.spark-1 {
		width: 7px;
		height: 7px;
		top: 26%;
		left: 32%;
		animation: sparkFloatA 5.1s ease-in-out infinite;
	}

	.spark-2 {
		width: 5px;
		height: 5px;
		top: 62%;
		left: 44%;
		animation: sparkFloatB 6.7s ease-in-out infinite;
	}

	.spark-3 {
		width: 9px;
		height: 9px;
		top: 40%;
		left: 64%;
		opacity: 0.7;
		animation: sparkFloatC 7.9s ease-in-out infinite;
	}

	.spark-4 {
		width: 4px;
		height: 4px;
		top: 20%;
		left: 78%;
		animation: sparkFloatD 4.7s ease-in-out infinite;
	}

	.spark-5 {
		width: 6px;
		height: 6px;
		top: 72%;
		left: 72%;
		animation: sparkFloatE 6.1s ease-in-out infinite;
	}

	.spark-6 {
		width: 5px;
		height: 5px;
		top: 48%;
		left: 20%;
		animation: sparkFloatF 8.3s ease-in-out infinite;
	}

	@keyframes sparkFloatA {
		0%   { transform: translate3d(0px, 0px, 0) scale(0.8); opacity: 0.25; }
		30%  { transform: translate3d(26px, -14px, 0) scale(1.2); opacity: 0.9; }
		68%  { transform: translate3d(-10px, -24px, 0) scale(0.9); opacity: 0.5; }
		100% { transform: translate3d(0px, 0px, 0) scale(0.8); opacity: 0.25; }
	}

	@keyframes sparkFloatB {
		0%   { transform: translate3d(0px, 0px, 0) scale(0.9); opacity: 0.3; }
		38%  { transform: translate3d(-22px, -18px, 0) scale(1.3); opacity: 0.85; }
		74%  { transform: translate3d(18px, -8px, 0) scale(0.75); opacity: 0.4; }
		100% { transform: translate3d(0px, 0px, 0) scale(0.9); opacity: 0.3; }
	}

	@keyframes sparkFloatC {
		0%   { transform: translate3d(0px, 0px, 0) scale(0.75); opacity: 0.2; }
		25%  { transform: translate3d(-16px, 14px, 0) scale(1.15); opacity: 0.78; }
		60%  { transform: translate3d(24px, -12px, 0) scale(0.95); opacity: 0.55; }
		100% { transform: translate3d(0px, 0px, 0) scale(0.75); opacity: 0.2; }
	}

	@keyframes sparkFloatD {
		0%   { transform: translate3d(0px, 0px, 0) scale(1); opacity: 0.35; }
		45%  { transform: translate3d(-28px, 16px, 0) scale(1.4); opacity: 0.95; }
		80%  { transform: translate3d(8px, 24px, 0) scale(0.8); opacity: 0.3; }
		100% { transform: translate3d(0px, 0px, 0) scale(1); opacity: 0.35; }
	}

	@keyframes sparkFloatE {
		0%   { transform: translate3d(0px, 0px, 0) scale(0.85); opacity: 0.25; }
		35%  { transform: translate3d(18px, -22px, 0) scale(1.25); opacity: 0.85; }
		70%  { transform: translate3d(-14px, -10px, 0) scale(0.9); opacity: 0.45; }
		100% { transform: translate3d(0px, 0px, 0) scale(0.85); opacity: 0.25; }
	}

	@keyframes sparkFloatF {
		0%   { transform: translate3d(0px, 0px, 0) scale(0.7); opacity: 0.2; }
		40%  { transform: translate3d(30px, 12px, 0) scale(1.2); opacity: 0.8; }
		75%  { transform: translate3d(10px, -16px, 0) scale(0.85); opacity: 0.35; }
		100% { transform: translate3d(0px, 0px, 0) scale(0.7); opacity: 0.2; }
	}

	.amber-beacon,
	.class-beacon {
		position: relative;
		z-index: 2;
		width: 16px;
		height: 16px;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-left: 2px;
	}

	.amber-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background-color: #F59E0B;
		box-shadow: 0 0 10px rgba(245, 158, 11, 0.72);
	}

	.amber-ring {
		position: absolute;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background-color: rgba(245, 158, 11, 0.44);
		animation: restRipple 2.2s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
	}

	.class-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background-color: #DC2626;
		box-shadow: 0 0 10px rgba(220, 38, 38, 0.72);
	}

	.class-ring {
		position: absolute;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background-color: rgba(239, 68, 68, 0.42);
		animation: restRipple 1.8s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
	}

	/* 无课休息右侧留白区：小人躺平打盹 + 飘动绿色 z Z z */
	.sleep-stage {
		position: relative;
		z-index: 2;
		margin-left: auto;
		align-self: flex-end;
		width: 54px;
		height: 30px;
		display: flex;
		align-items: flex-end;
		justify-content: flex-end;
		padding: 0 2px 2px;
	}

	.zzz-wrap {
		position: absolute;
		top: -4px;
		right: 12px;
		width: 24px;
		height: 20px;
		pointer-events: none;
	}

	.zzz-char {
		position: absolute;
		bottom: 0;
		left: 0;
		font-weight: 800;
		color: #15803D;
		opacity: 0;
		line-height: 1;
	}

	.zzz-1 {
		font-size: 9px;
		animation: zzzFloat 2.4s ease-out 0s infinite;
	}

	.zzz-2 {
		font-size: 11px;
		left: 4px;
		animation: zzzFloat 2.4s ease-out 0.8s infinite;
	}

	.zzz-3 {
		font-size: 13px;
		left: 8px;
		animation: zzzFloat 2.4s ease-out 1.6s infinite;
	}

	@keyframes zzzFloat {
		0%   { opacity: 0; transform: translate3d(0px, 2px, 0) scale(0.75); }
		25%  { opacity: 0.9; }
		75%  { opacity: 0.65; }
		100% { opacity: 0; transform: translate3d(10px, -14px, 0) scale(1.1); }
	}

	.sleep-hero {
		position: relative;
		width: 34px;
		height: 16px;
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}

	.sleep-head {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background-color: #1F2937;
		margin-right: 2px;
		margin-bottom: 3px;
		animation: sleepHeadNod 2.6s ease-in-out infinite;
	}

	.sleep-body {
		width: 17px;
		height: 8px;
		border-radius: 6px 8px 3px 3px;
		background-color: #16A34A;
		margin-bottom: 3px;
		box-shadow: 0 0 8px rgba(22, 163, 74, 0.35);
		transform-origin: bottom center;
		animation: sleepBreathe 2.6s ease-in-out infinite;
	}

	.sleep-mat {
		position: absolute;
		left: 2px;
		right: 2px;
		bottom: 0;
		height: 2px;
		border-radius: 999px;
		background-color: rgba(21, 128, 61, 0.25);
	}

	@keyframes sleepBreathe {
		0%, 100% { transform: scaleY(1); }
		50% { transform: scaleY(1.16); }
	}

	@keyframes sleepHeadNod {
		0%, 100% { transform: translateY(0px); }
		50% { transform: translateY(-0.8px); }
	}

	/* 未到上课右侧留白区：向左延伸的倒计时跑道，小人位置随剩余分钟数逼近最右边小怪 */
	.run-stage {
		position: relative;
		z-index: 2;
		flex: 1;
		min-width: 118px;
		margin-left: 12px;
		align-self: flex-end;
		height: 30px;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		padding-bottom: 2px;
		overflow: visible;
	}

	.run-ground-line {
		position: absolute;
		left: 0;
		right: 4px;
		bottom: 1px;
		height: 1.5px;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(245, 158, 11, 0.08) 0%, rgba(245, 158, 11, 0.34) 70%, rgba(245, 158, 11, 0.16) 100%);
		pointer-events: none;
	}

	.runner-track {
		position: relative;
		flex: 1;
		height: 28px;
		overflow: visible;
	}

	.runner-mover {
		position: absolute;
		left: 0%;
		bottom: 0;
		display: flex;
		align-items: flex-end;
		gap: 3px;
		will-change: left, transform;
		transition: left 0.85s cubic-bezier(0.22, 1, 0.36, 1);
		animation: runnerJog 1.1s ease-in-out infinite;
	}

	@keyframes runnerJog {
		0%, 100% { transform: translate3d(0px, 0, 0); }
		50% { transform: translate3d(4px, 0, 0); }
	}

	.wait-monster-wrap {
		flex-shrink: 0;
		width: 20px;
		height: 22px;
		display: flex;
		align-items: flex-end;
		justify-content: flex-end;
		margin-left: 2px;
	}

	.wait-monster {
		width: 15px;
		height: 12px;
		border-radius: 7px 7px 3px 3px;
		background-color: #F59E0B;
		display: flex;
		align-items: center;
		justify-content: flex-start;
		padding-left: 3px;
		gap: 3px;
		box-sizing: border-box;
		animation: monsterWaitIdle 1.5s ease-in-out infinite;
	}

	@keyframes monsterWaitIdle {
		0%, 100% { transform: translateY(0px) scale(1, 1); }
		45% { transform: translateY(-3px) scale(0.94, 1.08); }
		75% { transform: translateY(0px) scale(1.06, 0.94); }
	}

	.run-trails {
		display: flex;
		flex-direction: column;
		gap: 5px;
		margin-bottom: 8px;
		width: 18px;
		align-items: flex-end;
	}

	.speed-line {
		height: 2px;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(245, 158, 11, 0) 0%, rgba(217, 119, 6, 0.78) 100%);
	}

	.sl-1 {
		width: 16px;
		animation: speedSweep 0.72s ease-out infinite;
	}

	.sl-2 {
		width: 11px;
		animation: speedSweep 0.72s ease-out 0.32s infinite;
	}

	.dust-wrap {
		position: relative;
		width: 8px;
		height: 10px;
		margin-right: -2px;
	}

	.run-dust {
		position: absolute;
		bottom: 1px;
		right: 0;
		border-radius: 50%;
		background-color: rgba(245, 158, 11, 0.55);
	}

	.dust-1 {
		width: 4px;
		height: 4px;
		animation: dustKick 0.6s ease-out infinite;
	}

	.dust-2 {
		width: 3px;
		height: 3px;
		animation: dustKick 0.6s ease-out 0.3s infinite;
	}

	.runner-hero {
		position: relative;
		width: 22px;
		height: 24px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		animation: runnerBob 0.48s ease-in-out infinite;
	}

	.runner-head {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background-color: #1F2937;
		margin-bottom: 1px;
		transform: translateX(2px);
	}

	.runner-torso-wrap {
		position: relative;
		display: flex;
		align-items: center;
		transform: rotate(12deg);
	}

	.runner-pack {
		width: 4px;
		height: 7px;
		border-radius: 2px 1px 1px 2px;
		background-color: #F59E0B;
		margin-right: -1px;
		box-shadow: 0 0 6px rgba(245, 158, 11, 0.45);
	}

	.runner-body {
		width: 8px;
		height: 9px;
		border-radius: 3px 3px 2px 2px;
		background-color: #1F2937;
	}

	.runner-blade {
		width: 8px;
		height: 2px;
		border-radius: 2px;
		background-color: #D97706;
		box-shadow: 0 0 5px rgba(245, 158, 11, 0.65);
		margin-left: -1px;
		transform: rotate(-16deg);
	}

	.runner-legs {
		position: relative;
		width: 12px;
		height: 6px;
		margin-top: -1px;
	}

	.runner-leg {
		position: absolute;
		top: 0;
		left: 5px;
		width: 2.5px;
		height: 6px;
		border-radius: 2px;
		background-color: #1F2937;
		transform-origin: top center;
	}

	.leg-a {
		animation: legStrideA 0.48s ease-in-out infinite;
	}

	.leg-b {
		animation: legStrideB 0.48s ease-in-out infinite;
	}

	@keyframes runnerBob {
		0%, 100% { transform: translateY(0px); }
		50% { transform: translateY(-2.5px); }
	}

	@keyframes legStrideA {
		0%, 100% { transform: rotate(34deg); }
		50% { transform: rotate(-32deg); }
	}

	@keyframes legStrideB {
		0%, 100% { transform: rotate(-32deg); }
		50% { transform: rotate(34deg); }
	}

	@keyframes speedSweep {
		0% { opacity: 0; transform: translateX(6px) scaleX(0.6); }
		35% { opacity: 0.9; transform: translateX(0px) scaleX(1); }
		100% { opacity: 0; transform: translateX(-10px) scaleX(0.4); }
	}

	@keyframes dustKick {
		0% { opacity: 0.85; transform: translate3d(0px, 0px, 0) scale(0.8); }
		100% { opacity: 0; transform: translate3d(-10px, -5px, 0) scale(1.6); }
	}

	/* 正在上课右侧留白区极简打怪小动画（无框、不占额外行高） */
	.battle-stage {
		position: relative;
		z-index: 2;
		margin-left: auto;
		align-self: flex-end;
		height: 30px;
		display: flex;
		align-items: flex-end;
		gap: 8px;
		padding: 0 2px 2px;
	}

	.battle-hero {
		position: relative;
		width: 16px;
		height: 20px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		animation: heroDash 1.6s ease-in-out infinite;
	}

	.hero-head {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background-color: #1F2937;
		margin-bottom: 1px;
	}

	.hero-body {
		width: 9px;
		height: 9px;
		border-radius: 3px 3px 2px 2px;
		background-color: #1F2937;
	}

	.hero-sword {
		position: absolute;
		right: -6px;
		bottom: 6px;
		width: 11px;
		height: 2.5px;
		border-radius: 2px;
		background-color: #DC2626;
		box-shadow: 0 0 6px rgba(220, 38, 38, 0.7);
		transform-origin: left center;
		animation: swordSwing 1.6s ease-in-out infinite;
	}

	.battle-slash {
		width: 10px;
		height: 16px;
		border-right: 2.5px solid #EF4444;
		border-radius: 0 12px 12px 0;
		opacity: 0;
		margin-bottom: 2px;
		animation: slashArc 1.6s ease-out infinite;
	}

	.battle-monster-wrap {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		width: 20px;
		height: 22px;
	}

	.monster-hp-track {
		width: 18px;
		height: 2.5px;
		border-radius: 2px;
		background-color: #FECACA;
		overflow: hidden;
		margin-bottom: 3px;
	}

	.monster-hp-fill {
		width: 100%;
		height: 100%;
		background-color: #DC2626;
		transform-origin: left center;
		animation: monsterHp 4.8s linear infinite;
	}

	.battle-dmg {
		position: absolute;
		top: -10px;
		right: -4px;
		font-size: 9px;
		font-weight: 800;
		color: #DC2626;
		opacity: 0;
		animation: dmgPop 1.6s ease-out infinite;
	}

	.battle-monster {
		width: 15px;
		height: 12px;
		border-radius: 7px 7px 3px 3px;
		background-color: #EF4444;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 3px;
		animation: monsterHit 1.6s ease-in-out infinite;
	}

	.monster-eye {
		width: 2.5px;
		height: 2.5px;
		border-radius: 50%;
		background-color: #FFFFFF;
	}

	.battle-tag {
		font-size: 11px;
		font-weight: 600;
		color: #B91C1C;
		margin-left: 2px;
		margin-bottom: 1px;
	}

	@keyframes heroDash {
		0%, 100% { transform: translateX(0); }
		38% { transform: translateX(-2px); }
		52% { transform: translateX(7px); }
		68% { transform: translateX(0); }
	}

	@keyframes swordSwing {
		0%, 36% { transform: rotate(-38deg); }
		52% { transform: rotate(34deg) scaleX(1.2); }
		70%, 100% { transform: rotate(-22deg); }
	}

	@keyframes slashArc {
		0%, 44% { opacity: 0; transform: scale(0.5) translateX(-4px); }
		52% { opacity: 1; transform: scale(1.1) translateX(2px); }
		66%, 100% { opacity: 0; transform: scale(1.25) translateX(5px); }
	}

	@keyframes monsterHit {
		0%, 48% { transform: translateX(0) scale(1); }
		54% { transform: translateX(3px) scale(0.88, 1.12); background-color: #FCA5A5; }
		64% { transform: translateX(-1px) scale(1.06, 0.94); background-color: #EF4444; }
		76%, 100% { transform: translateX(0) scale(1); }
	}

	@keyframes dmgPop {
		0%, 48% { opacity: 0; transform: translateY(4px) scale(0.7); }
		56% { opacity: 1; transform: translateY(-4px) scale(1.05); }
		80%, 100% { opacity: 0; transform: translateY(-10px) scale(0.9); }
	}

	@keyframes monsterHp {
		0%   { transform: scaleX(1); }
		30%  { transform: scaleX(1); }
		36%  { transform: scaleX(0.68); }
		64%  { transform: scaleX(0.68); }
		70%  { transform: scaleX(0.32); }
		94%  { transform: scaleX(0.32); }
		100% { transform: scaleX(1); }
	}

	.rest-beacon {
		position: relative;
		z-index: 2;
		width: 16px;
		height: 16px;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-left: 2px;
	}

	.rest-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background-color: #16A34A;
		box-shadow: 0 0 10px rgba(22, 163, 74, 0.75);
	}

	.rest-ring {
		position: absolute;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background-color: rgba(34, 197, 94, 0.42);
		animation: restRipple 2.2s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
	}

	@keyframes restRipple {
		0% { transform: scale(1); opacity: 0.75; }
		100% { transform: scale(2.8); opacity: 0; }
	}

	.hero-unit {
		font-size: 14px;
		color: #475569;
		font-weight: 600;
	}

	.hero-desc {
		position: relative;
		z-index: 2;
		font-size: 13px;
		color: #525B68;
	}

	/* 全页唯一柔和浅灰面：宿舍水电（多批次支持卡片堆叠抽卡切换） */
	.bill-stack-wrap {
		position: relative;
		margin: 22px 0;
		perspective: 900px;
	}

	.bill-stack-wrap.has-stack {
		margin-bottom: 30px;
	}

	.bill-stack-layer {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 36px;
		border-radius: 18px;
		pointer-events: none;
		transition: transform 0.34s cubic-bezier(0.28, 1.38, 0.56, 1), opacity 0.24s ease;
	}

	.layer-back-1 {
		z-index: 1;
		background-color: #ECEEF2;
		transform: translate3d(0, 7px, 0) scale(0.955);
	}

	.layer-back-2 {
		z-index: 0;
		background-color: #E2E5EB;
		transform: translate3d(0, 13px, 0) scale(0.91);
	}

	.layer-back-1.layer-recoil {
		animation: deckBackRecoil1 0.36s cubic-bezier(0.28, 1.38, 0.56, 1);
	}

	.layer-back-2.layer-recoil {
		animation: deckBackRecoil2 0.36s cubic-bezier(0.28, 1.38, 0.56, 1);
	}

	@keyframes deckBackRecoil1 {
		0%   { transform: translate3d(0, 12px, 0) scale(0.92); opacity: 0.7; }
		55%  { transform: translate3d(0, 5px, 0) scale(0.965); opacity: 1; }
		100% { transform: translate3d(0, 7px, 0) scale(0.955); opacity: 1; }
	}

	@keyframes deckBackRecoil2 {
		0%   { transform: translate3d(0, 17px, 0) scale(0.88); opacity: 0.5; }
		60%  { transform: translate3d(0, 11px, 0) scale(0.92); opacity: 0.95; }
		100% { transform: translate3d(0, 13px, 0) scale(0.91); opacity: 1; }
	}

	.single-panel {
		position: relative;
		z-index: 3;
		background-color: #F6F7F9;
		border-radius: 18px;
		padding: 18px 18px 16px;
		will-change: transform, opacity;
	}

	/* 离场卡片：先带 3D 倾斜向上抽出，再绕到背面收进牌堆最后面 */
	.bill-ghost-card {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		z-index: 5;
		pointer-events: none;
		transform-origin: center center;
		animation: tossCardToBack 0.52s cubic-bezier(0.32, 0.08, 0.24, 1) forwards;
	}

	@keyframes tossCardToBack {
		0%   { transform: translate3d(0, 0, 0) rotateZ(0deg) rotateX(0deg) scale(1); z-index: 5; opacity: 1; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.06); }
		36%  { transform: translate3d(12px, -64px, 0) rotateZ(5.5deg) rotateX(14deg) scale(0.95); z-index: 5; opacity: 0.98; box-shadow: 0 22px 42px rgba(0, 0, 0, 0.14); }
		46%  { transform: translate3d(6px, -56px, 0) rotateZ(2.8deg) rotateX(-8deg) scale(0.92); z-index: 0; opacity: 0.92; }
		100% { transform: translate3d(0, 14px, 0) rotateZ(0deg) rotateX(0deg) scale(0.90); z-index: 0; opacity: 0.4; box-shadow: none; }
	}

	/* 下一张卡片从第二层微倾补位到前景摆正 */
	.single-panel.panel-deck-rise {
		animation: nextCardRise 0.46s cubic-bezier(0.28, 1.32, 0.56, 1);
	}

	@keyframes nextCardRise {
		0%   { transform: translate3d(0, 10px, 0) rotateZ(-1.4deg) scale(0.955); opacity: 0.86; }
		62%  { transform: translate3d(0, -2px, 0) rotateZ(0.4deg) scale(1.008); opacity: 1; }
		100% { transform: translate3d(0, 0, 0) rotateZ(0deg) scale(1); opacity: 1; }
	}

	.sp-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 14px;
	}

	.sp-left {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.sp-title {
		font-size: 14px;
		font-weight: 700;
		color: #111827;
	}

	.sp-room {
		font-size: 11px;
		font-weight: 600;
		color: #374151;
		background-color: #FFFFFF;
		border: 1px solid #E5E7EB;
		padding: 2px 9px;
		border-radius: 999px;
		font-variant-numeric: tabular-nums;
	}

	.sp-batch-tag {
		font-size: 11px;
		font-weight: 700;
		color: #DC2626;
		background-color: #FEF2F2;
		border: 1px solid #FECACA;
		padding: 2px 8px;
		border-radius: 999px;
		font-variant-numeric: tabular-nums;
	}

	.sp-status-hint {
		display: block;
		margin-top: 8px;
		font-size: 11px;
		color: #6B7280;
		line-height: 1.4;
	}

	.sp-batch-tag.tag-total {
		color: #1F2937;
		background-color: #EAECEF;
		border-color: #D8DCE3;
	}

	.sp-refresh {
		font-size: 12px;
		font-weight: 600;
		color: #4B5563;
	}

	.sp-main {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.sp-amount-row {
		display: flex;
		align-items: baseline;
		gap: 2px;
	}

	.sp-currency {
		font-size: 16px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.sp-num {
		font-size: 34px;
		font-weight: 800;
		color: #1A1A1A;
		font-variant-numeric: tabular-nums;
		letter-spacing: -1px;
		line-height: 1;
	}

	.val-small {
		font-size: 20px;
		font-weight: 700;
	}

	.val-debt {
		color: #E02424;
	}

	.sp-pill-btn {
		height: 36px;
		padding: 0 18px;
		border-radius: 999px;
		background-color: #1A1A1A;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.sp-btn-idle {
		background-color: #EAEAEA;
	}

	.sp-pill-text {
		font-size: 13px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.sp-text-idle {
		color: #888888;
	}

	.sp-debt {
		margin-top: 14px;
		padding-top: 10px;
		border-top: 1px solid #EAEAEA;
	}

	.debt-swiper {
		height: 22px;
		width: 100%;
	}

	.debt-row {
		height: 22px;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.debt-label {
		font-size: 12px;
		color: #666666;
		font-variant-numeric: tabular-nums;
	}

	.debt-amount {
		font-size: 12px;
		font-weight: 700;
		color: #E02424;
		font-variant-numeric: tabular-nums;
	}

	/* 开放式第二课堂双指标行 */
	.shower-entry {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 14px 0 18px;
		margin-bottom: 14px;
		border-bottom: 1px solid #F0F0F0;
	}

	.shower-entry:active {
		opacity: 0.55;
	}

	/* 醒目功能入口卡（公寓洗澡 / 课堂签到） */
	.feature-entry-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 14px;
		margin-bottom: 14px;
		border-radius: 16px;
		background-color: #F8FAFC;
		border: 1px solid #EDF2F7;
		transition: transform 0.14s ease, background-color 0.14s ease;
	}

	.feature-entry-card:active {
		transform: scale(0.985);
		background-color: #F1F5F9;
	}

	.feat-icon-badge {
		width: 42px;
		height: 42px;
		border-radius: 12px;
		flex-shrink: 0;
		margin-right: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
		position: relative;
		overflow: hidden;
	}

	.feat-icon-qzxy {
		background: linear-gradient(135deg, #38BDF8 0%, #2563EB 100%);
		box-shadow: 0 4px 10px rgba(37, 99, 235, 0.22);
	}

	.qz-drop {
		width: 14px;
		height: 14px;
		background-color: #FFFFFF;
		border-radius: 0 50% 50% 50%;
		transform: rotate(45deg) translate(-1px, -1px);
	}

	.qz-ripple {
		position: absolute;
		bottom: 6px;
		width: 18px;
		height: 4px;
		border-radius: 999px;
		background-color: rgba(255, 255, 255, 0.35);
	}

	.feat-icon-icve {
		background: linear-gradient(135deg, #34D399 0%, #0D9488 100%);
		box-shadow: 0 4px 10px rgba(13, 148, 136, 0.22);
	}

	.icve-check-ring {
		width: 22px;
		height: 22px;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0.92);
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.icve-check-mark {
		width: 9px;
		height: 5px;
		border-left: 2px solid #FFFFFF;
		border-bottom: 2px solid #FFFFFF;
		transform: rotate(-45deg) translate(1px, -1px);
	}

	.feat-brand-tag {
		font-size: 10px;
		font-weight: 600;
		padding: 2px 7px;
		border-radius: 999px;
		line-height: 1.3;
	}

	.tag-qzxy {
		color: #0284C7;
		background-color: #E0F2FE;
	}

	.tag-icve {
		color: #0F766E;
		background-color: #CCFBF1;
	}

	.feat-go-pill {
		flex-shrink: 0;
		padding: 6px 13px;
		border-radius: 999px;
		background-color: #1A1A1A;
	}

	.feat-go-text {
		font-size: 12px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.shower-title-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.shower-left {
		flex: 1;
		padding-right: 14px;
	}

	.shower-live-dot {
		font-size: 11px;
		font-weight: 700;
		color: #DC2626;
		background-color: #FEF2F2;
		border: 1px solid #FECACA;
		padding: 1px 7px;
		border-radius: 999px;
		font-variant-numeric: tabular-nums;
	}

	.shower-busy-tag {
		font-size: 11px;
		font-weight: 600;
		color: #4B5563;
		background-color: #F3F4F6;
		padding: 1px 7px;
		border-radius: 999px;
	}

	/* 首页直控水阀滑动开关 */
	.quick-switch-shell {
		position: relative;
		width: 58px;
		height: 36px;
		padding: 3px;
		border-radius: 999px;
		box-sizing: border-box;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		background-color: transparent;
		transition: background-color 0.2s ease;
	}

	.quick-switch-shell.sw-shell-busy {
		background-color: #E5E7EB;
	}

	.sw-ring-runner {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 78px;
		height: 78px;
		margin-top: -39px;
		margin-left: -39px;
		background: conic-gradient(from 0deg, transparent 0deg, transparent 190deg, rgba(14, 165, 233, 0.35) 245deg, #0EA5E9 325deg, #2563EB 360deg);
		animation: swRingSpin 1.05s linear infinite;
		pointer-events: none;
	}

	.sw-ring-runner.sw-ring-closing {
		background: conic-gradient(from 0deg, transparent 0deg, transparent 190deg, rgba(245, 158, 11, 0.35) 245deg, #F59E0B 325deg, #DC2626 360deg);
	}

	@keyframes swRingSpin {
		from { transform: rotate(0deg); }
		to { transform: rotate(360deg); }
	}

	.quick-switch {
		position: relative;
		z-index: 1;
		width: 52px;
		height: 30px;
		border-radius: 999px;
		background-color: #E5E7EB;
		padding: 3px;
		box-sizing: border-box;
		flex-shrink: 0;
		transition: background-color 0.24s ease, opacity 0.2s ease;
	}

	.quick-switch.sw-disabled {
		opacity: 0.65;
	}

	.quick-switch.sw-on {
		background-color: #DC2626;
	}

	.quick-switch.sw-busy {
		background-color: #374151;
	}

	.quick-switch-thumb {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background-color: #FFFFFF;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.16);
		transition: transform 0.26s cubic-bezier(0.28, 1.38, 0.56, 1);
	}

	.quick-switch.sw-on .quick-switch-thumb {
		transform: translateX(22px);
	}

	.quick-switch.sw-busy .quick-switch-thumb {
		transform: translateX(11px) scale(0.9);
	}

	.grades-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 9999;
  display: flex;
  align-items: flex-end;
}

.grades-sheet {
  width: 100%;
  max-height: 78vh;
  background: #ffffff;
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
}

.grades-sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 10px;
}

.grades-sheet-title {
  font-size: 17px;
  font-weight: 600;
  color: #1a1a1a;
}

.grades-sheet-close {
  font-size: 16px;
  color: #9aa0aa;
  padding: 4px 8px;
}

.grades-stats {
  display: flex;
  padding: 0 20px 14px;
}

.grades-stat {
  flex: 1;
  background: #f5f6f8;
  border-radius: 10px;
  padding: 10px 6px;
  text-align: center;
  margin-right: 8px;
}

.grades-stat:last-child {
  margin-right: 0;
}

.grades-stat-num {
  display: block;
  font-size: 19px;
  font-weight: 600;
  color: #184A8C;
}

.grades-stat-label {
  display: block;
  font-size: 11px;
  color: #8a8f99;
  margin-top: 2px;
}

.grades-scroll {
  flex: 1;
  max-height: 54vh;
}

.grade-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}

.grade-left {
  flex: 1;
  min-width: 0;
  padding-right: 12px;
}

.grade-name {
  display: block;
  font-size: 14px;
  color: #1a1a1a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grade-meta {
  display: block;
  font-size: 11px;
  color: #9aa0aa;
  margin-top: 2px;
}

.grade-score {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
}

.grade-fail {
  color: #e54d42;
}

.grades-empty {
  padding: 50px 20px;
  text-align: center;
}

.grades-empty-text {
  display: block;
  font-size: 13px;
  color: #9aa0aa;
}

.grades-retry {
  display: inline-block;
  margin-top: 14px;
  font-size: 13px;
  color: #184A8C;
  padding: 8px 22px;
  border: 1px solid #184A8C;
  border-radius: 999px;
}

.grade-brief {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}

.grade-brief-text {
  font-size: 12px;
  color: #8a8f99;
  line-height: 1.5;
}

.open-ledger {
		padding: 6px 0 24px;
		border-bottom: 1px solid #F0F0F0;
	}

	.ledger-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 14px;
	}

	.ledger-title {
		font-size: 14px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.ledger-action {
		font-size: 12px;
		font-weight: 600;
		color: #4B5563;
	}

	.ledger-cols {
		display: flex;
		align-items: center;
	}

	.ledger-col {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.ledger-num-row {
		display: flex;
		align-items: baseline;
		gap: 4px;
	}

	.ledger-num {
		font-size: 28px;
		font-weight: 800;
		color: #111827;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.ledger-unit {
		font-size: 12px;
		font-weight: 500;
		color: #475569;
	}

	.ledger-cap {
		font-size: 12px;
		color: #525B68;
	}

	.ledger-vline {
		width: 1px;
		height: 28px;
		background-color: #E5E7EB;
		margin: 0 20px;
	}

	/* 开放式服务列表 */
	.open-services {
		padding-top: 22px;
	}

	.open-sec-label {
		display: block;
		font-size: 12px;
		font-weight: 600;
		color: #525B68;
		margin-bottom: 6px;
	}

	.srv-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 15px 0;
		border-bottom: 1px solid #F1F3F5;
	}

	.srv-row:active {
		opacity: 0.55;
	}

	.srv-row.no-border {
		border-bottom: none;
	}

	.srv-left {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.srv-name {
		font-size: 15px;
		font-weight: 600;
		color: #111827;
	}

	.srv-desc {
		font-size: 12px;
		color: #5F6B7A;
	}

	.srv-arrow {
		font-size: 18px;
		color: #94A3B8;
	}

	/* 右下角黑色圆形 + 悬浮按钮 */
	.fab-btn {
		position: fixed;
		right: 20px;
		bottom: calc(env(safe-area-inset-bottom, 0px) + 98px);
		width: 48px;
		height: 48px;
		border-radius: 50%;
		background-color: #1F1F1F;
		box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 80;
		transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.fab-btn:active {
		transform: scale(0.9);
	}

	.fab-plus {
		font-size: 26px;
		color: #FFFFFF;
		font-weight: 300;
		line-height: 1;
		margin-top: -2px;
	}

	/* 抽屉 */
	.modal-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.35);
		z-index: 999;
		display: flex;
		align-items: flex-end;
		animation: fadeMask 0.2s ease both;
	}

	@keyframes fadeMask {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	.modal-sheet {
		width: 100%;
		background-color: #FFFFFF;
		border-radius: 22px 22px 0 0;
		padding: 12px 20px 36px;
		box-sizing: border-box;
		animation: sheetUp 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes sheetUp {
		from { transform: translateY(32px); opacity: 0.6; }
		to { transform: translateY(0); opacity: 1; }
	}

	.sheet-handle {
		width: 36px;
		height: 4px;
		border-radius: 2px;
		background-color: #E5E5E5;
		margin: 0 auto 14px;
	}

	.modal-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 6px;
	}

	.modal-title {
		font-size: 17px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.modal-close {
		font-size: 14px;
		color: #999999;
		padding: 4px 0 4px 12px;
	}

	.modal-sub {
		display: block;
		font-size: 13px;
		color: #999999;
		margin-bottom: 18px;
	}

	.quick-list {
		margin-top: 8px;
	}

	.quick-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 15px 4px;
		border-bottom: 1px solid #F3F3F3;
	}

	.quick-row.no-border {
		border-bottom: none;
	}

	.quick-text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.quick-name {
		font-size: 15px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.quick-desc {
		font-size: 11px;
		color: #999999;
	}

	.quick-arrow {
		font-size: 18px;
		color: #CCCCCC;
	}

	.modal-field {
		margin-bottom: 12px;
	}

	.modal-label {
		display: block;
		font-size: 12px;
		color: #666666;
		font-weight: 500;
		margin-bottom: 7px;
	}

	.modal-input {
		width: 100%;
		height: 46px;
		background-color: #F6F6F6;
		border-radius: 12px;
		padding: 0 14px;
		font-size: 15px;
		color: #1A1A1A;
		box-sizing: border-box;
	}

	.ph {
		color: #AAAAAA;
		font-size: 14px;
	}

	.auto-fetch-row {
		padding: 11px;
		border-radius: 12px;
		background-color: #F6F6F6;
		text-align: center;
		margin-bottom: 18px;
	}

	.auto-fetch-text {
		font-size: 13px;
		font-weight: 600;
		color: #222222;
	}

	.modal-primary-btn {
		width: 100%;
		height: 46px;
		line-height: 46px;
		border-radius: 12px;
		background-color: #1F1F1F;
		color: #FFFFFF;
		font-size: 15px;
		font-weight: 600;
		border: none;
	}

	.modal-primary-btn::after {
		border: none;
	}

	.btn-hover {
		opacity: 0.85;
	}

	/* ========== 居中确认缴费弹窗（从按钮位置 0.3s 先快后慢带回弹展开） ========== */
	.pay-dialog-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1200;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 34px;
		box-sizing: border-box;
		background-color: rgba(0, 0, 0, 0);
		backdrop-filter: blur(0px);
		transition: background-color 0.26s ease, backdrop-filter 0.26s ease;
	}

	.pay-dialog-mask.mask-open {
		background-color: rgba(0, 0, 0, 0.38);
		backdrop-filter: blur(4px);
	}

	.pay-dialog-card {
		width: 100%;
		max-width: 316px;
		background-color: #FFFFFF;
		border-radius: 24px;
		padding: 24px 22px 22px;
		box-sizing: border-box;
		box-shadow: 0 24px 56px rgba(0, 0, 0, 0.18), 0 4px 16px rgba(0, 0, 0, 0.06);
		will-change: transform, opacity;
	}

	.pd-title {
		display: block;
		font-size: 20px;
		font-weight: 700;
		color: #1A1A1A;
		letter-spacing: -0.3px;
		line-height: 1.25;
	}

	.pd-sub {
		display: block;
		margin-top: 6px;
		font-size: 12px;
		color: #64748B;
		line-height: 1.4;
	}

	.pd-rows {
		margin-top: 22px;
		display: flex;
		flex-direction: column;
		gap: 15px;
	}

	.pd-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.pd-label {
		font-size: 14px;
		color: #64748B;
	}

	.pd-val {
		font-size: 14px;
		font-weight: 600;
		color: #1A1A1A;
		font-variant-numeric: tabular-nums;
	}

	.pd-val-amount {
		font-size: 16px;
		font-weight: 700;
		color: #D92D20;
	}

	.pd-batch-scroll {
		margin-top: 16px;
		width: 100%;
		white-space: nowrap;
	}

	.pd-batch-chips {
		display: flex;
		gap: 8px;
	}

	.pd-chip {
		flex-shrink: 0;
		padding: 6px 12px;
		border-radius: 999px;
		background-color: #F4F4F4;
		transition: background-color 0.2s ease, transform 0.14s ease;
	}

	.pd-chip:active {
		transform: scale(0.95);
	}

	.pd-chip.active {
		background-color: #1A1A1A;
	}

	.pd-chip-text {
		font-size: 12px;
		font-weight: 500;
		color: #666666;
	}

	.pd-chip-text.active {
		color: #FFFFFF;
	}

	.pd-actions {
		margin-top: 26px;
		display: flex;
		gap: 12px;
	}

	.pd-btn-cancel,
	.pd-btn-confirm {
		flex: 1;
		height: 46px;
		border-radius: 14px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease, opacity 0.14s ease;
	}

	.pd-btn-cancel {
		background-color: #F4F4F4;
	}

	.pd-btn-confirm {
		background-color: #1A1A1A;
	}

	.pd-btn-cancel:active,
	.pd-btn-confirm:active {
		transform: scale(0.96);
		opacity: 0.88;
	}

	.pd-btn-cancel-text {
		font-size: 15px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.pd-btn-confirm-text {
		font-size: 15px;
		font-weight: 600;
		color: #FFFFFF;
	}

	/* 微信扫码支付居中弹窗 */
	.qr-dialog-card {
		text-align: center;
	}

	.qr-img-box {
		margin: 18px auto 12px;
		width: 196px;
		height: 196px;
		border-radius: 16px;
		background-color: #F6F7F9;
		border: 1px solid #ECEFF3;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
	}

	.qr-img {
		width: 176px;
		height: 176px;
	}

	.qr-amount-text {
		display: block;
		font-size: 24px;
		font-weight: 800;
		color: #D92D20;
		font-variant-numeric: tabular-nums;
	}

	.qr-tip-text {
		display: block;
		margin-top: 6px;
		font-size: 11px;
		color: #64748B;
		line-height: 1.45;
	}

	.qr-link-box {
		margin-top: 12px;
		padding: 8px 10px;
		border-radius: 10px;
		background-color: #F6F7F9;
		border: 1px solid #ECEFF3;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.qr-link-box:active {
		opacity: 0.8;
	}

	.qr-link-text {
		flex: 1;
		min-width: 0;
		font-size: 11px;
		color: #475569;
		text-align: left;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.qr-link-copy {
		flex-shrink: 0;
		padding: 3px 8px;
		border-radius: 6px;
		background-color: #1A1A1A;
		color: #FFFFFF;
		font-size: 11px;
		font-weight: 600;
	}

	.qr-secondary-action {
		margin-top: 12px;
		padding: 4px 0;
	}

	.qr-secondary-action:active {
		opacity: 0.6;
	}

	.qr-secondary-text {
		font-size: 12px;
		color: #64748B;
		text-decoration: underline;
	}

	.ledger-title-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.ledger-year-tag {
		font-size: 11px;
		font-weight: 500;
		color: #64748B;
		background-color: #F4F5F7;
		padding: 2px 7px;
		border-radius: 999px;
	}

	.judge-dialog-card {
		text-align: left;
	}

	.judge-list-scroll {
		margin-top: 16px;
		max-height: 280px;
	}

	.judge-item {
		padding: 12px 14px;
		border-radius: 12px;
		background-color: #F7F8FA;
		margin-bottom: 10px;
	}

	.judge-item:last-child {
		margin-bottom: 0;
	}

	.judge-item-top {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}

	.judge-item-year {
		font-size: 13px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.judge-item-score {
		font-size: 18px;
		font-weight: 800;
		color: #D92D20;
		font-variant-numeric: tabular-nums;
	}

	.judge-item-ranks {
		margin-top: 8px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.judge-rank-pill {
		font-size: 11px;
		color: #475569;
		background-color: #FFFFFF;
		border: 1px solid #E8EBF0;
		padding: 3px 8px;
		border-radius: 6px;
		font-variant-numeric: tabular-nums;
	}

	.judge-empty {
		padding: 28px 0 10px;
		text-align: center;
	}

	.judge-empty-text {
		font-size: 13px;
		color: #64748B;
	}

	.hero-kicker-left {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.hero-preview-pill {
		font-size: 10px;
		font-weight: 600;
		color: #FFFFFF;
		background-color: rgba(26, 26, 26, 0.78);
		padding: 2px 7px;
		border-radius: 999px;
		line-height: 1.35;
	}

	.rec-quick-sec {
		padding: 18px 0 8px;
	}

	.rec-quick-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 12px;
	}

	.rec-quick-label {
		font-size: 12px;
		font-weight: 600;
		color: #94A3B8;
		letter-spacing: 0.4px;
	}

	.rec-quick-more {
		font-size: 12px;
		font-weight: 600;
		color: #184A8C;
	}

	.rec-quick-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 10px;
	}

	.rec-quick-pill {
		background: #F7F8FA;
		border-radius: 14px;
		padding: 13px 12px;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
	}

	.rec-quick-top {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.rec-quick-badge {
		font-size: 9.5px;
		font-weight: 800;
		color: #184A8C;
		background: rgba(24, 74, 140, 0.10);
		padding: 1px 6px;
		border-radius: 999px;
	}

	.rec-quick-pill:active {
		background: #EEF1F6;
	}

	.rec-quick-t {
		font-size: 13px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.rec-quick-s {
		margin-top: 4px;
		font-size: 11px;
		color: #8A94A6;
	}

	.tag-portal {
		color: #184A8C;
		background: rgba(24, 74, 140, 0.08);
	}

	.tag-cx {
		color: #2563EB;
		background: rgba(37, 99, 235, 0.09);
	}

	.portal-cards {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-top: 14px;
	}

	.portal-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 14px;
		background: #F7F8FA;
		border-radius: 14px;
	}

	.portal-item:active {
		background: #EEF1F6;
	}

	.portal-item-left {
		display: flex;
		flex-direction: column;
	}

	.portal-item-name {
		font-size: 15px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.portal-item-desc {
		margin-top: 3px;
		font-size: 12px;
		color: #8A94A6;
	}

	.portal-item-go {
		font-size: 13px;
		font-weight: 600;
		color: #184A8C;
	}

	.sp-trend {
		margin-top: 10px;
		padding-top: 10px;
		border-top: 1px dashed #E5E7EB;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 10px;
	}

	.sp-trend-label {
		font-size: 11px;
		color: #6B7280;
	}

	.sp-trend-bars {
		flex: 1;
		display: flex;
		align-items: flex-end;
		justify-content: flex-end;
		gap: 4px;
		height: 22px;
	}

	.sp-trend-bar {
		width: 6px;
		border-radius: 3px;
		background-color: #CBD5E1;
	}

	.sp-trend-bar.latest {
		background-color: #111827;
	}

	.sp-trend-hint {
		font-size: 11px;
		font-weight: 600;
		color: #4B5563;
	}

	.tag-express {
		color: #D97706;
		background-color: #FEF3C7;
	}

	.express-go-pill {
		padding: 6px 14px;
		border-radius: 999px;
		background-color: #F3F4F6;
	}

	.express-go-txt {
		font-size: 12px;
		font-weight: 600;
		color: #111827;
	}

	.search-sheet {
		max-height: 75vh;
	}

	.search-box-input {
		margin-top: 10px;
	}

	.search-result-list {
		max-height: 300px;
		margin-top: 10px;
	}

	.search-empty {
		padding: 24px 0;
		text-align: center;
	}

	.search-empty-txt {
		font-size: 13px;
		color: #9CA3AF;
	}

	.search-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 0;
		border-bottom: 1px solid #F1F5F9;
	}

	.search-item-left {
		flex: 1;
		display: flex;
		flex-direction: column;
		margin-right: 10px;
	}

	.search-item-title {
		font-size: 14px;
		font-weight: 600;
		color: #111827;
	}

	.search-item-sub {
		margin-top: 2px;
		font-size: 12px;
		color: #6B7280;
	}

	.search-item-tag {
		font-size: 11px;
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 999px;
		background-color: #F3F4F6;
		color: #374151;
	}

	.express-sheet {
		padding-bottom: 28px;
	}

	.exp-cards {
		margin-top: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.exp-card {
		display: flex;
		align-items: center;
		padding: 14px;
		border-radius: 16px;
		background-color: #F8FAFC;
		border: 1px solid #EEF2F6;
		transition: transform 0.14s ease, background-color 0.14s ease;
	}

	.exp-card:active {
		transform: scale(0.98);
		background-color: #F1F5F9;
	}

	.exp-icon-img {
		width: 44px;
		height: 44px;
		border-radius: 12px;
		margin-right: 12px;
		flex-shrink: 0;
		box-shadow: 0 4px 10px rgba(15, 23, 42, 0.08);
	}

	.exp-body {
		flex: 1;
		min-width: 0;
	}

	.exp-title-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.exp-name {
		font-size: 15px;
		font-weight: 700;
		color: #111827;
	}

	.exp-badge {
		font-size: 10px;
		font-weight: 600;
		padding: 2px 6px;
		border-radius: 999px;
	}

	.exp-badge-cn {
		background-color: #DBEAFE;
		color: #1D4ED8;
	}

	.exp-badge-tb {
		background-color: #FFEDD5;
		color: #C2410C;
	}

	.exp-badge-pdd {
		background-color: #FFE4E6;
		color: #BE123C;
	}

	.exp-desc {
		display: block;
		margin-top: 3px;
		font-size: 12px;
		color: #64748B;
	}

	.exp-arrow {
		font-size: 20px;
		color: #94A3B8;
		margin-left: 8px;
	}

	.exp-foot-tip {
		display: block;
		margin-top: 14px;
		text-align: center;
		font-size: 11px;
		color: #94A3B8;
	}

	/* Hero 正在上课进度条 & 今日课程原地展开 */
	.hero-progress-wrap {
		margin-top: 10px;
	}

	.hero-progress-track {
		width: 100%;
		height: 5px;
		border-radius: 999px;
		background: rgba(220, 38, 38, 0.14);
		overflow: hidden;
	}

	.hero-progress-fill {
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(90deg, #EF4444 0%, #DC2626 100%);
		transition: width 0.4s ease;
	}

	.hero-progress-txt {
		display: block;
		margin-top: 5px;
		font-size: 11px;
		font-weight: 600;
		color: #B91C1C;
	}

	.hero-quick-row {
		margin-top: 10px;
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
	}

	.hero-quick-row .hero-today-toggle {
		margin-top: 0;
	}

	.hero-map-pill {
		display: inline-flex;
		align-items: center;
		padding: 5px 11px;
		border-radius: 999px;
		background-color: rgba(24, 74, 140, 0.10);
	}

	.hero-map-pill-txt {
		font-size: 11.5px;
		font-weight: 700;
		color: #184A8C;
	}

	.ht-map-go {
		font-size: 11px;
		font-weight: 700;
		color: #2563EB;
		flex-shrink: 0;
	}

	.ecb-right-col {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 5px;
		flex-shrink: 0;
	}

	.ecb-map-pill {
		padding: 3px 9px;
		border-radius: 999px;
		background-color: rgba(24, 74, 140, 0.10);
	}

	.ecb-map-txt {
		font-size: 11px;
		font-weight: 700;
		color: #184A8C;
		white-space: nowrap;
	}

	.hero-today-toggle {
		margin-top: 10px;
		display: inline-flex;
		align-items: center;
		padding: 4px 10px;
		border-radius: 999px;
		background: rgba(15, 23, 42, 0.06);
	}

	.hero-today-toggle-txt {
		font-size: 11px;
		font-weight: 600;
		color: #334155;
	}

	.hero-today-list {
		margin-top: 10px;
		padding-top: 8px;
		border-top: 1px dashed rgba(15, 23, 42, 0.10);
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.hero-today-item {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.hero-today-item.ht-done {
		opacity: 0.48;
	}

	.ht-time-col {
		width: 44px;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		flex-shrink: 0;
	}

	.ht-time {
		font-size: 12px;
		font-weight: 700;
		color: #0F172A;
		font-variant-numeric: tabular-nums;
	}

	.ht-time-end {
		font-size: 10px;
		color: #64748B;
		font-variant-numeric: tabular-nums;
	}

	.ht-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #CBD5E1;
		flex-shrink: 0;
	}

	.ht-now .ht-dot {
		background: #DC2626;
		box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.18);
	}

	.ht-upcoming .ht-dot {
		background: #2563EB;
	}

	.ht-info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.ht-name {
		font-size: 13px;
		font-weight: 600;
		color: #0F172A;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ht-room {
		font-size: 11px;
		color: #64748B;
		margin-top: 1px;
	}

	.ht-badge {
		font-size: 10px;
		font-weight: 700;
		padding: 2px 7px;
		border-radius: 999px;
		background: #FEE2E2;
		color: #DC2626;
		flex-shrink: 0;
	}

	.ht-badge-done {
		background: #F1F5F9;
		color: #64748B;
	}

	/* 期末考试倒计时首页置顶条 */
	.exam-countdown-bar {
		margin-top: 12px;
		padding: 12px 14px;
		border-radius: 16px;
		background: linear-gradient(135deg, #FFF7ED 0%, #FEF2F2 100%);
		border: 1px solid rgba(234, 88, 12, 0.14);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.exam-countdown-bar:active {
		opacity: 0.85;
	}

	.ecb-left {
		display: flex;
		align-items: center;
		gap: 10px;
		flex: 1;
		min-width: 0;
	}

	.ecb-badge {
		min-width: 44px;
		height: 36px;
		padding: 0 8px;
		border-radius: 10px;
		background: #EA580C;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.ecb-badge.urgent {
		background: #DC2626;
	}

	.ecb-badge-num {
		font-size: 13px;
		font-weight: 800;
		color: #FFFFFF;
		font-variant-numeric: tabular-nums;
	}

	.ecb-info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.ecb-title {
		font-size: 13px;
		font-weight: 700;
		color: #1E293B;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ecb-sub {
		margin-top: 2px;
		font-size: 11px;
		color: #64748B;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ecb-more {
		font-size: 12px;
		font-weight: 600;
		color: #EA580C;
		flex-shrink: 0;
	}

	/* 成绩单学期筛选 & 优标签 */
	.grade-term-bar {
		width: 100%;
		white-space: nowrap;
		margin-bottom: 10px;
	}

	.grade-term-inner {
		display: flex;
		flex-direction: row;
		flex-wrap: nowrap;
		align-items: center;
		gap: 8px;
		width: max-content;
		padding: 2px 20px;
	}

	.grade-term-chip {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		white-space: nowrap;
		padding: 6px 13px;
		border-radius: 999px;
		background: #F1F5F9;
	}

	.grade-term-chip.active {
		background: #0F172A;
	}

	.grade-term-txt {
		font-size: 12px;
		font-weight: 600;
		color: #475569;
		white-space: nowrap;
		flex-shrink: 0;
	}

	.grade-term-chip.active .grade-term-txt {
		color: #FFFFFF;
	}

	.grade-right {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}

	.grade-tag-exc {
		font-size: 10px;
		font-weight: 700;
		padding: 2px 6px;
		border-radius: 6px;
		background: #DCFCE7;
		color: #15803D;
	}

	.ledger-title-row, .grades-head-left, .grades-head-right, .grade-name-row {
		display: flex;
		align-items: center;
		gap: 7px;
	}
	.grade-new-pill {
		font-size: 10.5px;
		font-weight: 700;
		color: #DC2626;
		background: #FEE2E2;
		padding: 2px 7px;
		border-radius: 999px;
	}
	.grades-src-tag {
		font-size: 10.5px;
		font-weight: 700;
		color: #184A8C;
		background: rgba(24, 74, 140, 0.09);
		padding: 2px 7px;
		border-radius: 999px;
	}
	.grades-official-link {
		font-size: 12.5px;
		font-weight: 700;
		color: #2563EB;
		padding: 4px 6px;
	}
	.grade-row.is-new {
		background-color: #FFFBEB;
		border-radius: 12px;
		padding-left: 8px;
		padding-right: 8px;
	}
	.grade-tag-new {
		font-size: 10px;
		font-weight: 800;
		color: #FFFFFF;
		background: linear-gradient(135deg, #EF4444 0%, #F97316 100%);
		padding: 1.5px 6px;
		border-radius: 6px;
		flex-shrink: 0;
	}

	.grade-exc {
		color: #15803D !important;
	}

	/* 开屏柔和淡出时底层真实首页的轻微景深迎面推进（完成后清除 transform，不影响固定定位弹窗） */
	.launch-scene-standby {
		transform: scale3d(0.975, 0.975, 1);
		transform-origin: center 42%;
	}

	.launch-scene-enter {
		transform: scale3d(1, 1, 1);
		transform-origin: center 42%;
		transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
	}

	/* 未登录跳转登录页时的纯白校徽无缝承接层，杜绝闪现未登录首页 */
	.auth-redirect-cover {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: #FFFFFF;
	}

	.auth-redirect-crest {
		position: fixed;
		left: 50%;
		top: 41vh;
		width: 13.0vh;
		height: 13.0vh;
		margin-left: -6.5vh;
		margin-top: -6.5vh;
		border-radius: 50%;
		background-color: #FFFFFF;
		box-shadow: 0 10px 28px rgba(24, 74, 140, 0.12), 0 2px 6px rgba(17, 24, 39, 0.04);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.auth-redirect-crest-img {
		width: 96%;
		height: 96%;
		display: block;
	}
</style>
