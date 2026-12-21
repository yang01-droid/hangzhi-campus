<template>
	<view class="lv-page">
		<view class="status-bar"></view>

		<!-- 顶部极简导航 -->
		<view class="nav-bar">
			<text class="nav-back" @tap="goBack">‹ 返回</text>
			<text class="nav-title">{{ mode === 'leave' ? '日常请假' : '节假日去向' }}</text>
			<text class="nav-action" @tap="syncCurrent(true)">{{ loading ? '同步中' : '刷新' }}</text>
		</view>

		<!-- 双页签切换 -->
		<view class="seg-wrap">
			<view class="seg-box">
				<view class="seg-item" :class="{ active: mode === 'leave' }" @tap="switchMode('leave')">
					<text class="seg-text" :class="{ 'seg-text-active': mode === 'leave' }">
						日常请假{{ leaveList.length ? ('(' + leaveList.length + ')') : '' }}
					</text>
				</view>
				<view class="seg-item" :class="{ active: mode === 'holiday' }" @tap="switchMode('holiday')">
					<text class="seg-text" :class="{ 'seg-text-active': mode === 'holiday' }">节假日去向</text>
				</view>
			</view>
		</view>

		<scroll-view scroll-y class="lv-scroll">
			<!-- 模式 1：日常请假 -->
			<view v-if="mode === 'leave'">
				<!-- 顶部状态与快捷新建卡 -->
				<view class="hero-card" :class="{ 'hero-warn': hasUnreturned }">
					<view class="hero-top">
						<view class="hero-info">
							<text class="hero-badge">{{ hasUnreturned ? '存在未销假记录' : '支持应用内直接填报' }}</text>
							<text class="hero-desc">
								{{ hasUnreturned ? '学工规定须先找辅导员销假后，才能发起新的请假申请。' : '在本页填写请假单后直接免密提交至学工系统，无需跳转网页。' }}
							</text>
						</view>
					</view>
					<view class="hero-actions">
						<view class="hero-btn-primary" @tap="openLeaveForm">
							<text class="hero-btn-primary-txt">+ 填写日常请假</text>
						</view>
						<view class="hero-btn-ghost" @tap="openXgPage('日常请假', false)">
							<text class="hero-btn-ghost-txt">学工原页</text>
						</view>
					</view>
				</view>

				<view class="sync-bar">
					<text class="sync-txt">{{ leaveSyncAt ? ('上次同步 ' + leaveSyncAt) : '正在连接学工系统同步记录...' }}</text>
					<text class="sync-count" v-if="leaveList.length">共 {{ leaveList.length }} 条</text>
				</view>

				<view v-if="loading && leaveList.length === 0" class="empty-card">
					<text class="empty-title">正在同步学工请假记录...</text>
					<text class="empty-sub">免密登录学工系统并解析数据，约需 3~5 秒</text>
				</view>

				<view v-else-if="leaveList.length === 0" class="empty-card">
					<text class="empty-title">暂无日常请假记录</text>
					<text class="empty-sub">{{ errorMsg || '点击上方「+ 填写日常请假」即可直接提交申请。' }}</text>
				</view>

				<view v-else class="card-list">
					<view class="rec-card" v-for="(item, idx) in leaveList" :key="idx">
						<view class="rec-head">
							<view class="rec-type-row">
								<text class="type-pill">{{ item.reasonType || '请假' }}</text>
								<text class="days-txt">{{ item.days || '' }}</text>
							</view>
							<view class="status-pills">
								<text class="st-pill" :class="auditClass(item.auditStatus)">{{ item.auditStatus || '审核中' }}</text>
								<text class="st-pill" :class="returnClass(item.returnStatus)" v-if="item.returnStatus">{{ item.returnStatus }}</text>
							</view>
						</view>

						<text class="rec-time">{{ item.timeRange }}</text>

						<view class="rec-foot" v-if="item.location">
							<text class="rec-loc-k">外出地点</text>
							<text class="rec-loc-v">{{ item.location }}</text>
						</view>
					</view>
				</view>
			</view>

			<!-- 模式 2：节假日去向 -->
			<view v-else>
				<!-- 当前假期批次卡 -->
				<view class="batch-card" v-if="holidayBatch && holidayBatch.name">
					<view class="batch-head">
						<text class="batch-name">{{ holidayBatch.name }}</text>
						<text class="batch-st" :class="holidayBatch.status === '开启' ? 'st-open' : 'st-closed'">
							{{ holidayBatch.status || '进行中' }}
						</text>
					</view>
					<view class="batch-row" v-if="holidayBatch.holidayRange">
						<text class="batch-k">放假时间</text>
						<text class="batch-v">{{ holidayBatch.holidayRange }}</text>
					</view>
					<view class="batch-row" v-if="holidayBatch.regRange">
						<text class="batch-k">登记窗口</text>
						<text class="batch-v">{{ holidayBatch.regRange }}</text>
					</view>
					<view class="batch-actions">
						<view class="hero-btn-primary" @tap="openHolidayForm">
							<text class="hero-btn-primary-txt">填写去向登记</text>
						</view>
						<view class="batch-btn-ghost" @tap="openXgPage('节假日去向', false)">
							<text class="batch-btn-ghost-txt">学工原页</text>
						</view>
					</view>
				</view>

				<view class="hero-card" v-else>
					<text class="hero-badge">节假日去向登记</text>
					<text class="hero-desc">每个节假日批次仅需登记一次，支持在本页直接填写留校或外出信息并提交。</text>
					<view class="hero-actions">
						<view class="hero-btn-primary" @tap="openHolidayForm">
							<text class="hero-btn-primary-txt">填写去向登记</text>
						</view>
						<view class="hero-btn-ghost" @tap="openXgPage('节假日去向', false)">
							<text class="hero-btn-ghost-txt">学工原页</text>
						</view>
					</view>
				</view>

				<view class="sync-bar">
					<text class="sync-txt">{{ holidaySyncAt ? ('上次同步 ' + holidaySyncAt) : '点击右上角「刷新」同步假期去向' }}</text>
					<text class="sync-count" v-if="holidayList.length">共 {{ holidayList.length }} 条</text>
				</view>

				<view v-if="loading && holidayList.length === 0" class="empty-card">
					<text class="empty-title">正在同步节假日去向...</text>
					<text class="empty-sub">免密读取学工假期批次与历史登记记录，约需 3~5 秒</text>
				</view>

				<view v-else-if="holidayList.length === 0" class="empty-card">
					<text class="empty-title">暂无节假日去向记录</text>
					<text class="empty-sub">{{ errorMsg || '假期批次开启后，登记过的去向记录会自动显示在这里。' }}</text>
				</view>

				<view v-else class="card-list">
					<view class="rec-card" v-for="(item, idx) in holidayList" :key="idx">
						<view class="rec-head">
							<text class="hol-name">{{ item.holidayName }}</text>
							<view class="status-pills">
								<text class="st-pill st-pass">{{ item.destType || '已登记' }}</text>
								<text class="type-pill" v-if="item.outType">{{ item.outType }}</text>
							</view>
						</view>
						<text class="rec-time" v-if="item.outTime">{{ item.outTime }}</text>
						<view class="rec-foot" v-if="item.location">
							<text class="rec-loc-k">去向地点</text>
							<text class="rec-loc-v">{{ item.location }}</text>
						</view>
					</view>
				</view>
			</view>

			<view class="bottom-pad"></view>
		</scroll-view>

		<!-- 原生表单弹窗 1：新建日常请假 -->
		<view v-if="showLeaveModal" class="modal-mask" @tap.self="closeLeaveForm">
			<view class="modal-sheet">
				<view class="modal-head">
					<text class="modal-title">新建日常请假</text>
					<text class="modal-close" @tap="closeLeaveForm">取消</text>
				</view>

				<scroll-view scroll-y class="modal-body">
					<view v-if="hasUnreturned" class="form-warn">
						<text class="form-warn-txt">当前存在未销假记录，学工系统可能会提示需先销假后才能提交。</text>
					</view>

					<!-- 请假类型 -->
					<view class="f-sec">
						<text class="f-label">请假类型</text>
						<view class="chip-grid">
							<view
								v-for="tp in leaveTypes"
								:key="tp"
								class="chip-item"
								:class="{ 'chip-active': leaveForm.leaveType === tp }"
								@tap="leaveForm.leaveType = tp"
							>
								<text class="chip-txt" :class="{ 'chip-txt-active': leaveForm.leaveType === tp }">{{ tp }}</text>
							</view>
						</view>
					</view>

					<!-- 请假时间 -->
					<view class="f-sec">
						<view class="f-label-row">
							<text class="f-label">请假起止时间</text>
							<text class="f-days-badge">约 {{ computedDays }} 天</text>
						</view>
						<view class="time-row">
							<text class="time-tag">开始</text>
							<picker mode="date" :value="leaveForm.beginDate" @change="onLeaveDateChange('beginDate', $event)" class="time-picker">
								<view class="picker-box">{{ leaveForm.beginDate }}</view>
							</picker>
							<picker mode="selector" :range="hourOptions" :value="hourIndex(leaveForm.beginHour)" @change="onLeaveHourChange('beginHour', $event)" class="hour-picker">
								<view class="picker-box">{{ leaveForm.beginHour }}:00</view>
							</picker>
						</view>
						<view class="time-row" style="margin-top: 14rpx;">
							<text class="time-tag">结束</text>
							<picker mode="date" :value="leaveForm.endDate" @change="onLeaveDateChange('endDate', $event)" class="time-picker">
								<view class="picker-box">{{ leaveForm.endDate }}</view>
							</picker>
							<picker mode="selector" :range="hourOptions" :value="hourIndex(leaveForm.endHour)" @change="onLeaveHourChange('endHour', $event)" class="hour-picker">
								<view class="picker-box">{{ leaveForm.endHour }}:00</view>
							</picker>
						</view>
					</view>

					<!-- 外出地点与事由 -->
					<view class="f-sec">
						<text class="f-label">外出地点（必填）</text>
						<input class="f-input" v-model="leaveForm.outAddress" maxlength="50" placeholder="例如：重庆市渝北区 / 回家" />

						<text class="f-label" style="margin-top: 22rpx;">请假事由（必填）</text>
						<textarea class="f-textarea" v-model="leaveForm.leaveThing" maxlength="200" placeholder="请简述请假原因" />
					</view>

					<!-- 家长与联系信息（本地记忆） -->
					<view class="f-sec">
						<view class="f-label-row">
							<text class="f-label">已告知家长</text>
							<view class="yn-row">
								<view class="yn-btn" :class="{ 'yn-active': leaveForm.isTell === '1' }" @tap="leaveForm.isTell = '1'">
									<text class="yn-txt" :class="{ 'yn-txt-active': leaveForm.isTell === '1' }">是</text>
								</view>
								<view class="yn-btn" :class="{ 'yn-active': leaveForm.isTell === '0' }" @tap="leaveForm.isTell = '0'">
									<text class="yn-txt" :class="{ 'yn-txt-active': leaveForm.isTell === '0' }">否</text>
								</view>
							</view>
						</view>

						<view class="two-col">
							<view class="col-item">
								<text class="f-sub-label">监护人姓名</text>
								<input class="f-input" v-model="leaveForm.jhrName" maxlength="20" placeholder="家长姓名" />
							</view>
							<view class="col-item">
								<text class="f-sub-label">监护人电话</text>
								<input class="f-input" v-model="leaveForm.jhrPhone" type="number" maxlength="15" placeholder="家长手机号" />
							</view>
						</view>

						<view class="two-col" style="margin-top: 16rpx;">
							<view class="col-item">
								<text class="f-sub-label">本人手机号</text>
								<input class="f-input" v-model="leaveForm.stuMoveTel" type="number" maxlength="15" placeholder="本人手机号" />
							</view>
							<view class="col-item">
								<text class="f-sub-label">备用电话（选填）</text>
								<input class="f-input" v-model="leaveForm.stuOtherTel" type="number" maxlength="15" placeholder="选填" />
							</view>
						</view>
					</view>

					<!-- 交通方式 -->
					<view class="f-sec">
						<text class="f-label">去程交通方式</text>
						<view class="chip-grid">
							<view
								v-for="v in vehicleOptions"
								:key="'go-' + v"
								class="chip-item"
								:class="{ 'chip-active': leaveForm.goVehicle === v }"
								@tap="leaveForm.goVehicle = v"
							>
								<text class="chip-txt" :class="{ 'chip-txt-active': leaveForm.goVehicle === v }">{{ v }}</text>
							</view>
						</view>

						<text class="f-label" style="margin-top: 22rpx;">返程交通方式</text>
						<view class="chip-grid">
							<view
								v-for="v in vehicleOptions"
								:key="'bk-' + v"
								class="chip-item"
								:class="{ 'chip-active': leaveForm.backVehicle === v }"
								@tap="leaveForm.backVehicle = v"
							>
								<text class="chip-txt" :class="{ 'chip-txt-active': leaveForm.backVehicle === v }">{{ v }}</text>
							</view>
						</view>
					</view>

					<view style="height: 36rpx;"></view>
				</scroll-view>

				<view class="modal-foot">
					<view class="submit-btn" :class="{ 'submit-disabled': submitting }" @tap="submitLeave">
						<text class="submit-btn-txt">{{ submitting ? '正在免密提交至学工...' : '提交请假申请' }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 原生表单弹窗 2：节假日去向登记 -->
		<view v-if="showHolidayModal" class="modal-mask" @tap.self="closeHolidayForm">
			<view class="modal-sheet modal-sheet-sm">
				<view class="modal-head">
					<text class="modal-title">节假日去向登记</text>
					<text class="modal-close" @tap="closeHolidayForm">取消</text>
				</view>

				<scroll-view scroll-y class="modal-body">
					<view class="hol-batch-tip" v-if="holidayBatch && holidayBatch.name">
						<text class="hol-batch-tip-t">当前批次：{{ holidayBatch.name }}</text>
					</view>

					<view class="f-sec">
						<text class="f-label">假期去向</text>
						<view class="dest-row">
							<view class="dest-card" :class="{ 'dest-active': holidayForm.outType === '1' }" @tap="holidayForm.outType = '1'">
								<text class="dest-title" :class="{ 'dest-title-active': holidayForm.outType === '1' }">留校</text>
								<text class="dest-sub">假期留宿校内</text>
							</view>
							<view class="dest-card" :class="{ 'dest-active': holidayForm.outType === '2' }" @tap="holidayForm.outType = '2'">
								<text class="dest-title" :class="{ 'dest-title-active': holidayForm.outType === '2' }">外出</text>
								<text class="dest-sub">返家 / 旅游 / 实习等</text>
							</view>
						</view>
					</view>

					<view v-if="holidayForm.outType === '2'">
						<view class="f-sec">
							<text class="f-label">外出类型</text>
							<view class="chip-grid">
								<view
									v-for="tp in holidayOutTypes"
									:key="tp"
									class="chip-item"
									:class="{ 'chip-active': holidayForm.outReason === tp }"
									@tap="holidayForm.outReason = tp"
								>
									<text class="chip-txt" :class="{ 'chip-txt-active': holidayForm.outReason === tp }">{{ tp }}</text>
								</view>
							</view>
						</view>

						<view class="f-sec">
							<text class="f-label">外出起止时间</text>
							<view class="time-row">
								<text class="time-tag">离校</text>
								<picker mode="date" :value="holidayForm.beginDate" @change="onHolidayDateChange('beginDate', $event)" class="time-picker">
									<view class="picker-box">{{ holidayForm.beginDate }}</view>
								</picker>
								<picker mode="selector" :range="hourOptions" :value="hourIndex(holidayForm.beginHour)" @change="onHolidayHourChange('beginHour', $event)" class="hour-picker">
									<view class="picker-box">{{ holidayForm.beginHour }}:00</view>
								</picker>
							</view>
							<view class="time-row" style="margin-top: 14rpx;">
								<text class="time-tag">返校</text>
								<picker mode="date" :value="holidayForm.endDate" @change="onHolidayDateChange('endDate', $event)" class="time-picker">
									<view class="picker-box">{{ holidayForm.endDate }}</view>
								</picker>
								<picker mode="selector" :range="hourOptions" :value="hourIndex(holidayForm.endHour)" @change="onHolidayHourChange('endHour', $event)" class="hour-picker">
									<view class="picker-box">{{ holidayForm.endHour }}:00</view>
								</picker>
							</view>
						</view>

						<view class="f-sec">
							<text class="f-label">去向地点（必填）</text>
							<input class="f-input" v-model="holidayForm.outAddress" maxlength="50" placeholder="例如：重庆市沙坪坝区" />

							<text class="f-label" style="margin-top: 20rpx;">紧急联系电话（选填）</text>
							<input class="f-input" v-model="holidayForm.phone" type="number" maxlength="15" placeholder="家长或本人手机号" />
						</view>
					</view>

					<view style="height: 30rpx;"></view>
				</scroll-view>

				<view class="modal-foot">
					<view class="submit-btn" :class="{ 'submit-disabled': submitting }" @tap="submitHoliday">
						<text class="submit-btn-txt">{{ submitting ? '正在免密提交至学工...' : '提交去向登记' }}</text>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { getOfficialRedirectUrl, isDemoAccount } from '@/utils/auth.js';

const LEAVE_CACHE_KEY = 'xgLeaveCache';
const HOLIDAY_CACHE_KEY = 'xgHolidayCache';
const LEAVE_DEFAULTS_KEY = 'xgLeaveDefaults';

const pad2 = (n) => (n < 10 ? '0' + n : '' + n);

function nowShort() {
	const d = new Date();
	return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatDate(d) {
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function defaultTimeWindow() {
	const start = new Date(Date.now() + 2 * 3600 * 1000);
	const end = new Date(start.getTime() + 24 * 3600 * 1000);
	return {
		beginDate: formatDate(start),
		beginHour: pad2(start.getHours()),
		endDate: formatDate(end),
		endHour: pad2(end.getHours())
	};
}

export default {
	data() {
		const hours = [];
		for (let i = 0; i < 24; i++) hours.push(pad2(i));
		const tw = defaultTimeWindow();
		return {
			mode: 'leave',
			loading: false,
			submitting: false,
			errorMsg: '',
			leaveList: [],
			leaveSyncAt: '',
			holidayBatch: null,
			holidayList: [],
			holidaySyncAt: '',

			showLeaveModal: false,
			showHolidayModal: false,
			hourOptions: hours,
			leaveTypes: ['返家', '事假', '病假', '实习', '求职', '培训', '旅游', '社会实践'],
			vehicleOptions: ['汽车', '火车', '飞机', '自行车', '其他'],
			holidayOutTypes: ['返家', '旅游', '实习', '探亲', '社会实践', '其他'],

			leaveForm: {
				leaveType: '返家',
				beginDate: tw.beginDate,
				beginHour: tw.beginHour,
				endDate: tw.endDate,
				endHour: tw.endHour,
				outAddress: '',
				leaveThing: '',
				isTell: '1',
				jhrName: '',
				jhrPhone: '',
				stuMoveTel: '',
				stuOtherTel: '',
				goVehicle: '汽车',
				backVehicle: '汽车'
			},
			holidayForm: {
				outType: '1',
				outReason: '返家',
				beginDate: tw.beginDate,
				beginHour: '09',
				endDate: tw.endDate,
				endHour: '18',
				outAddress: '',
				phone: ''
			}
		};
	},
	computed: {
		hasUnreturned() {
			return this.leaveList.some((it) => String(it.returnStatus || '').indexOf('未销假') !== -1);
		},
		computedDays() {
			const s = new Date(`${this.leaveForm.beginDate.replace(/-/g, '/')} ${this.leaveForm.beginHour}:00:00`).getTime();
			const e = new Date(`${this.leaveForm.endDate.replace(/-/g, '/')} ${this.leaveForm.endHour}:00:00`).getTime();
			if (!isFinite(s) || !isFinite(e) || e <= s) return '0.00';
			return ((e - s) / 86400000).toFixed(2);
		}
	},
	onLoad(options) {
		if (options && options.tab === 'holiday') this.mode = 'holiday';
		this.loadCaches();
		this.syncCurrent(false);
	},
	methods: {
		goBack() {
			uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
		},
		hourIndex(h) {
			const idx = this.hourOptions.indexOf(h);
			return idx >= 0 ? idx : 8;
		},
		onLeaveDateChange(field, e) {
			this.leaveForm[field] = e.detail.value;
		},
		onLeaveHourChange(field, e) {
			this.leaveForm[field] = this.hourOptions[Number(e.detail.value)] || '08';
		},
		onHolidayDateChange(field, e) {
			this.holidayForm[field] = e.detail.value;
		},
		onHolidayHourChange(field, e) {
			this.holidayForm[field] = this.hourOptions[Number(e.detail.value)] || '09';
		},
		loadCaches() {
			try {
				const lc = uni.getStorageSync(LEAVE_CACHE_KEY);
				if (lc && Array.isArray(lc.items)) {
					this.leaveList = lc.items;
					this.leaveSyncAt = lc.syncAt || '';
				}
				const hc = uni.getStorageSync(HOLIDAY_CACHE_KEY);
				if (hc && Array.isArray(hc.items)) {
					this.holidayList = hc.items;
					this.holidayBatch = hc.batch || null;
					this.holidaySyncAt = hc.syncAt || '';
				}
				const df = uni.getStorageSync(LEAVE_DEFAULTS_KEY);
				if (df && typeof df === 'object') {
					this.leaveForm.jhrName = df.jhrName || '';
					this.leaveForm.jhrPhone = df.jhrPhone || '';
					this.leaveForm.stuMoveTel = df.stuMoveTel || '';
					this.leaveForm.stuOtherTel = df.stuOtherTel || '';
					this.leaveForm.outAddress = df.outAddress || '';
					this.holidayForm.outAddress = df.outAddress || '';
					this.holidayForm.phone = df.jhrPhone || df.stuMoveTel || '';
				}
			} catch (e) {}
		},
		saveLeaveDefaults() {
			try {
				uni.setStorageSync(LEAVE_DEFAULTS_KEY, {
					jhrName: this.leaveForm.jhrName.trim(),
					jhrPhone: this.leaveForm.jhrPhone.trim(),
					stuMoveTel: this.leaveForm.stuMoveTel.trim(),
					stuOtherTel: this.leaveForm.stuOtherTel.trim(),
					outAddress: this.leaveForm.outAddress.trim()
				});
			} catch (e) {}
		},
		openLeaveForm() {
			const tw = defaultTimeWindow();
			this.leaveForm.beginDate = tw.beginDate;
			this.leaveForm.beginHour = tw.beginHour;
			this.leaveForm.endDate = tw.endDate;
			this.leaveForm.endHour = tw.endHour;
			this.showLeaveModal = true;
		},
		closeLeaveForm() {
			if (this.submitting) return;
			this.showLeaveModal = false;
		},
		openHolidayForm() {
			const tw = defaultTimeWindow();
			this.holidayForm.beginDate = tw.beginDate;
			this.holidayForm.endDate = tw.endDate;
			this.showHolidayModal = true;
		},
		closeHolidayForm() {
			if (this.submitting) return;
			this.showHolidayModal = false;
		},
		switchMode(m) {
			if (this.mode === m) return;
			this.mode = m;
			this.errorMsg = '';
			if ((m === 'leave' && this.leaveList.length === 0) || (m === 'holiday' && this.holidayList.length === 0 && !this.holidayBatch)) {
				this.syncCurrent(false);
			}
		},
		auditClass(st) {
			const s = String(st || '');
			if (s.indexOf('通过') !== -1) return 'st-pass';
			if (s.indexOf('驳回') !== -1 || s.indexOf('不通过') !== -1) return 'st-reject';
			return 'st-wait';
		},
		returnClass(st) {
			const s = String(st || '');
			if (s.indexOf('未销假') !== -1) return 'st-warn';
			return 'st-muted';
		},
		async syncCurrent(showToast = false) {
			if (this.loading) return;
			if (isDemoAccount()) {
				this.loadCaches();
				if (showToast) uni.showToast({ title: '演示数据已刷新', icon: 'none' });
				return;
			}
			// #ifndef APP-PLUS
			this.errorMsg = '仅支持在 App 端同步学工系统数据';
			return;
			// #endif
			this.loading = true;
			this.errorMsg = '';
			const targetMode = this.mode;
			try {
				const url = await getOfficialRedirectUrl('FTjv24', true);
				const data = await this.scrapeXgInHiddenWebview(url, targetMode);
				const syncAt = nowShort();
				if (targetMode === 'leave') {
					this.leaveList = data.items || [];
					this.leaveSyncAt = syncAt;
					uni.setStorageSync(LEAVE_CACHE_KEY, { items: this.leaveList, syncAt });
				} else {
					this.holidayList = data.items || [];
					this.holidayBatch = data.batch || null;
					this.holidaySyncAt = syncAt;
					uni.setStorageSync(HOLIDAY_CACHE_KEY, { items: this.holidayList, batch: this.holidayBatch, syncAt });
				}
				if (showToast) {
					uni.showToast({ title: '同步成功', icon: 'none' });
				}
			} catch (err) {
				this.errorMsg = (err && err.message) || '同步失败，请稍后重试';
				if (showToast) uni.showToast({ title: this.errorMsg, icon: 'none' });
			} finally {
				this.loading = false;
			}
		},
		scrapeXgInHiddenWebview(loginUrl, targetMode) {
			return new Promise((resolve, reject) => {
				// #ifdef APP-PLUS
				let wv = null;
				let done = false;
				let pollTimer = null;
				let timeoutTimer = null;

				const finish = (ok, val) => {
					if (done) return;
					done = true;
					if (pollTimer) clearInterval(pollTimer);
					if (timeoutTimer) clearTimeout(timeoutTimer);
					try { wv && wv.close(); } catch (e) {}
					ok ? resolve(val) : reject(val);
				};

				try {
					wv = plus.webview.create('', 'xg_lv_' + Date.now(), {
						top: '-2000px', left: '-2000px', width: '900px', height: '900px', opacity: 0
					});
				} catch (e) {
					finish(false, new Error('创建隐藏窗口失败'));
					return;
				}

				wv.overrideUrlLoading({ mode: 'reject', match: '.*catchxgleave://.*' }, (e) => {
					try {
						const raw = (e.url.split('data=')[1] || '').split('&')[0];
						const parsed = JSON.parse(decodeURIComponent(raw));
						finish(true, parsed);
					} catch (err) {}
				});

				const modeJson = JSON.stringify(targetMode);

				pollTimer = setInterval(() => {
					if (done) return;
					try {
						const curUrl = (wv.getURL() || '').toLowerCase();
						if (curUrl.indexOf('xg.cqepc.cn') === -1) return;
						wv.evalJS(`(function(){
							try {
								var mode = ${modeJson};
								var href = (location.href || '').toLowerCase();
								if (href.indexOf('sso/account/login') !== -1) {
									if (!window.__xgEntered) {
										window.__xgEntered = true;
										window.open = function(u){ if(u) location.href = u; };
										var fallbackClick = function(){
											var a = document.querySelector('.xsjy a');
											if (a) { a.removeAttribute('target'); a.click(); if (a.parentElement) a.parentElement.click(); }
										};
										fetch('/SSO/Account/JsAnalogLogin?type=XG&guid=', { credentials: 'same-origin' })
											.then(function(r){ return r.json(); })
											.then(function(d){ if (d && d.msg) location.href = d.msg; else fallbackClick(); })
											.catch(fallbackClick);
									}
									return;
								}
								if (href.indexOf('systemform/main.htm') !== -1) {
									if (!window.__xgJumped) {
										window.__xgJumped = true;
										location.href = mode === 'leave'
											? 'http://xg.cqepc.cn/sys/SystemForm/Leave/StuAllLeaveManage.aspx'
											: 'http://xg.cqepc.cn/sys/SystemForm/Leave/StuLeave.aspx';
									}
									return;
								}
								var isLeavePage = mode === 'leave' && href.indexOf('stuallleavemanage.aspx') !== -1;
								var isHolidayPage = mode === 'holiday' && href.indexOf('stuleave.aspx') !== -1;
								if (!isLeavePage && !isHolidayPage) return;
								if (document.readyState !== 'complete') return;

								var gv = document.querySelector('#GridView1') || document.querySelector('table[id*="GridView"]');
								var items = [];
								if (gv) {
									var trs = gv.querySelectorAll('tr');
									for (var r = 1; r < trs.length; r++) {
										var tds = trs[r].querySelectorAll('td');
										if (tds.length < 5) continue;
										var cols = [];
										for (var c = 0; c < tds.length; c++) cols.push((tds[c].innerText || '').replace(/\\s+/g, ' ').trim());
										if (mode === 'leave' && cols.length >= 8) {
											items.push({
												timeRange: cols[2],
												days: cols[3],
												reasonType: cols[4],
												location: cols[5],
												auditStatus: cols[6],
												returnStatus: cols[7]
											});
										} else if (mode === 'holiday' && cols.length >= 8) {
											items.push({
												holidayName: cols[3],
												destType: cols[4],
												outTime: cols[5],
												outType: cols[6],
												location: cols[7]
											});
										}
									}
								}

								var batch = null;
								if (mode === 'holiday') {
									var orderId = '';
									var bName = '', hStart = '', hEnd = '', rStart = '', rEnd = '', bStatus = '';
									var sel = document.querySelector('#Holiday');
									if (sel && sel.options && sel.selectedIndex >= 0) {
										orderId = sel.value || '';
										bName = (sel.options[sel.selectedIndex].text || '').trim();
									}
									var allTds = document.querySelectorAll('td');
									for (var k = 0; k < allTds.length - 1; k++) {
										var kTxt = (allTds[k].innerText || '').replace(/\\s+/g, '');
										var vTxt = (allTds[k + 1].innerText || '').replace(/\\s+/g, ' ').trim();
										if (!bName && (kTxt === '假期：' || kTxt === '假期:')) bName = vTxt;
										else if (kTxt.indexOf('放假开始时间') !== -1) hStart = vTxt;
										else if (kTxt.indexOf('放假结束时间') !== -1) hEnd = vTxt;
										else if (kTxt.indexOf('去向登记开始时间') !== -1) rStart = vTxt;
										else if (kTxt.indexOf('去向登记结束时间') !== -1) rEnd = vTxt;
										else if (kTxt === '状态：' || kTxt === '状态:') bStatus = vTxt;
									}
									if (bName || orderId) {
										batch = {
											orderId: orderId,
											name: bName,
											holidayRange: (hStart && hEnd) ? (hStart + ' 至 ' + hEnd) : (hStart || hEnd),
											regRange: (rStart && rEnd) ? (rStart + ' 至 ' + rEnd) : (rStart || rEnd),
											status: bStatus
										};
									}
								}
								window.top.location.href = 'catchxgleave://?data=' + encodeURIComponent(JSON.stringify({ items: items, batch: batch }));
							} catch (e) {}
						})();`);
					} catch (e) {}
				}, 350);

				wv.loadURL(loginUrl);
				timeoutTimer = setTimeout(() => finish(false, new Error('学工系统响应超时，请稍后重试')), 18000);
				// #endif
			});
		},
		async submitLeave() {
			if (this.submitting) return;
			// #ifndef APP-PLUS
			uni.showToast({ title: '仅支持在 App 端提交', icon: 'none' });
			return;
			// #endif

			const f = this.leaveForm;
			const startTs = new Date(`${f.beginDate.replace(/-/g, '/')} ${f.beginHour}:00:00`).getTime();
			const endTs = new Date(`${f.endDate.replace(/-/g, '/')} ${f.endHour}:00:00`).getTime();
			if (!isFinite(startTs) || !isFinite(endTs) || endTs <= startTs) {
				uni.showToast({ title: '结束时间必须晚于开始时间', icon: 'none' });
				return;
			}
			if (!f.outAddress.trim()) {
				uni.showToast({ title: '请填写外出地点', icon: 'none' });
				return;
			}
			if (!f.leaveThing.trim()) {
				uni.showToast({ title: '请填写请假事由', icon: 'none' });
				return;
			}
			if (!f.jhrName.trim() || !f.jhrPhone.trim()) {
				uni.showToast({ title: '请填写监护人姓名和电话', icon: 'none' });
				return;
			}
			if (!f.stuMoveTel.trim()) {
				uni.showToast({ title: '请填写本人手机号', icon: 'none' });
				return;
			}

			this.saveLeaveDefaults();
			if (isDemoAccount()) {
				const syncAt = nowShort();
				this.leaveList.unshift({
					timeRange: `${f.beginDate} ${f.beginHour}:00 至 ${f.endDate} ${f.endHour}:00`,
					days: `${this.computedDays}天`,
					reasonType: f.leaveType,
					location: f.outAddress.trim(),
					auditStatus: '审核中（演示）',
					returnStatus: '未销假'
				});
				this.leaveSyncAt = syncAt;
				uni.setStorageSync(LEAVE_CACHE_KEY, { items: this.leaveList, syncAt });
				this.showLeaveModal = false;
				this.leaveForm.leaveThing = '';
				uni.showToast({ title: '演示模式：已模拟提交', icon: 'success' });
				return;
			}
			this.submitting = true;
			const payload = {
				leaveType: f.leaveType,
				beginDate: f.beginDate,
				beginHour: f.beginHour,
				endDate: f.endDate,
				endHour: f.endHour,
				days: this.computedDays,
				outAddress: f.outAddress.trim(),
				leaveThing: f.leaveThing.trim(),
				isTell: f.isTell,
				jhrName: f.jhrName.trim(),
				jhrPhone: f.jhrPhone.trim(),
				stuMoveTel: f.stuMoveTel.trim(),
				stuOtherTel: f.stuOtherTel.trim(),
				goVehicle: f.goVehicle,
				backVehicle: f.backVehicle
			};

			try {
				const url = await getOfficialRedirectUrl('FTjv24', true);
				const res = await this.submitInHiddenWebview(url, 'leave', payload);
				this.submitting = false;
				if (res.ok) {
					this.showLeaveModal = false;
					this.leaveForm.leaveThing = '';
					uni.showToast({ title: res.msg || '请假申请已提交', icon: 'success' });
					setTimeout(() => this.syncCurrent(false), 600);
				} else {
					uni.showModal({
						title: '学工系统提示',
						content: res.msg || '提交未成功，请检查填写内容',
						showCancel: false
					});
				}
			} catch (err) {
				this.submitting = false;
				uni.showToast({ title: (err && err.message) || '提交失败，请重试', icon: 'none' });
			}
		},
		async submitHoliday() {
			if (this.submitting) return;
			// #ifndef APP-PLUS
			uni.showToast({ title: '仅支持在 App 端提交', icon: 'none' });
			return;
			// #endif

			const f = this.holidayForm;
			if (f.outType === '2' && !f.outAddress.trim()) {
				uni.showToast({ title: '请填写外出地点', icon: 'none' });
				return;
			}

			if (isDemoAccount()) {
				const syncAt = nowShort();
				this.holidayList.unshift({
					holidayName: (this.holidayBatch && this.holidayBatch.name) || '节假日去向登记',
					destType: f.outType === '1' ? '留校' : '外出',
					outTime: f.outType === '1' ? '' : `${f.beginDate} ${f.beginHour}:00 至 ${f.endDate} ${f.endHour}:00`,
					outType: f.outType === '1' ? '' : f.outReason,
					location: f.outType === '1' ? '校内宿舍' : f.outAddress.trim()
				});
				this.holidaySyncAt = syncAt;
				uni.setStorageSync(HOLIDAY_CACHE_KEY, { items: this.holidayList, batch: this.holidayBatch, syncAt });
				this.showHolidayModal = false;
				uni.showToast({ title: '演示模式：已模拟登记', icon: 'success' });
				return;
			}

			this.submitting = true;
			const payload = {
				orderId: (this.holidayBatch && this.holidayBatch.orderId) || '',
				outType: f.outType,
				outReason: f.outReason,
				beginDate: f.beginDate,
				beginHour: f.beginHour,
				endDate: f.endDate,
				endHour: f.endHour,
				outAddress: f.outAddress.trim(),
				phone: f.phone.trim()
			};

			try {
				const url = await getOfficialRedirectUrl('FTjv24', true);
				const res = await this.submitInHiddenWebview(url, 'holiday', payload);
				this.submitting = false;
				if (res.ok) {
					this.showHolidayModal = false;
					uni.showToast({ title: res.msg || '去向登记已提交', icon: 'success' });
					setTimeout(() => this.syncCurrent(false), 600);
				} else {
					uni.showModal({
						title: '学工系统提示',
						content: res.msg || '登记未成功，请检查批次状态',
						showCancel: false
					});
				}
			} catch (err) {
				this.submitting = false;
				uni.showToast({ title: (err && err.message) || '提交失败，请重试', icon: 'none' });
			}
		},
		submitInHiddenWebview(loginUrl, kind, payload) {
			return new Promise((resolve, reject) => {
				// #ifdef APP-PLUS
				let wv = null;
				let done = false;
				let pollTimer = null;
				let timeoutTimer = null;

				const finish = (ok, val) => {
					if (done) return;
					done = true;
					if (pollTimer) clearInterval(pollTimer);
					if (timeoutTimer) clearTimeout(timeoutTimer);
					try { wv && wv.close(); } catch (e) {}
					ok ? resolve(val) : reject(val);
				};

				try {
					wv = plus.webview.create('', 'xg_sub_' + Date.now(), {
						top: '-2000px', left: '-2000px', width: '900px', height: '900px', opacity: 0
					});
				} catch (e) {
					finish(false, new Error('创建隐藏窗口失败'));
					return;
				}

				wv.overrideUrlLoading({ mode: 'reject', match: '.*catchxgres://.*' }, (e) => {
					try {
						const raw = (e.url.split('data=')[1] || '').split('&')[0];
						const parsed = JSON.parse(decodeURIComponent(raw));
						finish(true, parsed);
					} catch (err) {}
				});

				const kindJson = JSON.stringify(kind);
				const payloadJson = JSON.stringify(payload);

				pollTimer = setInterval(() => {
					if (done) return;
					try {
						const curUrl = (wv.getURL() || '').toLowerCase();
						if (curUrl.indexOf('xg.cqepc.cn') === -1) return;
						wv.evalJS(`(function(){
							try {
								var kind = ${kindJson};
								var p = ${payloadJson};
								var href = (location.href || '').toLowerCase();
								var sendRes = function(obj){
									window.top.location.href = 'catchxgres://?data=' + encodeURIComponent(JSON.stringify(obj));
								};

								// Intercept alert / confirm to capture server result
								if (!window.__xgAlertHooked) {
									window.__xgAlertHooked = true;
									window.confirm = function(){ return true; };
									window.alert = function(msg){
										var m = String(msg || '').trim();
										var ok = m.indexOf('成功') !== -1 || m.indexOf('已保存') !== -1 || m.indexOf('已提交') !== -1;
										sendRes({ ok: ok, msg: m });
									};
								}

								if (href.indexOf('sso/account/login') !== -1) {
									if (!window.__xgEntered) {
										window.__xgEntered = true;
										window.open = function(u){ if(u) location.href = u; };
										var fallbackClick = function(){
											var a = document.querySelector('.xsjy a');
											if (a) { a.removeAttribute('target'); a.click(); if (a.parentElement) a.parentElement.click(); }
										};
										fetch('/SSO/Account/JsAnalogLogin?type=XG&guid=', { credentials: 'same-origin' })
											.then(function(r){ return r.json(); })
											.then(function(d){ if (d && d.msg) location.href = d.msg; else fallbackClick(); })
											.catch(fallbackClick);
									}
									return;
								}

								if (href.indexOf('systemform/main.htm') !== -1) {
									if (!window.__xgJumped) {
										window.__xgJumped = true;
										if (kind === 'leave') {
											location.href = 'http://xg.cqepc.cn/sys/SystemForm/Leave/StuAllLeaveManage_Edit.aspx?Status=Add';
										} else if (p.orderId) {
											location.href = 'http://xg.cqepc.cn/sys/SystemForm/Leave/StuLeave_Edit.aspx?Status=Add&OrderId=' + encodeURIComponent(p.orderId);
										} else {
											location.href = 'http://xg.cqepc.cn/sys/SystemForm/Leave/StuLeave.aspx';
										}
									}
									return;
								}

								// If holiday list opened to find orderId
								if (kind === 'holiday' && href.indexOf('stuleave.aspx') !== -1) {
									if (document.readyState !== 'complete') return;
									if (!window.__xgHolJumped) {
										window.__xgHolJumped = true;
										var sel = document.querySelector('#Holiday');
										var oid = (sel && sel.value) || '';
										if (!oid) {
											sendRes({ ok: false, msg: '当前暂无开放的节假日去向批次' });
											return;
										}
										location.href = 'http://xg.cqepc.cn/sys/SystemForm/Leave/StuLeave_Edit.aspx?Status=Add&OrderId=' + encodeURIComponent(oid);
									}
									return;
								}

								function setVal(id, val) {
									var el = document.getElementById(id);
									if (!el) return;
									el.value = val;
									try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
									try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
								}
								function setRadio(name, val) {
									var list = document.querySelectorAll('input[type="radio"][name="' + name + '"]');
									for (var i = 0; i < list.length; i++) {
										if (list[i].value === val) {
											list[i].checked = true;
											try { list[i].dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
											return true;
										}
									}
									return false;
								}

								// 1) Daily Leave Form
								if (kind === 'leave' && href.indexOf('stuallleavemanage_edit.aspx') !== -1) {
									if (document.readyState !== 'complete') return;
									if (window.__xgSubmitted) return;
									var saveBtn = document.getElementById('Save');
									if (!saveBtn) return;
									window.__xgSubmitted = true;

									setVal('AllLeave1_LeaveBeginDate', p.beginDate);
									setVal('AllLeave1_LeaveBeginTime', p.beginHour);
									setVal('AllLeave1_LeaveEndDate', p.endDate);
									setVal('AllLeave1_LeaveEndTime', p.endHour);
									setVal('AllLeave1_LeaveNumNo', p.days);
									setRadio('AllLeave1$LeaveType', p.leaveType);
									setVal('AllLeave1_OutAddress', p.outAddress);
									setRadio('AllLeave1$IsTellRbl', p.isTell);
									setVal('AllLeave1_JHRName', p.jhrName);
									setVal('AllLeave1_JHRPhone', p.jhrPhone);
									setVal('AllLeave1_WithNumNo', '0');
									setVal('AllLeave1_StuMoveTel', p.stuMoveTel);
									if (p.stuOtherTel) setVal('AllLeave1_StuOtherTel', p.stuOtherTel);
									setVal('AllLeave1_GoDate', p.beginDate);
									setVal('AllLeave1_GoTime', p.beginHour);
									setRadio('AllLeave1$GoVehicle', p.goVehicle);
									setVal('AllLeave1_BackDate', p.endDate);
									setVal('AllLeave1_BackTime', p.endHour);
									setRadio('AllLeave1$BackVehicle', p.backVehicle);
									setVal('AllLeave1_LeaveThing', p.leaveThing);

									setTimeout(function(){
										saveBtn.click();
									}, 250);
									return;
								}

								// 2) Holiday Destination Form
								if (kind === 'holiday' && href.indexOf('stuleave_edit.aspx') !== -1) {
									if (document.readyState !== 'complete') return;
									if (window.__xgSubmitted) return;
									var saveBtn2 = document.getElementById('Save');
									if (!saveBtn2) return;

									if (p.outType === '2') {
										var outRadio = document.getElementById('OutType_1');
										if (outRadio && !outRadio.checked) {
											if (!window.__xgOutSwitched) {
												window.__xgOutSwitched = true;
												outRadio.click();
											}
											return;
										}
										window.__xgSubmitted = true;
										// Populate dynamic "外出" fields by label / id heuristics
										var rows = document.querySelectorAll('tr');
										for (var i = 0; i < rows.length; i++) {
											var txt = (rows[i].innerText || '').replace(/\\s+/g, '');
											var inps = rows[i].querySelectorAll('input[type="text"], textarea');
											var sels = rows[i].querySelectorAll('select');
											var radios = rows[i].querySelectorAll('input[type="radio"]');
											if (txt.indexOf('开始') !== -1 || txt.indexOf('离校') !== -1) {
												if (inps[0]) inps[0].value = p.beginDate;
												if (sels[0]) sels[0].value = p.beginHour;
											} else if (txt.indexOf('结束') !== -1 || txt.indexOf('返校') !== -1) {
												if (inps[0]) inps[0].value = p.endDate;
												if (sels[0]) sels[0].value = p.endHour;
											} else if (txt.indexOf('地点') !== -1 || txt.indexOf('地址') !== -1 || txt.indexOf('去向') !== -1) {
												if (inps[0] && !inps[0].value) inps[0].value = p.outAddress;
											} else if (txt.indexOf('电话') !== -1 || txt.indexOf('手机') !== -1) {
												if (inps[0] && !inps[0].value && p.phone) inps[0].value = p.phone;
											} else if (txt.indexOf('外出类型') !== -1 || txt.indexOf('事由') !== -1) {
												if (sels[0]) {
													for (var o = 0; o < sels[0].options.length; o++) {
														if (sels[0].options[o].text.indexOf(p.outReason) !== -1) {
															sels[0].selectedIndex = o;
															break;
														}
													}
												} else if (radios.length) {
													for (var rd = 0; rd < radios.length; rd++) {
														if ((radios[rd].value || '').indexOf(p.outReason) !== -1) radios[rd].checked = true;
													}
												}
											}
										}
										setTimeout(function(){ saveBtn2.click(); }, 250);
									} else {
										var stayRadio = document.getElementById('OutType_0');
										if (stayRadio && !stayRadio.checked) stayRadio.checked = true;
										window.__xgSubmitted = true;
										setTimeout(function(){ saveBtn2.click(); }, 250);
									}
									return;
								}

								// If redirected back to list page after submit without alert
								if (window.__xgSubmitted && (href.indexOf('stuallleavemanage.aspx') !== -1 || href.indexOf('stuleave.aspx') !== -1)) {
									sendRes({ ok: true, msg: '提交成功' });
								}
							} catch (e) {}
						})();`);
					} catch (e) {}
				}, 350);

				wv.loadURL(loginUrl);
				timeoutTimer = setTimeout(() => finish(false, new Error('提交超时，请刷新列表确认是否已提交')), 22000);
				// #endif
			});
		},
		async openXgPage(targetName, autoNew = false) {
			uni.showLoading({ title: '正在免密进入...', mask: true });
			try {
				const url = await getOfficialRedirectUrl('FTjv24', true);
				uni.hideLoading();
				const extra = `&xgTarget=${encodeURIComponent(targetName)}&title=${encodeURIComponent(targetName)}${autoNew ? '&xgAutoNew=1' : ''}`;
				uni.navigateTo({
					url: `/pages/webview/webview?url=${encodeURIComponent(url)}&autoEnterXg=1${extra}`
				});
			} catch (e) {
				uni.hideLoading();
				uni.showToast({ title: '进入学工失败，请重试', icon: 'none' });
			}
		}
	}
};
</script>

<style scoped>
.lv-page { min-height: 100vh; background: #F8FAFC; display: flex; flex-direction: column; }
.status-bar { height: var(--status-bar-height, 28px); background: #FFFFFF; }
.nav-bar {
	height: 46px; padding: 0 18px; background: #FFFFFF;
	display: flex; align-items: center; justify-content: space-between;
	border-bottom: 1px solid #F1F5F9;
}
.nav-back { width: 60px; font-size: 14px; font-weight: 500; color: #1A1A1A; }
.nav-title { font-size: 16px; font-weight: 700; color: #0F172A; }
.nav-action { width: 60px; text-align: right; font-size: 13px; font-weight: 600; color: #184A8C; }

.seg-wrap { padding: 18rpx 28rpx 10rpx; background: #FFFFFF; }
.seg-box { display: flex; background: #F1F5F9; border-radius: 18rpx; padding: 6rpx; }
.seg-item { flex: 1; height: 64rpx; border-radius: 14rpx; display: flex; align-items: center; justify-content: center; }
.seg-item.active { background: #FFFFFF; box-shadow: 0 4rpx 12rpx rgba(15, 23, 42, 0.06); }
.seg-text { font-size: 26rpx; font-weight: 500; color: #64748B; }
.seg-text-active { color: #0F172A; font-weight: 700; }

.lv-scroll { flex: 1; padding: 20rpx 28rpx 0; box-sizing: border-box; }

.hero-card {
	background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	border-radius: 26rpx; padding: 28rpx; color: #FFFFFF;
	box-shadow: 0 12rpx 28rpx rgba(24, 74, 140, 0.2);
}
.hero-warn {
	background: linear-gradient(135deg, #C2410C 0%, #EA580C 100%);
	box-shadow: 0 12rpx 28rpx rgba(234, 88, 12, 0.2);
}
.hero-badge {
	display: inline-block; font-size: 23rpx; font-weight: 700; color: #FFFFFF;
	background: rgba(255, 255, 255, 0.18); padding: 6rpx 18rpx; border-radius: 999rpx;
}
.hero-desc {
	display: block; margin-top: 14rpx; font-size: 24rpx; line-height: 1.55;
	color: rgba(255, 255, 255, 0.9);
}
.hero-actions { margin-top: 24rpx; display: flex; gap: 16rpx; }
.hero-btn-primary {
	flex: 1; height: 74rpx; border-radius: 18rpx; background: #FFFFFF;
	display: flex; align-items: center; justify-content: center;
}
.hero-btn-primary-txt { font-size: 26rpx; font-weight: 700; color: #184A8C; }
.hero-warn .hero-btn-primary-txt { color: #C2410C; }
.hero-btn-ghost {
	padding: 0 28rpx; height: 74rpx; border-radius: 18rpx;
	background: rgba(255, 255, 255, 0.16);
	display: flex; align-items: center; justify-content: center;
}
.hero-btn-ghost-txt { font-size: 25rpx; font-weight: 600; color: #FFFFFF; }

.batch-card {
	background: #FFFFFF; border-radius: 24rpx; padding: 26rpx;
	border: 1px solid #E2E8F0; box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, 0.04);
}
.batch-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16rpx; }
.batch-name { font-size: 31rpx; font-weight: 700; color: #0F172A; }
.batch-st { font-size: 21rpx; font-weight: 700; padding: 6rpx 16rpx; border-radius: 999rpx; }
.st-open { background: #ECFDF5; color: #059669; }
.st-closed { background: #F1F5F9; color: #64748B; }
.batch-row { display: flex; align-items: center; justify-content: space-between; padding: 10rpx 0; border-top: 1px solid #F8FAFC; }
.batch-k { font-size: 24rpx; color: #64748B; }
.batch-v { font-size: 24rpx; font-weight: 600; color: #0F172A; }
.batch-actions { margin-top: 20rpx; display: flex; gap: 14rpx; }
.batch-actions .hero-btn-primary { background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%); }
.batch-actions .hero-btn-primary-txt { color: #FFFFFF; }
.batch-btn-ghost {
	padding: 0 26rpx; height: 74rpx; border-radius: 18rpx; background: #F1F5F9;
	display: flex; align-items: center; justify-content: center;
}
.batch-btn-ghost-txt { font-size: 24rpx; font-weight: 600; color: #475569; }

.sync-bar { display: flex; justify-content: space-between; align-items: center; padding: 22rpx 6rpx 14rpx; }
.sync-txt { font-size: 22rpx; color: #94A3B8; }
.sync-count { font-size: 22rpx; font-weight: 600; color: #64748B; }

.empty-card {
	background: #FFFFFF; border-radius: 22rpx; padding: 64rpx 36rpx;
	text-align: center; border: 1px solid #EEF2F6;
}
.empty-title { display: block; font-size: 29rpx; font-weight: 600; color: #334155; }
.empty-sub { display: block; margin-top: 12rpx; font-size: 23rpx; color: #94A3B8; line-height: 1.6; }

.card-list { display: flex; flex-direction: column; gap: 18rpx; }
.rec-card {
	background: #FFFFFF; border-radius: 22rpx; padding: 24rpx 26rpx;
	border: 1px solid #EEF2F6; box-shadow: 0 4rpx 14rpx rgba(15, 23, 42, 0.03);
}
.rec-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.rec-type-row { display: flex; align-items: center; gap: 12rpx; }
.type-pill {
	font-size: 22rpx; font-weight: 700; color: #184A8C;
	background: rgba(24, 74, 140, 0.09); padding: 4rpx 16rpx; border-radius: 999rpx;
}
.days-txt { font-size: 28rpx; font-weight: 700; color: #0F172A; }
.hol-name { font-size: 28rpx; font-weight: 700; color: #0F172A; flex: 1; }

.status-pills { display: flex; align-items: center; gap: 8rpx; flex-shrink: 0; }
.st-pill { font-size: 20rpx; font-weight: 600; padding: 4rpx 14rpx; border-radius: 999rpx; }
.st-pass { background: #ECFDF5; color: #059669; }
.st-wait { background: #EFF6FF; color: #2563EB; }
.st-reject { background: #FEF2F2; color: #DC2626; }
.st-warn { background: #FFF7ED; color: #EA580C; }
.st-muted { background: #F1F5F9; color: #64748B; }

.rec-time { display: block; margin-top: 16rpx; font-size: 26rpx; font-weight: 600; color: #334155; }
.rec-foot {
	margin-top: 14rpx; padding-top: 14rpx; border-top: 1px solid #F1F5F9;
	display: flex; align-items: center; gap: 14rpx;
}
.rec-loc-k { font-size: 22rpx; color: #94A3B8; }
.rec-loc-v { font-size: 24rpx; color: #475569; flex: 1; }
.bottom-pad { height: 60rpx; }

/* 原生填报底部弹窗 */
.modal-mask {
	position: fixed; top: 0; right: 0; bottom: 0; left: 0;
	background: rgba(15, 23, 42, 0.45);
	display: flex; flex-direction: column; justify-content: flex-end;
	z-index: 999;
}
.modal-sheet {
	background: #F8FAFC; border-radius: 32rpx 32rpx 0 0;
	height: 88vh; display: flex; flex-direction: column; overflow: hidden;
}
.modal-sheet-sm { height: auto; max-height: 84vh; }
.modal-head {
	background: #FFFFFF; padding: 28rpx 32rpx;
	display: flex; align-items: center; justify-content: space-between;
	border-bottom: 1px solid #F1F5F9;
}
.modal-title { font-size: 32rpx; font-weight: 700; color: #0F172A; }
.modal-close { font-size: 27rpx; font-weight: 600; color: #64748B; }
.modal-body { flex: 1; padding: 22rpx 26rpx; box-sizing: border-box; }
.modal-foot {
	background: #FFFFFF; padding: 20rpx 28rpx calc(24rpx + env(safe-area-inset-bottom));
	border-top: 1px solid #F1F5F9;
}

.form-warn {
	background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 16rpx;
	padding: 16rpx 20rpx; margin-bottom: 18rpx;
}
.form-warn-txt { font-size: 23rpx; color: #C2410C; line-height: 1.5; }
.hol-batch-tip {
	background: #EFF6FF; border-radius: 14rpx; padding: 14rpx 20rpx; margin-bottom: 18rpx;
}
.hol-batch-tip-t { font-size: 24rpx; font-weight: 600; color: #184A8C; }

.f-sec {
	background: #FFFFFF; border-radius: 22rpx; padding: 24rpx;
	margin-bottom: 18rpx; border: 1px solid #EEF2F6;
}
.f-label-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14rpx; }
.f-label { display: block; font-size: 25rpx; font-weight: 700; color: #1E293B; margin-bottom: 14rpx; }
.f-label-row .f-label { margin-bottom: 0; }
.f-sub-label { display: block; font-size: 22rpx; color: #64748B; margin-bottom: 8rpx; }
.f-days-badge {
	font-size: 22rpx; font-weight: 700; color: #184A8C;
	background: rgba(24, 74, 140, 0.1); padding: 4rpx 14rpx; border-radius: 999rpx;
}

.chip-grid { display: flex; flex-wrap: wrap; gap: 12rpx; }
.chip-item {
	padding: 12rpx 24rpx; border-radius: 999rpx; background: #F1F5F9;
	border: 1px solid transparent;
}
.chip-active { background: rgba(24, 74, 140, 0.1); border-color: #184A8C; }
.chip-txt { font-size: 24rpx; color: #475569; font-weight: 500; }
.chip-txt-active { color: #184A8C; font-weight: 700; }

.time-row { display: flex; align-items: center; gap: 12rpx; }
.time-tag { font-size: 24rpx; font-weight: 600; color: #64748B; width: 58rpx; }
.time-picker { flex: 1; }
.hour-picker { width: 150rpx; }
.picker-box {
	height: 72rpx; line-height: 72rpx; padding: 0 20rpx;
	background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 14rpx;
	font-size: 26rpx; font-weight: 600; color: #0F172A; text-align: center;
}

.f-input {
	height: 74rpx; padding: 0 20rpx; background: #F8FAFC;
	border: 1px solid #E2E8F0; border-radius: 14rpx; font-size: 26rpx; color: #0F172A;
}
.f-textarea {
	width: 100%; height: 150rpx; padding: 16rpx 20rpx; box-sizing: border-box;
	background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 14rpx;
	font-size: 26rpx; color: #0F172A; line-height: 1.5;
}

.two-col { display: flex; gap: 14rpx; }
.col-item { flex: 1; }

.yn-row { display: flex; gap: 12rpx; }
.yn-btn {
	padding: 8rpx 26rpx; border-radius: 999rpx; background: #F1F5F9;
}
.yn-active { background: #184A8C; }
.yn-txt { font-size: 24rpx; color: #64748B; font-weight: 600; }
.yn-txt-active { color: #FFFFFF; }

.dest-row { display: flex; gap: 16rpx; }
.dest-card {
	flex: 1; padding: 24rpx 20rpx; border-radius: 18rpx;
	background: #F8FAFC; border: 2px solid #E2E8F0; text-align: center;
}
.dest-active { background: rgba(24, 74, 140, 0.07); border-color: #184A8C; }
.dest-title { display: block; font-size: 30rpx; font-weight: 700; color: #334155; }
.dest-title-active { color: #184A8C; }
.dest-sub { display: block; margin-top: 6rpx; font-size: 22rpx; color: #94A3B8; }

.submit-btn {
	height: 86rpx; border-radius: 20rpx;
	background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	display: flex; align-items: center; justify-content: center;
	box-shadow: 0 10rpx 24rpx rgba(24, 74, 140, 0.24);
}
.submit-disabled { opacity: 0.6; }
.submit-btn-txt { font-size: 29rpx; font-weight: 700; color: #FFFFFF; }
</style>
