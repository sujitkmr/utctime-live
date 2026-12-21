#!/usr/bin/env python3
"""Generate "Current time in <city / country>" pages (v1.20.0).

    python3 scripts/city_pages.py   # writes time-in-*.html and countries-and-cities.html
    python3 scripts/layout.py       # adds header, footer, SEO block, sitemap

Cities and coordinates come from cities.js (one list for the whole site).
Countries come from the cities' ISO codes; their time zones from the IANA
zone.tab file (public domain). When a city page and its country would have the
same address (e.g. time-in-india.html), one page covers both.

Static text (time zone names, offsets, daylight saving dates) is worked out
here from the real time zone rules for YEAR; citypage.js keeps the clock,
offsets, sunrise/sunset and differences live in the browser. Bump YEAR yearly.
"""

import datetime as dt
import html
import json
import pathlib
import re
from collections import defaultdict
from zoneinfo import ZoneInfo, available_timezones

ROOT = pathlib.Path(__file__).resolve().parent.parent
YEAR = 2027
ZONEINFO = pathlib.Path("/usr/share/zoneinfo")
esc = lambda s: html.escape(str(s), quote=True)

COUNTRY_NAMES = {"US": "United States", "AE": "United Arab Emirates", "GU": "Guam", "PR": "Puerto Rico",
                 "MO": "Macau", "CD": "DR Congo"}
ARTICLE = {"United States", "United Arab Emirates", "United Kingdom", "Netherlands", "Philippines", "Maldives",
           "Dominican Republic", "Czechia"}
COMPARE = [("UTC", "UTC"), ("London", "Europe/London"), ("New York", "America/New_York"),
           ("Los Angeles", "America/Los_Angeles"), ("India", "Asia/Kolkata"), ("Dubai", "Asia/Dubai"),
           ("Singapore", "Asia/Singapore"), ("Tokyo", "Asia/Tokyo"), ("Sydney", "Australia/Sydney")]


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def the(name):
    return "the " + name if name in ARTICLE else name


def load_cities():
    src = (ROOT / "cities.js").read_text(encoding="utf-8")
    rows = [json.loads(m) for m in re.findall(r'^\s*(\["[^\n]*\])\s*,?\s*$', src, flags=re.M)]
    rows = [r for r in rows if len(r) == 6 and r[0] != "utc"]
    coords = json.loads(re.search(r"const COORDS = (\{.*?\});", src, flags=re.S).group(1))
    out = []
    for slug, name, country, zone, pair, cc in rows:
        cname = COUNTRY_NAMES.get(cc, re.sub(r"\s*\(.*\)$", "", country))
        out.append(dict(slug=slug, name=name, country=cname, zone=zone, cc=cc, ll=coords.get(slug)))
    return out


def zone_tab():
    by = defaultdict(list)
    for line in (ZONEINFO / "zone.tab").read_text().splitlines():
        if line.startswith("#") or not line.strip():
            continue
        parts = line.split("\t")
        by[parts[0]].append((parts[2], parts[3] if len(parts) > 3 else ""))
    return by


def offset_str(td):
    mins = int(td.total_seconds() // 60)
    sign = "+" if mins >= 0 else "-"
    mins = abs(mins)
    return f"UTC{sign}{mins // 60:02d}:{mins % 60:02d}"


def short_off(td):
    mins = int(td.total_seconds() // 60)
    sign = "+" if mins >= 0 else "−"
    mins = abs(mins)
    return f"UTC{sign}{mins // 60}" + (f":{mins % 60:02d}" if mins % 60 else "")


_WC = (ROOT / "worldconv.js").read_text(encoding="utf-8")
SITE_ABBR = {z: (a, b) for z, a, b in re.findall(r'"([A-Za-z_/]+)": \["([A-Z]+)", "([A-Z]+)"\]', _WC)}


def abbr(zone, when):
    """Same abbreviations as the World Time Converter (ABBR in worldconv.js), else tzdata's."""
    if zone in SITE_ABBR:
        jan = dt.datetime(when.year, 1, 15, 12, tzinfo=ZoneInfo(zone)).utcoffset()
        jul = dt.datetime(when.year, 7, 15, 12, tzinfo=ZoneInfo(zone)).utcoffset()
        cur = dt.datetime(when.year, when.month, when.day, 12, tzinfo=ZoneInfo(zone)).utcoffset()
        return SITE_ABBR[zone][1 if cur > min(jan, jul) else 0]
    name = dt.datetime(when.year, when.month, when.day, 12, tzinfo=ZoneInfo(zone)).tzname()
    return name if name and name.isalpha() else None


def zone_facts(zone):
    """Offsets in January and July of YEAR and the clock changes during YEAR."""
    z = ZoneInfo(zone)
    jan = dt.datetime(YEAR, 1, 15, 12, tzinfo=z)
    jul = dt.datetime(YEAR, 7, 15, 12, tzinfo=z)
    changes = []
    t = dt.datetime(YEAR, 1, 1, tzinfo=dt.timezone.utc)
    prev = t.astimezone(z).utcoffset()
    while t.year == YEAR:
        t2 = t + dt.timedelta(hours=1)
        off = t2.astimezone(z).utcoffset()
        if off != prev:
            wall = (t2 + prev).replace(tzinfo=None)  # local clock just before the change
            changes.append((wall, prev, off))
            prev = off
        t = t2
    std = min(jan.utcoffset(), jul.utcoffset())
    summer = max(jan.utcoffset(), jul.utcoffset())
    std_day = jan if jan.utcoffset() == std else jul
    sum_day = jul if std_day is jan else jan
    return dict(std=std, summer=summer, dst=bool(changes), changes=changes,
                std_abbr=abbr(zone, std_day), sum_abbr=abbr(zone, sum_day),
                long=long_name(zone))


LONG = {"Asia/Kolkata": "India Standard Time", "Europe/London": "Greenwich Mean Time / British Summer Time",
        "America/New_York": "Eastern Time", "America/Chicago": "Central Time", "America/Denver": "Mountain Time",
        "America/Phoenix": "Mountain Standard Time", "America/Los_Angeles": "Pacific Time",
        "America/Anchorage": "Alaska Time", "Pacific/Honolulu": "Hawaii-Aleutian Standard Time",
        "Asia/Dubai": "Gulf Standard Time", "Asia/Tokyo": "Japan Standard Time", "Asia/Singapore": "Singapore Time",
        "Australia/Sydney": "Australian Eastern Time", "Australia/Melbourne": "Australian Eastern Time",
        "Australia/Brisbane": "Australian Eastern Standard Time", "Australia/Adelaide": "Australian Central Time",
        "Australia/Darwin": "Australian Central Standard Time", "Australia/Perth": "Australian Western Standard Time",
        "Europe/Paris": "Central European Time", "Europe/Berlin": "Central European Time",
        "Asia/Shanghai": "China Standard Time", "Asia/Karachi": "Pakistan Standard Time",
        "Asia/Dhaka": "Bangladesh Standard Time", "Asia/Kathmandu": "Nepal Time", "Asia/Colombo": "Sri Lanka Time",
        "Pacific/Auckland": "New Zealand Time", "America/Toronto": "Eastern Time",
        "America/Vancouver": "Mountain Standard Time (permanent)"}


def long_name(zone):
    return LONG.get(zone)


def fmt_wall(w):
    h12 = w.hour % 12 or 12
    return f"{w.strftime('%A')} {w.day} {w.strftime('%B %Y')} at {h12}:{w.minute:02d} {'AM' if w.hour < 12 else 'PM'}"


def zone_sentence(name, zone, f):
    label = f["long"] or zone.split("/")[-1].replace("_", " ") + " time"
    if not f["dst"]:
        ab = f" ({f['std_abbr']})" if f["std_abbr"] else ""
        return (f"{name} uses {label}{ab}, {offset_str(f['std'])}, all year. "
                f"There is no daylight saving time, so the clocks never change.")
    a1 = f" ({f['std_abbr']})" if f["std_abbr"] else ""
    a2 = f" ({f['sum_abbr']})" if f["sum_abbr"] else ""
    return (f"{name} uses {label}: {offset_str(f['std'])}{a1} as standard time and "
            f"{offset_str(f['summer'])}{a2} during daylight saving time.")


def change_sentence(name, f):
    if not f["dst"]:
        return f"No. {name} does not use daylight saving time. Its UTC offset stays the same all year."
    bits = []
    for wall, a, b in f["changes"]:
        bits.append(f"{fmt_wall(wall)} (clocks go {'forward' if b > a else 'back'} to {offset_str(b)})")
    return f"Yes. In {YEAR} the clocks change on " + " and ".join(bits) + "."


def diff_sentence(name, zone, other_name, other_zone):
    when = dt.datetime(YEAR, 1, 15, 12, tzinfo=dt.timezone.utc)
    a = when.astimezone(ZoneInfo(zone)).utcoffset()
    b = when.astimezone(ZoneInfo(other_zone)).utcoffset()
    when2 = dt.datetime(YEAR, 7, 15, 12, tzinfo=dt.timezone.utc)
    a2 = when2.astimezone(ZoneInfo(zone)).utcoffset()
    b2 = when2.astimezone(ZoneInfo(other_zone)).utcoffset()

    def gap(x, y):
        m = int((x - y).total_seconds() // 60)
        if m == 0:
            return "the same time as"
        h, r = divmod(abs(m), 60)
        t = (f"{h} hour{'s' if h != 1 else ''}" if h else "") + (f" {r} minutes" if r else "")
        return t.strip() + (" ahead of" if m > 0 else " behind")
    g1, g2 = gap(a, b), gap(a2, b2)
    if g1 == g2:
        return f"{name} is {g1} {other_name} all year."
    return f"{name} is {g1} {other_name} in January and {g2} {other_name} in July, because of daylight saving time."


SHELL = """<!DOCTYPE html>
<html lang="en">

<head>

    <meta charset="UTF-8">

    <title>{title}</title>

    <meta
        name="description"
        content="{desc}">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0">

    <link rel="canonical" href="https://utctime.live/{file}">

    <link
        rel="stylesheet"
        href="style.css">

</head>

<body>

<header></header>

<main class="tool-page" data-zone="{zone}" data-lat="{lat}" data-lng="{lng}" data-name="{name}">

    <div class="tool-wrap">

{body}

    </div>

</main>

<footer></footer>

<script src="tools.js"></script>
<script src="astro.js"></script>
<script src="citypage.js"></script>
<script src="nav.js" defer></script>

</body>
</html>
"""


def clock_card(h1, lead, zone, has_sun):
    f = zone_facts(zone)
    ab = (f' data-std="{f["std_abbr"] or ""}" data-sum="{f["sum_abbr"] or ""}" data-std-off="{int(f["std"].total_seconds() // 60)}"')
    sun = """
            <div class="stat-grid">
                <div class="stat"><div class="stat-label">🌅 Sunrise today</div><div class="stat-value" data-sun="rise">–</div></div>
                <div class="stat"><div class="stat-label">🌇 Sunset today</div><div class="stat-value" data-sun="set">–</div></div>
                <div class="stat"><div class="stat-label">☀️ Day length</div><div class="stat-value" data-sun="length">–</div></div>
            </div>""" if has_sun else ""
    return f"""        <section class="tool-card">

            <h1 class="center">{esc(h1)}</h1>

            <p class="lead center">{lead}</p>

            <div class="big-clock" data-clock>--:--:--</div>

            <div class="big-date" data-date></div>

            <div class="toggle">
                <button id="btn24" class="active">24 Hour</button>
                <button id="btn12">12 Hour (AM/PM)</button>
            </div>

            <div class="stat-grid">
                <div class="stat"><div class="stat-label">Time zone</div><div class="stat-value" data-abbr{ab}>–</div><div class="stat-label">{esc(zone)}</div></div>
                <div class="stat"><div class="stat-label">UTC offset now</div><div class="stat-value" data-offset>–</div></div>
            </div>
{sun}
            <p class="center muted" data-mine></p>

            <p class="center muted" data-dst></p>

        </section>"""


def diff_table(name, zone):
    rows = []
    for n, z in COMPARE:
        if z == zone:
            continue
        rows.append(f'                        <tr data-diff="{z}"><td class="zone">{esc(n)}</td><td class="cp-time">–</td><td class="cp-diff">–</td></tr>')
    return f"""        <section class="tool-card">

            <h2>Time in {esc(name)} compared with other places</h2>

            <div class="table-wrap">
                <table class="data-table">
                    <thead><tr><th>Place</th><th>Time there now</th><th>Compared with {esc(name)}</th></tr></thead>
                    <tbody>
{chr(10).join(rows)}
                    </tbody>
                </table>
            </div>

        </section>"""


def faq_card(title, intro, faqs):
    qa = "\n".join(f"""            <details>
                <summary>{esc(q)}</summary>
                <p>{esc(a)}</p>
            </details>""" for q, a in faqs)
    return f"""        <section class="tool-card faq page-guide">

            <h2>{esc(title)}</h2>

{intro}

            <h3>Common questions</h3>
{qa}

        </section>"""


def links_card(title, items):
    li = "\n".join(f'                <li><a href="{h}">{esc(t)}</a></li>' for h, t in items)
    return f"""        <section class="tool-card">

            <h2>{esc(title)}</h2>

            <ul class="city-links">
{li}
            </ul>

        </section>"""


def write(file, title, desc, zone, ll, name, body):
    lat, lng = (ll if ll else ("", ""))
    text = SHELL.format(title=esc(title), desc=esc(desc), file=file, zone=zone, lat=lat, lng=lng, name=esc(name), body=body)
    path = ROOT / file
    want = text.replace("\n", "\r\n").encode("utf-8")
    old = path.read_bytes() if path.exists() else None
    # keep header/footer/SEO filled by layout.py: compare without them
    if old is None or strip_generated(old.decode("utf-8")) != strip_generated(text.replace("\n", "\r\n")):
        path.write_bytes(want)


def strip_generated(t):
    t = t.replace("\r\n", "\n")
    t = re.sub(r"<!-- seo:start.*?<!-- seo:end -->\n?\s*", "", t, flags=re.S)
    t = re.sub(r"<header>.*?</header>", "<header></header>", t, flags=re.S)
    t = re.sub(r"<footer>.*?</footer>", "<footer></footer>", t, flags=re.S)
    return re.sub(r'\?v=[^"]*"', '"', t)


def main():
    cities = load_cities()
    ztab = zone_tab()
    pairs = {p.name for p in ROOT.glob("*-to-*.html")}
    by_cc = defaultdict(list)
    for c in cities:
        by_cc[c["cc"]].append(c)
    city_slugs = {c["slug"] for c in cities}
    country_file = {}
    for cc, cs in by_cc.items():
        cslug = slugify(cs[0]["country"])
        country_file[cc] = f"time-in-{cslug}.html"
    merged = {cc for cc, f in country_file.items() if f[8:-5] in city_slugs}
    written = []

    def country_section(cc, here_slug=None):
        cname = by_cc[cc][0]["country"]
        zones = ztab.get(cc, [])
        zrows = []
        for z, note in zones:
            area = z.split("/")[-1].replace("_", " ") + (f" ({note})" if note else "")
            zrows.append(f'                        <tr data-row-zone="{z}"><td class="zone">{esc(area)}</td><td><code>{z}</code></td><td class="cp-off">–</td><td class="cp-time">–</td></tr>')
        crow = []
        for c in sorted(by_cc[cc], key=lambda x: x["name"]):
            link = f'<a href="time-in-{c["slug"]}.html">{esc(c["name"])}</a>' if c["slug"] != here_slug else esc(c["name"])
            crow.append(f'                        <tr data-row-zone="{c["zone"]}"><td class="zone">{link}</td><td><code>{c["zone"]}</code></td><td class="cp-off">–</td><td class="cp-time">–</td></tr>')
        n = len(set(z for z, _ in zones)) or 1
        return f"""        <section class="tool-card">

            <h2>Time zones in {esc(the(cname))}</h2>

            <p>{esc(the(cname)[0].upper() + the(cname)[1:])} has {n} time zone{'s' if n != 1 else ''} in the IANA time zone database.</p>

            <div class="table-wrap">
                <table class="data-table">
                    <thead><tr><th>Area</th><th>Time zone</th><th>UTC offset now</th><th>Local time</th></tr></thead>
                    <tbody>
{chr(10).join(zrows)}
                    </tbody>
                </table>
            </div>

            <h3>Cities</h3>

            <div class="table-wrap">
                <table class="data-table">
                    <thead><tr><th>City</th><th>Time zone</th><th>UTC offset now</th><th>Local time</th></tr></thead>
                    <tbody>
{chr(10).join(crow)}
                    </tbody>
                </table>
            </div>

        </section>"""

    # ---------- city pages ----------
    for c in cities:
        f = zone_facts(c["zone"])
        is_country = c["cc"] in merged and country_file[c["cc"]] == f"time-in-{c['slug']}.html"
        place = c["country"] if is_country else c["name"]
        full = place if is_country or c["name"] == c["country"] or c["country"] in c["name"] else f"{c['name']}, {c['country']}"
        ab = f["std_abbr"] if not f["dst"] else (f["std_abbr"] or "")
        off = short_off(f["std"]) if not f["dst"] else short_off(f["std"]) + "/" + short_off(f["summer"]).replace("UTC", "")
        title = f"Current Time in {full} – {(ab + ', ') if ab else ''}{off} | UTC Time Live"
        if len(title) > 75:
            title = f"Current Time in {full} – {off} | UTC Time Live"
        other = ("London", "Europe/London") if c["zone"] == "Asia/Kolkata" else ("India", "Asia/Kolkata")
        desc = (f"Current local time in {full}: live clock, {f['long'] or 'time zone'} ({offset_str(f['std'])}"
                f"{', with daylight saving' if f['dst'] else ', no daylight saving'}), sunrise and sunset, "
                f"and the time difference with {other[0]}, London and New York.")
        lead = esc(f"The exact local time in {full} right now, with its time zone and today's sunrise and sunset.")
        body = [clock_card(f"Current Time in {full}", lead, c["zone"], bool(c["ll"])), diff_table(place, c["zone"])]
        if is_country:
            body.append(country_section(c["cc"], c["slug"]))
        rel = []
        for o in ("london", "new-york", "india", "dubai", "singapore", "tokyo", "sydney", "los-angeles", "toronto", "paris"):
            fn = f"{c['slug']}-to-{o}.html"
            if fn in pairs:
                rel.append((fn, f"{place} to {fn[len(c['slug']) + 4:-5].replace('-', ' ').title().replace('India', 'India')} time"))
        for o in by_cc[c["cc"]]:
            if o["slug"] != c["slug"]:
                rel.append((f"time-in-{o['slug']}.html", f"Time in {o['name']}"))
        if not is_country and c["cc"] in country_file:
            rel.append((country_file[c["cc"]], f"Time zones in {the(c['country'])}"))
        rel.append(("world-time-converter.html", "Compare with up to 5 cities"))
        rel.append((f"sunrise-sunset.html?city={c['slug']}" if c["ll"] else "sunrise-sunset.html", f"Sunrise and sunset in {place}"))
        if c["ll"]:
            rel.append((f"weather.html?city={c['slug']}", f"Weather in {place}"))
        body.append(links_card(f"More about time in {place}", rel[:17]))
        faqs = [
            (f"What time zone is {place} in?", zone_sentence(place, c["zone"], f)),
            (f"Does {place} use daylight saving time?", change_sentence(place, f)),
            (f"What is the time difference between {place} and {other[0]}?", diff_sentence(place, c["zone"], other[0], other[1])),
            (f"What is the time difference between {place} and UTC?",
             f"{place} is on {offset_str(f['std'])}" + (f" in standard time and {offset_str(f['summer'])} in summer time." if f["dst"] else " all year.")),
        ]
        intro = f"            <p>{esc(zone_sentence(place, c['zone'], f))} The clock above uses your device's clock and the official IANA time zone rules ({esc(c['zone'])}), so it is exact to the second and always includes daylight saving time.</p>"
        body.append(faq_card(f"About the time in {place}", intro, faqs))
        file = f"time-in-{c['slug']}.html"
        write(file, title, desc, c["zone"], c["ll"], place, "\n\n".join(body))
        written.append((file, full, c["cc"]))

    # ---------- country pages ----------
    countries = []
    for cc, cs in by_cc.items():
        file = country_file[cc]
        cname = cs[0]["country"]
        countries.append((file, cname))
        if cc in merged:
            continue
        main_city = cs[0]
        zones = sorted({z for z, _ in ztab.get(cc, [])} | {x["zone"] for x in cs})
        facts = zone_facts(main_city["zone"])
        offs = sorted({zone_facts(z)["std"] for z in zones})
        n = len(set(z for z, _ in ztab.get(cc, []))) or 1
        span = short_off(offs[0]) if len(offs) == 1 else f"{short_off(offs[0])} to {short_off(offs[-1])}"
        title = f"Current Time in {the(cname)} – Time Zones ({span}) | UTC Time Live"
        if len(title) > 75:
            title = f"Current Time in {the(cname)} – Time Zones | UTC Time Live"
        desc = (f"Current local time in {the(cname)}: {n} time zone{'s' if n != 1 else ''} ({span} standard time), "
                f"live clocks for {', '.join(x['name'] for x in cs[:4])}, daylight saving dates and time differences.")
        lead = esc(f"Live time in {the(cname)}, shown here for {main_city['name']}. All of the country's time zones and cities are listed below.")
        body = [clock_card(f"Current Time in {the(cname)}", lead, main_city["zone"], bool(main_city["ll"])),
                country_section(cc), diff_table(main_city["name"], main_city["zone"])]
        dst_any = any(zone_facts(z)["dst"] for z in zones)
        faqs = [
            (f"How many time zones does {the(cname)} have?",
             f"{the(cname)[0].upper() + the(cname)[1:]} has {n} time zone{'s' if n != 1 else ''} in the IANA database, with standard offsets of {span}."),
            (f"Does {the(cname)} use daylight saving time?",
             ("Yes, in at least part of the country. " + change_sentence(main_city["name"], facts)) if dst_any else
             f"No. {the(cname)[0].upper() + the(cname)[1:]} does not use daylight saving time."),
            (f"What time zone is {main_city['name']} in?", zone_sentence(main_city["name"], main_city["zone"], facts)),
        ]
        intro = f"            <p>The clock at the top shows {esc(main_city['name'])}. Live times for every time zone and city in {esc(the(cname))} are in the tables, worked out from the official IANA time zone rules in your browser.</p>"
        body.append(faq_card(f"About time in {the(cname)}", intro, faqs))
        body.append(links_card(f"Cities in {the(cname)}", [(f"time-in-{x['slug']}.html", f"Time in {x['name']}") for x in cs] +
                               [("time-zones-by-country.html", "All countries' time zones")]))
        write(file, title, desc, main_city["zone"], main_city["ll"], cname, "\n\n".join(body))

    # ---------- hub ----------
    ctry = "\n".join(f'                <li><a href="{f}">{esc(n)}</a></li>' for f, n in sorted(countries, key=lambda x: x[1]))
    cits = "\n".join(f'                <li><a href="{f}">{esc(n)}</a></li>' for f, n, _ in sorted(written, key=lambda x: x[1]))
    body = f"""        <section class="tool-card">

            <h1 class="center">Current Time in Countries and Cities</h1>

            <p class="lead center">Live local time, time zone, daylight saving dates and sunrise and sunset for {len(countries)} countries and {len(written)} cities.</p>

        </section>

        <section class="tool-card">

            <h2>Countries ({len(countries)})</h2>

            <ul class="pair-list">
{ctry}
            </ul>

        </section>

        <section class="tool-card">

            <h2>Cities ({len(written)})</h2>

            <ul class="pair-list">
{cits}
            </ul>

        </section>"""
    write("countries-and-cities.html", "Current Time in Countries and Cities – World Clock | UTC Time Live",
          f"Current local time in {len(countries)} countries and {len(written)} cities worldwide, from India and the United States to Japan and Brazil, with time zones and daylight saving dates.",
          "UTC", None, "UTC", body)
    print(f"{len(written)} city pages, {len(countries) - len(merged)} country pages, {len(merged)} merged, hub")


if __name__ == "__main__":
    main()
