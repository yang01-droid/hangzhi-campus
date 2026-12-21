<template>
	<view class="cx-page">
		<view class="status-bar"></view>

		<!-- 顶部极简导航栏 -->
		<view class="top-bar">
			<view class="back-btn" @click="goBack">
				<text class="back-icon">‹</text>
			</view>
			<view class="bar-center">
				<text class="bar-title">学习通</text>
				<view class="bar-switch" @click="goToSignin">
					<text class="bar-switch-text">⇄ 智慧职教</text>
				</view>
			</view>
			<view class="bar-right" @click="handleLogout" v-if="auth && !isDemo">
				<text class="bar-right-text">切换账号</text>
			</view>
			<view class="bar-right" @click="openOfficialPortal" v-else>
				<text class="bar-right-text">官网</text>
			</view>
		</view>

		<!-- 未登录引导 -->
		<view class="auth-wrap" v-if="!auth && !isDemo">
			<text class="auth-title">连接超星学习通</text>
			<text class="auth-sub">
				通过超星学习通官方登录页完成验证（支持手机号、学号机构登录与验证码），即可在本页完成快捷签到并同步作业、考试与在修课程。
			</text>

			<button class="primary-pill" hover-class="btn-hover" @click="openOfficialLoginWebview">
				登录学习通
			</button>
			<text class="auth-hint">登录成功后自动捕获会话并返回，不保存明文密码</text>
		</view>

		<!-- 已登录：四页签控制台 -->
		<view class="main-wrap" v-else>
			<view class="seg-box">
				<view class="seg-item" :class="{ active: activeTab === 'sign' }" @click="activeTab = 'sign'">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'sign' }">签到</text>
				</view>
				<view class="seg-item" :class="{ active: activeTab === 'work' }" @click="activeTab = 'work'">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'work' }">作业</text>
				</view>
				<view class="seg-item" :class="{ active: activeTab === 'exam' }" @click="activeTab = 'exam'">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'exam' }">考试</text>
				</view>
				<view class="seg-item" :class="{ active: activeTab === 'course' }" @click="activeTab = 'course'">
					<text class="seg-txt" :class="{ 'seg-txt-active': activeTab === 'course' }">课程</text>
				</view>
			</view>

			<!-- 页签 1：签到 -->
			<view v-if="activeTab === 'sign'">
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">超星学习通 · 进行中签到</text>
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

				<view class="empty-box" v-if="isLoading && !signs.length">
					<text class="empty-text">正在扫描学习通课程签到...</text>
				</view>
				<view class="empty-box" v-else-if="!signs.length">
					<text class="empty-text">当前暂无进行中的签到活动</text>
					<text class="empty-sub">老师发起签到后点击「刷新」即可一键签到</text>
				</view>

				<view class="card-list" v-else>
					<view class="item-card" v-for="item in signs" :key="item.activeId" :class="{ 'is-done': item.signed }">
						<view class="ic-left">
							<view class="ic-title-row">
								<text class="ic-title">{{ item.courseName }}</text>
								<text class="type-pill">{{ item.typeLabel }}</text>
							</view>
							<text class="ic-meta">{{ item.title }}{{ item.createTime ? ' · ' + item.createTime : '' }}</text>
						</view>
						<view class="ic-right">
							<text class="done-badge" v-if="item.signed">已签到</text>
							<view class="sign-btn" v-else-if="item.isRunning" @click="onTapSign(item)">
								<text class="sign-btn-text">{{ item.signKind === 'qr' ? '去扫码' : '立即签到' }}</text>
							</view>
							<text class="muted-badge" v-else>已结束</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 页签 2：作业 -->
			<view v-else-if="activeTab === 'work'">
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">超星学习通 · 课程作业</text>
						<view class="summary-val-row">
							<text class="summary-num" :class="{ 'num-pending': pendingWorkCount > 0 }">{{ pendingWorkCount }}</text>
							<text class="summary-unit">项未交</text>
						</view>
					</view>
					<view class="summary-actions">
						<text class="action-link" @click="refreshAll(true)">{{ isLoading ? '同步中...' : '刷新' }}</text>
						<view class="scan-pill" @click="openOfficialPortal">
							<text class="scan-pill-text">打开官网</text>
						</view>
					</view>
				</view>

				<view class="empty-box" v-if="isLoading && !works.length">
					<text class="empty-text">正在拉取各门课程作业...</text>
				</view>
				<view class="empty-box" v-else-if="!works.length">
					<text class="empty-text">暂无作业记录</text>
					<text class="empty-sub">点击右上角「刷新」重新同步或打开官网查看</text>
				</view>

				<view class="card-list" v-else>
					<view class="item-card" v-for="w in works" :key="w.id" :class="{ 'is-done': w.done }" @click="openWorkDetail(w)">
						<view class="ic-left">
							<text class="ic-title">{{ w.title }}</text>
							<text class="ic-meta">{{ w.courseName }}{{ w.endTime ? ' · ' + w.endTime : '' }}</text>
						</view>
						<view class="ic-right">
							<text class="score-badge" v-if="w.score">{{ w.score }}分</text>
							<text class="done-badge" v-else-if="w.done">{{ w.statusLabel }}</text>
							<text class="todo-badge" v-else>{{ w.statusLabel }}</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 页签 3：考试 -->
			<view v-else-if="activeTab === 'exam'">
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">超星学习通 · 课程考试</text>
						<view class="summary-val-row">
							<text class="summary-num" :class="{ 'num-pending': pendingExamCount > 0 }">{{ pendingExamCount }}</text>
							<text class="summary-unit">场待考</text>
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
					<text class="empty-text">正在拉取考试列表...</text>
				</view>
				<view class="empty-box" v-else-if="!exams.length">
					<text class="empty-text">暂无课程考试记录</text>
					<text class="empty-sub">老师发布考试后会同步到这里</text>
				</view>

				<view class="card-list" v-else>
					<view class="item-card" v-for="ex in exams" :key="ex.id" :class="{ 'is-done': ex.done }" @click="openUrl(ex.url, ex.title)">
						<view class="ic-left">
							<text class="ic-title">{{ ex.title }}</text>
							<text class="ic-meta">{{ ex.courseName }}{{ ex.endTime ? ' · ' + ex.endTime : '' }}</text>
						</view>
						<view class="ic-right">
							<text class="done-badge" v-if="ex.done">{{ ex.statusLabel }}</text>
							<text class="todo-badge" v-else>{{ ex.statusLabel }}</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 页签 4：在修课程 -->
			<view v-else>
				<view class="summary-row">
					<view class="summary-left">
						<text class="summary-kicker">超星学习通 · 我的课程</text>
						<view class="summary-val-row">
							<text class="summary-num">{{ courses.length }}</text>
							<text class="summary-unit">门在修课程</text>
						</view>
					</view>
					<view class="summary-actions">
						<text class="action-link" @click="refreshAll(true)">{{ isLoading ? '同步中...' : '刷新' }}</text>
					</view>
				</view>

				<view class="empty-box" v-if="!courses.length">
					<text class="empty-text">暂无在修课程</text>
				</view>

				<view class="card-list" v-else>
					<view class="item-card" v-for="c in courses" :key="c.courseId + '_' + c.classId" @click="openOfficialPortal">
						<view class="ic-left">
							<text class="ic-title">{{ c.courseName }}</text>
							<text class="ic-meta">{{ c.teacherName || '任课教师' }}{{ c.schools ? ' · ' + c.schools : '' }}</text>
						</view>
						<text class="arrow-txt">›</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 手势签到九宫格弹窗 -->
		<view class="modal-mask" v-if="gestureTarget" @click="closeGestureModal">
			<view class="modal-card" @click.stop>
				<text class="mc-title">学习通手势签到</text>
				<text class="mc-sub">依次点击 1~9 圆点（{{ gestureTarget.courseName }}）</text>

				<view class="gesture-grid">
					<view
						class="g-dot"
						v-for="n in 9"
						:key="n"
						:class="{ selected: gestureSeq.includes(n) }"
						@click="tapGestureDot(n)"
					>
						<text class="g-dot-text" :class="{ selected: gestureSeq.includes(n) }">
							{{ gestureSeq.includes(n) ? gestureSeq.indexOf(n) + 1 : n }}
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

		<!-- 原生作业详情全屏视图（复刻高颜值学习通作业详情卡） -->
		<view class="detail-overlay" v-if="workDetail">
			<view class="status-bar"></view>
			<view class="top-bar">
				<view class="back-btn" @click="workDetail = null">
					<text class="back-icon">‹</text>
				</view>
				<view class="dt-nav-mid">
					<text class="bar-title dt-nav-t">{{ workDetail.title }}</text>
					<text class="dt-nav-s">{{ workDetail.questionCount }} 题 · 满分 {{ workDetail.totalScore }} · 得分 {{ workDetail.score }}</text>
				</view>
				<view class="bar-right" @click="openUrl(workDetail.url, workDetail.title)">
					<text class="bar-right-text">原页</text>
				</view>
			</view>

			<scroll-view scroll-y class="dt-scroll">
				<!-- 顶部总览白卡 -->
				<view class="dt-card">
					<view class="dt-tags">
						<text class="dt-brand">学习通</text>
						<text class="dt-state">{{ workDetail.statusLabel }}</text>
					</view>
					<text class="dt-title">{{ workDetail.title }}</text>

					<view class="dt-score-banner">
						<view class="dt-score-left">
							<text class="dt-score-big">{{ workDetail.score }}</text>
							<text class="dt-score-total">/ {{ workDetail.totalScore }}</text>
						</view>
						<text class="dt-score-pill">{{ workDetail.done ? '已批改' : '待提交' }}</text>
					</view>

					<view class="dt-metrics">
						<view class="dt-metric">
							<text class="dt-m-num">{{ workDetail.questionCount }}</text>
							<text class="dt-m-lbl">题量</text>
						</view>
						<view class="dt-m-line"></view>
						<view class="dt-metric">
							<text class="dt-m-num">{{ workDetail.totalScore }}</text>
							<text class="dt-m-lbl">满分</text>
						</view>
					</view>

					<text class="dt-time" v-if="workDetail.answerTime">作答 {{ workDetail.answerTime }}</text>
				</view>

				<!-- 逐题卡片 -->
				<view class="empty-box" v-if="!workDetail.questions || !workDetail.questions.length">
					<text class="empty-text">{{ workDetail.done ? '该作业暂未解析到题目文本' : '该作业尚未作答' }}</text>
					<text class="empty-sub">点击右上角「原页」可直接进入学习通官方页面作答或查看</text>
				</view>

				<view class="dt-q-card" v-for="q in workDetail.questions" :key="q.num">
					<view class="dt-q-head">
						<view class="dt-q-left">
							<view class="dt-q-num"><text class="dt-q-num-t">{{ q.num }}</text></view>
							<text class="dt-q-type">{{ q.type }}</text>
						</view>
						<text class="dt-q-score" v-if="q.scoreText">{{ q.scoreText }}</text>
					</view>
					<text class="dt-q-stem">{{ q.stem }}</text>

					<view class="dt-ans-box" v-if="q.myAnswer || (q.images && q.images.length)">
						<text class="dt-ans-lbl">我的答案</text>
						<text class="dt-ans-txt" v-if="q.myAnswer">{{ q.myAnswer }}</text>
						<view class="dt-img-list" v-if="q.images && q.images.length">
							<image
								v-for="(img, ii) in q.images"
								:key="ii"
								:src="img"
								mode="widthFix"
								class="dt-ans-img"
								@click="previewImgs(q.images, ii)"
							></image>
						</view>
					</view>

					<view class="dt-ans-box dt-ans-right" v-if="q.correctAnswer">
						<text class="dt-ans-lbl">正确答案</text>
						<text class="dt-ans-txt">{{ q.correctAnswer }}</text>
					</view>
				</view>

				<view style="height: 44px;"></view>
			</scroll-view>
		</view>

		<!-- 签到码输入弹窗 -->
		<view class="modal-mask" v-if="codeTarget" @click="codeTarget = null">
			<view class="modal-card" @click.stop>
				<text class="mc-title">输入签到码</text>
				<text class="mc-sub">{{ codeTarget.courseName }}</text>
				<input class="code-input" v-model="signCodeInput" placeholder="请输入老师公布的签到码" />
				<view class="mc-actions">
					<view class="mc-btn-cancel" @click="codeTarget = null">
						<text class="mc-btn-cancel-text">取消</text>
					</view>
					<view class="mc-btn-confirm" @click="submitCodeSign">
						<text class="mc-btn-confirm-text">立即签到</text>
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
		clearCxAuth,
		cxFetchCourses,
		cxFetchExams,
		cxFetchSignActivities,
		cxFetchWorkDetail,
		cxFetchWorks,
		cxSubmitSign,
		getDemoChaoxingData,
		getDemoChaoxingWorkDetail,
		getSavedCxAuth,
		saveCxAuth
	} from '@/utils/chaoxing.js';

	export default {
		data() {
			return {
				activeTab: 'sign',
				auth: null,
				isDemo: false,
				isLoading: false,
				courses: [],
				signs: [],
				works: [],
				exams: [],
				gestureTarget: null,
				gestureSeq: [],
				codeTarget: null,
				signCodeInput: '',
				workDetail: null,
				_loginWv: null,
				_cookieTimer: null
			};
		},
		computed: {
			pendingSignCount() {
				return this.signs.filter((s) => s.isRunning && !s.signed).length;
			},
			pendingWorkCount() {
				return this.works.filter((w) => !w.done).length;
			},
			pendingExamCount() {
				return this.exams.filter((e) => !e.done).length;
			}
		},
		onShow() {
			this.isDemo = isDemoAccount();
			if (this.isDemo) {
				const d = getDemoChaoxingData();
				this.courses = d.courses;
				this.signs = d.signs;
				this.works = d.works;
				this.exams = d.exams;
				return;
			}
			this.auth = getSavedCxAuth();
			if (this.auth) {
				this.refreshAll(false);
			}
		},
		onUnload() {
			this.cleanupLoginWebview();
		},
		methods: {
			goToSignin() {
				uni.navigateTo({ url: '/pages/signin/signin' });
			},
			goBack() {
				this.cleanupLoginWebview();
				uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
			},
			openOfficialPortal() {
				this.openUrl('https://i.chaoxing.com', '超星学习通');
			},
			openUrl(url, title) {
				if (!url) return;
				uni.navigateTo({
					url: `/pages/webview/webview?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title || '学习通')}`
				});
			},
			async openWorkDetail(w) {
				if (this.isDemo) {
					this.workDetail = getDemoChaoxingWorkDetail(w);
					return;
				}
				uni.showLoading({ title: '加载作业详情...', mask: true });
				try {
					this.workDetail = await cxFetchWorkDetail(this.auth.cookie, w);
					uni.hideLoading();
				} catch (e) {
					uni.hideLoading();
					this.openUrl(w.url, w.title);
				}
			},
			previewImgs(urls, idx) {
				uni.previewImage({ urls, current: idx });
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
				return uni.showToast({ title: '请在手机 App 端登录学习通', icon: 'none' });
				// #endif
				this.cleanupLoginWebview();
				const sys = uni.getSystemInfoSync();
				const topPx = (sys.statusBarHeight || 28) + 48;

				const loginUrl = 'https://passport2.chaoxing.com/mlogin?fid=&newversion=true&refer=https%3A%2F%2Fi.chaoxing.com';
				const wv = plus.webview.create(loginUrl, 'cx_login_wv_' + Date.now(), {
					top: topPx + 'px', bottom: '0px', left: '0px', right: '0px', backButtonAutoControl: 'close'
				});
				this._loginWv = wv;
				wv.show('slide-in-bottom', 220);

				this._cookieTimer = setInterval(() => {
					try {
						const c1 = plus.navigator.getCookie('https://i.chaoxing.com') || '';
						const c2 = plus.navigator.getCookie('https://chaoxing.com') || '';
						const c3 = plus.navigator.getCookie('https://mooc1-api.chaoxing.com') || '';
						const merged = [c1, c2, c3].filter(Boolean).join('; ');
						const uidM = merged.match(/(?:^|;\s*)UID=(\d+)/);
						const hasAuth = /(?:^|;\s*)(?:_d|vc3|uf)=[^;]+/.test(merged);
						if (uidM && uidM[1] && hasAuth) {
							saveCxAuth(merged, uidM[1]);
							this.auth = { cookie: merged, uid: uidM[1] };
							this.cleanupLoginWebview();
							try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
							uni.showToast({ title: '学习通已连接', icon: 'success' });
							this.refreshAll(false);
						}
					} catch (e) {}
				}, 700);
			},
			handleLogout() {
				uni.showModal({
					title: '切换学习通账号',
					content: '将退出当前学习通登录态（不影响航职校园登录）。',
					confirmText: '退出',
					success: (res) => {
						if (res.confirm) {
							clearCxAuth();
							this.auth = null;
							this.courses = [];
							this.signs = [];
							this.works = [];
							this.exams = [];
						}
					}
				});
			},
			async refreshAll(showToast = false) {
				if (this.isDemo) {
					if (showToast) uni.showToast({ title: '演示数据已刷新', icon: 'none' });
					return;
				}
				if (!this.auth || this.isLoading) return;
				this.isLoading = true;
				try {
					const courses = await cxFetchCourses(this.auth.cookie);
					this.courses = courses;
					const [signs, works, exams] = await Promise.all([
						cxFetchSignActivities(this.auth.cookie, courses),
						cxFetchWorks(this.auth.cookie, courses),
						cxFetchExams(this.auth.cookie, courses)
					]);
					this.signs = signs;
					this.works = works;
					this.exams = exams;
					if (showToast) uni.showToast({ title: '同步完成', icon: 'none' });
				} catch (e) {
					if (e.message === 'AUTH_EXPIRED') {
						clearCxAuth();
						this.auth = null;
						uni.showToast({ title: '学习通登录已过期，请重新登录', icon: 'none' });
					} else {
						uni.showToast({ title: e.message || '同步失败', icon: 'none' });
					}
				} finally {
					this.isLoading = false;
				}
			},
			onTapSign(item) {
				if (this.isDemo) {
					item.signed = true;
					return uni.showToast({ title: '演示模式：已模拟签到成功', icon: 'success' });
				}
				if (item.signKind === 'qr') return this.handleScanQrSign();
				if (item.signKind === 'gesture') {
					this.gestureTarget = item;
					this.gestureSeq = [];
					return;
				}
				if (item.signKind === 'code') {
					this.codeTarget = item;
					this.signCodeInput = '';
					return;
				}
				if (item.signKind === 'location') {
					return this.doLocationSign(item);
				}
				this.doSign(item, {});
			},
			async doSign(item, extra) {
				uni.showLoading({ title: '正在签到...', mask: true });
				try {
					const msg = await cxSubmitSign(this.auth.cookie, this.auth.uid, item, extra);
					uni.hideLoading();
					try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
					uni.showToast({ title: msg, icon: 'success' });
					this.refreshAll(false);
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: e.message || '签到失败', icon: 'none' });
				}
			},
			doLocationSign(item) {
				uni.showLoading({ title: '正在获取定位...', mask: true });
				uni.getLocation({
					type: 'gcj02',
					success: (pos) => {
						uni.hideLoading();
						this.doSign(item, {
							latitude: pos.latitude,
							longitude: pos.longitude,
							address: '重庆航天职业技术学院'
						});
					},
					fail: () => {
						uni.hideLoading();
						uni.showToast({ title: '定位失败，请检查定位权限', icon: 'none' });
					}
				});
			},
			tapGestureDot(n) {
				if (this.gestureSeq.includes(n)) return;
				this.gestureSeq.push(n);
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
			},
			closeGestureModal() {
				this.gestureTarget = null;
				this.gestureSeq = [];
			},
			submitGestureSign() {
				if (!this.gestureTarget) return;
				if (this.gestureSeq.length < 2) return uni.showToast({ title: '请至少连接 2 个点', icon: 'none' });
				const target = this.gestureTarget;
				const signCode = this.gestureSeq.join('');
				this.closeGestureModal();
				this.doSign(target, { signCode });
			},
			submitCodeSign() {
				if (!this.codeTarget) return;
				const code = this.signCodeInput.trim();
				if (!code) return uni.showToast({ title: '请输入签到码', icon: 'none' });
				const target = this.codeTarget;
				this.codeTarget = null;
				this.doSign(target, { signCode: code });
			},
			async handleScanQrSign() {
				if (this.isDemo) return uni.showToast({ title: '演示模式暂不调用真实扫码签到', icon: 'none' });
				try {
					const txt = await scanQrWithOptions();
					if (!txt) return;
					const idM = txt.match(/(?:id|activeId)=(\d+)/i);
					const encM = txt.match(/enc=([^&#]+)/i);
					if (!idM) return uni.showToast({ title: '未识别到学习通签到二维码', icon: 'none' });
					this.doSign({ activeId: idM[1] }, { activeId: idM[1], enc: encM ? encM[1] : '' });
				} catch (err) {
					if (err && err.message !== 'CANCEL') {
						uni.showToast({ title: err.message || '识别失败', icon: 'none' });
					}
				}
			}
		}
	};
</script>

<style scoped>
	.cx-page { min-height: 100vh; background-color: #FFFFFF; display: flex; flex-direction: column; box-sizing: border-box; }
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
	.num-pending { color: #2563EB; }
	.summary-unit { font-size: 13px; color: #64748B; font-weight: 600; }
	.summary-actions { display: flex; align-items: center; gap: 12px; }
	.action-link { font-size: 13px; font-weight: 600; color: #2563EB; }
	.scan-pill { padding: 7px 14px; border-radius: 999px; background: #111827; }
	.scan-pill-text { font-size: 12px; font-weight: 700; color: #FFFFFF; }

	.empty-box { padding: 40px 20px; text-align: center; background: #F8FAFC; border-radius: 16px; }
	.empty-text { display: block; font-size: 14px; font-weight: 600; color: #475569; }
	.empty-sub { display: block; margin-top: 6px; font-size: 12px; color: #94A3B8; }

	.card-list { display: flex; flex-direction: column; gap: 12px; }
	.item-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 15px 16px; border-radius: 16px; background: #F8FAFC; border: 1px solid #EEF2F6; }
	.item-card.is-done { opacity: 0.72; }
	.ic-left { flex: 1; min-width: 0; }
	.ic-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
	.ic-title { font-size: 14px; font-weight: 700; color: #111827; }
	.type-pill { font-size: 11px; font-weight: 600; color: #2563EB; background: rgba(37, 99, 235, 0.1); padding: 2px 8px; border-radius: 999px; }
	.ic-meta { display: block; margin-top: 5px; font-size: 12px; color: #64748B; }
	.ic-right { flex-shrink: 0; }
	.done-badge { font-size: 12px; font-weight: 600; color: #059669; background: #ECFDF5; padding: 4px 10px; border-radius: 999px; }
	.todo-badge { font-size: 12px; font-weight: 600; color: #EA580C; background: #FFF7ED; padding: 4px 10px; border-radius: 999px; }
	.muted-badge { font-size: 12px; font-weight: 600; color: #64748B; background: #F1F5F9; padding: 4px 10px; border-radius: 999px; }
	.score-badge { font-size: 13px; font-weight: 700; color: #2563EB; background: #EFF6FF; padding: 4px 10px; border-radius: 999px; }
	.sign-btn { padding: 7px 14px; border-radius: 999px; background: #2563EB; }
	.sign-btn-text { font-size: 12px; font-weight: 700; color: #FFFFFF; }
	.arrow-txt { font-size: 20px; color: #94A3B8; }

	.modal-mask { position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: rgba(15, 23, 42, 0.48); display: flex; align-items: center; justify-content: center; z-index: 999; }
	.modal-card { width: 310px; background: #FFFFFF; border-radius: 22px; padding: 24px 22px; }
	.mc-title { display: block; font-size: 17px; font-weight: 800; color: #111827; text-align: center; }
	.mc-sub { display: block; margin-top: 6px; font-size: 12px; color: #64748B; text-align: center; line-height: 1.5; }
	.gesture-grid { display: flex; flex-wrap: wrap; gap: 18px; justify-content: center; margin: 22px 0; }
	.g-dot { width: 64px; height: 64px; border-radius: 50%; background: #F1F5F9; display: flex; align-items: center; justify-content: center; }
	.g-dot.selected { background: #2563EB; }
	.g-dot-text { font-size: 16px; font-weight: 700; color: #475569; }
	.g-dot-text.selected { color: #FFFFFF; }
	.code-input { height: 44px; padding: 0 14px; margin: 18px 0; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; font-size: 15px; color: #111827; text-align: center; }
	.mc-actions { display: flex; gap: 12px; }
	.mc-btn-cancel { flex: 1; height: 42px; border-radius: 12px; background: #F1F5F9; display: flex; align-items: center; justify-content: center; }
	.mc-btn-cancel-text { font-size: 14px; font-weight: 600; color: #475569; }
	.mc-btn-confirm { flex: 1; height: 42px; border-radius: 12px; background: #2563EB; display: flex; align-items: center; justify-content: center; }
	.mc-btn-confirm-text { font-size: 14px; font-weight: 700; color: #FFFFFF; }

	/* 原生作业详情页 */
	.detail-overlay { position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: #F8FAFC; z-index: 998; display: flex; flex-direction: column; }
	.dt-nav-mid { flex: 1; min-width: 0; padding: 0 8px; }
	.dt-nav-t { display: block; font-size: 15px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
	.dt-nav-s { display: block; font-size: 11px; color: #64748B; margin-top: 2px; }
	.dt-scroll { flex: 1; padding: 14px 16px 0; box-sizing: border-box; }
	.dt-card { background: #FFFFFF; border-radius: 20px; padding: 18px; margin-bottom: 14px; border: 1px solid #EEF2F6; }
	.dt-tags { display: flex; align-items: center; justify-content: space-between; }
	.dt-brand { font-size: 11px; font-weight: 700; color: #2563EB; background: #EFF6FF; padding: 3px 10px; border-radius: 999px; }
	.dt-state { font-size: 11px; font-weight: 600; color: #475569; background: #F1F5F9; padding: 3px 10px; border-radius: 999px; }
	.dt-title { display: block; margin-top: 12px; font-size: 18px; font-weight: 800; color: #0F172A; }
	.dt-score-banner { margin-top: 14px; padding: 14px 16px; border-radius: 14px; background: #F0F7FF; display: flex; align-items: center; justify-content: space-between; }
	.dt-score-left { display: flex; align-items: baseline; gap: 4px; }
	.dt-score-big { font-size: 30px; font-weight: 800; color: #1D4ED8; line-height: 1; }
	.dt-score-total { font-size: 14px; color: #64748B; font-weight: 600; }
	.dt-score-pill { font-size: 12px; font-weight: 700; color: #1D4ED8; background: #FFFFFF; padding: 5px 12px; border-radius: 999px; }
	.dt-metrics { display: flex; align-items: center; margin-top: 16px; padding-bottom: 14px; border-bottom: 1px solid #F1F5F9; }
	.dt-metric { flex: 1; text-align: center; }
	.dt-m-num { display: block; font-size: 20px; font-weight: 800; color: #0F172A; }
	.dt-m-lbl { display: block; margin-top: 4px; font-size: 12px; color: #94A3B8; }
	.dt-m-line { width: 1px; height: 28px; background: #E2E8F0; }
	.dt-time { display: block; margin-top: 12px; font-size: 12px; color: #64748B; }

	.dt-q-card { background: #FFFFFF; border-radius: 20px; padding: 18px; margin-bottom: 14px; border: 1px solid #EEF2F6; }
	.dt-q-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
	.dt-q-left { display: flex; align-items: center; gap: 8px; }
	.dt-q-num { width: 24px; height: 24px; border-radius: 50%; background: #2563EB; display: flex; align-items: center; justify-content: center; }
	.dt-q-num-t { font-size: 12px; font-weight: 700; color: #FFFFFF; }
	.dt-q-type { font-size: 12px; font-weight: 700; color: #1D4ED8; background: #EFF6FF; padding: 3px 10px; border-radius: 999px; }
	.dt-q-score { font-size: 12px; font-weight: 600; color: #64748B; }
	.dt-q-stem { display: block; font-size: 15px; font-weight: 600; color: #0F172A; line-height: 1.6; }
	.dt-ans-box { margin-top: 14px; padding: 12px 14px; border-radius: 14px; background: #F8FAFC; }
	.dt-ans-right { background: #ECFDF5; }
	.dt-ans-lbl { display: block; font-size: 12px; font-weight: 700; color: #64748B; margin-bottom: 6px; }
	.dt-ans-txt { display: block; font-size: 14px; color: #1E293B; line-height: 1.6; }
	.dt-img-list { margin-top: 10px; display: flex; flex-direction: column; gap: 8px; }
	.dt-ans-img { width: 100%; border-radius: 10px; }
</style>
