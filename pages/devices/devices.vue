<template>
	<view class="dev-page">
		<view class="dev-tip-row">
			<text class="dev-tip">设备移除后再次登录需身份验证。</text>
			<text class="dev-refresh" @click="load(true)">{{ loading ? '刷新中…' : '刷新' }}</text>
		</view>

		<view class="dev-card" v-if="devices.length">
			<view
				v-for="d in devices"
				:key="d.deviceId"
				class="dev-item"
				:class="{ 'is-current': d.isCurrent }"
			>
				<view class="dev-ico">
					<view class="dev-ico-phone">
						<view class="dev-ico-dot"></view>
					</view>
				</view>
				<view class="dev-main">
					<text class="dev-name">{{ d.deviceName || 'Android 设备' }}</text>
					<text class="dev-sub">{{ platformLabel(d.platform) }}{{ d.version ? ' · v' + d.version : '' }}</text>
					<text class="dev-meta">{{ fmtTime(d.lastSeenAt) }}{{ d.location ? ' ｜ ' + d.location : '' }}</text>
				</view>
				<view class="dev-right">
					<text class="dev-tag" v-if="d.isCurrent">本机</text>
					<text class="dev-tag tag-online" v-else-if="d.isOnline">当前在线</text>
					<text class="dev-remove" v-if="!d.isCurrent" @click.stop="confirmRemove(d)">移除</text>
				</view>
			</view>
		</view>

		<view class="dev-empty" v-else-if="loaded && !loading">
			<text class="dev-empty-title">暂无登录设备</text>
			<text class="dev-empty-desc">当前账号还没有上报过设备，回到首页会自动同步</text>
		</view>

		<view class="dev-empty" v-else-if="loading">
			<text class="dev-empty-desc">正在加载登录设备…</text>
		</view>

		<view class="dev-foot">
			<text class="dev-foot-txt">移除设备后，该设备下次打开 App 时会自动退出登录，再次登录需重新验证。</text>
		</view>
	</view>
</template>

<script>
	import { fetchLoginDevices, removeLoginDevice, getOrCreateAnonDeviceId } from '@/utils/appMeta.js';

	export default {
		data() {
			return {
				devices: [],
				loading: false,
				loaded: false,
				myDeviceId: ''
			};
		},
		onShow() {
			try {
				this.myDeviceId = getOrCreateAnonDeviceId() || '';
			} catch (e) {
				this.myDeviceId = '';
			}
			this.load(false);
		},
		methods: {
			async load(isManual) {
				if (this.loading) return;
				this.loading = true;
				try {
					const res = await fetchLoginDevices();
					const list = (res && res.devices) || [];
					const curId = (res && res.currentDeviceId) || this.myDeviceId;
					const normalized = list.map((d) => Object.assign({}, d, {
						isCurrent: !!(d.isCurrent || (curId && d.deviceId === curId))
					}));
					normalized.sort((a, b) => {
						if (!!a.isCurrent !== !!b.isCurrent) return a.isCurrent ? -1 : 1;
						return String(b.lastSeenAt || '').localeCompare(String(a.lastSeenAt || ''));
					});
					this.devices = normalized;
					this.loaded = true;
				} catch (e) {
					if (isManual) uni.showToast({ title: (e && e.message) || '加载失败', icon: 'none' });
				} finally {
					this.loading = false;
				}
			},
			confirmRemove(d) {
				uni.showModal({
					title: '移除登录设备',
					content: '确定移除「' + (d.deviceName || 'Android 设备') + '」吗？移除后该设备将退出登录，再次登录需重新验证。',
					confirmText: '移除',
					confirmColor: '#DC2626',
					success: (res) => {
						if (!res.confirm) return;
						this.doRemove(d);
					}
				});
			},
			async doRemove(d) {
				uni.showLoading({ title: '正在移除…', mask: true });
				try {
					await removeLoginDevice(d.deviceId);
					this.devices = this.devices.filter((x) => x.deviceId !== d.deviceId);
					uni.hideLoading();
					uni.showToast({ title: '已移除，该设备将退出登录', icon: 'none' });
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: (e && e.message) || '移除失败', icon: 'none', duration: 2400 });
				}
			},
			platformLabel(p) {
				const s = String(p || '').toLowerCase();
				if (s === 'ios') return 'iOS';
				if (s === 'windows') return 'Windows';
				if (s === 'mac' || s === 'macos') return 'macOS';
				return 'Android';
			},
			fmtTime(t) {
				const s = String(t || '');
				const m = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
				if (!m) return s || '未知时间';
				return m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
			}
		}
	};
</script>

<style scoped>
	.dev-page {
		min-height: 100vh;
		background-color: #F5F6F8;
		padding: 14px 16px 40px;
		box-sizing: border-box;
	}

	.dev-tip-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 6px 4px 12px;
	}

	.dev-tip {
		font-size: 12px;
		color: #9CA3AF;
	}

	.dev-refresh {
		font-size: 12px;
		color: #2563EB;
		font-weight: 600;
	}

	.dev-card {
		background-color: #FFFFFF;
		border-radius: 16px;
		overflow: hidden;
		box-shadow: 0 8px 24px rgba(15, 23, 42, 0.04);
	}

	.dev-item {
		display: flex;
		align-items: center;
		padding: 16px 14px;
		border-bottom: 1px solid #F1F5F9;
	}

	.dev-item:last-child {
		border-bottom: none;
	}

	.dev-ico {
		width: 38px;
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.dev-ico-phone {
		width: 24px;
		height: 40px;
		border: 2px solid #94A3B8;
		border-radius: 6px;
		position: relative;
		box-sizing: border-box;
		background-color: #FFFFFF;
	}

	.dev-ico-dot {
		position: absolute;
		left: 50%;
		bottom: 3px;
		width: 4px;
		height: 4px;
		margin-left: -2px;
		border-radius: 50%;
		background-color: #94A3B8;
	}

	.dev-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		margin-left: 12px;
	}

	.dev-name {
		font-size: 16px;
		font-weight: 600;
		color: #111827;
		line-height: 1.35;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.dev-sub {
		margin-top: 2px;
		font-size: 12px;
		color: #6B7280;
	}

	.dev-meta {
		margin-top: 4px;
		font-size: 12px;
		color: #9CA3AF;
	}

	.dev-right {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		justify-content: center;
		margin-left: 10px;
		flex-shrink: 0;
	}

	.dev-tag {
		font-size: 12px;
		color: #6B7280;
		font-weight: 500;
	}

	.dev-tag.tag-online {
		color: #2563EB;
	}

	.dev-remove {
		margin-top: 8px;
		font-size: 12px;
		color: #DC2626;
		font-weight: 600;
		padding: 3px 12px;
		border-radius: 999px;
		border: 1px solid #FECACA;
		background-color: #FEF2F2;
	}

	.dev-empty {
		background-color: #FFFFFF;
		border-radius: 16px;
		padding: 40px 20px;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.dev-empty-title {
		font-size: 15px;
		font-weight: 600;
		color: #111827;
	}

	.dev-empty-desc {
		margin-top: 8px;
		font-size: 12px;
		color: #9CA3AF;
		text-align: center;
	}

	.dev-foot {
		margin-top: 18px;
		padding: 0 8px;
	}

	.dev-foot-txt {
		font-size: 12px;
		color: #9CA3AF;
		line-height: 1.6;
	}
</style>
