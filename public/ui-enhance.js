/* GreenBox shared UI enhancements: modal scroll lock and unread DM badge */
(function () {
  'use strict';
  if (window.__gbUiEnhance) return;
  window.__gbUiEnhance = true;

  function injectStyle() {
    if (document.getElementById('gb-ui-enhance-style')) return;
    var style = document.createElement('style');
    style.id = 'gb-ui-enhance-style';
    style.textContent =
      'html.gb-scroll-locked,body.gb-scroll-locked{overflow:hidden!important;overscroll-behavior:none!important}' +
      'a.gb-messages-link{position:relative}' +
      '.gb-unread-badge{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 4px;margin-left:4px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;font-weight:800;line-height:16px;vertical-align:middle;box-shadow:0 0 0 2px rgba(255,255,255,.35)}';
    document.head.appendChild(style);
  }

  function setupScrollLock() {
    var selectors = '.modal.show, .modal-overlay, .dm-modal-overlay, .avatar-modal-overlay, .gm-invite-overlay, .gb-dialog-overlay, .st-modal-overlay, .ai-chat-panel.open, .ai-update-modal, .notif-panel.show, .notif-panel-overlay.show, .gb-major-overlay, .share-overlay, .lightbox.show, .img-zoom-overlay, .gb-lightbox-overlay, .media-overlay.show';
    var lastOpen = false;
    function visible(el) {
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      var r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    function sync() {
      var open = Array.prototype.some.call(document.querySelectorAll(selectors), visible);
      if (open === lastOpen) return;
      lastOpen = open;
      document.documentElement.classList.toggle('gb-scroll-locked', open);
      document.body.classList.toggle('gb-scroll-locked', open);
    }
    var raf = 0;
    function schedule() {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; sync(); });
    }
    new MutationObserver(schedule).observe(document.documentElement, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });
    window.addEventListener('resize', schedule);
    sync();
  }

  function setupUnreadBadge() {
    var token = '';
    try { token = localStorage.getItem('greenbox_token') || ''; } catch (e) {}
    if (!token) return;
    function setBadges(total) {
      var links = document.querySelectorAll('a[href*="messages.html"]');
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        a.classList.add('gb-messages-link');
        var badge = a.querySelector('.gb-unread-badge');
        if (total > 0) {
          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'gb-unread-badge';
            a.appendChild(badge);
          }
          badge.textContent = total > 99 ? '99+' : String(total);
          badge.setAttribute('aria-label', total + ' 条未读消息');
          badge.title = total + ' 条未读消息';
        } else if (badge) {
          badge.remove();
        }
      }
    }
    function refresh() {
      fetch('/api/social/dm/convos', { headers: { Authorization: 'Bearer ' + token } })
        .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
        .then(function (list) {
          var total = 0;
          if (Array.isArray(list)) list.forEach(function (c) { total += Math.max(0, Number(c && c.unread) || 0); });
          setBadges(total);
        })
        .catch(function () {});
    }
    refresh();
    setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  }

  function boot() {
    injectStyle();
    setupScrollLock();
    setupUnreadBadge();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
