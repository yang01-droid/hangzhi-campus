// 跨 Tab 页零开销协调器

let pendingTabTrans = null;
let nativeTabBarHidden = false;
let coldLaunchRevealConsumed = false;

export function consumeColdLaunchReveal() {
	if (coldLaunchRevealConsumed) return false;
	coldLaunchRevealConsumed = true;
	return true;
}

export function hideNativeTabBarOnce() {
	if (nativeTabBarHidden) return;
	try {
		uni.hideTabBar({
			animation: false,
			success: () => {
				nativeTabBarHidden = true;
			}
		});
	} catch (e) {}
}

export function markTabSwitch(fromIdx, toIdx, isDrag) {
	if (fromIdx === toIdx) return;
	pendingTabTrans = {
		fromIdx: Number(fromIdx) || 0,
		toIdx: Number(toIdx) || 0,
		isDrag: !!isDrag,
		ts: Date.now()
	};
}

export function consumeTabTransition(currentIdx) {
	const t = pendingTabTrans;
	if (!t) return null;
	if (Date.now() - t.ts > 1200 || t.toIdx !== currentIdx || t.fromIdx === currentIdx) {
		return null;
	}
	pendingTabTrans = null;
	return {
		fromIdx: t.fromIdx,
		toIdx: t.toIdx,
		isDrag: !!t.isDrag,
		dir: t.toIdx > t.fromIdx ? 'right' : 'left'
	};
}
