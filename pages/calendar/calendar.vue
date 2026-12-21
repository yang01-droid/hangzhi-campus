<template>
	<view class="cal-page">
		<view class="status-bar"></view>

		<view class="nav-bar">
			<text class="nav-back" @tap="goBack">‹ 返回</text>
			<text class="nav-title">校历 · 考试 · 作息</text>
			<text class="nav-action" @tap="onRightAction">{{ mode === 'exam' ? (examLoading ? '同步中' : '同步') : '今天' }}</text>
		</view>

		<!-- 顶部三切换 -->
		<view class="seg-wrap">
			<view class="seg-box">
				<view class="seg-item" :class="{ active: mode === 'calendar' }" @tap="mode = 'calendar'">
					<text class="seg-text" :class="{ 'seg-text-active': mode === 'calendar' }">学期校历</text>
				</view>
				<view class="seg-item" :class="{ active: mode === 'exam' }" @tap="switchToExam">
					<text class="seg-text" :class="{ 'seg-text-active': mode === 'exam' }">
						考试安排{{ upcomingExamCount > 0 ? ('(' + upcomingExamCount + ')') : '' }}
					</text>
				</view>
				<view class="seg-item" :class="{ active: mode === 'timetable' }" @tap="mode = 'timetable'">
					<text class="seg-text" :class="{ 'seg-text-active': mode === 'timetable' }">作息时间</text>
				</view>
			</view>
		</view>

		<scroll-view scroll-y class="cal-scroll">
			<!-- 学期进度概览卡 -->
			<view class="hero-card">
				<view class="hero-top">
					<view>
						<text class="hero-k">当前教学周</text>
						<view class="hero-week-row">
							<text class="hero-week-num">第 {{ currentWeek }} 周</text>
							<text class="hero-week-total">/ 共 {{ totalWeeks }} 周</text>
						</view>
					</view>
					<view class="hero-right">
						<text class="hero-days-num">{{ remainDays }}</text>
						<text class="hero-days-lbl">距期末(天)</text>
					</view>
				</view>

				<view class="prog-track">
					<view class="prog-fill" :style="{ width: progressPct + '%' }"></view>
				</view>

				<view class="hero-meta">
					<text class="hero-meta-txt">开学 {{ semesterStartDate }}</text>
					<text class="hero-meta-txt">进度 {{ progressPct }}%</text>
					<text class="hero-meta-txt">期末 {{ semesterEndDate }}</text>
				</view>
			</view>

			<!-- 模式 1：学期校历 -->
			<view
				v-if="mode === 'calendar'"
				class="cal-body"
				@touchstart="onCalTouchStart"
				@touchmove="onCalTouchMove"
				@touchend="onCalTouchEnd"
			>
				<view class="month-nav">
					<text class="month-btn" @tap="shiftMonth(-1)">‹ 上月</text>
					<text class="month-label">{{ viewYear }} 年 {{ viewMonth }} 月</text>
					<text class="month-btn" @tap="shiftMonth(1)">下月 ›</text>
				</view>

				<view class="week-head">
					<text class="wh-cell wh-wk">周</text>
					<text class="wh-cell" v-for="w in ['一', '二', '三', '四', '五', '六', '日']" :key="w">{{ w }}</text>
				</view>

				<view class="cal-grid">
					<view class="cal-row" v-for="(row, rIdx) in calendarRows" :key="rIdx">
						<view class="wk-cell">
							<text class="wk-tag" v-if="row.weekNo > 0 && row.weekNo <= totalWeeks">W{{ row.weekNo }}</text>
							<text class="wk-tag wk-muted" v-else>休</text>
						</view>
						<view
							class="day-cell"
							v-for="cell in row.days"
							:key="cell.key"
							:class="{
								'day-other': !cell.inMonth,
								'day-today': cell.isToday,
								'day-exam': cell.hasExam && !cell.isToday,
								'day-weekend': cell.isWeekend && !cell.isToday && !cell.hasExam
							}"
							@tap="onSelectDay(cell)"
						>
							<text class="day-num" :class="{ 'day-num-today': cell.isToday, 'day-num-exam': cell.hasExam && !cell.isToday }">{{ cell.day }}</text>
							<text class="day-sub" v-if="cell.tag" :class="{ 'day-sub-today': cell.isToday, 'day-sub-exam': cell.hasExam && !cell.isToday }">{{ cell.tag }}</text>
						</view>
					</view>
				</view>

				<view class="sel-card" v-if="selectedCell">
					<view class="sel-top">
						<text class="sel-date">{{ selectedCell.dateStr }} · 星期{{ selectedCell.weekDayLabel }}</text>
						<text class="sel-info">
							{{ selectedCell.weekNo > 0 && selectedCell.weekNo <= totalWeeks ? ('第 ' + selectedCell.weekNo + ' 教学周') : '非教学周' }}
						</text>
					</view>
					<view class="sel-exams" v-if="selectedDayExams.length > 0">
						<view class="sel-exam-item" v-for="(ex, i) in selectedDayExams" :key="i">
							<text class="sel-exam-name">考 · {{ ex.kcmc }}</text>
							<text class="sel-exam-meta">{{ ex.kssj }} · {{ ex.cdmc || '考场待定' }}{{ ex.zwh ? (' · ' + ex.zwh + '号') : '' }}</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 模式 2：考试安排 -->
			<view v-else-if="mode === 'exam'" class="exam-body">
				<view class="exam-toolbar">
					<text class="exam-sync-meta">{{ examLastSync ? ('上次同步 ' + examLastSync) : '点击右上角「同步」拉取教务考试安排' }}</text>
					<text class="exam-web-link" @tap="openOfficialExamWeb">教务原页 ›</text>
				</view>

				<view v-if="examError" class="exam-err-card">
					<text class="exam-err-title">{{ examError }}</text>
					<text class="exam-err-sub">如果教务处尚未公布本学期考表或接口受限，可点下方免密进入教务原页查看。</text>
					<view class="exam-err-btn" @tap="openOfficialExamWeb">
						<text class="exam-err-btn-txt">免密打开教务原页 ›</text>
					</view>
				</view>

				<view v-else-if="examLoading && exams.length === 0" class="exam-empty">
					<text class="exam-empty-title">正在同步教务考试信息...</text>
					<text class="exam-empty-desc">首次同步需自动获取教务登录凭证，请稍候 3~5 秒</text>
				</view>

				<view v-else-if="exams.length === 0" class="exam-empty">
					<text class="exam-empty-title">暂无已公布的考试安排</text>
					<text class="exam-empty-desc">教务处公布考试时间地点后，点击右上角「同步」即可自动加载并标记到校历月历上。</text>
					<view class="exam-sync-btn" @tap="fetchExams(true)">
						<text class="exam-sync-btn-txt">{{ examLoading ? '同步中...' : '立即同步考试信息' }}</text>
					</view>
				</view>

				<view v-else class="exam-list">
					<view class="exam-card" v-for="(ex, idx) in sortedExams" :key="idx" :class="{ 'exam-past': ex.daysLeft !== null && ex.daysLeft < 0 }">
						<view class="exam-head">
							<text class="exam-name">{{ ex.kcmc }}</text>
							<text class="exam-badge" :class="ex.badgeClass">{{ ex.badgeText }}</text>
						</view>
						<view class="exam-detail-row">
							<text class="exam-detail-k">时间</text>
							<text class="exam-detail-v">{{ ex.kssj || '待公布' }}</text>
						</view>
						<view class="exam-detail-row">
							<text class="exam-detail-k">考场</text>
							<text class="exam-detail-v">{{ ex.cdmc || '待公布' }}{{ ex.xqmc ? (' · ' + ex.xqmc) : '' }}</text>
						</view>
						<view class="exam-detail-row" v-if="ex.zwh || ex.ksmc">
							<text class="exam-detail-k">详情</text>
							<text class="exam-detail-v">{{ ex.zwh ? ('座位号 ' + ex.zwh) : '' }}{{ (ex.zwh && ex.ksmc) ? ' · ' : '' }}{{ ex.ksmc || '' }}</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 模式 3：作息时间表 -->
			<view v-else class="tt-body">
				<view class="tt-status-banner">
					<view class="tt-dot"></view>
					<text class="tt-status-txt">{{ liveClassStatus }}</text>
				</view>

				<view class="tt-group" v-for="grp in timetableGroups" :key="grp.title">
					<text class="tt-group-title">{{ grp.title }}</text>
					<view class="tt-card">
						<view
							class="tt-row"
							v-for="(item, idx) in grp.items"
							:key="item.sec"
							:class="{ 'tt-row-active': item.isNow, 'tt-row-last': idx === grp.items.length - 1 }"
						>
							<view class="tt-left">
								<text class="tt-sec">第 {{ item.sec }} 节</text>
								<text class="tt-now-pill" v-if="item.isNow">进行中</text>
							</view>
							<text class="tt-time">{{ item.start }} — {{ item.end }}</text>
						</view>
					</view>
				</view>
			</view>

			<view class="bottom-pad"></view>
		</scroll-view>
	</view>
</template>

<script>
import { getOfficialRedirectUrl, grabCookieFromWebview, pickResData, parseMaybeJson, isDemoAccount } from '@/utils/auth.js';

const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';
const EXAM_CACHE_KEY = 'examScheduleCache';

const DEFAULT_TIME_MAP = {
	1: { start: '09:00', end: '09:40' },
	2: { start: '09:50', end: '10:30' },
	3: { start: '10:50', end: '11:30' },
	4: { start: '11:40', end: '12:20' },
	5: { start: '13:00', end: '13:40' },
	6: { start: '13:40', end: '13:50' },
	7: { start: '14:00', end: '14:40' },
	8: { start: '14:50', end: '15:30' },
	9: { start: '15:50', end: '16:30' },
	10: { start: '16:40', end: '17:20' },
	11: { start: '18:30', end: '19:10' },
	12: { start: '19:20', end: '20:00' },
	13: { start: '20:10', end: '20:50' },
	14: { start: '21:00', end: '21:40' }
};

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function fmtDate(d) {
	const p = (n) => (n < 10 ? '0' + n : '' + n);
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function toMinutes(hhmm) {
	if (!hhmm || hhmm.indexOf(':') === -1) return -1;
	const [h, m] = hhmm.split(':').map(Number);
	return h * 60 + m;
}

function extractExamDate(kssj) {
	const m = String(kssj || '').match(/(\d{4}-\d{2}-\d{2})/);
	return m ? m[1] : '';
}

export default {
	data() {
		const now = new Date();
		return {
			mode: 'calendar',
			semesterStartDate: '2026-03-09',
			totalWeeks: 20,
			timeMap: { ...DEFAULT_TIME_MAP },
			viewYear: now.getFullYear(),
			viewMonth: now.getMonth() + 1,
			selectedCell: null,
			nowMin: now.getHours() * 60 + now.getMinutes(),
			_timer: null,
			exams: [],
			examLastSync: '',
			examLoading: false,
			examError: '',
			jwCookie: ''
		};
	},
	computed: {
		startObj() {
			return new Date((this.semesterStartDate || '2026-03-09').replace(/-/g, '/') + ' 00:00:00');
		},
		endObj() {
			return new Date(this.startObj.getTime() + (this.totalWeeks * 7 - 1) * 86400000);
		},
		semesterEndDate() {
			return fmtDate(this.endObj);
		},
		currentWeek() {
			const diffDays = Math.floor((Date.now() - this.startObj.getTime()) / 86400000);
			const w = Math.floor(diffDays / 7) + 1;
			return Math.max(1, Math.min(this.totalWeeks, w));
		},
		remainDays() {
			const diff = Math.ceil((this.endObj.getTime() - Date.now()) / 86400000);
			return Math.max(0, diff);
		},
		progressPct() {
			const totalMs = Math.max(1, this.endObj.getTime() - this.startObj.getTime());
			const doneMs = Math.max(0, Math.min(totalMs, Date.now() - this.startObj.getTime()));
			return Math.round((doneMs / totalMs) * 100);
		},
		examDateMap() {
			const map = {};
			for (const ex of this.exams) {
				const d = extractExamDate(ex.kssj);
				if (!d) continue;
				if (!map[d]) map[d] = [];
				map[d].push(ex);
			}
			return map;
		},
		sortedExams() {
			const todayMidnight = new Date();
			todayMidnight.setHours(0, 0, 0, 0);
			const t0 = todayMidnight.getTime();
			return this.exams
				.map((ex) => {
					const dStr = extractExamDate(ex.kssj);
					let daysLeft = null;
					let badgeText = '待定';
					let badgeClass = 'badge-muted';
					if (dStr) {
						const target = new Date(dStr.replace(/-/g, '/') + ' 00:00:00').getTime();
						daysLeft = Math.round((target - t0) / 86400000);
						if (daysLeft === 0) {
							badgeText = '今天考试';
							badgeClass = 'badge-urgent';
						} else if (daysLeft > 0) {
							badgeText = `还有 ${daysLeft} 天`;
							badgeClass = daysLeft <= 7 ? 'badge-warn' : 'badge-soon';
						} else {
							badgeText = '已结束';
							badgeClass = 'badge-muted';
						}
					}
					return { ...ex, dStr, daysLeft, badgeText, badgeClass };
				})
				.sort((a, b) => {
					const av = a.daysLeft === null ? 9999 : (a.daysLeft < 0 ? 5000 - a.daysLeft : a.daysLeft);
					const bv = b.daysLeft === null ? 9999 : (b.daysLeft < 0 ? 5000 - b.daysLeft : b.daysLeft);
					return av - bv;
				});
		},
		upcomingExamCount() {
			return this.sortedExams.filter((e) => e.daysLeft !== null && e.daysLeft >= 0).length;
		},
		selectedDayExams() {
			if (!this.selectedCell) return [];
			return this.examDateMap[this.selectedCell.dateStr] || [];
		},
		calendarRows() {
			const first = new Date(this.viewYear, this.viewMonth - 1, 1);
			const offset = (first.getDay() + 6) % 7;
			const gridStart = new Date(this.viewYear, this.viewMonth - 1, 1 - offset);
			const todayStr = fmtDate(new Date());
			const startStr = fmtDate(this.startObj);
			const endStr = fmtDate(this.endObj);

			const rows = [];
			for (let r = 0; r < 6; r++) {
				const days = [];
				let rowWeekNo = 0;
				for (let c = 0; c < 7; c++) {
					const cur = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + r * 7 + c);
					const dateStr = fmtDate(cur);
					const diffDays = Math.floor((cur.getTime() - this.startObj.getTime()) / 86400000);
					const weekNo = diffDays >= 0 ? Math.floor(diffDays / 7) + 1 : 0;
					if (c === 0) rowWeekNo = weekNo;
					const hasExam = !!(this.examDateMap[dateStr] && this.examDateMap[dateStr].length);
					let tag = '';
					if (hasExam) tag = '考';
					else if (dateStr === startStr) tag = '开学';
					else if (dateStr === endStr) tag = '期末';
					else if (dateStr === todayStr) tag = '今';

					days.push({
						key: dateStr,
						dateStr,
						day: cur.getDate(),
						inMonth: cur.getMonth() + 1 === this.viewMonth,
						isToday: dateStr === todayStr,
						isWeekend: c >= 5,
						hasExam,
						weekNo,
						weekDayLabel: WEEK_LABELS[cur.getDay()],
						tag
					});
				}
				rows.push({ weekNo: rowWeekNo, days });
			}
			return rows;
		},
		timetableGroups() {
			const mk = (secs) =>
				secs.map((sec) => {
					const t = this.timeMap[sec] || DEFAULT_TIME_MAP[sec] || { start: '--:--', end: '--:--' };
					const s = toMinutes(t.start);
					const e = toMinutes(t.end);
					return {
						sec,
						start: t.start,
						end: t.end,
						isNow: s >= 0 && this.nowMin >= s && this.nowMin <= e
					};
				});
			return [
				{ title: '上午课程', items: mk([1, 2, 3, 4]) },
				{ title: '下午课程', items: mk([5, 6, 7, 8, 9, 10]) },
				{ title: '晚间课程', items: mk([11, 12, 13, 14]) }
			];
		},
		liveClassStatus() {
			for (let sec = 1; sec <= 14; sec++) {
				const t = this.timeMap[sec] || DEFAULT_TIME_MAP[sec];
				if (!t) continue;
				const s = toMinutes(t.start);
				const e = toMinutes(t.end);
				if (this.nowMin >= s && this.nowMin <= e) {
					return `正在进行第 ${sec} 节（${t.start}-${t.end}），距下课 ${e - this.nowMin} 分钟`;
				}
				if (this.nowMin < s) {
					const gap = s - this.nowMin;
					const h = Math.floor(gap / 60);
					const m = gap % 60;
					return `下一节：第 ${sec} 节（${t.start}），还有 ${h > 0 ? h + ' 小时 ' : ''}${m} 分钟`;
				}
			}
			return '今日全部课程时段已结束，注意休息';
		}
	},
	onLoad(options) {
		this.loadSettings();
		this.loadExamCache();
		if (options && options.tab && ['calendar', 'exam', 'timetable'].includes(options.tab)) {
			this.mode = options.tab;
			if (this.mode === 'exam' && this.exams.length === 0) {
				this.fetchExams(false);
			}
		}
		this._timer = setInterval(() => {
			const n = new Date();
			this.nowMin = n.getHours() * 60 + n.getMinutes();
		}, 30000);
	},
	onUnload() {
		if (this._timer) clearInterval(this._timer);
	},
	methods: {
		goBack() {
			uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
		},
		onRightAction() {
			if (this.mode === 'exam') {
				this.fetchExams(true);
			} else {
				this.jumpToToday();
			}
		},
		switchToExam() {
			this.mode = 'exam';
			if (this.exams.length === 0 && !this.examLoading) {
				this.fetchExams(false);
			}
		},
		loadSettings() {
			try {
				const s = uni.getStorageSync('scheduleSettings');
				if (s) {
					if (s.semesterStartDate) this.semesterStartDate = s.semesterStartDate;
					if (s.totalWeeks) this.totalWeeks = Number(s.totalWeeks) || 20;
					if (s.timeMap) this.timeMap = { ...DEFAULT_TIME_MAP, ...s.timeMap };
				}
			} catch (e) {}
		},
		loadExamCache() {
			try {
				const c = uni.getStorageSync(EXAM_CACHE_KEY);
				if (c && Array.isArray(c.items)) {
					this.exams = c.items;
					this.examLastSync = c.syncAt || '';
				}
			} catch (e) {}
		},
		async ensureJwCookie() {
			if (this.jwCookie) return this.jwCookie;
			const jwLoginUrl = await getOfficialRedirectUrl('K5lL416');
			const cookie = await grabCookieFromWebview({
				url: jwLoginUrl,
				hosts: ['http://jw.cqepc.cn/jwglxt/', 'http://jw.cqepc.cn'],
				needles: ['JSESSIONID'],
				timeout: 15000
			});
			this.jwCookie = cookie;
			return cookie;
		},
		async fetchExams(showToast = false) {
			if (this.examLoading) return;
			if (isDemoAccount()) {
				this.loadExamCache();
				if (showToast) uni.showToast({ title: '演示考试数据已刷新', icon: 'none' });
				return;
			}
			// #ifndef APP-PLUS
			this.examError = '考试信息同步仅支持在 App 端调用教务系统';
			return;
			// #endif
			this.examLoading = true;
			this.examError = '';
			try {
				const cookie = await this.ensureJwCookie();
				const now = new Date();
				const y = now.getFullYear();
				const m = now.getMonth() + 1;
				const startYear = m < 8 ? y - 1 : y;
				const terms = m < 8
					? [{ xnm: String(startYear), xqm: '12' }, { xnm: String(startYear), xqm: '3' }, { xnm: '', xqm: '' }]
					: [{ xnm: String(startYear), xqm: '3' }, { xnm: String(startYear), xqm: '12' }, { xnm: '', xqm: '' }];

				let items = null;
				for (const term of terms) {
					const body =
						`xnm=${term.xnm}&xqm=${term.xqm}&ksmcdmb_id=&kch=&kc=&ksrq=` +
						`&_search=false&queryModel.showCount=50&queryModel.currentPage=1&queryModel.sortName=&queryModel.sortOrder=asc`;
					const res = await uni.request({
						url: 'http://jw.cqepc.cn/jwglxt/kwgl/kscx_cxXsksxxIndex.html?doType=query&gnmkdm=N358105',
						method: 'POST',
						header: {
							'Cookie': cookie,
							'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
							'User-Agent': GLOBAL_UA
						},
						data: body,
						timeout: 12000
					});
					const parsed = parseMaybeJson(pickResData(res));
					if (parsed && Array.isArray(parsed.items)) {
						items = parsed.items.map((it) => ({
							kcmc: String(it.kcmc || '未命名课程'),
							kssj: String(it.kssj || ''),
							cdmc: String(it.cdmc || ''),
							zwh: String(it.zwh || ''),
							xqmc: String(it.xqmc || it.cdxqmc || ''),
							ksmc: String(it.ksmc || it.ksfs || '')
						}));
						if (items.length > 0) break;
					}
				}

				if (items === null) {
					this.jwCookie = '';
					this.examError = '教务系统未返回考试数据（请重试或打开教务原页查看）';
				} else {
					this.exams = items;
					const p = (n) => (n < 10 ? '0' + n : '' + n);
					const syncAt = `${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}`;
					this.examLastSync = syncAt;
					uni.setStorageSync(EXAM_CACHE_KEY, { items, syncAt });
					if (showToast) {
						uni.showToast({
							title: items.length > 0 ? `已同步 ${items.length} 门考试` : '教务暂未公布考试安排',
							icon: 'none'
						});
					}
				}
			} catch (err) {
				this.jwCookie = '';
				this.examError = (err && err.message) || '同步失败，请稍后重试';
			} finally {
				this.examLoading = false;
			}
		},
		async openOfficialExamWeb() {
			try {
				uni.showLoading({ title: '正在免密进入教务...', mask: true });
				const url = await getOfficialRedirectUrl('K5lL416');
				uni.hideLoading();
				uni.navigateTo({
					url: `/pages/webview/webview?url=${encodeURIComponent(url)}&title=${encodeURIComponent('教务系统 · 考试安排')}`
				});
			} catch (e) {
				uni.hideLoading();
				uni.showToast({ title: '打开教务失败，请稍后重试', icon: 'none' });
			}
		},
		onCalTouchStart(e) {
			const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
			if (!t) return;
			this._swipeStartX = t.clientX !== undefined ? t.clientX : t.pageX;
			this._swipeStartY = t.clientY !== undefined ? t.clientY : t.pageY;
			this._swipeStartAt = Date.now();
		},
		onCalTouchMove() {},
		onCalTouchEnd(e) {
			if (!this._swipeStartAt) return;
			const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
			if (!t) { this._swipeStartAt = 0; return; }
			const endX = t.clientX !== undefined ? t.clientX : t.pageX;
			const endY = t.clientY !== undefined ? t.clientY : t.pageY;
			const dx = endX - this._swipeStartX;
			const dy = endY - this._swipeStartY;
			const dt = Date.now() - this._swipeStartAt;
			this._swipeStartAt = 0;
			// 水平位移 >= 48px、明显大于垂直位移、且动作够快，才判定为翻月手势
			if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 700) {
				this.shiftMonth(dx < 0 ? 1 : -1);
			}
		},
		shiftMonth(delta) {
			const d = new Date(this.viewYear, this.viewMonth - 1 + delta, 1);
			this.viewYear = d.getFullYear();
			this.viewMonth = d.getMonth() + 1;
		},
		jumpToToday() {
			const n = new Date();
			this.viewYear = n.getFullYear();
			this.viewMonth = n.getMonth() + 1;
			this.selectedCell = null;
		},
		onSelectDay(cell) {
			this.selectedCell = cell;
		}
	}
};
</script>

<style scoped>
.cal-page {
	min-height: 100vh;
	background: #F8FAFC;
	display: flex;
	flex-direction: column;
}
.status-bar { height: var(--status-bar-height, 28px); background: #FFFFFF; }
.nav-bar {
	height: 46px;
	padding: 0 18px;
	background: #FFFFFF;
	display: flex;
	align-items: center;
	justify-content: space-between;
	border-bottom: 1px solid #F1F5F9;
}
.nav-back { width: 60px; font-size: 14px; font-weight: 500; color: #1A1A1A; }
.nav-title { font-size: 16px; font-weight: 700; color: #0F172A; }
.nav-action { width: 60px; text-align: right; font-size: 13px; font-weight: 600; color: #184A8C; }

.seg-wrap { padding: 18rpx 28rpx 10rpx; background: #FFFFFF; }
.seg-box { display: flex; background: #F1F5F9; border-radius: 18rpx; padding: 6rpx; }
.seg-item { flex: 1; height: 64rpx; border-radius: 14rpx; display: flex; align-items: center; justify-content: center; }
.seg-item.active { background: #FFFFFF; box-shadow: 0 4rpx 12rpx rgba(15, 23, 42, 0.06); }
.seg-text { font-size: 25rpx; font-weight: 500; color: #64748B; }
.seg-text-active { color: #0F172A; font-weight: 700; }

.cal-scroll { flex: 1; padding: 20rpx 28rpx 0; box-sizing: border-box; }

.hero-card {
	background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	border-radius: 26rpx;
	padding: 28rpx 30rpx;
	color: #FFFFFF;
	box-shadow: 0 12rpx 28rpx rgba(24, 74, 140, 0.22);
}
.hero-top { display: flex; align-items: flex-end; justify-content: space-between; }
.hero-k { font-size: 22rpx; color: rgba(255, 255, 255, 0.78); display: block; }
.hero-week-row { display: flex; align-items: baseline; gap: 10rpx; margin-top: 6rpx; }
.hero-week-num { font-size: 44rpx; font-weight: 700; color: #FFFFFF; }
.hero-week-total { font-size: 24rpx; color: rgba(255, 255, 255, 0.78); }
.hero-right { text-align: right; }
.hero-days-num { display: block; font-size: 40rpx; font-weight: 700; color: #FFFFFF; line-height: 1.1; }
.hero-days-lbl { font-size: 21rpx; color: rgba(255, 255, 255, 0.78); }
.prog-track { margin-top: 22rpx; height: 10rpx; background: rgba(255, 255, 255, 0.22); border-radius: 999rpx; overflow: hidden; }
.prog-fill { height: 100%; background: #FFFFFF; border-radius: 999rpx; }
.hero-meta { margin-top: 14rpx; display: flex; justify-content: space-between; }
.hero-meta-txt { font-size: 21rpx; color: rgba(255, 255, 255, 0.82); }

.cal-body { margin-top: 22rpx; background: #FFFFFF; border-radius: 26rpx; padding: 24rpx 18rpx 26rpx; border: 1px solid #EEF2F6; }
.month-nav { display: flex; align-items: center; justify-content: space-between; padding: 0 12rpx 20rpx; }
.month-btn { font-size: 25rpx; font-weight: 600; color: #184A8C; padding: 6rpx 10rpx; }
.month-label { font-size: 30rpx; font-weight: 700; color: #0F172A; }

.week-head { display: flex; padding-bottom: 12rpx; border-bottom: 1px solid #F1F5F9; }
.wh-cell { flex: 1; text-align: center; font-size: 22rpx; font-weight: 600; color: #94A3B8; }
.wh-wk { flex: 0.75; }

.cal-grid { margin-top: 8rpx; }
.cal-row { display: flex; align-items: center; padding: 6rpx 0; }
.wk-cell { flex: 0.75; display: flex; justify-content: center; }
.wk-tag { font-size: 20rpx; font-weight: 700; color: #184A8C; background: rgba(24, 74, 140, 0.08); padding: 4rpx 10rpx; border-radius: 8rpx; }
.wk-muted { color: #94A3B8; background: #F1F5F9; font-weight: 500; }

.day-cell { flex: 1; height: 76rpx; border-radius: 16rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.day-other { opacity: 0.28; }
.day-weekend .day-num { color: #64748B; }
.day-today { background: #184A8C; }
.day-exam { background: #FFF7ED; }
.day-num { font-size: 27rpx; font-weight: 600; color: #0F172A; line-height: 1.1; }
.day-num-today { color: #FFFFFF; }
.day-num-exam { color: #C2410C; font-weight: 700; }
.day-sub { font-size: 18rpx; color: #184A8C; margin-top: 2rpx; }
.day-sub-today { color: rgba(255, 255, 255, 0.9); }
.day-sub-exam { color: #EA580C; font-weight: 700; }

.sel-card { margin-top: 18rpx; padding: 18rpx 22rpx; border-radius: 16rpx; background: #F8FAFC; }
.sel-top { display: flex; justify-content: space-between; align-items: center; }
.sel-date { font-size: 25rpx; font-weight: 600; color: #0F172A; }
.sel-info { font-size: 23rpx; color: #184A8C; font-weight: 600; }
.sel-exams { margin-top: 14rpx; padding-top: 14rpx; border-top: 1px solid #E2E8F0; display: flex; flex-direction: column; gap: 10rpx; }
.sel-exam-name { display: block; font-size: 25rpx; font-weight: 700; color: #C2410C; }
.sel-exam-meta { display: block; font-size: 22rpx; color: #64748B; margin-top: 2rpx; }

/* 考试安排 */
.exam-body { margin-top: 20rpx; }
.exam-toolbar { display: flex; justify-content: space-between; align-items: center; padding: 0 6rpx 16rpx; }
.exam-sync-meta { font-size: 22rpx; color: #64748B; }
.exam-web-link { font-size: 23rpx; font-weight: 600; color: #184A8C; }

.exam-err-card { background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 22rpx; padding: 28rpx; text-align: center; }
.exam-err-title { display: block; font-size: 27rpx; font-weight: 700; color: #C2410C; }
.exam-err-sub { display: block; margin-top: 10rpx; font-size: 23rpx; color: #9A3412; line-height: 1.5; }
.exam-err-btn { margin: 22rpx auto 0; display: inline-flex; padding: 14rpx 32rpx; border-radius: 999rpx; background: #EA580C; }
.exam-err-btn-txt { font-size: 24rpx; font-weight: 600; color: #FFFFFF; }

.exam-empty { background: #FFFFFF; border-radius: 22rpx; padding: 64rpx 36rpx; text-align: center; border: 1px solid #EEF2F6; }
.exam-empty-title { display: block; font-size: 30rpx; font-weight: 600; color: #334155; }
.exam-empty-desc { display: block; margin-top: 12rpx; font-size: 24rpx; color: #94A3B8; line-height: 1.6; }
.exam-sync-btn { margin: 28rpx auto 0; display: inline-flex; padding: 16rpx 40rpx; border-radius: 999rpx; background: #184A8C; }
.exam-sync-btn-txt { font-size: 25rpx; font-weight: 600; color: #FFFFFF; }

.exam-list { display: flex; flex-direction: column; gap: 18rpx; }
.exam-card { background: #FFFFFF; border-radius: 22rpx; padding: 24rpx 26rpx; border: 1px solid #EEF2F6; }
.exam-past { opacity: 0.6; }
.exam-head { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 14rpx; }
.exam-name { font-size: 30rpx; font-weight: 700; color: #0F172A; flex: 1; }
.exam-badge { font-size: 21rpx; font-weight: 700; padding: 6rpx 16rpx; border-radius: 999rpx; flex-shrink: 0; }
.badge-urgent { background: #FEF2F2; color: #DC2626; }
.badge-warn { background: #FFF7ED; color: #EA580C; }
.badge-soon { background: rgba(24, 74, 140, 0.1); color: #184A8C; }
.badge-muted { background: #F1F5F9; color: #64748B; }
.exam-detail-row { display: flex; align-items: baseline; gap: 16rpx; margin-top: 8rpx; }
.exam-detail-k { font-size: 23rpx; color: #94A3B8; width: 64rpx; flex-shrink: 0; }
.exam-detail-v { font-size: 25rpx; color: #334155; flex: 1; }

/* 作息时间 */
.tt-body { margin-top: 22rpx; }
.tt-status-banner { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 20rpx; padding: 20rpx 24rpx; display: flex; align-items: center; gap: 14rpx; margin-bottom: 22rpx; }
.tt-dot { width: 14rpx; height: 14rpx; border-radius: 50%; background: #10B981; flex-shrink: 0; }
.tt-status-txt { font-size: 25rpx; font-weight: 600; color: #0F172A; }

.tt-group { margin-bottom: 24rpx; }
.tt-group-title { display: block; font-size: 24rpx; font-weight: 600; color: #64748B; margin: 0 0 12rpx 8rpx; }
.tt-card { background: #FFFFFF; border-radius: 22rpx; padding: 4rpx 26rpx; border: 1px solid #EEF2F6; }
.tt-row { display: flex; align-items: center; justify-content: space-between; padding: 22rpx 0; border-bottom: 1px solid #F1F5F9; }
.tt-row-last { border-bottom: none; }
.tt-row-active .tt-sec, .tt-row-active .tt-time { color: #184A8C; font-weight: 700; }
.tt-left { display: flex; align-items: center; gap: 12rpx; }
.tt-sec { font-size: 28rpx; font-weight: 600; color: #0F172A; }
.tt-now-pill { font-size: 20rpx; font-weight: 600; color: #059669; background: #ECFDF5; padding: 4rpx 14rpx; border-radius: 999rpx; }
.tt-time { font-size: 27rpx; color: #475569; font-variant-numeric: tabular-nums; }
.bottom-pad { height: 60rpx; }
</style>
