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

# Top cities for business and travel searches: (slug, name, zone).
CITIES = [
    ("london", "London", "Europe/London"),
    ("new-york", "New York", "America/New_York"),
    ("los-angeles", "Los Angeles", "America/Los_Angeles"),
    ("chicago", "Chicago", "America/Chicago"),
    ("denver", "Denver", "America/Denver"),
    ("toronto", "Toronto", "America/Toronto"),
    ("india", "India", "Asia/Kolkata"),
    ("dubai", "Dubai", "Asia/Dubai"),
    ("singapore", "Singapore", "Asia/Singapore"),
    ("tokyo", "Tokyo", "Asia/Tokyo"),
    ("sydney", "Sydney", "Australia/Sydney"),
    ("paris", "Paris", "Europe/Paris"),
    ("hong-kong", "Hong Kong", "Asia/Hong_Kong"),
    ("moscow", "Moscow", "Europe/Moscow"),
    ("johannesburg", "Johannesburg", "Africa/Johannesburg"),
    ("sao-paulo", "Sao Paulo", "America/Sao_Paulo"),
    ("mexico-city", "Mexico City", "America/Mexico_City"),
    ("seoul", "Seoul", "Asia/Seoul"),
    ("bangkok", "Bangkok", "Asia/Bangkok"),
    ("pakistan", "Pakistan", "Asia/Karachi"),
    ("bangladesh", "Bangladesh", "Asia/Dhaka"),
    ("nepal", "Nepal", "Asia/Kathmandu"),
    ("auckland", "Auckland", "Pacific/Auckland"),
    ("riyadh", "Riyadh", "Asia/Riyadh"),
    # v1.15.0: 12 more cities
    ("manila", "Manila", "Asia/Manila"),
    ("jakarta", "Jakarta", "Asia/Jakarta"),
    ("kuala-lumpur", "Kuala Lumpur", "Asia/Kuala_Lumpur"),
    ("beijing", "Beijing", "Asia/Shanghai"),
    ("sri-lanka", "Sri Lanka", "Asia/Colombo"),
    ("nairobi", "Nairobi", "Africa/Nairobi"),
    ("lagos", "Lagos", "Africa/Lagos"),
    ("cairo", "Cairo", "Africa/Cairo"),
    ("istanbul", "Istanbul", "Europe/Istanbul"),
    ("berlin", "Berlin", "Europe/Berlin"),
    ("vancouver", "Vancouver", "America/Vancouver"),
    ("melbourne", "Melbourne", "Australia/Melbourne"),
]

# Time zone abbreviation pages people search for: (slug, from name, zone, label, to name, zone, label)
ABBREV_PAIRS = [
    ("ist-to-pst", "India", "Asia/Kolkata", "IST", "California", "America/Los_Angeles", "PST"),
    ("pst-to-ist", "California", "America/Los_Angeles", "PST", "India", "Asia/Kolkata", "IST"),
    ("ist-to-est", "India", "Asia/Kolkata", "IST", "New York", "America/New_York", "EST"),
    ("est-to-ist", "New York", "America/New_York", "EST", "India", "Asia/Kolkata", "IST"),
    ("ist-to-cst", "India", "Asia/Kolkata", "IST", "Chicago", "America/Chicago", "CST"),
    ("cst-to-ist", "Chicago", "America/Chicago", "CST", "India", "Asia/Kolkata", "IST"),
    ("ist-to-gmt", "India", "Asia/Kolkata", "IST", "London", "Europe/London", "GMT"),
    ("gmt-to-ist", "London", "Europe/London", "GMT", "India", "Asia/Kolkata", "IST"),
    ("est-to-pst", "New York", "America/New_York", "EST", "California", "America/Los_Angeles", "PST"),
    ("pst-to-est", "California", "America/Los_Angeles", "PST", "New York", "America/New_York", "EST"),
    ("ist-to-aest", "India", "Asia/Kolkata", "IST", "Sydney", "Australia/Sydney", "AEST"),
    ("aest-to-ist", "Sydney", "Australia/Sydney", "AEST", "India", "Asia/Kolkata", "IST"),
]


def all_pairs():
    """City pairs (both directions), skipping places that always share the same time."""
    out = []
    for fslug, fn, fz in CITIES:
        for tslug, tn, tz in CITIES:
            if fslug == tslug:
                continue
            if all(g == 0 for *_, g in periods(fz, tz)):
                continue
            out.append((f"{fslug}-to-{tslug}", fn, fz, fn, tn, tz, tn))
    return out + ABBREV_PAIRS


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
    amount = (f"{h} hour{'s' if h != 1 else ''}" if h else "") + (f" {m} minutes" if m else "")
    amount = amount.strip()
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


def day_note_for(t):
    return "" if t.date() == TODAY else (" (next day)" if t.date() > TODAY else " (day before)")


def meeting_window(fz, tz, day):
    """Whole hours (in `from` time) where both cities are within 9 AM - 6 PM."""
    hours = []
    for h in range(24):
        t = to_local(fz, tz, day, h)
        if 9 <= h < 18 and 9 <= t.hour + t.minute / 60 and t.hour + t.minute / 60 + 1 <= 18:
            hours.append((h, t))
    return hours


def page(slug, fn, fz, fs, tn, tz, ts, related=""):
    title_words = f"{fs} to {ts}" if fs != fn else f"{fn} to {tn}"
    g_now = gap(fz, tz, TODAY)
    spans = periods(fz, tz)
    # the gap that covers the most days in total (DST can be split across New Year)
    days_by_gap = {}
    for a, b, g in spans:
        days_by_gap[g] = days_by_gap.get(g, 0) + (b - a).days + 1
    main_gap = max(days_by_gap, key=days_by_gap.get)
    gaps = sorted({p[2] for p in spans})
    meet = meeting_window(fz, tz, TODAY)

    has_dst = lambda z: len({offset(z, dt.date(YEAR, m, 15)) for m in range(1, 13)}) > 1
    n_dst = has_dst(fz) + has_dst(tz)
    if len(gaps) == 1:
        change = ("The difference stays the same all year, because "
                  + ("neither place changes its clocks for daylight saving time." if n_dst == 0 else
                     "both places change their clocks for daylight saving time on the same dates."))
    else:
        odd = [p for p in spans if p[2] != main_gap]
        why = ("Only one of the two places changes its clocks for daylight saving time"
               if n_dst == 1 else
               "Both places change their clocks for daylight saving time, but on different dates")
        if any((b - a).days > 60 for a, b, _ in odd):
            parts = [f"{short_gap(g)} from {fmt_day(a)} to {fmt_day(b)}" for a, b, g in spans]
            change = (f"{why}, so the gap changes during the year. In {YEAR} {tn} is "
                      f"{'behind' if main_gap < 0 else 'ahead'} by " + ", ".join(parts[:-1])
                      + f" and {parts[-1]}.")
        else:
            bits = " and ".join(f"{fmt_day(a)} to {fmt_day(b)}" for a, b, _ in odd)
            change = (f"Most of the year {gap_words(main_gap, tn, fn)}. {why}, so the gap is "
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
        # no shared office hours: hours when both places are awake (7 AM - 10 PM)
        awake = []
        for h in range(24):
            t = to_local(fz, tz, TODAY, h)
            th = t.hour + t.minute / 60
            if 7 <= h <= 21 and 7 <= th and th + 1 <= 22:
                awake.append((h, t))
        if awake:
            picks = [awake[0]] + ([awake[-1]] if awake[-1] is not awake[0] else [])
            ex = " or ".join(f"{hour12(h)} {fs} = {hour12(t.hour, t.minute)} {ts}{day_note_for(t)}" for h, t in picks)
            meet_text = f"Office hours don't overlap. The easiest times are {ex}"
        else:
            meet_text = "Office hours don't overlap, so one side has to join very early or late"
        meet_answer = (f"{meet_text}. The meeting planner on this page shows every hour: amber blocks "
                       f"are times when both places are awake.")
    t9 = to_local(fz, tz, TODAY, 9)
    day_note = day_note_for  # noqa
    _unused = lambda t: "" if t.date() == TODAY else (" (next day)" if t.date() > TODAY else " (day before)")
    rows = []
    for h in range(24):
        t = to_local(fz, tz, TODAY, h)
        rows.append(f"                        <tr><td>{h:02d}:00</td><td>{t:%H:%M}{day_note(t)}</td></tr>")

    title = f"{title_words} Time – Converter & Meeting Planner"
    if len(title) > 60:
        title = f"{title_words} Time Converter & Planner"
    if len(title) > 60:
        title = f"{title_words} Time Converter"
    usual = gap_words(main_gap, tn, fn) + ("" if len(gaps) == 1 else " most of the year")
    desc = (f"{usual}. Live {fs} and {ts} clocks, a converter for any "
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

            <div class="meet-grid" id="meetGrid" role="group" aria-label="Meeting planner"></div>

            <p class="meet-best" id="meetBest">{E(meet_text)}.</p>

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

            <p class="related">Related: {related}<a href="city-times.html">All city times</a> · <a href="meeting-planner.html">Meeting planner</a> · <a href="world-time-converter.html">World time converter</a> · <a href="time-zones.html">Time zone converter</a> · <a href="work-hours.html">Work hours tracker</a> · <a href="index.html">UTC time now</a></p>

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


def related_links(slug, pairs):
    """Reverse pair plus a few other pairs from the same starting place."""
    me = next(x for x in pairs if x[0] == slug)
    rev = next((x for x in pairs if x[1] == me[4] and x[4] == me[1] and x[3] == me[6]), None)
    same = [x for x in pairs if x[1] == me[1] and x[3] == me[3] and x[0] != slug][:5]
    picks = ([rev] if rev else []) + [x for x in same if x is not rev]
    return "".join(f'<a href="{x[0]}.html">{E(x[3])} to {E(x[6])}</a> · ' for x in picks)


def hub(pairs):
    groups = {}
    for x in pairs:
        if x[3] == x[1]:  # city pairs, grouped by starting city
            groups.setdefault(x[1], []).append(x)
    blocks = []
    for name, xs in groups.items():
        links = "\n".join(f'                <li><a href="{x[0]}.html">{E(x[1])} to {E(x[4])}</a></li>' for x in xs)
        blocks.append(f"""            <h2>From {E(name)}</h2>
            <ul class="pair-list">
{links}
            </ul>""")
    abbrev = "\n".join(f'                <li><a href="{x[0]}.html">{E(x[3])} to {E(x[6])}</a></li>' for x in pairs if x[3] != x[1])
    n = len(pairs)
    return f"""<!DOCTYPE html>
<html lang="en">

<head>

    <meta charset="UTF-8">

    <title>City to City Time – {n} Time Differences | UTC Time Live</title>

    <meta
        name="description"
        content="Time difference and best meeting times between {len(CITIES)} major cities: London, New York, India, Dubai, Singapore, Tokyo, Sydney and more. {n} live city-to-city pages.">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0">

    <link rel="canonical" href="https://utctime.live/city-times.html">

    <link
        rel="stylesheet"
        href="style.css">

</head>

<body>

<header></header>

<main class="tool-page">

    <div class="tool-wrap">

        <div class="pairs-intro">

            <h1>City to City Time</h1>

            <p>Pick two places to see live clocks, the time difference, a converter and the best time to meet.</p>

            <p>Comparing more than two cities? Use the <a href="meeting-planner.html">Meeting Planner</a> or the <a href="world-time-converter.html">World Time Converter</a>.</p>

        </div>

        <form class="pairs-search" id="pairSearch" role="search">
            <input class="search-input" id="pairQuery" type="search" placeholder="Search, e.g. IST to PST" aria-label="Search time zone pairs by city, country or time zone" autocomplete="off" enterkeyhint="search">
            <button class="btn primary" type="submit">Search</button>
        </form>

        <section class="tool-card">

            <div id="pairResults" role="status" hidden>
                <h2 id="pairResultsTitle">Results</h2>
                <ul class="pair-list" id="pairResultsList"></ul>
                <p id="pairNone" hidden>No matching pair. Check the spelling, or compare any two places in the <a href="world-time-converter.html">World Time Converter</a>.</p>
            </div>

            <div id="pairAll">

            <h2>Popular time zone pairs</h2>
            <ul class="pair-list">
{abbrev}
            </ul>

{chr(10).join(blocks)}

            </div>

        </section>

    </div>

</main>

<footer></footer>

<script src="tools.js"></script>

<script src="nav.js" defer></script>

<script src="citytimes.js" defer></script>

</body>
</html>
"""


def main():
    pairs = all_pairs()
    for x in pairs:
        text = page(*x, related=related_links(x[0], pairs)).replace("\n", "\r\n")
        (ROOT / f"{x[0]}.html").write_bytes(text.encode())
    (ROOT / "city-times.html").write_bytes(hub(pairs).replace("\n", "\r\n").encode())
    print(f"wrote {len(pairs)} pair pages + city-times.html")


if __name__ == "__main__":
    main()
