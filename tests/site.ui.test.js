/* Whole-site browser checks (v1.22.0). Run on the source with `npm test`, or on the
   production build with `SITE_ROOT=dist npm test`.
   - every tool page loads on desktop and phone with no console errors and nothing blocked
   - with SITE_ROOT set, each page must also show exactly what the readable source shows */
const test = require("node:test");
const { describe, it } = test;
const assert = require("node:assert/strict");
const http = require("http");
const fs = require("fs");
const path = require("path");

let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { chromium = null; }
const skip = !chromium && "Playwright is not installed";

const SOURCE = path.join(__dirname, "..");
const SITE = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : SOURCE;
const BUILT = SITE !== SOURCE;
const NOW = new Date("2026-12-21T06:00:00Z");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };

// Every tool page, plus a sample of the generated city and country pages
const PAGES = fs.readdirSync(SITE).filter(f => f.endsWith(".html") && !f.startsWith("google") && f !== "epoch-converter.html" &&
    (!/^time-in-|-to-/.test(f) || ["time-in-india.html", "time-in-new-york.html", "utc-to-ist.html", "ist-to-utc.html", "utc-to-est.html",
        "ist-to-pst.html", "india-to-new-york.html", "london-to-sydney.html", "how-to-use.html"].includes(f)));

const servers = [];
let browser, siteUrl, sourceUrl;

function serve(root) {
    const server = http.createServer((req, res) => {
        const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/$/, "/index.html"));
        if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "text/plain" });
        fs.createReadStream(file).pipe(res);
    });
    servers.push(server);
    return new Promise(r => server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${server.address().port}/`)));
}

test.before(async () => {
    if (!chromium) return;
    siteUrl = await serve(SITE);
    sourceUrl = BUILT ? await serve(SOURCE) : siteUrl;
    browser = await chromium.launch();
});
test.after(async () => {
    if (browser) await browser.close();
    servers.forEach(s => s.close());
});

const OTD = { events: [{ year: 1968, text: "Apollo 8 launched.", pages: [{ content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Apollo_8" } } }] }], births: [], deaths: [], holidays: [], selected: [] };
const HOUR = 3600000;
const FORECAST = { properties: { meta: { updated_at: NOW.toISOString() }, timeseries: Array.from({ length: 80 }, (_, i) => ({
    time: new Date(NOW.getTime() + i * HOUR).toISOString().replace(".000", ""),
    data: { instant: { details: { air_temperature: 20 + i % 7, relative_humidity: 50, wind_speed: 3, wind_from_direction: 90, air_pressure_at_sea_level: 1013, cloud_area_fraction: 10 } },
        next_1_hours: { summary: { symbol_code: "clearsky_day" }, details: { precipitation_amount: 0 } },
        next_6_hours: { summary: { symbol_code: "clearsky_day" }, details: { precipitation_amount: 0, air_temperature_max: 27, air_temperature_min: 20 } } } })) } };

async function context(phone) {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 900 }, isMobile: phone, hasTouch: phone, timezoneId: "Asia/Kolkata", locale: "en-US", reducedMotion: "reduce" });
    // outside services answer with fixed sample data, so tests need no network
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
        const url = r.request().url();
        const json = d => r.fulfill({ json: d, headers: { "access-control-allow-origin": "*" } });
        if (/onthisday/.test(url)) return json(OTD);
        if (/api\.met\.no/.test(url)) return json(FORECAST);
        return r.abort();
    });
    return ctx;
}

async function open(ctx, url) {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push("error: " + e.message));
    page.on("console", m => { if (m.type() === "error" || /Content Security Policy/.test(m.text())) errors.push(m.text()); });
    page.on("response", r => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
    await page.clock.setFixedTime(NOW);
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(250);
    return { page, errors };
}

/* What a visitor sees: visible text, field values, and where everything sits. */
const snapshot = page => page.evaluate(() => {
    // jump to the end of colour fades, so timing can't look like a difference
    document.getAnimations().forEach(a => { try { a.finish(); } catch (e) { /* endless */ } });
    const box = e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(","); };
    const seen = [...document.querySelectorAll("body *")].filter(e => !["SCRIPT", "BR"].includes(e.tagName));
    return {
        title: document.title,
        text: document.body.innerText.replace(/\s+/g, " "),
        fields: [...document.querySelectorAll("input,select,textarea")].map(e => e.id + "=" + (e.type === "checkbox" ? e.checked : e.value)),
        boxes: seen.map(e => e.tagName + "#" + e.id + " " + box(e)),
        styles: seen.map(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.fontSize, s.fontWeight, s.display, s.borderTopColor, s.opacity].join("|"); })
    };
});

function samePicture(a, b, name) {
    for (const k of Object.keys(b)) {
        if (Array.isArray(b[k])) {
            assert.equal(a[k].length, b[k].length, `${name}: number of ${k}`);
            b[k].forEach((v, i) => assert.equal(a[k][i], v, `${name}: ${k} of ${b.boxes[i]}`));
        } else assert.equal(a[k], b[k], `${name}: ${k}`);
    }
}

describe(`${PAGES.length} pages load cleanly${BUILT ? " and match the source" : ""}`, { concurrency: 4, skip }, () => {
    for (const phone of [false, true]) {
        const device = phone ? "phone" : "desktop";
        for (let part = 0; part < 4; part++) {
            it(`${device}, part ${part + 1} of 4`, async () => {
                for (const file of PAGES.filter((_, i) => i % 4 === part)) {
                    const ctx = await context(phone);
                    const built = await open(ctx, siteUrl + file);
                    assert.deepEqual(built.errors, [], file);
                    if (BUILT) {
                        const src = await open(ctx, sourceUrl + file);
                        samePicture(await snapshot(built.page), await snapshot(src.page), `${file} (${device})`);
                    }
                    await ctx.close();
                }
            });
        }
    }
});

/* Uses a page like a busy visitor: fills every field, picks other options and presses
   every button, twice over. Returns what is on screen after each step. */
const useEverything = page => page.evaluate(async () => {
    window.print = () => {};
    // "Copied" labels stay, and the location answers at once, so timing can't differ between runs
    const later = window.setTimeout;
    window.setTimeout = (fn, ms, ...args) => ms >= 1000 ? 0 : later(fn, ms, ...args);
    Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition: ok => ok({ coords: { latitude: 19.07, longitude: 72.88 } }) } });
    const main = document.querySelector("main") || document.body;
    const steps = [];
    const look = what => steps.push(what + " => " + main.innerText.replace(/\s+/g, " ") + " | " +
        [...main.querySelectorAll("input,select,textarea")].map(e => e.value).join(";"));
    const settle = async () => {
        do await new Promise(r => setTimeout(r, 15)); while (window.pendingFetches > 0);
    };
    const FILL = { date: "2000-02-29", time: "05:45", month: "2027-03", "datetime-local": "2027-03-14T02:30", number: "7", range: "600", text: "Tokyo 1700000000", search: "Tokyo" };
    for (let round = 0; round < 2; round++) {
        for (const e of [...main.querySelectorAll("input,select,textarea")]) {
            if (!e.isConnected || e.disabled) continue;
            if (e.tagName === "SELECT") e.selectedIndex = Math.min(e.options.length - 1, 3 + round);
            else if (["checkbox", "radio"].includes(e.type)) e.click();
            else e.value = FILL[e.type] || FILL.text;
            for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true }));
            await settle();
            look("set " + e.id);
        }
        const buttons = [...main.querySelectorAll("button")].slice(0, 80);
        for (const b of buttons) {
            if (!b.isConnected || b.disabled) continue;
            b.click();
            await settle();
            look("press " + (b.id || b.textContent.trim()));
        }
    }
    return steps;
});

describe("every field and button does the same as in the source", { concurrency: 4, timeout: 90000, skip: skip || (!BUILT && "compares the build with the source") }, () => {
    const tools = PAGES.filter(f => /<(button|input|select|textarea)\b/.test(fs.readFileSync(path.join(SOURCE, f), "utf8").split("</header>")[1].split("<footer>")[0]));
    for (const file of tools) {
        it(file, async () => {
            const run = async base => {
                const ctx = await context(false);
                // requests are counted, so both runs wait for the same thing
                await ctx.addInitScript(() => {
                    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } });
                    const real = window.fetch;
                    window.pendingFetches = 0;
                    window.fetch = (...a) => {
                        window.pendingFetches++;
                        const done = () => setTimeout(() => window.pendingFetches--, 15);
                        const p = real(...a);
                        // finished means the whole body is here, not only the headers
                        p.then(r => r.clone().arrayBuffer()).then(done, done);
                        return p;
                    };
                });
                const { page, errors } = await open(ctx, base + file);
                const steps = (await useEverything(page)).map(s => s.replaceAll(base, "SITE/").replaceAll(encodeURIComponent(base), "SITE/")
                    .replace(file === "timer.html" ? /\d+:\d\d\.\d\d/g : /^$/, "RUNNING")); // the stopwatch really runs
                await ctx.close();
                return { steps, errors };
            };
            const [built, src] = await Promise.all([run(siteUrl), run(sourceUrl)]);
            assert.ok(src.steps.length > 1, "nothing was used on " + file);
            assert.equal(built.steps.length, src.steps.length);
            src.steps.forEach((s, i) => assert.equal(built.steps[i], s));
            assert.deepEqual(built.errors, src.errors);
        });
    }
});

test("home: 12/24 hour buttons, theme switch and phone menu", { skip }, async () => {
    const ctx = await context(true);
    const { page, errors } = await open(ctx, siteUrl);
    assert.match(await page.textContent("#utcClock"), /06:00:00/);
    await page.click("#btn12");
    assert.match(await page.textContent("#utcClock"), /AM/);
    assert.equal(await page.getAttribute("#btn12", "aria-pressed"), "true");
    await page.focus("#btn24");
    await page.keyboard.press("Enter");
    assert.doesNotMatch(await page.textContent("#utcClock"), /AM/);
    await page.click(".theme-toggle");
    assert.equal(await page.getAttribute("html", "data-theme"), "light");
    await page.reload();
    assert.equal(await page.getAttribute("html", "data-theme"), "light");
    await page.click(".nav-toggle");
    assert.equal(await page.getAttribute(".nav-toggle", "aria-expanded"), "true");
    await page.keyboard.press("Escape");
    assert.equal(await page.getAttribute(".nav-toggle", "aria-expanded"), "false");
    assert.deepEqual(errors, []);
    await ctx.close();
});

test("pages about time around the world have the map behind them, other pages stay plain", { skip }, async () => {
    for (const phone of [false, true]) {
        const ctx = await context(phone);
        for (const name of ["index.html", "world-time-converter.html", "india-to-new-york.html", "time-in-india.html", "time-zones.html"]) {
            const { page, errors } = await open(ctx, siteUrl + name);
            const r = await page.evaluate(() => {
                const main = document.querySelector("main");
                const layer = which => {
                    const s = getComputedStyle(main, which);
                    return { image: s.backgroundImage, position: s.position, z: s.zIndex, taps: s.pointerEvents, height: parseFloat(s.height) };
                };
                return { map: layer("::before"), dots: layer("::after"), wide: document.documentElement.scrollWidth > innerWidth };
            });
            assert.match(r.map.image, /world-map\.svg/, name);
            assert.match(r.dots.image, /world-dots\.svg/, name);
            for (const l of [r.map, r.dots]) {
                assert.deepEqual([l.position, l.z, l.taps], ["fixed", "-1", "none"], name);
                assert.ok(l.height > 300, name);
            }
            assert.equal(r.wide, false, name);
            assert.deepEqual(errors, []);
            await page.close();
        }
        for (const name of ["privacy.html", "how-to-use.html", "age-calculator.html", "timer.html", "calendar.html", "work-hours.html"]) {
            const { page } = await open(ctx, siteUrl + name);
            assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("main"), "::before").content), "none", name);
            await page.close();
        }
        await ctx.close();
    }
});

test("old epoch-converter address still forwards, keeping its query", { skip }, async () => {
    const ctx = await context(false);
    const page = await ctx.newPage();
    await page.goto(siteUrl + "epoch-converter.html?ts=1700000000");
    await page.waitForURL(/unix-timestamp\.html\?ts=1700000000/);
    await ctx.close();
});

test("image deterrent leaves text, links, fields and the keyboard alone", { skip }, async () => {
    const ctx = await context(false);
    const { page } = await open(ctx, siteUrl + "world-time-converter.html");
    const blocked = (sel, type) => page.$eval(sel, (el, t) => !el.dispatchEvent(new Event(t, { bubbles: true, cancelable: true })), type);
    assert.equal(await blocked("#wtcMap", "contextmenu"), true);
    for (const sel of ["h1", "p", "footer a", "input", "body"]) {
        for (const type of ["contextmenu", "copy", "cut", "paste", "selectstart", "keydown"]) assert.equal(await blocked(sel, type), false, sel + " " + type);
    }
    await ctx.close();
});

test("the security policy blocks injected scripts", { skip: skip || (!BUILT && "only the build has a policy") }, async () => {
    const ctx = await context(false);
    const { page } = await open(ctx, siteUrl);
    const ran = await page.evaluate(async () => {
        const s = document.createElement("script");
        s.textContent = "window.injected = 1";
        document.body.appendChild(s);
        const d = document.createElement("div");
        d.innerHTML = '<img src="data:," onerror="window.injected = 2">';
        document.body.appendChild(d);
        const far = document.createElement("script");
        const blocked = new Promise(r => { far.onload = () => r(false); far.onerror = () => r(true); });
        far.src = "https://example.com/x.js";
        document.body.appendChild(far);
        const farBlocked = await blocked;
        await new Promise(r => setTimeout(r, 200));
        return { injected: window.injected, farBlocked };
    });
    assert.deepEqual(ran, { injected: undefined, farBlocked: true });
    await ctx.close();
});

test("the security policy lets Google Tag Manager and Analytics through", { skip: skip || (!BUILT && "only the build has a policy") }, async () => {
    const ctx = await context(false);
    const { page } = await open(ctx, siteUrl);
    const violations = await page.evaluate(async () => {
        const seen = [];
        document.addEventListener("securitypolicyviolation", e => seen.push(e.blockedURI));
        for (const src of ["https://www.googletagmanager.com/gtm.js?id=x", "https://www.googletagmanager.com/gtag/js?id=x"]) {
            const s = document.createElement("script"); s.src = src; document.head.appendChild(s);
        }
        for (const u of ["https://region1.google-analytics.com/g/collect", "https://www.google-analytics.com/g/collect", "https://region1.analytics.google.com/g/collect", "https://stats.g.doubleclick.net/g/collect"]) await fetch(u, { mode: "no-cors" }).catch(() => {});
        await new Promise(r => setTimeout(r, 200));
        return seen;
    });
    assert.deepEqual(violations, []);
    await ctx.close();
});
