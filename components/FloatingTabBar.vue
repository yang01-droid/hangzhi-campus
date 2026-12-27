<template>
	<view class="x-dock-wrap">
		<view
			class="x-glass-pill"
			:data-count="tabCount"
			:data-active="activeIndex"
			:data-dockw="dockW"
			:data-dockleft="dockLeft"
			:data-custom="isCustomTabs ? '1' : '0'"
			:prop="wxsSyncProp"
			:change:prop="dockWxs.onPropChange"
			@touchstart="dockWxs.onStart"
			@touchmove="dockWxs.onMove"
			@touchend="dockWxs.onEnd"
			@touchcancel="dockWxs.onCancel"
		>
			<!-- 悬浮液态玻璃底板 -->
			<view class="x-glass-bg"></view>

			<!-- 酷安同款水滴透镜：全部状态均由 WXS setStyle 直接驱动，彻底规避 Vue3 WXS removeClass 失效 bug -->
			<view
				class="x-active-bubble"
				:class="'is-pos-' + activeIndex"
				:style="initialBubbleStyle"
			>
				<view class="x-bubble-prism"></view>
				<view class="x-bubble-rim"></view>
			</view>

			<!-- 导航项 -->
			<view class="x-items">
				<view
					class="x-item"
					v-for="(tab, idx) in renderTabs"
					:key="tab.key"
					:id="'hz-tab-' + tab.key"
					:class="{ 'is-popping': popIconIndex === idx }"
					@click="onItemClick(tab, idx)"
				>
					<view class="x-ico-wrap">
						<image
							class="x-icon x-icon-normal"
							:src="tab.svg"
							mode="aspectFit"
							:style="{ opacity: activeIndex === idx ? 0 : 1 }"
						></image>
						<image
							class="x-icon x-icon-active"
							:src="tab.activeSvg"
							mode="aspectFit"
							:style="{ opacity: activeIndex === idx ? 1 : 0 }"
						></image>
						<view class="x-badge" v-if="tab.badge > 0">
							<text class="x-badge-txt">{{ tab.badge > 9 ? '9+' : tab.badge }}</text>
						</view>
					</view>
					<text
						class="x-label"
						:style="{
							color: activeIndex === idx ? '#184A8C' : '#64748B',
							fontWeight: activeIndex === idx ? '800' : '600'
						}"
					>{{ tab.label }}</text>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import { markTabSwitch } from '@/utils/tabTransition.js';
	import { getCachedDmUnread } from '@/utils/appMeta.js';

	function svgToDataUri(svg) {
		return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
	}

	const ICONS = {
		index: {
			normal: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<path d="M4.5 10.6L11.2 4.9C11.66 4.51 12.34 4.51 12.8 4.9L19.5 10.6C19.82 10.87 20 11.27 20 11.68V18.4C20 19.28 19.28 20 18.4 20H14.8V14.8C14.8 14.14 14.26 13.6 13.6 13.6H10.4C9.74 13.6 9.2 14.14 9.2 14.8V20H5.6C4.72 20 4 19.28 4 18.4V11.68C4 11.27 4.18 10.87 4.5 10.6Z" stroke="#64748B" stroke-width="1.85" stroke-linejoin="round"/>' +
				'</svg>'
			),
			active: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<path d="M3.9 10.3L11.15 4.25C11.64 3.84 12.36 3.84 12.85 4.25L20.1 10.3C20.48 10.62 20.7 11.09 20.7 11.58V18.5C20.7 19.55 19.85 20.4 18.8 20.4H14.7C14.2 20.4 13.8 20 13.8 19.5V15.1C13.8 14.44 13.26 13.9 12.6 13.9H11.4C10.74 13.9 10.2 14.44 10.2 15.1V19.5C10.2 20 9.8 20.4 9.3 20.4H5.2C4.15 20.4 3.3 19.55 3.3 18.5V11.58C3.3 11.09 3.52 10.62 3.9 10.3Z" fill="#184A8C"/>' +
				'<rect x="10.2" y="13.9" width="3.6" height="6.5" rx="1.2" fill="#93C5FD" fill-opacity="0.55"/>' +
				'</svg>'
			)
		},
		schedule: {
			normal: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<rect x="3.8" y="5.2" width="16.4" height="15" rx="3.4" stroke="#64748B" stroke-width="1.85"/>' +
				'<path d="M8 3.6V6.8M16 3.6V6.8M4.2 10.2H19.8" stroke="#64748B" stroke-width="1.85" stroke-linecap="round"/>' +
				'<circle cx="8.8" cy="14.2" r="1.15" fill="#64748B"/>' +
				'<circle cx="12" cy="14.2" r="1.15" fill="#64748B"/>' +
				'<circle cx="15.2" cy="14.2" r="1.15" fill="#64748B"/>' +
				'<circle cx="8.8" cy="17.3" r="1.15" fill="#64748B"/>' +
				'<circle cx="12" cy="17.3" r="1.15" fill="#64748B"/>' +
				'</svg>'
			),
			active: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<rect x="3.4" y="4.8" width="17.2" height="15.6" rx="3.8" fill="#184A8C"/>' +
				'<path d="M8 3.2V6.4M16 3.2V6.4" stroke="#184A8C" stroke-width="2.1" stroke-linecap="round"/>' +
				'<path d="M3.4 9.6H20.6" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="1.4"/>' +
				'<rect x="7.1" y="12.1" width="3" height="2.6" rx="0.9" fill="#FFFFFF"/>' +
				'<rect x="11.2" y="12.1" width="5.7" height="2.6" rx="0.9" fill="#BFDBFE"/>' +
				'<rect x="7.1" y="15.8" width="5.4" height="2.4" rx="0.9" fill="#BFDBFE"/>' +
				'<rect x="13.7" y="15.8" width="3.2" height="2.4" rx="0.9" fill="#FFFFFF"/>' +
				'</svg>'
			)
		},
		chat: {
			normal: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<path d="M5.2 5.4H18.8C19.9 5.4 20.8 6.3 20.8 7.4V15.4C20.8 16.5 19.9 17.4 18.8 17.4H11.2L6.8 20.4V17.4H5.2C4.1 17.4 3.2 16.5 3.2 15.4V7.4C3.2 6.3 4.1 5.4 5.2 5.4Z" stroke="#64748B" stroke-width="1.85" stroke-linejoin="round"/>' +
				'<circle cx="8.6" cy="11.4" r="1.1" fill="#64748B"/>' +
				'<circle cx="12" cy="11.4" r="1.1" fill="#64748B"/>' +
				'<circle cx="15.4" cy="11.4" r="1.1" fill="#64748B"/>' +
				'</svg>'
			),
			active: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<path d="M4.8 4.9H19.2C20.4 4.9 21.3 5.8 21.3 7V15.6C21.3 16.8 20.4 17.7 19.2 17.7H11.4L6.6 21V17.7H4.8C3.6 17.7 2.7 16.8 2.7 15.6V7C2.7 5.8 3.6 4.9 4.8 4.9Z" fill="#184A8C"/>' +
				'<circle cx="8.6" cy="11.3" r="1.25" fill="#FFFFFF"/>' +
				'<circle cx="12" cy="11.3" r="1.25" fill="#BFDBFE"/>' +
				'<circle cx="15.4" cy="11.3" r="1.25" fill="#FFFFFF"/>' +
				'</svg>'
			)
		},
		profile: {
			normal: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<circle cx="12" cy="8.4" r="3.6" stroke="#64748B" stroke-width="1.85"/>' +
				'<path d="M5.2 19.2C5.9 15.8 8.6 14 12 14C15.4 14 18.1 15.8 18.8 19.2" stroke="#64748B" stroke-width="1.85" stroke-linecap="round"/>' +
				'</svg>'
			),
			active: svgToDataUri(
				'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
				'<circle cx="12" cy="8.2" r="4.1" fill="#184A8C"/>' +
				'<path d="M4.6 19.6C4.9 15.8 8 13.7 12 13.7C16 13.7 19.1 15.8 19.4 19.6C19.45 20.1 19.05 20.5 18.55 20.5H5.45C4.95 20.5 4.55 20.1 4.6 19.6Z" fill="#184A8C"/>' +
				'</svg>'
			)
		}
	};

	export default {
		name: 'FloatingTabBar',
		props: {
			current: {
				type: String,
				default: 'index'
			},
			customTabs: {
				type: Array,
				default: null
			}
		},
		emits: ['select'],
		data() {
			let winW = 375;
			try {
				const sys = uni.getSystemInfoSync();
				if (sys && sys.windowWidth) winW = sys.windowWidth;
			} catch (e) {}
			const estW = Math.min(336, Math.max(256, winW - 36));
			const estLeft = (winW - estW) / 2;

			return {
				tabs: [
					{
						key: 'index',
						label: '概览',
						path: '/pages/index/index',
						svg: ICONS.index.normal,
						activeSvg: ICONS.index.active
					},
					{
						key: 'schedule',
						label: '课表',
						path: '/pages/schedule/schedule',
						svg: ICONS.schedule.normal,
						activeSvg: ICONS.schedule.active
					},
					{
						key: 'chat',
						label: '社区',
						path: '/pages/chat/chat',
						svg: ICONS.chat.normal,
						activeSvg: ICONS.chat.active
					},
					{
						key: 'profile',
						label: '我的',
						path: '/pages/profile/profile',
						svg: ICONS.profile.normal,
						activeSvg: ICONS.profile.active
					}
				],
				dockW: estW,
				dockLeft: estLeft,
				dmUnread: getCachedDmUnread(),
				popIconIndex: -1,
				resetSeq: 0,
				lastWxsEndAt: 0,
				popTimer: null,
				_measured: false
			};
		},
		computed: {
			isCustomTabs() {
				return Array.isArray(this.customTabs) && this.customTabs.length > 0;
			},
			renderTabs() {
				if (this.isCustomTabs) return this.customTabs;
				return this.tabs.map((t) => (
					t.key === 'chat' ? { ...t, badge: this.dmUnread } : t
				));
			},
			tabCount() {
				return Math.max(1, this.renderTabs.length);
			},
			activeIndex() {
				const idx = this.renderTabs.findIndex((t) => t.key === this.current);
				return idx >= 0 ? idx : 0;
			},
			initialBubbleStyle() {
				return {
					width: `calc((100% - 10px) / ${this.tabCount})`
				};
			},
			wxsSyncProp() {
				return {
					activeIndex: this.activeIndex,
					count: this.tabCount,
					dockW: this.dockW,
					dockLeft: this.dockLeft,
					seq: this.resetSeq,
					isCustom: this.isCustomTabs
				};
			},
			resetEventName() {
				return 'hz_tab_reset_' + this.current;
			}
		},
		mounted() {
			this.$nextTick(() => {
				this.measureDock();
				this.resetSeq += 1;
			});
			if (!this.isCustomTabs) {
				uni.$on(this.resetEventName, this.onPageReset);
				uni.$on('hz_dm_unread', this.onDmUnread);
			}
		},
		beforeUnmount() {
			if (!this.isCustomTabs) {
				uni.$off(this.resetEventName, this.onPageReset);
				uni.$off('hz_dm_unread', this.onDmUnread);
			}
			if (this.popTimer) clearTimeout(this.popTimer);
		},
		methods: {
			onDmUnread(cnt) {
				this.dmUnread = Math.max(0, Number(cnt) || 0);
			},
			onPageReset(trans) {
				this.resetSeq += 1;
				if (!this._measured) {
					this.measureDock();
				}
				if (trans && trans.toIdx === this.activeIndex) {
					this.playIconPop(this.activeIndex);
				}
			},

			playIconPop(idx) {
				if (this.popTimer) clearTimeout(this.popTimer);
				this.popIconIndex = idx;
				this.popTimer = setTimeout(() => {
					this.popIconIndex = -1;
				}, 220);
			},

			measureDock() {
				try {
					const q = uni.createSelectorQuery().in(this);
					q.select('.x-glass-pill').boundingClientRect((rect) => {
						if (rect && rect.width > 60) {
							this._measured = true;
							this.dockW = Math.round(rect.width * 10) / 10;
							this.dockLeft = Math.round(rect.left * 10) / 10;
						}
					}).exec();
				} catch (e) {}
			},

			onWxsHaptic() {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
			},

			onWxsCommit(payload) {
				this.lastWxsEndAt = Date.now();
				const idx = payload && typeof payload.idx === 'number' ? payload.idx : this.activeIndex;
				const isDrag = !!(payload && payload.isDrag);
				this.commitSwitch(idx, isDrag);
			},

			onItemClick(tab, idx) {
				if (Date.now() - this.lastWxsEndAt < 220) return;
				this.commitSwitch(idx, false);
			},

			commitSwitch(idx, isDrag) {
				const target = this.renderTabs[idx];
				if (!target) return;

				if (this.isCustomTabs) {
					if (idx !== this.activeIndex) {
						if (!isDrag) {
							try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
						}
						this.playIconPop(idx);
						this.$emit('select', target.key);
					}
					return;
				}

				if (idx === this.activeIndex) {
					this.playIconPop(idx);
					return;
				}
				if (!isDrag) {
					try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				}
				markTabSwitch(this.activeIndex, idx, isDrag);
				uni.switchTab({ url: target.path });
			}
		}
	};
</script>

<!-- 100% setStyle 驱动的视图层 WXS 引擎：零 addClass/removeClass，杜绝任何状态残留与双高亮 bug -->
<script module="dockWxs" lang="wxs">
	var initialized = false;
	var isDown = false;
	var isDrag = false;
	var startX = 0;
	var lastX = 0;
	var lastT = 0;
	var lastIdx = -1;
	var curCount = 4;
	var curActive = 0;
	var curDockW = 336;
	var curDockLeft = 19;
	var curIsCustom = false;

	function syncDataset(e) {
		if (!e || !e.currentTarget || !e.currentTarget.dataset) return;
		var ds = e.currentTarget.dataset;
		var c = parseInt(ds.count, 10);
		if (c > 0) curCount = c;
		var a = parseInt(ds.active, 10);
		if (a >= 0) curActive = a;
		var w = parseFloat(ds.dockw);
		if (w > 60) curDockW = w;
		var l = parseFloat(ds.dockleft);
		if (l >= 0) curDockLeft = l;
		curIsCustom = ds.custom === '1';
	}

	function applyItemVisuals(ins, activeIdx, magnifyIdx) {
		var items = ins.selectAllComponents('.x-item');
		var normals = ins.selectAllComponents('.x-icon-normal');
		var actives = ins.selectAllComponents('.x-icon-active');
		var labels = ins.selectAllComponents('.x-label');
		var len = items ? items.length : 0;
		for (var i = 0; i < len; i++) {
			items[i].setStyle({
				transform: i === magnifyIdx ? 'scale(1.24)' : 'scale(1)'
			});
			var isAct = i === activeIdx;
			if (normals && normals[i]) {
				normals[i].setStyle({ opacity: isAct ? '0' : '1' });
			}
			if (actives && actives[i]) {
				actives[i].setStyle({ opacity: isAct ? '1' : '0' });
			}
			if (labels && labels[i]) {
				labels[i].setStyle({
					color: isAct ? '#184A8C' : '#64748B',
					'font-weight': isAct ? '800' : '600'
				});
			}
		}
	}

	function setBubblePopped(ins, popped) {
		var prism = ins.selectComponent('.x-bubble-prism');
		var rim = ins.selectComponent('.x-bubble-rim');
		if (prism) prism.setStyle({ opacity: popped ? '1' : '0' });
		if (rim) rim.setStyle({ opacity: popped ? '1' : '0' });
	}

	function settleBubble(ins, targetIdx, withSpring) {
		var bubble = ins.selectComponent('.x-active-bubble');
		if (bubble) {
			bubble.setStyle({
				transform: 'translate3d(' + (targetIdx * 100) + '%, 0, 0) scale(1, 1)',
				transition: withSpring
					? 'transform 0.28s cubic-bezier(0.22, 1.34, 0.36, 1), background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease'
					: 'none',
				background: 'rgba(15, 23, 42, 0.065)',
				'border-color': 'transparent',
				'box-shadow': 'none'
			});
		}
		setBubblePopped(ins, false);
		applyItemVisuals(ins, targetIdx, -1);
	}

	function applyDragPosition(ins, clientX, isMoving, velocity) {
		var bubble = ins.selectComponent('.x-active-bubble');
		if (!bubble) return curActive;

		var innerW = curDockW - 10;
		if (innerW < 60) innerW = 60;
		var itemW = innerW / curCount;
		var relX = clientX - curDockLeft - 5;
		if (relX < 0) relX = 0;
		if (relX > innerW) relX = innerW;

		var rawPos = (relX - itemW / 2) / itemW;
		if (rawPos < -0.05) rawPos = -0.05;
		if (rawPos > curCount - 1 + 0.05) rawPos = curCount - 1 + 0.05;
		var pct = rawPos * 100;

		var stretch = 0;
		if (isMoving && velocity > 0) {
			stretch = velocity * 0.011;
			if (stretch > 0.16) stretch = 0.16;
		}
		var sx = (1.14 + stretch).toFixed(3);
		var sy = (1.36 - stretch * 0.40).toFixed(3);

		bubble.setStyle({
			transform: 'translate3d(' + pct.toFixed(2) + '%, 0, 0) scale(' + sx + ', ' + sy + ')',
			transition: isMoving
				? 'none'
				: 'transform 0.20s cubic-bezier(0.22, 1.34, 0.36, 1), background 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease',
			background: 'radial-gradient(circle at 50% 42%, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.30) 68%, rgba(255, 255, 255, 0.62) 100%)',
			'border-color': 'rgba(255, 255, 255, 0.94)',
			'box-shadow': '0 10px 26px rgba(15, 23, 42, 0.14), 0 0 0 0.5px rgba(15, 23, 42, 0.06)'
		});
		setBubblePopped(ins, true);

		var idx = Math.floor(relX / itemW);
		if (idx < 0) idx = 0;
		if (idx >= curCount) idx = curCount - 1;
		if (idx !== lastIdx) {
			var prevIdx = lastIdx;
			lastIdx = idx;
			applyItemVisuals(ins, idx, idx);
			if (isMoving && prevIdx >= 0) {
				ins.callMethod('onWxsHaptic');
			}
		}
		return idx;
	}

	function onPropChange(newVal, oldVal, ins) {
		if (!newVal) return;
		if (newVal.count > 0) curCount = newVal.count;
		if (newVal.activeIndex >= 0) curActive = newVal.activeIndex;
		if (newVal.dockW > 60) curDockW = newVal.dockW;
		if (newVal.dockLeft >= 0) curDockLeft = newVal.dockLeft;
		curIsCustom = !!newVal.isCustom;
		if (!ins) return;

		var firstInit = !initialized;
		var seqChanged = !oldVal || (newVal.seq !== oldVal.seq);
		var tabChanged = !oldVal || (newVal.activeIndex !== oldVal.activeIndex);
		initialized = true;

		if (firstInit || seqChanged) {
			isDown = false;
			isDrag = false;
			lastIdx = -1;
		}
		if (!isDown && (firstInit || seqChanged || tabChanged)) {
			var useSpring = !!(!firstInit && oldVal && curIsCustom && tabChanged);
			settleBubble(ins, curActive, useSpring);
		}
	}

	function onStart(e, ins) {
		syncDataset(e);
		var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
		if (!t) return;
		var cx = typeof t.clientX === 'number' ? t.clientX : t.pageX;
		isDown = true;
		isDrag = false;
		startX = cx;
		lastX = cx;
		lastT = e.timeStamp || 0;
		lastIdx = -1;

		applyDragPosition(ins, cx, false, 0);
	}

	function onMove(e, ins) {
		if (!isDown) return false;
		var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
		if (!t) return false;
		var cx = typeof t.clientX === 'number' ? t.clientX : t.pageX;
		if (!isDrag && Math.abs(cx - startX) > 6) {
			isDrag = true;
		}
		var now = e.timeStamp || 0;
		var dt = now - lastT;
		var vel = dt > 0 ? Math.abs(cx - lastX) / (dt / 16) : Math.abs(cx - lastX);
		lastX = cx;
		lastT = now;

		applyDragPosition(ins, cx, true, vel);
		return false;
	}

	function onEnd(e, ins) {
		if (!isDown) return;
		var wasDrag = isDrag;
		isDown = false;
		isDrag = false;
		var t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
		var targetIdx = lastIdx >= 0 ? lastIdx : curActive;
		if (t) {
			var cx = typeof t.clientX === 'number' ? t.clientX : t.pageX;
			var innerW = curDockW - 10;
			if (innerW < 60) innerW = 60;
			var relX = cx - curDockLeft - 5;
			if (relX < 0) relX = 0;
			if (relX > innerW) relX = innerW;
			targetIdx = Math.floor(relX / (innerW / curCount));
			if (targetIdx < 0) targetIdx = 0;
			if (targetIdx >= curCount) targetIdx = curCount - 1;
		}
		lastIdx = -1;

		// 若切向别的 Tab 页，当前页立即复位到本页槽位（不留脏状态）；同页或自定义底栏则弹簧落位到目标槽位
		if (!curIsCustom && targetIdx !== curActive) {
			settleBubble(ins, curActive, false);
		} else {
			settleBubble(ins, targetIdx, true);
		}
		ins.callMethod('onWxsCommit', { idx: targetIdx, isDrag: wasDrag });
	}

	function onCancel(e, ins) {
		if (!isDown) return;
		isDown = false;
		isDrag = false;
		lastIdx = -1;
		settleBubble(ins, curActive, true);
	}

	module.exports = {
		onPropChange: onPropChange,
		onStart: onStart,
		onMove: onMove,
		onEnd: onEnd,
		onCancel: onCancel
	};
</script>

<style scoped>
	.x-dock-wrap {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 0 18px calc(env(safe-area-inset-bottom, 0px) + 18px);
		display: flex;
		justify-content: center;
		align-items: flex-end;
		pointer-events: none;
		z-index: 900;
		contain: layout style;
	}

	.x-glass-pill {
		pointer-events: auto;
		position: relative;
		width: 100%;
		max-width: 336px;
		height: 60px;
		padding: 5px;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		overflow: visible;
	}

	/* 酷安浅色同款悬浮液态玻璃胶囊 */
	.x-glass-bg {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		border-radius: 999px;
		overflow: hidden;
		pointer-events: none;
		background: rgba(255, 255, 255, 0.74);
		backdrop-filter: blur(10px) saturate(165%);
		-webkit-backdrop-filter: blur(10px) saturate(165%);
		border: 1px solid rgba(255, 255, 255, 0.88);
		box-shadow:
			0 8px 26px rgba(15, 23, 42, 0.09),
			0 0 0 0.5px rgba(15, 23, 42, 0.06);
		transform: translateZ(0);
		contain: layout style paint;
	}

	/* 静息态：极简无边框浅灰小胶囊 */
	.x-active-bubble {
		position: absolute;
		top: 5px;
		bottom: 5px;
		left: 5px;
		border-radius: 999px;
		pointer-events: none;
		z-index: 2;
		overflow: hidden;
		transform-origin: 50% 50%;
		background: rgba(15, 23, 42, 0.065);
		border: 1px solid transparent;
		will-change: transform;
	}

	/* 首帧槽位兜底 */
	.x-active-bubble.is-pos-0 { transform: translate3d(0%, 0, 0); }
	.x-active-bubble.is-pos-1 { transform: translate3d(100%, 0, 0); }
	.x-active-bubble.is-pos-2 { transform: translate3d(200%, 0, 0); }
	.x-active-bubble.is-pos-3 { transform: translate3d(300%, 0, 0); }

	/* 透镜左右极窄边缘青绿/紫红光学色散边（由 WXS setStyle 控制 opacity） */
	.x-bubble-prism {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		border-radius: 999px;
		opacity: 0;
		background: linear-gradient(
			90deg,
			rgba(6, 182, 212, 0.34) 0%,
			rgba(34, 211, 238, 0.10) 8%,
			rgba(255, 255, 255, 0) 18%,
			rgba(255, 255, 255, 0) 82%,
			rgba(168, 85, 247, 0.10) 92%,
			rgba(192, 38, 211, 0.30) 100%
		);
		transition: opacity 0.12s ease;
	}

	/* 透镜顶部极细弧形玻璃高光线 */
	.x-bubble-rim {
		position: absolute;
		top: 1px;
		left: 14%;
		right: 14%;
		height: 2px;
		border-radius: 999px;
		opacity: 0;
		background: linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.95) 50%, rgba(255, 255, 255, 0) 100%);
		transition: opacity 0.12s ease;
	}

	.x-items {
		position: relative;
		z-index: 3;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
	}

	.x-item {
		flex: 1;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		transition: transform 0.20s cubic-bezier(0.22, 1.38, 0.36, 1);
		will-change: transform;
	}

	@keyframes xIconSpringPop {
		0% { transform: scale(0.90); }
		55% { transform: scale(1.07); }
		100% { transform: scale(1); }
	}

	.x-item.is-popping .x-ico-wrap {
		animation: xIconSpringPop 0.22s cubic-bezier(0.22, 1.35, 0.36, 1);
	}

	.x-ico-wrap {
		position: relative;
		width: 22px;
		height: 22px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.x-icon {
		position: absolute;
		top: 0;
		left: 0;
		width: 22px;
		height: 22px;
		display: block;
	}

	.x-badge {
		position: absolute;
		top: -3px;
		right: -8px;
		min-width: 15px;
		height: 15px;
		padding: 0 3.5px;
		border-radius: 999px;
		background: #EF4444;
		border: 1.5px solid #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		z-index: 2;
	}

	.x-badge-txt {
		font-size: 9px;
		font-weight: 800;
		color: #FFFFFF;
		line-height: 1;
	}

	.x-label {
		font-size: 10.5px;
		font-weight: 600;
		color: #64748B;
		letter-spacing: 0.2px;
		line-height: 1.15;
	}
</style>
