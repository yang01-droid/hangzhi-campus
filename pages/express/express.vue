<template>
	<view class="page">
		<!-- 顶部状态栏安全区 -->
		<view class="status-spacer" :style="{ height: statusBarH + 'px' }"></view>

		<!-- ==================== TAB 1：身份码 ==================== -->
		<view class="tab-body" :class="tabEnterClass" v-if="bottomTab === 'idcode'">
			<view class="page-head">
				<view class="head-left">
					<view class="back-btn" @click="goBack"><text class="back-ico">‹</text></view>
					<text class="head-title">身份码</text>
				</view>
				<view class="head-icon-btn" @click="refreshCurrentIdCode">
					<text class="head-refresh-ico" :class="{ spin: isLoadingIdCode }">↻</text>
				</view>
			</view>

			<!-- 4 平台分段胶囊条（对齐 SchedR） -->
			<view class="plat-seg-bar">
				<view
					class="plat-seg-item"
					:class="{ active: idPlatform === p.id }"
					v-for="p in idPlatforms"
					:key="p.id"
					@click="selectIdPlatform(p.id)"
				>
					<text class="plat-seg-txt">{{ p.name }}</text>
				</view>
			</view>

			<!-- 中央纯白大条码卡片 -->
			<view class="id-main-card" @click="onBarcodeCardTap">
				<!-- 淘宝菜鸟 -->
				<template v-if="idPlatform === 'taobao'">
					<view class="id-plat-title-row">
						<view class="dot-ind" style="background:#FF6A00;"></view>
						<text class="id-plat-title">淘宝 · 菜鸟驿站</text>
					</view>
					<view v-if="tbCred && tbIdCode && tbIdCode.code" class="code-render-box">
						<canvas
							v-if="codeDisplayType === 'barcode'"
							canvas-id="expressIdBarcode"
							id="expressIdBarcode"
							class="barcode-canvas"
							:style="{ width: barcodeW + 'px', height: barcodeH + 'px' }"
						></canvas>
						<canvas
							v-else
							canvas-id="expressIdQr"
							id="expressIdQr"
							class="qr-canvas"
							:style="{ width: qrSize + 'px', height: qrSize + 'px' }"
						></canvas>
						<text class="id-code-value" selectable>{{ formatCodeDisplay(tbIdCode.code) }}</text>
						<view class="id-meta-pills">
							<view class="id-meta-pill">
								<text class="id-meta-pill-txt">服务端对齐刷新 {{ formatCountdown(tbRemainSec) }}</text>
							</view>
							<view class="id-meta-pill" @click.stop="toggleCodeDisplayType">
								<text class="id-meta-pill-txt">{{ codeDisplayType === 'barcode' ? '切二维码' : '切条形码' }}</text>
							</view>
						</view>
					</view>
					<view v-else class="id-empty-area">
						<text class="id-empty-main">{{ tbCred ? (isLoadingIdCode ? '正在拉取身份码...' : (tbIdError || '暂无身份码')) : '未登录淘宝账号' }}</text>
						<text class="id-empty-sub">{{ tbCred ? '单击条码区域刷新' : '前往「我的」登录淘宝后即可一屏出示大条码' }}</text>
						<view class="id-go-login-pill" v-if="!tbCred" @click.stop="goMinePlatform('taobao')">
							<text class="id-go-login-txt">去登录淘宝</text>
						</view>
					</view>
				</template>

				<!-- 顺丰离线 -->
				<template v-else-if="idPlatform === 'sf'">
					<view class="id-plat-title-row">
						<view class="dot-ind" style="background:#0F172A;"></view>
						<text class="id-plat-title">顺丰速运</text>
					</view>
					<view v-if="sfStaticSeg && sfIdCode" class="code-render-box">
						<canvas
							v-if="codeDisplayType === 'barcode'"
							canvas-id="expressIdBarcode"
							id="expressIdBarcode"
							class="barcode-canvas"
							:style="{ width: barcodeW + 'px', height: barcodeH + 'px' }"
						></canvas>
						<canvas
							v-else
							canvas-id="expressIdQr"
							id="expressIdQr"
							class="qr-canvas"
							:style="{ width: qrSize + 'px', height: qrSize + 'px' }"
						></canvas>
						<text class="id-code-value" selectable>{{ formatCodeDisplay(sfIdCode.code) }}</text>
						<view class="id-meta-pills">
							<view class="id-meta-pill">
								<text class="id-meta-pill-txt">本地离线实时有效</text>
							</view>
							<view class="id-meta-pill" @click.stop="toggleCodeDisplayType">
								<text class="id-meta-pill-txt">{{ codeDisplayType === 'barcode' ? '切二维码' : '切条形码' }}</text>
							</view>
						</view>
					</view>
					<view v-else class="id-empty-area">
						<text class="id-empty-main">未导入顺丰身份码</text>
						<text class="id-empty-sub">前往「我的」扫一次顺丰码，即可永久离线出码</text>
						<view class="id-go-login-pill" @click.stop="goMinePlatform('sf')">
							<text class="id-go-login-txt">去导入顺丰码</text>
						</view>
					</view>
				</template>

				<!-- 拼多多（直接渲染大条形码！） -->
				<template v-else-if="idPlatform === 'pdd'">
					<view class="id-plat-title-row">
						<view class="dot-ind" style="background:#E02E24;"></view>
						<text class="id-plat-title">拼多多 · 多多驿站</text>
					</view>
					<view v-if="pddCred && pddIdCode && pddIdCode.code" class="code-render-box">
						<canvas
							v-if="codeDisplayType === 'barcode'"
							canvas-id="expressIdBarcode"
							id="expressIdBarcode"
							class="barcode-canvas"
							:style="{ width: barcodeW + 'px', height: barcodeH + 'px' }"
						></canvas>
						<canvas
							v-else
							canvas-id="expressIdQr"
							id="expressIdQr"
							class="qr-canvas"
							:style="{ width: qrSize + 'px', height: qrSize + 'px' }"
						></canvas>
						<text class="id-code-value" selectable>{{ formatCodeDisplay(pddIdCode.code) }}</text>
						<view class="id-meta-pills">
							<view class="id-meta-pill">
								<text class="id-meta-pill-txt">服务端对齐刷新 {{ formatCountdown(pddRemainSec) }}</text>
							</view>
							<view class="id-meta-pill" @click.stop="toggleCodeDisplayType">
								<text class="id-meta-pill-txt">{{ codeDisplayType === 'barcode' ? '切二维码' : '切条形码' }}</text>
							</view>
						</view>
					</view>
					<view v-else class="id-empty-area">
						<text class="id-empty-main">{{ pddCred ? (isLoadingIdCode ? '正在拉取拼多多身份码...' : (pddIdError || '暂无身份码')) : '未登录拼多多账号' }}</text>
						<text class="id-empty-sub">{{ pddCred ? '单击条码区域刷新' : '登录后直接在卡片内出示大条形码，支持全屏竖向亮码' }}</text>
						<view class="id-dual-inline" v-if="!pddCred">
							<view class="id-go-login-pill" style="background:#1E3A8A;" @click.stop="openPddQrLoginModal">
								<text class="id-go-login-txt">扫码登录</text>
							</view>
							<view class="id-go-login-pill ghost" @click.stop="openPlatform('pdd')">
								<text class="id-go-login-txt ghost">拉起 App</text>
							</view>
						</view>
					</view>
				</template>

				<!-- 京东（直出 JDM 大条形码！） -->
				<template v-else>
					<view class="id-plat-title-row">
						<view class="dot-ind" style="background:#E1251B;"></view>
						<text class="id-plat-title">京东快递</text>
					</view>
					<view v-if="jdCred && jdIdCode && jdIdCode.code" class="code-render-box">
						<canvas
							v-if="codeDisplayType === 'barcode'"
							canvas-id="expressIdBarcode"
							id="expressIdBarcode"
							class="barcode-canvas"
							:style="{ width: barcodeW + 'px', height: barcodeH + 'px' }"
						></canvas>
						<canvas
							v-else
							canvas-id="expressIdQr"
							id="expressIdQr"
							class="qr-canvas"
							:style="{ width: qrSize + 'px', height: qrSize + 'px' }"
						></canvas>
						<text class="id-code-value" selectable>{{ formatCodeDisplay(jdIdCode.code) }}</text>
						<view class="id-meta-pills">
							<view class="id-meta-pill">
								<text class="id-meta-pill-txt">服务端对齐刷新 {{ formatCountdown(jdRemainSec) }}</text>
							</view>
							<view class="id-meta-pill" @click.stop="toggleCodeDisplayType">
								<text class="id-meta-pill-txt">{{ codeDisplayType === 'barcode' ? '切二维码' : '切条形码' }}</text>
							</view>
						</view>
					</view>
					<view v-else class="id-empty-area">
						<text class="id-empty-main">{{ jdCred ? (isLoadingIdCode ? '正在拉取京东身份码...' : (jdIdError || '暂无身份码')) : '未登录京东账号' }}</text>
						<text class="id-empty-sub">{{ jdCred ? '单击条码区域刷新' : '前往「我的」登录后直接出示 JDM 身份码大条形码' }}</text>
						<view class="id-dual-inline" v-if="!jdCred">
							<view class="id-go-login-pill" style="background:#E1251B;" @click.stop="goMinePlatform('jd')">
								<text class="id-go-login-txt">去登录京东</text>
							</view>
							<view class="id-go-login-pill ghost" @click.stop="openPlatform('jd')">
								<text class="id-go-login-txt ghost">拉起 App</text>
							</view>
						</view>
					</view>
				</template>
			</view>

			<!-- 双核心操作按钮（完全对齐 码上取：全屏亮码 + 全部平台码） -->
			<view class="id-action-row">
				<view class="id-act-btn primary" @click="openFullscreenCode">
					<text class="id-act-txt">⛶ 全屏亮码</text>
				</view>
				<view class="id-act-btn purple" @click="showAllPlatformsModal = true">
					<text class="id-act-txt">⊞ 全部平台入口</text>
				</view>
			</view>
		</view>

		<!-- ==================== TAB 2：快递（默认落点，1:1 对齐 SchedR） ==================== -->
		<view class="tab-body" :class="tabEnterClass" v-else-if="bottomTab === 'parcels'">
			<view class="page-head">
				<view class="head-left-col">
					<view class="head-title-line">
						<view class="back-btn" @click="goBack"><text class="back-ico">‹</text></view>
						<text class="head-title">快递</text>
					</view>
					<text class="head-sub">包裹动态与取件码查询 · <text class="head-map-link" @click="openStationOnMap('快递驿站')">查看驿站地图 ›</text></text>
				</view>
				<view class="head-actions">
					<view class="head-icon-btn" @click="openAddModal">
						<text class="head-plus-ico">+</text>
					</view>
					<view class="head-icon-btn" @click="handleSyncAll(true)">
						<text class="head-refresh-ico" :class="{ spin: isSyncing }">↻</text>
					</view>
				</view>
			</view>

			<!-- 运单号 / 粘贴短信 查询卡片（对齐 SchedR） -->
			<view class="search-card">
				<input
					class="search-input"
					v-model="searchText"
					placeholder="搜运单号 / 取件码，或粘贴取件短信"
					confirm-type="search"
					@confirm="handleSearchOrParse"
				/>
				<view class="search-btn" @click="handleSearchOrParse">
					<text class="search-btn-txt">{{ looksLikeSms ? '识别' : '查询' }}</text>
				</view>
			</view>

			<!-- 三段胶囊筛选：待取件 N | 运输中 N | 已签收 N（1:1 对齐 SchedR） -->
			<view class="status-seg-bar">
				<view class="status-seg-item" :class="{ active: parcelFilter === 'pending' }" @click="parcelFilter = 'pending'">
					<text class="status-seg-txt">待取件{{ pendingList.length ? ' ' + pendingList.length : '' }}</text>
				</view>
				<view class="status-seg-item" :class="{ active: parcelFilter === 'transit' }" @click="parcelFilter = 'transit'">
					<text class="status-seg-txt">运输中{{ transitList.length ? ' ' + transitList.length : '' }}</text>
				</view>
				<view class="status-seg-item" :class="{ active: parcelFilter === 'picked' }" @click="parcelFilter = 'picked'">
					<text class="status-seg-txt">已签收{{ pickedList.length ? ' ' + pickedList.length : '' }}</text>
				</view>
			</view>

			<!-- 同步中提示条 -->
			<view class="syncing-pill" v-if="isSyncing && groupedParcels.length > 0">
				<text class="syncing-pill-txt">正在同步已登录平台的包裹动态...</text>
			</view>

			<!-- 局部平台登录失效提示条（不遮挡其他平台已拉到的包裹） -->
			<view class="sync-err-banner" v-if="syncErrors.length > 0 && groupedParcels.length > 0">
				<text class="sync-err-txt">{{ syncErrors.map((e) => e.text).join('；') }}</text>
				<text class="sync-err-act" @click="handleSyncErrFix(syncErrors[0])">去处理 ›</text>
			</view>

			<!-- 按驿站分组展示的包裹列表（完全对齐 SchedR！） -->
			<view v-if="groupedParcels.length > 0" class="station-groups">
				<view class="station-group" v-for="grp in groupedParcels" :key="grp.station">
					<view class="sg-head">
						<text class="sg-pin">●</text>
						<text class="sg-name">{{ grp.station }}</text>
						<text class="sg-map-link" @click.stop="openStationOnMap(grp.station)">地图定位 ›</text>
					</view>

					<view
						class="pkg-card"
						:class="{ picked: item.status === 'picked' }"
						v-for="item in grp.items"
						:key="item.id"
						@click="openBigCode(item)"
					>
						<view class="pkg-top-row">
							<!-- 商品缩略图或平台圆角方标（点击直达该平台身份码） -->
							<view
								v-if="item.imageUrl"
								class="pkg-thumb-wrap"
								@click.stop="jumpToParcelIdCode(item.platform)"
							>
								<image class="pkg-thumb-img" :src="item.imageUrl" mode="aspectFill" />
								<view class="pkg-thumb-tag" :class="badgeStyleClass(item)">
									<text class="pkg-thumb-tag-txt">{{ badgeChar(item) }}</text>
								</view>
							</view>
							<view
								v-else
								class="pkg-badge-sq"
								:class="badgeStyleClass(item)"
								@click.stop="jumpToParcelIdCode(item.platform)"
							>
								<text class="pkg-badge-char">{{ badgeChar(item) }}</text>
							</view>
							<view class="pkg-mid-info">
								<view class="pkg-tag-row">
									<text
										class="pkg-status-tag"
										:class="{ done: item.status === 'picked', transit: item.status === 'transit' }"
									>{{ item.status === 'picked' ? '已签收' : (item.status === 'transit' ? '运输中' : '待取件') }}</text>
									<text class="pkg-carrier-txt">{{ item.carrier }}</text>
								</view>
								<text class="pkg-summary">{{ item.summary || item.rawBody || (item.trackingNo ? '运单号：' + item.trackingNo : '快递包裹') }}</text>
							</view>
						</view>

						<view class="pkg-bottom-row">
							<text class="pkg-time">{{ item.trackingNo || (item.rawBody && item.rawBody !== item.summary ? item.rawBody : ('入仓 ' + formatShortTime(item.dateMs))) }}</text>
							<view class="pkg-code-right">
								<text class="pkg-code-big" v-if="item.code">{{ item.code }}</text>
								<text class="pkg-code-sub" v-else-if="item.status === 'wait'">扫码取件</text>
								<text class="pkg-pick-link" v-if="item.status !== 'transit'" @click.stop="handleTogglePicked(item.id)">{{ item.status === 'picked' ? '恢复' : '已取出' }}</text>
							</view>
						</view>
					</view>
				</view>

				<view class="clear-row" v-if="parcelFilter === 'picked' && pickedList.length > 0">
					<text class="clear-link" @click="handleClearPicked">清空全部已签收记录</text>
				</view>
			</view>

			<!-- 空状态 / 登录失效重试状态（对齐用户截图） -->
			<view v-else class="empty-card">
				<text class="empty-t" v-if="isSyncing">正在同步各平台包裹...</text>
				<text class="empty-t" v-else-if="syncErrors.length > 0">{{ syncErrors.map((e) => e.text).join('\n') }}</text>
				<text class="empty-t" v-else>{{ parcelFilter === 'pending' ? '暂无待取包裹' : (parcelFilter === 'transit' ? '暂无运输中包裹' : '暂无已签收记录') }}</text>
				<text class="empty-d" v-if="!isSyncing && syncErrors.length === 0">
					{{ hasAnyPlatformCred ? '已自动同步淘宝 / 拼多多 / 顺丰与本地短信（京东暂仅支持身份码与短信提取）' : '请先到「我的」登录淘宝 / 拼多多 / 顺丰，或直接同步本地取件短信' }}
				</text>
				<view class="empty-btn-row" v-if="!isSyncing">
					<view class="empty-act-primary" @click="handleSyncAll(true)">
						<text class="empty-act-primary-txt">{{ syncErrors.length > 0 ? '重试' : '立即刷新' }}</text>
					</view>
					<view class="empty-act-ghost" v-if="syncErrors.length > 0 && syncErrors[0].platform" @click="goMinePlatform(syncErrors[0].platform)">
						<text class="empty-act-ghost-txt">去重新登录</text>
					</view>
					<view class="empty-act-ghost" v-else-if="!hasAnyPlatformCred" @click="goMinePlatform('taobao')">
						<text class="empty-act-ghost-txt">去登录平台</text>
					</view>
					<view class="empty-act-ghost" v-else @click="pasteFromClipboardQuick">
						<text class="empty-act-ghost-txt">剪贴板识别</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ==================== TAB 3：我的（平台登录与账号管理，对齐 码上取） ==================== -->
		<view class="tab-body" :class="tabEnterClass" v-else>
			<view class="page-head">
				<view class="head-left-col">
					<view class="head-title-line">
						<view class="back-btn" @click="goBack"><text class="back-ico">‹</text></view>
						<text class="head-title">我的</text>
					</view>
					<text class="head-sub">平台登录与账号管理</text>
				</view>
			</view>

			<!-- 4 平台状态方卡（完全对齐 msq_mine.png） -->
			<view class="mine-plat-grid">
				<view
					class="mine-plat-box"
					:class="{ selected: minePlatform === 'taobao', logged: !!tbCred }"
					@click="minePlatform = 'taobao'"
				>
					<view class="mine-dot" style="background:#FF6A00;"></view>
					<text class="mine-plat-name">淘宝</text>
					<text class="mine-plat-state" :class="{ ok: !!tbCred }">{{ tbCred ? '已登录' : '未登录' }}</text>
				</view>
				<view
					class="mine-plat-box"
					:class="{ selected: minePlatform === 'sf', logged: !!sfStaticSeg }"
					@click="minePlatform = 'sf'"
				>
					<view class="mine-dot" style="background:#0F172A;"></view>
					<text class="mine-plat-name">顺丰</text>
					<text class="mine-plat-state" :class="{ ok: !!sfStaticSeg }">{{ sfStaticSeg ? '已导入' : '未导入' }}</text>
				</view>
				<view
					class="mine-plat-box"
					:class="{ selected: minePlatform === 'pdd', logged: !!pddCred }"
					@click="minePlatform = 'pdd'"
				>
					<view class="mine-dot" style="background:#E02E24;"></view>
					<text class="mine-plat-name">拼多多</text>
					<text class="mine-plat-state" :class="{ ok: !!pddCred }">{{ pddCred ? '已登录' : '未登录' }}</text>
				</view>
				<view
					class="mine-plat-box"
					:class="{ selected: minePlatform === 'jd', logged: !!jdCred }"
					@click="minePlatform = 'jd'"
				>
					<view class="mine-dot" style="background:#E1251B;"></view>
					<text class="mine-plat-name">京东</text>
					<text class="mine-plat-state" :class="{ ok: !!jdCred }">{{ jdCred ? '已登录' : '未登录' }}</text>
				</view>
			</view>

			<!-- 通栏检查/同步按钮 -->
			<view class="mine-check-btn" @click="handleCheckAllStatus">
				<text class="mine-check-txt">重新检查登录态并同步短信</text>
			</view>

			<!-- 当前选中平台的登录/配置卡片 -->
			<view class="mine-form-card" v-if="minePlatform === 'taobao'">
				<text class="mf-title">淘宝（菜鸟驿站）· 网页登录（H5）</text>
				<text class="mf-desc">{{ tbCred ? `当前已登录${tbCred.tracknick ? '：' + tbCred.tracknick : ''}，凭据仅保存本机，支持直出大条码与同步待取包裹。` : '打开淘宝官方 H5 登录页，登录成功后自动保存登录态并返回。' }}</text>
				<view class="mf-primary-btn" @click="handleTbLogin">
					<text class="mf-primary-txt">{{ tbCred ? '重新登录淘宝' : '网页登录淘宝（H5）' }}</text>
				</view>
				<view class="mf-sub-row" v-if="tbCred">
					<text class="mf-sub-link" @click="handleSyncTaobaoParcels(false)">立即同步菜鸟包裹</text>
					<text class="mf-sub-danger" @click="handleTbLogout">退出登录</text>
				</view>
			</view>

			<view class="mine-form-card" v-else-if="minePlatform === 'sf'">
				<text class="mf-title">顺丰 · 短信验证码登录</text>
				<text class="mf-desc">{{ sfStaticSeg ? `身份码静态段已保存（${sfStaticSeg.slice(0, 3)}****${sfStaticSeg.slice(-2)}），以后永久本地离线生成条形码。` : '发码前需过官方极验滑块；身份码静态段一次获取、永久本地生成。' }}</text>
				<view class="mf-primary-btn" style="background:#1E3A8A;" @click="handleSfWebLogin">
					<text class="mf-primary-txt">{{ sfStaticSeg ? '重新短信登录顺丰' : '短信登录获取身份码' }}</text>
				</view>
				<view class="mf-input-row">
					<input class="mf-input" v-model="sfInput" placeholder="兜底：粘贴顺丰码 / 10位静态段" />
					<view class="mf-save-btn" @click="handleSaveSfInput"><text class="mf-save-txt">保存</text></view>
				</view>
				<view class="mf-sub-row">
					<text class="mf-sub-link" @click="handleScanSfCode">扫一次顺丰身份码导入 ›</text>
					<text class="mf-sub-danger" v-if="sfStaticSeg || sfCred" @click="handleClearSf">登出该账号</text>
				</view>
			</view>

			<view class="mine-form-card" v-else-if="minePlatform === 'pdd'">
				<text class="mf-title">拼多多（多多驿站）· 扫码登录</text>
				<text class="mf-desc">{{ pddCred ? '当前已登录拼多多，凭据仅保存本机，支持在「身份码」页直接出示大条形码与同步驿站包裹。' : '生成登录二维码保存到相册，拼多多 App 扫一扫相册识别（不踢 App 下线，token 约 1 年）。' }}</text>
				<view class="mf-primary-btn" style="background:#1E3A8A;" @click="openPddQrLoginModal">
					<text class="mf-primary-txt">{{ pddCred ? '重新扫码登录' : '扫码登录' }}</text>
				</view>
				<view class="mf-sub-row">
					<text class="mf-sub-link" @click="handlePddLogin">改用手机网页登录 ›</text>
					<text class="mf-sub-danger" v-if="pddCred" @click="handlePddLogout">登出该账号</text>
				</view>
			</view>

			<view class="mine-form-card" v-else>
				<text class="mf-title">京东 · 短信验证码登录</text>
				<text class="mf-desc">{{ jdCred ? `当前已登录京东（${jdCred.ptPin}），pt_key 有效期约 1 年，支持直出 JDM 身份码大条形码。` : '通过京东官方页完成手机号+验证码登录（含滑块验证）；pt_key 有效期约 1 年。' }}</text>
				<view class="mf-primary-btn" style="background:#1E3A8A;" @click="handleJdWebLogin">
					<text class="mf-primary-txt">{{ jdCred ? '重新登录京东' : '网页短信登录京东' }}</text>
				</view>
				<view class="mf-input-row">
					<input class="mf-input" v-model="jdCookieInput" placeholder="兜底：粘贴 pt_key=xxx; pt_pin=xxx;" />
					<view class="mf-save-btn" @click="handleSaveJdManual"><text class="mf-save-txt">保存</text></view>
				</view>
				<view class="mf-sub-row">
					<text class="mf-sub-link" @click="openPlatform('jd')">拉起京东待取订单 ›</text>
					<text class="mf-sub-danger" v-if="jdCred" @click="handleJdLogout">登出该账号</text>
				</view>
			</view>

			<!-- 下方「快递」开关设置卡（完全对齐用户两张截图） -->
			<view class="mine-setting-card">
				<text class="ms-head">快递</text>
				<view class="ms-row">
					<view class="ms-left">
						<text class="ms-title">从短信读取取件码</text>
						<text class="ms-desc">进入快递页自动读取近 7 天短信里的取件码与驿站，仅存本机</text>
					</view>
					<switch :checked="autoSmsEnabled" color="#1E3A8A" @change="toggleAutoSms" />
				</view>
			</view>
		</view>

		<!-- ==================== 底部三栏悬浮液态玻璃导航（酷安同款液态玻璃水滴透镜） ==================== -->
		<FloatingTabBar :current="bottomTab" :custom-tabs="expressTabs" @select="switchBottomTab" />

		<!-- ==================== 纯白全屏 90° 竖向大条码（完全对齐用户截图） ==================== -->
		<view class="fs-pure-white" v-if="fullscreenCodeObj && fullscreenCodeObj.isBarcode" @click="closeFullscreenCode">
			<view class="fs-vert-code-col">
				<text class="fs-vert-code-text">{{ fullscreenCodeObj.code }}</text>
			</view>
			<canvas
				canvas-id="expressFsBarcode"
				id="expressFsBarcode"
				class="fs-vert-canvas"
				:style="{ width: fsBarcodeW + 'px', height: fsBarcodeH + 'px' }"
			></canvas>
		</view>

		<!-- ==================== 全屏大字取件码弹窗（包裹点击） ==================== -->
		<view class="fs-mask" v-if="fullscreenCodeObj && !fullscreenCodeObj.isBarcode" @click="closeFullscreenCode">
			<view class="fs-card" @click.stop>
				<view class="fs-head">
					<text class="fs-title">{{ fullscreenCodeObj.title }}</text>
					<text class="fs-close" @click="closeFullscreenCode">✕</text>
				</view>
				<text class="fs-sub">{{ fullscreenCodeObj.sub }}</text>
				<view class="fs-stage">
					<text class="fs-pickup-huge" selectable>{{ fullscreenCodeObj.code }}</text>
					<text class="fs-raw-txt" v-if="fullscreenCodeObj.missingCode" style="color: #D97706; margin-bottom: 6px;">第三方自提柜取件码未向网页端开放，可点下方去淘宝查看，或收到取件短信后自动补齐</text>
					<text class="fs-raw-txt" v-if="fullscreenCodeObj.rawBody">{{ fullscreenCodeObj.rawBody }}</text>
				</view>
				<view class="fs-btn-row" v-if="fullscreenCodeObj.parcelId">
					<view class="fs-btn-ghost" v-if="fullscreenCodeObj.missingCode && fullscreenCodeObj.platform === 'taobao'" @click="openTaobaoAppFromParcel">
						<text class="fs-btn-ghost-txt">去淘宝看取件码</text>
					</view>
					<view class="fs-btn-ghost" v-else-if="fullscreenCodeObj.platform" @click="jumpToParcelIdCode(fullscreenCodeObj.platform); closeFullscreenCode()">
						<text class="fs-btn-ghost-txt">出示身份码</text>
					</view>
					<view class="fs-btn-dark" @click="markFullscreenParcelPicked">
						<text class="fs-btn-dark-txt">{{ fullscreenCodeObj.picked ? '恢复待取' : '标为已取出' }}</text>
					</view>
				</view>
				<text class="fs-bright-note">已自动调至最高亮度，关闭后恢复</text>
			</view>
		</view>

		<!-- ==================== 拼多多 · 扫码登录 & 54002 安全验证弹窗（1:1 对齐 SchedR） ==================== -->
		<view class="sheet-mask" v-if="showPddQrModal" @click="closePddQrModal">
			<view class="sheet-box pdd-qr-sheet" @click.stop>
				<view class="sheet-bar"></view>
				<view class="sheet-head">
					<text class="sheet-title">拼多多 · 扫码登录</text>
					<text class="sheet-close" @click="closePddQrModal">关闭</text>
				</view>

				<!-- 阶段 A：扫码二维码 -->
				<template v-if="pddVerifyStage === 'qr'">
					<text class="pdd-qr-tip">打开拼多多 App 扫一扫 → 相册，选择本二维码并确认登录</text>
					<view class="pdd-qr-stage">
						<canvas
							v-if="pddQrInfo && pddQrInfo.qrContent"
							canvas-id="pddLoginQr"
							id="pddLoginQr"
							:style="{ width: '220px', height: '220px' }"
						></canvas>
						<view class="pdd-qr-loading" v-else>
							<text class="pdd-qr-loading-txt">{{ pddQrStatusText || '正在生成登录二维码...' }}</text>
						</view>
					</view>
					<text class="pdd-qr-status">{{ pddQrStatusText }}</text>
					<view class="pdd-qr-save-btn" @click="savePddQrToAlbum">
						<text class="pdd-qr-save-txt">保存到相册</text>
					</view>
				</template>

				<!-- 阶段 B：type=101 知识验证题（9 宫格购买过的商品 / 文本选项） -->
				<template v-else-if="pddVerifyStage === 'quiz' && pddQuiz">
					<text class="pdd-qr-tip">安全验证：请在弹窗中选择正确答案</text>
					<text class="quiz-title">{{ pddQuiz.desc }}{{ pddQuiz.correctAnswerCnt > 1 ? '（需选' + pddQuiz.correctAnswerCnt + '项）' : '（单选）' }}</text>

					<view class="quiz-img-grid" v-if="pddQuiz.options.length && pddQuiz.options[0].isImage">
						<view
							class="quiz-img-tile"
							:class="{ selected: pddQuizSelected.includes(opt.key) }"
							v-for="opt in pddQuiz.options"
							:key="opt.key"
							@click="toggleQuizOption(opt.key)"
						>
							<image class="quiz-img" :src="opt.value" mode="aspectFill" />
							<view class="quiz-check" v-if="pddQuizSelected.includes(opt.key)">
								<text class="quiz-check-txt">✓</text>
							</view>
						</view>
					</view>

					<view class="quiz-txt-list" v-else>
						<view
							class="quiz-txt-opt"
							:class="{ selected: pddQuizSelected.includes(opt.key) }"
							v-for="opt in pddQuiz.options"
							:key="opt.key"
							@click="toggleQuizOption(opt.key)"
						>
							<text class="quiz-txt-val">{{ opt.value }}</text>
						</view>
					</view>

					<view
						class="quiz-submit-btn"
						:class="{ ready: pddQuizSelected.length === pddQuiz.correctAnswerCnt && !pddVerifyBusy }"
						@click="submitPddQuiz"
					>
						<text class="quiz-submit-txt">{{ pddVerifyBusy ? '验证中...' : '提交答案' }}</text>
					</view>
				</template>

				<!-- 阶段 C：type=1/2/3 短信验证码安全验证 -->
				<template v-else-if="pddVerifyStage === 'sms'">
					<text class="pdd-qr-tip">安全验证：拼多多已向你的绑定手机发送短信验证码</text>
					<input
						class="manual-in"
						type="number"
						v-model="pddVerifySmsCode"
						placeholder="请输入收到的短信验证码"
					/>
					<view
						class="quiz-submit-btn"
						:class="{ ready: pddVerifySmsCode.trim().length >= 4 && !pddVerifyBusy }"
						@click="submitPddVerifySms"
					>
						<text class="quiz-submit-txt">{{ pddVerifyBusy ? '验证中...' : '提交验证' }}</text>
					</view>
				</template>
			</view>
		</view>

		<!-- ==================== 全部平台直达弹窗 ==================== -->
		<view class="sheet-mask" v-if="showAllPlatformsModal" @click="showAllPlatformsModal = false">
			<view class="sheet-box" @click.stop>
				<view class="sheet-bar"></view>
				<view class="sheet-head">
					<text class="sheet-title">全部平台直达入口</text>
					<text class="sheet-close" @click="showAllPlatformsModal = false">关闭</text>
				</view>
				<view class="all-plat-grid">
					<view
						class="all-plat-item"
						v-for="p in platforms"
						:key="p.id"
						:style="{ backgroundColor: p.bg }"
						@click="showAllPlatformsModal = false; openPlatform(p.id)"
					>
						<image v-if="p.icon" class="ap-ico" :src="p.icon" mode="aspectFit" />
						<view v-else class="ap-mono" :style="{ backgroundColor: p.accent }"><text class="ap-mono-txt">{{ p.monogram }}</text></view>
						<text class="ap-name" :style="{ color: p.accent }">{{ p.name }}</text>
					</view>
				</view>
			</view>
		</view>

		<!-- ==================== 粘贴短信 / 手动录入抽屉 ==================== -->
		<view class="sheet-mask" v-if="showAddModal" @click="showAddModal = false">
			<view class="sheet-box" @click.stop>
				<view class="sheet-bar"></view>
				<view class="sheet-head">
					<text class="sheet-title">粘贴短信 / 手动录入</text>
					<text class="sheet-close" @click="showAddModal = false">关闭</text>
				</view>
				<view class="mode-seg">
					<view class="mode-seg-item" :class="{ active: addMode === 'paste' }" @click="addMode = 'paste'">
						<text class="mode-seg-txt">粘贴取件短信</text>
					</view>
					<view class="mode-seg-item" :class="{ active: addMode === 'manual' }" @click="addMode = 'manual'">
						<text class="mode-seg-txt">手动填取件码</text>
					</view>
				</view>
				<view v-if="addMode === 'paste'">
					<textarea class="paste-ta" v-model="pasteText" placeholder="把取件短信粘贴到这里（支持多条），自动识别取件码与驿站..." maxlength="1200" />
					<view class="sheet-actions">
						<view class="sa-ghost" @click="fillFromClipboard"><text class="sa-ghost-txt">读剪贴板</text></view>
						<view class="sa-primary" @click="confirmPasteParse"><text class="sa-primary-txt">一键识别添加</text></view>
					</view>
				</view>
				<view v-else>
					<input class="manual-in" v-model="manualCode" placeholder="取件码（如 8-2-3061）" />
					<input class="manual-in" style="margin-top:10px;" v-model="manualStation" placeholder="驿站名称（如 菜鸟驿站 / 多多驿站）" />
					<view class="sa-primary full" @click="confirmManualAdd"><text class="sa-primary-txt">添加到待取列表</text></view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import {
		EXPRESS_PLATFORMS,
		clearPickedParcels,
		deleteParcelById,
		getLastSmsSyncTime,
		loadExpressParcels,
		mergeParsedParcels,
		openExpressPlatform,
		parsePickupFromText,
		readRecentPickupSms,
		toggleParcelPicked
	} from '@/utils/expressPickup.js';
	import {
		clearJdCred,
		clearPddCred,
		clearSfAll,
		clearTaobaoCred,
		fetchJdIdentityCode,
		fetchPddIdentityCode,
		fetchPddPendingParcels,
		fetchSfPendingParcels,
		fetchTaobaoIdentityCode,
		fetchTaobaoPendingParcels,
		generateSfIdentityCode,
		getJdCred,
		getPddCred,
		getSfCred,
		getSfStaticSeg,
		getTaobaoCred,
		openJdWebLogin,
		openPddInAppIdCode,
		openPddWebLogin,
		openSfWebLogin,
		openTaobaoWebLogin,
		pddAuthTicket,
		pddCheckLoginQr,
		pddFetchQuizQuestion,
		pddGenLoginQr,
		pddStartVerifyChallenge,
		pddSubmitQuizAnswer,
		pddSubmitVerifySms,
		saveJdManualCookie,
		saveSfStaticSeg
	} from '@/utils/expressPlatform.js';
	import { drawBarcode128OnCanvas, drawQrOnCanvas, drawVerticalBarcode128OnCanvas } from '@/utils/qrcodeLite.js';
	import FloatingTabBar from '@/components/FloatingTabBar.vue';

	export default {
		components: { FloatingTabBar },
		data() {
			const sysInfo = uni.getSystemInfoSync();
			return {
				statusBarH: (sysInfo && sysInfo.statusBarHeight ? sysInfo.statusBarHeight : 34) + 12,
				bottomTab: 'parcels', // 默认落点「快递」，与 SchedR 一致
				idPlatform: 'taobao',
				minePlatform: 'taobao',
				idPlatforms: [
					{ id: 'pdd', name: '拼多多' },
					{ id: 'taobao', name: '淘宝' },
					{ id: 'jd', name: '京东' },
					{ id: 'sf', name: '顺丰' }
				],
				codeDisplayType: 'barcode',
				qrSize: 200,
				barcodeW: 296,
				barcodeH: 118,
				fsBarcodeW: 156,
				fsBarcodeH: 480,

				tbCred: null,
				tbIdCode: null,
				tbIdError: '',
				tbRemainSec: 0,
				pddCred: null,
				pddIdCode: null,
				pddIdError: '',
				pddRemainSec: 0,
				showPddQrModal: false,
				pddQrInfo: null,
				pddQrStatusText: '',
				pddVerifyStage: 'qr',
				pddVerifyCtx: null, // { ticket, secretKey, vat, salt, orderNum }
				pddQuiz: null,
				pddQuizSelected: [],
				pddVerifySmsCode: '',
				pddVerifyBusy: false,
				_pddQrPollTimer: null,
				isLoadingIdCode: false,

				sfCred: null,
				sfStaticSeg: '',
				sfIdCode: null,
				sfInput: '',
				jdCred: null,
				jdIdCode: null,
				jdIdError: '',
				jdRemainSec: 0,
				jdCookieInput: '',
				autoSmsEnabled: true,
				_autoSmsDone: false,
				_tickTimer: null,
				_sfTickCount: 0,
				_lastTapAt: 0,

				platforms: EXPRESS_PLATFORMS,
				parcels: [],
				parcelFilter: 'pending',
				searchText: '',
				isSyncing: false,
				syncErrors: [],
				lastSyncAt: 0,
				_lastPlatformSyncAt: 0,

				fullscreenCodeObj: null,
				showAllPlatformsModal: false,
				savedBrightness: null,

				showAddModal: false,
				addMode: 'paste',
				pasteText: '',
				manualCode: '',
				manualStation: '',
				tabEnterClass: '',
				_tabEnterTimer: null
			};
		},
		computed: {
			dockIcons() {
				const enc = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
				return {
					idcode: enc('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3.8" y="3.8" width="6.6" height="6.6" rx="1.6" stroke="#64748B" stroke-width="1.85"/><rect x="13.6" y="3.8" width="6.6" height="6.6" rx="1.6" stroke="#64748B" stroke-width="1.85"/><rect x="3.8" y="13.6" width="6.6" height="6.6" rx="1.6" stroke="#64748B" stroke-width="1.85"/><path d="M14 14H16.5V16.5H14V14ZM18 14H20.2V16.5H18V14ZM14 18H16.5V20.2H14V18ZM17.8 18H20.2V20.2H17.8V18Z" fill="#64748B"/></svg>'),
					idcodeActive: enc('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3.6" y="3.6" width="7" height="7" rx="2" fill="#184A8C"/><rect x="5.8" y="5.8" width="2.6" height="2.6" rx="0.6" fill="#FFFFFF"/><rect x="13.4" y="3.6" width="7" height="7" rx="2" fill="#184A8C"/><rect x="15.6" y="5.8" width="2.6" height="2.6" rx="0.6" fill="#FFFFFF"/><rect x="3.6" y="13.4" width="7" height="7" rx="2" fill="#184A8C"/><rect x="5.8" y="15.6" width="2.6" height="2.6" rx="0.6" fill="#FFFFFF"/><rect x="13.6" y="13.6" width="2.9" height="2.9" rx="0.7" fill="#184A8C"/><rect x="17.5" y="13.6" width="2.9" height="2.9" rx="0.7" fill="#60A5FA"/><rect x="13.6" y="17.5" width="2.9" height="2.9" rx="0.7" fill="#60A5FA"/><rect x="17.5" y="17.5" width="2.9" height="2.9" rx="0.7" fill="#184A8C"/></svg>'),
					parcels: enc('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 3.6L19.6 7.5V16.5L12 20.4L4.4 16.5V7.5L12 3.6Z" stroke="#64748B" stroke-width="1.85" stroke-linejoin="round"/><path d="M4.6 7.7L12 11.6L19.4 7.7M12 11.6V20.1M8.2 5.6L15.7 9.5" stroke="#64748B" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
					parcelsActive: enc('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 3.3L19.9 7.35V16.65L12 20.7L4.1 16.65V7.35L12 3.3Z" fill="#184A8C"/><path d="M4.2 7.5L12 11.55L19.8 7.5" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 11.55V20.6" stroke="#FFFFFF" stroke-width="1.7"/><path d="M8.1 5.35L15.9 9.4" stroke="#BFDBFE" stroke-width="1.7" stroke-linecap="round"/></svg>'),
					mine: enc('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8.4" r="3.6" stroke="#64748B" stroke-width="1.85"/><path d="M5.2 19.2C5.9 15.8 8.6 14 12 14C15.4 14 18.1 15.8 18.8 19.2" stroke="#64748B" stroke-width="1.85" stroke-linecap="round"/></svg>'),
					mineActive: enc('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8.2" r="4.1" fill="#184A8C"/><path d="M4.6 19.6C4.9 15.8 8 13.7 12 13.7C16 13.7 19.1 15.8 19.4 19.6C19.45 20.1 19.05 20.5 18.55 20.5H5.45C4.95 20.5 4.55 20.1 4.6 19.6Z" fill="#184A8C"/></svg>')
				};
			},
			expressTabs() {
				const ic = this.dockIcons;
				return [
					{ key: 'idcode', label: '身份码', svg: ic.idcode, activeSvg: ic.idcodeActive, badge: 0 },
					{ key: 'parcels', label: '快递', svg: ic.parcels, activeSvg: ic.parcelsActive, badge: this.pendingList.length },
					{ key: 'mine', label: '我的', svg: ic.mine, activeSvg: ic.mineActive, badge: 0 }
				];
			},
			hasAnyPlatformCred() {
				return !!(this.tbCred || this.pddCred || this.sfCred || this.jdCred);
			},
			pendingList() {
				return this.parcels.filter((p) => (p.status || (p.picked ? 'picked' : 'wait')) === 'wait');
			},
			transitList() {
				return this.parcels.filter((p) => p.status === 'transit');
			},
			pickedList() {
				return this.parcels.filter((p) => p.status === 'picked' || p.picked);
			},
			looksLikeSms() {
				const s = String(this.searchText || '');
				return s.length >= 12 && /取件|驿站|快递|丰巢|菜鸟|多多/.test(s);
			},
			filteredParcels() {
				const base = this.parcelFilter === 'picked'
					? this.pickedList
					: (this.parcelFilter === 'transit' ? this.transitList : this.pendingList);
				const kw = String(this.searchText || '').trim().toLowerCase();
				if (!kw || this.looksLikeSms) return base;
				return base.filter((p) =>
					String(p.code || '').toLowerCase().includes(kw) ||
					String(p.trackingNo || '').toLowerCase().includes(kw) ||
					String(p.station || '').toLowerCase().includes(kw) ||
					String(p.carrier || '').toLowerCase().includes(kw) ||
					String(p.summary || '').toLowerCase().includes(kw) ||
					String(p.rawBody || '').toLowerCase().includes(kw)
				);
			},
			groupedParcels() {
				const map = new Map();
				this.filteredParcels.forEach((item) => {
					const st = item.station || '校园驿站';
					if (!map.has(st)) map.set(st, []);
					map.get(st).push(item);
				});
				return Array.from(map.entries()).map(([station, items]) => ({ station, items }));
			}
		},
		onShow() {
			this.parcels = loadExpressParcels();
			this.lastSyncAt = getLastSmsSyncTime();
			this.tbCred = getTaobaoCred();
			this.pddCred = getPddCred();
			this.sfCred = getSfCred();
			this.sfStaticSeg = getSfStaticSeg();
			this.jdCred = getJdCred();
			try {
				const v = uni.getStorageSync('hz_express_auto_sms_v1');
				this.autoSmsEnabled = v === '' || v === null || v === undefined ? true : !!v;
			} catch (e) {}
			this.startTicker();
			if (this.bottomTab === 'idcode') {
				this.boostBrightness();
				this.renderActiveIdPlatform();
			} else if (this.bottomTab === 'parcels') {
				setTimeout(() => {
					this.handleSyncAll(false);
				}, 350);
			}
		},
		onHide() {
			this.stopTicker();
			this.restoreBrightness();
		},
		onUnload() {
			this.stopTicker();
			this.stopPddQrPoll();
			this.restoreBrightness();
		},
		methods: {
			goBack() {
				uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) });
			},

			switchBottomTab(tab) {
				if (this.bottomTab === tab) return;
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				if (this._tabEnterTimer) clearTimeout(this._tabEnterTimer);
				this.bottomTab = tab;
				this.tabEnterClass = 'hz-tab-enter-right';
				this._tabEnterTimer = setTimeout(() => { this.tabEnterClass = ''; }, 260);
				if (tab === 'idcode') {
					this.boostBrightness();
					this.$nextTick(() => this.renderActiveIdPlatform());
				} else {
					this.restoreBrightness();
					if (tab === 'parcels') {
						this.handleSyncAll(false);
					}
				}
			},

			selectIdPlatform(plat) {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				this.idPlatform = plat;
				this.$nextTick(() => this.renderActiveIdPlatform());
			},

			goMinePlatform(plat) {
				this.minePlatform = plat;
				this.bottomTab = 'mine';
				this.restoreBrightness();
			},

			formatCodeDisplay(code) {
				return String(code || '').replace(/(.{4})/g, '$1 ').trim();
			},

			formatCountdown(sec) {
				const s = Math.max(0, Number(sec) || 0);
				const m = Math.floor(s / 60);
				const r = String(s % 60).padStart(2, '0');
				return `${m}:${r}`;
			},

			formatShortTime(ms) {
				if (!ms) return '';
				const d = new Date(Number(ms));
				const mo = String(d.getMonth() + 1).padStart(2, '0');
				const dy = String(d.getDate()).padStart(2, '0');
				const hh = String(d.getHours()).padStart(2, '0');
				const mm = String(d.getMinutes()).padStart(2, '0');
				return `${mo}-${dy} ${hh}:${mm}`;
			},

			badgeChar(item) {
				if (item.platform === 'pdd' || /多多/.test(item.station || '')) return '拼';
				if (item.platform === 'taobao' || item.platform === 'cainiao' || /菜鸟|淘宝/.test(item.station || '')) return '淘';
				if (item.platform === 'jd' || /京东/.test(item.carrier || '')) return '京';
				if (/顺丰/.test(item.carrier || '')) return '顺';
				return '快';
			},

			badgeStyleClass(item) {
				const ch = this.badgeChar(item);
				if (ch === '拼' || ch === '京') return 'sq-red';
				if (ch === '淘') return 'sq-orange';
				if (ch === '顺') return 'sq-dark';
				return 'sq-blue';
			},

			drawActiveIdentityCode(codeStr) {
				if (!codeStr) return;
				this.$nextTick(() => {
					setTimeout(() => {
						if (this.codeDisplayType === 'barcode') {
							drawBarcode128OnCanvas('expressIdBarcode', codeStr, this.barcodeW, this.barcodeH, this);
						} else {
							drawQrOnCanvas('expressIdQr', codeStr, this.qrSize, this);
						}
					}, 40);
				});
			},

			toggleCodeDisplayType() {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				this.codeDisplayType = this.codeDisplayType === 'barcode' ? 'qr' : 'barcode';
				const codeStr = this.idPlatform === 'taobao'
					? (this.tbIdCode && this.tbIdCode.code)
					: this.idPlatform === 'pdd'
						? (this.pddIdCode && this.pddIdCode.code)
						: this.idPlatform === 'jd'
							? (this.jdIdCode && this.jdIdCode.code)
							: (this.sfIdCode && this.sfIdCode.code);
				if (codeStr) this.drawActiveIdentityCode(codeStr);
			},

			onBarcodeCardTap() {
				const now = Date.now();
				if (now - this._lastTapAt < 320) {
					this._lastTapAt = 0;
					this.openFullscreenCode();
					return;
				}
				this._lastTapAt = now;
				this.refreshCurrentIdCode();
			},

			renderActiveIdPlatform() {
				if (this.idPlatform === 'taobao' && this.tbCred) {
					if (this.tbIdCode && this.tbIdCode.expireAt > Date.now() + 10000) {
						this.drawActiveIdentityCode(this.tbIdCode.code);
					} else {
						this.loadTaobaoIdCode(false);
					}
				} else if (this.idPlatform === 'pdd' && this.pddCred) {
					if (this.pddIdCode && this.pddIdCode.expireAt > Date.now() + 10000) {
						this.drawActiveIdentityCode(this.pddIdCode.code);
					} else {
						this.loadPddIdCode(false);
					}
				} else if (this.idPlatform === 'jd' && this.jdCred) {
					if (this.jdIdCode && this.jdIdCode.expireAt > Date.now() + 10000) {
						this.drawActiveIdentityCode(this.jdIdCode.code);
					} else {
						this.loadJdIdCode(false);
					}
				} else if (this.idPlatform === 'sf' && this.sfStaticSeg) {
					this.refreshSfLocalCode();
				}
			},

			refreshCurrentIdCode() {
				if (this.idPlatform === 'taobao') {
					if (this.tbCred) this.loadTaobaoIdCode(true);
				} else if (this.idPlatform === 'pdd') {
					if (this.pddCred) this.loadPddIdCode(true);
				} else if (this.idPlatform === 'jd') {
					if (this.jdCred) this.loadJdIdCode(true);
				} else if (this.idPlatform === 'sf') {
					if (this.sfStaticSeg) this.refreshSfLocalCode();
				}
			},

			startTicker() {
				this.stopTicker();
				this._tickTimer = setInterval(() => {
					if (this.bottomTab !== 'idcode') return;
					if (this.idPlatform === 'taobao' && this.tbIdCode && this.tbIdCode.expireAt) {
						const rem = Math.max(0, Math.ceil((this.tbIdCode.expireAt - Date.now()) / 1000));
						this.tbRemainSec = rem;
						if (rem === 0 && !this.isLoadingIdCode && this.tbCred) {
							this.loadTaobaoIdCode(false);
						}
					}
					if (this.idPlatform === 'pdd' && this.pddIdCode && this.pddIdCode.expireAt) {
						const rem = Math.max(0, Math.ceil((this.pddIdCode.expireAt - Date.now()) / 1000));
						this.pddRemainSec = rem;
						if (rem === 0 && !this.isLoadingIdCode && this.pddCred) {
							this.loadPddIdCode(false);
						}
					}
					if (this.idPlatform === 'jd' && this.jdIdCode && this.jdIdCode.expireAt) {
						const rem = Math.max(0, Math.ceil((this.jdIdCode.expireAt - Date.now()) / 1000));
						this.jdRemainSec = rem;
						if (rem === 0 && !this.isLoadingIdCode && this.jdCred) {
							this.loadJdIdCode(false);
						}
					}
					if (this.idPlatform === 'sf' && this.sfStaticSeg) {
						this._sfTickCount += 1;
						if (this._sfTickCount % 5 === 0) this.refreshSfLocalCode();
					}
				}, 1000);
			},

			stopTicker() {
				if (this._tickTimer) {
					clearInterval(this._tickTimer);
					this._tickTimer = null;
				}
			},

			openFullscreenCode() {
				let code = '';
				let title = '';
				let sub = '';
				if (this.idPlatform === 'taobao' && this.tbIdCode && this.tbIdCode.code) {
					code = this.tbIdCode.code;
					title = '淘宝 · 菜鸟身份码';
					sub = '出示给驿站扫码枪核验';
				} else if (this.idPlatform === 'pdd' && this.pddIdCode && this.pddIdCode.code) {
					code = this.pddIdCode.code;
					title = '拼多多 · 多多驿站身份码';
					sub = '出示给驿站扫码枪核验';
				} else if (this.idPlatform === 'jd' && this.jdIdCode && this.jdIdCode.code) {
					code = this.jdIdCode.code;
					title = '京东快递 · 身份码';
					sub = '出示给驿站扫码枪核验';
				} else if (this.idPlatform === 'sf' && this.sfIdCode && this.sfIdCode.code) {
					code = this.sfIdCode.code;
					title = '顺丰离线身份码';
					sub = '本地实时动态码';
				} else {
					return uni.showToast({ title: '当前平台暂无可全屏出示的条码', icon: 'none' });
				}
				const sys = uni.getSystemInfoSync();
				this.fsBarcodeH = Math.min(540, Math.max(380, Math.round((sys.windowHeight || 720) * 0.66)));
				this.fsBarcodeW = Math.min(180, Math.max(130, Math.round((sys.windowWidth || 360) * 0.42)));
				this.fullscreenCodeObj = { isBarcode: true, code, title, sub };
				this.boostBrightness();
				this.$nextTick(() => {
					setTimeout(() => {
						drawVerticalBarcode128OnCanvas('expressFsBarcode', code, this.fsBarcodeW, this.fsBarcodeH, this);
					}, 60);
				});
			},

			openBigCode(item) {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				const statusText = item.status === 'picked' ? '已签收' : (item.status === 'transit' ? '运输中' : '待取件');
				this.fullscreenCodeObj = {
					isBarcode: false,
					code: item.code || item.trackingNo || statusText,
					missingCode: item.status === 'wait' && !item.code,
					title: item.station || '校园驿站',
					sub: `${item.carrier} · ${statusText} · ${this.formatShortTime(item.dateMs)}`,
					rawBody: [item.summary, item.trackingNo ? `运单号：${item.trackingNo}` : '', item.rawBody && item.rawBody !== item.summary ? item.rawBody : ''].filter(Boolean).join('\n'),
					parcelId: item.id,
					platform: item.platform,
					picked: item.status === 'picked' || item.picked
				};
				this.boostBrightness();
			},

			openTaobaoAppFromParcel() {
				this.closeFullscreenCode();
				openExpressPlatform('taobao');
			},

			closeFullscreenCode() {
				this.fullscreenCodeObj = null;
				if (this.bottomTab !== 'idcode') this.restoreBrightness();
			},

			markFullscreenParcelPicked() {
				if (!this.fullscreenCodeObj || !this.fullscreenCodeObj.parcelId) return;
				this.handleTogglePicked(this.fullscreenCodeObj.parcelId);
				this.closeFullscreenCode();
			},

			async handleTbLogin() {
				try {
					const cred = await openTaobaoWebLogin();
					this.tbCred = cred;
					this.tbIdError = '';
					uni.showToast({ title: '淘宝登录成功', icon: 'success' });
					this.idPlatform = 'taobao';
					this.bottomTab = 'idcode';
					this.boostBrightness();
					await this.loadTaobaoIdCode(true);
					this.handleSyncTaobaoParcels(true);
				} catch (e) {
					if (e && e.message && !e.message.includes('取消')) {
						uni.showToast({ title: e.message, icon: 'none', duration: 2600 });
					}
				}
			},

			handleTbLogout() {
				uni.showModal({
					title: '退出淘宝账号',
					content: '将清除本机保存的淘宝登录态，确认退出吗？',
					success: (res) => {
						if (res.confirm) {
							clearTaobaoCred();
							this.tbCred = null;
							this.tbIdCode = null;
							this.tbRemainSec = 0;
						}
					}
				});
			},

			async loadTaobaoIdCode(showErrorToast = true) {
				if (!this.tbCred || this.isLoadingIdCode) return;
				this.isLoadingIdCode = true;
				this.tbIdError = '';
				try {
					const data = await fetchTaobaoIdentityCode();
					this.tbIdCode = data;
					this.tbRemainSec = Math.max(1, Math.ceil((data.expireAt - Date.now()) / 1000));
					this.drawActiveIdentityCode(data.code);
				} catch (e) {
					this.tbIdError = e.message || '拉取身份码失败';
					if (e && e.needLogin) {
						clearTaobaoCred();
						this.tbCred = null;
						this.tbIdCode = null;
					}
					if (showErrorToast) uni.showToast({ title: this.tbIdError, icon: 'none', duration: 2600 });
				} finally {
					this.isLoadingIdCode = false;
				}
			},

			async handleSyncTaobaoParcels(silent = false) {
				if (!this.tbCred) return;
				try {
					const tbParcels = await fetchTaobaoPendingParcels();
					const { list, addedCount } = mergeParsedParcels(tbParcels);
					this.parcels = list;
					if (!silent) {
						uni.showToast({ title: tbParcels.length ? `同步 ${tbParcels.length} 条菜鸟包裹（新增 ${addedCount}）` : '暂无菜鸟待取包裹', icon: 'none' });
					}
				} catch (e) {
					if (!silent) uni.showToast({ title: e.message || '同步失败', icon: 'none' });
				}
			},

			refreshSfLocalCode() {
				const data = generateSfIdentityCode();
				this.sfIdCode = data;
				if (data && data.code) this.drawActiveIdentityCode(data.code);
			},

			handleScanSfCode() {
				uni.scanCode({
					onlyFromCamera: false,
					success: (res) => {
						try {
							this.sfStaticSeg = saveSfStaticSeg(res.result || '');
							this.idPlatform = 'sf';
							this.bottomTab = 'idcode';
							this.boostBrightness();
							this.refreshSfLocalCode();
							uni.showToast({ title: '顺丰静态段导入成功', icon: 'success' });
						} catch (e) {
							uni.showToast({ title: e.message || '未识别到顺丰身份码', icon: 'none' });
						}
					}
				});
			},

			handleSaveSfInput() {
				try {
					const seg = saveSfStaticSeg(this.sfInput);
					if (!seg) return uni.showToast({ title: '请输入顺丰码或静态段', icon: 'none' });
					this.sfStaticSeg = seg;
					this.sfInput = '';
					this.idPlatform = 'sf';
					this.bottomTab = 'idcode';
					this.boostBrightness();
					this.refreshSfLocalCode();
					uni.showToast({ title: '已保存，离线出码生效', icon: 'success' });
				} catch (e) {
					uni.showToast({ title: e.message, icon: 'none' });
				}
			},

			async handleSfWebLogin() {
				try {
					const res = await openSfWebLogin();
					this.sfCred = res.cred || getSfCred();
					if (res.staticSeg) {
						this.sfStaticSeg = res.staticSeg;
						uni.showToast({ title: '顺丰登录成功，永久身份码已就绪', icon: 'success' });
						this.idPlatform = 'sf';
						this.bottomTab = 'idcode';
						this.boostBrightness();
						this.refreshSfLocalCode();
					} else {
						uni.showToast({ title: res.warn || '顺丰已登录，但未拉到身份码，可扫码导入兜底', icon: 'none', duration: 2800 });
					}
					try {
						const sfParcels = await fetchSfPendingParcels();
						if (sfParcels.length) {
							const m = mergeParsedParcels(sfParcels);
							this.parcels = m.list;
						}
					} catch (e) {}
				} catch (e) {
					if (e && e.message && !e.message.includes('取消')) {
						uni.showToast({ title: e.message, icon: 'none', duration: 2600 });
					}
				}
			},

			handleClearSf() {
				uni.showModal({
					title: '退出顺丰账号',
					content: '将清除本机保存的顺丰登录态与身份码静态段，确认退出吗？',
					success: (res) => {
						if (res.confirm) {
							clearSfAll();
							this.sfCred = null;
							this.sfStaticSeg = '';
							this.sfIdCode = null;
						}
					}
				});
			},

			async handleJdWebLogin() {
				try {
					const cred = await openJdWebLogin();
					this.jdCred = cred;
					this.jdIdError = '';
					uni.showToast({ title: '京东登录成功', icon: 'success' });
					this.idPlatform = 'jd';
					this.bottomTab = 'idcode';
					this.boostBrightness();
					await this.loadJdIdCode(true);
				} catch (e) {
					if (e && e.message && !e.message.includes('取消')) {
						uni.showToast({ title: e.message, icon: 'none', duration: 2600 });
					}
				}
			},

			async handleSaveJdManual() {
				try {
					const cred = saveJdManualCookie(this.jdCookieInput);
					this.jdCred = cred;
					this.jdCookieInput = '';
					this.jdIdError = '';
					uni.showToast({ title: '京东凭据已保存', icon: 'success' });
					this.idPlatform = 'jd';
					this.bottomTab = 'idcode';
					this.boostBrightness();
					await this.loadJdIdCode(true);
				} catch (e) {
					uni.showToast({ title: e.message || '保存失败', icon: 'none', duration: 2600 });
				}
			},

			handleJdLogout() {
				uni.showModal({
					title: '退出京东账号',
					content: '将清除本机保存的京东登录态，确认退出吗？',
					success: (res) => {
						if (res.confirm) {
							clearJdCred();
							this.jdCred = null;
							this.jdIdCode = null;
							this.jdRemainSec = 0;
						}
					}
				});
			},

			async loadJdIdCode(showErrorToast = true) {
				if (!this.jdCred || this.isLoadingIdCode) return;
				this.isLoadingIdCode = true;
				this.jdIdError = '';
				try {
					const data = await fetchJdIdentityCode();
					this.jdIdCode = data;
					this.jdRemainSec = Math.max(1, Math.ceil((data.expireAt - Date.now()) / 1000));
					this.drawActiveIdentityCode(data.code);
				} catch (e) {
					this.jdIdError = e.message || '拉取京东身份码失败';
					if (e && e.needLogin) {
						clearJdCred();
						this.jdCred = null;
						this.jdIdCode = null;
					}
					if (showErrorToast) uni.showToast({ title: this.jdIdError, icon: 'none', duration: 2600 });
				} finally {
					this.isLoadingIdCode = false;
				}
			},

			stopPddQrPoll() {
				if (this._pddQrPollTimer) {
					clearInterval(this._pddQrPollTimer);
					this._pddQrPollTimer = null;
				}
			},

			closePddQrModal() {
				this.stopPddQrPoll();
				this.showPddQrModal = false;
				this.pddQrInfo = null;
				this.pddQrStatusText = '';
				this.pddVerifyStage = 'qr';
				this.pddVerifyCtx = null;
				this.pddQuiz = null;
				this.pddQuizSelected = [];
				this.pddVerifySmsCode = '';
				this.pddVerifyBusy = false;
			},

			async openPddQrLoginModal() {
				this.stopPddQrPoll();
				this.showPddQrModal = true;
				this.pddVerifyStage = 'qr';
				this.pddVerifyCtx = null;
				this.pddQuiz = null;
				this.pddQuizSelected = [];
				this.pddQrInfo = null;
				this.pddQrStatusText = '正在生成登录二维码...';
				try {
					const info = await pddGenLoginQr();
					if (!this.showPddQrModal) return;
					this.pddQrInfo = info;
					this.pddQrStatusText = '等待拼多多 App 扫码确认...';
					this.$nextTick(() => {
						setTimeout(() => {
							drawQrOnCanvas('pddLoginQr', info.qrContent, 220, this);
						}, 60);
					});
					this.startPddQrPoll(info.secretKey);
				} catch (e) {
					this.pddQrStatusText = e.message || '生成二维码失败';
					uni.showToast({ title: this.pddQrStatusText, icon: 'none', duration: 2600 });
				}
			},

			async finishPddLoginSuccess(cred) {
				this.pddCred = cred;
				this.pddIdError = '';
				this.closePddQrModal();
				uni.showToast({ title: '拼多多登录成功', icon: 'success' });
				this.idPlatform = 'pdd';
				this.bottomTab = 'idcode';
				this.boostBrightness();
				await this.loadPddIdCode(true);
				try {
					const pddParcels = await fetchPddPendingParcels();
					if (pddParcels.length) {
						const m = mergeParsedParcels(pddParcels);
						this.parcels = m.list;
					}
				} catch (e) {}
			},

			startPddQrPoll(secretKey) {
				this.stopPddQrPoll();
				let busy = false;
				this._pddQrPollTimer = setInterval(async () => {
					if (busy || !this.showPddQrModal || this.pddVerifyStage !== 'qr') return;
					busy = true;
					try {
						const ck = await pddCheckLoginQr(secretKey);
						if (!this.showPddQrModal) return;
						if (ck.status === 'expired') {
							this.pddQrStatusText = '二维码已过期，正在自动刷新...';
							this.openPddQrLoginModal();
							return;
						}
						if (ck.status === 'ticket' && ck.ticket) {
							this.stopPddQrPoll();
							this.pddQrStatusText = '扫码成功，正在换取登录态...';
							const auth = await pddAuthTicket(ck.ticket, secretKey);
							if (auth.ok && auth.cred) {
								await this.finishPddLoginSuccess(auth.cred);
							} else if (auth.needVerify && auth.verifyAuthToken) {
								this.pddQrStatusText = '触发安全验证，正在加载验证题...';
								try {
									const ch = await pddStartVerifyChallenge(auth.verifyAuthToken);
									this.pddVerifyCtx = {
										ticket: ck.ticket,
										secretKey,
										vat: auth.verifyAuthToken,
										salt: ch.salt,
										orderNum: 1
									};
									if (ch.type === 101 && ch.quiz) {
										this.pddQuiz = ch.quiz;
										this.pddQuizSelected = [];
										this.pddVerifyStage = 'quiz';
									} else if (ch.type === 1 || ch.type === 2 || ch.type === 3) {
										this.pddVerifySmsCode = '';
										this.pddVerifyStage = 'sms';
									} else {
										this.closePddQrModal();
										uni.showToast({ title: `安全验证类型(${ch.type})暂不支持，转手机网页登录`, icon: 'none', duration: 2800 });
										this.handlePddLogin();
									}
								} catch (ve) {
									this.closePddQrModal();
									uni.showToast({ title: ve.message || '加载安全验证失败', icon: 'none', duration: 2800 });
								}
							}
						}
					} catch (e) {
						if (e && e.message) this.pddQrStatusText = e.message;
					} finally {
						busy = false;
					}
				}, 3000);
			},

			toggleQuizOption(key) {
				if (!this.pddQuiz || this.pddVerifyBusy) return;
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				const maxCnt = this.pddQuiz.correctAnswerCnt || 1;
				if (maxCnt === 1) {
					this.pddQuizSelected = [key];
					return;
				}
				const idx = this.pddQuizSelected.indexOf(key);
				if (idx >= 0) {
					this.pddQuizSelected.splice(idx, 1);
				} else if (this.pddQuizSelected.length < maxCnt) {
					this.pddQuizSelected.push(key);
				}
			},

			async submitPddQuiz() {
				if (!this.pddQuiz || !this.pddVerifyCtx || this.pddVerifyBusy) return;
				if (this.pddQuizSelected.length !== this.pddQuiz.correctAnswerCnt) {
					return uni.showToast({ title: `请选择 ${this.pddQuiz.correctAnswerCnt} 项答案`, icon: 'none' });
				}
				this.pddVerifyBusy = true;
				try {
					const ctx = this.pddVerifyCtx;
					const code = await pddSubmitQuizAnswer(
						ctx.vat,
						ctx.salt,
						this.pddQuiz.questionId,
						this.pddQuizSelected,
						ctx.orderNum
					);
					ctx.orderNum += 1;
					if (code === 0) {
						const res = await pddAuthTicket(ctx.ticket, ctx.secretKey, ctx.vat, 1);
						if (res.ok && res.cred) {
							await this.finishPddLoginSuccess(res.cred);
						} else {
							throw new Error('验证通过但换取登录态失败，请重试');
						}
					} else if (code === 3002) {
						uni.showToast({ title: '答案不对，已为你换下一题', icon: 'none' });
						this.pddQuiz = await pddFetchQuizQuestion(ctx.vat, ctx.salt);
						this.pddQuizSelected = [];
					} else {
						uni.showToast({ title: `验证未通过 (${code})，请重试`, icon: 'none' });
						this.pddQuiz = await pddFetchQuizQuestion(ctx.vat, ctx.salt);
						this.pddQuizSelected = [];
					}
				} catch (e) {
					uni.showToast({ title: e.message || '提交验证失败', icon: 'none', duration: 2600 });
				} finally {
					this.pddVerifyBusy = false;
				}
			},

			async submitPddVerifySms() {
				if (!this.pddVerifyCtx || this.pddVerifyBusy) return;
				const sms = String(this.pddVerifySmsCode || '').trim();
				if (sms.length < 4) return uni.showToast({ title: '请输入短信验证码', icon: 'none' });
				this.pddVerifyBusy = true;
				try {
					const ctx = this.pddVerifyCtx;
					const ok = await pddSubmitVerifySms(ctx.vat, ctx.salt, sms);
					if (!ok) {
						return uni.showToast({ title: '验证码错误，请重试', icon: 'none' });
					}
					const res = await pddAuthTicket(ctx.ticket, ctx.secretKey, ctx.vat, 1);
					if (res.ok && res.cred) {
						await this.finishPddLoginSuccess(res.cred);
					} else {
						throw new Error('换取登录态失败');
					}
				} catch (e) {
					uni.showToast({ title: e.message || '短信验证失败', icon: 'none', duration: 2600 });
				} finally {
					this.pddVerifyBusy = false;
				}
			},

			savePddQrToAlbum() {
				if (!this.pddQrInfo || !this.pddQrInfo.qrContent) {
					return uni.showToast({ title: '二维码尚未生成', icon: 'none' });
				}
				uni.canvasToTempFilePath({
					canvasId: 'pddLoginQr',
					width: 220,
					height: 220,
					destWidth: 660,
					destHeight: 660,
					fileType: 'png',
					success: (res) => {
						uni.saveImageToPhotosAlbum({
							filePath: res.tempFilePath,
							success: () => {
								uni.showToast({ title: '已保存到相册，去拼多多扫一扫相册即可', icon: 'none', duration: 2800 });
							},
							fail: () => {
								uni.showToast({ title: '保存失败，请检查相册权限', icon: 'none' });
							}
						});
					},
					fail: () => {
						uni.showToast({ title: '导出二维码失败', icon: 'none' });
					}
				}, this);
			},

			async handlePddLogin() {
				try {
					const cred = await openPddWebLogin();
					this.pddCred = cred;
					this.pddIdError = '';
					uni.showToast({ title: '拼多多登录成功', icon: 'success' });
					this.idPlatform = 'pdd';
					this.bottomTab = 'idcode';
					this.boostBrightness();
					await this.loadPddIdCode(true);
				} catch (e) {
					if (e && e.message && !e.message.includes('取消')) {
						uni.showToast({ title: e.message, icon: 'none', duration: 2600 });
					}
				}
			},

			handlePddLogout() {
				uni.showModal({
					title: '退出拼多多账号',
					content: '将清除本机保存的拼多多登录态，确认退出吗？',
					success: (res) => {
						if (res.confirm) {
							clearPddCred();
							this.pddCred = null;
							this.pddIdCode = null;
							this.pddRemainSec = 0;
						}
					}
				});
			},

			async loadPddIdCode(showErrorToast = true) {
				if (!this.pddCred || this.isLoadingIdCode) return;
				this.isLoadingIdCode = true;
				this.pddIdError = '';
				try {
					const data = await fetchPddIdentityCode();
					this.pddIdCode = data;
					this.pddRemainSec = Math.max(1, Math.ceil((data.expireAt - Date.now()) / 1000));
					this.drawActiveIdentityCode(data.code);
				} catch (e) {
					this.pddIdError = e.message || '拉取拼多多身份码失败';
					if (e && e.needLogin) {
						clearPddCred();
						this.pddCred = null;
						this.pddIdCode = null;
					}
					if (showErrorToast) uni.showToast({ title: this.pddIdError, icon: 'none', duration: 2600 });
				} finally {
					this.isLoadingIdCode = false;
				}
			},

			handleOpenPddWeb() {
				openPddInAppIdCode();
			},

			openPlatform(id) {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				openExpressPlatform(id);
			},

			jumpToParcelIdCode(plat) {
				if (plat === 'taobao' || plat === 'cainiao') {
					this.idPlatform = 'taobao';
				} else if (plat === 'pdd') {
					this.idPlatform = 'pdd';
				} else if (plat === 'jd') {
					this.idPlatform = 'jd';
				} else if (plat === 'sf') {
					this.idPlatform = 'sf';
				}
				this.bottomTab = 'idcode';
				this.boostBrightness();
				this.$nextTick(() => this.renderActiveIdPlatform());
			},

			toggleAutoSms(e) {
				const enabled = !!(e && e.detail && e.detail.value);
				this.autoSmsEnabled = enabled;
				try { uni.setStorageSync('hz_express_auto_sms_v1', enabled); } catch (err) {}
				if (enabled) {
					this.silentAutoSyncSms();
					uni.showToast({ title: '已开启进入自动读取近3天短信', icon: 'none' });
				}
			},

			async silentAutoSyncSms() {
				if (this.isSyncing) return;
				try {
					const { parcels } = await readRecentPickupSms(7);
					const m = mergeParsedParcels(parcels);
					this.parcels = m.list;
					this.lastSyncAt = Date.now();
					if (m.addedCount > 0) {
						uni.showToast({ title: `自动识别 ${m.addedCount} 条新取件码`, icon: 'none' });
					}
				} catch (e) {}
			},

			handleSearchOrParse() {
				const s = String(this.searchText || '').trim();
				if (!s) return this.handleSyncAll();
				if (this.looksLikeSms) {
					const parsed = parsePickupFromText(s);
					if (parsed.length) {
						const { list, addedCount } = mergeParsedParcels(parsed);
						this.parcels = list;
						this.searchText = '';
						this.parcelFilter = 'pending';
						uni.showToast({ title: addedCount > 0 ? `已识别添加 ${addedCount} 条取件码` : '该取件码已在列表中', icon: 'none' });
						return;
					}
				}
				uni.showToast({ title: `筛选结果：${this.filteredParcels.length} 条`, icon: 'none' });
			},

			handleSyncErrFix(errItem) {
				if (errItem && errItem.platform) {
					this.goMinePlatform(errItem.platform);
				} else {
					this.handleSyncAll(true);
				}
			},

			async handleCheckAllStatus() {
				await this.handleSyncAll(true);
				if (this.tbCred) await this.loadTaobaoIdCode(false);
				if (this.pddCred) await this.loadPddIdCode(false);
				if (this.jdCred) await this.loadJdIdCode(false);
			},

			async handleSyncAll(force = true) {
				if (this.isSyncing) return;
				const now = Date.now();
				if (!force && now - this._lastPlatformSyncAt < 30000) return;
				this._lastPlatformSyncAt = now;

				if (force) {
					try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				}
				this.isSyncing = true;
				this.syncErrors = [];
				let added = 0;
				const errs = [];
				const tasks = [];

				// 1. 本地近7天短信（自动模式仅在开关开启时读取；手动点刷新也读取）
				if (this.autoSmsEnabled || force) {
					tasks.push((async () => {
						try {
							const { parcels } = await readRecentPickupSms(7);
							const m = mergeParsedParcels(parcels);
							this.parcels = m.list;
							added += m.addedCount;
							this.lastSyncAt = Date.now();
						} catch (e) {
							if (force && !this.tbCred && !this.pddCred && !this.sfCred) {
								errs.push({ platform: '', text: e.message || '读取短信失败' });
							}
						}
					})());
				}

				// 2. 淘宝 / 菜鸟（待取件 + 已签收）
				if (this.tbCred) {
					tasks.push((async () => {
						try {
							const tbParcels = await fetchTaobaoPendingParcels();
							const m = mergeParsedParcels(tbParcels);
							this.parcels = m.list;
							added += m.addedCount;
						} catch (e) {
							errs.push({ platform: 'taobao', text: `淘宝：${e.needLogin ? '登录态失效' : (e.message || '同步失败')}` });
						}
					})());
				}

				// 3. 拼多多（快递助手全状态 + 多多驿站在架实况）
				if (this.pddCred) {
					tasks.push((async () => {
						try {
							const pddParcels = await fetchPddPendingParcels();
							const m = mergeParsedParcels(pddParcels);
							this.parcels = m.list;
							added += m.addedCount;
						} catch (e) {
							errs.push({ platform: 'pdd', text: `拼多多：${e.needLogin ? '登录态失效' : (e.message || '同步失败')}` });
						}
					})());
				}

				// 4. 顺丰（MIMP 校园待取件 + 丰巢柜）
				if (this.sfCred) {
					tasks.push((async () => {
						try {
							const sfParcels = await fetchSfPendingParcels();
							const m = mergeParsedParcels(sfParcels);
							this.parcels = m.list;
							added += m.addedCount;
						} catch (e) {
							errs.push({ platform: 'sf', text: `顺丰：${e.needLogin ? '登录态失效' : (e.message || '同步失败')}` });
						}
					})());
				}

				await Promise.all(tasks);
				this.syncErrors = errs;
				this.isSyncing = false;

				if (force) {
					if (added > 0) {
						uni.showToast({ title: `新同步 ${added} 条包裹动态`, icon: 'none' });
					} else if (errs.length > 0 && this.parcels.length === 0) {
						uni.showToast({ title: errs[0].text, icon: 'none', duration: 2400 });
					} else {
						uni.showToast({ title: '全部平台包裹已是最新', icon: 'none' });
					}
				}
			},

			pasteFromClipboardQuick() {
				uni.getClipboardData({
					success: (res) => {
						const text = String(res.data || '').trim();
						if (!text) return uni.showToast({ title: '剪贴板为空', icon: 'none' });
						const parsed = parsePickupFromText(text);
						if (!parsed.length) {
							this.pasteText = text;
							this.addMode = 'paste';
							this.showAddModal = true;
							return;
						}
						const { list, addedCount } = mergeParsedParcels(parsed);
						this.parcels = list;
						this.parcelFilter = 'pending';
						uni.showToast({ title: addedCount > 0 ? `已添加 ${addedCount} 条取件码` : '已在列表中', icon: 'none' });
					}
				});
			},

			openStationOnMap(stationName) {
				const q = String(stationName || '快递驿站').trim();
				uni.navigateTo({
					url: `/pages/campus-map/campus-map?poiId=express_station&query=${encodeURIComponent(q)}&from=${encodeURIComponent('快递取件')}`
				});
			},
			openAddModal() {
				this.pasteText = '';
				this.manualCode = '';
				this.manualStation = '';
				this.showAddModal = true;
			},

			fillFromClipboard() {
				uni.getClipboardData({
					success: (res) => {
						this.pasteText = String(res.data || '').trim();
					}
				});
			},

			confirmPasteParse() {
				const parsed = parsePickupFromText(this.pasteText);
				if (!parsed.length) return uni.showToast({ title: '未识别到取件码，请切到手动录入', icon: 'none' });
				const { list, addedCount } = mergeParsedParcels(parsed);
				this.parcels = list;
				this.showAddModal = false;
				this.parcelFilter = 'pending';
				uni.showToast({ title: addedCount > 0 ? `已添加 ${addedCount} 条` : '已在列表中', icon: 'none' });
			},

			confirmManualAdd() {
				const code = String(this.manualCode || '').trim();
				if (!code) return uni.showToast({ title: '请输入取件码', icon: 'none' });
				const station = String(this.manualStation || '').trim() || '校园驿站';
				const item = {
					id: `exp_manual_${code.toUpperCase()}_${Date.now()}`,
					code,
					station,
					carrier: '手动录入',
					platform: /菜鸟|淘宝/.test(station) ? 'taobao' : (/多多/.test(station) ? 'pdd' : ''),
					rawBody: '',
					dateMs: Date.now(),
					source: 'manual',
					picked: false,
					pickedAt: 0
				};
				const { list } = mergeParsedParcels([item]);
				this.parcels = list;
				this.showAddModal = false;
				this.parcelFilter = 'pending';
				uni.showToast({ title: '已添加', icon: 'success' });
			},

			handleTogglePicked(id) {
				try { uni.vibrateShort({ type: 'light' }); } catch (e) {}
				this.parcels = toggleParcelPicked(id);
			},

			handleClearPicked() {
				uni.showModal({
					title: '清空已签收',
					content: '确定清空全部已取出的记录吗？',
					success: (res) => {
						if (res.confirm) this.parcels = clearPickedParcels();
					}
				});
			},

			boostBrightness() {
				if (this.savedBrightness !== null) return;
				uni.getScreenBrightness({
					success: (res) => {
						this.savedBrightness = res.value;
						uni.setScreenBrightness({ value: 0.96 });
					}
				});
			},

			restoreBrightness() {
				if (this.savedBrightness !== null) {
					const v = this.savedBrightness;
					this.savedBrightness = null;
					uni.setScreenBrightness({ value: v });
				}
			}
		}
	};
</script>

<style scoped>
	.page {
		min-height: 100vh;
		background-color: #F5F7FA;
		padding: 0 16px 104px;
		box-sizing: border-box;
	}

	.status-spacer {
		height: calc(var(--status-bar-height, 28px) + 10px);
	}

	/* 顶部大标题（完全对齐 SchedR） */
	.page-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 4px 2px 14px;
	}

	.head-left {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.head-left-col {
		display: flex;
		flex-direction: column;
	}

	.head-title-line {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.back-btn {
		width: 30px;
		height: 30px;
		border-radius: 10px;
		background: #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
	}

	.back-ico {
		font-size: 22px;
		line-height: 1;
		color: #0F172A;
		margin-top: -2px;
	}

	.head-title {
		font-size: 26px;
		font-weight: 900;
		color: #0F172A;
		letter-spacing: -0.3px;
	}

	.head-sub {
		margin-top: 4px;
		font-size: 13px;
		color: #64748B;
	}

	.head-icon-btn {
		width: 38px;
		height: 38px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.head-refresh-ico {
		font-size: 24px;
		color: #334155;
		font-weight: 600;
	}

	/* 4 平台分段胶囊条（对齐 SchedR 身份码页） */
	.plat-seg-bar {
		display: flex;
		padding: 4px;
		border-radius: 16px;
		background: #EBEEF5;
		margin-bottom: 18px;
	}

	.plat-seg-item {
		flex: 1;
		height: 38px;
		border-radius: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.plat-seg-item.active {
		background: #FFFFFF;
		box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
	}

	.plat-seg-txt {
		font-size: 13.5px;
		font-weight: 600;
		color: #64748B;
	}

	.plat-seg-item.active .plat-seg-txt {
		font-weight: 800;
		color: #0F172A;
	}

	/* 身份码纯白大卡片 */
	.id-main-card {
		background: #FFFFFF;
		border-radius: 24px;
		padding: 24px 16px 22px;
		box-shadow: 0 8px 28px rgba(15, 23, 42, 0.05);
		display: flex;
		flex-direction: column;
		align-items: center;
		min-height: 270px;
		justify-content: center;
	}

	.id-plat-title-row {
		display: flex;
		align-items: center;
		gap: 7px;
		margin-bottom: 16px;
	}

	.dot-ind {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}

	.id-plat-title {
		font-size: 16px;
		font-weight: 800;
		color: #0F172A;
	}

	.code-render-box {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.barcode-canvas, .qr-canvas {
		display: block;
	}

	.id-code-value {
		margin-top: 14px;
		font-size: 17px;
		font-weight: 800;
		color: #0F172A;
		letter-spacing: 1.5px;
		font-variant-numeric: tabular-nums;
		text-align: center;
		word-break: break-all;
	}

	.id-meta-pills {
		margin-top: 14px;
		display: flex;
		gap: 10px;
		justify-content: center;
		flex-wrap: wrap;
	}

	.id-meta-pill {
		padding: 5px 12px;
		border-radius: 999px;
		background: #F1F5F9;
	}

	.id-meta-pill-txt {
		font-size: 11.5px;
		font-weight: 600;
		color: #475569;
		font-variant-numeric: tabular-nums;
	}

	.id-empty-area {
		padding: 24px 12px;
		text-align: center;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.id-empty-main {
		font-size: 16px;
		font-weight: 700;
		color: #334155;
	}

	.id-empty-sub {
		margin-top: 8px;
		font-size: 13px;
		color: #64748B;
		line-height: 1.5;
	}

	.id-dual-inline {
		margin-top: 16px;
		display: flex;
		gap: 10px;
	}

	.id-go-login-pill {
		margin-top: 16px;
		padding: 9px 22px;
		border-radius: 999px;
		background: #3B5BDB;
	}

	.id-dual-inline .id-go-login-pill {
		margin-top: 0;
	}

	.id-go-login-pill.ghost {
		background: #F1F5F9;
	}

	.id-go-login-txt {
		font-size: 13px;
		font-weight: 700;
		color: #FFFFFF;
	}

	.id-go-login-txt.ghost {
		color: #334155;
	}

	/* 全屏亮码 + 全部平台入口 双按钮 */
	.id-action-row {
		margin-top: 18px;
		display: flex;
		gap: 12px;
	}

	.id-act-btn {
		flex: 1;
		height: 48px;
		border-radius: 16px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.id-act-btn.primary {
		background: #4C5FD5;
	}

	.id-act-btn.purple {
		background: #8B5CF6;
	}

	.id-act-txt {
		font-size: 14px;
		font-weight: 800;
		color: #FFFFFF;
	}

	/* 快递页搜索卡片 */
	.search-card {
		background: #FFFFFF;
		border-radius: 20px;
		padding: 10px;
		display: flex;
		align-items: center;
		gap: 10px;
		border: 1px solid #E8ECF2;
		margin-bottom: 14px;
	}

	.search-input {
		flex: 1;
		height: 40px;
		padding: 0 12px;
		border-radius: 14px;
		border: 1px solid #E2E8F0;
		font-size: 13.5px;
		color: #0F172A;
		background: #FFFFFF;
	}

	.search-btn {
		height: 40px;
		padding: 0 18px;
		border-radius: 14px;
		background: #E2E8F0;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.search-btn-txt {
		font-size: 13.5px;
		font-weight: 700;
		color: #334155;
	}

	/* 三段筛选胶囊 */
	.status-seg-bar {
		display: flex;
		padding: 3px;
		border-radius: 999px;
		background: #E5E7EB;
		margin-bottom: 16px;
	}

	.status-seg-item {
		flex: 1;
		height: 34px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.status-seg-item.active {
		background: #FFFFFF;
		box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
	}

	.status-seg-txt {
		font-size: 13px;
		font-weight: 600;
		color: #64748B;
	}

	.status-seg-item.active .status-seg-txt {
		font-weight: 800;
		color: #0F172A;
	}

	/* 按驿站分组的包裹卡片（1:1 SchedR） */
	.station-groups {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.sg-head {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 10px;
		padding-left: 2px;
	}

	.sg-pin {
		font-size: 12px;
		color: #2563EB;
	}

	.sg-name {
		font-size: 15px;
		font-weight: 800;
		color: #0F172A;
	}

	.sg-map-link {
		margin-left: auto;
		font-size: 12px;
		font-weight: 700;
		color: #184A8C;
	}

	.head-map-link {
		color: #184A8C;
		font-weight: 700;
	}

	.pkg-card {
		background: #FFFFFF;
		border-radius: 20px;
		padding: 15px 16px;
		margin-bottom: 10px;
		border: 1px solid #ECEFF4;
		box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
	}

	.pkg-card.picked {
		opacity: 0.62;
	}

	.pkg-top-row {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.pkg-badge-sq {
		width: 44px;
		height: 44px;
		border-radius: 13px;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.sq-red { background: #FEE2E2; }
	.sq-red .pkg-badge-char, .sq-red .pkg-thumb-tag-txt { color: #DC2626; }
	.sq-orange { background: #FFEDD5; }
	.sq-orange .pkg-badge-char, .sq-orange .pkg-thumb-tag-txt { color: #EA580C; }
	.sq-dark { background: #E2E8F0; }
	.sq-dark .pkg-badge-char, .sq-dark .pkg-thumb-tag-txt { color: #0F172A; }
	.sq-blue { background: #DBEAFE; }
	.sq-blue .pkg-badge-char, .sq-blue .pkg-thumb-tag-txt { color: #2563EB; }

	.pkg-badge-char {
		font-size: 18px;
		font-weight: 900;
	}

	.pkg-mid-info {
		flex: 1;
		min-width: 0;
	}

	.pkg-tag-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.pkg-status-tag {
		padding: 2px 8px;
		border-radius: 999px;
		background: #E8F0FE;
		color: #1D4ED8;
		font-size: 11px;
		font-weight: 700;
	}

	.pkg-status-tag.done {
		background: #F1F5F9;
		color: #64748B;
	}

	.pkg-carrier-txt {
		font-size: 11.5px;
		color: #64748B;
	}

	.pkg-summary {
		display: block;
		margin-top: 4px;
		font-size: 13px;
		color: #334155;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.pkg-bottom-row {
		margin-top: 12px;
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}

	.pkg-time {
		font-size: 12px;
		color: #94A3B8;
		font-variant-numeric: tabular-nums;
	}

	.pkg-code-right {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}

	.pkg-code-big {
		font-size: 22px;
		font-weight: 900;
		color: #1E40AF;
		letter-spacing: 0.5px;
		font-variant-numeric: tabular-nums;
	}

	.pkg-card.picked .pkg-code-big {
		color: #94A3B8;
		text-decoration: line-through;
	}

	.pkg-pick-link {
		font-size: 13px;
		font-weight: 600;
		color: #64748B;
		padding: 2px 4px;
	}

	.clear-row {
		text-align: center;
		padding: 8px 0;
	}

	.clear-link {
		font-size: 12.5px;
		color: #EF4444;
		font-weight: 600;
	}

	/* 快捷工具子面板 */
	.quick-tools-panel {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.qt-card {
		background: #FFFFFF;
		border-radius: 18px;
		padding: 16px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		border: 1px solid #ECEFF4;
	}

	.qt-left {
		flex: 1;
		padding-right: 10px;
	}

	.qt-title {
		display: block;
		font-size: 14.5px;
		font-weight: 800;
		color: #0F172A;
	}

	.qt-desc {
		display: block;
		margin-top: 3px;
		font-size: 12px;
		color: #64748B;
	}

	.qt-go {
		font-size: 13px;
		font-weight: 700;
		color: #2563EB;
	}

	.empty-card {
		background: #FFFFFF;
		border-radius: 22px;
		padding: 36px 20px;
		text-align: center;
	}

	.empty-t {
		display: block;
		font-size: 15.5px;
		font-weight: 800;
		color: #1E293B;
	}

	.empty-d {
		display: block;
		margin-top: 8px;
		font-size: 12.5px;
		color: #64748B;
		line-height: 1.6;
	}

	.empty-btn-row {
		margin-top: 18px;
		display: flex;
		justify-content: center;
		gap: 10px;
	}

	.empty-act-primary {
		padding: 9px 18px;
		border-radius: 999px;
		background: #0F172A;
	}

	.empty-act-primary-txt {
		font-size: 13px;
		font-weight: 700;
		color: #FFFFFF;
	}

	.empty-act-ghost {
		padding: 9px 16px;
		border-radius: 999px;
		background: #F1F5F9;
	}

	.empty-act-ghost-txt {
		font-size: 13px;
		font-weight: 700;
		color: #334155;
	}

	/* 「我的」页（对齐 msq_mine.png） */
	.mine-plat-grid {
		display: flex;
		gap: 8px;
		margin-bottom: 14px;
	}

	.mine-plat-box {
		flex: 1;
		background: #FFFFFF;
		border-radius: 16px;
		padding: 12px 6px;
		display: flex;
		flex-direction: column;
		align-items: center;
		border: 1.5px solid #ECEFF4;
	}

	.mine-plat-box.logged {
		border-color: #22C55E;
	}

	.mine-plat-box.selected {
		background: #EEF2FF;
		border-color: #4C5FD5;
	}

	.mine-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-bottom: 6px;
	}

	.mine-plat-name {
		font-size: 13.5px;
		font-weight: 800;
		color: #0F172A;
	}

	.mine-plat-state {
		margin-top: 3px;
		font-size: 11px;
		color: #94A3B8;
		font-weight: 600;
	}

	.mine-plat-state.ok {
		color: #2563EB;
	}

	.mine-check-btn {
		height: 44px;
		border-radius: 999px;
		background: #FFFFFF;
		border: 1px solid #CBD5E1;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 16px;
	}

	.mine-check-txt {
		font-size: 13.5px;
		font-weight: 700;
		color: #0F172A;
	}

	.mine-form-card {
		background: #FFFFFF;
		border-radius: 22px;
		padding: 20px 18px;
		box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
	}

	.mf-title {
		display: block;
		font-size: 16px;
		font-weight: 900;
		color: #0F172A;
	}

	.mf-desc {
		display: block;
		margin-top: 6px;
		font-size: 12.5px;
		color: #64748B;
		line-height: 1.6;
	}

	.mf-primary-btn {
		margin-top: 16px;
		height: 46px;
		border-radius: 999px;
		background: #4C5FD5;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.mf-primary-txt {
		font-size: 14.5px;
		font-weight: 800;
		color: #FFFFFF;
	}

	.mf-input-row {
		margin-top: 12px;
		display: flex;
		gap: 8px;
	}

	.mf-input {
		flex: 1;
		height: 40px;
		padding: 0 12px;
		border-radius: 12px;
		background: #F8FAFC;
		border: 1px solid #E2E8F0;
		font-size: 13px;
	}

	.mf-save-btn {
		padding: 0 16px;
		height: 40px;
		border-radius: 12px;
		background: #2563EB;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.mf-save-txt {
		font-size: 13px;
		font-weight: 700;
		color: #FFFFFF;
	}

	.mf-sub-row {
		margin-top: 14px;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.mf-sub-link {
		font-size: 13px;
		font-weight: 700;
		color: #2563EB;
	}

	.mf-sub-danger {
		font-size: 12.5px;
		font-weight: 600;
		color: #EF4444;
	}

	/* 底部三栏悬浮胶囊导航（1:1 SchedR） */
	.liquid-dock-wrap {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 0 28px calc(env(safe-area-inset-bottom, 0px) + 14px);
		display: flex;
		justify-content: center;
		align-items: flex-end;
		pointer-events: none;
		z-index: 80;
	}

	.liquid-ambient-fade {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: calc(env(safe-area-inset-bottom, 0px) + 92px);
		background: linear-gradient(
			to top,
			rgba(245, 247, 250, 0.82) 0%,
			rgba(245, 247, 250, 0.34) 52%,
			rgba(245, 247, 250, 0) 100%
		);
		pointer-events: none;
	}

	.floating-dock {
		pointer-events: auto;
		position: relative;
		width: 100%;
		max-width: 304px;
		height: 60px;
		padding: 5px;
		border-radius: 999px;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		background: linear-gradient(
			168deg,
			rgba(255, 255, 255, 0.74) 0%,
			rgba(242, 247, 255, 0.52) 52%,
			rgba(255, 255, 255, 0.66) 100%
		);
		backdrop-filter: blur(28px) saturate(210%) brightness(1.06);
		-webkit-backdrop-filter: blur(28px) saturate(210%) brightness(1.06);
		border: 1px solid rgba(255, 255, 255, 0.88);
		box-shadow:
			0 14px 34px rgba(15, 23, 42, 0.13),
			0 4px 12px rgba(15, 23, 42, 0.06),
			0 0 0 0.5px rgba(15, 23, 42, 0.05),
			inset 0 1.5px 1px rgba(255, 255, 255, 0.98),
			inset 0 -1.5px 3px rgba(15, 23, 42, 0.07);
	}

	.dock-sheen {
		position: absolute;
		top: 1px;
		left: 20px;
		right: 20px;
		height: 18px;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0) 100%);
		pointer-events: none;
		z-index: 1;
	}

	.dock-lens {
		position: absolute;
		top: 5px;
		bottom: 5px;
		left: 5px;
		width: calc((100% - 10px) / 3);
		border-radius: 999px;
		pointer-events: none;
		z-index: 2;
		box-sizing: border-box;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(235, 244, 255, 0.78) 65%, rgba(248, 251, 255, 0.88) 100%);
		border: 1px solid rgba(255, 255, 255, 0.96);
		box-shadow:
			0 4px 14px rgba(24, 74, 140, 0.14),
			0 1px 3px rgba(15, 23, 42, 0.06),
			inset 0 1.5px 1px #FFFFFF,
			inset 0 -1.5px 3px rgba(24, 74, 140, 0.09);
		transition: transform 0.36s cubic-bezier(0.32, 1.38, 0.58, 1);
	}

	.dock-lens-glow {
		position: absolute;
		top: 2px;
		left: 14%;
		right: 14%;
		height: 44%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0) 100%);
	}

	.dock-lens-rim {
		position: absolute;
		bottom: 2px;
		left: 22%;
		right: 22%;
		height: 3px;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(37, 99, 235, 0) 0%, rgba(37, 99, 235, 0.18) 50%, rgba(37, 99, 235, 0) 100%);
	}

	.dock-item {
		position: relative;
		z-index: 3;
		flex: 1;
		height: 50px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		transition: transform 0.2s cubic-bezier(0.32, 1.38, 0.58, 1);
	}

	.dock-item:active {
		transform: scale(0.92);
	}

	.dock-ico-wrap {
		position: relative;
		width: 22px;
		height: 22px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.dock-svg {
		width: 21px;
		height: 21px;
		display: block;
		transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.dock-item.active .dock-svg {
		transform: translateY(-0.5px) scale(1.08);
	}

	.dock-badge {
		position: absolute;
		top: -3px;
		right: -8px;
		min-width: 15px;
		height: 15px;
		padding: 0 3.5px;
		border-radius: 999px;
		background: #EF4444;
		border: 1.5px solid #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
	}

	.dock-badge-txt {
		font-size: 9px;
		font-weight: 800;
		color: #FFFFFF;
		line-height: 1;
	}

	.dock-lbl {
		font-size: 10.5px;
		font-weight: 600;
		color: #64748B;
		line-height: 1.15;
	}

	.dock-item.active .dock-lbl {
		color: #184A8C;
		font-weight: 800;
	}

	/* 纯白全屏 90° 竖向大条码（1:1 对齐用户截图） */
	.fs-pure-white {
		position: fixed;
		inset: 0;
		z-index: 9999;
		background: #FFFFFF;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.fs-vert-code-col {
		position: absolute;
		left: 14px;
		top: 0;
		bottom: 0;
		width: 28px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.fs-vert-code-text {
		font-size: 14px;
		font-weight: 700;
		color: #0F172A;
		letter-spacing: 2px;
		white-space: nowrap;
		transform: rotate(90deg);
		font-variant-numeric: tabular-nums;
	}

	.fs-vert-canvas {
		display: block;
	}

	/* 全屏亮码弹窗 */
	.fs-mask {
		position: fixed;
		inset: 0;
		z-index: 999;
		background: rgba(15, 23, 42, 0.78);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 18px;
	}

	.fs-card {
		width: 100%;
		background: #FFFFFF;
		border-radius: 26px;
		padding: 24px 18px;
	}

	.fs-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.fs-title {
		font-size: 18px;
		font-weight: 900;
		color: #0F172A;
	}

	.fs-close {
		font-size: 18px;
		color: #94A3B8;
		padding: 4px 8px;
	}

	.fs-sub {
		display: block;
		margin-top: 4px;
		font-size: 12.5px;
		color: #64748B;
	}

	.fs-stage {
		margin-top: 18px;
		padding: 22px 10px;
		border-radius: 18px;
		background: #F8FAFC;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.fs-code-val {
		margin-top: 14px;
		font-size: 18px;
		font-weight: 900;
		color: #0F172A;
		letter-spacing: 1.5px;
		text-align: center;
		word-break: break-all;
	}

	.fs-pickup-huge {
		font-size: 44px;
		font-weight: 900;
		color: #1E40AF;
		letter-spacing: 2px;
		font-variant-numeric: tabular-nums;
	}

	.fs-raw-txt {
		margin-top: 12px;
		font-size: 12px;
		color: #64748B;
		line-height: 1.55;
		text-align: center;
	}

	.fs-btn-row {
		margin-top: 18px;
		display: flex;
		gap: 10px;
	}

	.fs-btn-ghost {
		flex: 1;
		height: 44px;
		border-radius: 14px;
		background: #EFF6FF;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.fs-btn-ghost-txt {
		font-size: 13.5px;
		font-weight: 700;
		color: #2563EB;
	}

	.fs-btn-dark {
		flex: 1;
		height: 44px;
		border-radius: 14px;
		background: #0F172A;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.fs-btn-dark-txt {
		font-size: 13.5px;
		font-weight: 800;
		color: #FFFFFF;
	}

	.fs-bright-note {
		display: block;
		margin-top: 12px;
		text-align: center;
		font-size: 11px;
		color: #94A3B8;
	}

	/* 底部抽屉 */
	.sheet-mask {
		position: fixed;
		inset: 0;
		z-index: 990;
		background: rgba(15, 23, 42, 0.50);
		display: flex;
		align-items: flex-end;
	}

	.sheet-box {
		width: 100%;
		background: #FFFFFF;
		border-radius: 24px 24px 0 0;
		padding: 10px 20px 30px;
	}

	.sheet-bar {
		width: 38px;
		height: 4px;
		border-radius: 999px;
		background: #CBD5E1;
		margin: 0 auto 12px;
	}

	.sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 14px;
	}

	.sheet-title {
		font-size: 16px;
		font-weight: 800;
		color: #0F172A;
	}

	.sheet-close {
		font-size: 13px;
		color: #64748B;
	}

	.all-plat-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}

	.all-plat-item {
		width: calc(50% - 5px);
		padding: 12px;
		border-radius: 14px;
		display: flex;
		align-items: center;
		gap: 10px;
		box-sizing: border-box;
	}

	.ap-ico {
		width: 28px;
		height: 28px;
		border-radius: 8px;
	}

	.ap-mono {
		width: 28px;
		height: 28px;
		border-radius: 8px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.ap-mono-txt {
		font-size: 13px;
		font-weight: 800;
		color: #FFFFFF;
	}

	.ap-name {
		font-size: 13.5px;
		font-weight: 800;
	}

	.mode-seg {
		display: flex;
		gap: 8px;
		margin-bottom: 12px;
	}

	.mode-seg-item {
		flex: 1;
		height: 36px;
		border-radius: 10px;
		background: #F1F5F9;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.mode-seg-item.active {
		background: #0F172A;
	}

	.mode-seg-txt {
		font-size: 13px;
		font-weight: 700;
		color: #475569;
	}

	.mode-seg-item.active .mode-seg-txt {
		color: #FFFFFF;
	}

	.paste-ta {
		width: 100%;
		height: 110px;
		padding: 12px;
		border-radius: 14px;
		background: #F8FAFC;
		border: 1px solid #E2E8F0;
		font-size: 13.5px;
		box-sizing: border-box;
	}

	.manual-in {
		width: 100%;
		height: 44px;
		padding: 0 12px;
		border-radius: 12px;
		background: #F8FAFC;
		border: 1px solid #E2E8F0;
		font-size: 14px;
		box-sizing: border-box;
	}

	.sheet-actions {
		margin-top: 14px;
		display: flex;
		gap: 10px;
	}

	.sa-ghost {
		flex: 1;
		height: 44px;
		border-radius: 14px;
		background: #F1F5F9;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.sa-ghost-txt {
		font-size: 13.5px;
		font-weight: 700;
		color: #334155;
	}

	.sa-primary {
		flex: 1.4;
		height: 44px;
		border-radius: 14px;
		background: #4C5FD5;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.sa-primary.full {
		margin-top: 14px;
		width: 100%;
	}

	.sa-primary-txt {
		font-size: 14px;
		font-weight: 800;
		color: #FFFFFF;
	}

	/* 拼多多扫码登录弹窗 */
	.pdd-qr-sheet {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.pdd-qr-sheet .sheet-head {
		width: 100%;
	}

	.pdd-qr-tip {
		width: 100%;
		font-size: 12.5px;
		color: #64748B;
		line-height: 1.5;
		margin-bottom: 14px;
	}

	.pdd-qr-stage {
		padding: 14px;
		border-radius: 18px;
		background: #FFFFFF;
		border: 1px solid #EEF2F7;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.pdd-qr-loading {
		width: 220px;
		height: 220px;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		padding: 16px;
		box-sizing: border-box;
	}

	.pdd-qr-loading-txt {
		font-size: 13px;
		color: #64748B;
	}

	.pdd-qr-status {
		margin-top: 10px;
		font-size: 12px;
		color: #475569;
		font-weight: 600;
	}

	.pdd-qr-save-btn {
		margin-top: 16px;
		padding: 0 32px;
		height: 44px;
		border-radius: 999px;
		background: #1E3A8A;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.pdd-qr-save-txt {
		font-size: 14px;
		font-weight: 800;
		color: #FFFFFF;
	}

	/* 54002 知识验证题 9 宫格 */
	.quiz-title {
		width: 100%;
		text-align: center;
		font-size: 15.5px;
		font-weight: 900;
		color: #0F172A;
		margin-bottom: 14px;
	}

	.quiz-img-grid {
		width: 100%;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.quiz-img-tile {
		position: relative;
		width: calc(33.333% - 6px);
		height: 102px;
		border-radius: 14px;
		overflow: hidden;
		border: 2.5px solid transparent;
		background: #F8FAFC;
		box-sizing: border-box;
	}

	.quiz-img-tile.selected {
		border-color: #2563EB;
	}

	.quiz-img {
		width: 100%;
		height: 100%;
		display: block;
	}

	.quiz-check {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: #2563EB;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.quiz-check-txt {
		font-size: 13px;
		font-weight: 900;
		color: #FFFFFF;
	}

	.quiz-txt-list {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.quiz-txt-opt {
		padding: 12px 14px;
		border-radius: 12px;
		background: #F8FAFC;
		border: 1.5px solid #E2E8F0;
	}

	.quiz-txt-opt.selected {
		background: #EFF6FF;
		border-color: #2563EB;
	}

	.quiz-txt-val {
		font-size: 13.5px;
		font-weight: 700;
		color: #0F172A;
	}

	.quiz-submit-btn {
		margin-top: 16px;
		width: 100%;
		height: 46px;
		border-radius: 999px;
		background: #CBD5E1;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.quiz-submit-btn.ready {
		background: #1E3A8A;
	}

	.quiz-submit-txt {
		font-size: 14.5px;
		font-weight: 800;
		color: #FFFFFF;
	}

	/* 「我的」页下方快递设置卡片 */
	.mine-setting-card {
		margin-top: 14px;
		background: #FFFFFF;
		border-radius: 22px;
		padding: 18px;
		box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
	}

	.ms-head {
		display: block;
		font-size: 15.5px;
		font-weight: 900;
		color: #0F172A;
		margin-bottom: 12px;
	}

	.ms-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.ms-left {
		flex: 1;
	}

	.ms-title {
		display: block;
		font-size: 14.5px;
		font-weight: 700;
		color: #0F172A;
	}

	.ms-desc {
		display: block;
		margin-top: 4px;
		font-size: 12px;
		color: #64748B;
		line-height: 1.5;
	}

	.head-actions {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.head-plus-ico {
		font-size: 26px;
		color: #334155;
		font-weight: 500;
		line-height: 1;
	}

	.syncing-pill {
		margin-bottom: 10px;
		padding: 7px 14px;
		border-radius: 999px;
		background: #EFF6FF;
		text-align: center;
	}

	.syncing-pill-txt {
		font-size: 12px;
		font-weight: 600;
		color: #2563EB;
	}

	.sync-err-banner {
		margin-bottom: 12px;
		padding: 10px 14px;
		border-radius: 14px;
		background: #FEF2F2;
		border: 1px solid #FECACA;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.sync-err-txt {
		flex: 1;
		font-size: 12px;
		font-weight: 600;
		color: #B91C1C;
		line-height: 1.4;
	}

	.sync-err-act {
		font-size: 12px;
		font-weight: 800;
		color: #DC2626;
		flex-shrink: 0;
	}

	.pkg-thumb-wrap {
		position: relative;
		width: 54px;
		height: 54px;
		border-radius: 14px;
		overflow: hidden;
		background: #F1F5F9;
		flex-shrink: 0;
		border: 1px solid #E2E8F0;
	}

	.pkg-thumb-img {
		width: 100%;
		height: 100%;
		display: block;
	}

	.pkg-thumb-tag {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 18px;
		height: 18px;
		border-top-left-radius: 8px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.pkg-thumb-tag-txt {
		font-size: 10px;
		font-weight: 900;
	}

	.pkg-status-tag.transit {
		background: #FEF3C7;
		color: #B45309;
	}

	.pkg-code-sub {
		font-size: 13px;
		font-weight: 800;
		color: #1E40AF;
	}
</style>
