<template>
	<view class="page">
		<view class="avatar-card">
			<view class="avatar-box" @click="changeAvatar">
				<image v-if="userInfo.avatar" class="avatar-img" :src="userInfo.avatar" mode="aspectFill"></image>
				<text v-else class="avatar-initial">{{ avatarInitial }}</text>
			</view>
			<text class="avatar-action" @click="changeAvatar">更换头像</text>
		</view>

		<view class="info-card">
			<view class="info-row">
				<text class="row-label">姓名</text>
				<text class="row-value">{{ userInfo.name }}</text>
			</view>

			<view class="info-row">
				<text class="row-label">性别</text>
				<text class="row-value">{{ userInfo.gender }}</text>
			</view>

			<view class="info-row">
				<text class="row-label">班级</text>
				<text class="row-value">{{ userInfo.className }}</text>
			</view>

			<view class="info-row">
				<text class="row-label">学号</text>
				<text class="row-value mono">{{ userInfo.stuId }}</text>
			</view>

			<view class="info-row">
				<text class="row-label">手机号</text>
				<text class="row-value mono">{{ userInfo.phone || (isSyncingDorm ? '同步中...' : '未绑定') }}</text>
			</view>

			<view class="info-row no-border" @click="editDorm">
				<text class="row-label">宿舍号</text>
				<view class="row-right">
					<text class="row-value accent mono">{{ userInfo.dormRoom || (isSyncingDorm ? '同步中...' : '点击设置') }}</text>
					<text class="row-arrow">›</text>
				</view>
			</view>
		</view>

		<text class="tips">宿舍号与手机号自动同步自校园宿管系统，用于首页水电账单查询。如需修正可点击宿舍号手动校准。</text>
	</view>
</template>

<script>
	import { getUmpFinalToken, getOfficialRedirectUrl, normalizeStuId } from '@/utils/auth.js';
import { APP_META_CONFIG, getOrCreateAnonDeviceId } from '@/utils/appMeta.js';

	export default {
		data() {
			return {
				userInfo: {
					name: '未登录',
					gender: '未获取',
					className: '未获取',
					stuId: '未获取',
					phone: '',
					dormRoom: '',
					avatar: ''
				},
				isSyncingDorm: false
			};
		},
		computed: {
			avatarInitial() {
				if (!this.userInfo.name || this.userInfo.name === '未登录') return '航';
				return this.userInfo.name.slice(-1);
			}
		},
		onShow() {
			this.loadUserProfile();
		},
		methods: {
			loadUserProfile() {
				const userName = uni.getStorageSync('userName');
				const className = uni.getStorageSync('className');
				let stuId = uni.getStorageSync('stuId');
				// 历史脏数据修复：stuId 若等于 classCode（班级代码），说明被误写过，清掉并强制重新同步档案
				try {
					const cc = String(uni.getStorageSync('classCode') || '').trim();
					if (stuId && cc && String(stuId).trim() === cc) {
						console.warn('[profile] 检测到 stuId 等于 classCode，已清除:', stuId, '==', cc);
						uni.removeStorageSync('stuId');
						uni.removeStorageSync('profileArchiveSyncAt');
						stuId = '';
					}
				} catch (e) {}
				const dormRoom = uni.getStorageSync('myDormRoom');
				const myPhone = uni.getStorageSync('myPhone');
				const gender = uni.getStorageSync('gender');
				const avatar = uni.getStorageSync('userAvatar');

				if (userName) this.userInfo.name = userName;
				if (className) this.userInfo.className = className;
				if (gender) this.userInfo.gender = gender;
				if (avatar) this.userInfo.avatar = avatar;
				if (stuId) this.userInfo.stuId = stuId;
				if (dormRoom) this.userInfo.dormRoom = dormRoom;
				if (myPhone) this.userInfo.phone = myPhone;

				if (userName && userName !== '未登录') {
					// 学籍档案（含学号）30 分钟内至少同步一次；缺宿舍/手机号则立即同步
					let lastSync = 0;
					try { lastSync = Number(uni.getStorageSync('profileArchiveSyncAt') || 0); } catch (e) { lastSync = 0; }
					const stale = !lastSync || Date.now() - lastSync > 30 * 60 * 1000;
					if (!dormRoom || !myPhone || stale) {
						this.autoFetchDormInfo();
					}
				}
			},

			getUmpFinalToken(authToken) { return getUmpFinalToken(authToken); },
			getOfficialRedirectUrl(appCode) { return getOfficialRedirectUrl(appCode); },

			/** 把学籍档案原样上报到云端，用于确认字段名（排障期用完可删） */
			reportArchive(data) {
				try {
					const base = String(APP_META_CONFIG.apiBaseUrl || '').trim().replace(/\/+$/, '');
					if (!base) return;
					uni.request({
						url: base + '/api/v1/app/debug/report',
						method: 'POST',
						header: { 'Content-Type': 'application/json' },
						data: {
							kind: 'personinfo',
							deviceId: getOrCreateAnonDeviceId(),
							stuId: String(uni.getStorageSync('stuId') || ''),
							data: data
						},
						timeout: 8000
					});
				} catch (e) {}
			},

			async autoFetchDormInfo() {
				if (this.isSyncingDorm) return;
				this.isSyncingDorm = true;

				try {
					if (!this.userInfo.dormRoom) this.userInfo.dormRoom = '同步中...';
					let entryUrl = '';
					try {
						entryUrl = await this.getOfficialRedirectUrl('E80H74');
						this.reportArchive({ step: 'casUrl', ok: true, url: String(entryUrl).slice(0, 300) });
					} catch (e1) {
						this.reportArchive({ step: 'casUrl', ok: false, err: String(e1 && e1.message || e1) });
						throw e1;
					}
					const bypassUrl = entryUrl + (entryUrl.includes('?') ? '&' : '?') + '_t=' + Date.now();

					const authCode = await new Promise((resolve, reject) => {
						// #ifndef APP-PLUS
						reject('非APP环境'); return;
						// #endif
						const radarId = 'catch_code_wv_' + Date.now();
						const wv = plus.webview.create(bypassUrl, radarId, { top: '-1000px', width: '1px', height: '1px' });
						let resolved = false;
						const timeout = setTimeout(() => {
							if (!resolved) { resolved = true; wv.close(); reject('超时'); }
						}, 12000);
						const radar = setInterval(() => {
							if (resolved) { clearInterval(radar); return; }
							const currentUrl = wv.getURL() || '';
							const match = currentUrl.match(/code=([^&#]+)/);
							if (match && match[1]) {
								resolved = true;
								clearInterval(radar);
								clearTimeout(timeout);
								wv.close();
								resolve(match[1]);
							}
						}, 50);
					});

					this.reportArchive({ step: 'code', ok: true, code: String(authCode).slice(0, 80) });

					const loginRes = await uni.request({
						url: `http://sg.cqepc.cn/PhoneAPI/api/Account/AppLogin?code=${authCode}&function_id=null&authTime=null&ticket=null`,
						method: 'GET'
					});
					let loginData = loginRes.data || (loginRes[1] && loginRes[1].data);
					if (typeof loginData === 'string') loginData = JSON.parse(loginData);
					if (!loginData || !loginData.Token) {
						this.reportArchive({ step: 'token', ok: false, resp: JSON.stringify(loginData).slice(0, 500) });
						throw new Error('令牌获取失败');
					}
					const loginToken = loginData.Token;
					this.reportArchive({ step: 'token', ok: true, tokenPrefix: String(loginToken).slice(0, 24), full: JSON.stringify(loginData).slice(0, 800) });

					const apiHeaders = {
						'Accept': 'application/json, text/plain, */*',
						'X-Requested-With': 'com.yhkj.cqhtzyjsxy',
						'Origin': 'http://xg.cqepc.cn',
						'Referer': 'http://xg.cqepc.cn/GYPhone/AppPhone/index.html',
						'User-Agent': 'Mozilla/5.0 (Linux; Android 12; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/100.0.4896.127 Mobile Safari/537.36 AXINFU2.0 YhkjApp/V6.3.001'
					};

					// 学籍档案：无条件拉一次（学号 / 考生号 / 学院都在这里），不再依赖手机号是否已知
					let personData = null;
					try {
						const personRes = await uni.request({
							url: 'http://sg.cqepc.cn/PhoneAPI/api/PublicFun/GetPersonInfo?LoginStatus=' + loginToken,
							method: 'GET',
							header: apiHeaders
						});
						personData = personRes.data || (personRes[1] && personRes[1].data);
						if (typeof personData === 'string' && !personData.trim().startsWith('<')) personData = JSON.parse(personData);
					} catch (e) {
						this.reportArchive({ step: 'personinfo', ok: false, err: String(e && e.message || e) });
						personData = null;
					}

					if (personData && typeof personData === 'object') {
						// 上报完整档案，用于确认学号字段名（排障期）
						this.reportArchive(personData);

						// 从档案里提取真实学号：staffCode 优先，userId 靠后（学工 userId 不一定是学号）
						if (personData.ClassCode || personData.classCode) {
							uni.setStorageSync('classCode', String(personData.ClassCode || personData.classCode).trim());
						}
						const stuKeys = ['staffcode', 'staffCode', 'StuNo', 'StudentNo', 'StuID', 'StudentID', 'StuNumber', 'StudentCode', 'XH', 'xh', 'StuCode', 'userId', 'No'];
						for (let ki = 0; ki < stuKeys.length; ki += 1) {
							const s = normalizeStuId(personData[stuKeys[ki]], personData.ClassCode || personData.classCode || '');
							if (s) {
								uni.setStorageSync('stuId', s);
								uni.removeStorageSync('pendingStuId');
								if (uni.getStorageSync('userName')) this.userInfo.stuId = s;
								break;
							}
						}

						// 姓名 / 学院兜底
						const nameV = personData.StuName || personData.Name || personData.RealName || personData.UserName;
						if (nameV) uni.setStorageSync('userName', String(nameV).trim());
						const collegeV = personData.College || personData.CollegeName || personData.Department || personData.Yxmc;
						if (collegeV) uni.setStorageSync('majorName', String(collegeV).trim());

						// 性别
						if (personData.Sex || personData.Gender) {
							const g = personData.Sex || personData.Gender;
							this.userInfo.gender = g;
							uni.setStorageSync('gender', g);
						}
						// 手机号
						if (personData.MoveTel) {
							this.userInfo.phone = personData.MoveTel;
							uni.setStorageSync('myPhone', personData.MoveTel);
						} else if (!this.userInfo.phone) {
							this.userInfo.phone = '未绑定';
							uni.setStorageSync('myPhone', '未绑定');
						}
					} else if (!this.userInfo.phone) {
						uni.setStorageSync('myPhone', '获取失败');
					}

					if (!uni.getStorageSync('myDormRoom')) {
						const roomRes = await uni.request({
							url: 'http://sg.cqepc.cn/PhoneAPI/api/RoomInfo/GetMyRoomInfo?LoginStatus=' + loginToken,
							method: 'GET',
							header: apiHeaders
						});
						let roomData = roomRes.data || (roomRes[1] && roomRes[1].data);
						if (typeof roomData === 'string' && roomData.trim().startsWith('<')) throw new Error('请求被拦截');
						if (typeof roomData === 'string') roomData = JSON.parse(roomData);

						if (roomData && roomData.MyRoomInfo && roomData.MyRoomInfo.RoomName) {
							const finalRoom = roomData.MyRoomInfo.RoomName.replace(/[\u4e00-\u9fa5\-\s]/g, '').toUpperCase();
							this.userInfo.dormRoom = finalRoom;
							uni.setStorageSync('myDormRoom', finalRoom);
							if (!uni.getStorageSync('myDormPwd')) uni.setStorageSync('myDormPwd', 'CqhtzyjsxyCwc');
							uni.showToast({ title: '资料已同步', icon: 'success' });
						} else {
							throw new Error('未查到宿舍信息');
						}
					} else {
						this.userInfo.dormRoom = uni.getStorageSync('myDormRoom');
					}
				} catch (e) {
					if (!this.userInfo.dormRoom || this.userInfo.dormRoom === '同步中...') {
						this.userInfo.dormRoom = '';
					}
				} finally {
					this.isSyncingDorm = false;
					try { uni.setStorageSync('profileArchiveSyncAt', Date.now()); } catch (e) {}
				}
			},

			editDorm() {
				uni.showModal({
					title: '设置宿舍号',
					content: this.userInfo.dormRoom ? `当前宿舍号：${this.userInfo.dormRoom}` : '请输入您的宿舍号',
					editable: true,
					placeholderText: '例如 D31401',
					success: (res) => {
						if (res.confirm && res.content) {
							const inputDorm = res.content.trim().replace(/\s+/g, '').toUpperCase();
							uni.setStorageSync('myDormRoom', inputDorm);
							if (!uni.getStorageSync('myDormPwd')) uni.setStorageSync('myDormPwd', 'CqhtzyjsxyCwc');
							this.userInfo.dormRoom = inputDorm;
							uni.showToast({ title: '已更新', icon: 'success' });
						}
					}
				});
			},

			changeAvatar() {
				uni.chooseImage({
					count: 1,
					sizeType: ['compressed'],
					sourceType: ['album', 'camera'],
					success: (res) => {
						const tempPath = res.tempFilePaths[0];
						uni.saveFile({
							tempFilePath: tempPath,
							success: (saved) => {
								uni.setStorageSync('userAvatar', saved.savedFilePath);
								this.userInfo.avatar = saved.savedFilePath;
								uni.showToast({ title: '头像已更新', icon: 'success' });
							},
							fail: () => {
								uni.setStorageSync('userAvatar', tempPath);
								this.userInfo.avatar = tempPath;
							}
						});
					}
				});
			}
		}
	};
</script>

<style scoped>
	.page {
		min-height: 100vh;
		background-color: #FFFFFF;
		padding: 12px 22px 40px;
		box-sizing: border-box;
	}

	.avatar-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 18px 0 26px;
		border-bottom: 1px solid #EBEEF2;
	}

	.avatar-box {
		width: 68px;
		height: 68px;
		border-radius: 50%;
		background-color: #F5F6F8;
		border: 1px solid #EBEEF2;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		margin-bottom: 10px;
	}

	.avatar-img {
		width: 100%;
		height: 100%;
	}

	.avatar-initial {
		font-size: 24px;
		font-weight: 600;
		color: #111318;
	}

	.avatar-action {
		font-size: 13px;
		color: #1A56DB;
		font-weight: 500;
	}

	.info-card {
		background-color: #FFFFFF;
		padding: 4px 0;
	}

	.info-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 16px 0;
		border-bottom: 1px solid #F3F4F6;
	}

	.no-border {
		border-bottom: none;
	}

	.row-label {
		font-size: 15px;
		color: #111827;
		font-weight: 500;
	}

	.row-right {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.row-value {
		font-size: 14px;
		color: #6B7280;
	}

	.mono {
		font-variant-numeric: tabular-nums;
	}

	.accent {
		color: #184A8C;
		font-weight: 600;
	}

	.row-arrow {
		font-size: 18px;
		color: #D1D5DB;
		line-height: 1;
	}

	.tips {
		display: block;
		padding: 14px 6px 0;
		font-size: 12px;
		color: #9CA3AF;
		line-height: 1.6;
	}
</style>
