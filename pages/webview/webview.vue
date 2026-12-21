<template>
  <view class="webview-container">
    <web-view v-if="targetUrl" :src="targetUrl"></web-view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      targetUrl: '',
      autoEnterXg: false,
      xgTarget: '',
      xgAutoNew: false,
      _xgTimer: null
    };
  },
  onLoad(options) {
    // 接收上一个页面（也就是咱们爆破成功的页面）传过来的免密网址
    if (options.title) {
      try {
        uni.setNavigationBarTitle({ title: decodeURIComponent(options.title) });
      } catch (e) {}
    }
    if (options.url) {
      // 记得 decode 解码回来
      this.targetUrl = decodeURIComponent(options.url);
      this.autoEnterXg = options.autoEnterXg === '1';
      this.xgTarget = options.xgTarget ? decodeURIComponent(options.xgTarget) : '';
      this.xgAutoNew = options.xgAutoNew === '1';
      console.log("🌐 Webview 准备加载免密网址：", this.targetUrl);
    } else {
      uni.showToast({ title: '没有接收到有效网址', icon: 'none' });
    }
  },
  onReady() {
    if (this.autoEnterXg) {
      this.startAutoEnterXg();
    }
  },
  onUnload() {
    if (this._xgTimer) {
      clearInterval(this._xgTimer);
      this._xgTimer = null;
    }
  },
  methods: {
    startAutoEnterXg() {
      // #ifdef APP-PLUS
      let tries = 0;
      const stop = () => {
        if (this._xgTimer) {
          clearInterval(this._xgTimer);
          this._xgTimer = null;
        }
      };
      this._xgTimer = setInterval(() => {
        tries++;
        if (tries > 45) return stop();
        try {
          const allWvs = plus.webview.all() || [];
          let wv = null;
          for (let i = allWvs.length - 1; i >= 0; i--) {
            const u = allWvs[i].getURL() || '';
            if (u.indexOf('xg.cqepc.cn') !== -1) {
              wv = allWvs[i];
              break;
            }
          }
          if (!wv) return;
          const curUrl = wv.getURL() || '';
          if (curUrl.indexOf('/sys/SystemForm/main.htm') !== -1 || curUrl.indexOf('/Sys/SystemForm/main.htm') !== -1) {
            if (!this.xgTarget) return stop();
            const targetKey = JSON.stringify(this.xgTarget);
            const autoNewFlag = this.xgAutoNew ? 'true' : 'false';
            wv.evalJS(`(function(){
              try {
                var want = ${targetKey};
                var autoNew = ${autoNewFlag};
                var subKw = want === '日常请假' ? '日常请假申请' : (want === '节假日去向' ? '节假日去向管理' : want);

                function collectDocs(win, out) {
                  try {
                    if (win && win.document) out.push(win.document);
                    var fs = win.frames || [];
                    for (var i = 0; i < fs.length; i++) collectDocs(fs[i], out);
                  } catch (e) {}
                }
                var docs = [];
                collectDocs(window, docs);

                // 如果需要自动点「新建」，且列表页已加载出来
                if (autoNew && window.__xgMenuClicked && !window.__xgNewClicked) {
                  for (var d0 = 0; d0 < docs.length; d0++) {
                    var btns = docs[d0].querySelectorAll('a, button, span, input');
                    for (var b = 0; b < btns.length; b++) {
                      var bt = (btns[b].innerText || btns[b].value || '').replace(/\\s+/g, '');
                      if (bt === '新建') {
                        window.__xgNewClicked = true;
                        try { btns[b].click(); } catch (e) {}
                        return;
                      }
                    }
                  }
                }
                if (window.__xgMenuClicked) return;

                // 先找子菜单，找不到则先展开父菜单「请假申请」
                var subEl = null, parentEl = null;
                for (var dIdx = 0; dIdx < docs.length; dIdx++) {
                  var els = docs[dIdx].querySelectorAll('a, li, span, div');
                  for (var j = 0; j < els.length; j++) {
                    var el = els[j];
                    if (el.children && el.children.length > 2) continue;
                    var txt = (el.innerText || el.textContent || '').replace(/\\s+/g, '');
                    if (txt === subKw) subEl = el;
                    else if (txt === '请假申请') parentEl = el;
                  }
                }
                if (subEl) {
                  window.__xgMenuClicked = true;
                  try { subEl.click(); } catch (e) {}
                  if (subEl.parentElement) try { subEl.parentElement.click(); } catch (e) {}
                  return;
                }
                if (parentEl && !window.__xgParentExpanded) {
                  window.__xgParentExpanded = true;
                  try { parentEl.click(); } catch (e) {}
                  if (parentEl.parentElement) try { parentEl.parentElement.click(); } catch (e) {}
                }
              } catch (e) {}
            })();`);
            if (tries > 40) return stop();
            return;
          }
          if (curUrl.indexOf('SSO/Account/Login') !== -1) {
            wv.evalJS(`(function(){
              try {
                if (window.__autoEnteredXg) return;
                window.open = function(u){ if(u) location.href = u; };
                var a = document.querySelector('.xsjy a');
                if (!a) {
                  var links = document.querySelectorAll('a');
                  for (var i = 0; i < links.length; i++) {
                    if ((links[i].innerText || '').indexOf('学工管理') !== -1) { a = links[i]; break; }
                  }
                }
                if (a) {
                  window.__autoEnteredXg = true;
                  var href = a.getAttribute('href') || '';
                  if (href && href !== '#' && href.indexOf('javascript') !== 0) {
                    location.href = a.href;
                    return;
                  }
                  a.removeAttribute('target');
                  a.click();
                  if (a.parentElement) a.parentElement.click();
                  setTimeout(function(){
                    if (location.href.indexOf('SSO/Account/Login') !== -1) {
                      location.href = 'http://xg.cqepc.cn/sys/SystemForm/main.htm';
                    }
                  }, 500);
                }
              } catch(e) {}
            })();`);
          }
        } catch (e) {}
      }, 220);
      // #endif
    }
  }
};
</script>

<style>
/* 确保容器占满屏幕 */
.webview-container {
  width: 100vw;
  height: 100vh;
}
</style>