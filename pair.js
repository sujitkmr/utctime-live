/* =========================
   CITY-TO-CITY PAGES (e.g. London to New York)
   Runs after convert.js. Keeps the gap line, meeting planner (#meetGrid)
   and hour table (#pairTable) right for the date in the converter,
   including daylight saving changes.
========================= */

(function () {

    const main = document.querySelector("main[data-from]");
    const grid = document.getElementById("meetGrid");
    if (!main || !grid) return;

    const from = main.dataset.from, to = main.dataset.to;
    const fromName = main.dataset.fromName, toName = main.dataset.toName;
    const el = id => document.getElementById(id);
    const pad = n => String(n).padStart(2, "0");

    const parts = (date, tz) => {
        const p = {};
        UTL.dtf({ timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
            .formatToParts(date).forEach(x => { p[x.type] = x.value; });
        return { ymd: p.year + "-" + p.month + "-" + p.day, h: +p.hour, m: +p.minute };
    };

    const h12 = (h, m) => ((h % 12) || 12) + ":" + pad(m) + " " + (h < 12 ? "AM" : "PM");

    function gapWords(mins) {
        if (mins === 0) return toName + " and " + fromName + " have the same time.";
        const h = Math.floor(Math.abs(mins) / 60), m = Math.abs(mins) % 60;
        const amount = ((h ? h + " hour" + (h === 1 ? "" : "s") : "") + (m ? " " + m + " minutes" : "")).trim();
        return toName + " is " + amount + (mins > 0 ? " ahead of " : " behind ") + fromName + ".";
    }

    function hoursFor(ymd) {
        const [y, mo, d] = ymd.split("-").map(Number);
        const out = [];
        for (let h = 0; h < 24; h++) {
            const date = UTL.zonedToDate(y, mo, d, h, 0, from);
            out.push({ h, date, to: parts(date, to) });
        }
        return out;
    }

    function render() {
        const ymd = /^\d{4}-\d{2}-\d{2}$/.test(el("cvDate").value) ? el("cvDate").value : parts(new Date(), from).ymd;
        const hours = hoursFor(ymd);
        const dayNote = p => p.ymd > ymd ? " (next day)" : (p.ymd < ymd ? " (day before)" : "");

        el("pairGap").textContent = gapWords(UTL.offsetMinutes(to, new Date()) - UTL.offsetMinutes(from, new Date()));

        // meeting planner
        const best = [];
        grid.innerHTML = "";
        hours.forEach(x => {
            const tH = x.to.h + x.to.m / 60;
            const work = h => h >= 9 && h + 1 <= 18;
            const awake = h => h >= 7 && h + 1 <= 22;
            const cls = work(x.h) && work(tH) ? "good" : (awake(x.h) && awake(tH) ? "ok" : "bad");
            if (cls === "good") best.push(x);
            const cell = document.createElement("div");
            cell.className = "meet-cell " + cls;
            cell.innerHTML = "<b>" + h12(x.h, 0).replace(":00", "") + "</b><span>" + h12(x.to.h, x.to.m).replace(":00", "") + "</span>";
            cell.title = h12(x.h, 0) + " " + fromName + " = " + h12(x.to.h, x.to.m) + " " + toName;
            grid.appendChild(cell);
        });
        const lab = document.createElement("div");
        lab.className = "meet-key";
        lab.innerHTML = "<b>" + fromName + "</b><span>" + toName + "</span>";
        grid.prepend(lab);

        if (best.length) {
            const a = best[0], b = best[best.length - 1];
            const endTo = parts(new Date(b.date.getTime() + 3600000), to);
            el("meetBest").textContent = "Best overlap: " + h12(a.h, 0) + " to " + h12((b.h + 1) % 24, 0) + " in " + fromName +
                " = " + h12(a.to.h, a.to.m) + " to " + h12(endTo.h, endTo.m) + " in " + toName + ".";
        } else {
            el("meetBest").textContent = "Office hours don't overlap on this day. Amber blocks are the best compromise.";
        }

        // hour table
        el("pairTable").innerHTML = hours.map(x =>
            "<tr><td>" + pad(x.h) + ":00</td><td>" + pad(x.to.h) + ":" + pad(x.to.m) + dayNote(x.to) + "</td></tr>").join("");
        el("pairTableNote").textContent = "For " + new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }) +
            ". Change the date in the converter to see another day.";
    }

    el("cvDate").addEventListener("input", render);
    el("cvNow").addEventListener("click", render);
    render();

})();
