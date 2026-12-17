/* =========================
   UNIX TIMESTAMP CONVERTER (unix-timestamp.html)
   Everything runs in the browser. Uses UTL from tools.js.
========================= */

(function () {

    const el = id => document.getElementById(id);
    const pad = UTL.pad;
    const LOCAL = UTL.userTimeZone();
    const MAX_MS = 8.64e15;
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"];
    const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    /* ---------- SHARED HELPERS ---------- */

    function daysInMonth(y, m) {
        return m === 2 ? (UTL.isLeap(y) ? 29 : 28) : [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    }

    /* Wall clock parts of an instant in a time zone */
    function partsIn(ms, tz) {
        const v = {};
        UTL.dtf({
            timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
            hour: "numeric", minute: "numeric", second: "numeric", weekday: "short", era: "short"
        }).formatToParts(new Date(ms)).forEach(p => { v[p.type] = p.value; });
        let y = +v.year;
        if (v.era && /^B/.test(v.era)) y = 1 - y;
        return { y, mo: +v.month, d: +v.day, h: +v.hour % 24, mi: +v.minute, s: +v.second };
    }

    function utcMs(y, mo, d, h, mi, s) {
        const t = new Date(Date.UTC(2000, 0, 1, h, mi, s));
        t.setUTCFullYear(y, mo - 1, d);
        return t.getTime();
    }

    /* Wall clock time in a zone to an instant (ms) */
    function zoned(y, mo, d, h, mi, s, tz) {
        const guess = utcMs(y, mo, d, h, mi, s);
        const off = UTL.offsetMinutes(tz, new Date(guess));
        let t = guess - off * 60000;
        const off2 = UTL.offsetMinutes(tz, new Date(t));
        if (off2 !== off) t = guess - off2 * 60000;
        return t;
    }

    function offsetLabel(tz, ms) {
        if (tz === "UTC") return "UTC";
        return UTL.formatOffset(UTL.offsetMinutes(tz, new Date(ms))).replace("UTC", "UTC ");
    }

    /* "Thursday, 17 December 2026, 05:57:15" (+ zone) */
    function readable(ms, tz, withZone = true) {
        const p = partsIn(ms, tz);
        const wd = WEEKDAYS[new Date(utcMs(p.y, p.mo, p.d, 12, 0, 0)).getUTCDay()];
        let time;
        if (UTL.getFormat() === "12") {
            const h12 = p.h % 12 || 12;
            time = `${h12}:${pad(p.mi)}:${pad(p.s)} ${p.h < 12 ? "AM" : "PM"}`;
        } else {
            time = `${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`;
        }
        const yr = p.y < 1 ? (1 - p.y) + " BC" : p.y;
        let out = `${wd}, ${p.d} ${MONTHS[p.mo - 1]} ${yr}, ${time}`;
        if (withZone) out += tz === "UTC" ? " UTC" : ` (${offsetLabel(tz, ms)})`;
        return out;
    }

    function rfc2822(ms) {
        const d = new Date(ms);
        const wd = WEEKDAYS[d.getUTCDay()].slice(0, 3);
        return `${wd}, ${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()} ` +
            `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0000`;
    }

    function relative(ms) {
        const diff = (ms - Date.now()) / 1000;
        const abs = Math.abs(diff);
        if (abs < 5) return "just now";
        const units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400],
            ["hour", 3600], ["minute", 60], ["second", 1]];
        const [unit, size] = units.find(([, s]) => abs >= s);
        const n = Math.round(diff / size);
        try {
            return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(n, unit);
        } catch (e) {
            return diff < 0 ? `${Math.abs(n)} ${unit}s ago` : `in ${n} ${unit}s`;
        }
    }

    function showError(id, msg) {
        const box = el(id);
        box.hidden = !msg;
        box.textContent = msg || "";
    }

    function zoneShort(tz) {
        return tz === "UTC" ? "UTC" : tz.replace(/_/g, " ");
    }

    /* ---------- COPY BUTTONS ---------- */

    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise((resolve, reject) => {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand("copy") ? resolve() : reject(); } catch (e) { reject(e); }
            ta.remove();
        });
    }

    document.addEventListener("click", e => {
        const b = e.target.closest("[data-copy-from]");
        if (!b) return;
        const src = el(b.dataset.copyFrom);
        const text = src ? src.textContent.trim() : "";
        if (!text) return;
        const label = b.dataset.label || b.textContent;
        b.dataset.label = label;
        copyText(text).then(() => {
            b.textContent = "Copied ✓";
            b.classList.add("copied");
        }, () => {
            b.textContent = "Press Ctrl+C";
        });
        clearTimeout(b._t);
        b._t = setTimeout(() => {
            b.textContent = label;
            b.classList.remove("copied");
        }, 1500);
    });

    /* ---------- TIME ZONE PICKERS ---------- */

    (function fillZones() {
        const now = new Date();
        const zones = UTL.allTimeZones().filter(z => z !== "UTC");
        const withOff = zones.map(z => {
            let off = 0;
            try { off = UTL.offsetMinutes(z, now); } catch (e) { /* unknown zone */ }
            return { z, off };
        }).sort((a, b) => a.off - b.off || a.z.localeCompare(b.z));
        const opts = [`<option value="UTC">UTC / GMT</option>`];
        if (LOCAL !== "UTC") {
            opts.push(`<option value="${LOCAL}">Your time zone: ${UTL.escapeHtml(zoneShort(LOCAL))}</option>`);
        }
        opts.push(`<optgroup label="All time zones">` + withOff.map(({ z, off }) =>
            `<option value="${z}">${UTL.formatOffset(off)} · ${UTL.escapeHtml(zoneShort(z))}</option>`
        ).join("") + `</optgroup>`);
        document.querySelectorAll(".ep-zone").forEach(sel => {
            sel.innerHTML = opts.join("");
            sel.value = "UTC";
        });
    })();

    /* ---------- 1. LIVE EPOCH ---------- */

    function tickLive() {
        const now = Date.now();
        el("liveEpoch").textContent = Math.floor(now / 1000);
        el("liveEpochMs").textContent = now;
        el("liveDate").textContent = readable(now, "UTC");
    }

    tickLive();
    setInterval(tickLive, 47);

    /* ---------- TABS ---------- */

    const tabs = Array.from(document.querySelectorAll("[data-tab]"));

    function openTab(name, focus) {
        tabs.forEach(t => {
            const on = t.dataset.tab === name;
            t.classList.toggle("active", on);
            t.setAttribute("aria-selected", on);
            t.tabIndex = on ? 0 : -1;
            el("panel-" + t.dataset.tab).hidden = !on;
            if (on && focus) t.focus();
        });
    }

    tabs.forEach((t, i) => {
        t.addEventListener("click", () => openTab(t.dataset.tab));
        t.addEventListener("keydown", e => {
            const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!dir) return;
            e.preventDefault();
            openTab(tabs[(i + dir + tabs.length) % tabs.length].dataset.tab, true);
        });
    });

    document.querySelectorAll("[data-tab-link]").forEach(a => {
        a.addEventListener("click", () => openTab(a.dataset.tabLink));
    });

    /* ---------- 2. EPOCH TO DATE ---------- */

    const NS = { s: 1000000000n, ms: 1000000n, us: 1000n, ns: 1n };
    const UNIT_NAMES = { s: "seconds", ms: "milliseconds", us: "microseconds", ns: "nanoseconds" };

    /* Parses "1797487112", "1797487112.5", "-86400", "1,797,487,112" to BigInt nanoseconds */
    function parseEpoch(str, unit) {
        const s = String(str).trim().replace(/^@/, "").replace(/[,_\s]/g, "");
        const m = s.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
        if (!m) return null;
        const digits = m[2].replace(/^0+(?=\d)/, "");
        if (unit === "auto") {
            const n = digits.length;
            unit = n <= 11 ? "s" : n <= 14 ? "ms" : n <= 17 ? "us" : "ns";
        }
        const fracLen = { s: 9, ms: 6, us: 3, ns: 0 }[unit];
        const frac = (m[3] || "").slice(0, fracLen).padEnd(fracLen, "0");
        let ns = BigInt(digits) * NS[unit] + (fracLen ? BigInt(frac || "0") : 0n);
        if (m[1] === "-") ns = -ns;
        return { ns, unit };
    }

    /* ns / div as an exact decimal string */
    function divStr(ns, div) {
        const neg = ns < 0n;
        const a = neg ? -ns : ns;
        const q = a / div;
        const r = a % div;
        let out = q.toString();
        if (r) {
            out += "." + r.toString().padStart(div.toString().length - 1, "0").replace(/0+$/, "");
        }
        return (neg && (q || r) ? "-" : "") + out;
    }

    function floorDiv(a, b) {
        const q = a / b;
        return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q;
    }

    function convertEpoch() {
        const raw = el("tsInput").value;
        if (!raw.trim()) {
            showError("tsError", "");
            el("tsOut").hidden = true;
            return;
        }
        const r = parseEpoch(raw, el("tsUnit").value);
        if (!r) {
            showError("tsError", "Enter a whole number, like 1797487112 (a minus sign and decimals are fine too).");
            el("tsOut").hidden = true;
            return;
        }
        const ms = Number(floorDiv(r.ns, 1000000n));
        if (Math.abs(ms) > MAX_MS) {
            showError("tsError", "That number is too large to be a date. Try a different unit.");
            el("tsOut").hidden = true;
            return;
        }
        showError("tsError", "");
        el("tsOut").hidden = false;

        const auto = el("tsUnit").value === "auto";
        el("tsDetected").innerHTML = (auto ? "Detected as " : "Read as ") +
            `<strong>${UNIT_NAMES[r.unit]}</strong>` +
            (auto ? ` <span class="muted">(${r.unit === "s" ? "up to 11" : r.unit === "ms" ? "12 to 14" : r.unit === "us" ? "15 to 17" : "18 or more"} digits)</span>` : "");

        el("tsUtc").textContent = readable(ms, "UTC");
        el("tsLocalLabel").textContent = LOCAL === "UTC" ? "Your time (UTC)" : "Your time · " + zoneShort(LOCAL).split("/").pop();
        el("tsLocal").textContent = readable(ms, LOCAL);
        el("tsRel").textContent = relative(ms);

        let iso = new Date(ms).toISOString();
        const subMs = ((r.ns % 1000000n) + 1000000n) % 1000000n;
        if (subMs) iso = iso.replace("Z", subMs.toString().padStart(6, "0").replace(/0+$/, "") + "Z");
        el("tsIso").textContent = iso;
        el("tsRfc").textContent = rfc2822(ms);

        const d = new Date(ms);
        const y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1, day = d.getUTCDate();
        el("tsCal").textContent = `Day ${UTL.dayOfYear(y, mo, day)} of ${UTL.isLeap(y) ? 366 : 365} · ISO week ${UTL.isoWeek(y, mo, day)} · ${UTL.isLeap(y) ? "leap year" : "not a leap year"} (UTC)`;

        el("tsS").textContent = divStr(r.ns, NS.s);
        el("tsMs").textContent = divStr(r.ns, NS.ms);
        el("tsUs").textContent = divStr(r.ns, NS.us);
        el("tsNs").textContent = r.ns.toString();
    }

    el("tsInput").addEventListener("input", convertEpoch);
    el("tsUnit").addEventListener("change", convertEpoch);
    el("tsNow").addEventListener("click", () => {
        el("tsInput").value = Math.floor(Date.now() / 1000);
        el("tsUnit").value = "auto";
        convertEpoch();
    });

    const params = new URLSearchParams(location.search);
    el("tsInput").value = params.get("ts") || Math.floor(Date.now() / 1000);
    convertEpoch();
    if (params.get("ts") && params.get("ts").trim()) {
        setTimeout(() => el("convert").scrollIntoView({ block: "start" }), 0);
    }

    /* keep "3 minutes ago" fresh */
    setInterval(() => {
        if (!el("tsOut").hidden && el("tsS").textContent) {
            el("tsRel").textContent = relative(Number(el("tsMs").textContent.split(".")[0]));
        }
    }, 5000);

    /* ---------- 3. DATE TO EPOCH ---------- */

    const dIds = ["dY", "dMo", "dD", "dH", "dMi", "dS"];

    function intVal(id) {
        const v = el(id).value.trim();
        return /^-?\d+$/.test(v) ? parseInt(v, 10) : NaN;
    }

    function setDateFields(ms, tz) {
        const p = partsIn(ms, tz);
        el("dY").value = p.y; el("dMo").value = p.mo; el("dD").value = p.d;
        el("dH").value = p.h; el("dMi").value = p.mi; el("dS").value = p.s;
    }

    function dateToEpoch() {
        const [y, mo, d, h, mi, s] = dIds.map(intVal);
        const tz = el("dZone").value;
        let err = "";
        if ([y, mo, d].some(isNaN)) err = "Fill in the year, month and day.";
        else if (y < 1 || y > 9999) err = "Year must be between 1 and 9999.";
        else if (mo < 1 || mo > 12) err = "Month must be between 1 and 12.";
        else if (d < 1 || d > daysInMonth(y, mo)) err = `${MONTHS[mo - 1]} ${y} has ${daysInMonth(y, mo)} days.`;
        else if (h < 0 || h > 23) err = "Hour must be between 0 and 23.";
        else if (mi < 0 || mi > 59) err = "Minute must be between 0 and 59.";
        else if (s < 0 || s > 59) err = "Second must be between 0 and 59.";
        showError("dError", err);
        el("dOut").classList.toggle("ep-dim", !!err);
        if (err) {
            el("dSec").textContent = "–";
            el("dMs").textContent = "–";
            el("dReadable").textContent = "";
            return;
        }
        const ms = zoned(y, mo, d, isNaN(h) ? 0 : h, isNaN(mi) ? 0 : mi, isNaN(s) ? 0 : s, tz);
        el("dSec").textContent = Math.floor(ms / 1000);
        el("dMs").textContent = ms;
        el("dReadable").textContent = tz === "UTC"
            ? `${readable(ms, "UTC")} · ${relative(ms)}`
            : `${readable(ms, tz)} = ${readable(ms, "UTC")}`;
    }

    dIds.forEach(id => el(id).addEventListener("input", dateToEpoch));
    el("dZone").addEventListener("change", () => {
        dateToEpoch();
    });
    el("dNow").addEventListener("click", () => {
        setDateFields(Date.now(), el("dZone").value);
        dateToEpoch();
    });
    setDateFields(Date.now(), "UTC");
    dateToEpoch();

    /* ---------- 4. TEXT DATE TO EPOCH ---------- */

    const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    const ZONES = { z: 0, utc: 0, gmt: 0, ut: 0, est: -300, edt: -240, cst: -360, cdt: -300, mst: -420, mdt: -360,
        pst: -480, pdt: -420, ist: 330, bst: 60, cet: 60, cest: 120, jst: 540, aest: 600, aedt: 660 };
    const TIME = "(\\d{1,2}):(\\d{2})(?::(\\d{2})(?:[.,](\\d+))?)?\\s*([ap]\\.?m\\.?)?";
    const ZONE = "(z|[+-]\\d{2}(?::?\\d{2})?|(?:utc|gmt)(?:\\s*[+-]\\d{1,2}(?::?\\d{2})?)?|[a-z]{2,4}t)?";

    function zoneOffset(z) {
        if (!z) return null;
        z = z.toLowerCase().replace(/\s+/g, "");
        if (z in ZONES) return ZONES[z];
        const m = z.match(/^(?:utc|gmt)?([+-])(\d{1,2})(?::?(\d{2}))?$/);
        if (m) return (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0));
        return undefined;
    }

    function hour24(h, ampm) {
        if (!ampm) return h;
        const pm = ampm[0] === "p";
        if (h < 1 || h > 12) return NaN;
        return (h % 12) + (pm ? 12 : 0);
    }

    function build(y, mo, d, h, mi, s, fracStr, zone, tz, how) {
        if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo) || isNaN(h) || h > 23 || mi > 59 || s > 59) {
            return { error: "That date or time doesn't exist. Check the day, month and hour." };
        }
        const frac = fracStr ? Math.floor(+("0." + fracStr) * 1000) : 0;
        const off = zoneOffset(zone);
        if (off === undefined) return { error: `Unknown time zone "${zone}". Use Z, UTC, GMT or an offset like +05:30.` };
        let ms;
        if (off === null) {
            ms = zoned(y, mo, d, h, mi, s, tz);
            how += `, read in ${zoneShort(tz)}`;
        } else {
            ms = utcMs(y, mo, d, h, mi, s) - off * 60000;
            how += off === 0 ? " (UTC)" : ` (offset ${UTL.formatOffset(off).replace("UTC", "")})`;
        }
        return { ms: ms + frac, how };
    }

    function startOfDay(ms, tz, addDays = 0) {
        const p = partsIn(ms, tz);
        const t = new Date(Date.UTC(2000, p.mo - 1, p.d + addDays));
        t.setUTCFullYear(p.y + (t.getUTCFullYear() - 2000));
        return zoned(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), 0, 0, 0, tz);
    }

    function parseText(raw, tz, order) {
        const s = raw.trim().replace(/\s+/g, " ");
        const low = s.toLowerCase();
        const now = Date.now();
        let m;

        /* plain or @ epoch */
        if ((m = low.match(/^@?-?\d{9,}(\.\d+)?$/)) || /^@/.test(low)) {
            const r = parseEpoch(low, "auto");
            if (r) return { ms: Number(floorDiv(r.ns, 1000000n)), how: `Unix timestamp in ${UNIT_NAMES[r.unit]}` };
        }

        if (low === "now") return { ms: now, how: "The current moment" };
        if (low === "today" || low === "midnight") return { ms: startOfDay(now, tz), how: `Start of today in ${zoneShort(tz)}` };
        if (low === "tomorrow") return { ms: startOfDay(now, tz, 1), how: `Start of tomorrow in ${zoneShort(tz)}` };
        if (low === "yesterday") return { ms: startOfDay(now, tz, -1), how: `Start of yesterday in ${zoneShort(tz)}` };

        /* relative: "in 2 hours", "+3 days", "3 days ago", "a week ago" */
        if ((m = low.match(/^(in |\+|-)?\s*(\d+|an?) ?(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?|d|days?|w|wks?|weeks?|mo|months?|y|yrs?|years?)( ago)?$/))) {
            let n = /^an?$/.test(m[2]) ? 1 : +m[2];
            if (m[1] === "-" || m[4]) n = -n;
            const u = m[3];
            const key = /^mo/.test(u) ? "month" : u[0] === "s" ? "second" : u[0] === "m" ? "minute" : u[0] === "h" ? "hour" :
                u[0] === "d" ? "day" : u[0] === "w" ? "week" : "year";
            let ms;
            if (key === "second" || key === "minute" || key === "hour") {
                ms = now + n * { second: 1000, minute: 60000, hour: 3600000 }[key];
            } else {
                const p = partsIn(now, tz);
                const t = new Date(Date.UTC(2000, p.mo - 1, p.d));
                if (key === "day") t.setUTCDate(t.getUTCDate() + n);
                if (key === "week") t.setUTCDate(t.getUTCDate() + 7 * n);
                if (key === "month") t.setUTCMonth(t.getUTCMonth() + n);
                if (key === "year") t.setUTCFullYear(t.getUTCFullYear() + n);
                const y = p.y + (t.getUTCFullYear() - 2000);
                ms = zoned(y, t.getUTCMonth() + 1, t.getUTCDate(), p.h, p.mi, p.s, tz);
            }
            const word = Math.abs(n) === 1 ? key : key + "s";
            return { ms, how: n < 0 ? `${Math.abs(n)} ${word} ago` : `${n} ${word} from now` };
        }

        /* next/last weekday */
        if ((m = low.match(/^(next|last|this) (sun|mon|tue|wed|thu|fri|sat)[a-z]*$/))) {
            const target = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[2]);
            const p = partsIn(now, tz);
            const today = new Date(Date.UTC(2000, p.mo - 1, p.d)).getUTCDay();
            let diff = target - today;
            if (m[1] === "next") diff = diff <= 0 ? diff + 7 : diff;
            else if (m[1] === "last") diff = diff >= 0 ? diff - 7 : diff;
            return { ms: startOfDay(now, tz, diff), how: `Start of ${m[1]} ${WEEKDAYS[target]} in ${zoneShort(tz)}` };
        }

        /* time only: "14:30", "9:05 pm" */
        if ((m = low.match(new RegExp("^" + TIME + "\\s*" + ZONE + "$")))) {
            const p = partsIn(now, tz);
            return build(p.y, p.mo, p.d, hour24(+m[1], m[5]), +m[2], +(m[3] || 0), m[4], m[6], tz, "Time today");
        }

        /* ISO 8601 / RFC 3339: 2026-12-17, 2026-12-17T05:57:15.123Z, 2026-12-17 05:57 +05:30 */
        if ((m = low.match(new RegExp("^(\\d{4})-(\\d{1,2})-(\\d{1,2})(?:[t ]" + TIME + ")?\\s*" + ZONE + "$")))) {
            return build(+m[1], +m[2], +m[3], hour24(+(m[4] || 0), m[8]), +(m[5] || 0), +(m[6] || 0), m[7], m[9], tz,
                m[9] || m[4] ? "ISO 8601 date and time" : "ISO 8601 date (midnight)");
        }

        /* numeric dates: 2026/12/17, 17/12/2026, 12/17/2026, 17.12.2026, 17-12-2026 */
        if ((m = low.match(new RegExp("^(\\d{1,4})[/.-](\\d{1,2})[/.-](\\d{1,4})(?:,? (?:at )?" + TIME + ")?\\s*" + ZONE + "$")))) {
            let y, mo, d, how;
            const a = +m[1], b = +m[2], c = +m[3];
            if (m[1].length === 4) {
                y = a; mo = b; d = c; how = "Year-month-day";
            } else {
                y = m[3].length <= 2 ? 2000 + c : c;
                let dmy = order === "dmy";
                if (a > 12 && b <= 12) dmy = true;
                else if (b > 12 && a <= 12) dmy = false;
                if (dmy) { d = a; mo = b; how = "Day-month-year"; } else { mo = a; d = b; how = "Month/day/year"; }
            }
            return build(y, mo, d, hour24(+(m[4] || 0), m[8]), +(m[5] || 0), +(m[6] || 0), m[7], m[9], tz, how);
        }

        /* "Thu, 17 Dec 2026 05:57:15 GMT", "17 December 2026", "17th Dec 2026 10:00 am" */
        if ((m = low.match(new RegExp("^(?:[a-z]+,? )?(\\d{1,2})(?:st|nd|rd|th)? ([a-z]{3,})\\.?,? (\\d{4})(?:,? (?:at )?" + TIME + ")?\\s*" + ZONE + "$")))
            && MON[m[2].slice(0, 3)]) {
            return build(+m[3], MON[m[2].slice(0, 3)], +m[1], hour24(+(m[4] || 0), m[8]), +(m[5] || 0), +(m[6] || 0), m[7], m[9], tz,
                /,/.test(s.slice(0, 5)) ? "RFC 2822 / HTTP date" : "Day month year");
        }

        /* "December 31, 2026 11:59 pm", "Dec 17 2026" */
        if ((m = low.match(new RegExp("^(?:[a-z]+,? )?([a-z]{3,})\\.? (\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})(?:,? (?:at )?" + TIME + ")?\\s*" + ZONE + "$")))
            && MON[m[1].slice(0, 3)]) {
            return build(+m[3], MON[m[1].slice(0, 3)], +m[2], hour24(+(m[4] || 0), m[8]), +(m[5] || 0), +(m[6] || 0), m[7], m[9], tz, "Month day, year");
        }

        /* last resort: the browser's own parser */
        const t = Date.parse(s);
        if (!isNaN(t)) return { ms: t, how: "Read by your browser" };

        return { error: "Couldn't read that date. Try a format like 2026-12-17 14:30, 17/12/2026 or December 17, 2026." };
    }

    function textToEpoch() {
        const raw = el("txInput").value;
        if (!raw.trim()) {
            showError("txError", "");
            el("txOut").hidden = true;
            return;
        }
        const tz = el("txZone").value;
        const r = parseText(raw, tz, el("txOrder").value);
        if (r.error || isNaN(r.ms) || Math.abs(r.ms) > MAX_MS) {
            showError("txError", r.error || "That date is out of range.");
            el("txOut").hidden = true;
            return;
        }
        showError("txError", "");
        el("txOut").hidden = false;
        el("txDetected").innerHTML = `Understood as: <strong>${UTL.escapeHtml(r.how)}</strong>` +
            (LOCAL !== "UTC" ? `<br><span class="muted">In your time zone: ${UTL.escapeHtml(readable(r.ms, LOCAL))}</span>` : "");
        el("txSec").textContent = Math.floor(r.ms / 1000);
        el("txMs").textContent = r.ms;
        el("txUtc").textContent = readable(r.ms, "UTC");
        el("txIso").textContent = new Date(r.ms).toISOString();
    }

    /* Day-first unless the browser is set to US English */
    el("txOrder").value = /^en-US$/i.test(navigator.language || "") ? "mdy" : "dmy";
    el("txInput").value = "2026-12-17T05:57:15Z";
    ["txInput"].forEach(id => el(id).addEventListener("input", textToEpoch));
    ["txZone", "txOrder"].forEach(id => el(id).addEventListener("change", textToEpoch));
    el("txExamples").addEventListener("click", e => {
        const b = e.target.closest("button");
        if (!b) return;
        el("txInput").value = b.textContent;
        textToEpoch();
    });
    textToEpoch();

    /* ---------- 5. START AND END OF A PERIOD ---------- */

    let period = "month";

    function setPeriod(p) {
        period = p;
        document.querySelectorAll("[data-period]").forEach(b => {
            const on = b.dataset.period === p;
            b.classList.toggle("active", on);
            b.setAttribute("aria-pressed", on);
        });
        el("pMo").disabled = p === "year";
        el("pD").disabled = p !== "day";
        el("pMo").closest(".field").classList.toggle("ep-off", p === "year");
        el("pD").closest(".field").classList.toggle("ep-off", p !== "day");
        periodCalc();
    }

    function periodBounds(y, mo, d, tz) {
        let start, next;
        if (period === "year") {
            start = zoned(y, 1, 1, 0, 0, 0, tz);
            next = zoned(y + 1, 1, 1, 0, 0, 0, tz);
        } else if (period === "month") {
            start = zoned(y, mo, 1, 0, 0, 0, tz);
            next = mo === 12 ? zoned(y + 1, 1, 1, 0, 0, 0, tz) : zoned(y, mo + 1, 1, 0, 0, 0, tz);
        } else {
            start = zoned(y, mo, d, 0, 0, 0, tz);
            const t = new Date(Date.UTC(2000, mo - 1, d + 1));
            next = zoned(y + (t.getUTCFullYear() - 2000), t.getUTCMonth() + 1, t.getUTCDate(), 0, 0, 0, tz);
        }
        return { start, next };
    }

    function periodCalc() {
        const y = intVal("pY"), mo = intVal("pMo"), d = intVal("pD");
        const tz = el("pZone").value;
        let err = "";
        if (isNaN(y) || y < 1 || y > 9998) err = "Enter a year between 1 and 9998.";
        else if (period !== "year" && (isNaN(mo) || mo < 1 || mo > 12)) err = "Enter a month between 1 and 12.";
        else if (period === "day" && (isNaN(d) || d < 1 || d > daysInMonth(y, mo))) err = `Enter a day between 1 and ${daysInMonth(y, mo)}.`;
        showError("pError", err);
        el("pOut").classList.toggle("ep-dim", !!err);
        if (err) return;
        const { start, next } = periodBounds(y, mo, d, tz);
        const where = tz === "UTC" ? "UTC" : zoneShort(tz);
        el("pTitle").textContent = (period === "year" ? `The year ${y}` :
            period === "month" ? `${MONTHS[mo - 1]} ${y}` :
                `${WEEKDAYS[new Date(utcMs(y, mo, d, 12, 0, 0)).getUTCDay()]} ${d} ${MONTHS[mo - 1]} ${y}`) + ` in ${where}`;
        el("pStartDate").textContent = readable(start, tz);
        el("pEndDate").textContent = readable(next - 1000, tz);
        el("pStartS").textContent = Math.floor(start / 1000);
        el("pStartMs").textContent = start;
        el("pEndS").textContent = Math.floor(next / 1000) - 1;
        el("pEndMs").textContent = next - 1;
    }

    function stepPeriod(dir) {
        let y = intVal("pY"), mo = intVal("pMo") || 1, d = intVal("pD") || 1;
        if (isNaN(y)) return;
        if (period === "year") y += dir;
        else if (period === "month") {
            mo += dir;
            if (mo < 1) { mo = 12; y--; }
            if (mo > 12) { mo = 1; y++; }
            d = Math.min(d, daysInMonth(y, mo));
        } else {
            const t = new Date(Date.UTC(2000, mo - 1, d + dir));
            y += t.getUTCFullYear() - 2000; mo = t.getUTCMonth() + 1; d = t.getUTCDate();
        }
        el("pY").value = y; el("pMo").value = mo; el("pD").value = d;
        periodCalc();
    }

    document.querySelectorAll("[data-period]").forEach(b => b.addEventListener("click", () => setPeriod(b.dataset.period)));
    ["pY", "pMo", "pD"].forEach(id => el(id).addEventListener("input", periodCalc));
    el("pZone").addEventListener("change", periodCalc);
    el("pPrev").addEventListener("click", () => stepPeriod(-1));
    el("pNext").addEventListener("click", () => stepPeriod(1));
    (function () {
        const p = partsIn(Date.now(), "UTC");
        el("pY").value = p.y; el("pMo").value = p.mo; el("pD").value = p.d;
    })();
    setPeriod("month");

    /* ---------- 6. SECONDS TO DURATION ---------- */

    const DUR = [["year", 31536000, "duY"], ["month", 2592000, "duMo"], ["day", 86400, "duD"],
        ["hour", 3600, "duH"], ["minute", 60, "duMi"], ["second", 1, "duS"]];

    function nf(n, max = 4) {
        return n.toLocaleString("en-US", { maximumFractionDigits: max });
    }

    function durCalc() {
        const raw = el("durInput").value.trim().replace(/[,_\s]/g, "");
        if (!raw) {
            showError("durError", "");
            el("durSentence").textContent = "";
            return;
        }
        if (!/^\d+(\.\d+)?$/.test(raw) || +raw > 9e15) {
            showError("durError", "Enter a positive number of seconds, like 86400.");
            el("durGrid").classList.add("ep-dim");
            return;
        }
        showError("durError", "");
        el("durGrid").classList.remove("ep-dim");
        const total = +raw;
        let rest = Math.floor(total);
        const bits = [];
        DUR.forEach(([name, size, id]) => {
            const n = Math.floor(rest / size);
            rest -= n * size;
            const v = name === "second" ? n + (total - Math.floor(total)) : n;
            el(id).textContent = nf(v, 3);
            el(id).parentElement.classList.toggle("ep-zero", v === 0);
            if (v) bits.push(`${nf(v, 3)} ${v === 1 ? name : name + "s"}`);
        });
        const list = bits.length > 1 ? bits.slice(0, -1).join(", ") + " and " + bits[bits.length - 1] : (bits[0] || "0 seconds");
        el("durSentence").innerHTML = `<span class="muted">${nf(total, 3)} seconds =</span> <strong>${UTL.escapeHtml(list)}</strong>`;
        el("dtMin").textContent = nf(total / 60);
        el("dtH").textContent = nf(total / 3600);
        el("dtD").textContent = nf(total / 86400);
        el("dtW").textContent = nf(total / 604800);
    }

    el("durInput").addEventListener("input", durCalc);
    el("durPresets").addEventListener("click", e => {
        const b = e.target.closest("button[data-sec]");
        if (!b) return;
        el("durInput").value = b.dataset.sec;
        durCalc();
    });
    durCalc();

})();
