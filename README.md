# Reflect: your AI year in review

**Reflect turns your ChatGPT, Claude, or Gemini data export into a private, optimistic year in review.** It shows what you spent the most time thinking about, the patterns in your conversations you might not have noticed, how you grew over the year, who you seem to be becoming, and what to focus on next.

Everything runs in your browser. Your files are never uploaded, and there's no server, account, or tracking.

**▶ Live demo: [wzarwolo.github.io/reflect-ai-year-in-review](https://wzarwolo.github.io/reflect-ai-year-in-review/)**

> Try it in 10 seconds: open the live demo and click **Try a demo year**. It generates a realistic, fictional year of conversations for a student who starts out stressed about school and ends the year leading a club and building projects.

---

## Why I built this

People tell AI assistants things they don't say anywhere else: the 1 AM worries, the resume rewrites, the "should I?" questions. A year of those messages is a detailed record of what someone cared about and how they changed. That record usually sits unused in a settings menu.

Reflect is a human-centered analytics project. The goal is to take raw behavioral data and give it back to the person in a form that is **useful, kind, and actionable**. People should come away feeling reflective and hopeful, not judged.

## Grounded in user research

Reflect builds on **EchoJournal**, an HCI research project I co-authored at UNC Charlotte on AI-assisted emotional reflection. We surveyed 68 people about how they reflect and what they want (and fear) from AI. In a follow-up evaluation, 92.9% of 42 participants preferred our user-centered redesign to existing journaling apps. These findings shaped Reflect's design:

| What participants told us | What Reflect does about it |
|---|---|
| **71%** named privacy as their top concern with AI reflection tools | Everything runs in the browser. A "what I read / never did" panel opens every report. |
| **54%** worried AI would misinterpret them | Every insight has a **Why this?** with the exact count behind it, and a **Not quite** button. You are the authority on your own life. |
| **72%** rated "AI clearly states its limits" 4 or 5 out of 5 | A plain "not a therapist" line, and hedged language for anything interpretive. |
| **72%** wanted to be nudged toward real-world support | When worry is high or rising, a gentle note points to friends, mentors, or counselors (and 988). Next steps include sharing one insight with someone you trust. |
| **49%** preferred AI feedback that is optional and user-triggered | **You choose what to open**: every section is its own screen, details open only when you click in, and quotes from your chats can be hidden with one switch. |
| Open writing was preferred **45 to 2** over mood sliders | The report ends with three open prompts (a moment, a feeling, a next step) that drop into your letter to future you. |
| **68%** wanted it to "identify patterns over time" | **Then vs. now**: the conversations and words that defined each half of your year. |
| Participants wanted control over what is tracked | **Leave a topic out**: pick any life area to exclude, and every number recalculates. |

## What you get

| Section | What it shows |
|---|---|
| **Where your mind went** | Your topics ranked by estimated active time across 14 life areas (career, school, tech, health, relationships, money, leadership, purpose, and more). Click a topic to see the conversations behind it. |
| **Your year, month by month** | A stacked monthly chart of your top themes, so you can see your attention shift. |
| **What your AI picked up on** | Pattern cards that each open into their own page with direct quotes from your chats, its evidence, a question to sit with, and a "does this fit you?" check. Also the words you kept coming back to. Patterns you may not know about yourself: night owl vs. early bird, how often you seek reassurance, perfectionism, how much of your thinking is for other people, the topic you keep returning to, the topic you write the most about, and how your AI's *memory* of you compares with how you actually spend your time. |
| **How you've grown** | First half vs. second half of the year: less worry, more action language, less self-doubt, deeper questions, and rising and fading topics. Also a "year in chapters" timeline. |
| **Who you're becoming** | An identity built from your fastest-growing themes (e.g. *The Inventive Leader*), with a short narrative and traits. |
| **Quick wins** | Six small quality-of-life changes picked from your own patterns, framed as one-week experiments you can opt into. |
| **Next year** | Three focus areas (build on, rebalance, stretch), each with a plan for every quarter. |
| **Next steps** | A this week / this month / 90-day checklist that saves progress in your browser, a letter to your future self, and **Save as PDF**. |

## Supported exports

| Source | How to export | What to drop in |
|---|---|---|
| ChatGPT | Settings › Data controls › Export data | The `.zip`, or `conversations.json` |
| Claude | Settings › Privacy › Export data | The `.zip`, or `conversations.json` / `memories.json` |
| Gemini | takeout.google.com › My Activity › Gemini Apps (JSON) | `MyActivity.json` |
| Any AI memory | Copy your saved memories | Paste into the memory box, or drop a `.txt` / `.md` |

You can combine sources. Drop a ChatGPT zip and a Claude zip together and Reflect merges them into one year.

## How it works

```
 export files ──► parsers.js ──► analyzer.js ──► insights.js ──► app.js
 (.zip/.json/.txt)  normalize      numbers         human language   charts + UI
```

1. **Parsing** (`js/parsers.js`): Detects each format automatically and normalizes it into `{ conversations, memories }`. It includes a dependency-free ZIP reader built on the browser's native `DecompressionStream`, so whole export archives work without extracting them first.
2. **Analysis** (`js/analyzer.js`):
   - **Topics:** A keyword taxonomy across 14 life areas, scored on *your* words only (assistant replies are ignored). Conversation titles count 3×, and topics under 15% of a conversation's signal are dropped as noise.
   - **Time:** Estimated active minutes = time to type your message (~35 wpm) + time to read the reply (~230 wpm). This holds up even when exports have missing or inconsistent timestamps.
   - **Language signals:** Per-message markers for worry, hope, agency ("I decided", "I'm going to"), self-doubt ("should I", "is it okay"), polishing, focus on others, gratitude, and self-care.
3. **Insights** (`js/insights.js`): Rule-based and transparent. Each insight has a threshold and a template, and every observation is written as a strength or an invitation, never a verdict. Growth compares the first and second half of the selected period.
4. **UI** (`js/app.js`): Vanilla JS with hand-built SVG charts, hover tooltips, keyboard focus, "show as table" views, dark mode, reduced-motion support, and print styles.

**Design choices**
- **Privacy first:** No backend, no network calls, no external fonts or libraries. Checklist progress and your letter are stored in `localStorage` only.
- **Explainable over clever:** Every number on screen comes from a rule you can read in the code. There's no black-box model deciding who you are.
- **Tone is a feature:** The copy was written to be encouraging and specific. The README and on-page footer say plainly that insights are reflective estimates, not diagnoses.

## Run it locally

No build step and no dependencies.

```bash
git clone https://github.com/wzarwolo/reflect-ai-year-in-review.git
cd reflect-ai-year-in-review
python3 -m http.server 8000
```

Then open <http://localhost:8000>. You can also double-click `index.html`.

## Tests

Open <http://localhost:8000/tests/tests.html> while the server is running. There are 23 browser tests covering every parser (including a real deflate-compressed `.zip`), topic scoring edge cases (e.g. "start" must not count as "art"), period filtering, topic exclusion, recurring-word counting, evidence on every insight, quotes that only ever come from your own messages, data-grounded reflective questions, the demo story arc, and report completeness for very small datasets.

## Project structure

```
index.html            Upload screen + report shell
css/styles.css        Warm light/dark theme, print styles
js/parsers.js         ChatGPT / Claude / Gemini / memory / ZIP parsing
js/analyzer.js        Topic taxonomy, time estimates, monthly rhythm, language signals
js/insights.js        Patterns, growth, identity, quick wins, focus areas, next steps
js/sample-data.js     Seeded generator for the fictional demo year
js/app.js             Rendering, SVG charts, tooltips, checklist, letter
tests/tests.html      In-browser test suite
skill/                Agent skill version: SKILL.md + local Python analyzer and HTML renderer
```

## Agent skill

`skill/reflect-year-in-review/` packages Reflect as a skill for AI agents. A stdlib-only Python script turns exports into aggregate metrics (never message text), the agent writes the reflection under the same research-based rules (evidence, limits, user control, reflect-first), and a second script renders a self-contained HTML report.

## Roadmap

- Optional "deep read" mode that sends a summarized, user-approved profile to an LLM API for richer narrative insights
- Year-over-year comparison ("you in 2025 vs. you in 2026")
- Shareable image card for "Who you're becoming"
- Custom topics: let users add their own life areas and keywords

## Built with

HTML, CSS, vanilla JavaScript, SVG. No frameworks. Built by [Wannie Zarwolo](https://github.com/wzarwolo), a CS (Human-Computer Interaction) and Psychology student at UNC Charlotte.
