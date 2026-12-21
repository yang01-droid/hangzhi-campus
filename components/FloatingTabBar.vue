<template>
	<view class="tab-bar">
		<view
			class="tab-item"
			v-for="tab in tabs"
			:key="tab.key"
			:class="{ active: current === tab.key }"
			@click="switchTab(tab)"
		>
			<view class="tab-indicator" v-if="current === tab.key"></view>
			<image
				class="tab-icon"
				:src="current === tab.key ? tab.activeIcon : tab.icon"
				mode="aspectFit"
			></image>
			<text class="tab-label" :class="{ 'label-active': current === tab.key }">{{ tab.label }}</text>
		</view>
	</view>
</template>

<script>
	export default {
		name: 'FloatingTabBar',
		props: {
			current: {
				type: String,
				default: 'index'
			}
		},
		data() {
			return {
				tabs: [
					{
						key: 'index',
						label: '概览',
						path: '/pages/index/index',
						icon: '/static/tabs/min-home.png',
						activeIcon: '/static/tabs/min-home-active.png'
					},
					{
						key: 'schedule',
						label: '课表',
						path: '/pages/schedule/schedule',
						icon: '/static/tabs/min-calendar.png',
						activeIcon: '/static/tabs/min-calendar-active.png'
					},
					{
						key: 'profile',
						label: '我的',
						path: '/pages/profile/profile',
						icon: '/static/tabs/min-user.png',
						activeIcon: '/static/tabs/min-user-active.png'
					}
				]
			};
		},
		methods: {
			switchTab(tab) {
				if (this.current === tab.key) return;
				uni.switchTab({ url: tab.path });
			}
		}
	};
</script>

<style scoped>
	.tab-bar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: #FFFFFF;
		border-top: 1px solid #EBEEF2;
		padding: 6px 16px calc(env(safe-area-inset-bottom, 0px) + 8px);
		z-index: 900;
		display: flex;
		align-items: center;
		justify-content: space-around;
	}

	.tab-item {
		position: relative;
		flex: 1;
		height: 44px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease;
	}

	.tab-item:active {
		transform: scale(0.92);
		opacity: 0.7;
	}

	.tab-indicator {
		position: absolute;
		top: -7px;
		width: 18px;
		height: 2px;
		border-radius: 1px;
		background-color: #1A1A1A;
	}

	.tab-icon {
		width: 20px;
		height: 20px;
	}

	.tab-label {
		font-size: 10px;
		font-weight: 500;
		color: #9AA1AE;
		letter-spacing: 0.2px;
	}

	.tab-label.label-active {
		color: #111318;
		font-weight: 600;
	}
</style>
