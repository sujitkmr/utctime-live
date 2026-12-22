/* City to City page: plain heading and pair search (v1.25.0). */
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const fs = require("fs");
const path = require("path");

let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { chromium = null; }
const skip = !chromium && "Playwright is not installed";

const SITE = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
let server, browser, url;

test.before(async () => {
    if (skip) return;
    server = http.createServer((req, res) => {
        const file = path.join(SITE, new URL(req.url, "http://x").pathname);
        if (!file.startsWith(SITE) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "text/plain" });
        fs.createReadStream(file).pipe(res);
    });
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    url = `http://127.0.0.1:${server.address().port}/city-times.html`;
    browser = await chromium.launch();
});

test.after(async () => {
    if (browser) await browser.close();
    if (server) server.close();
});

async function open(viewport) {
    const page = await browser.newPage({ viewport });
    await page.route(u => u.hostname !== "127.0.0.1", r => r.abort());
    await page.goto(url);
    const search = async text => {
        await page.fill("#pairQuery", text);
        await page.click(".pairs-search button");
        return page.$$eval("#pairResultsList a", as => as.map(a => a.textContent));
    };
    return { page, search };
}

for (const viewport of [{ width: 360, height: 780 }, { width: 1366, height: 900 }]) {
    test(`plain heading, and a search row as wide as the card (${viewport.width}px)`, { skip }, async () => {
        const { page } = await open(viewport);
        const r = await page.evaluate(() => {
            const box = s => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; };
            return {
                inCard: !!document.querySelector("h1").closest(".tool-card"), search: box(".pairs-search"), card: box(".tool-card"),
                links: [...document.querySelectorAll(".pairs-intro a")].map(a => a.getAttribute("href")),
                wide: document.documentElement.scrollWidth > innerWidth
            };
        });
        assert.equal(r.inCard, false);
        assert.deepEqual(r.search, r.card);
        assert.deepEqual(r.links, ["meeting-planner.html", "world-time-converter.html"]);
        assert.equal(r.wide, false);
        await page.close();
    });
}

test("search finds pairs by zone, city and country, and clearing brings the lists back", { skip }, async () => {
    const { page, search } = await open({ width: 390, height: 844 });
    assert.equal((await search("IST to PST"))[0], "IST to PST");
    assert.equal((await search("pst-ist"))[0], "PST to IST");
    assert.deepEqual(await search("London India"), ["London to India", "India to London", "GMT to IST", "IST to GMT"]);
    assert.equal((await search("india london"))[0], "India to London");
    assert.equal((await search("ist to pst time difference"))[0], "IST to PST");
    assert.equal((await search("new york to tokyo"))[0], "New York to Tokyo");
    assert.equal((await search("São Paulo to Paris"))[0], "Sao Paulo to Paris");
    assert.equal((await search("utc"))[0], "UTC to IST");
    assert.ok((await search("ist")).every(t => /IST|India/.test(t)), "IST means India, not the start of Istanbul");
    assert.ok((await search("istan")).every(t => t.includes("Istanbul")));
    const japan = await search("japan");
    assert.ok(japan.length > 30 && japan.every(t => t.includes("Tokyo")));
    assert.ok(japan[0].startsWith("Tokyo to"));
    assert.equal(await page.isVisible("#pairAll"), false);

    assert.deepEqual(await search("zzzz"), []);
    assert.equal(await page.isVisible("#pairNone"), true);

    await page.fill("#pairQuery", "");
    assert.equal(await page.isVisible("#pairAll"), true);
    assert.equal(await page.isVisible("#pairResults"), false);

    await page.fill("#pairQuery", "dubai to london");
    await page.press("#pairQuery", "Enter");
    await page.click("#pairResultsList a");
    await page.waitForURL(/dubai-to-london\.html/);
    await page.close();
});
