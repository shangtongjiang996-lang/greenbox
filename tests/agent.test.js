'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createAgent } = require('../agent');

function makeDeps(script, opts = {}) {
  const store = { projects: [{ id: 'wp_1', name: '演示', createdAt: 1 }], files: {} };
  const usage = { used: 0, limit: opts.limit || 50000, bucket: 1 };
  const calls = [];
  const deps = {
    getWorkspace: async () => JSON.parse(JSON.stringify(store)),
    saveWorkspace: async (u, s) => { store.projects = s.projects; store.files = s.files; },
    workspaceUsage: async () => ({ ...usage }),
    chargeWorkspace: async (u, b, c) => { usage.used += c; },
    withLock: async (u, fn) => fn(),
    fileLimit: 200000,
    filesLimit: 80,
    getModelOutputLimit: () => 4000,
    fetchChatProvider: async (candidate, msgs, cfg, max, options) => {
      calls.push({ msgs: JSON.parse(JSON.stringify(msgs)), tools: !!(options && options.tools) });
      const step = script.shift();
      if (!step) throw new Error('script exhausted');
      if (step.status) return { response: new Response(step.body || 'err', { status: step.status }) };
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        start(c) {
          step.chunks.forEach(ch => c.enqueue(enc.encode('data: ' + JSON.stringify(ch) + '\n\n')));
          c.enqueue(enc.encode('data: [DONE]\n\n'));
          c.close();
        },
      });
      return { response: new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } }) };
    },
  };
  return { deps, store, usage, calls };
}

const text = t => ({ choices: [{ delta: { content: t } }] });
const toolDelta = (index, id, name, args) => ({ choices: [{ delta: { tool_calls: [{ index, id, function: { name, arguments: args } }] } }] });

async function runAgent(deps, extra = {}) {
  const sent = [];
  const agent = createAgent(deps);
  const result = await agent.run({
    username: 'u', isAdmin: !!extra.isAdmin,
    candidates: [{ id: 'm', label: 'M', provider: 'custom', model: 'm' }],
    messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: '帮我写个文件' }],
    cfg: {}, send: o => sent.push(o), begin: () => sent.push({ began: true }), isAborted: () => false,
  });
  return { result, sent };
}

test('多轮：流式 tool_call 分片拼接、写文件、再总结', async () => {
  const { deps, store, calls } = makeDeps([
    { chunks: [text('我来创建文件。'), toolDelta(0, 'c1', 'workspace_write', '{"path":"a.html","con'), toolDelta(0, '', '', 'tent":"<h1>hi</h1>"}')] },
    { chunks: [text('已完成。')] },
  ]);
  const { result, sent } = await runAgent(deps);
  assert.equal(result.ok, true);
  assert.equal(store.files['wp_1:a.html'], '<h1>hi</h1>'); // 单项目时自动选择项目
  const types = sent.map(s => s.type || (s.content ? 'content' : 'x'));
  // status / tool_progress 是进度提示；tool_start 先提前发一次（仅工具名），参数完整后再发一次；第二轮前有分隔符；工作区写入不再重复发文件卡片
  assert.deepEqual(types.filter(t => t !== 'x' && t !== 'status' && t !== 'tool_progress'), ['content', 'tool_start', 'tool_start', 'tool', 'content', 'content']);
  assert.match(result.text, /我来创建文件。[\s\S]*已完成。/);
  assert.equal(calls[1].msgs.at(-1).role, 'tool');
  assert.equal(calls.every(c => c.tools), true);
});

test('workspace_edit：唯一匹配、多处匹配、未找到、CRLF 兼容', async () => {
  const { deps, store } = makeDeps([]);
  const agent = createAgent(deps);
  const ctx = { username: 'u', isAdmin: true, send() {} };
  store.files['wp_1:x.js'] = 'a\nb\na\n';
  let r = await agent.execTool(ctx, 'workspace_edit', { path: 'x.js', old_text: 'b', new_text: 'B' });
  assert.equal(r.replaced, 1);
  r = await agent.execTool(ctx, 'workspace_edit', { path: 'x.js', old_text: 'a', new_text: 'z' });
  assert.match(r.error, /不唯一/);
  r = await agent.execTool(ctx, 'workspace_edit', { path: 'x.js', old_text: 'a', new_text: 'z', replace_all: true });
  assert.equal(r.replaced, 2);
  r = await agent.execTool(ctx, 'workspace_edit', { path: 'x.js', old_text: 'nope', new_text: 'z' });
  assert.match(r.error, /未找到/);
  store.files['wp_1:crlf.txt'] = 'l1\r\nl2\r\nl3';
  r = await agent.execTool(ctx, 'workspace_edit', { path: 'crlf.txt', old_text: 'l1\nl2', new_text: 'X\nY' });
  assert.equal(r.replaced, 1);
  assert.equal(store.files['wp_1:crlf.txt'], 'X\r\nY\r\nl3');
});

test('读取分段、搜索、移动、删除、路径安全', async () => {
  const { deps, store } = makeDeps([]);
  const agent = createAgent(deps);
  const ctx = { username: 'u', isAdmin: true, send() {} };
  store.files['wp_1:big.txt'] = Array.from({ length: 100 }, (_, i) => 'line' + (i + 1)).join('\n');
  let r = await agent.execTool(ctx, 'workspace_read', { path: 'big.txt', start_line: 10, end_line: 12 });
  assert.equal(r.content, 'line10\nline11\nline12');
  assert.equal(r.total_lines, 100);
  r = await agent.execTool(ctx, 'workspace_search', { query: 'LINE99' });
  assert.deepEqual(r.matches.map(m => m.line), [99]);
  r = await agent.execTool(ctx, 'workspace_move', { from: 'big.txt', to: 'dir/new.txt' });
  assert.equal(r.ok, true);
  assert.ok(store.files['wp_1:dir/new.txt'] && !store.files['wp_1:big.txt']);
  r = await agent.execTool(ctx, 'workspace_write', { path: '../../etc/passwd', content: 'x' });
  assert.ok(Object.keys(store.files).every(k => !k.includes('..')));
  r = await agent.execTool(ctx, 'workspace_read', { path: 'missing.txt' });
  assert.match(r.error, /不存在/);
  r = await agent.execTool(ctx, 'workspace_delete', { path: 'dir/new.txt' });
  assert.equal(r.ok, true);
});

test('额度：非管理员写入按量扣减，耗尽后拒绝；读取不扣', async () => {
  const { deps, usage } = makeDeps([], { limit: 800 });
  const agent = createAgent(deps);
  const ctx = { username: 'u', isAdmin: false, send() {} };
  assert.equal((await agent.execTool(ctx, 'workspace_write', { path: 'a', content: '1' })).ok, true);
  assert.equal((await agent.execTool(ctx, 'workspace_write', { path: 'b', content: '1' })).ok, true);
  assert.match((await agent.execTool(ctx, 'workspace_write', { path: 'c', content: '1' })).error, /额度/);
  await agent.execTool(ctx, 'workspace_read', { path: 'a' });
  assert.equal(usage.used, 800);
});

test('参数 JSON 被截断时返回可恢复的错误，循环继续', async () => {
  const { deps } = makeDeps([
    { chunks: [toolDelta(0, 'c1', 'workspace_write', '{"path":"a.txt","content":"未结束')] },
    { chunks: [text('换种方式。')] },
  ]);
  const { result, sent } = await runAgent(deps);
  assert.equal(result.ok, true);
  const t = sent.find(s => s.type === 'tool');
  assert.equal(t.ok, false);
  assert.match(t.detail, /JSON/);
});

test('达到最大步数后强制总结', async () => {
  const script = [];
  for (let i = 0; i < 10; i += 1) script.push({ chunks: [toolDelta(0, 'c' + i, 'workspace_list', '{}')] });
  script.push({ chunks: [text('已执行 10 步，回复继续。')] });
  const { deps, calls } = makeDeps(script);
  const { result } = await runAgent(deps);
  assert.equal(result.ok, true);
  assert.match(result.text, /回复继续/);
  assert.equal(calls.at(-1).tools, false);
});

test('模型不支持工具（HTTP 400）时返回 ok:false 以便回退', async () => {
  const { deps } = makeDeps([{ status: 400, body: 'tools not supported' }]);
  const { result, sent } = await runAgent(deps);
  assert.equal(result.ok, false);
  assert.equal(sent.length, 0); // 未向客户端写入任何内容
});

test('agent_plan 推送待办事件', async () => {
  const { deps } = makeDeps([
    { chunks: [toolDelta(0, 'c1', 'agent_plan', JSON.stringify({ todos: [{ text: '读取', status: 'in_progress' }, { text: '修改', status: 'pending' }] }))] },
    { chunks: [text('好')] },
  ]);
  const { sent } = await runAgent(deps);
  const todo = sent.find(s => s.type === 'todo');
  assert.equal(todo.todos.length, 2);
});
