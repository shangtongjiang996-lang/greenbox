(function () {
  'use strict';
  var LANGS = [
    ['zh-CN', '简体中文'], ['en', 'English'], ['es', 'Español'],
    ['fr', 'Français'], ['de', 'Deutsch'], ['ja', '日本語'],
    ['ko', '한국어'], ['pt-BR', 'Português (Brasil)'], ['ar', 'العربية']
  ];
  var DICT = {
    en: {'首页':'Home','工具':'Tools','创作中心':'Create','论坛':'Community','消息':'Messages','资源中心':'Resources','个人中心':'Profile','切换主题':'Toggle theme','消息中心':'Notifications','登录':'Log in','注册':'Sign up','退出登录':'Log out','返回资源中心':'Back to resources','当前分区资源':'Resources in this category','可用存储分区':'Available storage regions','上传断点续传':'Resumable uploads','配额加载中...':'Loading quota...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'Browse, stream, and download movies, music, software, and files shared by the community.','电影':'Movies','音乐':'Music','软件':'Software','其他':'Other','搜索':'Search','搜索工具':'Search tools','加载中...':'Loading...','全部':'All','上传':'Upload','下载':'Download','打开':'Open','收藏':'Save','取消':'Cancel','在线工具箱':'Online toolbox','热门工具':'Popular tools','每日简报':'Daily briefing','难度':'Difficulty','语言':'Language','简体中文':'Simplified Chinese','返回':'Back','保存':'Save','确认':'Confirm'},
    es: {'首页':'Inicio','工具':'Herramientas','创作中心':'Crear','论坛':'Comunidad','消息':'Mensajes','资源中心':'Recursos','个人中心':'Perfil','切换主题':'Cambiar tema','消息中心':'Notificaciones','登录':'Iniciar sesión','注册':'Registrarse','退出登录':'Cerrar sesión','返回资源中心':'Volver a recursos','当前分区资源':'Recursos de esta categoría','可用存储分区':'Almacenamientos disponibles','上传断点续传':'Cargas reanudables','配额加载中...':'Cargando cuota...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'Explora, reproduce y descarga películas, música, software y archivos compartidos por la comunidad.','电影':'Películas','音乐':'Música','软件':'Software','其他':'Otros','搜索':'Buscar','搜索工具':'Buscar herramientas','加载中...':'Cargando...','全部':'Todo','上传':'Subir','下载':'Descargar','打开':'Abrir','收藏':'Guardar','取消':'Cancelar','在线工具箱':'Caja de herramientas en línea','热门工具':'Herramientas populares','每日简报':'Resumen diario','难度':'Dificultad','语言':'Idioma','简体中文':'Chino simplificado','返回':'Volver','保存':'Guardar','确认':'Confirmar'},
    fr: {'首页':'Accueil','工具':'Outils','创作中心':'Créer','论坛':'Communauté','消息':'Messages','资源中心':'Ressources','个人中心':'Profil','切换主题':'Changer le thème','消息中心':'Notifications','登录':'Connexion','注册':'Inscription','退出登录':'Déconnexion','返回资源中心':'Retour aux ressources','当前分区资源':'Ressources de cette catégorie','可用存储分区':'Stockages disponibles','上传断点续传':'Envois reprenables','配额加载中...':'Chargement du quota...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'Parcourez, écoutez et téléchargez des films, de la musique, des logiciels et des fichiers partagés par la communauté.','电影':'Films','音乐':'Musique','软件':'Logiciels','其他':'Autres','搜索':'Rechercher','搜索工具':'Rechercher des outils','加载中...':'Chargement...','全部':'Tout','上传':'Téléverser','下载':'Télécharger','打开':'Ouvrir','收藏':'Enregistrer','取消':'Annuler','在线工具箱':'Boîte à outils en ligne','热门工具':'Outils populaires','每日简报':'Brief quotidien','难度':'Difficulté','语言':'Langue','简体中文':'Chinois simplifié','返回':'Retour','保存':'Enregistrer','确认':'Confirmer'},
    de: {'首页':'Startseite','工具':'Werkzeuge','创作中心':'Erstellen','论坛':'Community','消息':'Nachrichten','资源中心':'Ressourcen','个人中心':'Profil','切换主题':'Design wechseln','消息中心':'Benachrichtigungen','登录':'Anmelden','注册':'Registrieren','退出登录':'Abmelden','返回资源中心':'Zurück zu Ressourcen','当前分区资源':'Ressourcen dieser Kategorie','可用存储分区':'Verfügbare Speicherbereiche','上传断点续传':'Fortsetzbare Uploads','配额加载中...':'Kontingent wird geladen...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'Durchsuche, streame und lade Filme, Musik, Software und Dateien aus der Community herunter.','电影':'Filme','音乐':'Musik','软件':'Software','其他':'Sonstiges','搜索':'Suchen','搜索工具':'Tools suchen','加载中...':'Wird geladen...','全部':'Alle','上传':'Hochladen','下载':'Herunterladen','打开':'Öffnen','收藏':'Speichern','取消':'Abbrechen','在线工具箱':'Online-Werkzeugkasten','热门工具':'Beliebte Tools','每日简报':'Tagesbericht','难度':'Schwierigkeit','语言':'Sprache','简体中文':'Vereinfachtes Chinesisch','返回':'Zurück','保存':'Speichern','确认':'Bestätigen'},
    ja: {'首页':'ホーム','工具':'ツール','创作中心':'作成','论坛':'コミュニティ','消息':'メッセージ','资源中心':'リソース','个人中心':'プロフィール','切换主题':'テーマ切替','消息中心':'通知','登录':'ログイン','注册':'登録','退出登录':'ログアウト','返回资源中心':'リソースに戻る','当前分区资源':'このカテゴリのリソース','可用存储分区':'利用可能なストレージ','上传断点续传':'再開可能なアップロード','配额加载中...':'容量を読み込み中...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'コミュニティで共有された映画、音楽、ソフトウェア、ファイルを閲覧・再生・ダウンロードできます。','电影':'映画','音乐':'音楽','软件':'ソフトウェア','其他':'その他','搜索':'検索','搜索工具':'ツールを検索','加载中...':'読み込み中...','全部':'すべて','上传':'アップロード','下载':'ダウンロード','打开':'開く','收藏':'保存','取消':'キャンセル','在线工具箱':'オンラインツールボックス','热门工具':'人気のツール','每日简报':'デイリーブリーフィング','难度':'難易度','语言':'言語','简体中文':'簡体字中国語','返回':'戻る','保存':'保存','确认':'確認'},
    ko: {'首页':'홈','工具':'도구','创作中心':'만들기','论坛':'커뮤니티','消息':'메시지','资源中心':'자료실','个人中心':'프로필','切换主题':'테마 변경','消息中心':'알림','登录':'로그인','注册':'가입','退出登录':'로그아웃','返回资源中心':'자료실로 돌아가기','当前分区资源':'이 카테고리의 자료','可用存储分区':'사용 가능한 저장소','上传断点续传':'이어 올리기','配额加载中...':'할당량 불러오는 중...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'커뮤니티에서 공유한 영화, 음악, 소프트웨어 및 파일을 탐색하고 재생하거나 다운로드하세요.','电影':'영화','音乐':'음악','软件':'소프트웨어','其他':'기타','搜索':'검색','搜索工具':'도구 검색','加载中...':'불러오는 중...','全部':'전체','上传':'업로드','下载':'다운로드','打开':'열기','收藏':'저장','取消':'취소','在线工具箱':'온라인 도구 상자','热门工具':'인기 도구','每日简报':'일일 브리핑','难度':'난이도','语言':'언어','简体中文':'중국어 간체','返回':'뒤로','保存':'저장','确认':'확인'},
    'pt-BR': {'首页':'Início','工具':'Ferramentas','创作中心':'Criar','论坛':'Comunidade','消息':'Mensagens','资源中心':'Recursos','个人中心':'Perfil','切换主题':'Alterar tema','消息中心':'Notificações','登录':'Entrar','注册':'Cadastrar','退出登录':'Sair','返回资源中心':'Voltar aos recursos','当前分区资源':'Recursos desta categoria','可用存储分区':'Armazenamentos disponíveis','上传断点续传':'Envios retomáveis','配额加载中...':'Carregando cota...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'Explore, reproduza e baixe filmes, músicas, softwares e arquivos compartilhados pela comunidade.','电影':'Filmes','音乐':'Música','软件':'Software','其他':'Outros','搜索':'Pesquisar','搜索工具':'Buscar ferramentas','加载中...':'Carregando...','全部':'Tudo','上传':'Enviar','下载':'Baixar','打开':'Abrir','收藏':'Salvar','取消':'Cancelar','在线工具箱':'Caixa de ferramentas online','热门工具':'Ferramentas populares','每日简报':'Resumo diário','难度':'Dificuldade','语言':'Idioma','简体中文':'Chinês simplificado','返回':'Voltar','保存':'Salvar','确认':'Confirmar'},
    ar: {'首页':'الرئيسية','工具':'الأدوات','创作中心':'إنشاء','论坛':'المجتمع','消息':'الرسائل','资源中心':'الموارد','个人中心':'الملف الشخصي','切换主题':'تغيير المظهر','消息中心':'الإشعارات','登录':'تسجيل الدخول','注册':'إنشاء حساب','退出登录':'تسجيل الخروج','返回资源中心':'العودة إلى الموارد','当前分区资源':'موارد هذه الفئة','可用存储分区':'مساحات التخزين المتاحة','上传断点续传':'تحميل قابل للاستئناف','配额加载中...':'جارٍ تحميل الحصة...','电影、音乐、软件与文件，一处浏览、在线播放和下载。所有资源由社区共同分享。':'تصفح وشاهد ونزّل الأفلام والموسيقى والبرامج والملفات التي يشاركها المجتمع.','电影':'أفلام','音乐':'موسيقى','软件':'برامج','其他':'أخرى','搜索':'بحث','搜索工具':'بحث عن الأدوات','加载中...':'جارٍ التحميل...','全部':'الكل','上传':'رفع','下载':'تنزيل','打开':'فتح','收藏':'حفظ','取消':'إلغاء','在线工具箱':'صندوق أدوات عبر الإنترنت','热门工具':'الأدوات الشائعة','每日简报':'الملخص اليومي','难度':'الصعوبة','语言':'اللغة','简体中文':'الصينية المبسطة','返回':'رجوع','保存':'حفظ','确认':'تأكيد'}
  };
  function currentLocale() {
    var m = location.pathname.match(/^\/(en|es|fr|de|ja|ko|pt-BR|ar|zh-CN)(?:\/|$)/i);
    if (m) return m[1].toLowerCase() === 'pt-br' ? 'pt-BR' : m[1].toLowerCase();
    return localStorage.getItem('gb_locale') || 'zh-CN';
  }
  function basePath() {
    return location.pathname.replace(/^\/(en|es|fr|de|ja|ko|pt-BR|ar|zh-CN)(?=\/|$)/i, '') || '/';
  }
  function localizedPath(lang) {
    var p = basePath();
    return lang === 'zh-CN' ? p : '/' + lang + (p.charAt(0) === '/' ? p : '/' + p);
  }
  function translate(root, dict) {
    if (!root || !dict) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentElement;
        if (!p || /^(SCRIPT|STYLE|CODE|PRE|TEXTAREA|INPUT|OPTION)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var raw = node.nodeValue, value = raw.trim();
      if (Object.prototype.hasOwnProperty.call(dict, value)) node.nodeValue = raw.replace(value, dict[value]);
    });
    root.querySelectorAll('[aria-label],[title],[placeholder]').forEach(function (el) {
      ['aria-label','title','placeholder'].forEach(function (attr) {
        var value = el.getAttribute(attr);
        if (value && Object.prototype.hasOwnProperty.call(dict, value)) el.setAttribute(attr, dict[value]);
      });
    });
  }
  function addSwitcher(lang) {
    var right = document.querySelector('.navbar-right');
    if (!right || document.getElementById('gb-language-select')) return;
    var wrap = document.createElement('label');
    wrap.className = 'gb-language-wrap';
    var select = document.createElement('select');
    select.id = 'gb-language-select';
    select.setAttribute('aria-label', 'Language');
    select.title = 'Language';
    var style = document.createElement('style');
    style.textContent = '.gb-language-wrap{display:inline-flex;align-items:center;margin-inline:4px}.gb-language-wrap select{max-width:145px;min-height:34px;padding:5px 24px 5px 9px;border:1px solid var(--border,#d1d5db);border-radius:9px;background:var(--card-bg,#fff);color:var(--text,#111827);font:inherit;font-size:12px;cursor:pointer}.gb-language-wrap select:focus-visible{outline:2px solid var(--primary,#16a34a);outline-offset:2px}@media(max-width:520px){.gb-language-wrap select{max-width:112px;font-size:11px;padding-inline:5px}}';
    document.head.appendChild(style);
    LANGS.forEach(function (entry) {
      var option = document.createElement('option');
      option.value = entry[0];
      option.textContent = entry[1];
      if (entry[0] === lang) option.selected = true;
      select.appendChild(option);
    });
    select.addEventListener('change', function () {
      var next = select.value;
      try { localStorage.setItem('gb_locale', next); } catch (e) {}
      location.href = localizedPath(next) + location.search + location.hash;
    });
    wrap.appendChild(select);
    right.appendChild(wrap);
  }
  function boot() {
    var lang = currentLocale(), dict = DICT[lang] || null;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    addSwitcher(lang);
    translate(document.body, dict);
    if (dict && window.MutationObserver) {
      var observer = new MutationObserver(function (records) {
        records.forEach(function (record) {
          record.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) translate(node, dict);
            else if (node.nodeType === 3) {
              var value = node.nodeValue.trim();
              if (Object.prototype.hasOwnProperty.call(dict, value)) node.nodeValue = node.nodeValue.replace(value, dict[value]);
            }
          });
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    document.documentElement.classList.add('gb-i18n-ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();