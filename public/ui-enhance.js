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
    var selectors = '.modal.show, .modal-overlay, .dm-modal-overlay, .avatar-modal-overlay, .gm-invite-overlay, .gb-dialog-overlay, .st-modal-overlay, .ai-chat-panel.open, .ai-update-modal, .notif-panel.show, .notif-panel-overlay.show, .gb-major-overlay, .share-overlay, .lightbox.show, .img-zoom-overlay, .gb-lightbox-overlay, .media-overlay.show, .gb-page-embed-overlay, .ac-modal.show, .create-modal.show, .games-guide-overlay.show, .gm-overlay.show, .ac-sidebar.show, .gb-upload-tasks-overlay, .gb-favorites-overlay';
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
      window.__gbUnreadTotal = Math.max(0, Number(total) || 0);
      if (typeof window.gbSetMobileUnread === 'function') window.gbSetMobileUnread(window.__gbUnreadTotal);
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

  function openSiteEmbed(url, title) {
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
  function setupMobileBottomNav() {
    if (document.getElementById('gbMobileNav')) return;
    var nav = document.createElement('nav');
    nav.id = 'gbMobileNav';
    nav.setAttribute('aria-label', '主要导航');
    var items = [
      { view:'home', label:'首页', icon:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/>' },
      { view:'tools', label:'工具', icon:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>' },
      { view:'create', label:'创作', icon:'<path d="m4 16.5-.8 4.3 4.3-.8L19 8.5 15.5 5z"/><path d="m13.8 6.7 3.5 3.5"/>' },
      { view:'forum', label:'论坛', icon:'<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-4-.9L3 21l1.8-4.3A8 8 0 1 1 21 11.5z"/><path d="M8 11h8M8 15h5"/>' },
      { view:'messages', label:'消息', icon:'<path d="M4 5.5h16v11H9l-5 3z"/><path d="M8 10h8M8 13.5h5"/>' },
      { view:'more', label:'更多', icon:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>' }
    ];
    var navItems=document.createElement('div');
    navItems.className='gb-mobile-nav-items';
    items.forEach(function(item){
      var b=document.createElement('button');
      b.type='button'; b.className='gb-mobile-nav-item';
      b.setAttribute('data-gb-mobile-view',item.view); b.setAttribute('aria-label',item.label);
      if(item.view==='more'){b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','gbMobileMoreMenu');}
      b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+item.icon+'</svg><span class="gb-mobile-label">'+item.label+'</span>';
      navItems.appendChild(b);
    });
    nav.appendChild(navItems);
    var backdrop=document.createElement('button');
    backdrop.type='button'; backdrop.id='gbMobileMoreBackdrop'; backdrop.className='gb-mobile-more-backdrop';
    backdrop.setAttribute('aria-label','关闭更多菜单'); backdrop.tabIndex=-1; nav.appendChild(backdrop);
    var menu=document.createElement('div');
    menu.id='gbMobileMoreMenu'; menu.className='gb-mobile-more-menu';
    menu.setAttribute('role','menu'); menu.setAttribute('aria-label','更多功能入口');
    menu.innerHTML=
      '<button type="button" class="gb-mobile-more-item" role="menuitem" data-gb-more-view="resources"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h7l2 2h9v10H3z"/><path d="M3 7V5h7l2 2"/></svg>资源中心</button>'+
      '<button type="button" class="gb-mobile-more-item" role="menuitem" data-gb-more-view="profile"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>个人中心</button>'+
      '<button type="button" class="gb-mobile-more-item" role="menuitem" data-gb-more-action="favorites"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.2.9-4.5 4.4 1.1 6.2-5.5-2.9-5.5 2.9 1.1-6.2-4.5-4.4 6.2-.9z"/></svg>我的收藏</button>'+
      '<button type="button" class="gb-mobile-more-item" role="menuitem" data-gb-more-action="uploads"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 15v5h16v-5"/></svg>上传任务</button>'+
      '<a class="gb-mobile-more-item" role="menuitem" href="/ai-media.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>AI 图像 / 视频</a>'+
      '<a class="gb-mobile-more-item" role="menuitem" href="/notifications.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/></svg>通知中心</a>'+
      '<a class="gb-mobile-more-item" role="menuitem" href="/mystorage.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18v13H3z"/></svg>云存储</a>'+
      '<button type="button" class="gb-mobile-more-item" role="menuitem" data-gb-more-action="settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/></svg>主题设置</button>'+
      '<button type="button" class="gb-mobile-more-item" role="menuitem" data-gb-more-action="install"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>安装应用</button>'+
      '<a class="gb-mobile-more-item" role="menuitem" href="/feedback.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v13H9l-5 3z"/></svg>意见反馈</a>';
    nav.appendChild(menu); document.body.appendChild(nav);
    var moreButton=nav.querySelector('[data-gb-mobile-view="more"]');
    var lastFocused=null;
    function setMoreOpen(open){
      open=!!open; nav.classList.toggle('gb-more-open',open);
      moreButton.setAttribute('aria-expanded',open?'true':'false');
      if(open){lastFocused=document.activeElement;var first=menu.querySelector('[role="menuitem"]');if(first)first.focus({preventScroll:true});}
      else if(lastFocused&&lastFocused.focus){lastFocused.focus({preventScroll:true});lastFocused=null;}
    }
    function navigateView(view){
      setMoreOpen(false);
      var hash=view==='home'?'#/':'#/'+view;
      if(window.__gbSpaRouter||/^\/(?:index\.html)?$/.test(location.pathname))location.hash=hash;
      else location.href='/index.html'+hash;
    }
    function currentView(){
      var view=document.documentElement.getAttribute('data-gb-view')||'';
      if(window.__gbSpaRouter&&view)return view;
      var match=/^#\/([A-Za-z0-9_-]+)/.exec(location.hash||'');
      if(match&&['tools','create','forum','messages','resources','profile'].indexOf(match[1])>=0)return match[1];
      var paths={'/':'home','/index.html':'home','/tools.html':'tools','/create.html':'create','/forum.html':'forum','/messages.html':'messages','/resources.html':'resources','/profile.html':'profile'};
      return paths[location.pathname]||'home';
    }
    function updateActive(){
      var view=currentView();
      nav.querySelectorAll('[data-gb-mobile-view]').forEach(function(b){
        var key=b.getAttribute('data-gb-mobile-view');
        var active=key===view||(key==='more'&&['resources','profile'].indexOf(view)>=0);
        b.classList.toggle('is-active',active);
        if(active&&key!=='more')b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
      });
    }
    nav.addEventListener('click',function(event){
      var viewButton=event.target.closest&&event.target.closest('[data-gb-mobile-view]');
      if(viewButton){var view=viewButton.getAttribute('data-gb-mobile-view');if(view==='more')setMoreOpen(!nav.classList.contains('gb-more-open'));else navigateView(view);return;}
      if(event.target.closest&&event.target.closest('#gbMobileMoreBackdrop')){setMoreOpen(false);return;}
      var menuView=event.target.closest&&event.target.closest('[data-gb-more-view]');
      if(menuView){navigateView(menuView.getAttribute('data-gb-more-view'));return;}
      var actionButton=event.target.closest&&event.target.closest('[data-gb-more-action]');
      if(actionButton){
        var action=actionButton.getAttribute('data-gb-more-action');
        if(action==='favorites'&&window.gbOpenFavoritesPanel)window.gbOpenFavoritesPanel();
        if(action==='uploads'&&window.gbOpenUploadTasks)window.gbOpenUploadTasks();
        if(action==='settings'&&window.gbOpenSettingsPanel)window.gbOpenSettingsPanel();
        if(action==='install'){var install=document.getElementById('gbInstallPwaBtn');if(install&&install.style.display!=='none')install.click();}
        setMoreOpen(false);return;
      }
      if(event.target.closest&&event.target.closest('a.gb-mobile-more-item'))setMoreOpen(false);
    });
    document.addEventListener('click',function(event){if(nav.classList.contains('gb-more-open')&&!nav.contains(event.target))setMoreOpen(false);},true);
    document.addEventListener('keydown',function(event){
      if(!nav.classList.contains('gb-more-open'))return;
      if(event.key==='Escape'){event.preventDefault();setMoreOpen(false);moreButton.focus({preventScroll:true});}
      else if(event.key==='Tab'){
        var focusable=Array.prototype.slice.call(menu.querySelectorAll('a,button')).filter(function(el){return !el.disabled;});
        if(!focusable.length)return;var first=focusable[0],last=focusable[focusable.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    });
    window.addEventListener('hashchange',updateActive);window.addEventListener('popstate',updateActive);window.addEventListener('pageshow',updateActive);
    var observer=new MutationObserver(updateActive);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-gb-view']});
    window.gbSetMobileUnread=function(total){
      var b=nav.querySelector('[data-gb-mobile-view="messages"]');if(!b)return;
      var badge=b.querySelector('.gb-mobile-unread-badge');total=Math.max(0,Number(total)||0);
      if(total>0){if(!badge){badge=document.createElement('span');badge.className='gb-mobile-unread-badge';b.appendChild(badge);}
        badge.textContent=total>99?'99+':String(total);badge.setAttribute('aria-label',total+' 条未读消息');
      }else if(badge)badge.remove();
    };
    window.gbSetMobileUnread(window.__gbUnreadTotal||0);updateActive();
  }

  function setupPwaEnhancements() {
    if (window.gbPwaEnhancementsReady) return;
    window.gbPwaEnhancementsReady = true;
    var banner = document.createElement('div');
    banner.id = 'gbOfflineBanner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.textContent = '网络已断开，部分功能暂不可用';
    banner.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:10070;padding:8px 14px;border-radius:999px;background:#7c2d12;color:#fff;font-size:.8rem;box-shadow:0 8px 22px rgba(0,0,0,.25);display:none;pointer-events:none;max-width:calc(100vw - 24px);text-align:center;';
    document.body.appendChild(banner);
    function syncOnline() {
      var offline = navigator.onLine === false;
      banner.style.display = offline ? 'block' : 'none';
      banner.setAttribute('aria-hidden', offline ? 'false' : 'true');
    }
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    syncOnline();

    var deferredPrompt = null;
    var installBtn = null;
    function makeInstallBtn() {
      if (installBtn || !document.querySelector('.navbar-right')) return;
      installBtn = document.createElement('button');
      installBtn.id = 'gbInstallPwaBtn';
      installBtn.type = 'button';
      installBtn.title = '安装 GreenBox 到桌面';
      installBtn.textContent = '安装应用';
      installBtn.style.cssText = 'display:none;align-items:center;border:1px solid var(--primary,#16a34a);background:transparent;color:var(--primary,#16a34a);border-radius:8px;padding:5px 8px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer;white-space:nowrap;';
      installBtn.addEventListener('click', async function () {
        if (!deferredPrompt) return;
        installBtn.disabled = true;
        try {
          deferredPrompt.prompt();
          if (deferredPrompt.userChoice) await deferredPrompt.userChoice;
        } catch (e) {}
        deferredPrompt = null;
        installBtn.style.display = 'none';
        installBtn.disabled = false;
      });
      document.querySelector('.navbar-right').insertBefore(installBtn, document.querySelector('.navbar-right').firstChild);
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      makeInstallBtn();
      if (installBtn) installBtn.style.display = 'inline-flex';
    });
    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      if (installBtn) installBtn.style.display = 'none';
    });
    makeInstallBtn();
  }

  function setupSettingsEntry() {
    window.gbOpenSettingsPanel = function () { openSiteEmbed('/settings.html', '主题与偏好设置'); };
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('#settings-link') : null;
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      window.gbOpenSettingsPanel();
    }, true);
  }

  function setupUploadTaskCenter() {
    if (window.gbOpenUploadTasks) return;
    var TTL_MS = 24 * 60 * 60 * 1000;
    var RESOURCE_QUEUE_KEY = 'gb_res_upload_queue_v1';
    var MODULES = [
      { kind: 'dm', storage: 'gb_dm_multipart_v1', label: '私信附件' },
      { kind: 'forum', storage: 'gb_forum_video_multipart_v1', label: '论坛视频' },
      { kind: 'resource', storage: 'gb_res_multipart_v1', label: '资源中心' }
    ];
    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]); });
    }
    function bytesFromParts(s) {
      var size = Number(s.size || s.fileSize) || 0;
      var partSize = Number(s.partSize) || 8 * 1024 * 1024;
      var uploaded = Array.isArray(s.uploaded) ? s.uploaded : [];
      var total = 0;
      uploaded.forEach(function (n) {
        n = Number(n);
        if (Number.isInteger(n) && n > 0) total += Math.max(0, Math.min(partSize, size - (n - 1) * partSize));
      });
      return total;
    }
    function abortTask(mod, s) {
      var token = '';
      try { token = localStorage.getItem('greenbox_token') || ''; } catch (e) {}
      if (!token || !s || !s.key || !s.uploadId) return Promise.resolve(false);
      var url = mod.kind === 'dm' ? '/api/dm/multipart/abort' : '/api/resource/multipart/abort';
      var body = mod.kind === 'dm'
        ? { key: s.key, uploadId: s.uploadId }
        : { key: s.key, uploadId: s.uploadId, storageId: s.storageId || 'default' };
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify(body)
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    }
    function readQueuedResourceTasks(pruneExpired) {
      var raw = null;
      try { raw = localStorage.getItem(RESOURCE_QUEUE_KEY); } catch (e) { return []; }
      if (!raw) return [];
      var arr = [];
      try { arr = JSON.parse(raw); } catch (e) { return []; }
      if (!Array.isArray(arr)) return [];
      var out = [];
      var kept = [];
      arr.forEach(function (item) {
        if (!item || !item.id || !item.name) return;
        var created = Number(item.createdAt) || 0;
        if (created > 0 && Date.now() - created > TTL_MS) {
          if (pruneExpired && item.fileId && window.gbUploadFileStore) {
            try { window.gbUploadFileStore.remove(item.fileId); } catch (e) {}
          }
          return;
        }
        kept.push(item);
        out.push({
          module: { kind: 'resource', label: '资源中心', storage: RESOURCE_QUEUE_KEY, isQueue: true },
          state: item, queued: true, name: item.title || item.name, size: Number(item.size) || 0,
          done: 0, pct: 0, createdAt: created, updatedAt: created, speed: 0, eta: 0,
          hasFile: !!item.fileId
        });
      });
      if (pruneExpired && kept.length !== arr.length) {
        try { localStorage.setItem(RESOURCE_QUEUE_KEY, JSON.stringify(kept)); } catch (e) {}
      }
      return out;
    }
    function removeQueuedResourceTask(id) {
      try {
        var arr = JSON.parse(localStorage.getItem(RESOURCE_QUEUE_KEY) || '[]');
        if (!Array.isArray(arr)) return null;
        var idx = arr.findIndex(function (item) { return item && item.id === id; });
        if (idx < 0) return null;
        var item = arr.splice(idx, 1)[0];
        localStorage.setItem(RESOURCE_QUEUE_KEY, JSON.stringify(arr));
        if (item.fileId && window.gbUploadFileStore) { try { window.gbUploadFileStore.remove(item.fileId); } catch (e) {} }
        try { window.dispatchEvent(new CustomEvent('gb-resource-queue-change')); } catch (e) {}
        return item;
      } catch (e) { return null; }
    }
    function readTasks(pruneExpired) {
      var out = [];
      MODULES.forEach(function (mod) {
        var raw = null;
        try { raw = localStorage.getItem(mod.storage); } catch (e) { return; }
        if (!raw) return;
        try {
          var s = JSON.parse(raw);
          if (!s || typeof s !== 'object' || !s.key || !s.uploadId) return;
          var size = Number(s.size || s.fileSize) || 0;
          var created = Number(s.createdAt || s.savedAt) || 0;
          if (created > 0 && Date.now() - created > TTL_MS) {
            if (pruneExpired) {
              try { localStorage.removeItem(mod.storage); } catch (e) {}
              if (s.fileId && window.gbUploadFileStore) { try { window.gbUploadFileStore.remove(s.fileId); } catch (e) {} }
              try { abortTask(mod, s); } catch (e) {}
            }
            return;
          }
          var done = bytesFromParts(s);
          out.push({
            module: mod, state: s, name: s.name || s.filename || '未命名文件', size: size, done: done,
            pct: size > 0 ? Math.max(0, Math.min(100, Math.round(done / size * 100))) : 0,
            createdAt: created,
            updatedAt: Number(s.updatedAt || 0),
            speed: Number(s.transferSpeed) || 0,
            eta: Number(s.etaSeconds) || 0,
            hasFile: !!(s.fileId && s.name)
          });
        } catch (e) {}
      });
      readQueuedResourceTasks(pruneExpired).forEach(function (task) { out.push(task); });
      out.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      return out;
    }
    function refreshTaskCount() {
      var el = document.getElementById('gbUploadTaskCount');
      if (!el) return;
      var count = readTasks(false).length;
      el.textContent = count > 99 ? '99+' : String(count);
      el.style.display = count > 0 ? 'inline-flex' : 'none';
    }
    function formatTaskBytes(n) {
      n = Number(n) || 0;
      if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
      if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
      if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
      return Math.round(n) + ' B';
    }
    function timeLabel(ts) {
      if (!ts) return '保存时间未知';
      var d = new Date(ts);
      return isNaN(d.getTime()) ? '保存时间未知' : d.toLocaleString('zh-CN');
    }
    function readUploadHistory() {
      try {
        var list = JSON.parse(localStorage.getItem('gb_upload_history_v1') || '[]');
        return Array.isArray(list) ? list.filter(function (x) { return x && x.name; }) : [];
      } catch (e) { return []; }
    }
    function recordUploadHistory(entry) {
      if (!entry) return;
      try {
        var list = readUploadHistory();
        list.unshift({
          module: entry.module || 'dm',
          name: String(entry.name || '未命名文件'),
          size: Number(entry.size) || 0,
          status: entry.status === 'cancelled' ? 'cancelled' : 'completed',
          at: Number(entry.at) || Date.now()
        });
        localStorage.setItem('gb_upload_history_v1', JSON.stringify(list.slice(0, 30)));
      } catch (e) {}
    }
    function renderUploadHistory(overlay) {
      var wrap = overlay.querySelector('#gbUploadHistoryWrap');
      if (!wrap) return;
      var items = readUploadHistory();
      if (!items.length) { wrap.style.display = 'none'; wrap.innerHTML = ''; return; }
      wrap.style.display = 'block';
      var labels = { dm: '私信附件', forum: '论坛视频', resource: '资源中心' };
      var html = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;padding-top:12px;border-top:1px solid var(--border,#dbe7dc);"><b style="font-size:.86rem;">最近上传记录</b><button type="button" id="gbUploadHistoryClear" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--muted,#64748b);border-radius:8px;padding:4px 8px;font:inherit;font-size:.73rem;cursor:pointer;">清空记录</button></div>';
      items.slice(0, 10).forEach(function (h) {
        var cancelled = h.status === 'cancelled';
        html += '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;padding:8px 0;border-bottom:1px dashed var(--border,#dbe7dc);"><div style="min-width:0;"><b style="font-size:.8rem;word-break:break-word;">' + esc(h.name) + '</b> <span style="font-size:.7rem;color:var(--muted,#64748b);">' + esc(labels[h.module] || '上传') + '</span><div style="font-size:.72rem;color:var(--muted,#64748b);margin-top:3px;">' + esc(formatTaskBytes(h.size)) + ' · ' + esc(timeLabel(h.at)) + '</div></div><span style="color:' + (cancelled ? '#64748b' : '#16a34a') + ';font-size:.73rem;font-weight:700;white-space:nowrap;">' + (cancelled ? '已取消' : '已完成') + '</span></div>';
      });
      wrap.innerHTML = html;
      wrap.querySelector('#gbUploadHistoryClear').addEventListener('click', function () {
        try { localStorage.removeItem('gb_upload_history_v1'); } catch (e) {}
        renderUploadHistory(overlay);
      });
    }
    function routeFor(task) {
      var s = task.state;
      if (task.module.kind === 'dm') {
        if (s.groupId) return '#/messages?group=' + encodeURIComponent(s.groupId);
        if (s.to) return '#/messages?c=' + encodeURIComponent(s.to);
        return '#/messages';
      }
      if (task.module.kind === 'forum') return '#/forum?resumeUpload=forum';
      return '#/resources?resumeUpload=resources';
    }
    function goTask(task) {
      var modal = document.getElementById('gbUploadTasksOverlay');
      if (modal && modal.__gbClose) modal.__gbClose();
      var hash = routeFor(task);
      if (window.__gbSpaRouter) location.hash = hash;
      else location.href = '/index.html' + hash;
    }
    function renderTasks(overlay) {
      var body = overlay.querySelector('#gbUploadTasksBody');
      if (!body) return;
      var tasks = readTasks(true);
      refreshTaskCount();
      if (!tasks.length) {
        body.innerHTML = '<div style="padding:26px 0;text-align:center;color:var(--muted,#64748b);font-size:.86rem;">当前没有未完成的上传任务</div>';
        renderUploadHistory(overlay);
        return;
      }
      var html = '';
      tasks.forEach(function (t, idx) {
        html += '<div style="padding:12px;border:1px solid var(--border,#dbe7dc);border-radius:12px;margin-bottom:10px;">' +
          '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">' +
          '<div style="min-width:0;"><b style="word-break:break-word;color:var(--text,#1b2b22);">' + esc(t.name) + '</b> <span style="font-size:.72rem;color:var(--muted,#64748b);white-space:nowrap;">' + esc(t.module.label) + '</span></div>' +
          '<div style="font-size:.74rem;color:var(--muted,#64748b);white-space:nowrap;">' + (t.queued ? '等待上传' : esc(formatTaskBytes(t.done) + ' / ' + formatTaskBytes(t.size) + ' · ' + t.pct + '%')) + '</div>' +
          '</div>' +
          '<div style="height:5px;background:var(--bg-alt,#eef3ef);border-radius:999px;overflow:hidden;margin:8px 0 6px;"><div style="height:100%;width:' + t.pct + '%;background:var(--primary,#16a34a);border-radius:999px;"></div></div>' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;font-size:.75rem;color:var(--muted,#64748b);"><span>' + esc(timeLabel(t.createdAt)) + (t.speed > 0 ? ' · 上次 ' + esc(formatTaskBytes(t.speed) + '/s') : '') + (t.eta > 0 ? ' · 剩余约 ' + t.eta + ' 秒' : '') + (t.hasFile ? ' · 原文件已保存到本机' : '') + '</span><div style="display:flex;gap:6px;">' +
          '<button type="button" data-task-continue="' + idx + '" class="btn-upload" style="width:auto;padding:5px 10px;font-size:.76rem;">' + (t.queued ? '查看队列' : (t.hasFile ? '继续上传（无需重选）' : '继续上传')) + '</button>' +
          '<button type="button" data-task-cancel="' + idx + '" class="btn-upload" style="width:auto;padding:5px 10px;font-size:.76rem;background:#dc2626;">' + (t.queued ? '移出队列' : '取消并清理') + '</button>' +
          '</div></div></div>';
      });
      body.innerHTML = html;
      body.querySelectorAll('[data-task-continue]').forEach(function (b) {
        b.addEventListener('click', function () { goTask(tasks[Number(b.getAttribute('data-task-continue'))]); });
      });
      body.querySelectorAll('[data-task-cancel]').forEach(function (b) {
        b.addEventListener('click', async function () {
          var task = tasks[Number(b.getAttribute('data-task-cancel'))];
          if (!task) return;
          if (b.disabled) return;
          var cancelText = task.queued ? '确定将“' + task.name + '”移出上传队列吗？' : '确定取消上传任务“' + task.name + '”？已上传分片会被清理。';
          var ok = window.gbConfirm
            ? await window.gbConfirm(cancelText, { title: task.queued ? '移出上传队列' : '取消上传任务', danger: true, okText: task.queued ? '移出队列' : '取消任务' })
            : window.confirm(cancelText);
          if (!ok) return;
          b.disabled = true;
          if (task.queued) {
            removeQueuedResourceTask(task.state.id);
          } else {
            await abortTask(task.module, task.state);
            try { localStorage.removeItem(task.module.storage); } catch (e) {}
            if (task.state.fileId && window.gbUploadFileStore) { try { await window.gbUploadFileStore.remove(task.state.fileId); } catch (e) {} }
          }
          recordUploadHistory({ module: task.module.kind, name: task.name, size: task.size, status: 'cancelled' });
          refreshTaskCount();
          renderTasks(overlay);
        });
      });
      renderUploadHistory(overlay);
    }
    function openTasksModal() {
      if (document.getElementById('gbUploadTasksOverlay')) return;
      var overlay = document.createElement('div');
      overlay.id = 'gbUploadTasksOverlay';
      overlay.className = 'gb-upload-tasks-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10015;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.55);backdrop-filter:blur(4px);';
      overlay.innerHTML = '<div style="width:min(640px,100%);max-height:86vh;overflow:auto;background:var(--card-bg,#fff);color:var(--text,#1b2b22);border:1px solid var(--border,#dbe7dc);border-radius:18px;box-shadow:0 24px 70px rgba(0,0,0,.3);padding:16px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;"><h3 style="margin:0;font-size:1.05rem;">上传任务</h3><button type="button" id="gbUploadTasksClose" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:5px 10px;font:inherit;font-size:.78rem;cursor:pointer;">关闭</button></div>' +
        '<div style="color:var(--muted,#64748b);font-size:.76rem;line-height:1.7;margin-bottom:10px;">任务记录保存在本浏览器，最长保留 24 小时。原文件副本保存在本机 IndexedDB 中，刷新页面后点击继续上传即可恢复，无需重新选择；过大的文件或存储不可用时仍可重新选择同一个文件继续。正在上传的任务请先暂停后再刷新。</div>' +
        '<div id="gbUploadTasksBody"></div><div id="gbUploadHistoryWrap" style="display:none;"></div></div>';
      document.body.appendChild(overlay);
      function close() {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
      }
      function onKey(e) { if (e.key === 'Escape') close(); }
      overlay.__gbClose = close;
      overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
      overlay.querySelector('#gbUploadTasksClose').addEventListener('click', close);
      document.addEventListener('keydown', onKey);
      renderTasks(overlay);
    }
    var right = document.querySelector('.navbar-right');
    if (right && !document.getElementById('gbUploadTasksBtn')) {
      var btn = document.createElement('button');
      btn.id = 'gbUploadTasksBtn'; btn.type = 'button'; btn.title = '上传任务中心';
      btn.style.cssText = 'display:inline-flex;align-items:center;gap:4px;border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:5px 8px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer;white-space:nowrap;';
      btn.innerHTML = '上传任务<span id="gbUploadTaskCount" style="display:none;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;line-height:16px;text-align:center;font-weight:800;">0</span>';
      btn.addEventListener('click', openTasksModal);
      right.insertBefore(btn, right.firstChild);
    }
    window.gbOpenUploadTasks = openTasksModal;
    window.gbRefreshUploadTasks = refreshTaskCount;
    window.gbRecordUploadHistory = recordUploadHistory;
    refreshTaskCount();
    setInterval(refreshTaskCount, 15000);
    window.addEventListener('storage', refreshTaskCount);
    window.addEventListener('focus', refreshTaskCount);
  }

  function setupFavoritesPanel() {
    if (window.gbOpenFavoritesPanel) return;
    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]); });
    }
    function getToken() {
      try { return localStorage.getItem('greenbox_token') || ''; } catch (e) { return ''; }
    }
    async function requestJson(url, options) {
      var res = await fetch(url, Object.assign({ headers: { 'Authorization': 'Bearer ' + getToken() } }, options || {}));
      var data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) throw new Error((data && data.error) || ('请求失败（' + res.status + '）'));
      return data;
    }
    function favoriteTime(ts) {
      if (!ts) return '较早收藏';
      var d = new Date(Number(ts));
      return isNaN(d.getTime()) ? '较早收藏' : '收藏于 ' + d.toLocaleString('zh-CN');
    }
    function stripHtml(s) {
      return String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function moduleLabel(kind) {
      return kind === 'tool' ? '工具箱' : kind === 'forum' ? '论坛' : '资源';
    }
    function openFavoritesPanel() {
      if (document.getElementById('gbFavoritesOverlay')) return;
      var overlay = document.createElement('div');
      overlay.id = 'gbFavoritesOverlay';
      overlay.className = 'gb-favorites-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10016;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.55);backdrop-filter:blur(4px);';
      overlay.innerHTML = '<div style="width:min(760px,100%);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;background:var(--card-bg,#fff);color:var(--text,#1b2b22);border:1px solid var(--border,#dbe7dc);border-radius:18px;box-shadow:0 24px 70px rgba(0,0,0,.3);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:15px 16px 8px;"><h3 style="margin:0;font-size:1.08rem;">我的收藏</h3><button type="button" id="gbFavoritesShare" style="border:1px solid var(--primary,#16a34a);background:transparent;color:var(--primary,#16a34a);border-radius:8px;padding:5px 10px;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;">分享收藏夹</button><button type="button" id="gbFavoritesUnshare" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--muted,#64748b);border-radius:8px;padding:5px 10px;font:inherit;font-size:.78rem;cursor:pointer;">取消分享</button><button type="button" id="gbFavoritesClose" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:5px 10px;font:inherit;font-size:.78rem;cursor:pointer;">关闭</button></div>' +
        '<div style="padding:0 16px 10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;"><input id="gbFavoritesSearch" type="search" placeholder="搜索标题或简介" autocomplete="off" style="flex:1 1 220px;min-width:160px;border:1px solid var(--border,#dbe7dc);border-radius:9px;background:var(--bg,#f6faf5);color:var(--text,#1b2b22);padding:7px 10px;font:inherit;font-size:.82rem;"><select id="gbFavoritesSort" style="border:1px solid var(--border,#dbe7dc);border-radius:9px;background:var(--bg,#f6faf5);color:var(--text,#1b2b22);padding:7px 9px;font:inherit;font-size:.8rem;"><option value="new">最近收藏优先</option><option value="old">最早收藏优先</option></select><select id="gbFavoritesFolder" aria-label="按分组筛选" style="border:1px solid var(--border,#dbe7dc);border-radius:9px;background:var(--bg,#f6faf5);color:var(--text,#1b2b22);padding:7px 9px;font:inherit;font-size:.8rem;"><option value="all">全部分组</option></select></div>' +
        '<div id="gbFavoritesTabs" style="display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 10px;"></div>' +
        '<div id="gbFavoritesStatus" style="padding:0 16px;color:var(--muted,#64748b);font-size:.78rem;"></div>' +
        '<div id="gbFavoritesList" style="padding:0 16px 16px;overflow:auto;"></div></div>';
      document.body.appendChild(overlay);
      var state = { items: [], tab: 'all', query: '', sort: 'new', folder: 'all', loading: true, error: '' };
      var searchEl = overlay.querySelector('#gbFavoritesSearch');
      var sortEl = overlay.querySelector('#gbFavoritesSort');
      var folderEl = overlay.querySelector('#gbFavoritesFolder');
      var tabsEl = overlay.querySelector('#gbFavoritesTabs');
      var statusEl = overlay.querySelector('#gbFavoritesStatus');
      var listEl = overlay.querySelector('#gbFavoritesList');
      function close() {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
      }
      function onKey(e) { if (e.key === 'Escape') close(); }
      overlay.__gbClose = close;
      overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
      overlay.querySelector('#gbFavoritesClose').addEventListener('click', close);
      var shareBtn = overlay.querySelector('#gbFavoritesShare');
      if (shareBtn) shareBtn.addEventListener('click', async function () {
        if (shareBtn.disabled) return;
        shareBtn.disabled = true;
        try {
          var shared = await requestJson('/api/user/favorite-share', { method: 'POST' });
          var shareUrl = location.origin + shared.url;
          var copied = false;
          try { await navigator.clipboard.writeText(shareUrl); copied = true; } catch (e) {}
          statusEl.textContent = (copied ? '分享链接已复制：' : '分享链接：') + shareUrl + '（当前收藏快照，重新分享可更新）';
        } catch (e) { statusEl.textContent = '分享失败：' + (e.message || '请稍后重试'); }
        finally { shareBtn.disabled = false; }
      });
      var unshareBtn = overlay.querySelector('#gbFavoritesUnshare');
      if (unshareBtn) unshareBtn.addEventListener('click', async function () {
        if (unshareBtn.disabled) return;
        unshareBtn.disabled = true;
        try { await requestJson('/api/user/favorite-share', { method: 'DELETE' }); statusEl.textContent = '已取消分享，旧分享链接已失效。'; }
        catch (e) { statusEl.textContent = '取消分享失败：' + (e.message || '请稍后重试'); }
        finally { unshareBtn.disabled = false; }
      });

      document.addEventListener('keydown', onKey);

      function filteredItems() {
        var q = state.query.trim().toLowerCase();
        var list = state.items.filter(function (it) {
          if (state.tab !== 'all' && it.module !== state.tab) return false;
          if (state.folder !== 'all' && (it.folder || '') !== state.folder) return false;
          if (!q) return true;
          return (it.title + ' ' + it.description + ' ' + it.searchText + ' ' + (it.folder || '') + ' ' + ((it.tags || []).join(' ')) + ' ' + (it.note || '')).toLowerCase().indexOf(q) !== -1;
        });
        list.sort(function (a, b) {
          if (state.sort === 'old') return (a.favAt || Number.MAX_SAFE_INTEGER) - (b.favAt || Number.MAX_SAFE_INTEGER);
          return (b.favAt || 0) - (a.favAt || 0);
        });
        return list;
      }

      function renderFolderOptions() {
        if (!folderEl) return;
        var folders = [];
        state.items.forEach(function (it) { if (it.folder && folders.indexOf(it.folder) === -1) folders.push(it.folder); });
        folders.sort(function (a, b) { return a.localeCompare(b, 'zh-CN'); });
        if (state.folder !== 'all' && folders.indexOf(state.folder) === -1) state.folder = 'all';
        folderEl.innerHTML = '<option value="all">全部分组</option>' + folders.map(function (f) { return '<option value="' + esc(f) + '">' + esc(f) + '</option>'; }).join('');
        folderEl.value = state.folder;
      }

      function renderTabs() {
        var counts = { all: state.items.length, tool: 0, forum: 0, resource: 0 };
        state.items.forEach(function (it) { counts[it.module] = (counts[it.module] || 0) + 1; });
        var tabs = [['all', '全部'], ['tool', '工具箱'], ['forum', '论坛'], ['resource', '资源']];
        tabsEl.innerHTML = tabs.map(function (t) {
          var on = state.tab === t[0];
          return '<button type="button" data-fav-tab="' + t[0] + '" style="border:1px solid ' + (on ? 'var(--primary,#16a34a)' : 'var(--border,#dbe7dc)') + ';background:' + (on ? 'var(--primary-light,#e8f5ec)' : 'transparent') + ';color:' + (on ? 'var(--primary-dark,#0f5e2c)' : 'var(--text,#1b2b22)') + ';border-radius:999px;padding:5px 10px;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;">' + t[1] + ' ' + counts[t[0]] + '</button>';
        }).join('');
        tabsEl.querySelectorAll('[data-fav-tab]').forEach(function (b) {
          b.addEventListener('click', function () { state.tab = b.getAttribute('data-fav-tab'); renderTabs(); renderList(); });
        });
      }

      function renderList() {
        renderFolderOptions();
        if (state.loading) {
          statusEl.textContent = '正在加载收藏…';
          listEl.innerHTML = '';
          return;
        }
        if (state.error) {
          statusEl.textContent = '';
          if (state.error === '__login__') {
            listEl.innerHTML = '<div style="padding:30px 4px;text-align:center;color:var(--muted,#64748b);font-size:.86rem;">登录后可以集中查看工具箱、论坛帖子和资源的收藏。<br><a href="/login.html" style="display:inline-block;margin-top:10px;color:var(--primary,#16a34a);font-weight:700;">去登录</a></div>';
          } else {
            listEl.innerHTML = '<div style="padding:30px 4px;text-align:center;color:#dc2626;font-size:.86rem;">收藏加载失败：' + esc(state.error) + '</div>';
          }
          return;
        }
        var list = filteredItems();
        statusEl.textContent = list.length ? ('共 ' + list.length + ' 条收藏') : '';
        if (!list.length) {
          listEl.innerHTML = '<div style="padding:30px 4px;text-align:center;color:var(--muted,#64748b);font-size:.86rem;">' + (state.items.length ? '没有匹配的收藏' : '还没有收藏内容') + '</div>';
          return;
        }
        var html = '';
        list.forEach(function (it, idx) {
          var extras = '';
          if (it.folder) extras += '<span style="display:inline-block;margin-right:8px;font-size:.72rem;color:#075985;background:#e0f2fe;border-radius:999px;padding:2px 7px;">分组：' + esc(it.folder) + '</span>';
          if (it.tags && it.tags.length) extras += '<span style="display:inline-block;margin-right:8px;font-size:.72rem;color:#64748b;">标签：' + esc(it.tags.join('、')) + '</span>';
          if (it.note) extras += '<div style="margin:5px 0 0;color:var(--muted,#64748b);font-size:.76rem;line-height:1.5;word-break:break-word;">备注：' + esc(it.note) + '</div>';
          html += '<div style="padding:12px;border:1px solid var(--border,#dbe7dc);border-radius:12px;margin:0 0 10px;">' +
            '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;"><div style="min-width:0;"><span style="display:inline-block;font-size:.69rem;font-weight:700;color:#166534;background:#dcfce7;border-radius:999px;padding:2px 7px;margin-right:6px;vertical-align:middle;">' + moduleLabel(it.module) + '</span><b style="word-break:break-word;font-size:.92rem;">' + esc(it.title) + '</b></div><button type="button" data-fav-remove="' + idx + '" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--muted,#64748b);border-radius:8px;padding:4px 8px;font:inherit;font-size:.73rem;cursor:pointer;white-space:nowrap;">取消收藏</button></div>' +
            (it.description ? '<div style="margin:5px 0 0;color:var(--muted,#64748b);font-size:.79rem;line-height:1.55;word-break:break-word;">' + esc(it.description) + '</div>' : '') +
            extras +
            '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;"><span style="color:var(--muted,#64748b);font-size:.73rem;">' + esc(favoriteTime(it.favAt)) + '</span><button type="button" data-fav-edit="' + idx + '" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:5px 10px;font:inherit;font-size:.76rem;cursor:pointer;">整理</button><button type="button" data-fav-open="' + idx + '" style="border:1px solid var(--border,#dbe7dc);background:var(--bg,#f6faf5);color:var(--text,#1b2b22);border-radius:8px;padding:5px 10px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer;">打开</button></div></div>';
        });
        listEl.innerHTML = html;
        listEl.querySelectorAll('[data-fav-open]').forEach(function (b) {
          b.addEventListener('click', function () { openItem(list[Number(b.getAttribute('data-fav-open'))]); });
        });
        listEl.querySelectorAll('[data-fav-remove]').forEach(function (b) {
          b.addEventListener('click', async function () {
            var it = list[Number(b.getAttribute('data-fav-remove'))];
            if (!it || b.disabled) return;
            b.disabled = true;
            try {
              if (it.module === 'tool') {
                await requestJson('/api/user/tool-favorites', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getToken() }, body: JSON.stringify({ url: it.id }) });
              } else if (it.module === 'forum') {
                await requestJson('/api/forum/posts/' + encodeURIComponent(it.id) + '/favorite', { method: 'POST' });
              } else {
                await requestJson('/api/user/favorites/' + encodeURIComponent(it.id), { method: 'POST' });
              }
              state.items = state.items.filter(function (x) { return !(x.module === it.module && x.id === it.id); });
              renderTabs();
              renderList();
            } catch (e) {
              statusEl.textContent = '取消收藏失败：' + (e.message || '请稍后重试');
              b.disabled = false;
            }
          });
        });
        listEl.querySelectorAll('[data-fav-edit]').forEach(function (b) {
          b.addEventListener('click', function () { openFavEdit(list[Number(b.getAttribute('data-fav-edit'))]); });
        });
      }

      function openFavEdit(it) {
        if (!it) return;
        var old = overlay.querySelector('#gbFavEditOverlay');
        if (old) old.remove();
        var edit = document.createElement('div');
        edit.id = 'gbFavEditOverlay';
        edit.style.cssText = 'position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.45);';
        var folderSuggest = [];
        state.items.forEach(function (x) { if (x.folder && folderSuggest.indexOf(x.folder) === -1) folderSuggest.push(x.folder); });
        edit.innerHTML = '<div style="width:min(460px,100%);background:var(--card-bg,#fff);color:var(--text,#1b2b22);border:1px solid var(--border,#dbe7dc);border-radius:14px;padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.25);">' +
          '<h4 style="margin:0 0 10px;font-size:.96rem;">整理收藏</h4>' +
          '<div style="font-size:.78rem;color:var(--muted,#64748b);margin-bottom:10px;word-break:break-word;">' + esc(it.title) + '</div>' +
          '<label style="display:block;font-size:.78rem;font-weight:700;margin-bottom:4px;">分组</label>' +
          '<input id="gbFavEditFolder" list="gbFavFolderList" maxlength="30" placeholder="例如：常用、学习资料、稍后再看" style="width:100%;box-sizing:border-box;border:1px solid var(--border,#dbe7dc);border-radius:8px;background:var(--bg,#f6faf5);color:var(--text,#1b2b22);padding:7px 9px;font:inherit;font-size:.82rem;">' +
          '<datalist id="gbFavFolderList">' + folderSuggest.map(function (f) { return '<option value="' + esc(f) + '"></option>'; }).join('') + '</datalist>' +
          '<label style="display:block;font-size:.78rem;font-weight:700;margin:10px 0 4px;">标签</label>' +
          '<input id="gbFavEditTags" maxlength="160" placeholder="多个标签用逗号或空格分隔" style="width:100%;box-sizing:border-box;border:1px solid var(--border,#dbe7dc);border-radius:8px;background:var(--bg,#f6faf5);color:var(--text,#1b2b22);padding:7px 9px;font:inherit;font-size:.82rem;">' +
          '<label style="display:block;font-size:.78rem;font-weight:700;margin:10px 0 4px;">备注</label>' +
          '<textarea id="gbFavEditNote" rows="3" maxlength="300" placeholder="给这条收藏写点说明" style="width:100%;box-sizing:border-box;border:1px solid var(--border,#dbe7dc);border-radius:8px;background:var(--bg,#f6faf5);color:var(--text,#1b2b22);padding:7px 9px;font:inherit;font-size:.82rem;resize:vertical;"></textarea>' +
          '<div id="gbFavEditStatus" style="min-height:18px;color:#dc2626;font-size:.76rem;margin-top:7px;"></div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;"><button type="button" id="gbFavEditCancel" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:6px 12px;font:inherit;font-size:.8rem;cursor:pointer;">取消</button><button type="button" id="gbFavEditSave" style="border:0;background:var(--primary,#16a34a);color:#fff;border-radius:8px;padding:6px 14px;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer;">保存</button></div></div>';
        overlay.appendChild(edit);
        var folderInput = edit.querySelector('#gbFavEditFolder');
        var tagsInput = edit.querySelector('#gbFavEditTags');
        var noteInput = edit.querySelector('#gbFavEditNote');
        var status = edit.querySelector('#gbFavEditStatus');
        folderInput.value = it.folder || '';
        tagsInput.value = (it.tags || []).join(', ');
        noteInput.value = it.note || '';
        function closeEdit() { edit.remove(); }
        edit.querySelector('#gbFavEditCancel').addEventListener('click', closeEdit);
        edit.addEventListener('click', function (e) { if (e.target === edit) closeEdit(); });
        edit.querySelector('#gbFavEditSave').addEventListener('click', async function () {
          var saveBtn = this;
          if (saveBtn.disabled) return;
          saveBtn.disabled = true;
          status.textContent = '';
          try {
            var saved = await requestJson('/api/user/favorite-meta', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getToken() },
              body: JSON.stringify({ key: it.module + ':' + it.id, folder: folderInput.value, tags: tagsInput.value, note: noteInput.value })
            });
            var m = saved.meta || {};
            it.folder = m.folder || '';
            it.tags = Array.isArray(m.tags) ? m.tags : [];
            it.note = m.note || '';
            closeEdit();
            renderTabs();
            renderList();
          } catch (e) {
            status.textContent = e.message || '保存失败';
            saveBtn.disabled = false;
          }
        });
      }

      function openItem(it) {
        if (!it) return;
        close();
        if (it.module === 'tool') { window.open(it.url, '_blank', 'noopener'); return; }
        if (it.module === 'forum') {
          if (window.__gbSpaRouter) location.hash = '#/forum?post=' + encodeURIComponent(it.id);
          else location.href = '/forum.html?post=' + encodeURIComponent(it.id);
          return;
        }
        location.href = '/resource.html?id=' + encodeURIComponent(it.id);
      }

      async function loadFavorites() {
        if (!getToken()) { state.loading = false; state.error = '__login__'; renderTabs(); renderList(); return; }
        try {
          var results = await Promise.all([
            requestJson('/api/user/tool-favorites').catch(function () { return { items: [] }; }),
            requestJson('/api/forum/favorites').catch(function () { return []; }),
            requestJson('/api/user/favorites').catch(function () { return { items: [] }; }),
            requestJson('/api/user/favorite-meta').catch(function () { return { items: {} }; })
          ]);
          var items = [];
          (results[0].items || []).forEach(function (t) {
            if (!t || !(t.url || t.id)) return;
            items.push({ module: 'tool', id: t.url || t.id, url: t.url || t.id, title: t.name || t.title || '未命名工具', description: t.description || '', favAt: Number(t.favoritedAt || t.at || 0), searchText: (t.name || '') + ' ' + (t.description || '') });
          });
          (Array.isArray(results[1]) ? results[1] : []).forEach(function (p) {
            if (!p || !p.id) return;
            var d = p.excerpt || stripHtml(p.content || '').slice(0, 140);
            items.push({ module: 'forum', id: p.id, title: p.title || '未命名帖子', description: d, favAt: Number(p.favoritedAt || 0), searchText: (p.title || '') + ' ' + d + ' ' + (p.author || '') });
          });
          ((results[2] && results[2].items) || []).forEach(function (r) {
            if (!r || !r.id) return;
            var desc = [r.category || '资源', r.uploader || '', r.fileSize ? formatFavBytes(r.fileSize) : ''].filter(Boolean).join(' · ');
            items.push({ module: 'resource', id: r.id, title: r.title || '未命名资源', description: desc, favAt: Number(r.favoritedAt || 0), searchText: (r.title || '') + ' ' + desc });
          });
          var metaMap = (results[3] && results[3].items) || {};
          items.forEach(function (it) {
            var m = metaMap[it.module + ':' + it.id] || {};
            it.folder = String(m.folder || '');
            it.tags = Array.isArray(m.tags) ? m.tags : [];
            it.note = String(m.note || '');
          });
          state.items = items;
        } catch (e) { state.error = e.message || '加载失败'; }
        state.loading = false;
        renderTabs();
        renderList();
      }
      function formatFavBytes(n) {
        n = Number(n) || 0;
        if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
        if (n >= 1048576) return (n / 1048576).toFixed(2) + ' MB';
        if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
        return n + ' B';
      }
      searchEl.addEventListener('input', function () { state.query = searchEl.value; renderList(); });
      sortEl.addEventListener('change', function () { state.sort = sortEl.value; renderList(); });
      folderEl.addEventListener('change', function () { state.folder = folderEl.value; renderList(); });
      renderTabs();
      renderList();
      loadFavorites();
    }
    window.gbOpenFavoritesPanel = openFavoritesPanel;
  }


  function setupHomeQuickPanels() {
    if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
    var dock = document.createElement('div');
    dock.id = 'gbHomeQuickDock';
    dock.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 2px;padding:9px 12px;border:1px solid var(--border,#dbe7dc);border-radius:12px;background:var(--card-bg,#fff);font-size:.8rem;';
    dock.innerHTML = '<span style="color:var(--muted,#64748b);font-weight:700;margin-right:2px;">快捷入口</span>';
    [['__upload_tasks__','上传任务'],['__favorites__','我的收藏'],['/settings.html','主题设置'],['/notifications.html','通知中心'],['/feedback.html','意见反馈'],['/profile.html','个人中心'],['/ai-media.html','AI 创作'],['/mystorage.html','云存储']].forEach(function (entry) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = entry[1];
      b.style.cssText = 'border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:999px;padding:5px 10px;font:inherit;cursor:pointer;';
      b.addEventListener('click', function () {
        if (entry[0] === '__upload_tasks__') { if (window.gbOpenUploadTasks) window.gbOpenUploadTasks(); return; }
        if (entry[0] === '__favorites__') { if (window.gbOpenFavoritesPanel) window.gbOpenFavoritesPanel(); return; }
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


  function setupHomeRecentTools() {
    if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
    var storageKey = 'gb_recent_tools_v1';
    var section = document.createElement('section');
    section.id = 'gbRecentTools';
    section.setAttribute('aria-label', '最近使用的工具');
    section.innerHTML = '<div class="gb-recent-head"><h2 class="gb-recent-title">最近使用</h2><button type="button" class="gb-recent-clear">清空记录</button></div><div class="gb-recent-list"></div>';
    var dock = document.getElementById('gbHomeQuickDock');
    var hero = document.querySelector('main .hero');
    if (dock && dock.parentNode) dock.parentNode.insertBefore(section, dock.nextSibling);
    else if (hero && hero.parentNode) hero.parentNode.insertBefore(section, hero.nextSibling);
    else return;
    var listEl = section.querySelector('.gb-recent-list');
    var clearBtn = section.querySelector('.gb-recent-clear');
    function read() {
      try {
        var value = JSON.parse(localStorage.getItem(storageKey) || '[]');
        return Array.isArray(value) ? value.filter(function (x) { return x && typeof x.url === 'string' && x.url; }).slice(0, 4) : [];
      } catch (e) { return []; }
    }
    function render() {
      var items = read();
      listEl.textContent = '';
      if (!items.length) {
        var empty = document.createElement('div');
        empty.className = 'gb-recent-empty';
        empty.textContent = '你打开过的工具会显示在这里，方便下次快速继续。';
        listEl.appendChild(empty);
        clearBtn.hidden = true;
        return;
      }
      clearBtn.hidden = false;
      items.forEach(function (item) {
        var link = document.createElement('a');
        link.className = 'gb-recent-link';
        link.href = item.url;
        link.textContent = item.name || item.url;
        link.title = item.name || item.url;
        listEl.appendChild(link);
      });
    }
    clearBtn.addEventListener('click', function () {
      try { localStorage.removeItem(storageKey); } catch (e) {}
      render();
    });
    window.addEventListener('storage', function (event) {
      if (!event.key || event.key === storageKey) render();
    });
    render();
  }


  function setupHomeWorkspace() {
    if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
    var section = document.createElement('section');
    section.id = 'gbHomeWorkspace';
    section.setAttribute('aria-label', '个性化首页工作区');
    section.innerHTML = '<div class="gb-home-workspace-head"><div><h2>我的首页工作区</h2><p>整理今天要做的事，也可以自定义首页模块。</p></div><span>本地保存</span></div>' +
      '<div class="gb-home-workspace-grid"><div class="gb-home-todo"><h3>今日待办</h3><form class="gb-home-todo-form"><input type="text" maxlength="80" placeholder="添加一件待办事项…" aria-label="待办事项内容"><button type="submit">添加</button></form><ul class="gb-home-todo-list"></ul><div class="gb-home-todo-foot"></div></div>' +
      '<div class="gb-home-layout"><h3>首页模块</h3><p>打开或隐藏你常用的内容区域。</p><div class="gb-home-layout-options"></div></div></div>';
    var recent = document.getElementById('gbRecentTools');
    var dock = document.getElementById('gbHomeQuickDock');
    var hero = document.querySelector('main .hero');
    var anchor = recent || dock || hero;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(section, anchor.nextSibling);
    else return;

    var todoKey = 'gb_home_todos_v1';
    var layoutKey = 'gb_home_layout_v1';
    var form = section.querySelector('.gb-home-todo-form');
    var input = form.querySelector('input');
    var todoList = section.querySelector('.gb-home-todo-list');
    var todoFoot = section.querySelector('.gb-home-todo-foot');
    var moduleOptions = section.querySelector('.gb-home-layout-options');
    var modules = [
      { selector: '.ai-media-entry', label: 'AI 图像 / 视频' },
      { selector: '.featured-tools', label: '热门工具' },
      { selector: '.online-rooms', label: '在线五子棋' },
      { selector: '.latest-changelog', label: '最新更新' }
    ];
    function readTodos() {
      try { var v = JSON.parse(localStorage.getItem(todoKey) || '[]'); return Array.isArray(v) ? v.filter(function (x) { return x && typeof x.text === 'string'; }).slice(0, 30) : []; } catch (e) { return []; }
    }
    function saveTodos(items) { try { localStorage.setItem(todoKey, JSON.stringify(items.slice(0, 30))); } catch (e) {} }
    function renderTodos() {
      var items = readTodos();
      todoList.textContent = '';
      if (!items.length) {
        var empty = document.createElement('li');
        empty.className = 'gb-home-todo-empty';
        empty.textContent = '还没有待办事项，添加一件今天要完成的事吧。';
        todoList.appendChild(empty);
      }
      items.forEach(function (item, index) {
        var li = document.createElement('li');
        li.className = 'gb-home-todo-item' + (item.done ? ' is-done' : '');
        var check = document.createElement('input');
        check.type = 'checkbox'; check.checked = !!item.done;
        check.setAttribute('aria-label', '完成：' + item.text);
        check.addEventListener('change', function () { var next = readTodos(); if (next[index]) next[index].done = check.checked; saveTodos(next); renderTodos(); });
        var label = document.createElement('span'); label.textContent = item.text;
        var remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '删除'; remove.setAttribute('aria-label', '删除：' + item.text);
        remove.addEventListener('click', function () { saveTodos(readTodos().filter(function (_, i) { return i !== index; })); renderTodos(); });
        li.appendChild(check); li.appendChild(label); li.appendChild(remove); todoList.appendChild(li);
      });
      var done = items.filter(function (x) { return x.done; }).length;
      todoFoot.textContent = items.length ? done + ' / ' + items.length + ' 项已完成' : '最多保存 30 项，内容仅保存在当前浏览器。';
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var value = input.value.trim();
      if (!value) { input.focus(); return; }
      var items = readTodos();
      if (items.length >= 30) { todoFoot.textContent = '待办事项已达 30 项上限，请先删除一些。'; return; }
      items.push({ text: value, done: false, createdAt: Date.now() });
      saveTodos(items); input.value = ''; renderTodos(); input.focus();
    });
    function readLayout() {
      try { var v = JSON.parse(localStorage.getItem(layoutKey) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
    }
    function applyLayout() {
      var prefs = readLayout();
      modules.forEach(function (item) {
        var target = document.querySelector(item.selector);
        if (target) target.classList.toggle('gb-home-module-hidden', prefs[item.selector] === false);
      });
    }
    modules.forEach(function (item) {
      var label = document.createElement('label');
      label.className = 'gb-home-layout-option';
      var check = document.createElement('input');
      check.type = 'checkbox'; check.checked = readLayout()[item.selector] !== false;
      check.addEventListener('change', function () {
        var prefs = readLayout(); prefs[item.selector] = check.checked;
        try { localStorage.setItem(layoutKey, JSON.stringify(prefs)); } catch (e) {}
        applyLayout();
      });
      var textNode = document.createElement('span'); textNode.textContent = item.label;
      label.appendChild(check); label.appendChild(textNode); moduleOptions.appendChild(label);
    });
    applyLayout();
    renderTodos();
  }


  function setupGrowthDashboard() {
    if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
    var token = '';
    try { token = localStorage.getItem('greenbox_token') || ''; } catch (e) {}
    if (!token) return;
    var root = document.createElement('section');
    root.id = 'gbGrowthDashboard';
    root.setAttribute('aria-label', 'GreenBox 成长中心');
    root.innerHTML = '<div class="gb-growth-head"><div><span class="gb-growth-kicker">GREENBOX GROWTH</span><h2>成长中心</h2><p>每天一点点，让你的 GreenBox 旅程持续成长。</p></div></div>' +
      '<div class="gb-growth-summary"><div class="gb-growth-level"><span class="gb-growth-label">当前等级</span><strong id="gbGrowthLevel">—</strong><span id="gbGrowthLevelName">加载中</span></div><div><span class="gb-growth-label">累计经验</span><strong id="gbGrowthXp">—</strong><span>XP</span></div><div><span class="gb-growth-label">连续签到</span><strong id="gbGrowthStreak">—</strong><span>天</span></div></div>' +
      '<div class="gb-growth-progress"><div><span id="gbGrowthProgressText">等级进度</span><strong id="gbGrowthProgressValue">—</strong></div><div class="gb-growth-track"><span id="gbGrowthProgressBar"></span></div></div>' +
      '<div class="gb-growth-actions"><button type="button" id="gbGrowthCheckin">每日签到 +10 XP</button><span id="gbGrowthCheckinStatus" role="status"></span></div>' +
      '<div class="gb-growth-bottom"><div><h3>成就徽章</h3><div id="gbGrowthBadges" class="gb-growth-badges"></div></div><div><h3>成长排行榜</h3><ol id="gbGrowthRanking" class="gb-growth-ranking"><li>正在加载…</li></ol><p id="gbGrowthMyRank" class="gb-growth-my-rank"></p></div></div>';
    var hero = document.querySelector('main .hero');
    if (!hero || !hero.parentNode) return;
    hero.parentNode.insertBefore(root, hero.nextSibling);
    var headers = { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' };
    function text(id, value) { var el = root.querySelector('#' + id); if (el) el.textContent = value; }
    function render(data) {
      text('gbGrowthLevel', 'Lv.' + data.level.level);
      text('gbGrowthLevelName', data.level.name);
      text('gbGrowthXp', String(data.xp));
      text('gbGrowthStreak', String(data.streak));
      text('gbGrowthProgressText', data.level.nextXp ? '距离下一级还差 ' + (data.level.nextXp - data.xp) + ' XP' : '已达到最高等级');
      text('gbGrowthProgressValue', data.level.progress + '%');
      var bar = root.querySelector('#gbGrowthProgressBar');
      if (bar) bar.style.width = data.level.progress + '%';
      var badges = root.querySelector('#gbGrowthBadges');
      badges.textContent = '';
      data.achievements.forEach(function (item) {
        var badge = document.createElement('span');
        badge.className = 'gb-growth-badge' + (item.unlocked ? ' unlocked' : '');
        badge.title = item.desc + (item.unlocked ? '（已解锁）' : '（未解锁）');
        badge.textContent = item.title;
        badges.appendChild(badge);
      });
      var button = root.querySelector('#gbGrowthCheckin');
      if (button) {
        if (data.isAdmin) {
          button.style.display = 'none';
          button.disabled = true;
          text('gbGrowthCheckinStatus', '管理员账号自动显示最高等级');
        } else {
          button.style.display = '';
          button.disabled = !!data.checkedInToday;
          button.textContent = data.checkedInToday ? '今日已签到' : '每日签到 +10 XP';
        }
      }
    }
    fetch('/api/user/growth', { headers: headers }).then(function (r) { if (!r.ok) throw new Error('growth'); return r.json(); }).then(render).catch(function () {
      text('gbGrowthLevelName', '成长数据暂时无法加载');
      var btn = root.querySelector('#gbGrowthCheckin'); if (btn) btn.disabled = true;
    });
    fetch('/api/leaderboard/growth', { headers: headers }).then(function (r) { if (!r.ok) throw new Error('ranking'); return r.json(); }).then(function (data) {
      var list = root.querySelector('#gbGrowthRanking'); list.textContent = '';
      if (!data.entries.length) { var empty = document.createElement('li'); empty.textContent = data.isAdmin ? '暂无其他用户的成长记录。' : '还没有上榜记录，来完成首次签到吧。'; list.appendChild(empty); }
      data.entries.forEach(function (item, index) {
        var li = document.createElement('li');
        var name = document.createElement('span'); name.textContent = (index + 1) + '. ' + (item.displayName || item.username);
        var score = document.createElement('strong'); score.textContent = item.xp + ' XP';
        li.appendChild(name); li.appendChild(score); list.appendChild(li);
      });
      text('gbGrowthMyRank', data.isAdmin ? '管理员账号不参与成长排行榜' : (data.myRank ? '我的排名：第 ' + data.myRank + ' 名' : '完成签到即可加入排行榜'));
    }).catch(function () { var list = root.querySelector('#gbGrowthRanking'); if (list) list.textContent = '排行榜暂时不可用'; });
    root.querySelector('#gbGrowthCheckin').addEventListener('click', function () {
      var button = this; button.disabled = true; text('gbGrowthCheckinStatus', '正在签到…');
      fetch('/api/user/growth/checkin', { method: 'POST', headers: headers, body: '{}' }).then(function (r) { return r.json().then(function (data) { if (!r.ok) throw new Error(data.error || '签到失败'); return data; }); }).then(function (data) {
        render(data);
        text('gbGrowthCheckinStatus', data.awardedXp ? '签到成功，获得 +' + data.awardedXp + ' XP！' : '今天已经签到过了。');
      }).catch(function (error) { button.disabled = false; text('gbGrowthCheckinStatus', error.message || '签到失败，请稍后重试'); });
    });
  }

  // ===== 每日金句（按本地日期轮换，所有导航页共用） =====
  // 其中 6 条原创短句由 GLM 生成后筛选，统一以 GreenBox 署名，避免冒充古诗文作者。
  var DAILY_QUOTES = [
    { text: '“门前乌桕树，霜月迷行处。”', source: '——【清代】顾贞观《菩萨蛮·山城夜半催金柝》' },
    { text: '“海上生明月，天涯共此时。”', source: '——【唐代】张九龄《望月怀远》' },
    { text: '“行到水穷处，坐看云起时。”', source: '——【唐代】王维《终南别业》' },
    { text: '“山重水复疑无路，柳暗花明又一村。”', source: '——【宋代】陆游《游山西村》' },
    { text: '“长风破浪会有时，直挂云帆济沧海。”', source: '——【唐代】李白《行路难·其一》' },
    { text: '“竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。”', source: '——【宋代】苏轼《定风波·莫听穿林打叶声》' },
    { text: '“采菊东篱下，悠然见南山。”', source: '——【东晋】陶渊明《饮酒·其五》' },
    { text: '“问渠那得清如许？为有源头活水来。”', source: '——【宋代】朱熹《观书有感·其一》' },
    { text: '“春风得意马蹄疾，一日看尽长安花。”', source: '——【唐代】孟郊《登科后》' },
    { text: '“醉后不知天在水，满船清梦压星河。”', source: '——【元代】唐珙《题龙阳县青草湖》' },
    { text: '“今夜月明人尽望，不知秋思落谁家。”', source: '——【唐代】王建《十五夜望月寄杜郎中》' },
    { text: '“千磨万击还坚劲，任尔东西南北风。”', source: '——【清代】郑燮《竹石》' },
    { text: '“一缕清风，轻拂过窗前竹影。”', source: '—— GreenBox' },
    { text: '“书页轻翻，墨香在空气中蔓延。”', source: '—— GreenBox' },
    { text: '“晨雾缭绕，世界在朦胧中醒来。”', source: '—— GreenBox' },
    { text: '“一抹夕阳，洒满归途的温暖。”', source: '—— GreenBox' },
    { text: '“公园小径，踏着落叶声。”', source: '—— GreenBox' },
    { text: '“午后阳光，窗台上猫儿懒散。”', source: '—— GreenBox' }
  ];
  var DAILY_QUOTE_ANCHOR_DAY = Date.UTC(2027, 0, 2);
  function getDailyQuoteIndex(date) {
    var today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    var offset = Math.floor((today - DAILY_QUOTE_ANCHOR_DAY) / 86400000);
    var total = DAILY_QUOTES.length;
    return ((offset % total) + total) % total;
  }
  function hydrateSiteFooter(root) {
    if (!root || !root.querySelectorAll) return;
    var quote = DAILY_QUOTES[getDailyQuoteIndex(new Date())];
    var blocks = root.querySelectorAll('[data-gb-daily-quote]');
    for (var i = 0; i < blocks.length; i++) {
      var text = blocks[i].querySelector('[data-gb-quote-text]');
      var source = blocks[i].querySelector('[data-gb-quote-source]');
      if (text) text.textContent = quote.text;
      if (source) source.textContent = quote.source;
    }
  }
  window.gbHydrateSiteFooter = hydrateSiteFooter;
  function setupSiteFooter() {
    function currentDay() {
      var d = new Date();
      return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    }
    function hydrateAll() {
      hydrateSiteFooter(document);
      var hosts = document.querySelectorAll('.gb-view-host');
      for (var i = 0; i < hosts.length; i++) {
        if (hosts[i].shadowRoot) hydrateSiteFooter(hosts[i].shadowRoot);
      }
    }
    var lastDay = currentDay();
    hydrateAll();
    setInterval(function () {
      var day = currentDay();
      if (day === lastDay) return;
      lastDay = day;
      hydrateAll();
    }, 60000);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      var day = currentDay();
      if (day !== lastDay) { lastDay = day; hydrateAll(); }
    });
  }

  // ===== 自适应导航栏：按实际内容宽度决定单行或两行 =====
  function setupAdaptiveNavbar() {
    var navbar = document.querySelector('body > nav.navbar') || document.querySelector('nav.navbar');
    if (!navbar) return;
    var container = navbar.querySelector(':scope > .container');
    var logo = container && container.querySelector(':scope > .logo');
    var links = container && container.querySelector(':scope > .nav-links');
    var right = container && container.querySelector(':scope > .navbar-right');
    if (!container || !logo || !links || !right) return;
    var scheduled = false;
    function elementWidth(el) {
      if (!el) return 0;
      var style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return 0;
      return el.getBoundingClientRect().width;
    }
    function linksWidth() {
      var items = links.children, total = 0, visible = 0;
      var gap = parseFloat(getComputedStyle(links).columnGap) || 0;
      for (var i = 0; i < items.length; i++) {
        var w = elementWidth(items[i]);
        if (w > 0) { total += w; visible++; }
      }
      return total + (visible > 1 ? gap * (visible - 1) : 0);
    }
    function sync() {
      scheduled = false;
      if (window.innerWidth < 769) {
        navbar.classList.remove('gb-nav-single', 'gb-nav-wrapped');
        return;
      }
      var style = getComputedStyle(container);
      var pad = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      var gap = parseFloat(style.columnGap) || 0;
      var available = container.clientWidth - pad;
      var required = elementWidth(logo) + linksWidth() + elementWidth(right) + gap * 2;
      var single = required <= available + 0.5;
      navbar.classList.toggle('gb-nav-single', single);
      navbar.classList.toggle('gb-nav-wrapped', !single);
      if (single && container.scrollWidth > container.clientWidth + 1) {
        navbar.classList.remove('gb-nav-single');
        navbar.classList.add('gb-nav-wrapped');
      }
      if (typeof window.gbRefreshNavIndicator === 'function') window.gbRefreshNavIndicator();
    }
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(sync);
    }
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('load', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule).catch(function () {});
    if (window.ResizeObserver) {
      try {
        var ro = new ResizeObserver(schedule);
        ro.observe(container);
        ro.observe(links);
        ro.observe(right);
      } catch (e) {}
    }
    try {
      var mo = new MutationObserver(schedule);
      mo.observe(container, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] });
    } catch (e) {}
    schedule();
  }

  function boot() {
    injectStyle();
    setupScrollLock();
    setupUnreadBadge();
    setupUploadTaskCenter();
    setupMobileBottomNav();
    setupAdaptiveNavbar();
    setupPwaEnhancements();
    setupSettingsEntry();
    setupFavoritesPanel();
    setupHomeQuickPanels();
    setupHomeRecentTools();
    setupHomeWorkspace();
    setupGrowthDashboard();
    setupSiteFooter();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
