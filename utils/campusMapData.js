/**
 * utils/campusMapData.js
 * 重庆航天职业技术学院 · 两江校区 3K 昼夜校园地图数据与校内步行导航引擎
 * 来源：Blender Cycles v5.1.2 超高清卫星全区精修终版（22 点位 / 40 节点 45 边实景全路网）
 */

export const CAMPUS_MAP_META = {
	campusId: 'liangjiang',
	campusName: '重庆航天职业技术学院 · 两江校区',
	shortCampusName: '两江校区',
	address: '重庆市两江新区两江大道1000号',
	version: '5.1.2',
	imageWidth: 3072,
	imageHeight: 3072,
	// 实景 3072px 画幅对应的地面大致跨度（米），用于估算校园步行距离
	worldSpanMeters: 1120,
	theme: {
		dayBg: '#647B54',
		nightBg: '#000206',
		primaryBlue: '#184A8C',
		accentBlue: '#2563EB',
		obsidian: '#111827'
	},
	files: {
		day: '/static/map/campus_map_day.webp',
		night: '/static/map/campus_map_night.webp',
		thumb: '/static/map/campus_map_thumb.webp'
	}
};

export const CAMPUS_MAP_CATEGORIES = [
	{ id: 'all', label: '全部', color: '#111827' },
	{ id: 'teaching', label: '教学实训', color: '#184A8C' },
	{ id: 'library', label: '图书馆', color: '#2563EB' },
	{ id: 'dorm', label: '学生宿舍', color: '#4F46E5' },
	{ id: 'canteen', label: '食堂商业', color: '#D97706' },
	{ id: 'express', label: '快递驿站', color: '#0284C7' },
	{ id: 'sports', label: '运动场馆', color: '#16A34A' },
	{ id: 'gate', label: '校门轻轨', color: '#475569' },
	{ id: 'landmark', label: '地标广场', color: '#0EA5E9' }
];

export const CAMPUS_POIS = [
	{
		id: 'chongde_lib',
		name: '崇德楼（D2 · 图书馆 / 校史馆）',
		shortName: '崇德楼(D2)',
		category: 'library',
		x: 0.5043,
		y: 0.4674,
		aliases: ['崇德楼', '崇德楼（D2）', '崇德楼兼图书馆', '图书馆', '校史馆', 'D2', 'D2栋', 'D2教学楼', '崇德'],
		desc: 'D2 综合教学楼，一楼含图书馆与校史馆，门前为黑白棋盘格广场。'
	},
	{
		id: 'jingji_teaching',
		name: '精技楼（D1）',
		shortName: '精技楼(D1)',
		category: 'teaching',
		x: 0.4834,
		y: 0.5933,
		aliases: ['精技楼', '精技楼（D1）', '精技', 'D1', 'D1栋', 'D1教学楼', '实训楼', '精技楼报告厅', '精技楼下'],
		desc: 'D1 教学实训中心（方形与弧形双天井），内设报告厅、智慧教室与专业实训室。'
	},
	{
		id: 'tuanjie_square',
		name: '团结广场（校徽水池）',
		shortName: '团结广场',
		category: 'landmark',
		x: 0.2892,
		y: 0.4306,
		aliases: ['团结广场', '校徽广场', '校徽水池', '崇德精技', '中心广场', '火箭雕塑', '宇航员'],
		desc: '两江校区中心地标景观广场，设有航天星环镜面水池雕塑与「崇德精技 奋楫笃行」校训。'
	},
	{
		id: 'fighter_jet',
		name: '歼击机雕塑（航天广场）',
		shortName: '歼击机雕塑',
		category: 'landmark',
		x: 0.5115,
		y: 0.3907,
		aliases: ['飞机', '战机', '歼击机', '战斗机', '飞机雕塑', '航模广场', '航天广场'],
		desc: '位于崇德楼东北三角草坪内的银色实机战机地标雕塑。'
	},
	{
		id: 'canteen_center',
		name: '食堂',
		shortName: '学生食堂',
		category: 'canteen',
		x: 0.6496,
		y: 0.4884,
		aliases: ['食堂', '学生食堂', '一食堂', '二食堂', '生活中心', '航天餐厅', '大姨烧肉饭', '一之螺'],
		desc: '弧形水平百叶现代学生餐饮中心，内含航天星环中庭与多层风味窗口。'
	},
	{
		id: 'campus_shops',
		name: '校园商业街（超市 / 打印 / 理发）',
		shortName: '校园商业街',
		category: 'canteen',
		x: 0.5738,
		y: 0.506,
		aliases: ['优立客', '优立客连锁超市', '超市', '商业街', '打印店', '洗衣店', '水果店', '理发店', '便利店'],
		desc: '位于崇德楼东南弧形翼一楼（正对食堂），集成超市、打印店、洗衣店、水果店与理发店。'
	},
	{
		id: 'dorm_tiangong',
		name: '天宫楼',
		shortName: '天宫楼',
		category: 'dorm',
		x: 0.7672,
		y: 0.6088,
		aliases: ['天宫楼', '天宫宿舍', '天宫', '2号楼', '宿舍', '学生公寓'],
		desc: '位于食堂南侧、小操场西南的 U 型 6 层学生公寓组团，东翼底层设架空穿堂通道直连东侧道路。'
	},
	{
		id: 'dorm_tianzhou',
		name: '天宫楼（西栋）',
		shortName: '天宫楼(西)',
		category: 'dorm',
		x: 0.6573,
		y: 0.5961,
		aliases: ['天宫楼西栋', '天宫楼（西栋）', '天宫西栋', '天宫宿舍', '2号楼', '宿舍'],
		desc: '位于天宫楼西侧、紧邻中央主环道的 L 型学生宿舍楼。'
	},
	{
		id: 'dorm_shenzhou',
		name: '神舟楼',
		shortName: '神舟楼',
		category: 'dorm',
		x: 0.887,
		y: 0.5225,
		aliases: ['神舟楼', '神舟宿舍', '神舟', '东区宿舍'],
		desc: '位于小操场东侧、紧邻后门的大型朝东敞开庭院式学生宿舍群。'
	},
	{
		id: 'dorm_female',
		name: '揽月楼',
		shortName: '揽月楼',
		category: 'dorm',
		x: 0.6137,
		y: 0.6717,
		aliases: ['揽月楼', '女生宿舍', '女寝', '南区女生宿舍'],
		desc: '紧邻精技楼（D1）东南侧的 U 型学生公寓（女生宿舍）。'
	},
	{
		id: 'dorm_male',
		name: '天舟楼',
		shortName: '天舟楼',
		category: 'dorm',
		x: 0.4802,
		y: 0.7851,
		aliases: ['天舟楼', '天舟宿舍', '天舟', '男生宿舍', '男寝', '南区男生宿舍'],
		desc: '位于航骏路南侧、揽月人行天桥对面的学生公寓（男生宿舍，周边配套持续完善中）。'
	},
	{
		id: 'express_station',
		name: '驿站（快递驿站）',
		shortName: '快递驿站',
		category: 'express',
		x: 0.4717,
		y: 0.2832,
		aliases: ['驿站', '快递驿站', '快递服务中心', '菜鸟驿站', '多多驿站', '丰巢柜', '校园驿站', '快递站', '菜鸟', '拼多多', '顺丰'],
		desc: '位于篮球场东北侧、排球场北侧，两江校区核心快递取寄件站点。'
	},
	{
		id: 'main_stadium',
		name: '大操场（主田径场）',
		shortName: '大操场',
		category: 'sports',
		x: 0.2832,
		y: 0.3131,
		aliases: ['大操场', '田径场', '主田径场', '足球场', '操场', '体育场'],
		desc: '标准 400 米塑胶跑道与足球场，西侧配有现代雨棚看台与升旗台。'
	},
	{
		id: 'basketball_courts',
		name: '篮球场',
		shortName: '篮球场',
		category: 'sports',
		x: 0.389,
		y: 0.3102,
		aliases: ['篮球场', '室外篮球场', '球场'],
		desc: '大操场东侧 9 片竖向标准室外篮球场（含右翼 2 片拓展球场）。'
	},
	{
		id: 'badminton_courts',
		name: '羽毛球场',
		shortName: '羽毛球场',
		category: 'sports',
		x: 0.4047,
		y: 0.3687,
		aliases: ['羽毛球场', '室外羽毛球场', '羽毛球'],
		desc: '紧邻篮球场南侧的 8 片并列竖向室外羽毛球场。'
	},
	{
		id: 'volleyball_courts',
		name: '排球场',
		shortName: '排球场',
		category: 'sports',
		x: 0.4723,
		y: 0.3337,
		aliases: ['排球场', '网球场', '室外排球场', '排球'],
		desc: '位于篮球场东侧、驿站南侧的标准室外排球场地。'
	},
	{
		id: 'small_stadium',
		name: '小操场',
		shortName: '小操场',
		category: 'sports',
		x: 0.736,
		y: 0.507,
		aliases: ['小操场', '东操场', '第二运动场'],
		desc: '位于食堂与神舟楼之间的塑胶跑道小操场，东侧配有白色钢桁架主席台与高杆照明。'
	},
	{
		id: 'main_gate_nw',
		name: '西北门（学校大门）',
		shortName: '西北门',
		category: 'gate',
		x: 0.0591,
		y: 0.2914,
		aliases: ['西北门', '学校大门', '大门', '正门', '主校门', '两江大道门'],
		desc: '重庆航天职业技术学院两江校区主大门，临两江大道 1000 号。'
	},
	{
		id: 'back_gate_east',
		name: '后门',
		shortName: '后门',
		category: 'gate',
		x: 0.9676,
		y: 0.5179,
		aliases: ['后门', '东门'],
		desc: '位于神舟楼东侧的校园后门出入口。'
	},
	{
		id: 'gate_northeast',
		name: '东北门（旭飞路门）',
		shortName: '东北门',
		category: 'gate',
		x: 0.5126,
		y: 0.3184,
		aliases: ['东北门', '旭飞路门', '驿站门', '北门', '侧门', '东侧门'],
		desc: '位于排球场东侧、快递驿站南侧的校门出入口，连通旭飞路与校内运动区。'
	},
	{
		id: 'metro_tongzilin',
		name: '轻轨4号线 · 桐梓林站',
		shortName: '桐梓林轻轨站',
		category: 'gate',
		x: 0.0305,
		y: 0.2632,
		aliases: ['桐梓林站', '桐梓林', '轻轨', '轻轨4号线', '地铁', '地铁站', '轨道交通'],
		desc: '位于西北门外两江大道旁高架轨道线，出校门即达重庆轨道交通 4 号线。'
	},
	{
		id: 'lanyue_bridge',
		name: '揽月楼跨路桥（人行天桥）',
		shortName: '揽月天桥',
		category: 'landmark',
		x: 0.4877,
		y: 0.736,
		aliases: ['揽月楼跨路桥', '天桥', '人行天桥', '跨路桥', '揽月桥', '航骏路天桥'],
		desc: '横跨航骏路的标志性校园人行天桥，直连天舟楼（男生宿舍）与精技楼（D1）、揽月楼。'
	}
];

export const CAMPUS_PATHS = {
	nodes: {
		n_gate_nw: { x: 0.0608, y: 0.2987 },
		n_ave_mid: { x: 0.1763, y: 0.3679 },
		n_ave_turn: { x: 0.2517, y: 0.4129 },
		n_spine_plaza: { x: 0.3557, y: 0.3959 },
		n_spine_jet: { x: 0.4731, y: 0.4022 },
		n_spine_cd_n: { x: 0.569, y: 0.4576 },
		n_spine_cant: { x: 0.6086, y: 0.5312 },
		n_spine_cross: { x: 0.6053, y: 0.5602 },
		n_spine_dorm_w: { x: 0.5854, y: 0.6371 },
		n_spine_fem_jct: { x: 0.5593, y: 0.6739 },
		n_bridge_ne: { x: 0.5322, y: 0.7009 },
		n_bridge_mid: { x: 0.4877, y: 0.7429 },
		n_male_dorm: { x: 0.443, y: 0.7834 },
		n_volleyball: { x: 0.5081, y: 0.3296 },
		n_gate_ne: { x: 0.5136, y: 0.3215 },
		n_express: { x: 0.4826, y: 0.2959 },
		n_cd_jj_mid: { x: 0.5449, y: 0.5573 },
		n_cd_jj_w: { x: 0.4867, y: 0.5472 },
		n_female_court: { x: 0.5916, y: 0.6869 },
		n_cant_south: { x: 0.6961, y: 0.5577 },
		n_small_south: { x: 0.7594, y: 0.5701 },
		n_tg_sz_jct: { x: 0.828, y: 0.5871 },
		n_tg_east_mid: { x: 0.8143, y: 0.6384 },
		n_tg_east_s: { x: 0.8013, y: 0.6906 },
		n_shenzhou_s: { x: 0.951, y: 0.6186 },
		n_sz_east_jct: { x: 0.9628, y: 0.5595 },
		n_sz_court_in: { x: 0.8554, y: 0.5345 },
		n_back_gate: { x: 0.9662, y: 0.523 },
		n_tuanjie_pool: { x: 0.2969, y: 0.4299 },
		n_plaza_n: { x: 0.3966, y: 0.4468 },
		n_tuanjie: { x: 0.4198, y: 0.4886 },
		n_plaza_s: { x: 0.4586, y: 0.5262 },
		n_east_n_cant: { x: 0.6464, y: 0.4551 },
		n_east_n_small: { x: 0.7308, y: 0.4675 },
		n_east_n_sz: { x: 0.873, y: 0.4862 },
		n_sz_ne_walk: { x: 0.9573, y: 0.549 },
		n_dorm_s_tz: { x: 0.6729, y: 0.6628 },
		n_dorm_s_tg: { x: 0.709, y: 0.6753 },
		n_tg_court_w: { x: 0.7155, y: 0.6349 },
		n_tg_court_e: { x: 0.7696, y: 0.6303 }
	},
	edges: [
		['n_gate_nw', 'n_ave_mid'],
		['n_ave_mid', 'n_ave_turn'],
		['n_ave_turn', 'n_spine_plaza'],
		['n_spine_plaza', 'n_spine_jet'],
		['n_spine_jet', 'n_spine_cd_n'],
		['n_spine_cd_n', 'n_spine_cant'],
		['n_spine_cant', 'n_spine_cross'],
		['n_spine_cross', 'n_spine_dorm_w'],
		['n_spine_dorm_w', 'n_spine_fem_jct'],
		['n_spine_fem_jct', 'n_bridge_ne'],
		['n_bridge_ne', 'n_bridge_mid'],
		['n_bridge_mid', 'n_male_dorm'],
		['n_spine_jet', 'n_volleyball'],
		['n_volleyball', 'n_gate_ne'],
		['n_volleyball', 'n_express'],
		['n_spine_cross', 'n_cd_jj_mid'],
		['n_cd_jj_mid', 'n_cd_jj_w'],
		['n_spine_fem_jct', 'n_female_court'],
		['n_spine_cross', 'n_cant_south'],
		['n_cant_south', 'n_small_south'],
		['n_small_south', 'n_tg_sz_jct'],
		['n_tg_sz_jct', 'n_tg_east_mid'],
		['n_tg_east_mid', 'n_tg_east_s'],
		['n_tg_sz_jct', 'n_shenzhou_s'],
		['n_shenzhou_s', 'n_sz_east_jct'],
		['n_sz_east_jct', 'n_back_gate'],
		['n_sz_east_jct', 'n_sz_court_in'],
		['n_ave_turn', 'n_tuanjie_pool'],
		['n_tuanjie_pool', 'n_spine_plaza'],
		['n_spine_plaza', 'n_plaza_n'],
		['n_plaza_n', 'n_tuanjie'],
		['n_tuanjie', 'n_plaza_s'],
		['n_plaza_s', 'n_cd_jj_w'],
		['n_spine_cd_n', 'n_east_n_cant'],
		['n_east_n_cant', 'n_east_n_small'],
		['n_east_n_small', 'n_east_n_sz'],
		['n_east_n_sz', 'n_back_gate'],
		['n_back_gate', 'n_sz_ne_walk'],
		['n_sz_ne_walk', 'n_sz_court_in'],
		['n_spine_dorm_w', 'n_dorm_s_tz'],
		['n_dorm_s_tz', 'n_dorm_s_tg'],
		['n_dorm_s_tg', 'n_tg_east_s'],
		['n_dorm_s_tg', 'n_tg_court_w'],
		['n_tg_court_w', 'n_tg_court_e'],
		['n_tg_court_e', 'n_tg_east_mid']
	]
};

export const QUICK_START_IDS = [
	'main_gate_nw',
	'gate_northeast',
	'metro_tongzilin',
	'chongde_lib',
	'jingji_teaching',
	'canteen_center',
	'dorm_tiangong',
	'dorm_female',
	'dorm_male',
	'express_station'
];

export function getCategoryMeta(catId) {
	return CAMPUS_MAP_CATEGORIES.find((c) => c.id === catId) || { id: catId, label: '校园点位', color: '#184A8C' };
}

export function getPoiById(id) {
	if (!id) return null;
	return CAMPUS_POIS.find((p) => p.id === id) || null;
}

/**
 * 智能匹配任意建筑名、教室号（如 D1 / D1204 / 实训楼A302 / B2103）或驿站/地标名
 */
export function matchCampusPoi(rawQuery) {
	const q = String(rawQuery || '').replace(/^@+/, '').trim();
	if (!q) return null;
	const qLow = q.toLowerCase();

	// 0. 优先按两江校区精确楼号前缀匹配：D1 开头 -> 精技楼(D1)，D2 开头 -> 崇德楼(D2)
	if (/(?:^|[^a-z0-9])d1(?:$|[\d\-栋楼室\s）)])/i.test(q)) {
		return getPoiById('jingji_teaching');
	}
	if (/(?:^|[^a-z0-9])d2(?:$|[\d\-栋楼室\s）)])/i.test(q)) {
		return getPoiById('chongde_lib');
	}

	// 1. 精确匹配 ID / 名称 / 别名
	for (const p of CAMPUS_POIS) {
		if (p.id.toLowerCase() === qLow || p.name.toLowerCase() === qLow || p.shortName.toLowerCase() === qLow) {
			return p;
		}
		if ((p.aliases || []).some((a) => a.toLowerCase() === qLow)) {
			return p;
		}
	}

	// 2. 包含匹配（优先最长别名命中）
	let bestPoi = null;
	let bestScore = 0;
	for (const p of CAMPUS_POIS) {
		const candidates = [p.name, p.shortName, ...(p.aliases || [])];
		for (const c of candidates) {
			const cLow = String(c || '').toLowerCase();
			if (!cLow) continue;
			if (qLow.includes(cLow)) {
				const score = cLow.length * 10 + (qLow.startsWith(cLow) ? 5 : 0);
				if (score > bestScore) {
					bestScore = score;
					bestPoi = p;
				}
			} else if (cLow.includes(qLow) && qLow.length >= 2) {
				const score = qLow.length * 6;
				if (score > bestScore) {
					bestScore = score;
					bestPoi = p;
				}
			}
		}
	}
	if (bestPoi) return bestPoi;

	// 3. 高频功能关键词兜底（两江校区仅 D1=精技楼 / D2=崇德楼，绝不将其他校区 A/B/C 误配）
	if (/驿站|快递|菜鸟|丰巢|多多/.test(q)) {
		return getPoiById('express_station');
	}
	if (/图书|阅览|自习|校史/.test(q)) {
		return getPoiById('chongde_lib');
	}
	if (/轻轨|地铁|桐梓林|轨道/.test(q)) {
		return getPoiById('metro_tongzilin');
	}
	if (/飞机|战机|歼击/.test(q)) {
		return getPoiById('fighter_jet');
	}
	if (/超市|打印|洗衣|理发|水果|商业/.test(q)) {
		return getPoiById('campus_shops');
	}
	if (/揽月/.test(q)) {
		return getPoiById('dorm_female');
	}
	if (/天舟|男寝|男生/.test(q)) {
		return getPoiById('dorm_male');
	}
	if (/操场|田径|体育|球场/.test(q)) {
		return getPoiById('main_stadium');
	}
	return null;
}

function dist(a, b) {
	const dx = a.x - b.x;
	const dy = a.y - b.y;
	return Math.sqrt(dx * dx + dy * dy);
}

function nearestPathNode(pt) {
	let bestId = '';
	let bestD = Infinity;
	for (const [id, node] of Object.entries(CAMPUS_PATHS.nodes)) {
		const d = dist(pt, node);
		if (d < bestD) {
			bestD = d;
			bestId = id;
		}
	}
	return bestId;
}

/**
 * Dijkstra 校内步行最短路线规划（含学生捷径步道、跨航骏路天桥与天宫架空穿堂）
 * 返回 { points: [{x, y}], meters, minutes, viaSkybridge, viaTiangongArcade, nodeIds }
 */
export function computeCampusRoute(fromPoi, toPoi) {
	if (!fromPoi || !toPoi || fromPoi.id === toPoi.id) return null;
	const nodes = CAMPUS_PATHS.nodes;
	const adj = {};
	Object.keys(nodes).forEach((k) => { adj[k] = []; });
	for (const [u, v] of CAMPUS_PATHS.edges) {
		if (!nodes[u] || !nodes[v]) continue;
		const w = dist(nodes[u], nodes[v]);
		adj[u].push({ to: v, w });
		adj[v].push({ to: u, w });
	}

	const startNode = nearestPathNode(fromPoi);
	const endNode = nearestPathNode(toPoi);
	const dMap = {};
	const prev = {};
	const visited = new Set();
	Object.keys(nodes).forEach((k) => { dMap[k] = Infinity; });
	dMap[startNode] = 0;

	while (true) {
		let cur = null;
		let curD = Infinity;
		for (const k of Object.keys(nodes)) {
			if (!visited.has(k) && dMap[k] < curD) {
				curD = dMap[k];
				cur = k;
			}
		}
		if (!cur || cur === endNode) break;
		visited.add(cur);
		for (const e of adj[cur]) {
			const nd = curD + e.w;
			if (nd < dMap[e.to]) {
				dMap[e.to] = nd;
				prev[e.to] = cur;
			}
		}
	}

	const nodeIds = [];
	if (dMap[endNode] < Infinity) {
		let cur = endNode;
		while (cur) {
			nodeIds.unshift(cur);
			cur = prev[cur];
		}
	}

	const points = [{ x: fromPoi.x, y: fromPoi.y }];
	for (const nid of nodeIds) {
		const np = nodes[nid];
		if (np && dist(points[points.length - 1], np) > 0.008) {
			points.push({ x: np.x, y: np.y });
		}
	}
	if (dist(points[points.length - 1], toPoi) > 0.008) {
		points.push({ x: toPoi.x, y: toPoi.y });
	}

	let normLen = 0;
	for (let i = 1; i < points.length; i++) {
		normLen += dist(points[i - 1], points[i]);
	}
	const meters = Math.max(30, Math.round((normLen * CAMPUS_MAP_META.worldSpanMeters) / 10) * 10);
	const minutes = Math.max(1, Math.round(meters / 75));
	const viaSkybridge = nodeIds.includes('n_bridge_mid') || nodeIds.includes('n_skybridge');
	const viaTiangongArcade = nodeIds.includes('n_tg_court_e') && nodeIds.includes('n_tg_east_mid');

	return {
		from: fromPoi,
		to: toPoi,
		points,
		nodeIds,
		meters,
		minutes,
		viaSkybridge,
		viaTiangongArcade
	};
}

/**
 * 校园高频点位实用贴士（轻轨首末班 / 校门 / 商业街 / 教学楼编号等）
 */
const POI_TIPS_MAP = {
	metro_tongzilin: [
		{ k: '运营线路', v: '重庆轨道交通 4 号线（民安大道 ⇄ 黄岭）' },
		{ k: '参考首末班', v: '约 06:30 – 22:30（节假日或有微调）' },
		{ k: '进校步行', v: '出站沿两江大道步行约 3 分钟直达西北门' }
	],
	main_gate_nw: [
		{ k: '校门位置', v: '两江大道 1000 号（紧邻轻轨 4 号线桐梓林站）' },
		{ k: '通行提示', v: '学校主大门，返校/打车/乘轻轨首选出入口' }
	],
	gate_northeast: [
		{ k: '校门位置', v: '旭飞路旁（排球场东侧、快递驿站南侧）' },
		{ k: '通行提示', v: '直连运动区与快递驿站，拿大件快递/外卖最省路' }
	],
	back_gate_east: [
		{ k: '校门位置', v: '神舟楼东侧通道尽头' },
		{ k: '通行提示', v: '东区宿舍（神舟楼 / 天宫楼）外出近路' }
	],
	campus_shops: [
		{ k: '集成业态', v: '超市 · 打印店 · 洗衣店 · 水果店 · 理发店' },
		{ k: '精准位置', v: '崇德楼（D2）东南弧形翼一楼，正对学生食堂' }
	],
	express_station: [
		{ k: '支持驿站', v: '菜鸟驿站 · 多多驿站 · 丰巢柜 · 顺丰/校园驿站' },
		{ k: '错峰建议', v: '中午 12:15–13:00 与下午下课后较集中，可提前备好取件码' }
	],
	chongde_lib: [
		{ k: '教室前缀', v: 'D2 开头教室（如 D2101 / D2204）均在此栋' },
		{ k: '核心设施', v: '一楼含图书馆与校史馆，楼前为黑白棋盘格广场' }
	],
	jingji_teaching: [
		{ k: '教室前缀', v: 'D1 开头教室（如 D1204 / D1306）均在此栋' },
		{ k: '核心设施', v: '方形 + 弧形双天井教学实训中心、报告厅与智慧教室' }
	],
	canteen_center: [
		{ k: '餐饮楼层', v: '多层风味窗口与航天星环中庭，紧邻商业街与小操场' }
	]
};

export function getPoiTips(poiId) {
	return POI_TIPS_MAP[poiId] || [];
}

/**
 * 轻量 GCJ-02 → WGS-84 逆转换（用于统一 Android 定位与两江校区标定锚点）
 */
function _transformLat(x, y) {
	let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
	ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
	ret += ((20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin((y / 3.0) * Math.PI)) * 2.0) / 3.0;
	ret += ((160.0 * Math.sin((y / 12.0) * Math.PI) + 320.0 * Math.sin((y * Math.PI) / 30.0)) * 2.0) / 3.0;
	return ret;
}

function _transformLon(x, y) {
	let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
	ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
	ret += ((20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin((x / 3.0) * Math.PI)) * 2.0) / 3.0;
	ret += ((150.0 * Math.sin((x / 12.0) * Math.PI) + 300.0 * Math.sin((x / 30.0) * Math.PI)) * 2.0) / 3.0;
	return ret;
}

function gcj02ToWgs84(lat, lon) {
	const a = 6378245.0;
	const ee = 0.00669342162296594323;
	let dLat = _transformLat(lon - 105.0, lat - 35.0);
	let dLon = _transformLon(lon - 105.0, lat - 35.0);
	const radLat = (lat / 180.0) * Math.PI;
	let magic = Math.sin(radLat);
	magic = 1 - ee * magic * magic;
	const sqrtMagic = Math.sqrt(magic);
	dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * Math.PI);
	dLon = (dLon * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * Math.PI);
	return { lat: lat - dLat, lon: lon - dLon };
}

/**
 * 将手机 GPS (lat, lon) 投影到两江校区 3K 地图归一化坐标 (0~1)
 * 标定锚点：崇德楼中心 (29.74382, 106.81632) → (0.5043, 0.4674)，桐梓林站 (29.74451, 106.81135) → (0.0305, 0.2632)
 */
export function projectGpsToCampus(rawLat, rawLon, coordType = 'gcj02') {
	const latNum = Number(rawLat);
	const lonNum = Number(rawLon);
	if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) return null;

	const pt = coordType === 'gcj02' ? gcj02ToWgs84(latNum, lonNum) : { lat: latNum, lon: lonNum };
	const lat0 = 29.74382;
	const lon0 = 106.81632;
	const x0 = 0.5043;
	const y0 = 0.4674;

	const mPerLon = 111320.0 * Math.cos((lat0 * Math.PI) / 180.0);
	const mPerLat = 111132.0;
	const eastM = (pt.lon - lon0) * mPerLon;
	const northM = (pt.lat - lat0) * mPerLat;
	const distanceMeters = Math.round(Math.sqrt(eastM * eastM + northM * northM));

	// 相机偏航与俯视角标定仿射矩阵
	const yaw = (-18.0 * Math.PI) / 180.0;
	const u = eastM * Math.cos(yaw) - northM * Math.sin(yaw);
	const v = eastM * Math.sin(yaw) + northM * Math.cos(yaw);
	const x = x0 + u / 914.2;
	const y = y0 - v / 1084.1;
	const inCampus = x >= 0.01 && x <= 0.99 && y >= 0.01 && y <= 0.99 && distanceMeters <= 950;

	let nearestPoi = null;
	if (inCampus) {
		let bestD = Infinity;
		for (const p of CAMPUS_POIS) {
			const d = dist({ x, y }, p);
			if (d < bestD) {
				bestD = d;
				nearestPoi = p;
			}
		}
	}

	return {
		inCampus,
		x: Math.max(0.01, Math.min(0.99, x)),
		y: Math.max(0.01, Math.min(0.99, y)),
		distanceMeters,
		nearestPoi
	};
}

export function makeMyLocationPoi(x, y, nearestPoi) {
	return {
		id: 'my_location',
		name: nearestPoi ? `我的位置（近${nearestPoi.shortName}）` : '我的当前位置',
		shortName: '我的位置',
		category: 'landmark',
		x,
		y,
		aliases: ['我的位置', '当前位置'],
		desc: '基于手机实时 GPS 校准的校内位置'
	};
}

