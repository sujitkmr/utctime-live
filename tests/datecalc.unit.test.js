/* Unit tests for datecalc.js (v1.19.0): date difference, date calculator, age,
   working days and holiday data. Run: npm test */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = { Date, Math, JSON, String, Number, Array, Map, Set, Object, RegExp };
vm.createContext(ctx);
const root = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.join(__dirname, "..");
vm.runInContext(fs.readFileSync(path.join(root, "datecalc.js"), "utf8") + "\n;this.D = UTL_DATE;", ctx);
const D = ctx.D;
const p = s => D.parse(s);
const plain = x => JSON.parse(JSON.stringify(x));

test("parse rejects impossible dates", () => {
    assert.deepEqual(plain(p("2028-02-29")), { y: 2028, m: 2, d: 29 });
    assert.equal(p("2027-02-29"), null);
    assert.equal(p("2027-13-01"), null);
    assert.equal(p("hello"), null);
});

test("days between dates, including leap years", () => {
    assert.equal(D.daysBetween(p("2026-12-21"), p("2027-01-01")), 11);
    assert.equal(D.daysBetween(p("2024-01-01"), p("2025-01-01")), 366);
    assert.equal(D.daysBetween(p("2027-01-01"), p("2026-12-21")), -11);
    assert.equal(D.daysBetween(p("1970-01-01"), p("2000-01-01")), 10957);
});

test("calendar difference in years, months and days", () => {
    assert.deepEqual(plain(D.diffYMD(p("2027-01-31"), p("2027-03-01"))), { years: 0, months: 1, days: 1, negative: false });
    assert.deepEqual(plain(D.diffYMD(p("2020-02-29"), p("2027-02-28"))), { years: 7, months: 0, days: 0, negative: false });
    assert.equal(D.ymdText(D.diffYMD(p("2026-01-15"), p("2027-03-20"))), "1 year, 2 months and 5 days");
    assert.equal(D.ymdText(D.diffYMD(p("2026-01-15"), p("2026-01-15"))), "0 days");
});

test("adding months clamps to the end of the month", () => {
    assert.equal(D.iso(D.add(p("2027-01-31"), { months: 1 })), "2027-02-28");
    assert.equal(D.iso(D.add(p("2028-01-31"), { months: 1 })), "2028-02-29");
    assert.equal(D.iso(D.add(p("2026-12-21"), { days: 90 })), "2027-03-21");
    assert.equal(D.iso(D.add(p("2026-12-21"), { years: 1, weeks: 2 }, -1)), "2025-12-07");
    assert.equal(D.iso(D.add(p("2027-03-31"), { months: 1 }, -1)), "2027-02-28");
});

test("weekday and ISO week", () => {
    assert.equal(D.WEEKDAYS[D.weekday(p("2026-12-21"))], "Monday");
    assert.equal(D.WEEKDAYS[D.weekday(p("2000-01-01"))], "Saturday");
    assert.equal(D.WEEKDAYS[D.weekday(p("1969-07-20"))], "Sunday");
    assert.equal(D.isoWeek(p("2026-12-31")), 53);
    assert.equal(D.isoWeek(p("2027-01-04")), 1);
    assert.equal(D.dayOfYear(p("2028-12-31")), 366);
});

test("age, next birthday and leap-day birthdays", () => {
    const a = D.age(p("1995-06-15"), p("2026-12-21"));
    assert.equal(a.years, 31); assert.equal(a.months, 6); assert.equal(a.days, 6);
    assert.equal(D.iso(a.nextBirthday), "2027-06-15");
    assert.equal(a.daysToBirthday, 176);
    assert.equal(a.turning, 32);
    assert.equal(a.bornOn, "Thursday");
    const leap = D.age(p("2000-02-29"), p("2027-01-10"));
    assert.equal(D.iso(leap.nextBirthday), "2027-02-28");
    assert.equal(D.age(p("2030-01-01"), p("2026-01-01")), null);
    assert.equal(D.age(p("2000-12-21"), p("2026-12-21")).daysToBirthday, 0);
});

test("working days skip weekends and holidays", () => {
    // January 2027: 31 days, 10 weekend days (Sat/Sun)
    let r = D.workingDays(p("2027-01-01"), p("2027-01-31"));
    assert.equal(r.workingDays, 21); assert.equal(r.weekendDays, 10); assert.equal(r.totalDays, 31);
    // Republic Day (Tue 26 Jan) is skipped; New Year's Day (Fri 1 Jan) too
    r = D.workingDays(p("2027-01-01"), p("2027-01-31"), { holidays: new Set(["2027-01-01", "2027-01-26", "2027-01-30"]) });
    assert.equal(r.workingDays, 19); assert.equal(r.holidayDays, 2); // 30 Jan is a Saturday, counted as weekend
    // Friday-Saturday weekend
    r = D.workingDays(p("2027-01-03"), p("2027-01-09"), { weekend: [5, 6] });
    assert.equal(r.workingDays, 5);
    // excluding both ends, and reversed order gives a negative count
    assert.equal(D.workingDays(p("2027-01-04"), p("2027-01-08"), { includeStart: false, includeEnd: false }).workingDays, 3);
    assert.equal(D.workingDays(p("2027-01-08"), p("2027-01-04")).workingDays, -5);
});

test("holiday files are valid, sorted and cover 2025-2030", () => {
    const dir = path.join(root, "holidays");
    const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));
    assert.ok(files.length >= 50);
    for (const f of files) {
        const data = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
        assert.equal(data.code + ".json", f);
        assert.deepEqual(data.years, [2025, 2030]);
        assert.ok(data.days.length > 20, f + " has holidays");
        const isos = data.days.map(x => x[0]);
        assert.deepEqual(isos, [...isos].sort(), f + " sorted");
        isos.forEach(s => assert.ok(D.parse(s), f + " " + s));
    }
    const india = JSON.parse(fs.readFileSync(path.join(dir, "IN.json"), "utf8"));
    const map = new Map(india.days);
    assert.equal(map.get("2027-01-26"), "Republic Day");
    assert.equal(map.get("2027-10-02"), "Mahatma Gandhi's Birthday");
    const us = new Map(JSON.parse(fs.readFileSync(path.join(dir, "US.json"), "utf8")).days);
    assert.equal(us.get("2027-07-04"), "Independence Day");
    assert.equal(us.get("2027-11-25"), "Thanksgiving Day");
});

test("country guess from time zone", () => {
    const codes = ["AE", "AU", "GB", "IN", "US"];
    assert.equal(D.guessCountry("Asia/Kolkata", codes), "IN");
    assert.equal(D.guessCountry("Australia/Perth", codes), "AU");
    assert.equal(D.guessCountry("America/Chicago", codes), "US");
    assert.equal(D.guessCountry("Asia/Dubai", codes), "AE");
    assert.equal(D.guessCountry("Europe/London", codes), "GB");
});
