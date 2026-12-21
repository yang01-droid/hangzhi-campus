/**
 * 智慧职教 / 职教云 (zjy2.icve.com.cn) 课堂签到、作业、考试与课程学分接口封装
 * 参考开源项目 JiangXu26710/icve-sign-in、xxxx773/ZJY-next
 */

const BASE_URL = 'https://zjy2.icve.com.cn';
const STORAGE_TOKEN = 'icve_zjy2_token_v1';

export function getSavedIcveToken() {
	try {
		return uni.getStorageSync(STORAGE_TOKEN) || '';
	} catch (e) {
		return '';
	}
}

export function saveIcveToken(token) {
	if (token) uni.setStorageSync(STORAGE_TOKEN, String(token).trim());
	else uni.removeStorageSync(STORAGE_TOKEN);
}

export function clearIcveToken() {
	uni.removeStorageSync(STORAGE_TOKEN);
	// #ifdef APP-PLUS
	try {
		plus.navigator.setCookie('https://zjy2.icve.com.cn', 'Token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/');
		plus.navigator.setCookie('https://www.icve.com.cn', 'Token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/');
	} catch (e) {}
	// #endif
}

export function parseIcveTokenPayload(token) {
	if (!token) return null;
	try {
		const parts = String(token).split('.');
		if (parts.length < 2) return null;
		let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
		while (b64.length % 4) b64 += '=';
		const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
		const bytes = [];
		for (let i = 0; i < b64.length; i += 4) {
			const c1 = chars.indexOf(b64[i]);
			const c2 = chars.indexOf(b64[i + 1]);
			const c3 = chars.indexOf(b64[i + 2]);
			const c4 = chars.indexOf(b64[i + 3]);
			bytes.push((c1 << 2) | (c2 >> 4));
			if (b64[i + 2] !== '=' && c3 >= 0) bytes.push(((c2 & 15) << 4) | (c3 >> 2));
			if (b64[i + 3] !== '=' && c4 >= 0) bytes.push(((c3 & 3) << 6) | c4);
		}
		const pct = bytes.map((b) => '%' + (b & 0xff).toString(16).padStart(2, '0')).join('');
		return JSON.parse(decodeURIComponent(pct));
	} catch (e) {
		return null;
	}
}

function authHeader(token) {
	const t = String(token || '').trim();
	return t.startsWith('Bearer ') ? t : `Bearer ${t}`;
}

function requestJson(path, method, token, body = null) {
	return new Promise((resolve, reject) => {
		uni.request({
			url: `${BASE_URL}${path}`,
			method,
			timeout: 12000,
			header: {
				'Authorization': authHeader(token),
				'Accept': 'application/json, text/plain, */*',
				'Content-Type': 'application/json;charset=UTF-8',
				'Cache-Control': 'no-cache'
			},
			data: body || undefined,
			success: (res) => {
				if (res.statusCode === 401 || res.statusCode === 403) {
					return reject(new Error('AUTH_EXPIRED'));
				}
				const data = typeof res.data === 'string'
					? (() => { try { return JSON.parse(res.data); } catch (e) { return null; } })()
					: res.data;
				if (data && (data.code === 401 || data.code === 403)) {
					return reject(new Error('AUTH_EXPIRED'));
				}
				resolve(data || {});
			},
			fail: (err) => reject(new Error(err && err.errMsg ? err.errMsg : '网络请求失败'))
		});
	});
}

function pickRows(resp) {
	if (!resp || typeof resp !== 'object') return [];
	if (Array.isArray(resp.rows)) return resp.rows;
	if (Array.isArray(resp.data)) return resp.data;
	if (resp.data && Array.isArray(resp.data.rows)) return resp.data.rows;
	if (resp.data && Array.isArray(resp.data.list)) return resp.data.list;
	if (Array.isArray(resp.list)) return resp.list;
	return [];
}

async function tryEndpoints(paths, token) {
	for (const p of paths) {
		try {
			const resp = await requestJson(p, 'GET', token);
			const rows = pickRows(resp);
			if (rows.length > 0) return rows;
		} catch (e) {
			if (e.message === 'AUTH_EXPIRED') throw e;
		}
	}
	return [];
}

function formatDateYMD(date) {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export async function icveFetchWeekSignOverview(token) {
	const now = new Date();
	const dayOfWeek = now.getDay() || 7;
	const monday = new Date(now);
	monday.setDate(now.getDate() - dayOfWeek + 1);
	const sunday = new Date(monday);
	sunday.setDate(monday.getDate() + 6);

	const startTime = formatDateYMD(monday);
	const endTime = formatDateYMD(sunday);

	const listResp = await requestJson(
		`/prod-api/spoc/courseFaceTeachInfo/student/list?pageNum=1&pageSize=50&startTime=${startTime}&endTime=${endTime}`,
		'GET',
		token
	);

	const rows = pickRows(listResp);
	const allSigns = [];
	const classSummaries = [];

	const BATCH_SIZE = 4;
	for (let i = 0; i < rows.length; i += BATCH_SIZE) {
		const chunk = rows.slice(i, i + BATCH_SIZE);
		await Promise.all(
			chunk.map(async (cls) => {
				const teachId = cls.id;
				const courseId = cls.courseId;
				const classId = cls.classId;
				const courseName = cls.courseName || cls.className || cls.title || '课堂教学';
				const teachTime = cls.startTime || cls.teachDate || cls.createTime || '';

				try {
					const actResp = await requestJson(
						`/prod-api/spoc/courseFaceTeachInfo/v2/student/info?classId=${encodeURIComponent(classId)}&courseId=${encodeURIComponent(courseId)}&id=${encodeURIComponent(teachId)}&requireType=2`,
						'GET',
						token
					);
					const acts = pickRows(actResp);
					const signs = acts.filter((a) => ['1', '2', '3'].includes(String(a.signType || '')));

					classSummaries.push({
						teachId,
						courseId,
						classId,
						courseName,
						teachTime,
						signCount: signs.length
					});

					signs.forEach((a) => {
						const st = String(a.signType);
						const typeLabel = st === '1' ? '一键签到' : st === '2' ? '手势签到' : '扫码签到';
						const signed =
							Number(a.signResultType) === 1 ||
							Number(a.isSign) === 1 ||
							a.signStatus === 1 ||
							String(a.signState || '').includes('已签');
						const active = Number(a.state) === 2 || Number(a.status) === 1 || a.isEnd === 0 || !signed;

						allSigns.push({
							activityId: a.activityId || a.id,
							courseInfoId: a.courseInfoId || cls.courseInfoId || '',
							teachId,
							courseId,
							classId,
							courseName,
							title: a.title || typeLabel,
							signType: st,
							typeLabel,
							signed,
							active,
							createTime: a.createTime || teachTime
						});
					});
				} catch (e) {
					if (e.message === 'AUTH_EXPIRED') throw e;
				}
			})
		);
	}

	allSigns.sort((a, b) => {
		if (a.signed !== b.signed) return a.signed ? 1 : -1;
		return String(b.createTime).localeCompare(String(a.createTime));
	});

	return {
		weekRange: `${startTime.slice(5)} ~ ${endTime.slice(5)}`,
		classes: classSummaries,
		signs: allSigns
	};
}

/**
 * 拉取智慧职教「我的课程」与学习进度 / 学分
 */
export async function icveFetchMyCourses(token) {
	const raw = await tryEndpoints([
		'/prod-api/spoc/courseInfoStudent/myCourseList?pageNum=1&pageSize=100',
		'/prod-api/spoc/courseClassStudent/myCourseList?pageNum=1&pageSize=100',
		'/prod-api/spoc/courseInfo/student/myCourse?pageNum=1&pageSize=100',
		'/prod-api/spoc/student/course/list?pageNum=1&pageSize=100'
	], token);

	return raw.map((c) => {
		const proc = Number(c.process ?? c.studyProcess ?? c.schedule ?? c.completionRate ?? 0);
		const pct = isFinite(proc) ? (proc <= 1 && proc > 0 ? Math.round(proc * 100) : Math.round(proc)) : 0;
		const credit = c.credit ?? c.courseCredit ?? c.credits ?? '--';
		const score = c.totalScore ?? c.score ?? c.finalScore ?? '';
		return {
			courseId: c.courseId || c.id || '',
			classId: c.classId || c.courseClassId || '',
			courseInfoId: c.courseInfoId || c.id || '',
			courseName: c.courseName || c.name || c.title || '未命名课程',
			teacherName: c.teacherName || c.mainTeacherName || c.createBy || '',
			credit: credit === '' || credit === null || credit === undefined ? '--' : String(credit),
			process: Math.max(0, Math.min(100, pct)),
			score: score !== '' && score !== null && score !== undefined ? String(score) : '',
			termName: c.termName || c.semesterName || ''
		};
	});
}

function normalizeTaskItem(item, courseNameFallback, kind) {
	const stateNum = Number(item.stuStatus ?? item.state ?? item.status ?? item.isSubmit ?? -1);
	const statusTxt = String(item.statusName || item.stateName || '');
	const done =
		stateNum === 1 ||
		stateNum === 2 ||
		item.isSubmit === true ||
		statusTxt.includes('已交') ||
		statusTxt.includes('已提交') ||
		statusTxt.includes('已批') ||
		statusTxt.includes('完成');
	const score = item.stuScore ?? item.score ?? item.finalScore ?? '';
	const totalScore = item.totalScore ?? item.paperScore ?? item.fullScore ?? '';
	return {
		id: String(item.id || item.homeworkId || item.examId || Math.random()),
		courseId: item.courseId || '',
		classId: item.classId || '',
		courseName: item.courseName || courseNameFallback || '课程任务',
		title: item.title || item.homeworkTitle || item.examTitle || item.name || (kind === 'exam' ? '在线考试' : '课程作业'),
		startTime: item.startTime || item.startDate || item.createTime || '',
		endTime: item.endTime || item.endDate || item.deadline || '',
		done,
		statusLabel: statusTxt || (done ? '已提交' : '待完成'),
		score: score !== '' && score !== null && score !== undefined ? String(score) : '',
		totalScore: totalScore !== '' && totalScore !== null && totalScore !== undefined ? String(totalScore) : ''
	};
}

/**
 * 拉取智慧职教作业列表（优先全局接口，无结果时按课程分批拉取）
 */
export async function icveFetchHomeworks(token, courses = []) {
	let raw = await tryEndpoints([
		'/prod-api/spoc/courseHomework/student/list?pageNum=1&pageSize=100',
		'/prod-api/spoc/homework/student/list?pageNum=1&pageSize=100',
		'/prod-api/spoc/workExam/student/homeworkList?pageNum=1&pageSize=100'
	], token);

	if (raw.length > 0) {
		return raw.map((it) => normalizeTaskItem(it, '', 'homework')).sort((a, b) => Number(a.done) - Number(b.done));
	}

	const list = [];
	const targetCourses = courses.slice(0, 16);
	for (let i = 0; i < targetCourses.length; i += 4) {
		const chunk = targetCourses.slice(i, i + 4);
		await Promise.all(
			chunk.map(async (c) => {
				const q = `courseId=${encodeURIComponent(c.courseId)}&classId=${encodeURIComponent(c.classId)}&pageNum=1&pageSize=50`;
				const rows = await tryEndpoints([
					`/prod-api/spoc/courseHomework/student/list?${q}`,
					`/prod-api/spoc/homework/student/list?${q}`
				], token);
				rows.forEach((it) => list.push(normalizeTaskItem(it, c.courseName, 'homework')));
			})
		);
	}
	return list.sort((a, b) => Number(a.done) - Number(b.done));
}

/**
 * 拉取智慧职教考试列表
 */
export async function icveFetchExams(token, courses = []) {
	let raw = await tryEndpoints([
		'/prod-api/spoc/courseExam/student/list?pageNum=1&pageSize=100',
		'/prod-api/spoc/exam/student/list?pageNum=1&pageSize=100',
		'/prod-api/spoc/workExam/student/examList?pageNum=1&pageSize=100'
	], token);

	if (raw.length > 0) {
		return raw.map((it) => normalizeTaskItem(it, '', 'exam')).sort((a, b) => Number(a.done) - Number(b.done));
	}

	const list = [];
	const targetCourses = courses.slice(0, 16);
	for (let i = 0; i < targetCourses.length; i += 4) {
		const chunk = targetCourses.slice(i, i + 4);
		await Promise.all(
			chunk.map(async (c) => {
				const q = `courseId=${encodeURIComponent(c.courseId)}&classId=${encodeURIComponent(c.classId)}&pageNum=1&pageSize=50`;
				const rows = await tryEndpoints([
					`/prod-api/spoc/courseExam/student/list?${q}`,
					`/prod-api/spoc/exam/student/list?${q}`
				], token);
				rows.forEach((it) => list.push(normalizeTaskItem(it, c.courseName, 'exam')));
			})
		);
	}
	return list.sort((a, b) => Number(a.done) - Number(b.done));
}

export async function icveSubmitSign(signItem, token, extra = {}) {
	const body = {
		courseId: signItem.courseId,
		courseInfoId: signItem.courseInfoId,
		classId: signItem.classId,
		teachId: signItem.teachId,
		signId: signItem.activityId,
		signResultType: 1
	};
	if (extra.gesture) body.gesture = String(extra.gesture);

	const resp = await requestJson('/prod-api/spoc/courseFaceTeachSignStudent', 'POST', token, body);
	if (resp && (resp.code === 200 || resp.success === true || String(resp.msg || '').includes('成功'))) {
		return resp.msg || '签到成功';
	}
	throw new Error((resp && resp.msg) || '签到失败，请检查签到是否已结束');
}

export async function icveVerifyQrSign(qrText, token) {
	const resp = await requestJson('/prod-api/spoc/courseFaceTeachSign/verifyQrCode', 'POST', token, {
		qrCode: String(qrText || '').trim()
	});
	if (resp && (resp.code === 200 || resp.success === true || String(resp.msg || '').includes('成功'))) {
		return resp.msg || '扫码签到成功';
	}
	throw new Error((resp && resp.msg) || '二维码无效或签到已结束');
}

export function getDemoIcveData() {
	return {
		weekRange: '本周演示',
		classes: [
			{ teachId: 'd1', courseId: 'c1', classId: 'cl1', courseName: 'Java面向对象编程', teachTime: '2028-11-28 09:00', signCount: 1 },
			{ teachId: 'd2', courseId: 'c2', classId: 'cl2', courseName: '计算机网络基础', teachTime: '2028-11-28 14:30', signCount: 1 }
		],
		signs: [
			{ activityId: 's1', teachId: 'd1', courseId: 'c1', classId: 'cl1', courseName: 'Java面向对象编程', title: '课堂一键签到', signType: '1', typeLabel: '一键签到', signed: false, active: true, createTime: '2028-11-28 09:02' },
			{ activityId: 's2', teachId: 'd2', courseId: 'c2', classId: 'cl2', courseName: '计算机网络基础', title: '手势签到', signType: '2', typeLabel: '手势签到', signed: true, active: false, createTime: '2028-11-27 14:35' }
		],
		homeworks: [
			{ id: 'hw1', courseName: 'Java面向对象编程', title: '第5章 接口与多态课后作业', endTime: '2028-12-02 23:59', done: false, statusLabel: '待提交', score: '', totalScore: '100' },
			{ id: 'hw2', courseName: '计算机网络基础', title: 'TCP/IP 协议实验报告', endTime: '2028-12-05 23:59', done: false, statusLabel: '待提交', score: '', totalScore: '100' },
			{ id: 'hw3', courseName: '数据结构与算法', title: '链表与栈基础练习', endTime: '2028-11-20 23:59', done: true, statusLabel: '已批改', score: '94', totalScore: '100' }
		],
		exams: [
			{ id: 'ex1', courseName: 'Java面向对象编程', title: '期中上机测验', endTime: '2028-12-08 11:00', done: false, statusLabel: '未开始', score: '', totalScore: '100' },
			{ id: 'ex2', courseName: '高等数学(上)', title: '阶段章节测试', endTime: '2028-11-18 16:00', done: true, statusLabel: '已完成', score: '88', totalScore: '100' }
		],
		courses: [
			{ courseId: 'c1', classId: 'cl1', courseName: 'Java面向对象编程', teacherName: '陈明', credit: '4.0', process: 82, score: '91', termName: '2028秋' },
			{ courseId: 'c2', classId: 'cl2', courseName: '计算机网络基础', teacherName: '张伟', credit: '3.0', process: 76, score: '86', termName: '2028秋' },
			{ courseId: 'c3', classId: 'cl3', courseName: '数据结构与算法', teacherName: '周涛', credit: '3.5', process: 90, score: '94', termName: '2028秋' },
			{ courseId: 'c4', classId: 'cl4', courseName: 'Web前端开发实训', teacherName: '赵敏', credit: '2.5', process: 68, score: '85', termName: '2028秋' }
		]
	};
}
