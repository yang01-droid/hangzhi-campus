<template>
	<view class="er-page">
		<view class="status-bar"></view>

		<view class="nav-bar">
			<text class="nav-back" @tap="goBack">‹ 返回</text>
			<text class="nav-title">空教室查询</text>
			<text class="nav-action" @tap="openOfficialWeb">原页</text>
		</view>

		<!-- 筛选面板 -->
		<view class="filter-card">
			<view class="picker-row">
				<picker mode="selector" :range="weekLabels" :value="weekIdx" @change="onWeekChange" class="pk-item">
					<view class="pk-pill">
						<text class="pk-lbl">周次</text>
						<text class="pk-val">第 {{ week }} 周 ▾</text>
					</view>
				</picker>
				<picker mode="selector" :range="dayLabels" :value="dayIdx" @change="onDayChange" class="pk-item">
					<view class="pk-pill">
						<text class="pk-lbl">星期</text>
						<text class="pk-val">{{ dayLabels[dayIdx] }} ▾</text>
					</view>
				</picker>
			</view>

			<!-- 节次多选 -->
			<text class="sec-hint">选择节次（可多选，查询同时段空闲教室）</text>
			<view class="slot-grid">
				<view
					v-for="slot in slots"
					:key="slot.key"
					class="slot-pill"
					:class="{ active: selectedSlots.includes(slot.key) }"
					@tap="toggleSlot(slot.key)"
				>
					<text class="slot-txt" :class="{ 'slot-txt-active': selectedSlots.includes(slot.key) }">{{ slot.label }}</text>
				</view>
			</view>

			<!-- 搜索 + 查询按钮 -->
			<view class="action-row">
				<input
					v-model="keyword"
					class="kw-input"
					placeholder="过滤教学楼或教室号（如 实训 / 301）"
					placeholder-style="color: #94A3B8;"
				/>
				<view class="query-btn" :class="{ disabled: loading }" @tap="queryEmptyRooms">
					<text class="query-btn-txt">{{ loading ? '查询中...' : '查询' }}</text>
				</view>
			</view>
		</view>

		<!-- 结果列表 -->
		<scroll-view scroll-y class="er-scroll">
			<view v-if="errorMsg" class="err-card">
				<text class="err-title">{{ errorMsg }}</text>
				<text class="err-sub">如教务系统内网波动或需单独选校区，可直接点下方免密进入教务原页查询。</text>
				<view class="err-btn" @tap="openOfficialWeb">
					<text class="err-btn-txt">免密打开教务原页 ›</text>
				</view>
			</view>

			<view v-else-if="!hasQueried && !loading" class="empty-box">
				<text class="empty-title">选好周次与节次，点击「查询」</text>
				<text class="empty-desc">将自动通过教务系统实时检索当前时段空闲教室，并按教学楼分组展示。</text>
			</view>

			<view v-else-if="!loading && groupedRooms.length === 0" class="empty-box">
				<text class="empty-title">该时段暂无匹配的空教室</text>
				<text class="empty-desc">可以尝试减少选中节次、清空楼栋过滤关键词，或点右上角「原页」核对。</text>
			</view>

			<view v-else class="grp-list">
				<text class="res-summary">共找到 {{ totalMatched }} 间空闲教室 · {{ groupedRooms.length }} 栋楼宇</text>
				<view class="bld-card" v-for="grp in groupedRooms" :key="grp.building">
					<view class="bld-head">
						<text class="bld-name">{{ grp.building }}</text>
						<view class="bld-head-right">
							<text v-if="canLocateGroup(grp)" class="bld-map-btn" @tap="locateBuildingOnMap(grp)">地图 ›</text>
							<text class="bld-count">{{ grp.rooms.length }} 间</text>
						</view>
					</view>
					<view class="room-grid">
						<view
							class="room-chip"
							v-for="r in grp.rooms"
							:key="r.cdbh || r.cdmc"
							@tap="locateRoomOnMap(r)"
						>
							<text class="room-name">{{ r.cdmc }}</text>
							<text class="room-meta">{{ r.zws ? (r.zws + '座') : (r.cdlbmc || '教室') }}</text>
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
import { getDemoEmptyRooms } from '@/utils/demoData.js';
import { matchCampusPoi } from '@/utils/campusMapData.js';

const GLOBAL_UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';

export default {
	data() {
		const now = new Date();
		const jsDay = now.getDay(); // 0=Sun
		const dayIdx = jsDay === 0 ? 6 : jsDay - 1;
		return {
			week: 1,
			totalWeeks: 20,
			dayIdx,
			dayLabels: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
			slots: [
				{ key: '1-2', label: '上午 1-2', bits: (1 << 0) | (1 << 1) },
				{ key: '3-4', label: '上午 3-4', bits: (1 << 2) | (1 << 3) },
				{ key: '5-6', label: '中午 5-6', bits: (1 << 4) | (1 << 5) },
				{ key: '7-8', label: '下午 7-8', bits: (1 << 6) | (1 << 7) },
				{ key: '9-10', label: '下午 9-10', bits: (1 << 8) | (1 << 9) },
				{ key: '11-12', label: '晚上 11-12', bits: (1 << 10) | (1 << 11) },
				{ key: '13-14', label: '晚上 13-14', bits: (1 << 12) | (1 << 13) }
			],
			selectedSlots: ['1-2'],
			keyword: '',
			loading: false,
			hasQueried: false,
			errorMsg: '',
			rooms: [],
			jwCookie: ''
		};
	},
	computed: {
		weekLabels() {
			return Array.from({ length: this.totalWeeks }, (_, i) => `第 ${i + 1} 周`);
		},
		weekIdx() {
			return Math.max(0, Math.min(this.totalWeeks - 1, this.week - 1));
		},
		filteredRooms() {
			const kw = String(this.keyword || '').trim().toLowerCase();
			if (!kw) return this.rooms;
			return this.rooms.filter((r) => {
				const s = `${r.cdmc || ''} ${r.lh || ''} ${r.jxlmc || ''} ${r.cdlbmc || ''}`.toLowerCase();
				return s.includes(kw);
			});
		},
		totalMatched() {
			return this.filteredRooms.length;
		},
		groupedRooms() {
			const map = {};
			for (const r of this.filteredRooms) {
				const bld = String(r.jxlmc || r.lh || r.xqmc || '其他教学楼').trim() || '其他教学楼';
				if (!map[bld]) map[bld] = [];
				map[bld].push(r);
			}
			return Object.keys(map)
				.sort()
				.map((building) => ({ building, rooms: map[building] }));
		}
	},
	onLoad() {
		this.initDefaultWeekAndSlot();
	},
	methods: {
		goBack() {
			uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
		},
		resolveRoomMapTarget(r) {
			const code = String((r && (r.cdmc || r.cdbh)) || '').trim();
			if (/(?:^|[^a-z0-9])d1\d+/i.test(code)) return 'D1';
			if (/(?:^|[^a-z0-9])d2\d+/i.test(code)) return 'D2';
			return '';
		},
		canLocateGroup(grp) {
			if (!grp) return false;
			if ((grp.rooms || []).some((r) => !!this.resolveRoomMapTarget(r))) return true;
			return !!matchCampusPoi(grp.building);
		},
		openCampusMapQuery(q) {
			const target = String(q || '').trim();
			if (!target) return;
			uni.navigateTo({
				url: `/pages/campus-map/campus-map?query=${encodeURIComponent(target)}&from=${encodeURIComponent('空教室')}`
			});
		},
		locateRoomOnMap(r) {
			const target = this.resolveRoomMapTarget(r);
			if (target) {
				this.openCampusMapQuery(target);
				return;
			}
			const bld = String((r && (r.jxlmc || r.lh)) || '').trim();
			if (matchCampusPoi(bld)) {
				this.openCampusMapQuery(bld);
			}
		},
		locateBuildingOnMap(grp) {
			const rooms = (grp && grp.rooms) || [];
			const hasD1 = rooms.some((r) => this.resolveRoomMapTarget(r) === 'D1');
			const hasD2 = rooms.some((r) => this.resolveRoomMapTarget(r) === 'D2');
			if (hasD1 && hasD2) {
				uni.showActionSheet({
					itemList: ['精技楼（D1 开头教室）', '崇德楼（D2 开头教室）'],
					success: (res) => {
						this.openCampusMapQuery(res.tapIndex === 0 ? 'D1' : 'D2');
					}
				});
				return;
			}
			if (hasD1) {
				this.openCampusMapQuery('D1');
				return;
			}
			if (hasD2) {
				this.openCampusMapQuery('D2');
				return;
			}
			const bld = String((grp && grp.building) || '').trim();
			if (matchCampusPoi(bld)) {
				this.openCampusMapQuery(bld);
			}
		},
		initDefaultWeekAndSlot() {
			try {
				const s = uni.getStorageSync('scheduleSettings');
				if (s) {
					if (s.totalWeeks) this.totalWeeks = Number(s.totalWeeks) || 20;
					if (s.semesterStartDate) {
						const start = new Date(s.semesterStartDate.replace(/-/g, '/') + ' 00:00:00');
						const diff = Math.floor((Date.now() - start.getTime()) / 86400000);
						this.week = Math.max(1, Math.min(this.totalWeeks, Math.floor(diff / 7) + 1));
					}
				}
			} catch (e) {}
			const hr = new Date().getHours();
			if (hr < 10) this.selectedSlots = ['1-2'];
			else if (hr < 12) this.selectedSlots = ['3-4'];
			else if (hr < 14) this.selectedSlots = ['5-6'];
			else if (hr < 16) this.selectedSlots = ['7-8'];
			else if (hr < 18) this.selectedSlots = ['9-10'];
			else this.selectedSlots = ['11-12'];
		},
		onWeekChange(e) {
			this.week = Number(e.detail.value) + 1;
		},
		onDayChange(e) {
			this.dayIdx = Number(e.detail.value);
		},
		toggleSlot(key) {
			const idx = this.selectedSlots.indexOf(key);
			if (idx >= 0) {
				if (this.selectedSlots.length > 1) this.selectedSlots.splice(idx, 1);
			} else {
				this.selectedSlots.push(key);
			}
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
		async queryEmptyRooms() {
			if (this.loading) return;
			if (isDemoAccount()) {
				this.errorMsg = '';
				this.hasQueried = true;
				this.rooms = getDemoEmptyRooms();
				return;
			}
			// #ifndef APP-PLUS
			this.errorMsg = '空教室查询仅支持在 App 端调用教务系统';
			return;
			// #endif
			this.loading = true;
			this.errorMsg = '';
			try {
				const cookie = await this.ensureJwCookie();
				const now = new Date();
				const y = now.getFullYear();
				const m = now.getMonth() + 1;
				const startYear = m < 8 ? y - 1 : y;
				const terms = m < 8
					? [{ xnm: String(startYear), xqm: '12' }, { xnm: String(startYear), xqm: '3' }]
					: [{ xnm: String(startYear), xqm: '3' }, { xnm: String(startYear), xqm: '12' }];

				const zcd = Math.pow(2, this.week - 1);
				let jcd = 0;
				for (const s of this.slots) {
					if (this.selectedSlots.includes(s.key)) jcd += s.bits;
				}
				const xqj = this.dayIdx + 1;

				let items = null;
				for (const term of terms) {
					const body =
						`fwzt=cx&xqh_id=&xnm=${term.xnm}&xqm=${term.xqm}` +
						`&cdlb_id=&cdejlb_id=&qszws=&jszws=&cdmc=&lh=&jyfs=0&cdjylx=` +
						`&zcd=${zcd}&xqj=${xqj}&jcd=${jcd}` +
						`&_search=false&queryModel.showCount=500&queryModel.currentPage=1&queryModel.sortName=cdbh&queryModel.sortOrder=asc`;
					const res = await uni.request({
						url: 'http://jw.cqepc.cn/jwglxt/cdjy/cdjy_cxKxcdlb.html?doType=query&gnmkdm=N2155',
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
						items = parsed.items;
						if (items.length > 0) break;
					}
				}

				if (items === null) {
					this.jwCookie = '';
					this.errorMsg = '教务系统未返回空教室列表（可能未开放该接口或登录已过期）';
				} else {
					this.rooms = items;
					this.hasQueried = true;
				}
			} catch (err) {
				this.jwCookie = '';
				this.errorMsg = (err && err.message) || '查询失败，请检查校园网络后重试';
			} finally {
				this.loading = false;
			}
		},
		async openOfficialWeb() {
			try {
				uni.showLoading({ title: '正在免密进入教务...', mask: true });
				const url = await getOfficialRedirectUrl('K5lL416');
				uni.hideLoading();
				uni.navigateTo({
					url: `/pages/webview/webview?url=${encodeURIComponent(url)}&title=${encodeURIComponent('教务系统 · 空教室')}`
				});
			} catch (e) {
				uni.hideLoading();
				uni.showToast({ title: '打开教务失败，请稍后重试', icon: 'none' });
			}
		}
	}
};
</script>

<style scoped>
.er-page {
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

.filter-card {
	background: #FFFFFF;
	padding: 20rpx 28rpx 24rpx;
	border-bottom: 1px solid #EEF2F6;
}
.picker-row { display: flex; gap: 16rpx; }
.pk-item { flex: 1; }
.pk-pill {
	background: #F8FAFC;
	border: 1px solid #E2E8F0;
	border-radius: 16rpx;
	padding: 16rpx 22rpx;
	display: flex;
	align-items: center;
	justify-content: space-between;
}
.pk-lbl { font-size: 23rpx; color: #64748B; }
.pk-val { font-size: 26rpx; font-weight: 700; color: #0F172A; }

.sec-hint { display: block; margin-top: 20rpx; font-size: 22rpx; color: #94A3B8; }
.slot-grid {
	margin-top: 12rpx;
	display: flex;
	flex-wrap: wrap;
	gap: 12rpx;
}
.slot-pill {
	width: calc(33.33% - 8rpx);
	height: 62rpx;
	border-radius: 14rpx;
	background: #F1F5F9;
	display: flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
}
.slot-pill.active { background: #184A8C; }
.slot-txt { font-size: 24rpx; font-weight: 600; color: #475569; }
.slot-txt-active { color: #FFFFFF; }

.action-row {
	margin-top: 20rpx;
	display: flex;
	gap: 14rpx;
	align-items: center;
}
.kw-input {
	flex: 1;
	height: 74rpx;
	padding: 0 22rpx;
	background: #F8FAFC;
	border: 1px solid #E2E8F0;
	border-radius: 16rpx;
	font-size: 25rpx;
	color: #0F172A;
}
.query-btn {
	height: 74rpx;
	padding: 0 34rpx;
	border-radius: 16rpx;
	background: linear-gradient(135deg, #184A8C 0%, #2563EB 100%);
	display: flex;
	align-items: center;
	justify-content: center;
}
.query-btn.disabled { opacity: 0.55; }
.query-btn-txt { font-size: 26rpx; font-weight: 600; color: #FFFFFF; }

.er-scroll { flex: 1; padding: 20rpx 28rpx 0; box-sizing: border-box; }
.empty-box { margin-top: 120rpx; padding: 0 36rpx; text-align: center; }
.empty-title { display: block; font-size: 30rpx; font-weight: 600; color: #334155; }
.empty-desc { display: block; margin-top: 12rpx; font-size: 24rpx; color: #94A3B8; line-height: 1.6; }

.err-card {
	background: #FFF7ED;
	border: 1px solid #FED7AA;
	border-radius: 22rpx;
	padding: 28rpx;
	text-align: center;
}
.err-title { display: block; font-size: 27rpx; font-weight: 700; color: #C2410C; }
.err-sub { display: block; margin-top: 10rpx; font-size: 23rpx; color: #9A3412; line-height: 1.5; }
.err-btn {
	margin: 22rpx auto 0;
	display: inline-flex;
	padding: 14rpx 32rpx;
	border-radius: 999rpx;
	background: #EA580C;
}
.err-btn-txt { font-size: 24rpx; font-weight: 600; color: #FFFFFF; }

.res-summary { display: block; font-size: 23rpx; color: #64748B; margin-bottom: 16rpx; padding-left: 6rpx; }
.bld-card {
	background: #FFFFFF;
	border-radius: 22rpx;
	padding: 24rpx;
	margin-bottom: 20rpx;
	border: 1px solid #EEF2F6;
}
.bld-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16rpx; }
.bld-head-right { display: flex; align-items: center; gap: 12rpx; }
.bld-map-btn { font-size: 22rpx; font-weight: 700; color: #2563EB; background: rgba(37, 99, 235, 0.08); padding: 4rpx 14rpx; border-radius: 999rpx; }
.bld-name { font-size: 29rpx; font-weight: 700; color: #0F172A; }
.bld-count { font-size: 22rpx; font-weight: 600; color: #184A8C; background: rgba(24, 74, 140, 0.08); padding: 4rpx 14rpx; border-radius: 999rpx; }

.room-grid { display: flex; flex-wrap: wrap; gap: 12rpx; }
.room-chip {
	width: calc(33.33% - 8rpx);
	background: #F8FAFC;
	border: 1px solid #E2E8F0;
	border-radius: 14rpx;
	padding: 14rpx 10rpx;
	box-sizing: border-box;
	text-align: center;
}
.room-name { display: block; font-size: 24rpx; font-weight: 700; color: #0F172A; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.room-meta { display: block; margin-top: 4rpx; font-size: 20rpx; color: #64748B; }
.bottom-pad { height: 60rpx; }
</style>
