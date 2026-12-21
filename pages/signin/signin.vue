<template>
	<view class="signin-page">
		<view class="status-bar"></view>

		<!-- 顶部极简导航栏 -->
		<view class="top-bar">
			<view class="back-btn" @click="goBack">
				<text class="back-icon">‹</text>
			</view>
			<view class="bar-center">
				<text class="bar-title">智慧职教</text>
				<view class="bar-switch" @click="goToChaoxing">
					<text class="bar-switch-text">⇄ 学习通</text>
				</view>
			</view>
			<view class="bar-right" @click="handleLogout" v-if="token && !isDemo">
				<text class="bar-right-text">切换账号</text>
			</view>
			<view class="bar-right" @click="openOfficialPortal" v-else>
				<text class="bar-right-text">官网</text>
			</view>
		</view>

		<!-- 未登录：黑白极简引导 -->
		<view class="auth-wrap" v-if="!token && !isDemo">
			<text class="auth-title">连接智慧职教</text>
			<text class="auth-sub">
				登录你的智慧职教 / 职教云账号（www.icve.com.cn 与 zjy2.icve.com.cn 账号互通），即可在这里一站式完成课堂签到、查看待交作业、考试与课程学分进度。
			</text>

			<button class="primary-pill" hover-class="btn-hover" @click="openOfficialLoginWebview">
				登录智慧职教
			</button>
			<text class="auth-hint">将打开智慧职教官方登录页，登录成功后自动返回本页</text>
		</view>

		<!-- 已登录：四页签控制台 -->
		<view class="main-wrap" v-else>
			<!-- 4 页签切换 -->
			<view class="seg-box">
				<view class="seg-item" :class="{ active: activeTab === 'sign' }" @click="switchTab('sign')">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'sign' }">签到</text>
				</view>
				<view class="seg-item" :class="{ active: activeTab === 'homework' }" @click="switchTab('homework')">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'homework' }">作业</text>
				</view>
				<view class="seg-item" :class="{ active: activeTab === 'exam' }" @click="switchTab('exam')">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'exam' }">考试</text>
				</view>
				<view class="seg-item" :class="{ active: activeTab === 'credit' }" @click="switchTab('credit')">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'credit' }">学分</text>
				</view>
			</view>

			<!-- 页签 1：签到 -->
			<view v-if="activeTab === 'sign'">
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">智慧职教 · {{ weekRange || '本周课堂' }}</text>
						<view class="summary-val-row">
							<text class="summary-num" :class="{ 'num-pending': pendingSignCount > 0 }">{{ pendingSignCount }}</text>
							<text class="summary-unit">项待签到</text>
						</view>
					</view>
					<view class="summary-actions">
						<text class="action-link" @click="refreshAll(true)">{{ isLoading ? '同步中...' : '刷新' }}</text>
						<view class="scan-pill" @click="handleScanQrSign">
							<text class="scan-pill-text">扫码签到</text>
						</view>
					</view>
				</view>

				<view class="section-head">
					<text class="section-title">本周签到活动</text>
					<text class="section-meta">共 {{ signs.length }} 项</text>
				</view>

				<view class="empty-box" v-if="isLoading && !signs.length">
					<text class="empty-text">正在拉取本周课堂签到...</text>
				</view>
				<view class="empty-box" v-else-if="!signs.length">
					<text class="empty-text">本周暂未检测到老师发起的签到活动</text>
					<text class="empty-sub">老师发起签到后点击「刷新」即可查看</text>
				</view>

				<view class="sign-list" v-else>
					<view
						class="sign-card"
						v-for="item in signs"
						:key="item.activityId + '_' + item.teachId"
						:class="{ 'is-done': item.signed }"
					>
						<view class="sc-left">
							<view class="sc-title-row">
								<text class="sc-course">{{ item.courseName }}</text>
								<text class="sc-type">{{ item.typeLabel }}</text>
							</view>
							<text class="sc-meta">{{ item.title }} · {{ formatTime(item.createTime) }}</text>
						</view>

						<view class="sc-right">
							<text class="done-badge" v-if="item.signed">已签到</text>
							<view class="sign-btn" v-else @click="onTapSignItem(item)">
								<text class="sign-btn-text">{{ item.signType === '3' ? '去扫码' : '立即签到' }}</text>
							</view>
						</view>
					</view>
				</view>

				<view class="class-section" v-if="classes.length">
					<text class="section-title">本周已同步课堂（{{ classes.length }}）</text>
					<view class="class-row" v-for="(c, idx) in classes" :key="c.teachId" :class="{ 'no-border': idx === classes.length - 1 }">
						<view class="cr-left">
							<text class="cr-name">{{ c.courseName }}</text>
							<text class="cr-time">{{ formatTime(c.teachTime) }}</text>
						</view>
						<text class="cr-count">{{ c.signCount > 0 ? c.signCount + ' 次签到' : '暂无签到' }}</text>
					</view>
				</view>
			</view>

			<!-- 页签 2：作业 -->
			<view v-else-if="activeTab === 'homework'">
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">智慧职教 · 课程作业</text>
						<view class="summary-val-row">
							<text class="summary-num" :class="{ 'num-pending': pendingHwCount > 0 }">{{ pendingHwCount }}</text>
							<text class="summary-unit">项待提交</text>
						</view>
					</view>
					<view class="summary-actions">
						<text class="action-link" @click="refreshAll(true)">{{ isLoading ? '同步中...' : '刷新' }}</text>
						<view class="scan-pill" @click="openOfficialPortal">
							<text class="scan-pill-text">去官网作答</text>
						</view>
					</view>
				</view>

				<view class="empty-box" v-if="isLoading && !homeworks.length">
					<text class="empty-text">正在同步作业列表...</text>
				</view>
				<view class="empty-box" v-else-if="!homeworks.length">
					<text class="empty-text">暂未读取到课程作业</text>
					<text class="empty-sub">可点右上角「去官网作答」直接进入职教云查看</text>
				</view>

				<view class="sign-list" v-else>
					<view class="sign-card" v-for="hw in homeworks" :key="hw.id" :class="{ 'is-done': hw.done }" @click="openOfficialPortal">
						<view class="sc-left">
							<view class="sc-title-row">
								<text class="sc-course">{{ hw.title }}</text>
							</view>
							<text class="sc-meta">{{ hw.courseName }} · 截止 {{ formatTime(hw.endTime) }}</text>
						</view>
						<view class="sc-right">
							<text class="score-badge" v-if="hw.score">{{ hw.score }}分</text>
							<text class="done-badge" v-else-if="hw.done">{{ hw.statusLabel }}</text>
							<text class="todo-badge" v-else>{{ hw.statusLabel }}</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 页签 3：考试 -->
			<view v-else-if="activeTab === 'exam'">
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">智慧职教 · 在线考试</text>
						<view class="summary-val-row">
							<text class="summary-num" :class="{ 'num-pending': pendingExamCount > 0 }">{{ pendingExamCount }}</text>
							<text class="summary-unit">场待完成</text>
						</view>
					</view>
					<view class="summary-actions">
						<text class="action-link" @click="refreshAll(true)">{{ isLoading ? '同步中...' : '刷新' }}</text>
						<view class="scan-pill" @click="openOfficialPortal">
							<text class="scan-pill-text">官网考场</text>
						</view>
					</view>
				</view>

				<view class="empty-box" v-if="isLoading && !exams.length">
					<text class="empty-text">正在同步考试安排...</text>
				</view>
				<view class="empty-box" v-else-if="!exams.length">
					<text class="empty-text">暂无在线考试记录</text>
					<text class="empty-sub">老师发布考试后会在这里显示时间与成绩</text>
				</view>

				<view class="sign-list" v-else>
					<view class="sign-card" v-for="ex in exams" :key="ex.id" :class="{ 'is-done': ex.done }" @click="openOfficialPortal">
						<view class="sc-left">
							<view class="sc-title-row">
								<text class="sc-course">{{ ex.title }}</text>
							</view>
							<text class="sc-meta">{{ ex.courseName }} · 截止 {{ formatTime(ex.endTime) }}</text>
						</view>
						<view class="sc-right">
							<text class="score-badge" v-if="ex.score">{{ ex.score }}分</text>
							<text class="done-badge" v-else-if="ex.done">{{ ex.statusLabel }}</text>
							<text class="todo-badge" v-else>{{ ex.statusLabel }}</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 页签 4：学分与课程进度 -->
			<view v-else>
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">智慧职教 · 在修课程学分</text>
						<view class="summary-val-row">
							<text class="summary-num">{{ totalCredits }}</text>
							<text class="summary-unit">学分 · 均进度 {{ avgProcess }}%</text>
						</view>
					</view>
					<view class="summary-actions">
						<text class="action-link" @click="refreshAll(true)">{{ isLoading ? '同步中...' : '刷新' }}</text>
					</view>
				</view>

				<view class="empty-box" v-if="isLoading && !courses.length">
					<text class="empty-text">正在同步课程与学分...</text>
				</view>
				<view class="empty-box" v-else-if="!courses.length">
					<text class="empty-text">暂未获取到课程列表</text>
					<text class="empty-sub">点击「刷新」重试或点右上角「官网」查看</text>
				</view>

				<view class="sign-list" v-else>
					<view class="course-card" v-for="c in courses" :key="c.courseId + '_' + c.classId">
						<view class="cc-top">
							<text class="sc-course">{{ c.courseName }}</text>
							<text class="credit-pill">{{ c.credit }} 学分</text>
						</view>
						<view class="cc-mid">
							<text class="sc-meta">{{ c.teacherName || '任课教师' }}{{ c.termName ? ' · ' + c.termName : '' }}</text>
							<text class="cc-score" v-if="c.score">成绩 {{ c.score }}</text>
						</view>
						<view class="prog-row">
							<view class="prog-track">
								<view class="prog-fill" :style="{ width: c.process + '%' }"></view>
							</view>
							<text class="prog-txt">{{ c.process }}%</text>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- 手势签到九宫格弹窗 -->
		<view class="modal-mask" v-if="gestureTarget" @click="closeGestureModal">
			<view class="modal-card" @click.stop>
				<text class="mc-title">手势签到</text>
				<text class="mc-sub">按老师公布的手势顺序依次点击圆点（{{ gestureTarget.courseName }}）</text>

				<view class="gesture-grid">
					<view
						class="g-dot"
						v-for="n in 9"
						:key="n"
						:class="{ selected: gestureSeq.includes(n - 1) }"
						@click="tapGestureDot(n - 1)"
					>
						<text class="g-dot-text" :class="{ selected: gestureSeq.includes(n - 1) }">
							{{ gestureSeq.includes(n - 1) ? gestureSeq.indexOf(n - 1) + 1 : n }}
						</text>
					</view>
				</view>

				<view class="mc-actions">
					<view class="mc-btn-cancel" @click="gestureSeq = []">
						<text class="mc-btn-cancel-text">重置</text>
					</view>
					<view class="mc-btn-confirm" @click="submitGestureSign">
						<text class="mc-btn-confirm-text">确认签到</text>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import { isDemoAccount } from '@/utils/auth.js';
	import { scanQrWithOptions } from '@/utils/qrScan.js';
	import {
		clearIcveToken,
		getDemoIcveData,
		getSavedIcveToken,
		icveFetchExams,
		icveFetchHomeworks,
		icveFetchMyCourses,
		icveFetchWeekSignOverview,
		icveSubmitSign,
		icveVerifyQrSign,
		saveIcveToken
	} from '@/utils/icveSign.js';

	export default {
		data() {
			return {
				activeTab: 'sign',
				token: '',
				isDemo: false,
				weekRange: '',
				classes: [],
				signs: [],
				homeworks: [],
				exams: [],
				courses: [],
				isLoading: false,
				gestureTarget: null,
				gestureSeq: [],
				_loginWv: null,
				_cookieTimer: null
			};
		},
		computed: {
			pendingSignCount() {
				return this.signs.filter((s) => !s.signed).length;
			},
			pendingHwCount() {
				return this.homeworks.filter((h) => !h.done).length;
			},
			pendingExamCount() {
				return this.exams.filter((e) => !e.done).length;
			},
			totalCredits() {
				let sum = 0;
				this.courses.forEach((c) => {
					const n = parseFloat(c.credit);
					if (isFinite(n)) sum += n;
				});
				return sum > 0 ? sum.toFixed(1) : '--';
			},
			avgProcess() {
				if (!this.courses.length) return 0;
				const sum = this.courses.reduce((acc, c) => acc + (Number(c.process) || 0), 0);
				return Math.round(sum / this.courses.length);
			}
		},
		onShow() {
			this.isDemo = isDemoAccount();
			if (this.isDemo) {
				const d = getDemoIcveData();
				this.weekRange = d.weekRange;
				this.classes = d.classes;
				this.signs = d.signs;
				this.homeworks = d.homeworks;
				this.exams = d.exams;
				this.courses = d.courses;
				return;
			}
			this.token = getSavedIcveToken();
			if (this.token) {
				this.refreshAll(false);
			}
		},
		onUnload() {
			this.cleanupLoginWebview();
		},
		methods: {
			goToChaoxing() {
				uni.navigateTo({ url: '/pages/chaoxing/chaoxing' });
			},
			goBack() {
				this.cleanupLoginWebview();
				uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
			},
			switchTab(t) {
				this.activeTab = t;
			},
			openOfficialPortal() {
				const targetUrl = 'https://www.icve.com.cn/';
				// #ifdef APP-PLUS
				uni.showActionSheet({
					itemList: ['在应用内打开智慧职教官网', '使用系统浏览器打开（防 405 拦截）'],
					success: (res) => {
						if (res.tapIndex === 0) {
							uni.navigateTo({
								url: `/pages/webview/webview?url=${encodeURIComponent(targetUrl)}&title=${encodeURIComponent('智慧职教')}`
							});
						} else if (res.tapIndex === 1) {
							try { plus.runtime.openURL('https://zjy2.icve.com.cn/'); } catch (e) {}
						}
					}
				});
				return;
				// #endif
				uni.navigateTo({
					url: `/pages/webview/webview?url=${encodeURIComponent(targetUrl)}&title=${encodeURIComponent('智慧职教')}`
				});
			},
			cleanupLoginWebview() {
				if (this._cookieTimer) {
					clearInterval(this._cookieTimer);
					this._cookieTimer = null;
				}
				if (this._loginWv) {
					try { this._loginWv.close(); } catch (e) {}
					this._loginWv = null;
				}
			},
			openOfficialLoginWebview() {
				// #ifndef APP-PLUS
				return uni.showToast({ title: '请在手机 App 端登录智慧职教', icon: 'none' });
				// #endif
				this.cleanupLoginWebview();
				const sys = uni.getSystemInfoSync();
				const topPx = (sys.statusBarHeight || 28) + 48;

				const loginUrl = 'https://sso.icve.com.cn/project/login.html?redirectUrl=' + encodeURIComponent('https://www.icve.com.cn/');
				const wv = plus.webview.create(
					'',
					'icve_login_wv_' + Date.now(),
					{ top: topPx + 'px', bottom: '0px', left: '0px', right: '0px', backButtonAutoControl: 'close' }
				);
				wv.loadURL(loginUrl, {
					'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
				});
				this._loginWv = wv;
				wv.show('slide-in-bottom', 220);

				const extractTokenFromCookie = (cookieStr) => {
					if (!cookieStr) return '';
					const m = String(cookieStr).match(/(?:^|;\s*)Token=([^;]+)/i);
					return m && m[1] && m[1].length > 20 ? decodeURIComponent(m[1]) : '';
				};

				this._cookieTimer = setInterval(() => {
					try {
						const c1 = plus.navigator.getCookie('https://sso.icve.com.cn') || '';
						const c2 = plus.navigator.getCookie('https://www.icve.com.cn') || '';
						const c3 = plus.navigator.getCookie('https://zjy2.icve.com.cn') || '';
						const c4 = plus.navigator.getCookie('https://icve.com.cn') || '';
						const found = extractTokenFromCookie(c1) || extractTokenFromCookie(c2) || extractTokenFromCookie(c3) || extractTokenFromCookie(c4);
						if (found) {
							saveIcveToken(found);
							this.token = found;
							this.cleanupLoginWebview();
							try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
							uni.showToast({ title: '智慧职教已连接', icon: 'success' });
							this.refreshAll(false);
						}
					} catch (e) {}
				}, 600);
			},
			handleLogout() {
				uni.showModal({
					title: '切换智慧职教账号',
					content: '将退出当前智慧职教登录态（不影响航职校园登录）。',
					confirmText: '退出',
					success: (res) => {
						if (res.confirm) {
							clearIcveToken();
							this.token = '';
							this.classes = [];
							this.signs = [];
							this.homeworks = [];
							this.exams = [];
							this.courses = [];
						}
					}
				});
			},
			async refreshAll(showToast = false) {
				if (this.isDemo) {
					if (showToast) uni.showToast({ title: '演示数据已刷新', icon: 'none' });
					return;
				}
				if (!this.token || this.isLoading) return;
				this.isLoading = true;
				try {
					const [signData, courseList] = await Promise.all([
						icveFetchWeekSignOverview(this.token),
						icveFetchMyCourses(this.token)
					]);
					this.weekRange = signData.weekRange;
					this.classes = signData.classes;
					this.signs = signData.signs;
					this.courses = courseList;

					const [hws, exs] = await Promise.all([
						icveFetchHomeworks(this.token, courseList),
						icveFetchExams(this.token, courseList)
					]);
					this.homeworks = hws;
					this.exams = exs;
					if (showToast) uni.showToast({ title: '同步完成', icon: 'none' });
				} catch (e) {
					if (e.message === 'AUTH_EXPIRED') {
						clearIcveToken();
						this.token = '';
						uni.showToast({ title: '登录已过期，请重新登录智慧职教', icon: 'none' });
					} else {
						uni.showToast({ title: e.message || '同步失败', icon: 'none' });
					}
				} finally {
					this.isLoading = false;
				}
			},
			onTapSignItem(item) {
				if (this.isDemo) {
					item.signed = true;
					return uni.showToast({ title: '演示模式：已模拟签到成功', icon: 'success' });
				}
				if (item.signType === '3') return this.handleScanQrSign();
				if (item.signType === '2') {
					this.gestureTarget = item;
					this.gestureSeq = [];
					return;
				}
				this.doSimpleSign(item);
			},
			async doSimpleSign(item) {
				uni.showLoading({ title: '正在签到...', mask: true });
				try {
					const msg = await icveSubmitSign(item, this.token);
					uni.hideLoading();
					try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
					uni.showToast({ title: msg, icon: 'success' });
					this.refreshAll(false);
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '签到失败', icon: 'none' });
				}
			},
			tapGestureDot(idx) {
				if (this.gestureSeq.includes(idx)) return;
				this.gestureSeq.push(idx);
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
			},
			closeGestureModal() {
				this.gestureTarget = null;
				this.gestureSeq = [];
			},
			async submitGestureSign() {
				if (!this.gestureTarget) return;
				if (this.gestureSeq.length < 2) return uni.showToast({ title: '请至少连接 2 个点', icon: 'none' });
				const target = this.gestureTarget;
				const gesture = this.gestureSeq.join('');
				this.closeGestureModal();
				uni.showLoading({ title: '正在提交手势...', mask: true });
				try {
					const msg = await icveSubmitSign(target, this.token, { gesture });
					uni.hideLoading();
					uni.showToast({ title: msg, icon: 'success' });
					this.refreshAll(false);
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '手势签到失败', icon: 'none' });
				}
			},
			async handleScanQrSign() {
				if (this.isDemo) return uni.showToast({ title: '演示模式暂不调用真实扫码签到', icon: 'none' });
				try {
					const qrText = await scanQrWithOptions();
					if (!qrText) return;
					uni.showLoading({ title: '正在核验二维码...', mask: true });
					try {
						const msg = await icveVerifyQrSign(qrText, this.token);
						uni.hideLoading();
						uni.showToast({ title: msg, icon: 'success' });
						this.refreshAll(false);
					} catch (e) {
						uni.hideLoading();
						uni.showToast({ title: e.message || '扫码签到失败', icon: 'none' });
					}
				} catch (err) {
					if (err && err.message !== 'CANCEL') {
						uni.showToast({ title: err.message || '识别失败', icon: 'none' });
					}
				}
			},
			formatTime(t) {
				const s = String(t || '');
				if (s.length >= 16) return s.slice(5, 16);
				return s || '--';
			}
		}
	};
</script>

<style scoped>
	.signin-page { min-height: 100vh; background-color: #FFFFFF; display: flex; flex-direction: column; box-sizing: border-box; }
	.status-bar { height: var(--status-bar-height, 28px); }
	.top-bar { height: 48px; padding: 0 18px; display: flex; align-items: center; justify-content: space-between; }
	.back-btn { width: 48px; height: 40px; display: flex; align-items: center; }
	.back-icon { font-size: 28px; color: #1A1A1A; line-height: 1; }
	.bar-title { font-size: 16px; font-weight: 700; color: #111827; }
	.bar-right { min-width: 48px; text-align: right; }
	.bar-center { display: flex; align-items: center; gap: 8px; }
	.bar-switch { padding: 3px 9px; border-radius: 999px; background-color: #EFF6FF; }
	.bar-switch-text { font-size: 11px; font-weight: 600; color: #2563EB; }
	.bar-right-text { font-size: 13px; font-weight: 600; color: #525B68; }

	.auth-wrap { padding: 56px 28px 40px; }
	.auth-title { display: block; font-size: 24px; font-weight: 800; color: #111827; margin-bottom: 10px; }
	.auth-sub { display: block; font-size: 13px; color: #5F6B7A; line-height: 1.65; margin-bottom: 32px; }
	.primary-pill { height: 48px; line-height: 48px; border-radius: 999px; background: #111827; color: #FFFFFF; font-size: 15px; font-weight: 700; border: none; }
	.primary-pill::after { border: none; }
	.btn-hover { opacity: 0.86; }
	.auth-hint { display: block; margin-top: 14px; font-size: 12px; color: #94A3B8; text-align: center; }

	.main-wrap { padding: 6px 20px 44px; }
	.seg-box { display: flex; background: #F1F5F9; border-radius: 14px; padding: 4px; margin-bottom: 18px; }
	.seg-item { flex: 1; height: 34px; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
	.seg-item.active { background: #FFFFFF; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06); }
	.seg-txt { font-size: 13px; font-weight: 500; color: #64748B; }
	.seg-txt-active { color: #111827; font-weight: 700; }

	.summary-row { display: flex; align-items: flex-end; justify-content: space-between; padding-bottom: 18px; border-bottom: 1px solid #F1F5F9; margin-bottom: 18px; }
	.summary-kicker { display: block; font-size: 12px; color: #64748B; font-weight: 600; }
	.summary-val-row { display: flex; align-items: baseline; gap: 6px; margin-top: 6px; }
	.summary-num { font-size: 32px; font-weight: 800; color: #111827; line-height: 1; }
	.num-pending { color: #184A8C; }
	.summary-unit { font-size: 13px; color: #64748B; font-weight: 600; }
	.summary-actions { display: flex; align-items: center; gap: 12px; }
	.action-link { font-size: 13px; font-weight: 600; color: #184A8C; }
	.scan-pill { padding: 7px 14px; border-radius: 999px; background: #111827; }
	.scan-pill-text { font-size: 12px; font-weight: 700; color: #FFFFFF; }

	.section-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
	.section-title { font-size: 14px; font-weight: 700; color: #111827; }
	.section-meta { font-size: 12px; color: #94A3B8; }

	.empty-box { padding: 40px 20px; text-align: center; background: #F8FAFC; border-radius: 16px; }
	.empty-text { display: block; font-size: 14px; font-weight: 600; color: #475569; }
	.empty-sub { display: block; margin-top: 6px; font-size: 12px; color: #94A3B8; }

	.sign-list { display: flex; flex-direction: column; gap: 12px; }
	.sign-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 15px 16px; border-radius: 16px; background: #F8FAFC; border: 1px solid #EEF2F6; }
	.sign-card.is-done { opacity: 0.72; }
	.sc-left { flex: 1; min-width: 0; }
	.sc-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
	.sc-course { font-size: 14px; font-weight: 700; color: #111827; }
	.sc-type { font-size: 11px; font-weight: 600; color: #184A8C; background: rgba(24, 74, 140, 0.09); padding: 2px 8px; border-radius: 999px; }
	.sc-meta { display: block; margin-top: 5px; font-size: 12px; color: #64748B; }
	.sc-right { flex-shrink: 0; }
	.done-badge { font-size: 12px; font-weight: 600; color: #059669; background: #ECFDF5; padding: 4px 10px; border-radius: 999px; }
	.todo-badge { font-size: 12px; font-weight: 600; color: #EA580C; background: #FFF7ED; padding: 4px 10px; border-radius: 999px; }
	.score-badge { font-size: 13px; font-weight: 700; color: #184A8C; background: #EFF6FF; padding: 4px 10px; border-radius: 999px; }
	.sign-btn { padding: 7px 14px; border-radius: 999px; background: #184A8C; }
	.sign-btn-text { font-size: 12px; font-weight: 700; color: #FFFFFF; }

	.course-card { padding: 15px 16px; border-radius: 16px; background: #F8FAFC; border: 1px solid #EEF2F6; }
	.cc-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.credit-pill { font-size: 11px; font-weight: 700; color: #184A8C; background: rgba(24, 74, 140, 0.1); padding: 3px 9px; border-radius: 999px; flex-shrink: 0; }
	.cc-mid { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; }
	.cc-score { font-size: 12px; font-weight: 700; color: #059669; }
	.prog-row { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
	.prog-track { flex: 1; height: 6px; border-radius: 999px; background: #E2E8F0; overflow: hidden; }
	.prog-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #184A8C, #3B82F6); }
	.prog-txt { font-size: 12px; font-weight: 700; color: #334155; width: 38px; text-align: right; }

	.class-section { margin-top: 24px; }
	.class-row { display: flex; align-items: center; justify-content: space-between; padding: 13px 2px; border-bottom: 1px solid #F1F5F9; }
	.class-row.no-border { border-bottom: none; }
	.cr-name { display: block; font-size: 14px; font-weight: 600; color: #1E293B; }
	.cr-time { display: block; margin-top: 3px; font-size: 12px; color: #94A3B8; }
	.cr-count { font-size: 12px; font-weight: 600; color: #64748B; }

	.modal-mask { position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: rgba(15, 23, 42, 0.48); display: flex; align-items: center; justify-content: center; z-index: 999; }
	.modal-card { width: 310px; background: #FFFFFF; border-radius: 22px; padding: 24px 22px; }
	.mc-title { display: block; font-size: 17px; font-weight: 800; color: #111827; text-align: center; }
	.mc-sub { display: block; margin-top: 6px; font-size: 12px; color: #64748B; text-align: center; line-height: 1.5; }
	.gesture-grid { display: flex; flex-wrap: wrap; gap: 18px; justify-content: center; margin: 22px 0; }
	.g-dot { width: 64px; height: 64px; border-radius: 50%; background: #F1F5F9; display: flex; align-items: center; justify-content: center; }
	.g-dot.selected { background: #184A8C; }
	.g-dot-text { font-size: 16px; font-weight: 700; color: #475569; }
	.g-dot-text.selected { color: #FFFFFF; }
	.mc-actions { display: flex; gap: 12px; }
	.mc-btn-cancel { flex: 1; height: 42px; border-radius: 12px; background: #F1F5F9; display: flex; align-items: center; justify-content: center; }
	.mc-btn-cancel-text { font-size: 14px; font-weight: 600; color: #475569; }
	.mc-btn-confirm { flex: 1; height: 42px; border-radius: 12px; background: #184A8C; display: flex; align-items: center; justify-content: center; }
	.mc-btn-confirm-text { font-size: 14px; font-weight: 700; color: #FFFFFF; }
</style>
