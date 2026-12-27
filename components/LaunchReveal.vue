<template>
	<view
		class="crest-launch-overlay"
		:class="{ 'is-active': isActive, 'is-leaving': isLeaving }"
		@touchmove.stop.prevent
	>
		<!-- 校徽核心区：与 static/splash.png 保持 1:1 精确对齐（top: 41vh, 直径 13.0vh，0 跳动） -->
		<view class="crest-anchor">
			<!-- 柔和呼吸光晕 -->
			<view class="crest-halo"></view>

			<!-- 极细倾斜航天星轨环绕扫光 -->
			<view class="crest-orbit-wrap">
				<view class="crest-orbit-track"></view>
				<view class="crest-orbit-spin">
					<view class="crest-orbit-arc"></view>
					<view class="crest-orbit-dot"></view>
				</view>
			</view>

			<!-- 校徽本体：原地稳如磐石（不突兀缩放），仅扫过一道轻盈高光 -->
			<view class="crest-shell">
				<image
					class="crest-img"
					src="/static/splash_crest.png"
					mode="aspectFit"
					@load="onCrestReady"
					@error="onCrestReady"
				></image>
				<view class="crest-sheen"></view>
			</view>

			<!-- 右上角四角星芒微闪 -->
			<image class="crest-star" :src="starSvg" mode="aspectFit"></image>
		</view>

		<!-- 底部书法字标：随星轨点亮轻柔浮现（避免原生切页时的底部文字跳位） -->
		<view class="crest-footer">
			<image class="crest-wordmark" src="/static/splash_wordmark.png" mode="widthFix"></image>
			<text class="crest-en">CHONGQING AEROSPACE POLYTECHNIC</text>
		</view>
	</view>
</template>

<script>
	const STAR_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
		'<path d="M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10L12 2Z" fill="#2563EB"/>' +
		'</svg>'
	);

	export default {
		name: 'LaunchReveal',
		data() {
			return {
				starSvg: STAR_SVG,
				isActive: false,
				isLeaving: false,
				_started: false,
				_timers: []
			};
		},
		mounted() {
			// #ifdef APP-PLUS
			try { plus.navigator.setStatusBarStyle('dark'); } catch (e) {}
			// #endif
			this._timers.push(setTimeout(() => {
				this.onCrestReady();
			}, 70));
		},
		beforeUnmount() {
			this.clearAllTimers();
		},
		methods: {
			clearAllTimers() {
				while (this._timers.length) {
					clearTimeout(this._timers.pop());
				}
			},
			onCrestReady() {
				if (this._started) return;
				this._started = true;
				// #ifdef APP-PLUS
				try { plus.navigator.closeSplashscreen(); } catch (e) {}
				// #endif

				// 1. 立即点亮星轨扫光 + 镜面高光 + 底部字标柔缓浮现（校徽本身 0 位移 0 跳动）
				this._timers.push(setTimeout(() => {
					this.isActive = true;
				}, 16));

				// 2. 580ms 后丝滑淡出，直接融进已就绪的真实首页
				this._timers.push(setTimeout(() => {
					this.isLeaving = true;
					this.$emit('reveal-start');
				}, 580));

				// 3. 960ms 彻底卸载遮罩
				this._timers.push(setTimeout(() => {
					this.$emit('done');
				}, 960));
			}
		}
	};
</script>

<style scoped>
	.crest-launch-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 99999;
		background-color: #FFFFFF;
		overflow: hidden;
		opacity: 1;
		transition: opacity 0.36s cubic-bezier(0.22, 1, 0.36, 1);
		pointer-events: auto;
	}

	.crest-launch-overlay.is-leaving {
		opacity: 0;
		pointer-events: none;
	}

	/* 校徽定位锚点：与 static/splash.png 1:1 严格对齐 (top: 41vh) */
	.crest-anchor {
		position: fixed;
		left: 50%;
		top: 41vh;
		width: 24vh;
		height: 24vh;
		margin-left: -12vh;
		margin-top: -12vh;
		display: flex;
		align-items: center;
		justify-content: center;
		transform: scale3d(1, 1, 1);
		transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.crest-launch-overlay.is-leaving .crest-anchor {
		transform: scale3d(1.1, 1.1, 1);
	}

	/* 极浅航天蓝呼吸光晕 */
	.crest-halo {
		position: absolute;
		width: 30vh;
		height: 30vh;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(37, 99, 235, 0.1) 0%, rgba(37, 99, 235, 0.028) 48%, rgba(255, 255, 255, 0) 72%);
		opacity: 0;
		transform: scale3d(0.76, 0.76, 1);
		transition: opacity 0.42s ease-out, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.crest-launch-overlay.is-active .crest-halo {
		opacity: 1;
		transform: scale3d(1.06, 1.06, 1);
	}

	/* 倾斜航天细蓝星轨 + 发光卫星点 */
	.crest-orbit-wrap {
		position: absolute;
		width: 20.6vh;
		height: 20.6vh;
		opacity: 0;
		transform: rotate(-22deg) scaleY(0.54) scale3d(0.88, 0.88, 1);
		transition: opacity 0.28s ease-out, transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.crest-launch-overlay.is-active .crest-orbit-wrap {
		opacity: 1;
		transform: rotate(-22deg) scaleY(0.54) scale3d(1, 1, 1);
	}

	.crest-orbit-track {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		border-radius: 50%;
		border: 1.2px solid rgba(37, 99, 235, 0.14);
		box-sizing: border-box;
	}

	.crest-orbit-spin {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		border-radius: 50%;
		transform: rotate(-120deg);
	}

	.crest-launch-overlay.is-active .crest-orbit-spin {
		animation: crestOrbitSweep 0.84s cubic-bezier(0.22, 1, 0.36, 1) forwards;
	}

	@keyframes crestOrbitSweep {
		0% { transform: rotate(-120deg); }
		100% { transform: rotate(225deg); }
	}

	.crest-orbit-arc {
		position: absolute;
		top: -1px;
		left: -1px;
		right: -1px;
		bottom: -1px;
		border-radius: 50%;
		border: 2px solid transparent;
		border-top-color: #2563EB;
		border-right-color: rgba(59, 130, 246, 0.45);
		box-sizing: border-box;
	}

	.crest-orbit-dot {
		position: absolute;
		top: -4px;
		left: 50%;
		margin-left: -4px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background-color: #2563EB;
		box-shadow: 0 0 10px rgba(37, 99, 235, 0.75);
	}

	/* 校徽本体：13.0vh 严格与 splash.png 一致，0 缩放跳动 */
	.crest-shell {
		position: relative;
		width: 13.0vh;
		height: 13.0vh;
		border-radius: 50%;
		background-color: #FFFFFF;
		box-shadow: 0 10px 28px rgba(24, 74, 140, 0.12), 0 2px 6px rgba(17, 24, 39, 0.04);
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.crest-img {
		width: 96%;
		height: 96%;
		display: block;
	}

	/* 单次斜向镜面高光扫过校徽 */
	.crest-sheen {
		position: absolute;
		top: -20%;
		left: -130%;
		width: 58%;
		height: 140%;
		background: linear-gradient(
			105deg,
			rgba(255, 255, 255, 0) 0%,
			rgba(255, 255, 255, 0.62) 50%,
			rgba(255, 255, 255, 0) 100%
		);
		transform: skewX(-20deg);
		pointer-events: none;
	}

	.crest-launch-overlay.is-active .crest-sheen {
		animation: crestSheenPass 0.56s cubic-bezier(0.22, 1, 0.36, 1) 0.06s forwards;
	}

	@keyframes crestSheenPass {
		0% { transform: translateX(0) skewX(-20deg); }
		100% { transform: translateX(420%) skewX(-20deg); }
	}

	/* 右上角航天四角星芒 */
	.crest-star {
		position: absolute;
		top: 3.4vh;
		right: 2.8vh;
		width: 15px;
		height: 15px;
		opacity: 0;
		transform: scale3d(0.2, 0.2, 1) rotate(-35deg);
	}

	.crest-launch-overlay.is-active .crest-star {
		animation: crestStarPop 0.56s cubic-bezier(0.22, 1, 0.36, 1) 0.12s forwards;
	}

	@keyframes crestStarPop {
		0% { opacity: 0; transform: scale3d(0.2, 0.2, 1) rotate(-35deg); }
		55% { opacity: 1; transform: scale3d(1.16, 1.16, 1) rotate(8deg); }
		100% { opacity: 0.9; transform: scale3d(0.95, 0.95, 1) rotate(0deg); }
	}

	/* 底部书法字标：随星轨柔缓上浮显现，彻底消灭系统切页跳位 */
	.crest-footer {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 8.5vh;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
		opacity: 0;
		transform: translateY(10px);
		transition: opacity 0.34s ease-out, transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.crest-launch-overlay.is-active .crest-footer {
		opacity: 1;
		transform: translateY(0);
	}

	.crest-launch-overlay.is-leaving .crest-footer {
		opacity: 0;
		transform: translateY(6px);
	}

	.crest-wordmark {
		width: 18.8vh;
		display: block;
	}

	.crest-en {
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 2px;
		color: #9CA3AF;
	}
</style>
