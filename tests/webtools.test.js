'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { createWebTools, isBlockedIp, validateUrl, htmlToText, parseDuckDuckGo } = require('../webtools');

const prod = { allowPrivate: false, allowedPorts: [80, 443] };

test('内网 / 回环 / 元数据 / 保留地址一律拒绝', () => {
  ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1',
    '::1', '::', 'fe80::1', 'fc00::1', 'fd12::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1', 'not-an-ip'].forEach(ip => assert.equal(isBlockedIp(ip), true, ip));
  ['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111'].forEach(ip => assert.equal(isBlockedIp(ip), false, ip));
});

test('URL 校验：协议、端口、账号密码、IP 字面量、各种写法的 127.0.0.1', () => {
  assert.throws(() => validateUrl('file:///etc/passwd', prod), /http/);
  assert.throws(() => validateUrl('ftp://example.com/', prod), /http/);
  assert.throws(() => validateUrl('http://example.com:3000/', prod), /端口/);
  assert.throws(() => validateUrl('http://127.0.0.1:3000/api/health', prod));
  assert.throws(() => validateUrl('http://user:pw@example.com/', prod), /账号/);
  assert.throws(() => validateUrl('http://localhost/', prod), /内网/);
  assert.throws(() => validateUrl('http://2130706433/', prod), /内网/); // 十进制写法被规范化后拦截
  assert.throws(() => validateUrl('http://0x7f.1/', prod), /内网/);
  assert.throws(() => validateUrl('http://[::1]/', prod), /内网/);
  assert.throws(() => validateUrl('http://169.254.169.254/latest/meta-data', prod), /内网/);
  assert.throws(() => validateUrl('http://metadata.internal/', prod), /内网/);
  assert.doesNotThrow(() => validateUrl('https://example.com/a?b=1', prod));
});

test('生产配置下 safeGet 拒绝本机服务（含解析到 127.0.0.1 的域名）', async () => {
  const srv = http.createServer((req, res) => res.end('secret')).listen(0, '127.0.0.1');
  await new Promise(r => srv.on('listening', r));
  const port = srv.address().port;
  try {
    const web = createWebTools({});
    await assert.rejects(() => web.safeGet('http://127.0.0.1:' + port + '/'), /端口|内网/);
    await assert.rejects(() => web.safeGet('http://localhost/'), /内网/);
    // 域名解析到回环地址：localtest.me 之类在沙盒里可能解析失败，这里直接测 lookup 过滤逻辑（用 localhost 的 DNS 结果）
    await assert.rejects(() => web.safeGet('http://localhost.localdomain/'), /内网|ENOTFOUND|EAI_AGAIN|解析/);
  } finally { srv.close(); }
});

test('测试配置（仅测试可用）：抓取、重定向、大小限制、内容类型', async () => {
  const srv = http.createServer((req, res) => {
    if (req.url === '/redir') { res.writeHead(302, { Location: '/page' }); return res.end(); }
    if (req.url === '/loop') { res.writeHead(302, { Location: '/loop' }); return res.end(); }
    if (req.url === '/bin') { res.writeHead(200, { 'content-type': 'application/octet-stream' }); return res.end('abc'); }
    if (req.url === '/big') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('a'.repeat(5000)); }
    if (req.url === '/to-private') { res.writeHead(302, { Location: 'http://169.254.169.254/' }); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<html><head><title>你好 &amp; 世界</title><script>evil()</script></head><body><h1>标题</h1><p>正文<a href="/next">下一页</a></p></body></html>');
  }).listen(0, '127.0.0.1');
  await new Promise(r => srv.on('listening', r));
  const port = srv.address().port;
  const web = createWebTools({ allowPrivate: true, allowedPorts: [port], maxBytes: 1000, maxRedirects: 3 });
  const base = 'http://127.0.0.1:' + port;
  try {
    const p = await web.fetchPage(base + '/redir');
    assert.equal(p.title, '你好 & 世界');
    assert.match(p.content, /标题\n?正文/);
    assert.ok(!p.content.includes('evil()'));
    assert.equal(p.links[0].url, base + '/next');
    await assert.rejects(() => web.safeGet(base + '/loop'), /重定向/);
    await assert.rejects(() => web.safeGet(base + '/bin'), /内容类型/);
    const big = await web.safeGet(base + '/big');
    assert.equal(big.truncated, true);
    assert.equal(big.body.length, 1000);
  } finally { srv.close(); }
  // 重定向到内网地址在生产配置下同样会被逐跳校验拦截
  const srv2 = http.createServer((req, res) => { res.writeHead(302, { Location: 'http://169.254.169.254/latest' }); res.end(); }).listen(0, '127.0.0.1');
  await new Promise(r => srv2.on('listening', r));
  const web2 = createWebTools({ allowPrivate: false, allowedPorts: [srv2.address().port] });
  try { await assert.rejects(() => web2.safeGet('http://127.0.0.1:' + srv2.address().port + '/'), /内网/); } finally { srv2.close(); }
});

test('htmlToText 与 DuckDuckGo 结果解析', () => {
  const t = htmlToText('<title>T</title><style>x{}</style><ul><li>a</li><li>b</li></ul><a href="https://x.com/y#z">link</a>&nbsp;&lt;ok&gt;', 'https://base.com/');
  assert.equal(t.title, 'T');
  assert.match(t.text, /- a\n- b/);
  assert.match(t.text, /<ok>/);
  assert.equal(t.links[0].url, 'https://x.com/y');
  const ddg = '<a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fp%3Fa%3D1&rut=x">Ex <b>ample</b></a><a class="result__snippet" href="x">A &amp; B snippet</a>';
  const r = parseDuckDuckGo(ddg);
  assert.deepEqual(r, [{ title: 'Ex ample', url: 'https://example.com/p?a=1', snippet: 'A & B snippet' }]);
});
