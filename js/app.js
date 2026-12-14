/*
 * Reflect — UI
 * A small hash-routed app: every section of your year is its own screen, and anything
 * you can hover over (a topic, a month, a word, a pattern) opens its own detail page
 * with real lines from your own messages as examples. Everything stays in this browser.
 */
(function () {
  'use strict';
  const P = window.ReflectParsers;
  const A = window.ReflectAnalyzer;
  const I = window.ReflectInsights;

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtHours = (min) => (min >= 60 ? (min / 60).toFixed(min >= 600 ? 0 : 1) + 'h' : Math.round(min) + 'm');
  const fmtNum = (n) => Math.round(n).toLocaleString();
  const pct = (x) => Math.round(x * 100) + '%';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthLong = (k) => MONTHS[Number(k.slice(5, 7)) - 1];
  const monthShort = (k) => monthLong(k).slice(0, 3);
  const hourLabel = (h) => (h === 0 ? '12 AM' : h < 12 ? h + ' AM' : h === 12 ? '12 PM' : h - 12 + ' PM');
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function storageGet(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function storageSet(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      /* storage unavailable: progress just won't persist */
    }
  }

  const state = { files: [], dataset: null, isDemo: false, period: 'last12', exclude: [], showQuotes: storageGet('reflect.showQuotes', true), a: null, R: null };

  // ---------------- Icons (hand-drawn 24px line set) ----------------
  const ICONS = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    quote: '<path d="M4 11h5v6H4zM4 11c0-3 1.5-5 4-6"/><path d="M14 11h5v6h-5zM14 11c0-3 1.5-5 4-6"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    book: '<path d="M4 19V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h14"/><path d="M9 7h7"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4.5L17 13H5"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5v.01"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chevR: '<path d="M9 6l6 6-6 6"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    sparkle: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a5 5 0 0 1 4.5 6"/>',
    thread: '<path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><circle cx="4" cy="18" r="1.5"/><circle cx="20" cy="18" r="1.5"/>',
    flame: '<path d="M12 22c4 0 7-2.8 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4.2 3 7 7 7z"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
    stars: '<path d="M18 14.5A7 7 0 1 1 9.5 6a5.5 5.5 0 0 0 8.5 8.5z"/><path d="M18 3v4M16 5h4"/>',
    mirror: '<ellipse cx="12" cy="10" rx="6" ry="7.5"/><path d="M12 17.5V22M9 22h6"/><path d="M9.5 7.5l3-2"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    grad: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
    code: '<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
    activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    mind: '<path d="M12 5a3 3 0 0 0-5.8-1A3 3 0 0 0 4 9a3 3 0 0 0 .5 5.5A3 3 0 0 0 8 19a3 3 0 0 0 4 1z"/><path d="M12 5a3 3 0 0 1 5.8-1A3 3 0 0 1 20 9a3 3 0 0 1-.5 5.5A3 3 0 0 1 16 19a3 3 0 0 1-4 1z"/><path d="M12 5v15"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/><circle cx="16.5" cy="15" r="1.2"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-2 0-3 2-1 3-1a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
    plane: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
    shirt: '<path d="M8 3L3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z"/>',
    utensils: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 3-3 6h3v12"/>',
    megaphone: '<path d="M3 10v4h4l9 5V5L7 10z"/><path d="M19 9a4 4 0 0 1 0 6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    printer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    message: '<path d="M4 5h16v11H9l-5 4z"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    heart: '<path d="M12 20s-7-4.5-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  };
  const HEART = '<path d="M12 21s-7.5-4.6-9.5-9.3A5.2 5.2 0 0 1 12 6.2a5.2 5.2 0 0 1 9.5 5.5C19.5 16.4 12 21 12 21z"/>';
  const icon = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
  const heart = (cls) => `<svg class="heart ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.5-9.3A5.2 5.2 0 0 1 12 6.2a5.2 5.2 0 0 1 9.5 5.5C19.5 16.4 12 21 12 21z"/></svg>`;
  void HEART;

  const TOPIC_ICON = { career: 'briefcase', school: 'grad', tech: 'code', health: 'activity', mind: 'mind', relationships: 'people', money: 'wallet', creativity: 'palette', travel: 'plane', style: 'shirt', food: 'utensils', home: 'home', leadership: 'megaphone', purpose: 'compass', other: 'globe' };
  const TOPIC_TONE = { career: 'denim', school: 'sage', tech: 'denim', health: 'sage', mind: 'denim', relationships: 'rose', money: 'sage', creativity: 'rose', travel: 'gold', style: 'rose', food: 'gold', home: 'gold', leadership: 'accent', purpose: 'accent', other: 'gold' };
  const topicOf = (id) => A.TOPIC_BY_ID[id] || A.TOPIC_BY_ID.other;
  const topicIcon = (id) => icon(TOPIC_ICON[id] || 'globe');
  const tileIcon = (name, tone) => `<span class="tile-ic tone-${tone || 'accent'}">${icon(name)}</span>`;

  // ---------------- Sections ----------------
  const NAV = [
    { id: 'overview', label: 'Overview', icon: 'grid', tone: 'accent' },
    { id: 'mind', label: 'Mind', icon: 'target', tone: 'gold', title: 'Where your mind went' },
    { id: 'rhythm', label: 'Rhythm', icon: 'calendar', tone: 'denim', title: 'Your year, month by month' },
    { id: 'noticed', label: 'Noticed', icon: 'eye', tone: 'sage', title: 'What your AI picked up on' },
    { id: 'words', label: 'Words', icon: 'quote', tone: 'rose', title: 'Words you kept coming back to' },
    { id: 'growth', label: 'Growth', icon: 'trend', tone: 'sage', title: "You're not the same person" },
    { id: 'chapters', label: 'Chapters', icon: 'book', tone: 'gold', title: 'Your year in chapters' },
    { id: 'becoming', label: 'Becoming', icon: 'user', tone: 'accent', title: "Who you're becoming" },
    { id: 'habits', label: 'Try this week', icon: 'check', tone: 'sage', title: 'Try it this week' },
    { id: 'next-year', label: 'Next year', icon: 'flag', tone: 'denim', title: 'What to work on next year' },
    { id: 'questions', label: 'Questions', icon: 'message', tone: 'rose', title: 'Questions to reflect on' },
    { id: 'letter', label: 'Letter', icon: 'pen', tone: 'gold', title: 'A note to next year’s you' },
  ];

  // ---------------- Tooltips ----------------
  const tip = $('#tooltip');
  let tipHtml = [];
  const tipAttr = (html) => {
    tipHtml.push(html);
    return `data-tip="${tipHtml.length - 1}"`;
  };
  function moveTip(e) {
    const pad = 14;
    const r = tip.getBoundingClientRect();
    let x = e.clientX + pad;
    let y = e.clientY + pad;
    if (x + r.width > window.innerWidth - 8) x = e.clientX - r.width - pad;
    if (y + r.height > window.innerHeight - 8) y = e.clientY - r.height - pad;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideTip() {
    tip.classList.remove('show');
  }
  function bindTips(root) {
    $$('[data-tip]', root).forEach((el) => {
      const html = tipHtml[Number(el.dataset.tip)];
      el.addEventListener('mouseenter', (e) => {
        tip.innerHTML = html + (el.dataset.go ? '<div class="tip-go">Click to open</div>' : '');
        tip.classList.add('show');
        moveTip(e);
      });
      el.addEventListener('mousemove', moveTip);
      el.addEventListener('mouseleave', hideTip);
      el.addEventListener('focus', () => {
        const r = el.getBoundingClientRect();
        tip.innerHTML = html;
        tip.classList.add('show');
        moveTip({ clientX: r.left + r.width / 2, clientY: r.top });
      });
      el.addEventListener('blur', hideTip);
    });
  }
  window.addEventListener('scroll', hideTip, { passive: true });

  // ---------------- Router ----------------
  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }
  window.addEventListener('hashchange', route);

  // Re-draw the current screen in place (after a check-in or toggle) without the page
  // transition or jumping back to the top.
  function rerender() {
    const y = window.scrollY;
    route(true);
    window.scrollTo(0, y);
  }

  function route(quiet) {
    quiet = quiet === true;
    hideTip();
    const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    const page = parts[0] || '';
    if (!state.R) {
      if (page) history.replaceState(null, '', '#/');
      return showUpload();
    }
    const screens = {
      overview: screenOverview, mind: screenMind, topic: screenTopic, rhythm: screenRhythm, month: screenMonth,
      noticed: screenNoticed, pattern: screenPattern, words: screenWords, word: screenWord, growth: screenGrowth,
      chapters: screenChapters, becoming: screenBecoming, habits: screenHabits, habit: screenHabit,
      'next-year': screenNextYear, area: screenArea, questions: screenQuestions, letter: screenLetter,
    };
    const fn = screens[page] || screenOverview;
    tipHtml = [];
    const main = $('#screen');
    main.innerHTML = `<div class="page ${quiet ? 'still' : ''}">${fn(parts[1]) || ''}</div>`;
    const section = { topic: 'mind', month: 'rhythm', pattern: 'noticed', word: 'words', habit: 'habits', area: 'next-year' }[page] || (screens[page] ? page : 'overview');
    renderNav(section);
    bindTips(main);
    wireCommon(main);
    (afterRender[page] || (() => {}))(parts[1]);
    if (!quiet) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
  }
  const afterRender = {};

  function renderNav(active) {
    const nav = $('#sidenav');
    nav.hidden = false;
    nav.innerHTML = NAV.map((n) => `<a href="#/${n.id}" class="nav-item ${n.id === active ? 'active' : ''}" ${n.id === active ? 'aria-current="page"' : ''}>${icon(n.icon)}<span>${esc(n.label)}</span></a>`).join('') +
      `<div class="nav-foot"><button class="nav-item" data-action="restart">${icon('upload')}<span>New files</span></button></div>`;
    const cur = nav.querySelector('.active');
    if (cur && nav.scrollWidth > nav.clientWidth) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('#periodWrap').hidden = false;
  }

  // ---------------- Shared pieces ----------------
  function head(iconName, tone, eyebrow, title, sub, back) {
    return `${back ? `<a class="back" href="${back.href}">${icon('arrowL')}${esc(back.label)}</a>` : ''}
      <header class="page-head">${tileIcon(iconName, tone)}<div><span class="eyebrow">${esc(eyebrow)}</span><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div></header>`;
  }
  function sectionHead(id) {
    const n = NAV.find((x) => x.id === id);
    return n;
  }
  function pager(id) {
    const i = NAV.findIndex((n) => n.id === id);
    const prev = NAV[i - 1];
    const next = NAV[i + 1];
    return `<nav class="pager" aria-label="Section navigation">
      ${prev ? `<a href="#/${prev.id}" class="pager-btn">${icon('arrowL')}<span><small>Previous</small>${esc(prev.title || prev.label)}</span></a>` : '<span></span>'}
      ${next ? `<a href="#/${next.id}" class="pager-btn next"><span><small>Next</small>${esc(next.title || next.label)}</span>${icon('arrowR')}</a>` : '<span></span>'}
    </nav>`;
  }
  const card = (inner, cls) => `<section class="card ${cls || ''}">${inner}</section>`;
  const cardTitle = (iconName, title, right) => `<div class="card-title">${icon(iconName)}<h2>${title}</h2>${right ? `<span class="card-right">${right}</span>` : ''}</div>`;

  function fmtDate(d) {
    if (!d) return '';
    const multiYear = state.a && state.a.months.length && state.a.months[0].slice(0, 4) !== state.a.months[state.a.months.length - 1].slice(0, 4);
    return d.toLocaleDateString('en-US', multiYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' });
  }
  function highlight(text, word) {
    const t = esc(text);
    if (!word) return t;
    const re = new RegExp('\\b(' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "(?:&#39;s|s)?)\\b", 'gi');
    return t.replace(re, '<mark>$1</mark>');
  }
  /** Real lines from your messages. Hidden entirely when quotes are turned off. */
  function quotes(filter, limit, opts) {
    opts = opts || {};
    if (!state.showQuotes) return `<div class="quotes-off">${icon('eye')}<span>Quotes from your chats are hidden.</span><button class="link" data-action="show-quotes">Show them</button></div>`;
    const qs = A.findQuotes(state.a, filter || {}, limit || 3);
    if (!qs.length) return `<p class="muted small">${esc(opts.empty || 'No direct lines matched this one.')}</p>`;
    return `<div class="quotes ${opts.cls || ''}">${qs
      .map((q) => `<figure class="quote"><blockquote>${highlight(q.text, filter && filter.word)}</blockquote>
        <figcaption>${q.time ? `<span>${esc(fmtDate(q.time))}</span>` : ''}${q.title ? `<span class="q-title">${esc(q.title)}</span>` : ''}<span class="src">${esc(q.source || '')}</span></figcaption></figure>`)
      .join('')}</div>`;
  }
  function statTile(iconName, num, label, tone) {
    return `<div class="stat">${tileIcon(iconName, tone)}<div><div class="num">${esc(num)}</div><div class="lbl">${esc(label)}</div></div></div>`;
  }
  function feedback(id) {
    const fb = storageGet('reflect.feedback', {});
    return `<div class="fb" role="group" aria-label="Does this fit you?"><span class="muted small">Does this fit?</span>
      <button class="chip-btn" data-fb="${esc(id)}" data-val="yes" aria-pressed="${fb[id] === 'yes'}">${icon('check')}Sounds like me</button>
      <button class="chip-btn" data-fb="${esc(id)}" data-val="no" aria-pressed="${fb[id] === 'no'}">${icon('x')}Not quite</button>
      <span class="fb-note muted small" ${fb[id] === 'no' ? '' : 'hidden'}>Noted. You know yourself better than any pattern does.</span></div>`;
  }
  const muted = (t) => `<p class="muted">${t}</p>`;
  function uniqTitles(list) {
    const seen = new Set();
    return list.filter((x) => {
      const k = String(x.title || '').trim().toLowerCase();
      if (!k || /^(new chat|untitled|new conversation)$/.test(k) || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  // ---------------- Overview ----------------
  function screenOverview() {
    const a = state.a;
    const R = state.R;
    const top = a.topics.find((t) => t.id !== 'other') || a.topics[0];
    const range = a.months.length ? `${monthLong(a.months[0])} ${a.months[0].slice(0, 4)} to ${monthLong(a.months[a.months.length - 1])} ${a.months[a.months.length - 1].slice(0, 4)}` : '';
    const sources = Object.keys(a.totals.sources).join(' + ');
    const habitsStarted = Object.keys(storageGet('reflect.habits', {})).length;
    const answered = Object.values(storageGet('reflect.answers', {})).filter((x) => x && x.trim()).length;
    const teaser = {
      mind: `Mostly ${top.label.toLowerCase()}, ${pct(top.share)} of your time`,
      rhythm: `${a.months.length} months, ${fmtNum(a.totals.activeDays)} active days`,
      noticed: `${R.patterns.length} patterns, with examples`,
      words: a.words.top[0] ? `"${a.words.top[0].w}" came up in ${a.words.top[0].n} conversations` : 'Your recurring language',
      growth: R.growth.cards[0] ? R.growth.cards[0].title : 'First half vs. second half',
      chapters: `${R.growth.chapters.length} monthly chapters to flip through`,
      becoming: R.becoming.name,
      habits: habitsStarted ? `${habitsStarted} experiment${habitsStarted > 1 ? 's' : ''} started` : `${R.wins.length} small experiments to try`,
      'next-year': R.focus.map((f) => f.kind).join(', '),
      questions: `${answered} of ${R.questions.length} answered`,
      letter: storageGet('reflect.letter', '').trim() ? 'Draft saved' : 'Write to next December’s you',
    };
    return `
      <div class="hero-card">
        <div>
          <span class="eyebrow">${state.isDemo ? 'Demo year · ' : ''}${esc(range)}${sources ? ' · ' + esc(sources) : ''}</span>
          <h1>Your year in review</h1>
          <p class="sub">Each message you sent was something you were working through. Start anywhere below. Every section opens into its own page, with real lines from your conversations as examples.</p>
        </div>
      </div>
      <div class="stats">
        ${statTile('message', fmtNum(a.totals.conversations), 'conversations', 'denim')}
        ${statTile('pen', fmtNum(a.totals.userMessages), 'messages you wrote', 'accent')}
        ${statTile('clock', Math.round(a.totals.minutes / 60) + 'h', 'estimated thinking time', 'gold')}
        ${statTile('book', fmtNum(a.totals.userWords), `words, about ${Math.max(1, Math.round(a.totals.userWords / 275))} book pages`, 'sage')}
        ${statTile('bolt', a.totals.streak + ' days', 'longest streak in a row', 'rose')}
      </div>
      ${R.support ? supportNote() : ''}
      <h2 class="section-label">Explore your year</h2>
      <div class="tiles">
        ${NAV.slice(1).map((n) => `<a class="tile" href="#/${n.id}">${tileIcon(n.icon, n.tone)}<span class="tile-body"><b>${esc(n.title)}</b><span>${esc(teaser[n.id] || '')}</span></span>${icon('chevR', 'tile-go')}</a>`).join('')}
      </div>
      ${card(`${cardTitle('lock', 'Your privacy and controls')}
        <ul class="trust">
          <li>${icon('lock')}<span><b>Read in this browser only.</b> ${fmtNum(a.totals.userMessages)} of your messages and their timestamps. Nothing is uploaded or stored on a server.</span></li>
          <li>${icon('info')}<span><b>Not a therapist.</b> These are patterns in your words, meant to prompt reflection, not to diagnose anything. You know you best.</span></li>
        </ul>
        <div class="controls">
          <label class="switch"><input type="checkbox" id="quotesToggle" ${state.showQuotes ? 'checked' : ''}/><span>Show quotes from my chats</span></label>
          <details class="boundaries">
            <summary>${icon('sliders')}Leave a topic out${state.exclude.length ? ` (${state.exclude.length})` : ''}</summary>
            <p class="muted small">Some things are yours alone. Leave a topic out of this reflection. Nothing is deleted from your files.</p>
            <div class="chips">${A.TOPICS.map((t) => `<label class="chip"><input type="checkbox" data-exclude="${t.id}" ${state.exclude.includes(t.id) ? 'checked' : ''}/><span>${topicIcon(t.id)}${esc(t.label)}</span></label>`).join('')}</div>
            ${a.totals.excluded ? `<p class="muted small">${a.totals.excluded} conversations left out.</p>` : ''}
          </details>
        </div>`, 'privacy')}`;
  }
  afterRender.overview = () => {
    const t = $('#quotesToggle');
    if (t) t.addEventListener('change', () => setQuotes(t.checked, false));
    $$('[data-exclude]').forEach((cb) =>
      cb.addEventListener('change', () => {
        state.exclude = $$('[data-exclude]:checked').map((x) => x.dataset.exclude);
        compute();
        rerender();
        const d = $('.boundaries');
        if (d) d.open = true;
      })
    );
  };
  afterRender[''] = afterRender.overview;

  function supportNote() {
    return `<aside class="support" role="note">${heart()}<p>${esc(state.R.support)}</p></aside>`;
  }

  // ---------------- Mind ----------------
  function screenMind() {
    const a = state.a;
    const topics = a.topics.filter((t) => t.minutes > 0).slice(0, 12);
    const top = topics.find((t) => t.id !== 'other') || topics[0];
    const max = Math.max(...topics.map((t) => t.minutes), 1);
    return `${head('target', 'gold', 'Where your mind went', `You spent the most time on <em>${esc(top.label.toLowerCase())}</em>.`, 'Ranked by estimated active time: writing your messages and reading the replies. Hover a topic for numbers, click it to open its page.')}
      ${card(`${cardTitle('target', 'Topics by time')}
        <div class="bars">${topics
          .map((t) => `<a class="bar-row" href="#/topic/${t.id}" data-go="1" ${tipAttr(`<b>${esc(t.label)}</b><div class="row"><span>Time</span><span>${fmtHours(t.minutes)}</span></div><div class="row"><span>Share</span><span>${pct(t.share)}</span></div><div class="row"><span>Conversations</span><span>~${Math.max(1, Math.round(t.convs))}</span></div>`)}>
            <span class="bar-name">${topicIcon(t.id)}${esc(t.label)}</span>
            <span class="track"><span class="fill tone-accent" style="width:${((t.minutes / max) * 100).toFixed(1)}%"></span></span>
            <span class="bar-val">${fmtHours(t.minutes)} · ${pct(t.share)}</span>${icon('chevR', 'row-go')}</a>`)
          .join('')}</div>
        <p class="muted small">Topics come from the words you used, not the AI's replies. A conversation can count toward more than one topic.</p>`)}
      <div class="grid-2">
        ${card(`${cardTitle('quote', `In your words: ${esc(top.label.toLowerCase())}`)}${quotes({ topic: top.id }, 3)}`)}
        ${card(`${cardTitle('message', 'Conversations that defined it')}<ul class="list">${uniqTitles(top.titles).slice(0, 6).map((x) => `<li>${esc(x.title)}<span class="muted small">${fmtHours(x.minutes)}</span></li>`).join('') || '<li class="muted">Not enough here yet.</li>'}</ul>
          <a class="link" href="#/topic/${top.id}">See everything on ${esc(top.label.toLowerCase())} ${icon('arrowR')}</a>`)}
      </div>
      ${pager('mind')}`;
  }

  function screenTopic(id) {
    const a = state.a;
    const t = a.topics.find((x) => x.id === id);
    if (!t) return head('target', 'gold', 'Topic', 'Nothing here for this period.', '', { href: '#/mind', label: 'Where your mind went' });
    const rank = a.topics.indexOf(t) + 1;
    const months = a.months.map((k) => ({ k, v: (a.monthly[k][t.id] || 0) / 60 }));
    const peak = months.slice().sort((x, y) => y.v - x.v)[0];
    const related = state.R.patterns.filter((p) => p.topicId === t.id);
    const shift = state.R.growth.shifts.rising.concat(state.R.growth.shifts.fading).find((s) => s.topic.id === t.id);
    return `${head(TOPIC_ICON[t.id] || 'globe', TOPIC_TONE[t.id], `Topic #${rank}`, esc(t.label), `${fmtHours(t.minutes)} across about ${Math.max(1, Math.round(t.convs))} conversations. ${pct(t.share)} of all your thinking time.`, { href: '#/mind', label: 'Where your mind went' })}
      <div class="stats">
        ${statTile('clock', fmtHours(t.minutes), 'estimated time', 'gold')}
        ${statTile('message', fmtNum(t.messages), 'messages', 'denim')}
        ${statTile('pen', Math.round(t.wordsPerMsg), 'words per message', 'accent')}
        ${statTile('calendar', peak && peak.v ? monthLong(peak.k) : '–', 'busiest month', 'sage')}
        ${shift ? statTile(shift.late > shift.early ? 'up' : 'down', `${pct(shift.early)} → ${pct(shift.late)}`, 'first half vs. second half', shift.late > shift.early ? 'sage' : 'rose') : ''}
      </div>
      ${card(`${cardTitle('calendar', 'Month by month', '<span class="muted small">Click a month to open it</span>')}${sparkBars(months.map((m) => ({ key: m.k, v: m.v, label: monthShort(m.k), tip: `<b>${monthLong(m.k)} ${m.k.slice(0, 4)}</b>${m.v.toFixed(1)}h on ${esc(t.label.toLowerCase())}`, href: '#/month/' + m.k })), 'tone-accent')}`)}
      <div class="grid-2">
        ${card(`${cardTitle('quote', 'What you actually said')}${quotes({ topic: t.id }, 5)}`)}
        ${card(`${cardTitle('message', 'Biggest conversations')}<ul class="list">${uniqTitles(t.titles).slice(0, 8).map((x) => `<li>${esc(x.title)}<span class="muted small">${x.time ? esc(fmtDate(x.time)) + ' · ' : ''}${fmtHours(x.minutes)}</span></li>`).join('') || '<li class="muted">Not enough here yet.</li>'}</ul>
          ${related.length ? `<h3 class="mini-h">Patterns linked to this topic</h3>${related.map((p) => `<a class="link-row" href="#/pattern/${p.id}">${icon(p.icon)}${esc(p.title)}${icon('chevR')}</a>`).join('')}` : ''}`)}
      </div>`;
  }

  function sparkBars(items, toneCls) {
    const max = Math.max(...items.map((x) => x.v), 0.01);
    return `<div class="spark">${items
      .map((x) => `<a class="spark-col" href="${x.href}" data-go="1" ${tipAttr(x.tip)}><span class="spark-bar ${toneCls}" style="height:${Math.max(2, (x.v / max) * 100).toFixed(1)}%"></span><span class="spark-lbl">${esc(x.label)}</span></a>`)
      .join('')}</div>`;
  }

  // ---------------- Rhythm ----------------
  const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];
  function screenRhythm() {
    const a = state.a;
    const wd = a.weekdays;
    const wdMax = Math.max(...wd, 1);
    const busiest = a.months.slice().sort((x, y) => a.monthly[y]._minutes - a.monthly[x]._minutes)[0];
    const peakHour = a.hours.indexOf(Math.max(...a.hours));
    return `${head('calendar', 'denim', 'Rhythm', 'Your year, month by month', 'How your attention moved. Hover a month for the breakdown, click it to open that month.')}
      <div class="stats">
        ${statTile('calendar', busiest ? monthLong(busiest) : '–', 'busiest month', 'denim')}
        ${statTile('clock', hourLabel(peakHour), 'peak hour', 'gold')}
        ${statTile('bolt', a.totals.streak + ' days', 'longest streak', 'rose')}
        ${statTile('check', fmtNum(a.totals.activeDays), 'days you showed up', 'sage')}
      </div>
      ${card(`${cardTitle('calendar', 'Hours per month by topic', '<button class="link" data-table="monthTable">Show as table</button>')}<div class="legend" id="monthLegend"></div><div id="monthChart" class="chart"></div><div id="monthTable" hidden></div>`)}
      <div class="grid-2">
        ${card(`${cardTitle('clock', 'Your thinking clock', '<span class="muted small">messages by hour</span>')}<div id="hourChart" class="chart"></div>`)}
        ${card(`${cardTitle('calendar', 'By day of the week')}<div class="wd">${wd
          .map((v, i) => `<div class="wd-row" ${tipAttr(`<b>${DAYS[i]}</b>${fmtNum(v)} messages`)}><span>${DAYS[i]}</span><span class="track"><span class="fill tone-denim" style="width:${((v / wdMax) * 100).toFixed(1)}%"></span></span><span class="muted small">${fmtNum(v)}</span></div>`)
          .join('')}</div>`)}
      </div>
      ${pager('rhythm')}`;
  }
  afterRender.rhythm = () => {
    renderMonthly(state.a);
    renderHours(state.a, '#hourChart', 480);
  };

  function renderMonthly(a) {
    const series = a.topics.filter((t) => t.id !== 'other').slice(0, 4);
    const ids = series.map((t) => t.id);
    const rows = a.months.map((k) => {
      const m = a.monthly[k];
      const vals = ids.map((id) => (m[id] || 0) / 60);
      const other = Math.max(0, m._minutes / 60 - vals.reduce((s, v) => s + v, 0));
      return { k, vals: vals.concat([other]), total: m._minutes / 60 };
    });
    const names = series.map((t) => t.label).concat(['Everything else']);
    const colors = SERIES.slice(0, series.length).concat(['var(--series-other)']);
    $('#monthLegend').innerHTML = names.map((n, i) => `<span><i style="background:${colors[i]}"></i>${esc(n)}</span>`).join('');
    const W = 960, H = 300, L = 40, B = 28, T = 10;
    const max = niceMax(Math.max(...rows.map((r) => r.total), 1));
    const n = rows.length || 1;
    const slot = (W - L) / n;
    const bw = Math.min(44, slot * 0.6);
    const y = (v) => H - B - (v / max) * (H - B - T);
    let svg = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated hours per month by topic">`;
    [0, max / 2, max].forEach((v) => (svg += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(1)}h</text>`));
    rows.forEach((r, i) => {
      const x = L + i * slot + (slot - bw) / 2;
      let acc = 0;
      const visible = r.vals.map((v, j) => ({ v, j })).filter((o) => o.v > 0);
      visible.forEach((o, idx) => {
        const y0 = y(acc), y1 = y(acc + o.v);
        const h = Math.max(0, y0 - y1 - (idx < visible.length - 1 ? 2 : 0));
        svg += idx === visible.length - 1
          ? `<path d="M${x},${y1 + h} V${y1 + 4} Q${x},${y1} ${x + 4},${y1} H${x + bw - 4} Q${x + bw},${y1} ${x + bw},${y1 + 4} V${y1 + h} Z" fill="${colors[o.j]}"/>`
          : `<rect x="${x}" y="${y1 + 2}" width="${bw}" height="${h}" fill="${colors[o.j]}"/>`;
        acc += o.v;
      });
      svg += `<text x="${x + bw / 2}" y="${H - 9}" text-anchor="middle">${monthShort(r.k)}</text>`;
      const tipH = `<b>${monthLong(r.k)} ${r.k.slice(0, 4)} · ${r.total.toFixed(1)}h</b>` + r.vals.map((v, j) => ({ v, j })).filter((o) => o.v > 0.05).sort((p, q) => q.v - p.v)
        .map((o) => `<div class="row"><span><i style="background:${colors[o.j]}"></i>${esc(names[o.j])}</span><span>${o.v.toFixed(1)}h</span></div>`).join('');
      svg += `<rect class="hit" data-go="#/month/${r.k}" ${tipAttr(tipH)} role="link" aria-label="Open ${monthLong(r.k)}" tabindex="0" x="${L + i * slot}" y="${T}" width="${slot}" height="${H - B - T}"/>`;
    });
    svg += '</svg>';
    const host = $('#monthChart');
    host.innerHTML = svg;
    bindTips(host);
    wireGo(host);
    $('#monthTable').innerHTML = `<table class="data"><thead><tr><th>Month</th>${names.map((nm) => `<th>${esc(nm)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows
      .map((r) => `<tr><td>${monthLong(r.k)} ${r.k.slice(0, 4)}</td>${r.vals.map((v) => `<td>${v.toFixed(1)}</td>`).join('')}<td>${r.total.toFixed(1)}</td></tr>`)
      .join('')}</tbody></table>`;
  }

  function renderHours(a, sel, width) {
    const W = width || 960, H = width ? 190 : 160, L = 8, B = 24, T = 8;
    const max = Math.max(...a.hours, 1);
    const slot = (W - L) / 24;
    const bw = slot * 0.64;
    const total = a.hours.reduce((s, v) => s + v, 0) || 1;
    let svg = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Messages by hour of day">`;
    svg += `<line class="grid" x1="${L}" x2="${W}" y1="${H - B}" y2="${H - B}"/>`;
    a.hours.forEach((v, h) => {
      const bh = (v / max) * (H - B - T);
      const x = L + h * slot + (slot - bw) / 2;
      const night = h >= 22 || h < 5;
      if (v) svg += `<path d="M${x},${H - B} V${H - B - bh + Math.min(4, bh)} Q${x},${H - B - bh} ${x + Math.min(4, bw / 2)},${H - B - bh} H${x + bw - Math.min(4, bw / 2)} Q${x + bw},${H - B - bh} ${x + bw},${H - B - bh + Math.min(4, bh)} V${H - B} Z" fill="${night ? 'var(--series-1)' : 'var(--series-2)'}"/>`;
      if (h % 3 === 0) svg += `<text x="${x + bw / 2}" y="${H - 7}" text-anchor="middle">${h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : h - 12 + 'p'}</text>`;
      svg += `<rect class="hit" ${tipAttr(`<b>${hourLabel(h)} to ${hourLabel((h + 1) % 24)}</b>${fmtNum(v)} messages · ${pct(v / total)}`)} x="${L + h * slot}" y="${T}" width="${slot}" height="${H - B - T}"/>`;
    });
    svg += '</svg>';
    const host = $(sel);
    host.innerHTML = svg + `<div class="legend small"><span><i style="background:var(--series-2)"></i>Daytime</span><span><i style="background:var(--series-1)"></i>10 PM to 5 AM</span></div>`;
    bindTips(host);
  }

  function screenMonth(key) {
    const a = state.a;
    const i = a.months.indexOf(key);
    if (i < 0) return head('calendar', 'denim', 'Month', 'This month is not in the selected period.', '', { href: '#/rhythm', label: 'Rhythm' });
    const m = a.monthly[key];
    const ch = state.R.growth.chapters.find((c) => c.key === key);
    const prev = a.months[i - 1];
    const next = a.months[i + 1];
    const delta = prev ? m._minutes - a.monthly[prev]._minutes : 0;
    const tmax = Math.max(...ch.topics.map((t) => t.minutes), 1);
    return `${head('calendar', 'denim', `Chapter ${i + 1} of ${a.months.length}`, `${monthLong(key)} ${key.slice(0, 4)}`, ch.title ? `The conversation you spent the most time on: <b>${esc(ch.title)}</b>` : '', { href: '#/chapters', label: 'Your year in chapters' })}
      <div class="stats">
        ${statTile('clock', fmtHours(m._minutes), 'thinking time', 'gold')}
        ${statTile('message', fmtNum(ch.count), 'conversations', 'denim')}
        ${statTile('pen', fmtNum(m._messages), 'messages', 'accent')}
        ${prev ? statTile(delta >= 0 ? 'up' : 'down', (delta >= 0 ? '+' : '') + fmtHours(Math.abs(delta)).replace(/^/, delta < 0 ? '-' : ''), `vs. ${monthLong(prev)}`, delta >= 0 ? 'sage' : 'rose') : ''}
      </div>
      <div class="grid-2">
        ${card(`${cardTitle('target', 'What this month was about')}<div class="bars compact">${ch.topics
          .map((t) => `<a class="bar-row" href="#/topic/${t.id}"><span class="bar-name">${topicIcon(t.id)}${esc(t.label)}</span><span class="track"><span class="fill tone-accent" style="width:${((t.minutes / tmax) * 100).toFixed(1)}%"></span></span><span class="bar-val">${fmtHours(t.minutes)}</span></a>`)
          .join('')}</div>
          <h3 class="mini-h">How it sounded</h3>
          ${moodBars(ch)}
          ${ch.words.length ? `<h3 class="mini-h">Words that month</h3><div class="chips">${ch.words.map((w) => `<a class="word-chip" href="#/word/${encodeURIComponent(w.w)}">${esc(w.w)}<i>${w.n}</i></a>`).join('')}</div>` : ''}`)}
        ${card(`${cardTitle('message', 'Conversations')}<ul class="list">${ch.convs.map((c) => `<li>${esc(c)}</li>`).join('') || '<li class="muted">No titles this month.</li>'}</ul>`)}
      </div>
      ${card(`${cardTitle('quote', `In your words, ${monthLong(key)}`)}${quotes({ month: key }, 5)}`)}
      <nav class="pager">
        ${prev ? `<a class="pager-btn" href="#/month/${prev}">${icon('arrowL')}<span><small>Previous month</small>${monthLong(prev)}</span></a>` : '<span></span>'}
        ${next ? `<a class="pager-btn next" href="#/month/${next}"><span><small>Next month</small>${monthLong(next)}</span>${icon('arrowR')}</a>` : '<span></span>'}
      </nav>`;
  }

  function moodBars(ch) {
    const rows = [['Hopeful', ch.hope, 'sage'], ['Worried', ch.worry, 'rose'], ['Action-minded', ch.agency, 'denim']];
    const max = Math.max(0.1, ...rows.map((r) => r[1]));
    return `<div class="mood">${rows.map((r) => `<div class="wd-row"><span>${r[0]}</span><span class="track"><span class="fill tone-${r[2]}" style="width:${((r[1] / max) * 100).toFixed(1)}%"></span></span><span class="muted small">${pct(r[1])}</span></div>`).join('')}</div>
      <p class="muted small">Share of that month's messages using hopeful, worried, or action language.</p>`;
  }

  // ---------------- Noticed ----------------
  function screenNoticed() {
    const R = state.R;
    const fb = storageGet('reflect.feedback', {});
    return `${head('eye', 'sage', 'What your AI picked up on', 'Things you may not have noticed about yourself', 'Patterns in when you reach out, how you phrase things, and what you keep coming back to. Open any card for the full read, the numbers behind it, and your own words.')}
      <div class="pattern-grid">${R.patterns
        .map((p) => `<a class="pattern ${fb[p.id] === 'no' ? 'dismissed' : ''}" href="#/pattern/${p.id}">
          <div class="pattern-top">${tileIcon(p.icon, 'sage')}<div class="metric"><b>${esc(p.stat)}</b><span>${esc(p.statLabel)}</span></div></div>
          <h3>${esc(p.title)}</h3><p>${esc(p.body)}</p>
          <span class="open">Read more ${icon('arrowR')}</span></a>`)
        .join('')}</div>
      ${pager('noticed')}`;
  }

  function screenPattern(id) {
    const R = state.R;
    const i = R.patterns.findIndex((p) => p.id === id);
    if (i < 0) return head('eye', 'sage', 'Pattern', 'This pattern is not in the selected period.', '', { href: '#/noticed', label: 'What your AI noticed' });
    const p = R.patterns[i];
    const prev = R.patterns[i - 1];
    const next = R.patterns[i + 1];
    const rhythm = ['moon', 'sun', 'clock', 'stars'].includes(p.icon);
    return `${head(p.icon, 'sage', `Pattern ${i + 1} of ${R.patterns.length}`, esc(p.title), '', { href: '#/noticed', label: 'What your AI noticed' })}
      <div class="pattern-hero">
        <div class="big-metric"><b>${esc(p.stat)}</b><span>${esc(p.statLabel)}</span></div>
        <p class="lead">${esc(p.body)}</p>
      </div>
      ${rhythm ? card(`${cardTitle('clock', 'When you reach out')}<div id="hourChart" class="chart"></div>`) : ''}
      ${card(`${cardTitle('quote', 'In your own words')}${quotes(p.qf || {}, 4, { empty: 'This one is about timing or totals, so there is no single line to show.' })}`)}
      <div class="grid-2">
        ${card(`${cardTitle('info', 'What this can mean')}<p>${esc(p.depth[0] || '')}</p><h3 class="mini-h">Try this</h3><p>${esc(p.depth[1] || '')}</p>`)}
        ${card(`${cardTitle('target', 'How this was counted')}<p>${esc(p.evidence)}</p><p class="muted small">Counted from your own words. Tone, humor and context can fool it, so treat it as a prompt, not a verdict.</p>${p.topicId ? `<a class="link" href="#/topic/${p.topicId}">Open ${esc(topicOf(p.topicId).label.toLowerCase())} ${icon('arrowR')}</a>` : ''}`)}
      </div>
      ${card(`${cardTitle('message', 'Sit with this')}<p class="lead">${esc(p.question)}</p>${answerBox('pq-' + p.id)}${feedback(p.id)}`)}
      <nav class="pager">
        ${prev ? `<a class="pager-btn" href="#/pattern/${prev.id}">${icon('arrowL')}<span><small>Previous pattern</small>${esc(prev.title)}</span></a>` : '<span></span>'}
        ${next ? `<a class="pager-btn next" href="#/pattern/${next.id}"><span><small>Next pattern</small>${esc(next.title)}</span>${icon('arrowR')}</a>` : '<span></span>'}
      </nav>`;
  }
  afterRender.pattern = () => {
    if ($('#hourChart')) renderHours(state.a, '#hourChart');
  };

  function answerBox(id, placeholder) {
    const v = storageGet('reflect.answers', {})[id] || '';
    return `<textarea class="answer" data-answer="${esc(id)}" rows="3" placeholder="${esc(placeholder || 'Write a few words. It stays in this browser.')}">${esc(v)}</textarea>`;
  }

  // ---------------- Words ----------------
  function screenWords() {
    const w = state.a.words;
    if (!w.top.length) return `${head('quote', 'rose', 'Words', 'Not enough words yet', 'Add more conversations to see your recurring language.')}${pager('words')}`;
    const max = w.top[0].n;
    return `${head('quote', 'rose', 'Your language', 'Words you kept coming back to', 'Counted once per conversation, so one long chat cannot dominate. Click any word to see every way you used it.')}
      ${card(`${cardTitle('quote', 'Your top words')}<div class="cloud">${w.top
        .map((x) => `<a class="cloud-word" href="#/word/${encodeURIComponent(x.w)}" style="--s:${(0.9 + 0.8 * (x.n / max)).toFixed(2)}" data-go="1" ${tipAttr(`<b>${esc(x.w)}</b>${x.n} conversations`)}>${esc(x.w)}</a>`)
        .join('')}</div>`)}
      <h2 class="section-label">How you used them</h2>
      <div class="word-grid">${w.top.slice(0, 8)
        .map((x) => {
          const q = state.showQuotes ? A.findQuotes(state.a, { word: x.w }, 1)[0] : null;
          return `<a class="word-card" href="#/word/${encodeURIComponent(x.w)}"><div class="word-head"><b>${esc(x.w)}</b><span class="pill">${x.n} conversations</span></div>
            ${q ? `<blockquote>${highlight(q.text, x.w)}</blockquote><span class="muted small">${esc(fmtDate(q.time))}${q.title ? ' · ' + esc(q.title) : ''}</span>` : '<span class="muted small">Open to see examples</span>'}</a>`;
        })
        .join('')}</div>
      <div class="grid-2">
        ${card(`${cardTitle('up', 'New in your vocabulary')}${shiftWords(w.rising, 'rise') || muted('Your vocabulary stayed steady.')}`)}
        ${card(`${cardTitle('down', 'Words you used less')}${shiftWords(w.fading, 'fade') || muted('Nothing faded much.')}`)}
      </div>
      ${pager('words')}`;
  }
  function shiftWords(list, cls) {
    if (!list.length) return '';
    return `<div class="shift-words">${list
      .map((x) => `<a class="shift-word ${cls}" href="#/word/${encodeURIComponent(x.w)}"><b>${esc(x.w)}</b><span class="muted small">${x.early} → ${x.late} conversations</span>${icon('chevR')}</a>`)
      .join('')}</div>`;
  }

  function screenWord(w) {
    const a = state.a;
    const all = a.months.reduce((s, k) => s + ((a.wordMonths[k] || {})[w] || 0), 0);
    const months = a.months.map((k) => ({ k, v: (a.wordMonths[k] || {})[w] || 0 }));
    return `${head('quote', 'rose', 'A word you used', `“${esc(w)}”`, `Used in ${all} conversation${all === 1 ? '' : 's'} this period.`, { href: '#/words', label: 'Words you kept coming back to' })}
      ${card(`${cardTitle('calendar', 'When it came up')}${sparkBars(months.map((m) => ({ v: m.v, label: monthShort(m.k), tip: `<b>${monthLong(m.k)}</b>${m.v} conversations`, href: '#/month/' + m.k })), 'tone-rose')}`)}
      ${card(`${cardTitle('quote', 'Every way you used it')}${quotes({ word: w }, 8)}`)}`;
  }

  // ---------------- Growth ----------------
  function screenGrowth(id) {
    if (id) return screenGrowthDetail(id);
    const R = state.R;
    const g = R.growth;
    const hv = g.halves;
    const tn = g.thenNow;
    return `${head('trend', 'sage', 'Growth', "You're not the same person who started this year", 'Comparing the first half of your period with the second half, in numbers and in your own words.')}
      ${hv ? card(`${cardTitle('trend', 'Then vs. now', `<span class="muted small">${esc(hv.early.label)} vs. ${esc(hv.late.label)}</span>`)}${compareRows(hv)}`) : ''}
      ${hv ? card(`${cardTitle('quote', 'In your own words')}
        <div class="then-now">
          <div><span class="eyebrow">Then · ${esc(hv.early.label)}</span>${quotes({ half: 'early', signal: pickSignal(['worry', 'doubt'], 'early') }, 3)}</div>
          <div class="tn-arrow" aria-hidden="true">${icon('arrowR')}</div>
          <div><span class="eyebrow">Now · ${esc(hv.late.label)}</span>${quotes({ half: 'late', signal: pickSignal(['agency', 'hope'], 'late') }, 3)}</div>
        </div><p class="muted small">Early lines are ones that carried worry or doubt; later lines are ones about action or hope.</p>`) : ''}
      <h2 class="section-label">What changed</h2>
      <div class="growth-grid">${g.cards
        .map((c) => `<a class="growth-card ${c.kind === 'care' ? 'care' : ''}" href="#/growth/${c.id}">
          <div class="beforeafter">${c.before ? `<span class="before">${esc(c.before)}</span>${icon('arrowR')}` : ''}<span class="after">${esc(c.after)}</span></div>
          <div class="muted small">${esc(c.unit)}</div><h3>${esc(c.title)}</h3><p>${esc(c.body)}</p><span class="open">See the evidence ${icon('arrowR')}</span></a>`)
        .join('')}</div>
      ${R.support ? supportNote() : ''}
      <div class="grid-2">
        ${card(`${cardTitle('activity', 'Hope vs. worry, month by month', '<span class="muted small">Click a month to open it</span>')}<div id="moodChart" class="chart"></div>`)}
        ${card(`${cardTitle('target', 'What grew, what made room')}${shiftRows(g.shifts)}`)}
      </div>
      ${tn ? `<div class="grid-2">
        ${card(`${cardTitle('message', `What was on your mind · ${esc(tn.thenLabel)}`)}<ul class="list">${tn.then.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Not enough here yet.</li>'}</ul>${tn.fading.length ? `<h3 class="mini-h">Words you used less</h3><div class="chips">${tn.fading.slice(0, 6).map((x) => `<a class="word-chip fade" href="#/word/${encodeURIComponent(x.w)}">${esc(x.w)}</a>`).join('')}</div>` : ''}`)}
        ${card(`${cardTitle('message', `What's on it now · ${esc(tn.nowLabel)}`)}<ul class="list">${tn.now.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Not enough here yet.</li>'}</ul>${tn.rising.length ? `<h3 class="mini-h">New in your vocabulary</h3><div class="chips">${tn.rising.slice(0, 6).map((x) => `<a class="word-chip rise" href="#/word/${encodeURIComponent(x.w)}">${esc(x.w)}</a>`).join('')}</div>` : ''}`)}
      </div>` : ''}
      ${pager('growth')}`;
  }
  afterRender.growth = (id) => {
    if ($('#moodChart')) renderMood(state.a);
    void id;
  };

  function pickSignal(list, half) {
    for (const s of list) if (A.findQuotes(state.a, { half, signal: s }, 1).length) return s;
    return undefined;
  }

  function compareRows(hv) {
    const rows = [
      ['Hopeful language', 'hope', true, pct],
      ['Worried language', 'worry', false, pct],
      ['Action statements', 'agency', true, pct],
      ['Asking for reassurance', 'doubt', false, pct],
      ['Words per message', 'words', true, (v) => Math.round(v)],
      ['Hours of thinking', 'hours', null, (v) => v.toFixed(1) + 'h'],
    ];
    return `<div class="compare"><div class="compare-head"><span></span><span>Then</span><span>Now</span><span></span></div>${rows
      .map(([label, k, upGood, f]) => {
        const e = hv.early[k] || 0, l = hv.late[k] || 0;
        const max = Math.max(e, l, 0.0001);
        const change = l - e;
        const good = upGood == null ? null : upGood ? change > 0 : change < 0;
        const same = Math.abs(change) / max < 0.05;
        return `<div class="compare-row"><span class="c-label">${label}</span>
          <span class="c-bar"><span class="fill tone-muted" style="width:${((e / max) * 100).toFixed(1)}%"></span><b>${f(e)}</b></span>
          <span class="c-bar"><span class="fill tone-${good === false ? 'rose' : 'sage'}" style="width:${((l / max) * 100).toFixed(1)}%"></span><b>${f(l)}</b></span>
          <span class="c-delta ${same ? '' : good ? 'good' : good === false ? 'watch' : ''}">${same ? 'steady' : icon(change > 0 ? 'up' : 'down')}</span></div>`;
      })
      .join('')}</div>`;
  }

  function shiftRows(s) {
    const rows = [];
    s.rising.slice(0, 4).forEach((x) => rows.push(`<a class="shift" href="#/topic/${x.topic.id}">${topicIcon(x.topic.id)}<span>${esc(x.topic.label)}</span><b class="up">${pct(x.early)} → ${pct(x.late)}</b>${icon('up', 'up')}</a>`));
    s.fading.slice(0, 3).forEach((x) => rows.push(`<a class="shift" href="#/topic/${x.topic.id}">${topicIcon(x.topic.id)}<span>${esc(x.topic.label)}</span><b class="down">${pct(x.early)} → ${pct(x.late)}</b>${icon('down', 'down')}</a>`));
    return `<div class="shift-list">${rows.join('') || muted('Your focus stayed steady all year.')}</div>`;
  }

  function screenGrowthDetail(id) {
    const g = state.R.growth;
    const c = g.cards.find((x) => x.id === id);
    if (!c) return screenGrowth();
    const f = c.signal ? { signal: c.signal } : c.topicId ? { topic: c.topicId } : {};
    const hv = g.halves;
    return `${head('trend', c.kind === 'care' ? 'rose' : 'sage', 'How you grew', esc(c.title), '', { href: '#/growth', label: "You're not the same person" })}
      <div class="pattern-hero">
        <div class="big-metric">${c.before ? `<span class="before">${esc(c.before)}</span>${icon('arrowR')}` : ''}<b>${esc(c.after)}</b><span>${esc(c.unit)}</span></div>
        <p class="lead">${esc(c.body)}</p>
      </div>
      ${hv ? card(`${cardTitle('quote', 'Then and now, in your words')}<div class="then-now">
        <div><span class="eyebrow">Then · ${esc(hv.early.label)}</span>${quotes({ ...f, half: 'early' }, 3)}</div>
        <div class="tn-arrow" aria-hidden="true">${icon('arrowR')}</div>
        <div><span class="eyebrow">Now · ${esc(hv.late.label)}</span>${quotes({ ...f, half: 'late' }, 3)}</div></div>`) : ''}
      ${card(`${cardTitle('message', 'Sit with this')}<p class="lead">${esc(c.question)}</p>${answerBox('gq-' + c.id)}`)}`;
  }

  function renderMood(a) {
    const rows = a.months.map((k) => {
      const m = a.monthly[k];
      const n = m._messages || 1;
      return { k, hope: m._hope / n, worry: m._worry / n };
    });
    const W = 480, H = 230, L = 36, R = 64, B = 26, T = 12;
    const max = Math.max(0.05, ...rows.map((r) => Math.max(r.hope, r.worry))) * 1.1;
    const n = rows.length;
    const x = (i) => L + (n <= 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R));
    const y = (v) => H - B - (v / max) * (H - B - T);
    let svg = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of messages with hopeful versus worried language by month">`;
    [0, max / 2, max].forEach((v) => (svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v * 100)}%</text>`));
    const line = (key, color) => `<path d="${rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[key]).toFixed(1)}`).join('')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    svg += line('hope', 'var(--series-3)') + line('worry', 'var(--series-2)');
    if (n) {
      const last = rows[n - 1];
      let yh = y(last.hope), yw = y(last.worry);
      if (Math.abs(yh - yw) < 14) { if (yh < yw) { yh -= 7; yw += 7; } else { yh += 7; yw -= 7; } }
      svg += `<text x="${x(n - 1) + 10}" y="${yh + 4}" class="lbl">Hope</text><text x="${x(n - 1) + 10}" y="${yw + 4}" class="lbl">Worry</text>`;
    }
    rows.forEach((r, i) => {
      svg += `<circle cx="${x(i)}" cy="${y(r.hope)}" r="3.5" fill="var(--series-3)" stroke="var(--surface)" stroke-width="2"/><circle cx="${x(i)}" cy="${y(r.worry)}" r="3.5" fill="var(--series-2)" stroke="var(--surface)" stroke-width="2"/>`;
      if (n <= 6 || i % 2 === 0 || i === n - 1) svg += `<text x="${x(i)}" y="${H - 7}" text-anchor="middle">${monthShort(r.k)}</text>`;
      const w = n > 1 ? (W - L - R) / (n - 1) : W - L - R;
      svg += `<rect class="hit" data-go="#/month/${r.k}" role="link" tabindex="0" aria-label="Open ${monthLong(r.k)}" ${tipAttr(`<b>${monthLong(r.k)} ${r.k.slice(0, 4)}</b><div class="row"><span><i style="background:var(--series-3)"></i>Hopeful</span><span>${pct(r.hope)}</span></div><div class="row"><span><i style="background:var(--series-2)"></i>Worried</span><span>${pct(r.worry)}</span></div>`)} x="${x(i) - w / 2}" y="${T}" width="${w}" height="${H - B - T}"/>`;
    });
    svg += '</svg>';
    const host = $('#moodChart');
    host.innerHTML = svg + '<div class="legend small"><span><i style="background:var(--series-3)"></i>Hopeful language</span><span><i style="background:var(--series-2)"></i>Worried language</span></div>';
    bindTips(host);
    wireGo(host);
  }

  // ---------------- Chapters ----------------
  function screenChapters() {
    const ch = state.R.growth.chapters;
    return `${head('book', 'gold', 'Your year in chapters', 'One chapter per month', 'Tap a card to flip it and see what that month held. Open a month for its full story.')}
      <div class="flips">${ch.map(flipCard).join('')}</div>
      ${pager('chapters')}`;
  }
  function flipCard(c, i) {
    const t = topicOf(c.topic);
    const tone = TOPIC_TONE[c.topic] || 'gold';
    return `<div class="flip" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(monthLong(c.key))}: flip card">
      <div class="flip-inner">
        <div class="face front tone-bg-${tone}">
          <span class="ch-num">Chapter ${i + 1}</span>
          <span class="ch-month">${esc(monthLong(c.key))}</span>
          <span class="ch-year">${esc(c.year)}</span>
          <span class="ch-topic">${topicIcon(c.topic)}${esc(t.label)}</span>
          <span class="ch-title">${c.title ? '“' + esc(c.title) + '”' : ''}</span>
          <span class="ch-meta">${fmtHours(c.minutes)} · ${c.count} conversations</span>
          <span class="ch-hint">${icon('refresh')}Tap to flip</span>
        </div>
        <div class="face face-back">
          <span class="ch-back-month">${esc(monthLong(c.key))}</span>
          <ul>${c.convs.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <div class="mini-mood"><span><i class="dot sage"></i>Hope ${pct(c.hope)}</span><span><i class="dot rose"></i>Worry ${pct(c.worry)}</span></div>
          ${c.words.length ? `<div class="mini-words">${c.words.slice(0, 4).map((w) => `<span>${esc(w.w)}</span>`).join('')}</div>` : ''}
          <a class="btn btn-small" href="#/month/${c.key}">Open ${esc(monthShort(c.key))} ${icon('arrowR')}</a>
        </div>
      </div></div>`;
  }
  afterRender.chapters = () => {
    $$('.flip').forEach((f) => {
      const toggle = () => {
        f.classList.toggle('flipped');
        f.setAttribute('aria-pressed', String(f.classList.contains('flipped')));
      };
      f.addEventListener('click', (e) => {
        if (e.target.closest('a')) return;
        toggle();
      });
      f.addEventListener('keydown', (e) => {
        if (e.target !== f) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });
    });
  };

  // ---------------- Becoming ----------------
  const TRAIT_ICON = { 'A multiplier': 'people', Steadier: 'leaf', Decisive: 'bolt', Warm: 'heart', Curious: 'question', Exacting: 'target' };
  function screenBecoming() {
    const b = state.R.becoming;
    const sentence = storageGet('reflect.becomingSentence', '');
    return `${head('user', 'accent', "Who you're becoming", esc(b.name), '')}
      ${card(`<div class="narr">${b.narrative.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`, 'becoming')}
      <h2 class="section-label">The traits that showed up</h2>
      <div class="trait-grid">${b.traits
        .map((t) => {
          const topic = A.TOPICS.find((x) => x.trait === t.name);
          return `<div class="trait">${tileIcon(topic ? TOPIC_ICON[topic.id] : TRAIT_ICON[t.name] || 'user', topic ? TOPIC_TONE[topic.id] : 'accent')}<div><b>${esc(t.name)}</b><span>${esc(t.why)}</span></div></div>`;
        })
        .join('')}</div>
      <div class="grid-2">
        ${card(`${cardTitle('quote', `Where it shows: ${esc(b.core.label.toLowerCase())}`)}${quotes({ topic: b.core.id, half: 'late' }, 3)}`)}
        ${card(`${cardTitle('pen', 'Say it in your own words')}<p class="muted">Write one sentence describing the person you're becoming. Put it somewhere you'll see it.</p>
          <textarea class="answer" id="becomingSentence" rows="3" placeholder="I'm becoming someone who…">${esc(sentence)}</textarea>
          <p class="signoff">proud of you ${heart()}</p>`)}
      </div>
      ${pager('becoming')}`;
  }
  afterRender.becoming = () => {
    const ta = $('#becomingSentence');
    ta.addEventListener('input', () => storageSet('reflect.becomingSentence', ta.value));
  };

  // ---------------- Habits (try it this week) ----------------
  const habitState = () => storageGet('reflect.habits', {});
  function habitProgress(h) {
    if (!h) return { label: 'Not started', done: 0, state: 'new' };
    const done = h.days.filter(Boolean).length;
    if (done >= 7) return { label: 'Completed all 7 days', done, state: 'done' };
    const day = Math.min(7, Math.floor((Date.now() - new Date(h.start).getTime()) / 864e5) + 1);
    return { label: `Day ${day} of 7 · ${done} checked in`, done, state: 'active' };
  }
  function screenHabits() {
    const hs = habitState();
    return `${head('check', 'sage', 'Small experiments', 'Try it this week', 'Each one comes from your own patterns. Open one to start a 7-day experiment: set it up, check in each day, and see how it went.')}
      <div class="habit-grid">${state.R.wins
        .map((w) => {
          const pr = habitProgress(hs[w.id]);
          return `<a class="habit ${pr.state}" href="#/habit/${w.id}">
            <div class="habit-top">${tileIcon(pr.state === 'done' ? 'check' : 'leaf', pr.state === 'new' ? 'gold' : 'sage')}<span class="pill">${icon('clock')}${esc(w.time)}</span></div>
            <h3>${esc(w.title)}</h3><p class="muted">${esc(w.why)}</p>
            <div class="week">${Array.from({ length: 7 }, (_, d) => `<i class="${hs[w.id] && hs[w.id].days[d] ? 'on' : ''}"></i>`).join('')}</div>
            <span class="habit-status">${pr.state === 'new' ? `Start this experiment ${icon('arrowR')}` : esc(pr.label)}</span></a>`;
        })
        .join('')}</div>
      ${pager('habits')}`;
  }

  function screenHabit(id) {
    const w = state.R.wins.find((x) => x.id === id);
    if (!w) return screenHabits();
    const h = habitState()[id];
    const pr = habitProgress(h);
    const start = h ? new Date(h.start) : null;
    const dayDate = (d) => new Date(start.getTime() + d * 864e5).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    return `${head('check', 'sage', `Experiment · ${w.time}`, esc(w.title), esc(w.why), { href: '#/habits', label: 'Try it this week' })}
      ${card(`${cardTitle('info', 'How it works')}<p class="lead">${esc(w.how)}</p>
        ${w.steps.length ? `<h3 class="mini-h">Set it up</h3><div class="checks">${w.steps.map((s, i) => `<label class="check"><input type="checkbox" data-setup="${i}" ${h && h.setup && h.setup[i] ? 'checked' : ''} ${h ? '' : 'disabled'}/><span>${esc(s)}</span></label>`).join('')}</div>` : ''}`)}
      ${h
        ? card(`${cardTitle('calendar', 'Your 7 days', `<span class="pill ${pr.state}">${esc(pr.label)}</span>`)}
          <div class="progress"><i style="width:${((pr.done / 7) * 100).toFixed(0)}%"></i></div>
          <div class="days">${h.days
            .map((on, d) => `<div class="day ${on ? 'on' : ''}">
              <button class="day-btn" data-day="${d}" aria-pressed="${on}" ${d > todayIndex(h) ? 'disabled title="Not yet"' : ''}>${on ? icon('check') : `<span>${d + 1}</span>`}</button>
              <span class="day-date">${esc(dayDate(d))}</span></div>`)
            .join('')}</div>
          <h3 class="mini-h">Daily check-in: ${esc(w.checkin)}</h3>
          <textarea class="answer" id="habitNote" rows="3" placeholder="A line about today. It stays in this browser.">${esc((h.notes || {})[todayIndex(h)] || '')}</textarea>
          <div class="row-btns">
            <button class="btn btn-ghost" data-action="ics">${icon('bell')}Add daily reminders to my calendar</button>
            <button class="btn btn-ghost" data-action="reset-habit">${icon('refresh')}Restart</button>
          </div>
          ${pr.state === 'done' ? `<div class="done-note">${heart()}<p>You finished all 7 days. Keep it if it helped. Drop it if it didn't. Either way you learned something about yourself.</p></div>` : ''}`, 'tracker')
        : card(`<div class="start">${tileIcon('play', 'sage')}<div><h2>Ready to try it?</h2><p class="muted">Starting creates a 7-day tracker in this browser. Check in once a day, and add a reminder to your calendar if you'd like.</p></div><button class="btn btn-primary" data-action="start-habit">${icon('play')}Start my 7 days</button></div>`, 'tracker')}
      ${w.qf ? card(`${cardTitle('quote', 'Why this one is for you')}${quotes(w.qf, 3)}`) : ''}`;
  }
  const todayIndex = (h) => Math.max(0, Math.min(6, Math.floor((Date.now() - new Date(h.start).getTime()) / 864e5)));
  afterRender.habit = (id) => {
    const all = habitState();
    const save = () => storageSet('reflect.habits', all);
    const btn = $('[data-action="start-habit"]');
    if (btn) btn.addEventListener('click', () => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      all[id] = { start: d.toISOString(), days: Array(7).fill(false), notes: {}, setup: [] };
      save();
      rerender();
    });
    const h = all[id];
    if (!h) return;
    $$('.day-btn').forEach((b) => b.addEventListener('click', () => {
      const d = Number(b.dataset.day);
      h.days[d] = !h.days[d];
      save();
      rerender();
    }));
    $$('[data-setup]').forEach((cb) => cb.addEventListener('change', () => {
      h.setup = h.setup || [];
      h.setup[Number(cb.dataset.setup)] = cb.checked;
      save();
    }));
    const note = $('#habitNote');
    note.addEventListener('input', () => {
      h.notes = h.notes || {};
      h.notes[todayIndex(h)] = note.value;
      save();
    });
    $('[data-action="reset-habit"]').addEventListener('click', () => {
      delete all[id];
      save();
      rerender();
    });
    $('[data-action="ics"]').addEventListener('click', () => {
      const w = state.R.wins.find((x) => x.id === id);
      const s = new Date(h.start);
      const pad = (n) => String(n).padStart(2, '0');
      const dt = `${s.getFullYear()}${pad(s.getMonth() + 1)}${pad(s.getDate())}T090000`;
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Reflect//EN', 'BEGIN:VEVENT', `UID:${id}-${dt}@reflect`, `DTSTAMP:${dt}`, `DTSTART:${dt}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY;COUNT=7',
        `SUMMARY:${w.title.replace(/[,;]/g, ' ')}`, `DESCRIPTION:${w.checkin.replace(/[,;]/g, ' ')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      downloadText('reflect-' + id + '.ics', ics, 'text/calendar');
    });
  };

  function downloadText(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------------- Next year ----------------
  const QUARTERS = ['Jan to Mar', 'Apr to Jun', 'Jul to Sep', 'Oct to Dec'];
  function screenNextYear() {
    const R = state.R;
    const ms = storageGet('reflect.areas', {});
    return `${head('flag', 'denim', 'Next year', 'Three areas to work on', 'One to build on, one to rebalance, and one stretch. Each opens into a full plan with quarterly milestones you can check off.')}
      <div class="area-grid">${R.focus
        .map((f, i) => {
          const done = f.quarters.filter((_, q) => ms[i + '-' + q]).length;
          return `<a class="area" href="#/area/${i}">
            <div class="area-top">${tileIcon(f.topic ? TOPIC_ICON[f.topic.id] : 'bolt', ['sage', 'denim', 'accent'][i])}<span class="pill">${esc(f.kind)}</span></div>
            <h3>${esc(f.title)}</h3><p>${esc(f.why)}</p>
            <p class="evidence">${icon('info')}${esc(f.evidence)}</p>
            <ol class="q-strip">${f.quarters.map((q, j) => `<li class="${ms[i + '-' + j] ? 'on' : ''}"><b>Q${j + 1}</b><span>${esc(q)}</span></li>`).join('')}</ol>
            <span class="habit-status">${done}/4 milestones · Open the plan ${icon('arrowR')}</span></a>`;
        })
        .join('')}</div>
      ${card(`${cardTitle('check', 'Your next steps', '<span class="muted small">Saved in this browser</span>')}<div class="progress"><i id="stepProgress"></i></div>
        <div class="steps">${R.steps.map((s) => `<div class="step-col"><h3>${esc(s.when)}</h3>${s.items.map((it) => `<label class="check"><input type="checkbox" data-step="${esc(s.when + '|' + it)}"/><span>${esc(it)}</span></label>`).join('')}</div>`).join('')}</div>`)}
      ${pager('next-year')}`;
  }
  afterRender['next-year'] = () => {
    const saved = storageGet('reflect.steps', {});
    const boxes = $$('[data-step]');
    const update = () => ($('#stepProgress').style.width = (boxes.filter((b) => b.checked).length / boxes.length) * 100 + '%');
    boxes.forEach((b) => {
      b.checked = !!saved[b.dataset.step];
      b.addEventListener('change', () => {
        saved[b.dataset.step] = b.checked;
        storageSet('reflect.steps', saved);
        update();
      });
    });
    update();
  };

  function screenArea(i) {
    const f = state.R.focus[Number(i)];
    if (!f) return screenNextYear();
    const ms = storageGet('reflect.areas', {});
    const qf = f.topic ? { topic: f.topic.id } : f.signal ? { signal: f.signal } : null;
    return `${head(f.topic ? TOPIC_ICON[f.topic.id] : 'bolt', ['sage', 'denim', 'accent'][i], f.kind, esc(f.title), esc(f.why), { href: '#/next-year', label: 'What to work on next year' })}
      <div class="callout">${icon('info')}<span>${esc(f.evidence)}</span></div>
      ${card(`${cardTitle('flag', 'Your plan for the year')}
        <ol class="timeline">${f.quarters
          .map((q, j) => `<li class="${ms[i + '-' + j] ? 'on' : ''}"><label><input type="checkbox" data-ms="${i}-${j}" ${ms[i + '-' + j] ? 'checked' : ''}/><span class="tl-dot">${icon('check')}</span>
            <span class="tl-body"><small>Q${j + 1} · ${QUARTERS[j]}</small><b>${esc(q)}</b></span></label></li>`)
          .join('')}</ol>`)}
      <div class="grid-3">
        ${card(`${cardTitle('target', "How you'll know")}<p>${esc(f.metric)}</p>`)}
        ${card(`${cardTitle('info', 'Watch out for')}<p>${esc(f.risk)}</p>`)}
        ${card(`${cardTitle('play', 'Start this week')}<p>${esc(f.quarters[0])}. Give it 20 minutes before Sunday.</p>`)}
      </div>
      ${qf ? card(`${cardTitle('quote', 'Where this came from, in your words')}${quotes(qf, 3)}`) : ''}
      ${card(`${cardTitle('message', 'A question to carry into the year')}<p class="lead">${esc(f.question)}</p>${answerBox('aq-' + i)}`)}`;
  }
  afterRender.area = () => {
    const ms = storageGet('reflect.areas', {});
    $$('[data-ms]').forEach((cb) => cb.addEventListener('change', () => {
      ms[cb.dataset.ms] = cb.checked;
      storageSet('reflect.areas', ms);
      cb.closest('li').classList.toggle('on', cb.checked);
    }));
  };

  // ---------------- Questions ----------------
  function screenQuestions() {
    const Q = state.R.questions;
    const ans = storageGet('reflect.answers', {});
    const groups = ['Looking back', 'Patterns', 'Growth', 'Looking ahead'].filter((g) => Q.some((q) => q.group === g));
    const answered = Q.filter((q) => (ans[q.id] || '').trim()).length;
    return `${head('message', 'rose', 'Reflect', 'Questions from your year', 'Each question comes from something in your data, and says why it is being asked. Answer the ones that pull at you. Answers stay in this browser.')}
      <div class="q-progress"><div class="progress"><i style="width:${((answered / Q.length) * 100).toFixed(0)}%"></i></div><span class="muted small" id="qCount">${answered} of ${Q.length} answered</span></div>
      ${groups
        .map((g) => `<h2 class="section-label">${esc(g)}</h2><div class="q-list">${Q.filter((q) => q.group === g)
          .map((q) => `<div class="q-card" data-qid="${esc(q.id)}">
            <h3>${esc(q.q)}</h3>
            <p class="because">${icon('info')}${esc(q.because)}</p>
            ${answerBox(q.id, 'Your answer…')}
            <div class="row-btns">
              ${q.qf ? `<button class="link" data-action="toggle-q">${icon('quote')}See what you said</button>` : ''}
              <button class="link" data-action="to-letter">${icon('pen')}Add to my letter</button>
            </div>
            ${q.qf ? `<div class="q-quotes" hidden>${quotes(q.qf, 3)}</div>` : ''}
          </div>`)
          .join('')}</div>`)
        .join('')}
      ${pager('questions')}`;
  }
  afterRender.questions = () => {
    const Q = state.R.questions;
    const count = () => {
      const ans = storageGet('reflect.answers', {});
      const n = Q.filter((q) => (ans[q.id] || '').trim()).length;
      $('#qCount').textContent = `${n} of ${Q.length} answered`;
      $('.q-progress .progress i').style.width = ((n / Q.length) * 100).toFixed(0) + '%';
    };
    $$('.answer').forEach((ta) => ta.addEventListener('input', count));
    $$('[data-action="toggle-q"]').forEach((b) => b.addEventListener('click', () => {
      const box = b.closest('.q-card').querySelector('.q-quotes');
      box.hidden = !box.hidden;
      b.lastChild.textContent = box.hidden ? 'See what you said' : 'Hide what you said';
    }));
    $$('[data-action="to-letter"]').forEach((b) => b.addEventListener('click', () => {
      const cardEl = b.closest('.q-card');
      const q = Q.find((x) => x.id === cardEl.dataset.qid);
      const ans = (storageGet('reflect.answers', {})[q.id] || '').trim();
      const letter = storageGet('reflect.letter', '');
      storageSet('reflect.letter', (letter.trim() ? letter.trimEnd() + '\n\n' : '') + q.q + '\n' + (ans ? ans + '\n' : ''));
      b.lastChild.textContent = 'Added to your letter';
      b.disabled = true;
    }));
  };

  // ---------------- Letter ----------------
  function screenLetter() {
    const R = state.R;
    return `${head('pen', 'gold', 'Your letter', 'A note to next year’s you', 'Write a few lines to the person you will be next December, or start from a prompt. It stays in this browser.')}
      <div class="prompts">${R.prompts.map((p) => `<button class="prompt" data-prompt="${esc(p.q)}">${icon('message')}<span><b>${esc(p.kind)}</b>${esc(p.q)}</span></button>`).join('')}</div>
      ${card(`<textarea class="letter" id="letter" aria-label="Letter to your future self" placeholder="Dear future me, this year I learned…">${esc(storageGet('reflect.letter', ''))}</textarea>
        <div class="row-btns"><button class="btn btn-ghost" data-action="download-letter">${icon('download')}Download as text</button><button class="btn btn-ghost" data-action="print">${icon('printer')}Print or save as PDF</button></div>`, 'letter-card')}
      <div class="closing">${heart('big')}<h2>You've done more growing than you realize.</h2><p>The questions you asked this year are a record of someone figuring things out. Keep asking. You're headed somewhere good.</p></div>
      ${pager('letter')}`;
  }
  afterRender.letter = () => {
    const ta = $('#letter');
    ta.addEventListener('input', () => storageSet('reflect.letter', ta.value));
    $$('.prompt').forEach((btn) => btn.addEventListener('click', () => {
      ta.value = (ta.value.trim() ? ta.value.trimEnd() + '\n\n' : '') + btn.dataset.prompt + '\n';
      storageSet('reflect.letter', ta.value);
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }));
    $('[data-action="download-letter"]').addEventListener('click', () => downloadText('letter-to-next-year.txt', ta.value || ''));
    $('[data-action="print"]').addEventListener('click', () => window.print());
  };

  // ---------------- Common wiring ----------------
  function wireGo(root) {
    $$('[data-go]', root).forEach((el) => {
      const target = el.dataset.go === '1' ? el.getAttribute('href') : el.dataset.go;
      if (el.tagName === 'A') return;
      el.addEventListener('click', () => go(target));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') go(target);
      });
    });
  }
  function setQuotes(on, redraw) {
    state.showQuotes = on;
    storageSet('reflect.showQuotes', on);
    if (redraw !== false) rerender();
  }
  function wireCommon(root) {
    wireGo(root);
    $$('[data-action="show-quotes"]', root).forEach((b) => b.addEventListener('click', () => setQuotes(true)));
    $$('[data-table]', root).forEach((btn) => btn.addEventListener('click', () => {
      const t = document.getElementById(btn.dataset.table);
      t.hidden = !t.hidden;
      btn.textContent = t.hidden ? 'Show as table' : 'Hide table';
    }));
    $$('textarea[data-answer]', root).forEach((ta) => ta.addEventListener('input', () => {
      const ans = storageGet('reflect.answers', {});
      ans[ta.dataset.answer] = ta.value;
      storageSet('reflect.answers', ans);
    }));
    const fb = storageGet('reflect.feedback', {});
    $$('[data-fb]', root).forEach((btn) => btn.addEventListener('click', () => {
      const id = btn.dataset.fb;
      fb[id] = fb[id] === btn.dataset.val ? undefined : btn.dataset.val;
      storageSet('reflect.feedback', fb);
      $$(`[data-fb="${CSS.escape(id)}"]`, root).forEach((b) => b.setAttribute('aria-pressed', String(fb[id] === b.dataset.val)));
      const note = btn.closest('.fb').querySelector('.fb-note');
      note.hidden = fb[id] !== 'no';
    }));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action="restart"]');
    if (!b) return;
    state.R = null;
    state.a = null;
    $('#sidenav').hidden = true;
    $('#periodWrap').hidden = true;
    go('#/');
  });

  // ---------------- Data ----------------
  function compute() {
    state.a = A.analyze(state.dataset, { period: state.period, exclude: state.exclude });
    state.R = I.buildReport(state.a);
  }
  const sel = $('#periodSel');
  sel.addEventListener('change', () => {
    state.period = sel.value;
    compute();
    route();
  });

  function start(ds, isDemo) {
    state.dataset = ds;
    state.isDemo = !!isDemo;
    state.period = 'last12';
    const periods = A.availablePeriods(ds.conversations);
    sel.innerHTML = periods.map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join('');
    compute();
    go('#/overview');
  }

  // ---------------- Upload ----------------
  function showUpload() {
    $('#sidenav').hidden = true;
    $('#periodWrap').hidden = true;
    const main = $('#screen');
    main.innerHTML = `<div class="upload">
      <div class="upload-hero">
        <span class="eyebrow">${icon('lock')}Private year in review</span>
        <h1>See your year through the questions you asked.</h1>
        <p class="sub">Drop in your data export from ChatGPT, Claude, or Gemini. Reflect shows what you thought about most, what your conversations say about you, how you grew, and where you're headed.</p>
        <ul class="feature-list">
          <li>${tileIcon('target', 'gold')}<span><b>Where your mind went</b>Topics, months, and the conversations behind them</span></li>
          <li>${tileIcon('quote', 'rose')}<span><b>In your own words</b>Real lines from your chats as examples</span></li>
          <li>${tileIcon('trend', 'sage')}<span><b>How you grew</b>Your first half of the year next to your second</span></li>
          <li>${tileIcon('flag', 'denim')}<span><b>What's next</b>Experiments, a plan for next year, and questions to reflect on</span></li>
        </ul>
      </div>
      <div class="upload-card card">
        <div class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Choose export files to analyze">
          ${tileIcon('upload', 'accent')}
          <strong>Drop your export files here</strong>
          <span class="muted small">.zip exports, conversations.json, memories.json, MyActivity.json, or .txt memory lists</span>
          <input type="file" id="fileInput" multiple accept=".json,.zip,.txt,.md" hidden />
        </div>
        <ul class="file-list" id="fileList" aria-live="polite"></ul>
        <label class="field-label" for="memoryPaste">Paste your AI's memory <span class="muted small">(optional)</span></label>
        <textarea id="memoryPaste" placeholder="e.g. Is a computer science student. Is training for a 5K. Prefers concise answers…"></textarea>
        <div class="row-btns">
          <button class="btn btn-primary" id="analyzeBtn" disabled>${icon('arrowR')}Build my reflection</button>
          <button class="btn btn-ghost" id="demoBtn">${icon('play')}Try a demo year</button>
        </div>
        <p class="status" id="status" role="status"></p>
        <details class="howto">
          <summary>${icon('info')}How do I get my export?</summary>
          <div class="howto-grid">
            <div><h4>ChatGPT</h4><ol><li>Settings › Data controls</li><li>Export data › Confirm</li><li>Download the .zip from your email</li></ol></div>
            <div><h4>Claude</h4><ol><li>Settings › Privacy</li><li>Export data</li><li>Download the .zip from your email</li></ol></div>
            <div><h4>Gemini</h4><ol><li>takeout.google.com</li><li>My Activity › Gemini Apps, JSON</li><li>Drop MyActivity.json here</li></ol></div>
          </div>
        </details>
      </div>
    </div>
    <footer class="foot">Made with ${heart()} in Charlotte, NC. Reflect reads your files locally and never sends them anywhere. Insights are estimates from patterns in your language, meant to prompt reflection, not to diagnose anything.</footer>`;
    wireUpload();
  }

  function wireUpload() {
    const dropzone = $('#dropzone');
    const fileInput = $('#fileInput');
    const analyzeBtn = $('#analyzeBtn');
    const status = $('#status');
    const memoryPaste = $('#memoryPaste');
    const refresh = () => (analyzeBtn.disabled = !(state.files.length || memoryPaste.value.trim().length > 10));
    const listFiles = () => {
      $('#fileList').innerHTML = state.files.map((f) => `<li>${icon('book')}<span>${esc(f.name)}</span><span class="muted small">${(f.size / 1024 / 1024).toFixed(1)} MB</span></li>`).join('');
      refresh();
    };
    const addFiles = (list) => {
      Array.from(list).forEach((f) => {
        if (!state.files.some((x) => x.name === f.name && x.size === f.size)) state.files.push(f);
      });
      listFiles();
    };
    listFiles();
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', () => addFiles(fileInput.files));
    ['dragenter', 'dragover'].forEach((ev) => dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('drag');
    }));
    ['dragleave', 'drop'].forEach((ev) => dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag');
    }));
    dropzone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
    memoryPaste.addEventListener('input', refresh);
    analyzeBtn.addEventListener('click', async () => {
      analyzeBtn.disabled = true;
      status.textContent = 'Reading your files locally…';
      try {
        const ds = await P.parseFiles(state.files);
        if (memoryPaste.value.trim()) ds.memories.push(...P.parseMemory(memoryPaste.value, 'Pasted memory'));
        $('#fileList').innerHTML = ds.report
          .map((r) => `<li>${icon(r.kind === 'error' || r.kind === 'unknown' ? 'x' : 'check')}<span>${esc(r.file)}</span><span class="${r.kind === 'error' || r.kind === 'unknown' ? 'bad' : 'ok'} small">${esc(r.error || r.kind)}${r.count ? ' · ' + fmtNum(r.count) : ''}</span></li>`)
          .join('');
        if (!ds.conversations.length) {
          status.textContent = 'No conversations found yet. Add a conversations.json, MyActivity.json, or the full .zip export.';
          analyzeBtn.disabled = false;
          return;
        }
        status.textContent = '';
        start(ds);
      } catch (err) {
        status.textContent = 'Something went wrong: ' + err.message;
        analyzeBtn.disabled = false;
      }
    });
    $('#demoBtn').addEventListener('click', () => start(window.ReflectSample.demoDataset(), true));
  }

  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }

  void sectionHead;
  route();
})();
