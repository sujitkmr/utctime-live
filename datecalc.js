/* =========================
   DATE MATHS FOR THE CALENDAR AND CALCULATOR PAGES (v1.19.0)
   Pure functions on plain calendar dates ({ y, m, d }), done in UTC so
   daylight saving never moves a day. Used by date-difference, date-calculator,
   age-calculator, working-days, weekday-finder, public-holidays and
   year-calendar. Tested in tests/datecalc.unit.test.js.
========================= */

const UTL_DATE = (function () {

    const DAY = 86400000;
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"];
    const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    const pad = n => String(n).padStart(2, "0");

    /* "2027-03-05" -> { y: 2027, m: 3, d: 5 }, or null if it isn't a real date */
    function parse(s) {
        const m = /^(\d{1,4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || "").trim());
        if (!m) return null;
        const y = +m[1], mo = +m[2], d = +m[3];
        if (y < 1 || mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
        return { y, m: mo, d };
    }

    function iso(p) {
        return String(p.y).padStart(4, "0") + "-" + pad(p.m) + "-" + pad(p.d);
    }

    function utc(p) {
        const t = new Date(Date.UTC(2000, p.m - 1, p.d));
        t.setUTCFullYear(p.y);  // years below 100 would otherwise mean 19xx
        return t.getTime();
    }

    function fromTime(t) {
        const x = new Date(t);
        return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() };
    }

    function isLeap(y) {
        return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    }

    function daysInMonth(y, m) {
        return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    }

    function compare(a, b) {
        return utc(a) - utc(b);
    }

    /* Whole days from a to b (negative if b is earlier) */
    function daysBetween(a, b) {
        return Math.round((utc(b) - utc(a)) / DAY);
    }

    function weekday(p) {
        return new Date(utc(p)).getUTCDay();
    }

    /* Adds whole months, keeping the day but clamping to the month's last day
       (31 Jan + 1 month = 28/29 Feb) */
    function addMonths(p, n) {
        const total = p.y * 12 + (p.m - 1) + n;
        const y = Math.floor(total / 12), m = total - y * 12 + 1;
        return { y, m, d: Math.min(p.d, daysInMonth(y, m)) };
    }

    function addDays(p, n) {
        return fromTime(utc(p) + n * DAY);
    }

    /* Adds (or with sign -1 subtracts) years, months, weeks and days, in that order */
    function add(p, amount, sign = 1) {
        const a = amount || {};
        let out = addMonths(p, sign * ((+a.years || 0) * 12 + (+a.months || 0)));
        out = addDays(out, sign * ((+a.weeks || 0) * 7 + (+a.days || 0)));
        return out;
    }

    /* Calendar difference: full years, months and days from a to b (a <= b) */
    function diffYMD(a, b) {
        let neg = false;
        if (compare(a, b) > 0) { const t = a; a = b; b = t; neg = true; }
        let months = (b.y - a.y) * 12 + (b.m - a.m);
        if (compare(addMonths(a, months), b) > 0) months--;
        const mid = addMonths(a, months);
        const days = daysBetween(mid, b);
        return { years: Math.floor(months / 12), months: months % 12, days, negative: neg };
    }

    /* Counts working days from a to b. Options: weekend (array of weekday numbers,
       0 = Sunday), holidays (Set of "YYYY-MM-DD"), includeStart, includeEnd. */
    function workingDays(a, b, opts) {
        const o = Object.assign({ weekend: [0, 6], holidays: new Set(), includeStart: true, includeEnd: true }, opts || {});
        let sign = 1;
        if (compare(a, b) > 0) { const t = a; a = b; b = t; sign = -1; }
        const weekend = new Set(o.weekend);
        const start = utc(a) + (o.includeStart ? 0 : DAY);
        const end = utc(b) - (o.includeEnd ? 0 : DAY);
        let work = 0, weekendDays = 0, holidayDays = 0, total = 0;
        const holidayList = [];
        for (let t = start; t <= end; t += DAY) {
            total++;
            const p = fromTime(t);
            const dow = new Date(t).getUTCDay();
            if (weekend.has(dow)) { weekendDays++; continue; }
            if (o.holidays.has(iso(p))) { holidayDays++; holidayList.push(iso(p)); continue; }
            work++;
        }
        return { workingDays: work * sign, weekendDays, holidayDays, totalDays: total, holidays: holidayList };
    }

    /* Age on a given date: years, months, days, totals and the next birthday.
       Someone born on 29 February has birthdays on 28 February in other years. */
    function age(birth, on) {
        if (compare(birth, on) > 0) return null;
        const ymd = diffYMD(birth, on);
        const days = daysBetween(birth, on);
        let nextYear = on.y;
        let next = birthdayIn(birth, nextYear);
        if (compare(next, on) < 0) next = birthdayIn(birth, ++nextYear);
        return {
            years: ymd.years, months: ymd.months, days: ymd.days,
            totalDays: days,
            totalWeeks: Math.floor(days / 7),
            totalMonths: ymd.years * 12 + ymd.months,
            nextBirthday: next,
            daysToBirthday: daysBetween(on, next),
            turning: next.y - birth.y,
            bornOn: WEEKDAYS[weekday(birth)]
        };
    }

    function birthdayIn(birth, y) {
        return { y, m: birth.m, d: Math.min(birth.d, daysInMonth(y, birth.m)) };
    }

    /* ISO 8601 week number */
    function isoWeek(p) {
        const date = new Date(utc(p));
        const day = date.getUTCDay() || 7;
        date.setUTCDate(date.getUTCDate() + 4 - day);
        const start = new Date(Date.UTC(2000, 0, 1));
        start.setUTCFullYear(date.getUTCFullYear());
        return Math.ceil(((date - start) / DAY + 1) / 7);
    }

    function dayOfYear(p) {
        return daysBetween({ y: p.y, m: 1, d: 1 }, p) + 1;
    }

    function longDate(p) {
        return WEEKDAYS[weekday(p)] + ", " + p.d + " " + MONTHS[p.m - 1] + " " + p.y;
    }

    function today() {
        const t = new Date();
        return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
    }

    function plural(n, word) {
        return Number(n).toLocaleString("en-US") + " " + word + (Math.abs(n) === 1 ? "" : "s");
    }

    /* "2 years, 3 months and 4 days" (skips zero parts) */
    function ymdText(r) {
        const bits = [];
        if (r.years) bits.push(plural(r.years, "year"));
        if (r.months) bits.push(plural(r.months, "month"));
        if (r.days || !bits.length) bits.push(plural(r.days, "day"));
        return bits.length > 1 ? bits.slice(0, -1).join(", ") + " and " + bits[bits.length - 1] : bits[0];
    }

    /* Holidays: holidays/<CC>.json, built by scripts/build_holidays.py */
    const holidayCache = new Map();

    function loadHolidays(code) {
        if (!holidayCache.has(code)) {
            holidayCache.set(code, fetch("holidays/" + code + ".json")
                .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
                .catch(e => { holidayCache.delete(code); throw e; }));
        }
        return holidayCache.get(code);
    }

    /* Two-letter country code for the visitor's time zone, if it has holiday data */
    function guessCountry(zone, codes) {
        const z = String(zone || "");
        const map = {
            "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Europe/London": "GB", "Europe/Dublin": "IE",
            "Australia/": "AU", "Pacific/Auckland": "NZ", "Europe/Berlin": "DE", "Europe/Paris": "FR",
            "Europe/Madrid": "ES", "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE",
            "Europe/Zurich": "CH", "Europe/Stockholm": "SE", "Europe/Oslo": "NO", "Europe/Copenhagen": "DK",
            "Europe/Warsaw": "PL", "Europe/Lisbon": "PT", "Europe/Vienna": "AT", "Asia/Singapore": "SG",
            "Asia/Kuala_Lumpur": "MY", "Asia/Manila": "PH", "Asia/Jakarta": "ID", "Asia/Bangkok": "TH",
            "Asia/Ho_Chi_Minh": "VN", "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Shanghai": "CN",
            "Asia/Hong_Kong": "HK", "Asia/Taipei": "TW", "Asia/Dubai": "AE", "Asia/Riyadh": "SA",
            "Asia/Qatar": "QA", "Asia/Karachi": "PK", "Asia/Dhaka": "BD", "Asia/Kathmandu": "NP",
            "Asia/Colombo": "LK", "Africa/Johannesburg": "ZA", "Africa/Lagos": "NG", "Africa/Nairobi": "KE",
            "Africa/Cairo": "EG", "Africa/Casablanca": "MA", "America/Sao_Paulo": "BR", "America/Mexico_City": "MX",
            "America/Argentina/": "AR", "America/Santiago": "CL", "America/Bogota": "CO", "Europe/Istanbul": "TR",
            "Asia/Jerusalem": "IL", "Europe/Moscow": "RU", "America/Toronto": "CA", "America/Vancouver": "CA",
            "America/": "US", "Pacific/Honolulu": "US"
        };
        for (const k of Object.keys(map)) {
            if ((k.endsWith("/") ? z.startsWith(k) : z === k) && codes.includes(map[k])) return map[k];
        }
        return codes.includes("US") && z.startsWith("America/") ? "US" : (codes.includes("IN") ? "IN" : codes[0]);
    }

    return {
        MONTHS, WEEKDAYS, parse, iso, utc, fromTime, isLeap, daysInMonth, compare, daysBetween,
        weekday, addMonths, addDays, add, diffYMD, workingDays, age, isoWeek, dayOfYear, longDate,
        today, plural, ymdText, loadHolidays, guessCountry
    };

})();
