/**
 * utils/demoData.js
 * 演示账号（20280001 / admin）全链路离线模拟数据
 * 仅在本地生效，不请求学校任何真实系统，退出登录时由 clearAuthStorage 彻底清理。
 */

export const DEMO_STU_ID = '20280001';
export const DEMO_PASSWORD = 'admin';

function pad2(n) {
	return n < 10 ? '0' + n : '' + n;
}

function offsetDateStr(days) {
	const d = new Date(Date.now() + days * 86400000);
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getDemoEmptyRooms() {
	return [
		{ cdbh: 'D1102', cdmc: 'D1102', lh: 'D区一教学楼', zws: '100', cdlbmc: '多媒体教室' },
		{ cdbh: 'D1105', cdmc: 'D1105', lh: 'D区一教学楼', zws: '60', cdlbmc: '多媒体教室' },
		{ cdbh: 'D1108', cdmc: 'D1108', lh: 'D区一教学楼', zws: '100', cdlbmc: '多媒体教室' },
		{ cdbh: 'D1204', cdmc: 'D1204', lh: 'D区一教学楼', zws: '80', cdlbmc: '多媒体教室' },
		{ cdbh: 'D1306', cdmc: 'D1306', lh: 'D区一教学楼', zws: '60', cdlbmc: '多媒体教室' },
		{ cdbh: 'D1312', cdmc: 'D1312', lh: 'D区一教学楼', zws: '100', cdlbmc: '多媒体教室' },
		{ cdbh: 'B2101', cdmc: 'B2101', lh: 'B区教学楼', zws: '80', cdlbmc: '普通教室' },
		{ cdbh: 'B2103', cdmc: 'B2103', lh: 'B区教学楼', zws: '60', cdlbmc: '普通教室' },
		{ cdbh: 'B2205', cdmc: 'B2205', lh: 'B区教学楼', zws: '80', cdlbmc: '多媒体教室' },
		{ cdbh: 'B3302', cdmc: 'B3302', lh: 'B区教学楼', zws: '100', cdlbmc: '阶梯教室' }
	];
}

export function getDemoCourses() {
	return [
		{ id: 'demo_1', kcmc: 'Java面向对象编程', cdmc: 'D1204', xm: '陈明', zcd: '1-20周', dayIndex: 1, startSection: 1, span: 2, bgColor: '#4F7CFF' },
		{ id: 'demo_2', kcmc: '计算机网络基础', cdmc: 'D1306', xm: '张伟', zcd: '1-20周', dayIndex: 1, startSection: 3, span: 2, bgColor: '#F59E0B' },
		{ id: 'demo_3', kcmc: '数据结构与算法', cdmc: 'D1204', xm: '周涛', zcd: '1-20周', dayIndex: 1, startSection: 7, span: 2, bgColor: '#8B5CF6' },
		{ id: 'demo_4', kcmc: '大学英语', cdmc: 'B2205', xm: '李雪', zcd: '1-20周', dayIndex: 2, startSection: 1, span: 2, bgColor: '#EC4899' },
		{ id: 'demo_5', kcmc: '体育与健康', cdmc: '田径场', xm: '王强', zcd: '1-20周', dayIndex: 2, startSection: 5, span: 2, bgColor: '#06B6D4' },
		{ id: 'demo_6', kcmc: 'Web前端开发实训', cdmc: '实训楼A302', xm: '赵敏', zcd: '1-20周', dayIndex: 3, startSection: 3, span: 2, bgColor: '#3B82F6' },
		{ id: 'demo_7', kcmc: 'Java面向对象编程', cdmc: 'D1204', xm: '陈明', zcd: '1-20周', dayIndex: 4, startSection: 1, span: 2, bgColor: '#4F7CFF' },
		{ id: 'demo_8', kcmc: '形势与政策', cdmc: 'B3302', xm: '张同学', zcd: '1-20周', dayIndex: 4, startSection: 5, span: 2, bgColor: '#EF4444' },
		{ id: 'demo_9', kcmc: '高等数学(上)', cdmc: 'B2103', xm: '林静', zcd: '1-20周', dayIndex: 5, startSection: 3, span: 2, bgColor: '#10B981' },
		{ id: 'demo_10', kcmc: '计算机网络基础', cdmc: 'D1306', xm: '张伟', zcd: '1-20周', dayIndex: 7, startSection: 3, span: 2, bgColor: '#F59E0B' },
		{ id: 'demo_11', kcmc: '数据结构与算法', cdmc: 'D1204', xm: '周涛', zcd: '1-20周', dayIndex: 7, startSection: 7, span: 2, bgColor: '#8B5CF6' }
	];
}

export function seedDemoAccount() {
	const now = new Date();
	const syncAt = `${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

	uni.setStorageSync('isDemoMode', true);
	uni.setStorageSync('isLogin', true);
	uni.setStorageSync('authToken', 'DEMO_TOKEN_20280001');
	uni.setStorageSync('stuId', DEMO_STU_ID);
	uni.setStorageSync('userName', '航职演示');
	uni.setStorageSync('className', '2028级软件技术1班');
	uni.setStorageSync('majorName', '软件技术');
	uni.setStorageSync('gender', '男');
	uni.setStorageSync('myPhone', '13800008888');
	uni.setStorageSync('myDormRoom', '演示楼A101');

	// 课表（周一至周日每日均有课，含完整 1-20 周，方便随时演示与查看小组件）
	uni.setStorageSync('myCourses', getDemoCourses());

	// 水电账单
	uni.setStorageSync('billCache', {
		room: '演示楼A101',
		amount: '24.50',
		details: [
			{ batch: '2028-11 宿舍电费', amount: '16.50' },
			{ batch: '2028-11 宿舍水费', amount: '8.00' }
		]
	});

	// 第二课堂
	uni.setStorageSync('secondClassCache', {
		score: '6.50',
		hours: '48.0'
	});

	// 综合测评
	uni.setStorageSync('xgJudgeCache', [
		{
			stuId: DEMO_STU_ID,
			name: '航职演示',
			className: '2028级软件技术1班',
			major: '软件技术',
			score: '91.60',
			classRank: '3',
			majorRank: '8',
			schoolRank: '42',
			year: '2027-2028学年'
		},
		{
			stuId: DEMO_STU_ID,
			name: '航职演示',
			className: '2028级软件技术1班',
			major: '软件技术',
			score: '89.20',
			classRank: '5',
			majorRank: '14',
			schoolRank: '76',
			year: '2026-2027学年'
		}
	]);

	// 日常请假记录
	uni.setStorageSync('xgLeaveCache', {
		syncAt,
		items: [
			{
				timeRange: `${offsetDateStr(-10)} 08:00 至 ${offsetDateStr(-8)} 18:00`,
				days: '2.42天',
				reasonType: '返家',
				location: '重庆市渝北区',
				auditStatus: '审核通过',
				returnStatus: '已销假'
			},
			{
				timeRange: `${offsetDateStr(-25)} 13:00 至 ${offsetDateStr(-24)} 13:00`,
				days: '1.00天',
				reasonType: '事假',
				location: '重庆市沙坪坝区',
				auditStatus: '审核通过',
				returnStatus: '已销假'
			}
		]
	});

	// 节假日去向
	uni.setStorageSync('xgHolidayCache', {
		syncAt,
		batch: {
			orderId: 'demo_71',
			name: '2028国庆去向登记',
			holidayRange: '2028-10-01 至 2028-10-07',
			regRange: '2028-09-22 至 2028-09-30',
			status: '开启'
		},
		items: [
			{
				holidayName: '2028端午去向登记',
				destType: '外出',
				outTime: '2028-05-27 17:00 至 2028-05-30 20:00',
				outType: '返家',
				location: '重庆市渝北区'
			}
		]
	});

	// 考试安排（放在校历未来几天，自动显示倒计时与「考」角标）
	uni.setStorageSync('examScheduleCache', {
		syncAt,
		items: [
			{
				kcmc: 'Java面向对象编程',
				kssj: `${offsetDateStr(5)}(09:00-11:00)`,
				cdmc: 'D1204',
				zwh: '18',
				xqmc: '渝北校区',
				ksmc: '期末考试'
			},
			{
				kcmc: '计算机网络基础',
				kssj: `${offsetDateStr(8)}(14:30-16:30)`,
				cdmc: 'B2103',
				zwh: '09',
				xqmc: '渝北校区',
				ksmc: '期末考试'
			},
			{
				kcmc: '高等数学(上)',
				kssj: `${offsetDateStr(12)}(09:00-11:00)`,
				cdmc: 'B3302',
				zwh: '26',
				xqmc: '渝北校区',
				ksmc: '期末考试'
			}
		]
	});
}
