/* =========================
   SHARED HELPERS FOR TOOL PAGES
   Everything runs in the browser. No backend.
========================= */

const UTL = (function () {

    const pad = (n, len = 2) => String(n).padStart(len, "0");

    /* 12/24 hour preference, shared across pages */

    function getFormat() {
        try {
            return localStorage.getItem("utl-format") || "24";
        } catch (e) {
            return "24";
        }
    }

    function saveFormat(f) {
        try {
            localStorage.setItem("utl-format", f);
        } catch (e) { /* storage blocked */ }
    }

    /* Wires a pair of 24h / 12h buttons. onChange is called with "24" or "12". */

    function bindFormatToggle(btn24, btn12, onChange) {

        function apply(f) {
            saveFormat(f);
            btn24.classList.toggle("active", f === "24");
            btn12.classList.toggle("active", f === "12");
            btn24.setAttribute("aria-pressed", f === "24");
            btn12.setAttribute("aria-pressed", f === "12");
            onChange(f);
        }

        btn24.addEventListener("click", () => apply("24"));
        btn12.addEventListener("click", () => apply("12"));
        apply(getFormat());
    }

    /* Some browsers report old IANA names (e.g. Asia/Calcutta). Show the modern ones. */

    const ALIASES = {
        "Asia/Calcutta": "Asia/Kolkata",
        "Asia/Katmandu": "Asia/Kathmandu",
        "Asia/Saigon": "Asia/Ho_Chi_Minh",
        "Asia/Rangoon": "Asia/Yangon",
        "Asia/Dacca": "Asia/Dhaka",
        "Asia/Thimbu": "Asia/Thimphu",
        "Asia/Ulan_Bator": "Asia/Ulaanbaatar",
        "Europe/Kiev": "Europe/Kyiv",
        "Atlantic/Faeroe": "Atlantic/Faroe",
        "America/Godthab": "America/Nuuk",
        "Pacific/Truk": "Pacific/Chuuk",
        "Pacific/Ponape": "Pacific/Pohnpei",
        "Pacific/Enderbury": "Pacific/Kanton",
        "Africa/Asmera": "Africa/Asmara",
        "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
        "America/Indianapolis": "America/Indiana/Indianapolis",
        "America/Louisville": "America/Kentucky/Louisville",
        "Etc/UTC": "UTC",
        "Etc/GMT": "UTC"
    };

    function canonicalZone(z) {
        const modern = ALIASES[z];
        if (!modern) return z;
        try {
            new Intl.DateTimeFormat("en-US", { timeZone: modern });
            return modern;
        } catch (e) {
            return z;
        }
    }

    function userTimeZone() {
        try {
            return canonicalZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
        } catch (e) {
            return "UTC";
        }
    }

    /* Creating an Intl.DateTimeFormat is slow, so each one is made once and reused */

    const dtfCache = new Map();

    function dtf(opts) {
        const key = JSON.stringify(opts);
        let f = dtfCache.get(key);
        if (!f) {
            f = new Intl.DateTimeFormat("en-US", opts);
            dtfCache.set(key, f);
        }
        return f;
    }

    /* Offset of a time zone from UTC, in minutes, at a given instant */

    function offsetMinutes(timeZone, date = new Date()) {

        const parts = dtf({
            timeZone,
            hourCycle: "h23",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        }).formatToParts(date);

        const v = {};
        parts.forEach(p => { v[p.type] = p.value; });

        const asUtc = Date.UTC(
            +v.year, +v.month - 1, +v.day,
            +v.hour % 24, +v.minute, +v.second
        );

        const whole = Math.floor(date.getTime() / 1000) * 1000;

        return Math.round((asUtc - whole) / 60000);
    }

    function formatOffset(mins) {
        const sign = mins < 0 ? "-" : "+";
        const abs = Math.abs(mins);
        return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
    }

    /* Converts a wall clock time in a time zone to a real instant */

    function zonedToDate(y, mo, d, h, mi, timeZone) {

        const guess = Date.UTC(y, mo - 1, d, h, mi);

        let off = offsetMinutes(timeZone, new Date(guess));
        let t = guess - off * 60000;

        const off2 = offsetMinutes(timeZone, new Date(t));

        if (off2 !== off) {
            t = guess - off2 * 60000;
        }

        return new Date(t);
    }

    function timeString(date, timeZone, format, withSeconds = true) {
        return dtf({
            timeZone,
            hour: "2-digit",
            minute: "2-digit",
            second: withSeconds ? "2-digit" : undefined,
            hour12: format === "12",
            hourCycle: format === "12" ? "h12" : "h23"
        }).format(date);
    }

    function dateString(date, timeZone) {
        return dtf({
            timeZone,
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        }).format(date);
    }

    function zoneName(timeZone, style = "long", date = new Date()) {
        try {
            const part = dtf({
                timeZone,
                timeZoneName: style
            }).formatToParts(date).find(p => p.type === "timeZoneName");
            return part ? part.value : timeZone;
        } catch (e) {
            return timeZone;
        }
    }

    const FALLBACK_ZONES = [
        "UTC", "Africa/Cairo", "Africa/Johannesburg", "Africa/Lagos", "Africa/Nairobi",
        "America/Anchorage", "America/Argentina/Buenos_Aires", "America/Bogota",
        "America/Chicago", "America/Denver", "America/Halifax", "America/Los_Angeles",
        "America/Mexico_City", "America/New_York", "America/Phoenix", "America/Sao_Paulo",
        "America/St_Johns", "America/Toronto", "Asia/Bangkok", "Asia/Dhaka", "Asia/Dubai",
        "Asia/Hong_Kong", "Asia/Jakarta", "Asia/Jerusalem", "Asia/Karachi", "Asia/Kathmandu",
        "Asia/Kolkata", "Asia/Manila", "Asia/Riyadh", "Asia/Seoul", "Asia/Shanghai",
        "Asia/Singapore", "Asia/Tehran", "Asia/Tokyo", "Atlantic/Reykjavik",
        "Australia/Adelaide", "Australia/Brisbane", "Australia/Perth", "Australia/Sydney",
        "Europe/Amsterdam", "Europe/Athens", "Europe/Berlin", "Europe/Istanbul",
        "Europe/London", "Europe/Madrid", "Europe/Moscow", "Europe/Paris", "Europe/Rome",
        "Pacific/Auckland", "Pacific/Honolulu"
    ];

    function allTimeZones() {
        let zones = [];
        try {
            if (typeof Intl.supportedValuesOf === "function") {
                zones = Intl.supportedValuesOf("timeZone");
            }
        } catch (e) { /* older browser */ }
        if (!zones.length) {
            zones = FALLBACK_ZONES.slice();
        }
        zones = Array.from(new Set(zones.map(canonicalZone)));
        if (!zones.includes("UTC")) {
            zones = ["UTC"].concat(zones);
        }
        return zones;
    }

    /* ISO 8601 week number */

    function isoWeek(y, m, d) {
        const date = new Date(Date.UTC(y, m - 1, d));
        const day = date.getUTCDay() || 7;
        date.setUTCDate(date.getUTCDate() + 4 - day);
        const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
        return Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
    }

    function dayOfYear(y, m, d) {
        return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
    }

    function isLeap(y) {
        return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    }

    /* Short beep using Web Audio, no sound files needed */

    let audioCtx = null;

    function beep(times = 3) {
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            for (let i = 0; i < times; i++) {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = "sine";
                osc.frequency.value = 880;
                const start = audioCtx.currentTime + i * 0.45;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
                osc.connect(gain).connect(audioCtx.destination);
                osc.start(start);
                osc.stop(start + 0.4);
            }
        } catch (e) { /* audio not available */ }
    }

    /* Next moment a zone's UTC offset changes (daylight saving), within about
       400 days: { at: Date, from, to } in minutes, or null (v1.20.0) */

    function nextOffsetChange(zone, from = new Date()) {
        const H = 3600000, start = offsetMinutes(zone, from), step = 7 * 24 * H, t0 = from.getTime();
        for (let t = t0 + step; t < t0 + 400 * 24 * H; t += step) {
            if (offsetMinutes(zone, new Date(t)) !== start) {
                let a = t - step, b = t;
                while (b - a > 60000) {
                    const m = Math.floor((a + b) / 2);
                    if (offsetMinutes(zone, new Date(m)) === start) a = m; else b = m;
                }
                const at = Math.floor(b / 60000) * 60000 > a ? Math.floor(b / 60000) * 60000 : b; // changes happen on whole minutes
                return { at: new Date(at), from: start, to: offsetMinutes(zone, new Date(b)) };
            }
        }
        return null;
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
        })[c]);
    }

    return {
        pad, getFormat, bindFormatToggle, userTimeZone, offsetMinutes,
        formatOffset, zonedToDate, timeString, dateString, zoneName, dtf,
        allTimeZones, isoWeek, dayOfYear, isLeap, beep, escapeHtml, nextOffsetChange
    };

})();
