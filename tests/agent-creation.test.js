'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const GBTrace = require('../public/agent-trace.js');
const { createAgent, applyTextEdit, extractPartialText, compactHistory } = require('../agent');

test('trace：按时间顺序记录，工具合并为一条，待办原地更新，重复编辑不产生新卡片', () => {
  const tb = GBTrace.create();
  tb.add({ type: 'status', text: '…' });
  tb.add({ content: '我先看看。\n\n' });
  tb.add({ type: 'tool_start', id: 'c1', name: 'creation_read', pending: true });
  tb.add({ type: 'tool', id: 'c1', name: 'creation_read', detail: 'ok', ok: true, output: '<html>' });
  tb.add({ type: 'todo', todos: [{ text: 'a', status: 'in_progress' }] });
  tb.add({ type: 'todo', todos: [{ text: 'a', status: 'done' }] });
  tb.add({ content: '\n\n改好了。' });
  tb.add({ type: 'file', action: 'edited', path: 'a', itemId: 'i', again: false });
  tb.add({ type: 'file', action: 'edited', path: 'a', itemId: 'i', again: true });
  const t = tb.snapshot();
  assert.deepEqual(t.map(s => s.t), ['text', 'tool', 'todo', 'text', 'file']);
  assert.equal(t[1].state, 'done');
  assert.equal(t[2].todos[0].status, 'done');
  assert.equal(t[3].text, '改好了。');
});

test('trace：中断标记未完成；sanitize 不信任客户端数据并限制体积', () => {
  const tb = GBTrace.create();
  tb.add({ type: 'tool_start', id: 'x', name: 'create_tool' });
  assert.equal(tb.snapshot({ interrupted: true })[0].state, 'failed');
  assert.equal(GBTrace.sanitize('x'), undefined);
  const out = GBTrace.sanitize([{ t: 'tool', name: 'a'.repeat(500), input: 'i'.repeat(99999), extra: 1 }, { t: 'script' }, null]);
  assert.equal(out.length, 1);
  assert.equal(out[0].name.length, 60);
  assert.equal(out[0].input.length, 2000);
  assert.equal('extra' in out[0], false);
  assert.ok(JSON.stringify(GBTrace.sanitize(Array.from({ length: 400 }, () => ({ t: 'text', text: 'x'.repeat(5000) })))).length <= 90000);
});

test('applyTextEdit / extractPartialText / compactHistory', () => {
  assert.equal(applyTextEdit('a b a', 'b', 'X', { unique: true }).content, 'a X a');
  assert.match(applyTextEdit('a b a', 'a', 'X', { unique: true }).error, /不唯一/);
  assert.equal(extractPartialText('{"path":"a","content":"<h1>你\\n"'), '<h1>你\n');
  assert.equal(extractPartialText('{"content":"x\\u4f'), 'x');
  const big = 'z'.repeat(6000);
  const mk = id => [{ role: 'assistant', content: '', tool_calls: [{ id, type: 'function', function: { name: 'w', arguments: JSON.stringify({ path: 'a', content: big }) } }] }, { role: 'tool', tool_call_id: id, content: big }];
  const msgs = [{ role: 'system', content: 's' }, ...mk('1'), ...mk('2')];
  compactHistory(msgs, 3);
  assert.equal(JSON.parse(msgs[1].tool_calls[0].function.arguments).path, 'a');
  assert.ok(msgs[2].content.length < 2300);
  assert.ok(msgs[4].content.length > 5000); // 最近一轮不动
});

const HTML = '<!doctype html>\n<html><body>\n<button id="go">开始</button>\n<script>\nconst b = document.getElementById("go");\nb.onclick = () => alert(1);\n</script>\n</body></html>';

function makeDeps(items, extra = {}) {
  return Object.assign({
    getWorkspace: async () => ({ projects: [], files: {} }), saveWorkspace: async () => {},
    workspaceUsage: async () => ({ used: 0, limit: 1e9, bucket: 1 }), chargeWorkspace: async () => {},
    withLock: async (u, fn) => fn(), fileLimit: 200000, filesLimit: 80, getModelOutputLimit: () => 4000,
    creation: {
      get: async (ctx, id) => (items[id] && items[id].username === ctx.username ? { ...items[id] } : null),
      save: async (ctx, item, html) => { items[item.id].html = html; return { ok: true }; },
    },
  }, extra);
}

test('creation_*：默认当前作品、只改局部、返回语法检查、拒绝别人的作品', async () => {
  const items = { a: { id: 'a', username: 'u', title: 't', html: HTML }, x: { id: 'x', username: 'other', title: 't', html: HTML } };
  const agent = createAgent(makeDeps(items));
  const sent = [];
  const ctx = { username: 'u', isAdmin: true, itemId: 'a', editedItems: new Set(), send: o => sent.push(o) };
  assert.equal((await agent.execTool(ctx, 'creation_read', { start_line: 3, end_line: 3 })).content, '<button id="go">开始</button>');
  assert.deepEqual((await agent.execTool(ctx, 'creation_search', { query: 'ONCLICK' })).matches.map(m => m.line), [6]);
  let r = await agent.execTool(ctx, 'creation_edit', { old_text: '>开始<', new_text: '>启动<' });
  assert.deepEqual(r.issues, []);
  r = await agent.execTool(ctx, 'creation_edit', { old_text: 'b.onclick = () => alert(1);', new_text: 'b.onclick = () => {;' });
  assert.ok(r.issues.length >= 1);
  assert.deepEqual(sent.map(s => s.again), [false, true]);
  assert.match((await agent.execTool(ctx, 'creation_edit', { item_id: 'x', old_text: 'a', new_text: 'b' })).error, /不存在或不属于/);
  assert.match((await agent.execTool({ ...ctx, itemId: '' }, 'creation_read', {})).error, /还没有当前作品/);
});

test('完整流程：create_tool 之后 creation_edit 默认改刚创建的作品；长参数带实时预览', async () => {
  const items = {};
  const text = t => ({ choices: [{ delta: { content: t } }] });
  const call = (id, name, args) => ({ choices: [{ delta: { tool_calls: [{ index: 0, id, function: { name, arguments: args } }] } }] });
  const script = [
    [call('c1', 'create_tool', JSON.stringify({ title: '计时器', prompt: 'p' }))],
    [call('c2', 'creation_edit', '{"old_text":">开始<","new_text":"<b>启动</b>","x":"1"}')],
    [text('好了')],
  ];
  const deps = makeDeps(items, {
    createTool: async (ctx, args) => { items.n = { id: 'n', username: 'u', title: args.title, html: HTML }; return { ok: true, itemId: 'n', title: args.title }; },
    fetchChatProvider: async () => {
      const chunks = script.shift();
      const body = chunks.map(c => 'data: ' + JSON.stringify(c) + '\n\n').join('');
      return { response: new Response(body, { headers: { 'content-type': 'text/event-stream' } }) };
    },
  });
  const sent = [];
  const res = await createAgent(deps).run({ username: 'u', isAdmin: true, candidates: [{ id: 'm' }], messages: [{ role: 'user', content: '做个计时器' }], cfg: {}, send: o => sent.push(o), begin() {}, isAborted: () => false });
  assert.equal(res.ok, true);
  assert.match(items.n.html, /启动/);
  assert.ok(sent.some(s => s.type === 'tool_progress' && s.preview === '<b>启动</b>'));
  assert.ok(sent.some(s => s.type === 'file' && s.action === 'created' && s.itemId === 'n'));
});
