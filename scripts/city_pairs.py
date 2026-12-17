#!/usr/bin/env python3
"""Generate city-to-city time pages (e.g. london-to-new-york.html).

Add a row to PAIRS, then run:
    python3 scripts/city_pairs.py   # writes the pages
    python3 scripts/layout.py       # adds header, footer, SEO block, sitemap

Text that depends on daylight saving (current gap, the weeks when it changes)
is worked out here from the real time zone rules for YEAR. pair.js updates the
gap, meeting planner and hour table live in the browser for any date.
"""

import datetime as dt
import html
import pathlib
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
YEAR = 2027
TODAY = dt.date(2026, 12, 17)  # date the static fallback text is written for

# slug, from name, from zone, from short label, to name, to zone, to short label
PAIRS = [
    ("london-to-new-york", "London", "Europe/London", "London", "New York", "America/New_York", "New York"),
    ("ist-to-pst", "India", "Asia/Kolkata", "IST", "California", "America/Los_Angeles", "PST"),
]

E = lambda s: html.escape(s, quote=True)


def offset(zone, day, hour=12):
    t = dt.datetime(day.year, day.month, day.day, hour, tzinfo=dt.timezone.utc)
    return int(t.astimezone(ZoneInfo(zone)).utcoffset().total_seconds() // 60)


def gap(fz, tz, day):
    """Minutes `to` is ahead of `from` (negative = behind)."""
    return offset(tz, day) - offset(fz, day)


def gap_words(mins, to_name, from_name):
    if mins == 0:
        return f"{to_name} and {from_name} have the same time"
    h, m = divmod(abs(mins), 60)
    amount = f"{h} hour{'s' if h != 1 else ''}" + (f" {m} minutes" if m else "")
    return f"{to_name} is {amount} {'ahead of' if mins > 0 else 'behind'} {from_name}"


def short_gap(mins):
    h, m = divmod(abs(mins), 60)
    return f"{h}h" + (f" {m}m" if m else "")


def periods(fz, tz):
    """Spans of YEAR with the same gap: [(start, end, gap)]."""
    out, day = [], dt.date(YEAR, 1, 1)
    while day.year == YEAR:
        g = gap(fz, tz, day)
        if out and out[-1][2] == g:
            out[-1][1] = day
        else:
            out.append([day, day, g])
        day += dt.timedelta(days=1)
    return out


def fmt_day(d):
    return d.strftime("%b %-d")


def hour12(h, m=0):
    return f"{(h % 12) or 12}:{m:02d} {'AM' if h < 12 else 'PM'}"


def to_local(fz, tz, day, h):
    t = dt.datetime(day.year, day.month, day.day, h, tzinfo=ZoneInfo(fz)).astimezone(ZoneInfo(tz))
    return t


def meeting_window(fz, tz, day):
    """Whole hours (in `from` time) where both cities are within 9 AM - 6 PM."""
    hours = []
    for h in range(24):
        t = to_local(fz, tz, day, h)
        if 9 <= h < 18 and 9 <= t.hour + t.minute / 60 and t.hour + t.minute / 60 + 1 <= 18:
            hours.append((h, t))
    return hours


def page(slug, fn, fz, fs, tn, tz, ts):
    title_words = f"{fs} to {ts}" if fs != fn else f"{fn} to {tn}"
    g_now = gap(fz, tz, TODAY)
    main_gap = max(periods(fz, tz), key=lambda p: (p[1] - p[0]).days)[2]
    spans = periods(fz, tz)
    gaps = sorted({p[2] for p in spans})
    meet = meeting_window(fz, tz, TODAY)

    if len(gaps) == 1:
        change = (f"The difference stays the same all year, because neither place changes "
                  f"its clocks for daylight saving time.")
    else:
        odd = [p for p in spans if p[2] != main_gap]
    if len(gaps) > 1 and any((b - a).days > 60 for a, b, _ in odd):
        parts = [f"{short_gap(g)} from {fmt_day(a)} to {fmt_day(b)}" for a, b, g in spans]
        change = (f"Only one of the two places changes its clocks for daylight saving time, so the "
                  f"gap changes during the year. In {YEAR} {tn} is behind by "
                  + ", ".join(parts[:-1]) + f" and {parts[-1]}." if main_gap < 0 else
                  f"Only one of the two places changes its clocks for daylight saving time, so the "
                  f"gap changes during the year. In {YEAR} {tn} is ahead by "
                  + ", ".join(parts[:-1]) + f" and {parts[-1]}.")
    elif len(gaps) > 1:
        bits = " and ".join(f"{fmt_day(a)} to {fmt_day(b)}" for a, b, _ in odd)
        change = (f"Most of the year {gap_words(main_gap, tn, fn)}. Because the two places change "
                  f"their clocks for daylight saving time on different dates, the gap is "
                  f"{short_gap(odd[0][2])} for a few weeks in {YEAR}: {bits}.")

    if meet:
        a, b = meet[0], meet[-1]
        end_from = (b[0] + 1) % 24
        end_to = b[1] + dt.timedelta(hours=1)
        meet_text = (f"{hour12(a[0])} to {hour12(end_from)} in {fn}, which is "
                     f"{hour12(a[1].hour, a[1].minute)} to {hour12(end_to.hour, end_to.minute)} in {tn}")
        meet_answer = (f"The best time is {meet_text}. Both places are inside normal office hours "
                       f"(9 AM to 6 PM) then.")
    else:
        # no shared office hours: suggest early/late edge
        t9 = to_local(fz, tz, TODAY, 9)
        t20 = to_local(fz, tz, TODAY, 20)
        meet_text = (f"early morning in {fn} or evening in {fn}, for example 8:00 PM {fs} = "
                     f"{hour12(t20.hour, t20.minute)} {ts}, or 9:00 AM {fs} = {hour12(t9.hour, t9.minute)} {ts} "
                     f"the day before")
        meet_answer = (f"Office hours in {fn} and {tn} do not overlap. Most teams meet {meet_text}. "
                       f"The meeting planner on this page shows every option in green and amber.")

    t9 = to_local(fz, tz, TODAY, 9)
    day_note = lambda t: "" if t.date() == TODAY else (" (next day)" if t.date() > TODAY else " (day before)")
    rows = []
    for h in range(24):
        t = to_local(fz, tz, TODAY, h)
        rows.append(f"                        <tr><td>{h:02d}:00</td><td>{t:%H:%M}{day_note(t)}</td></tr>")

    title = f"{title_words} Time – Converter & Meeting Planner"
    desc = (f"{gap_words(g_now, tn, fn)} right now. Live {fs} and {ts} clocks, a converter for any "
            f"date, the best meeting times and a full hour-by-hour table.")
    faqs = [
        (f"What is the time difference between {fn} and {tn}?",
         f"Right now {gap_words(g_now, tn, fn)}. {change}"),
        (f"What is 9 AM {fs} time in {ts}?",
         f"9:00 AM in {fn} is {hour12(t9.hour, t9.minute)} in {tn}{day_note(t9)} (on {fmt_day(TODAY)}). "
         f"Use the converter above for any other date and time."),
        (f"What is the best time for a meeting between {fn} and {tn}?", meet_answer),
        (f"Does the {fn} to {tn} time difference change?", change),
    ]
    faq_html = "\n".join(
        f"            <details>\n                <summary>{E(q)}</summary>\n                <p>{E(a)}</p>\n            </details>"
        for q, a in faqs)

    return f"""<!DOCTYPE html>
<html lang="en">

<head>

    <meta charset="UTF-8">

    <title>{E(title)}</title>

    <meta
        name="description"
        content="{E(desc)}">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0">

    <link rel="canonical" href="https://utctime.live/{slug}.html">

    <link
        rel="stylesheet"
        href="style.css">

</head>

<body>

<header></header>

<main class="tool-page" data-from="{fz}" data-to="{tz}" data-from-label="{E(fs)}" data-to-label="{E(ts)}" data-from-name="{E(fn)}" data-to-name="{E(tn)}">

    <div class="tool-wrap">

        <section class="tool-card">

            <h1 class="center">{E(title_words)} Time</h1>

            <p class="lead center" id="pairGap">{E(gap_words(g_now, tn, fn))}.</p>

            <div class="stat-grid">
                <div class="stat">
                    <div class="stat-label">{E(fn)} now</div>
                    <div class="stat-value" data-clock="from">--:--:--</div>
                    <div class="stat-label" data-date="from"></div>
                </div>
                <div class="stat">
                    <div class="stat-label">{E(tn)} now</div>
                    <div class="stat-value" data-clock="to">--:--:--</div>
                    <div class="stat-label" data-date="to"></div>
                </div>
            </div>

            <div class="toggle">
                <button id="btn24" class="active">24 Hour</button>
                <button id="btn12">12 Hour (AM/PM)</button>
            </div>

        </section>

        <section class="tool-card">

            <h2>Convert {E(fs)} to {E(ts)}</h2>

            <div class="form-row">
                <div class="field">
                    <label for="cvDate">Date ({E(fs)})</label>
                    <input type="date" id="cvDate">
                </div>
                <div class="field">
                    <label for="cvTime">Time ({E(fs)})</label>
                    <input type="time" id="cvTime">
                </div>
                <button class="btn" id="cvNow" type="button">Now</button>
            </div>

            <p class="cv-result" id="cvOut" aria-live="polite"></p>

        </section>

        <section class="tool-card">

            <h2>Best time to meet</h2>

            <p class="muted">Each block is one hour in {E(fn)}. Green: both places are in office hours (9 AM to 6 PM). Amber: one place is outside office hours but awake (7 AM to 10 PM). Grey: night in one place.</p>

            <div class="meet-grid" id="meetGrid" aria-label="Meeting planner"></div>

            <p class="meet-best" id="meetBest">{E(meet_text[0].upper() + meet_text[1:])}.</p>

        </section>

        <section class="tool-card">

            <h2>{E(fs)} to {E(ts)} time table</h2>

            <p class="muted" id="pairTableNote">For {fmt_day(TODAY)}. Change the date in the converter to see another day.</p>

            <div class="table-wrap">
                <table class="data-table">
                    <thead>
                        <tr><th>{E(fs)}</th><th>{E(ts)}</th></tr>
                    </thead>
                    <tbody id="pairTable">
{chr(10).join(rows)}
                    </tbody>
                </table>
            </div>

        </section>

        <section class="tool-card faq page-guide">

            <h2>{E(fn)} and {E(tn)} time difference</h2>

            <p>{E(change)}</p>
            <p>The live clocks above show both times side by side, the converter handles any date (including daylight saving changes and the change of day near midnight), and the meeting planner shows which hours work for both sides.</p>

            <h3>How to use this page</h3>

            <ol>
                <li>Enter a date and time in {E(fn)}, or press <strong>Now</strong>.</li>
                <li>Read the matching {E(tn)} time below the boxes.</li>
                <li>Pick a green block in the meeting planner for a call that suits both sides.</li>
            </ol>

            <h3>Common questions</h3>

{faq_html}

            <p class="related">Related: <a href="time-zones.html">Time zone converter</a> · <a href="work-hours.html">Work hours tracker</a> · <a href="index.html">UTC time now</a></p>

        </section>

    </div>

</main>

<footer></footer>

<script src="tools.js"></script>

<script src="convert.js"></script>

<script src="pair.js"></script>

<script src="nav.js" defer></script>

</body>
</html>
"""


def main():
    for p in PAIRS:
        text = page(*p).replace("\n", "\r\n")
        (ROOT / f"{p[0]}.html").write_bytes(text.encode())
        print("wrote", p[0] + ".html")


if __name__ == "__main__":
    main()
