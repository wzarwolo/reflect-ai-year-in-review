#!/usr/bin/env python3
"""
Reflect: analyze AI chat exports locally (ChatGPT, Claude, Gemini, memory lists).

Usage:
  python3 analyze_exports.py PATH [PATH ...] [--period last12|all|YYYY] [--out reflect_metrics.json]

PATH can be an export .zip, an unzipped export folder, or individual files
(conversations*.json, memories*.json, MyActivity.json, memory .txt/.md).

Privacy: runs entirely on this machine with the Python standard library.
It writes aggregate numbers and conversation titles only. Message text
never appears in the output, so the agent never needs to read your chats.
"""
import argparse, json, os, re, sys, zipfile
from collections import defaultdict
from datetime import datetime, timezone

# ---- data: topic taxonomy (keywords match as word prefixes) ----
TOPICS = {
    "career": ("Career & Ambition", "career job resume résumé interview internship intern recruit hiring salary linkedin promotion manager boss coworker employer networking workplace application apply hire professional portfolio|cover letter|offer letter|elevator pitch"),
    "school": ("School & Learning", "class exam study homework course lecture gpa professor semester assignment essay thesis research quiz midterm final learn explain tutor textbook psychology statistics major degree|grad school"),
    "tech": ("Tech & Building", "code coding python javascript java sql react api bug debug function algorithm database html css git github app website ai model prompt dashboard excel tableau figma prototype automate script deploy|machine learning"),
    "health": ("Body & Health", "workout gym run running marathon 5k 10k exercise sleep diet protein calorie doctor health symptom stretch yoga steps hydrat weight injury cardio pilates energy vitamin|rest day"),
    "mind": ("Mind & Emotions", "anxious anxiety stress overwhelm feel feeling sad lonely burnout therapy therapist mental confidence motivat procrastinat worry worried afraid scared imposter self-esteem journal mindful meditat emotion overthink cope coping self-care|burned out"),
    "relationships": ("People & Relationships", "friend boyfriend girlfriend partner dating relationship family mom dad mother father sister brother roommate crush breakup wedding birthday gift apologize boundaries boundary"),
    "money": ("Money & Security", "budget money saving savings invest credit debt loan rent tax paycheck finance financial spending 401k roth ira bank afford income|emergency fund|side hustle"),
    "creativity": ("Creativity & Expression", "poem story design draw paint music song art photo video content instagram tiktok aesthetic creative blog caption podcast novel sketch playlist|personal brand"),
    "travel": ("Travel & Adventure", "travel trip flight hotel itinerary visa passport beach vacation abroad airbnb packing explore destination|road trip|study abroad"),
    "style": ("Style & Self-Image", "outfit style fashion wear dress hair makeup skincare shoes wardrobe nails headshot capsule|look good"),
    "food": ("Food & Nourishment", "recipe cook meal dinner lunch breakfast bake grocery groceries snack vegan restaurant|meal prep"),
    "home": ("Routines & Daily Life", "routine schedule calendar productivity productive habit morning chore apartment planner to-do todo organize declutter clean focus|time management|night routine"),
    "leadership": ("Leadership & Community", "lead leader leadership team club organization members event volunteer community mentor president meeting fundraising fundraiser chapter board officer workshop delegate onboard panel sponsor"),
    "purpose": ("Purpose & Big Questions", "purpose meaning future goal dream legacy faith god spiritual values identity philosophy calling fulfill impact vision becoming|who am i|five years|5 years"),
}
SIGNALS = {
    "worry": "anxious|anxiety|stress|stressed|overwhelm|worried|worry|scared|afraid|nervous|panic|stuck|behind|imposter|failing|burnout|burned out|exhausted|drained|not good enough",
    "hope": "excited|grateful|happy|proud|hope|confident|thrilled|glad|amazing|finally|landed|accepted|love this|can't wait|looking forward",
    "agency": "i want to|i'm going to|im going to|i will|i plan to|my goal|i decided|i started|i'm starting|i launched|i'm leading|next step",
    "doubt": "should i|is it okay|is it ok|is it normal|not sure|i don't know|idk|am i|good enough|too late|is this bad|do you think i",
    "polish": "perfect|polish|rewrite|reword|make it sound|more professional|make this better|improve this|tweak|one more time|shorter|more concise|proofread",
    "others": "my team|my friend|my members|my mom|my sister|my brother|my family|for them|help them|my students|my mentee|my club|our club|our team",
    "gratitude": "thank you|thanks|thx|appreciate|this helped",
}
SIG_RE = {k: re.compile(r"\b(?:" + v + r")\b") for k, v in SIGNALS.items()}
WORD_RE = re.compile(r"[a-z0-9'\-]+")
Q_RE = re.compile(r"\?\s*$|^(how|what|why|should|can|could|is|are|do|does|which|when|where|who)\b", re.I)


def build_matcher():
    single, phrases = [], []
    for tid, (_, kw) in TOPICS.items():
        words, *ph = kw.split("|")
        single += [(w, tid) for w in words.split()]
        phrases += [(p, tid) for p in ph]
    cache = {}

    def hits(tok):
        if tok not in cache:
            cache[tok] = [t for k, t in single if (tok == k if len(k) <= 3 else tok.startswith(k) and len(tok) - len(k) <= 4)]
        return cache[tok]

    def score(text):
        low = text.lower()
        s = defaultdict(float)
        for tok in WORD_RE.findall(low):
            for t in hits(tok):
                s[t] += 1
        for p, t in phrases:
            if p in low:
                s[t] += 2
        return s
    return score


# ---- parsing ----
def to_dt(v):
    if v in (None, ""):
        return None
    try:
        if isinstance(v, (int, float)):
            return datetime.fromtimestamp(v / 1000 if v > 1e12 else v, tz=timezone.utc).astimezone()
        return datetime.fromisoformat(str(v).replace("Z", "+00:00")).astimezone()
    except Exception:
        return None


def parse_chatgpt(data):
    out = []
    for c in data:
        msgs = []
        for n in (c.get("mapping") or {}).values():
            m = (n or {}).get("message") or {}
            role = (m.get("author") or {}).get("role")
            if role not in ("user", "assistant"):
                continue
            parts = (m.get("content") or {}).get("parts") or []
            text = "\n".join(p if isinstance(p, str) else (p.get("text", "") if isinstance(p, dict) else "") for p in parts).strip()
            if text:
                msgs.append((to_dt(m.get("create_time")) or to_dt(c.get("create_time")), role, text))
        msgs.sort(key=lambda x: x[0].timestamp() if x[0] else 0)
        out.append({"source": "ChatGPT", "title": c.get("title") or "Untitled chat", "messages": msgs})
    return out


def parse_claude(data):
    out = []
    for c in data:
        msgs = []
        for m in c.get("chat_messages") or []:
            text = m.get("text") or "\n".join(x.get("text", "") for x in (m.get("content") or []) if isinstance(x, dict))
            if text.strip():
                role = "user" if m.get("sender") in ("human", "user") else "assistant"
                msgs.append((to_dt(m.get("created_at")) or to_dt(c.get("created_at")), role, text.strip()))
        out.append({"source": "Claude", "title": c.get("name") or "Untitled chat", "messages": msgs})
    return out


def parse_gemini(data):
    days = defaultdict(list)
    for it in data:
        t = to_dt(it.get("time"))
        text = re.sub(r"^(Prompted|Asked|Searched for)\s+", "", str(it.get("title", ""))).strip()
        if t and text:
            days[t.date().isoformat()].append((t, "user", text))
    return [{"source": "Gemini", "title": v[0][2][:60], "messages": sorted(v, key=lambda x: x[0])} for v in days.values()]


def memory_lines(obj):
    if isinstance(obj, str):
        return [s.strip(" -*•\t") for s in re.split(r"\n+|(?<=[.!?])\s+(?=[A-Z])", obj) if len(s.strip()) > 8]
    if isinstance(obj, list):
        return [l for x in obj for l in memory_lines(x)]
    if isinstance(obj, dict):
        return [l for k, v in obj.items() if not re.search(r"uuid|id$|date|time|created|updated", k, re.I) for l in memory_lines(v)]
    return []


def parse_one(name, text, ds, report):
    base = os.path.basename(name).lower()
    is_mem = "memor" in base
    try:
        data = json.loads(text) if base.endswith(".json") else None
    except Exception:
        report.append((name, "unreadable JSON"))
        return
    if data is None:
        if is_mem or base.endswith((".txt", ".md")):
            ds["memories"] += memory_lines(text)
            report.append((name, "memory"))
        return
    if is_mem:
        ds["memories"] += memory_lines(data)
        report.append((name, "memory"))
    elif isinstance(data, list) and data and isinstance(data[0], dict):
        first = data[0]
        if "mapping" in first:
            got = parse_chatgpt(data)
        elif "chat_messages" in first:
            got = parse_claude(data)
        elif "time" in first and re.search(r"gemini|bard", str(first.get("header", "")) + str(first.get("products", "")), re.I):
            got = parse_gemini(data)
        else:
            return
        ds["conversations"] += got
        report.append((name, f"{got[0]['source']} conversations: {len(got)}"))


WANTED = re.compile(r"^(conversations[^/]*|memories[^/]*|memory[^/]*|myactivity|my activity)\.(json|txt|md)$|memor[^/]*\.(txt|md|json)$")


def load(paths):
    ds, report = {"conversations": [], "memories": []}, []
    for p in paths:
        p = os.path.expanduser(p)
        if os.path.isdir(p):
            for root, _, files in os.walk(p):
                for f in files:
                    if WANTED.search(f.lower()):
                        with open(os.path.join(root, f), encoding="utf-8", errors="replace") as fh:
                            parse_one(os.path.join(root, f), fh.read(), ds, report)
        elif p.lower().endswith(".zip"):
            with zipfile.ZipFile(p) as z:
                for n in z.namelist():
                    if "__MACOSX" not in n and WANTED.search(n.split("/")[-1].lower()):
                        parse_one(n, z.read(n).decode("utf-8", "replace"), ds, report)
        elif os.path.isfile(p):
            with open(p, encoding="utf-8", errors="replace") as fh:
                parse_one(p, fh.read(), ds, report)
        else:
            report.append((p, "not found"))
    return ds, report


# ---- analysis ----
STOP = set(("about after again also always another anything around because been before being between both cannot could does doing down during each even every from have having here into itself just know like make more most much need never only other over really same should some something such than that their them then there these they thing things this those through under until very want what when where which while will with would your yours please thanks thank help write rewrite give tell still using used doesn't don't didn't can't i'm i've it's you're let's okay yeah sure maybe today time good better best great kind little able going come take look feel think first last next ways example text message messages answer question questions version draft words sentence paragraph format list point points following based include including keep right well explain sound sounds describe summarize create generate work working mean means response reply email emails concise thoughts respond return sent took string").split())
WORD_RE = re.compile(r"[a-z][a-z'\-]{3,}")


def words_of(text):
    return {w for w in (x[:-2] if x.endswith("'s") else x for x in WORD_RE.findall(text.lower())) if len(w) > 3 and w not in STOP and not w.startswith("http")}


def analyze(ds, period, exclude=()):
    score = build_matcher()
    stamps = [m[0] for c in ds["conversations"] for m in c["messages"] if m[0]]
    latest = max(stamps) if stamps else None

    def keep(t):
        if t is None or period == "all":
            return True
        if period == "last12":
            return latest is None or (latest.replace(year=latest.year - 1) < t <= latest)
        return str(t.year) == period

    topics = defaultdict(lambda: {"minutes": 0.0, "messages": 0.0, "words": 0.0, "titles": []})
    monthly = defaultdict(lambda: defaultdict(float))
    hours, weekdays = [0] * 24, [0] * 7
    sig = defaultdict(int)
    days, total_min, n_user, n_words, n_q, n_convs = set(), 0.0, 0, 0, 0, 0
    sources = defaultdict(int)
    n_excluded, wmonth = 0, defaultdict(lambda: defaultdict(int))

    for c in ds["conversations"]:
        msgs = [m for m in c["messages"] if keep(m[0])]
        user = [m for m in msgs if m[1] == "user"]
        if not user:
            continue
        s = defaultdict(float)
        for k, v in score(c["title"]).items():
            s[k] += 3 * v
        for m in user:
            for k, v in score(m[2]).items():
                s[k] += v
        tot = sum(s.values())
        mix = {k: v for k, v in s.items() if tot and v / tot >= 0.15} or {"other": 1.0}
        t2 = sum(mix.values())
        mix = {k: v / t2 for k, v in mix.items()}
        if max(mix, key=mix.get) in exclude:
            n_excluded += 1
            continue
        n_convs += 1
        sources[c["source"]] += 1

        cmin, cwords = 0.0, 0
        for i, m in enumerate(msgs):
            if m[1] != "user":
                continue
            w = len(m[2].split())
            reply = len(msgs[i + 1][2].split()) if i + 1 < len(msgs) and msgs[i + 1][1] == "assistant" else 120
            cmin += max(0.5, w / 35 + reply / 230)
            cwords += w
        first = next((m[0] for m in user if m[0]), None)
        mk = first.strftime("%Y-%m") if first else None
        for k, share in mix.items():
            b = topics[k]
            b["minutes"] += cmin * share
            b["messages"] += len(user) * share
            b["words"] += cwords * share
            if share >= 0.34:
                b["titles"].append((cmin, c["title"]))
            if mk:
                monthly[mk][k] += cmin * share
        if mk:
            for w in set().union(*(words_of(m[2]) for m in user)):
                wmonth[mk][w] += 1
            monthly[mk]["_minutes"] += cmin
            monthly[mk]["_top"] = max(monthly[mk].get("_top", 0), cmin)
            if cmin >= monthly[mk]["_top"]:
                monthly[mk]["_title"] = c["title"]
        total_min += cmin
        for t, _, text in user:
            low = text.lower()
            n_user += 1
            n_words += len(text.split())
            n_q += bool(Q_RE.search(text.strip()))
            hits = {k for k, r in SIG_RE.items() if r.search(low)}
            for k in hits:
                sig[k] += 1
            if t:
                hours[t.hour] += 1
                weekdays[(t.weekday() + 1) % 7] += 1
                days.add(t.date())
                mm = monthly[t.strftime("%Y-%m")]
                mm["_messages"] += 1
                mm["_words"] += len(text.split())
                for k in hits:
                    mm["_" + k] += 1

    months = sorted(monthly)
    label = lambda k: TOPICS[k][0] if k in TOPICS else "Everyday Curiosity"
    topic_list = sorted(
        ({"id": k, "label": label(k), "hours": round(v["minutes"] / 60, 1), "share": round(v["minutes"] / total_min, 3) if total_min else 0,
          "messages": round(v["messages"]), "words_per_message": round(v["words"] / v["messages"], 1) if v["messages"] else 0,
          "top_titles": [t for _, t in sorted(v["titles"], reverse=True)[:5]]} for k, v in topics.items()),
        key=lambda x: -x["hours"])

    def half_stats(keys):
        tm = sum(monthly[k]["_minutes"] for k in keys) or 1
        msgs = sum(monthly[k]["_messages"] for k in keys) or 1
        return {"months": keys, "topic_share": {t["id"]: round(sum(monthly[k][t["id"]] for k in keys) / tm, 3) for t in topic_list},
                "rates": {s: round(sum(monthly[k]["_" + s] for k in keys) / msgs, 3) for s in SIGNALS},
                "words_per_message": round(sum(monthly[k]["_words"] for k in keys) / msgs, 1)}

    mid = len(months) // 2
    growth = {"early": half_stats(months[:mid]), "late": half_stats(months[mid:])} if len(months) >= 2 else None
    def wsum(keys):
        out = defaultdict(int)
        for k in keys:
            for w, n in wmonth[k].items():
                out[w] += n
        return out
    wall, wearly, wlate = wsum(months), wsum(months[:mid]), wsum(months[mid:])
    shift = [(w, wearly[w], wlate[w]) for w in wall if wall[w] >= 4]
    words = {"top": [[w, n] for w, n in sorted(wall.items(), key=lambda x: -x[1])[:14] if n >= 3],
             "rising": [w for w, e, l in sorted(shift, key=lambda x: x[1] - x[2]) if l >= 3 and l >= 2 * max(1, e)][:8],
             "fading": [w for w, e, l in sorted(shift, key=lambda x: x[2] - x[1]) if e >= 3 and e >= 2 * max(1, l)][:6]}
    mem_scores = defaultdict(float)
    for line in ds["memories"]:
        for k, v in score(line).items():
            mem_scores[k] += v

    return {
        "generated": datetime.now().isoformat(timespec="seconds"), "period": period,
        "range": [months[0], months[-1]] if months else None,
        "totals": {"conversations": n_convs, "messages": n_user, "words": n_words, "hours": round(total_min / 60, 1),
                   "active_days": len(days), "excluded_conversations": n_excluded, "question_rate": round(n_q / n_user, 3) if n_user else 0, "sources": dict(sources)},
        "topics": topic_list,
        "monthly": [{"month": k, "hours": round(monthly[k]["_minutes"] / 60, 2), "messages": int(monthly[k]["_messages"]),
                     "chapter_title": monthly[k].get("_title", ""),
                     "topic_hours": {t["id"]: round(monthly[k][t["id"]] / 60, 2) for t in topic_list if monthly[k][t["id"]]},
                     "rates": {s: round(monthly[k]["_" + s] / monthly[k]["_messages"], 3) if monthly[k]["_messages"] else 0 for s in SIGNALS}}
                    for k in months],
        "hours_of_day": hours, "weekdays_sun_first": weekdays,
        "signal_rates": {k: round(sig[k] / n_user, 3) if n_user else 0 for k in SIGNALS},
        "signal_counts": {k: sig[k] for k in SIGNALS},
        "growth": growth, "words": words,
        "memory": {"count": len(ds["memories"]),
                   "top_topics": [label(k) for k, _ in sorted(mem_scores.items(), key=lambda x: -x[1])[:3]]},
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--period", default="last12", help="last12 (default), all, or a year like 2026")
    ap.add_argument("--out", default="reflect_metrics.json")
    ap.add_argument("--exclude", default="", help="comma-separated topic ids to leave out, e.g. relationships,health")
    a = ap.parse_args()
    ds, report = load(a.paths)
    for name, kind in report:
        print(f"  read {os.path.basename(name)}: {kind}")
    if not ds["conversations"]:
        sys.exit("No conversations found. Point me at the export .zip, its folder, or conversations.json / MyActivity.json.")
    m = analyze(ds, a.period, {x.strip() for x in a.exclude.split(',') if x.strip()})
    with open(a.out, "w", encoding="utf-8") as fh:
        json.dump(m, fh, indent=1, ensure_ascii=False)
    t = m["totals"]
    print(f"\nWrote {a.out}")
    print(f"Range {m['range'][0]} to {m['range'][1]} | {t['conversations']} conversations | {t['messages']} messages | ~{t['hours']}h | {t['active_days']} active days")
    print("Top topics: " + ", ".join(f"{x['label']} {round(x['share'] * 100)}%" for x in m["topics"][:5]))


if __name__ == "__main__":
    main()
