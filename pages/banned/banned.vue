<template>
	<view class="ban-page">
		<view class="ban-card">
			<view class="ban-icon-circle">
				<text class="ban-icon-x">!</text>
			</view>
			<text class="ban-title">访问已被限制</text>
			<text class="ban-desc">你的账号或设备因违反《航职校园》使用规定，已被管理员暂停使用权限。</text>

			<view class="ban-meta-box">
				<view class="ban-meta-row">
					<text class="bm-k">限制原因</text>
					<text class="bm-v">{{ banInfo.reason || '违反应用使用规定' }}</text>
				</view>
				<view class="ban-meta-row" v-if="banInfo.expireAt">
					<text class="bm-k">预计解封</text>
					<text class="bm-v">{{ banInfo.expireAt }}</text>
				</view>
				<view class="ban-meta-row no-border">
					<text class="bm-k">设备标识</text>
					<text class="bm-v bm-mono">{{ deviceId }}</text>
				</view>
			</view>

			<text class="ban-contact" v-if="banInfo.contact">{{ banInfo.contact }}</text>

			<view class="ban-btn" :class="{ disabled: isRechecking }" @click="recheckStatus">
				<text class="ban-btn-text">{{ isRechecking ? '正在检查...' : '重新检查状态' }}</text>
			</view>
		</view>
	</view>
</template>

<script>
	import {
		getCachedBanState,
		getOrCreateAnonDeviceId,
		reportAndFetchUsageStats
	} from '@/utils/appMeta.js';

	export default {
		data() {
			return {
				banInfo: { reason: '违反应用使用规定', expireAt: null, contact: '' },
				deviceId: '',
				isRechecking: false
			};
		},
		onLoad() {
			this.deviceId = getOrCreateAnonDeviceId();
			const cached = getCachedBanState();
			if (cached) this.banInfo = cached;
		},
		onBackPress() {
			// 封禁态拦截系统返回键
			return true;
		},
		methods: {
			async recheckStatus() {
				if (this.isRechecking) return;
				this.isRechecking = true;
				try {
					const res = await reportAndFetchUsageStats(true, false);
					if (res && !res.banned) {
						uni.showToast({ title: '已恢复访问权限', icon: 'success' });
						setTimeout(() => {
							uni.reLaunch({ url: '/pages/index/index' });
						}, 400);
					} else {
						if (res && res.banInfo) this.banInfo = res.banInfo;
						uni.showToast({ title: '当前仍处于限制状态', icon: 'none' });
					}
				} finally {
					this.isRechecking = false;
				}
			}
		}
	};
</script>

<style scoped>
	.ban-page {
		min-height: 100vh;
		background-color: #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 28px;
		box-sizing: border-box;
	}

	.ban-card {
		width: 100%;
		max-width: 340px;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.ban-icon-circle {
		width: 56px;
		height: 56px;
		border-radius: 50%;
		background-color: #FEF2F2;
		border: 1.5px solid #FECACA;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 18px;
	}

	.ban-icon-x {
		font-size: 26px;
		font-weight: 800;
		color: #DC2626;
	}

	.ban-title {
		font-size: 20px;
		font-weight: 800;
		color: #1A1A1A;
		margin-bottom: 8px;
	}

	.ban-desc {
		font-size: 13px;
		color: #64748B;
		line-height: 1.6;
	}

	.ban-meta-box {
		width: 100%;
		margin-top: 22px;
		background-color: #F7F8FA;
		border-radius: 16px;
		padding: 6px 16px;
		box-sizing: border-box;
		text-align: left;
	}

	.ban-meta-row {
		padding: 11px 0;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		border-bottom: 1px solid #ECEEF2;
	}

	.ban-meta-row.no-border {
		border-bottom: none;
	}

	.bm-k {
		font-size: 12px;
		color: #64748B;
		flex-shrink: 0;
	}

	.bm-v {
		font-size: 13px;
		font-weight: 600;
		color: #1A1A1A;
		text-align: right;
		word-break: break-all;
	}

	.bm-mono {
		font-size: 11px;
		color: #475569;
	}

	.ban-contact {
		margin-top: 14px;
		font-size: 12px;
		color: #94A3B8;
	}

	.ban-btn {
		width: 100%;
		margin-top: 22px;
		height: 46px;
		border-radius: 14px;
		background-color: #1A1A1A;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.ban-btn.disabled {
		opacity: 0.5;
	}

	.ban-btn-text {
		font-size: 14px;
		font-weight: 600;
		color: #FFFFFF;
	}
</style>
