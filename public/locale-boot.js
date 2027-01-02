(function () {
  'use strict';
  try {
    var supported = ['zh-CN', 'en', 'es', 'fr', 'de', 'ja', 'ko', 'pt-BR', 'ar'];
    var path = location.pathname;
    var match = path.match(/^\\/(en|es|fr|de|ja|ko|pt-BR|ar|zh-CN)(?=\\/|$)/i);
    var saved = '';
    try {
      saved = localStorage.getItem('gb_locale') || '';
      if (supported.indexOf(saved) < 0) saved = '';
    } catch (e) {}
    var active = match ? (match[1].toLowerCase() === 'pt-br' ? 'pt-BR' : match[1].toLowerCase()) : '';
    if (match) {
      try { localStorage.setItem('gb_locale', active); } catch (e) {}
    } else {
      function pick(value) {
        value = String(value || '').toLowerCase();
        if (value === 'zh' || value.indexOf('zh-') === 0) return 'zh-CN';
        if (value.indexOf('pt') === 0) return 'pt-BR';
        var code = value.split('-')[0];
        return supported.indexOf(code) >= 0 ? code : 'en';
      }
      var languages = navigator.languages && navigator.languages.length
        ? navigator.languages : [navigator.language || 'en'];
      active = saved || pick(languages[0]);
      if (active !== 'zh-CN') {
        location.replace('/' + active + (path === '/' ? '/' : path) + location.search + location.hash);
        return;
      }
    }
    window.GB_LOCALE = active || 'zh-CN';
    document.documentElement.lang = window.GB_LOCALE;
    document.documentElement.dir = 'ltr';
  } catch (error) {
    window.GB_LOCALE = 'zh-CN';
    document.documentElement.lang = 'zh-CN';
    document.documentElement.dir = 'ltr';
  }
})();