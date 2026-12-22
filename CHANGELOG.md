# Changelog

## v1.25.0 (2026-12-23)

- **Simpler City to City page:** the heading and its two lines are now plain text instead of a card, with the same Meeting Planner and World Time Converter links. The popular time zone pairs sit higher on the page.
- **New search box**, as wide as the popular pairs card: type a city, country or time zone (such as "IST to PST", "Japan" or "London India") and press Search or Enter. Clear the box to see the full lists again.
- v1.24.0 is marked as the stable version.

## v1.24.0 (2026-12-23) · stable

- **World map behind the pages about time around the world:** the home page's see-through map with glowing city dots is now also behind the World Time Converter, Meeting Planner, My World Clock, Current Time, City to City and every "X to Y" page, every "Time in" page, and the time zone pages. Calculators, calendars, timers, sun and moon, weather, help and legal pages stay plain.
- The map is softened and dimmed under cards, so clocks, forms and long text stay easy to read. It can't be tapped and is left out when printing.
- **Smaller main clocks:** the UTC and local time cards on the home page are 20% smaller in width and height.
- v1.23.0 is marked as the stable version.

## v1.23.0 (2026-12-22) · stable

- **World map behind the home page:** the same map as the World Time Converter now sits see-through behind the clocks, with a glowing dot for each of the 24 cities. It stays still while the page scrolls.
- Works in the dark and light themes. Phones and tablets show a larger map centred on Europe, Africa and Asia.
- The Unix Time card is now frosted glass like the clock cards, so its text stays easy to read over the map.
- The map is decoration only: it can't be tapped, screen readers skip it, and it is left out when printing.
- v1.22.0 is marked as the stable version.

## v1.22.0 (2026-12-22) · stable

- **Protected production build:** the live site can now be published from a build that contains only what browsers need. Scripts are minified and obfuscated (names shortened, text moved to a shuffled table), pages and styles are minified, developer comments are removed, and there are no source maps. Scripts, tests, notes and settings files are never published.
- **Security policy on every page** (Content Security Policy): only the site's own scripts and Google Analytics can run, so injected scripts are blocked. Pages upgrade any http request to https.
- **Copyright and licence:** a proprietary licence (LICENSE.txt), copyright notices in every page, script and stylesheet, and a Copyright and licence section in the Terms of Use.
- **Light image deterrent:** right-click and drag are turned off on the world map only. Selecting text, copying, links and all keyboard shortcuts work as before.
- **Automatic checks before every release:** no secrets or source files in the build, the same text, links and SEO as the source, and every tool's fields and buttons compared with the readable version. After publishing, the live site is checked too.
- No change to the design, tools or page addresses. SECURITY.md explains the setup, the limits and how to go live.
- v1.21.0 is marked as the stable version. It is the last version published as readable code.

## v1.21.0 (2026-12-21) · stable

- **New Weather page:** current weather, temperature, wind, humidity, pressure and rain, the next 24 hours and the coming days, for 157 cities or your own location, in °C or °F and in the city's local time. Free forecasts from MET Norway (CC BY 4.0, credited on the page), fetched by your browser with no API key and kept on your device for at least 30 minutes.
- **New Birthday, Anniversary, Wedding, Exam and Event countdowns.** Birthdays show the age they'll turn and anniversaries which one it is, and both roll on every year by themselves. Wedding, exam and event countdowns can use a time and time zone.
- **Add to Google Calendar** on every countdown (yearly for birthdays and anniversaries), plus a **.ics download** for Apple Calendar and Outlook, and **Share countdown** links that open the same countdown on any device.
- **New My Events page:** all your saved countdowns, soonest first, with live countdowns, calendar, share and delete buttons. Saved only in your browser (up to 50).
- **New My World Clock:** search and add up to 12 cities, reorder or remove them, 12/24-hour time, saved on your device, with a share link.
- The footer now has all 10 categories, including **Weather** and **Personal Tools**. City pages link to their weather. The Privacy Policy covers the weather requests and the new saved items.
- v1.20.0 is marked as the stable version.

## v1.20.0 (2026-12-21) · stable

- **New Sunrise and Sunset page:** sunrise, sunset, day length (and the change from the day before), solar noon, golden hour, blue hour, and civil, nautical and astronomical twilight, plus the next 7 days. Pick any of 157 cities or tap "Use my location" (it stays on your device).
- **New Moonrise, Moonset and Moon Phase page:** moonrise and moonset, today's phase and how much is lit, the next new moon, first quarter, full moon and last quarter, and a moon phase calendar for the month.
- All sun and moon times are worked out in the browser, with no outside service. Checked against two independent astronomy libraries: sun times within 1 to 2 minutes, moon times within a few minutes, phases within about 10 minutes.
- **"Current time in" pages for 157 cities and 79 countries**, such as Time in India, Time in the United States and Time in London. Each has a live clock, time zone (IST, GMT/BST and so on), UTC offset, daylight saving dates, today's sunrise and sunset, differences with major cities and common questions. Country pages list every time zone and city in the country.
- **New Countries and Cities page** listing them all. The footer gets a **Sun & Moon** section, and Popular Countries & Cities now links to the new pages. Time Zones by Country and by City link to them too.
- v1.19.0 is marked as the stable version.

## v1.19.0 (2026-12-21) · stable

- **Organised footer on every page**, in categories: World Clock, Time Zone Tools, Calendar, Timers & Calculators, Time Information, Popular Countries & Cities, and About. Sun & Moon, Weather and Personal Tools join when their pages ship (v1.20.0 and v1.21.0).
- **Fixed a broken link:** the footer's "How to Use" link went to a page that didn't exist. There is now a real How to Use page that explains every tool.
- **New calendar tools:** Yearly Calendar (all 12 months, printable, with holidays), Public Holidays for 51 countries (2025 to 2030), Date and Weekday Finder (incl. "2nd Sunday of May" and Friday the 13th) and Date Calculator (add or subtract days, weeks, months, years or working days).
- **New calculators:** Date Difference, Age Calculator (with next birthday) and Working Days Calculator (skips weekends and your country's holidays, Fri–Sat weekends too).
- **New World New Year Countdown:** your own countdown plus every time zone from Kiribati to Baker Island.
- **New time information pages:** Time Zones by Country (all IANA zones), Time Zones by City, World Time Differences chart, Daylight Saving Time (live status and next clock change), International Date Line and Time Format Guide.
- **New About and Terms of Use pages.** All new pages are in the sitemap with their own titles, descriptions, canonical links and structured data.
- v1.18.3 is marked as the stable version.

## v1.18.3 (2026-12-21) · stable

- **World Time Converter page:** removed the clock icon in front of the "World Time Converter" heading. The heading now starts on its own.
- v1.18.2 is marked as the stable version.

## v1.18.2 (2026-12-21) · stable

- **Logo built from code, no image and no white box.** "utctime.live" is now real text in the header, sitting straight on it, so it stays sharp at any size.
- Dark theme: the text is white so it can be read on the dark header. Light theme: the text stays black. The red dot still blinks in both.
- v1.18.1 is marked as the stable version.

## v1.18.1 (2026-12-21) · stable

- **Logo is now text only**: the globe, clock and orbit picture is removed, so the header shows just "utctime.live" in black, taken from the same logo.
- The red dot between "utctime" and "live" still blinks (and stays still for visitors who turn on "reduce motion"). It still sits on a small white panel in the dark theme.
- Same size on every page: 28 px tall on desktop and tablet, 24 px on phones. The logo file is smaller too (14 KB instead of 48 KB).
- v1.18.0 is marked as the stable version.

## v1.18.0 (2026-12-21) · stable

- **New utctime.live logo in the header on every page** (globe clock with red orbit and "utctime.live" text), using sp's logo image as is. It replaces the small clock icon and "UTC Time" text from v1.17.1.
- **Only the red dot between "utctime" and "live" blinks**, with a smooth fade in and out to show LIVE. The text, globe, clock and orbit stay still. No blinking for visitors who turn on "reduce motion" on their device.
- The logo is one shared piece (`logo()` in `scripts/layout.py`), the same size on every page: 40 px tall on desktop and tablet, 32 px on phones.
- In the dark theme the logo sits on a small white rounded panel so the black text stays readable. In the light theme it sits straight on the header.
- v1.17.1 is marked as the stable version.

## v1.17.1 (2026-12-21) · stable

- **Clock logo in the header on every page.** The clock icon from the World Time Converter title now sits just before the "UTC Time" logo on all pages (home, tools, city pages and the rest).
- Cyan in the dark theme and deep blue in the light theme, same as the converter icon. Tapping it goes to the home page, like the logo text.
- v1.17.0 is marked as the stable version.

## v1.17.0 (2026-12-21) · stable

- **New World Time Converter**, now 2nd in the header (right after Home) with a cyan **NEW** badge on every page. Same dark/light theme as the rest of the site.
- Laid out like sp's design: title with a clock icon, a **date picker** and a **Search for a city** bar at the top, one panel with **Your Preferred Location** and **Select Cities (Up to 5)** chips, city cards, the time slider, a one-row **Meeting Planner** with a **Best Overlap** box and **Copy**, and a **World Map** with a dot and the local time for each city.
- **Your preferred location** is shown first with a ★. It can't be removed by accident, only replaced with **Change**. It starts as your own city.
- **Up to 5 cities.** **+ Add City** opens a search list (city, country, time zone like "IST" or "Asia/Dubai", or offset like "+5:30") with flags, about 7 rows at a time and a scrollbar through all 158 cities. Duplicates and a 6th city are blocked. Tap ☆ to keep favourites at the top.
- **City cards** show local time, date, time zone, UTC offset, the difference from your city and "+1 day" / "−1 day" when the date changes.
- **24-hour slider**, date picker, **12 h / 24 h** switch and **Reset to Now**. A note appears on days when clocks change for daylight saving.
- **Meeting Planner** on the same page: pick meeting duration and working hours, see the best overlap (tap it to see it on the cards) and **Copy** it. **More times and working hours** shows the best 3 times and a working-hours bar per city.
- Your preferred city, cities, favourites, 12/24 hour choice and meeting settings are saved in this browser and restored next time.
- 98 more cities in the shared city list (the separate Meeting Planner page gets them too).
- Added automated tests (`npm test`): 13 unit tests for time zone maths and 16 browser tests.
- v1.16.0 is marked as the stable version.

## v1.16.0 (2026-12-17) · stable

- **Light and dark theme switch** in the header on every page. Tap **☀ Light** to switch to a bright theme, or **☾ Dark** to go back. Dark stays the default, and the choice is remembered on every page and on the next visit (no dark flash on page load).
- Every page and tool is readable in the light theme: clocks, converters, tables, the Meeting Planner, Work Hours, calendar, Unix timestamp tools and all 1,228 city pages. The light colours are built automatically from the dark ones by `scripts/theme.py`, so future pages get both themes.
- **Shorter header** with only the main links: Home, Work Hours, City to City, Meeting Planner, Time Converter and Unix Time. Current Time, My Time Zone, Time Zones, Countdown, Timer and Calendar are now in the footer only.
- Removed all **New** badges from the header.
- v1.15.2 is marked as the stable version.

## v1.15.2 (2026-12-17) · stable

- **Simpler Meeting Planner**, rebuilt from a first-time visitor's view. Two steps: **1. Who is in the meeting?** (your city is already added, pick more from one list, tap × to remove) and **2. Best time to meet**.
- The answer now sits right under the cities as a big, clear card: the time in each city, with "at work", "outside work hours" or "night" under it, and one **Copy for invite** button.
- Removed the extra controls: Today button, Add button, ↑ reorder buttons, 24/12 hour switch, Fit column and the separate share button (the copied text already includes the link). Times are shown as AM/PM.
- The full 24-hour table is now under **Other times**, with a simple key (At work, Awake, Asleep). Tap a row to make it the chosen time.

## v1.15.1 (2026-12-17)

- **Shorter header**: removed **How to Use** and **This Day in History** from the top menu on every page. Both pages are still linked in the footer.

## v1.15.0 (2026-12-17)

- **New Meeting Planner** at `utctime.live/meeting-planner.html`: pick 2 to 5 cities and a date, and every hour is coloured green (everyone in office hours), amber (everyone awake) or grey (night somewhere). It names the best time, lets you tap a row to pick a time, and has **Copy times** and **Copy share link** buttons. Your own city is added first.
- **New World Time Converter** at `utctime.live/world-time-converter.html`: enter one date and time in any city and see the same moment in 16 cities (add or remove any of 60+), with "next day" / "day before" notes and night-time dimmed. Has a share link.
- **12 more cities** on the city-to-city pages: Manila, Jakarta, Kuala Lumpur, Beijing, Sri Lanka, Nairobi, Lagos, Cairo, Istanbul, Berlin, Vancouver and Melbourne. That adds **660 new pages** (1,228 pair pages in total). Vancouver uses British Columbia's new permanent time (UTC-7 all year from March 2026).
- Both new pages are in the **header with a New badge** and in the footer, with full SEO (title, description, structured data, FAQs) and in the sitemap (1,249 pages).
- Every city-to-city page and the City to City page now link to the Meeting Planner and World Time Converter.

## v1.14.1 (2026-12-17)

- **Renamed the new timestamp page so it isn't confused with another website's brand**: it's now the **Unix Timestamp Converter** at `utctime.live/unix-timestamp.html`. The word "epoch" no longer appears in any heading, tab, button, link or the home page card. It stays only in the search description, structured data and the guide at the bottom of the page, which help Google.
- Header link is now **Unix Time** (still with the New badge). The footer link is now "Unix Timestamp Converter", and the home page card is now "Unix Time Now" with the button "Open the Unix Timestamp Converter". Tabs are Timestamp → Date, Date → Timestamp and Text → Timestamp.
- The old address `epoch-converter.html` still works: it forwards to the new page (including `?ts=` links) and is kept out of Google's index.

## v1.14.0 (2026-12-17)

- **New Epoch Converter page** at `utctime.live/epoch-converter.html`, linked in the header (with a **New** badge) and the footer.
- **Live Unix epoch time** in seconds and milliseconds, each with a Copy button.
- **Three converters in tabs**: Epoch → Date (seconds, milliseconds, microseconds or nanoseconds, detected automatically; shows UTC, your time, relative time, ISO 8601 and RFC 2822), Date → Epoch (with a time zone picker) and Text → Epoch (ISO 8601, RFC 2822, 17/12/2026, "December 31, 2026 11:59 pm", "tomorrow", "3 days ago" and more).
- **Start and end of a year, month or day** in epoch seconds and milliseconds, in any time zone, with previous/next arrows.
- **Seconds to years, months, days, hours and minutes**, with common presets.
- **Guide for Google**: what Unix time is, how to tell the unit from the digits, the year 2038 problem, code to get the epoch in 10 languages, and 5 FAQs (added to the page's structured data).
- **Home page**: a new "Unix Epoch Time Now" card below the world clocks with the live number, a Copy button, a quick timestamp converter and a link to the full page.

## v1.13.0 (2026-12-17)

- **Tap any of the 24 city clocks** on the home page and the page reloads with that city in the big clock next to UTC (for example "Tokyo Time Now, UTC +9:00"), with its flag and country.
- The tapped city is highlighted in the world clock list, and the browser tab title changes to "Tokyo Time Now vs UTC".
- A **Back to my local time** button under the big clock returns to your own time zone.
- Each city has its own link (for example `utctime.live/?city=tokyo`), so it can be shared or bookmarked. Google still treats the plain home page as the main page.

## v1.12.0 (2026-12-17)

- **Home page world clock now has 24 cities** (was 6). New: Auckland, Sydney, Seoul, Hong Kong, Singapore, Bangkok, Dhaka, Kathmandu, New Delhi, Karachi, Dubai, Moscow, Riyadh, Johannesburg, São Paulo, Toronto, Chicago and Mexico City, plus the original Tokyo, Beijing, Paris, London, New York and Los Angeles.
- Cities are ordered east to west, so you can read the day moving around the world. Section renamed "World Clock: 24 Major Cities".
- Layout: 6 per row on desktop, 4 on tablets, 2 on phones. The 12/24 hour switch applies to all of them, and daylight saving is handled automatically.

## v1.11.1 (2026-12-17) · stable

- **Full site check**: all 575 pages validated (HTML, links and anchors, sitemap, SEO tags, JavaScript errors, phone and desktop layout). Everything passed except the two items below.
- **Fixed Google snippets on 62 Auckland and Sydney city pages.** The search description said, for example, "India is 6 hours 30 minutes behind Auckland most of the year", but New Zealand is on daylight saving for most of the year, so it's actually 7 hours 30 minutes. The page text itself was already right.
- Meeting planner grid now has the right accessibility role (fixes an HTML validation warning on all 556 city pages).

## v1.11.0 (2026-12-17)

- **Home page shows your own time next to UTC.** The second clock used to always show IST. Now it follows the visitor's time zone: someone in Nepal sees "Nepal Time Now" with UTC +5:45, someone in New York sees Eastern Time, and so on.
- Visitors in India (and anyone whose time zone can't be read) still see IST, exactly as before.
- Search engines still see the IST card, so the page text Google indexes doesn't change.

## v1.10.0 (2026-12-17)

- **Version in the footer**: every page now shows the site version on its own small line under the copyright (for example `v1.10.0`). Tap it to see what changed.
- **New Site Map page** at `utctime.live/sitemap.html`: every page in one readable list (main tools, time zone converters, city to city by city, help and info), plus **Sitemap changes**, which shows the pages each version added or removed. Linked in the footer as "Site Map".
- The Site Map page updates itself: `scripts/layout.py` records added/removed pages in `scripts/sitemap-history.json` under the current version every time it runs.
- **City to City** is now in the header on every page (3rd, after Work Hours), highlighted with a yellow **New** badge. To drop the badge later, empty `NEW_LINKS` in `scripts/layout.py`.

## v1.9.0 (2026-12-17)

- **556 new city-to-city time pages** for 24 major cities (London, New York, Los Angeles, Chicago, Toronto, India, Dubai, Singapore, Tokyo, Sydney, Paris, Hong Kong and more), in both directions, plus 12 popular time zone pairs (IST to PST, IST to EST, EST to IST, IST to GMT, EST to PST and others).
- Each page has live clocks for both places, a converter for any date, a **Best time to meet** planner (green = both in office hours, amber = both awake, grey = night) and an hour-by-hour table.
- Daylight saving is handled for any date, and each page explains in plain words when the gap changes in 2027.
- New **City to City Time** page (`city-times.html`) lists every pair; linked in the footer. Each pair page links to its reverse and to 5 related pairs.
- Sitemap now lists 573 pages. Pages come from `scripts/city_pairs.py`, so more cities are one line each.

## v1.8.4 (2026-12-17)

- **Time Zones** page is much faster: the clock table no longer rebuilds hundreds of date formatters every second. Google's Lighthouse speed score went from 65 to about 85-89, and blocking time from 20 seconds to under 1 second.
- **Calendar, Current Time, What Is My Time Zone and Countdown** no longer jump while loading. Space for the calendar grid and the live text is kept from the start. Layout shift is now 0 on these pages (was up to 0.216) and their speed score is 100.

## v1.8.3 (2026-12-16)

- Work Hours: **Reset** now gives a full fresh start. It clears everything the tracker saved in your browser (the running session, your target, your office login time and the "From my login time" switch) and puts the page back to its defaults (9 h target, counting from when you press start).
- Other open Work Hours tabs also start fresh when you reset in one tab.

## v1.8.2 (2026-12-16)

- Home page no longer jumps a little while the clocks load. Space for the time and date lines is now kept from the start (Google counts this page jump, called layout shift, in its page experience score).
- Google Lighthouse check on the home page: layout shift went from 0.117 (needs improvement) to 0, and the mobile performance score from 96 to 100.

## v1.8.1 (2026-12-16)

- Added Google Search Console verification file (`googled7b01f298d68b93d.html`) so Google can confirm we own utctime.live. Keep this file; removing it un-verifies the site.
- Not linked anywhere and not in the sitemap.

## v1.8.0 (2026-12-15)

- SEO: every tool page now has a short guide, how-to steps and 3 to 4 common questions under the tool, so Google has real text to read. The home page has a longer "What is UTC time?" section with 5 questions.
- New pages for popular searches: **UTC to IST**, **IST to UTC**, **UTC to EST** (live clocks, converter for any date and a full hour-by-hour table) and **GMT vs UTC**. Linked from the footer, home page and related pages.
- Shorter page titles (all under 60 characters) so Google shows them in full. Calendar title no longer has a fixed year.
- Structured data now includes FAQ questions and breadcrumbs on every page.
- Timer page has one main heading (Stopwatch title looks the same). Shorter Work Hours description. Sitemap lists all 16 pages with fresh dates.

## v1.7.2 (2026-12-15)

- Work Hours Tracker: removed the **Start now** button. It only picked a counting mode, so it looked like it did nothing. The green **Track my work hours** button starts tracking from now.
- **From my login time** is now a single on/off switch: tap it to count from your office login time, tap again to go back to counting from now.
- "How it works" text updated to match.

## v1.7.1 (2026-12-15)

- Google Analytics is now switched on with the site's Google tag (GTM-TPLN4K45), so visitor numbers start showing in Google Analytics.
- `analytics.js` accepts either a `GTM-` tag ID or a `G-` Measurement ID.

## v1.7.0 (2026-12-15)

- Visitor stats: Google Analytics (GA4) is added to every page, so you can see how many people use the site and which pages they open.
- The Measurement ID lives in one place, `analytics.js`. Until a real `G-` ID is pasted there, nothing loads and nothing is tracked.
- Tracking only runs on utctime.live itself, not on local copies or previews.
- Privacy Policy now explains the use of Google Analytics and links to Google's opt-out add-on.

## v1.6.2 (2026-12-15) · stable

- Work Hours Tracker: the Reset button is now a soft rose outline instead of plain grey, and turns solid red on "Tap again to reset".

## v1.6.1 (2026-12-14) · stable

- Work Hours is now second in the header menu, right after Home, on desktop and in the phone ☰ menu.
- Work Hours Tracker is now the first link in the footer.

## v1.6.0 (2026-12-14)

- Search engines: added `sitemap.xml` (all 12 pages) and `robots.txt` that points Google to it.
- Home page: new search title and description, a canonical link, and one main heading (the IST clock title is now a sub-heading, looks the same).
- Every page now has Open Graph and Twitter tags, so shared links show a title, description and preview image.
- Structured data for Google: WebSite on the home page, WebApplication on each tool page, WebPage on Privacy, FAQ and How to Use.
- New favicon and app icon (a clock), plus a 1200×630 share image.
- `scripts/layout.py` now generates these tags, the sitemap and robots.txt, and `--check` flags any page without a canonical link.

## v1.5.1 (2026-12-14)

- Work Hours Tracker: the Track my work hours button is now a professional emerald green, with matching hover, pressed and keyboard-focus states. White text on it meets WCAG AA contrast.

## v1.5.0 (2026-12-14)

- Work Hours Tracker now has two ways to count: **Start now** (from the moment you press start) or **From my login time** (from the office login time you enter, e.g. 9:30 AM).
- Your login time and chosen way are remembered in the browser, so the next day you just press start after the daily reset.
- You can correct the login time while tracking; time left, progress, finish time and the milestone update straight away.
- A login time later than now is not used, and the page says so.

## v1.4.1 (2026-12-14)

- Work Hours Tracker: the progress percentage now shows two decimals (for example 12.37%), so it visibly moves every few seconds. Before, it only went up by whole numbers, which takes about 5 minutes per step on a 9-hour day.

## v1.4.0 (2026-12-14)

- New page: Work Hours Tracker. Set a target (9 hours by default), press Track my work hours, and watch the time left count down in HH:MM:SS:MS.
- At zero you get a "Milestone achieved" message, then the clock counts overtime with a + sign.
- Pause, Resume and Reset buttons; break time is not counted as work.
- Keeps the right time after closing the tab or browser, and resets itself on a new day with a prompt to start again.
- Progress ring plus start time, time worked, breaks and expected finish time.
- Added to the header menu, footer and How to Use page.

## v1.3.2 (2026-12-14)

- Header and footer now come from one shared template (`scripts/layout.py`), so every page, including Home and Privacy, has exactly the same logo, menu, footer and version.
- Fix: header links no longer shift sideways between pages (the current page is underlined instead of bold, and space for the scrollbar is always reserved).
- Fix: the logo is now a normal link to Home on every page (Home used to reload itself instead).
- Privacy Policy page restyled to match the other pages, renamed from "UTC Time Utility" to "UTC Time Live", and updated to mention saved settings and the Wikipedia feed.
- Tool pages now use the same content width as the Home page.

## v1.3.1 (2026-12-14)

- Fix: the ☰ menu button no longer shows on desktop. It now appears only on phones and small tablets (768px wide and below).
- Laptops and smaller desktop windows show all header links, wrapping onto a second row when needed.
- CSS and JS links now carry the version number, so browsers load the new files right after a release instead of an old cached copy.

## v1.3.0 (2026-12-14)

- Header now links to Home, Current Time, My Time Zone, Time Zones, This Day in History, Countdown, Timer, Calendar and How to Use on every page.
- Privacy Policy and FAQ stay in the footer only.
- On phones and tablets the header links fold into a ☰ menu button.
- The current page is highlighted in the header. Brand logo unchanged.

## v1.2.0 (2026-12-14)

- New pages: Current Time Now, Current Time Zone, Time Zones (live list + converter), This Day in History, Countdown, Timer & Stopwatch, Calendar, FAQ and How to Use.
- New footer on every page linking to all tools and the Privacy Policy, with the version number.
- This Day in History loads live from Wikipedia in the browser, with a fallback link if it can't connect.
- Everything runs in the browser; no backend. Brand logo and dark theme unchanged.

## v1.1.0 (2026-12-14)

- New: three Google AdSense ad slots (below the main clocks, between world clocks and info, above the footer).
- Ads stay hidden until the AdSense publisher ID and slot IDs are set in `ads.js`.
- Updated privacy policy with the Google advertising cookie notice.
- Footer now links to the privacy policy.

## v1.0.0

- Live UTC and IST clocks with 12/24 hour toggle, popular world time zones, and privacy page.
