#!/usr/bin/env python3
"""
Keeps the header, footer and asset versions identical on every page.

The header and footer below are the single source of truth. Run this after
changing them, adding a page, or bumping the version:

    python3 scripts/layout.py           # rewrite all pages
    python3 scripts/layout.py --check   # only report pages that differ

Only the <header>, <footer> blocks and ?v= asset versions are touched.
"""

import pathlib
import re
import sys

VERSION = "1.3.2"

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Header links (Privacy Policy and FAQ are footer-only by request)
HEADER_LINKS = [
    ("index.html", "Home"),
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
    ("current-time.html", "Current Time Now"),
    ("time-zone.html", "Current Time Zone"),
    ("time-zones.html", "Time Zones"),
    ("this-day-in-history.html", "This Day in History"),
    ("countdown.html", "Countdown"),
    ("timer.html", "Timer"),
    ("calendar.html", "Calendar"),
    ("privacy.html", "Privacy Policy"),
    ("faq.html", "FAQ"),
    ("how-to-use.html", "How to Use UTC Time Live"),
]

ASSETS = ["style.css", "tools.js", "nav.js", "script.js", "ads.js"]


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


def render(name, text):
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
    for path in sorted(ROOT.glob("*.html")):
        raw = path.read_bytes().decode("utf-8")
        text = raw.replace("\r\n", "\n")
        if "<header>" not in text or "<footer>" not in text:
            bad.append(f"{path.name}: missing <header> or <footer>")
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
