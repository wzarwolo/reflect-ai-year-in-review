#!/usr/bin/env python3
"""Reflect report renderer (offline HTML).
Usage: python3 render_report.py reflect_metrics.json reflection.json [--out reflection.html]"""
import argparse, html, json, sys

E = lambda s: html.escape(str(s if s is not None else ""))
MONTHS = "January February March April May June July August September October November December".split()
SERIES = ["#3d6db5", "#d4622a", "#2a9278", "#e3a72a"]  # CVD-validated
OTHER = "#cdbfae"
_C = "3d6db5 2b4f86 2a9278 c98e12 7d97c9 d98a7e c4561f 2b5f4c b3322b e3a72a b08a64 7a5232 7a3214".split()
TONES = {k: ("#" + _C[int(v[0], 16)], "#" + _C[int(v[1], 16)]) for k, v in (x.split(":") for x in "career:01 school:20 tech:02 health:23 mind:40 relationships:56 money:27 creativity:58 travel:90 style:85 food:98 home:ab leadership:96 purpose:6c other:a6".split())}

CSS = """:root{--bg:#fffaf3;--tile:#f3ece3;--ink:#1d1410;--ink2:#5b4a40;--ink3:#8c7a6e;--line:rgba(29,20,16,.12);--hero:#c4561f;--hero2:#a9461a;--gold:#e3a72a;--sage:#2a7a63;--sage-soft:#e2efe8;--cherry:#b3322b;--sans:"Helvetica Neue",-apple-system,"Segoe UI",Arial,sans-serif;--serif:Didot,"Bodoni 72","Iowan Old Style",Georgia,serif;--script:"Snell Roundhand","Segoe Script","Brush Script MT",cursive}@media (prefers-color-scheme:dark){:root{--bg:#15100d;--tile:#241b16;--ink:#f6ebdd;--ink2:#d2c0ae;--ink3:#a08d7d;--line:rgba(246,235,221,.12);--hero:#b8501d;--hero2:#9a4218;--sage:#5cc3a2;--sage-soft:#18302a}}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 var(--sans);-webkit-font-smoothing:antialiased}h1,h2,h3{font-family:var(--sans);font-weight:800;letter-spacing:-.025em;line-height:1.05;margin:0}h2 em,h1 em{font-family:var(--serif);font-weight:400;letter-spacing:0}p{margin:0}.wrap{max-width:1040px;margin:0 auto;padding:0 22px}.bar{display:flex;justify-content:space-between;align-items:center;padding:16px 0}.logo{font-weight:900;font-size:24px;letter-spacing:-.04em;color:var(--hero)}.logo i{font-style:normal;color:var(--cherry);font-size:15px;margin-left:4px}.pill{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:10px 18px;font-weight:700;font-size:14px;text-decoration:none}.pill.line{border:2px solid var(--ink);color:var(--ink)}.hero{background:var(--hero);color:#fff;padding:56px 0 46px;text-align:center}.seg{display:inline-flex;background:var(--hero2);border-radius:999px;padding:5px;gap:4px;margin-bottom:22px}.seg span{padding:8px 20px;border-radius:999px;font-weight:700;font-size:15px}.seg span:first-child{background:#fff;color:var(--hero)}.hero h1{font-size:clamp(38px,6.4vw,68px);max-width:860px;margin:0 auto 14px}.hero p{font-size:18px;opacity:.95;max-width:620px;margin:0 auto}.hello{font-family:var(--script);font-size:30px;display:block;margin-bottom:4px;transform:rotate(-2deg)}.stats{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:30px}.stat{background:var(--hero2);border-radius:12px;padding:14px 18px;min-width:150px;text-align:left}.stat b{display:block;font-size:26px;font-weight:800;letter-spacing:-.03em}.stat span{font-size:14px;opacity:.92}section{margin-top:64px}.head{margin-bottom:18px}.head h2{font-size:clamp(26px,3.6vw,36px)}.head p{color:var(--ink2);margin-top:6px}.kicker{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--hero);display:block;margin-bottom:8px}.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px}.tile .sq{background:var(--tile);border-radius:14px;aspect-ratio:1.25;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;overflow:hidden}.tile .sq b{font-size:40px;font-weight:800;letter-spacing:-.04em}.tile .sq small{color:var(--ink3);font-weight:600}.tile .sq .rank{position:absolute;top:10px;left:12px;font-size:12px;font-weight:800;color:var(--ink3)}.tile .sq .fill{position:absolute;left:0;bottom:0;height:6px;background:var(--hero)}.tile .cap{text-align:center;font-weight:800;margin-top:8px;font-size:15px}.tile .sub{text-align:center;color:var(--ink3);font-size:12.5px;padding:0 6px}.row{display:grid;grid-auto-flow:column;grid-auto-columns:220px;gap:14px;overflow-x:auto;padding-bottom:10px;scroll-snap-type:x mandatory}.chap{scroll-snap-align:start}.chap .img{height:240px;border-radius:14px;position:relative;overflow:hidden;padding:14px;color:#fff;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(110% 80% at 85% 8%,rgba(255,226,160,.9),transparent 55%),linear-gradient(160deg,var(--c1),var(--c2))}.chap .img .m{font-weight:800;font-size:15px;text-shadow:0 1px 6px rgba(0,0,0,.25)}.chap .img .big{font-family:var(--serif);font-size:44px;line-height:1;text-shadow:0 1px 10px rgba(60,25,5,.35)}.chap .t{font-weight:800;margin-top:8px;line-height:1.25}.chap .s{color:var(--ink3);font-size:13px}.panel{background:var(--tile);border-radius:16px;padding:20px}.legend{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:13px;color:var(--ink2);margin-bottom:10px}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}svg text{fill:var(--ink3);font:11px var(--sans)}svg .g{stroke:var(--line)}svg rect.s{stroke:var(--tile);stroke-width:2}details{margin-top:10px;font-size:13px}summary{cursor:pointer;font-weight:700}table{width:100%;border-collapse:collapse;margin-top:8px}td,th{padding:5px 6px;border-bottom:1px solid var(--line);text-align:right}td:first-child,th:first-child{text-align:left}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:14px}.card{background:var(--tile);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:8px}.card .top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.card h3{font-size:19px}.card p{color:var(--ink2);font-size:15px}.chip{background:var(--ink);color:var(--bg);border-radius:999px;padding:4px 12px;font-weight:800;font-size:13px;white-space:nowrap}.chip.sage{background:var(--sage-soft);color:var(--sage)}.sit{background:var(--sage-soft);border-radius:10px;padding:10px 12px;font-size:14px}.sit i{display:block;font:italic 16px var(--serif);color:var(--sage)}.trust{display:flex;flex-wrap:wrap;gap:8px 20px;font-size:13px;color:var(--ink2);padding:14px 0}.trust b{color:var(--sage)}.words{display:flex;flex-wrap:wrap;gap:8px}.words span{background:var(--tile);border-radius:999px;padding:6px 14px;font-weight:700}.words small{color:var(--ink3);margin-left:6px}.tn{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}.tn ul{padding-left:18px;color:var(--ink2)}.up{color:var(--hero);font-weight:700}.dn{color:var(--ink3);text-decoration:line-through}.tn span{margin-right:8px}.ba{font-weight:800;font-size:30px;letter-spacing:-.03em;color:var(--sage)}.ba s{color:var(--ink3);font-size:20px;font-weight:600;margin-right:6px}.unit{font-size:12px;color:var(--ink3)}.becoming{border-radius:22px;padding:48px clamp(22px,5vw,56px);color:#2b1a12;background:radial-gradient(70% 80% at 88% 8%,rgba(255,243,205,.95),transparent 60%),radial-gradient(90% 90% at 0 0,#f7c46a,transparent 60%),radial-gradient(80% 90% at 100% 100%,#e9a3a0,transparent 60%),radial-gradient(120% 100% at 20% 110%,#9fb6e0,transparent 55%),#f3c98f}.becoming h2{font-size:clamp(40px,7vw,76px);margin:8px 0 20px}.becoming h2 em{font-style:italic}.becoming .narr{display:grid;gap:12px;font-size:18px;max-width:720px;color:#47302a}.becoming .kicker{color:#7a3214}.traits{display:flex;flex-wrap:wrap;gap:8px;margin-top:24px}.traits span{background:rgba(255,250,240,.8);border-radius:999px;padding:8px 16px;font-size:14px}.traits b{margin-right:6px}.sign{font-family:var(--script);font-size:28px;color:#8a2e22;text-align:right;margin-top:18px}.q{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:6px;font-size:14px}.q li{display:grid;grid-template-columns:30px 1fr;gap:8px}.q b{font-size:11px;background:var(--bg);border-radius:6px;text-align:center;padding:2px 0}.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}.steps h3{margin-bottom:10px}.check{display:flex;gap:10px;background:var(--tile);border-radius:12px;padding:12px 14px;margin-bottom:8px;font-size:15px}.check:before{content:"";flex:none;width:18px;height:18px;border:2px solid var(--ink);border-radius:6px;margin-top:2px}.end{text-align:center;margin:72px 0 0;padding-bottom:30px}.end h2{font-size:clamp(28px,4vw,40px);margin-bottom:10px}.end p{color:var(--ink2);max-width:560px;margin:0 auto 18px}footer{text-align:center;color:var(--ink3);font-size:13px;padding:26px 0 40px}footer .s{font-family:var(--script);font-size:22px;display:block;color:var(--ink2)}@media print{.pill,.row{overflow:visible}.hero{-webkit-print-color-adjust:exact;print-color-adjust:exact}}"""


def month_name(key):
    return MONTHS[int(key[5:7]) - 1]


def topic_tiles(m):
    tops = [t for t in m["topics"] if t["hours"] > 0][:8]
    mx = max([t["hours"] for t in tops] or [1])
    return "".join(
        f'<div class="tile"><div class="sq"><span class="rank">#{i + 1}</span><b>{t["hours"]}h</b><small>{round(t["share"] * 100)}% of your time</small>'
        f'<span class="fill" style="width:{t["hours"] / mx * 100:.0f}%"></span></div><div class="cap">{E(t["label"])}</div>'
        f'<div class="sub">{E(" · ".join(t["top_titles"][:2]))}</div></div>' for i, t in enumerate(tops))


def monthly_chart(m):
    ids = [t["id"] for t in m["topics"] if t["id"] != "other"][:4]
    names = [t["label"] for t in m["topics"] if t["id"] in ids] + ["Everything else"]
    cols = SERIES[:len(ids)] + [OTHER]
    rows = []
    for mo in m["monthly"]:
        vals = [mo["topic_hours"].get(i, 0) for i in ids]
        rows.append((mo["month"], vals + [max(0, mo["hours"] - sum(vals))], mo["hours"]))
    W, H, L, B, T = 960, 280, 40, 26, 10
    mx = max([r[2] for r in rows] or [1]) or 1
    slot = (W - L) / max(1, len(rows))
    bw = min(46, slot * .62)
    y = lambda v: H - B - v / mx * (H - B - T)
    out = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Hours per month by topic">']
    for v in (0, mx / 2, mx):
        out.append(f'<line class="g" x1="{L}" x2="{W}" y1="{y(v):.1f}" y2="{y(v):.1f}"/><text x="{L - 6}" y="{y(v) + 4:.1f}" text-anchor="end">{v:.0f}h</text>')
    for i, (mo, vals, tot) in enumerate(rows):
        x, acc = L + i * slot + (slot - bw) / 2, 0
        for j, v in enumerate(vals):
            if v <= 0:
                continue
            out.append(f'<rect class="s" x="{x:.1f}" y="{y(acc + v):.1f}" width="{bw:.1f}" height="{y(acc) - y(acc + v):.1f}" fill="{cols[j]}"><title>{E(month_name(mo))}: {E(names[j])} {v:.1f}h</title></rect>')
            acc += v
        out.append(f'<text x="{x + bw / 2:.1f}" y="{H - 8}" text-anchor="middle">{month_name(mo)[:3]}</text>')
    out.append("</svg>")
    legend = "".join(f'<span><i style="background:{c}"></i>{E(n)}</span>' for n, c in zip(names, cols))
    table = "<table><tr><th>Month</th>" + "".join(f"<th>{E(n)}</th>" for n in names) + "<th>Total</th></tr>" + "".join(
        f"<tr><td>{month_name(mo)} {mo[:4]}</td>" + "".join(f"<td>{v:.1f}</td>" for v in vals) + f"<td>{tot:.1f}</td></tr>" for mo, vals, tot in rows) + "</table>"
    return f'<div class="legend">{legend}</div>{"".join(out)}<details><summary>Show as table</summary>{table}</details>'


def hour_chart(m):
    hrs = m["hours_of_day"]
    mx = max(hrs) or 1
    W, H, B = 960, 130, 20
    slot = W / 24
    out = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Messages by hour of day">']
    for h, v in enumerate(hrs):
        bh = v / mx * (H - B - 6)
        lab = "12a" if h == 0 else f"{h}a" if h < 12 else "12p" if h == 12 else f"{h - 12}p"
        out.append(f'<rect x="{h * slot + slot * .17:.1f}" y="{H - B - bh:.1f}" width="{slot * .66:.1f}" height="{bh:.1f}" rx="3" fill="#d4622a"><title>{lab}: {v} messages</title></rect>')
        if h % 3 == 0:
            out.append(f'<text x="{h * slot + slot / 2:.1f}" y="{H - 4}" text-anchor="middle">{lab}</text>')
    return "".join(out) + "</svg>"


def chapters(m):
    out = []
    for mo in m["monthly"]:
        top = max(mo["topic_hours"].items(), key=lambda kv: kv[1])[0] if mo["topic_hours"] else "other"
        c1, c2 = TONES.get(top, TONES["other"])
        label = next((t["label"] for t in m["topics"] if t["id"] == top), "Everyday Curiosity")
        out.append(f'<div class="chap"><div class="img" style="--c1:{c1};--c2:{c2}"><span class="m">{E(label)}</span><span class="big">{month_name(mo["month"])}</span></div>'
                   f'<div class="t">{E(mo["chapter_title"])}</div><div class="s">{mo["month"][:4]} · {mo["hours"]:.1f}h</div></div>')
    return "".join(out)


def section(kicker, title, sub, body):
    return f'<section><div class="head"><span class="kicker">{E(kicker)}</span><h2>{title}</h2>{f"<p>{E(sub)}</p>" if sub else ""}</div>{body}</section>'


def render(m, r):
    t = m["totals"]
    rng = f'{month_name(m["range"][0])} {m["range"][0][:4]} – {month_name(m["range"][1])} {m["range"][1][:4]}' if m.get("range") else ""
    top = next((x for x in m["topics"] if x["id"] != "other"), m["topics"][0])
    stats = [(t["conversations"], "conversations"), (t["messages"], "messages you wrote"), (f'{t["hours"]:.0f}h', "thinking time"),
             (f'{t["words"]:,}', "words written"), (t["active_days"], "days you showed up")]
    pat = "".join(f'<div class="card"><div class="top"><h3>{E(p.get("title"))}</h3><span class="chip">{E(p.get("stat", ""))}</span></div>'
                  f'<p>{E(p.get("body"))}</p>' + (f'<p class="sit"><i>sit with this</i>{E(p["question"])}</p>' if p.get("question") else "")
                  + (f'<details><summary>Why this?</summary><p>{E(p["evidence"])}</p></details>' if p.get("evidence") else "") + '</div>' for p in r.get("patterns", []))
    w = m.get("words") or {}
    cloud = "".join(f'<span>{E(x)}<small>{n}</small></span>' for x, n in w.get("top", [])[:12])
    tn, li = r.get("then_now") or {}, lambda xs: "".join(f"<li>{E(x)}</li>" for x in xs)
    tnh = (f'<div class="tn"><div class="panel"><span class="kicker">Then</span><ul>{li(tn.get("then", []))}</ul><p>{" ".join(f"<span class=dn>{E(x)}</span>" for x in w.get("fading", [])[:6])}</p></div>'
           f'<div class="panel"><span class="kicker">Now</span><ul>{li(tn.get("now", []))}</ul><p>{" ".join(f"<span class=up>{E(x)}</span>" for x in w.get("rising", [])[:6])}</p></div></div>') if tn else ""
    sup = f'<div class="panel sit" style="margin-top:14px">{E(r["support"])}</div>' if r.get("support") else ""
    prm = "".join(f'<div class="card"><span class="kicker">{E(x.get("kind", ""))}</span><h3>{E(x.get("q", ""))}</h3></div>' for x in r.get("prompts", []))
    before = lambda g: "<s>" + E(g["before"]) + "</s>" if g.get("before") else ""
    gro = "".join(f'<div class="card"><div class="ba">{before(g)}{E(g.get("after", ""))}</div>'
                  f'<div class="unit">{E(g.get("unit", ""))}</div><h3>{E(g.get("title"))}</h3><p>{E(g.get("body"))}</p></div>' for g in r.get("growth", []))
    b = r.get("becoming", {})
    traits = "".join(f'<span><b>{E(x.get("name"))}</b>{E(x.get("why"))}</span>' for x in b.get("traits", []))
    wins = "".join(f'<div class="card"><div class="top"><h3>{E(w.get("title"))}</h3><span class="chip sage">{E(w.get("time", ""))}</span></div>'
                   f'<p class="unit">{E(w.get("why"))}</p><p>{E(w.get("how"))}</p></div>' for w in r.get("quick_wins", []))
    focus = "".join(f'<div class="card"><span class="kicker">{E(f.get("kind"))}</span><h3>{E(f.get("title"))}</h3><p>{E(f.get("why"))}</p>'
                    f'<ul class="q">{"".join(f"<li><b>Q{i + 1}</b><span>{E(q)}</span></li>" for i, q in enumerate(f.get("quarters", [])[:4]))}</ul></div>' for f in r.get("focus", []))
    steps = "".join(f'<div><h3>{E(s.get("when"))}</h3>{"".join(f"<div class=check>{E(i)}</div>" for i in s.get("items", []))}</div>' for s in r.get("next_steps", []))
    first = E(r.get("name") or "you")
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reflect: {first}'s year in thought</title><style>{CSS}</style></head><body>
<div class="wrap bar"><span class="logo">reflect<i>&lt;3</i></span><a class="pill line" href="javascript:window.print()">Save as PDF</a></div>
<header class="hero"><div class="wrap"><div class="seg"><span>Your year</span><span>{E(rng)}</span></div>
<span class="hello">hi, {first}</span><h1>{E(r.get("headline") or "A year of questions, and what they say about you.")}</h1>
<p>{E(r.get("intro") or "Every message was something you were working through. Here is what they add up to.")}</p>
<div class="stats">{"".join(f'<div class="stat"><b>{E(v)}</b><span>{E(k)}</span></div>' for v, k in stats)}</div></div></header>
<main class="wrap"><div class="trust"><span><b>Read</b> on your computer only</span><span><b>Never</b> uploaded or shared</span><span><b>Not</b> a therapist. You know you best.</span></div>
{section("Where your mind went", f"You spent the most time on <em>{E(top['label'].lower())}</em>.", "Estimated time writing messages and reading replies.", f'<div class="tiles">{topic_tiles(m)}</div>')}
{section("Your year in chapters", "One snapshot per month", "The conversation you spent the most time on, month by month.", f'<div class="row">{chapters(m)}</div>')}
{section("Month by month", "How your attention shifted", "", f'<div class="panel">{monthly_chart(m)}</div>')}
{section("What your AI picked up on", "Things you may not have noticed", "", f'<div class="cards">{pat}</div>' + (f'<div class="panel" style="margin-top:14px"><b>Words you kept coming back to</b><div class="words" style="margin-top:10px">{cloud}</div></div>' if cloud else '') + f'<div class="panel" style="margin-top:14px"><b>Your thinking clock</b>{hour_chart(m)}</div>')}
{section("How you've grown", "Not the same person who started the year", "First half of the period compared with the second half.", f'<div class="cards">{gro}</div>' + (f'<div style="margin-top:14px">{tnh}</div>' if tnh else '') + sup)}
<section><div class="becoming"><span class="kicker">Who you're becoming</span><h2><em>{E(b.get("name", ""))}</em></h2>
<div class="narr">{"".join(f"<p>{E(p)}</p>" for p in b.get("narrative", []))}</div><div class="traits">{traits}</div><div class="sign">proud of you <span style="font-family:var(--sans);font-size:.6em;color:var(--cherry)">&lt;3</span></div></div></section>
{section("Quick wins", "Small changes, real difference", "Each takes minutes, not a new routine.", f'<div class="cards">{wins}</div>')}
{section("Next year", "Three things to work on", "One to build on, one to rebalance, one stretch.", f'<div class="cards">{focus}</div>')}
{section("Next steps", "Start this week", "", f'<div class="steps">{steps}</div>')}
{section("Your turn", "Three questions to sit with", "Your answers matter more than any pattern.", f'<div class="cards">{prm}</div>') if prm else ""}
<div class="end"><h2>{E(r.get("closing_title") or "You've done more growing than you realize.")}</h2><p>{E(r.get("closing") or "Keep asking. You're headed somewhere good.")}</p></div>
</main><footer><span class="s">made with Reflect</span>Made on your own computer. Reflective estimates, not a diagnosis.</footer></body></html>"""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("metrics")
    ap.add_argument("reflection")
    ap.add_argument("--out", default="reflection.html")
    a = ap.parse_args()
    with open(a.metrics, encoding="utf-8") as fh:
        m = json.load(fh)
    with open(a.reflection, encoding="utf-8") as fh:
        r = json.load(fh)
    if not m.get("topics"):
        sys.exit("Metrics file has no topics. Run analyze_exports.py first.")
    with open(a.out, "w", encoding="utf-8") as fh:
        fh.write(render(m, r))
    print(f"Wrote {a.out}")


if __name__ == "__main__":
    main()
