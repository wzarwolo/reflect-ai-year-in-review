/*
 * Reflect — UI
 * Upload handling, report rendering, hand-built SVG charts with hover tooltips.
 */
(function () {
  'use strict';
  const P = window.ReflectParsers;
  const A = window.ReflectAnalyzer;
  const I = window.ReflectInsights;

  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtHours = (min) => (min >= 60 ? (min / 60).toFixed(min >= 600 ? 0 : 1) + 'h' : Math.round(min) + 'm');
  const fmtNum = (n) => Math.round(n).toLocaleString();
  const pct = (x) => Math.round(x * 100) + '%';

  const state = { files: [], dataset: null, period: 'last12', exclude: [], guessFirst: true };

  // ---------------- Upload ----------------
  const dropzone = $('#dropzone');
  const fileInput = $('#fileInput');
  const analyzeBtn = $('#analyzeBtn');
  const status = $('#status');
  const memoryPaste = $('#memoryPaste');

  function refreshUploadState() {
    analyzeBtn.disabled = !(state.files.length || memoryPaste.value.trim().length > 10);
  }

  function addFiles(list) {
    Array.from(list).forEach((f) => {
      if (!state.files.some((x) => x.name === f.name && x.size === f.size)) state.files.push(f);
    });
    $('#fileList').innerHTML = state.files
      .map((f) => `<li><span>${esc(f.name)}</span><span class="status">${(f.size / 1024 / 1024).toFixed(1)} MB</span></li>`)
      .join('');
    refreshUploadState();
  }

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', () => addFiles(fileInput.files));
  ['dragenter', 'dragover'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('drag');
    })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag');
    })
  );
  dropzone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
  memoryPaste.addEventListener('input', refreshUploadState);

  analyzeBtn.addEventListener('click', async () => {
    analyzeBtn.disabled = true;
    status.textContent = 'Reading your files locally…';
    try {
      const ds = await P.parseFiles(state.files);
      if (memoryPaste.value.trim()) ds.memories.push(...P.parseMemory(memoryPaste.value, 'Pasted memory'));
      $('#fileList').innerHTML = ds.report
        .map((r) => `<li><span>${esc(r.file)}</span><span class="${r.kind === 'error' || r.kind === 'unknown' ? 'bad' : 'ok'}">${esc(r.error || r.kind)}${r.count ? ' · ' + fmtNum(r.count) : ''}</span></li>`)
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

  function start(ds, isDemo) {
    state.dataset = ds;
    state.isDemo = !!isDemo;
    state.period = 'last12';
    render();
    $('#upload').hidden = true;
    $('#report').hidden = false;
    window.scrollTo({ top: 0 });
  }

  // ---------------- Tooltip ----------------
  const tip = $('#tooltip');
  function showTip(html, e) {
    tip.innerHTML = html;
    tip.classList.add('show');
    moveTip(e);
  }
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
  window.addEventListener('scroll', hideTip, { passive: true });
  function bindTip(el, htmlFn) {
    el.addEventListener('mouseenter', (e) => showTip(htmlFn(), e));
    el.addEventListener('mousemove', moveTip);
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('focus', () => {
      const r = el.getBoundingClientRect();
      showTip(htmlFn(), { clientX: r.left + r.width / 2, clientY: r.top });
    });
    el.addEventListener('blur', hideTip);
  }

  // ---------------- Icons ----------------
  const ICONS = {
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a5 5 0 0 1 4.5 6"/>',
    heart: '<path d="M12 20s-7-4.5-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
    thread: '<path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><circle cx="4" cy="18" r="1.5"/><circle cx="20" cy="18" r="1.5"/>',
    flame: '<path d="M12 22c4 0 7-2.8 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4.2 3 7 7 7z"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5v.01"/>',
    mirror: '<ellipse cx="12" cy="10" rx="6" ry="7.5"/><path d="M12 17.5V22M9 22h6"/><path d="M9.5 7.5l3-2"/>',
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.sparkle}</svg>`;

  // ---------------- Render ----------------
  function render() {
    const analysis = A.analyze(state.dataset, { period: state.period, exclude: state.exclude });
    const R = I.buildReport(analysis);
    const a = analysis;
    const periods = A.availablePeriods(state.dataset.conversations);
    const top = a.topics.find((t) => t.id !== 'other') || a.topics[0];
    const sources = Object.keys(a.totals.sources).join(' + ');
    const range = a.months.length ? `${I.monthName(a.months[0])} ${a.months[0].slice(0, 4)} – ${I.monthName(a.months[a.months.length - 1])} ${a.months[a.months.length - 1].slice(0, 4)}` : '';

    const el = $('#report');
    el.innerHTML = `
      <div class="report-head no-print">
        <button class="link-btn" id="backBtn">← Use different files</button>
        <label>
          <span class="sr-only">Time period</span>
          <select id="periodSel">${periods.map((p) => `<option value="${p.id}" ${p.id === state.period ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select>
        </label>
      </div>


      <div class="opening reveal">
        <span class="hello">hi, you</span>
        <span class="eyebrow">${state.isDemo ? 'Demo · ' : ''}${esc(range)} · ${esc(sources)}</span>
        <h1>A year of questions, and what they say <em>about you</em>.</h1>
        <p>Each message you sent was something you were working through. Here's what those messages show, and where they're pointing you next.</p>
      </div>

      <nav class="highlights reveal no-print" aria-label="Jump to a section">${HIGHLIGHTS.map(highlight).join('')}</nav>

      <div class="stats reveal">
        ${stat(fmtNum(a.totals.conversations), 'conversations')}
        ${stat(fmtNum(a.totals.userMessages), 'messages you wrote')}
        ${stat(Math.round(a.totals.minutes / 60) + 'h', 'estimated thinking time')}
        ${stat(fmtNum(a.totals.userWords), 'words, about ' + Math.max(1, Math.round(a.totals.userWords / 275)) + ' book pages')}
        ${stat(fmtNum(a.totals.activeDays), 'days you showed up')}
      </div>

      <div class="trust reveal">
        <div class="trust-row">
          <span class="trust-item"><b>Read</b> your ${fmtNum(a.totals.userMessages)} messages and their timestamps, in this browser only</span>
          <span class="trust-item"><b>Never</b> uploaded, stored on a server, or shared</span>
          <span class="trust-item"><b>Not</b> a therapist. These are patterns to reflect on, not diagnoses. You know you best.</span>
        </div>
        <div class="trust-controls no-print">
          <label class="switch"><input type="checkbox" id="guessToggle" ${state.guessFirst ? 'checked' : ''} /><span>Guess before I look</span></label>
          <details class="boundaries">
            <summary>Leave a topic out${state.exclude.length ? ` (${state.exclude.length})` : ''}</summary>
            <p>Some things are yours alone. Pick any topic to leave it out of this reflection. Nothing is deleted from your files.</p>
            <div class="chips">${A.TOPICS.filter((t) => t.id !== 'other').map((t) => `<label class="chip"><input type="checkbox" data-exclude="${t.id}" ${state.exclude.includes(t.id) ? 'checked' : ''}/><span>${esc(t.label)}</span></label>`).join('')}</div>
            ${a.totals.excluded ? `<p class="status">${a.totals.excluded} conversations left out.</p>` : ''}
          </details>
        </div>
      </div>

      ${block('where', 'Where your mind went', `You spent the most time on <strong>${esc(top.label.toLowerCase())}</strong>.`, 'Ranked by estimated active time: how long it takes to write your messages and read the replies. Click a topic to see the conversations behind it.', `
        <div class="panel">
          <div class="topic-chart" id="topicChart"></div>
          <div class="topic-detail" id="topicDetail"></div>
          <p class="chart-note">Topics come from the words you used, not the AI's replies. A conversation can count toward more than one topic.</p>
        </div>`)}

      ${block('rhythm', 'Your year, month by month', 'How your attention shifted.', 'The top four themes, plus everything else, in estimated hours per month.', `
        <div class="panel">
          <div class="chart-tools"><div class="legend" id="monthLegend"></div><button class="link-btn no-print" data-table="monthTable">Show as table</button></div>
          <div id="monthChart"></div>
          <div id="monthTable" hidden></div>
        </div>`)}

      ${block('noticed', 'What your AI picked up on', 'Things you may not have noticed about yourself.', 'Patterns in when you reach out, how you phrase things, and what you keep coming back to.', `
        <div class="grid-3">${R.patterns.map(insightCard).join('')}</div>
        ${wordsPanel(a.words)}
        <div class="panel" style="margin-top:16px">
          <div class="chart-tools"><strong>Your thinking clock</strong><span class="status">messages by hour of day</span></div>
          <div id="hourChart"></div>
        </div>`)}

      ${block('growth', 'How you\'ve grown', 'You\'re not the same person who started this year.', 'Comparing the first half of the period with the second half.', `
        <div class="grid-3">${R.growth.cards.map(growthCard).join('')}</div>
        <div class="grid-2" style="margin-top:16px">
          <div class="panel">
            <div class="chart-tools"><strong>Worry vs. hope, month by month</strong><button class="link-btn no-print" data-table="moodTable">Show as table</button></div>
            <div class="legend"><span><i style="background:var(--series-1)"></i>Hopeful language</span><span><i style="background:var(--series-2)"></i>Worried language</span></div>
            <div id="moodChart"></div>
            <div id="moodTable" hidden></div>
          </div>
          <div class="panel">
            <strong>What grew, what made room</strong>
            <div class="shift-list">${shiftRows(R.growth.shifts)}</div>
          </div>
        </div>
        ${thenNowPanel(R.growth.thenNow)}
        <h3 class="chapters-title">Your year in <em>chapters</em></h3>
        <p class="chapters-sub">One snapshot per month: the conversation you spent the most time on.</p>
        <div class="timeline">${R.growth.chapters.map(chapterCard).join('')}</div>`)}
      ${R.support ? `<aside class="support support-wrap reveal" role="note"><span class="heart">&lt;3</span><p>${esc(R.support)}</p></aside>` : ''}

      <section class="block reveal" id="becoming">
        <div class="becoming">
          <span class="eyebrow">Who you're becoming</span>
          <span class="script-note">your era, loading…</span>
          <h2>${esc(R.becoming.name)}</h2>
          <div class="narr">${R.becoming.narrative.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
          <div class="traits">${R.becoming.traits.map((t) => `<div class="trait"><b>${esc(t.name)}</b><span>${esc(t.why)}</span></div>`).join('')}</div>
          <div class="signature">proud of you <span class="heart">&lt;3</span></div>
        </div>
      </section>

      ${block('wins', 'Quick wins for a better daily life', 'Small changes that could make a real difference.', 'Picked from your own patterns. Treat each one as a one-week experiment, not a rule. Tap the ones you want to try.', `
        <div class="grid-3">${R.wins.map(winCard).join('')}</div>`)}

      ${block('focus', 'What to work on next year', 'Three areas, each with a plan for every quarter.', 'One to build on, one to rebalance, and one stretch goal.', `
        <div class="grid-3">${R.focus.map(focusCard).join('')}</div>`)}

      ${block('steps', 'Your next steps', 'Start small, starting this week.', 'Check items off as you go. Your progress is saved in this browser only.', `
        <div class="progress" aria-hidden="true"><i id="stepProgress"></i></div>
        <div class="steps">${R.steps.map(stepCol).join('')}</div>`)}

      ${block('letter', 'A note to next year\'s you', 'What do you want to remember?', 'Write a few lines to the person you\'ll be next December, or start from a prompt. It stays in this browser.', `
        <div class="prompts no-print">${R.prompts.map((p) => `<button class="prompt" data-prompt="${esc(p.q)}"><b>${esc(p.kind)}</b>${esc(p.q)}</button>`).join('')}</div>
        <div class="letter"><textarea id="letter" aria-label="Letter to your future self" placeholder="Dear future me, this year I learned…"></textarea></div>`)}

      <div class="closing reveal">
        <h2>You've done more growing than <em>you realize</em>.</h2>
        <p>The questions you asked this year are a record of someone figuring things out. Keep asking. You're headed somewhere good.</p>
        <button class="btn btn-primary no-print" id="printBtn">Save as PDF</button>
      </div>
    `;

    renderTopics(a);
    renderMonthly(a);
    renderHours(a);
    renderMood(a);
    wireSteps();
    wireLetter();
    wireReflect();
    wireTables();
    $('#periodSel').addEventListener('change', (e) => {
      state.period = e.target.value;
      render();
    });
    $('#backBtn').addEventListener('click', () => {
      $('#report').hidden = true;
      $('#upload').hidden = false;
      analyzeBtn.disabled = false;
      refreshUploadState();
    });
    $('#printBtn').addEventListener('click', () => window.print());
    reveal();
  }

  const stat = (num, lbl) => `<div class="stat"><div class="num">${esc(num)}</div><div class="lbl">${esc(lbl)}</div></div>`;

  function block(id, eyebrow, title, sub, body) {
    return `<section class="block reveal" id="${id}">
      <div class="block-head"><span class="eyebrow">${esc(eyebrow)}</span><h2>${title}</h2><p>${esc(sub)}</p></div>
      ${body}
    </section>`;
  }

  function insightCard(p) {
    const guess = state.guessFirst && p.guess;
    return `<article class="insight ${guess ? 'is-hidden' : ''}" data-insight="${esc(p.id)}">
      ${guess ? `<div class="guess"><span class="script-note">guess first</span><p>${esc(p.guess)}</p><button class="btn btn-ghost reveal-btn">Reveal what I noticed</button></div>` : ''}
      <div class="insight-body">
        <div class="insight-top"><div class="ico"><span>${icon(p.icon)}</span></div><div class="metric"><b>${esc(p.stat)}</b><span>${esc(p.statLabel)}</span></div></div>
        <h3>${esc(p.title)}</h3><p>${esc(p.body)}</p>
        ${p.question ? `<p class="sit-with"><span>sit with this</span>${esc(p.question)}</p>` : ''}
        ${feedbackRow(p.id, p.evidence)}
      </div></article>`;
  }

  // "Why this?" shows the counts behind an insight; "Not quite" lets you overrule it.
  // EchoJournal survey: 54% worried AI would misread them, and 72% wanted its limits stated clearly.
  function feedbackRow(id, evidence) {
    return `<div class="fb no-print">
      ${evidence ? `<details class="why-this"><summary>Why this?</summary><p>${esc(evidence)}</p><p class="status">Counted from your own words. Tone, humor and context can fool it.</p></details>` : ''}
      <div class="fb-btns" role="group" aria-label="Does this fit you?">
        <button class="fb-btn" data-fb="${esc(id)}" data-val="yes">Sounds like me</button>
        <button class="fb-btn" data-fb="${esc(id)}" data-val="no">Not quite</button>
      </div>
      <p class="fb-note" hidden>Got it. You know yourself better than any pattern does.</p>
    </div>`;
  }

  function wordsPanel(w) {
    if (!w || !w.top.length) return '';
    const max = w.top[0].n;
    return `<div class="panel words" style="margin-top:16px">
      <div class="chart-tools"><strong>Words you kept coming back to</strong><span class="status">conversations that used each word</span></div>
      <div class="word-cloud">${w.top.map((x) => `<span class="word" style="--s:${(0.85 + 0.75 * (x.n / max)).toFixed(2)}">${esc(x.w)}<i>${x.n}</i></span>`).join('')}</div>
    </div>`;
  }

  function thenNowPanel(t) {
    if (!t || (!t.then.length && !t.now.length)) return '';
    const list = (items) => items.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="status">Not enough here yet.</li>';
    const words = (items, cls) => items.slice(0, 6).map((x) => `<span class="${cls}">${esc(x.w)}</span>`).join('');
    return `<div class="then-now" style="margin-top:16px">
      <div class="panel"><span class="eyebrow">Then · ${esc(t.thenLabel)}</span><h3>What was on your mind</h3><ul>${list(t.then)}</ul>
        ${t.fading.length ? `<div class="wordrow"><small>words you used less</small>${words(t.fading, 'w-fade')}</div>` : ''}</div>
      <div class="then-arrow" aria-hidden="true">→</div>
      <div class="panel now"><span class="eyebrow">Now · ${esc(t.nowLabel)}</span><h3>What's on it now</h3><ul>${list(t.now)}</ul>
        ${t.rising.length ? `<div class="wordrow"><small>new in your vocabulary</small>${words(t.rising, 'w-rise')}</div>` : ''}</div>
    </div>`;
  }

  function growthCard(c) {
    return `<article class="growth-card ${c.kind === 'care' ? 'care' : ''}">
      <div class="beforeafter">${c.before ? `<span class="before">${esc(c.before)}</span><span class="arrow">→</span>` : ''}<span class="after">${esc(c.after)}</span></div>
      <div class="beforeafter-unit">${esc(c.unit)}</div>
      <h3>${esc(c.title)}</h3><p>${esc(c.body)}</p>
      ${c.question ? `<p class="sit-with"><span>sit with this</span>${esc(c.question)}</p>` : ''}</article>`;
  }

  function shiftRows(s) {
    const rows = [];
    s.rising.slice(0, 4).forEach((x) => rows.push(`<div class="shift"><span>${esc(x.topic.label)}</span><b class="up">${pct(x.early)} → ${pct(x.late)} ↑</b></div>`));
    s.fading.slice(0, 3).forEach((x) => rows.push(`<div class="shift"><span>${esc(x.topic.label)}</span><b class="down">${pct(x.early)} → ${pct(x.late)}</b></div>`));
    return rows.join('') || '<p class="status">Your focus stayed remarkably steady all year.</p>';
  }

  const TONES = {
    career: ['#3d6db5', '#2b4f86'], school: ['#2a9278', '#3d6db5'], tech: ['#3d6db5', '#2a9278'],
    health: ['#2a9278', '#e3a72a'], mind: ['#9fb6e0', '#3d6db5'], relationships: ['#e9a3a0', '#d4622a'],
    money: ['#2a9278', '#2b5f4c'], creativity: ['#e9a3a0', '#b3322b'], travel: ['#e3a72a', '#3d6db5'],
    style: ['#b3322b', '#e9a3a0'], food: ['#e3a72a', '#b3322b'], home: ['#c8a27a', '#8a5a3c'],
    leadership: ['#e3a72a', '#d4622a'], purpose: ['#d4622a', '#7a3214'], other: ['#c8a27a', '#d4622a'],
  };

  function chapterCard(c) {
    const t = A.TOPIC_BY_ID[c.topic] || A.TOPIC_BY_ID.other;
    const [c1, c2] = TONES[c.topic] || TONES.other;
    return `<figure class="polaroid" style="--c1:${c1};--c2:${c2};margin:0">
      <span class="pin" aria-hidden="true"></span>
      <div class="photo"><span class="y">${esc(c.year)}</span><span class="m">${esc(I.monthName(c.key))}</span></div>
      <figcaption><div class="cap">${esc(c.title)}</div><div class="tp">mostly ${esc(t.label.toLowerCase())} · ${fmtHours(c.minutes)}</div></figcaption>
    </figure>`;
  }

  const HIGHLIGHTS = [
    { id: 'where', label: 'Mind', icon: 'thread', bg: 'var(--gold-soft)', ink: 'var(--accent-ink)' },
    { id: 'rhythm', label: 'Rhythm', icon: 'calendar', bg: 'var(--denim-soft)', ink: 'var(--denim)' },
    { id: 'noticed', label: 'Noticed', icon: 'mirror', bg: 'var(--sage-soft)', ink: 'var(--sage)' },
    { id: 'growth', label: 'Glow up', icon: 'sun', bg: 'var(--gold-soft)', ink: 'var(--accent-ink)' },
    { id: 'becoming', label: 'Muse', icon: 'sparkle', bg: 'var(--accent-soft)', ink: 'var(--cherry)' },
    { id: 'wins', label: 'Quick wins', icon: 'heart', bg: 'var(--sage-soft)', ink: 'var(--sage)' },
    { id: 'focus', label: 'Next year', icon: 'compass', bg: 'var(--denim-soft)', ink: 'var(--denim)' },
    { id: 'steps', label: 'Steps', icon: 'flame', bg: 'var(--gold-soft)', ink: 'var(--accent-ink)' },
  ];
  const highlight = (h) => `<a class="hl" href="#${h.id}"><span class="ring" style="--hl-bg:${h.bg};--hl-ink:${h.ink}"><span>${icon(h.icon)}</span></span>${esc(h.label)}</a>`;

  function winCard(w) {
    return `<article class="win"><span class="time">${esc(w.time)}</span><h3>${esc(w.title)}</h3><div class="why">${esc(w.why)}</div><p>${esc(w.how)}</p>
      <button class="try-btn no-print" data-try="${esc(w.id)}" aria-pressed="false">Try it this week</button></article>`;
  }

  function focusCard(f) {
    return `<article class="focus"><span class="kind">${esc(f.kind)}</span><h3>${esc(f.title)}</h3><p>${esc(f.why)}</p>
      <ul class="quarters">${f.quarters.map((q, i) => `<li><b>Q${i + 1}</b><span>${esc(q)}</span></li>`).join('')}</ul></article>`;
  }

  function stepCol(s) {
    return `<div class="step-col"><h3>${esc(s.when)}</h3>${s.items
      .map((it) => `<label class="check"><input type="checkbox" data-step="${esc(s.when + '|' + it)}" /><span>${esc(it)}</span></label>`)
      .join('')}</div>`;
  }

  // ---------------- Charts ----------------
  function renderTopics(a) {
    const topics = a.topics.filter((t) => t.minutes > 0).slice(0, 10);
    const max = Math.max(...topics.map((t) => t.minutes), 1);
    const chart = $('#topicChart');
    chart.innerHTML = topics
      .map((t, i) => `<button class="topic-row" data-i="${i}" aria-pressed="${i === 0}">
          <span class="name">${esc(t.label)}</span>
          <span class="track"><span class="bar" style="width:0" data-w="${(t.minutes / max) * 100}"></span></span>
          <span class="val">${fmtHours(t.minutes)} · ${pct(t.share)}</span></button>`)
      .join('');
    requestAnimationFrame(() => chart.querySelectorAll('.bar').forEach((b) => (b.style.width = b.dataset.w + '%')));
    const detail = (t) => {
      const titles = t.titles.slice(0, 5).map((x) => `<li>${esc(x.title)}</li>`).join('');
      $('#topicDetail').innerHTML = `<h3>${esc(t.label)}</h3>
        <div>${fmtHours(t.minutes)} across about ${Math.max(1, Math.round(t.convs))} conversations · ${Math.round(t.wordsPerMsg)} words per message on average</div>
        ${titles ? `<ul>${titles}</ul>` : ''}`;
    };
    chart.querySelectorAll('.topic-row').forEach((row) => {
      const t = topics[Number(row.dataset.i)];
      row.addEventListener('click', () => {
        chart.querySelectorAll('.topic-row').forEach((r) => r.setAttribute('aria-pressed', 'false'));
        row.setAttribute('aria-pressed', 'true');
        detail(t);
      });
      bindTip(row, () => `<b>${esc(t.label)}</b><div class="row"><span>Time</span><span>${fmtHours(t.minutes)}</span></div><div class="row"><span>Share</span><span>${pct(t.share)}</span></div><div class="row"><span>Messages</span><span>${fmtNum(t.messages)}</span></div>`);
    });
    if (topics[0]) detail(topics[0]);
  }

  const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];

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

    const W = 960, H = 300, L = 36, B = 26, T = 10;
    const max = niceMax(Math.max(...rows.map((r) => r.total), 1));
    const n = rows.length || 1;
    const slot = (W - L) / n;
    const bw = Math.min(46, slot * 0.62);
    const y = (v) => H - B - (v / max) * (H - B - T);
    let svg = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated hours per month by topic">`;
    ticks(max).forEach((v) => (svg += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}h</text>`));
    rows.forEach((r, i) => {
      const x = L + i * slot + (slot - bw) / 2;
      let acc = 0;
      r.vals.forEach((v, j) => {
        if (v <= 0) return;
        const y0 = y(acc), y1 = y(acc + v);
        svg += `<rect class="seg" x="${x}" y="${y1}" width="${bw}" height="${Math.max(0, y0 - y1)}" fill="${colors[j]}" rx="${j === r.vals.length - 1 || acc + v >= r.total - 0.01 ? 4 : 0}"/>`;
        acc += v;
      });
      svg += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${I.monthName(r.k).slice(0, 3)}</text>`;
      svg += `<rect class="hit" data-i="${i}" x="${L + i * slot}" y="${T}" width="${slot}" height="${H - B - T}" tabindex="0"/>`;
    });
    svg += '</svg>';
    $('#monthChart').innerHTML = svg;
    $('#monthChart').querySelectorAll('.hit').forEach((h) => {
      const r = rows[Number(h.dataset.i)];
      bindTip(h, () => `<b>${I.monthName(r.k)} ${r.k.slice(0, 4)} · ${r.total.toFixed(1)}h</b>` +
        r.vals.map((v, j) => ({ v, j })).filter((o) => o.v > 0.05).sort((p, q) => q.v - p.v)
          .map((o) => `<div class="row"><span><i style="background:${colors[o.j]}"></i>${esc(names[o.j])}</span><span>${o.v.toFixed(1)}h</span></div>`).join(''));
    });
    $('#monthTable').innerHTML = `<table class="data"><thead><tr><th>Month</th>${names.map((nm) => `<th>${esc(nm)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows
      .map((r) => `<tr><td>${I.monthName(r.k)} ${r.k.slice(0, 4)}</td>${r.vals.map((v) => `<td>${v.toFixed(1)}</td>`).join('')}<td>${r.total.toFixed(1)}</td></tr>`)
      .join('')}</tbody></table>`;
  }

  function renderHours(a) {
    const W = 960, H = 150, L = 8, B = 22, T = 8;
    const max = Math.max(...a.hours, 1);
    const slot = (W - L) / 24;
    const bw = slot * 0.66;
    const total = a.hours.reduce((s, v) => s + v, 0) || 1;
    let svg = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Messages by hour of day">`;
    svg += `<line class="grid" x1="${L}" x2="${W}" y1="${H - B}" y2="${H - B}"/>`;
    a.hours.forEach((v, h) => {
      const bh = (v / max) * (H - B - T);
      const x = L + h * slot + (slot - bw) / 2;
      if (v) svg += `<rect x="${x}" y="${H - B - bh}" width="${bw}" height="${bh}" rx="3" fill="var(--bar)"/>`;
      if (h % 3 === 0) svg += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : h - 12 + 'p'}</text>`;
      svg += `<rect class="hit" data-h="${h}" x="${L + h * slot}" y="${T}" width="${slot}" height="${H - B - T}"/>`;
    });
    svg += '</svg>';
    $('#hourChart').innerHTML = svg;
    $('#hourChart').querySelectorAll('.hit').forEach((el) => {
      const h = Number(el.dataset.h);
      const label = (x) => (x === 0 ? '12 AM' : x < 12 ? x + ' AM' : x === 12 ? '12 PM' : x - 12 + ' PM');
      bindTip(el, () => `<b>${label(h)} – ${label((h + 1) % 24)}</b>${fmtNum(a.hours[h])} messages · ${pct(a.hours[h] / total)}`);
    });
  }

  function renderMood(a) {
    const rows = a.months.map((k) => {
      const m = a.monthly[k];
      const n = m._messages || 1;
      return { k, hope: m._hope / n, worry: m._worry / n };
    });
    const W = 460, H = 220, L = 34, R = 70, B = 24, T = 12;
    const max = Math.max(0.05, ...rows.map((r) => Math.max(r.hope, r.worry))) * 1.1;
    const n = rows.length;
    const x = (i) => L + (n <= 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R));
    const y = (v) => H - B - (v / max) * (H - B - T);
    let svg = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of messages with hopeful versus worried language by month">`;
    [0, max / 2, max].forEach((v) => (svg += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v * 100)}%</text>`));
    const line = (key, color) => {
      const d = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[key]).toFixed(1)}`).join('');
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    };
    svg += line('hope', 'var(--series-1)') + line('worry', 'var(--series-2)');
    if (n) {
      const last = rows[n - 1];
      let yh = y(last.hope), yw = y(last.worry);
      if (Math.abs(yh - yw) < 14) { if (yh < yw) { yh -= 7; yw += 7; } else { yh += 7; yw -= 7; } }
      svg += `<circle cx="${x(n - 1)}" cy="${y(last.hope)}" r="4" fill="var(--series-1)" stroke="var(--surface)" stroke-width="2"/><circle cx="${x(n - 1)}" cy="${y(last.worry)}" r="4" fill="var(--series-2)" stroke="var(--surface)" stroke-width="2"/>`;
      svg += `<text x="${x(n - 1) + 10}" y="${yh + 4}" style="fill:var(--ink-2)">Hope</text><text x="${x(n - 1) + 10}" y="${yw + 4}" style="fill:var(--ink-2)">Worry</text>`;
    }
    rows.forEach((r, i) => {
      if (n <= 6 || i % 2 === 0 || i === n - 1) svg += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${I.monthName(r.k).slice(0, 3)}</text>`;
      const w = n > 1 ? (W - L - R) / (n - 1) : W - L - R;
      svg += `<line class="col-hl" data-c="${i}" x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke="var(--ink-3)" stroke-dasharray="3 3" style="opacity:0"/>`;
      svg += `<rect class="hit" data-i="${i}" x="${x(i) - w / 2}" y="${T}" width="${w}" height="${H - B - T}"/>`;
    });
    svg += '</svg>';
    const host = $('#moodChart');
    host.innerHTML = svg;
    host.querySelectorAll('.hit').forEach((el) => {
      const i = Number(el.dataset.i);
      const r = rows[i];
      const hl = host.querySelector(`.col-hl[data-c="${i}"]`);
      el.addEventListener('mouseenter', () => (hl.style.opacity = 1));
      el.addEventListener('mouseleave', () => (hl.style.opacity = 0));
      bindTip(el, () => `<b>${I.monthName(r.k)} ${r.k.slice(0, 4)}</b><div class="row"><span><i style="background:var(--series-1)"></i>Hopeful</span><span>${pct(r.hope)}</span></div><div class="row"><span><i style="background:var(--series-2)"></i>Worried</span><span>${pct(r.worry)}</span></div>`);
    });
    $('#moodTable').innerHTML = `<table class="data"><thead><tr><th>Month</th><th>Hopeful</th><th>Worried</th></tr></thead><tbody>${rows
      .map((r) => `<tr><td>${I.monthName(r.k)} ${r.k.slice(0, 4)}</td><td>${pct(r.hope)}</td><td>${pct(r.worry)}</td></tr>`)
      .join('')}</tbody></table>`;
  }

  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }
  function ticks(max) {
    return [0, max / 2, max].map((v) => +v.toFixed(1));
  }

  // ---------------- Interactions ----------------
  function wireTables() {
    document.querySelectorAll('[data-table]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const t = document.getElementById(btn.dataset.table);
        t.hidden = !t.hidden;
        btn.textContent = t.hidden ? 'Show as table' : 'Hide table';
      })
    );
  }

  function storageGet(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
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

  function wireSteps() {
    const saved = storageGet('reflect.steps', {});
    const boxes = Array.from(document.querySelectorAll('[data-step]'));
    const update = () => {
      const done = boxes.filter((b) => b.checked).length;
      $('#stepProgress').style.width = (done / boxes.length) * 100 + '%';
    };
    boxes.forEach((b) => {
      b.checked = !!saved[b.dataset.step];
      b.closest('.check').classList.toggle('done', b.checked);
      b.addEventListener('change', () => {
        saved[b.dataset.step] = b.checked;
        storageSet('reflect.steps', saved);
        b.closest('.check').classList.toggle('done', b.checked);
        update();
      });
    });
    update();
  }

  function wireLetter() {
    const ta = $('#letter');
    ta.value = storageGet('reflect.letter', '');
    ta.addEventListener('input', () => storageSet('reflect.letter', ta.value));
  }

  function wireReflect() {
    // Guess first, then reveal (user-triggered, as most EchoJournal participants preferred).
    document.querySelectorAll('.reveal-btn').forEach((b) =>
      b.addEventListener('click', () => {
        const card = b.closest('.insight');
        card.classList.remove('is-hidden');
        card.classList.add('just-revealed');
      })
    );
    $('#guessToggle').addEventListener('change', (e) => {
      state.guessFirst = e.target.checked;
      render();
    });
    document.querySelectorAll('[data-exclude]').forEach((cb) =>
      cb.addEventListener('change', () => {
        state.exclude = Array.from(document.querySelectorAll('[data-exclude]:checked')).map((x) => x.dataset.exclude);
        render();
        const d = document.querySelector('.boundaries');
        if (d) d.open = true;
      })
    );

    const fb = storageGet('reflect.feedback', {});
    const paint = (id) => {
      document.querySelectorAll(`[data-fb="${CSS.escape(id)}"]`).forEach((btn) => btn.setAttribute('aria-pressed', String(fb[id] === btn.dataset.val)));
      const card = document.querySelector(`[data-insight="${CSS.escape(id)}"]`);
      if (card) {
        card.classList.toggle('dismissed', fb[id] === 'no');
        card.querySelector('.fb-note').hidden = fb[id] !== 'no';
      }
    };
    document.querySelectorAll('.fb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.fb;
        fb[id] = fb[id] === btn.dataset.val ? undefined : btn.dataset.val;
        storageSet('reflect.feedback', fb);
        paint(id);
      });
    });
    Object.keys(fb).forEach(paint);

    const tries = storageGet('reflect.trying', {});
    document.querySelectorAll('.try-btn').forEach((btn) => {
      const set = () => {
        const on = !!tries[btn.dataset.try];
        btn.setAttribute('aria-pressed', String(on));
        btn.textContent = on ? 'Trying it ✓' : 'Try it this week';
        btn.closest('.win').classList.toggle('trying', on);
      };
      btn.addEventListener('click', () => {
        tries[btn.dataset.try] = !tries[btn.dataset.try];
        storageSet('reflect.trying', tries);
        set();
      });
      set();
    });

    document.querySelectorAll('.prompt').forEach((btn) =>
      btn.addEventListener('click', () => {
        const ta = $('#letter');
        ta.value = (ta.value.trim() ? ta.value.trimEnd() + '\n\n' : '') + btn.dataset.prompt + '\n';
        storageSet('reflect.letter', ta.value);
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      })
    );
  }

  function reveal() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      }),
      { threshold: 0.08 }
    );
    els.forEach((e) => io.observe(e));
  }
})();
