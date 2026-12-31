/* GreenBox Agent 时间线（trace）：把一轮对话中的文字、工具调用、待办、文件卡片按时间顺序记录下来。
 * 浏览器和服务端共用（UMD）：实时 builder.add(ev)；保存 builder.snapshot()；刷新后按 trace 还原界面。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GBTrace = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MAX_SEGS = 150, MAX_TEXT = 12000, MAX_IO = 2000, MAX_PREVIEW = 1500, MAX_TOTAL = 90000;
  function str(v, n) { v = v == null ? '' : String(v); return v.length > n ? v.slice(0, n) : v; }
  function cleanSeg(seg) {
    if (!seg || typeof seg !== 'object') return null;
    if (seg.t === 'text') { var text = str(seg.text, MAX_TEXT); return text.trim() ? { t: 'text', text: text } : null; }
    if (seg.t === 'tool') {
      var name = str(seg.name, 60);
      if (!name) return null;
      var out = { t: 'tool', id: str(seg.id, 80), name: name, detail: str(seg.detail, 300), state: seg.state === 'failed' ? 'failed' : 'done' };
      if (seg.input) out.input = str(seg.input, MAX_IO);
      if (seg.output) out.output = str(seg.output, MAX_IO);
      return out;
    }
    if (seg.t === 'todo') {
      var todos = (Array.isArray(seg.todos) ? seg.todos : []).slice(0, 20).map(function (x) {
        var s = x && ['pending', 'in_progress', 'done'].indexOf(x.status) >= 0 ? x.status : 'pending';
        return { text: str(x && x.text, 120), status: s };
      }).filter(function (x) { return x.text; });
      return todos.length ? { t: 'todo', todos: todos } : null;
    }
    if (seg.t === 'file') {
      var f = { t: 'file', action: seg.action === 'created' ? 'created' : 'edited', path: str(seg.path, 160), itemId: str(seg.itemId, 80), project: str(seg.project, 80) };
      if (seg.preview) f.preview = str(seg.preview, MAX_PREVIEW);
      return f;
    }
    return null;
  }
  function size(arr) { try { return JSON.stringify(arr).length; } catch (e) { return Infinity; } }
  // 校验/裁剪 trace（服务端保存客户端传来的 trace 时也用它，不信任客户端）
  function sanitize(trace) {
    if (!Array.isArray(trace)) return undefined;
    var out = [];
    for (var i = 0; i < trace.length && out.length < MAX_SEGS; i += 1) { var c = cleanSeg(trace[i]); if (c) out.push(c); }
    if (size(out) > MAX_TOTAL) out.forEach(function (s) { if (s.t === 'tool') { if (s.input) s.input = s.input.slice(0, 400); if (s.output) s.output = s.output.slice(0, 400); } if (s.t === 'file') delete s.preview; });
    if (size(out) > MAX_TOTAL) out.forEach(function (s) { if (s.t === 'tool') { delete s.input; delete s.output; } });
    while (size(out) > MAX_TOTAL && out.length > 1) out.shift();
    return out.length ? out : undefined;
  }
  function create() {
    var segs = [], tools = {}, todoSeg = null;
    function ensureTool(ev) {
      var id = ev.id ? String(ev.id) : '';
      var seg = id ? tools[id] : null;
      if (!seg) { seg = { t: 'tool', id: id, name: ev.name || 'tool', detail: '', state: 'running' }; segs.push(seg); if (id) tools[id] = seg; }
      if (ev.name) seg.name = ev.name;
      return seg;
    }
    function add(ev) {
      if (!ev || typeof ev !== 'object') return;
      if (typeof ev.content === 'string' && ev.content && !ev.type) {
        var l = segs[segs.length - 1];
        if (l && l.t === 'text') l.text += ev.content; else segs.push({ t: 'text', text: ev.content });
        return;
      }
      if (ev.type === 'tool_start') { var s = ensureTool(ev); if (ev.input) s.input = String(ev.input); }
      else if (ev.type === 'tool') {
        var d = ensureTool(ev);
        d.state = ev.ok === false ? 'failed' : 'done';
        d.detail = ev.detail || '';
        if (ev.input) d.input = String(ev.input);
        if (ev.output) d.output = String(ev.output);
      } else if (ev.type === 'todo') {
        var todos = Array.isArray(ev.todos) ? ev.todos : [];
        if (todoSeg) todoSeg.todos = todos; else { todoSeg = { t: 'todo', todos: todos }; segs.push(todoSeg); }
      } else if (ev.type === 'file') {
        if (ev.again) return; // 同一作品的重复修改只用于刷新预览，不生成新卡片
        segs.push({ t: 'file', action: ev.action, path: ev.path, itemId: ev.itemId, project: ev.project, preview: ev.preview });
      }
    }
    // interrupted: 连接中断/用户停止时，把还在执行的工具标成“未完成”
    function snapshot(opts) {
      var interrupted = !!(opts && opts.interrupted);
      var copy = segs.map(function (s) {
        if (s.t === 'tool' && s.state === 'running') return Object.assign({}, s, { state: 'failed', detail: interrupted ? '未完成（已停止或连接中断）' : (s.detail || '未完成') });
        return s;
      });
      copy.forEach(function (s, i) { if (s.t === 'text' && i > 0) copy[i] = { t: 'text', text: s.text.replace(/^\s*\n/, '') }; });
      return sanitize(copy);
    }
    function segments() { return segs.map(function (x) { return Object.assign({}, x); }); }
    return { add: add, snapshot: snapshot, segments: segments, get length() { return segs.length; } };
  }
  return { create: create, sanitize: sanitize };
}));
