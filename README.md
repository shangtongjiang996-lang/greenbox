# GreenBox

GreenBox 是一个综合性的在线站点：工具箱、五子棋联机对战、论坛、私信与好友、资源中心、AI 助手与 Agent 创作工具，以及一套管理后台。

在线地址：<https://greenboxhweb.com>

## 功能

| 模块 | 说明 |
|---|---|
| 账号 | 注册、登录、会话保持、改密、注销、头像、个人资料、二次验证、信誉分 |
| 工具箱 | 后台与用户投稿 HTML 工具；AI 初审 + 管理员审核；分类展示、收藏、搜索、沙箱运行 |
| 五子棋 | 房间邀请、房间密码、悔棋、重开、认输、聊天、断线重连、刷新恢复；本地 AI 落子/支招与 GLM 局势聊天 |
| 论坛 | 分类、搜索、排序、发帖（最多 3 图）、评论（最多 2 图）、点赞、收藏、转发、置顶；支持 AI 作品直接分享到论坛 |
| 私信 / 好友 | 会话列表、撤回、置顶、免打扰、好友申请、拉黑、隐私设置、在线状态；支持文本、图片、视频、文件（单文件最大 200MB，附件 7 天后过期）；20MB 以上文件支持 B2 分片断点续传（功能分支，待合并） |
| 资源中心 | B2 直传、分片上传、断点续传、暂停/继续、配额管理、音视频/图片在线播放、外链资源、管理员上传 |
| AI 助手 | 智谱 GLM、Groq GPT-OSS、Cloudflare GPT-OSS、Agnes 3.0 Flash、Gemini 等模型可选；流式对话、深度思考、会话历史、每日额度、联网搜索、Agent 工具循环 |
| Agent 创作中心 | 工作区读写、文件巡检、多步任务、工具过程时间线、Markdown 表格与加粗、输出文件卡片 |
| 每日 AI 简报 | 首页每日自动生成热点表格；服务端 GPT-OSS + TinyFish 搜索；可用 GLM 重新生成；内容展示在卡片下方 |
| AI 图像 / 视频 | Agnes Image 2.5 Flash、Cloudflare FLUX.1 schnell；Agnes Video 2.5 Flash；支持图生图、图生视频首帧、模型选择、等待动画、下载、分享、分享到论坛/私聊 |
| 账号信誉分 | 初始 100 分；发帖、评论、登录、工具过审、反馈等加分；警告/禁言/封禁、工具驳回等扣分；低于阈值自动处罚；每 24 小时恢复 |
| 通知 | 全站广播、定向通知、未读计数、重大通知、五子棋邀请顶部倒计时 |
| 反馈 | 用户提交与查看进度；后台忽略/完成/未完成并通知结果 |
| 管理后台 | 工具与更新日志、用户与角色、密码重置、房间、AI 配置与配额、通知群发、反馈、投稿审核、举报与处罚、信誉分查询与调整、审计日志 |

## 技术栈

- 后端：Node.js 18+、Express 4、Socket.IO 4
- 存储：Redis（ioredis，业务数据以 JSON 保存）、Backblaze B2（S3 兼容对象存储）
- AI：智谱 GLM、Groq、OpenRouter、Google Gemini、Agnes AI、Cloudflare Workers AI
- Agent 搜索：TinyFish → Tavily → Brave → DuckDuckGo 回退
- 前端：原生 HTML / CSS / JavaScript，无框架，`public/style.css` 支持明暗主题与响应式
- 生产部署：Node.js + systemd + Nginx + Cloudflare

## 目录结构

```text
greenbox-realtime/
├── app.js                  # 主服务：鉴权、工具、资源、AI、通知、后台、论坛、五子棋、媒体分享
├── agent.js                # Agent 工具循环、工作区工具、搜索/抓取接入
├── webtools.js             # 联网搜索与安全抓取
├── trust.js                # 账号信誉分与自动处罚
├── social.js               # 私信、好友、隐私设置、论坛收藏与转发
├── moderation.js           # 禁言、封禁、警告与申诉相关状态
├── audit.js                # 审计日志
├── redis.js                # Redis KV 适配层
├── email.js                # 邮件服务
├── package.json
├── public/                 # 静态页面，由 Express 托管
│   ├── index.html          # 首页、AI 助手、每日简报、媒体入口
│   ├── agent-create.html   # Agent 创作中心
│   ├── ai-media.html       # Agnes / Cloudflare 图像与视频生成
│   ├── workspace.html      # 云端工作区
│   ├── profile.html        # 个人中心（Agent 模式、信誉分等）
│   ├── admin.html          # 管理后台
│   ├── chat/config 相关页面、论坛、私信、资源、五子棋等
├── tests/                  # Agent / Web / 工具测试
└── scripts/                # 迁移与维护脚本
```

## 快速开始

要求 Node.js 18 及以上，准备一个 Redis 实例。资源中心与 AI 功能需要额外配置；不配置时对应功能不可用，其余功能可正常运行。

```bash
git clone https://github.com/shangtongjiang996-lang/greenbox.git
cd greenbox
npm install
npm start
```

默认监听 `http://localhost:3000`。

### 环境变量

在项目根目录创建 `.env`，或直接在服务器的 `/etc/greenbox.env` 配置。不要把 `.env` 或密钥提交到仓库。

```dotenv
PORT=3000
REDIS_URL=redis://default:password@host:6379
APP_BASE_URL=https://greenboxhweb.com

# 管理员
ADMIN=change-me
PBKDF2_ITERATIONS=600000

# 智谱 GLM
ZHIPU_API_KEY=

# 文本 / 多模态模型
GROQ_API_KEY=
OPENROUTER_API_KEY=
GEMINI_API_KEY=

# Agnes AI（中国站 Key 使用 api.agnes-ai.cn，国际站 Key 使用 apihub.agnes-ai.com）
AGNES_API_KEY=
AGNES_BASE_URL=https://apihub.agnes-ai.com
AGNES_FREE_ONLY=true

# Cloudflare Workers AI（文本模型 + FLUX 图像兜底）
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=

# 联网搜索（按优先级配置）
TINYFISH_API_KEY=
TAVILY_API_KEY=
BRAVE_API_KEY=

# Backblaze B2
B2_ENDPOINT=s3.us-east-005.backblazeb2.com
B2_REGION=us-east-005
B2_BUCKET_NAME=
B2_KEY_ID=
B2_APP_KEY=

# 邮件（可选）
RESEND_API_KEY=
RESEND_FROM=GreenBox <noreply@send.greenboxhweb.com>
RESEND_REPLY_TO=
```

信誉分阈值可通过环境变量调整：

```dotenv
TRUST_INITIAL_SCORE=100
TRUST_MUTE_THRESHOLD=40
TRUST_BAN_THRESHOLD=20
TRUST_RECOVERY_HOURS=24
TRUST_RECOVERY_AMOUNT=1
TRUST_AUTO_MUTE_HOURS=24
TRUST_AUTO_BAN_HOURS=168
```

### 模型配置说明

- **主聊天**：可选 Groq GPT-OSS、GLM、Cloudflare GPT-OSS、Agnes 3.0 Flash、Gemini 等；默认模型仍由现有聊天配置控制。
- **每日简报**：默认由 Groq GPT-OSS 120B 生成并缓存；重新生成使用 GLM。
- **图像生成**：支持自动（Agnes，失败后回退 Cloudflare FLUX.1 schnell）、Agnes Image 2.5 Flash、Cloudflare FLUX.1 schnell。
- **视频生成**：当前使用 Agnes Video 2.5 Flash（720P）；上游队列已满时会返回 `video_queue_full`，不消耗用户额度。
- **免费限制**：Agnes 和 Cloudflare 的免费政策均由平台决定；项目只启用当前免费模型，不配置付费模型自动回退。页面会显示当前政策提示。
- **模型 Key**：全部只放服务器环境变量，不能写入前端、日志或仓库。

## AI 与 Agent 功能

### Agent 模式

- 默认开启，开关位于「个人中心 → AI 助手 → Agent 模式」。
- 支持工作区读写、巡检、多步任务、文件操作。
- 支持 Markdown 表格、加粗、代码块。
- 工具卡片按执行时间线与文本交错显示；没有实际工具事件时不提前显示“正在调用工具”。
- 联网搜索工具链：`web_search` / `web_fetch`；搜索服务按 TinyFish、Tavily、Brave、DuckDuckGo 回退。

### 每日 AI 简报

- 登录用户每天首次打开首页显示。
- 服务端使用 GPT-OSS 检索并生成 Markdown 表格，结果缓存到当天。
- 点击「重新生成」使用 GLM 更新当前用户当天版本。
- 生成内容直接展示在卡片下方；卡片采用轻量、低对比度样式，不抢占主视觉。

### AI 图像 / 视频

入口：`https://greenboxhweb.com/ai-media.html`

- 图像模型：自动、Agnes Image 2.5 Flash、Cloudflare FLUX.1 schnell。
- 视频模型：Agnes Video 2.5 Flash（唯一当前免费视频模型）。
- 支持上传参考图进行图生图；上传首帧图进行图生视频（Agnes）。
- Cloudflare FLUX.1 schnell 仅文生图，固定约 512×512。
- 普通用户每日：图像 10 次、视频 2 次；管理员不限次数且不计数。
- 生成完成后支持下载代理、系统分享/复制链接，以及分享到论坛和私聊好友。
- 视频分享到论坛使用 `videoUrl`；私聊分享以 B2 附件形式发送。
- 等待过程为墨绿香槟金创作面板，包含进度、阶段提示、计时和提示语。

### 账号信誉分

- 初始 100 分，最高 100 分。
- 低于 40 分自动禁言 24 小时；低于 20 分自动封禁 7 天。
- 每 24 小时恢复 1 分；恢复后自动撤销系统处罚。
- 加分：每日登录 +1、论坛发帖 +2、评论 +1、反馈 +1、工具过审 +5。
- 扣分：工具驳回 -5、警告 -10、禁言 -20、封禁 -50；管理员也可手动调整。
- 个人中心可查看信誉分与记录；管理后台「治理」可查询和调整。

## 主要接口

所有需要登录的接口使用 `Authorization: Bearer <token>`。

| 分类 | 路径 |
|---|---|
| 账号 | `POST /api/register`、`POST /api/login`、`GET /api/verify`、`POST /api/logout` |
| 用户 | `GET /api/user/me`、`PUT /api/user/profile`、`POST /api/user/avatar`、`GET /api/user/avatar/:username` |
| AI 助手 | `GET /api/chat/config`、`GET /api/chat/quota`、`GET/POST /api/chat/sessions`、`POST /api/chat/stream` |
| 助手偏好 | `GET/PUT /api/assistant/prefs` |
| 每日简报 | `GET /api/daily-brief`、`POST /api/daily-brief/regenerate` |
| 媒体生成 | `GET /api/ai/media/info`、`POST /api/ai/image`、`POST /api/ai/video`、`GET /api/ai/video/:id` |
| 媒体上传/下载 | `POST /api/ai/media/upload`、`GET /api/ai/media/download`、`GET /api/ai/generated/:id` |
| 媒体分享 | `POST /api/ai/media/share/forum`、`POST /api/ai/media/share/dm` |
| 信誉分 | `GET /api/user/trust`、`GET /api/admin/users/:username/trust`、`POST /api/admin/users/:username/trust/adjust` |
| 工具 | `GET /api/data`、`POST /api/tool/upload`、`POST /api/tools/submit`、`GET /api/tools/mine`、`GET /usertool/:id` |
| 五子棋 | `POST /api/room/create`、`POST /api/room/join`、`POST /api/room/leave`、`POST /api/room/heartbeat`、`GET /api/rooms`、`GET /api/room/:roomId` |
| 论坛 | `GET /api/forum/posts`、`GET /api/forum/posts/:id`、`POST /api/forum/posts`、`POST /api/forum/posts/:id/comments`、`POST /api/forum/posts/:id/like` |
| 资源 | `POST /api/resource/upload-url`、`POST /api/resource/confirm`、`GET /api/resource/list/:category`、`GET /api/resource/quota` |
| 资源分片 | `POST /api/resource/multipart/create`、`POST /api/resource/multipart/part-url`、`GET /api/resource/multipart/status`、`POST /api/resource/multipart/complete`、`POST /api/resource/multipart/abort` |
| 私信附件 | `POST /api/dm/upload-url`、`GET /api/dm/attachment/:convId/:msgId`、`POST /api/social/dm/messages` |
| 私信分片 | `POST /api/dm/multipart/create`、`POST /api/dm/multipart/part-url`、`GET /api/dm/multipart/status`、`POST /api/dm/multipart/complete`、`POST /api/dm/multipart/abort` |
| 通知 | `GET /api/notifications`、`POST /api/notifications/read`、`GET /api/notifications/unread-count` |
| 反馈 | `POST /api/feedback`、`GET /api/feedback/mine`、`GET /api/admin/feedback`、`POST /api/admin/feedback/:id` |
| 后台 | `/api/admin/*`，均需管理员会话 |

### 快捷工具上传

管理员在后台「工具管理 → 快捷上传接口」设置密码并刷新 Key 后，可用以下方式上传：

```bash
# 用密码换一个 6 位 Key（有效期 7 天，刷新后旧 Key 失效）
curl -X POST https://greenboxhweb.com/api/tool/quick-key \
  -H "X-Upload-Password: 你的密码"

# 上传工具（HTML 最大 2MB）
curl -X POST https://greenboxhweb.com/api/tool/quick-upload \
  -H "X-Upload-Key: 123456" \
  -H "Content-Type: application/json" \
  --data '{"name":"工具名","description":"描述","category":"other","html":"<!DOCTYPE html>..."}'
```

连续失败 10 次会锁定 10 分钟。

## 数据说明

Redis 中按前缀保存业务数据：

- `users`、`session:*`、`user_profile:*`、`user_avatar:*`
- `gomoku:*`：房间状态、棋盘、聊天记录
- `forum_*`：帖子、评论、索引、积分、收藏
- `resource:*`、`resource_index:*`：资源记录与分类索引
- `chat_*`、`assistant_prefs:*`：AI 会话、配额、配置与助手偏好
- `daily_brief:*`、`daily_brief_user:*`：每日简报全局缓存与用户 GLM 覆盖版本
- `ai_media_usage:*`、`ai_video_task:*`、`ai_media_upload:*`、`ai_generated:*`：媒体额度、视频任务、参考图与 Cloudflare 图片
- `trust:*`：信誉分、恢复时间、自动处罚记录
- `dm_*`、`friends:*`、`friend_requests*`：私信与好友

资源文件与私信附件保存在 B2。私信附件 20MB 及以下通过预签名单次 PUT 直传；超过 20MB 走 `/api/dm/multipart/*` 分片上传，浏览器本地保存分片状态，断网或刷新后重新选择同一个文件即可续传。论坛视频超过 20MB 复用资源中心的 S3 分片接口，小视频保留直传。附件默认 7 天有效。

## 测试

```bash
npm test
npm run test:agent
```

Agent / Web 测试覆盖工具调用、工具输出、链接白名单、联网次数限流、工作区检查与编辑等。

## 部署

当前生产使用自托管 Node.js 服务（systemd）和 Nginx，前面接入 Cloudflare。常规更新流程：

```bash
cd /opt/greenbox
git pull --ff-only
chown -R greenbox:greenbox /opt/greenbox
systemctl restart greenbox
curl -fsS http://127.0.0.1:3000/api/health
```

- `/etc/greenbox.env` 保存生产环境变量，必须限制权限，不要提交到仓库。
- 静态文件由 Express 托管，目录固定为 `public/`。
- 房间和在线状态部分保存在进程内存与 Redis 中；当前按单实例设计。
- 建议为 Redis 开启持久化。

## 待合并 / 计划中

- **Agent 相关 patch**：正在制作，等待更新合并；合并前不要覆盖 `agent.js`、`agent-create.html` 或相关测试文件。
- **私聊 / 论坛大文件断点续传**：已在独立功能副本 `feature/b2-resumable-upload` 中实现，**尚未合并或部署**。小文件（≤20MB）继续直传；较大文件（>20MB）使用 B2 S3 Multipart 分片上传，浏览器保存分片状态，断网或刷新后重新选择同一个文件即可续传。等 Agent patch 合并后，再从最新 main 合入此功能分支并部署。

## 许可

本项目未声明开源许可证，默认保留所有权利。
