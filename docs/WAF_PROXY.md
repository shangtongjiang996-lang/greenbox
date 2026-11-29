# Render WAF 误拦处理与代理方案

## 现状

GreenBox 生产环境部署在 Render，前面可能同时存在 Cloudflare 和 Render 自带 WAF。

如果响应页面出现：

```text
Your request was blocked by this site's web application firewall (WAF)
Powered by Render
Request ID: ...
```

说明拦截来自 Render WAF，不是普通应用错误，也不是代码里的权限校验。

## 已完成的代码侧缓解

- AI 聊天请求体使用 Base64 编码，降低 WAF 对长文本的误判。
- 开放接口增加 Key/密码校验和失败限流。
- AI 流式接口单独关闭压缩。
- 记录请求 ID 和错误信息，便于向 Render 支持提交。

## 方案一：Cloudflare Worker 代理 API

适合不想迁移 Render 的情况。

### 1. 创建 Worker

在 Cloudflare Workers 新建一个 Worker，绑定路由：

```text
greenboxhweb.com/api/*
```

如果只想代理 AI 接口，可以绑定：

```text
greenboxhweb.com/api/chat/*
greenboxhweb.com/api/ai/*
```

### 2. Worker 代码

```js
const ORIGIN = 'https://greenboxhweb.onrender.com';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return new Response('Not found', { status: 404 });
    }

    const target = new URL(url.pathname + url.search, ORIGIN);
    const headers = new Headers(request.headers);
    headers.set('Host', new URL(ORIGIN).host);
    headers.set('X-Forwarded-Host', url.host);
    headers.set('X-Forwarded-Proto', 'https');

    const init = {
      method: request.method,
      headers,
      redirect: 'manual',
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }

    return fetch(new Request(target, init));
  },
};
```

### 3. Cloudflare 设置

- DNS 的 `greenboxhweb.com` 保持橙色云代理。
- SSL/TLS 模式设为 Full (strict)。
- Worker 路由只拦截 `/api/*`，不要拦截静态页面。
- 打开 Worker 日志，观察 403、499、5xx。
- 如果 Worker 也被拦截，检查 Render 是否对 Worker 出口 IP 有限制。

### 4. 验证

```bash
curl -i https://greenboxhweb.com/api/health
curl -i https://greenboxhweb.com/api/data
```

再测试 AI 接口，确认不再返回 Render WAF 页面。

## 方案二：Cloudflare Tunnel + VPS

适合希望完全掌控 WAF 的情况。

1. 在 VPS 上部署 Node 应用和 Redis。
2. 使用 `cloudflared tunnel` 把域名指向 VPS。
3. 在 Cloudflare 配置 WAF 规则和速率限制。
4. Render 仅保留为备份环境。

优点：

- WAF 规则可配置
- 可以设置 AI 接口独立限流
- 可以保留真实客户端 IP

缺点：

- 需要维护服务器
- Redis、备份、证书需要额外配置

## 方案三：联系 Render 支持

提交工单时提供：

- 被拦截的 Request ID
- 客户端 IP
- 请求时间
- 请求路径
- 请求体大小和 Content-Type
- 是否为 Base64 编码

请求 Render 对该路径或该客户端 IP 调整 WAF 规则。

## 建议

优先顺序：

1. 先确认拦截页面是否带 `Powered by Render`。
2. 如果是 Render WAF，提交 Request ID 给 Render 支持。
3. 同时用 Cloudflare Worker 代理 `/api/*` 作为长期方案。
4. 如果 AI 流量继续增长，考虑迁移到可配置 WAF 的 VPS。

## 注意

- 不要关闭 HTTPS。
- 不要在 Worker 中记录完整聊天内容。
- 不要把 API Key 写入 Worker 代码，使用环境变量或 Secrets。
- 代理层需要保留 `Authorization` 和 `X-Upload-Key` 请求头。
- 流式接口不要开启响应缓存。
