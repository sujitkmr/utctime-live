/* Unit tests for events.js and weather.js helpers (v1.21.0). Run: npm test */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = { Date, Math, JSON, String, Number, Array, Map, Set, Object, RegExp, Intl, isNaN, isFinite, URLSearchParams, console, localStorage: undefined };
vm.createContext(ctx);
const root = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.join(__dirname, "..");
vm.runInContext(["tools.js", "events.js", "weather.js"].map(f => fs.readFileSync(path.join(root, f), "utf8")).join("\n;\n") +
    "\n;this.UTL = UTL; this.E = UTL_EVENTS; this.W = UTL_WEATHER;", ctx);
const { E, W } = ctx;

const bday = { id: "b1", kind: "birthday", name: "Asha", date: "1996-02-29", time: "", zone: "Asia/Kolkata", yearly: true };

test("yearly events roll on to the next year; 29 Feb uses 28 Feb", () => {
    const at = E.nextOccurrence(bday, new Date("2026-12-21T06:00:00Z"));
    assert.equal(at.toISOString(), "2027-02-27T18:30:00.000Z"); // 28 Feb 2027 00:00 IST
    assert.equal(E.yearsAt(bday, at), 31);
    const leap = E.nextOccurrence(bday, new Date("2027-12-01T00:00:00Z"));
    assert.equal(leap.toISOString(), "2028-02-28T18:30:00.000Z"); // 29 Feb 2028 exists
    // on the day itself it still counts as today until midnight
    const sameDay = E.nextOccurrence(bday, new Date("2027-02-28T10:00:00Z"));
    assert.equal(sameDay.toISOString(), "2027-02-27T18:30:00.000Z");
});

test("one-off events in their own time zone", () => {
    const exam = { id: "x", kind: "exam", name: "Maths", date: "2027-03-02", time: "10:00", zone: "Asia/Kolkata", yearly: false };
    assert.equal(E.nextOccurrence(exam).toISOString(), "2027-03-02T04:30:00.000Z");
    const p = E.parts(90061000);
    assert.equal(p.days, 1); assert.equal(p.hours, 1); assert.equal(p.minutes, 1); assert.equal(p.seconds, 1);
    assert.equal(E.ordinal(1), "1st"); assert.equal(E.ordinal(12), "12th"); assert.equal(E.ordinal(22), "22nd"); assert.equal(E.ordinal(103), "103rd");
});

test("Google Calendar link: all-day yearly and timed", () => {
    const g = new URL(E.googleLink(bday, "https://utctime.live/x"));
    assert.equal(g.hostname, "calendar.google.com");
    assert.equal(g.searchParams.get("action"), "TEMPLATE");
    assert.equal(g.searchParams.get("dates"), "19960229/19960301");
    assert.equal(g.searchParams.get("recur"), "RRULE:FREQ=YEARLY");
    assert.match(g.searchParams.get("text"), /Asha/);
    const wed = { id: "w", kind: "wedding", name: "A & B", date: "2027-11-20", time: "18:30", zone: "Europe/London", yearly: false };
    const g2 = new URL(E.googleLink(wed));
    assert.equal(g2.searchParams.get("dates"), "20271120T183000Z/20271120T193000Z");
    assert.equal(g2.searchParams.get("ctz"), "Europe/London");
    assert.equal(g2.searchParams.get("recur"), null);
});

test(".ics file is valid iCalendar with CRLF lines", () => {
    const text = E.ics({ ...bday, name: "Asha, the best; sister" }, "https://utctime.live/b", new Date("2026-12-21T00:00:00Z"));
    assert.ok(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
    assert.ok(text.includes("DTSTART;VALUE=DATE:19960229\r\n"));
    assert.ok(text.includes("RRULE:FREQ=YEARLY\r\n"));
    assert.ok(text.includes("SUMMARY:🎂 Asha\\, the best\\; sister\r\n"));
    assert.ok(text.endsWith("END:VCALENDAR\r\n"));
});

test("share links round-trip", () => {
    const url = E.shareUrl({ kind: "exam", name: "Physics & Chem", date: "2027-03-05", time: "09:30", zone: "Asia/Kolkata" });
    assert.ok(url.startsWith("https://utctime.live/exam-countdown.html?"));
    const back = E.fromQuery("exam", new URL(url).search);
    assert.equal(back.name, "Physics & Chem"); assert.equal(back.date, "2027-03-05"); assert.equal(back.time, "09:30"); assert.equal(back.zone, "Asia/Kolkata");
    assert.equal(E.fromQuery("exam", "?d=bad"), null);
    assert.equal(E.fromQuery("exam", "?d=2027-01-01&z=Not/AZone").zone, "");
});

test("weather: symbols, units and daily summary", () => {
    assert.equal(W.symbol("partlycloudy_night").label, "Partly cloudy");
    assert.equal(W.symbol("rainandthunder").icon, "⛈️");
    assert.equal(W.symbol("heavyrainshowersandthunder_day").label, "Heavy rain showers and thunder");
    assert.equal(W.temp(20, "C"), "20°C"); assert.equal(W.temp(20, "F"), "68°F"); assert.equal(W.temp(-0.4, "C"), "0°C");
    assert.equal(W.compass(0), "N"); assert.equal(W.compass(225), "SW");
    const ts = [];
    const start = Date.parse("2026-12-21T00:00:00Z");
    for (let h = 0; h < 48; h++) {
        const t = { time: new Date(start + h * 3600000).toISOString(), data: { instant: { details: { air_temperature: 10 + (h % 24) / 2, wind_speed: 5, relative_humidity: 70 } },
            next_1_hours: { summary: { symbol_code: h % 24 < 12 ? "clearsky_day" : "rain" }, details: { precipitation_amount: h % 24 < 12 ? 0 : 0.5 } } } };
        ts.push(t);
    }
    const s = W.summarise({ properties: { meta: { updated_at: "2026-12-21T00:00:00Z" }, timeseries: ts } }, "UTC", new Date("2026-12-21T05:30:00Z"));
    assert.equal(s.current.temp, 12.5);
    assert.equal(s.current.symbol.label, "Clear sky");
    assert.equal(s.hourly.length, 24);
    assert.equal(s.daily.length, 2);
    assert.equal(s.daily[0].min, 10); assert.equal(s.daily[0].max, 21.5);
    assert.equal(s.daily[0].rain, 6);
    assert.equal(s.daily[0].symbol.label, "Rain"); // the midday forecast
});
