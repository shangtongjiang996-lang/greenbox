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
    var selectors = '.modal.show, .modal-overlay, .dm-modal-overlay, .avatar-modal-overlay, .gm-invite-overlay, .gb-dialog-overlay, .st-modal-overlay, .ai-chat-panel.open, .ai-update-modal, .notif-panel.show, .notif-panel-overlay.show, .gb-major-overlay, .share-overlay, .lightbox.show, .img-zoom-overlay, .gb-lightbox-overlay, .media-overlay.show, .gb-page-embed-overlay, .ac-modal.show, .create-modal.show, .games-guide-overlay.show, .gm-overlay.show, .ac-sidebar.show, .gb-upload-tasks-overlay';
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
              try { abortTask(mod, s); } catch (e) {}
            }
            return;
          }
          var done = bytesFromParts(s);
          out.push({
            module: mod, state: s, name: s.name || s.filename || '未命名文件', size: size, done: done,
            pct: size > 0 ? Math.max(0, Math.min(100, Math.round(done / size * 100))) : 0,
            createdAt: created
          });
        } catch (e) {}
      });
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
    function timeLabel(ts) {
      if (!ts) return '保存时间未知';
      var d = new Date(ts);
      return isNaN(d.getTime()) ? '保存时间未知' : d.toLocaleString('zh-CN');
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
        return;
      }
      var html = '';
      tasks.forEach(function (t, idx) {
        html += '<div style="padding:12px;border:1px solid var(--border,#dbe7dc);border-radius:12px;margin-bottom:10px;">' +
          '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">' +
          '<div style="min-width:0;"><b style="word-break:break-word;color:var(--text,#1b2b22);">' + esc(t.name) + '</b> <span style="font-size:.72rem;color:var(--muted,#64748b);white-space:nowrap;">' + esc(t.module.label) + '</span></div>' +
          '<div style="font-size:.74rem;color:var(--muted,#64748b);white-space:nowrap;">' + t.pct + '%</div>' +
          '</div>' +
          '<div style="height:5px;background:var(--bg-alt,#eef3ef);border-radius:999px;overflow:hidden;margin:8px 0 6px;"><div style="height:100%;width:' + t.pct + '%;background:var(--primary,#16a34a);border-radius:999px;"></div></div>' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;font-size:.75rem;color:var(--muted,#64748b);"><span>' + esc(timeLabel(t.createdAt)) + '</span><div style="display:flex;gap:6px;">' +
          '<button type="button" data-task-continue="' + idx + '" class="btn-upload" style="width:auto;padding:5px 10px;font-size:.76rem;">继续上传</button>' +
          '<button type="button" data-task-cancel="' + idx + '" class="btn-upload" style="width:auto;padding:5px 10px;font-size:.76rem;background:#dc2626;">取消并清理</button>' +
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
          var ok = window.gbConfirm
            ? await window.gbConfirm('确定取消上传任务“' + task.name + '”？已上传分片会被清理。', { title: '取消上传任务', danger: true, okText: '取消任务' })
            : window.confirm('确定取消上传任务“' + task.name + '”？');
          if (!ok) return;
          b.disabled = true;
          await abortTask(task.module, task.state);
          try { localStorage.removeItem(task.module.storage); } catch (e) {}
          refreshTaskCount();
          renderTasks(overlay);
        });
      });
    }
    function openTasksModal() {
      if (document.getElementById('gbUploadTasksOverlay')) return;
      var overlay = document.createElement('div');
      overlay.id = 'gbUploadTasksOverlay';
      overlay.className = 'gb-upload-tasks-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10015;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.55);backdrop-filter:blur(4px);';
      overlay.innerHTML = '<div style="width:min(640px,100%);max-height:86vh;overflow:auto;background:var(--card-bg,#fff);color:var(--text,#1b2b22);border:1px solid var(--border,#dbe7dc);border-radius:18px;box-shadow:0 24px 70px rgba(0,0,0,.3);padding:16px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;"><h3 style="margin:0;font-size:1.05rem;">上传任务</h3><button type="button" id="gbUploadTasksClose" style="border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:8px;padding:5px 10px;font:inherit;font-size:.78rem;cursor:pointer;">关闭</button></div>' +
        '<div style="color:var(--muted,#64748b);font-size:.76rem;line-height:1.7;margin-bottom:10px;">任务记录保存在本浏览器，最长保留 24 小时。点击继续上传后回到对应页面，重新选择同一个文件即可从已上传分片继续。正在上传的任务请先暂停。</div>' +
        '<div id="gbUploadTasksBody"></div></div>';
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
    refreshTaskCount();
    setInterval(refreshTaskCount, 15000);
    window.addEventListener('storage', refreshTaskCount);
    window.addEventListener('focus', refreshTaskCount);
  }

  function setupHomeQuickPanels() {
    if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
    var dock = document.createElement('div');
    dock.id = 'gbHomeQuickDock';
    dock.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 2px;padding:9px 12px;border:1px solid var(--border,#dbe7dc);border-radius:12px;background:var(--card-bg,#fff);font-size:.8rem;';
    dock.innerHTML = '<span style="color:var(--muted,#64748b);font-weight:700;margin-right:2px;">快捷入口</span>';
    [['__upload_tasks__','上传任务'],['/settings.html','主题设置'],['/notifications.html','通知中心'],['/feedback.html','意见反馈'],['/profile.html','个人中心'],['/ai-media.html','AI 创作'],['/mystorage.html','云存储']].forEach(function (entry) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = entry[1];
      b.style.cssText = 'border:1px solid var(--border,#dbe7dc);background:transparent;color:var(--text,#1b2b22);border-radius:999px;padding:5px 10px;font:inherit;cursor:pointer;';
      b.addEventListener('click', function () {
        if (entry[0] === '__upload_tasks__') { if (window.gbOpenUploadTasks) window.gbOpenUploadTasks(); return; }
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
    setupUploadTaskCenter();
    setupSettingsEntry();
    setupHomeQuickPanels();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
