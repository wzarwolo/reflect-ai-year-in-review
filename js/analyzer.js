/*
 * Reflect — analyzer
 * Turns normalized conversations into numbers: topic time, monthly rhythm,
 * language signals (worry, hope, agency, self-doubt...), and memory themes.
 * Pure functions, no DOM, so it can be unit-tested.
 */
(function (root) {
  'use strict';

  // Each topic: id, label, trait (who you are when you think about this), identity (who you become).
  // Keywords are matched as word prefixes ("interview" matches "interviews", "interviewing").
  const TOPICS = [
    { id: 'career', label: 'Career & Ambition', trait: 'Ambitious', identity: 'Strategist',
      kw: ['career', 'job', 'resume', 'résumé', 'interview', 'internship', 'intern', 'recruit', 'hiring', 'salary', 'linkedin', 'promotion', 'manager', 'boss', 'coworker', 'employer', 'offer letter', 'cover letter', 'networking', 'workplace', 'application', 'apply', 'role', 'hire', 'professional', 'industry', 'company', 'portfolio', 'elevator pitch'] },
    { id: 'school', label: 'School & Learning', trait: 'Curious', identity: 'Scholar',
      kw: ['class', 'exam', 'study', 'studying', 'homework', 'course', 'lecture', 'gpa', 'professor', 'semester', 'assignment', 'essay', 'thesis', 'research', 'quiz', 'midterm', 'final', 'learn', 'explain', 'tutor', 'textbook', 'psychology', 'statistics', 'major', 'grad school', 'degree'] },
    { id: 'tech', label: 'Tech & Building', trait: 'Inventive', identity: 'Builder',
      kw: ['code', 'coding', 'python', 'javascript', 'java', 'sql', 'react', 'api', 'bug', 'debug', 'function', 'algorithm', 'database', 'html', 'css', 'git', 'github', 'app', 'website', 'ai', 'machine learning', 'model', 'prompt', 'dashboard', 'excel', 'tableau', 'figma', 'prototype', 'automate', 'script', 'deploy'] },
    { id: 'health', label: 'Body & Health', trait: 'Disciplined', identity: 'Athlete',
      kw: ['workout', 'gym', 'run', 'running', 'marathon', '5k', 'exercise', 'sleep', 'diet', 'protein', 'calorie', 'doctor', 'health', 'symptom', 'stretch', 'yoga', 'steps', 'hydrat', 'weight', 'injury', 'cardio', 'pilates', 'energy', 'vitamin', 'rest day'] },
    { id: 'mind', label: 'Mind & Emotions', trait: 'Self-aware', identity: 'Reflector',
      kw: ['anxious', 'anxiety', 'stress', 'overwhelm', 'feel', 'feeling', 'sad', 'lonely', 'burnout', 'burned out', 'therapy', 'therapist', 'mental', 'confidence', 'motivat', 'procrastinat', 'worry', 'worried', 'afraid', 'scared', 'imposter', 'self-esteem', 'journal', 'mindful', 'meditat', 'emotion', 'overthink', 'cope', 'coping', 'self-care'] },
    { id: 'relationships', label: 'People & Relationships', trait: 'Devoted', identity: 'Connector',
      kw: ['friend', 'boyfriend', 'girlfriend', 'partner', 'dating', 'relationship', 'family', 'mom', 'dad', 'mother', 'father', 'sister', 'brother', 'roommate', 'crush', 'breakup', 'wedding', 'birthday', 'gift', 'conversation with', 'apologize', 'boundaries', 'boundary'] },
    { id: 'money', label: 'Money & Security', trait: 'Intentional', identity: 'Steward',
      kw: ['budget', 'money', 'saving', 'savings', 'invest', 'credit', 'debt', 'loan', 'rent', 'tax', 'paycheck', 'finance', 'financial', 'spending', '401k', 'roth', 'ira', 'bank', 'afford', 'emergency fund', 'side hustle', 'income'] },
    { id: 'creativity', label: 'Creativity & Expression', trait: 'Expressive', identity: 'Creator',
      kw: ['poem', 'story', 'design', 'draw', 'paint', 'music', 'song', 'art', 'photo', 'video', 'content', 'instagram', 'tiktok', 'personal brand', 'aesthetic', 'creative', 'blog', 'caption', 'podcast', 'novel', 'sketch', 'playlist'] },
    { id: 'travel', label: 'Travel & Adventure', trait: 'Adventurous', identity: 'Explorer',
      kw: ['travel', 'trip', 'flight', 'hotel', 'itinerary', 'visa', 'passport', 'beach', 'vacation', 'abroad', 'airbnb', 'packing', 'road trip', 'study abroad', 'explore', 'destination'] },
    { id: 'style', label: 'Style & Self-Image', trait: 'Self-assured', identity: 'Curator',
      kw: ['outfit', 'style', 'fashion', 'wear', 'dress', 'hair', 'makeup', 'skincare', 'shoes', 'wardrobe', 'nails', 'headshot', 'look good', 'capsule'] },
    { id: 'food', label: 'Food & Nourishment', trait: 'Nurturing', identity: 'Host',
      kw: ['recipe', 'cook', 'meal', 'dinner', 'lunch', 'breakfast', 'bake', 'grocery', 'groceries', 'snack', 'vegan', 'restaurant', 'meal prep'] },
    { id: 'home', label: 'Routines & Daily Life', trait: 'Grounded', identity: 'Organizer',
      kw: ['routine', 'schedule', 'calendar', 'productivity', 'productive', 'habit', 'morning', 'chore', 'apartment', 'planner', 'to-do', 'todo', 'time management', 'organize', 'declutter', 'clean', 'night routine', 'focus'] },
    { id: 'leadership', label: 'Leadership & Community', trait: 'Generous', identity: 'Leader',
      kw: ['lead', 'leader', 'leadership', 'team', 'club', 'organization', 'members', 'event', 'volunteer', 'community', 'mentor', 'president', 'meeting', 'fundraising', 'fundraiser', 'chapter', 'board', 'officer', 'workshop', 'delegate', 'onboard', 'panel', 'sponsor'] },
    { id: 'purpose', label: 'Purpose & Big Questions', trait: 'Searching', identity: 'Seeker',
      kw: ['purpose', 'meaning', 'future', 'goal', 'dream', 'legacy', 'faith', 'god', 'spiritual', 'values', 'identity', 'who am i', 'philosophy', 'calling', 'fulfill', 'impact', 'vision', 'five years', '5 years', 'becoming'] },
  ];
  const OTHER = { id: 'other', label: 'Everyday Curiosity', trait: 'Open-minded', identity: 'Wanderer' };
  const TOPIC_BY_ID = Object.fromEntries(TOPICS.concat([OTHER]).map((t) => [t.id, t]));

  // Language signals, counted per user message (multi-word phrases matched on the raw text).
  const SIGNALS = {
    worry: ['anxious', 'anxiety', 'stress', 'stressed', 'overwhelm', 'worried', 'worry', 'scared', 'afraid', 'nervous', 'panic', 'stuck', 'behind', 'imposter', 'failing', 'lost', 'confused', 'burnout', 'burned out', 'exhausted', 'drained', 'not good enough', 'freaking out'],
    hope: ['excited', 'grateful', 'happy', 'proud', 'hope', 'confident', 'ready', 'thrilled', 'glad', 'amazing', 'finally', 'got the', 'landed', 'accepted', 'love this', 'can\'t wait', 'looking forward'],
    agency: ['i want to', 'i\'m going to', 'im going to', 'i will', 'i plan to', 'my goal', 'help me build', 'help me plan', 'i decided', 'i started', 'i\'m starting', 'i launched', 'i\'m leading', 'i am leading', 'let\'s build', 'next step'],
    doubt: ['should i', 'is it okay', 'is it ok', 'is it normal', 'not sure', 'i don\'t know', 'idk', 'am i', 'good enough', 'too late', 'is this bad', 'is that weird', 'do you think i'],
    polish: ['perfect', 'polish', 'rewrite', 'reword', 'make it sound', 'more professional', 'make this better', 'improve this', 'tweak', 'one more time', 'again', 'shorter', 'more concise', 'proofread'],
    others: ['my team', 'my friend', 'my members', 'my mom', 'my sister', 'my brother', 'my family', 'for them', 'help them', 'my students', 'my mentee', 'my club', 'our club', 'our team', 'other people', 'everyone'],
    gratitude: ['thank you', 'thanks', 'thx', 'appreciate', 'you\'re the best', 'this helped'],
    selfcare: ['rest', 'sleep', 'break', 'boundaries', 'self-care', 'walk', 'meditat', 'journal', 'therapy'],
  };

  // Words too common to say anything about you; used by "words you kept coming back to".
  const STOPWORDS = new Set(('about above after again against also always another anything around because been before being below between both cannot could does doing down during each even every from further have having here hers herself himself into itself just know like make more most much need never only other ours ourselves over really same should some something such than that that\'s their theirs them themselves then there these they thing things this those through under until very want what when where which while will with would your yours yourself yourselves please thanks thank help write rewrite give tell said says still made using used doesn\'t don\'t didn\'t can\'t won\'t isn\'t i\'m i\'ve it\'s you\'re let\'s okay yeah sure maybe today time good better best great kind sort lot lots little able going goes went come comes take takes look looks feel feels think thinks also another first second last next new way ways part example text message messages answer question questions version draft words word sentence paragraph format list point points following based include including make sure keep keeps right well into onto upon explain explains sound sounds describe summarize create generate work working mean means respond response reply email emails concise thoughts respond return sent took string').split(' '));
  function topWords(text) {
    return (String(text).toLowerCase().match(/[a-z][a-z'’\-]{3,}/g) || []).map((w) => w.replace(/['’]s$/, '')).filter((w) => w.length > 3).filter((w) => !STOPWORDS.has(w) && !/^(http|www)/.test(w));
  }

  function tokenize(text) {
    return String(text).toLowerCase().match(/[a-z0-9'’\-]+/g) || [];
  }

  // Build a fast matcher: single words via prefix cache, phrases via substring.
  function buildMatcher() {
    const single = [];
    const phrases = [];
    TOPICS.forEach((t) =>
      t.kw.forEach((k) => {
        if (k.includes(' ')) phrases.push([k, t.id]);
        else single.push([k, t.id]);
      })
    );
    const cache = new Map();
    function topicsForToken(tok) {
      if (cache.has(tok)) return cache.get(tok);
      const hits = [];
      for (const [k, id] of single) {
        // short keywords (<=3 chars) must match exactly to avoid noise ("art" vs "start")
        if (k.length <= 3 ? tok === k : tok.startsWith(k) && tok.length - k.length <= 4) hits.push(id);
      }
      cache.set(tok, hits);
      return hits;
    }
    return function score(text) {
      const scores = {};
      const lower = String(text).toLowerCase();
      tokenize(lower).forEach((tok) => topicsForToken(tok).forEach((id) => (scores[id] = (scores[id] || 0) + 1)));
      phrases.forEach(([p, id]) => {
        if (lower.includes(p)) scores[id] = (scores[id] || 0) + 2;
      });
      return scores;
    };
  }

  function countPhrases(lowerText, list) {
    let n = 0;
    for (const p of list) {
      if (p.length <= 5 && !p.includes(' ')) {
        if (new RegExp('\\b' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(lowerText)) n++;
      } else if (lowerText.includes(p)) n++;
    }
    return n;
  }

  function monthKey(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function wordCount(s) {
    return (String(s).match(/\S+/g) || []).length;
  }

  /** Which calendar periods the data covers, newest first. */
  function availablePeriods(conversations) {
    const years = new Set();
    let latest = 0;
    conversations.forEach((c) =>
      c.messages.forEach((m) => {
        if (m.time) {
          years.add(m.time.getFullYear());
          latest = Math.max(latest, m.time.getTime());
        }
      })
    );
    const periods = [];
    if (latest) periods.push({ id: 'last12', label: 'Last 12 months of data', end: new Date(latest) });
    Array.from(years)
      .sort((a, b) => b - a)
      .forEach((y) => periods.push({ id: String(y), label: String(y) }));
    periods.push({ id: 'all', label: 'All time' });
    return periods;
  }

  function periodFilter(periodId, conversations) {
    if (periodId === 'all') return () => true;
    if (periodId === 'last12') {
      const p = availablePeriods(conversations)[0];
      if (!p || !p.end) return () => true;
      const end = p.end.getTime();
      const start = new Date(p.end);
      start.setFullYear(start.getFullYear() - 1);
      return (d) => !d || (d.getTime() > start.getTime() && d.getTime() <= end);
    }
    const y = Number(periodId);
    return (d) => !d || d.getFullYear() === y;
  }

  /**
   * Main analysis. Returns a plain object the insight engine and UI consume.
   */
  function analyze(dataset, opts) {
    opts = opts || {};
    const periodId = opts.period || 'last12';
    const inPeriod = periodFilter(periodId, dataset.conversations);
    const score = buildMatcher();

    const topicTotals = {}; // id -> { minutes, messages, words, convs, titles: [] }
    const monthly = {}; // month -> { topicId: minutes, _messages, _minutes, _worry, _hope, _words, _agency, _doubt }
    const hours = new Array(24).fill(0);
    const weekdays = new Array(7).fill(0);
    const activeDays = new Set();
    const sig = Object.fromEntries(Object.keys(SIGNALS).map((k) => [k, 0]));
    const convSummaries = [];
    let userMessages = 0;
    let userWords = 0;
    let questions = 0;
    let totalMinutes = 0;
    const sources = {};
    const exclude = new Set(opts.exclude || []);
    let excluded = 0;
    const wordMonths = {}; // month -> { word: conversations that used it }

    function bucket(id) {
      return (topicTotals[id] = topicTotals[id] || { minutes: 0, messages: 0, words: 0, convs: 0, titles: [] });
    }

    dataset.conversations.forEach((conv) => {
      const msgs = conv.messages.filter((m) => inPeriod(m.time));
      const userMsgs = msgs.filter((m) => m.role === 'user');
      if (!userMsgs.length) return;

      // Topic mix for this conversation: title counts triple, assistant text ignored
      // (we care about what *you* brought up, not what the AI said back).
      const scores = {};
      const add = (s, w) => Object.entries(s).forEach(([k, v]) => (scores[k] = (scores[k] || 0) + v * w));
      add(score(conv.title), 3);
      userMsgs.forEach((m) => add(score(m.text), 1));
      let total = Object.values(scores).reduce((a, b) => a + b, 0);
      let mix;
      if (total === 0) mix = { other: 1 };
      else {
        // Keep the meaningful topics (>=15% of signal) so one stray word doesn't count as a theme.
        mix = {};
        Object.entries(scores).forEach(([k, v]) => {
          if (v / total >= 0.15) mix[k] = v;
        });
        const t2 = Object.values(mix).reduce((a, b) => a + b, 0);
        Object.keys(mix).forEach((k) => (mix[k] /= t2));
      }
      // Boundaries: the person chose to leave this topic out, so skip conversations it dominates.
      const dominant = Object.entries(mix).sort((x, y) => y[1] - x[1])[0][0];
      if (exclude.has(dominant)) {
        excluded++;
        return;
      }

      // Estimated active minutes: typing your words (~35 wpm) + reading the reply (~230 wpm).
      let convMinutes = 0;
      let convWords = 0;
      msgs.forEach((m, i) => {
        if (m.role !== 'user') return;
        const w = wordCount(m.text);
        const reply = msgs[i + 1] && msgs[i + 1].role === 'assistant' ? wordCount(msgs[i + 1].text) : 120;
        convMinutes += Math.max(0.5, w / 35 + reply / 230);
        convWords += w;
      });

      const firstTime = (userMsgs.find((m) => m.time) || {}).time || null;
      const mk = firstTime ? monthKey(firstTime) : null;
      sources[conv.source] = (sources[conv.source] || 0) + 1;

      Object.entries(mix).forEach(([id, share]) => {
        const b = bucket(id);
        b.minutes += convMinutes * share;
        b.messages += userMsgs.length * share;
        b.words += convWords * share;
        b.convs += share;
        if (share >= 0.34) b.titles.push({ title: conv.title, minutes: convMinutes, time: firstTime });
        if (mk) {
          monthly[mk] = monthly[mk] || { _messages: 0, _minutes: 0, _words: 0, _worry: 0, _hope: 0, _agency: 0, _doubt: 0, _titles: [] };
          monthly[mk][id] = (monthly[mk][id] || 0) + convMinutes * share;
        }
      });
      if (mk) monthly[mk]._titles.push({ title: conv.title, minutes: convMinutes, mix });
      if (mk) {
        const seen = new Set();
        userMsgs.forEach((m) => topWords(m.text).forEach((w) => seen.add(w)));
        const wm = (wordMonths[mk] = wordMonths[mk] || {});
        seen.forEach((w) => (wm[w] = (wm[w] || 0) + 1));
      }

      const convSig = Object.fromEntries(Object.keys(SIGNALS).map((k) => [k, 0]));
      userMsgs.forEach((m) => {
        const lower = m.text.toLowerCase();
        const w = wordCount(m.text);
        userMessages++;
        userWords += w;
        if (/\?\s*$|^(how|what|why|should|can|could|is|are|do|does|which|when|where|who)\b/i.test(m.text.trim())) questions++;
        Object.entries(SIGNALS).forEach(([k, list]) => {
          const n = countPhrases(lower, list) ? 1 : 0;
          sig[k] += n;
          convSig[k] += n;
        });
        if (m.time) {
          hours[m.time.getHours()]++;
          weekdays[m.time.getDay()]++;
          activeDays.add(m.time.toDateString());
          const mm = monthly[monthKey(m.time)];
          if (mm) {
            mm._messages++;
            mm._words += w;
            mm._worry += countPhrases(lower, SIGNALS.worry) ? 1 : 0;
            mm._hope += countPhrases(lower, SIGNALS.hope) ? 1 : 0;
            mm._agency += countPhrases(lower, SIGNALS.agency) ? 1 : 0;
            mm._doubt += countPhrases(lower, SIGNALS.doubt) ? 1 : 0;
          }
        }
      });
      if (mk) monthly[mk]._minutes += convMinutes;
      totalMinutes += convMinutes;
      convSummaries.push({ title: conv.title, source: conv.source, time: firstTime, minutes: convMinutes, mix, dominant, userMessages: userMsgs.length, words: convWords, sig: convSig,
        msgs: userMsgs.map((m) => ({ text: m.text, time: m.time })) });
    });

    const topics = Object.entries(topicTotals)
      .map(([id, v]) => ({ ...TOPIC_BY_ID[id], ...v, share: totalMinutes ? v.minutes / totalMinutes : 0, wordsPerMsg: v.messages ? v.words / v.messages : 0 }))
      .sort((a, b) => b.minutes - a.minutes);
    topics.forEach((t) => t.titles.sort((a, b) => b.minutes - a.minutes));

    const months = Object.keys(monthly).sort();
    const memory = analyzeMemory(dataset.memories || [], score);
    const words = recurringWords(months, wordMonths);
    // Month-level top words, so each chapter can show what that month sounded like.
    months.forEach((k) => {
      monthly[k]._words_top = Object.entries(wordMonths[k] || {}).filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([w, n]) => ({ w, n }));
    });
    const days = Array.from(activeDays).map((d) => new Date(d).getTime()).sort((x, y) => x - y);
    let streak = days.length ? 1 : 0, run = 1, streakEnd = days[0] || null;
    for (let i = 1; i < days.length; i++) {
      run = Math.round((days[i] - days[i - 1]) / 864e5) === 1 ? run + 1 : 1;
      if (run > streak) { streak = run; streakEnd = days[i]; }
    }

    return {
      period: periodId,
      totals: {
        conversations: convSummaries.length,
        userMessages,
        userWords,
        minutes: totalMinutes,
        activeDays: activeDays.size,
        streak,
        streakEnd: streakEnd ? new Date(streakEnd) : null,
        questions,
        sources,
        excluded,
      },
      words,
      wordMonths,
      topics,
      months,
      monthly,
      hours,
      weekdays,
      signals: sig,
      conversations: convSummaries.sort((a, b) => (a.time || 0) - (b.time || 0)),
      memory,
    };
  }

  /**
   * Words you kept coming back to: counted once per conversation, so one long chat can't dominate.
   * Also splits the period in half to find words that grew or faded.
   */
  function recurringWords(months, wordMonths) {
    const sum = (keys) => {
      const out = {};
      keys.forEach((k) => Object.entries(wordMonths[k] || {}).forEach(([w, n]) => (out[w] = (out[w] || 0) + n)));
      return out;
    };
    const all = sum(months);
    const top = Object.entries(all)
      .filter(([, n]) => n >= 3)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 14)
      .map(([w, n]) => ({ w, n }));
    if (months.length < 2) return { top, rising: [], fading: [] };
    const mid = Math.floor(months.length / 2);
    const early = sum(months.slice(0, mid));
    const late = sum(months.slice(mid));
    const shifts = Object.keys(all)
      .filter((w) => all[w] >= 4)
      .map((w) => ({ w, early: early[w] || 0, late: late[w] || 0 }));
    return {
      top,
      rising: shifts.filter((x) => x.late >= 3 && x.late >= 2 * Math.max(1, x.early)).sort((x, y) => y.late - y.early - (x.late - x.early)).slice(0, 8),
      fading: shifts.filter((x) => x.early >= 3 && x.early >= 2 * Math.max(1, x.late)).sort((x, y) => y.early - y.late - (x.early - x.late)).slice(0, 6),
    };
  }

  function analyzeMemory(memories, score) {
    const scores = {};
    memories.forEach((m) => Object.entries(score(m.text)).forEach(([k, v]) => (scores[k] = (scores[k] || 0) + v)));
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    const topics = Object.entries(scores)
      .map(([id, v]) => ({ ...TOPIC_BY_ID[id], share: total ? v / total : 0 }))
      .sort((a, b) => b.share - a.share);
    return { count: memories.length, items: memories, topics };
  }

  /** True when one message uses a phrase from a language signal (worry, hope, doubt...). */
  function matchesSignal(text, key) {
    return countPhrases(String(text).toLowerCase(), SIGNALS[key] || []) > 0;
  }

  /**
   * Real lines from your own messages, used as examples. Picks one sentence per conversation,
   * trims long pastes, skips code and boilerplate, and spreads picks across the period.
   * filter: { topic, signal, word, month, half: 'early'|'late', hours: [..], conv }
   */
  function findQuotes(a, filter, limit) {
    filter = filter || {};
    limit = limit || 4;
    const wordRe = filter.word ? new RegExp('\\b' + filter.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "(?:'s|s)?\\b", 'i') : null;
    const halfKeys = filter.half ? (function () {
      const mid = Math.floor(a.months.length / 2);
      return new Set(filter.half === 'early' ? a.months.slice(0, mid) : a.months.slice(mid));
    })() : null;
    const out = [];
    a.conversations.forEach((c) => {
      if (filter.conv && c !== filter.conv) return;
      if (filter.topic && !(c.mix[filter.topic] >= 0.34)) return;
      const best = [];
      c.msgs.forEach((m) => {
        if (!m.text || m.text.length < 12) return;
        if (/```|^\s*[{<]|function\s*\(|https?:\/\//.test(m.text)) return;
        if (filter.month && (!m.time || monthKey(m.time) !== filter.month)) return;
        if (halfKeys && (!m.time || !halfKeys.has(monthKey(m.time)))) return;
        if (filter.hours && (!m.time || !filter.hours.includes(m.time.getHours()))) return;
        const sentences = m.text.replace(/\s+/g, ' ').match(/[^.!?\n]+[.!?]*/g) || [m.text];
        let pick = null;
        for (const sRaw of sentences) {
          const sTxt = sRaw.trim();
          if (sTxt.length < 12) continue;
          if (filter.signal && !matchesSignal(sTxt, filter.signal)) continue;
          if (wordRe && !wordRe.test(sTxt)) continue;
          pick = sTxt;
          break;
        }
        if (!pick && !filter.signal && !wordRe) pick = sentences[0].trim();
        if (!pick) return;
        if (pick.length > 180) pick = pick.slice(0, 177).replace(/\s+\S*$/, '') + '…';
        const len = pick.length;
        best.push({ text: pick, time: m.time, title: c.title, source: c.source, score: (len >= 30 && len <= 140 ? 2 : 1) + (/\bi\b|\bi'm\b|\bmy\b/i.test(pick) ? 1 : 0) });
      });
      best.sort((x, y) => y.score - x.score);
      if (best[0]) out.push(best[0]);
    });
    // Deduplicate identical lines, then spread across time.
    const seen = new Set();
    const uniq = out.filter((q) => { const k = q.text.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    uniq.sort((x, y) => y.score - x.score || (x.time || 0) - (y.time || 0));
    const top = uniq.slice(0, Math.max(limit * 3, limit));
    top.sort((x, y) => (x.time || 0) - (y.time || 0));
    if (top.length <= limit) return top;
    const step = top.length / limit;
    return Array.from({ length: limit }, (_, i) => top[Math.floor(i * step)]);
  }

  const api = { analyze, availablePeriods, TOPICS, TOPIC_BY_ID, SIGNALS, tokenize, monthKey, matchesSignal, findQuotes };
  root.ReflectAnalyzer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
