/* =========================
   PERSONAL COUNTDOWNS AND SAVED EVENTS (v1.21.0)
   Birthday, anniversary, wedding, exam and event countdowns, the My Events
   list, "Add to Google Calendar" links and .ics calendar files.
   Everything stays in this browser: localStorage "utl.events".
   Pure helpers are tested in tests/events.unit.test.js.
========================= */

const UTL_EVENTS = (function () {

    const KEY = "utl.events";
    const MAX = 50;
    const DAY = 86400000;
    const pad = n => String(n).padStart(2, "0");

    /* An event: { id, kind, name, date "YYYY-MM-DD", time "HH:MM" or "", zone, yearly, created } */

    const KINDS = {
        birthday: { label: "Birthday", icon: "🎂", yearly: true, page: "birthday-countdown.html" },
        anniversary: { label: "Anniversary", icon: "💞", yearly: true, page: "anniversary-countdown.html" },
        wedding: { label: "Wedding", icon: "💍", yearly: false, page: "wedding-countdown.html" },
        exam: { label: "Exam", icon: "📝", yearly: false, page: "exam-countdown.html" },
        event: { label: "Event", icon: "📅", yearly: false, page: "event-countdown.html" }
    };

    function load() {
        try {
            const list = JSON.parse(localStorage.getItem(KEY) || "[]");
            return Array.isArray(list) ? list.filter(valid) : [];
        } catch (e) { return []; }
    }

    function store(list) {
        try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); return true; } catch (e) { return false; }
    }

    function valid(e) {
        return e && typeof e.name === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && (!e.time || /^\d{2}:\d{2}$/.test(e.time)) && KINDS[e.kind];
    }

    function clean(e) {
        return {
            id: e.id || ("e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
            kind: KINDS[e.kind] ? e.kind : "event",
            name: String(e.name || KINDS[e.kind || "event"].label).trim().slice(0, 80),
            date: e.date, time: e.time || "", zone: e.zone || "UTC",
            yearly: !!e.yearly, created: e.created || Date.now()
        };
    }

    function save(e) {
        const ev = clean(e);
        if (!valid(ev)) return null;
        const list = load().filter(x => x.id !== ev.id);
        if (list.length >= MAX) return null;
        list.push(ev);
        return store(list) ? ev : null;
    }

    function remove(id) {
        store(load().filter(x => x.id !== id));
    }

    /* The next moment the event happens (a Date). Yearly events roll on to the
       next year once this year's date has passed; 29 Feb falls back to 28 Feb. */
    function nextOccurrence(e, now = new Date()) {
        const [y, m, d] = e.date.split("-").map(Number);
        const [hh, mm] = (e.time || "00:00").split(":").map(Number);
        const at = (yy) => {
            const dim = new Date(Date.UTC(yy, m, 0)).getUTCDate();
            return UTL.zonedToDate(yy, m, Math.min(d, dim), hh, mm, e.zone);
        };
        if (!e.yearly) return at(y);
        const thisYear = +UTL.dtf({ timeZone: e.zone, year: "numeric" }).format(now);
        let t = at(Math.max(thisYear, y));
        const endOfDay = e.time ? 0 : DAY; // an all-day yearly event counts as "today" until midnight
        if (t.getTime() + endOfDay <= now.getTime()) t = at(Math.max(thisYear, y) + 1);
        return t;
    }

    /* How many years the yearly event marks on its next occurrence (turning 30, 5th anniversary) */
    function yearsAt(e, when) {
        const y = +e.date.slice(0, 4);
        return +UTL.dtf({ timeZone: e.zone, year: "numeric" }).format(when) - y;
    }

    function parts(ms) {
        const s = Math.max(0, Math.floor(ms / 1000));
        return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
    }

    function ordinal(n) {
        const s = ["th", "st", "nd", "rd"], v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }

    /* ---------- calendar links ---------- */

    function stamp(date) {
        return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    }

    function ymd(s) {
        return s.replace(/-/g, "");
    }

    function nextDay(s) {
        const [y, m, d] = s.split("-").map(Number);
        const t = new Date(Date.UTC(y, m - 1, d) + DAY);
        return t.getUTCFullYear() + pad(t.getUTCMonth() + 1) + pad(t.getUTCDate());
    }

    function title(e) {
        return KINDS[e.kind].icon + " " + e.name;
    }

    /* Google Calendar "create event" link (opens the user's own calendar; no API key) */
    function googleLink(e, shareUrl) {
        const p = new URLSearchParams();
        p.set("action", "TEMPLATE");
        p.set("text", title(e));
        if (e.time) {
            const start = nextOccurrence(e, new Date(0)); // the first occurrence, from the event's own date
            const end = new Date(start.getTime() + 3600000);
            p.set("dates", stamp(start) + "/" + stamp(end));
            p.set("ctz", e.zone);
        } else {
            p.set("dates", ymd(e.date) + "/" + nextDay(e.date));
        }
        if (e.yearly) p.set("recur", "RRULE:FREQ=YEARLY");
        p.set("details", "Countdown: " + (shareUrl || "https://utctime.live/my-events.html"));
        return "https://calendar.google.com/calendar/render?" + p.toString();
    }

    function icsEscape(s) {
        return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
    }

    /* .ics file for Apple Calendar, Outlook and others. Lines end with CRLF as the standard asks. */
    function ics(e, shareUrl, now = new Date()) {
        const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//UTC Time Live//Countdown//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
            "UID:" + e.id + "@utctime.live", "DTSTAMP:" + stamp(now)];
        if (e.time) {
            const start = nextOccurrence(e, new Date(0));
            lines.push("DTSTART:" + stamp(start), "DTEND:" + stamp(new Date(start.getTime() + 3600000)));
        } else {
            lines.push("DTSTART;VALUE=DATE:" + ymd(e.date), "DTEND;VALUE=DATE:" + nextDay(e.date));
        }
        if (e.yearly) lines.push("RRULE:FREQ=YEARLY");
        lines.push("SUMMARY:" + icsEscape(title(e)), "DESCRIPTION:" + icsEscape("Countdown: " + (shareUrl || "https://utctime.live/my-events.html")),
            "END:VEVENT", "END:VCALENDAR");
        return lines.join("\r\n") + "\r\n";
    }

    function downloadIcs(e, shareUrl) {
        const blob = new Blob([ics(e, shareUrl)], { type: "text/calendar;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = (e.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "event") + ".ics";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }

    /* Link that opens the same countdown on another device */
    function shareUrl(e, base) {
        const p = new URLSearchParams({ n: e.name, d: e.date, z: e.zone });
        if (e.time) p.set("t", e.time);
        return (base || "https://utctime.live/") + KINDS[e.kind].page + "?" + p.toString();
    }

    function fromQuery(kind, search) {
        const q = new URLSearchParams(search);
        const e = { kind, name: q.get("n") || "", date: q.get("d") || "", time: q.get("t") || "", zone: q.get("z") || "", yearly: KINDS[kind].yearly };
        try { new Intl.DateTimeFormat("en-US", { timeZone: e.zone }); } catch (err) { e.zone = ""; }
        return /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e : null;
    }

    async function share(url, text) {
        if (navigator.share) {
            try { await navigator.share({ title: text, url }); return "shared"; } catch (e) { /* cancelled: fall back to copy */ }
        }
        try { await navigator.clipboard.writeText(url); return "copied"; } catch (e) { return "failed"; }
    }

    return { KINDS, MAX, load, save, remove, nextOccurrence, yearsAt, parts, ordinal, googleLink, ics, downloadIcs, shareUrl, fromQuery, share };

})();
