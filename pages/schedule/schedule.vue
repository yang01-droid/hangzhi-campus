<template>
	<view class="container">
		<view class="status-bar-placeholder"></view>

		<view class="tab-scene-flex">
		<!-- 顶部导航栏 -->
		<view class="top-bar">
			<view class="top-left">
				<text class="month-num">{{ currentMonth }}</text>
				<text class="month-text">月</text>
			</view>

			<view class="top-center" @click="showWeekPicker = true">
				<view class="week-title-pill" :class="{ 'is-other-week': currentWeek !== realCurrentWeek }">
					<text class="week-title">第 {{ currentWeek }} 周</text>
					<text class="week-arrow">▾</text>
				</view>
				<text class="not-current-tag" v-if="currentWeek !== realCurrentWeek" @click.stop="viewWeek(realCurrentWeek)">回到本周</text>
			</view>

			<view class="top-right">
				<view class="nav-pill" :class="{ disabled: isLoading }" @click="fetchScheduleData">
					<text class="nav-pill-text">{{ isLoading ? '同步中' : '同步' }}</text>
				</view>
				<view class="nav-pill" @click="showSettingsModal = true">
					<text class="nav-pill-text">设置</text>
				</view>
			</view>
		</view>

		<!-- 课表主体（仅渲染当前及前后各 1 周，DOM 节点减少 85%，切页零卡顿） -->
		<swiper class="schedule-swiper" :current="swiperCurrent" @change="onSwiperChange" :duration="240">
			<swiper-item v-for="(weekData, wIndex) in allWeeksData" :key="wIndex">
				<view class="swiper-page" v-if="Math.abs(wIndex - swiperCurrent) <= 1">
					<view class="week-header">
						<view class="time-col-header"></view>
						<view class="day-col" v-for="(dayItem, index) in weekData.dates" :key="index" :class="{ today: dayItem.isToday }" @click="openOverrideForDate(dayItem.fullDate)">
							<view class="day-name-row">
								<text class="day-name">周{{ dayItem.dayName }}</text>
								<text class="day-ov-badge" :class="dayItem.isOff ? 'ov-off' : 'ov-swap'" v-if="dayItem.overrideBadge">{{ dayItem.overrideBadge }}</text>
							</view>
							<view class="day-date-pill">
								<text class="day-date">{{ dayItem.dateStr }}</text>
							</view>
						</view>
					</view>

					<scroll-view scroll-y class="schedule-scroll" :show-scrollbar="false">
						<view class="schedule-grid" :style="{ height: gridHeight + 'px' }">
							<view class="vertical-lines">
								<view class="time-col-spacer"></view>
								<view
									class="v-line"
									v-for="(day, index) in weekData.dates"
									:key="'v'+index"
									:class="{ 'v-line-today': day.isToday }"
								></view>
							</view>

							<block v-for="section in totalSections" :key="'bg'+section">
								<view class="bg-row" :style="{ height: sectionHeight + 'px' }">
									<view class="time-col">
										<text class="section-num">{{ section }}</text>
										<text class="section-time">{{ timeMap[section] ? timeMap[section].start : '' }}</text>
										<text class="section-time">{{ timeMap[section] ? timeMap[section].end : '' }}</text>
									</view>
									<view class="grid-line-horizontal"></view>
								</view>

								<view class="bg-row break-row" v-if="section === morningSections && morningSections > 0" :style="{ height: breakHeight + 'px' }">
									<view class="break-content">
										<view class="break-dash"></view>
										<text class="break-text">午休</text>
										<view class="break-dash"></view>
									</view>
								</view>

								<view class="bg-row break-row" v-if="section === (morningSections + afternoonSections) && afternoonSections > 0" :style="{ height: breakHeight + 'px' }">
									<view class="break-content">
										<view class="break-dash"></view>
										<text class="break-text">晚休</text>
										<view class="break-dash"></view>
									</view>
								</view>
							</block>

							<!-- 当天实时时间线 -->
							<view
								class="now-time-line"
								v-if="weekData.week === realCurrentWeek && nowLineTop !== null"
								:style="{ top: nowLineTop + 'px' }"
							>
								<view class="now-time-dot"></view>
							</view>

							<!-- 本周无课轻提示 -->
							<view class="empty-week-hint" v-if="weekData.courses.length === 0">
								<text class="empty-week-title">本周暂无排课</text>
								<text class="empty-week-sub">左右滑动可切换其他周次</text>
							</view>

							<view
								class="course-block"
								v-for="(course, index) in weekData.courses"
								:key="index"
								:class="{ 'course-inactive': !isCourseActive(course.zcd, weekData.week) }"
								:style="getCourseStyle(course, weekData.dates.length, weekData.week)"
								@click="openCourseDetails(course)"
							>
								<view class="course-content">
									<text class="c-name">{{ course.kcmc }}</text>
									<text class="c-room" v-if="course.cdmc">@{{ course.cdmc }}</text>
									<text class="c-teacher" v-if="course.xm">{{ course.xm }}</text>
								</view>
							</view>
						</view>
						<view class="dock-bottom-spacer"></view>
					</scroll-view>
				</view>
			</swiper-item>
		</swiper>
		</view>

		<!-- 课表设置全屏弹层 -->
		<view class="full-modal-overlay" v-if="showSettingsModal">
			<view class="full-modal">
				<view class="fm-header">
					<text class="fm-back" @click="showSettingsModal = false">返回</text>
					<text class="fm-title">课表设置</text>
					<text class="fm-placeholder"></text>
				</view>

				<scroll-view scroll-y class="fm-content">
					<view class="settings-group-title">基础配置</view>
					<view class="settings-group">
						<picker mode="date" :value="semesterStartDate" @change="onStartDateChange" class="full-width-picker">
							<view class="setting-row">
								<view class="sr-left">
									<text class="sr-label">开始上课日期</text>
									<text class="sr-desc">本学期第一周周一的日期</text>
								</view>
								<text class="sr-right">{{ semesterStartDate.replace(/-/g, '/') }} ›</text>
							</view>
						</picker>

						<picker mode="selector" :range="weekOptions" @change="e => setRealCurrentWeek(Number(e.detail.value) + 1)" class="full-width-picker">
							<view class="setting-row">
								<view class="sr-left">
									<text class="sr-label">当前周数</text>
									<text class="sr-desc">用于校准单双周课程显示</text>
								</view>
								<text class="sr-right">第 {{ realCurrentWeek }} 周 ›</text>
							</view>
						</picker>

						<picker mode="selector" :range="weekOptions" @change="e => { totalWeeks = Number(e.detail.value) + 1; saveSettings() }" class="full-width-picker">
							<view class="setting-row">
								<view class="sr-left">
									<text class="sr-label">本学期总周数</text>
								</view>
								<text class="sr-right">{{ totalWeeks }} 周 ›</text>
							</view>
						</picker>

						<view class="setting-row">
							<view class="sr-left">
								<text class="sr-label">显示周末</text>
							</view>
							<switch :checked="showWeekend" @change="e => { showWeekend = e.detail.value; saveSettings() }" color="#111827" style="transform: scale(0.85);" />
						</view>

						<view class="setting-row">
							<view class="sr-left">
								<text class="sr-label">显示非本周课程</text>
							</view>
							<switch :checked="showNotThisWeek" @change="e => { showNotThisWeek = e.detail.value; saveSettings() }" color="#111827" style="transform: scale(0.85);" />
						</view>

						<view class="setting-row">
							<view class="sr-left">
								<text class="sr-label">课前 30 分钟提醒</text>
								<text class="sr-desc">上课前 30 分钟发送通知栏提醒</text>
							</view>
							<switch :checked="reminderEnabled" @change="onToggleReminder" color="#111827" style="transform: scale(0.85);" />
						</view>

						<view class="setting-row" @click="onTestReminder">
							<view class="sr-left">
								<text class="sr-label">测试上课提醒</text>
								<text class="sr-desc">立即发送一条测试通知验证权限</text>
							</view>
							<text class="sr-right">测试 ›</text>
						</view>

						<view class="setting-row" @click="onPinWidget">
							<view class="sr-left">
								<text class="sr-label">添加桌面课表小组件</text>
								<text class="sr-desc">一键添加到桌面（小米澎湃 OS 也在安卓小部件内）</text>
							</view>
							<text class="sr-right">添加 ›</text>
						</view>

						<view class="setting-row" @click="openSectionPicker">
							<view class="sr-left">
								<text class="sr-label">每日节数</text>
								<text class="sr-desc">上午 {{ morningSections }} · 下午 {{ afternoonSections }} · 晚上 {{ eveningSections }}</text>
							</view>
							<text class="sr-right">›</text>
						</view>

						<view class="setting-row" @click="openOverrideModal">
							<view class="sr-left">
								<text class="sr-label">调休与补课</text>
								<text class="sr-desc">{{ overrideCount > 0 ? `已设置 ${overrideCount} 条调休/停课规则（联动提醒与小组件）` : '按日期设置放假停课或按周几课表补课' }}</text>
							</view>
							<text class="sr-right">{{ overrideCount > 0 ? overrideCount + ' 条 ›' : '设置 ›' }}</text>
						</view>

						<view class="setting-row" @click="exportWeekScheduleImage">
							<view class="sr-left">
								<text class="sr-label">导出本周课表壁纸</text>
								<text class="sr-desc">生成第 {{ currentWeek }} 周高清课表图并保存到相册</text>
							</view>
							<text class="sr-right">导出 ›</text>
						</view>

						<view class="setting-row" @click="exportSemesterRecapImage">
							<view class="sr-left">
								<text class="sr-label">生成学期回顾长图</text>
								<text class="sr-desc">汇总本学期总课次、早课次数与最忙的一天</text>
							</view>
							<text class="sr-right">生成 ›</text>
						</view>

						<view class="setting-row" @click="onChooseCampusSchedule">
							<view class="sr-left">
								<text class="sr-label">校区作息</text>
								<text class="sr-desc">{{ detectedCampusName ? `教务识别：${detectedCampusName}（切换立即同步提醒与小组件）` : '两江校区默认 09:00，其他校区默认教务 08:30' }}</text>
							</view>
							<text class="sr-right">{{ campusScheduleLabel }} ›</text>
						</view>

						<view class="setting-row" @click="showTimeModal = true">
							<view class="sr-left">
								<text class="sr-label">上课时间表</text>
								<text class="sr-desc">自定义每节课的起止时间</text>
							</view>
							<text class="sr-right">›</text>
						</view>

						<picker mode="selector" :range="['周日', '周一']" @change="e => { weekStartDay = Number(e.detail.value); saveSettings() }" class="full-width-picker">
							<view class="setting-row no-border">
								<view class="sr-left">
									<text class="sr-label">每周起始日</text>
								</view>
								<text class="sr-right">{{ weekStartDay === 0 ? '周日' : '周一' }} ›</text>
							</view>
						</picker>
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 节数选择器 -->
		<view class="modal-overlay" v-if="showSectionPicker" @click="showSectionPicker = false">
			<view class="bottom-modal custom-picker-wrapper" @click.stop>
				<view class="picker-header">
					<text class="p-title">每日节数设置</text>
				</view>
				<view class="picker-columns-header">
					<text class="pch-item">上午</text>
					<text class="pch-item">下午</text>
					<text class="pch-item">晚上</text>
				</view>
				<picker-view :value="sectionPickerValue" @change="onSectionPickerChange" class="custom-picker-view" indicator-style="height: 44px;">
					<picker-view-column>
						<view class="p-item" v-for="n in 12" :key="'m'+n">{{ n }}</view>
					</picker-view-column>
					<picker-view-column>
						<view class="p-item" v-for="n in 12" :key="'a'+n">{{ n }}</view>
					</picker-view-column>
					<picker-view-column>
						<view class="p-item" v-for="n in 12" :key="'e'+n">{{ n }}</view>
					</picker-view-column>
				</picker-view>
				<view class="picker-footer">
					<view class="btn-cancel" @click="showSectionPicker = false">取消</view>
					<view class="btn-confirm" @click="confirmSectionPicker">确定</view>
				</view>
			</view>
		</view>

		<!-- 打铃时间弹窗 -->
		<view class="modal-overlay" v-if="showTimeModal" @click="showTimeModal = false">
			<view class="bottom-modal" @click.stop>
				<view class="modal-header">
					<text class="m-title">上课时间表</text>
					<text class="m-save" @click="saveCustomTimeSettings">完成</text>
				</view>
				<scroll-view scroll-y class="time-list">
					<view class="t-item" v-for="sec in totalSections" :key="'t'+sec">
						<text class="t-label">第 {{ sec }} 节</text>
						<input type="time" v-model="timeMap[sec].start" class="t-input" />
						<text class="t-split">–</text>
						<input type="time" v-model="timeMap[sec].end" class="t-input" />
					</view>
				</scroll-view>
			</view>
		</view>

		<!-- 课程详情与编辑弹窗 -->
		<view class="modal-overlay" v-if="showCourseModal" @click="closeCourseModal">
			<view class="bottom-modal" @click.stop>
				<view class="modal-header">
					<text class="m-title">课程详情</text>
					<text class="m-save" @click="saveCourseEdit">保存</text>
				</view>
				<view class="form-list" v-if="editingCourse">
					<view class="course-detail-info">
						<view class="info-tag">{{ getCourseTimeRange(editingCourse) }}</view>
						<view class="info-tag">{{ editingCourse.zcd }}</view>
					</view>

					<view class="f-item">
						<text class="f-label">课程名称</text>
						<input type="text" v-model="editingCourse.kcmc" class="f-input" />
					</view>
					<view class="flex-row">
						<view class="f-item half">
							<view class="f-label-row">
								<text class="f-label">教室</text>
								<text class="f-map-link" v-if="editingCourse.cdmc" @click="locateCourseOnMap">地图定位 ›</text>
							</view>
							<input type="text" v-model="editingCourse.cdmc" class="f-input" />
						</view>
						<view class="f-item half">
							<text class="f-label">教师</text>
							<input type="text" v-model="editingCourse.xm" class="f-input" />
						</view>
					</view>
					<view class="f-item">
						<text class="f-label">标识颜色</text>
						<view class="color-picker">
							<view
								v-for="color in colorPalette"
								:key="color"
								class="color-dot"
								:style="{ backgroundColor: color }"
								:class="{ 'color-selected': editingCourse.bgColor === color }"
								@click="editingCourse.bgColor = color"
							></view>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- 周次选择弹窗 -->
		<view class="modal-overlay" v-if="showWeekPicker" @click="showWeekPicker = false">
			<view class="bottom-modal" @click.stop>
				<view class="modal-header">
					<text class="m-title">选择周次</text>
					<text class="m-save" v-if="currentWeek !== realCurrentWeek" @click="viewWeek(realCurrentWeek); showWeekPicker = false">回到本周</text>
				</view>
				<view class="week-grid">
					<view
						class="week-chip"
						v-for="w in totalWeeks"
						:key="w"
						:class="{ 'active-week': currentWeek === w, 'real-week': realCurrentWeek === w && currentWeek !== w }"
						@click="viewWeek(w); showWeekPicker = false;"
					>
						<text class="week-chip-num">{{ w }}</text>
						<text class="week-chip-sub" v-if="realCurrentWeek === w">本周</text>
					</view>
				</view>
			</view>
		</view>
		<!-- 调休与补课弹窗 -->
		<view class="modal-overlay" v-if="showOverrideModal" @click="showOverrideModal = false">
			<view class="bottom-modal" @click.stop>
				<view class="modal-header">
					<text class="m-title">调休与补课</text>
					<text class="m-save" @click="showOverrideModal = false">完成</text>
				</view>
				<view class="ov-form">
					<picker mode="date" :value="overrideForm.date" @change="e => overrideForm.date = e.detail.value">
						<view class="ov-row">
							<text class="ov-label">目标日期</text>
							<text class="ov-val">{{ overrideForm.date }} ›</text>
						</view>
					</picker>
					<view class="ov-row">
						<text class="ov-label">调整方式</text>
						<view class="ov-seg">
							<text class="ov-seg-btn" :class="{ active: overrideForm.type === 'off' }" @click="overrideForm.type = 'off'">放假停课</text>
							<text class="ov-seg-btn" :class="{ active: overrideForm.type === 'swap' }" @click="overrideForm.type = 'swap'">按周几补课</text>
						</view>
					</view>
					<picker v-if="overrideForm.type === 'swap'" mode="selector" :range="['周一','周二','周三','周四','周五','周六','周日']" :value="overrideForm.sourceDay - 1" @change="e => overrideForm.sourceDay = Number(e.detail.value) + 1">
						<view class="ov-row">
							<text class="ov-label">套用哪天课表</text>
							<text class="ov-val">周{{ dayNamesMap[overrideForm.sourceDay] }} ›</text>
						</view>
					</picker>
					<view class="ov-row">
						<text class="ov-label">备注（可选）</text>
						<input class="ov-input" v-model="overrideForm.note" placeholder="如：国庆调休" placeholder-style="color:#9CA3AF" />
					</view>
					<view class="ov-add-btn" @click="saveOverrideRule">
						<text class="ov-add-text">保存该日规则</text>
					</view>
				</view>
				<scroll-view scroll-y class="ov-list" v-if="overrideList.length">
					<view class="ov-item" v-for="item in overrideList" :key="item.date">
						<view class="ov-item-left">
							<text class="ov-item-date">{{ item.date }}</text>
							<text class="ov-item-desc">{{ item.type === 'off' ? '放假停课' : `按周${dayNamesMap[item.sourceDay]}课表上课` }}{{ item.note ? ` · ${item.note}` : '' }}</text>
						</view>
						<text class="ov-item-del" @click="deleteOverrideRule(item.date)">删除</text>
					</view>
				</scroll-view>
				<view class="ov-empty" v-else>
					<text class="ov-empty-text">暂无调休规则，点击顶部任意日期列也可快速设置</text>
				</view>
			</view>
		</view>

		<!-- 离屏导出画布（周课表壁纸 & 学期回顾长图） -->
		<canvas
			canvas-id="scheduleExportCanvas"
			id="scheduleExportCanvas"
			class="offscreen-export-canvas"
			:style="{ width: exportCanvasW + 'px', height: exportCanvasH + 'px' }"
		></canvas>

		<FloatingTabBar current="schedule" />
	</view>
</template>

<script>
	import FloatingTabBar from '@/components/FloatingTabBar.vue';
	import { consumeTabTransition, hideNativeTabBarOnce } from '@/utils/tabTransition.js';
	import { getUmpFinalToken, getOfficialRedirectUrl, grabCookieFromWebview } from '@/utils/auth.js';
	import {
		isCourseReminderEnabled,
		requestPinScheduleWidget,
		scheduleCourseReminders,
		setCourseReminderEnabled,
		triggerTestCourseReminder
	} from '@/utils/courseReminder.js';
	import {
		CAMPUS_PRESETS,
		cloneTimeMap,
		syncCampusTimeMapIfNeeded
	} from '@/utils/campusSchedule.js';
	import {
		formatYMD,
		getScheduleOverrides,
		recordDiagError,
		removeDateOverride,
		resolveDayForDate,
		setDateOverride,
		validateSyncedCourses
	} from '@/utils/campusEnhance.js';

	export default {
		components: { FloatingTabBar },
		data() {
			return {
				isLoading: false,
				currentMonth: new Date().getMonth() + 1,
				swiperCurrent: 3,

				semesterStartDate: '2026-03-09',
				realCurrentWeek: 4,
				currentWeek: 4,

				totalWeeks: 20,
				showWeekend: true,
				showNotThisWeek: false,
				reminderEnabled: true,
				weekStartDay: 1,

				morningSections: 4,
				afternoonSections: 6,
				eveningSections: 4,

				sectionHeight: 58,
				breakHeight: 26,

				weekOptions: Array.from({ length: 30 }, (_, i) => i + 1),

				showSectionPicker: false,
				sectionPickerValue: [3, 5, 3],

				colorPalette: ['#3B82F6', '#0D9488', '#8B5CF6', '#EA580C', '#E11D48', '#059669', '#4F46E5', '#D97706', '#0284C7', '#475569'],
				customColors: {},
				nowTick: Date.now(),
				_nowTimer: null,

				campusKey: 'liangjiang',
				customTimeLocked: false,
				detectedCampusName: '',
				timeMap: cloneTimeMap('liangjiang'),

				displayCourses: [],

				showCourseModal: false,
				showSettingsModal: false,
				showTimeModal: false,
				showWeekPicker: false,
				showOverrideModal: false,
				scheduleOverrides: {},
				overrideForm: { date: formatYMD(new Date()), type: 'off', sourceDay: 1, note: '' },
				exportCanvasW: 375,
				exportCanvasH: 667,
				editingCourse: null
			};
		},
		computed: {
			totalSections() {
				return this.morningSections + this.afternoonSections + this.eveningSections;
			},
			campusScheduleLabel() {
				if (this.customTimeLocked && this.campusKey === 'custom') return '自定义';
				const preset = CAMPUS_PRESETS[this.campusKey] || CAMPUS_PRESETS.liangjiang;
				return preset.shortLabel;
			},
			overrideList() {
				return Object.keys(this.scheduleOverrides || {})
					.sort()
					.map((date) => ({ date, ...this.scheduleOverrides[date] }));
			},
			overrideCount() {
				return this.overrideList.length;
			},
			nowLineTop() {
				const d = new Date(this.nowTick);
				const mins = d.getHours() * 60 + d.getMinutes();
				const noonAfter = this.morningSections;
				const eveAfter = this.morningSections + this.afternoonSections;
				const toMin = (str) => {
					if (!str || str.indexOf(':') === -1) return -1;
					const [h, m] = str.split(':').map(Number);
					return h * 60 + m;
				};
				for (let sec = 1; sec <= this.totalSections; sec++) {
					const t = this.timeMap[sec];
					if (!t) continue;
					const s = toMin(t.start);
					const e = toMin(t.end);
					if (s < 0 || e < 0) continue;
					let baseTop = (sec - 1) * this.sectionHeight;
					if (sec > noonAfter && noonAfter > 0) baseTop += this.breakHeight;
					if (sec > eveAfter && eveAfter > 0) baseTop += this.breakHeight;
					if (mins >= s && mins <= e) {
						const ratio = e > s ? (mins - s) / (e - s) : 0;
						return Math.round(baseTop + ratio * this.sectionHeight);
					}
					if (sec < this.totalSections) {
						const nxt = this.timeMap[sec + 1];
						const ns = nxt ? toMin(nxt.start) : -1;
						if (ns > e && mins > e && mins < ns) {
							return Math.round(baseTop + this.sectionHeight);
						}
					}
				}
				return null;
			},
			gridHeight() {
				let h = this.totalSections * this.sectionHeight;
				if (this.morningSections > 0) h += this.breakHeight;
				if (this.afternoonSections > 0) h += this.breakHeight;
				return h;
			},
			dayNamesMap() { return { 0: '日', 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '日' }; },
			visualColumns() {
				const cols = this.weekStartDay === 0 ? [7, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 7];
				return this.showWeekend ? cols : cols.slice(0, 5);
			},
			allWeeksData() {
				const start = new Date(this.semesterStartDate.replace(/-/g, '/'));
				start.setHours(0, 0, 0, 0);
				const now = new Date();
				now.setHours(0, 0, 0, 0);

				const weeks = [];
				for (let w = 1; w <= this.totalWeeks; w++) {
					const weekStartOffset = (w - 1) * 7;
					const dates = [];
					let monthOfThisWeek = start.getMonth() + 1;

					for (let c = 0; c < this.visualColumns.length; c++) {
						const date = new Date(start.getTime() + (weekStartOffset + c) * 24 * 3600 * 1000);
						if (c === 0) monthOfThisWeek = date.getMonth() + 1;
						const ov = resolveDayForDate(date, this.scheduleOverrides);
						dates.push({
							dayName: this.dayNamesMap[this.visualColumns[c]],
							colDay: this.visualColumns[c],
							dateStr: `${date.getMonth() + 1}/${String(date.getDate()).padStart(2, '0')}`,
							fullDate: ov.dateStr,
							isToday: date.getTime() === now.getTime(),
							overrideBadge: ov.badge,
							isOff: ov.isOff,
							effectiveDayIndex: ov.effectiveDayIndex,
							isSwapped: ov.isSwapped
						});
					}

					const courses = [];
					dates.forEach((dInfo) => {
						if (dInfo.isOff) return;
						this.displayCourses.forEach((c) => {
							if (c.dayIndex !== dInfo.effectiveDayIndex) return;
							if (!this.showNotThisWeek && !this.isCourseActive(c.zcd, w)) return;
							courses.push(dInfo.isSwapped ? { ...c, dayIndex: dInfo.colDay, _swapped: true } : c);
						});
					});

					weeks.push({ week: w, month: monthOfThisWeek, dates, courses });
				}
				return weeks;
			}
		},
		watch: {
			currentWeek(newVal) {
				this.swiperCurrent = newVal - 1;
				if (this.allWeeksData[newVal - 1]) this.currentMonth = this.allWeeksData[newVal - 1].month;
			}
		},
		onShow() {
			hideNativeTabBarOnce();
			const trans = consumeTabTransition(1);
			try { uni.$emit('hz_tab_reset_schedule', trans); } catch (e) {}
			const syncScheduleMeta = () => {
				this.nowTick = Date.now();
				this.scheduleOverrides = getScheduleOverrides();
				const settings = uni.getStorageSync('scheduleSettings');
				if (settings) {
					if (settings.campusKey) this.campusKey = settings.campusKey;
					if (settings.customTimeLocked !== undefined) this.customTimeLocked = !!settings.customTimeLocked;
					if (settings.detectedCampusName) this.detectedCampusName = settings.detectedCampusName;
					if (settings.timeMap) Object.assign(this.timeMap, settings.timeMap);
				}
				if (this._nowTimer) clearInterval(this._nowTimer);
				this._nowTimer = setInterval(() => { this.nowTick = Date.now(); }, 60000);
			};
			if (this._showDeferTimer) clearTimeout(this._showDeferTimer);
			if (this._hasShownOnce && trans) {
				this._showDeferTimer = setTimeout(syncScheduleMeta, 220);
			} else {
				this._hasShownOnce = true;
				syncScheduleMeta();
			}
		},
		onHide() {
			try { uni.$emit('hz_tab_reset_schedule'); } catch (e) {}
			if (this._showDeferTimer) { clearTimeout(this._showDeferTimer); this._showDeferTimer = null; }
			if (this._nowTimer) { clearInterval(this._nowTimer); this._nowTimer = null; }
		},
		onUnload() {
			if (this._nowTimer) { clearInterval(this._nowTimer); this._nowTimer = null; }
		},
		onLoad() {
			const saved = uni.getStorageSync('myCourses');
			if (saved && saved.length > 0) {
				this.displayCourses = saved;
			} else {
				setTimeout(() => { this.fetchScheduleData(); }, 500);
			}

			const customC = uni.getStorageSync('customColors');
			if (customC) this.customColors = customC;

			const settings = uni.getStorageSync('scheduleSettings');
			if (settings) {
				this.semesterStartDate = settings.semesterStartDate || '2026-03-09';
				this.totalWeeks = Number(settings.totalWeeks) || 20;
				this.showWeekend = settings.showWeekend !== undefined ? settings.showWeekend : true;
				this.showNotThisWeek = settings.showNotThisWeek || false;
				this.weekStartDay = Number(settings.weekStartDay) || 1;
				this.morningSections = Number(settings.morningSections) || 4;
				this.afternoonSections = Number(settings.afternoonSections) || 6;
				this.eveningSections = Number(settings.eveningSections) || 4;
				this.campusKey = settings.campusKey || 'liangjiang';
				this.customTimeLocked = !!settings.customTimeLocked;
				this.detectedCampusName = settings.detectedCampusName || '';
				if (settings.timeMap) Object.assign(this.timeMap, settings.timeMap);
			}
			this.calcRealCurrentWeek();
			this.currentWeek = this.realCurrentWeek;
			this.swiperCurrent = this.currentWeek - 1;
			this.reminderEnabled = isCourseReminderEnabled();
			this.scheduleOverrides = getScheduleOverrides();
		},
		methods: {
			onToggleReminder(e) {
				const on = !!(e && e.detail && e.detail.value);
				this.reminderEnabled = on;
				setCourseReminderEnabled(on);
				uni.showToast({ title: on ? '已开启课前 30 分钟提醒' : '已关闭上课提醒', icon: 'none' });
			},
			onTestReminder() {
				const ok = triggerTestCourseReminder();
				uni.showToast({ title: ok ? '2 秒后弹出测试通知' : '仅支持在 App 端测试', icon: 'none' });
			},
			onPinWidget() {
				uni.showActionSheet({
					itemList: ['深色旗舰款（宣传片同款）', '浅色极简款（白底蓝字）'],
					success: (res) => {
						const style = res.tapIndex === 1 ? 'light' : 'dark';
						const ok = requestPinScheduleWidget(style);
						if (ok) {
							uni.showToast({ title: '请在系统弹窗确认添加到桌面', icon: 'none' });
						} else {
							uni.showModal({
								title: '添加到桌面（小米澎湃 OS）',
								content: '请在系统设置 → 应用管理 → 航职校园 → 权限管理中允许「桌面快捷方式」，再回来点一次即可直接弹出添加框。',
								showCancel: false,
								confirmText: '知道了'
							});
						}
					}
				});
			},
			openSectionPicker() {
				this.sectionPickerValue = [
					Math.max(0, this.morningSections - 1),
					Math.max(0, this.afternoonSections - 1),
					Math.max(0, this.eveningSections - 1)
				];
				this.showSectionPicker = true;
			},
			onSectionPickerChange(e) { this.sectionPickerValue = e.detail.value; },
			confirmSectionPicker() {
				this.morningSections = this.sectionPickerValue[0] + 1;
				this.afternoonSections = this.sectionPickerValue[1] + 1;
				this.eveningSections = this.sectionPickerValue[2] + 1;
				this.showSectionPicker = false;
				this.initTimeMap(this.totalSections);
				this.saveSettings();
			},

			openOverrideModal() {
				this.scheduleOverrides = getScheduleOverrides();
				this.overrideForm = { date: formatYMD(new Date()), type: 'off', sourceDay: 1, note: '' };
				this.showOverrideModal = true;
			},
			openOverrideForDate(dateStr) {
				if (!dateStr) return;
				this.scheduleOverrides = getScheduleOverrides();
				const cur = this.scheduleOverrides[dateStr];
				this.overrideForm = cur
					? { date: dateStr, type: cur.type || 'off', sourceDay: cur.sourceDay || 1, note: cur.note || '' }
					: { date: dateStr, type: 'off', sourceDay: 1, note: '' };
				this.showOverrideModal = true;
			},
			saveOverrideRule() {
				const { date, type, sourceDay, note } = this.overrideForm;
				if (!date) return;
				this.scheduleOverrides = setDateOverride(date, { type, sourceDay, note });
				scheduleCourseReminders();
				uni.showToast({ title: '调休规则已生效', icon: 'none' });
			},
			deleteOverrideRule(dateStr) {
				this.scheduleOverrides = removeDateOverride(dateStr);
				scheduleCourseReminders();
				uni.showToast({ title: '已删除该条规则', icon: 'none' });
			},

			exportWeekScheduleImage() {
				const weekData = this.allWeeksData[this.currentWeek - 1];
				if (!weekData) return uni.showToast({ title: '暂无可导出的课表数据', icon: 'none' });
				this.exportCanvasW = 375;
				this.exportCanvasH = 667;
				uni.showLoading({ title: '正在生成课表壁纸...', mask: true });
				this.$nextTick(() => {
					setTimeout(() => {
						const ctx = uni.createCanvasContext('scheduleExportCanvas', this);
						const W = 375, H = 667;
						ctx.setFillStyle('#F8FAFC');
						ctx.fillRect(0, 0, W, H);
						// 顶部标题栏
						ctx.setFillStyle('#111827');
						ctx.setFontSize(18);
						ctx.fillText(`航职校园 · 第 ${this.currentWeek} 周课表`, 18, 34);
						ctx.setFillStyle('#64748B');
						ctx.setFontSize(11);
						ctx.fillText(`${this.campusScheduleLabel} · ${this.currentMonth}月`, 18, 52);

						const leftW = 34;
						const topY = 66;
						const headerH = 30;
						const cols = weekData.dates.length || 5;
						const colW = (W - leftW - 10) / cols;
						const rows = Math.min(12, this.totalSections || 12);
						const rowH = (H - topY - headerH - 22) / rows;

						// 表头
						weekData.dates.forEach((d, idx) => {
							const x = leftW + idx * colW;
							ctx.setFillStyle(d.isToday ? '#111827' : '#334155');
							ctx.setFontSize(11);
							ctx.fillText(`周${d.dayName}${d.overrideBadge ? '·' + d.overrideBadge : ''}`, x + 4, topY + 13);
							ctx.setFillStyle('#94A3B8');
							ctx.setFontSize(9);
							ctx.fillText(d.dateStr, x + 4, topY + 25);
						});

						// 网格与节次
						for (let r = 0; r < rows; r++) {
							const y = topY + headerH + r * rowH;
							ctx.setStrokeStyle('#E2E8F0');
							ctx.setLineWidth(0.5);
							ctx.beginPath();
							ctx.moveTo(leftW, y);
							ctx.lineTo(W - 10, y);
							ctx.stroke();
							ctx.setFillStyle('#64748B');
							ctx.setFontSize(10);
							ctx.fillText(String(r + 1), 10, y + 14);
							const tm = this.timeMap[r + 1];
							if (tm && tm.start) {
								ctx.setFillStyle('#94A3B8');
								ctx.setFontSize(8);
								ctx.fillText(tm.start, 4, y + 25);
							}
						}

						// 课程块
						weekData.courses.forEach((c) => {
							const colIdx = this.visualColumns.indexOf(c.dayIndex);
							if (colIdx < 0) return;
							const sSec = Math.max(1, Number(c.startSection) || 1);
							if (sSec > rows) return;
							const span = Math.min(rows - sSec + 1, Math.max(1, Number(c.span) || 2));
							const x = leftW + colIdx * colW + 2;
							const y = topY + headerH + (sSec - 1) * rowH + 2;
							const cw = colW - 4;
							const ch = span * rowH - 4;
							ctx.setFillStyle(c.bgColor || '#3B82F6');
							ctx.fillRect(x, y, cw, ch);
							ctx.setFillStyle('#FFFFFF');
							ctx.setFontSize(9);
							const title = String(c.kcmc || '').slice(0, 10);
							ctx.fillText(title.slice(0, 5), x + 3, y + 13);
							if (title.length > 5) ctx.fillText(title.slice(5, 10), x + 3, y + 24);
							if (c.cdmc && ch >= 36) {
								ctx.setFontSize(8);
								ctx.fillText('@' + String(c.cdmc).slice(0, 7), x + 3, y + ch - 6);
							}
						});

						ctx.draw(false, () => {
							setTimeout(() => {
								uni.canvasToTempFilePath({
									canvasId: 'scheduleExportCanvas',
									destWidth: 1125,
									destHeight: 2001,
									success: (res) => {
										uni.saveImageToPhotosAlbum({
											filePath: res.tempFilePath,
											success: () => {
												uni.hideLoading();
												uni.showToast({ title: '已保存本周课表壁纸到相册', icon: 'none' });
											},
											fail: () => {
												uni.hideLoading();
												uni.previewImage({ urls: [res.tempFilePath] });
											}
										});
									},
									fail: () => {
										uni.hideLoading();
										uni.showToast({ title: '导出失败，请重试', icon: 'none' });
									}
								}, this);
							}, 220);
						});
					}, 120);
				});
			},

			exportSemesterRecapImage() {
				const list = this.displayCourses || [];
				if (!list.length) return uni.showToast({ title: '请先同步课表再生成回顾', icon: 'none' });
				// 统计学期数据
				const uniqueNames = new Set();
				let totalSessions = 0;
				let morningFirstCount = 0;
				const dayCounts = [0, 0, 0, 0, 0, 0, 0, 0];
				for (let w = 1; w <= this.totalWeeks; w++) {
					list.forEach((c) => {
						if (!this.isCourseActive(c.zcd, w)) return;
						uniqueNames.add(c.kcmc);
						totalSessions++;
						if (Number(c.startSection) === 1) morningFirstCount++;
						if (c.dayIndex >= 1 && c.dayIndex <= 7) dayCounts[c.dayIndex]++;
					});
				}
				let busiestDay = 1;
				for (let d = 2; d <= 7; d++) {
					if (dayCounts[d] > dayCounts[busiestDay]) busiestDay = d;
				}
				const userName = uni.getStorageSync('userName') || '航职同学';

				this.exportCanvasW = 375;
				this.exportCanvasH = 600;
				uni.showLoading({ title: '正在生成学期回顾...', mask: true });
				this.$nextTick(() => {
					setTimeout(() => {
						const ctx = uni.createCanvasContext('scheduleExportCanvas', this);
						const W = 375, H = 600;
						const grd = ctx.createLinearGradient(0, 0, 0, H);
						grd.addColorStop(0, '#0F172A');
						grd.addColorStop(1, '#1E293B');
						ctx.setFillStyle(grd);
						ctx.fillRect(0, 0, W, H);

						ctx.setFillStyle('#38BDF8');
						ctx.setFontSize(12);
						ctx.fillText('HANGZHI CAMPUS · SEMESTER RECAP', 26, 48);
						ctx.setFillStyle('#FFFFFF');
						ctx.setFontSize(26);
						ctx.fillText('我的本学期回顾', 26, 86);
						ctx.setFillStyle('#94A3B8');
						ctx.setFontSize(13);
						ctx.fillText(`${userName} · ${this.campusScheduleLabel} · 共 ${this.totalWeeks} 周`, 26, 112);

						const cards = [
							{ k: '本学期修读课程', v: `${uniqueNames.size} 门`, sub: '稳步积累每一份专业课' },
							{ k: '全学期累计上课', v: `${totalSessions} 次`, sub: `其中早一节（第1节）共 ${morningFirstCount} 次` },
							{ k: '每周最忙的一天', v: `星期${this.dayNamesMap[busiestDay]}`, sub: `全学期该天共排课 ${dayCounts[busiestDay]} 次` },
							{ k: '当前教学进度', v: `第 ${this.realCurrentWeek} / ${this.totalWeeks} 周`, sub: `开学日期 ${this.semesterStartDate}` }
						];
						cards.forEach((item, idx) => {
							const y = 144 + idx * 96;
							ctx.setFillStyle('rgba(255,255,255,0.08)');
							ctx.fillRect(24, y, W - 48, 82);
							ctx.setFillStyle('#94A3B8');
							ctx.setFontSize(12);
							ctx.fillText(item.k, 40, y + 26);
							ctx.setFillStyle('#FFFFFF');
							ctx.setFontSize(24);
							ctx.fillText(item.v, 40, y + 54);
							ctx.setFillStyle('#64748B');
							ctx.setFontSize(11);
							ctx.fillText(item.sub, 40, y + 72);
						});

						ctx.setFillStyle('#64748B');
						ctx.setFontSize(11);
						ctx.fillText('由「航职校园」本地生成 · 隐私数据不上传', 26, H - 24);

						ctx.draw(false, () => {
							setTimeout(() => {
								uni.canvasToTempFilePath({
									canvasId: 'scheduleExportCanvas',
									destWidth: 1125,
									destHeight: 1800,
									success: (res) => {
										uni.saveImageToPhotosAlbum({
											filePath: res.tempFilePath,
											success: () => {
												uni.hideLoading();
												uni.showToast({ title: '学期回顾长图已保存到相册', icon: 'none' });
											},
											fail: () => {
												uni.hideLoading();
												uni.previewImage({ urls: [res.tempFilePath] });
											}
										});
									},
									fail: () => {
										uni.hideLoading();
										uni.showToast({ title: '生成失败，请重试', icon: 'none' });
									}
								}, this);
							}, 220);
						});
					}, 120);
				});
			},

			onChooseCampusSchedule() {
				uni.showActionSheet({
					itemList: [
						'两江校区（09:00 上课，默认）',
						'其他校区 / 教务作息（08:30 上课）'
					],
					success: (res) => {
						const key = res.tapIndex === 1 ? 'other' : 'liangjiang';
						this.campusKey = key;
						this.customTimeLocked = true;
						this.timeMap = cloneTimeMap(key);
						this.saveSettings();
						scheduleCourseReminders();
						const label = (CAMPUS_PRESETS[key] || CAMPUS_PRESETS.liangjiang).label;
						uni.showToast({ title: `已切换为${label}`, icon: 'none' });
					}
				});
			},
			saveCustomTimeSettings() {
				this.campusKey = 'custom';
				this.customTimeLocked = true;
				this.saveSettings();
				scheduleCourseReminders();
				this.showTimeModal = false;
				uni.showToast({ title: '已保存自定义上课时间', icon: 'none' });
			},
			saveSettings() {
				const prev = uni.getStorageSync('scheduleSettings') || {};
				uni.setStorageSync('scheduleSettings', {
					...prev,
					semesterStartDate: this.semesterStartDate,
					totalWeeks: this.totalWeeks,
					showWeekend: this.showWeekend,
					showNotThisWeek: this.showNotThisWeek,
					weekStartDay: this.weekStartDay,
					morningSections: this.morningSections,
					afternoonSections: this.afternoonSections,
					eveningSections: this.eveningSections,
					campusKey: this.campusKey,
					customTimeLocked: this.customTimeLocked,
					detectedCampusName: this.detectedCampusName,
					timeMap: this.timeMap
				});
			},

			initTimeMap(sections) {
				for (let i = 1; i <= sections; i++) {
					if (!this.timeMap[i]) this.timeMap[i] = { start: '00:00', end: '00:00' };
				}
			},

			viewWeek(w) {
				this.currentWeek = w;
				this.swiperCurrent = w - 1;
			},

			onSwiperChange(e) {
				this.currentWeek = e.detail.current + 1;
				if (this.allWeeksData[e.detail.current]) {
					this.currentMonth = this.allWeeksData[e.detail.current].month;
				}
			},

			calcRealCurrentWeek() {
				const start = new Date(this.semesterStartDate.replace(/-/g, '/'));
				start.setHours(0, 0, 0, 0);
				const now = new Date();
				now.setHours(0, 0, 0, 0);
				const diffDays = Math.floor((now - start) / (24 * 3600 * 1000));
				const w = Math.floor(diffDays / 7) + 1;
				this.realCurrentWeek = Math.max(1, Math.min(w, this.totalWeeks));
			},

			onStartDateChange(e) {
				this.semesterStartDate = e.detail.value;
				this.calcRealCurrentWeek();
				this.currentWeek = this.realCurrentWeek;
				this.swiperCurrent = this.currentWeek - 1;
				this.saveSettings();
			},

			setRealCurrentWeek(newWeek) {
				const now = new Date();
				const start = new Date(now.getTime() - (newWeek - 1) * 7 * 24 * 3600 * 1000);
				const day = start.getDay() || 7;
				start.setDate(start.getDate() - day + 1);
				const y = start.getFullYear();
				const m = String(start.getMonth() + 1).padStart(2, '0');
				const d = String(start.getDate()).padStart(2, '0');
				this.semesterStartDate = `${y}-${m}-${d}`;
				this.calcRealCurrentWeek();
				this.currentWeek = this.realCurrentWeek;
				this.swiperCurrent = this.currentWeek - 1;
				this.saveSettings();
			},

			isCourseActive(zcd, checkWeek) {
				if (!zcd) return true;
				let active = false;
				const str = zcd.replace(/周/g, '');
				const parts = str.split(',');
				for (const p of parts) {
					const isDan = p.includes('单');
					const isShuang = p.includes('双');
					const range = p.replace(/[单双]/g, '').split('-');
					const start = parseInt(range[0]);
					const end = range.length > 1 ? parseInt(range[1]) : start;
					if (checkWeek >= start && checkWeek <= end) {
						if (isDan && checkWeek % 2 === 0) continue;
						if (isShuang && checkWeek % 2 !== 0) continue;
						active = true;
						break;
					}
				}
				return active;
			},

			getCourseStyle(course, daysCount, checkWeek) {
				if (!daysCount) return { display: 'none' };
				const colIndex = this.visualColumns.indexOf(course.dayIndex);
				const leftPercent = colIndex * (100 / daysCount);

				const noonBreakAfter = this.morningSections;
				const eveningBreakAfter = this.morningSections + this.afternoonSections;

				let topPx = (course.startSection - 1) * this.sectionHeight;
				if (course.startSection > noonBreakAfter && noonBreakAfter > 0) topPx += this.breakHeight;
				if (course.startSection > eveningBreakAfter && eveningBreakAfter > 0) topPx += this.breakHeight;

				let heightPx = course.span * this.sectionHeight;
				if (course.startSection <= noonBreakAfter && (course.startSection + course.span - 1) >= (noonBreakAfter + 1) && noonBreakAfter > 0) heightPx += this.breakHeight;
				if (course.startSection <= eveningBreakAfter && (course.startSection + course.span - 1) >= (eveningBreakAfter + 1) && eveningBreakAfter > 0) heightPx += this.breakHeight;

				const isActive = checkWeek ? this.isCourseActive(course.zcd, checkWeek) : true;
				const hex = course.bgColor || '#3B82F6';
				const r = parseInt(hex.slice(1, 3), 16) || 59;
				const g = parseInt(hex.slice(3, 5), 16) || 130;
				const b = parseInt(hex.slice(5, 7), 16) || 246;

				const darkText = `rgb(${Math.floor(r * 0.58)}, ${Math.floor(g * 0.58)}, ${Math.floor(b * 0.58)})`;

				if (!isActive) {
					return {
						left: `calc(42px + (100% - 42px) * ${leftPercent / 100} + 3px)`,
						width: `calc((100% - 42px) / ${daysCount} - 6px)`,
						top: topPx + 3 + 'px',
						height: heightPx - 6 + 'px',
						backgroundColor: '#F8FAFC',
						color: '#94A3B8',
						border: '1px dashed #CBD5E1',
						borderRadius: '10px'
					};
				}

				return {
					left: `calc(42px + (100% - 42px) * ${leftPercent / 100} + 3px)`,
					width: `calc((100% - 42px) / ${daysCount} - 6px)`,
					top: topPx + 3 + 'px',
					height: heightPx - 6 + 'px',
					background: `linear-gradient(155deg, rgba(${r}, ${g}, ${b}, 0.14) 0%, rgba(${r}, ${g}, ${b}, 0.07) 100%), #FFFFFF`,
					color: darkText,
					border: `1px solid rgba(${r}, ${g}, ${b}, 0.18)`,
					boxShadow: `0 2px 8px rgba(${r}, ${g}, ${b}, 0.06)`,
					borderRadius: '10px'
				};
			},

			getCourseTimeRange(course) {
				const startSec = course.startSection;
				const endSec = course.startSection + course.span - 1;
				const startTime = this.timeMap[startSec] ? this.timeMap[startSec].start : '';
				const endTime = this.timeMap[endSec] ? this.timeMap[endSec].end : '';
				return `第${startSec}-${endSec}节 · ${startTime} - ${endTime}`;
			},

			openCourseDetails(course) {
				this.editingCourse = JSON.parse(JSON.stringify(course));
				this.showCourseModal = true;
			},

			closeCourseModal() {
				this.showCourseModal = false;
				this.editingCourse = null;
			},

			locateCourseOnMap() {
				const room = String((this.editingCourse && this.editingCourse.cdmc) || '').trim();
				if (!room) return;
				this.closeCourseModal();
				uni.navigateTo({
					url: `/pages/campus-map/campus-map?query=${encodeURIComponent(room)}&from=${encodeURIComponent('课表')}`
				});
			},

			saveCourseEdit() {
				this.customColors[this.editingCourse.kcmc] = this.editingCourse.bgColor;
				uni.setStorageSync('customColors', this.customColors);

				this.displayCourses.forEach(c => {
					if (c.id === this.editingCourse.id) {
						c.kcmc = this.editingCourse.kcmc;
						c.cdmc = this.editingCourse.cdmc;
						c.xm = this.editingCourse.xm;
						c.zcd = this.editingCourse.zcd;
					}
					if (c.kcmc === this.editingCourse.kcmc) c.bgColor = this.editingCourse.bgColor;
				});
				uni.setStorageSync('myCourses', this.displayCourses);
				this.showCourseModal = false;
				uni.showToast({ title: '已保存', icon: 'success' });
			},

			processRawData(kbList) {
				if (!Array.isArray(kbList) || kbList.length === 0) return;

				const initialList = [];
				kbList.forEach(raw => {
					if (!raw.kcmc || !raw.xqj || !raw.jcs || !raw.zcd) return;
					const jcMatch = raw.jcs.match(/(\d+)-(\d+)/);
					const start = jcMatch ? parseInt(jcMatch[1]) : parseInt(raw.jcs);
					const end = jcMatch ? parseInt(jcMatch[2]) : start;
					if (isNaN(start) || isNaN(end)) return;

					initialList.push({
						kcmc: String(raw.kcmc).trim(),
						xm: raw.xm ? String(raw.xm).trim() : '',
						cdmc: raw.cdmc ? String(raw.cdmc).trim() : '',
						dayIndex: parseInt(raw.xqj),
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

				const finalProcessed = mergedList.map((item, index) => {
					let hash = 0;
					for (let i = 0; i < item.kcmc.length; i++) hash = item.kcmc.charCodeAt(i) + ((hash << 5) - hash);
					const colorIndex = Math.abs(hash) % this.colorPalette.length;
					const finalColor = this.customColors[item.kcmc] || this.colorPalette[colorIndex];

					return {
						id: 'c_' + index,
						kcmc: item.kcmc,
						cdmc: item.cdmc,
						xm: item.xm,
						zcd: item.zcd,
						dayIndex: item.dayIndex,
						startSection: item.startSection,
						span: item.endSection - item.startSection + 1,
						bgColor: finalColor
					};
				});

				this.displayCourses = finalProcessed;
				uni.setStorageSync('myCourses', finalProcessed);
				scheduleCourseReminders();
			},

			getUmpFinalToken(authToken) { return getUmpFinalToken(authToken); },
			getOfficialRedirectUrl(appCode) { return getOfficialRedirectUrl(appCode); },

			async fetchScheduleData() {
				if (this.isLoading) return;
				const freshAuthToken = uni.getStorageSync('authToken');
				const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 10; Mobile Safari/537.36)';

				if (!freshAuthToken) {
					return uni.showToast({ title: '请先登录', icon: 'none' });
				}

				this.isLoading = true;
				try {
					const jwLoginUrl = await this.getOfficialRedirectUrl('K5lL416');
					const jwCookie = await grabCookieFromWebview({
						url: jwLoginUrl,
						hosts: ['http://jw.cqepc.cn/jwglxt/', 'http://jw.cqepc.cn'],
						needles: ['JSESSIONID'],
						timeout: 18000,
						poll: 500,
						ua: GLOBAL_UA
					});

					const currentYear = new Date().getFullYear();
					const startYear = new Date().getMonth() + 1 < 8 ? currentYear - 1 : currentYear;
					const isSpring = new Date().getMonth() + 1 >= 2 && new Date().getMonth() + 1 <= 7;

					const terms = isSpring
						? [{ xnm: String(startYear), xqm: '12' }, { xnm: String(startYear), xqm: '2' }, { xnm: String(startYear), xqm: '3' }]
						: [{ xnm: String(startYear), xqm: '3' }, { xnm: String(startYear), xqm: '1' }];
					terms.push({ xnm: '', xqm: '' });

					let sData = null;
					let successTerm = null;

					for (const term of terms) {
						const res = await uni.request({
							url: 'http://jw.cqepc.cn/jwglxt/kbcx/xskbcx_cxXsKb.html?gnmkdm=N2151',
							method: 'POST',
							timeout: 12000,
							header: { 'Cookie': jwCookie, 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8', 'User-Agent': GLOBAL_UA },
							data: term
						});
						const d = res.data || (res[1] && res[1].data);
						if (typeof d === 'string' && d.includes('login.js')) throw new Error('登录态失效，请重试');
						if (d && d.kbList && d.kbList.length > 0) {
							sData = d;
							successTerm = term;
							break;
						}
					}

					if (sData && sData.kbList) {
						// 教务同步护盾：若返回课程异常骤减，弹窗二次确认避免误覆盖本地课表
						const guard = validateSyncedCourses(sData.kbList, this.displayCourses);
						let allowApply = true;
						if (!guard.ok && this.displayCourses.length > 0) {
							allowApply = await new Promise((resolve) => {
								uni.showModal({
									title: '教务同步护盾提示',
									content: `${guard.reason}。\n是否仍要用新数据覆盖本地课表？`,
									confirmText: '仍然覆盖',
									cancelText: '保留本地',
									success: (r) => resolve(!!r.confirm),
									fail: () => resolve(false)
								});
							});
						}
						if (allowApply) {
							this.processRawData(sData.kbList);
						}

						// 自动识别所属校区：两江校区默认 09:00，其他校区自动拉取教务后台作息(08:30)
						try {
							const campusRes = await syncCampusTimeMapIfNeeded({
								kbList: sData.kbList,
								jwCookie,
								term: successTerm,
								userAgent: GLOBAL_UA
							});
							if (campusRes && campusRes.detected && campusRes.detected.xqmc) {
								this.detectedCampusName = campusRes.detected.xqmc;
							}
							if (campusRes && campusRes.applied) {
								this.campusKey = campusRes.campusKey;
								this.timeMap = campusRes.timeMap;
							}
						} catch (e) {}

						try {
							if (successTerm && successTerm.xnm) {
								const dateRes = await uni.request({
									url: 'http://jw.cqepc.cn/jwglxt/kbcx/xskbcxZccx_cxZcByXnxq.html?gnmkdm=N2154',
									method: 'POST',
									timeout: 12000,
									header: { 'Cookie': jwCookie, 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8', 'User-Agent': GLOBAL_UA },
									data: successTerm
								});
								let dateData = dateRes.data || (dateRes[1] && dateRes[1].data);
								if (typeof dateData === 'string') dateData = JSON.parse(dateData);

								if (Array.isArray(dateData) && dateData.length > 0) {
									const firstWeekObj = dateData.find(item => String(item.zs) === '1' || String(item.zsmc) === '1') || dateData[0];
									let startDate = null;
									if (firstWeekObj.rq) {
										startDate = firstWeekObj.rq.split('/')[0];
									} else if (firstWeekObj.zcrq) {
										const match = firstWeekObj.zcrq.match(/(\d{4}-\d{2}-\d{2})/);
										if (match) startDate = match[1];
									} else if (firstWeekObj.ksrq) {
										const match = firstWeekObj.ksrq.match(/(\d{4}-\d{2}-\d{2})/);
										if (match) startDate = match[1];
									}

									if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
										const d = new Date(startDate.replace(/-/g, '/'));
										const day = d.getDay() || 7;
										d.setDate(d.getDate() - day + 1);
										const y = d.getFullYear();
										const m = String(d.getMonth() + 1).padStart(2, '0');
										const dd = String(d.getDate()).padStart(2, '0');
										this.semesterStartDate = `${y}-${m}-${dd}`;
										this.calcRealCurrentWeek();
										this.currentWeek = this.realCurrentWeek;
										this.swiperCurrent = this.currentWeek - 1;
										this.saveSettings();
									}
								}
							}
						} catch (e) {}

						uni.showToast({ title: '课表已同步', icon: 'success' });
					} else {
						throw new Error('暂无排课数据');
					}
				} catch (err) {
					const msg = (err && err.message) ? err.message : String(err);
					uni.showToast({ title: msg.length > 24 ? msg.slice(0, 24) + '…' : msg, icon: 'none' });
				} finally {
					this.isLoading = false;
				}
			}
		}
	};
</script>

<style scoped>
	.container {
		display: flex;
		flex-direction: column;
		height: 100vh;
		width: 100vw;
		background-color: #FFFFFF;
	}

	.status-bar-placeholder {
		width: 100%;
		height: var(--status-bar-height, 28px);
		background-color: #FFFFFF;
		flex-shrink: 0;
	}

	.top-bar {
		position: relative;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 12px 18px 10px;
		background-color: #FFFFFF;
		flex-shrink: 0;
	}

	.top-left {
		display: flex;
		align-items: baseline;
		gap: 2px;
	}

	.month-num {
		font-size: 24px;
		font-weight: 700;
		color: #1C1C1E;
		font-variant-numeric: tabular-nums;
	}

	.month-text {
		font-size: 12px;
		color: #8E8E93;
		font-weight: 500;
	}

	.top-center {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.week-title-pill {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 5px 12px;
		border-radius: 999px;
		background-color: #F5F6F8;
		transition: background-color 0.2s ease, transform 0.14s ease;
	}

	.week-title-pill:active {
		transform: scale(0.95);
	}

	.week-title-pill.is-other-week {
		background-color: #1A1A1A;
	}

	.week-title {
		font-size: 14px;
		font-weight: 700;
		color: #1A1A1A;
		font-variant-numeric: tabular-nums;
	}

	.week-title-pill.is-other-week .week-title {
		color: #FFFFFF;
	}

	.week-arrow {
		font-size: 11px;
		color: #8E8E93;
	}

	.week-title-pill.is-other-week .week-arrow {
		color: rgba(255, 255, 255, 0.72);
	}

	.not-current-tag {
		font-size: 10px;
		color: #DC2626;
		font-weight: 600;
		margin-top: 2px;
	}

	.top-right {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.nav-pill {
		height: 30px;
		padding: 0 10px;
		border-radius: 999px;
		background-color: transparent;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: background-color 0.15s ease, opacity 0.15s ease;
	}

	.nav-pill:active {
		background-color: #F3F4F6;
	}

	.nav-pill.disabled {
		opacity: 0.4;
	}

	.nav-pill-text {
		font-size: 13px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.schedule-swiper {
		flex: 1;
		width: 100%;
		height: 100%;
		background-color: #FFFFFF;
	}

	.swiper-page {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
	}

	.week-header {
		display: flex;
		flex-direction: row;
		width: 100%;
		background-color: #FFFFFF;
		padding: 6px 0 10px;
		border-bottom: 1px solid #EBEEF2;
		flex-shrink: 0;
	}

	.time-col-header {
		width: 42px;
		flex-shrink: 0;
	}

	.day-col {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
	}

	.day-name {
		font-size: 11px;
		color: #9AA1AE;
		font-weight: 500;
	}

	.day-date-pill {
		padding: 2px 7px;
		border-radius: 999px;
	}

	.day-date {
		font-size: 10px;
		color: #64748B;
		font-variant-numeric: tabular-nums;
	}

	.today .day-name {
		color: #1A1A1A;
		font-weight: 700;
	}

	.today .day-date-pill {
		background-color: #1A1A1A;
	}

	.today .day-date {
		color: #FFFFFF;
		font-weight: 600;
	}

	.dock-bottom-spacer {
		height: 98px;
	}

	.tab-scene-flex {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.schedule-scroll {
		flex: 1;
		height: 0;
		width: 100%;
	}

	.schedule-grid {
		position: relative;
		width: 100%;
	}

	.vertical-lines {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: row;
		pointer-events: none;
		z-index: 1;
	}

	.time-col-spacer {
		width: 42px;
		flex-shrink: 0;
		border-right: 1px solid #F1F5F9;
		box-sizing: border-box;
	}

	.v-line {
		flex: 1;
		border-right: 1px solid #F6F7F9;
		box-sizing: border-box;
	}

	.v-line-today {
		background-color: rgba(15, 23, 42, 0.024);
	}

	.bg-row {
		display: flex;
		flex-direction: row;
		width: 100%;
		box-sizing: border-box;
		position: relative;
		z-index: 2;
		border-bottom: 1px dashed #F1F3F6;
	}

	.time-col {
		width: 42px;
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		background-color: #FFFFFF;
		border-right: 1px solid #F3F4F6;
		box-sizing: border-box;
	}

	.section-num {
		font-size: 12px;
		font-weight: 700;
		color: #1A1A1A;
		margin-bottom: 2px;
		font-variant-numeric: tabular-nums;
	}

	.section-time {
		font-size: 9px;
		color: #94A3B8;
		font-variant-numeric: tabular-nums;
		line-height: 1.25;
	}

	.grid-line-horizontal {
		flex: 1;
	}

	.break-row {
		background-color: #FFFFFF;
		border-bottom: none;
	}

	.break-content {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 0 24px 0 66px;
	}

	.break-dash {
		flex: 1;
		height: 1px;
		background-color: #EEF0F4;
	}

	.break-text {
		font-size: 10px;
		color: #94A3B8;
		font-weight: 500;
		letter-spacing: 4px;
		text-indent: 4px;
	}

	.now-time-line {
		position: absolute;
		left: 42px;
		right: 0;
		height: 1.5px;
		background-color: rgba(220, 38, 38, 0.65);
		z-index: 8;
		pointer-events: none;
	}

	.now-time-dot {
		position: absolute;
		left: -3px;
		top: -2.5px;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: #DC2626;
		box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.18);
	}

	.empty-week-hint {
		position: absolute;
		top: 180px;
		left: 42px;
		right: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		z-index: 4;
		pointer-events: none;
	}

	.empty-week-title {
		font-size: 14px;
		font-weight: 600;
		color: #94A3B8;
	}

	.empty-week-sub {
		font-size: 11px;
		color: #CBD5E1;
	}

	.course-block {
		position: absolute;
		box-sizing: border-box;
		z-index: 5;
		overflow: hidden;
		transition: transform 0.14s ease, opacity 0.14s ease;
	}

	.course-block:active {
		transform: scale(0.96);
		opacity: 0.85;
	}

	.course-content {
		width: 100%;
		height: 100%;
		padding: 6px 5px;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		justify-content: flex-start;
		gap: 3px;
		overflow: hidden;
	}

	.c-name {
		font-size: 11px;
		font-weight: 700;
		color: inherit;
		line-height: 1.28;
		word-break: break-all;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.c-room,
	.c-teacher {
		font-size: 9px;
		color: inherit;
		opacity: 0.8;
		line-height: 1.2;
		word-break: break-all;
	}

	/* 设置全屏弹层 */
	.full-modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: #F6F7F9;
		z-index: 1000;
		display: flex;
		flex-direction: column;
	}

	.full-modal {
		display: flex;
		flex-direction: column;
		height: 100%;
	}

	.fm-header {
		flex-shrink: 0;
		padding: calc(var(--status-bar-height, 28px) + 12px) 16px 12px;
		background-color: #FFFFFF;
		display: flex;
		justify-content: space-between;
		align-items: center;
		border-bottom: 1px solid #F1F5F9;
	}

	.fm-back {
		font-size: 14px;
		color: #6B7280;
		font-weight: 500;
		width: 48px;
	}

	.fm-title {
		font-size: 16px;
		font-weight: 600;
		color: #111827;
	}

	.fm-placeholder {
		width: 48px;
	}

	.fm-content {
		flex: 1;
		height: 0;
		min-height: 0;
		padding: 12px 16px 64px;
		box-sizing: border-box;
	}

	.settings-group-title {
		font-size: 12px;
		color: #9CA3AF;
		margin: 4px 0 10px 4px;
		font-weight: 500;
	}

	.settings-group {
		background-color: #FFFFFF;
		border-radius: 16px;
		padding: 0 16px;
		border: 1px solid rgba(15, 23, 42, 0.04);
	}

	.full-width-picker {
		display: block;
		width: 100%;
	}

	.setting-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 15px 0;
		border-bottom: 1px solid #F3F4F6;
	}

	.no-border {
		border-bottom: none;
	}

	.sr-left {
		display: flex;
		flex-direction: column;
		gap: 3px;
		flex: 1;
	}

	.sr-label {
		font-size: 14px;
		font-weight: 500;
		color: #111827;
	}

	.sr-desc {
		font-size: 11px;
		color: #9CA3AF;
	}

	.sr-right {
		font-size: 13px;
		color: #6B7280;
		font-variant-numeric: tabular-nums;
	}

	/* 底部弹层 */
	.modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(15, 23, 42, 0.36);
		z-index: 1001;
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}

	.bottom-modal {
		width: 100%;
		background-color: #FFFFFF;
		border-radius: 24px 24px 0 0;
		padding: 22px 20px 36px;
		box-sizing: border-box;
	}

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 18px;
	}

	.m-title {
		font-size: 17px;
		font-weight: 700;
		color: #111827;
	}

	.m-save {
		font-size: 13px;
		color: #FFFFFF;
		font-weight: 600;
		padding: 6px 14px;
		background-color: #111827;
		border-radius: 10px;
	}

	.course-detail-info {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-bottom: 4px;
	}

	.info-tag {
		background-color: #F3F4F6;
		color: #374151;
		font-size: 12px;
		font-weight: 500;
		padding: 5px 10px;
		border-radius: 8px;
		font-variant-numeric: tabular-nums;
	}

	.form-list {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.f-item {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.f-label {
		font-size: 12px;
		color: #6B7280;
		font-weight: 500;
	}

	.f-label-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.f-map-link {
		font-size: 11.5px;
		font-weight: 700;
		color: #184A8C;
	}

	.f-input {
		height: 44px;
		background-color: #F6F7F9;
		border-radius: 12px;
		padding: 0 14px;
		font-size: 14px;
		color: #111827;
		border: 1px solid #E5E7EB;
	}

	.flex-row {
		display: flex;
		gap: 10px;
	}

	.half {
		flex: 1;
	}

	.color-picker {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		padding: 4px 0;
	}

	.color-dot {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		border: 2px solid transparent;
	}

	.color-selected {
		border-color: #111827;
		transform: scale(1.12);
	}

	.picker-header {
		text-align: center;
		margin-bottom: 14px;
	}

	.p-title {
		font-size: 16px;
		font-weight: 600;
		color: #111827;
	}

	.picker-columns-header {
		display: flex;
		padding: 0 24px;
		margin-bottom: 8px;
	}

	.pch-item {
		flex: 1;
		text-align: center;
		font-size: 12px;
		color: #9CA3AF;
	}

	.custom-picker-view {
		width: 100%;
		height: 180px;
		margin-bottom: 20px;
	}

	.p-item {
		line-height: 44px;
		text-align: center;
		font-size: 18px;
		color: #111827;
		font-weight: 600;
	}

	.picker-footer {
		display: flex;
		gap: 12px;
	}

	.btn-cancel,
	.btn-confirm {
		flex: 1;
		height: 44px;
		border-radius: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 14px;
		font-weight: 600;
	}

	.btn-cancel {
		background-color: #F3F4F6;
		color: #4B5563;
	}

	.btn-confirm {
		background-color: #111827;
		color: #FFFFFF;
	}

	.time-list {
		max-height: 48vh;
	}

	.t-item {
		display: flex;
		align-items: center;
		margin-bottom: 10px;
		background-color: #F6F7F9;
		padding: 8px 12px;
		border-radius: 10px;
	}

	.t-label {
		width: 58px;
		font-size: 13px;
		font-weight: 600;
		color: #374151;
	}

	.t-input {
		flex: 1;
		height: 34px;
		background-color: #FFFFFF;
		border-radius: 8px;
		text-align: center;
		font-size: 13px;
		color: #111827;
		border: 1px solid #E5E7EB;
	}

	.t-split {
		margin: 0 8px;
		color: #9CA3AF;
	}

	.week-grid {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 10px;
	}

	.week-chip {
		height: 48px;
		border-radius: 12px;
		background-color: #F6F7F9;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.week-chip-num {
		font-size: 15px;
		font-weight: 600;
		color: #1F2937;
		font-variant-numeric: tabular-nums;
	}

	.week-chip-sub {
		font-size: 9px;
		color: #1A1A1A;
		font-weight: 700;
	}

	.active-week {
		background-color: #1A1A1A;
	}

	.active-week .week-chip-num,
	.active-week .week-chip-sub {
		color: #FFFFFF;
	}

	.real-week {
		background-color: #FFFFFF;
		border: 1.5px solid #1A1A1A;
	}

	.day-name-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 2px;
	}

	.day-ov-badge {
		font-size: 9px;
		font-weight: 700;
		padding: 1px 3px;
		border-radius: 4px;
		line-height: 1.1;
	}

	.day-ov-badge.ov-off {
		background-color: #FEE2E2;
		color: #DC2626;
	}

	.day-ov-badge.ov-swap {
		background-color: #DBEAFE;
		color: #2563EB;
	}

	.ov-form {
		margin-top: 8px;
	}

	.ov-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 0;
		border-bottom: 1px solid #F1F5F9;
	}

	.ov-label {
		font-size: 14px;
		color: #374151;
		font-weight: 500;
	}

	.ov-val {
		font-size: 14px;
		color: #111827;
		font-weight: 600;
	}

	.ov-seg {
		display: flex;
		gap: 8px;
	}

	.ov-seg-btn {
		font-size: 12px;
		padding: 5px 10px;
		border-radius: 999px;
		background-color: #F3F4F6;
		color: #4B5563;
		font-weight: 600;
	}

	.ov-seg-btn.active {
		background-color: #111827;
		color: #FFFFFF;
	}

	.ov-input {
		flex: 1;
		text-align: right;
		font-size: 14px;
		color: #111827;
		margin-left: 12px;
	}

	.ov-add-btn {
		margin-top: 12px;
		height: 42px;
		border-radius: 12px;
		background-color: #111827;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.ov-add-text {
		font-size: 14px;
		font-weight: 600;
		color: #FFFFFF;
	}

	.ov-list {
		max-height: 180px;
		margin-top: 12px;
	}

	.ov-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 10px 0;
		border-bottom: 1px solid #F1F5F9;
	}

	.ov-item-left {
		display: flex;
		flex-direction: column;
	}

	.ov-item-date {
		font-size: 13px;
		font-weight: 700;
		color: #111827;
	}

	.ov-item-desc {
		margin-top: 2px;
		font-size: 12px;
		color: #6B7280;
	}

	.ov-item-del {
		font-size: 12px;
		color: #DC2626;
		font-weight: 600;
		padding: 4px 8px;
	}

	.ov-empty {
		padding: 16px 0 6px;
		text-align: center;
	}

	.ov-empty-text {
		font-size: 12px;
		color: #9CA3AF;
	}

	.offscreen-export-canvas {
		position: fixed;
		left: -9999px;
		top: -9999px;
		pointer-events: none;
	}
</style>
