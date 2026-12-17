#!/usr/bin/env python3
"""
Keeps the header, footer and asset versions identical on every page.

The header and footer below are the single source of truth. Run this after
changing them, adding a page, or bumping the version:

    python3 scripts/layout.py           # rewrite all pages
    python3 scripts/layout.py --check   # only report pages that differ

Only the <header>, <footer> blocks, the <!-- seo --> block in <head> (which
also loads analytics.js) and
?v= asset versions are touched. It also writes sitemap.xml and robots.txt.
"""

import html
import json
import pathlib
import re
import sys

VERSION = "1.9.0"

SITE = "https://utctime.live"
SITE_NAME = "UTC Time Live"
LASTMOD = "2026-12-17"  # sitemap date, bump with real content changes

# Pages that are not tools (no WebApplication structured data)
NOT_TOOLS = {"privacy.html", "faq.html", "how-to-use.html", "gmt-vs-utc.html", "city-times.html"}

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Header links (Privacy Policy and FAQ are footer-only by request)
HEADER_LINKS = [
    ("index.html", "Home"),
    ("work-hours.html", "Work Hours"),
    ("current-time.html", "Current Time"),
    ("time-zone.html", "My Time Zone"),
    ("time-zones.html", "Time Zones"),
    ("this-day-in-history.html", "This Day in History"),
    ("countdown.html", "Countdown"),
    ("timer.html", "Timer"),
    ("calendar.html", "Calendar"),
    ("how-to-use.html", "How to Use"),
]

FOOTER_LINKS = [
    ("work-hours.html", "Work Hours Tracker"),
    ("current-time.html", "Current Time Now"),
    ("time-zone.html", "Current Time Zone"),
    ("time-zones.html", "Time Zones"),
    ("this-day-in-history.html", "This Day in History"),
    ("countdown.html", "Countdown"),
    ("timer.html", "Timer"),
    ("calendar.html", "Calendar"),
    ("utc-to-ist.html", "UTC to IST"),
    ("ist-to-utc.html", "IST to UTC"),
    ("utc-to-est.html", "UTC to EST"),
    ("gmt-vs-utc.html", "GMT vs UTC"),
    ("city-times.html", "City to City Time"),
    ("privacy.html", "Privacy Policy"),
    ("faq.html", "FAQ"),
    ("how-to-use.html", "How to Use UTC Time Live"),
]

ASSETS = ["style.css", "tools.js", "nav.js", "script.js", "ads.js", "convert.js", "pair.js", "analytics.js"]


def links(items, current):
    return "\n".join(
        f'        <a href="{href}"'
        + (' aria-current="page"' if href == current else "")
        + f">{label}</a>"
        for href, label in items
    )


def header(current):
    return f"""<header>

    <a class="logo" href="index.html">UTC Time</a>

    <button
        class="nav-toggle"
        type="button"
        aria-label="Open menu"
        aria-expanded="false"
        aria-controls="siteNav"
    >☰</button>

    <nav id="siteNav" class="site-nav" aria-label="Main">
{links(HEADER_LINKS, current)}
    </nav>

</header>"""


def footer(current):
    return f"""<footer>

    <nav class="footer-links" aria-label="Site pages">
{links(FOOTER_LINKS, current)}
    </nav>

    <div class="footer-meta">
        © 2026 UTC Time Live · v{VERSION}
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


ROBOTS = f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n"


def render(name, text):
    text = add_seo(name, text)
    text = re.sub(r"<header>.*?</header>", lambda m: header(name), text, count=1, flags=re.S)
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
    # google*.html = Search Console verification file: leave it untouched.
    pages = sorted(p for p in ROOT.glob("*.html") if not p.name.startswith("google"))
    order = ["index.html"] + [p.name for p in pages if p.name != "index.html"]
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
