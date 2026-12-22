/* Unit tests for astro.js (v1.20.0). Expected values come from independent
   libraries (astral for sun and moon times, PyEphem for moon phases).
   Run: npm test */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = { Date, Math, JSON, String, Number, Array, Map, Set, Object, RegExp, Intl, isNaN, console };
vm.createContext(ctx);
const root = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.join(__dirname, "..");
vm.runInContext(["tools.js", "astro.js"].map(f => fs.readFileSync(path.join(root, f), "utf8")).join("\n;\n") +
    "\n;this.UTL = UTL; this.A = UTL_ASTRO;", ctx);
const { UTL, A } = ctx;

const mins = (d, zone) => { const [h, m] = UTL.timeString(d, zone, "24", false).split(":").map(Number); return h * 60 + m; };
const hm = s => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, want ${want} ±${tol}`);

const CASES = [
    // date, zone, lat, lng, sunrise, sunset, civil dawn, moonrise, moonset (astral 3.2)
    ["2026-12-21", "Asia/Kolkata", 28.61, 77.21, "07:09", "17:28", "06:43", "14:40", "03:56"],
    ["2026-12-21", "Europe/London", 51.51, -0.13, "08:04", "15:53", "07:23", "13:09", "05:07"],
    ["2026-12-21", "America/New_York", 40.71, -74.01, "07:16", "16:31", "06:45", "14:00", "04:34"],
    ["2026-12-21", "Australia/Sydney", -33.87, 151.21, "05:40", "20:05", "05:11", "17:06", "02:29"],
    ["2027-06-21", "Asia/Kolkata", 28.61, 77.21, "05:24", "19:21", "04:56", "21:18", "07:06"],
    ["2027-06-21", "Europe/London", 51.51, -0.13, "04:43", "21:21", "03:54", "23:13", "06:39"],
    ["2027-06-21", "Australia/Sydney", -33.87, 151.21, "07:00", "16:53", "06:31", "18:45", "08:37"],
];

test("sunrise, sunset and civil dawn within 2 minutes", () => {
    for (const [date, zone, lat, lng, rise, set, dawn] of CASES) {
        const [y, m, d] = date.split("-").map(Number);
        const t = A.sunTimes(UTL.zonedToDate(y, m, d, 12, 0, zone), lat, lng);
        near(mins(t.sunrise.rise, zone), hm(rise), 2, `${zone} ${date} sunrise`);
        near(mins(t.sunrise.set, zone), hm(set), 2, `${zone} ${date} sunset`);
        near(mins(t.civil.rise, zone), hm(dawn), 2, `${zone} ${date} dawn`);
    }
});

test("moonrise and moonset within 5 minutes", () => {
    for (const [date, zone, lat, lng, , , , mr, ms] of CASES) {
        const [y, m, d] = date.split("-").map(Number);
        const t = A.moonTimes(UTL.zonedToDate(y, m, d, 0, 0, zone), lat, lng);
        near(mins(t.rise, zone), hm(mr), 5, `${zone} ${date} moonrise`);
        near(mins(t.set, zone), hm(ms), 5, `${zone} ${date} moonset`);
    }
});

test("moon phases within 20 minutes of PyEphem", () => {
    const from = new Date("2027-01-01T00:00:00Z");
    const want = [[0, "2027-01-07T20:24:19Z"], [0.25, "2027-01-15T20:34:28Z"], [0.5, "2027-01-22T12:17:18Z"], [0.75, "2027-01-29T10:55:24Z"]];
    for (const [f, iso] of want) near(A.nextPhase(from, f).getTime() / 60000, new Date(iso).getTime() / 60000, 20, "phase " + f);
    near(A.nextPhase(new Date("2026-12-21T00:00:00Z"), 0.5).getTime() / 60000, new Date("2026-12-24T01:28:09Z").getTime() / 60000, 20, "Dec full moon");
});

test("phase names and illumination", () => {
    const full = A.moonIllumination(new Date("2027-01-22T12:17:18Z"));
    assert.ok(full.fraction > 0.99);
    assert.equal(A.phaseName(full.phase).name, "Full Moon");
    const nw = A.moonIllumination(new Date("2027-01-07T20:24:19Z"));
    assert.ok(nw.fraction < 0.01);
    assert.equal(A.phaseName(nw.phase).name, "New Moon");
    assert.equal(A.phaseName(0.1).name, "Waxing Crescent");
    assert.equal(A.phaseName(0.75).name, "Last Quarter");
});

test("polar day and night", () => {
    const tromsoSummer = A.sunTimes(new Date("2027-06-21T10:00:00Z"), 69.65, 18.96);
    assert.equal(tromsoSummer.polar, "day");
    assert.equal(tromsoSummer.dayLength, 86400000);
    const tromsoWinter = A.sunTimes(new Date("2026-12-21T10:00:00Z"), 69.65, 18.96);
    assert.equal(tromsoWinter.polar, "night");
    assert.equal(tromsoWinter.dayLength, 0);
});

test("next daylight saving change (UTL.nextOffsetChange)", () => {
    const c = UTL.nextOffsetChange("America/New_York", new Date("2026-12-21T00:00:00Z"));
    assert.equal(c.at.toISOString(), "2027-03-14T07:00:00.000Z");
    assert.equal(c.from, -300); assert.equal(c.to, -240);
    assert.equal(UTL.nextOffsetChange("Asia/Kolkata", new Date("2026-12-21T00:00:00Z")), null);
    assert.equal(UTL.nextOffsetChange("Europe/London", new Date("2026-12-21T00:00:00Z")).at.toISOString(), "2027-03-28T01:00:00.000Z");
});
