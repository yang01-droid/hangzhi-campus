/**
 * 各校区标准作息时间预设与自动识别工具
 * - 两江校区（D校区 / 新校区）：App 默认作息，第一节 09:00 上课
 * - 其他校区（江津/江北/渝北等）：默认优先拉取正方教务 xskbcx_cxRjc.html，兜底教务后台 08:30 作息
 */

export const CAMPUS_PRESETS = {
	liangjiang: {
		key: 'liangjiang',
		label: '两江校区（09:00）',
		shortLabel: '两江校区',
		timeMap: {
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
			14: { start: '21:00', end: '21:40' },
			15: { start: '21:50', end: '22:30' },
			16: { start: '22:40', end: '23:20' },
			17: { start: '23:30', end: '00:10' },
			18: { start: '00:20', end: '01:00' },
			19: { start: '01:10', end: '01:50' },
			20: { start: '02:00', end: '02:40' }
		}
	},
	other: {
		key: 'other',
		label: '其他校区 / 教务作息（08:30）',
		shortLabel: '其他校区(08:30)',
		timeMap: {
			1: { start: '08:30', end: '09:10' },
			2: { start: '09:20', end: '10:00' },
			3: { start: '10:20', end: '11:00' },
			4: { start: '11:10', end: '11:50' },
			5: { start: '12:10', end: '12:50' },
			6: { start: '13:00', end: '13:40' },
			7: { start: '14:00', end: '14:40' },
			8: { start: '14:50', end: '15:30' },
			9: { start: '15:50', end: '16:30' },
			10: { start: '16:40', end: '17:20' },
			11: { start: '18:30', end: '19:10' },
			12: { start: '19:20', end: '20:00' },
			13: { start: '20:10', end: '20:50' },
			14: { start: '21:00', end: '21:40' },
			15: { start: '21:50', end: '22:30' },
			16: { start: '22:40', end: '23:20' },
			17: { start: '23:30', end: '00:10' },
			18: { start: '00:20', end: '01:00' },
			19: { start: '01:10', end: '01:50' },
			20: { start: '02:00', end: '02:40' }
		}
	}
};

export function cloneTimeMap(presetKey = 'liangjiang') {
	const src = (CAMPUS_PRESETS[presetKey] || CAMPUS_PRESETS.liangjiang).timeMap;
	const out = {};
	Object.keys(src).forEach((k) => {
		out[k] = { start: src[k].start, end: src[k].end };
	});
	return out;
}

export function getActiveTimeMap(settings = null) {
	const s = settings || (() => {
		try { return uni.getStorageSync('scheduleSettings') || {}; } catch (e) { return {}; }
	})();
	if (s && s.timeMap && s.timeMap[1] && s.timeMap[1].start) {
		return s.timeMap;
	}
	return cloneTimeMap(s && s.campusKey ? s.campusKey : 'liangjiang');
}

/**
 * 从正方教务 kbList 统计学生所属主校区：
 * - 两江校区 / D校区 / 新校区 / xqh_id === '4' -> 'liangjiang'
 * - 其余校区（江津 / 江北 / 渝北 / C校区等）-> 'other'
 */
export function detectCampusFromKbList(kbList) {
	if (!Array.isArray(kbList) || !kbList.length) {
		return { campusKey: 'liangjiang', xqmc: '', xqhId: '' };
	}
	const votes = {};
	kbList.forEach((raw) => {
		if (!raw) return;
		const xqmc = String(raw.xqmc || '').trim();
		const xqhId = String(raw.xqh_id || '').trim();
		const lh = String(raw.lh || '').trim();
		const cdmc = String(raw.cdmc || '').trim();
		const key = `${xqhId}|${xqmc}`;
		if (!xqhId && !xqmc) return;
		if (!votes[key]) votes[key] = { count: 0, xqmc, xqhId, sample: `${xqmc} ${lh} ${cdmc}` };
		votes[key].count++;
	});
	const sorted = Object.values(votes).sort((a, b) => b.count - a.count);
	const top = sorted[0];
	if (!top) return { campusKey: 'liangjiang', xqmc: '', xqhId: '' };

	const text = `${top.xqmc} ${top.sample}`;
	const isLiangjiang =
		top.xqhId === '4' ||
		/两江|新校区|D校区|D区/i.test(text);

	return {
		campusKey: isLiangjiang ? 'liangjiang' : 'other',
		xqmc: top.xqmc,
		xqhId: top.xqhId
	};
}

/**
 * 解析正方教务 xskbcx_cxRjc.html 返回的节次时间数组，合并到标准 20 节结构中。
 */
export function parseJwRjcTimeMap(rjcList) {
	if (!Array.isArray(rjcList) || !rjcList.length) return null;
	const base = cloneTimeMap('other');
	let validCount = 0;
	rjcList.forEach((row) => {
		if (!row) return;
		const jc = parseInt(row.jcmc, 10);
		const start = String(row.qssj || '').trim();
		const end = String(row.jssj || '').trim();
		if (jc >= 1 && jc <= 20 && /^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end)) {
			base[jc] = { start, end };
			validCount++;
		}
	});
	return validCount >= 4 ? base : null;
}

/**
 * 根据同步到的课表与教务 Cookie，自动应用对应校区的作息时间（若用户已手动改过时间则尊重用户设置）。
 */
export async function syncCampusTimeMapIfNeeded({ kbList, jwCookie, term, userAgent }) {
	const detected = detectCampusFromKbList(kbList);
	let settings = {};
	try {
		settings = uni.getStorageSync('scheduleSettings') || {};
	} catch (e) {
		settings = {};
	}

	// 记录识别到的校区名称供设置页展示
	const updated = {
		...settings,
		detectedCampusName: detected.xqmc || settings.detectedCampusName || '',
		detectedXqhId: detected.xqhId || settings.detectedXqhId || ''
	};

	// 用户手动选过校区或手动改过单节时间 -> 不强行覆盖
	if (settings.customTimeLocked) {
		try { uni.setStorageSync('scheduleSettings', updated); } catch (e) {}
		return { applied: false, campusKey: settings.campusKey || 'liangjiang', timeMap: getActiveTimeMap(updated), detected };
	}

	let nextTimeMap = cloneTimeMap(detected.campusKey);

	// 非两江校区：优先实时拉取教务系统后台该校区的节次时间（xskbcx_cxRjc.html）
	if (detected.campusKey !== 'liangjiang' && jwCookie) {
		try {
			const payload = {
				xnm: (term && term.xnm) || '',
				xqm: (term && term.xqm) || ''
			};
			if (detected.xqhId) payload.xqh_id = detected.xqhId;
			const res = await uni.request({
				url: 'http://jw.cqepc.cn/jwglxt/kbcx/xskbcx_cxRjc.html?gnmkdm=N2151',
				method: 'POST',
				timeout: 8000,
				header: {
					'Cookie': jwCookie,
					'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
					...(userAgent ? { 'User-Agent': userAgent } : {})
				},
				data: payload
			});
			const raw = res && (res.data !== undefined ? res.data : (res[1] && res[1].data));
			const list = typeof raw === 'string' ? JSON.parse(raw) : raw;
			const parsed = parseJwRjcTimeMap(list);
			if (parsed) nextTimeMap = parsed;
		} catch (e) {
			// 拉取失败静默兜底使用 CAMPUS_PRESETS.other (08:30)
		}
	}

	updated.campusKey = detected.campusKey;
	updated.timeMap = nextTimeMap;
	try { uni.setStorageSync('scheduleSettings', updated); } catch (e) {}

	return {
		applied: true,
		campusKey: detected.campusKey,
		timeMap: nextTimeMap,
		detected
	};
}
