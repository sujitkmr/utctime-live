/* Browser tests for the World Time Converter and the shared header (v1.17.0).
   Needs Playwright with Chromium. Run: node --test tests/
   The page clock is pinned to 2026-12-21 06:00 UTC so expected times are known;
   every conversion still uses the browser's real IANA time zone data. */
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const fs = require("fs");
const path = require("path");

let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { chromium = null; }

const ROOT = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".xml": "text/xml", ".txt": "text/plain" };
const NOW = new Date("2026-12-21T06:00:00Z");

let server, base, browser;

test.before(async () => {
    if (!chromium) return;
    server = http.createServer((req, res) => {
        const file = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/$/, "/index.html"));
        if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
        fs.createReadStream(file).pipe(res);
    });
    await new Promise(r => server.listen(0, r));
    base = "http://127.0.0.1:" + server.address().port + "/";
    browser = await chromium.launch();
});

test.after(async () => {
    if (browser) await browser.close();
    if (server) server.close();
});

async function open(file = "world-time-converter.html", opts = {}) {
    const ctx = opts.ctx || await browser.newContext({ viewport: opts.viewport || { width: 1366, height: 900 }, timezoneId: opts.tz || "Asia/Kolkata" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    // block third-party scripts (analytics/ads) so tests run offline
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    if (!opts.realClock) await page.clock.setFixedTime(NOW);
    await page.goto(base + file);
    return { ctx, page, errors };
}

const cards = page => page.$$eval("#wtcCards .wtc-card", els => els.map(e => ({
    slug: e.dataset.slug, time: e.querySelector(".wtc-time").textContent, date: e.querySelector(".wtc-date").textContent,
    abbr: e.querySelector(".wtc-abbr").textContent, x: !!e.querySelector(".wc-x"), star: !!e.querySelector(".wtc-star")
})));

const skip = () => !chromium && "Playwright is not installed";

test("header: World Time Converter is 2nd, after Home, with a cyan NEW badge, on every page", { skip: skip() }, async () => {
    for (const file of ["index.html", "world-time-converter.html", "meeting-planner.html", "india-to-london.html"]) {
        const { ctx, page } = await open(file);
        const links = await page.$$eval("#siteNav a", as => as.map(a => a.textContent.trim()));
        assert.equal(links[0], "Home", file);
        assert.equal(links[1], "World Time Converter New", file);
        assert.equal(links.length, 6, file);
        const badge = await page.$eval("#siteNav .new-badge", b => ({ text: getComputedStyle(b).textTransform, bg: getComputedStyle(b).backgroundColor }));
        assert.equal(badge.text, "uppercase");
        assert.equal(badge.bg, "rgb(34, 211, 238)");
        await ctx.close();
    }
});

test("default cities show the right local time, zone and date (India, USA, UK, Dubai, Singapore)", { skip: skip() }, async () => {
    const { ctx, page, errors } = await open();
    await page.click("#btn24");
    const c = await cards(page);
    assert.deepEqual(c.map(x => x.slug), ["india", "new-york", "london", "dubai", "singapore"]);
    assert.deepEqual(c.map(x => x.time), ["11:30", "01:00", "06:00", "10:00", "14:00"]);
    assert.deepEqual(c.map(x => x.abbr), ["IST", "EST", "GMT", "GST", "SGT"]);
    assert.ok(c[0].star && !c[0].x, "preferred city has a star and no remove button");
    assert.ok(c.slice(1).every(x => x.x), "other cities can be removed");
    assert.match(await page.textContent("#wtcPrefZone"), /IST \(UTC\+05:30\)/);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test("search, scroll, add, duplicates, 5-city limit and remove", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    await page.click("#wtcAddBtn");
    // full list: a 7-row window with a scrollbar
    const box = await page.$eval("#wtcResults", u => ({ sh: u.scrollHeight, ch: u.clientHeight, rows: u.children.length, rowH: u.children[0].getBoundingClientRect().height }));
    assert.ok(box.rows >= 150 && box.sh > box.ch, "scrolls through every city");
    const visible = box.ch / box.rowH;
    assert.ok(visible >= 6 && visible <= 7.5, "about 6-7 rows visible, got " + visible.toFixed(2));
    await page.$eval("#wtcResults", u => { u.scrollTop = u.scrollHeight; });
    assert.ok(await page.$eval("#wtcResults", u => u.scrollTop > 0));
    assert.match(await page.textContent("#wtcPickNote"), /up to 5 cities/, "list is full");
    assert.ok(await page.$eval('#wtcResults [data-slug="tokyo"]', b => b.disabled), "can't add a 6th city");
    // remove London, then add Tokyo by country name
    await page.click("#wtcPickClose");
    await page.click('#wtcCards [data-slug="london"] .wc-x');
    assert.equal((await cards(page)).length, 4);
    await page.click("#wtcAddBtn");
    await page.fill("#wtcSearch", "japan");
    const rows = await page.$$eval("#wtcResults .wtc-opt-btn", b => b.map(x => x.dataset.slug));
    assert.ok(rows.includes("tokyo") && rows.includes("osaka"));
    assert.match(await page.textContent('#wtcResults [data-slug="tokyo"]'), /🇯🇵|Japan · JST \(UTC\+09:00\) · Asia\/Tokyo/);
    await page.click('#wtcResults [data-slug="tokyo"]');
    let c = await cards(page);
    assert.equal(c[c.length - 1].slug, "tokyo");
    assert.equal(c[c.length - 1].time.replace(/ (AM|PM)/, ""), c[c.length - 1].time.includes("M") ? "3:00" : "15:00");
    // duplicates are disabled; search by zone id and abbreviation
    await page.click("#wtcAddBtn");
    await page.fill("#wtcSearch", "Asia/Dubai");
    assert.ok(await page.$eval('#wtcResults [data-slug="dubai"]', b => b.disabled && /Added/.test(b.textContent)));
    await page.fill("#wtcSearch", "IST");
    assert.ok(await page.$('#wtcResults [data-slug="mumbai"]'));
    await page.keyboard.press("Escape");
    assert.equal(await page.isHidden("#wtcPicker"), true);
    await ctx.close();
});

test("preferred city can't be removed, only replaced with Change", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    assert.equal(await page.$('#wtcCards [data-slug="india"] .wc-x'), null);
    await page.click("#wtcChange");
    assert.match(await page.textContent("#wtcPickNote"), /kept until you pick a new one/);
    await page.fill("#wtcSearch", "london");
    await page.click('#wtcResults [data-slug="london"]');
    const c = await cards(page);
    assert.deepEqual(c.map(x => x.slug), ["london", "india", "new-york", "dubai", "singapore"]);
    assert.ok(c[0].star && c[1].x, "India is now a normal city");
    assert.match(await page.textContent("#wtcPrefName"), /London/);
    await ctx.close();
});

test("slider, date, midnight, daylight saving and Reset to Now", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    await page.click("#btn24");
    const setSlider = v => page.$eval("#wtcSlider", (s, v) => { s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); }, String(v));
    await setSlider(21 * 60); // 9 PM IST
    let c = await cards(page);
    assert.deepEqual(c.map(x => x.time), ["21:00", "10:30", "15:30", "19:30", "23:30"]);
    await setSlider(23 * 60 + 30); // 11:30 PM IST
    c = await cards(page);
    assert.equal(c[4].time, "02:00");
    assert.match(c[4].date, /Dec 22, 2026 \+1 day/, "Singapore is on the next day");
    await setSlider(4 * 60); // 4 AM IST
    c = await cards(page);
    assert.match(c[1].date, /Dec 20, 2026 −1 day/, "New York is on the day before");
    // summer date: London and New York change, India doesn't
    await setSlider(12 * 60);
    await page.fill("#wtcDate", "2026-07-15");
    await page.$eval("#wtcDate", d => d.dispatchEvent(new Event("change", { bubbles: true })));
    c = await cards(page);
    assert.deepEqual(c.map(x => x.abbr), ["IST", "EDT", "BST", "GST", "SGT"]);
    assert.deepEqual(c.map(x => x.time), ["12:00", "02:30", "07:30", "10:30", "14:30"]);
    // clock-change day note (8 Mar 2026 in New York starts in IST on the 8th, NY still the 7th -> use 9 Mar IST morning)
    await page.fill("#wtcDate", "2026-03-08");
    await page.$eval("#wtcDate", d => d.dispatchEvent(new Event("change", { bubbles: true })));
    await setSlider(20 * 60); // 8 PM IST = 10:30 AM in New York, on the 8th
    assert.match(await page.textContent("#wtcDst"), /New York \(UTC-05:00 → UTC-04:00\)/);
    assert.equal((await cards(page))[1].abbr, "EDT");
    // reset
    await page.click("#wtcNow");
    c = await cards(page);
    assert.equal(c[0].time, "11:30");
    assert.equal(await page.isDisabled("#wtcNow"), true);
    assert.match(await page.textContent("#wtcSliderLabel"), /\(now\)/);
    await ctx.close();
});

test("12 and 24 hour formats", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    await page.click("#btn12");
    let c = await cards(page);
    assert.deepEqual(c.map(x => x.time), ["11:30 AM", "1:00 AM", "6:00 AM", "10:00 AM", "2:00 PM"]);
    assert.match(await page.textContent("#wtcTicks"), /12 AM.*12 PM/);
    await page.click("#btn24");
    c = await cards(page);
    assert.equal(c[4].time, "14:00");
    await ctx.close();
});

test("meeting planner: overlap, best slot, partial answer and tapping Best Overlap", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    await page.click("#btn24");
    // all 5: New York is outside 9-6 at any time that suits Singapore
    assert.match(await page.textContent("#wtcBest"), /Best Overlap:\s*14:30 – 15:30 IST\s*Works for 4 of 5 locations/);
    assert.match(await page.textContent("#wtcMeetResult"), /Outside working hours at the best time: New York/);
    for (const s of ["new-york", "dubai", "singapore"]) await page.click(`#wtcCards [data-slug="${s}"] .wc-x`);
    assert.match(await page.textContent("#wtcMeetResult"), /Everyone is at work: 14:30 – 18:00 IST/);
    assert.match(await page.textContent("#wtcBest"), /15:45 – 16:45 IST.*Works for 2 of 2 locations/);
    assert.ok(await page.$eval("#wtcBest", b => b.classList.contains("wtc-good")));
    await page.click("#wtcBest");
    let c = await cards(page);
    assert.deepEqual(c.map(x => x.time), ["15:45", "10:15"]);
    // other suggestions open under "More times"
    await page.click(".wtc-more summary");
    await page.click(".wtc-slot >> nth=1");
    c = await cards(page);
    assert.notEqual(c[0].time, "15:45");
    // shorter working day, longer meeting
    await page.selectOption("#wtcDuration", "120");
    await page.selectOption("#wtcWork", "9-17");
    assert.match(await page.textContent("#wtcMeetResult"), /Everyone is at work: 14:30 – 17:00 IST/);
    // working-hours bar for everyone covers 14:30-17:00 of India's day
    const bar = await page.$eval(".wtc-strip-all i", i => [parseFloat(i.style.left), parseFloat(i.style.width)]);
    assert.ok(Math.abs(bar[0] - 14.5 / 24 * 100) < 0.1 && Math.abs(bar[1] - 2.5 / 24 * 100) < 0.1);
    await ctx.close();
});

test("top search bar: type a city, pick it, and it's added everywhere", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    await page.click("#btn24");
    await page.click('#wtcChips [data-slug="london"] .wc-x');
    await page.fill("#wtcTopSearch", "tok");
    assert.equal(await page.isVisible("#wtcPicker"), true);
    assert.equal(await page.$eval("#wtcPicker", p => p.parentElement.id), "wtcTopSlot", "results open under the top bar");
    assert.equal(await page.isVisible("#wtcSearch"), false, "no second search box");
    assert.equal(await page.$eval("#wtcResults .wtc-opt-btn", b => b.dataset.slug), "tokyo");
    await page.keyboard.press("Enter");
    const chips = await page.$$eval("#wtcChips .wtc-chip", l => l.map(x => x.dataset.slug));
    assert.deepEqual(chips, ["india", "new-york", "dubai", "singapore", "tokyo"]);
    assert.equal((await cards(page))[4].time, "15:00");
    assert.equal(await page.inputValue("#wtcTopSearch"), "");
    assert.equal(await page.isHidden("#wtcPicker"), true);
    // full now: the top search explains the limit
    await page.fill("#wtcTopSearch", "paris");
    assert.match(await page.textContent("#wtcPickNote"), /up to 5 cities/);
    assert.ok(await page.$eval('#wtcResults [data-slug="paris"]', b => b.disabled));
    // chips: preferred has a star, no remove button
    assert.equal(await page.$('#wtcChips [data-slug="india"] .wc-x'), null);
    assert.ok(await page.$('#wtcChips [data-slug="india"] .wtc-star'));
    await ctx.close();
});

test("world map shows a dot and the local time for every chosen city", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    await page.click("#btn12");
    const pins = await page.$$eval("#wtcMap .wtc-pin", l => l.map(p => ({ slug: p.dataset.slug, text: p.textContent, left: parseFloat(p.style.left), top: parseFloat(p.style.top) })));
    assert.deepEqual(pins.map(p => p.slug), ["india", "new-york", "london", "dubai", "singapore"]);
    assert.equal(pins[0].text, "India11:30 AM");
    assert.equal(pins[2].text, "London6:00 AM");
    const ny = pins[1], sg = pins[4];
    assert.ok(ny.left < 30 && sg.left > 75 && sg.top > ny.top, "New York west and north of Singapore");
    assert.ok(await page.$eval("#wtcMap", m => getComputedStyle(m).backgroundImage.includes("world-map.svg")));
    await ctx.close();
});

test("preferences are saved and restored after a refresh", { skip: skip() }, async () => {
    const { ctx, page } = await open();
    await page.click("#btn12");
    await page.click('#wtcCards [data-slug="london"] .wc-x');
    await page.click("#wtcAddBtn");
    await page.fill("#wtcSearch", "sydney");
    await page.click('#wtcResults .wtc-fav >> nth=0');
    await page.click('#wtcResults [data-slug="sydney"]');
    await page.click("#wtcChange");
    await page.fill("#wtcSearch", "dubai");
    await page.click('#wtcResults [data-slug="dubai"]');
    await page.selectOption("#wtcDuration", "30");
    await page.reload();
    const c = await cards(page);
    assert.deepEqual(c.map(x => x.slug), ["dubai", "india", "new-york", "singapore", "sydney"]);
    assert.match(c[0].time, /AM|PM/);
    assert.equal(await page.inputValue("#wtcDuration"), "30");
    await page.click("#wtcAddBtn");
    const first = await page.$eval("#wtcResults .wtc-opt-btn", b => b.dataset.slug);
    assert.equal(first, "sydney", "favourite listed first");
    await ctx.close();
});

test("visitor in New York gets New York as the preferred city", { skip: skip() }, async () => {
    const { ctx, page } = await open("world-time-converter.html", { tz: "America/New_York" });
    const c = await cards(page);
    assert.equal(c[0].slug, "new-york");
    assert.equal(c.length, 5);
    assert.equal(new Set(c.map(x => x.slug)).size, 5);
    await ctx.close();
});

test("old share links still open: ?from=london&t=2026-12-17T09:00", { skip: skip() }, async () => {
    const { ctx, page } = await open("world-time-converter.html?from=london&t=2026-12-17T09:00");
    await page.click("#btn24");
    const c = await cards(page);
    assert.equal(c[0].slug, "london");
    assert.equal(c[0].time, "09:00");
    assert.equal(c.find(x => x.slug === "india").time, "14:30");
    await ctx.close();
});

for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["tablet", { width: 820, height: 1180 }], ["desktop", { width: 1366, height: 900 }]]) {
    test(`responsive on ${name} (${viewport.width}px): no sideways scroll, dropdown fits`, { skip: skip() }, async () => {
        for (const theme of ["dark", "light"]) {
            const ctx = await browser.newContext({ viewport, timezoneId: "Asia/Kolkata" });
            await ctx.addInitScript(t => localStorage.setItem("utl-theme", t), theme);
            const { page, errors } = await open("world-time-converter.html", { ctx });
            const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            assert.ok(wide <= 0, `${theme}: page is ${wide}px too wide`);
            await page.click("#wtcAddBtn");
            const r = await page.$eval("#wtcPicker", p => { const b = p.getBoundingClientRect(); return { l: b.left, r: b.right }; });
            assert.ok(r.l >= 0 && r.r <= viewport.width, `${theme}: dropdown inside the screen (${r.l}-${r.r})`);
            if (viewport.width <= 768) assert.ok(await page.isVisible(".nav-toggle"), "menu button on phone");
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    });
}

test("existing pages still load without errors and their tools still work", { skip: skip() }, async () => {
    const pages = ["index.html", "work-hours.html", "city-times.html", "meeting-planner.html", "unix-timestamp.html",
        "time-zones.html", "current-time.html", "india-to-new-york.html", "utc-to-ist.html", "calendar.html", "sitemap.html"];
    for (const file of pages) {
        const { ctx, page, errors } = await open(file, { realClock: true });
        await page.waitForTimeout(300);
        assert.deepEqual(errors.filter(e => !/ERR_FAILED|net::/.test(e)), [], file);
        await ctx.close();
    }
    const { ctx, page } = await open("meeting-planner.html");
    assert.ok((await page.$$("#mpTable tbody tr")).length === 24, "meeting planner table has 24 hours");
    await page.click(".nav-toggle").catch(() => {});
    await ctx.close();
    const m = await open("index.html", { viewport: { width: 390, height: 844 } });
    await m.page.click(".nav-toggle");
    assert.ok(await m.page.isVisible('#siteNav a[href="world-time-converter.html"]'), "phone menu shows the converter link");
    await m.ctx.close();
});
