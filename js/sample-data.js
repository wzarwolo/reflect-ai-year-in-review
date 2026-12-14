/*
 * Reflect — demo year
 * Generates a realistic, fictional year of AI conversations for "Jordan", a student
 * who starts the year stressed about school and ends it leading a club and building things.
 * Output mimics real export files (ChatGPT + Claude formats + a memory list), so the demo
 * runs through the exact same parsers as real uploads. Deterministic (seeded).
 */
(function (root) {
  'use strict';

  function rng(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // [title, [user messages...]] — phase 0 = early-year voice, phase 1 = late-year voice
  const BANK = {
    school: [
      [['Stats midterm panic', ['I have a statistics midterm friday and I feel so behind. should I just cram tonight?', 'can you explain p-values like I\'m five', 'I\'m stressed, is it normal to forget everything right before an exam?']],
        ['Psych essay outline', ['help me outline a psychology essay on memory and sleep', 'is it okay if my thesis is kind of simple?', 'can you make the intro sound more professional']],
        ['Study schedule for finals', ['I\'m overwhelmed with finals, can you make me a study schedule for 4 classes', 'should I study at night or morning, I\'m not sure', 'thanks this helped']]],
      [['Research methods project', ['I want to run a small survey study for my research methods class on how students use AI for studying', 'help me design questions that avoid bias', 'I decided to pilot it with my club members first']],
        ['Explaining regression to my study group', ['my study group is confused about regression, help me explain it simply for them', 'can you give me a quick example with real data', 'thank you, they got it!']]],
    ],
    career: [
      [['Resume for internship', ['can you look at my resume, I\'m applying for an internship and I\'m not sure it\'s good enough', 'make this bullet sound more professional', 'rewrite it again but shorter', 'should I include my starbucks job?']],
        ['Interview nerves', ['I have my first real interview tomorrow and I\'m so nervous', 'what do I say for tell me about yourself', 'am I underqualified if I don\'t know SQL well?']],
        ['LinkedIn headline', ['help me write a linkedin headline, I don\'t know what I\'m doing', 'make it sound better', 'tweak it one more time']]],
      [['Offer negotiation', ['I got the offer!! I\'m so excited', 'how do I negotiate salary without sounding ungrateful', 'I\'m going to ask for 8% more, help me write the email']],
        ['Coffee chat questions', ['I want to set up 5 coffee chats with product managers this month', 'give me thoughtful questions to ask about their career path', 'my goal is to understand which role fits me best']],
        ['Elevator pitch for career fair', ['I\'m leading our club\'s table at the career fair, help me write an elevator pitch for me and one for the team', 'make it confident not cocky']]],
    ],
    mind: [
      [['Feeling behind everyone', ['I feel like everyone around me has it figured out and I\'m behind', 'is it normal to feel like an imposter in your major?', 'I\'m not sure how to stop overthinking at night']],
        ['Can\'t stop procrastinating', ['why do I procrastinate on things I actually care about', 'I\'m exhausted and stressed and nothing is getting done', 'should I take a break or push through?']],
        ['Anxiety before presentations', ['I get so anxious before presentations that my hands shake', 'any coping tricks that actually work?']]],
      [['Journaling prompts', ['I started journaling and I want prompts about growth', 'something to help me notice how far I\'ve come', 'thanks, I love these']],
        ['Handling a busy season calmly', ['I have a lot going on but I feel more confident than last semester', 'help me plan rest days so I don\'t burn out']]],
    ],
    tech: [
      [['Python loop error', ['why does my python for loop skip the last item', 'I don\'t know what an index error means']],
        ['SQL basics', ['can you explain SQL joins with an example', 'is it okay that this is confusing?']]],
      [['Building a habit tracker app', ['I want to build a habit tracker app with react for my portfolio', 'help me plan the database and api', 'I started the frontend, here\'s my component, what can I improve', 'let\'s build the dashboard next']],
        ['Dashboard for club data', ['I\'m building a dashboard in tableau to show our club\'s event attendance', 'what charts would help the board make decisions', 'I launched it and the team loves it']],
        ['Deploying to GitHub Pages', ['how do I deploy my app to github pages', 'it worked! next step is a custom domain']]],
    ],
    leadership: [
      [['Club meeting agenda', ['I\'m an officer for a club now and I have to run a meeting, help me make an agenda', 'what if nobody talks? I\'m nervous']]],
      [['Planning a fundraiser', ['I\'m leading our chapter\'s spring fundraiser, help me plan it', 'my team is 6 people, how do I delegate without micromanaging', 'my goal is to raise $1,500 for scholarships for our members']],
        ['Onboarding new members', ['help me design an onboarding workshop for our new club members', 'I want everyone to feel like they belong', 'our team wants a mentor program too, help me plan it']],
        ['Running the board meeting', ['I\'m president next semester, help me plan the board meeting and vision for the year', 'how do I give feedback to an officer kindly', 'I decided to create a mentorship track for first-years']],
        ['Sponsor outreach email', ['write an email to a company asking them to sponsor our community event', 'make it shorter and warmer']]],
    ],
    home: [
      [['Morning routine reset', ['I keep waking up late and my mornings are chaos, help me build a routine', 'should I use a planner or calendar app?']],
        ['Weekly schedule', ['help me fit work, class, and club into a weekly schedule, I\'m overwhelmed', 'make a time management plan for me']]],
      [['Sunday reset routine', ['I want a 20 minute sunday reset routine to organize my week', 'my goal is to protect my mornings for focus work']]],
    ],
    relationships: [
      [['Roommate conflict', ['my roommate keeps leaving dishes and I don\'t know how to bring it up', 'is it okay to set boundaries even if it feels awkward?']],
        ['Birthday gift for mom', ['help me think of a meaningful birthday gift for my mom under $50']]],
      [['Making time for friends', ['I\'ve been so busy, help me plan a monthly dinner with my friends', 'thanks, sending it to the group chat now']]],
    ],
    money: [
      [['First budget', ['I just got a paycheck and I have no idea how to budget', 'should I save or pay off my credit card first?']]],
      [['Roth IRA basics', ['I want to open a roth ira, explain it simply', 'I decided to automate $50 a month']]],
    ],
    health: [
      [['Sleep schedule', ['I\'ve been staying up until 2am and I\'m exhausted, how do I fix my sleep schedule']]],
      [['Couch to 5K', ['I want to train for a 5k this spring, give me a running plan', 'week 3 done! I\'m proud of myself', 'how should I stretch after running']],
        ['Meal prep for energy', ['help me plan high protein lunches for busy weeks', 'I want more energy for my afternoon classes']]],
    ],
    style: [
      [['Interview outfit', ['what should I wear to a business casual interview', 'is this outfit okay or too much?']]],
      [['Headshot day', ['I\'m getting a headshot for linkedin, what style should I wear to look confident']]],
    ],
    creativity: [
      [['Instagram caption', ['write a caption for my instagram post about finishing the semester']]],
      [['Personal brand content', ['I want to post on linkedin about what I learned leading a fundraiser, help me write it', 'make it sound like me, not corporate']]],
    ],
    purpose: [
      [['What do I want', ['I don\'t know what I want to do with my life', 'am I too late to figure out my purpose?']]],
      [['Five-year vision', ['help me write a five year vision for my career and life', 'I want my impact to be helping other people break into tech', 'I\'m excited about who I\'m becoming']],
        ['My values', ['help me name my core values from these stories about my year', 'I decided my values are growth, community, and courage']]],
    ],
    travel: [
      [['Weekend trip budget', ['plan a cheap weekend trip to the beach with friends']]],
      [['Study abroad planning', ['I want to study abroad next summer, help me plan', 'what do I need for a passport and visa', 'I\'m so excited, I can\'t wait']]],
    ],
  };

  const EARLY = { school: 0.22, career: 0.18, mind: 0.17, tech: 0.08, home: 0.09, relationships: 0.07, money: 0.06, style: 0.05, health: 0.03, leadership: 0.03, creativity: 0.02 };
  const LATE = { leadership: 0.2, tech: 0.19, career: 0.17, school: 0.08, mind: 0.05, health: 0.08, money: 0.05, purpose: 0.07, travel: 0.04, relationships: 0.04, creativity: 0.03 };

  const REPLIES = [
    'Great question. Here is a clear way to think about it, step by step, with a few options you can try right away and what to watch for as you go.',
    'You\'re asking exactly the right thing. Let\'s break it into smaller pieces so it feels manageable, then build a plan you can start today.',
    'Here\'s a draft you can adapt. I kept it concise, specific, and in your voice, and added notes on why each part works.',
    'That feeling is really common, and it doesn\'t mean you\'re behind. Here are a few practical things that help, plus one small step for tonight.',
  ];

  function pickWeighted(weights, r) {
    const entries = Object.entries(weights);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let x = r() * total;
    for (const [k, w] of entries) {
      if ((x -= w) <= 0) return k;
    }
    return entries[0][0];
  }

  function generate(year) {
    year = year || 2026;
    const r = rng(42);
    const chatgpt = [];
    const claude = [];
    let id = 0;
    for (let month = 0; month < 12; month++) {
      const t = month / 11; // 0 early -> 1 late
      const weights = {};
      new Set(Object.keys(EARLY).concat(Object.keys(LATE))).forEach((k) => (weights[k] = (EARLY[k] || 0) * (1 - t) + (LATE[k] || 0) * t));
      const count = 18 + Math.round(t * 14 + r() * 6);
      for (let c = 0; c < count; c++) {
        const topic = pickWeighted(weights, r);
        const bank = BANK[topic];
        const phase = r() < 1 - t ? 0 : 1;
        const pool = bank[phase].length ? bank[phase] : bank[1 - phase];
        const [title, prompts] = pool[Math.floor(r() * pool.length)];
        const day = 1 + Math.floor(r() * 28);
        // Early in the year Jordan thinks late at night; later, mornings take over.
        const late = r() < 0.5 - 0.3 * t;
        const hour = late ? [22, 23, 0, 1][Math.floor(r() * 4)] : 7 + Math.floor(r() * 13);
        const start = new Date(year, month, day, hour, Math.floor(r() * 60));
        const msgs = [];
        prompts.forEach((p, i) => {
          const tUser = new Date(start.getTime() + i * 4 * 60000);
          const tBot = new Date(tUser.getTime() + 30000);
          const reply = REPLIES[Math.floor(r() * REPLIES.length)] + ' ' + REPLIES[Math.floor(r() * REPLIES.length)];
          msgs.push({ role: 'user', text: p, time: tUser });
          msgs.push({ role: 'assistant', text: [reply, reply, reply, reply, reply].join(' '), time: tBot });
        });
        if (r() < 0.35) msgs.push({ role: 'user', text: 'thank you!', time: new Date(start.getTime() + prompts.length * 4 * 60000) });
        id++;
        if (r() < 0.6) chatgpt.push(toChatGPT(id, title, msgs));
        else claude.push(toClaude(id, title, msgs));
      }
    }
    const memory = [
      'Is a student studying computer science with a focus on human-computer interaction.',
      'Works part-time and is active in campus clubs.',
      'Is preparing for internship recruiting and cares about breaking into tech.',
      'Prefers concise, practical answers in a warm tone.',
      'Is training for a 5K.',
      'Is an officer in a student organization and plans events and fundraisers.',
    ].join('\n');
    return { chatgpt, claude, memory };
  }

  function toChatGPT(id, title, msgs) {
    const mapping = {};
    msgs.forEach((m, i) => {
      mapping['n' + i] = { id: 'n' + i, message: { author: { role: m.role }, content: { content_type: 'text', parts: [m.text] }, create_time: m.time.getTime() / 1000 } };
    });
    return { id: 'demo-' + id, title, create_time: msgs[0].time.getTime() / 1000, mapping };
  }

  function toClaude(id, title, msgs) {
    return {
      uuid: 'demo-' + id,
      name: title,
      created_at: msgs[0].time.toISOString(),
      chat_messages: msgs.map((m) => ({ sender: m.role === 'user' ? 'human' : 'assistant', text: m.text, created_at: m.time.toISOString() })),
    };
  }

  /** Returns a dataset in the same shape the parsers produce, by running the real parsers. */
  function demoDataset() {
    const P = root.ReflectParsers;
    const g = generate(2026);
    const a = P.parseFileText('chatgpt/conversations.json', JSON.stringify(g.chatgpt));
    const b = P.parseFileText('claude/conversations.json', JSON.stringify(g.claude));
    const c = P.parseFileText('chatgpt-memory.txt', g.memory);
    return {
      conversations: a.conversations.concat(b.conversations),
      memories: c.memories,
      report: [
        { file: 'Demo ChatGPT export', kind: a.kind, count: a.conversations.length },
        { file: 'Demo Claude export', kind: b.kind, count: b.conversations.length },
        { file: 'Demo memory list', kind: c.kind, count: c.memories.length },
      ],
    };
  }

  const api = { generate, demoDataset };
  root.ReflectSample = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
