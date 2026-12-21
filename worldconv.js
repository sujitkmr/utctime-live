/* =========================
   WORLD TIME CONVERTER (world-time-converter.html)
   v1.17.0: preferred location + up to 5 cities, a 24-hour slider,
   12/24 hour, Reset to Now and a meeting planner for the chosen cities.
   Every conversion uses IANA zone names through Intl (tools.js / cities.js),
   never fixed offsets, so daylight saving is applied for the exact date.
   Saved in this browser: localStorage "utl.wtc" (+ "utl-format" for 12/24 h).
   Old share links still work: ?from=india&t=2026-12-17T09:00
========================= */

/* ---------- pure helpers (also used by tests/wtc.unit.test.js) ---------- */

const UTL_WTC = (function () {

    const MAX = 5;
    const pad = n => String(n).padStart(2, "0");

    /* Common short names that Intl doesn't give in English ([standard, summer]) */
    const ABBR = {
        "UTC": ["UTC", "UTC"],
        "Europe/London": ["GMT", "BST"], "Europe/Dublin": ["GMT", "IST"], "Europe/Lisbon": ["WET", "WEST"],
        "Atlantic/Azores": ["AZOT", "AZOST"], "Atlantic/Reykjavik": ["GMT", "GMT"],
        "Europe/Berlin": ["CET", "CEST"], "Europe/Paris": ["CET", "CEST"], "Europe/Amsterdam": ["CET", "CEST"],
        "Europe/Madrid": ["CET", "CEST"], "Europe/Rome": ["CET", "CEST"], "Europe/Zurich": ["CET", "CEST"],
        "Europe/Stockholm": ["CET", "CEST"], "Europe/Oslo": ["CET", "CEST"], "Europe/Copenhagen": ["CET", "CEST"],
        "Europe/Brussels": ["CET", "CEST"], "Europe/Vienna": ["CET", "CEST"], "Europe/Warsaw": ["CET", "CEST"],
        "Europe/Prague": ["CET", "CEST"], "Europe/Budapest": ["CET", "CEST"],
        "Europe/Athens": ["EET", "EEST"], "Europe/Helsinki": ["EET", "EEST"], "Europe/Kyiv": ["EET", "EEST"],
        "Europe/Bucharest": ["EET", "EEST"], "Europe/Sofia": ["EET", "EEST"], "Africa/Cairo": ["EET", "EEST"],
        "Europe/Moscow": ["MSK", "MSK"], "Europe/Istanbul": ["TRT", "TRT"],
        "Asia/Jerusalem": ["IST", "IDT"],
        "Africa/Lagos": ["WAT", "WAT"], "Africa/Kinshasa": ["WAT", "WAT"], "Africa/Casablanca": ["WET", "WEST"],
        "Africa/Accra": ["GMT", "GMT"], "Africa/Johannesburg": ["SAST", "SAST"],
        "Africa/Nairobi": ["EAT", "EAT"], "Africa/Addis_Ababa": ["EAT", "EAT"], "Africa/Dar_es_Salaam": ["EAT", "EAT"],
        "Africa/Kampala": ["EAT", "EAT"], "Indian/Mauritius": ["MUT", "MUT"],
        "Asia/Riyadh": ["AST", "AST"], "Asia/Qatar": ["AST", "AST"], "Asia/Kuwait": ["AST", "AST"],
        "Asia/Bahrain": ["AST", "AST"], "Asia/Baghdad": ["AST", "AST"],
        "Asia/Dubai": ["GST", "GST"], "Asia/Muscat": ["GST", "GST"], "Asia/Tehran": ["IRST", "IRST"],
        "Asia/Kabul": ["AFT", "AFT"], "Asia/Karachi": ["PKT", "PKT"], "Asia/Tashkent": ["UZT", "UZT"],
        "Asia/Kolkata": ["IST", "IST"], "Asia/Colombo": ["SLST", "SLST"], "Asia/Kathmandu": ["NPT", "NPT"],
        "Asia/Dhaka": ["BST", "BST"], "Asia/Thimphu": ["BTT", "BTT"], "Indian/Maldives": ["MVT", "MVT"],
        "Asia/Yangon": ["MMT", "MMT"], "Asia/Bangkok": ["ICT", "ICT"], "Asia/Ho_Chi_Minh": ["ICT", "ICT"],
        "Asia/Phnom_Penh": ["ICT", "ICT"], "Asia/Jakarta": ["WIB", "WIB"], "Asia/Makassar": ["WITA", "WITA"],
        "Asia/Singapore": ["SGT", "SGT"], "Asia/Kuala_Lumpur": ["MYT", "MYT"], "Asia/Manila": ["PHT", "PHT"],
        "Asia/Shanghai": ["CST", "CST"], "Asia/Hong_Kong": ["HKT", "HKT"], "Asia/Macau": ["CST", "CST"],
        "Asia/Taipei": ["CST", "CST"], "Asia/Seoul": ["KST", "KST"], "Asia/Tokyo": ["JST", "JST"],
        "Australia/Perth": ["AWST", "AWST"], "Australia/Darwin": ["ACST", "ACST"], "Australia/Adelaide": ["ACST", "ACDT"],
        "Australia/Brisbane": ["AEST", "AEST"], "Australia/Sydney": ["AEST", "AEDT"], "Australia/Melbourne": ["AEST", "AEDT"],
        "Pacific/Auckland": ["NZST", "NZDT"], "Pacific/Fiji": ["FJT", "FJT"],
        "America/Sao_Paulo": ["BRT", "BRT"], "America/Argentina/Buenos_Aires": ["ART", "ART"],
        "America/Bogota": ["COT", "COT"], "America/Lima": ["PET", "PET"], "America/Caracas": ["VET", "VET"],
        "America/Santiago": ["CLT", "CLST"], "America/Mexico_City": ["CST", "CST"]
    };

    function offsetAt(zone, date) { return UTL.offsetMinutes(zone, date); }

    /* Standard (winter) offset = the smaller of the January and July offsets */
    function standardOffset(zone, year) {
        return Math.min(offsetAt(zone, new Date(Date.UTC(year, 0, 1))), offsetAt(zone, new Date(Date.UTC(year, 6, 1))));
    }

    function isSummerTime(zone, date) {
        return offsetAt(zone, date) > standardOffset(zone, date.getUTCFullYear());
    }

    /* "IST", "EST"/"EDT", "GMT"/"BST"; otherwise Intl's name, otherwise "UTC+05:30" */
    function abbr(zone, date) {
        if (ABBR[zone]) return ABBR[zone][isSummerTime(zone, date) ? 1 : 0];
        const n = UTL.zoneName(zone, "short", date);
        if (/^[A-Z]{2,5}$/.test(n)) return n;
        return offsetLabel(offsetAt(zone, date));
    }

    /* "UTC+05:30" */
    function offsetLabel(mins) { return UTL.formatOffset(mins); }

    /* Flag emoji from an ISO country code ("IN" -> 🇮🇳). UTC and unknown zones get a globe. */
    function flag(cc) {
        if (!cc || !/^[A-Z]{2}$/.test(cc)) return "🌐";
        return String.fromCodePoint(...[...cc].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65));
    }

    /* Wall-clock parts of an instant in a zone, with minutes since local midnight */
    function parts(date, zone) {
        const p = UTL_CITIES.parts(date, zone);
        p.mins = p.h * 60 + p.m;
        return p;
    }

    /* -1, 0 or +1: is ymd (YYYY-MM-DD) a day before, the same day or a day after ref? */
    function dayShift(ymd, ref) {
        if (ymd === ref) return 0;
        const d = (Date.parse(ymd + "T00:00:00Z") - Date.parse(ref + "T00:00:00Z")) / 86400000;
        return Math.round(d);
    }

    /* The instant for a wall-clock time (minutes after midnight) on a date in a zone */
    /* Checks the offsets in force 12 hours either side, so it is exact on clock-change days:
       a time that happens twice (autumn) gives the first one, and a time skipped in spring
       (e.g. 2:30 AM in New York) moves forward by the change (3:30 AM). */
    function instantFor(ymd, mins, zone) {
        const [y, mo, d] = ymd.split("-").map(Number);
        const h = Math.floor(mins / 60), mi = mins % 60;
        const guess = Date.UTC(y, mo - 1, d, h, mi);
        const before = offsetAt(zone, new Date(guess - 43200000));
        const after = offsetAt(zone, new Date(guess + 43200000));
        const hits = [before, after].map(o => guess - o * 60000).filter(t => {
            const p = UTL_CITIES.parts(new Date(t), zone);
            return p.ymd === ymd && p.h === h && p.m === mi;
        });
        if (hits.length) return new Date(Math.min(...hits));
        return new Date(guess - before * 60000);
    }

    function nextYmd(ymd) {
        const t = new Date(Date.parse(ymd + "T12:00:00Z") + 86400000);
        return t.getUTCFullYear() + "-" + pad(t.getUTCMonth() + 1) + "-" + pad(t.getUTCDate());
    }

    /* Real start and end of a local day. On daylight saving days it is 23 or 25 hours long. */
    function dayBounds(ymd, zone) {
        return { start: instantFor(ymd, 0, zone), end: instantFor(nextYmd(ymd), 0, zone) };
    }

    /* Clock change during a local day: { from, to } offsets in minutes, or null */
    function clockChange(ymd, zone) {
        const b = dayBounds(ymd, zone);
        const a = offsetAt(zone, b.start), z = offsetAt(zone, new Date(b.end.getTime() - 1000));
        return a === z ? null : { from: a, to: z };
    }

    /* ---------- city search ---------- */

    function norm(s) {
        return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[_/.,()]/g, " ");
    }

    const EXTRA_WORDS = {
        "IN": "delhi new delhi kolkata calcutta bharat", "US": "usa us united states america", "GB": "uk britain england",
        "AE": "united arab emirates", "KR": "korea", "CN": "prc", "NZ": "nz", "ZA": "rsa"
    };

    /* Text a city can be found by: name, country, IANA zone, short zone name and UTC offset */
    function haystack(c, date) {
        const off = offsetAt(c.zone, date);
        const sign = off < 0 ? "-" : "+", a = Math.abs(off), h = Math.floor(a / 60), m = a % 60;
        const offs = ["utc" + sign + h + (m ? ":" + pad(m) : ""), "utc" + sign + pad(h) + ":" + pad(m),
            "gmt" + sign + h + (m ? ":" + pad(m) : ""), sign + h + (m ? ":" + pad(m) : "")];
        return norm([c.name, c.country, c.zone, abbr(c.zone, date), EXTRA_WORDS[c.cc] || "", c.cc].join(" ")) + " " + offs.join(" ");
    }

    /* Cities that match every word of the query. Name matches come first, then A to Z. */
    function search(query, list, date = new Date()) {
        const q = norm(query).trim();
        const sorted = list.slice().sort((a, b) => a.name.localeCompare(b.name));
        if (!q) return sorted;
        const words = q.split(/\s+/);
        const raw = String(query).toLowerCase().replace(/\s+/g, "");
        const hits = sorted.filter(c => {
            const hay = haystack(c, date);
            return words.every(w => hay.indexOf(w) !== -1) || (/[+-]\d/.test(raw) && hay.indexOf(raw) !== -1);
        });
        const rank = c => {
            const n = norm(c.name);
            if (n.indexOf(q) === 0) return 0;
            if (norm(c.country).indexOf(q) === 0) return 1;
            if ((" " + n).indexOf(" " + q) !== -1) return 2;
            if (n.indexOf(q) !== -1) return 3;
            return 4;
        };
        return hits.sort((a, b) => (rank(a) - rank(b)) || a.name.localeCompare(b.name));
    }

    /* ---------- city list rules ---------- */

    /* Adds a city. Returns { ok, list, reason } and never changes the list it was given. */
    function addCity(list, city, max = MAX) {
        if (!city) return { ok: false, list, reason: "missing" };
        if (list.some(c => c.slug === city.slug)) return { ok: false, list, reason: "duplicate" };
        if (list.length >= max) return { ok: false, list, reason: "full" };
        return { ok: true, list: list.concat([city]) };
    }

    /* Removes a city. The preferred city (index 0) can't be removed. */
    function removeCity(list, slug) {
        const i = list.findIndex(c => c.slug === slug);
        if (i <= 0) return { ok: false, list, reason: i === 0 ? "preferred" : "missing" };
        return { ok: true, list: list.filter((_, j) => j !== i) };
    }

    /* Makes a city the preferred one (first). If it's already on the list it moves up;
       the old preferred city stays as a normal city when there's room. */
    function setPreferred(list, city, max = MAX) {
        if (!city) return list;
        const rest = list.filter(c => c.slug !== city.slug);
        if (list.some(c => c.slug === city.slug)) return [city].concat(rest);
        const out = [city].concat(rest);
        return out.length > max ? [city].concat(rest.slice(1)) : out;
    }

    /* ---------- meeting planner ---------- */

    /* Looks at every start time (every `step` minutes) during the preferred city's day and checks
       which cities are inside working hours for the whole meeting.
       Returns { slots, full, best[], max } where best are up to 3 non-overlapping suggestions. */
    function planMeeting(opts) {
        const { cities, ymd, duration, workStart, workEnd } = opts;
        const step = opts.step || 15;
        const ref = cities[0].zone;
        const b = dayBounds(ymd, ref);
        const ws = workStart * 60, we = workEnd * 60, durMs = duration * 60000;
        const slots = [];
        for (let t = b.start.getTime(); t < b.end.getTime(); t += step * 60000) {
            const start = new Date(t), end = new Date(t + durMs);
            let margin = Infinity;
            const fits = cities.map(c => {
                const ps = parts(start, c.zone), pe = parts(end, c.zone);
                const endMins = pe.ymd === ps.ymd ? pe.mins : pe.mins + 1440;
                const ok = ps.mins >= ws && endMins <= we;
                if (ok) margin = Math.min(margin, ps.mins - ws, we - endMins);
                return ok;
            });
            const count = fits.filter(Boolean).length;
            slots.push({ start, end, fits, count, margin: count ? margin : -1 });
        }
        const max = Math.max(...slots.map(s => s.count));
        const full = max === cities.length;
        const best = [];
        if (max > 0) {
            slots.filter(s => s.count === max)
                .sort((a, b) => (b.margin - a.margin) || (a.start - b.start))
                .forEach(s => {
                    if (best.length < 3 && !best.some(x => s.start < x.end && x.start < s.end)) best.push(s);
                });
        }
        // overlap windows (when everyone fits) as continuous ranges, for the summary
        const windows = [];
        slots.forEach(s => {
            if (s.count !== cities.length) return;
            const last = windows[windows.length - 1];
            if (last && s.start.getTime() <= last.end.getTime() - durMs + step * 60000) last.end = s.end;
            else windows.push({ start: s.start, end: s.end });
        });
        return { slots, full, best, max, windows };
    }

    /* "9 AM" / "09:00" style labels */
    function clock(h, m, format) {
        if (format === "12") return ((h % 12) || 12) + ":" + pad(m) + " " + (h < 12 ? "AM" : "PM");
        return pad(h) + ":" + pad(m);
    }

    return { MAX, abbr, offsetLabel, flag, parts, dayShift, instantFor, nextYmd, dayBounds, clockChange,
        search, addCity, removeCity, setPreferred, planMeeting, clock, isSummerTime };

})();

/* ---------- the page ---------- */

(function () {

    if (typeof document === "undefined") return;
    const el = id => document.getElementById(id);
    const app = el("wtcApp");
    if (!app) return;

    const W = UTL_WTC;
    const KEY = "utl.wtc";
    const DEFAULTS = ["india", "new-york", "london", "dubai", "singapore"];
    const esc = UTL.escapeHtml;
    const pad2 = n => String(n).padStart(2, "0");

    let format = UTL.getFormat();
    let live = true;          // follow the current time until the visitor moves the slider or date
    let cities = [];          // cities[0] is the preferred location
    let favs = [];            // favourite city slugs (shown first in the search list)
    let meet = { duration: 60, workStart: 9, workEnd: 18 };
    let refYmd = "", refMins = 0; // reference date + time in the preferred city
    let pickerMode = "add";   // "add", "top" (search bar at the top) or "preferred"
    let lastPlan = null;

    const pref = () => cities[0];
    const cityName = c => c.name.replace(/ \(.*\)$/, "");

    /* ---------- saving ---------- */

    function load() {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { /* storage blocked */ }
        const get = s => UTL_CITIES.get(s);
        if (saved && saved.pref && get(saved.pref)) {
            let list = [get(saved.pref)];
            (saved.cities || []).forEach(s => { list = W.addCity(list, get(s)).list; });
            cities = list;
            favs = (saved.favs || []).filter(s => get(s));
            if (saved.meet) {
                const m = saved.meet;
                if ([30, 45, 60, 90, 120].includes(m.duration)) meet.duration = m.duration;
                if (m.workStart >= 0 && m.workEnd <= 24 && m.workStart < m.workEnd) { meet.workStart = m.workStart; meet.workEnd = m.workEnd; }
            }
            return;
        }
        const mine = UTL_CITIES.forZone(UTL.userTimeZone());
        const first = mine.zone === "UTC" || !UTL_CITIES.get(mine.slug) ? get("india") : mine;
        let list = [first];
        DEFAULTS.forEach(s => {
            const c = get(s);
            if (c.zone !== first.zone) list = W.addCity(list, c).list;
        });
        cities = list;
    }

    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify({
                pref: pref().slug, cities: cities.slice(1).map(c => c.slug), favs, meet
            }));
        } catch (e) { /* ignore */ }
    }

    /* ---------- reference time ---------- */

    function setNow() {
        const p = W.parts(new Date(), pref().zone);
        refYmd = p.ymd;
        refMins = p.mins;
    }

    function refInstant() {
        return live ? new Date() : W.instantFor(refYmd, refMins, pref().zone);
    }

    function fmt(p) { return W.clock(p.h, p.m, format); }

    /* "IST (UTC+05:30)", or just "UTC+05:00" when the zone has no short name */
    function zoneText(zone, when) {
        const a = W.abbr(zone, when), o = W.offsetLabel(UTL.offsetMinutes(zone, when));
        return a === o ? o : a + " (" + o + ")";
    }

    function niceDate(date, zone) {
        return UTL.dtf({ timeZone: zone, weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(date);
    }

    function shortDate(date, zone) {
        return UTL.dtf({ timeZone: zone, weekday: "short", month: "short", day: "numeric" }).format(date);
    }

    function removeBtn(c) {
        const x = document.createElement("button");
        x.type = "button";
        x.className = "wc-x";
        x.setAttribute("aria-label", "Remove " + c.name);
        x.textContent = "×";
        x.addEventListener("click", () => {
            const r = W.removeCity(cities, c.slug);
            if (r.ok) { cities = r.list; save(); render(); }
        });
        return x;
    }

    function star() {
        const s = document.createElement("span");
        s.className = "wtc-star";
        s.title = "Your preferred location. Use Change to pick another.";
        s.setAttribute("role", "img");
        s.setAttribute("aria-label", "Preferred location");
        s.textContent = "★";
        return s;
    }

    /* ---------- render ---------- */

    function renderPreferred(when) {
        const c = pref();
        el("wtcPrefFlag").textContent = W.flag(c.cc);
        el("wtcPrefName").textContent = c.name;
        el("wtcPrefZone").textContent = zoneText(c.zone, when);
    }

    function renderChips(when) {
        const ul = el("wtcChips");
        ul.innerHTML = "";
        cities.forEach((c, i) => {
            const li = document.createElement("li");
            li.className = "wtc-chip" + (i === 0 ? " wtc-chip-pref" : "");
            li.setAttribute("data-slug", c.slug);
            li.innerHTML = "<span class=\"wtc-flag\" aria-hidden=\"true\">" + W.flag(c.cc) + "</span>" +
                "<span class=\"wtc-chip-text\"><b>" + esc(cityName(c)) + "</b><small>" + esc(W.abbr(c.zone, when)) + "</small></span>";
            li.appendChild(i === 0 ? star() : removeBtn(c));
            ul.appendChild(li);
        });
        el("wtcCount").textContent = cities.length + " of " + W.MAX;
        const full = cities.length >= W.MAX;
        // still opens when full: the list then explains the 5-city limit
        el("wtcAddBtn").classList.toggle("wtc-full", full);
        el("wtcAddBtn").title = full ? "5 cities is the limit. Remove one to add another." : "";
    }

    function renderCards(when) {
        const list = el("wtcCards");
        const prefParts = W.parts(when, pref().zone);
        list.innerHTML = "";
        cities.forEach((c, i) => {
            const p = W.parts(when, c.zone);
            const off = UTL.offsetMinutes(c.zone, when);
            const shift = W.dayShift(p.ymd, prefParts.ymd);
            const night = p.h < 7 || p.h >= 22;
            const card = document.createElement("article");
            card.className = "wc-card wtc-card" + (i === 0 ? " wtc-card-pref" : "") + (night ? " wc-night" : "");
            card.setAttribute("data-slug", c.slug);
            card.title = c.name + ", " + c.country + " (" + c.zone + ")";
            card.innerHTML =
                "<div class=\"wtc-card-head\"><span class=\"wtc-flag\" aria-hidden=\"true\">" + W.flag(c.cc) + "</span>" +
                "<div class=\"wc-name\">" + esc(cityName(c)) +
                "<small><span class=\"wtc-abbr\">" + esc(W.abbr(c.zone, when)) + "</span> <span class=\"wtc-off\">" + W.offsetLabel(off) + "</span></small></div></div>" +
                "<div class=\"wc-time wtc-time\">" + fmt(p) + "</div>" +
                "<div class=\"wc-meta wtc-date\">" + niceDate(when, c.zone) +
                (shift ? " <b class=\"wtc-shift\">" + (shift > 0 ? "+1 day" : "−1 day") + "</b>" : "") + "</div>";
            card.appendChild(i === 0 ? star() : removeBtn(c));
            list.appendChild(card);
        });
    }

    function renderSlider(when) {
        const p = W.parts(when, pref().zone);
        if (live) { refYmd = p.ymd; refMins = p.mins; }
        const s = el("wtcSlider");
        s.value = String(Math.min(1425, Math.round(refMins / 15) * 15));
        s.style.setProperty("--pct", (refMins / 1440 * 100).toFixed(2) + "%");
        s.setAttribute("aria-valuetext", fmt(p) + " in " + cityName(pref()));
        el("wtcDate").value = refYmd;
        el("wtcSliderLabel").textContent = fmt(p) + ", " + shortDate(when, pref().zone) + " in " + cityName(pref()) + (live ? " (now)" : "");
        el("wtcNow").disabled = live;
        const ticks = el("wtcTicks");
        if (ticks.getAttribute("data-format") !== format) {
            ticks.setAttribute("data-format", format);
            ticks.innerHTML = [0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => "<span>" +
                (format === "12" ? ((h % 12) || 12) + (h % 24 < 12 ? " AM" : " PM") : pad2(h % 24) + ":00") + "</span>").join("");
        }
        // daylight saving changes on this date
        const notes = [];
        cities.forEach(c => {
            const ch = W.clockChange(W.parts(when, c.zone).ymd, c.zone);
            if (ch) notes.push(cityName(c) + " (" + W.offsetLabel(ch.from) + " → " + W.offsetLabel(ch.to) + ")");
        });
        el("wtcDst").hidden = !notes.length;
        el("wtcDst").textContent = notes.length ? "Clocks change on this date in " + notes.join(", ") + ". Times above already include it." : "";
    }

    function showSlot(s) {
        const p = W.parts(s.start, pref().zone);
        live = false; refYmd = p.ymd; refMins = p.mins;
        render();
    }

    function renderMeeting() {
        if (!refYmd) return;
        const best = el("wtcBest"), box = el("wtcMeetResult");
        const z = pref().zone;
        const span = s => fmt(W.parts(s.start, z)) + " – " + fmt(W.parts(s.end, z));
        if (cities.length < 2) {
            lastPlan = null;
            best.className = "wtc-best";
            best.disabled = true;
            best.innerHTML = "<span class=\"wtc-best-title\">Add a city</span><small>to plan a meeting</small>";
            box.innerHTML = "";
            el("wtcStrip").innerHTML = "";
            el("wtcCopy").disabled = true;
            return;
        }
        const plan = W.planMeeting({ cities, ymd: refYmd, duration: meet.duration, workStart: meet.workStart, workEnd: meet.workEnd });
        lastPlan = plan;
        const top = plan.best[0];
        best.disabled = !top;
        el("wtcCopy").disabled = !top;
        if (top) {
            best.className = "wtc-best" + (plan.full ? " wtc-good" : " wtc-partial");
            best.innerHTML = "<span class=\"wtc-best-ico\" aria-hidden=\"true\">" + (plan.full ? "✓" : "!") + "</span><span>" +
                "<span class=\"wtc-best-title\">Best Overlap:</span>" +
                "<strong class=\"wtc-best-time\">" + esc(span(top)) + " " + esc(W.abbr(z, top.start)) + "</strong>" +
                "<small>" + (plan.full ? "✓ " : "") + "Works for " + plan.max + " of " + cities.length + " locations</small></span>";
            best.title = "Show this time on the city cards";
        } else {
            best.className = "wtc-best wtc-partial";
            best.innerHTML = "<span class=\"wtc-best-ico\" aria-hidden=\"true\">!</span><span><span class=\"wtc-best-title\">No overlap</span>" +
                "<small>No " + meet.duration + " min gap inside these working hours</small></span>";
        }
        let html = "";
        if (plan.full) {
            html += "<p class=\"wtc-meet-head\">Everyone is at work: " + plan.windows.map(w => esc(span(w))).join(", ") + " " + esc(W.abbr(z, top.start)) + "</p>";
        } else if (top) {
            const who = cities.filter((_, i) => !top.fits[i]).map(cityName);
            html += "<p class=\"wtc-meet-head\">No time fits everyone. Outside working hours at the best time: " + esc(who.join(", ")) + ".</p>";
        }
        if (plan.best.length) {
            html += "<ul class=\"wtc-suggest\">";
            plan.best.forEach((s, k) => {
                html += "<li><button type=\"button\" class=\"wtc-slot\" data-k=\"" + k + "\">" +
                    "<strong>" + (k === 0 ? "Best: " : "") + esc(span(s)) + " " + esc(W.abbr(z, s.start)) + "</strong>" +
                    "<span>" + cities.map((c, i) => {
                        const ps = W.parts(s.start, c.zone);
                        return "<em class=\"" + (s.fits[i] ? "wtc-in" : "wtc-out") + "\">" + esc(cityName(c)) + " " + fmt(ps) +
                            (W.dayShift(ps.ymd, refYmd) ? " " + esc(ps.wd) : "") + "</em>";
                    }).join("") + "</span><small>Show on cards</small></button></li>";
            });
            html += "</ul>";
        }
        box.innerHTML = html;
        box.querySelectorAll(".wtc-slot").forEach(b => b.addEventListener("click", () => {
            showSlot(plan.best[+b.getAttribute("data-k")]);
            el("wtcCards").scrollIntoView({ behavior: "smooth", block: "nearest" });
        }));
        renderStrip(plan);
    }

    /* One row per city across the preferred city's day: green = working hours */
    function renderStrip(plan) {
        const b = W.dayBounds(refYmd, pref().zone);
        const total = b.end - b.start;
        const bar = (from, to) => "<i style=\"left:" + ((from - b.start) / total * 100).toFixed(2) + "%;width:" + ((to - from) / total * 100).toFixed(2) + "%\"></i>";
        let html = "";
        cities.forEach(c => {
            html += "<div class=\"wtc-strip-row\"><span class=\"wtc-strip-name\">" + W.flag(c.cc) + " " + esc(cityName(c)) + "</span><div class=\"wtc-strip-bar\">";
            let runStart = null;
            plan.slots.forEach((s, k) => {
                const p = W.parts(s.start, c.zone);
                const inWork = p.mins >= meet.workStart * 60 && p.mins < meet.workEnd * 60;
                const last = k === plan.slots.length - 1;
                if (inWork && runStart === null) runStart = s.start;
                if (runStart !== null && (!inWork || last)) {
                    html += bar(runStart, inWork && last ? b.end : s.start);
                    runStart = null;
                }
            });
            html += "</div></div>";
        });
        html += "<div class=\"wtc-strip-row wtc-strip-all\"><span class=\"wtc-strip-name\">Everyone</span><div class=\"wtc-strip-bar\">";
        plan.windows.forEach(w => { html += bar(w.start, Math.min(w.end, b.end)); });
        html += "</div></div>";
        el("wtcStrip").innerHTML = html;
    }

    /* Dots on the world map (equirectangular, latitudes 84 N to 58 S like world-map.svg) */
    function renderMap(when) {
        const map = el("wtcMap");
        map.innerHTML = "";
        cities.forEach((c, i) => {
            if (!c.ll) return;
            const x = (c.ll[1] + 180) / 360 * 100, y = (84 - c.ll[0]) / 142 * 100;
            const m = document.createElement("div");
            m.className = "wtc-pin" + (i === 0 ? " wtc-pin-pref" : "") + (x > 78 ? " wtc-pin-left" : "") + (i % 2 ? " wtc-pin-low" : "");
            m.style.left = x.toFixed(2) + "%";
            m.style.top = y.toFixed(2) + "%";
            m.setAttribute("data-slug", c.slug);
            m.innerHTML = "<i></i><span><b>" + esc(cityName(c)) + "</b>" + fmt(W.parts(when, c.zone)) + "</span>";
            map.appendChild(m);
        });
        el("wtcMapLegend").innerHTML = cities.map((c, i) => "<li" + (i === 0 ? " class=\"wtc-pin-pref\"" : "") + "><i></i>" + W.flag(c.cc) + " " + esc(cityName(c)) + " <b>" + fmt(W.parts(when, c.zone)) + "</b></li>").join("");
        map.setAttribute("aria-label", "World map: " + cities.map(c => cityName(c) + " " + fmt(W.parts(when, c.zone))).join(", "));
    }

    function render() {
        const when = refInstant();
        renderPreferred(when);
        renderChips(when);
        renderCards(when);
        renderSlider(when);
        renderMeeting();
        renderMap(when);
    }

    /* ---------- city picker (top search, Add City, Change preferred) ---------- */

    const pickerOpen = () => el("wtcPicker").classList.contains("open");

    function openPicker(mode) {
        pickerMode = mode;
        const panel = el("wtcPicker");
        const slot = { add: "wtcAddSlot", top: "wtcTopSlot", preferred: "wtcPrefSlot" }[mode];
        el(slot).appendChild(panel);
        panel.classList.add("open");
        panel.setAttribute("data-mode", mode);
        panel.hidden = false;
        el("wtcPickTitle").textContent = mode === "preferred" ? "Choose your preferred location" : "Add a city";
        if (mode !== "top") el("wtcSearch").value = "";
        renderPicker();
        (mode === "top" ? el("wtcTopSearch") : el("wtcSearch")).focus();
        el("wtcAddBtn").setAttribute("aria-expanded", mode === "add" ? "true" : "false");
        el("wtcChange").setAttribute("aria-expanded", mode === "preferred" ? "true" : "false");
    }

    function closePicker() {
        const panel = el("wtcPicker");
        panel.classList.remove("open");
        panel.hidden = true;
        el("wtcAddBtn").setAttribute("aria-expanded", "false");
        el("wtcChange").setAttribute("aria-expanded", "false");
    }

    function renderPicker() {
        const q = pickerMode === "top" ? el("wtcTopSearch").value : el("wtcSearch").value;
        const now = new Date();
        let found = W.search(q, UTL_CITIES.cities, now);
        if (!q.trim() && favs.length) {
            const f = favs.map(s => UTL_CITIES.get(s)).filter(Boolean);
            found = f.concat(found.filter(c => !favs.includes(c.slug)));
        }
        const adding = pickerMode !== "preferred";
        const full = adding && cities.length >= W.MAX;
        el("wtcPickNote").textContent = full
            ? "You can compare up to " + W.MAX + " cities. Remove one to add another."
            : (pickerMode === "preferred" ? "Your preferred city is kept until you pick a new one here." : "");
        el("wtcPickNote").hidden = !el("wtcPickNote").textContent;
        const ul = el("wtcResults");
        ul.innerHTML = "";
        if (!found.length) {
            ul.innerHTML = "<li class=\"wtc-empty\">No city found. Try a country, a zone like \"IST\" or an offset like \"+5:30\".</li>";
        }
        found.forEach(c => {
            const li = document.createElement("li");
            li.className = "wtc-opt";
            const added = cities.some(x => x.slug === c.slug);
            const isPref = pref().slug === c.slug;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "wtc-opt-btn";
            btn.setAttribute("data-slug", c.slug);
            btn.disabled = adding ? (added || full) : isPref;
            btn.innerHTML = "<span class=\"wtc-flag\" aria-hidden=\"true\">" + W.flag(c.cc) + "</span>" +
                "<span class=\"wtc-opt-text\"><b>" + esc(c.name) + "</b><small>" + esc(c.country) + " · " +
                esc(zoneText(c.zone, now)) + " · " + esc(c.zone) + "</small></span>" +
                (isPref ? "<span class=\"wtc-tag\">Preferred</span>" : (added ? "<span class=\"wtc-tag\">Added</span>" : ""));
            btn.addEventListener("click", () => choose(c));
            const on = favs.includes(c.slug);
            const fav = document.createElement("button");
            fav.type = "button";
            fav.className = "wtc-fav" + (on ? " on" : "");
            fav.setAttribute("aria-pressed", on ? "true" : "false");
            fav.setAttribute("aria-label", on ? "Remove " + c.name + " from favourites" : "Add " + c.name + " to favourites");
            fav.textContent = on ? "★" : "☆";
            fav.addEventListener("click", () => {
                favs = on ? favs.filter(s => s !== c.slug) : favs.concat([c.slug]);
                save();
                renderPicker();
            });
            li.appendChild(btn);
            li.appendChild(fav);
            ul.appendChild(li);
        });
        el("wtcShowing").textContent = "Showing " + found.length + " of " + UTL_CITIES.cities.length + " cities" +
            (!q.trim() && favs.length ? " (favourites first)" : "");
    }

    function choose(c) {
        if (pickerMode === "preferred") {
            const wasLive = live;
            const keep = refInstant();
            cities = W.setPreferred(cities, c);
            // keep the same moment; only the city it's shown in changes
            if (!wasLive) { const p = W.parts(keep, c.zone); refYmd = p.ymd; refMins = p.mins; }
        } else {
            const r = W.addCity(cities, c);
            if (!r.ok) return;
            cities = r.list;
            el("wtcTopSearch").value = "";
        }
        save();
        closePicker();
        render();
    }

    /* ---------- start ---------- */

    load();

    // old share links: ?from=india&t=2026-12-17T09:00 (shown, not saved)
    const q = new URLSearchParams(location.search);
    const from = UTL_CITIES.get(q.get("from") || "");
    if (from) cities = W.setPreferred(cities, from);
    const t = q.get("t");
    if (t && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t)) {
        live = false;
        refYmd = t.slice(0, 10);
        refMins = (+t.slice(11, 13)) * 60 + (+t.slice(14, 16));
    } else {
        setNow();
    }

    el("wtcSlider").addEventListener("input", e => {
        if (live) setNow();
        live = false;
        refMins = +e.target.value;
        render();
    });
    el("wtcDate").addEventListener("change", e => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) return;
        if (live) setNow();
        live = false;
        refYmd = e.target.value;
        render();
    });
    el("wtcNow").addEventListener("click", () => { live = true; setNow(); render(); });

    el("wtcAddBtn").addEventListener("click", () => {
        if (pickerOpen() && pickerMode === "add") return closePicker();
        openPicker("add");
    });
    el("wtcChange").addEventListener("click", () => {
        if (pickerOpen() && pickerMode === "preferred") return closePicker();
        openPicker("preferred");
    });
    const top = el("wtcTopSearch");
    top.addEventListener("focus", () => { if (!pickerOpen() || pickerMode !== "top") openPicker("top"); });
    top.addEventListener("input", () => { if (!pickerOpen() || pickerMode !== "top") openPicker("top"); else renderPicker(); });
    el("wtcPickClose").addEventListener("click", closePicker);
    el("wtcSearch").addEventListener("input", renderPicker);

    function firstOption() { return el("wtcResults").querySelector(".wtc-opt-btn:not(:disabled)"); }
    [el("wtcSearch"), top].forEach(inp => inp.addEventListener("keydown", e => {
        if (e.key === "Enter") { const f = firstOption(); if (f) { e.preventDefault(); f.click(); } }
    }));
    app.addEventListener("keydown", e => {
        if (!pickerOpen()) return;
        const inPicker = el("wtcPicker").contains(e.target) || e.target === top;
        if (!inPicker) return;
        if (e.key === "Escape") {
            closePicker();
            ({ add: el("wtcAddBtn"), preferred: el("wtcChange"), top })[pickerMode].focus();
            return;
        }
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        const opts = [...el("wtcResults").querySelectorAll(".wtc-opt-btn:not(:disabled)")];
        if (!opts.length) return;
        e.preventDefault();
        const i = opts.indexOf(document.activeElement);
        const next = e.key === "ArrowDown" ? (i < 0 ? 0 : Math.min(i + 1, opts.length - 1)) : (i <= 0 ? -1 : i - 1);
        if (next < 0) (pickerMode === "top" ? top : el("wtcSearch")).focus(); else opts[next].focus();
    });
    document.addEventListener("click", e => {
        const panel = el("wtcPicker");
        if (!pickerOpen()) return;
        if (panel.contains(e.target) || e.target === top || el("wtcAddBtn").contains(e.target) || el("wtcChange").contains(e.target)) return;
        if (!document.body.contains(e.target)) return; // clicked node was re-rendered away
        closePicker();
    });

    el("wtcDuration").value = String(meet.duration);
    const workSel = el("wtcWork");
    workSel.value = meet.workStart + "-" + meet.workEnd;
    if (workSel.value !== meet.workStart + "-" + meet.workEnd) { workSel.value = "9-18"; meet.workStart = 9; meet.workEnd = 18; }
    el("wtcDuration").addEventListener("change", e => { meet.duration = +e.target.value; save(); renderMeeting(); });
    workSel.addEventListener("change", () => {
        const [a, b] = workSel.value.split("-").map(Number);
        meet.workStart = a; meet.workEnd = b;
        save();
        renderMeeting();
    });
    el("wtcBest").addEventListener("click", () => {
        if (lastPlan && lastPlan.best.length) showSlot(lastPlan.best[0]);
    });

    el("wtcCopy").addEventListener("click", e => {
        if (!lastPlan || !lastPlan.best.length) return;
        const s = lastPlan.best[0];
        const lines = ["Meeting (" + meet.duration + " min)"];
        cities.forEach(c => {
            lines.push(cityName(c) + ": " + shortDate(s.start, c.zone) + ", " + fmt(W.parts(s.start, c.zone)) + " – " + fmt(W.parts(s.end, c.zone)) + " " + W.abbr(c.zone, s.start));
        });
        lines.push("Planned with https://utctime.live/world-time-converter.html");
        const btn = e.currentTarget;
        const done = () => { const old = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = old; }, 1500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lines.join("\n")).then(done, () => {});
    });

    UTL.bindFormatToggle(el("btn24"), el("btn12"), f => { format = f; render(); });

    // keep "now" current while nobody has picked a time
    setInterval(() => {
        if (!live || document.hidden) return;
        render();
    }, 10000);

})();
