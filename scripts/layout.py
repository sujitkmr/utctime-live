#!/usr/bin/env python3
"""
Keeps the header, footer and asset versions identical on every page.

The header and footer below are the single source of truth. Run this after
changing them, adding a page, or bumping the version:

    python3 scripts/layout.py           # rewrite all pages
    python3 scripts/layout.py --check   # only report pages that differ

Only the <header>, <footer> blocks, the <!-- seo --> block in <head> (which
also loads analytics.js) and
?v= asset versions are touched. It also writes sitemap.xml, robots.txt and the
readable sitemap.html (page changes are logged in scripts/sitemap-history.json).
"""

import datetime
import html
import json
import pathlib
import re
import sys

VERSION = "1.25.0"

SITE = "https://utctime.live"
SITE_NAME = "UTC Time Live"
LASTMOD = "2026-12-23"  # sitemap date, bump with real content changes

# Pages that are not tools (no WebApplication structured data)
NOT_TOOLS = {"privacy.html", "faq.html", "how-to-use.html", "gmt-vs-utc.html", "city-times.html", "sitemap.html",
             "about.html", "terms.html", "international-date-line.html", "time-format-guide.html",
             "countries-and-cities.html", "my-events.html"}

# Pages with the world map behind them: only pages about time around the world
# (sp, v1.24.0), plus every "X to Y" and "Time in X" page. Not calculators,
# calendars, timers, personal events, help or legal pages.
MAP_PAGES = {"index.html", "current-time.html", "world-time-converter.html", "my-world-clock.html",
             "time-zone.html", "time-zones.html", "time-zones-by-country.html", "time-zones-by-city.html",
             "meeting-planner.html", "city-times.html", "countries-and-cities.html", "world-time-differences.html",
             "daylight-saving-time.html", "gmt-vs-utc.html", "international-date-line.html"}


def is_map_page(name):
    return name in MAP_PAGES or name.startswith("time-in-") or ("-to-" in name and name != "how-to-use.html")


def map_class(name, main_tag):
    """Adds or removes the map-page class on a page's <main ...> tag."""
    m = re.search(r' class="([^"]*)"', main_tag)
    classes = [c for c in (m.group(1).split() if m else []) if c != "map-page"]
    if is_map_page(name):
        classes.append("map-page")
    attr = f' class="{" ".join(classes)}"' if classes else ""
    return main_tag.replace(m.group(0), attr, 1) if m else main_tag.replace("<main", "<main" + attr, 1)


ROOT = pathlib.Path(__file__).resolve().parent.parent

# Old addresses kept as small redirect pages (not in the sitemap, no header/footer)
REDIRECTS = {"epoch-converter.html": "unix-timestamp.html"}

# Header links that get a highlighted "New" badge (sp, v1.10.0)
NEW_LINKS = {"world-time-converter.html"}  # sp (v1.17.0): World Time Converter gets a NEW badge

# Header links (Privacy Policy and FAQ are footer-only by request)
HEADER_LINKS = [
    ("index.html", "Home"),
    ("world-time-converter.html", "World Time Converter"),  # sp (v1.17.0): 2nd, after Home
    ("work-hours.html", "Work Hours"),
    ("city-times.html", "City to City"),
    ("meeting-planner.html", "Meeting Planner"),
    ("unix-timestamp.html", "Unix Time"),
]

# Footer: every page grouped by category (sp, v1.19.0; all 10 categories from v1.21.0).
FOOTER_GROUPS = [
    ("World Clock", [
        ("index.html", "UTC Clock and World Clock"),
        ("current-time.html", "Current Time Now"),
        ("world-time-converter.html", "World Time Converter"),
        ("time-zone.html", "My Time Zone"),
    ]),
    ("Time Zone Tools", [
        ("time-zones.html", "Time Zone Converter"),
        ("meeting-planner.html", "Meeting Planner"),
        ("city-times.html", "City to City Time"),
        ("world-time-differences.html", "Time Difference Chart"),
        ("daylight-saving-time.html", "Daylight Saving Time"),
        ("utc-to-ist.html", "UTC to IST"),
        ("ist-to-utc.html", "IST to UTC"),
        ("utc-to-est.html", "UTC to EST"),
        ("unix-timestamp.html", "Unix Timestamp Converter"),
    ]),
    ("Calendar", [
        ("calendar.html", "Monthly Calendar"),
        ("year-calendar.html", "Yearly Calendar"),
        ("public-holidays.html", "Public Holidays"),
        ("weekday-finder.html", "Date and Weekday Finder"),
        ("date-calculator.html", "Date Calculator"),
        ("this-day-in-history.html", "This Day in History"),
    ]),
    ("Timers & Calculators", [
        ("timer.html", "Timer and Stopwatch"),
        ("countdown.html", "Countdown"),
        ("new-year-countdown.html", "World New Year Countdown"),
        ("date-difference.html", "Date Difference"),
        ("age-calculator.html", "Age Calculator"),
        ("working-days.html", "Working Days Calculator"),
        ("work-hours.html", "Work Hours Tracker"),
    ]),
    ("Sun & Moon", [
        ("sunrise-sunset.html", "Sunrise and Sunset"),
        ("sunrise-sunset.html#golden-hour", "Golden Hour and Twilight"),
        ("sunrise-sunset.html#day-length", "Day Length"),
        ("moonrise-moonset.html", "Moonrise and Moon Phase"),
    ]),
    ("Weather", [
        ("weather.html", "Weather Forecast"),
        ("weather.html?city=india", "Weather in India"),
        ("weather.html?city=london", "Weather in London"),
        ("weather.html?city=new-york", "Weather in New York"),
        ("weather.html?city=dubai", "Weather in Dubai"),
    ]),
    ("Personal Tools", [
        ("my-world-clock.html", "My World Clock"),
        ("my-events.html", "My Events"),
        ("birthday-countdown.html", "Birthday Countdown"),
        ("anniversary-countdown.html", "Anniversary Countdown"),
        ("wedding-countdown.html", "Wedding Countdown"),
        ("exam-countdown.html", "Exam Countdown"),
        ("event-countdown.html", "Event Countdown"),
    ]),
    ("Time Information", [
        ("time-zones-by-country.html", "Time Zones by Country"),
        ("time-zones-by-city.html", "Time Zones by City"),
        ("gmt-vs-utc.html", "UTC and GMT Explained"),
        ("international-date-line.html", "International Date Line"),
        ("time-format-guide.html", "Time Format Guide"),
        ("faq.html", "FAQ"),
    ]),
    ("Popular Countries & Cities", [
        ("time-in-india.html", "Time in India"),
        ("time-in-united-states.html", "Time in the USA"),
        ("time-in-united-kingdom.html", "Time in the UK"),
        ("time-in-united-arab-emirates.html", "Time in the UAE"),
        ("time-in-australia.html", "Time in Australia"),
        ("time-in-canada.html", "Time in Canada"),
        ("time-in-new-york.html", "Time in New York"),
        ("time-in-london.html", "Time in London"),
        ("time-in-dubai.html", "Time in Dubai"),
        ("time-in-singapore.html", "Time in Singapore"),
        ("india-to-new-york.html", "India to New York"),
        ("ist-to-pst.html", "IST to PST"),
        ("countries-and-cities.html", "All Countries and Cities"),
    ]),
    ("About", [
        ("about.html", "About"),
        ("how-to-use.html", "How to Use"),
        ("privacy.html", "Privacy Policy"),
        ("terms.html", "Terms of Use"),
        ("sitemap.html", "Site Map"),
    ]),
]

FOOTER_LINKS = [link for _, group in FOOTER_GROUPS for link in group]

ASSETS = ["style.css", "tools.js", "nav.js", "script.js", "ads.js", "convert.js", "pair.js", "analytics.js", "epoch.js", "cities.js", "meeting.js", "worldconv.js", "datecalc.js", "astro.js", "sunmoon.js", "events.js", "personal.js", "weather.js", "citypage.js", "citytimes.js"]


# Runs before the page draws so a saved light theme never flashes dark (v1.16.0)
THEME_INIT = 'try{var t=localStorage.getItem("utl-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}'


def links(items, current, badges=False):
    out = []
    for href, label in items:
        new = badges and href in NEW_LINKS
        out.append(
            f'        <a href="{href}"'
            + (' class="nav-new"' if new else "")
            + (' aria-current="page"' if href == current else "")
            + ">"
            + (f'{label} <span class="new-badge">New</span>' if new else label)
            + "</a>"
        )
    return "\n".join(out)


def logo():
    """The one site logo used in the header of every page: the text
    "utctime.live" built in HTML/CSS (no image, per sp). Only the red dot
    (.logo-dot) blinks."""
    return (
        '<a class="logo" href="index.html" aria-label="utctime.live home">'
        '<span class="site-logo">utctime'
        '<span class="logo-dot" aria-hidden="true"></span>'
        "live</span></a>"
    )


def header(current):
    return f"""<header>

    {logo()}

    <button
        class="theme-toggle"
        type="button"
        aria-label="Switch to light theme"
        title="Switch to light theme"
    ><span class="theme-icon" aria-hidden="true">☀</span><span class="theme-text">Light</span></button>

    <button
        class="nav-toggle"
        type="button"
        aria-label="Open menu"
        aria-expanded="false"
        aria-controls="siteNav"
    >☰</button>

    <nav id="siteNav" class="site-nav" aria-label="Main">
{links(HEADER_LINKS, current, badges=True)}
    </nav>

</header>"""


def footer_groups(current):
    cols = []
    for title, items in FOOTER_GROUPS:
        cols.append(
            f'        <div class="footer-col">\n            <p class="footer-head">{html.escape(title)}</p>\n'
            + links(items, current).replace("        <a", "            <a")
            + "\n        </div>"
        )
    return "\n".join(cols)


def footer(current):
    return f"""<footer>

    <nav class="footer-links footer-groups" aria-label="Site pages">
{footer_groups(current)}
    </nav>

    <div class="footer-meta">
        © 2026 UTC Time Live
    </div>

    <div class="footer-version">
        <a href="sitemap.html#changes" title="Site version: see what changed">v{VERSION}</a>
    </div>

</footer>"""


def url_for(name):
    return f"{SITE}/" if name == "index.html" else f"{SITE}/{name}"


def head_value(pattern, text):
    m = re.search(pattern, text, flags=re.S)
    return html.unescape(" ".join(m.group(1).split())) if m else ""


def strip_tags(s):
    return html.unescape(" ".join(re.sub(r"<[^>]+>", " ", s).split())).replace(" .", ".").replace(" ,", ",")


def page_faqs(text):
    """Question/answer pairs from the page's visible <details> blocks."""
    body = re.sub(r"<!-- seo:start.*?<!-- seo:end -->", "", text, flags=re.S)
    if "FAQPage" in body:  # page has its own FAQPage data (faq.html)
        return []
    return [
        (strip_tags(q), strip_tags(a))
        for q, a in re.findall(
            r"<details>\s*<summary>(.*?)</summary>\s*<p>(.*?)</p>\s*</details>", body, flags=re.S
        )
    ]


def short_name(name, title):
    if name == "unix-timestamp.html":  # header says just "Unix Time" to save space
        return "Unix Timestamp Converter"
    if name == "world-time-converter.html":
        return "World Time Converter"
    for href, label in HEADER_LINKS + FOOTER_LINKS:
        if href == name:
            return label
    return title.split(" | ")[0].split(" – ")[0]


def seo(name, text):
    title = head_value(r"<title>(.*?)</title>", text)
    desc = head_value(r'name="description"\s+content="(.*?)"', text)
    url = url_for(name)
    esc = lambda s: html.escape(s, quote=True)
    if name == "index.html":
        data = {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": SITE_NAME,
            "alternateName": "UTCTime.live",
            "url": f"{SITE}/",
            "description": desc,
            "inLanguage": "en",
        }
    elif name in NOT_TOOLS:
        data = {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "name": title,
            "url": url,
            "description": desc,
            "isPartOf": {"@type": "WebSite", "name": SITE_NAME, "url": f"{SITE}/"},
        }
    else:
        data = {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            "name": title.split(" | ")[0].split(" – ")[0],
            "url": url,
            "description": desc,
            "applicationCategory": "UtilitiesApplication",
            "operatingSystem": "Any",
            "browserRequirements": "Requires JavaScript",
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
            "isPartOf": {"@type": "WebSite", "name": SITE_NAME, "url": f"{SITE}/"},
        }
    graph = [{k: v for k, v in data.items() if k != "@context"}]
    if name != "index.html":
        graph.append({
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": short_name(name, title), "item": url},
            ],
        })
    faqs = page_faqs(text)
    if faqs:
        graph.append({
            "@type": "FAQPage",
            "mainEntity": [
                {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                for q, a in faqs
            ],
        })
    data = {"@context": "https://schema.org", "@graph": graph}
    ld = json.dumps(data, indent=2, ensure_ascii=False).replace("</", "<\\/")
    return f"""<!-- seo:start (generated by scripts/layout.py) -->
    <script>{THEME_INIT}</script>
    <link rel="icon" href="favicon.svg" type="image/svg+xml">
    <link rel="icon" href="favicon-48.png" sizes="48x48" type="image/png">
    <link rel="apple-touch-icon" href="apple-touch-icon.png">
    <meta name="theme-color" content="#020617">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="{SITE_NAME}">
    <meta property="og:title" content="{esc(title)}">
    <meta property="og:description" content="{esc(desc)}">
    <meta property="og:url" content="{url}">
    <meta property="og:image" content="{SITE}/og-image.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{esc(title)}">
    <meta name="twitter:description" content="{esc(desc)}">
    <meta name="twitter:image" content="{SITE}/og-image.png">
    <script type="application/ld+json">
{ld}
    </script>
    <!-- Google Analytics (ID is set in analytics.js; off until set) -->
    <script src="analytics.js?v={VERSION}" defer></script>
    <!-- seo:end -->"""


def add_seo(name, text):
    block = seo(name, text)
    if "<!-- seo:start" in text:
        return re.sub(r"<!-- seo:start.*?<!-- seo:end -->", lambda m: block, text, count=1, flags=re.S)
    # first time: put it right after the canonical link
    return re.sub(r'(<link rel="canonical"[^>]*>\n)', lambda m: m.group(1) + "\n    " + block + "\n", text, count=1)


def sitemap(names):
    rows = []
    for name in names:
        prio = "1.0" if name == "index.html" else ("0.3" if name == "privacy.html" else "0.8")
        rows.append(
            f"  <url>\n    <loc>{url_for(name)}</loc>\n    <lastmod>{LASTMOD}</lastmod>\n"
            f"    <priority>{prio}</priority>\n  </url>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(rows)
        + "\n</urlset>\n"
    )


HISTORY = ROOT / "scripts" / "sitemap-history.json"


def update_history(names, check):
    """Record pages added/removed since the last run under the current VERSION.

    Returns (history, changed). sitemap.html shows this list."""
    raw = HISTORY.read_text(encoding="utf-8") if HISTORY.exists() else "[]"
    hist = json.loads(raw)
    known = set()
    for entry in hist:
        known |= set(entry["added"])
        known -= set(entry["removed"])
    now = set(names)
    added, removed = sorted(now - known), sorted(known - now)
    if added or removed:
        entry = next((e for e in hist if e["version"] == VERSION), None)
        if entry is None:
            entry = {"version": VERSION, "date": datetime.date.today().isoformat(), "added": [], "removed": []}
            hist.append(entry)
        for f in added:
            if f in entry["removed"]:
                entry["removed"].remove(f)
            else:
                entry["added"].append(f)
        for f in removed:
            if f in entry["added"]:
                entry["added"].remove(f)
            else:
                entry["removed"].append(f)
        entry["added"].sort()
        entry["removed"].sort()
    new_raw = json.dumps(hist, indent=1) + "\n"
    return hist, new_raw != raw.replace("\r\n", "\n")


def page_label(name, titles):
    if name == "index.html":
        return "Home (UTC Time Now)"
    return short_name(name, titles.get(name, name))


def nice_date(iso):
    if not iso:
        return "first release"
    d = datetime.date.fromisoformat(iso)
    return f"{d.day} {d.strftime('%b %Y')}"


def link_list(names, titles):
    return "\n".join(
        f'                <li><a href="{n}">{html.escape(page_label(n, titles))}</a></li>' for n in names
    )


def page_group(name):
    if name in ("faq.html", "how-to-use.html", "privacy.html", "sitemap.html", "about.html", "terms.html"):
        return "info"
    m = re.match(r"^([a-z]+(?:-[a-z]+)*)-to-([a-z]+(?:-[a-z]+)*)\.html$", name)
    if name == "gmt-vs-utc.html" or (m and len(m.group(1)) <= 4 and len(m.group(2)) <= 4 and "-" not in m.group(1) + m.group(2)):
        return "zones"
    if m or name == "city-times.html":
        return "cities"
    if name.startswith("time-in-") or name == "countries-and-cities.html":
        return "places"
    return "main"


def sitemap_page(names, titles, hist):
    """Body of sitemap.html: a readable list of every page plus what changed."""
    count = len(names)
    groups = {"main": [], "zones": [], "cities": [], "places": [], "info": []}
    for n in names:
        groups[page_group(n)].append(n)
    main_order = ["index.html"] + [h for h, _ in HEADER_LINKS if h in groups["main"] and h != "index.html"]
    groups["main"] = main_order + [n for n in groups["main"] if n not in main_order]
    pairs = [n for n in groups["cities"] if n != "city-times.html"]
    by_city = {}
    for n in pairs:
        frm = page_label(n, titles).split(" to ")[0]
        by_city.setdefault(frm, []).append(n)
    city_blocks = "\n".join(
        f"""            <details class="map-group">
                <summary>From {html.escape(c)} ({len(ns)})</summary>
                <ul class="pair-list">
{link_list(ns, titles)}
                </ul>
            </details>"""
        for c, ns in by_city.items()
    )
    changes = []
    for e in reversed(hist):
        bits = []
        if e["added"]:
            n = len(e["added"])
            lst = f"""<ul class="pair-list">
{link_list(e["added"], titles)}
                </ul>"""
            if n > 12:
                bits.append(f"""<details class="map-group">
                <summary>{n} pages added</summary>
                {lst}
            </details>""")
            else:
                bits.append(f"""<p class="map-note">{n} page{'s' if n != 1 else ''} added</p>
                {lst}""")
        if e["removed"]:
            gone = ", ".join(html.escape(f) for f in e["removed"])
            bits.append(f'<p class="map-note">Removed: {gone}</p>')
        changes.append(f"""            <div class="map-change">
                <h3>v{e["version"]} <span>· {nice_date(e["date"])}</span></h3>
                {chr(10).join(bits)}
            </div>""")
    changes = "\n".join(changes)
    last = hist[-1] if hist else {"version": VERSION, "date": LASTMOD}
    return f"""<main class="tool-page">

    <div class="tool-wrap">

        <section class="tool-card">

            <h1 class="center">Site Map</h1>

            <p class="lead center">Every page on UTC Time Live, and which pages each version added or removed.</p>

            <p class="center map-stats">{count} pages · site version v{VERSION} · last page change v{last["version"]} ({nice_date(last["date"])}) · <a href="sitemap.xml">sitemap.xml</a></p>

        </section>

        <section class="tool-card" id="changes">

            <h2>Sitemap changes</h2>

{changes}

        </section>

        <section class="tool-card" id="pages">

            <h2>Main tools ({len(groups["main"])})</h2>
            <ul class="pair-list">
{link_list(groups["main"], titles)}
            </ul>

            <h2>Time zone converters ({len(groups["zones"])})</h2>
            <ul class="pair-list">
{link_list(groups["zones"], titles)}
            </ul>

            <h2>City to city time ({len(pairs)})</h2>
            <p class="map-note">All pairs on one page: <a href="city-times.html">City to City Time</a>. Tap a city to see its pages.</p>
{city_blocks}

            <h2>Time in countries and cities ({len(groups["places"])})</h2>
            <p class="map-note">All on one page: <a href="countries-and-cities.html">Current Time in Countries and Cities</a>.</p>
            <details class="map-group">
                <summary>Show all {len(groups["places"])} pages</summary>
                <ul class="pair-list">
{link_list(groups["places"], titles)}
                </ul>
            </details>

            <h2>Help and info ({len(groups["info"])})</h2>
            <ul class="pair-list">
{link_list(groups["info"], titles)}
            </ul>

        </section>

    </div>

</main>"""


SITEMAP_SHELL = """<!DOCTYPE html>
<html lang="en">

<head>

    <meta charset="UTF-8">

    <title>Site Map – All Pages and Changes | UTC Time Live</title>

    <meta
        name="description"
        content="Every page on UTC Time Live in one list: time tools, time zone converters and city-to-city time pages, with the pages each version added.">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0">

    <link rel="canonical" href="https://utctime.live/sitemap.html">

    <link
        rel="stylesheet"
        href="style.css">

</head>

<body>

<header></header>

{main}

<footer></footer>

<script src="tools.js"></script>

<script src="nav.js" defer></script>

</body>
</html>
"""


ROBOTS = f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n"


def render(name, text):
    text = add_seo(name, text)
    text = re.sub(r"<header>.*?</header>", lambda m: header(name), text, count=1, flags=re.S)
    text = re.sub(r"<main\b[^>]*>", lambda m: map_class(name, m.group(0)), text, count=1)
    text = re.sub(r"<footer>.*?</footer>", lambda m: footer(name), text, count=1, flags=re.S)
    for asset in ASSETS:
        text = re.sub(
            r'((?:href|src)=")' + re.escape(asset) + r'(?:\?v=[^"]*)?"',
            lambda m: f'{m.group(1)}{asset}?v={VERSION}"',
            text,
        )
    return text


def main():
    check = "--check" in sys.argv
    bad = []
    # light theme rules are generated from the dark CSS (scripts/theme.py)
    import theme
    css_path = ROOT / "style.css"
    css_raw = css_path.read_bytes().decode("utf-8")
    css_want = theme.build(css_raw).replace("\n", "\r\n")
    if css_want != css_raw:
        if check:
            bad.append("style.css: light theme out of sync")
        else:
            css_path.write_bytes(css_want.encode("utf-8"))
            print("updated style.css (light theme)")
    # google*.html = Search Console verification file: leave it untouched.
    pages = sorted(p for p in ROOT.glob("*.html") if not p.name.startswith("google") and p.name not in REDIRECTS)
    if not any(p.name == "sitemap.html" for p in pages):
        pages = sorted(pages + [ROOT / "sitemap.html"])
    order = ["index.html"] + [p.name for p in pages if p.name != "index.html"]
    # sitemap.html: readable page list + change history (built here, not by hand)
    hist, hist_changed = update_history(order, check)
    if hist_changed:
        if check:
            bad.append("scripts/sitemap-history.json: out of sync")
        else:
            HISTORY.write_text(json.dumps(hist, indent=1) + "\n", encoding="utf-8")
            print("updated scripts/sitemap-history.json")
    titles = {}
    for p in pages:
        if p.exists():
            titles[p.name] = head_value(r"<title>(.*?)</title>", p.read_text(encoding="utf-8"))
    titles["sitemap.html"] = "Site Map"
    smap = render("sitemap.html", SITEMAP_SHELL.format(main=sitemap_page(order, titles, hist)))
    smap_path = ROOT / "sitemap.html"
    want = smap.replace("\n", "\r\n").encode("utf-8")
    if not smap_path.exists() or smap_path.read_bytes() != want:
        if check:
            bad.append("sitemap.html: out of sync")
        else:
            smap_path.write_bytes(want)
            print("updated sitemap.html")
    for fname, content in (("sitemap.xml", sitemap(order)), ("robots.txt", ROBOTS)):
        path = ROOT / fname
        want = content.replace("\n", "\r\n").encode("utf-8")
        if not path.exists() or path.read_bytes() != want:
            if check:
                bad.append(f"{fname}: out of sync")
            else:
                path.write_bytes(want)
                print(f"updated {fname}")
    for path in pages:
        if path.name == "sitemap.html":
            continue
        raw = path.read_bytes().decode("utf-8")
        text = raw.replace("\r\n", "\n")
        if "<header>" not in text or "<footer>" not in text:
            bad.append(f"{path.name}: missing <header> or <footer>")
            continue
        if 'rel="canonical"' not in text:
            bad.append(f"{path.name}: missing canonical link")
            continue
        new = render(path.name, text)
        if new != text:
            if check:
                bad.append(f"{path.name}: header/footer/version out of sync")
            else:
                path.write_bytes(new.replace("\n", "\r\n").encode("utf-8"))
                print(f"updated {path.name}")
    if bad:
        print("\n".join(bad))
        sys.exit(1)
    if check:
        print("All pages share the same header, footer and version.")


if __name__ == "__main__":
    main()
