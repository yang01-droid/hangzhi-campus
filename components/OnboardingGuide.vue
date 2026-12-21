<template>
	<view class="spot-overlay" v-if="visible" @click.stop @touchmove.stop.prevent>
		<!-- 可交互聚光灯高亮镂空框（支持用户直接点击/长按体验真实动效） -->
		<view
			class="spot-hole"
			:class="{ 'spot-done': stepDone }"
			:style="holeStyle"
			@click.stop="onHoleTap"
			@longpress.stop="onHoleLongpress"
		>
			<view class="spot-pulse-ring" v-if="!stepDone"></view>
			<view class="spot-action-tag" :class="{ 'tag-done': stepDone }" v-if="step.actionHint">
				<text class="spot-action-text">{{ stepDone ? '✓ 已体验' : step.actionHint }}</text>
			</view>
		</view>

		<!-- 跟随高亮框自动上下定位的指引气泡 -->
		<view class="spot-card" :style="cardStyle">
			<view class="spot-arrow" :class="placeAbove ? 'arrow-bottom' : 'arrow-top'" :style="{ left: arrowLeft + 'px' }"></view>
			<view class="spot-head">
				<text class="spot-badge">指引 {{ stepIndex + 1 }} / {{ totalSteps }}</text>
				<text class="spot-skip" @click="$emit('skip')">跳过</text>
			</view>
			<text class="spot-title">{{ step.title }}</text>
			<text class="spot-desc">{{ step.desc }}</text>
			<view class="spot-actions">
				<view class="spot-btn-try" v-if="step.tryLabel && !stepDone" @click="$emit('try-step')">
					<text class="spot-btn-try-text">{{ step.tryLabel }}</text>
				</view>
				<view class="spot-btn-prev" v-else-if="stepIndex > 0" @click="$emit('prev')">
					<text class="spot-btn-prev-text">上一步</text>
				</view>
				<view class="spot-btn-next" @click="$emit('next')">
					<text class="spot-btn-next-text">{{ stepIndex === totalSteps - 1 ? '开始使用' : (stepDone ? '太棒了 · 下一步' : '下一步') }}</text>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	export default {
		name: 'OnboardingGuide',
		props: {
			visible: { type: Boolean, default: false },
			stepIndex: { type: Number, default: 0 },
			totalSteps: { type: Number, default: 4 },
			stepDone: { type: Boolean, default: false },
			step: {
				type: Object,
				default: () => ({ title: '', desc: '', actionHint: '', tryLabel: '' })
			},
			rect: {
				type: Object,
				default: () => ({ top: 140, left: 20, width: 320, height: 120 })
			}
		},
		emits: ['next', 'prev', 'skip', 'try-step'],
		data() {
			return {
				winWidth: 375,
				winHeight: 800
			};
		},
		created() {
			try {
				const sys = uni.getSystemInfoSync();
				this.winWidth = sys.windowWidth || 375;
				this.winHeight = sys.windowHeight || 800;
			} catch (e) {}
		},
		methods: {
			onHoleTap() {
				if (this.step && this.step.trigger === 'longpress') {
					uni.showToast({ title: '请长按高亮卡片试试哦', icon: 'none', duration: 1400 });
					return;
				}
				this.$emit('try-step');
			},
			onHoleLongpress() {
				this.$emit('try-step');
			}
		},
		computed: {
			pad() {
				return 6;
			},
			holeTop() {
				return Math.max(8, (this.rect.top || 120) - this.pad);
			},
			holeLeft() {
				return Math.max(8, (this.rect.left || 16) - this.pad);
			},
			holeWidth() {
				return Math.min(this.winWidth - 16, (this.rect.width || 300) + this.pad * 2);
			},
			holeHeight() {
				return Math.max(44, (this.rect.height || 100) + this.pad * 2);
			},
			holeStyle() {
				return {
					top: this.holeTop + 'px',
					left: this.holeLeft + 'px',
					width: this.holeWidth + 'px',
					height: this.holeHeight + 'px'
				};
			},
			placeAbove() {
				return (this.holeTop + this.holeHeight + 218) > this.winHeight;
			},
			cardStyle() {
				if (this.placeAbove) {
					const bottom = Math.max(24, this.winHeight - this.holeTop + 14);
					return { bottom: bottom + 'px' };
				}
				const top = Math.min(this.winHeight - 218, this.holeTop + this.holeHeight + 14);
				return { top: top + 'px' };
			},
			arrowLeft() {
				const targetCenter = this.holeLeft + this.holeWidth / 2;
				const cardLeft = 20;
				const cardW = this.winWidth - 40;
				return Math.max(24, Math.min(cardW - 36, Math.round(targetCenter - cardLeft - 6)));
			}
		}
	};
</script>

<style scoped>
	.spot-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 2000;
		overflow: hidden;
	}

	.spot-hole {
		position: fixed;
		border-radius: 18px;
		box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.62);
		border: 2px solid rgba(255, 255, 255, 0.94);
		box-sizing: border-box;
		transition: top 0.32s cubic-bezier(0.22, 1, 0.36, 1),
			left 0.32s cubic-bezier(0.22, 1, 0.36, 1),
			width 0.32s cubic-bezier(0.22, 1, 0.36, 1),
			height 0.32s cubic-bezier(0.22, 1, 0.36, 1),
			border-color 0.2s ease;
	}

	.spot-hole.spot-done {
		border-color: #22C55E;
	}

	.spot-pulse-ring {
		position: absolute;
		top: -5px;
		left: -5px;
		right: -5px;
		bottom: -5px;
		border-radius: 22px;
		border: 2px solid rgba(255, 255, 255, 0.55);
		pointer-events: none;
		animation: spotBreath 1.8s ease-in-out infinite;
	}

	@keyframes spotBreath {
		0%, 100% { transform: scale(1); opacity: 0.65; }
		50% { transform: scale(1.025); opacity: 0.15; }
	}

	.spot-action-tag {
		position: absolute;
		right: 10px;
		top: -13px;
		background-color: #1A1A1A;
		padding: 3px 10px;
		border-radius: 999px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.24);
		pointer-events: none;
	}

	.spot-action-tag.tag-done {
		background-color: #16A34A;
	}

	.spot-action-text {
		font-size: 10px;
		font-weight: 700;
		color: #FFFFFF;
	}

	.spot-card {
		position: fixed;
		left: 20px;
		right: 20px;
		background-color: #FFFFFF;
		border-radius: 20px;
		padding: 18px 18px 16px;
		box-sizing: border-box;
		box-shadow: 0 18px 44px rgba(0, 0, 0, 0.22);
		transition: top 0.28s cubic-bezier(0.22, 1, 0.36, 1), bottom 0.28s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.spot-arrow {
		position: absolute;
		width: 12px;
		height: 12px;
		background-color: #FFFFFF;
		transform: rotate(45deg);
	}

	.spot-arrow.arrow-top {
		top: -6px;
	}

	.spot-arrow.arrow-bottom {
		bottom: -6px;
	}

	.spot-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}

	.spot-badge {
		font-size: 11px;
		font-weight: 600;
		color: #475569;
		background-color: #F4F5F7;
		padding: 3px 10px;
		border-radius: 999px;
		font-variant-numeric: tabular-nums;
	}

	.spot-skip {
		font-size: 13px;
		font-weight: 500;
		color: #94A3B8;
		padding: 2px 4px;
	}

	.spot-title {
		display: block;
		font-size: 16px;
		font-weight: 700;
		color: #1A1A1A;
		margin-bottom: 6px;
	}

	.spot-desc {
		display: block;
		font-size: 13px;
		color: #5F6B7A;
		line-height: 1.55;
	}

	.spot-actions {
		margin-top: 16px;
		display: flex;
		gap: 10px;
	}

	.spot-btn-try,
	.spot-btn-prev,
	.spot-btn-next {
		height: 40px;
		border-radius: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.14s ease, opacity 0.14s ease;
	}

	.spot-btn-try {
		padding: 0 14px;
		background-color: #F3F4F6;
		border: 1px solid #E5E7EB;
	}

	.spot-btn-prev {
		width: 80px;
		background-color: #F4F5F7;
	}

	.spot-btn-next {
		flex: 1;
		background-color: #1A1A1A;
	}

	.spot-btn-try:active,
	.spot-btn-prev:active,
	.spot-btn-next:active {
		transform: scale(0.97);
		opacity: 0.88;
	}

	.spot-btn-try-text,
	.spot-btn-prev-text {
		font-size: 13px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.spot-btn-next-text {
		font-size: 13px;
		font-weight: 600;
		color: #FFFFFF;
	}
</style>
