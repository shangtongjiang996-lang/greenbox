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
    var selectors = '.modal.show, .modal-overlay, .dm-modal-overlay, .avatar-modal-overlay, .gm-invite-overlay, .gb-dialog-overlay, .st-modal-overlay, .ai-chat-panel.open, .ai-update-modal, .notif-panel.show, .notif-panel-overlay.show, .gb-major-overlay, .share-overlay, .lightbox.show, .img-zoom-overlay, .gb-lightbox-overlay, .media-overlay.show, .gb-page-embed-overlay, .ac-modal.show, .create-modal.show, .games-guide-overlay.show, .gm-overlay.show, .ac-sidebar.show, .gb-app-frame-overlay';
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

  function setupMergedNavigation() {
    if (window.top !== window.self) return;
    var nav = document.querySelector('nav.navbar');
    if (!nav) return;
    var routes = { 'index.html': '首页', 'tools.html': '工具', 'create.html': '创作中心', 'forum.html': '论坛', 'messages.html': '消息', 'resources.html': '资源中心', 'profile.html': '个人中心' };
    var overlay = null, frame = null, currentPath = '', previousActive = [], originalTitle = document.title;
    function pathOf(href) {
      try {
        var u = new URL(href, location.href);
        if (u.origin !== location.origin) return '';
        var p = u.pathname.replace(/^\/+|\/+$/g, '') || 'index.html';
        return routes[p] ? p : '';
      } catch (e) { return ''; }
    }
    function setActive(link) {
      nav.querySelectorAll('.nav-links a').forEach(function (a) { a.classList.remove('active'); });
      if (link) link.classList.add('active');
    }
    function closeFrame() {
      if (!overlay) return;
      overlay.remove(); overlay = null; frame = null; currentPath = '';
      nav.querySelectorAll('.nav-links a').forEach(function (a) { a.classList.remove('active'); });
      previousActive.forEach(function (a) { a.classList.add('active'); });
      previousActive = [];
      document.title = originalTitle;
    }
    function syncTop() {
      if (overlay && nav) overlay.style.top = Math.round(nav.getBoundingClientRect().height) + 'px';
    }
    function openFrame(href, link) {
      var path = pathOf(href);
      if (!path) return false;
      if (path === 'index.html') {
        if (overlay) closeFrame();
        if (pathOf(location.href) !== 'index.html') location.href = new URL(href, location.href).href;
        return true;
      }
      if (overlay && path === currentPath) { closeFrame(); return true; }
      if (!overlay) {
        previousActive = Array.prototype.slice.call(nav.querySelectorAll('.nav-links a.active'));
        overlay = document.createElement('div');
        overlay.className = 'gb-app-frame-overlay';
        overlay.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9000;display:flex;flex-direction:column;background:var(--bg,#f6faf5);';
        overlay.innerHTML = '<div style="flex:1;min-height:0;position:relative;background:var(--bg,#f6faf5);"><iframe title="页面内容" style="width:100%;height:100%;border:0;display:block;background:var(--bg,#f6faf5);"></iframe><div class="gb-app-frame-loading" style="position:absolute;left:50%;top:12px;transform:translateX(-50%);display:none;background:rgba(15,23,42,.82);color:#fff;border-radius:999px;padding:6px 14px;font-size:.78rem;z-index:2;">正在载入...</div><button type="button" class="gb-app-frame-close" aria-label="关闭内嵌页面" style="position:absolute;top:8px;right:12px;z-index:3;border:1px solid var(--border,#dbe7dc);background:var(--card-bg,#fff);color:var(--text,#1b2b22);border-radius:999px;padding:6px 11px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.12);">关闭</button></div>';
        document.body.appendChild(overlay);
        frame = overlay.querySelector('iframe');
        overlay.querySelector('.gb-app-frame-close').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); closeFrame(); });
        frame.addEventListener('load', function () {
          try {
            var doc = frame.contentDocument;
            if (doc) {
              var inav = doc.querySelector('nav.navbar'); if (inav) inav.style.display = 'none';
              var st = doc.createElement('style'); st.textContent = 'html,body{overscroll-behavior:contain;}'; doc.head.appendChild(st);
            }
          } catch (e) {}
          var loading = overlay && overlay.querySelector('.gb-app-frame-loading'); if (loading) loading.style.display = 'none';
          syncTop();
        });
        window.addEventListener('resize', syncTop);
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && overlay && !document.querySelector('.gb-page-embed-overlay, .gb-dialog-overlay')) { e.preventDefault(); closeFrame(); }
        });
        var onMessage = function (e) {
          if (!frame || e.source !== frame.contentWindow) return;
          if (e.data && e.data.channel === 'greenbox-shell' && e.data.type === 'close') closeFrame();
        };
        window.addEventListener('message', onMessage);
      }
      syncTop();
      frame.src = new URL(href, location.href).href;
      var loading = overlay.querySelector('.gb-app-frame-loading'); if (loading) loading.style.display = 'block';
      setActive(link);
      currentPath = path;
      document.title = routes[path] + ' | GreenBox';
      return true;
    }
    nav.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest('.nav-links a[href]') : null;
      if (!a) return;
      var path = pathOf(a.href);
      if (!path) return;
      e.preventDefault(); e.stopPropagation();
      if (!overlay && path === pathOf(location.href)) return;
      openFrame(a.href, a);
    }, true);
    var logo = nav.querySelector('.logo');
    if (logo) logo.addEventListener('click', function (e) {
      if (overlay) { e.preventDefault(); openFrame(logo.href, null); }
    });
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
      b.addEventListener('click', function () { openPageEmbed(entry[0], entry[1]); });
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
    setupMergedNavigation();
    setupHomeQuickPanels();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
