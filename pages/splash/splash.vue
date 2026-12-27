<template>
	<view
		class="splash-stage"
		:class="{ 'is-ready': isReady, 'is-leaving': isLeaving }"
		@click="skipNow"
	>
		<!-- 极浅航天氛围呼吸光晕（纯白画布上的克制微光） -->
		<view class="ambient-halo"></view>

		<!-- 中央核心舞台：校徽 + 双层倾斜航天星轨扫光 + 四角星芒 -->
		<view class="center-stage">
			<view class="orbit-system">
				<!-- 外层细环：淡蓝底轨 + 彗星渐变扫光弧 + 卫星光点 -->
				<view class="orbit-tilt-outer">
					<view class="orbit-ring-track"></view>
					<view class="orbit-spinner-outer">
						<view class="orbit-arc-sweep"></view>
						<view class="orbit-satellite"></view>
					</view>
				</view>

				<!-- 内层极细反向星轨 -->
				<view class="orbit-tilt-inner">
					<view class="orbit-ring-inner"></view>
					<view class="orbit-spinner-inner">
						<view class="orbit-dot-mini"></view>
					</view>
				</view>

				<!-- 校徽本体 + 单次航天镜面扫光 -->
				<view class="crest-frame">
					<image class="crest-img" src="/static/splash_crest.png" mode="aspectFit"></image>
					<view class="crest-sheen"></view>
				</view>

				<!-- 右上角航天四角星芒微闪 -->
				<image class="orbit-star-spark" :src="starSparkSvg" mode="aspectFit"></image>
			</view>
		</view>

		<!-- 底部书法品牌签名 + 极细航天进度光线 -->
		<view class="brand-footer">
			<image class="wordmark-img" src="/static/splash_wordmark.png" mode="aspectFit"></image>
			<view class="brand-line-track">
				<view class="brand-line-fill"></view>
			</view>
			<text class="brand-en">CHONGQING AEROSPACE POLYTECHNIC</text>
		</view>
	</view>
</template>

<script>
	import { restoreNativeCookies, isLoggedIn } from '@/utils/auth.js';

	const STAR_SPARK_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">' +
		'<path d="M12 2L14.1 9.9L22 12L14.1 14.1L12 22L9.9 14.1L2 12L9.9 9.9L12 2Z" fill="#2563EB"/>' +
		'</svg>'
	);

	export default {
		data() {
			return {
				starSparkSvg: STAR_SPARK_SVG,
				isReady: false,
				isLeaving: false,
				_targetUrl: '/pages/index/index',
				_leaveTimer: null,
				_redirectTimer: null,
				_navigated: false
			};
		},
		onLoad() {
			this.bootstrapApp();
		},
		onReady() {
			// #ifdef APP-PLUS
			try { plus.navigator.closeSplashscreen(); } catch (e) {}
			// #endif
			// 下一帧点亮 GPU 编排动效，从纯白画布 0 跳变优雅绽放
			setTimeout(() => {
				this.isReady = true;
			}, 20);
		},
		onUnload() {
			this.clearTimers();
		},
		methods: {
			clearTimers() {
				if (this._leaveTimer) {
					clearTimeout(this._leaveTimer);
					this._leaveTimer = null;
				}
				if (this._redirectTimer) {
					clearTimeout(this._redirectTimer);
					this._redirectTimer = null;
				}
			},
			bootstrapApp() {
				restoreNativeCookies();
				this._targetUrl = isLoggedIn() ? '/pages/index/index' : '/pages/login/login';
				// 1.28s 开始柔缓淡出，1.56s 无缝切入首页（比原 2s 静态图更快更丝滑）
				this._leaveTimer = setTimeout(() => {
					this.isLeaving = true;
				}, 1280);
				this._redirectTimer = setTimeout(() => {
					this.finishNavigate();
				}, 1560);
			},
			skipNow() {
				if (this._navigated || this.isLeaving) return;
				this.clearTimers();
				this.isLeaving = true;
				this._redirectTimer = setTimeout(() => {
					this.finishNavigate();
				}, 220);
			},
			finishNavigate() {
				if (this._navigated) return;
				this._navigated = true;
				this.clearTimers();
				uni.reLaunch({ url: this._targetUrl });
			}
		}
	};
</script>

<style>
	page {
		width: 100%;
		height: 100%;
		overflow: hidden;
		background-color: #FFFFFF;
	}

	.splash-stage {
		position: relative;
		width: 100vw;
		height: 100vh;
		background-color: #FFFFFF;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		overflow: hidden;
		opacity: 1;
		transform: scale(1);
		transition: opacity 0.28s cubic-bezier(0.4, 0, 0.2, 1), transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
	}

	.splash-stage.is-leaving {
		opacity: 0;
		transform: scale(1.045);
	}

	/* 极浅航天蓝中心光晕 */
	.ambient-halo {
		position: absolute;
		top: 39%;
		left: 50%;
		width: 320px;
		height: 320px;
		margin-left: -160px;
		margin-top: -160px;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(37, 99, 235, 0.085) 0%, rgba(37, 99, 235, 0.025) 48%, rgba(255, 255, 255, 0) 72%);
		opacity: 0;
		transform: scale(0.7);
		transition: opacity 0.7s ease-out, transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
		pointer-events: none;
	}

	.splash-stage.is-ready .ambient-halo {
		opacity: 1;
		transform: scale(1.06);
	}

	/* 中央核心区（黄金视觉重心偏上约 40%，与原 static/splash.png 校徽位置无缝衔接） */
	.center-stage {
		flex: 1;
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding-top: 10vh;
		padding-bottom: 14vh;
		box-sizing: border-box;
	}

	.orbit-system {
		position: relative;
		width: 220px;
		height: 220px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	/* 外层主星轨（倾斜 22° 模拟航天椭圆星轨） */
	.orbit-tilt-outer {
		position: absolute;
		width: 184px;
		height: 184px;
		left: 18px;
		top: 18px;
		opacity: 0;
		transform: rotate(-22deg) scaleY(0.54) scale(0.84);
		transition: opacity 0.55s ease-out 0.1s, transform 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.1s;
	}

	.splash-stage.is-ready .orbit-tilt-outer {
		opacity: 1;
		transform: rotate(-22deg) scaleY(0.54) scale(1);
	}

	.orbit-ring-track {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 1.5px solid rgba(37, 99, 235, 0.12);
		box-sizing: border-box;
	}

	.orbit-spinner-outer {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		transform: rotate(-110deg);
	}

	.splash-stage.is-ready .orbit-spinner-outer {
		animation: orbitSweepOuter 1.35s cubic-bezier(0.22, 1, 0.36, 1) 0.08s forwards;
	}

	@keyframes orbitSweepOuter {
		0% { transform: rotate(-115deg); }
		100% { transform: rotate(245deg); }
	}

	.orbit-arc-sweep {
		position: absolute;
		inset: -1px;
		border-radius: 50%;
		border: 2px solid transparent;
		border-top-color: #2563EB;
		border-right-color: rgba(59, 130, 246, 0.42);
		box-sizing: border-box;
	}

	.orbit-satellite {
		position: absolute;
		top: -4.5px;
		left: 50%;
		margin-left: -4.5px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background-color: #2563EB;
		box-shadow: 0 0 12px rgba(37, 99, 235, 0.7), 0 0 4px #60A5FA;
	}

	/* 内层极细反向星轨 */
	.orbit-tilt-inner {
		position: absolute;
		width: 158px;
		height: 158px;
		left: 31px;
		top: 31px;
		opacity: 0;
		transform: rotate(32deg) scaleY(0.68) scale(0.86);
		transition: opacity 0.6s ease-out 0.16s, transform 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.16s;
	}

	.splash-stage.is-ready .orbit-tilt-inner {
		opacity: 1;
		transform: rotate(32deg) scaleY(0.68) scale(1);
	}

	.orbit-ring-inner {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 1px dashed rgba(24, 74, 140, 0.14);
		box-sizing: border-box;
	}

	.orbit-spinner-inner {
		position: absolute;
		inset: 0;
		border-radius: 50%;
	}

	.splash-stage.is-ready .orbit-spinner-inner {
		animation: orbitSweepInner 1.45s cubic-bezier(0.22, 1, 0.36, 1) 0.12s forwards;
	}

	@keyframes orbitSweepInner {
		0% { transform: rotate(40deg); }
		100% { transform: rotate(-160deg); }
	}

	.orbit-dot-mini {
		position: absolute;
		bottom: -3px;
		left: 50%;
		margin-left: -3px;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: #60A5FA;
		box-shadow: 0 0 8px rgba(96, 165, 250, 0.65);
	}

	/* 校徽本体容器：微弹性缩放浮现 + 单次镜面高光扫过 */
	.crest-frame {
		position: relative;
		width: 112px;
		height: 112px;
		border-radius: 50%;
		background-color: #FFFFFF;
		box-shadow: 0 12px 34px rgba(24, 74, 140, 0.14), 0 2px 8px rgba(17, 24, 39, 0.05);
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		opacity: 0;
		transform: scale(0.76) translateY(10px);
		transition: opacity 0.48s ease-out, transform 0.66s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.splash-stage.is-ready .crest-frame {
		opacity: 1;
		transform: scale(1) translateY(0);
	}

	.crest-img {
		width: 108px;
		height: 108px;
		display: block;
	}

	.crest-sheen {
		position: absolute;
		top: -20%;
		left: -130%;
		width: 62%;
		height: 140%;
		background: linear-gradient(
			105deg,
			rgba(255, 255, 255, 0) 0%,
			rgba(255, 255, 255, 0.58) 50%,
			rgba(255, 255, 255, 0) 100%
		);
		transform: skewX(-20deg);
		pointer-events: none;
	}

	.splash-stage.is-ready .crest-sheen {
		animation: crestSheenSweep 0.78s cubic-bezier(0.22, 1, 0.36, 1) 0.34s forwards;
	}

	@keyframes crestSheenSweep {
		0% { transform: translateX(0) skewX(-20deg); }
		100% { transform: translateX(420%) skewX(-20deg); }
	}

	/* 右上角航天四角星芒 */
	.orbit-star-spark {
		position: absolute;
		top: 38px;
		right: 26px;
		width: 16px;
		height: 16px;
		opacity: 0;
		transform: scale(0.2) rotate(-35deg);
	}

	.splash-stage.is-ready .orbit-star-spark {
		animation: starTwinkle 0.85s cubic-bezier(0.22, 1, 0.36, 1) 0.45s forwards;
	}

	@keyframes starTwinkle {
		0% { opacity: 0; transform: scale(0.2) rotate(-35deg); }
		45% { opacity: 1; transform: scale(1.18) rotate(8deg); }
		100% { opacity: 0.9; transform: scale(0.92) rotate(0deg); }
	}

	/* 底部书法签名 + 极简光线进度条 */
	.brand-footer {
		width: 100%;
		padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 54px);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		opacity: 0;
		transform: translateY(14px);
		transition: opacity 0.56s ease-out 0.24s, transform 0.68s cubic-bezier(0.22, 1, 0.36, 1) 0.24s;
	}

	.splash-stage.is-ready .brand-footer {
		opacity: 1;
		transform: translateY(0);
	}

	.wordmark-img {
		width: 158px;
		height: 58px;
		display: block;
	}

	.brand-line-track {
		width: 44px;
		height: 2px;
		border-radius: 999px;
		background-color: #EEF2F6;
		overflow: hidden;
		margin-top: 2px;
	}

	.brand-line-fill {
		width: 100%;
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(90deg, #1D4ED8 0%, #3B82F6 100%);
		transform: scaleX(0);
		transform-origin: left center;
	}

	.splash-stage.is-ready .brand-line-fill {
		animation: lineProgress 1.05s cubic-bezier(0.22, 1, 0.36, 1) 0.26s forwards;
	}

	@keyframes lineProgress {
		0% { transform: scaleX(0); }
		100% { transform: scaleX(1); }
	}

	.brand-en {
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 2px;
		color: #9CA3AF;
	}
</style>
