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
    var selectors = '.modal.show, .modal-overlay, .dm-modal-overlay, .avatar-modal-overlay, .gm-invite-overlay, .gb-dialog-overlay, .st-modal-overlay, .ai-chat-panel.open, .ai-update-modal, .notif-panel.show, .notif-panel-overlay.show, .gb-major-overlay, .share-overlay, .lightbox.show, .img-zoom-overlay, .gb-lightbox-overlay, .media-overlay.show, .gb-page-embed-overlay, .ac-modal.show, .create-modal.show, .games-guide-overlay.show, .gm-overlay.show, .ac-sidebar.show';
    var lastOpen = false;
    function visible(el) {
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      var r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    function sync() {
      var roots = [document];
      Array.prototype.forEach.call(document.querySelectorAll('.gb-view-host'), function (h) { if (h.shadowRoot) roots.push(h.shadowRoot); });
      var open = roots.some(function (root) {
        return Array.prototype.some.call(root.querySelectorAll(selectors), visible);
      });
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
    window.gbRefreshScrollLock = schedule;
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

  function setupHomeQuickPanels() {
    if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
    var right = document.querySelector('.navbar-right');
    if (!right || document.getElementById('gbHomeSettingsBtn')) return;
    var btn = document.createElement('button');
    btn.id = 'gbHomeSettingsBtn'; btn.type = 'button'; btn.textContent = '设置'; btn.title = '主题与偏好设置';
    btn.style.cssText = 'border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:5px 10px;font:inherit;font-size:.78rem;cursor:pointer;margin:0 4px;';
    right.insertBefore(btn, right.firstChild);
    btn.addEventListener('click', function () { openPageEmbed('/settings.html', '主题与偏好设置'); });
    var dock = document.createElement('div');
    dock.id = 'gbHomeQuickDock';
    dock.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 2px;padding:9px 12px;border:1px solid var(--border,#dbe7dc);border-radius:12px;background:var(--card-bg,#fff);font-size:.8rem;';
    dock.innerHTML = '<span style="color:var(--muted,#64748b);font-weight:700;margin-right:2px;">快捷入口</span>';
    [['/settings.html','主题设置'],['/notifications.html','通知中心'],['/feedback.html','意见反馈'],['/profile.html','个人中心'],['/ai-media.html','AI 创作'],['/mystorage.html','云存储']].forEach(function (entry) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = entry[1];
      b.style.cssText = 'border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:999px;padding:5px 10px;font:inherit;cursor:pointer;';
      b.addEventListener('click', function () {
        if (entry[0] === '/profile.html' && window.gbSpaNavigate) { window.gbSpaNavigate(entry[0]); return; }
        openPageEmbed(entry[0], entry[1]);
      });
      dock.appendChild(b);
    });
    var hero = document.querySelector('main .hero');
    if (hero && hero.parentNode) hero.parentNode.insertBefore(dock, hero.nextSibling); else document.querySelector('main')?.prepend(dock);
    window.gbOpenPageEmbed = openPageEmbed;
    function openPageEmbed(url, title) {
      var overlay = document.createElement('div');
      overlay.className = 'gb-page-embed-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10010;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.6);backdrop-filter:blur(5px);';
      overlay.innerHTML = '<div style="width:min(980px,100%);height:min(86vh,900px);background:var(--bg,#f6faf5);border:1px solid var(--border,#dbe7dc);border-radius:18px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 70px rgba(0,0,0,.35);"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--border,#dbe7dc);"><b style="font-size:.95rem;">' + title + '</b><button type="button" class="gb-page-embed-close" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:4px 10px;cursor:pointer;">关闭</button></div><iframe title="' + title + '" src="' + url + '" style="flex:1;width:100%;border:0;background:var(--bg,#f6faf5);"></iframe></div>';
      document.body.appendChild(overlay);
      var close = function () { overlay.remove(); };
      overlay.querySelector('.gb-page-embed-close').addEventListener('click', close);
      overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
      var frame = overlay.querySelector('iframe');
      frame.addEventListener('load', function () {
        try {
          var doc = frame.contentDocument; if (!doc) return;
          var nav = doc.querySelector('nav'); if (nav) nav.style.display = 'none';
          var style = doc.createElement('style'); style.textContent = 'body{padding-bottom:12px!important}'; doc.head.appendChild(style);
          frame.height = doc.documentElement.scrollHeight;
        } catch (e) {}
      });
    }
  }

  function boot() {
    injectStyle();
    setupScrollLock();
    setupUnreadBadge();
    setupHomeQuickPanels();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
