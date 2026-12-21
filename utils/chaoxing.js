/**
 * 超星学习通 (chaoxing.com) 课程、签到、作业与考试接口封装
 * 参考开源项目 cxOrz/chaoxing-sign-cli、MetaQiu/xxtSignApi、suyu-ops/chaoxing-question-exporter
 */

const STORAGE_CX_AUTH = 'chaoxing_auth_v1';
const CX_UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36';

export function getSavedCxAuth() {
	try {
		const raw = uni.getStorageSync(STORAGE_CX_AUTH);
		if (raw && raw.cookie && raw.uid) return raw;
		return null;
	} catch (e) {
		return null;
	}
}

export function saveCxAuth(cookie, uid) {
	if (cookie && uid) {
		uni.setStorageSync(STORAGE_CX_AUTH, { cookie: String(cookie).trim(), uid: String(uid).trim() });
	} else {
		uni.removeStorageSync(STORAGE_CX_AUTH);
	}
}

export function clearCxAuth() {
	uni.removeStorageSync(STORAGE_CX_AUTH);
	// #ifdef APP-PLUS
	try {
		['https://chaoxing.com', 'https://i.chaoxing.com', 'https://passport2.chaoxing.com', 'https://mooc1-api.chaoxing.com', 'https://mobilelearn.chaoxing.com']
			.forEach((h) => {
				plus.navigator.setCookie(h, 'UID=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/');
				plus.navigator.setCookie(h, '_d=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/');
				plus.navigator.setCookie(h, 'vc3=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/');
			});
	} catch (e) {}
	// #endif
}

function cxRequest(url, cookie, method = 'GET') {
	return new Promise((resolve, reject) => {
		uni.request({
			url,
			method,
			timeout: 12000,
			header: {
				'Cookie': cookie,
				'User-Agent': CX_UA,
				'Accept': 'application/json, text/html, */*'
			},
			success: (res) => {
				if (res.statusCode === 401 || res.statusCode === 403) {
					return reject(new Error('AUTH_EXPIRED'));
				}
				const body = res.data;
				if (typeof body === 'string' && (body.includes('passport2.chaoxing.com/login') || body.includes('用户登录'))) {
					return reject(new Error('AUTH_EXPIRED'));
				}
				resolve(body);
			},
			fail: (err) => reject(new Error((err && err.errMsg) || '网络请求失败'))
		});
	});
}

function parseJsonSafe(raw) {
	if (raw && typeof raw === 'object') return raw;
	if (typeof raw === 'string') {
		try { return JSON.parse(raw); } catch (e) { return null; }
	}
	return null;
}

/**
 * 拉取学习通课程列表
 */
export async function cxFetchCourses(cookie) {
	const raw = await cxRequest('https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&rss=1', cookie);
	const data = parseJsonSafe(raw);
	if (!data || !Array.isArray(data.channelList)) {
		if (data && data.result === 0) throw new Error('AUTH_EXPIRED');
		return [];
	}

	const courses = [];
	for (const ch of data.channelList) {
		const content = ch && ch.content;
		const courseData = content && content.course && Array.isArray(content.course.data) ? content.course.data[0] : null;
		if (!courseData || !courseData.id) continue;
		if (content.state === 1) continue; // 已结课可过滤，保留在修课程
		courses.push({
			courseId: String(courseData.id),
			classId: String(content.id || ch.key || ''),
			cpi: String(ch.cpi || ''),
			courseName: String(courseData.name || '未命名课程'),
			teacherName: String(courseData.teacherfactor || ''),
			schools: String(courseData.schools || ''),
			state: Number(content.state || 0)
		});
	}
	return courses;
}

function signTypeInfo(otherId) {
	const id = String(otherId || '0');
	if (id === '2') return { kind: 'qr', label: '二维码签到' };
	if (id === '3') return { kind: 'gesture', label: '手势签到' };
	if (id === '4') return { kind: 'location', label: '位置签到' };
	if (id === '5') return { kind: 'code', label: '签到码签到' };
	return { kind: 'normal', label: '普通签到' };
}

/**
 * 扫描所有课程的签到活动
 */
export async function cxFetchSignActivities(cookie, courses = []) {
	const allSigns = [];
	const target = courses.slice(0, 20);
	for (let i = 0; i < target.length; i += 4) {
		const chunk = target.slice(i, i + 4);
		await Promise.all(
			chunk.map(async (c) => {
				try {
					const url = `https://mobilelearn.chaoxing.com/v2/apis/active/student/activelist?fid=0&courseId=${encodeURIComponent(c.courseId)}&classId=${encodeURIComponent(c.classId)}&showNotStartedActive=0`;
					const raw = await cxRequest(url, cookie);
					const data = parseJsonSafe(raw);
					const list = (data && data.data && Array.isArray(data.data.activeList)) ? data.data.activeList : [];
					for (const act of list) {
						if (Number(act.activeType) !== 2) continue; // 2 = 签到
						const info = signTypeInfo(act.otherId);
						const isRunning = Number(act.status) === 1;
						const signed = Number(act.userStatus) === 1 || String(act.userStatusName || '').includes('已签');
						if (!isRunning && !signed && allSigns.length > 30) continue;
						allSigns.push({
							activeId: String(act.id),
							courseId: c.courseId,
							classId: c.classId,
							courseName: c.courseName,
							title: String(act.nameOne || info.label),
							signKind: info.kind,
							typeLabel: info.label,
							isRunning,
							signed,
							createTime: String(act.nameFour || act.startTime || '')
						});
					}
				} catch (e) {
					if (e.message === 'AUTH_EXPIRED') throw e;
				}
			})
		);
	}

	allSigns.sort((a, b) => {
		const sa = a.isRunning && !a.signed ? 0 : (a.signed ? 1 : 2);
		const sb = b.isRunning && !b.signed ? 0 : (b.signed ? 1 : 2);
		return sa - sb;
	});
	return allSigns;
}

/**
 * 提交学习通签到（普通 / 手势 / 签到码 / 二维码 / 位置）
 */
export async function cxSubmitSign(cookie, uid, signItem, extra = {}) {
	const activeId = extra.activeId || signItem.activeId;
	const courseId = signItem.courseId || '';
	const classId = signItem.classId || '';

	// 1) 预签到（刷新服务端状态）
	try {
		await cxRequest(
			`https://mobilelearn.chaoxing.com/newsign/preSign?courseId=${encodeURIComponent(courseId)}&classId=${encodeURIComponent(classId)}&activePrimaryId=${encodeURIComponent(activeId)}&general=1&sys=1&ls=1&appType=15&uid=${encodeURIComponent(uid)}`,
			cookie
		);
	} catch (e) {}

	// 2) 正式提交
	const lat = extra.latitude !== undefined ? String(extra.latitude) : '-1';
	const lng = extra.longitude !== undefined ? String(extra.longitude) : '-1';
	const address = extra.address ? encodeURIComponent(extra.address) : '';
	const signCode = extra.signCode ? encodeURIComponent(extra.signCode) : '';
	const enc = extra.enc ? encodeURIComponent(extra.enc) : '';

	const submitUrl =
		`https://mobilelearn.chaoxing.com/pptSign/stuSignajax?activeId=${encodeURIComponent(activeId)}` +
		`&uid=${encodeURIComponent(uid)}&clientip=&latitude=${lat}&longitude=${lng}&appType=15&fid=0` +
		`&name=&signCode=${signCode}&enc=${enc}&address=${address}`;

	const raw = await cxRequest(submitUrl, cookie);
	const txt = typeof raw === 'string' ? raw.trim() : JSON.stringify(raw || '');
	if (txt === 'success' || txt.includes('成功') || txt.includes('已签到') || txt.includes('您已签到')) {
		return txt.includes('已签') ? '您已完成过本次签到' : '签到成功';
	}
	throw new Error(txt || '签到失败，请检查签到码或是否已过期');
}

function stripTags(html) {
	return String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * 拉取学习通各课程作业列表（解析 mooc2/work/list HTML）
 */
export async function cxFetchWorks(cookie, courses = []) {
	const works = [];
	const target = courses.slice(0, 12);
	for (let i = 0; i < target.length; i += 4) {
		const chunk = target.slice(i, i + 4);
		await Promise.all(
			chunk.map(async (c) => {
				try {
					const listUrl = `https://mooc1.chaoxing.com/mooc-ans/mooc2/work/list?courseId=${encodeURIComponent(c.courseId)}&classId=${encodeURIComponent(c.classId)}&cpi=${encodeURIComponent(c.cpi)}&ut=s`;
					const html = await cxRequest(listUrl, cookie);
					if (typeof html !== 'string') return;
					const liRe = /<li[^>]*data="([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
					let m;
					while ((m = liRe.exec(html)) !== null) {
						const href = m[1] || '';
						const block = m[2] || '';
						const titleM = block.match(/class="[^"]*overHidden2[^"]*"[^>]*>([\s\S]*?)<\/p>/i) || block.match(/<p[^>]*title="([^"]+)"/i);
						const statusM = block.match(/class="[^"]*status[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
						const timeM = block.match(/class="[^"]*time[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
						const scoreM = block.match(/class="[^"]*score[^"]*"[^>]*>([\s\S]*?)<\/span>/i);

						const title = titleM ? stripTags(titleM[1]) : '';
						if (!title) continue;
						const statusLabel = statusM ? stripTags(statusM[1]) : '查看';
						const done = statusLabel.includes('已完成') || statusLabel.includes('待批阅') || statusLabel.includes('已提交') || statusLabel.includes('已批');
						works.push({
							id: `${c.courseId}_${works.length}_${title.slice(0, 8)}`,
							courseName: c.courseName,
							title,
							statusLabel,
							done,
							endTime: timeM ? stripTags(timeM[1]) : '',
							score: scoreM ? stripTags(scoreM[1]) : '',
							url: href ? (href.startsWith('http') ? href : `https://mooc1.chaoxing.com${href}`) : listUrl
						});
					}
				} catch (e) {
					if (e.message === 'AUTH_EXPIRED') throw e;
				}
			})
		);
	}
	return works.sort((a, b) => Number(a.done) - Number(b.done));
}

/**
 * 拉取学习通各课程考试列表（解析 mooc2/exam/exam-list HTML）
 */
export async function cxFetchExams(cookie, courses = []) {
	const exams = [];
	const target = courses.slice(0, 12);
	for (let i = 0; i < target.length; i += 4) {
		const chunk = target.slice(i, i + 4);
		await Promise.all(
			chunk.map(async (c) => {
				try {
					const listUrl = `https://mooc1.chaoxing.com/mooc-ans/mooc2/exam/exam-list?courseId=${encodeURIComponent(c.courseId)}&classId=${encodeURIComponent(c.classId)}&cpi=${encodeURIComponent(c.cpi)}&ut=s`;
					const html = await cxRequest(listUrl, cookie);
					if (typeof html !== 'string') return;
					const liRe = /<li[^>]*data="([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
					let m;
					while ((m = liRe.exec(html)) !== null) {
						const href = m[1] || '';
						const block = m[2] || '';
						const titleM = block.match(/class="[^"]*overHidden2[^"]*"[^>]*>([\s\S]*?)<\/p>/i) || block.match(/<p[^>]*title="([^"]+)"/i);
						const statusM = block.match(/class="[^"]*status[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
						const timeM = block.match(/class="[^"]*time[^"]*"[^>]*>([\s\S]*?)<\/div>/i);

						const title = titleM ? stripTags(titleM[1]) : '';
						if (!title) continue;
						const statusLabel = statusM ? stripTags(statusM[1]) : '查看';
						const done = statusLabel.includes('已完成') || statusLabel.includes('已交') || statusLabel.includes('已结束');
						exams.push({
							id: `${c.courseId}_ex_${exams.length}`,
							courseName: c.courseName,
							title,
							statusLabel,
							done,
							endTime: timeM ? stripTags(timeM[1]) : '',
							url: href ? (href.startsWith('http') ? href : `https://mooc1.chaoxing.com${href}`) : listUrl
						});
					}
				} catch (e) {
					if (e.message === 'AUTH_EXPIRED') throw e;
				}
			})
		);
	}
	return exams.sort((a, b) => Number(a.done) - Number(b.done));
}

export function getDemoChaoxingData() {
	return {
		courses: [
			{ courseId: 'cx1', classId: 'cxc1', cpi: '1', courseName: '毛泽东思想和中国特色社会主义理论体系概论', teacherName: '张老师', schools: '重庆航天职业技术学院' },
			{ courseId: 'cx2', classId: 'cxc2', cpi: '1', courseName: '大学英语(二)', teacherName: '李雪', schools: '重庆航天职业技术学院' },
			{ courseId: 'cx3', classId: 'cxc3', cpi: '1', courseName: '创新创业基础', teacherName: '王明', schools: '重庆航天职业技术学院' }
		],
		signs: [
			{ activeId: 'cxs1', courseId: 'cx1', classId: 'cxc1', courseName: '毛泽东思想和中国特色社会主义理论体系概论', title: '课堂普通签到', signKind: 'normal', typeLabel: '普通签到', isRunning: true, signed: false, createTime: '今天 08:30' },
			{ activeId: 'cxs2', courseId: 'cx2', classId: 'cxc2', courseName: '大学英语(二)', title: '签到码签到', signKind: 'code', typeLabel: '签到码签到', isRunning: true, signed: false, createTime: '今天 10:15' }
		],
		works: [
			{ id: 'cxw1', courseName: '大学英语(二)', title: 'Unit 4 课后阅读理解作业', statusLabel: '未交', done: false, endTime: '剩余 3 天', score: '', url: 'https://i.chaoxing.com' },
			{ id: 'cxw2', courseName: '创新创业基础', title: '商业计划书大纲提交', statusLabel: '已批阅', done: true, endTime: '11-17 13:06 — 11-18 23:59', score: '96', url: 'https://i.chaoxing.com' }
		],
		exams: [
			{ id: 'cxe1', courseName: '毛泽东思想和中国特色社会主义理论体系概论', title: '期末线上闭卷考试', statusLabel: '待考试', done: false, endTime: '2028-12-15 14:00', url: 'https://i.chaoxing.com' }
		]
	};
}

function decodeHtmlEntities(s) {
	return String(s || '')
		.replace(/&nbsp;/g, ' ')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'");
}

function extractImages(html) {
	const imgs = [];
	const re = /<img[^>]+(?:data-original|src)=["']([^"']+)["']/gi;
	let m;
	while ((m = re.exec(html || '')) !== null) {
		let u = m[1].trim();
		if (!u || u.startsWith('data:')) continue;
		if (u.startsWith('//')) u = 'https:' + u;
		else if (u.startsWith('/')) u = 'https://mooc1.chaoxing.com' + u;
		if (!imgs.includes(u)) imgs.push(u);
	}
	return imgs;
}

/**
 * 解析学习通作业详情页（支持已批阅/待批阅查看分数、题量、作答时间、逐题题干与答案图片）
 */
export async function cxFetchWorkDetail(cookie, workItem) {
	const url = workItem && workItem.url;
	if (!url) throw new Error('缺少作业链接');
	const html = await cxRequest(url, cookie);
	if (typeof html !== 'string' || !html.trim()) throw new Error('未能读取作业详情');

	const titleM = html.match(/class="[^"]*mark_title[^"]*"[^>]*>([\s\S]*?)<\/h[1-6]>/i) || html.match(/<title>([\s\S]*?)<\/title>/i);
	const scoreM = html.match(/class="[^"]*scoreNum[^"]*"[^>]*>([\s\S]*?)<\/span>/i) || html.match(/最终成绩[：:\s]*<[^>]*>([\d.]+)/i);
	const fullM = html.match(/满分[：:\s]*([\d.]+)/i);
	const countM = html.match(/题量[：:\s]*(\d+)/i);
	const timeM = html.match(/作答时间[：:\s]*([^<\n]+)/i);

	const questions = [];
	const parts = html.split(/class="[^"]*questionLi[^"]*"/i);
	for (let i = 1; i < parts.length; i++) {
		const blk = parts[i];
		const nameM = blk.match(/class="[^"]*mark_name[^"]*"[^>]*>([\s\S]*?)<\/h[1-6]>/i);
		const ansM = blk.match(/class="[^"]*mark_answer[^"]*"[^>]*>([\s\S]*?)(?:class="[^"]*mark_score|$)/i);
		const qScoreM = blk.match(/class="[^"]*mark_score[^"]*"[^>]*>([\s\S]*?)<\/div>/i);

		const rawName = nameM ? decodeHtmlEntities(stripTags(nameM[1])) : '';
		const typeM = rawName.match(/\(([^)]{1,10})\)/) || rawName.match(/（([^）]{1,10})）/);
		const qType = typeM ? typeM[1] : '题目';
		const stem = rawName.replace(/^\d+[.、\s]*/, '').replace(/[(（][^()（）]{1,10}[)）]\s*/, '').trim() || rawName;

		const ansHtml = ansM ? ansM[1] : '';
		const myAnsM = ansHtml.match(/我的答案[：:\s]*([\s\S]*?)(?:正确答案|答案解析|<\/div>\s*<div class="mark_key|$)/i);
		const rightAnsM = ansHtml.match(/正确答案[：:\s]*([\s\S]*?)(?:答案解析|<\/div>|$)/i);

		questions.push({
			num: i,
			type: qType,
			stem: stem || '（请在原页查看富文本题干）',
			scoreText: qScoreM ? decodeHtmlEntities(stripTags(qScoreM[1])).slice(0, 24) : '',
			myAnswer: myAnsM ? decodeHtmlEntities(stripTags(myAnsM[1])) : '',
			correctAnswer: rightAnsM ? decodeHtmlEntities(stripTags(rightAnsM[1])) : '',
			images: extractImages(ansHtml || blk)
		});
	}

	return {
		title: (titleM && decodeHtmlEntities(stripTags(titleM[1]))) || workItem.title || '作业详情',
		courseName: workItem.courseName || '',
		statusLabel: workItem.statusLabel || (workItem.done ? '已批阅' : '待完成'),
		done: !!workItem.done,
		score: (scoreM && stripTags(scoreM[1])) || workItem.score || '--',
		totalScore: (fullM && fullM[1]) || '100',
		questionCount: (countM && countM[1]) || String(questions.length || '--'),
		answerTime: (timeM && decodeHtmlEntities(timeM[1]).trim()) || workItem.endTime || '',
		url,
		questions
	};
}

export function getDemoChaoxingWorkDetail(workItem) {
	return {
		title: (workItem && workItem.title) || '商业计划书大纲提交',
		courseName: (workItem && workItem.courseName) || '创新创业基础',
		statusLabel: (workItem && workItem.done) ? '已批阅' : '待提交',
		done: !!(workItem && workItem.done),
		score: (workItem && workItem.score) || '96',
		totalScore: '100',
		questionCount: '2',
		answerTime: (workItem && workItem.endTime) || '11-17 13:06 — 11-18 23:59',
		url: (workItem && workItem.url) || 'https://i.chaoxing.com',
		questions: [
			{
				num: 1,
				type: '简答题',
				stem: '请结合校园真实场景，简述你的项目痛点与核心功能规划。',
				scoreText: '48/50 分',
				myAnswer: '面向本校同学整合课表、宿舍水电、蓝牙洗浴、空教室查询、请假填报与课堂签到，减少多端切换成本。',
				correctAnswer: '',
				images: []
			},
			{
				num: 2,
				type: '单选题',
				stem: '商业模式画布中，最核心的要素是？',
				scoreText: '48/50 分',
				myAnswer: 'A. 价值主张',
				correctAnswer: 'A. 价值主张',
				images: []
			}
		]
	};
}
