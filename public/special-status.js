/* GreenBox site-wide special status banner */
(function () {
  'use strict';
  if (window.__gbSpecialStatusBannerLoaded) return;
  window.__gbSpecialStatusBannerLoaded = true;

  var API_URL = '/api/status/special';
  var DISMISS_KEY = 'gb_special_status_snooze_v1';
  var DISMISS_MS = 30 * 60 * 1000;
  var banner = null;
  var currentStatus = null;
  var recheckTimer = null;
  var announcer = null;

  function readSnooze() {
    try {
      var raw = localStorage.getItem(DISMISS_KEY);
      if (!raw) return null;
      var value = JSON.parse(raw);
      if (!value || typeof value.revision !== 'string' || !Number.isFinite(Number(value.until))) return null;
      return { revision: value.revision, until: Number(value.until) };
    } catch (e) { return null; }
  }
  function writeSnooze(status) {
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify({ revision: String(status.revision || ''), until: Date.now() + DISMISS_MS }));
    } catch (e) {}
  }
  function clearSnooze() {
    try { localStorage.removeItem(DISMISS_KEY); } catch (e) {}
  }
  function isSnoozed(status) {
    var snooze = readSnooze();
    if (!snooze) return false;
    if (snooze.revision !== String(status.revision || '') || snooze.until <= Date.now()) {
      if (snooze.until <= Date.now() || snooze.revision !== String(status.revision || '')) clearSnooze();
      return false;
    }
    return true;
  }
  function clearRecheckTimer() {
    if (recheckTimer) { clearTimeout(recheckTimer); recheckTimer = null; }
  }
  function scheduleRecheck() {
    clearRecheckTimer();
    var snooze = readSnooze();
    if (!snooze) return;
    var delay = snooze.until - Date.now();
    if (delay <= 0) { clearSnooze(); refresh(); return; }
    recheckTimer = setTimeout(function () { recheckTimer = null; refresh(); }, delay + 250);
  }
  function injectStyle() {
    if (document.getElementById('gb-special-status-style')) return;
    var style = document.createElement('style');
    style.id = 'gb-special-status-style';
    style.textContent = [
      '#gb-special-status-banner{position:relative;z-index:10045;width:100%;margin:0;border-bottom:1px solid #fed7aa;background:#fff7ed;color:#7c2d12;box-shadow:0 2px 10px rgba(15,23,42,.05);font-family:"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif;font-size:14px;line-height:1.55;text-align:left;box-sizing:border-box}',
      '#gb-special-status-banner[data-level="critical"]{border-bottom-color:#fecdd3;background:#fff1f2;color:#881337}',
      '#gb-special-status-banner[data-level="info"]{border-bottom-color:#bfdbfe;background:#eff6ff;color:#1e3a8a}',
      'html[data-theme="dark"] #gb-special-status-banner{border-bottom-color:#7c2d12;background:#3a2411;color:#fed7aa}',
      'html[data-theme="dark"] #gb-special-status-banner[data-level="critical"]{border-bottom-color:#7f1d1d;background:#3b1219;color:#fecdd3}',
      'html[data-theme="dark"] #gb-special-status-banner[data-level="info"]{border-bottom-color:#1e3a8a;background:#172554;color:#bfdbfe}',
      '#gb-special-status-banner .gb-ss-inner{display:flex;align-items:center;gap:10px;width:100%;max-width:1120px;margin:0 auto;padding:9px 20px;box-sizing:border-box}',
      '#gb-special-status-banner .gb-ss-icon{display:inline-flex;align-items:center;justify-content:center;flex:0 0 18px;width:18px;height:18px;color:currentColor;opacity:.88}',
      '#gb-special-status-banner .gb-ss-icon svg{display:block;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
      '#gb-special-status-banner .gb-ss-copy{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 10px;flex:1;min-width:0}',
      '#gb-special-status-banner .gb-ss-title{font-size:14px;font-weight:750;line-height:1.55}',
      '#gb-special-status-banner .gb-ss-message{font-size:13px;line-height:1.55;opacity:.92}',
      '#gb-special-status-banner .gb-ss-close{display:inline-flex;align-items:center;justify-content:center;flex:0 0 32px;width:32px;height:32px;margin:0;padding:0;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:21px;font-weight:400;line-height:1;cursor:pointer;opacity:.7}',
      '#gb-special-status-banner .gb-ss-close:hover{background:rgba(127,29,29,.1);opacity:1}',
      'html[data-theme="dark"] #gb-special-status-banner .gb-ss-close:hover{background:rgba(255,255,255,.1)}',
      '#gb-special-status-banner .gb-ss-close:focus-visible{outline:2px solid currentColor;outline-offset:2px}',
      '.gb-ss-sr{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}',
      '@media (max-width:640px){#gb-special-status-banner .gb-ss-inner{align-items:flex-start;gap:8px;padding:8px 12px}#gb-special-status-banner .gb-ss-copy{display:block}#gb-special-status-banner .gb-ss-title{display:block;font-size:13px}#gb-special-status-banner .gb-ss-message{display:block;font-size:12.5px;margin-top:1px}#gb-special-status-banner .gb-ss-close{flex-basis:30px;width:30px;height:30px}}'
    ].join('');
    document.head.appendChild(style);
  }
  function iconMarkup(level) {
    if (level === 'info') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.7 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';
  }
  function announce(text) {
    if (!announcer) {
      announcer = document.createElement('div');
      announcer.id = 'gb-special-status-announcer';
      announcer.className = 'gb-ss-sr';
      announcer.setAttribute('role', 'status');
      announcer.setAttribute('aria-live', 'polite');
      document.body.appendChild(announcer);
    }
    announcer.textContent = '';
    setTimeout(function () { announcer.textContent = text; }, 30);
  }
  function removeBanner() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }
  function createBanner() {
    if (banner) return banner;
    injectStyle();
    var bar = document.createElement('div');
    bar.id = 'gb-special-status-banner';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '站点状态提示');
    var inner = document.createElement('div');
    inner.className = 'gb-ss-inner';
    var icon = document.createElement('span');
    icon.className = 'gb-ss-icon';
    icon.setAttribute('aria-hidden', 'true');
    var copy = document.createElement('div');
    copy.className = 'gb-ss-copy';
    var title = document.createElement('strong');
    title.className = 'gb-ss-title';
    title.setAttribute('data-gb-ss-title', '');
    var message = document.createElement('span');
    message.className = 'gb-ss-message';
    message.setAttribute('data-gb-ss-message', '');
    copy.appendChild(title);
    copy.appendChild(message);
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'gb-ss-close';
    close.textContent = '×';
    close.title = '关闭提示，30 分钟内不再显示';
    close.setAttribute('aria-label', '关闭提示，30 分钟内不再显示');
    close.addEventListener('click', function () {
      if (!currentStatus || !currentStatus.active) return;
      writeSnooze(currentStatus);
      removeBanner();
      scheduleRecheck();
      announce('提示已关闭，30 分钟后会重新显示。');
    });
    inner.appendChild(icon);
    inner.appendChild(copy);
    inner.appendChild(close);
    bar.appendChild(inner);
    document.body.insertBefore(bar, document.body.firstChild);
    banner = bar;
    return bar;
  }
  function showStatus(status) {
    if (!status || !status.active) {
      clearRecheckTimer();
      clearSnooze();
      removeBanner();
      return;
    }
    if (isSnoozed(status)) {
      removeBanner();
      scheduleRecheck();
      return;
    }
    clearRecheckTimer();
    var bar = createBanner();
    bar.setAttribute('data-level', status.level || 'warning');
    bar.querySelector('.gb-ss-icon').innerHTML = iconMarkup(status.level);
    bar.querySelector('[data-gb-ss-title]').textContent = status.title || status.label || '服务状态提示';
    bar.querySelector('[data-gb-ss-message]').textContent = status.message || '部分服务可能暂时不可用，请稍后再试。';
    bar.setAttribute('aria-label', '站点状态提示：' + (status.title || status.label || ''));
  }
  function refresh() {
    return fetch(API_URL, { cache: 'no-store', credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error('status ' + res.status); return res.json(); })
      .then(function (data) {
        if (!data || !data.status) return;
        currentStatus = data.status;
        showStatus(currentStatus);
      })
      .catch(function () {});
  }
  function init() {
    if (!document.body) return;
    refresh();
    setInterval(function () { if (!document.hidden) refresh(); }, 60 * 1000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
    window.addEventListener('focus', function () { refresh(); });
    window.addEventListener('storage', function (event) {
      if (event.key === DISMISS_KEY) showStatus(currentStatus);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
