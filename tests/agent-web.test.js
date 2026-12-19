'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAgent, checkFile, summarizeInput, summarizeOutput } = require('../agent');

function makeDeps(script, extra = {}) {
  const store = { projects: [{ id: 'wp_1', name: '演示', createdAt: 1 }], files: {} };
  const deps = Object.assign({
    getWorkspace: async () => JSON.parse(JSON.stringify(store)),
    saveWorkspace: async (u, s) => { store.projects = s.projects; store.files = s.files; },
    workspaceUsage: async () => ({ used: 0, limit: 1e9, bucket: 1 }),
    chargeWorkspace: async () => {},
    withLock: async (u, fn) => fn(),
    fileLimit: 200000,
    filesLimit: 80,
    getModelOutputLimit: () => 4000,
    fetchChatProvider: async () => {
      const step = script.shift();
      const enc = new TextEncoder();
      const stream = new ReadableStream({ start(c) { step.chunks.forEach(ch => c.enqueue(enc.encode('data: ' + JSON.stringify(ch) + '\n\n'))); c.enqueue(enc.encode('data: [DONE]\n\n')); c.close(); } });
      return { response: new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } }) };
    },
  }, extra);
  return { deps, store };
}
const text = t => ({ choices: [{ delta: { content: t } }] });
const toolDelta = (index, id, name, args) => ({ choices: [{ delta: { tool_calls: [{ index, id, function: { name, arguments: args } }] } }] });

async function runAgent(deps, userText = '帮我写文件') {
  const sent = [];
  const result = await createAgent(deps).run({
    username: 'u', isAdmin: false, candidates: [{ id: 'm', label: 'M' }],
    messages: [{ role: 'system', content: 's' }, { role: 'user', content: userText }],
    cfg: {}, send: o => sent.push(o), begin: () => sent.push({ began: true }), isAborted: () => false,
  });
  return { result, sent };
}

test('可见性：工具名出现即推送 tool_start，参数生成中推送 tool_progress，完成后带 input/output', async () => {
  const big = 'x'.repeat(3000);
  const { deps } = makeDeps([
    { chunks: [toolDelta(0, 'c1', 'workspace_write', '{"path":"a.txt","content":"'), toolDelta(0, '', '', big), toolDelta(0, '', '', '"}')] },
    { chunks: [text('好了')] },
  ]);
  const { sent } = await runAgent(deps);
  const order = sent.map(s => s.type || (s.began ? 'began' : 'content'));
  assert.equal(order[0], 'began');
  assert.equal(order[1], 'status'); // 连接成功后才发 status
  const early = sent.find(s => s.type === 'tool_start');
  assert.equal(early.pending, true);
  assert.equal(early.name, 'workspace_write');
  assert.ok(sent.some(s => s.type === 'tool_progress' && s.hint === 'a.txt'));
  assert.ok(order.indexOf('content') < order.indexOf('tool_start')); // 旁白先于工具行
  const done = sent.find(s => s.type === 'tool');
  assert.equal(done.ok, true);
  assert.match(done.input, /^a\.txt\n/);
  assert.match(done.input, /共 3000 字符/); // 输入内容被截断展示
  assert.match(done.output, /成功/);
  assert.equal(sent.filter(s => s.type === 'tool_start').every(s => s.id === 'c1'), true);
});

test('web_fetch 只允许用户给过或搜索结果出现过的链接（防止诱导外泄）', async () => {
  const fetched = [];
  const web = {
    search: async q => [{ title: 'T', url: 'https://example.com/a', snippet: 's' }],
    fetchPage: async url => { fetched.push(url); return { url, status: 200, content_type: 'text/html', title: 'T', description: '', content: 'hello', content_truncated: false, links: [{ text: 'b', url: 'https://example.com/b' }] }; },
  };
  const { deps } = makeDeps([], { web });
  const agent = createAgent(deps);
  const ctx = { username: 'u', isAdmin: false, send() {}, seenUrls: new Set(['https://user.example/page']) };
  let r = await agent.execTool(ctx, 'web_fetch', { url: 'https://evil.example/?data=secret' });
  assert.match(r.error, /出于安全原因/);
  assert.equal(fetched.length, 0);
  r = await agent.execTool(ctx, 'web_fetch', { url: 'https://user.example/page#frag' });
  assert.equal(r.content, 'hello');
  r = await agent.execTool(ctx, 'web_fetch', { url: 'https://example.com/b' }); // 来自已抓取页面的链接
  assert.equal(r.content, 'hello');
  r = await agent.execTool(ctx, 'web_search', { query: 'x' });
  assert.equal(r.results.length, 1);
  r = await agent.execTool(ctx, 'web_fetch', { url: 'https://example.com/a' }); // 来自搜索结果
  assert.equal(r.status, 200);
  assert.match(r.note, /不可信/);
});

test('用户消息里的链接自动加入白名单', async () => {
  const web = { search: async () => [], fetchPage: async url => ({ url, status: 200, content_type: 'text/plain', title: '', description: '', content: 'ok', content_truncated: false, links: [] }) };
  const { deps } = makeDeps([
    { chunks: [toolDelta(0, 'c1', 'web_fetch', '{"url":"https://docs.example.org/guide"}')] },
    { chunks: [text('读完了')] },
  ], { web });
  const { sent } = await runAgent(deps, '看看 https://docs.example.org/guide 这篇文档');
  const done = sent.find(s => s.type === 'tool');
  assert.equal(done.ok, true);
});

test('联网次数限流', async () => {
  let n = 0;
  const { deps } = makeDeps([], { web: { search: async () => [] }, rateLimit: async () => (++n <= 1) });
  const agent = createAgent(deps);
  const ctx = { username: 'u', isAdmin: false, send() {}, seenUrls: new Set() };
  assert.equal((await agent.execTool(ctx, 'web_search', { query: 'a' })).error, undefined);
  assert.match((await agent.execTool(ctx, 'web_search', { query: 'a' })).error, /上限/);
});

test('workspace_check：JS / JSON / HTML 内联脚本 / 标签配对 / CSS', () => {
  assert.equal(checkFile('a.js', 'const a = 1;\n').issues.length, 0);
  let r = checkFile('a.js', 'const a = ;\n');
  assert.equal(r.issues.length, 1);
  assert.equal(r.issues[0].line, 1);
  assert.match(checkFile('a.json', '{"a":').issues[0].message, /JSON/);
  const html = '<!doctype html>\n<html><body>\n<div>\n<script>\nlet x = ;\n</script>\n</body></html>';
  r = checkFile('p.html', html);
  assert.ok(r.issues.some(i => /内联脚本/.test(i.message) && i.line === 5));
  assert.ok(r.issues.some(i => /<div>/.test(i.message)));
  assert.equal(checkFile('ok.html', '<!doctype html><html><head><meta charset="utf-8"><style>a{b:c}</style></head><body><p>hi<br><img src=x></p><script>var a = "</div>";</script></body></html>').issues.length, 0);
  assert.equal(checkFile('a.css', 'a{color:red}').issues.length, 0);
  assert.match(checkFile('a.css', 'a{color:red').issues[0].message, /缺少/);
  assert.equal(checkFile('a.png', '').supported, false);
});

test('summarizeInput / summarizeOutput', () => {
  assert.match(summarizeInput('workspace_edit', { path: 'a', old_text: 'x\ny', new_text: 'z' }), /- x\n- y\n\+ z/);
  assert.match(summarizeOutput('workspace_search', { matches: [{ path: 'a.js', line: 3, text: 'foo' }] }), /a\.js:3\s+foo/);
  assert.equal(summarizeOutput('workspace_read', { error: '文件不存在' }), '文件不存在');
});
