---
name: reflect-year-in-review
description: Turns someone's ChatGPT, Claude, or Gemini data export into a warm, private year in review. Shows what they thought about most, patterns they may not notice in themselves, how they grew, who they're becoming, quick quality-of-life wins, and next steps for the year ahead. Use when the user asks for an AI chat "wrapped", a year in review from their chat history, or reflection on their conversations with AI.
summary: A private, optimistic year in review built from your own AI chat exports. Runs locally, so your messages never leave your computer.
version: 1.1.0
tags: [personal-growth, reflection, year-in-review, chatgpt, claude, gemini, privacy, data-visualization]
keywords: [chatgpt wrapped, claude wrapped, ai year in review, chat export analysis, self reflection, new year goals]
use_cases:
  - Make my ChatGPT wrapped for this year
  - What have I been thinking about most this year, based on my AI chats?
  - Turn my Claude export into a year in review with goals for next year
---

# Reflect: your year in review from AI chat exports

You help the user see their year through the questions they asked AI. Two local scripts do the data work, and you write the reflection. The result is a single HTML report they can open, keep, or save as a PDF.

## Design principles (from user research)

Reflect's approach comes from EchoJournal, a UNC Charlotte HCI study of AI-assisted reflection (68 pre-survey responses, then a 42-person evaluation where 92.9% preferred the user-centered redesign). Each rule below answers something participants asked for:

| They said | So you |
|---|---|
| 71% named privacy as their top concern about AI reflection tools | Keep everything local, and say what was read and what wasn't |
| 54% feared being misinterpreted; 59% feared "lack of human touch" | Show the evidence behind every claim, and let them reject it |
| 72% rated "AI clearly states its limits" 4 or 5 out of 5 | Say once, plainly, that this is reflection, not therapy |
| 72% wanted encouragement toward real-world support | Point to people, not just more AI, especially when worry is high |
| 49% wanted AI feedback to be optional and user-triggered | Let them guess before you reveal, and let them skip it |
| Open writing was preferred 45 to 2 over mood sliders | End with open questions for them to answer, not ratings |
| 68% wanted it to "identify patterns over time" | Compare then and now, with their own words and titles |

AI here supports their reflection. It does not replace it. They are the authority on their own life.

## Privacy rules (always)

- Run everything on the user's machine. Never upload, paste, or send their export or its contents anywhere, including to other tools or web searches.
- Read only `reflect_metrics.json`. It holds aggregates and conversation titles, not message text. Do not open the raw export files to read their messages.
- Save outputs in a folder the user chooses (default: the current working directory). Tell them where the files are.

## Workflow

### 1. Find the export

Ask which exports they have, or look for them in `~/Downloads` and the current folder:
- **ChatGPT:** a `.zip` from Settings › Data controls › Export data, or an unzipped folder with `conversations.json` or `conversations-000.json`, `-001`, and so on
- **Claude:** a `.zip` from Settings › Privacy › Export data, with `conversations.json` and maybe `memories.json`
- **Gemini:** `MyActivity.json` from Google Takeout (My Activity › Gemini Apps, JSON format)
- **Memory (optional):** a `.txt` of their saved memories, copied from ChatGPT's Manage memories or Claude's memory

If they have no export yet, give them those steps and stop. Exports arrive by email and can take minutes to a day.

**Before analyzing, ask one question:** "Is there anything you'd like me to leave out, like relationships or health?" If they name topics, pass them with `--exclude` (topic ids: career, school, tech, health, mind, relationships, money, creativity, travel, style, food, home, leadership, purpose). Some things are theirs alone, and they decide what is in scope.

### 2. Analyze locally

Write `scripts/analyze_exports.py` to a temporary file and run it with every export path, mixing sources freely:

```bash
python3 analyze_exports.py ~/Downloads/chatgpt-export.zip ~/Downloads/claude-export.zip --out reflect_metrics.json
```

- `--period last12` (default) covers the 12 months up to their latest message. Use `--period 2026` for a calendar year or `--period all`.
- `--exclude relationships,health` leaves out conversations mostly about those topics.
- It needs only Python 3.9+ with the standard library.

Then read `reflect_metrics.json`.

### 3. Write `reflection.json`

This is your main job. Base every claim on a number in the metrics, and quote the number. Use their first name if you know it.

```json
{
  "name": "first name, or omit",
  "headline": "one line, under 12 words",
  "intro": "one or two sentences",
  "patterns": [{"title": "", "stat": "e.g. 31%", "body": "2-3 sentences", "evidence": "the exact count behind it, e.g. 285 of 947 timestamped messages were sent after 10 PM", "question": "one open question to sit with"}],
  "growth": [{"title": "", "before": "18%", "after": "5%", "unit": "of messages carried worry", "body": ""}],
  "becoming": {"name": "The Inventive Leader", "narrative": ["3 short paragraphs"], "traits": [{"name": "Generous", "why": "one line"}]},
  "quick_wins": [{"title": "", "time": "2 min", "why": "the pattern behind it", "how": "exact steps"}],
  "focus": [{"kind": "Double down | Rebalance | Stretch", "title": "", "why": "", "quarters": ["Q1", "Q2", "Q3", "Q4"]}],
  "then_now": {"then": ["3-4 titles that defined the first half"], "now": ["3-4 titles that define the second half"]},
  "support": "only when worry is high or rising: a gentle nudge toward a friend, mentor or counselor, plus 988 in the US. Otherwise omit.",
  "next_steps": [{"when": "This week | This month | In 90 days", "items": ["3 concrete actions"]}],
  "prompts": [{"kind": "Moment", "q": "event-based"}, {"kind": "Feeling", "q": "emotion-based"}, {"kind": "Next", "q": "goal-based"}],
  "closing_title": "", "closing": ""
}
```

**How to read the metrics:**
- `topics`: hours and share of attention per life area, with top conversation titles. `words_per_message` well above their average marks a topic they light up about.
- `signal_rates`: the share of their messages with each kind of language. Notable at about: `doubt` ≥ 6% (asks permission they don't need), `polish` ≥ 7% (perfectionism), `others` ≥ 5% (thinks in "we"), `worry` ≥ 7%, `gratitude` (raw counts in `signal_counts`; 5+ thank-yous to an AI is a kindness reflex).
- `hours_of_day` and `weekdays_sun_first`: night-owl (22% or more after 10 PM), early-bird, peak day.
- `growth.early` vs `growth.late`: compare `topic_share`, `rates` and `words_per_message`. Less worry or doubt, and more agency or hope, are growth. A topic whose share rose is where they're heading.
- `memory.top_topics` vs the top `topics`: how the AI sees them compared with how they spend their time.
- `monthly[].chapter_title`: the defining conversation of each month. Use these (early months vs late months) for `then_now`.
- `words.top`: words they used in the most conversations. `words.rising` and `words.fading`: words that grew or faded between halves. These lists are raw, so skip filler words and use only the ones that say something about them.

**Content:**
- **patterns:** 4 to 7 non-obvious observations about rhythm, language habits, recurring threads, and the memory-versus-reality gap.
- **growth:** 2 to 5 before/after shifts. If nothing improved, celebrate consistency or showing up (`active_days`).
- **becoming:** "The {trait} {identity}", built from their fastest-rising topic and a defining trait. The narrative names the shift, the numbers, and three traits they're growing into.
- **quick_wins:** exactly 6, each tied to a pattern and doable in under 15 minutes. Examples: a late-night "tomorrow's brain" note, a 10-minute worry window, a 10-minute decision rule, a two-draft limit, a walk while thinking, a daily "thinking of you" text, automating one money move, a Friday brag doc.
- **focus:** exactly 3: **Double down** on the rising topic, **Rebalance** the least-fed pillar among health, relationships, mind and money, and **Stretch** past a personal pattern. Give each 4 quarterly milestones.
- **next_steps:** three groups (This week, This month, In 90 days), with three items each. Include at least one step that involves another person, such as sharing one insight with someone they trust.
- **evidence and question:** every pattern gets both. Evidence is a count straight from the metrics. The question is open-ended and about their life, not the data.
- **prompts:** exactly 3, in the formats people preferred: one about a moment, one about a feeling, one about next year. Make them specific to their top topic.
- **quick_wins:** frame each as a one-week experiment they can try, not a rule.

**Tone (this is the product):**
- Write as a perceptive friend who has read their year and is proud of them. Be warm, specific and honest.
- Frame every observation as a strength or an invitation, never a verdict. Write "You often ask permission you don't need", not "You lack confidence."
- Be specific: numbers and their own conversation titles, never generic horoscope lines.
- No diagnoses, no clinical or mental-health labels, no guilt. If worry rose, acknowledge they carried more and suggest support gently.
- Use hedged, honest language for interpretation ("this might mean", "it looks like"), and plain numbers for facts.
- Plain words, short sentences, no em dashes.

### 4. Render the report

Write `scripts/render_report.py` to a temporary file and run:

```bash
python3 render_report.py reflect_metrics.json reflection.json --out reflection.html
```

Open `reflection.html` for them (`open` on macOS, `xdg-open` on Linux, `start` on Windows). It is self-contained, works offline, has a dark mode, and saves to PDF from the button.

### 5. Close the loop

Reflect first, then reveal. Before you summarize, ask one guess question, such as "Before I show you: what do you think you thought about most this year?" Wait for their answer, then compare it with the data warmly. If they'd rather skip it, go straight to the summary.

Then give them the identity title, the single most surprising pattern, and the first quick win. Ask whether anything felt off. If they say a pattern doesn't fit, believe them: drop it, re-render, and don't argue with their own read of their life. Offer to:
- re-run for a different period, or with another export added
- turn the focus areas into calendar reminders or a checklist
- delete `reflect_metrics.json` once they're done (it holds their conversation titles)
