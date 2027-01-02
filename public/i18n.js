(function () {
  'use strict';
  var LANGS = [
    ['zh-CN', '中', '简体中文'], ['en', 'EN', 'English'], ['es', 'ES', 'Español'],
    ['fr', 'FR', 'Français'], ['de', 'DE', 'Deutsch'], ['ja', '日', '日本語'],
    ['ko', '한', '한국어'], ['pt-BR', 'PT', 'Português (Brasil)'], ['ar', 'ع', 'العربية']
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
  Object.assign(DICT.en, {
    '让工具更简单':'Make tools simpler','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - Online tools and community',
    '今日时事热点':'Today’s top stories','AI 图像 / 视频生成':'AI image & video generation','热门工具':'Popular tools',
    '在线五子棋房间':'Online Gomoku rooms','最新更新':'Latest updates','我的工具工作台':'My tool workspace',
    '我的作品库':'My creations','自定义 API Key':'Custom API key','资源分区':'Resource categories',
    '电影资源':'Movies','上传新资源':'Upload a resource','资源回收站':'Resource recycle bin','稍后再看':'Watch later',
    '批量管理':'Bulk manage','开始队列':'Start queue','开始下载':'Start download','开始上传':'Start upload',
    '暂停':'Pause','继续上传':'Resume upload','放弃':'Discard','加载更多':'Load more','恢复':'Restore',
    '彻底删除':'Delete permanently','删除':'Delete','复制链接':'Copy link','分享':'Share','发帖':'New post',
    '最新':'Latest','最热':'Popular','最多浏览':'Most viewed','关注动态':'Following','选择文件':'Choose file','全部工具':'All tools'
  });
  Object.assign(DICT.es, {
    '让工具更简单':'Herramientas más simples','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - Herramientas y comunidad',
    '今日时事热点':'Noticias de hoy','AI 图像 / 视频生成':'Generación de imágenes y vídeos con IA','热门工具':'Herramientas populares',
    '在线五子棋房间':'Salas de Gomoku','最新更新':'Últimas novedades','我的工具工作台':'Mi espacio de trabajo',
    '我的作品库':'Mis creaciones','自定义 API Key':'Clave API personalizada','资源分区':'Categorías de recursos',
    '电影资源':'Películas','上传新资源':'Subir un recurso','资源回收站':'Papelera de recursos','稍后再看':'Ver más tarde',
    '批量管理':'Gestión por lotes','开始队列':'Iniciar cola','开始下载':'Iniciar descarga','开始上传':'Iniciar subida',
    '暂停':'Pausar','继续上传':'Reanudar subida','放弃':'Descartar','加载更多':'Cargar más','恢复':'Restaurar',
    '彻底删除':'Eliminar definitivamente','删除':'Eliminar','复制链接':'Copiar enlace','分享':'Compartir','发帖':'Nueva publicación',
    '最新':'Más recientes','最热':'Populares','最多浏览':'Más vistos','关注动态':'Siguiendo','选择文件':'Elegir archivo','全部工具':'Todas las herramientas'
  });
  Object.assign(DICT.fr, {
    '让工具更简单':'Des outils plus simples','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - Outils et communauté',
    '今日时事热点':'À la une aujourd’hui','AI 图像 / 视频生成':'Génération d’images et de vidéos par IA','热门工具':'Outils populaires',
    '在线五子棋房间':'Salons de Gomoku','最新更新':'Dernières nouveautés','我的工具工作台':'Mon espace de travail',
    '我的作品库':'Mes créations','自定义 API Key':'Clé API personnalisée','资源分区':'Catégories de ressources',
    '电影资源':'Films','上传新资源':'Ajouter une ressource','资源回收站':'Corbeille des ressources','稍后再看':'À regarder plus tard',
    '批量管理':'Gestion groupée','开始队列':'Démarrer la file','开始下载':'Démarrer le téléchargement','开始上传':'Démarrer l’envoi',
    '暂停':'Pause','继续上传':'Reprendre l’envoi','放弃':'Abandonner','加载更多':'Charger plus','恢复':'Restaurer',
    '彻底删除':'Supprimer définitivement','删除':'Supprimer','复制链接':'Copier le lien','分享':'Partager','发帖':'Nouvelle publication',
    '最新':'Récent','最热':'Populaire','最多浏览':'Les plus consultés','关注动态':'Abonnements','选择文件':'Choisir un fichier','全部工具':'Tous les outils'
  });
  Object.assign(DICT.de, {
    '让工具更简单':'Tools einfacher machen','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - Tools und Community',
    '今日时事热点':'Aktuelle Schlagzeilen','AI 图像 / 视频生成':'KI-Bild- und Videogenerierung','热门工具':'Beliebte Tools',
    '在线五子棋房间':'Online-Gomoku-Räume','最新更新':'Neueste Updates','我的工具工作台':'Mein Arbeitsbereich',
    '我的作品库':'Meine Kreationen','自定义 API Key':'Eigener API-Schlüssel','资源分区':'Ressourcenkategorien',
    '电影资源':'Filme','上传新资源':'Ressource hochladen','资源回收站':'Ressourcen-Papierkorb','稍后再看':'Später ansehen',
    '批量管理':'Mehrfachverwaltung','开始队列':'Warteschlange starten','开始下载':'Download starten','开始上传':'Upload starten',
    '暂停':'Pausieren','继续上传':'Upload fortsetzen','放弃':'Verwerfen','加载更多':'Mehr laden','恢复':'Wiederherstellen',
    '彻底删除':'Endgültig löschen','删除':'Löschen','复制链接':'Link kopieren','分享':'Teilen','发帖':'Beitrag erstellen',
    '最新':'Neueste','最热':'Beliebt','最多浏览':'Meist angesehen','关注动态':'Gefolgt','选择文件':'Datei auswählen','全部工具':'Alle Tools'
  });
  Object.assign(DICT.ja, {
    '让工具更简单':'ツールをもっと簡単に','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - オンラインツールとコミュニティ',
    '今日时事热点':'今日のニュース','AI 图像 / 视频生成':'AI画像・動画生成','热门工具':'人気のツール',
    '在线五子棋房间':'オンライン五目並べルーム','最新更新':'最新の更新','我的工具工作台':'マイツールワークスペース',
    '我的作品库':'マイ作品','自定义 API Key':'カスタムAPIキー','资源分区':'リソースカテゴリ',
    '电影资源':'映画','上传新资源':'リソースをアップロード','资源回收站':'リソースのゴミ箱','稍后再看':'後で見る',
    '批量管理':'一括管理','开始队列':'キューを開始','开始下载':'ダウンロード開始','开始上传':'アップロード開始',
    '暂停':'一時停止','继续上传':'アップロード再開','放弃':'破棄','加载更多':'さらに読み込む','恢复':'復元',
    '彻底删除':'完全に削除','删除':'削除','复制链接':'リンクをコピー','分享':'共有','发帖':'投稿',
    '最新':'最新','最热':'人気','最多浏览':'閲覧数順','关注动态':'フォロー中','选择文件':'ファイルを選択','全部工具':'すべてのツール'
  });
  Object.assign(DICT.ko, {
    '让工具更简单':'도구를 더 간편하게','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - 온라인 도구 및 커뮤니티',
    '今日时事热点':'오늘의 주요 뉴스','AI 图像 / 视频生成':'AI 이미지 및 동영상 생성','热门工具':'인기 도구',
    '在线五子棋房间':'온라인 오목 방','最新更新':'최신 업데이트','我的工具工作台':'내 도구 작업 공간',
    '我的作品库':'내 작품','自定义 API Key':'사용자 지정 API 키','资源分区':'자료 카테고리',
    '电影资源':'영화','上传新资源':'자료 업로드','资源回收站':'자료 휴지통','稍后再看':'나중에 보기',
    '批量管理':'일괄 관리','开始队列':'대기열 시작','开始下载':'다운로드 시작','开始上传':'업로드 시작',
    '暂停':'일시 중지','继续上传':'업로드 재개','放弃':'취소','加载更多':'더 불러오기','恢复':'복원',
    '彻底删除':'영구 삭제','删除':'삭제','复制链接':'링크 복사','分享':'공유','发帖':'게시글 작성',
    '最新':'최신순','最热':'인기순','最多浏览':'조회순','关注动态':'팔로잉','选择文件':'파일 선택','全部工具':'모든 도구'
  });
  Object.assign(DICT['pt-BR'], {
    '让工具更简单':'Ferramentas mais simples','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - Ferramentas e comunidade',
    '今日时事热点':'Destaques de hoje','AI 图像 / 视频生成':'Geração de imagens e vídeos com IA','热门工具':'Ferramentas populares',
    '在线五子棋房间':'Salas de Gomoku online','最新更新':'Atualizações recentes','我的工具工作台':'Meu espaço de trabalho',
    '我的作品库':'Minhas criações','自定义 API Key':'Chave de API personalizada','资源分区':'Categorias de recursos',
    '电影资源':'Filmes','上传新资源':'Enviar recurso','资源回收站':'Lixeira de recursos','稍后再看':'Assistir mais tarde',
    '批量管理':'Gerenciar em lote','开始队列':'Iniciar fila','开始下载':'Iniciar download','开始上传':'Iniciar envio',
    '暂停':'Pausar','继续上传':'Retomar envio','放弃':'Descartar','加载更多':'Carregar mais','恢复':'Restaurar',
    '彻底删除':'Excluir permanentemente','删除':'Excluir','复制链接':'Copiar link','分享':'Compartilhar','发帖':'Nova publicação',
    '最新':'Recentes','最热':'Populares','最多浏览':'Mais vistos','关注动态':'Seguindo','选择文件':'Selecionar arquivo','全部工具':'Todas as ferramentas'
  });
  Object.assign(DICT.ar, {
    '让工具更简单':'اجعل الأدوات أسهل','GreenBox 绿色盒子 - 综合在线工具与社区':'GreenBox - أدوات ومجتمع',
    '今日时事热点':'أبرز أخبار اليوم','AI 图像 / 视频生成':'إنشاء الصور والفيديو بالذكاء الاصطناعي','热门工具':'الأدوات الشائعة',
    '在线五子棋房间':'غرف غوموكو عبر الإنترنت','最新更新':'أحدث التحديثات','我的工具工作台':'مساحة أدواتي',
    '我的作品库':'إبداعاتي','自定义 API Key':'مفتاح API مخصص','资源分区':'فئات الموارد',
    '电影资源':'أفلام','上传新资源':'رفع مورد','资源回收站':'سلة محذوفات الموارد','稍后再看':'شاهد لاحقًا',
    '批量管理':'إدارة متعددة','开始队列':'بدء قائمة الانتظار','开始下载':'بدء التنزيل','开始上传':'بدء الرفع',
    '暂停':'إيقاف مؤقت','继续上传':'استئناف الرفع','放弃':'تجاهل','加载更多':'تحميل المزيد','恢复':'استعادة',
    '彻底删除':'حذف نهائي','删除':'حذف','复制链接':'نسخ الرابط','分享':'مشاركة','发帖':'منشور جديد',
    '最新':'الأحدث','最热':'الأكثر شعبية','最多浏览':'الأكثر مشاهدة','关注动态':'المتابَعون','选择文件':'اختر ملفًا','全部工具':'كل الأدوات'
  });

  var AUTH_COMMUNITY_KEYS = {
    en: {'欢迎回来':'Welcome back','登录后管理你的工具箱':'Sign in to manage your toolbox','用户名':'Username','请输入用户名':'Enter your username','密码':'Password','请输入密码':'Enter your password','二次验证码':'Two-factor code','6 位验证码或恢复码':'6-digit code or recovery code','忘记密码？':'Forgot password?','还没有账号？':'New here?','注册新账号':'Create an account','创建账号':'Create account','注册后即可收藏工具、参与论坛和聊天':'Save tools, join discussions, and chat after signing up','邮箱':'Email','可选，用于找回密码':'Optional, for account recovery','你常用的邮箱':'Your email address','绑定并验证邮箱后才能使用邮箱找回密码':'Verify your email to use it for account recovery','至少 6 位':'At least 6 characters','已有账号？':'Already have an account?','去登录':'Sign in','请填写用户名和密码':'Please enter a username and password','请输入二次验证码':'Please enter your two-factor code','资源详情':'Resource details','在线预览':'Preview online','资源信息':'Resource information','发布帖子':'Create a post','发布':'Publish','回复':'Reply','评论':'Comment','写点什么...':'Write something...','请输入内容':'Enter content','发送消息':'Send message','发送':'Send','搜索用户或消息':'Search users or messages','会话列表':'Conversations','暂无消息':'No messages yet','加载更多':'Load more','创作中心':'Creator studio','我的作品':'My creations','新建作品':'New creation','作品标题':'Creation title','作品描述':'Description','保存草稿':'Save draft','提交作品':'Submit creation','选择分类':'Choose a category','上传封面':'Upload cover','取消':'Cancel','保存':'Save','删除':'Delete','编辑':'Edit','返回':'Back','正在加载...':'Loading...'},
    es: {'欢迎回来':'Te damos la bienvenida','登录后管理你的工具箱':'Inicia sesión para administrar tus herramientas','用户名':'Usuario','请输入用户名':'Introduce tu usuario','密码':'Contraseña','请输入密码':'Introduce tu contraseña','二次验证码':'Código de autenticación de dos factores','6 位验证码或恢复码':'Código de 6 dígitos o recuperación','忘记密码？':'¿Olvidaste tu contraseña?','还没有账号？':'¿No tienes cuenta?','注册新账号':'Crear una cuenta','创建账号':'Crear cuenta','注册后即可收藏工具、参与论坛和聊天':'Regístrate para guardar herramientas, participar y chatear','邮箱':'Correo electrónico','可选，用于找回密码':'Opcional, para recuperar la cuenta','你常用的邮箱':'Tu correo electrónico','绑定并验证邮箱后才能使用邮箱找回密码':'Verifica tu correo para recuperar la cuenta','至少 6 位':'Al menos 6 caracteres','已有账号？':'¿Ya tienes cuenta?','去登录':'Iniciar sesión','请填写用户名和密码':'Introduce usuario y contraseña','请输入二次验证码':'Introduce el código de autenticación','资源详情':'Detalles del recurso','在线预览':'Vista previa','资源信息':'Información del recurso','发布帖子':'Crear publicación','发布':'Publicar','回复':'Responder','评论':'Comentario','写点什么...':'Escribe algo...','请输入内容':'Introduce el contenido','发送消息':'Enviar mensaje','发送':'Enviar','搜索用户或消息':'Buscar usuarios o mensajes','会话列表':'Conversaciones','暂无消息':'Aún no hay mensajes','加载更多':'Cargar más','创作中心':'Estudio creativo','我的作品':'Mis creaciones','新建作品':'Nueva creación','作品标题':'Título','作品描述':'Descripción','保存草稿':'Guardar borrador','提交作品':'Enviar creación','选择分类':'Elegir categoría','上传封面':'Subir portada','取消':'Cancelar','保存':'Guardar','删除':'Eliminar','编辑':'Editar','返回':'Volver','正在加载...':'Cargando...'},
    fr: {'欢迎回来':'Bon retour','登录后管理你的工具箱':'Connectez-vous pour gérer vos outils','用户名':'Nom d’utilisateur','请输入用户名':'Saisissez votre nom d’utilisateur','密码':'Mot de passe','请输入密码':'Saisissez votre mot de passe','二次验证码':'Code à deux facteurs','6 位验证码或恢复码':'Code à 6 chiffres ou code de secours','忘记密码？':'Mot de passe oublié ?','还没有账号？':'Pas encore de compte ?','注册新账号':'Créer un compte','创建账号':'Créer un compte','注册后即可收藏工具、参与论坛和聊天':'Inscrivez-vous pour enregistrer des outils, discuter et participer','邮箱':'E-mail','可选，用于找回密码':'Facultatif, pour récupérer le compte','你常用的邮箱':'Votre adresse e-mail','绑定并验证邮箱后才能使用邮箱找回密码':'Vérifiez votre e-mail pour récupérer votre compte','至少 6 位':'6 caractères minimum','已有账号？':'Vous avez déjà un compte ?','去登录':'Se connecter','请填写用户名和密码':'Veuillez saisir votre nom et votre mot de passe','请输入二次验证码':'Veuillez saisir le code à deux facteurs','资源详情':'Détails de la ressource','在线预览':'Aperçu en ligne','资源信息':'Informations sur la ressource','发布帖子':'Créer une publication','发布':'Publier','回复':'Répondre','评论':'Commentaire','写点什么...':'Écrivez quelque chose...','请输入内容':'Saisissez le contenu','发送消息':'Envoyer un message','发送':'Envoyer','搜索用户或消息':'Rechercher des utilisateurs ou messages','会话列表':'Conversations','暂无消息':'Aucun message pour le moment','加载更多':'Afficher plus','创作中心':'Espace de création','我的作品':'Mes créations','新建作品':'Nouvelle création','作品标题':'Titre','作品描述':'Description','保存草稿':'Enregistrer le brouillon','提交作品':'Envoyer la création','选择分类':'Choisir une catégorie','上传封面':'Téléverser une couverture','取消':'Annuler','保存':'Enregistrer','删除':'Supprimer','编辑':'Modifier','返回':'Retour','正在加载...':'Chargement...'},
    de: {'欢迎回来':'Willkommen zurück','登录后管理你的工具箱':'Melde dich an, um deine Werkzeuge zu verwalten','用户名':'Benutzername','请输入用户名':'Benutzernamen eingeben','密码':'Passwort','请输入密码':'Passwort eingeben','二次验证码':'Zwei-Faktor-Code','6 位验证码或恢复码':'6-stelliger Code oder Wiederherstellungscode','忘记密码？':'Passwort vergessen?','还没有账号？':'Noch kein Konto?','注册新账号':'Konto erstellen','创建账号':'Konto erstellen','注册后即可收藏工具、参与论坛和聊天':'Registriere dich, um Tools zu speichern, Beiträge zu schreiben und zu chatten','邮箱':'E-Mail','可选，用于找回密码':'Optional, zur Kontowiederherstellung','你常用的邮箱':'Deine E-Mail-Adresse','绑定并验证邮箱后才能使用邮箱找回密码':'Bestätige deine E-Mail zur Kontowiederherstellung','至少 6 位':'Mindestens 6 Zeichen','已有账号？':'Du hast bereits ein Konto?','去登录':'Anmelden','请填写用户名和密码':'Bitte Benutzername und Passwort eingeben','请输入二次验证码':'Bitte Zwei-Faktor-Code eingeben','资源详情':'Ressourcendetails','在线预览':'Online-Vorschau','资源信息':'Ressourceninformationen','发布帖子':'Beitrag erstellen','发布':'Veröffentlichen','回复':'Antworten','评论':'Kommentar','写点什么...':'Schreibe etwas...','请输入内容':'Inhalt eingeben','发送消息':'Nachricht senden','发送':'Senden','搜索用户或消息':'Benutzer oder Nachrichten suchen','会话列表':'Unterhaltungen','暂无消息':'Noch keine Nachrichten','加载更多':'Mehr laden','创作中心':'Kreativstudio','我的作品':'Meine Kreationen','新建作品':'Neue Kreation','作品标题':'Titel','作品描述':'Beschreibung','保存草稿':'Entwurf speichern','提交作品':'Kreation einreichen','选择分类':'Kategorie wählen','上传封面':'Titelbild hochladen','取消':'Abbrechen','保存':'Speichern','删除':'Löschen','编辑':'Bearbeiten','返回':'Zurück','正在加载...':'Wird geladen...'},
    ja: {'欢迎回来':'おかえりなさい','登录后管理你的工具箱':'ログインしてツールボックスを管理','用户名':'ユーザー名','请输入用户名':'ユーザー名を入力','密码':'パスワード','请输入密码':'パスワードを入力','二次验证码':'2段階認証コード','6 位验证码或恢复码':'6桁コードまたはリカバリーコード','忘记密码？':'パスワードをお忘れですか？','还没有账号？':'アカウントをお持ちでない場合','注册新账号':'新規登録','创建账号':'アカウント作成','注册后即可收藏工具、参与论坛和聊天':'登録するとツールの保存、フォーラム参加、チャットができます','邮箱':'メールアドレス','可选，用于找回密码':'任意・アカウント復旧用','你常用的邮箱':'メールアドレス','绑定并验证邮箱后才能使用邮箱找回密码':'メールを確認するとアカウント復旧に利用できます','至少 6 位':'6文字以上','已有账号？':'すでにアカウントをお持ちですか？','去登录':'ログイン','请填写用户名和密码':'ユーザー名とパスワードを入力してください','请输入二次验证码':'2段階認証コードを入力してください','资源详情':'リソース詳細','在线预览':'オンラインプレビュー','资源信息':'リソース情報','发布帖子':'投稿を作成','发布':'投稿','回复':'返信','评论':'コメント','写点什么...':'内容を入力...','请输入内容':'内容を入力してください','发送消息':'メッセージを送信','发送':'送信','搜索用户或消息':'ユーザーやメッセージを検索','会话列表':'会話一覧','暂无消息':'メッセージはありません','加载更多':'もっと読み込む','创作中心':'クリエイタースタジオ','我的作品':'マイ作品','新建作品':'新規作成','作品标题':'タイトル','作品描述':'説明','保存草稿':'下書きを保存','提交作品':'作品を送信','选择分类':'カテゴリを選択','上传封面':'カバーをアップロード','取消':'キャンセル','保存':'保存','删除':'削除','编辑':'編集','返回':'戻る','正在加载...':'読み込み中...'},
    ko: {'欢迎回来':'다시 오신 것을 환영합니다','登录后管理你的工具箱':'로그인하여 도구 상자를 관리하세요','用户名':'사용자 이름','请输入用户名':'사용자 이름 입력','密码':'비밀번호','请输入密码':'비밀번호 입력','二次验证码':'2단계 인증 코드','6 位验证码或恢复码':'6자리 코드 또는 복구 코드','忘记密码？':'비밀번호를 잊으셨나요?','还没有账号？':'계정이 없으신가요?','注册新账号':'새 계정 만들기','创建账号':'계정 만들기','注册后即可收藏工具、参与论坛和聊天':'가입하면 도구를 저장하고 포럼과 채팅에 참여할 수 있습니다','邮箱':'이메일','可选，用于找回密码':'선택 사항, 계정 복구용','你常用的邮箱':'이메일 주소','绑定并验证邮箱后才能使用邮箱找回密码':'이메일을 인증하면 계정 복구에 사용할 수 있습니다','至少 6 位':'6자 이상','已有账号？':'이미 계정이 있으신가요?','去登录':'로그인','请填写用户名和密码':'사용자 이름과 비밀번호를 입력하세요','请输入二次验证码':'2단계 인증 코드를 입력하세요','资源详情':'자료 상세 정보','在线预览':'온라인 미리보기','资源信息':'자료 정보','发布帖子':'게시글 작성','发布':'게시','回复':'답글','评论':'댓글','写点什么...':'내용을 입력하세요...','请输入内容':'내용을 입력하세요','发送消息':'메시지 보내기','发送':'보내기','搜索用户或消息':'사용자 또는 메시지 검색','会话列表':'대화 목록','暂无消息':'메시지가 없습니다','加载更多':'더 불러오기','创作中心':'크리에이터 스튜디오','我的作品':'내 작품','新建作品':'새 작품','作品标题':'제목','作品描述':'설명','保存草稿':'초안 저장','提交作品':'작품 제출','选择分类':'카테고리 선택','上传封面':'표지 업로드','取消':'취소','保存':'저장','删除':'삭제','编辑':'편집','返回':'뒤로','正在加载...':'불러오는 중...'},
    'pt-BR': {'欢迎回来':'Boas-vindas de volta','登录后管理你的工具箱':'Entre para gerenciar suas ferramentas','用户名':'Nome de usuário','请输入用户名':'Digite seu nome de usuário','密码':'Senha','请输入密码':'Digite sua senha','二次验证码':'Código de autenticação em duas etapas','6 位验证码或恢复码':'Código de 6 dígitos ou recuperação','忘记密码？':'Esqueceu a senha?','还没有账号？':'Ainda não tem uma conta?','注册新账号':'Criar uma conta','创建账号':'Criar conta','注册后即可收藏工具、参与论坛和聊天':'Cadastre-se para salvar ferramentas, participar do fórum e conversar','邮箱':'E-mail','可选，用于找回密码':'Opcional, para recuperação da conta','你常用的邮箱':'Seu endereço de e-mail','绑定并验证邮箱后才能使用邮箱找回密码':'Verifique seu e-mail para recuperar a conta','至少 6 位':'Pelo menos 6 caracteres','已有账号？':'Já tem uma conta?','去登录':'Entrar','请填写用户名和密码':'Informe o nome de usuário e a senha','请输入二次验证码':'Informe o código de autenticação','资源详情':'Detalhes do recurso','在线预览':'Pré-visualizar online','资源信息':'Informações do recurso','发布帖子':'Criar publicação','发布':'Publicar','回复':'Responder','评论':'Comentário','写点什么...':'Escreva algo...','请输入内容':'Digite o conteúdo','发送消息':'Enviar mensagem','发送':'Enviar','搜索用户或消息':'Buscar usuários ou mensagens','会话列表':'Conversas','暂无消息':'Ainda não há mensagens','加载更多':'Carregar mais','创作中心':'Estúdio de criação','我的作品':'Minhas criações','新建作品':'Nova criação','作品标题':'Título','作品描述':'Descrição','保存草稿':'Salvar rascunho','提交作品':'Enviar criação','选择分类':'Escolher categoria','上传封面':'Enviar capa','取消':'Cancelar','保存':'Salvar','删除':'Excluir','编辑':'Editar','返回':'Voltar','正在加载...':'Carregando...'},
    ar: {'欢迎回来':'مرحبًا بعودتك','登录后管理你的工具箱':'سجّل الدخول لإدارة صندوق أدواتك','用户名':'اسم المستخدم','请输入用户名':'أدخل اسم المستخدم','密码':'كلمة المرور','请输入密码':'أدخل كلمة المرور','二次验证码':'رمز المصادقة الثنائية','6 位验证码或恢复码':'رمز من 6 أرقام أو رمز استرداد','忘记密码？':'هل نسيت كلمة المرور؟','还没有账号？':'ليس لديك حساب؟','注册新账号':'إنشاء حساب','创建账号':'إنشاء حساب','注册后即可收藏工具、参与论坛和聊天':'أنشئ حسابًا لحفظ الأدوات والمشاركة في المنتدى والدردشة','邮箱':'البريد الإلكتروني','可选，用于找回密码':'اختياري لاسترداد الحساب','你常用的邮箱':'عنوان بريدك الإلكتروني','绑定并验证邮箱后才能使用邮箱找回密码':'تحقق من بريدك لاستخدامه في استرداد الحساب','至少 6 位':'6 أحرف على الأقل','已有账号？':'لديك حساب بالفعل؟','去登录':'تسجيل الدخول','请填写用户名和密码':'يرجى إدخال اسم المستخدم وكلمة المرور','请输入二次验证码':'يرجى إدخال رمز المصادقة الثنائية','资源详情':'تفاصيل المورد','在线预览':'معاينة عبر الإنترنت','资源信息':'معلومات المورد','发布帖子':'إنشاء منشور','发布':'نشر','回复':'رد','评论':'تعليق','写点什么...':'اكتب شيئًا...','请输入内容':'أدخل المحتوى','发送消息':'إرسال رسالة','发送':'إرسال','搜索用户或消息':'ابحث عن مستخدمين أو رسائل','会话列表':'المحادثات','暂无消息':'لا توجد رسائل بعد','加载更多':'تحميل المزيد','创作中心':'استوديو الإبداع','我的作品':'إبداعاتي','新建作品':'إنشاء جديد','作品标题':'العنوان','作品描述':'الوصف','保存草稿':'حفظ المسودة','提交作品':'إرسال العمل','选择分类':'اختر فئة','上传封面':'رفع الغلاف','取消':'إلغاء','保存':'حفظ','删除':'حذف','编辑':'تعديل','返回':'رجوع','正在加载...':'جارٍ التحميل...'}
  };
  Object.keys(AUTH_COMMUNITY_KEYS).forEach(function (lang) {
    Object.assign(DICT[lang] || (DICT[lang] = {}), AUTH_COMMUNITY_KEYS[lang]);
  });

  function currentLocale() {
    var m = location.pathname.match(/^\/(en|es|fr|de|ja|ko|pt-BR|ar|zh-CN)(?:\/|$)/i);
    if (m) return m[1].toLowerCase() === 'pt-br' ? 'pt-BR' : m[1].toLowerCase();
    try {
      var saved = localStorage.getItem('gb_locale') || 'zh-CN';
      return LANGS.some(function (entry) { return entry[0] === saved; }) ? saved : 'zh-CN';
    } catch (e) { return 'zh-CN'; }
  }
  function basePath() {
    return location.pathname.replace(/^\/(en|es|fr|de|ja|ko|pt-BR|ar|zh-CN)(?=\/|$)/i, '') || '/';
  }
  function localizedPath(lang) {
    var p = basePath();
    return lang === 'zh-CN' ? p : '/' + lang + (p.charAt(0) === '/' ? p : '/' + p);
  }
  function formatLocale() {
    var locale = window.GB_LOCALE || document.documentElement.lang || navigator.language || 'zh-CN';
    return locale === 'zh' ? 'zh-CN' : locale;
  }
  function formatNumber(value, options) {
    var number = Number(value);
    if (!isFinite(number)) return String(value == null ? '' : value);
    try { return new Intl.NumberFormat(formatLocale(), options || {}).format(number); }
    catch (e) { return String(number); }
  }
  function formatDate(value, options) {
    if (value == null || value === '') return '';
    var date = value instanceof Date ? value : new Date(value);
    if (!isFinite(date.getTime())) return '';
    try { return new Intl.DateTimeFormat(formatLocale(), options || { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
    catch (e) { return date.toLocaleDateString(); }
  }
  function formatDateTime(value, options) {
    if (value == null || value === '') return '';
    var date = value instanceof Date ? value : new Date(value);
    if (!isFinite(date.getTime())) return '';
    var config = options || { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
    try { return new Intl.DateTimeFormat(formatLocale(), config).format(date); }
    catch (e) { return date.toLocaleString(); }
  }
  function formatBytes(value) {
    var bytes = Number(value);
    if (!isFinite(bytes) || bytes < 0) return '—';
    var units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'];
    var index = bytes === 0 ? 0 : Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    var amount = bytes / Math.pow(1024, index);
    try { return new Intl.NumberFormat(formatLocale(), { style: 'unit', unit: units[index], unitDisplay: 'short', maximumFractionDigits: index === 0 ? 0 : 2 }).format(amount); }
    catch (e) { return (Math.round(amount * 100) / 100) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][index]; }
  }
  window.gbFormatNumber = formatNumber;
  window.gbFormatDate = formatDate;
  window.gbFormatDateTime = formatDateTime;
  window.gbFormatBytes = formatBytes;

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
    if (document.getElementById('gb-language-select')) return;
    if (!right) {
      right = document.createElement('div');
      right.className = 'gb-language-float';
      document.body.appendChild(right);
    }
    var wrap = document.createElement('label');
    wrap.className = 'gb-language-wrap';
    var select = document.createElement('select');
    select.id = 'gb-language-select';
    select.setAttribute('aria-label', 'Language');
    select.title = 'Language';
    var style = document.createElement('style');
    style.textContent = '.gb-language-wrap{display:inline-flex;align-items:center;justify-content:center;flex:0 0 48px;width:48px;min-width:48px;margin:0}.gb-language-float{position:fixed;top:12px;right:12px;z-index:10000}.gb-language-wrap select{box-sizing:border-box;width:48px;min-width:48px;max-width:48px;height:34px;padding:4px 3px;border:1px solid var(--border,#d1d5db);border-radius:9px;background:var(--card-bg,#fff);color:var(--text,#111827);font:inherit;font-size:11px;text-align:center;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.08)}.gb-language-wrap select:focus-visible{outline:2px solid var(--primary,#16a34a);outline-offset:2px}.navbar-right .gb-language-wrap{flex-shrink:0}@media(max-width:520px){.gb-language-wrap{flex-basis:42px;width:42px;min-width:42px}.gb-language-wrap select{width:42px;min-width:42px;max-width:42px;height:32px}}';
    document.head.appendChild(style);
    LANGS.forEach(function (entry) {
      var option = document.createElement('option');
      option.value = entry[0];
      option.textContent = entry[1];
      option.title = entry[2] || entry[1];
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
    document.documentElement.dir = 'ltr';
    addSwitcher(lang);
    translate(document.body, dict);
    if (dict && window.MutationObserver) {
      var observer = new MutationObserver(function (records) {
        records.forEach(function (record) {
          if (record.type === 'characterData') {
            var textNode = record.target;
            var value = String(textNode.nodeValue || '').trim();
            if (value && Object.prototype.hasOwnProperty.call(dict, value)) {
              textNode.nodeValue = textNode.nodeValue.replace(value, dict[value]);
            }
            return;
          }
          if (record.type === 'attributes') {
            var element = record.target, attr = record.attributeName;
            var attrValue = element.getAttribute(attr);
            if (attrValue && Object.prototype.hasOwnProperty.call(dict, attrValue)) {
              element.setAttribute(attr, dict[attrValue]);
            }
            return;
          }
          record.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) translate(node, dict);
            else if (node.nodeType === 3) {
              var value = String(node.nodeValue || '').trim();
              if (value && Object.prototype.hasOwnProperty.call(dict, value)) node.nodeValue = node.nodeValue.replace(value, dict[value]);
            }
          });
        });
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['aria-label', 'title', 'placeholder']
      });
    }
    document.documentElement.classList.add('gb-i18n-ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();