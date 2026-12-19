'use strict';

// Agent 联网工具：web_search / web_fetch。
// 安全要点：
// 1. 只允许 http/https、默认端口、无账号密码的 URL
// 2. 在“真正建立连接”的 DNS lookup 里校验 IP（防 DNS 重绑定），内网/回环/链路本地/云元数据地址一律拒绝
// 3. 重定向逐跳重新校验，限制跳数、响应大小、总耗时、内容类型

const net = require('net');
const dns = require('dns');
const http = require('http');
const https = require('https');

const blocked = new net.BlockList();
[
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
].forEach(([a, p]) => blocked.addSubnet(a, p, 'ipv4'));
[
  ['::', 96], ['64:ff9b::', 96], ['100::', 64], ['2001::', 32],
  ['2001:db8::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
].forEach(([a, p]) => blocked.addSubnet(a, p, 'ipv6'));

// IPv4 映射地址（::ffff:a.b.c.d）要还原成 IPv4 再判断；
// 不能把 ::ffff:0:0/96 加进 BlockList，否则 Node 会把所有 IPv4 都判为命中
function mappedV4(ip) {
  let host;
  try { host = new URL('http://[' + ip + ']/').hostname; } catch (e) { return null; }
  const m = host.match(/^\[::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})\]$/i);
  if (!m) return null;
  const hi = parseInt(m[1], 16); const lo = parseInt(m[2], 16);
  return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.');
}

function isBlockedIp(ip) {
  const v = net.isIP(ip);
  if (!v) return true;
  if (v === 6) { const v4 = mappedV4(ip); if (v4) return isBlockedIp(v4); }
  try { return blocked.check(ip, v === 4 ? 'ipv4' : 'ipv6'); } catch (e) { return true; }
}

const ALLOWED_TYPES = /^(text\/|application\/(json|xml|xhtml\+xml|rss\+xml|atom\+xml|ld\+json))/i;

function normalizeUrl(input) {
  const u = new URL(String(input || '').trim());
  u.hash = '';
  return u.href;
}

function validateUrl(input, opts) {
  let u;
  try { u = new URL(String(input || '').trim()); } catch (e) { throw new Error('URL 格式无效'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('只支持 http / https 链接');
  if (u.username || u.password) throw new Error('链接不能包含账号密码');
  const ports = opts.allowedPorts;
  if (u.port && !ports.includes(Number(u.port))) throw new Error('只允许访问默认端口（80/443）');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!host) throw new Error('URL 缺少主机名');
  if (net.isIP(host) && !opts.allowPrivate && isBlockedIp(host)) throw new Error('不允许访问内网或保留地址');
  if (!opts.allowPrivate && /^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(host)) throw new Error('不允许访问内网地址');
  return u;
}

function decodeEntities(s) {
  const map = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ldquo: '"', rdquo: '"', lsquo: "'", rsquo: "'", hellip: '…', mdash: '—', ndash: '–' };
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ''; } catch (err) { return ''; }
    }
    return Object.prototype.hasOwnProperty.call(map, e.toLowerCase()) ? map[e.toLowerCase()] : m;
  });
}

function htmlToText(html, baseUrl) {
  let h = String(html || '');
  const title = decodeEntities((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]).replace(/\s+/g, ' ').trim();
  const desc = decodeEntities((h.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || [, ''])[1]).trim();
  h = h.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|head|title)[\s\S]*?<\/\1>/gi, ' ');
  const links = [];
  const seen = new Set();
  h = h.replace(/<a\s[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (m, href, inner) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    try {
      const abs = new URL(decodeEntities(href), baseUrl);
      if ((abs.protocol === 'http:' || abs.protocol === 'https:') && !seen.has(abs.href) && links.length < 60) {
        seen.add(abs.href);
        links.push({ text: text.slice(0, 80), url: normalizeUrl(abs.href) });
      }
    } catch (e) {}
    return inner;
  });
  h = h.replace(/<(br|\/p|\/div|\/ul|\/ol|\/tr|\/h[1-6]|\/section|\/article|\/pre|\/blockquote)\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<[^>]+>/g, ' ');
  const text = decodeEntities(h).replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return { title, description: desc, text, links };
}

function parseDuckDuckGo(html) {
  const results = [];
  const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>)?/g;
  let m;
  while ((m = re.exec(html)) && results.length < 10) {
    let href = decodeEntities(m[1]);
    const redirect = href.match(/[?&]uddg=([^&]+)/);
    if (redirect) { try { href = decodeURIComponent(redirect[1]); } catch (e) { continue; } }
    if (href.startsWith('//')) href = 'https:' + href;
    if (!/^https?:\/\//i.test(href)) continue;
    const strip = s => decodeEntities(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    results.push({ title: strip(m[2]).slice(0, 150), url: normalizeUrl(href), snippet: strip(m[3]).slice(0, 300) });
  }
  return results;
}

function createWebTools(options) {
  const cfg = Object.assign({ allowPrivate: false, allowedPorts: [80, 443], maxBytes: 1500000, timeoutMs: 12000, maxRedirects: 4, env: process.env }, options || {});

  function lookup(hostname, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    dns.lookup(hostname, Object.assign({}, opts, { all: true }), (err, addrs) => {
      if (err) return cb(err);
      const okAddrs = cfg.allowPrivate ? addrs : addrs.filter(a => !isBlockedIp(a.address));
      if (!okAddrs.length) return cb(new Error('该域名解析到内网或保留地址，已拒绝访问'));
      if (opts && opts.all) return cb(null, okAddrs);
      return cb(null, okAddrs[0].address, okAddrs[0].family);
    });
  }

  function requestOnce(u, headers, deadline) {
    return new Promise((resolve, reject) => {
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request(u, { method: 'GET', headers, lookup, timeout: cfg.timeoutMs }, resolve);
      const left = deadline - Date.now();
      if (left <= 0) return reject(new Error('请求超时'));
      const timer = setTimeout(() => req.destroy(new Error('请求超时')), left);
      req.on('close', () => clearTimeout(timer));
      req.on('timeout', () => req.destroy(new Error('请求超时')));
      req.on('error', reject);
      req.end();
    });
  }

  async function safeGet(input, extra) {
    extra = extra || {};
    const deadline = Date.now() + cfg.timeoutMs;
    let current = validateUrl(input, cfg);
    for (let hop = 0; hop <= cfg.maxRedirects; hop += 1) {
      const headers = Object.assign({
        'User-Agent': 'Mozilla/5.0 (compatible; GreenBoxAgent/1.0; +https://greenboxhweb.com)',
        Accept: 'text/html,application/xhtml+xml,application/json,text/plain;q=0.9,*/*;q=0.5',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept-Encoding': 'identity',
      }, extra.headers || {});
      const res = await requestOnce(current, headers, deadline);
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        if (hop === cfg.maxRedirects) throw new Error('重定向次数过多');
        current = validateUrl(new URL(res.headers.location, current).href, cfg);
        continue;
      }
      const contentType = String(res.headers['content-type'] || '');
      if (status >= 400) { res.resume(); throw new Error('目标网站返回 HTTP ' + status); }
      if (contentType && !ALLOWED_TYPES.test(contentType)) { res.resume(); throw new Error('不支持的内容类型：' + contentType.split(';')[0]); }
      const chunks = [];
      let size = 0;
      let truncated = false;
      await new Promise((resolve, reject) => {
        res.on('data', c => {
          size += c.length;
          if (size > cfg.maxBytes) { truncated = true; chunks.push(c.slice(0, c.length - (size - cfg.maxBytes))); res.destroy(); return; }
          chunks.push(c);
        });
        res.on('end', resolve);
        res.on('close', resolve);
        res.on('error', e => (truncated ? resolve() : reject(e)));
      });
      const charset = (contentType.match(/charset=([\w-]+)/i) || [, 'utf-8'])[1].toLowerCase();
      let body;
      try { body = new TextDecoder(charset).decode(Buffer.concat(chunks)); } catch (e) { body = Buffer.concat(chunks).toString('utf8'); }
      return { finalUrl: normalizeUrl(current.href), status, contentType: contentType.split(';')[0], body, truncated };
    }
    throw new Error('重定向次数过多');
  }

  async function fetchPage(input, maxChars) {
    const r = await safeGet(input);
    const limit = Math.max(1000, Math.min(30000, parseInt(maxChars, 10) || 12000));
    let title = ''; let description = ''; let text = r.body; let links = [];
    if (/html/i.test(r.contentType) || /^\s*<(!doctype|html)/i.test(r.body)) {
      const parsed = htmlToText(r.body, r.finalUrl);
      title = parsed.title; description = parsed.description; text = parsed.text; links = parsed.links;
    }
    const cut = text.length > limit;
    return { url: r.finalUrl, status: r.status, content_type: r.contentType, title, description, content: cut ? text.slice(0, limit) : text, content_truncated: cut || r.truncated, links };
  }

  async function search(query, count) {
    const q = String(query || '').trim().slice(0, 300);
    if (!q) throw new Error('搜索词不能为空');
    const n = Math.max(1, Math.min(10, parseInt(count, 10) || 6));
    const env = cfg.env;
    const ctl = () => ({ signal: AbortSignal.timeout(cfg.timeoutMs) });
    if (env.TINYFISH_API_KEY) {
      try {
        const r = await fetch('https://api.search.tinyfish.ai/?query=' + encodeURIComponent(q), Object.assign({
          headers: { Accept: 'application/json', 'X-API-Key': env.TINYFISH_API_KEY },
        }, ctl()));
        if (r.ok) {
          const j = await r.json();
          return (j.results || []).slice(0, n).map(x => ({
            title: decodeEntities(String(x.title || '').replace(/<[^>]+>/g, '')).slice(0, 150),
            url: normalizeUrl(x.url),
            snippet: decodeEntities(String(x.snippet || '').replace(/<[^>]+>/g, '')).slice(0, 300),
          }));
        }
      } catch (e) {}
    }
    if (env.TAVILY_API_KEY) {
      const r = await fetch('https://api.tavily.com/search', Object.assign({ method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.TAVILY_API_KEY }, body: JSON.stringify({ query: q, max_results: n }) }, ctl()));
      if (!r.ok) throw new Error('搜索服务返回 HTTP ' + r.status);
      const j = await r.json();
      return (j.results || []).slice(0, n).map(x => ({ title: String(x.title || '').slice(0, 150), url: normalizeUrl(x.url), snippet: String(x.content || '').slice(0, 300) }));
    }
    if (env.BRAVE_API_KEY) {
      const r = await fetch('https://api.search.brave.com/res/v1/web/search?count=' + n + '&q=' + encodeURIComponent(q), Object.assign({ headers: { Accept: 'application/json', 'X-Subscription-Token': env.BRAVE_API_KEY } }, ctl()));
      if (!r.ok) throw new Error('搜索服务返回 HTTP ' + r.status);
      const j = await r.json();
      return ((j.web && j.web.results) || []).slice(0, n).map(x => ({ title: decodeEntities(String(x.title || '').replace(/<[^>]+>/g, '')).slice(0, 150), url: normalizeUrl(x.url), snippet: decodeEntities(String(x.description || '').replace(/<[^>]+>/g, '')).slice(0, 300) }));
    }
    // 未配置搜索 API 时回退到 DuckDuckGo HTML 版（服务器 IP 可能被限流，建议配置 TAVILY_API_KEY 或 BRAVE_API_KEY）
    const r = await safeGet('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q));
    const results = parseDuckDuckGo(r.body).slice(0, n);
    if (!results.length) throw new Error('搜索服务暂时没有返回结果（可能被限流）。管理员可在 /etc/greenbox.env 配置 TAVILY_API_KEY 或 BRAVE_API_KEY');
    return results;
  }

  return { safeGet, fetchPage, search };
}

module.exports = { createWebTools, isBlockedIp, validateUrl, htmlToText, parseDuckDuckGo, normalizeUrl };
