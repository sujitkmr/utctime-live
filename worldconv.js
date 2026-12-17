/* =========================
   WORLD TIME CONVERTER (world-time-converter.html, v1.15.0)
   Pick a date and time in one city and see it in every other city.
   Shareable: ?from=india&t=2026-12-17T09:00
========================= */

(function () {

    const el = id => document.getElementById(id);
    const list = el("wcList");
    if (!list) return;

    const KEY = "utl.convert.cities";
    const DEFAULT = ["utc", "london", "paris", "dubai", "india", "singapore", "beijing", "tokyo", "sydney",
        "new-york", "chicago", "los-angeles", "toronto", "sao-paulo", "johannesburg", "manila"];
    const pad = n => String(n).padStart(2, "0");
    let format = UTL.getFormat();
    let live = true;
    let cities = [];

    function fmt(h, m) {
        if (format === "12") return ((h % 12) || 12) + ":" + pad(m) + " " + (h < 12 ? "AM" : "PM");
        return pad(h) + ":" + pad(m);
    }

    function niceDate(date, zone) {
        return UTL.dtf({ timeZone: zone, weekday: "short", month: "short", day: "numeric" }).format(date);
    }

    function load() {
        try {
            const saved = JSON.parse(localStorage.getItem(KEY) || "null");
            if (Array.isArray(saved) && saved.length) return saved.map(s => UTL_CITIES.get(s)).filter(Boolean);
        } catch (e) { /* storage blocked */ }
        return DEFAULT.map(s => UTL_CITIES.get(s));
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(cities.map(c => c.slug))); } catch (e) { /* ignore */ }
    }

    function source() {
        return UTL_CITIES.get(el("wcFrom").value) || UTL_CITIES.get("utc");
    }

    /* The instant picked in the form (wall time in the source city) */
    function instant() {
        const d = el("wcDate").value, t = el("wcTime").value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}/.test(t)) return new Date();
        const [y, mo, da] = d.split("-").map(Number);
        const [h, mi] = t.split(":").map(Number);
        return UTL.zonedToDate(y, mo, da, h, mi, source().zone);
    }

    function setNow() {
        const p = UTL_CITIES.parts(new Date(), source().zone);
        el("wcDate").value = p.ymd;
        el("wcTime").value = pad(p.h) + ":" + pad(p.m);
    }

    function render() {
        const src = source();
        const when = instant();
        const sp = UTL_CITIES.parts(when, src.zone);
        const srcOff = UTL.offsetMinutes(src.zone, when);

        el("wcHeadline").textContent = fmt(sp.h, sp.m) + " on " + niceDate(when, src.zone) + " in " + src.name +
            " (" + UTL.formatOffset(srcOff) + ")" + (live ? ", right now" : "");

        list.innerHTML = "";
        cities.forEach((c, i) => {
            const p = UTL_CITIES.parts(when, c.zone);
            const diff = UTL.offsetMinutes(c.zone, when) - srcOff;
            const day = p.ymd === sp.ymd ? "" : (p.ymd > sp.ymd ? "next day" : "day before");
            const night = p.h < 7 || p.h >= 22;
            const card = document.createElement("div");
            card.className = "wc-card" + (c.zone === src.zone ? " wc-same" : "") + (night ? " wc-night" : "");
            card.innerHTML =
                "<div class=\"wc-name\">" + UTL.escapeHtml(c.name) + "<small>" + UTL.escapeHtml(c.country) + "</small></div>" +
                "<div class=\"wc-time\">" + fmt(p.h, p.m) + "</div>" +
                "<div class=\"wc-meta\">" + niceDate(when, c.zone) + (day ? " · <b>" + day + "</b>" : "") + "</div>" +
                "<div class=\"wc-meta\">" + UTL_CITIES.diffLabel(diff) + " · " + UTL.escapeHtml(UTL.zoneName(c.zone, "short", when)) + "</div>";
            const x = document.createElement("button");
            x.type = "button";
            x.className = "wc-x";
            x.setAttribute("aria-label", "Remove " + c.name);
            x.textContent = "×";
            x.addEventListener("click", () => { cities.splice(i, 1); save(); render(); });
            card.appendChild(x);
            list.appendChild(card);
        });
        el("wcCount").textContent = cities.length + " cities. Night-time (10 PM to 7 AM) is dimmed.";

        const q = "?from=" + src.slug + (live ? "" : "&t=" + el("wcDate").value + "T" + el("wcTime").value);
        try { history.replaceState(null, "", location.pathname + q); } catch (e) { /* file:// */ }
    }

    /* ---------- start ---------- */

    UTL_CITIES.fillSelect(el("wcFrom"), "india");
    UTL_CITIES.fillSelect(el("wcAddCity"), "nairobi");

    const q = new URLSearchParams(location.search);
    const mine = UTL_CITIES.forZone(UTL.userTimeZone());
    const startFrom = UTL_CITIES.get(q.get("from") || "") || (UTL_CITIES.get(mine.slug) && mine.slug.indexOf("tz-") !== 0 ? mine : UTL_CITIES.get("india"));
    el("wcFrom").value = startFrom.slug;
    cities = load();

    const t = q.get("t");
    if (t && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t)) {
        el("wcDate").value = t.slice(0, 10);
        el("wcTime").value = t.slice(11);
        live = false;
    } else {
        setNow();
    }

    el("wcFrom").addEventListener("change", () => {
        if (live) setNow();
        render();
    });
    ["wcDate", "wcTime"].forEach(id => el(id).addEventListener("input", () => { live = false; render(); }));
    el("wcNow").addEventListener("click", () => { live = true; setNow(); render(); });

    el("wcAdd").addEventListener("click", () => {
        const c = UTL_CITIES.get(el("wcAddCity").value);
        if (!c) return;
        if (cities.some(x => x.slug === c.slug)) {
            el("wcCount").textContent = c.name + " is already in the list.";
            return;
        }
        cities.push(c);
        save();
        render();
    });
    el("wcReset").addEventListener("click", () => {
        cities = DEFAULT.map(s => UTL_CITIES.get(s));
        save();
        render();
    });
    el("wcShare").addEventListener("click", e => {
        const btn = e.currentTarget;
        const base = location.origin && location.origin !== "null" ? location.origin + location.pathname : "https://utctime.live/world-time-converter.html";
        const url = base + "?from=" + source().slug + "&t=" + el("wcDate").value + "T" + el("wcTime").value;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(() => {
                const old = btn.textContent;
                btn.textContent = "Copied";
                setTimeout(() => { btn.textContent = old; }, 1500);
            }, () => {});
        }
    });

    UTL.bindFormatToggle(el("btn24"), el("btn12"), f => { format = f; render(); });

    // keep "now" current while nobody has picked a time
    setInterval(() => {
        if (!live || document.hidden) return;
        const before = el("wcTime").value;
        setNow();
        if (el("wcTime").value !== before) render();
    }, 5000);

})();
