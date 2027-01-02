<template>
	<view class="map-page" :class="{ 'is-night': isNight }" :style="{ background: isNight ? 'linear-gradient(180deg, #000206 0%, #000103 100%)' : 'linear-gradient(180deg, #50693D 0%, #647B54 48%, #798A6B 100%)' }">
		<!-- 全屏交互式 3K 昼夜地图画布 -->
		<view
			class="map-viewport"
			@touchstart="onViewportTouchStart"
			@touchmove.stop.prevent="onViewportTouchMove"
			@touchend="onViewportTouchEnd"
			@touchcancel="onViewportTouchEnd"
			@click="onViewportTap"
		>
			<view
				class="map-canvas"
				:class="{ 'is-animating': isAnimating }"
				:style="canvasStyle"
			>
				<!-- 首帧秒开缩略图占位 -->
				<image
					class="map-img map-img-thumb"
					:src="mapFiles.thumb"
					mode="scaleToFill"
				></image>
				<!-- 3K 白昼底图 -->
				<image
					class="map-img map-img-day"
					:src="mapFiles.day"
					mode="scaleToFill"
					@load="dayLoaded = true"
				></image>
				<!-- 3K 电影感夜景底图（无缝透明度渐变切换） -->
				<image
					class="map-img map-img-night"
					:class="{ show: isNight }"
					:src="mapFiles.night"
					mode="scaleToFill"
					@load="nightLoaded = true"
				></image>

				<!-- Dijkstra 步行路线矢量叠加层（Data-URI SVG，放大 3x 仍锐利无锯齿） -->
				<image
					v-if="routeSvgUri"
					class="route-svg-layer"
					:src="routeSvgUri"
					mode="scaleToFill"
				></image>

				<!-- 实时 GPS 校内呼吸蓝点（「我在哪」） -->
				<view
					v-if="userLoc && userLoc.inCampus"
					class="my-loc-anchor"
					:style="myLocStyle"
				>
					<view class="my-loc-halo"></view>
					<view class="my-loc-core"></view>
				</view>

				<!-- 建筑 POI 标注层 -->
				<view
					v-for="poi in visiblePois"
					:key="poi.id"
					class="poi-anchor"
					:class="{
						'is-selected': selectedPoi && selectedPoi.id === poi.id,
						'is-start': routeStart && routeStart.id === poi.id,
						'is-end': routeEnd && routeEnd.id === poi.id,
						'is-dimmed': isPoiDimmed(poi)
					}"
					:style="poiAnchorStyle(poi)"
					@click.stop="onTapPoi(poi)"
				>
					<view class="poi-pulse" v-if="(selectedPoi && selectedPoi.id === poi.id) || (routeEnd && routeEnd.id === poi.id)"></view>
					<view class="poi-pill" :class="{ 'is-night': isNight }">
						<view
							class="poi-dot"
							:style="{ backgroundColor: poiDotColor(poi) }"
						></view>
						<text class="poi-label">{{ poiShortLabel(poi) }}</text>
					</view>
					<view class="poi-stem" :class="{ 'is-night': isNight }"></view>
				</view>
			</view>
		</view>

		<!-- 顶部悬浮导航与搜索栏 -->
		<view class="top-overlay" :style="{ paddingTop: statusBarHeight + 10 + 'px' }">
			<view class="top-bar-row">
				<view class="glass-circle-btn" :class="{ 'is-night': isNight }" @click="goBack">
					<image class="top-ico" :src="isNight ? backLightSvg : backDarkSvg" mode="aspectFit"></image>
				</view>

				<view class="search-pill" :class="{ 'is-night': isNight }">
					<image class="search-ico" :src="isNight ? searchLightSvg : searchDarkSvg" mode="aspectFit"></image>
					<input
						class="search-input"
						:class="{ 'is-night': isNight }"
						v-model="searchQuery"
						placeholder="搜楼栋、教室(D1/D2)、驿站…"
						:placeholder-style="isNight ? 'color:#64748B' : 'color:#94A3B8'"
						confirm-type="search"
						@focus="searchFocused = true"
						@confirm="onConfirmSearch"
					/>
					<view class="search-clear" v-if="searchQuery" @click="clearSearch">
						<text class="search-clear-txt">×</text>
					</view>
				</view>

				<view class="theme-toggle-pill" :class="{ 'is-night': isNight }" @click="toggleDayNight">
					<image class="theme-ico" :src="isNight ? moonSvg : sunSvg" mode="aspectFit"></image>
					<text class="theme-txt">{{ isNight ? '夜景' : '白昼' }}</text>
				</view>
			</view>

			<!-- 搜索实时下拉结果 -->
			<view class="search-dropdown" :class="{ 'is-night': isNight }" v-if="searchQuery.trim() && searchFocused">
				<scroll-view scroll-y class="search-res-scroll" v-if="searchResults.length">
					<view
						class="search-res-row"
						:class="{ 'is-night': isNight }"
						v-for="item in searchResults"
						:key="item.id"
						@click="onSelectSearchResult(item)"
					>
						<view class="sr-dot" :style="{ backgroundColor: catColor(item.category) }"></view>
						<view class="sr-meta">
							<text class="sr-name" :class="{ 'is-night': isNight }">{{ item.name }}</text>
							<text class="sr-desc">{{ item.desc }}</text>
						</view>
						<text class="sr-go">定位 ›</text>
					</view>
				</scroll-view>
				<view class="search-empty" v-else>
					<text class="search-empty-txt">未找到「{{ searchQuery }}」对应的校园点位</text>
				</view>
			</view>

			<!-- 分类横向筛选条 -->
			<scroll-view scroll-x class="cat-scroll" :show-scrollbar="false" v-if="!(searchQuery.trim() && searchFocused)">
				<view class="cat-row">
					<view
						v-for="cat in categories"
						:key="cat.id"
						class="cat-chip"
						:class="{ active: activeCategory === cat.id, 'is-night': isNight }"
						@click="selectCategory(cat.id)"
					>
						<view class="cat-dot" v-if="cat.id !== 'all'" :style="{ backgroundColor: activeCategory === cat.id ? '#FFFFFF' : cat.color }"></view>
						<text class="cat-txt">{{ cat.label }}</text>
					</view>
				</view>
			</scroll-view>
		</view>

		<!-- 右侧极简悬浮缩放与复位控件 -->
		<view class="right-controls" :class="{ 'raised': !!(selectedPoi || activeRoute) }">
			<view class="ctrl-group" :class="{ 'is-night': isNight }">
				<view class="ctrl-btn" @click="zoomBy(1.35)">
					<text class="ctrl-txt" :class="{ 'is-night': isNight }">+</text>
				</view>
				<view class="ctrl-divider" :class="{ 'is-night': isNight }"></view>
				<view class="ctrl-btn" @click="zoomBy(1 / 1.35)">
					<text class="ctrl-txt" :class="{ 'is-night': isNight }">−</text>
				</view>
			</view>
			<view class="ctrl-single" :class="{ 'is-night': isNight, 'loc-active': !!(userLoc && userLoc.inCampus), 'loc-loading': locating }" @click="locateMe(true)">
				<image class="ctrl-ico" :src="(userLoc && userLoc.inCampus) ? locActiveSvg : (isNight ? locLightSvg : locDarkSvg)" mode="aspectFit"></image>
			</view>
			<view class="ctrl-single" :class="{ 'is-night': isNight }" @click="resetViewport">
				<image class="ctrl-ico" :src="isNight ? resetLightSvg : resetDarkSvg" mode="aspectFit"></image>
			</view>
			<view class="ctrl-single" :class="{ 'is-night': isNight, 'active-labels': showAllLabels }" @click="showAllLabels = !showAllLabels">
				<text class="ctrl-mini-txt" :class="{ 'is-night': isNight }">{{ showAllLabels ? '标' : '简' }}</text>
			</view>
			<view v-if="isNewYear" class="ctrl-single ny-map-btn" :class="{ 'is-night': isNight }" @click="fireMapNewYear">
				<text class="ny-map-ico">✦</text>
			</view>
		</view>

		<!-- 元旦跨年限定烟花特效层（仅 12/30–1/3 自动开放） -->
		<NewYearFX v-if="isNewYear" :burst-key="newYearBurstKey" :theme="isNight ? 'dark' : 'light'" />

		<!-- 底部状态 1：校内步行路线导航卡片 -->
		<view class="bottom-sheet route-sheet" :class="{ 'is-night': isNight }" v-if="activeRoute">
			<view class="sheet-handle" :class="{ 'is-night': isNight }"></view>
			<view class="route-head">
				<view class="route-summary">
					<text class="route-time" :class="{ 'is-night': isNight }">步行约 {{ activeRoute.minutes }} 分钟</text>
					<text class="route-dist">{{ activeRoute.meters }} 米</text>
					<text class="route-bridge-pill" v-if="activeRoute.viaSkybridge">经揽月人行天桥</text>
					<text class="route-bridge-pill" v-if="activeRoute.viaTiangongArcade">经天宫穿堂捷径</text>
				</view>
				<view class="route-close-btn" :class="{ 'is-night': isNight }" @click="clearRoute">
					<text class="route-close-txt">结束</text>
				</view>
			</view>

			<view class="route-endpoints" :class="{ 'is-night': isNight }">
				<view class="route-ep-col">
					<view class="route-ep-row" @click="pickingMode = 'start'">
						<view class="ep-dot start"></view>
						<text class="ep-label">起点</text>
						<text class="ep-val" :class="{ 'is-night': isNight }">{{ routeStart.name }}</text>
					</view>
					<view class="ep-line" :class="{ 'is-night': isNight }"></view>
					<view class="route-ep-row" @click="pickingMode = 'end'">
						<view class="ep-dot end"></view>
						<text class="ep-label">终点</text>
						<text class="ep-val" :class="{ 'is-night': isNight }">{{ routeEnd.name }}</text>
					</view>
				</view>
				<view class="route-swap-btn" :class="{ 'is-night': isNight }" @click="swapRouteEndpoints">
					<image class="swap-ico" :src="isNight ? swapLightSvg : swapDarkSvg" mode="aspectFit"></image>
				</view>
			</view>

			<!-- 快捷切换起点 -->
			<scroll-view scroll-x class="quick-start-scroll" :show-scrollbar="false">
				<view class="quick-start-row">
					<text class="qs-prefix">换起点</text>
					<view
						v-for="qp in quickStartPois"
						:key="qp.id"
						class="qs-chip"
						:class="{ active: routeStart && routeStart.id === qp.id, 'is-night': isNight }"
						@click="changeRouteStart(qp)"
					>
						<text class="qs-txt">{{ qp.shortName }}</text>
					</view>
				</view>
			</scroll-view>
		</view>

		<!-- 底部状态 2：选中建筑详情卡片 -->
		<view class="bottom-sheet detail-sheet" :class="{ 'is-night': isNight }" v-else-if="selectedPoi">
			<view class="sheet-handle" :class="{ 'is-night': isNight }"></view>

			<!-- 从课表/空教室/快递跳转进来时的专属定位提示 -->
			<view class="linked-banner" :class="{ 'is-night': isNight }" v-if="linkedHint && linkedPoiId === selectedPoi.id">
				<view class="linked-dot"></view>
				<text class="linked-txt">{{ linkedHint }}</text>
			</view>

			<view class="detail-head">
				<view class="detail-title-col">
					<view class="detail-title-row">
						<text class="detail-name" :class="{ 'is-night': isNight }">{{ selectedPoi.name }}</text>
						<text
							class="detail-cat-badge"
							:style="{
								color: isNight ? '#E2E8F0' : catColor(selectedPoi.category),
								backgroundColor: isNight ? 'rgba(255,255,255,0.1)' : catBg(selectedPoi.category)
							}"
						>{{ catLabel(selectedPoi.category) }}</text>
					</view>
					<text class="detail-sub">两江校区 · 3D 实景校准点位</text>
				</view>
				<view class="detail-head-right">
					<view class="detail-share-btn" :class="{ 'is-night': isNight }" @click="shareSelectedPoi">
						<image class="detail-share-ico" :src="isNight ? shareLightSvg : shareDarkSvg" mode="aspectFit"></image>
						<text class="detail-share-txt" :class="{ 'is-night': isNight }">分享指路</text>
					</view>
					<view class="detail-close" :class="{ 'is-night': isNight }" @click="closeDetail">
						<text class="detail-close-txt">×</text>
					</view>
				</view>
			</view>

			<text class="detail-desc" :class="{ 'is-night': isNight }">{{ selectedPoi.desc }}</text>

			<!-- 点位实用贴士（轻轨首末班 / 校门 / 商业街 / D1D2 教室提示等） -->
			<view class="poi-tips-box" :class="{ 'is-night': isNight }" v-if="selectedPoiTips.length">
				<view class="poi-tip-row" v-for="(tip, tIdx) in selectedPoiTips" :key="tIdx">
					<text class="poi-tip-k" :class="{ 'is-night': isNight }">{{ tip.k }}</text>
					<text class="poi-tip-v" :class="{ 'is-night': isNight }">{{ tip.v }}</text>
				</view>
			</view>

			<view class="alias-row" v-if="displayAliases.length && !selectedPoiTips.length">
				<text class="alias-chip" :class="{ 'is-night': isNight }" v-for="al in displayAliases" :key="al">{{ al }}</text>
			</view>

			<view class="detail-actions">
				<view class="act-btn secondary" :class="{ 'is-night': isNight }" v-if="selectedPoi.id === 'express_station'" @click="openExpressPickupPage">
					<text class="act-btn-txt sec" :class="{ 'is-night': isNight }">去查取件码</text>
				</view>
				<view class="act-btn secondary" :class="{ 'is-night': isNight }" v-else @click="setSelectedAsStart">
					<text class="act-btn-txt sec" :class="{ 'is-night': isNight }">设为起点</text>
				</view>
				<view class="act-btn primary" @click="navigateToSelected">
					<image class="act-nav-ico" :src="navArrowSvg" mode="aspectFit"></image>
					<text class="act-btn-txt pri">{{ (userLoc && userLoc.inCampus) ? '从当前位置步行' : '步行到这里' }}</text>
				</view>
			</view>
		</view>

		<!-- 底部状态 3：默认极简概览与高频地标快选条 -->
		<view class="bottom-dock" :class="{ 'is-night': isNight }" v-else>
			<view class="dock-head">
				<view class="dock-title-wrap">
					<text class="dock-title" :class="{ 'is-night': isNight }">两江校区 · 3D 校园地图</text>
					<text class="dock-sub">双指缩放拖拽 · 点击建筑查路线</text>
				</view>
				<text class="dock-ver" :class="{ 'is-night': isNight }">v{{ meta.version }}</text>
			</view>
			<scroll-view scroll-x class="dock-quick-scroll" :show-scrollbar="false">
				<view class="dock-quick-row">
					<view
						v-for="qp in featuredPois"
						:key="qp.id"
						class="dock-poi-chip"
						:class="{ 'is-night': isNight }"
						@click="focusPoi(qp, 1.75)"
					>
						<view class="dock-poi-dot" :style="{ backgroundColor: catColor(qp.category) }"></view>
						<text class="dock-poi-txt" :class="{ 'is-night': isNight }">{{ qp.shortName }}</text>
					</view>
				</view>
			</scroll-view>
		</view>
	</view>
</template>

<script>
import NewYearFX, { isNewYearSeason, getNewYearNumber } from '@/components/NewYearFX.vue';
import {
	CAMPUS_MAP_META,
	CAMPUS_MAP_CATEGORIES,
	CAMPUS_POIS,
	QUICK_START_IDS,
	getCategoryMeta,
	getPoiById,
	getPoiTips,
	matchCampusPoi,
	computeCampusRoute,
	projectGpsToCampus,
	makeMyLocationPoi
} from '@/utils/campusMapData.js';

const MAP_BASE = 900;
const MIN_SCALE = 0.52;
const MAX_SCALE = 3.2;

const svgUri = (svg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);

const BACK_DARK_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>');
const BACK_LIGHT_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F8FAFC" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>');
const SEARCH_DARK_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"/><line x1="20" y1="20" x2="16.5" y2="16.5"/></svg>');
const SEARCH_LIGHT_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"/><line x1="20" y1="20" x2="16.5" y2="16.5"/></svg>');
const SUN_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>');
const MOON_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#93C5FD" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>');
const RESET_DARK_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1E293B" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>');
const RESET_LIGHT_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E2E8F0" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>');
const NAV_ARROW_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>');
const SWAP_DARK_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/></svg>');
const SWAP_LIGHT_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/></svg>');
const LOC_DARK_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1E293B" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>');
const LOC_LIGHT_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E2E8F0" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>');
const LOC_ACTIVE_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="#2563EB" stroke="#2563EB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>');
const SHARE_DARK_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#184A8C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>');
const SHARE_LIGHT_SVG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#93C5FD" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>');

export default {
	components: { NewYearFX },
	data() {
		const hr = new Date().getHours();
		const autoNight = hr >= 19 || hr < 6;
		return {
			meta: CAMPUS_MAP_META,
			mapFiles: CAMPUS_MAP_META.files,
			categories: CAMPUS_MAP_CATEGORIES,
			pois: CAMPUS_POIS,
			statusBarHeight: 28,
			viewportW: 360,
			viewportH: 780,

			isNewYear: isNewYearSeason(),
			newYearNum: getNewYearNumber(),
			newYearBurstKey: 0,

			isNight: autoNight,
			dayLoaded: false,
			nightLoaded: false,
			showAllLabels: true,

			// 视口变换状态
			scale: 0.9,
			tx: 0,
			ty: 0,
			isAnimating: false,

			// 搜索与筛选
			activeCategory: 'all',
			searchQuery: '',
			searchFocused: false,

			// 选中点位与导航状态
			selectedPoi: null,
			linkedHint: '',
			linkedPoiId: '',
			routeStart: null,
			routeEnd: null,
			pickingMode: '', // '' | 'start' | 'end'
			userLoc: null,
			locating: false,

			// SVG 图标
			backDarkSvg: BACK_DARK_SVG,
			backLightSvg: BACK_LIGHT_SVG,
			searchDarkSvg: SEARCH_DARK_SVG,
			searchLightSvg: SEARCH_LIGHT_SVG,
			sunSvg: SUN_SVG,
			moonSvg: MOON_SVG,
			resetDarkSvg: RESET_DARK_SVG,
			resetLightSvg: RESET_LIGHT_SVG,
			navArrowSvg: NAV_ARROW_SVG,
			swapDarkSvg: SWAP_DARK_SVG,
			swapLightSvg: SWAP_LIGHT_SVG,
			locDarkSvg: LOC_DARK_SVG,
			locLightSvg: LOC_LIGHT_SVG,
			locActiveSvg: LOC_ACTIVE_SVG,
			shareDarkSvg: SHARE_DARK_SVG,
			shareLightSvg: SHARE_LIGHT_SVG
		};
	},
	created() {
		// 非响应式手势追踪字段，避免 Vue 3 对 _ 前缀 data 键的告警并提升拖拽帧率
		this._gestureMode = 'none';
		this._startTx = 0;
		this._startTy = 0;
		this._startScale = 1;
		this._startX = 0;
		this._startY = 0;
		this._pinchStartDist = 1;
		this._pinchMidX = 0;
		this._pinchMidY = 0;
		this._movedDuringTouch = false;
		this._lastTapTime = 0;
		this._lastTapX = 0;
		this._lastTapY = 0;
		this._animTimer = null;
	},
	computed: {
		canvasStyle() {
			return {
				width: MAP_BASE + 'px',
				height: MAP_BASE + 'px',
				transform: `translate3d(${this.tx.toFixed(1)}px, ${this.ty.toFixed(1)}px, 0) scale(${this.scale.toFixed(4)})`
			};
		},
		visiblePois() {
			return this.pois.filter((p) => {
				if (this.selectedPoi && this.selectedPoi.id === p.id) return true;
				if (this.routeStart && this.routeStart.id === p.id) return true;
				if (this.routeEnd && this.routeEnd.id === p.id) return true;
				if (this.activeCategory !== 'all' && p.category !== this.activeCategory) return false;
				if (!this.showAllLabels) {
					return ['chongde_lib', 'jingji_teaching', 'canteen_center', 'campus_shops', 'express_station', 'fighter_jet', 'main_stadium', 'main_gate_nw', 'metro_tongzilin', 'dorm_tiangong', 'dorm_tianzhou', 'dorm_shenzhou', 'dorm_male', 'lanyue_bridge'].includes(p.id);
				}
				return true;
			});
		},
		searchResults() {
			const q = String(this.searchQuery || '').trim().toLowerCase();
			if (!q) return [];
			const scored = [];
			for (const p of this.pois) {
				let score = 0;
				if (p.name.toLowerCase().includes(q)) score += 40;
				if (p.shortName.toLowerCase().includes(q)) score += 30;
				if ((p.aliases || []).some((a) => a.toLowerCase().includes(q) || q.includes(a.toLowerCase()))) score += 25;
				if (p.desc.toLowerCase().includes(q)) score += 10;
				if (score > 0) scored.push({ poi: p, score });
			}
			// 教室前缀智能命中兜底（如 D1204 / B2103）
			if (!scored.length) {
				const matched = matchCampusPoi(q);
				if (matched) scored.push({ poi: matched, score: 20 });
			}
			return scored.sort((a, b) => b.score - a.score).map((s) => s.poi);
		},
		activeRoute() {
			if (!this.routeStart || !this.routeEnd) return null;
			return computeCampusRoute(this.routeStart, this.routeEnd);
		},
		routeSvgUri() {
			const r = this.activeRoute;
			if (!r || !r.points || r.points.length < 2) return '';
			const pts = r.points.map((p) => `${(p.x * 1000).toFixed(1)},${(p.y * 1000).toFixed(1)}`).join(' ');
			const sp = r.points[0];
			const ep = r.points[r.points.length - 1];
			const strokeMain = this.isNight ? '#60A5FA' : '#2563EB';
			const halo = this.isNight ? 'rgba(96,165,250,0.34)' : 'rgba(255,255,255,0.92)';
			const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">` +
				`<polyline points="${pts}" fill="none" stroke="${halo}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>` +
				`<polyline points="${pts}" fill="none" stroke="${strokeMain}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="16 12"/>` +
				`<circle cx="${(sp.x * 1000).toFixed(1)}" cy="${(sp.y * 1000).toFixed(1)}" r="13" fill="#FFFFFF" stroke="#16A34A" stroke-width="6"/>` +
				`<circle cx="${(ep.x * 1000).toFixed(1)}" cy="${(ep.y * 1000).toFixed(1)}" r="15" fill="#FFFFFF" stroke="${strokeMain}" stroke-width="7"/>` +
				`</svg>`;
			return svgUri(svg);
		},
		featuredPois() {
			return ['chongde_lib', 'jingji_teaching', 'canteen_center', 'campus_shops', 'express_station', 'fighter_jet', 'main_stadium', 'dorm_tiangong', 'metro_tongzilin', 'lanyue_bridge']
				.map((id) => getPoiById(id))
				.filter(Boolean);
		},
		quickStartPois() {
			const base = QUICK_START_IDS.map((id) => getPoiById(id)).filter((p) => p && (!this.routeEnd || p.id !== this.routeEnd.id));
			if (this.userLoc && this.userLoc.inCampus) {
				return [makeMyLocationPoi(this.userLoc.x, this.userLoc.y, this.userLoc.nearestPoi), ...base];
			}
			return base;
		},
		selectedPoiTips() {
			if (!this.selectedPoi) return [];
			return getPoiTips(this.selectedPoi.id);
		},
		myLocStyle() {
			if (!this.userLoc || !this.userLoc.inCampus) return {};
			const inv = Math.max(0.45, Math.min(1.2, 1 / this.scale));
			return {
				left: (this.userLoc.x * 100).toFixed(3) + '%',
				top: (this.userLoc.y * 100).toFixed(3) + '%',
				transform: `translate(-50%, -50%) scale(${inv.toFixed(4)})`
			};
		},
		displayAliases() {
			if (!this.selectedPoi || !this.selectedPoi.aliases) return [];
			return this.selectedPoi.aliases
				.filter((a) => a && a !== this.selectedPoi.name && a.length <= 10)
				.slice(0, 6);
		}
	},
	onLoad(options) {
		try {
			const sys = uni.getSystemInfoSync();
			this.statusBarHeight = sys.statusBarHeight || 28;
			this.viewportW = sys.windowWidth || 360;
			this.viewportH = sys.windowHeight || 780;
		} catch (e) {}

		this.syncStatusBarStyle();
		// 默认居中聚焦校区核心区域 (0.50, 0.50)
		this.centerAt(0.50, 0.50, this.computeFitScale(), false);
		if (this.isNewYear) {
			setTimeout(() => { this.newYearBurstKey += 1; }, 420);
		}

		// 支持外部页面联动跳转：?poiId=express_station 或 ?query=D1204&from=课表&autoRoute=1
		const opts = options || {};
		const poiId = decodeURIComponent(opts.poiId || '').trim();
		const query = decodeURIComponent(opts.query || opts.name || '').trim();
		const fromLabel = decodeURIComponent(opts.from || '').trim();
		const autoRoute = String(opts.autoRoute || '') === '1';
		const target = (poiId && getPoiById(poiId)) || (query && matchCampusPoi(query));
		if (target) {
			if (query) {
				this.linkedPoiId = target.id;
				this.linkedHint = fromLabel
					? `来自${fromLabel}：已定位「${query}」所在位置`
					: `已为你定位「${query}」所在楼栋`;
			}
			setTimeout(() => {
				this.focusPoi(target, 1.85);
				if (autoRoute) {
					setTimeout(() => {
						if (this.selectedPoi && this.selectedPoi.id === target.id) {
							this.navigateToSelected();
						}
					}, 320);
				}
			}, 260);
		}
		// 静默尝试获取一次校内实时 GPS 蓝点（无权限或在校外不弹打扰提示）
		setTimeout(() => { this.locateMe(false); }, 650);
	},
	onReady() {
		this.syncStatusBarStyle();
		setTimeout(() => this.syncStatusBarStyle(), 140);
	},
	onShow() {
		this.syncStatusBarStyle();
		setTimeout(() => this.syncStatusBarStyle(), 140);
	},
	onUnload() {
		// 恢复默认深色状态栏文字
		// #ifdef APP-PLUS
		try { plus.navigator.setStatusBarStyle('dark'); } catch (e) {}
		// #endif
	},
	methods: {
		goBack() {
			uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
		},
		syncStatusBarStyle() {
			// #ifdef APP-PLUS
			try {
				plus.navigator.setStatusBarStyle(this.isNight ? 'light' : 'dark');
			} catch (e) {}
			// #endif
		},
		toggleDayNight() {
			this.isNight = !this.isNight;
			this.syncStatusBarStyle();
		},
		fireMapNewYear() {
			this.newYearBurstKey += 1;
			try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
			uni.showToast({
				title: `${this.newYearNum} 元旦快乐 · 两江校区跨年礼花 ✨`,
				icon: 'none',
				duration: 2200
			});
		},
		computeFitScale() {
			const minDim = Math.min(this.viewportW, this.viewportH);
			// 初始放大至铺满屏幕主视觉区，清晰展示两江校区所有建筑群
			return Math.max(0.72, Math.min(1.16, (minDim / MAP_BASE) * 1.65));
		},
		clampPan(tx, ty, scale) {
			const mapPx = MAP_BASE * scale;
			const marginX = this.viewportW * 0.42;
			const marginY = this.viewportH * 0.42;
			const minTx = this.viewportW - mapPx - marginX;
			const maxTx = marginX;
			const minTy = this.viewportH - mapPx - marginY;
			const maxTy = marginY;
			return {
				tx: Math.max(minTx, Math.min(maxTx, tx)),
				ty: Math.max(minTy, Math.min(maxTy, ty))
			};
		},
		applyTransformAnimated(tx, ty, scale) {
			const s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
			const clamped = this.clampPan(tx, ty, s);
			this.isAnimating = true;
			this.scale = s;
			this.tx = clamped.tx;
			this.ty = clamped.ty;
			clearTimeout(this._animTimer);
			this._animTimer = setTimeout(() => { this.isAnimating = false; }, 380);
		},
		centerAt(normX, normY, targetScale, animate = true, yRatio = 0.47) {
			const s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, targetScale));
			const cx = this.viewportW * 0.5;
			const cy = this.viewportH * yRatio;
			const tx = cx - normX * MAP_BASE * s;
			const ty = cy - normY * MAP_BASE * s;
			if (animate) {
				this.applyTransformAnimated(tx, ty, s);
			} else {
				const clamped = this.clampPan(tx, ty, s);
				this.isAnimating = false;
				this.scale = s;
				this.tx = clamped.tx;
				this.ty = clamped.ty;
			}
		},
		resetViewport() {
			this.centerAt(0.50, 0.50, this.computeFitScale(), true, 0.49);
		},
		zoomBy(factor) {
			const newS = Math.max(MIN_SCALE, Math.min(MAX_SCALE, this.scale * factor));
			const cx = this.viewportW * 0.5;
			const cy = this.viewportH * 0.46;
			const ratio = newS / this.scale;
			const newTx = cx - (cx - this.tx) * ratio;
			const newTy = cy - (cy - this.ty) * ratio;
			this.applyTransformAnimated(newTx, newTy, newS);
		},

		// ---------------- 单指拖拽 + 双指捏合缩放手势 ----------------
		touchDist(t1, t2) {
			const dx = t1.clientX - t2.clientX;
			const dy = t1.clientY - t2.clientY;
			return Math.sqrt(dx * dx + dy * dy) || 1;
		},
		onViewportTouchStart(e) {
			const touches = e.touches || [];
			if (!touches.length) return;
			this.isAnimating = false;
			clearTimeout(this._animTimer);
			this._movedDuringTouch = false;

			if (touches.length === 1) {
				this._gestureMode = 'pan';
				this._startX = touches[0].clientX;
				this._startY = touches[0].clientY;
				this._startTx = this.tx;
				this._startTy = this.ty;
			} else if (touches.length >= 2) {
				this._gestureMode = 'pinch';
				this._movedDuringTouch = true;
				this._pinchStartDist = this.touchDist(touches[0], touches[1]);
				this._pinchMidX = (touches[0].clientX + touches[1].clientX) * 0.5;
				this._pinchMidY = (touches[0].clientY + touches[1].clientY) * 0.5;
				this._startScale = this.scale;
				this._startTx = this.tx;
				this._startTy = this.ty;
			}
		},
		onViewportTouchMove(e) {
			const touches = e.touches || [];
			if (!touches.length) return;

			if (touches.length >= 2) {
				if (this._gestureMode !== 'pinch') {
					this._gestureMode = 'pinch';
					this._pinchStartDist = this.touchDist(touches[0], touches[1]);
					this._pinchMidX = (touches[0].clientX + touches[1].clientX) * 0.5;
					this._pinchMidY = (touches[0].clientY + touches[1].clientY) * 0.5;
					this._startScale = this.scale;
					this._startTx = this.tx;
					this._startTy = this.ty;
				}
				const curDist = this.touchDist(touches[0], touches[1]);
				const curMidX = (touches[0].clientX + touches[1].clientX) * 0.5;
				const curMidY = (touches[0].clientY + touches[1].clientY) * 0.5;
				const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, this._startScale * (curDist / this._pinchStartDist)));
				const ratio = newScale / this._startScale;
				const rawTx = curMidX - (this._pinchMidX - this._startTx) * ratio;
				const rawTy = curMidY - (this._pinchMidY - this._startTy) * ratio;
				const clamped = this.clampPan(rawTx, rawTy, newScale);
				this.scale = newScale;
				this.tx = clamped.tx;
				this.ty = clamped.ty;
				this._movedDuringTouch = true;
				return;
			}

			if (this._gestureMode === 'pan' && touches.length === 1) {
				const dx = touches[0].clientX - this._startX;
				const dy = touches[0].clientY - this._startY;
				if (Math.abs(dx) > 4 || Math.abs(dy) > 4) this._movedDuringTouch = true;
				const clamped = this.clampPan(this._startTx + dx, this._startTy + dy, this.scale);
				this.tx = clamped.tx;
				this.ty = clamped.ty;
			}
		},
		onViewportTouchEnd(e) {
			const remaining = (e.touches || []).length;
			if (remaining === 1) {
				const t = e.touches[0];
				this._gestureMode = 'pan';
				this._startX = t.clientX;
				this._startY = t.clientY;
				this._startTx = this.tx;
				this._startTy = this.ty;
			} else if (remaining === 0) {
				this._gestureMode = 'none';
			}
		},
		onViewportTap(e) {
			if (this._movedDuringTouch) return;
			this.searchFocused = false;
			try { uni.hideKeyboard(); } catch (err) {}

			// 双击地图平滑放大 / 复位
			const now = Date.now();
			const detail = (e && e.detail) || {};
			const tapX = detail.x || this.viewportW * 0.5;
			const tapY = detail.y || this.viewportH * 0.5;
			if (now - this._lastTapTime < 280 && Math.abs(tapX - this._lastTapX) < 36 && Math.abs(tapY - this._lastTapY) < 36) {
				this._lastTapTime = 0;
				if (this.scale > 2.2) {
					this.resetViewport();
				} else {
					const newS = Math.min(MAX_SCALE, this.scale * 1.6);
					const ratio = newS / this.scale;
					const newTx = tapX - (tapX - this.tx) * ratio;
					const newTy = tapY - (tapY - this.ty) * ratio;
					this.applyTransformAnimated(newTx, newTy, newS);
				}
				return;
			}
			this._lastTapTime = now;
			this._lastTapX = tapX;
			this._lastTapY = tapY;
		},

		// ---------------- 点位与标注 ----------------
		poiAnchorStyle(poi) {
			const isSpecial = (this.selectedPoi && this.selectedPoi.id === poi.id) ||
				(this.routeStart && this.routeStart.id === poi.id) ||
				(this.routeEnd && this.routeEnd.id === poi.id);
			// 反向缩放：让建筑名称在任意缩放比例下都保持克制、锐利、不糊成大块
			const inv = Math.max(0.36, Math.min(1.18, 1 / this.scale));
			const boost = isSpecial ? 1.12 : 1.0;
			return {
				left: (poi.x * 100).toFixed(3) + '%',
				top: (poi.y * 100).toFixed(3) + '%',
				transform: `translate(-50%, -100%) scale(${(inv * boost).toFixed(4)})`,
				zIndex: isSpecial ? 30 : 12
			};
		},
		poiShortLabel(poi) {
			if (this.routeStart && this.routeStart.id === poi.id) return '起 · ' + poi.shortName;
			if (this.routeEnd && this.routeEnd.id === poi.id) return '终 · ' + poi.shortName;
			return poi.shortName;
		},
		poiDotColor(poi) {
			if (this.routeStart && this.routeStart.id === poi.id) return '#16A34A';
			if (this.routeEnd && this.routeEnd.id === poi.id) return '#2563EB';
			return this.catColor(poi.category);
		},
		isPoiDimmed(poi) {
			if (!this.activeRoute) return false;
			return (!this.routeStart || this.routeStart.id !== poi.id) &&
				(!this.routeEnd || this.routeEnd.id !== poi.id);
		},
		catColor(catId) {
			return getCategoryMeta(catId).color;
		},
		catLabel(catId) {
			return getCategoryMeta(catId).label;
		},
		catBg(catId) {
			const map = {
				teaching: 'rgba(24,74,140,0.10)',
				library: 'rgba(37,99,235,0.10)',
				dorm: 'rgba(79,70,229,0.10)',
				canteen: 'rgba(217,119,6,0.11)',
				express: 'rgba(2,132,199,0.11)',
				sports: 'rgba(22,163,74,0.11)',
				gate: 'rgba(71,85,105,0.11)',
				landmark: 'rgba(14,165,233,0.11)'
			};
			return map[catId] || 'rgba(24,74,140,0.10)';
		},
		onTapPoi(poi) {
			if (!poi) return;
			this.searchFocused = false;
			try { uni.hideKeyboard(); } catch (e) {}

			if (this.pickingMode === 'start') {
				this.pickingMode = '';
				if (this.routeEnd && this.routeEnd.id === poi.id) {
					uni.showToast({ title: '起点和终点不能相同', icon: 'none' });
					return;
				}
				this.routeStart = poi;
				this.fitActiveRoute();
				return;
			}
			if (this.pickingMode === 'end') {
				this.pickingMode = '';
				if (this.routeStart && this.routeStart.id === poi.id) {
					uni.showToast({ title: '起点和终点不能相同', icon: 'none' });
					return;
				}
				this.routeEnd = poi;
				this.fitActiveRoute();
				return;
			}
			this.focusPoi(poi, Math.max(this.scale, 1.55));
		},
		focusPoi(poi, targetScale = 1.65) {
			if (!poi) return;
			this.routeStart = this.activeRoute ? this.routeStart : this.routeStart;
			if (this.activeRoute) {
				this.routeStart = null;
				this.routeEnd = null;
			}
			this.selectedPoi = poi;
			this.centerAt(poi.x, poi.y, targetScale, true, 0.42);
		},
		closeDetail() {
			this.selectedPoi = null;
		},

		// ---------------- 搜索与分类 ----------------
		selectCategory(catId) {
			this.activeCategory = catId;
			this.selectedPoi = null;
			if (this.activeRoute) this.clearRoute();
			if (catId === 'all') {
				this.resetViewport();
				return;
			}
			const list = this.pois.filter((p) => p.category === catId);
			if (list.length === 1) {
				this.focusPoi(list[0], 1.75);
			} else if (list.length > 1) {
				const avgX = list.reduce((acc, p) => acc + p.x, 0) / list.length;
				const avgY = list.reduce((acc, p) => acc + p.y, 0) / list.length;
				this.centerAt(avgX, avgY, 1.25, true, 0.46);
			}
		},
		clearSearch() {
			this.searchQuery = '';
			this.searchFocused = false;
		},
		onConfirmSearch() {
			if (this.searchResults.length > 0) {
				this.onSelectSearchResult(this.searchResults[0]);
			} else {
				uni.showToast({ title: '未匹配到校园建筑', icon: 'none' });
			}
		},
		onSelectSearchResult(poi) {
			const rawQ = String(this.searchQuery || '').trim();
			this.searchFocused = false;
			try { uni.hideKeyboard(); } catch (e) {}
			if (rawQ && rawQ !== poi.name && rawQ !== poi.shortName) {
				this.linkedPoiId = poi.id;
				this.linkedHint = `搜索「${rawQ}」命中此建筑`;
			}
			this.activeCategory = 'all';
			this.focusPoi(poi, 1.85);
		},

		// ---------------- 校内步行导航 ----------------
		setSelectedAsStart() {
			if (!this.selectedPoi) return;
			this.routeStart = this.selectedPoi;
			this.routeEnd = null;
			this.selectedPoi = null;
			this.pickingMode = 'end';
			uni.showToast({ title: `已设「${this.routeStart.shortName}」为起点，请点击目的地`, icon: 'none', duration: 2200 });
		},
		navigateToSelected() {
			if (!this.selectedPoi) return;
			const dest = this.selectedPoi;
			let start = this.routeStart;
			if (!start || start.id === dest.id) {
				if (this.userLoc && this.userLoc.inCampus) {
					start = makeMyLocationPoi(this.userLoc.x, this.userLoc.y, this.userLoc.nearestPoi);
				} else {
					// 智能默认起点：若目的地不是西北门则默认从西北门出发
					start = dest.id === 'main_gate_nw' ? getPoiById('chongde_lib') : getPoiById('main_gate_nw');
				}
			}
			this.routeStart = start;
			this.routeEnd = dest;
			this.selectedPoi = null;
			this.pickingMode = '';
			this.fitActiveRoute();
		},
		openExpressPickupPage() {
			uni.navigateTo({ url: '/pages/express/express' });
		},
		locateMe(interactive = true) {
			if (this.locating) return;
			this.locating = true;
			const handleSuccess = (res, coordType) => {
				this.locating = false;
				const proj = projectGpsToCampus(res && res.latitude, res && res.longitude, coordType);
				if (!proj) {
					if (interactive) uni.showToast({ title: '定位数据异常，请稍后再试', icon: 'none' });
					return;
				}
				this.userLoc = proj;
				if (proj.inCampus) {
					if (interactive) {
						this.centerAt(proj.x, proj.y, Math.max(this.scale, 1.68), true, 0.46);
						const nearTxt = proj.nearestPoi ? `（靠近${proj.nearestPoi.shortName}）` : '';
						uni.showToast({ title: `已定位到你的校内位置${nearTxt}`, icon: 'none', duration: 2200 });
					}
				} else if (interactive) {
					const km = (proj.distanceMeters / 1000).toFixed(1);
					uni.showToast({ title: `当前位于两江校区外（距校约 ${km} km），可手动选起点导航`, icon: 'none', duration: 2600 });
				}
			};
			const tryGet = (coordType, allowFallback) => {
				uni.getLocation({
					type: coordType,
					isHighAccuracy: true,
					highAccuracyExpireTime: 4500,
					success: (res) => handleSuccess(res, coordType),
					fail: () => {
						if (allowFallback) {
							tryGet('wgs84', false);
							return;
						}
						this.locating = false;
						if (interactive) {
							uni.showToast({ title: '请开启手机定位权限后重试', icon: 'none' });
						}
					}
				});
			};
			tryGet('gcj02', true);
		},
		changeRouteStart(poi) {
			if (!poi || (this.routeEnd && this.routeEnd.id === poi.id)) return;
			this.routeStart = poi;
			this.fitActiveRoute();
		},
		swapRouteEndpoints() {
			if (!this.routeStart || !this.routeEnd) return;
			const tmp = this.routeStart;
			this.routeStart = this.routeEnd;
			this.routeEnd = tmp;
			this.fitActiveRoute();
		},
		clearRoute() {
			this.routeStart = null;
			this.routeEnd = null;
			this.pickingMode = '';
		},
		shareSelectedPoi() {
			const poi = this.selectedPoi;
			if (!poi || !poi.id) return;
			const url = `https://htzy.work/hz/?poi=${encodeURIComponent(poi.id)}#map-preview`;
			const text = `📍 ${poi.name}（航职两江 3D 校园地图）\n点击查看位置：${url}`;
			uni.setClipboardData({
				data: text,
				showToast: false,
				success: () => {
					uni.showToast({
						title: '指路链接已复制，可直接发微信群',
						icon: 'none',
						duration: 2200
					});
				},
				fail: () => {
					uni.showToast({ title: '复制失败，请重试', icon: 'none' });
				}
			});
		},
		fitActiveRoute() {
			const r = this.activeRoute;
			if (!r || !r.points || !r.points.length) return;
			let minX = 1, maxX = 0, minY = 1, maxY = 0;
			for (const p of r.points) {
				if (p.x < minX) minX = p.x;
				if (p.x > maxX) maxX = p.x;
				if (p.y < minY) minY = p.y;
				if (p.y > maxY) maxY = p.y;
			}
			const midX = (minX + maxX) * 0.5;
			const midY = (minY + maxY) * 0.5;
			const spanX = Math.max(0.18, (maxX - minX) + 0.16);
			const spanY = Math.max(0.18, (maxY - minY) + 0.16);
			const availW = this.viewportW * 0.84;
			const availH = this.viewportH * 0.46;
			const s = Math.min(availW / (spanX * MAP_BASE), availH / (spanY * MAP_BASE));
			this.centerAt(midX, midY, Math.max(0.72, Math.min(2.05, s)), true, 0.43);
		}
	}
};
</script>

<style scoped>
.map-page {
	position: relative;
	width: 100vw;
	height: 100vh;
	overflow: hidden;
	transition: background-color 0.45s ease;
}

.map-viewport {
	position: absolute;
	inset: 0;
	overflow: hidden;
	touch-action: none;
}

.map-canvas {
	position: absolute;
	top: 0;
	left: 0;
	transform-origin: 0 0;
	will-change: transform;
}

.map-canvas.is-animating {
	transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}

.map-img {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	display: block;
}

.map-img-thumb {
	z-index: 1;
}

.map-img-day {
	z-index: 2;
}

.map-img-night {
	z-index: 3;
	opacity: 0;
	transition: opacity 0.48s ease;
}

.map-img-night.show {
	opacity: 1;
}

.route-svg-layer {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	z-index: 8;
	pointer-events: none;
}

/* ==================== 实时 GPS 校内呼吸蓝点 ==================== */
.my-loc-anchor {
	position: absolute;
	width: 24px;
	height: 24px;
	z-index: 26;
	pointer-events: none;
	display: flex;
	align-items: center;
	justify-content: center;
}

.my-loc-halo {
	position: absolute;
	width: 34px;
	height: 34px;
	border-radius: 50%;
	background: rgba(37, 99, 235, 0.28);
	animation: poiPulse 1.8s ease-out infinite;
}

.my-loc-core {
	width: 14px;
	height: 14px;
	border-radius: 50%;
	background-color: #2563EB;
	border: 3px solid #FFFFFF;
	box-shadow: 0 2px 10px rgba(37, 99, 235, 0.55);
}

.ctrl-single.loc-active {
	box-shadow: 0 6px 20px rgba(37, 99, 235, 0.26), 0 0 0 1.5px rgba(37, 99, 235, 0.45);
}

.ctrl-single.loc-loading {
	opacity: 0.65;
}

/* 点位实用信息贴士卡 */
.poi-tips-box {
	margin-top: 10px;
	padding: 9px 12px;
	border-radius: 13px;
	background-color: #F6F8FB;
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.poi-tips-box.is-night {
	background-color: rgba(255, 255, 255, 0.06);
}

.poi-tip-row {
	display: flex;
	align-items: flex-start;
	gap: 8px;
}

.poi-tip-k {
	font-size: 11px;
	font-weight: 700;
	color: #184A8C;
	background-color: rgba(24, 74, 140, 0.09);
	padding: 2px 7px;
	border-radius: 6px;
	flex-shrink: 0;
	white-space: nowrap;
}

.poi-tip-k.is-night {
	color: #93C5FD;
	background-color: rgba(59, 130, 246, 0.18);
}

.poi-tip-v {
	flex: 1;
	font-size: 12px;
	line-height: 1.45;
	color: #334155;
}

.poi-tip-v.is-night {
	color: #CBD5E1;
}

/* ==================== 建筑 POI 标注 ==================== */
.poi-anchor {
	position: absolute;
	transform-origin: 50% 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	width: max-content;
	white-space: nowrap;
	transition: opacity 0.2s ease;
}

.poi-anchor.is-dimmed {
	opacity: 0.42;
}

.poi-pulse {
	position: absolute;
	bottom: -6px;
	width: 22px;
	height: 22px;
	border-radius: 50%;
	background: rgba(37, 99, 235, 0.32);
	animation: poiPulse 1.6s ease-out infinite;
	pointer-events: none;
}

@keyframes poiPulse {
	0% { transform: scale(0.6); opacity: 0.9; }
	100% { transform: scale(2.4); opacity: 0; }
}

.poi-pill {
	display: flex;
	align-items: center;
	gap: 5px;
	padding: 4px 9px;
	border-radius: 999px;
	background-color: rgba(255, 255, 255, 0.94);
	box-shadow: 0 3px 10px rgba(15, 23, 42, 0.14), 0 0 0 1px rgba(15, 23, 42, 0.06);
	white-space: nowrap;
}

.poi-pill.is-night {
	background-color: rgba(17, 25, 44, 0.90);
	box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(148, 163, 184, 0.22);
}

.poi-anchor.is-selected .poi-pill,
.poi-anchor.is-end .poi-pill {
	background-color: #184A8C;
	box-shadow: 0 6px 18px rgba(24, 74, 140, 0.38), 0 0 0 2px rgba(255, 255, 255, 0.9);
}

.poi-anchor.is-start .poi-pill {
	background-color: #15803D;
	box-shadow: 0 6px 18px rgba(21, 128, 61, 0.36), 0 0 0 2px rgba(255, 255, 255, 0.9);
}

.poi-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	flex-shrink: 0;
}

.poi-anchor.is-selected .poi-dot,
.poi-anchor.is-start .poi-dot,
.poi-anchor.is-end .poi-dot {
	background-color: #FFFFFF !important;
}

.poi-label {
	font-size: 11.5px;
	font-weight: 700;
	color: #0F172A;
	line-height: 1.25;
	white-space: nowrap;
	flex-shrink: 0;
}

.poi-pill.is-night .poi-label {
	color: #F1F5F9;
}

.poi-anchor.is-selected .poi-label,
.poi-anchor.is-start .poi-label,
.poi-anchor.is-end .poi-label {
	color: #FFFFFF;
}

.poi-stem {
	width: 2px;
	height: 6px;
	background-color: rgba(15, 23, 42, 0.35);
	border-radius: 2px;
}

.poi-stem.is-night {
	background-color: rgba(241, 245, 249, 0.55);
}

.poi-anchor.is-selected .poi-stem,
.poi-anchor.is-end .poi-stem {
	background-color: #184A8C;
	height: 8px;
}

/* ==================== 顶部悬浮导航与搜索 ==================== */
.top-overlay {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	z-index: 60;
	padding-left: 14px;
	padding-right: 14px;
	pointer-events: none;
}

.top-bar-row {
	display: flex;
	align-items: center;
	gap: 8px;
	pointer-events: auto;
}

.glass-circle-btn {
	width: 38px;
	height: 38px;
	border-radius: 50%;
	background-color: rgba(255, 255, 255, 0.90);
	box-shadow: 0 4px 16px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(15, 23, 42, 0.05);
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.glass-circle-btn.is-night {
	background-color: rgba(18, 28, 48, 0.88);
	box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36), 0 0 0 1px rgba(255, 255, 255, 0.10);
}

.top-ico {
	width: 20px;
	height: 20px;
	display: block;
}

.search-pill {
	flex: 1;
	height: 38px;
	border-radius: 999px;
	background-color: rgba(255, 255, 255, 0.92);
	box-shadow: 0 4px 16px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(15, 23, 42, 0.05);
	display: flex;
	align-items: center;
	padding: 0 12px;
	gap: 7px;
	min-width: 0;
}

.search-pill.is-night {
	background-color: rgba(18, 28, 48, 0.88);
	box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36), 0 0 0 1px rgba(255, 255, 255, 0.10);
}

.search-ico {
	width: 15px;
	height: 15px;
	flex-shrink: 0;
}

.search-input {
	flex: 1;
	font-size: 13px;
	color: #0F172A;
	height: 36px;
}

.search-input.is-night {
	color: #F8FAFC;
}

.search-clear {
	width: 20px;
	height: 20px;
	border-radius: 50%;
	background: rgba(148, 163, 184, 0.25);
	display: flex;
	align-items: center;
	justify-content: center;
}

.search-clear-txt {
	font-size: 14px;
	color: #64748B;
	line-height: 1;
}

.theme-toggle-pill {
	height: 38px;
	padding: 0 12px;
	border-radius: 999px;
	background-color: rgba(255, 255, 255, 0.92);
	box-shadow: 0 4px 16px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(15, 23, 42, 0.05);
	display: flex;
	align-items: center;
	gap: 5px;
	flex-shrink: 0;
}

.theme-toggle-pill.is-night {
	background-color: rgba(18, 28, 48, 0.90);
	box-shadow: 0 4px 16px rgba(0, 0, 0, 0.38), 0 0 0 1px rgba(147, 197, 253, 0.22);
}

.theme-ico {
	width: 15px;
	height: 15px;
}

.theme-txt {
	font-size: 12px;
	font-weight: 700;
	color: #0F172A;
}

.theme-toggle-pill.is-night .theme-txt {
	color: #E2E8F0;
}

/* 搜索下拉 */
.search-dropdown {
	margin-top: 8px;
	border-radius: 18px;
	background-color: rgba(255, 255, 255, 0.97);
	box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
	overflow: hidden;
	pointer-events: auto;
}

.search-dropdown.is-night {
	background-color: rgba(17, 26, 46, 0.97);
	box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.08);
}

.search-res-scroll {
	max-height: 260px;
}

.search-res-row {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 12px 14px;
	border-bottom: 1px solid #F1F5F9;
}

.search-res-row.is-night {
	border-bottom-color: rgba(255, 255, 255, 0.07);
}

.sr-dot {
	width: 9px;
	height: 9px;
	border-radius: 50%;
	flex-shrink: 0;
}

.sr-meta {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.sr-name {
	font-size: 14px;
	font-weight: 700;
	color: #0F172A;
}

.sr-name.is-night {
	color: #F8FAFC;
}

.sr-desc {
	font-size: 11.5px;
	color: #64748B;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.sr-go {
	font-size: 12px;
	font-weight: 600;
	color: #2563EB;
	flex-shrink: 0;
}

.search-empty {
	padding: 20px;
	text-align: center;
}

.search-empty-txt {
	font-size: 13px;
	color: #94A3B8;
}

/* 分类筛选条 */
.cat-scroll {
	margin-top: 10px;
	width: 100%;
	white-space: nowrap;
	pointer-events: auto;
}

.cat-row {
	display: flex;
	flex-direction: row;
	flex-wrap: nowrap;
	align-items: center;
	gap: 7px;
	width: max-content;
	padding-right: 16px;
}

.cat-chip {
	display: inline-flex;
	flex-direction: row;
	align-items: center;
	flex-shrink: 0;
	white-space: nowrap;
	gap: 5px;
	height: 30px;
	padding: 0 12px;
	border-radius: 999px;
	background-color: rgba(255, 255, 255, 0.90);
	box-shadow: 0 3px 10px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.05);
}

.cat-chip.is-night {
	background-color: rgba(18, 28, 48, 0.86);
	box-shadow: 0 3px 12px rgba(0, 0, 0, 0.32), 0 0 0 1px rgba(255, 255, 255, 0.09);
}

.cat-chip.active {
	background-color: #111827;
	box-shadow: 0 4px 14px rgba(17, 24, 39, 0.28);
}

.cat-chip.is-night.active {
	background-color: #2563EB;
	box-shadow: 0 4px 14px rgba(37, 99, 235, 0.45);
}

.cat-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	flex-shrink: 0;
}

.cat-txt {
	font-size: 12px;
	font-weight: 700;
	color: #334155;
	white-space: nowrap;
	flex-shrink: 0;
}

.cat-chip.is-night .cat-txt {
	color: #CBD5E1;
}

.cat-chip.active .cat-txt {
	color: #FFFFFF;
}

/* ==================== 右侧缩放与复位控件 ==================== */
.right-controls {
	position: fixed;
	right: 14px;
	bottom: 138px;
	z-index: 55;
	display: flex;
	flex-direction: column;
	gap: 7px;
	transition: bottom 0.26s ease;
}

.right-controls.raised {
	bottom: 356px;
}

.ctrl-group {
	width: 38px;
	border-radius: 13px;
	background-color: rgba(255, 255, 255, 0.92);
	box-shadow: 0 6px 20px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(15, 23, 42, 0.05);
	overflow: hidden;
}

.ctrl-group.is-night {
	background-color: rgba(18, 28, 48, 0.90);
	box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(255, 255, 255, 0.10);
}

.ctrl-btn {
	width: 38px;
	height: 36px;
	display: flex;
	align-items: center;
	justify-content: center;
}

.ctrl-divider {
	height: 1px;
	background-color: #E2E8F0;
	margin: 0 8px;
}

.ctrl-divider.is-night {
	background-color: rgba(255, 255, 255, 0.10);
}

.ctrl-txt {
	font-size: 19px;
	font-weight: 500;
	color: #1E293B;
	line-height: 1;
}

.ctrl-txt.is-night {
	color: #F1F5F9;
}

.ctrl-single {
	width: 38px;
	height: 36px;
	border-radius: 13px;
	background-color: rgba(255, 255, 255, 0.92);
	box-shadow: 0 6px 20px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(15, 23, 42, 0.05);
	display: flex;
	align-items: center;
	justify-content: center;
}

.ctrl-single.is-night {
	background-color: rgba(18, 28, 48, 0.90);
	box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(255, 255, 255, 0.10);
}

.ctrl-ico {
	width: 18px;
	height: 18px;
}

.ctrl-mini-txt {
	font-size: 13px;
	font-weight: 800;
	color: #184A8C;
}

.ctrl-mini-txt.is-night {
	color: #93C5FD;
}

.ny-map-btn {
	background: linear-gradient(135deg, rgba(255, 251, 235, 0.96) 0%, rgba(254, 243, 199, 0.96) 100%);
	box-shadow: 0 6px 18px rgba(217, 119, 6, 0.22), 0 0 0 1px rgba(217, 119, 6, 0.28);
}

.ny-map-btn.is-night {
	background: linear-gradient(135deg, rgba(30, 41, 59, 0.94) 0%, rgba(51, 37, 18, 0.94) 100%);
	box-shadow: 0 6px 20px rgba(251, 191, 36, 0.25), 0 0 0 1px rgba(251, 191, 36, 0.35);
}

.ny-map-ico {
	font-size: 16px;
	font-weight: 800;
	color: #D97706;
}

.ny-map-btn.is-night .ny-map-ico {
	color: #FBBF24;
}

/* ==================== 底部抽屉与概览条 ==================== */
.bottom-dock {
	position: fixed;
	left: 12px;
	right: 12px;
	bottom: calc(env(safe-area-inset-bottom, 0px) + 14px);
	z-index: 60;
	border-radius: 22px;
	padding: 14px 14px 12px;
	background-color: rgba(255, 255, 255, 0.94);
	box-shadow: 0 12px 34px rgba(15, 23, 42, 0.14), 0 0 0 1px rgba(15, 23, 42, 0.05);
}

.bottom-dock.is-night {
	background-color: rgba(17, 26, 46, 0.92);
	box-shadow: 0 14px 36px rgba(0, 0, 0, 0.50), 0 0 0 1px rgba(255, 255, 255, 0.10);
}

.dock-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 10px;
}

.dock-title-wrap {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.dock-title {
	font-size: 15px;
	font-weight: 800;
	color: #0F172A;
}

.dock-title.is-night {
	color: #F8FAFC;
}

.dock-sub {
	font-size: 11px;
	color: #64748B;
}

.dock-ver {
	font-size: 10.5px;
	font-weight: 700;
	color: #184A8C;
	background: rgba(24, 74, 140, 0.09);
	padding: 3px 9px;
	border-radius: 999px;
}

.dock-ver.is-night {
	color: #93C5FD;
	background: rgba(59, 130, 246, 0.18);
}

.dock-quick-scroll {
	width: 100%;
	white-space: nowrap;
}

.dock-quick-row {
	display: flex;
	flex-direction: row;
	flex-wrap: nowrap;
	align-items: center;
	gap: 8px;
	width: max-content;
	padding-right: 10px;
}

.dock-poi-chip {
	display: inline-flex;
	flex-direction: row;
	align-items: center;
	flex-shrink: 0;
	white-space: nowrap;
	gap: 6px;
	height: 32px;
	padding: 0 12px;
	border-radius: 11px;
	background-color: #F4F6FA;
}

.dock-poi-chip.is-night {
	background-color: rgba(255, 255, 255, 0.08);
}

.dock-poi-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	flex-shrink: 0;
}

.dock-poi-txt {
	font-size: 12.5px;
	font-weight: 700;
	color: #1E293B;
	white-space: nowrap;
	flex-shrink: 0;
}

.dock-poi-txt.is-night {
	color: #E2E8F0;
}

/* 详情与路线底卡 */
.bottom-sheet {
	position: fixed;
	left: 12px;
	right: 12px;
	bottom: calc(env(safe-area-inset-bottom, 0px) + 14px);
	z-index: 65;
	border-radius: 24px;
	padding: 10px 16px 16px;
	background-color: rgba(255, 255, 255, 0.96);
	box-shadow: 0 14px 40px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(15, 23, 42, 0.05);
}

.bottom-sheet.is-night {
	background-color: rgba(16, 24, 43, 0.95);
	box-shadow: 0 16px 44px rgba(0, 0, 0, 0.56), 0 0 0 1px rgba(255, 255, 255, 0.11);
}

.sheet-handle {
	width: 34px;
	height: 4px;
	border-radius: 999px;
	background-color: #CBD5E1;
	margin: 0 auto 10px;
}

.sheet-handle.is-night {
	background-color: rgba(255, 255, 255, 0.22);
}

.linked-banner {
	display: flex;
	align-items: center;
	gap: 7px;
	padding: 7px 11px;
	border-radius: 11px;
	background-color: #EFF6FF;
	margin-bottom: 10px;
}

.linked-banner.is-night {
	background-color: rgba(37, 99, 235, 0.20);
}

.linked-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background-color: #2563EB;
	flex-shrink: 0;
}

.linked-txt {
	font-size: 12px;
	font-weight: 700;
	color: #1D4ED8;
}

.linked-banner.is-night .linked-txt {
	color: #93C5FD;
}

.detail-head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 10px;
}

.detail-title-col {
	flex: 1;
	min-width: 0;
}

.detail-title-row {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.detail-name {
	font-size: 17px;
	font-weight: 800;
	color: #0F172A;
}

.detail-name.is-night {
	color: #F8FAFC;
}

.detail-cat-badge {
	font-size: 11px;
	font-weight: 700;
	padding: 2px 8px;
	border-radius: 999px;
}

.detail-sub {
	display: block;
	margin-top: 3px;
	font-size: 11.5px;
	color: #64748B;
}

.detail-head-right {
	display: flex;
	align-items: center;
	gap: 7px;
	flex-shrink: 0;
}

.detail-share-btn {
	height: 28px;
	padding: 0 10px;
	border-radius: 999px;
	background-color: #EFF6FF;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 4px;
}

.detail-share-btn.is-night {
	background-color: rgba(59, 130, 246, 0.20);
}

.detail-share-ico {
	width: 12px;
	height: 12px;
}

.detail-share-txt {
	font-size: 11.5px;
	font-weight: 700;
	color: #184A8C;
	white-space: nowrap;
}

.detail-share-txt.is-night {
	color: #93C5FD;
}

.detail-close {
	width: 28px;
	height: 28px;
	border-radius: 50%;
	background-color: #F1F5F9;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.detail-close.is-night {
	background-color: rgba(255, 255, 255, 0.10);
}

.detail-close-txt {
	font-size: 17px;
	color: #64748B;
	line-height: 1;
}

.detail-desc {
	display: block;
	margin-top: 9px;
	font-size: 13px;
	line-height: 1.5;
	color: #475569;
}

.detail-desc.is-night {
	color: #CBD5E1;
}

.alias-row {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin-top: 9px;
}

.alias-chip {
	font-size: 11px;
	color: #64748B;
	background-color: #F4F6FA;
	padding: 3px 8px;
	border-radius: 7px;
}

.alias-chip.is-night {
	color: #94A3B8;
	background-color: rgba(255, 255, 255, 0.08);
}

.detail-actions {
	display: flex;
	gap: 10px;
	margin-top: 14px;
}

.act-btn {
	height: 42px;
	border-radius: 14px;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
}

.act-btn.secondary {
	flex: 1;
	background-color: #F1F5F9;
}

.act-btn.secondary.is-night {
	background-color: rgba(255, 255, 255, 0.10);
}

.act-btn.primary {
	flex: 1.6;
	background-color: #184A8C;
	box-shadow: 0 6px 16px rgba(24, 74, 140, 0.30);
}

.act-nav-ico {
	width: 14px;
	height: 14px;
}

.act-btn-txt {
	font-size: 14px;
	font-weight: 700;
}

.act-btn-txt.sec {
	color: #334155;
}

.act-btn-txt.sec.is-night {
	color: #E2E8F0;
}

.act-btn-txt.pri {
	color: #FFFFFF;
}

/* 路线卡片 */
.route-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 10px;
}

.route-summary {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.route-time {
	font-size: 16.5px;
	font-weight: 800;
	color: #0F172A;
}

.route-time.is-night {
	color: #F8FAFC;
}

.route-dist {
	font-size: 13px;
	font-weight: 700;
	color: #2563EB;
}

.route-bridge-pill {
	font-size: 10.5px;
	font-weight: 700;
	color: #0284C7;
	background: rgba(2, 132, 199, 0.12);
	padding: 2px 8px;
	border-radius: 999px;
}

.route-close-btn {
	padding: 5px 12px;
	border-radius: 999px;
	background-color: #F1F5F9;
}

.route-close-btn.is-night {
	background-color: rgba(255, 255, 255, 0.10);
}

.route-close-txt {
	font-size: 12px;
	font-weight: 700;
	color: #64748B;
}

.route-endpoints {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 10px 12px;
	border-radius: 14px;
	background-color: #F6F8FB;
}

.route-endpoints.is-night {
	background-color: rgba(255, 255, 255, 0.06);
}

.route-ep-col {
	flex: 1;
	min-width: 0;
}

.route-ep-row {
	display: flex;
	align-items: center;
	gap: 8px;
}

.ep-dot {
	width: 8px;
	height: 8px;
	border-radius: 50%;
	flex-shrink: 0;
}

.ep-dot.start { background-color: #16A34A; }
.ep-dot.end { background-color: #2563EB; }

.ep-label {
	font-size: 11px;
	color: #94A3B8;
	flex-shrink: 0;
}

.ep-val {
	font-size: 13px;
	font-weight: 700;
	color: #0F172A;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.ep-val.is-night {
	color: #F1F5F9;
}

.ep-line {
	height: 1px;
	background-color: #E2E8F0;
	margin: 7px 0 7px 16px;
}

.ep-line.is-night {
	background-color: rgba(255, 255, 255, 0.09);
}

.route-swap-btn {
	width: 34px;
	height: 34px;
	border-radius: 50%;
	background-color: #FFFFFF;
	box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
}

.route-swap-btn.is-night {
	background-color: rgba(255, 255, 255, 0.12);
}

.swap-ico {
	width: 16px;
	height: 16px;
}

.quick-start-scroll {
	margin-top: 10px;
	width: 100%;
	white-space: nowrap;
}

.quick-start-row {
	display: flex;
	flex-direction: row;
	flex-wrap: nowrap;
	align-items: center;
	gap: 6px;
	width: max-content;
	padding-right: 10px;
}

.qs-prefix {
	font-size: 11px;
	font-weight: 600;
	color: #94A3B8;
	margin-right: 2px;
	white-space: nowrap;
	flex-shrink: 0;
}

.qs-chip {
	display: inline-flex;
	align-items: center;
	flex-shrink: 0;
	white-space: nowrap;
	height: 28px;
	padding: 0 11px;
	border-radius: 999px;
	background-color: #F1F5F9;
}

.qs-chip.is-night {
	background-color: rgba(255, 255, 255, 0.08);
}

.qs-chip.active {
	background-color: #184A8C;
}

.qs-txt {
	font-size: 11.5px;
	font-weight: 700;
	color: #475569;
	white-space: nowrap;
	flex-shrink: 0;
}

.qs-chip.is-night .qs-txt {
	color: #CBD5E1;
}

.qs-chip.active .qs-txt {
	color: #FFFFFF;
}
</style>
