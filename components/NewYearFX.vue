<template>
	<view class="ny-fx-layer" :class="{ 'is-dark': theme === 'dark' }" v-if="active">
		<!-- 5 组错落绽放的极简星环礼花（纯 GPU transform/opacity，不阻挡任何触控） -->
		<view
			v-for="b in bursts"
			:key="burstKey + '-' + b.id"
			class="ny-burst"
			:style="{ left: b.x + '%', top: b.y + '%' }"
		>
			<view
				class="ny-ring"
				:style="{
					borderColor: b.color,
					animationDelay: b.delay + 's'
				}"
			></view>
			<view
				v-for="s in sparks"
				:key="s.idx"
				class="ny-spark-arm"
				:style="{ transform: 'rotate(' + s.deg + 'deg)' }"
			>
				<view
					class="ny-spark-dot"
					:style="{
						backgroundColor: s.alt ? b.altColor : b.color,
						boxShadow: theme === 'dark' ? ('0 0 8px ' + b.color) : ('0 0 5px ' + b.color),
						animationDelay: b.delay + 's'
					}"
				></view>
			</view>
		</view>

		<!-- 柔和飘落的元旦金蓝微星尘 -->
		<view
			v-for="m in motes"
			:key="burstKey + '-m-' + m.id"
			class="ny-mote"
			:style="{
				left: m.x + '%',
				width: m.size + 'px',
				height: m.size + 'px',
				backgroundColor: m.color,
				animationDelay: m.delay + 's',
				animationDuration: m.dur + 's'
			}"
		></view>
	</view>
</template>

<script>
/**
 * 判断当前是否处于元旦跨年限定期（每年 12 月 30 日 ～ 次年 1 月 3 日）
 */
export function isNewYearSeason(dateObj) {
	const d = dateObj || new Date();
	const m = d.getMonth() + 1;
	const day = d.getDate();
	return (m === 12 && day >= 30) || (m === 1 && day <= 3);
}

/**
 * 获取当前跨年/元旦对应的目标年份（12 月返回次年，1 月返回当年）
 */
export function getNewYearNumber(dateObj) {
	const d = dateObj || new Date();
	const m = d.getMonth() + 1;
	return m === 12 ? d.getFullYear() + 1 : d.getFullYear();
}

export default {
	name: 'NewYearFX',
	props: {
		burstKey: {
			type: Number,
			default: 0
		},
		theme: {
			type: String,
			default: 'light' // 'light' | 'dark'
		}
	},
	data() {
		const sparks = [];
		for (let i = 0; i < 12; i++) {
			sparks.push({ idx: i, deg: i * 30, alt: i % 2 === 1 });
		}
		return {
			active: false,
			sparks
		};
	},
	computed: {
		bursts() {
			const isDark = this.theme === 'dark';
			return [
				{ id: 1, x: 22, y: 17, delay: 0.08, color: isDark ? '#FBBF24' : '#D97706', altColor: isDark ? '#FEF08A' : '#F59E0B' },
				{ id: 2, x: 78, y: 15, delay: 0.45, color: isDark ? '#60A5FA' : '#2563EB', altColor: isDark ? '#BAE6FD' : '#38BDF8' },
				{ id: 3, x: 52, y: 12, delay: 0.92, color: isDark ? '#FB7185' : '#E11D48', altColor: isDark ? '#FDE68A' : '#F59E0B' },
				{ id: 4, x: 30, y: 27, delay: 1.48, color: isDark ? '#38BDF8' : '#184A8C', altColor: isDark ? '#FDE68A' : '#D97706' },
				{ id: 5, x: 72, y: 25, delay: 1.95, color: isDark ? '#F59E0B' : '#EA580C', altColor: isDark ? '#93C5FD' : '#2563EB' }
			];
		},
		motes() {
			const palette = this.theme === 'dark'
				? ['#FDE68A', '#60A5FA', '#FDA4AF', '#FBBF24', '#93C5FD']
				: ['#D97706', '#2563EB', '#E11D48', '#F59E0B', '#184A8C'];
			return [
				{ id: 1, x: 10, size: 5, delay: 0.0, dur: 4.2, color: palette[0] },
				{ id: 2, x: 21, size: 4, delay: 0.4, dur: 4.6, color: palette[1] },
				{ id: 3, x: 33, size: 6, delay: 0.2, dur: 4.0, color: palette[2] },
				{ id: 4, x: 45, size: 4, delay: 0.7, dur: 4.8, color: palette[3] },
				{ id: 5, x: 56, size: 5, delay: 0.3, dur: 4.3, color: palette[4] },
				{ id: 6, x: 67, size: 6, delay: 0.6, dur: 4.1, color: palette[0] },
				{ id: 7, x: 79, size: 4, delay: 0.1, dur: 4.7, color: palette[1] },
				{ id: 8, x: 89, size: 5, delay: 0.5, dur: 4.4, color: palette[2] },
				{ id: 9, x: 27, size: 4, delay: 1.0, dur: 4.2, color: palette[3] },
				{ id: 10, x: 73, size: 5, delay: 0.9, dur: 4.5, color: palette[4] }
			];
		}
	},
	watch: {
		burstKey: {
			immediate: true,
			handler(val) {
				if (!val || val <= 0) return;
				this.trigger();
			}
		}
	},
	beforeUnmount() {
		clearTimeout(this._hideTimer);
	},
	methods: {
		trigger() {
			clearTimeout(this._hideTimer);
			this.active = false;
			this.$nextTick(() => {
				this.active = true;
				this._hideTimer = setTimeout(() => {
					this.active = false;
				}, 5400);
			});
		}
	}
};
</script>

<style scoped>
.ny-fx-layer {
	position: fixed;
	inset: 0;
	z-index: 980;
	pointer-events: none;
	overflow: hidden;
}

.ny-burst {
	position: absolute;
	width: 0;
	height: 0;
}

.ny-ring {
	position: absolute;
	left: -18px;
	top: -18px;
	width: 36px;
	height: 36px;
	border-radius: 50%;
	border-width: 1.8px;
	border-style: solid;
	opacity: 0;
	animation: nyRingBloom 1.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.ny-spark-arm {
	position: absolute;
	left: 0;
	top: 0;
	width: 0;
	height: 0;
}

.ny-spark-dot {
	position: absolute;
	left: -2.5px;
	top: -2.5px;
	width: 5px;
	height: 11px;
	border-radius: 999px;
	opacity: 0;
	animation: nySparkFly 1.65s cubic-bezier(0.12, 0.85, 0.25, 1) forwards;
}

.ny-mote {
	position: absolute;
	top: -12px;
	border-radius: 50%;
	opacity: 0;
	animation-name: nyMoteFall;
	animation-timing-function: ease-in-out;
	animation-fill-mode: forwards;
}

@keyframes nyRingBloom {
	0% {
		transform: scale(0.18);
		opacity: 0;
	}
	22% {
		opacity: 0.72;
	}
	100% {
		transform: scale(2.85);
		opacity: 0;
	}
}

@keyframes nySparkFly {
	0% {
		transform: translateY(0) scaleY(0.4);
		opacity: 0;
	}
	14% {
		opacity: 0.96;
	}
	72% {
		opacity: 0.78;
	}
	100% {
		transform: translateY(-64px) scaleY(0.32);
		opacity: 0;
	}
}

@keyframes nyMoteFall {
	0% {
		transform: translate3d(0, 0, 0) scale(0.6);
		opacity: 0;
	}
	18% {
		opacity: 0.75;
	}
	78% {
		opacity: 0.45;
	}
	100% {
		transform: translate3d(14px, 340px, 0) scale(0.95);
		opacity: 0;
	}
}
</style>
