<template>
	<view class="splash-container">
		<image class="splash-img" src="/static/logo.png" mode="aspectFill"></image>
	</view>
</template>

<script>
	import { restoreNativeCookies, isLoggedIn } from '@/utils/auth.js';

	export default {
		data() {
			return {
				_redirectTimer: null
			};
		},
		onLoad() {
			this.bootstrapApp();
		},
		onReady() {
			// #ifdef APP-PLUS
			setTimeout(() => {
				try { plus.navigator.closeSplashscreen(); } catch (e) {}
			}, 120);
			// #endif
		},
		onUnload() {
			if (this._redirectTimer) {
				clearTimeout(this._redirectTimer);
				this._redirectTimer = null;
			}
		},
		methods: {
			bootstrapApp() {
				restoreNativeCookies();
				const targetUrl = isLoggedIn() ? '/pages/index/index' : '/pages/login/login';
				this._redirectTimer = setTimeout(() => {
					uni.reLaunch({ url: targetUrl });
				}, 2000);
			}
		}
	};
</script>

<style>
	page {
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.splash-container {
		width: 100vw;
		height: 100vh;
		background-color: #FFFFFF;
	}

	.splash-img {
		width: 100%;
		height: 100%;
		display: block;
	}
</style>
