<template>
	<picker mode="date" :value="graduationDate" start="2025-01-01" end="2035-12-31" @change="onGradDateChange">
		<view class="grad-band">
			<view class="grad-top">
				<view class="grad-left">
					<text class="grad-title">毕业离校倒计时</text>
					<text class="grad-sub">{{ graduationDateDisplay }} · 点击自定义</text>
				</view>
				<view class="grad-days-wrap" v-if="gradRemainingMs > 0">
					<text class="grad-days-num">{{ gradDaysInt }}</text>
					<text class="grad-days-frac">.{{ gradDaysFrac }}</text>
					<text class="grad-days-unit">天</text>
				</view>
				<text class="grad-done-text" v-else>毕业快乐</text>
			</view>
			<view class="grad-bar-row">
				<view class="grad-track">
					<view class="grad-fill" :style="{ width: gradBarWidth + '%' }">
						<view class="grad-shimmer-clip">
							<view class="grad-shimmer"></view>
						</view>
						<view class="grad-tip-dot">
							<view class="grad-tip-halo"></view>
						</view>
					</view>
				</view>
				<text class="grad-pct">{{ gradProgressPct }}%</text>
			</view>
		</view>
	</picker>
</template>

<script>
	export default {
		name: 'GradCountdown',
		props: {
			active: {
				type: Boolean,
				default: true
			}
		},
		data() {
			return {
				graduationDate: '2027-06-30',
				enrollDate: '2024-09-01',
				gradNowTick: Date.now(),
				gradBarWidth: 0,
				_gradTimer: null
			};
		},
		computed: {
			graduationDateDisplay() {
				return (this.graduationDate || '2027-06-30').replace(/-/g, '.');
			},
			gradRemainingMs() {
				const target = new Date((this.graduationDate || '2027-06-30').replace(/-/g, '/')).getTime();
				return Math.max(0, target - this.gradNowTick);
			},
			gradDaysInt() {
				return String(Math.floor(this.gradRemainingMs / 86400000));
			},
			gradDaysFrac() {
				const s = (this.gradRemainingMs / 86400000).toFixed(6);
				return s.split('.')[1] || '000000';
			},
			gradProgressPct() {
				const start = new Date((this.enrollDate || '2024-09-01').replace(/-/g, '/')).getTime();
				const end = new Date((this.graduationDate || '2027-06-30').replace(/-/g, '/')).getTime();
				const now = this.gradNowTick;
				if (end <= start) return '100.0';
				const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
				return pct.toFixed(1);
			}
		},
		watch: {
			active(val) {
				if (val) {
					this.syncDates();
					this.startTicker();
				} else {
					this.stopTicker();
				}
			}
		},
		mounted() {
			this.syncDates();
			if (this.active) this.startTicker();
		},
		beforeUnmount() {
			this.stopTicker();
		},
		methods: {
			syncDates() {
				try {
					const stuId = String(uni.getStorageSync('stuId') || '').trim();
					const yearMatch = stuId.match(/^(20\d{2})/);
					const enrollYear = yearMatch ? parseInt(yearMatch[1], 10) : 2024;
					this.enrollDate = `${enrollYear}-09-01`;
					const savedGrad = uni.getStorageSync('graduationDate');
					this.graduationDate = savedGrad || `${enrollYear + 3}-06-30`;
				} catch (e) {}
			},
			onGradDateChange(e) {
				const val = e && e.detail && e.detail.value;
				if (!val) return;
				this.graduationDate = val;
				uni.setStorageSync('graduationDate', val);
				this.gradNowTick = Date.now();
				this.gradBarWidth = Number(this.gradProgressPct) || 0;
				uni.showToast({ title: '已更新毕业日期', icon: 'none' });
			},
			startTicker() {
				this.stopTicker();
				this.gradNowTick = Date.now();
				this.gradBarWidth = Number(this.gradProgressPct) || 0;
				this._gradTimer = setInterval(() => {
					this.gradNowTick = Date.now();
					this.gradBarWidth = Number(this.gradProgressPct) || 0;
				}, 100);
			},
			stopTicker() {
				if (this._gradTimer) {
					clearInterval(this._gradTimer);
					this._gradTimer = null;
				}
			}
		}
	};
</script>

<style scoped>
	.grad-band {
		padding: 18px 0 18px;
		border-bottom: 1px solid #F3F3F3;
		contain: layout style;
	}

	.grad-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.grad-left {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.grad-title {
		font-size: 15px;
		font-weight: 600;
		color: #1A1A1A;
	}

	.grad-sub {
		font-size: 12px;
		color: #5F6B7A;
		font-variant-numeric: tabular-nums;
	}

	.grad-days-wrap {
		display: flex;
		align-items: baseline;
		transform: translateZ(0);
	}

	.grad-days-num {
		font-size: 26px;
		font-weight: 800;
		color: #1A1A1A;
		letter-spacing: -0.6px;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.grad-days-frac {
		font-size: 13px;
		font-weight: 600;
		color: #64748B;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.grad-days-unit {
		margin-left: 3px;
		font-size: 12px;
		font-weight: 600;
		color: #5F6B7A;
	}

	.grad-done-text {
		font-size: 15px;
		font-weight: 700;
		color: #1A1A1A;
	}

	.grad-bar-row {
		margin-top: 12px;
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.grad-track {
		flex: 1;
		height: 4px;
		border-radius: 999px;
		background-color: #EFEFEF;
		position: relative;
		overflow: visible;
	}

	.grad-fill {
		position: relative;
		height: 100%;
		border-radius: 999px;
		background-color: #1A1A1A;
		transition: width 0.85s cubic-bezier(0.22, 1, 0.36, 1);
		overflow: visible;
	}

	.grad-shimmer-clip {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		border-radius: 999px;
		overflow: hidden;
	}

	/* 纯 GPU 合成器位移（零主线程重绘） */
	.grad-shimmer {
		position: absolute;
		top: 0;
		left: 0;
		width: 60%;
		height: 100%;
		background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.5) 50%, transparent 100%);
		animation: gradShimmerGpu 2.4s ease-in-out infinite;
		will-change: transform;
	}

	.grad-tip-dot {
		position: absolute;
		right: -3.5px;
		top: 50%;
		width: 7px;
		height: 7px;
		margin-top: -3.5px;
		border-radius: 50%;
		background-color: #1A1A1A;
	}

	/* 纯 GPU 缩放+透明度光环（替换 CPU 重绘的 box-shadow 动画） */
	.grad-tip-halo {
		position: absolute;
		top: -3px;
		left: -3px;
		right: -3px;
		bottom: -3px;
		border-radius: 50%;
		background-color: rgba(26, 26, 26, 0.2);
		animation: gradHaloGpu 1.8s ease-in-out infinite;
		will-change: transform, opacity;
	}

	@keyframes gradShimmerGpu {
		0% { transform: translate3d(-120%, 0, 0); }
		100% { transform: translate3d(240%, 0, 0); }
	}

	@keyframes gradHaloGpu {
		0%, 100% { transform: scale(1); opacity: 0.9; }
		50% { transform: scale(1.65); opacity: 0.18; }
	}

	.grad-pct {
		font-size: 11px;
		font-weight: 600;
		color: #64748B;
		font-variant-numeric: tabular-nums;
		flex-shrink: 0;
	}
</style>
