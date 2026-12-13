'use strict';

// GreenBox 云端 Agent：流式多轮工具循环 + 工作区工具集。
// 通过 createAgent(deps) 注入 app.js 里的存储与模型调用函数，便于单元测试。

const crypto = require('crypto');

const MAX_READ_CHARS = 24000;
const MAX_TOOL_MESSAGE_CHARS = 28000;
const MAX_CALLS_PER_ROUND = 8;
const MAX_SEARCH_MATCHES = 60;
const WORKSPACE_TOTAL_LIMIT = 20 * 1024 * 1024; // 单个用户工作区总大小保护
const MUTATION_COST = 400;

function normPath(p) {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/[:*?"<>|]/g, '')
    .replace(/\.\./g, '')
    .replace(/\/{2,}/g, '/')
    .trim()
    .slice(0, 160);
}

const TOOL_DEFS = [
  { type: 'function', function: { name: 'agent_plan', description: '为多步骤任务制定或更新待办清单，用户会实时看到进度。任务超过 2 步时先调用一次，之后每完成一步更新状态。', parameters: { type: 'object', properties: { todos: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, status: { type: 'string', enum: ['pending', 'in_progress', 'done'] } }, required: ['text', 'status'] } } }, required: ['todos'] } } },
  { type: 'function', function: { name: 'workspace_list', description: '列出云端工作区的项目和文件（含大小）。不传 project 则列出全部。', parameters: { type: 'object', properties: { project: { type: 'string', description: '项目 ID 或名称，可选' } } } } },
  { type: 'function', function: { name: 'workspace_read', description: '读取文件内容。大文件可用 start_line / end_line（从 1 开始）分段读取。', parameters: { type: 'object', properties: { project: { type: 'string' }, path: { type: 'string' }, start_line: { type: 'integer' }, end_line: { type: 'integer' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'workspace_search', description: '在工作区文件内容和文件名中搜索文本（不区分大小写，纯文本匹配），返回文件、行号和该行内容。', parameters: { type: 'object', properties: { query: { type: 'string' }, project: { type: 'string', description: '限定项目，可选' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'workspace_write', description: '创建文件或整体覆盖文件。只在新建文件或需要整体重写时使用，小改动请用 workspace_edit。', parameters: { type: 'object', properties: { project: { type: 'string' }, path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } } },
  { type: 'function', function: { name: 'workspace_edit', description: '精确修改文件：把 old_text 替换为 new_text。old_text 必须与原文完全一致且在文件中唯一（或设置 replace_all）。修改前应先 workspace_read。', parameters: { type: 'object', properties: { project: { type: 'string' }, path: { type: 'string' }, old_text: { type: 'string' }, new_text: { type: 'string' }, replace_all: { type: 'boolean' } }, required: ['path', 'old_text', 'new_text'] } } },
  { type: 'function', function: { name: 'workspace_append', description: '在文件末尾追加内容，文件不存在则创建。适合分段生成很长的文件。', parameters: { type: 'object', properties: { project: { type: 'string' }, path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } } },
  { type: 'function', function: { name: 'workspace_replace', description: '把文件中所有 find 文本替换为 replace（全部替换）。需要精确单处修改时用 workspace_edit。', parameters: { type: 'object', properties: { project: { type: 'string' }, path: { type: 'string' }, find: { type: 'string' }, replace: { type: 'string' } }, required: ['path', 'find', 'replace'] } } },
  { type: 'function', function: { name: 'workspace_move', description: '移动或重命名文件。', parameters: { type: 'object', properties: { project: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, overwrite: { type: 'boolean' } }, required: ['from', 'to'] } } },
  { type: 'function', function: { name: 'workspace_delete', description: '删除一个文件。仅在用户明确要求删除时使用。', parameters: { type: 'object', properties: { project: { type: 'string' }, path: { type: 'string' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'workspace_create_project', description: '新建一个工作区项目，返回项目 ID。', parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } } },
  { type: 'function', function: { name: 'create_tool', description: '把工具/游戏保存到创作中心。推荐只传 title、prompt、kind，由 GreenBox 服务端生成完整 HTML；也可以直接传完整 html。', parameters: { type: 'object', properties: { title: { type: 'string' }, prompt: { type: 'string', description: '作品需求描述，服务端会用它生成完整 HTML' }, html: { type: 'string', description: '可选：完整 HTML；不传则由 prompt 生成' }, description: { type: 'string' }, kind: { type: 'string', enum: ['tool', 'game'] }, libraryId: { type: 'string' } }, required: ['title'] } } },
];

const AGENT_SYSTEM_PROMPT = [
  '你是 GreenBox 的云端 Agent，运行在服务器上，可以通过工具直接操作用户的云端工作区（不是用户本地电脑）。',
  '工作方式：',
  '1. 能用工具完成的事就直接动手，不要只给建议、不要让用户自己复制粘贴，更不要声称“没有权限访问工作区”。',
  '2. 任务超过两步时，先调用 agent_plan 列出待办，每完成一步再更新状态。',
  '3. 修改已有文件前先 workspace_read（或 workspace_search 定位）；小改动用 workspace_edit，新建或整体重写才用 workspace_write；超长文件可 workspace_write 后用 workspace_append 分段补全。',
  '4. 写入后用 workspace_read 或 workspace_search 抽查关键位置，确认内容真的写进去了、没有被截断，再汇报。',
  '5. 工具返回 error 时先分析原因并换方法重试，不要重复完全相同的调用。',
  '6. 不要把刚写入的完整代码再贴到回复里；最终用简短中文总结：改了哪些文件、做了什么、有什么需要用户注意或确认的地方。',
  '7. 删除、覆盖大量内容等破坏性操作，只在用户明确要求时执行。',
  '8. 工具调用之间可以用一句话说明你正在做什么，保持简洁。',
  '9. 用户要求生成工具、小游戏或网页作品时，优先调用 create_tool，只传 title、prompt、kind，由服务端生成完整 HTML；不要自己输出大段 HTML 到工具参数里。需要保留源码时同时写入工作区。',
].join('\n');

function briefArgs(args) {
  const out = {};
  Object.keys(args || {}).forEach(k => {
    const v = args[k];
    if (typeof v === 'string' && v.length > 100) out[k] = v.slice(0, 80) + '…（' + v.length + ' 字符）';
    else if (Array.isArray(v)) out[k] = v.length + ' 项';
    else out[k] = v;
  });
  return out;
}

function describe(name, args, result) {
  if (result && result.error) return '失败：' + result.error;
  switch (name) {
    case 'agent_plan': return '更新计划（' + ((args.todos || []).length) + ' 项）';
    case 'workspace_list': return '共 ' + ((result.files || []).length) + ' 个文件';
    case 'workspace_read': return '读取 ' + (result.path || '') + '（第 ' + result.start_line + '–' + result.end_line + ' 行，共 ' + result.total_lines + ' 行）' + (result.truncated ? '，内容已截断' : '');
    case 'workspace_search': return '找到 ' + ((result.matches || []).length) + ' 处匹配' + (result.truncated ? '（已达上限）' : '');
    case 'workspace_write': return '写入 ' + (result.path || '') + '（' + result.lines + ' 行）';
    case 'workspace_edit': return '修改 ' + (result.path || '') + '（替换 ' + result.replaced + ' 处）';
    case 'workspace_append': return '追加到 ' + (result.path || '') + '（现共 ' + result.lines + ' 行）';
    case 'workspace_replace': return '替换 ' + (result.path || '') + '（' + result.replaced + ' 处）';
    case 'workspace_move': return (result.from || '') + ' → ' + (result.to || '');
    case 'workspace_delete': return '已删除 ' + (result.path || '');
    case 'workspace_create_project': return '已创建项目 ' + (result.name || '');
    case 'create_tool': return '已生成作品 ' + (result.title || '') + '（创作中心）';
    default: return '完成';
  }
}

function createAgent(deps) {
  const { getWorkspace, saveWorkspace, workspaceUsage, chargeWorkspace, fetchChatProvider, getModelOutputLimit } = deps;

  async function charge(ctx, cost) {
    if (ctx.isAdmin) return null;
    const usage = await workspaceUsage(ctx.username);
    if (usage.used + cost > usage.limit) return '5 小时工作区 token 额度已用完';
    await chargeWorkspace(ctx.username, usage.bucket, cost);
    return null;
  }

  function spaceSize(space) {
    let n = 0;
    Object.keys(space.files).forEach(k => { n += String(space.files[k]).length; });
    return n;
  }

  function resolveProject(space, value) {
    if (value) {
      const v = String(value);
      return space.projects.find(p => p && (p.id === v || p.name === v)) || null;
    }
    return space.projects.length === 1 ? space.projects[0] : null;
  }

  async function execTool(ctx, name, args) {
    args = args && typeof args === 'object' ? args : {};

    if (name === 'agent_plan') {
      const todos = (Array.isArray(args.todos) ? args.todos : []).slice(0, 20).map(t => ({
        text: String((t && t.text) || '').slice(0, 120),
        status: ['pending', 'in_progress', 'done'].includes(t && t.status) ? t.status : 'pending',
      })).filter(t => t.text);
      ctx.send({ type: 'todo', todos });
      return { ok: true, todos: todos.length };
    }

    if (name === 'create_tool') {
      if (!deps.createTool) return { error: '当前环境未启用创作中心工具' };
      if (!args.libraryId && ctx.libraryId) args.libraryId = ctx.libraryId;
      const result = await deps.createTool(ctx, args);
      if (result && !result.error) {
        ctx.send({ type: 'file', action: 'created', project: result.libraryId || '', path: result.title || '新作品', itemId: result.itemId || '', detail: '已生成 ' + (result.title || '新作品'), preview: result.preview || String(args.html || '').slice(0, 8000) });
      }
      return result;
    }

    const space = await getWorkspace(ctx.username);

    if (name === 'workspace_create_project') {
      const pname = String(args.name || '').replace(/[<>]/g, '').trim().slice(0, 40);
      if (!pname) return { error: '项目名称不能为空' };
      if (space.projects.length >= 30) return { error: '最多 30 个项目' };
      const err = await charge(ctx, MUTATION_COST);
      if (err) return { error: err };
      const project = { id: 'wp_' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), name: pname, createdAt: Date.now() };
      space.projects.unshift(project);
      await saveWorkspace(ctx.username, space);
      return { ok: true, project: project.id, name: project.name };
    }

    if (name === 'workspace_list') {
      const sel = args.project ? resolveProject(space, args.project) : null;
      if (args.project && !sel) return { error: '项目不存在：' + args.project + '。可用项目：' + space.projects.map(p => p.name + '(' + p.id + ')').join('、') };
      const files = Object.keys(space.files)
        .filter(k => !sel || k.startsWith(sel.id + ':'))
        .map(k => { const i = k.indexOf(':'); return { project: k.slice(0, i), path: k.slice(i + 1), size: String(space.files[k]).length }; });
      return { projects: space.projects.map(p => ({ id: p.id, name: p.name })), files };
    }

    if (name === 'workspace_search') {
      const q = String(args.query || '').toLowerCase();
      if (!q) return { error: '搜索内容不能为空' };
      const sel = args.project ? resolveProject(space, args.project) : null;
      if (args.project && !sel) return { error: '项目不存在：' + args.project };
      const matches = [];
      let truncated = false;
      for (const key of Object.keys(space.files)) {
        if (sel && !key.startsWith(sel.id + ':')) continue;
        const i = key.indexOf(':');
        const project = key.slice(0, i); const path = key.slice(i + 1);
        if (path.toLowerCase().includes(q)) matches.push({ project, path, line: 0, text: '(文件名匹配)' });
        const lines = String(space.files[key]).split(/\r?\n/);
        for (let n = 0; n < lines.length; n += 1) {
          if (lines[n].toLowerCase().includes(q)) {
            matches.push({ project, path, line: n + 1, text: lines[n].trim().slice(0, 200) });
            if (matches.length >= MAX_SEARCH_MATCHES) { truncated = true; break; }
          }
        }
        if (truncated) break;
      }
      return { matches, truncated };
    }

    const project = resolveProject(space, args.project);
    if (!project) {
      return { error: args.project ? '项目不存在：' + args.project : '请指定 project（用户有多个项目或没有项目）。可用项目：' + (space.projects.map(p => p.name + '(' + p.id + ')').join('、') || '无，可先调用 workspace_create_project') };
    }
    const pid = project.id;

    if (name === 'workspace_move') {
      const from = normPath(args.from); const to = normPath(args.to);
      if (!from || !to) return { error: '路径不能为空' };
      if (!(`${pid}:${from}` in space.files)) return { error: '源文件不存在：' + from };
      if ((`${pid}:${to}` in space.files) && !args.overwrite) return { error: '目标文件已存在：' + to + '（如需覆盖请设置 overwrite:true）' };
      const err = await charge(ctx, MUTATION_COST);
      if (err) return { error: err };
      space.files[`${pid}:${to}`] = space.files[`${pid}:${from}`];
      delete space.files[`${pid}:${from}`];
      await saveWorkspace(ctx.username, space);
      return { ok: true, project: pid, from, to };
    }

    const path = normPath(args.path);
    if (!path) return { error: '文件路径不能为空' };
    const key = `${pid}:${path}`;
    const exists = key in space.files;

    if (name === 'workspace_read') {
      if (!exists) {
        const near = Object.keys(space.files).filter(k => k.startsWith(pid + ':')).map(k => k.slice(pid.length + 1)).filter(p => p.toLowerCase().includes(path.toLowerCase().split('/').pop())).slice(0, 5);
        return { error: '文件不存在：' + path + (near.length ? '。相近文件：' + near.join('、') : '。可先 workspace_list 查看') };
      }
      const text = String(space.files[key]);
      const lines = text.split('\n');
      const total = lines.length;
      let start = Math.max(1, parseInt(args.start_line, 10) || 1);
      let end = Math.min(total, parseInt(args.end_line, 10) || total);
      if (start > end) return { error: '行号范围无效，文件共 ' + total + ' 行' };
      let content = lines.slice(start - 1, end).join('\n');
      let truncated = false;
      if (content.length > MAX_READ_CHARS) {
        content = content.slice(0, MAX_READ_CHARS);
        end = start + content.split('\n').length - 1;
        truncated = true;
      }
      return { project: pid, path, total_lines: total, start_line: start, end_line: end, truncated, content };
    }

    if (name === 'workspace_delete') {
      if (!exists) return { error: '文件不存在：' + path };
      const err = await charge(ctx, MUTATION_COST);
      if (err) return { error: err };
      delete space.files[key];
      await saveWorkspace(ctx.username, space);
      return { ok: true, project: pid, path };
    }

    // 以下为写操作
    let content;
    let replaced;
    if (name === 'workspace_write') {
      content = String(args.content == null ? '' : args.content);
      if (!content.trim()) return { error: '写入内容为空。请生成完整文件内容后再调用 workspace_write，或分多次 workspace_append。' };
    } else if (name === 'workspace_append') {
      if (!String(args.content == null ? '' : args.content).trim()) return { error: '追加内容为空' };
      content = (exists ? String(space.files[key]) : '') + String(args.content == null ? '' : args.content);
    } else if (name === 'workspace_replace' || name === 'workspace_edit') {
      if (!exists) return { error: '文件不存在：' + path };
      const old = String(space.files[key]);
      const findRaw = name === 'workspace_edit' ? args.old_text : args.find;
      const find = findRaw == null ? '' : String(findRaw);
      const repl = String(name === 'workspace_edit' ? (args.new_text == null ? '' : args.new_text) : (args.replace == null ? '' : args.replace));
      if (!find) return { error: '要替换的文本不能为空' };
      let needle = find;
      let count = old.split(needle).length - 1;
      if (count === 0 && find.includes('\n') && old.includes('\r\n')) { // 兼容 CRLF
        needle = find.replace(/\r?\n/g, '\r\n');
        count = old.split(needle).length - 1;
      }
      if (count === 0) return { error: '未找到要替换的文本。请先 workspace_read 确认原文，注意缩进、空格和换行必须完全一致。' };
      if (name === 'workspace_edit' && count > 1 && !args.replace_all) return { error: 'old_text 在文件中出现了 ' + count + ' 次，不唯一。请包含更多上下文，或设置 replace_all:true。' };
      content = old.split(needle).join(name === 'workspace_edit' && needle !== find ? repl.replace(/\r?\n/g, '\r\n') : repl);
      replaced = count;
    } else {
      return { error: '未知工具：' + name };
    }

    if (content.length > deps.fileLimit) return { error: '文件不能超过 ' + Math.round(deps.fileLimit / 1000) + 'KB（当前 ' + content.length + ' 字符），请拆分为多个文件' };
    if (!exists) {
      const count = Object.keys(space.files).filter(k => k.startsWith(pid + ':')).length;
      if (count >= deps.filesLimit) return { error: '每个项目最多 ' + deps.filesLimit + ' 个文件' };
    }
    if (spaceSize(space) - (exists ? String(space.files[key]).length : 0) + content.length > WORKSPACE_TOTAL_LIMIT) return { error: '工作区总容量已超过上限' };
    const err = await charge(ctx, MUTATION_COST);
    if (err) return { error: err };
    space.files[key] = content;
    await saveWorkspace(ctx.username, space);
    const lines = content.split('\n').length;
    const out = { ok: true, project: pid, path, lines, chars: content.length, preview: content.slice(0, 8000) };
    if (replaced !== undefined) out.replaced = replaced;
    return out;
  }

  // 解析一轮流式响应：边收边转发文本，累积 tool_calls
  async function streamRound(candidate, msgs, cfg, ctx, withTools) {
    const maxTokens = Math.max(4000, Number(getModelOutputLimit(cfg, candidate.id, ctx.isAdmin)) || 0);
    const attempt = await fetchChatProvider(candidate, msgs, cfg, maxTokens, withTools ? { stream: true, tools: TOOL_DEFS, toolChoice: 'auto' } : { stream: true });
    const response = attempt.response;
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return { error: 'HTTP ' + response.status + (errText ? ' ' + errText.slice(0, 120) : ''), status: response.status };
    }
    ctx.begin(candidate);
    let text = '';
    const calls = [];
    const emitText = chunk => {
      if (!chunk) return;
      if (ctx.needSep && ctx.hasText && !text) { ctx.send({ content: '\n\n' }); }
      text += chunk;
      ctx.hasText = true;
      ctx.send({ content: chunk });
    };
    if (!(response.headers.get('content-type') || '').includes('text/event-stream')) {
      const raw = await response.text();
      let json = {};
      try { json = JSON.parse(raw); } catch (e) {}
      const msg = (json.choices && json.choices[0] && json.choices[0].message) || {};
      emitText(String(msg.content || ''));
      (Array.isArray(msg.tool_calls) ? msg.tool_calls : []).forEach(c => calls.push(c));
      return { text, calls };
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith('data:')) continue;
        const data = t.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        let json;
        try { json = JSON.parse(data); } catch (e) { continue; }
        const delta = json.choices && json.choices[0] && json.choices[0].delta;
        if (!delta) continue;
        if (delta.content) emitText(delta.content);
        if (Array.isArray(delta.tool_calls)) {
          for (const tc of delta.tool_calls) {
            const idx = typeof tc.index === 'number' ? tc.index : 0;
            if (!calls[idx]) calls[idx] = { id: tc.id || '', type: 'function', function: { name: '', arguments: '' } };
            if (tc.id) calls[idx].id = tc.id;
            if (tc.function) {
              if (tc.function.name) calls[idx].function.name += tc.function.name;
              if (tc.function.arguments) calls[idx].function.arguments += tc.function.arguments;
            }
          }
        }
      }
    }
    return { text, calls: calls.filter(Boolean) };
  }

  /**
   * 运行 agent 循环。
   * opts: { username, isAdmin, candidates, messages, cfg, send(obj), begin(candidate), isAborted() }
   * 返回 { ok, text, events, candidate } 或 { ok:false, error }
   */
  async function run(opts) {
    const maxRounds = opts.isAdmin ? 16 : 10;
    let lastError = '';
    for (const candidate of opts.candidates) {
      const ctx = { username: opts.username, isAdmin: opts.isAdmin, libraryId: opts.libraryId || '', send: opts.send, begin: opts.begin, hasText: false, needSep: false };
      const msgs = opts.messages.slice();
      const hasSystem = msgs[0] && msgs[0].role === 'system';
      if (hasSystem) msgs[0] = { role: 'system', content: msgs[0].content + '\n\n' + AGENT_SYSTEM_PROMPT };
      else msgs.unshift({ role: 'system', content: AGENT_SYSTEM_PROMPT });
      const events = [];
      let allText = '';
      let started = false;
      let finished = false;
      let performed = false;
      let nudged = false;
      const lastUserText = String((opts.messages || []).slice().reverse().find(m => m && m.role === 'user')?.content || '');
      try {
        for (let round = 0; round < maxRounds; round += 1) {
          if (opts.isAborted()) break;
          ctx.narrated = false;
          const r = await streamRound(candidate, msgs, opts.cfg, ctx, true);
          if (r.error) { lastError = r.error; if (!started) break; throw new Error(r.error); }
          started = true;
          if (r.text) allText += (allText ? '\n\n' : '') + r.text;
          if (r.calls.length && !r.text && !ctx.narrated) {
            const firstTool = r.calls[0] && r.calls[0].function && r.calls[0].function.name;
            const lines = {
              workspace_list: '我先看一下工作区的结构。',
              workspace_read: '我先读取相关文件，确认当前内容。',
              workspace_search: '我先搜索相关工作区内容。',
              workspace_write: '我现在开始写入文件。',
              workspace_edit: '我现在修改文件中的对应内容。',
              workspace_append: '我现在把内容追加到文件。',
              workspace_replace: '我现在替换文件中的内容。',
              workspace_move: '我先调整文件位置。',
              workspace_delete: '我现在删除指定文件。',
              workspace_create_project: '我先创建新的工作区项目。',
              create_tool: '我现在生成并保存这个工具。',
              agent_plan: '我先整理一下执行计划。',
            };
            const line = lines[firstTool] || '我先执行下一步操作。';
            ctx.send({ content: line + '\n\n' });
            allText += (allText ? '\n\n' : '') + line;
            ctx.narrated = true;
          }
          if (!r.calls.length) {
            if (!performed && !nudged && /生成|创建|制作|工具|游戏|番茄|页面|小游戏/.test(lastUserText)) {
              nudged = true;
              msgs.push({ role: 'user', content: '不要只回复计划。请现在立即开始执行：直接调用工作区或 create_tool 工具生成并保存作品，不要等待用户确认。' });
              continue;
            }
            finished = true;
            break;
          }
          ctx.needSep = true;
          const calls = r.calls.map(c => ({ id: c.id || ('call_' + crypto.randomBytes(4).toString('hex')), type: 'function', function: { name: c.function.name, arguments: c.function.arguments || '{}' } }));
          msgs.push({ role: 'assistant', content: r.text || '', tool_calls: calls });
          for (let i = 0; i < calls.length; i += 1) {
            const call = calls[i];
            let args = {};
            let parseError = false;
            try { args = JSON.parse(call.function.arguments || '{}'); } catch (e) { parseError = true; }
            const brief = briefArgs(args);
            opts.send({ type: 'tool_start', id: call.id, name: call.function.name, args: brief });
            let result;
            if (i >= MAX_CALLS_PER_ROUND) result = { error: '单轮工具调用过多，已跳过，请下一轮再调用' };
            else if (parseError) result = { error: '工具参数不是合法 JSON（可能因内容过长被截断），请缩小单次写入量，或用 workspace_write + workspace_append 分段写入' };
            else {
              try { result = deps.withLock ? await deps.withLock(ctx.username, () => execTool(ctx, call.function.name, args)) : await execTool(ctx, call.function.name, args); } catch (e) { result = { error: '工具执行异常：' + (e.message || e) }; }
            }
            const detail = describe(call.function.name, args, result);
            if (call.function.name !== 'agent_plan') performed = true;
            events.push({ name: call.function.name, args, result });
            opts.send({ type: 'tool', id: call.id, name: call.function.name, args: brief, detail, ok: !result.error });
            if (!result.error && /^workspace_(write|append|replace|edit)$/.test(call.function.name)) {
              opts.send({ type: 'file', action: 'edited', project: result.project || args.project || '', path: result.path || args.path || '', detail: '已编辑 ' + (result.path || args.path || ''), preview: result.preview || '' });
            }
            const forModel = Object.assign({}, result);
            delete forModel.preview;
            msgs.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(forModel).slice(0, MAX_TOOL_MESSAGE_CHARS) });
          }
          if (r.calls.every(c => (c.function && c.function.name) === 'agent_plan') && !nudged) {
            nudged = true;
            msgs.push({ role: 'user', content: '计划已记录。请现在立即执行第一步，不要只回复计划：调用工作区或 create_tool 工具生成作品并保存。' });
            continue;
          }
        }
        if (!finished && started && !opts.isAborted()) {
          // 达到最大步数：不再给工具，让模型总结进度
          msgs.push({ role: 'user', content: '已达到本次最大工具步数。请不要再调用工具，用简短中文总结：已经完成了什么、还剩什么没做，并告诉用户可以回复“继续”接着做。' });
          const r = await streamRound(candidate, msgs, opts.cfg, ctx, false);
          if (r.text) allText += (allText ? '\n\n' : '') + r.text;
        }
      } catch (e) {
        lastError = e.message || '连接失败';
        if (!started) continue;
        const note = '\n\n（执行中断：' + lastError + '。已完成的修改已保存，可回复“继续”接着做。）';
        opts.send({ content: note });
        allText += note;
      }
      if (!started) continue;
      if (!allText.trim()) {
        const note = events.length ? '工具已执行完成，共 ' + events.length + ' 步。' : '（模型没有返回内容，请重试）';
        opts.send({ content: note });
        allText = note;
      }
      return { ok: true, text: allText, events, candidate };
    }
    return { ok: false, error: lastError };
  }

  return { run, execTool, TOOL_DEFS, AGENT_SYSTEM_PROMPT };
}

module.exports = { createAgent, normPath, TOOL_DEFS, AGENT_SYSTEM_PROMPT };
