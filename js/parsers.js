/*
 * Reflect — export parsers
 * Turns raw data exports from AI assistants into one normalized shape:
 *   { conversations: [{ id, source, title, messages: [{ role: 'user'|'assistant', text, time: Date|null }] }],
 *     memories: [{ source, text }] }
 * Supported: ChatGPT (conversations.json), Claude (conversations.json, memories.json),
 * Gemini / Google Takeout (MyActivity.json), plain-text memory lists, and .zip exports.
 * Everything runs locally in the browser. Nothing is uploaded.
 */
(function (root) {
  'use strict';

  function toDate(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return new Date(v < 1e12 ? v * 1000 : v);
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }

  function cleanText(s) {
    return String(s || '').replace(/\u0000/g, '').trim();
  }

  // ---------- ChatGPT ----------
  function isChatGPT(data) {
    return Array.isArray(data) && data.length > 0 && data[0] && typeof data[0].mapping === 'object';
  }

  function partsToText(parts) {
    if (!Array.isArray(parts)) return '';
    return parts
      .map((p) => (typeof p === 'string' ? p : p && typeof p.text === 'string' ? p.text : ''))
      .filter(Boolean)
      .join('\n');
  }

  function parseChatGPT(data) {
    return data.map((conv, i) => {
      const nodes = Object.values(conv.mapping || {});
      const messages = [];
      nodes.forEach((n) => {
        const m = n && n.message;
        if (!m || !m.author) return;
        const role = m.author.role === 'user' ? 'user' : m.author.role === 'assistant' ? 'assistant' : null;
        if (!role) return;
        const c = m.content || {};
        let text = '';
        if (Array.isArray(c.parts)) text = partsToText(c.parts);
        else if (typeof c.text === 'string') text = c.text;
        text = cleanText(text);
        if (!text) return;
        messages.push({ role, text, time: toDate(m.create_time) || toDate(conv.create_time) });
      });
      messages.sort((a, b) => (a.time ? a.time.getTime() : 0) - (b.time ? b.time.getTime() : 0));
      return {
        id: conv.id || conv.conversation_id || 'chatgpt-' + i,
        source: 'ChatGPT',
        title: cleanText(conv.title) || 'Untitled chat',
        messages,
      };
    });
  }

  // ---------- Claude ----------
  function isClaude(data) {
    return Array.isArray(data) && data.length > 0 && data[0] && Array.isArray(data[0].chat_messages);
  }

  function parseClaude(data) {
    return data.map((conv, i) => {
      const messages = (conv.chat_messages || [])
        .map((m) => {
          let text = typeof m.text === 'string' ? m.text : '';
          if (!text && Array.isArray(m.content)) {
            text = m.content.map((c) => (c && typeof c.text === 'string' ? c.text : '')).join('\n');
          }
          text = cleanText(text);
          const role = m.sender === 'human' || m.sender === 'user' ? 'user' : 'assistant';
          return { role, text, time: toDate(m.created_at) || toDate(conv.created_at) };
        })
        .filter((m) => m.text);
      return {
        id: conv.uuid || 'claude-' + i,
        source: 'Claude',
        title: cleanText(conv.name) || 'Untitled chat',
        messages,
      };
    });
  }

  // ---------- Gemini (Google Takeout "My Activity") ----------
  function isGemini(data) {
    return (
      Array.isArray(data) &&
      data.length > 0 &&
      data[0] &&
      typeof data[0].title === 'string' &&
      typeof data[0].time === 'string' &&
      /gemini|bard/i.test(String(data[0].header || data[0].products || ''))
    );
  }

  function parseGemini(data) {
    // Takeout has one entry per prompt; group prompts on the same day into one "conversation".
    const byDay = new Map();
    data.forEach((item) => {
      const raw = String(item.title || '');
      const text = cleanText(raw.replace(/^(Prompted|Asked|Searched for)\s+/i, ''));
      const time = toDate(item.time);
      if (!text || !time) return;
      const key = time.toISOString().slice(0, 10);
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push({ role: 'user', text, time });
    });
    return Array.from(byDay.entries()).map(([day, messages]) => {
      messages.sort((a, b) => a.time - b.time);
      return { id: 'gemini-' + day, source: 'Gemini', title: messages[0].text.slice(0, 60), messages };
    });
  }

  // ---------- Generic chat JSON ----------
  // Accepts [{title, messages:[{role, content|text, timestamp}]}] and similar shapes.
  function isGenericChats(data) {
    return Array.isArray(data) && data.length > 0 && data[0] && Array.isArray(data[0].messages);
  }

  function parseGenericChats(data) {
    return data.map((conv, i) => ({
      id: conv.id || 'chat-' + i,
      source: conv.source || 'AI chat',
      title: cleanText(conv.title || conv.name) || 'Untitled chat',
      messages: conv.messages
        .map((m) => ({
          role: /user|human|me/i.test(m.role || m.author || m.sender || '') ? 'user' : 'assistant',
          text: cleanText(typeof m.content === 'string' ? m.content : m.text),
          time: toDate(m.timestamp || m.time || m.created_at || m.create_time || conv.created_at),
        }))
        .filter((m) => m.text),
    }));
  }

  // ---------- Memory ----------
  function collectStrings(value, out) {
    if (typeof value === 'string') {
      if (value.trim().length > 12) out.push(value.trim());
    } else if (Array.isArray(value)) {
      value.forEach((v) => collectStrings(v, out));
    } else if (value && typeof value === 'object') {
      Object.entries(value).forEach(([k, v]) => {
        if (/uuid|id$|date|time|created|updated/i.test(k)) return;
        collectStrings(v, out);
      });
    }
    return out;
  }

  function splitMemoryText(text) {
    return String(text)
      .split(/\n+|(?<=[.!?])\s+(?=[A-Z])/)
      .map((s) => s.replace(/^[\s\-*•\d.)]+/, '').trim())
      .filter((s) => s.length > 8);
  }

  function parseMemory(input, source) {
    const out = [];
    if (typeof input === 'string') {
      splitMemoryText(input).forEach((t) => out.push({ source, text: t }));
    } else {
      collectStrings(input, []).forEach((s) => splitMemoryText(s).forEach((t) => out.push({ source, text: t })));
    }
    return out;
  }

  // ---------- Router ----------
  function guessSourceFromName(name) {
    if (/claude|anthropic/i.test(name)) return 'Claude';
    if (/chatgpt|openai/i.test(name)) return 'ChatGPT';
    if (/gemini|bard|takeout/i.test(name)) return 'Gemini';
    return 'AI assistant';
  }

  /** Parse one file's text content. Returns { conversations, memories, kind }. */
  function parseFileText(name, text) {
    const lower = String(name || '').toLowerCase();
    const result = { conversations: [], memories: [], kind: 'unknown' };
    let data = null;
    if (/\.json$/.test(lower) || /^\s*[[{]/.test(text)) {
      try {
        data = JSON.parse(text);
      } catch (e) {
        data = null;
      }
    }

    if (data !== null) {
      if (/memor/.test(lower)) {
        result.memories = parseMemory(data, guessSourceFromName(lower) === 'AI assistant' ? 'Claude' : guessSourceFromName(lower));
        result.kind = 'memory';
      } else if (isChatGPT(data)) {
        result.conversations = parseChatGPT(data);
        result.kind = 'ChatGPT conversations';
      } else if (isClaude(data)) {
        result.conversations = parseClaude(data);
        result.kind = 'Claude conversations';
      } else if (isGemini(data)) {
        result.conversations = parseGemini(data);
        result.kind = 'Gemini activity';
      } else if (isGenericChats(data)) {
        result.conversations = parseGenericChats(data);
        result.kind = 'chat history';
      } else if (/user|users|projects/.test(lower)) {
        result.kind = 'skipped';
      } else {
        result.memories = parseMemory(data, guessSourceFromName(lower));
        result.kind = result.memories.length ? 'memory' : 'unknown';
      }
    } else if (/\.(txt|md|markdown)$/.test(lower) || text.trim()) {
      // Plain text: treat as a pasted memory list ("Manage memories" in ChatGPT, Claude memory, etc.)
      result.memories = parseMemory(text, guessSourceFromName(lower));
      result.kind = 'memory';
    }
    return result;
  }

  // ---------- Minimal ZIP reader (no dependencies) ----------
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unzip files. Please unzip the export and drop the .json files instead.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function readZip(buffer, wanted) {
    const dv = new DataView(buffer);
    let eocd = -1;
    for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new Error('That zip file looks damaged. Try unzipping it and dropping the .json files.');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    if (off === 0xffffffff) throw new Error('Very large (ZIP64) exports are not supported yet. Unzip it and drop the .json files instead.');
    const decoder = new TextDecoder();
    const files = [];
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const csize = dv.getUint32(off + 20, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const commentLen = dv.getUint16(off + 32, true);
      const localOff = dv.getUint32(off + 42, true);
      const name = decoder.decode(new Uint8Array(buffer, off + 46, nameLen));
      off += 46 + nameLen + extraLen + commentLen;
      if (!wanted(name)) continue;
      const lnl = dv.getUint16(localOff + 26, true);
      const lel = dv.getUint16(localOff + 28, true);
      const data = new Uint8Array(buffer, localOff + 30 + lnl + lel, csize);
      let bytes;
      if (method === 0) bytes = data;
      else if (method === 8) bytes = await inflateRaw(data);
      else continue;
      files.push({ name, text: decoder.decode(bytes) });
    }
    return files;
  }

  function isUsefulEntry(name) {
    const base = name.split('/').pop().toLowerCase();
    if (base.startsWith('.') || name.includes('__MACOSX')) return false;
    return /^(conversations|memories|memory|myactivity|my activity)[^/]*\.(json|txt|md)$/.test(base) || /memor.*\.(txt|md|json)$/.test(base);
  }

  /** Parse a list of browser File objects. Returns merged { conversations, memories, report }. */
  async function parseFiles(fileList) {
    const merged = { conversations: [], memories: [], report: [] };
    for (const file of Array.from(fileList)) {
      try {
        let entries;
        if (/\.zip$/i.test(file.name)) {
          entries = await readZip(await file.arrayBuffer(), isUsefulEntry);
          entries = entries.map((e) => ({ name: guessSourceFromName(file.name) + '/' + e.name, text: e.text }));
          if (!entries.length) merged.report.push({ file: file.name, kind: 'no chat history found in zip', count: 0 });
        } else {
          entries = [{ name: file.name, text: await file.text() }];
        }
        entries.forEach((e) => {
          const r = parseFileText(e.name, e.text);
          merged.conversations.push(...r.conversations);
          merged.memories.push(...r.memories);
          merged.report.push({ file: e.name, kind: r.kind, count: r.conversations.length || r.memories.length });
        });
      } catch (err) {
        merged.report.push({ file: file.name, kind: 'error', error: err.message, count: 0 });
      }
    }
    return merged;
  }

  const api = { parseFileText, parseFiles, parseChatGPT, parseClaude, parseGemini, parseMemory, readZip, toDate };
  root.ReflectParsers = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
