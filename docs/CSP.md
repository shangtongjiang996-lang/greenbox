# CSP 启用说明

## 当前状态

默认仍然发送：

```text
Content-Security-Policy-Report-Only
```

不会阻止页面，只记录违规。

## 正式启用

在 Render 环境变量添加：

```text
CSP_ENFORCE=1
```

重新部署后，服务端会改为发送：

```text
Content-Security-Policy
```

## 启用前检查

重点检查以下功能：

- 首页 AI 助手
- 论坛发帖和图片上传
- 资源中心视频播放
- 工具页内嵌 HTML
- 管理后台
- PWA 安装
- 通知和 Web Push

## 当前策略允许

- 同源脚本
- 内联脚本和样式
- `cdnjs.cloudflare.com`
- HTTPS 图片、媒体和连接
- WebSocket
- blob/data 图片
- 同源 iframe

## 如果出现白屏

先删除 `CSP_ENFORCE`，恢复 Report-Only，再检查浏览器控制台的 CSP 报错。

不要直接删除安全头，应按报错逐项补充来源。

## 回滚

删除环境变量：

```text
CSP_ENFORCE
```

重新部署即可恢复 Report-Only。
