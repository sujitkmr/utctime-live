/* =========================
   MEETING PLANNER (meeting-planner.html, v1.15.0)
   Pick 2 to 5 cities and a date. Each row is one hour in the first city;
   cells show the time in every city, coloured by office hours.
   Cities and date can be shared with ?cities=india,london,new-york&date=2026-12-18
========================= */

(function () {

    const el = id => document.getElementById(id);
    const table = el("mpTable");
    if (!table) return;

    const MAX = 5, KEY = "utl.meeting.cities";
    const pad = n => String(n).padStart(2, "0");
    let format = UTL.getFormat();
    let chosen = [];
    let picked = null; // selected row (hour in first city)

    const work = h => h >= 9 && h + 1 <= 18;
    const awake = h => h >= 7 && h + 1 <= 22;

    function fmt(h, m) {
        if (format === "12") return ((h % 12) || 12) + ":" + pad(m) + " " + (h < 12 ? "AM" : "PM");
        return pad(h) + ":" + pad(m);
    }

    function niceDate(ymd) {
        return new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
    }

    /* ---------- starting cities ---------- */

    function defaults() {
        const mine = UTL_CITIES.forZone(UTL.userTimeZone());
        const out = [mine.zone === "UTC" ? UTL_CITIES.get("india") : mine];
        ["london", "new-york", "india"].forEach(s => {
            const c = UTL_CITIES.get(s);
            if (out.length < 3 && !out.some(x => x.zone === c.zone)) out.push(c);
        });
        return out;
    }

    function load() {
        const q = new URLSearchParams(location.search);
        const fromUrl = (q.get("cities") || "").split(",").map(s => UTL_CITIES.get(s.trim())).filter(Boolean);
        if (fromUrl.length) return fromUrl.slice(0, MAX);
        try {
            const saved = JSON.parse(localStorage.getItem(KEY) || "[]").map(s => UTL_CITIES.get(s)).filter(Boolean);
            if (saved.length >= 2) return saved.slice(0, MAX);
        } catch (e) { /* storage blocked */ }
        return defaults();
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(chosen.map(c => c.slug))); } catch (e) { /* ignore */ }
    }

    function shareUrl() {
        const base = location.origin && location.origin !== "null" ? location.origin + location.pathname : "https://utctime.live/meeting-planner.html";
        return base + "?cities=" + chosen.map(c => c.slug).join(",") + "&date=" + dateValue();
    }

    function dateValue() {
        const v = el("mpDate").value;
        return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : UTL_CITIES.parts(new Date(), chosen[0].zone).ymd;
    }

    /* ---------- chips ---------- */

    function renderChips() {
        const box = el("mpChips");
        box.innerHTML = "";
        chosen.forEach((c, i) => {
            const chip = document.createElement("span");
            chip.className = "mp-chip" + (i === 0 ? " mp-base" : "");
            chip.innerHTML = "<span>" + UTL.escapeHtml(c.name) + (i === 0 ? " <small>(rows)</small>" : "") + "</span>";
            if (i > 0) {
                const up = document.createElement("button");
                up.type = "button";
                up.className = "mp-chip-btn";
                up.title = "Use " + c.name + " for the rows";
                up.setAttribute("aria-label", "Use " + c.name + " for the rows");
                up.textContent = "↑";
                up.addEventListener("click", () => { chosen.unshift(chosen.splice(i, 1)[0]); picked = null; update(); });
                chip.appendChild(up);
            }
            if (chosen.length > 2) {
                const x = document.createElement("button");
                x.type = "button";
                x.className = "mp-chip-btn";
                x.setAttribute("aria-label", "Remove " + c.name);
                x.textContent = "×";
                x.addEventListener("click", () => { chosen.splice(i, 1); picked = null; update(); });
                chip.appendChild(x);
            }
            box.appendChild(chip);
        });
        el("mpAdd").disabled = chosen.length >= MAX;
        el("mpAddNote").textContent = chosen.length >= MAX ? "Up to 5 cities. Remove one to add another." : "Add up to 5 cities.";
    }

    /* ---------- table ---------- */

    function rows(ymd) {
        const [y, mo, d] = ymd.split("-").map(Number);
        const base = chosen[0].zone;
        const out = [];
        for (let h = 0; h < 24; h++) {
            const date = UTL.zonedToDate(y, mo, d, h, 0, base);
            const cells = chosen.map(c => {
                const p = UTL_CITIES.parts(date, c.zone);
                const t = p.h + p.m / 60;
                return { c, p, cls: work(t) ? "good" : (awake(t) ? "ok" : "bad") };
            });
            const all = cells.every(x => x.cls === "good") ? "good" : (cells.every(x => x.cls !== "bad") ? "ok" : "bad");
            out.push({ h, date, cells, all });
        }
        return out;
    }

    function dayNote(p, ymd) {
        if (p.ymd === ymd) return "";
        return p.ymd > ymd ? "+1 day" : "−1 day";
    }

    function spanText(list, ymd) {
        const a = list[0], b = list[list.length - 1];
        const end = new Date(b.date.getTime() + 3600000);
        return chosen.map(c => {
            const s = UTL_CITIES.parts(a.date, c.zone), e = UTL_CITIES.parts(end, c.zone);
            const n = dayNote(s, ymd);
            return fmt(s.h, s.m) + " to " + fmt(e.h, e.m) + " " + c.name + (n ? " (" + n + ")" : "");
        }).join(", ");
    }

    function runs(list, want) {
        const out = [];
        let cur = [];
        list.forEach(r => {
            if (want(r)) cur.push(r);
            else if (cur.length) { out.push(cur); cur = []; }
        });
        if (cur.length) out.push(cur);
        return out.sort((x, y) => y.length - x.length);
    }

    function render() {
        const ymd = dateValue();
        const data = rows(ymd);

        const head = "<thead><tr><th scope=\"col\">Fit</th>" + chosen.map(c =>
            "<th scope=\"col\">" + UTL.escapeHtml(c.name.replace(/ \(.*\)$/, "")) + "<small>" + UTL.escapeHtml(UTL.zoneName(c.zone, "short", data[12].date)) + "</small></th>").join("") + "</tr></thead>";
        const label = { good: "Best", ok: "OK", bad: "Night" };
        const body = data.map(r => {
            const tds = r.cells.map(x => {
                const n = dayNote(x.p, ymd);
                return "<td class=\"mp-" + x.cls + "\">" + fmt(x.p.h, x.p.m) + (n ? "<small>" + n + "</small>" : "") + "</td>";
            }).join("");
            return "<tr class=\"mp-row mp-row-" + r.all + (picked === r.h ? " mp-sel" : "") + "\" data-h=\"" + r.h + "\" tabindex=\"0\">" +
                "<th scope=\"row\" class=\"mp-fit mp-" + r.all + "\">" + label[r.all] + "</th>" + tds + "</tr>";
        }).join("");
        table.innerHTML = head + "<tbody>" + body + "</tbody>";

        const good = runs(data, r => r.all === "good");
        const ok = runs(data, r => r.all !== "bad");
        let best;
        if (good.length) {
            best = "Best time on " + niceDate(ymd) + ": " + spanText(good[0], ymd) + ". Everyone is in office hours (9 AM to 6 PM).";
        } else if (ok.length) {
            best = "Office hours don't overlap on " + niceDate(ymd) + ". The best compromise is " + spanText(ok[0], ymd) + ", when everyone is awake.";
        } else {
            best = "There is no hour on " + niceDate(ymd) + " when everyone is awake. Pick the row with the fewest grey cells.";
        }
        el("mpBest").textContent = best;
        el("mpDateNote").textContent = "Rows are hours in " + chosen[0].name + " on " + niceDate(ymd) + ". Tap a row to pick that time.";
        renderPicked(data, ymd);
    }

    function renderPicked(data, ymd) {
        const box = el("mpPicked");
        const r = data.find(x => x.h === picked);
        if (!r) { box.hidden = true; return; }
        const lines = r.cells.map(x => {
            const n = dayNote(x.p, ymd);
            return x.c.name + ": " + fmt(x.p.h, x.p.m) + ", " + x.p.wd + (n ? " (" + n + ")" : "");
        });
        el("mpPickedList").innerHTML = lines.map(l => "<li>" + UTL.escapeHtml(l) + "</li>").join("");
        box.hidden = false;
        box.dataset.text = "Meeting time\n" + lines.join("\n") + "\n" + shareUrl();
    }

    function update() {
        renderChips();
        save();
        render();
        const q = "?cities=" + chosen.map(c => c.slug).join(",") + (el("mpDate").value ? "&date=" + el("mpDate").value : "");
        try { history.replaceState(null, "", location.pathname + q); } catch (e) { /* file:// */ }
        // link to the city-to-city page when exactly two cities with a page are picked
        const rel = el("mpPair");
        if (chosen.length === 2 && chosen[0].pair && chosen[1].pair && chosen[0].zone !== chosen[1].zone) {
            rel.innerHTML = "More on these two: <a href=\"" + chosen[0].slug + "-to-" + chosen[1].slug + ".html\">" +
                UTL.escapeHtml(chosen[0].name) + " to " + UTL.escapeHtml(chosen[1].name) + " time</a>";
            rel.hidden = false;
        } else {
            rel.hidden = true;
        }
    }

    /* ---------- events ---------- */

    UTL_CITIES.fillSelect(el("mpCity"), "tokyo");

    el("mpAdd").addEventListener("click", () => {
        const c = UTL_CITIES.get(el("mpCity").value);
        if (!c || chosen.length >= MAX) return;
        if (chosen.some(x => x.slug === c.slug)) { el("mpAddNote").textContent = c.name + " is already in the list."; return; }
        chosen.push(c);
        update();
    });

    el("mpDate").addEventListener("input", () => { picked = null; update(); });
    el("mpToday").addEventListener("click", () => { el("mpDate").value = UTL_CITIES.parts(new Date(), chosen[0].zone).ymd; picked = null; update(); });

    table.addEventListener("click", e => {
        const tr = e.target.closest("tr[data-h]");
        if (!tr) return;
        picked = +tr.dataset.h;
        render();
    });
    table.addEventListener("keydown", e => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const tr = e.target.closest("tr[data-h]");
        if (!tr) return;
        e.preventDefault();
        picked = +tr.dataset.h;
        render();
        const again = table.querySelector("tr[data-h=\"" + picked + "\"]");
        if (again) again.focus();
    });

    function copy(text, btn) {
        const done = () => { const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = t; }, 1500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {});
    }
    el("mpCopy").addEventListener("click", e => copy(el("mpPicked").dataset.text || "", e.currentTarget));
    el("mpShare").addEventListener("click", e => copy(shareUrl(), e.currentTarget));

    /* ---------- start ---------- */

    chosen = load();
    const qd = new URLSearchParams(location.search).get("date");
    el("mpDate").value = qd && /^\d{4}-\d{2}-\d{2}$/.test(qd) ? qd : UTL_CITIES.parts(new Date(), chosen[0].zone).ymd;
    UTL.bindFormatToggle(el("btn24"), el("btn12"), f => { format = f; if (chosen.length) render(); });
    update();

})();
