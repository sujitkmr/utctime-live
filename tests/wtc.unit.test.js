/* Unit tests for the World Time Converter (v1.17.0). Run: node --test tests/ */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./load");

const { UTL, UTL_CITIES: C, UTL_WTC: W } = load();
const city = s => C.get(s);
const plain = x => JSON.parse(JSON.stringify(x)); // arrays from the VM realm
const at = iso => new Date(iso);
const hm = (d, zone) => { const p = W.parts(d, zone); return String(p.h).padStart(2, "0") + ":" + String(p.m).padStart(2, "0"); };

test("winter: India, USA, UK, Dubai and Singapore at 06:00 UTC on 21 Dec 2026", () => {
    const d = at("2026-12-21T06:00:00Z");
    const want = { india: ["11:30", "IST", "UTC+05:30"], "new-york": ["01:00", "EST", "UTC-05:00"], london: ["06:00", "GMT", "UTC+00:00"],
        dubai: ["10:00", "GST", "UTC+04:00"], singapore: ["14:00", "SGT", "UTC+08:00"], "los-angeles": ["22:00", "PST", "UTC-08:00"] };
    for (const [slug, [time, abbr, off]] of Object.entries(want)) {
        const z = city(slug).zone;
        assert.equal(hm(d, z), time, slug + " time");
        assert.equal(W.abbr(z, d), abbr, slug + " abbr");
        assert.equal(W.offsetLabel(UTL.offsetMinutes(z, d)), off, slug + " offset");
    }
});

test("summer: USA and UK move forward, India, Dubai and Singapore don't", () => {
    const d = at("2026-07-15T12:00:00Z");
    assert.equal(hm(d, "America/New_York"), "08:00");
    assert.equal(W.abbr("America/New_York", d), "EDT");
    assert.equal(hm(d, "Europe/London"), "13:00");
    assert.equal(W.abbr("Europe/London", d), "BST");
    assert.equal(hm(d, "Asia/Kolkata"), "17:30");
    assert.equal(hm(d, "Asia/Dubai"), "16:00");
    assert.equal(hm(d, "Asia/Singapore"), "20:00");
});

test("cities use IANA zone names that Intl accepts, and every city has a flag code", () => {
    assert.ok(C.cities.length >= 150);
    for (const c of C.cities) {
        assert.doesNotThrow(() => new Intl.DateTimeFormat("en", { timeZone: c.zone }), c.zone);
        assert.ok(c.slug === "utc" || /^[A-Z]{2}$/.test(c.cc), c.slug + " cc");
    }
    assert.equal(new Set(C.cities.map(c => c.slug)).size, C.cities.length, "unique slugs");
    assert.equal(W.flag("IN"), "🇮🇳");
    assert.equal(W.flag(""), "🌐");
});

test("daylight saving days: New York and London", () => {
    const ny = W.clockChange("2026-03-08", "America/New_York");
    assert.deepEqual({ ...ny }, { from: -300, to: -240 });
    const b = W.dayBounds("2026-03-08", "America/New_York");
    assert.equal((b.end - b.start) / 3600000, 23, "spring day is 23 h");
    const f = W.dayBounds("2026-11-01", "America/New_York");
    assert.equal((f.end - f.start) / 3600000, 25, "autumn day is 25 h");
    assert.deepEqual({ ...W.clockChange("2026-03-29", "Europe/London") }, { from: 0, to: 60 });
    assert.deepEqual({ ...W.clockChange("2026-10-25", "Europe/London") }, { from: 60, to: 0 });
    assert.equal(W.clockChange("2026-03-08", "Asia/Kolkata"), null);
    assert.equal(W.clockChange("2026-12-21", "America/New_York"), null);
});

test("a time that doesn't exist (2:30 AM on the spring-forward day) becomes 3:30 AM EDT", () => {
    const d = W.instantFor("2026-03-08", 150, "America/New_York");
    assert.equal(hm(d, "America/New_York"), "03:30");
    assert.equal(W.abbr("America/New_York", d), "EDT");
    // 1:30 AM before and 3:30 AM after are one hour apart in real time
    const before = W.instantFor("2026-03-08", 90, "America/New_York");
    const after = W.instantFor("2026-03-08", 210, "America/New_York");
    assert.equal((after - before) / 3600000, 1);
});

test("dates crossing midnight", () => {
    const d = W.instantFor("2026-12-21", 5 * 60, "Asia/Kolkata"); // 5:00 AM IST
    const ny = W.parts(d, "America/New_York");
    assert.equal(ny.ymd, "2026-12-20");
    assert.equal(W.dayShift(ny.ymd, "2026-12-21"), -1);
    const late = W.instantFor("2026-12-21", 23 * 60 + 30, "Asia/Kolkata"); // 11:30 PM IST
    const sg = W.parts(late, "Asia/Singapore");
    assert.equal(sg.ymd, "2026-12-22");
    assert.equal(hm(late, "Asia/Singapore"), "02:00");
    assert.equal(W.dayShift(sg.ymd, "2026-12-21"), 1);
    assert.equal(W.dayShift("2027-01-01", "2026-12-31"), 1, "new year");
    assert.equal(W.nextYmd("2028-02-28"), "2028-02-29", "leap day");
});

test("search by city, country, time zone and offset", () => {
    const names = q => W.search(q, C.cities, at("2026-12-21T06:00:00Z")).map(c => c.slug);
    assert.equal(names("dubai")[0], "dubai");
    assert.equal(names("Sao")[0], "sao-paulo");
    assert.ok(names("japan").includes("tokyo"));
    assert.deepEqual(plain(names("ja").slice(0, 3)), ["jakarta", "jamaica", "osaka"], "name, then country");
    assert.ok(names("united kingdom").includes("london"));
    assert.ok(names("Asia/Singapore").includes("singapore"));
    assert.ok(names("IST").includes("india"));
    assert.ok(names("EST").includes("new-york"));
    assert.ok(names("+5:30").includes("mumbai"));
    assert.ok(names("utc+05:30").includes("india"));
    assert.ok(names("usa").includes("chicago"));
    assert.ok(names("são paulo").includes("sao-paulo"), "accents ignored");
    assert.deepEqual(plain(names("zzzz")), []);
    assert.equal(names("").length, C.cities.length, "empty query lists every city");
});

test("city list: duplicates, 5-city limit and the preferred city", () => {
    let list = [city("india")];
    for (const s of ["new-york", "london", "dubai", "singapore"]) list = W.addCity(list, city(s)).list;
    assert.equal(list.length, 5);
    assert.equal(W.addCity(list, city("tokyo")).reason, "full");
    assert.equal(W.addCity([city("india")], city("india")).reason, "duplicate");
    assert.equal(W.removeCity(list, "india").reason, "preferred");
    assert.equal(W.removeCity(list, "london").list.length, 4);
    // new preferred city already on the list moves to the front, nothing is lost
    const moved = W.setPreferred(list, city("london"));
    assert.deepEqual(plain(moved.map(c => c.slug)), ["london", "india", "new-york", "dubai", "singapore"]);
    // new preferred city with a full list replaces the old preferred one
    const swapped = W.setPreferred(list, city("tokyo"));
    assert.deepEqual(plain(swapped.map(c => c.slug)), ["tokyo", "new-york", "london", "dubai", "singapore"]);
    // with room, the old preferred city stays
    assert.deepEqual(plain(W.setPreferred([city("india"), city("london")], city("tokyo")).map(c => c.slug)), ["tokyo", "india", "london"]);
});

test("meeting planner: India + London, 9 AM to 6 PM, 1 hour", () => {
    const plan = W.planMeeting({ cities: [city("india"), city("london")], ymd: "2026-12-21", duration: 60, workStart: 9, workEnd: 18 });
    assert.equal(plan.full, true);
    assert.equal(plan.windows.length, 1);
    assert.equal(hm(plan.windows[0].start, "Asia/Kolkata"), "14:30"); // 9:00 GMT
    assert.equal(hm(plan.windows[0].end, "Asia/Kolkata"), "18:00");
    const best = plan.best[0];
    assert.ok(best.fits.every(Boolean));
    // best = furthest from the edges of the shared window
    assert.equal(hm(best.start, "Asia/Kolkata"), "15:45");
    assert.ok(plan.best.length <= 3);
    for (const a of plan.best) for (const b of plan.best) if (a !== b) assert.ok(!(a.start < b.end && b.start < a.end), "no overlap");
});

test("meeting planner uses real daylight saving rules (New York + London)", () => {
    const len = ymd => {
        const p = W.planMeeting({ cities: [city("london"), city("new-york")], ymd, duration: 60, workStart: 9, workEnd: 18 });
        return (p.windows[0].end - p.windows[0].start) / 3600000;
    };
    assert.equal(len("2026-12-21"), 4, "5 h apart in winter: 4 h shared");
    assert.equal(len("2026-03-10"), 5, "US already on summer time, UK not yet: 4 h apart, 5 h shared");
    assert.equal(len("2026-07-15"), 4, "both on summer time");
});

test("meeting planner: no shared time gives the best partial answer", () => {
    const cs = ["india", "new-york", "london", "dubai", "singapore"].map(city);
    const plan = W.planMeeting({ cities: cs, ymd: "2026-12-21", duration: 60, workStart: 9, workEnd: 18 });
    assert.equal(plan.full, false);
    assert.equal(plan.max, 4);
    assert.equal(plan.windows.length, 0);
    assert.equal(plan.best[0].fits[1], false, "New York is the city outside working hours");
});

test("clock labels for 12 and 24 hour", () => {
    assert.equal(W.clock(0, 5, "12"), "12:05 AM");
    assert.equal(W.clock(12, 0, "12"), "12:00 PM");
    assert.equal(W.clock(23, 30, "12"), "11:30 PM");
    assert.equal(W.clock(9, 0, "24"), "09:00");
});

test("a time that happens twice (autumn) gives the first one", () => {
    const d = W.instantFor("2026-11-01", 90, "America/New_York"); // 1:30 AM happens in EDT, then EST
    assert.equal(hm(d, "America/New_York"), "01:30");
    assert.equal(W.abbr("America/New_York", d), "EDT");
    // every normal minute of a normal day round-trips exactly
    for (let m = 0; m < 1440; m += 15) {
        const t = W.instantFor("2026-12-21", m, "Asia/Kolkata");
        assert.equal(W.parts(t, "Asia/Kolkata").mins, m);
    }
});
