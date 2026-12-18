/**
 * GreenBox full-site web proxy — Cloudflare Worker
 *
 * URL shape:
 *   https://<worker>/t/<sid>.<exp>.<hmac>/<target-url>
 *
 * The token is created by GreenBox's /api/proxy/session endpoint and expires
 * with the proxy session. Assets and links are rewritten to keep traffic on
 * this Worker.
 */

const MAX_TARGET_BYTES = 8 * 1024 * 1024;

function text(status, message, extraHeaders) {
  return new Response(message, {
    status,
    headers: Object.assign({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Content-Security-Policy': "frame-ancestors *",
    }, extraHeaders || {}),
  });
}

function isPrivateTarget(host) {
  const h = String(host || '').toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h.includes('metadata')) return true;
  if (h === '::1' || h === '0.0.0.0') return true;
  if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true;
  if (/^(10\.|127\.|169\.254\.|192\.168\.|0\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  return false;
}

function parseToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const sid = parts[0];
  const exp = Number(parts[1]);
  const sig = parts[2];
  if (!/^px_[a-f0-9]{48}$/.test(sid)) return null;
  if (!Number.isFinite(exp) || exp <= 0) return null;
  if (!/^[a-f0-9]{64}$/.test(sig)) return null;
  return { sid, exp, sig };
}

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return bytesToHex(new Uint8Array(sig));
}

async function verifyToken(token, secret) {
  const parsed = parseToken(token);
  if (!parsed || !secret) return null;
  if (parsed.exp < Math.floor(Date.now() / 1000) - 60) return null;
  const expected = await hmacHex(secret, `${parsed.sid}.${parsed.exp}`);
  if (expected.length !== parsed.sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parsed.sig.charCodeAt(i);
  return diff === 0 ? parsed : null;
}

function cookieValue(request, name) {
  if (!request) return '';
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try { return decodeURIComponent(part.slice(idx + 1).trim()); } catch (e) { return part.slice(idx + 1).trim(); }
    }
  }
  return '';
}

function parseRequest(url, request) {
  // Backward compatibility with the earlier /t/<token>/<target> URLs.
  if (url.pathname.startsWith('/t/')) {
    const rest = url.pathname.slice(3);
    const slash = rest.indexOf('/');
    if (slash > 0) {
      const legacyToken = rest.slice(0, slash);
      const rawLegacyTarget = rest.slice(slash + 1);
      if (/^https?:\/\//i.test(rawLegacyTarget)) {
        try {
          const legacyTarget = new URL(rawLegacyTarget + url.search);
          if ((legacyTarget.protocol === 'http:' || legacyTarget.protocol === 'https:') && !isPrivateTarget(legacyTarget.hostname)) {
            return { token: legacyToken, target: legacyTarget };
          }
        } catch (e) {}
      }
    }
  }
  let token = url.searchParams.get('__gb') || '';
  let rawTarget = url.searchParams.get('__gb_target') || '';
  let targetFromReferer = false;
  // Fall back to the referrer for dynamic assets and root-relative requests.
  if ((!token || !rawTarget) && request) {
    const referer = request.headers.get('referer') || '';
    if (referer) {
      try {
        const ref = new URL(referer);
        if (ref.origin === url.origin) {
          if (!token) token = ref.searchParams.get('__gb') || '';
          if (!rawTarget) { rawTarget = ref.searchParams.get('__gb_target') || ''; targetFromReferer = true; }
        }
      } catch (e) {}
    }
  }
  // JavaScript navigation such as location.href='/login' loses the query
  // string; keep the target in a short-lived proxy-origin cookie as fallback.
  if (!token || !rawTarget) {
    if (!token) token = cookieValue(request, '__gb');
    if (!rawTarget) { rawTarget = cookieValue(request, '__gb_target'); targetFromReferer = !!rawTarget; }
  }
  if (!token || !rawTarget) return null;
  let target;
  try {
    target = new URL(rawTarget);
    if (targetFromReferer) target = new URL(url.pathname + url.search, target);
  } catch (e) { return null; }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return null;
  if (isPrivateTarget(target.hostname)) return null;
  return { token, target };
}

function proxyUrl(origin, token, absoluteUrl) {
  const clean = new URL(absoluteUrl);
  clean.hash = '';
  const search = clean.search ? clean.search + '&' : '?';
  return origin + clean.pathname + search + '__gb=' + encodeURIComponent(token) + '&__gb_target=' + encodeURIComponent(clean.href);
}

function rewriteUrl(raw, target, origin, token) {
  const value = String(raw == null ? '' : raw).trim();
  if (!value || value.startsWith('#') || /^(?:data|blob|javascript|mailto|tel|about):/i.test(value)) return raw;
  let abs;
  try { abs = new URL(value, target); } catch (e) { return raw; }
  if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return raw;
  if (abs.origin !== target.origin) return raw;
  return proxyUrl(origin, token, abs.href);
}

function rewriteSrcset(raw, target, origin, token) {
  const value = String(raw || '');
  if (!value || /^\s*data:/i.test(value)) return raw;
  return value.split(',').map(function (part) {
    const bits = part.trim().split(/\s+/);
    if (!bits[0]) return part;
    bits[0] = rewriteUrl(bits[0], target, origin, token);
    return bits.join(' ');
  }).join(', ');
}

function rewriteCss(css, target, origin, token) {
  let out = String(css || '');
  out = out.replace(/url\(\s*(["']?)([^)"']+?)\1\s*\)/gi, function (m, q, u) {
    return 'url(' + q + rewriteUrl(u, target, origin, token) + q + ')';
  });
  out = out.replace(/@import\s+(["'])(.*?)\1/gi, function (m, q, u) {
    return '@import ' + q + rewriteUrl(u, target, origin, token) + q;
  });
  return out;
}

function safeJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function clientScript(target, origin, token) {
  const targetJson = safeJson(target.href);
  const originJson = safeJson(origin);
  const tokenJson = safeJson(token);
  return '(function(){' +
    'var T=' + targetJson + ',O=' + originJson + ',K=' + tokenJson + ';' +
    'function proxy(a){' +
      'var q=a.search?a.search+"&":"?";' +
      'return O+a.pathname+q+"__gb="+encodeURIComponent(K)+"&__gb_target="+encodeURIComponent(a.href);' +
    '}' +
    'function rw(v){' +
      'var s=String(v==null?"":v).trim();if(!s||s.charAt(0)==="#"||/^(?:data|blob|javascript|mailto|tel|about):/i.test(s))return v;' +
      'var a;try{a=new URL(s,T);}catch(e){return v;}' +
      'if(a.protocol!=="http:"&&a.protocol!=="https:")return v;' +
      'if(a.origin===window.location.origin&&a.origin!==T.origin){try{a=new URL(a.pathname+a.search+a.hash,T);}catch(e){return v;}}' +
      'if(a.origin!==T.origin)return v;' +
      'a.hash="";return proxy(a);' +
    '}' +
    'try{var of=window.fetch;window.fetch=function(input,init){' +
      'try{if(typeof input==="string"||input instanceof URL){input=rw(input);}' +
      'else if(input&&input.url){var u=rw(input.url);if(u!==input.url)input=new Request(u,input);}' +
      '}catch(e){}return of.call(this,input,init);};}catch(e){}' +
    'try{var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){' +
      'try{u=rw(u);}catch(e){}return xo.apply(this,arguments);};}catch(e){}' +
    'try{var ps=history.pushState;history.pushState=function(s,t,u){try{if(u)u=rw(u);}catch(e){}return ps.call(this,s,t,u);};' +
      'var rs=history.replaceState;history.replaceState=function(s,t,u){try{if(u)u=rw(u);}catch(e){}return rs.call(this,s,t,u);};}catch(e){}' +
    'try{var sb=navigator.sendBeacon;if(sb)navigator.sendBeacon=function(u,d){try{u=rw(u);}catch(e){}return sb.call(this,u,d);};}catch(e){}' +
    'try{document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a||a.target==="_blank")return;' +
      'var h=a.getAttribute("href");if(!h||h.charAt(0)==="#")return;var a2;try{a2=new URL(h,T);}catch(err){return;}' +
      'if(a2.origin===T.origin){e.preventDefault();window.location.href=rw(a2.href);}},true);}catch(e){}' +
    'try{parent.postMessage({type:"gb-proxy-url",url:T.href},"*");}catch(e){}' +
  '})();';
}

function htmlHeaders(response, target, token) {
  const headers = new Headers(response.headers);
  headers.delete('x-frame-options');
  headers.delete('content-security-policy');
  headers.delete('content-security-policy-report-only');
  headers.delete('set-cookie');
  headers.delete('strict-transport-security');
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('transfer-encoding');
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Content-Security-Policy', 'frame-ancestors *');
  headers.set('Referrer-Policy', 'same-origin');
  headers.set('Cache-Control', 'no-store');
  if (target && token) {
    headers.append('Set-Cookie', '__gb=' + encodeURIComponent(token) + '; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=None');
    headers.append('Set-Cookie', '__gb_target=' + encodeURIComponent(target.href) + '; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=None');
  }
  return headers;
}

async function fetchViaGreenBox(request, target, env) {
  if (!env || !env.PROXY_SECRET) return null;
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  try {
    const upstreamUrl = new URL(String(env.PROXY_UPSTREAM_URL || 'https://greenboxhweb.com/api/proxy/upstream'));
    upstreamUrl.searchParams.set('url', target.href);
    const upstream = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        'X-Proxy-Upstream-Secret': String(env.PROXY_SECRET),
        'User-Agent': request.headers.get('user-agent') || 'GreenBox-Proxy/1.0',
      },
      redirect: 'manual',
    });
    const headers = new Headers();
    for (const name of ['content-type', 'location', 'content-disposition']) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (e) {
    return null;
  }
}

async function fetchTarget(request, target, token, origin, env) {
  const headers = new Headers();
  const allowed = ['accept', 'accept-language', 'accept-encoding', 'content-type', 'range', 'if-none-match', 'if-modified-since', 'cache-control', 'user-agent'];
  allowed.forEach(function (name) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  });
  headers.set('Referer', target.href);
  headers.set('Origin', target.origin);
  headers.set('Sec-Fetch-Site', 'same-origin');
  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;
  const preferUpstream = /(^|\.)google\.com$/i.test(target.hostname) || /^claude\.ai$/i.test(target.hostname);
  if (preferUpstream) {
    const fallback = await fetchViaGreenBox(request, target, env);
    if (fallback) return fallback;
  }
  let response;
  try {
    response = await fetch(target.href, init);
  } catch (e) {
    response = null;
  }
  if (!response || [403, 429, 500, 502, 503, 504].includes(response.status)) {
    const fallback = await fetchViaGreenBox(request, target, env);
    if (fallback) return fallback;
  }
  if (!response) throw new Error('target fetch failed');
  return response;
}

function rewriteHtml(response, target, token, origin) {
  const script = '<script>' + clientScript(target, origin, token) + '<\/script>';
  const rewriter = new HTMLRewriter()
    .on('base', { element(el) { el.remove(); } })
    .on('meta[http-equiv]', { element(el) {
      const eq = String(el.getAttribute('http-equiv') || '').toLowerCase();
      if (eq === 'content-security-policy' || eq === 'refresh') el.remove();
    } })
    .on('head', { element(el) { el.prepend(script, { html: true }); } })
    .on('*', { element(el) {
      ['href', 'src', 'action', 'formaction', 'poster', 'data', 'cite', 'background'].forEach(function (attr) {
        const value = el.getAttribute(attr);
        if (value != null) el.setAttribute(attr, rewriteUrl(value, target, origin, token));
      });
      const srcset = el.getAttribute('srcset');
      if (srcset != null) el.setAttribute('srcset', rewriteSrcset(srcset, target, origin, token));
      const style = el.getAttribute('style');
      if (style != null) el.setAttribute('style', rewriteCss(style, target, origin, token));
      if (el.tagName === 'script' || el.tagName === 'link') el.removeAttribute('integrity');
    } });
  return rewriter.transform(new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: htmlHeaders(response, target, token),
  }));
}

async function handle(request, env) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Max-Age': '86400',
    } });
  }
  const url = new URL(request.url);
  const parsed = parseRequest(url, request);
  if (!parsed) return text(404, 'GreenBox proxy: missing or invalid target');
  if (!(await verifyToken(parsed.token, env.PROXY_SECRET))) return text(401, 'GreenBox proxy: session expired');
  const target = parsed.target;
  let response;
  try {
    response = await fetchTarget(request, target, parsed.token, url.origin, env);
  } catch (e) {
    return text(502, 'GreenBox proxy: target fetch failed');
  }
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    const location = response.headers.get('location');
    if (!location) return text(502, 'GreenBox proxy: redirect without location');
    let next;
    try { next = new URL(location, target); } catch (e) { return text(502, 'GreenBox proxy: invalid redirect'); }
    const headers = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Content-Security-Policy': 'frame-ancestors *' };
    headers.Location = proxyUrl(url.origin, parsed.token, next.href);
    return new Response(null, { status: response.status, headers });
  }
  const type = String(response.headers.get('content-type') || '').toLowerCase();
  if (type.includes('text/html') || type.includes('application/xhtml+xml')) {
    return rewriteHtml(response, target, parsed.token, url.origin);
  }
  const headers = htmlHeaders(response, target, parsed.token);
  if (type.includes('text/css')) {
    const css = await response.text();
    headers.delete('content-length');
    return new Response(rewriteCss(css, target, url.origin, parsed.token), { status: response.status, statusText: response.statusText, headers });
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (e) { return text(502, 'GreenBox proxy: ' + (e && e.message ? e.message : 'proxy error')); }
  },
};
