/**
 * utils/courseReminder.js
 * 课前 30 分钟本地通知提醒（UTS 原生静态 BroadcastReceiver + AlarmManager + 开机重建）
 * + Android 桌面课表小组件同步与一键添加
 */

// #ifdef APP-PLUS
import {
	canNativeHyperFocus,
	canNativeScheduleExact,
	cancelNativeClassCountdown,
	fireNativeTestAlarm,
	showNativeClassCountdown,
	syncNativeAlarms
} from '@/uni_modules/hz-widget';
// #endif
import { getDemoCourses } from '@/utils/demoData.js';
import { resolveDayForDate } from '@/utils/campusEnhance.js';

const REMINDER_ENABLED_KEY = 'hz_course_reminder_enabled';
const DEMO_COURSES_VER_KEY = 'hz_demo_courses_ver';
const DEMO_COURSES_VER = 'demo_v4_with_sun';
const DEFAULT_TIME_MAP = {
	1: '09:00', 2: '09:50', 3: '10:50', 4: '11:40',
	5: '13:00', 6: '13:40', 7: '14:00', 8: '14:50',
	9: '15:50', 10: '16:40', 11: '18:30', 12: '19:20',
	13: '20:10', 14: '21:00'
};
const DEFAULT_END_MAP = {
	1: '09:40', 2: '10:30', 3: '11:30', 4: '12:20',
	5: '13:40', 6: '13:50', 7: '14:40', 8: '15:30',
	9: '16:30', 10: '17:20', 11: '19:10', 12: '20:00',
	13: '20:50', 14: '21:40'
};

export function isCourseReminderEnabled() {
	try {
		const v = uni.getStorageSync(REMINDER_ENABLED_KEY);
		return v === '' || v === undefined || v === null ? true : !!v;
	} catch (e) {
		return true;
	}
}

export function ensureNotificationPermission(promptSettingsIfDenied = false) {
	return new Promise((resolve) => {
		// #ifdef APP-PLUS
		try {
			if (plus.os.name !== 'Android') return resolve(true);
			const Build = plus.android.importClass('android.os.Build');
			if (Build.VERSION.SDK_INT < 33) return resolve(true);
			plus.android.requestPermissions(
				['android.permission.POST_NOTIFICATIONS'],
				(res) => {
					const granted = res && Array.isArray(res.granted) && res.granted.length > 0;
					if (!granted && promptSettingsIfDenied) {
						uni.showModal({
							title: '需要开启通知权限',
							content: '请在系统设置中允许「航职校园」发送通知（建议同时开启锁屏通知与悬浮通知），否则课前 30 分钟提醒无法弹出。',
							confirmText: '去开启',
							success: (m) => {
								if (m.confirm) openAppNotificationSettings();
							}
						});
					}
					resolve(granted);
				},
				() => resolve(false)
			);
			return;
		} catch (e) {}
		// #endif
		resolve(true);
	});
}

export function openAppNotificationSettings() {
	// #ifdef APP-PLUS
	try {
		if (plus.os.name !== 'Android') return;
		const main = plus.android.runtimeMainActivity();
		const Intent = plus.android.importClass('android.content.Intent');
		const Settings = plus.android.importClass('android.provider.Settings');
		const intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
		intent.putExtra(Settings.EXTRA_APP_PACKAGE, main.getPackageName());
		main.startActivity(intent);
	} catch (e) {}
	// #endif
}

export function setCourseReminderEnabled(enabled) {
	uni.setStorageSync(REMINDER_ENABLED_KEY, !!enabled);
	if (enabled) {
		ensureNotificationPermission(true).then(() => {
			scheduleCourseReminders();
		});
	} else {
		scheduleCourseReminders();
	}
}

function parseWeekMatch(zcd, weekNum) {
	if (!zcd) return true;
	const s = String(zcd);
	const isOdd = s.includes('单');
	const isEven = s.includes('双');
	if (isOdd && weekNum % 2 === 0) return false;
	if (isEven && weekNum % 2 === 1) return false;
	const parts = s.replace(/周|\(单\)|\(双\)|（单）|（双）/g, '').split(/[,，]/);
	for (const p of parts) {
		const m = p.trim().match(/^(\d+)(?:-(\d+))?$/);
		if (!m) continue;
		const a = parseInt(m[1], 10);
		const b = m[2] ? parseInt(m[2], 10) : a;
		if (weekNum >= a && weekNum <= b) return true;
	}
	return false;
}

function getSectionStartTime(sec, settings) {
	const custom = settings && settings.timeMap && settings.timeMap[sec];
	if (custom) {
		if (typeof custom === 'string') return custom.split('-')[0].trim();
		if (custom.start) return String(custom.start).trim();
	}
	return DEFAULT_TIME_MAP[sec] || '09:00';
}

function getSectionEndTime(sec, settings) {
	const custom = settings && settings.timeMap && settings.timeMap[sec];
	if (custom) {
		if (typeof custom === 'string' && custom.includes('-')) return custom.split('-')[1].trim();
		if (custom.end) return String(custom.end).trim();
	}
	return DEFAULT_END_MAP[sec] || '09:40';
}

function getCoursesForDate(dateObj, courses, settings) {
	const startStr = (settings && settings.semesterStartDate) || '2026-03-09';
	const semStart = new Date(startStr.replace(/-/g, '/') + ' 00:00:00');
	const dayStart = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
	const diffDays = Math.floor((dayStart.getTime() - semStart.getTime()) / 86400000);
	const weekNum = Math.max(1, Math.floor(diffDays / 7) + 1);
	const resolved = resolveDayForDate(dayStart);
	if (resolved.isOff) {
		return { weekNum, matched: [] };
	}
	const dayIndex = resolved.effectiveDayIndex;

	const matched = courses
		.filter((c) => Number(c.dayIndex) === dayIndex && parseWeekMatch(c.zcd, weekNum))
		.map((c) => {
			const startSec = Number(c.startSection) || 1;
			const span = Math.max(1, Number(c.span) || 2);
			const endSec = startSec + span - 1;
			const startHHMM = getSectionStartTime(startSec, settings);
			const endHHMM = getSectionEndTime(endSec, settings);
			const [hh, mm] = startHHMM.split(':').map((n) => parseInt(n, 10) || 0);
			const [eh, em] = endHHMM.split(':').map((n) => parseInt(n, 10) || 0);
			const startDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), hh, mm, 0);
			const endDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), eh, em, 0);
			const endTs = endDate.getTime() > startDate.getTime() ? endDate.getTime() : startDate.getTime() + 45 * 60 * 1000;
			return {
				name: c.kcmc || '课程',
				room: c.cdmc || '教室待定',
				startHHMM,
				endHHMM,
				startSec,
				startTs: startDate.getTime(),
				endTs
			};
		})
		.sort((a, b) => a.startTs - b.startTs);

	return { weekNum, matched };
}

/**
 * 同步今日课表到 Android 桌面小组件
 */
export function syncScheduleWidget() {
	// #ifdef APP-PLUS
	try {
		if (plus.os.name !== 'Android') return;
		let courses = uni.getStorageSync('myCourses');
		// 演示账号自动同步为周一至周五（周末无课）
		if (uni.getStorageSync('isDemoMode') && uni.getStorageSync(DEMO_COURSES_VER_KEY) !== DEMO_COURSES_VER) {
			courses = getDemoCourses();
			uni.setStorageSync('myCourses', courses);
			uni.setStorageSync(DEMO_COURSES_VER_KEY, DEMO_COURSES_VER);
		}
		const courseList = Array.isArray(courses) ? courses : [];
		const settings = uni.getStorageSync('scheduleSettings') || {};
		const now = new Date();
		const nowTs = now.getTime();
		const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
		const { weekNum, matched } = getCoursesForDate(now, courseList, settings);
		const reminderOn = isCourseReminderEnabled();

		const badge = '● 航职课表';
		const weekText = `第 ${weekNum} 周 · ${weekNames[now.getDay()]}`;
		let bigTime = '休息';
		let statusTag = courseList.length > 0 ? '今天没有课，好好休息' : '点击打开航职校园同步课表';
		let courseMain = courseList.length > 0 ? '今日暂无排课' : '打开航职校园同步今日课表';
		let footerLeft = '实时同步教务 · 轻触打开课表';
		const footerTag = reminderOn ? '已开课前闹钟' : '课前提醒已关';
		let activeInClass = null;

		if (matched.length > 0) {
			const upcomingIdx = matched.findIndex((it) => it.endTs > nowTs);
			const curIdx = upcomingIdx >= 0 ? upcomingIdx : 0;
			const cur = matched[curIdx];
			const nextItem = matched[curIdx + 1] || null;
			const diffStartMins = Math.round((cur.startTs - nowTs) / 60000);
			const remainEndMins = Math.max(1, Math.ceil((cur.endTs - nowTs) / 60000));

			if (nowTs >= cur.startTs && nowTs < cur.endTs) {
				activeInClass = cur;
				bigTime = `${remainEndMins}分`;
				statusTag = `距离下课 · ${cur.endHHMM} 下课`;
				courseMain = `${cur.name} · ${cur.room}`;
			} else if (diffStartMins > 0 && diffStartMins <= 60) {
				bigTime = cur.startHHMM;
				statusTag = `${diffStartMins}分钟后上课`;
				courseMain = `${cur.name} · ${cur.room}`;
			} else if (diffStartMins > 60) {
				bigTime = cur.startHHMM;
				statusTag = `今日共 ${matched.length} 节 · 课前30分提醒`;
				courseMain = `${cur.name} · ${cur.room}`;
			} else {
				bigTime = '已完课';
				statusTag = `今日 ${matched.length} 节课已全部结束`;
				courseMain = '好好休息，明天继续加油';
			}
			footerLeft = nextItem
				? `下节 ${nextItem.startHHMM} ${nextItem.name} · ${nextItem.room}`
				: `今日共 ${matched.length} 节课 · 点击查看完整课表`;
		} else if (courseList.length > 0) {
			for (let offset = 1; offset <= 7; offset++) {
				const nextDate = new Date(nowTs + offset * 86400000);
				const nextRes = getCoursesForDate(nextDate, courseList, settings);
				if (nextRes.matched.length > 0) {
					const dayTag = offset === 1 ? '明天' : weekNames[nextDate.getDay()];
					const first = nextRes.matched[0];
					const second = nextRes.matched[1];
					bigTime = first.startHHMM;
					statusTag = `${dayTag}预告 · 今日无课`;
					courseMain = `${first.name} · ${first.room}`;
					footerLeft = second
						? `${dayTag}下节 ${second.startHHMM} ${second.name}`
						: `${dayTag}共 ${nextRes.matched.length} 节课 · 点击查看`;
					break;
				}
			}
		}

		// 已关闭超级岛/常驻倒计时通知，清理可能残留的旧倒计时通知
		try { cancelNativeClassCountdown(); } catch (e) {}

		const main = plus.android.runtimeMainActivity();
		const appCtx = plus.android.invoke(main, 'getApplicationContext') || main;
		const prefs = plus.android.invoke(appCtx, 'getSharedPreferences', 'hz_widget_prefs', 0);
		const editor = plus.android.invoke(prefs, 'edit');
		plus.android.invoke(editor, 'putString', 'badge', badge);
		plus.android.invoke(editor, 'putString', 'weekText', weekText);
		plus.android.invoke(editor, 'putString', 'bigTime', bigTime);
		plus.android.invoke(editor, 'putString', 'statusTag', statusTag);
		plus.android.invoke(editor, 'putString', 'courseMain', courseMain);
		plus.android.invoke(editor, 'putString', 'footerLeft', footerLeft);
		plus.android.invoke(editor, 'putString', 'footerTag', footerTag);
		// 兼容旧字段
		plus.android.invoke(editor, 'putString', 'title', weekText);
		plus.android.invoke(editor, 'putString', 'line1', `${bigTime}  ${courseMain}`);
		plus.android.invoke(editor, 'putString', 'line2', footerLeft);
		plus.android.invoke(editor, 'putString', 'line3', '');
		plus.android.invoke(editor, 'commit');

		const Intent = plus.android.importClass('android.content.Intent');
		const pkg = plus.android.invoke(main, 'getPackageName');
		const providers = [
			'uts.sdk.modules.hzWidget.ScheduleWidgetProvider',
			'uts.sdk.modules.hzWidget.ScheduleWidgetLightProvider'
		];
		for (const cls of providers) {
			const intent = new Intent('com.hangzhi.campus.ACTION_UPDATE_WIDGET');
			intent.setClassName(pkg, cls);
			main.sendBroadcast(intent);
		}
	} catch (e) {
		console.warn('[syncScheduleWidget] 同步失败:', e && e.message);
	}
	// #endif
}

/**
 * 将未来 7 天的课前 30 分钟闹钟写入原生 SharedPreferences 并交给 AlarmManager 调度
 */
export function scheduleCourseReminders() {
	syncScheduleWidget();

	// #ifdef APP-PLUS
	try {
		if (plus.os.name !== 'Android') return 0;
		if (!isCourseReminderEnabled()) {
			return syncNativeAlarms('[]');
		}
		const courses = uni.getStorageSync('myCourses');
		if (!Array.isArray(courses) || !courses.length) {
			return syncNativeAlarms('[]');
		}
		const settings = uni.getStorageSync('scheduleSettings') || {};
		const nowTs = Date.now();
		const alarms = [];

		for (let offset = 0; offset < 7; offset++) {
			const d = new Date(nowTs + offset * 86400000);
			const { matched } = getCoursesForDate(d, courses, settings);
			for (const item of matched) {
				const remindTs = item.startTs - 30 * 60 * 1000;
				if (remindTs > nowTs + 5000) {
					alarms.push({
						kind: 'remind',
						triggerAt: remindTs,
						title: '上课提醒（30分钟后）',
						content: `${item.startHHMM} 上课 · ${item.name}（${item.room}）`
					});
				}
			}
		}
		return syncNativeAlarms(JSON.stringify(alarms));
	} catch (e) {
		return 0;
	}
	// #endif
	return 0;
}

export function openExactAlarmSettings() {
	// #ifdef APP-PLUS
	try {
		if (plus.os.name !== 'Android') return;
		const main = plus.android.runtimeMainActivity();
		const Intent = plus.android.importClass('android.content.Intent');
		const Settings = plus.android.importClass('android.provider.Settings');
		const Uri = plus.android.importClass('android.net.Uri');
		const intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse('package:' + main.getPackageName()));
		main.startActivity(intent);
	} catch (e) {}
	// #endif
}

export function triggerTestCourseReminder() {
	// #ifdef APP-PLUS
	ensureNotificationPermission(true).then((granted) => {
		if (!granted) return;
		try {
			if (!canNativeScheduleExact()) {
				uni.showModal({
					title: '建议开启精确闹钟权限',
					content: '允许「航职校园」设定时闹钟，否则课前 30 分钟提醒可能会被系统延迟。',
					confirmText: '去开启',
					cancelText: '先测试',
					success: (m) => {
						if (m.confirm) openExactAlarmSettings();
						else fireNativeTestAlarm(3);
					}
				});
				return;
			}
			fireNativeTestAlarm(3);
		} catch (e) {}
	});
	return true;
	// #endif
	return false;
}

export function triggerTestClassCountdown() {
	// #ifdef APP-PLUS
	ensureNotificationPermission(true).then((granted) => {
		if (!granted) return;
		try {
			const endAt = Date.now() + 45 * 60 * 1000;
			const d = new Date(endAt);
			const endHHMM = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
			showNativeClassCountdown(
				`下课倒计时 · ${endHHMM} 下课`,
				'计算机网络基础（D1306）· 测试演示',
				endAt,
				'下课倒计时'
			);
			const hasFocus = canNativeHyperFocus();
			uni.showToast({
				title: hasFocus ? '已推送至超级岛与通知栏' : '已开启实时秒级倒计时通知（下拉可见）',
				icon: 'none',
				duration: 2600
			});
		} catch (e) {}
	});
	return true;
	// #endif
	return false;
}

export function stopClassCountdown() {
	// #ifdef APP-PLUS
	try { return cancelNativeClassCountdown(); } catch (e) {}
	// #endif
	return false;
}

/**
 * 调用 Android 8+ 原生 requestPinAppWidget 一键将「航职今日课表」小组件钉到桌面（兼容小米澎湃 OS）
 */
export function requestPinScheduleWidget(style = 'dark') {
	syncScheduleWidget();
	// #ifdef APP-PLUS
	try {
		if (plus.os.name !== 'Android') return false;
		const main = plus.android.runtimeMainActivity();
		const Build = plus.android.importClass('android.os.Build');
		if (Build.VERSION.SDK_INT < 26) return false;
		const AppWidgetManager = plus.android.importClass('android.appwidget.AppWidgetManager');
		const ComponentName = plus.android.importClass('android.content.ComponentName');
		const mgr = AppWidgetManager.getInstance(main);
		if (!mgr || !mgr.isRequestPinAppWidgetSupported()) return false;
		const cls = style === 'light'
			? 'uts.sdk.modules.hzWidget.ScheduleWidgetLightProvider'
			: 'uts.sdk.modules.hzWidget.ScheduleWidgetProvider';
		const provider = new ComponentName(main.getPackageName(), cls);
		return !!mgr.requestPinAppWidget(provider, null, null);
	} catch (e) {
		return false;
	}
	// #endif
	return false;
}
