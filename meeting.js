/* =========================
   MEETING PLANNER (meeting-planner.html)
   v1.15.2: simpler layout. Add cities -> one clear best time in every city.
   Rows in "Other times" are hours in the first city; tap one to choose it.
   Share: ?cities=india,london,new-york&date=2026-12-18
========================= */

(function () {

    const el = id => document.getElementById(id);
    const table = el("mpTable");
    if (!table) return;

    const MAX = 5, KEY = "utl.meeting.cities";
    const pad = n => String(n).padStart(2, "0");
    let chosen = [];
    let picked = null; // hour (in first city) the visitor tapped

    const work = t => t >= 9 && t + 1 <= 18;
    const awake = t => t >= 7 && t + 1 <= 22;
    const t12 = (h, m) => ((h % 12) || 12) + ":" + pad(m) + " " + (h < 12 ? "AM" : "PM");
    const short = c => c.name.replace(/ \(.*\)$/, "");

    function niceDate(ymd) {
        return new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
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
            if (saved.length) return saved.slice(0, MAX);
        } catch (e) { /* storage blocked */ }
        return defaults();
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(chosen.map(c => c.slug))); } catch (e) { /* ignore */ }
    }

    function dateValue() {
        const v = el("mpDate").value;
        return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : UTL_CITIES.parts(new Date(), chosen[0].zone).ymd;
    }

    function shareUrl() {
        const base = location.origin && location.origin !== "null" ? location.origin + location.pathname : "https://utctime.live/meeting-planner.html";
        return base + "?cities=" + chosen.map(c => c.slug).join(",") + "&date=" + dateValue();
    }

    /* ---------- the 24 hours ---------- */

    function rows(ymd) {
        const [y, mo, d] = ymd.split("-").map(Number);
        const out = [];
        for (let h = 0; h < 24; h++) {
            const date = UTL.zonedToDate(y, mo, d, h, 0, chosen[0].zone);
            const cells = chosen.map(c => {
                const p = UTL_CITIES.parts(date, c.zone);
                const t = p.h + p.m / 60;
                return { c, p, cls: work(t) ? "good" : (awake(t) ? "ok" : "bad") };
            });
            const nWork = cells.filter(x => x.cls === "good").length;
            const nAwake = cells.filter(x => x.cls !== "bad").length;
            const all = nWork === cells.length ? "good" : (nAwake === cells.length ? "ok" : "bad");
            out.push({ h, date, cells, all, nWork, nAwake });
        }
        return out;
    }

    /* The single best hour: everyone awake first, then most people at work, then earliest */
    function bestRow(data) {
        return data.slice().sort((a, b) => (b.nAwake - a.nAwake) || (b.nWork - a.nWork) || (a.h - b.h))[0];
    }

    function dayWord(p, ymd) {
        if (p.ymd === ymd) return "";
        return p.ymd > ymd ? "next day" : "day before";
    }

    /* ---------- render ---------- */

    function renderChips() {
        const box = el("mpChips");
        box.innerHTML = "";
        chosen.forEach((c, i) => {
            const li = document.createElement("li");
            li.className = "mp-chip";
            li.innerHTML = "<span>" + UTL.escapeHtml(short(c)) + "</span>";
            if (chosen.length > 1) {
                const x = document.createElement("button");
                x.type = "button";
                x.className = "mp-chip-btn";
                x.setAttribute("aria-label", "Remove " + c.name);
                x.textContent = "×";
                x.addEventListener("click", () => { chosen.splice(i, 1); picked = null; update(); });
                li.appendChild(x);
            }
            box.appendChild(li);
        });
        const sel = el("mpCity");
        sel.disabled = chosen.length >= MAX;
        sel.options[0].textContent = chosen.length >= MAX ? "5 cities is the limit" : "+ Choose a city…";
    }

    function render() {
        const ymd = dateValue();
        const data = rows(ymd);
        const row = data.find(r => r.h === picked) || bestRow(data);
        const isPicked = row.h === picked;

        // answer box
        const status = el("mpStatus");
        el("mpAnswer").className = "mp-answer mp-answer-" + (chosen.length < 2 ? "ok" : row.all);
        if (chosen.length < 2) {
            status.textContent = "Add at least one more city to find a time.";
        } else if (isPicked) {
            status.textContent = row.all === "good" ? "Your chosen time. Everyone is at work then."
                : row.all === "ok" ? "Your chosen time. Everyone is awake, but not everyone is at work."
                : "Your chosen time. It is night for someone.";
        } else if (row.all === "good") {
            status.textContent = "✓ Everyone is at work at this time on " + niceDate(ymd) + ".";
        } else if (row.all === "ok") {
            status.textContent = "Work hours don't overlap for everyone on " + niceDate(ymd) + ". This is the best option, when everyone is awake:";
        } else {
            status.textContent = "There is no time when everyone is awake on " + niceDate(ymd) + ". This option keeps the most people awake:";
        }
        el("mpTimes").innerHTML = row.cells.map(x => {
            const dw = dayWord(x.p, ymd);
            const note = x.cls === "good" ? "at work" : (x.cls === "ok" ? "outside work hours" : "night");
            return "<li class=\"mp-" + x.cls + "\"><span>" + UTL.escapeHtml(short(x.c)) + "</span><b>" + t12(x.p.h, x.p.m) + "</b>" +
                "<small>" + x.p.wd + (dw ? ", " + dw : "") + " · " + note + "</small></li>";
        }).join("");
        el("mpTimes").dataset.text = row.cells.map(x => {
            const dw = dayWord(x.p, ymd);
            return short(x.c) + ": " + t12(x.p.h, x.p.m) + " " + x.p.wd + (dw ? " (" + dw + ")" : "");
        }).join("\n");
        el("mpCopy").hidden = chosen.length < 2;

        // all hours table
        table.innerHTML = "<thead><tr>" + chosen.map(c => "<th scope=\"col\">" + UTL.escapeHtml(short(c)) + "</th>").join("") + "</tr></thead><tbody>" +
            data.map(r => "<tr class=\"mp-row-" + r.all + (r.h === row.h ? " mp-sel" : "") + "\" data-h=\"" + r.h + "\" tabindex=\"0\">" +
                r.cells.map(x => {
                    const dw = dayWord(x.p, ymd);
                    return "<td class=\"mp-" + x.cls + "\">" + t12(x.p.h, x.p.m) + (dw ? "<small>" + (dw === "next day" ? "+1 day" : "−1 day") + "</small>" : "") + "</td>";
                }).join("") + "</tr>").join("") + "</tbody>";
        el("mpDateNote").textContent = "All 24 hours on " + niceDate(ymd) + ". Each row is the same moment in every city. Tap a row to choose it.";
    }

    function update() {
        renderChips();
        save();
        render();
        const q = "?cities=" + chosen.map(c => c.slug).join(",") + "&date=" + dateValue();
        try { history.replaceState(null, "", location.pathname + q); } catch (e) { /* file:// */ }
        const rel = el("mpPair");
        if (chosen.length === 2 && chosen[0].pair && chosen[1].pair && chosen[0].zone !== chosen[1].zone) {
            rel.innerHTML = "More on these two: <a href=\"" + chosen[0].slug + "-to-" + chosen[1].slug + ".html\">" +
                UTL.escapeHtml(short(chosen[0])) + " to " + UTL.escapeHtml(short(chosen[1])) + " time</a>";
            rel.hidden = false;
        } else {
            rel.hidden = true;
        }
    }

    /* ---------- events ---------- */

    const sel = el("mpCity");
    UTL_CITIES.fillSelect(sel, "");
    const first = document.createElement("option");
    first.value = "";
    first.textContent = "+ Choose a city…";
    sel.prepend(first);
    sel.value = "";

    sel.addEventListener("change", () => {
        const c = UTL_CITIES.get(sel.value);
        sel.value = "";
        if (!c || chosen.length >= MAX || chosen.some(x => x.slug === c.slug)) return;
        chosen.push(c);
        picked = null;
        update();
    });

    el("mpDate").addEventListener("input", () => { picked = null; update(); });

    function choose(tr) {
        picked = +tr.dataset.h;
        render();
        el("mpAnswer").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    table.addEventListener("click", e => {
        const tr = e.target.closest("tr[data-h]");
        if (tr) choose(tr);
    });
    table.addEventListener("keydown", e => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const tr = e.target.closest("tr[data-h]");
        if (!tr) return;
        e.preventDefault();
        choose(tr);
    });

    el("mpCopy").addEventListener("click", e => {
        const btn = e.currentTarget;
        const text = "Meeting time\n" + (el("mpTimes").dataset.text || "") + "\n" + shareUrl();
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                btn.textContent = "Copied ✓";
                setTimeout(() => { btn.textContent = "Copy for invite"; }, 1500);
            }, () => {});
        }
    });

    /* ---------- start ---------- */

    chosen = load();
    const qd = new URLSearchParams(location.search).get("date");
    el("mpDate").value = qd && /^\d{4}-\d{2}-\d{2}$/.test(qd) ? qd : UTL_CITIES.parts(new Date(), chosen[0].zone).ymd;
    update();

})();
