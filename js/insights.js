/*
 * Reflect — insight engine
 * Turns the analyzer's numbers into warm, specific, human sentences:
 * hidden patterns, growth, who you're becoming, quick wins, next-year focus, next steps.
 * Tone rule: every observation is framed as a strength or an invitation, never a verdict.
 */
(function (root) {
  'use strict';

  const pct = (x) => Math.round(x * 100) + '%';
  const rate = (n, d) => (d ? n / d : 0);
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthName = (key) => MONTH_NAMES[Number(key.slice(5, 7)) - 1];
  const hourLabel = (h) => (h === 0 ? '12 AM' : h < 12 ? h + ' AM' : h === 12 ? '12 PM' : h - 12 + ' PM');
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function lower(s) {
    return s.toLowerCase();
  }

  // Split the period's months into an "early" and "late" half to measure change.
  function halves(a) {
    const m = a.months;
    if (m.length < 2) return null;
    const mid = Math.floor(m.length / 2);
    return { early: m.slice(0, mid), late: m.slice(mid) };
  }

  function sumMonths(a, keys, field) {
    return keys.reduce((s, k) => s + (a.monthly[k][field] || 0), 0);
  }

  function topicShareIn(a, keys) {
    const total = sumMonths(a, keys, '_minutes');
    const out = {};
    a.topics.forEach((t) => (out[t.id] = total ? sumMonths(a, keys, t.id) / total : 0));
    return out;
  }

  /** Topics whose share of your attention rose or fell most between the first and second half. */
  function topicShifts(a) {
    const h = halves(a);
    if (!h) return { rising: [], fading: [], h: null };
    const e = topicShareIn(a, h.early);
    const l = topicShareIn(a, h.late);
    const shifts = a.topics
      .filter((t) => t.minutes > 0)
      .map((t) => ({ topic: t, early: e[t.id] || 0, late: l[t.id] || 0, delta: (l[t.id] || 0) - (e[t.id] || 0) }));
    return {
      rising: shifts.filter((s) => s.delta > 0.015).sort((x, y) => y.delta - x.delta),
      fading: shifts.filter((s) => s.delta < -0.015).sort((x, y) => x.delta - y.delta),
      h,
    };
  }

  // ---------------- Things your AI noticed ----------------
  function hiddenPatterns(a) {
    const out = [];
    const T = a.totals;
    const S = a.signals;
    const n = T.userMessages;

    // Rhythm
    const timed = a.hours.reduce((x, y) => x + y, 0);
    if (timed > 20) {
      const late = [22, 23, 0, 1, 2, 3].reduce((s, h) => s + a.hours[h], 0) / timed;
      const early = [5, 6, 7, 8].reduce((s, h) => s + a.hours[h], 0) / timed;
      const peak = a.hours.indexOf(Math.max(...a.hours));
      if (late >= 0.22) {
        out.push({ icon: 'moon', title: 'Your deepest thinking happens after dark',
          body: `${pct(late)} of your messages were sent between 10 PM and 4 AM. Night is when you process, plan, and wonder. That's a real strength, and it's worth protecting your sleep so the daytime you can act on what the nighttime you figured out.`,
          stat: pct(late), statLabel: 'after 10 PM', evidence: `${Math.round(late * timed)} of ${timed} timestamped messages were sent between 10 PM and 4 AM.` });
      } else if (early >= 0.18) {
        out.push({ icon: 'sun', title: 'You think best with the sunrise',
          body: `${pct(early)} of your conversations started before 9 AM. You do your planning before the world gets loud. Mornings are clearly your power hours.`,
          stat: pct(early), statLabel: 'before 9 AM', evidence: `${Math.round(early * timed)} of ${timed} timestamped messages were sent between 5 and 9 AM.` });
      } else {
        out.push({ icon: 'clock', title: `Your mind peaks around ${hourLabel(peak)}`,
          body: `More of your questions show up around ${hourLabel(peak)} than at any other hour. If you can, put your most important work in that window. It's when you're most switched on.`,
          stat: hourLabel(peak), statLabel: 'peak hour', evidence: `${a.hours[peak]} messages were sent in the ${hourLabel(peak)} hour, more than any other.` });
      }
      const wd = a.weekdays;
      const topDay = wd.indexOf(Math.max(...wd));
      const weekend = (wd[0] + wd[6]) / Math.max(1, wd.reduce((x, y) => x + y, 0));
      if (weekend > 0.35) {
        out.push({ icon: 'calendar', title: 'Your weekends are for big thinking',
          body: `${pct(weekend)} of your conversations happen on Saturdays and Sundays. You use slow time to reflect and build, not just rest. Make sure some of that time is actually restful too.`,
          stat: pct(weekend), statLabel: 'on weekends', evidence: `${wd[0] + wd[6]} of ${wd.reduce((x, y) => x + y, 0)} messages were sent on a Saturday or Sunday.` });
      } else {
        out.push({ icon: 'calendar', title: `${DAY_NAMES[topDay]}s are your thinking day`,
          body: `You reach out most on ${DAY_NAMES[topDay]}s. That's when your week's questions pile up. A 10-minute check-in with yourself that day could catch what's on your mind before it gets heavy.`,
          stat: DAY_NAMES[topDay].slice(0, 3), statLabel: 'busiest day', evidence: `${wd[topDay]} messages were sent on ${DAY_NAMES[topDay]}s, your highest day.` });
      }
    }

    // Self-doubt -> "you already know"
    const doubt = rate(S.doubt, n);
    if (doubt >= 0.06) {
      out.push({ icon: 'compass', title: 'You often ask for permission you don\'t need',
        body: `About 1 in ${Math.max(2, Math.round(1 / doubt))} of your messages includes phrases like "should I", "is it okay", or "am I". Often you've already made a good call and are looking for reassurance. Your instincts have a better track record than you think.`,
        stat: pct(doubt), statLabel: 'seek reassurance', evidence: `${S.doubt} of ${n} messages used phrases like "should I", "is it okay" or "am I".` });
    }

    // Polishing
    const polish = rate(S.polish, n);
    if (polish >= 0.07) {
      out.push({ icon: 'sparkle', title: 'You\'re a polisher',
        body: `You asked to rewrite, refine, or "make it sound better" in ${pct(polish)} of your messages. You care about getting things right, and your work shows it. The other side of that coin is that "good enough, shipped" often beats "perfect, pending."`,
        stat: pct(polish), statLabel: 'refining', evidence: `${S.polish} of ${n} messages asked to rewrite, polish, reword or tweak something.` });
    }

    // Others-focused
    const others = rate(S.others, n);
    if (others >= 0.05) {
      out.push({ icon: 'people', title: 'You think in "we", not just "me"',
        body: `Your team, friends, family, and members come up in ${pct(others)} of your messages. A lot of the thinking you do is really for other people. That's what a natural leader looks like, even if you don't call yourself one yet.`,
        stat: pct(others), statLabel: 'about others', evidence: `${S.others} of ${n} messages mentioned your team, friends, family or members.` });
    }

    // Gratitude
    if (S.gratitude >= 5) {
      out.push({ icon: 'heart', title: 'Kindness is a reflex for you',
        body: `You said "thank you" to an AI ${S.gratitude} times. Nobody required it. How you treat things that can't reward you says a lot about how you treat people.`,
        stat: String(S.gratitude), statLabel: 'thank-yous', evidence: `${S.gratitude} messages included "thank you", "thanks" or "appreciate".` });
    }

    // Recurring thread: a topic present in most months
    if (a.months.length >= 4) {
      const threads = a.topics
        .filter((t) => t.id !== 'other')
        .map((t) => ({ t, months: a.months.filter((k) => (a.monthly[k][t.id] || 0) > 0).length }))
        .sort((x, y) => y.months - x.months || y.t.minutes - x.t.minutes);
      const top = threads[0];
      if (top && top.months / a.months.length >= 0.7) {
        out.push({ icon: 'thread', title: `${top.t.label} is the thread you keep pulling`,
          body: `It came up in ${top.months} of your ${a.months.length} months. Interests come and go, but this one stuck around. Something here matters to you more than a passing question would.`,
          stat: top.months + '/' + a.months.length, statLabel: 'months', evidence: `Conversations about ${lower(top.t.label)} showed up in ${top.months} of ${a.months.length} months.` });
      }
    }

    // Hidden passion: topic where you write the longest messages
    const avgWpm = rate(T.userWords, n);
    const passion = a.topics
      .filter((t) => t.messages >= 3 && t.id !== 'other')
      .sort((x, y) => y.wordsPerMsg - x.wordsPerMsg)[0];
    if (passion && avgWpm && passion.wordsPerMsg / avgWpm >= 1.25) {
      out.push({ icon: 'flame', title: `You light up when you talk about ${lower(passion.label)}`,
        body: `Your messages on this topic run ${(passion.wordsPerMsg / avgWpm).toFixed(1)}× longer than usual. When something matters to you, you give it more words, more detail, and more of yourself. That energy is a clue.`,
        stat: (passion.wordsPerMsg / avgWpm).toFixed(1) + '×', statLabel: 'more words', evidence: `${Math.round(passion.wordsPerMsg)} words per message on this topic, compared with ${Math.round(avgWpm)} overall.` });
    }

    // Curiosity
    const q = rate(T.questions, n);
    if (q >= 0.55) {
      out.push({ icon: 'question', title: 'You lead with questions',
        body: `${pct(q)} of your messages are questions. You'd rather understand something than pretend to. That kind of curiosity compounds over time.`,
        stat: pct(q), statLabel: 'questions', evidence: `${T.questions} of ${n} messages were questions.` });
    }

    // Memory vs behaviour
    if (a.memory.count && a.memory.topics.length) {
      const remembered = a.memory.topics[0];
      const lived = a.topics.find((t) => t.id !== 'other');
      if (remembered && lived && remembered.id !== lived.id) {
        out.push({ icon: 'mirror', title: 'How your AI sees you vs. how you spend your time',
          body: `Your AI's memory mostly describes you through ${lower(remembered.label)}. Your actual conversations spent the most time on ${lower(lived.label)}. Maybe that's a side of you that's growing faster than your own self-description.`,
          stat: a.memory.count + '', statLabel: 'memories read', evidence: `Compares ${a.memory.count} saved memories with how your conversation time split across topics.` });
      } else if (remembered) {
        out.push({ icon: 'mirror', title: 'Your AI knows what you care about',
          body: `Your AI's memory and your conversations agree: ${lower(remembered.label)} is central to who you are. You're living in line with what you say matters. Not everyone can say that.`,
          stat: a.memory.count + '', statLabel: 'memories read', evidence: `Compares ${a.memory.count} saved memories with how your conversation time split across topics.` });
      }
    }

    return out.map((p) => ({ ...p, id: 'p-' + p.icon + '-' + slug(p.title), ...(PATTERN_META[p.icon] || {}) }));
  }

  // Reflect-first prompt (guess before you look) and a question to sit with, per kind of pattern.
  // EchoJournal research: people want AI to support their own reflection, not replace it.
  const PATTERN_META = {
    moon: { guess: 'When during the day do you think you do your best thinking?', question: 'What would change if you acted on your night thoughts in the morning?' },
    sun: { guess: 'When during the day do you think you do your best thinking?', question: 'What could you protect in your mornings?' },
    clock: { guess: 'When during the day do you think you do your best thinking?', question: 'What deserves your best hour?' },
    calendar: { guess: 'Which day of the week do you think you reach out most?', question: 'What tends to build up before that day?' },
    compass: { guess: 'How often do you think you ask for permission or reassurance?', question: 'What is one decision you could make this week without asking anyone?' },
    sparkle: { guess: 'How often do you think you ask for one more rewrite?', question: 'Where would "good enough" free up your time?' },
    people: { guess: 'How much of your thinking do you think is for other people?', question: 'Who looks out for you the way you look out for others?' },
    heart: { guess: 'How many times do you think you thanked an AI?', question: 'Who in your life deserves a thank-you this week?' },
    thread: { guess: 'Which topic do you think you came back to most?', question: 'Why do you think this one keeps coming back?' },
    flame: { guess: 'Which topic do you think you write the most about?', question: 'What would it look like to give this more of your time?' },
    question: { guess: 'Do you think you mostly ask, or mostly tell?', question: 'What question are you carrying into next year?' },
    mirror: { guess: 'How do you think your AI would describe you?', question: 'Which side of you do you want people to see more?' },
  };

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  }

  // ---------------- Growth across the year ----------------
  function growth(a) {
    const out = { cards: [], chapters: [], shifts: topicShifts(a) };
    const h = out.shifts.h;
    if (h) {
      const msgsE = sumMonths(a, h.early, '_messages');
      const msgsL = sumMonths(a, h.late, '_messages');
      const worryE = rate(sumMonths(a, h.early, '_worry'), msgsE);
      const worryL = rate(sumMonths(a, h.late, '_worry'), msgsL);
      const hopeE = rate(sumMonths(a, h.early, '_hope'), msgsE);
      const hopeL = rate(sumMonths(a, h.late, '_hope'), msgsL);
      const agencyE = rate(sumMonths(a, h.early, '_agency'), msgsE);
      const agencyL = rate(sumMonths(a, h.late, '_agency'), msgsL);
      const doubtE = rate(sumMonths(a, h.early, '_doubt'), msgsE);
      const doubtL = rate(sumMonths(a, h.late, '_doubt'), msgsL);
      const wordsE = rate(sumMonths(a, h.early, '_words'), msgsE);
      const wordsL = rate(sumMonths(a, h.late, '_words'), msgsL);
      const span = `${monthName(h.early[0])}–${monthName(h.early[h.early.length - 1])} vs. ${monthName(h.late[0])}–${monthName(h.late[h.late.length - 1])}`;

      if (worryE > 0 && worryL < worryE * 0.85) {
        out.cards.push({ kind: 'up', title: 'You got steadier', before: pct(worryE), after: pct(worryL), unit: 'of messages carried worry',
          body: `Words like "stressed," "overwhelmed," and "stuck" showed up less as the year went on (${span}). Life probably didn't get easier. You got better at carrying it.` });
      } else if (worryL > worryE * 1.15 && worryL > 0.05) {
        out.cards.push({ kind: 'care', title: 'You carried more this year, and kept going', before: pct(worryE), after: pct(worryL), unit: 'of messages carried worry',
          body: `Worry showed up more in the second half of the year. That usually means you took on bigger things. It's also a signal to build in more rest. Pressure is easier to carry with support around you.` });
      }
      if (agencyL > agencyE * 1.15 && agencyL > 0.02) {
        out.cards.push({ kind: 'up', title: 'You shifted from wondering to doing', before: pct(agencyE), after: pct(agencyL), unit: 'of messages were action statements',
          body: `"I want to," "I'm going to," and "I decided" became more common in how you talk. Your questions turned into plans, and your plans turned into moves.` });
      }
      if (doubtE > 0 && doubtL < doubtE * 0.85) {
        out.cards.push({ kind: 'up', title: 'You started trusting yourself more', before: pct(doubtE), after: pct(doubtL), unit: 'of messages asked for reassurance',
          body: `You asked "should I?" and "is it okay?" less often over the year. You're becoming someone who decides, not just someone who asks.` });
      }
      if (hopeL > hopeE * 1.15 && hopeL > 0.02) {
        out.cards.push({ kind: 'up', title: 'More of your messages sound hopeful', before: pct(hopeE), after: pct(hopeL), unit: 'of messages were hopeful',
          body: `"Excited," "proud," "finally," "accepted." Your vocabulary got brighter. Those are things that actually happened to you, so give yourself credit for them.` });
      }
      if (wordsE && wordsL > wordsE * 1.2) {
        out.cards.push({ kind: 'up', title: 'Your questions got deeper', before: Math.round(wordsE) + ' words', after: Math.round(wordsL) + ' words', unit: 'per message, on average',
          body: `You went from quick questions to detailed, context-rich ones. You know your situation better now, and you know what to ask.` });
      }
      const rise = out.shifts.rising[0];
      if (rise) {
        out.cards.push({ kind: 'up', title: `${rise.topic.label} moved to the center`, before: pct(rise.early), after: pct(rise.late), unit: 'of your thinking time',
          body: `This grew more than any other part of your life this year. Where your attention goes, your life follows.` });
      }
    }

    // Chapters: the defining conversation of each month
    a.months.forEach((k) => {
      const m = a.monthly[k];
      const ids = a.topics.map((t) => t.id).filter((id) => m[id]);
      ids.sort((x, y) => m[y] - m[x]);
      const best = m._titles.slice().sort((x, y) => y.minutes - x.minutes)[0];
      out.chapters.push({ key: k, month: monthName(k).slice(0, 3), year: k.slice(0, 4), topic: ids[0] || 'other', title: best ? best.title : '', minutes: m._minutes });
    });

    // Then vs. now: the conversations that defined each half, and the words that grew or faded.
    if (h) {
      const inHalf = (keys) => a.conversations.filter((c) => c.time && keys.includes(c.time.getFullYear() + '-' + String(c.time.getMonth() + 1).padStart(2, '0')));
      const topTitles = (list) => {
        const seen = new Set();
        return list
          .slice()
          .sort((x, y) => y.minutes - x.minutes)
          .map((c) => String(c.title || '').trim())
          .filter((t) => t && !/^(new chat|untitled|new conversation)$/i.test(t) && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
          .slice(0, 4);
      };
      out.thenNow = {
        thenLabel: `${monthName(h.early[0]).slice(0, 3)}–${monthName(h.early[h.early.length - 1]).slice(0, 3)}`,
        nowLabel: `${monthName(h.late[0]).slice(0, 3)}–${monthName(h.late[h.late.length - 1]).slice(0, 3)}`,
        then: topTitles(inHalf(h.early)),
        now: topTitles(inHalf(h.late)),
        rising: (a.words && a.words.rising) || [],
        fading: (a.words && a.words.fading) || [],
      };
    }

    if (!out.cards.length) {
      out.cards.push({ kind: 'up', title: 'You kept showing up', before: '', after: a.totals.activeDays + ' days', unit: 'you made time to think',
        body: `Reflection only works if you keep at it, and you did. Each of those days was a choice to work something out instead of ignoring it.` });
    }
    out.cards.forEach((c) => (c.question = c.kind === 'care' ? 'Who could help you carry some of this?' : 'What helped this change happen?'));
    return out;
  }

  // ---------------- Who you're becoming ----------------
  function becoming(a, g) {
    const real = a.topics.filter((t) => t.id !== 'other');
    const rising = g.shifts.rising.map((s) => s.topic).filter((t) => t.id !== 'other');
    const core = rising[0] || real[0] || a.topics[0];
    const flavour = (rising.find((t) => t.id !== core.id) || real.find((t) => t.id !== core.id) || core);
    const S = a.signals;
    const n = Math.max(1, a.totals.userMessages);

    const traits = [];
    const add = (name, why) => traits.push({ name, why });
    add(core.trait, `${core.label} is where your energy is heading.`);
    if (flavour.id !== core.id) add(flavour.trait, `${flavour.label} keeps shaping how you show up.`);
    if (S.others / n >= 0.05) add('A multiplier', 'You make the people around you better.');
    if (g.cards.some((c) => c.title === 'You got steadier')) add('Steadier', 'Pressure moves you less than it used to.');
    if (g.cards.some((c) => c.title.startsWith('You shifted'))) add('Decisive', 'You turn questions into plans.');
    if (S.gratitude >= 5) add('Warm', 'Gratitude is your default setting.');
    if (rate(a.totals.questions, n) >= 0.55) add('Curious', 'You ask instead of assume.');
    if (S.polish / n >= 0.07) add('Exacting', 'Your standards are high, and it shows.');

    const name = `The ${flavour.id !== core.id ? flavour.trait : 'Emerging'} ${core.identity}`;
    const top3 = real.slice(0, 3).map((t) => lower(t.label));
    const hours = Math.round(a.totals.minutes / 60);

    const narrative = [
      `This year you spent about ${hours} hours thinking out loud with AI, mostly about ${top3.join(', ').replace(/, ([^,]*)$/, ', and $1')}. Taken together, those conversations show a pattern.`,
      rising.length
        ? `You're moving toward ${lower(core.label)}. It grew from ${pct(g.shifts.rising[0].early)} to ${pct(g.shifts.rising[0].late)} of your attention, and you didn't plan that. It came from what you kept choosing to think about.`
        : `You stayed consistent. ${core.label} held your attention all year, and that kind of focus is how depth gets built.`,
      `You're becoming someone who is ${traits.slice(0, 3).map((t) => lower(t.name)).join(', ').replace(/, ([^,]*)$/, ', and $1')}. You may not have noticed it because it happened gradually, but it shows up across the whole year of your messages.`,
    ];

    return { name, core, flavour, traits: traits.slice(0, 5), narrative };
  }

  // ---------------- Quick quality-of-life wins ----------------
  function quickWins(a) {
    const S = a.signals;
    const n = Math.max(1, a.totals.userMessages);
    const timed = a.hours.reduce((x, y) => x + y, 0) || 1;
    const late = [22, 23, 0, 1, 2, 3].reduce((s, h) => s + a.hours[h], 0) / timed;
    const share = (id) => (a.topics.find((t) => t.id === id) || { share: 0 }).share;
    const wins = [];
    const push = (priority, w) => wins.push({ priority, ...w });

    if (late >= 0.2) push(9, { title: 'Write it down, then go to bed', time: '2 min',
      why: `${pct(late)} of your thinking happens late at night.`,
      how: 'Keep a notes page called "Tomorrow\'s brain." When a late-night thought shows up, write one line and close the laptop. The idea will still be there in the morning, and you\'ll have more energy to act on it.' });
    if (rate(S.worry, n) >= 0.07) push(8, { title: 'Set a 10-minute worry window', time: '10 min',
      why: 'Worry words show up often in your messages.',
      how: 'Pick a set time each day (4:30 PM works). Write down every worry, then for each one note one thing you can control. Outside that window, tell yourself "not now, it\'s on the list."' });
    if (rate(S.doubt, n) >= 0.06) push(8, { title: 'Use the 10-minute decision rule', time: '10 min',
      why: 'You ask "should I?" a lot, and your instincts are usually right.',
      how: 'For decisions you can undo, give yourself 10 minutes, write down your gut answer first, and go with it unless you find a real reason not to. Keep long deliberation for the decisions you can\'t take back.' });
    if (rate(S.polish, n) >= 0.07) push(7, { title: 'Allow yourself two drafts', time: '0 min',
      why: 'You refine a lot. That\'s a strength until it stops you from finishing.',
      how: 'Do a first draft and one polish pass, then send it. Keep track of how often anyone notices the difference a third pass would have made. It\'s rarely anyone.' });
    if (share('health') < 0.05) push(7, { title: 'Walk while you think', time: '15 min',
      why: `Your body came up in only ${pct(share('health'))} of your thinking time.`,
      how: 'Next time you\'re about to work through a problem, take it on a 15-minute walk and use voice notes. Movement gets you unstuck and counts toward your health without needing a gym plan.' });
    if (share('relationships') < 0.05) push(6, { title: 'Send one "thinking of you" text a day', time: '1 min',
      why: 'People came up less than other parts of your life this year.',
      how: 'Before you open your first app in the morning, send a two-line message to someone you care about. In a year, that adds up to 365 small check-ins.' });
    if (share('money') >= 0.04) push(6, { title: 'Automate one money move', time: '5 min',
      why: 'Money was on your mind this year.',
      how: 'Set up one automatic transfer on payday, even $10, to savings. Decisions you automate stop costing you mental energy every month.' });
    if (share('career') + share('school') >= 0.3) push(6, { title: 'Keep a running "brag doc"', time: '3 min/week',
      why: 'Career and school took a big share of your attention.',
      how: 'Every Friday, write down 3 bullet points about what you did, solved, or learned. Your next resume, interview answer, and performance review will be almost written already.' });
    if (share('home') >= 0.06) push(5, { title: 'Plan tomorrow tonight, in 3 lines', time: '3 min',
      why: 'You think a lot about routines and planning.',
      how: 'At the end of the day write: one must-do, one should-do, one want-to. Close the planner. Keeping the list short makes it more likely you\'ll actually do it.' });
    if (S.others / n >= 0.05) push(5, { title: 'Block one hour that\'s just for you', time: '1 hr/week',
      why: 'A lot of your thinking goes toward other people.',
      how: 'Put a recurring hour on your calendar labeled with something you enjoy. Treat it like a meeting with someone important, because it is one.' });
    push(3, { title: 'Ask a better question, once a week', time: '5 min',
      why: 'Your conversations show you learn by asking.',
      how: 'Once a week, ask your AI: "Based on what I\'ve told you, what am I not seeing?" Then write down one thing from the answer that surprised you.' });
    push(2, { title: 'Phone out of the bedroom', time: '0 min',
      why: 'Better sleep makes almost everything else easier.',
      how: 'Charge your phone across the room. Use a $10 alarm clock. Most people notice the difference within a week.' });

    return wins
      .sort((x, y) => y.priority - x.priority)
      .slice(0, 6)
      .map((w) => ({ ...w, id: 'w-' + slug(w.title) }));
  }

  // ---------------- Next year: focus areas ----------------
  function focusAreas(a, g, b) {
    const areas = [];
    const S = a.signals;
    const n = Math.max(1, a.totals.userMessages);
    const share = (id) => (a.topics.find((t) => t.id === id) || { share: 0 }).share;
    const core = b.core;

    const PLAYBOOK = {
      career: ['Define the role you want in one sentence', 'Have 6 coffee chats with people doing it', 'Ship one public proof-of-work project', 'Apply, negotiate, and say yes with confidence'],
      school: ['Pick the one class that matters most', 'Build a weekly review ritual', 'Turn one assignment into a portfolio piece', 'Teach what you learned to someone else'],
      tech: ['Choose one project you\'re proud to show', 'Ship a rough version in 30 days', 'Get 5 real people to use it', 'Write up what you learned and publish it'],
      health: ['Pick one movement you enjoy', 'Do it 3× a week for 8 weeks', 'Add a sleep anchor: same bedtime 5 nights', 'Train for one event: a 5K, a hike, a class'],
      mind: ['Find your support: a friend, a group, or a therapist', 'Start a 5-minute evening journal', 'Learn one tool for anxious moments', 'Notice and celebrate how far you\'ve come'],
      relationships: ['Write down your 5 people', 'Schedule a monthly ritual with each', 'Have one brave, honest conversation', 'Plan one trip or tradition together'],
      money: ['Know your number: monthly income and spending', 'Automate savings on payday', 'Build a 1-month cushion', 'Start investing, even small'],
      creativity: ['Make something small every week', 'Share 1 in 4 of them publicly', 'Collaborate with one other creator', 'Finish one bigger piece you\'re proud of'],
      travel: ['Pick the trip and the date', 'Save for it automatically', 'Plan a light itinerary with room to wander', 'Go, and journal it'],
      style: ['Define 3 words for how you want to show up', 'Edit your closet to match', 'Invest in one signature piece', 'Get a headshot that feels like you'],
      food: ['Learn 5 go-to meals', 'Meal prep one day a week', 'Host one dinner', 'Try one new cuisine a month'],
      home: ['Design a 3-step morning routine', 'Do a weekly 20-minute reset', 'Cut one commitment that drains you', 'Protect your best hours'],
      leadership: ['Name the change you want to lead', 'Recruit 2 people who\'ll help', 'Run one signature event or project', 'Mentor someone and hand it off well'],
      purpose: ['Write your values in 5 words', 'Do one thing per month that matches them', 'Talk with someone 10 years ahead of you', 'Write your "who I\'m becoming" letter'],
      other: ['Follow your curiosity on purpose', 'Pick one thing to go deep on', 'Make something from it', 'Share what you learned'],
    };

    areas.push({ kind: 'Double down', title: `Grow into the ${core.identity.toLowerCase()} you're becoming`, topic: core,
      why: `${core.label} is where your momentum is. Give it structure so it turns into results you can see by next December.`,
      quarters: PLAYBOOK[core.id] || PLAYBOOK.other });

    // Balance: the most under-fed life pillar
    const pillars = ['health', 'relationships', 'mind', 'money'].filter((id) => id !== core.id);
    const neglected = pillars.sort((x, y) => share(x) - share(y))[0];
    const NT = a.topics.find((t) => t.id === neglected) || root.ReflectAnalyzer.TOPIC_BY_ID[neglected];
    areas.push({ kind: 'Rebalance', title: `Make room for ${lower(NT.label)}`, topic: NT,
      why: `It got only ${pct(share(neglected))} of your thinking this year. You don't need a new hobby. Small, steady attention here will help everything else you're doing.`,
      quarters: PLAYBOOK[neglected] });

    // Stretch: a personal pattern to grow past
    let stretch;
    if (S.doubt / n >= 0.06) stretch = { title: 'Trust your own judgment', why: 'You ask for reassurance more than you need to. This year, practice deciding first and checking second.', quarters: ['Use the 10-minute decision rule weekly', 'Keep a "good calls I made" log', 'Make one big decision without polling anyone', 'Look back at your log and see how often you were right'] };
    else if (S.polish / n >= 0.07) stretch = { title: 'Ship before it\'s perfect', why: 'Your standards are high. This year, let people see your work earlier.', quarters: ['Share one work-in-progress a month', 'Set a two-draft limit', 'Launch something at about 80%', 'Count how much more you got done'] };
    else if (S.worry / n >= 0.07) stretch = { title: 'Build your calm toolkit', why: 'You carry a lot. This year, build habits that make it lighter.', quarters: ['Start the 10-minute worry window', 'Find one person you can vent to', 'Learn box breathing and use it', 'Notice which worries never came true'] };
    else stretch = { title: 'Say it out loud', why: 'You do a lot of thinking privately. This year, share more of it with people.', quarters: ['Share one idea a month with someone you trust', 'Post one reflection publicly', 'Give a short talk or lead one discussion', 'Write your year-in-review and share it'] };
    areas.push({ kind: 'Stretch', topic: null, ...stretch });

    return areas;
  }

  // ---------------- Concrete next steps ----------------
  function nextSteps(a, wins, areas) {
    const steps = [];
    steps.push({ when: 'This week', items: [
      `Try the quick win "${wins[0].title.toLowerCase()}" for 7 days`,
      'Write one sentence describing the person you\'re becoming and put it somewhere you\'ll see it',
      'Share one thing from this reflection with someone you trust',
    ] });
    steps.push({ when: 'This month', items: [
      `${areas[0].quarters[0]} and ${areas[0].quarters[1].toLowerCase()}`,
      `Start small on ${lower(areas[1].topic.label)}: ${areas[1].quarters[0].toLowerCase()}`,
      wins[1] ? `Add a second habit: ${wins[1].title.toLowerCase()}` : 'Add a second habit',
    ] });
    steps.push({ when: 'In 90 days', items: [
      areas[0].quarters[2],
      areas[2].quarters[1],
      'Come back to Reflect with fresh exports and compare it to this year',
    ] });
    return steps;
  }

  // Shown only when worry language is high or rising. EchoJournal participants rated
  // "encourages real-world support" 4 or 5 out of 5 (72%) and wanted clear limits.
  function supportNote(a, g) {
    const n = Math.max(1, a.totals.userMessages);
    const rising = g.cards.some((c) => c.kind === 'care');
    if (rate(a.signals.worry, n) < 0.07 && !rising) return null;
    return 'You carried a lot this year. Talking it through with a friend, family member, mentor or counselor can make it lighter. Reflect is not a therapist. If things ever feel like too much, you can call or text 988 (in the US) any time.';
  }

  // Three journaling prompts in the formats people preferred: event, emotion, goal.
  function reflectionPrompts(a, b) {
    const core = lower(b.core.label);
    return [
      { kind: 'Moment', q: `What's one moment in ${core} this year that you're proud of?` },
      { kind: 'Feeling', q: 'How did you feel for most of this year, and when did that start to change?' },
      { kind: 'Next', q: "What's one thing you'd do differently next year, and what's one thing you'd keep exactly the same?" },
    ];
  }

  function buildReport(a) {
    const g = growth(a);
    const b = becoming(a, g);
    const wins = quickWins(a);
    const areas = focusAreas(a, g, b);
    return {
      analysis: a,
      support: supportNote(a, g),
      prompts: reflectionPrompts(a, b),
      patterns: hiddenPatterns(a),
      growth: g,
      becoming: b,
      wins,
      focus: areas,
      steps: nextSteps(a, wins, areas),
    };
  }

  const api = { buildReport, hiddenPatterns, growth, becoming, quickWins, focusAreas, nextSteps, topicShifts, monthName };
  root.ReflectInsights = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
