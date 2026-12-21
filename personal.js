/* =========================
   PERSONAL TOOL PAGES (v1.21.0)
   <main data-personal="birthday|anniversary|wedding|exam|event">  one countdown page
   <main data-personal="list">                                     My Events
   <main data-personal="clock">                                    My World Clock
   Uses UTL (tools.js), UTL_EVENTS (events.js) and, for the clock, UTL_CITIES (cities.js).
========================= */

(function () {

    const main = document.querySelector("[data-personal]");
    if (!main) return;
    const MODE = main.dataset.personal;
    const E = UTL_EVENTS;
    const el = id => document.getElementById(id);
    const pad = UTL.pad;

    function fillZones(sel, chosen) {
        UTL.allTimeZones().forEach(z => {
            const o = document.createElement("option");
            o.value = z;
            o.textContent = z.replace(/_/g, " ");
            sel.appendChild(o);
        });
        sel.value = chosen;
    }

    function fmtWhen(e, at) {
        const day = UTL.dtf({ timeZone: e.zone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(at);
        return e.time ? day + ", " + UTL.timeString(at, e.zone, UTL.getFormat(), false) + " (" + UTL.zoneName(e.zone, "short", at) + ")" : day;
    }

    function headline(e, at) {
        const k = E.KINDS[e.kind], n = E.yearsAt(e, at);
        if (e.kind === "birthday") return (e.name || "Birthday") + (n > 0 ? " turns " + n : "");
        if (e.kind === "anniversary") return (e.name || "Anniversary") + (n > 0 ? ": " + E.ordinal(n) + " anniversary" : "");
        return e.name || k.label;
    }

    function setButtons(e) {
        const url = E.shareUrl(e, location.origin + location.pathname.replace(/[^/]*$/, ""));
        el("pGoogle").href = E.googleLink(e, url);
        el("pIcs").onclick = () => E.downloadIcs(e, url);
        el("pShare").onclick = async () => {
            const r = await E.share(url, headline(e, E.nextOccurrence(e)));
            el("pMsg").textContent = r === "copied" ? "Link copied. Anyone who opens it sees this countdown." : r === "shared" ? "Shared." : "Couldn't copy. The link is: " + url;
        };
    }

    /* ---------- one countdown ---------- */

    function countdownPage() {
        const kind = MODE, K = E.KINDS[kind];
        const zone = UTL.userTimeZone();
        const zoneSel = el("pZone");
        if (zoneSel) fillZones(zoneSel, zone);
        const fromLink = E.fromQuery(kind, location.search);
        if (fromLink) {
            el("pName").value = fromLink.name;
            el("pDate").value = fromLink.date;
            if (el("pTime")) el("pTime").value = fromLink.time;
            if (zoneSel && fromLink.zone) zoneSel.value = fromLink.zone;
        } else {
            const t = new Date(Date.now() + 30 * 86400000);
            if (!el("pDate").value) el("pDate").value = t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate());
        }
        let current = null;

        function read() {
            const date = el("pDate").value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
            return {
                kind, name: el("pName").value.trim() || K.label, date,
                time: el("pTime") ? el("pTime").value : "",
                zone: zoneSel ? zoneSel.value : zone, yearly: K.yearly
            };
        }

        function tick() {
            current = read();
            if (!current) { el("pHead").textContent = "Pick a date"; return; }
            const at = E.nextOccurrence(current), left = at - Date.now(), p = E.parts(left);
            el("pHead").textContent = headline(current, at);
            el("pWhen").textContent = fmtWhen(current, at);
            el("pD").textContent = p.days; el("pH").textContent = pad(p.hours); el("pM").textContent = pad(p.minutes); el("pS").textContent = pad(p.seconds);
            if (K.yearly && !current.time) {
                const today = UTL.dtf({ timeZone: current.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
                const atDay = UTL.dtf({ timeZone: current.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
                el("pDone").hidden = today !== atDay;
            } else {
                el("pDone").hidden = left > 0;
            }
        }

        ["pName", "pDate", "pTime", "pZone"].forEach(id => el(id) && el(id).addEventListener("input", () => { tick(); setButtons(current || read()); }));
        el("pSave").addEventListener("click", () => {
            const e = read();
            if (!e) { el("pMsg").textContent = "Pick a date first."; return; }
            const saved = E.save(e);
            el("pMsg").innerHTML = saved ? 'Saved to <a href="my-events.html">My Events</a> on this device.' :
                "Couldn't save. You can keep up to " + E.MAX + " events.";
            listMine();
        });

        function listMine() {
            const box = el("pMine");
            if (!box) return;
            const mine = E.load().filter(x => x.kind === kind);
            box.textContent = "";
            if (!mine.length) return;
            const h = document.createElement("h2");
            h.textContent = "Your saved " + K.label.toLowerCase() + " countdowns";
            box.appendChild(h);
            const ul = document.createElement("ul");
            ul.className = "holiday-mini";
            mine.forEach(x => {
                const li = document.createElement("li"), a = document.createElement("a");
                a.href = E.shareUrl(x, "");
                a.textContent = x.name + ": " + fmtWhen(x, E.nextOccurrence(x));
                li.appendChild(a);
                ul.appendChild(li);
            });
            box.appendChild(ul);
        }

        tick();
        setButtons(current);
        listMine();
        setInterval(tick, 1000);
    }

    /* ---------- My Events ---------- */

    function listPage() {
        const box = el("evList");

        function draw() {
            const list = E.load().map(e => ({ e, at: E.nextOccurrence(e) })).sort((a, b) => a.at - b.at);
            box.textContent = "";
            el("evEmpty").hidden = list.length > 0;
            list.forEach(({ e, at }) => {
                const card = document.createElement("div");
                card.className = "stat ev-card";
                const url = E.shareUrl(e, location.origin + location.pathname.replace(/[^/]*$/, ""));
                card.innerHTML = '<div class="stat-label"></div><div class="stat-value"></div><div class="ev-when muted"></div>' +
                    '<div class="ev-left" data-at=""></div><div class="btn-row ev-actions">' +
                    '<a class="btn chip" target="_blank" rel="noopener">Google Calendar</a><button class="btn chip" type="button">.ics</button>' +
                    '<button class="btn chip" type="button">Share</button><a class="btn chip">Open</a><button class="btn chip ev-del" type="button">Delete</button></div>';
                card.children[0].textContent = E.KINDS[e.kind].icon + " " + E.KINDS[e.kind].label;
                card.children[1].textContent = headline(e, at);
                card.children[2].textContent = fmtWhen(e, at);
                card.children[3].dataset.at = at.getTime();
                const [g, i, s, o, d] = card.querySelectorAll(".ev-actions > *");
                g.href = E.googleLink(e, url);
                i.onclick = () => E.downloadIcs(e, url);
                s.onclick = async () => { const r = await E.share(url, headline(e, at)); s.textContent = r === "copied" ? "Link copied" : r === "shared" ? "Shared" : "Copy failed"; };
                o.href = url;
                d.onclick = () => { E.remove(e.id); draw(); };
                box.appendChild(card);
            });
            tick();
        }

        function tick() {
            box.querySelectorAll(".ev-left").forEach(x => {
                const left = +x.dataset.at - Date.now(), p = E.parts(left);
                x.textContent = left <= 0 ? "🎉 It's here!" : p.days + "d " + pad(p.hours) + "h " + pad(p.minutes) + "m " + pad(p.seconds) + "s to go";
            });
        }

        draw();
        setInterval(tick, 1000);
        window.addEventListener("storage", draw);
    }

    /* ---------- My World Clock ---------- */

    function clockPage() {
        const C = UTL_CITIES, KEY = "utl.myclock", MAXC = 12;
        let slugs = [];
        const q = new URLSearchParams(location.search).get("c");
        const fromLink = q ? q.split(",").filter(s => C.get(s)).slice(0, MAXC) : null;
        if (fromLink && fromLink.length) {
            slugs = fromLink;
            el("mcNote").textContent = "Showing a shared clock. Tap Save to keep these cities.";
        } else {
            try { slugs = (JSON.parse(localStorage.getItem(KEY) || "null") || []).filter(s => C.get(s)); } catch (e) { slugs = []; }
            if (!slugs.length) {
                const mine = C.forZone(UTL.userTimeZone());
                slugs = [mine.slug, "utc", "london", "new-york", "india", "tokyo"].filter((s, i, a) => C.get(s) && a.indexOf(s) === i);
            }
        }

        function persist() {
            try { localStorage.setItem(KEY, JSON.stringify(slugs)); } catch (e) { /* storage blocked */ }
        }

        function draw() {
            const grid = el("mcGrid");
            grid.textContent = "";
            slugs.forEach((s, i) => {
                const c = C.get(s);
                const card = document.createElement("div");
                card.className = "stat mc-card";
                card.innerHTML = '<div class="stat-label"></div><div class="stat-value mc-time" data-zone=""></div><div class="stat-label mc-date"></div>' +
                    '<div class="mc-tools"><button type="button" class="btn chip" aria-label="Move up">↑</button><button type="button" class="btn chip" aria-label="Move down">↓</button><button type="button" class="btn chip" aria-label="Remove">✕</button></div>';
                card.children[0].textContent = c.name + (c.country && c.name.indexOf(c.country) !== 0 ? ", " + c.country : "");
                card.children[1].dataset.zone = c.zone;
                card.children[2].dataset.zone = c.zone;
                const [up, down, x] = card.querySelectorAll("button");
                up.disabled = i === 0; down.disabled = i === slugs.length - 1;
                up.setAttribute("aria-label", "Move " + c.name + " up");
                down.setAttribute("aria-label", "Move " + c.name + " down");
                x.setAttribute("aria-label", "Remove " + c.name);
                up.onclick = () => { [slugs[i - 1], slugs[i]] = [slugs[i], slugs[i - 1]]; persist(); draw(); };
                down.onclick = () => { [slugs[i + 1], slugs[i]] = [slugs[i], slugs[i + 1]]; persist(); draw(); };
                x.onclick = () => { slugs.splice(i, 1); persist(); draw(); };
                grid.appendChild(card);
            });
            el("mcCount").textContent = slugs.length + " of " + MAXC + " cities";
            tick();
        }

        function tick() {
            const now = new Date(), fmt = UTL.getFormat(), me = UTL.offsetMinutes(UTL.userTimeZone(), now);
            document.querySelectorAll(".mc-time").forEach(e => { e.textContent = UTL.timeString(now, e.dataset.zone, fmt, false); });
            document.querySelectorAll(".mc-date").forEach(e => {
                const d = UTL.offsetMinutes(e.dataset.zone, now) - me;
                e.textContent = UTL.dtf({ timeZone: e.dataset.zone, weekday: "short", day: "numeric", month: "short" }).format(now) +
                    " · " + (d === 0 ? "your time" : C.diffLabel(d));
            });
        }

        const input = el("mcSearch"), list = el("mcResults");
        function search() {
            const t = input.value.trim().toLowerCase();
            list.textContent = "";
            if (!t) return;
            C.cities.filter(c => !slugs.includes(c.slug) && (c.name + " " + c.country + " " + c.zone).toLowerCase().includes(t))
                .slice(0, 8).forEach(c => {
                    const b = document.createElement("button");
                    b.type = "button";
                    b.className = "btn chip";
                    b.textContent = "+ " + c.name + (c.country && c.name.indexOf(c.country) !== 0 ? ", " + c.country : "");
                    b.onclick = () => {
                        if (slugs.length >= MAXC) { el("mcNote").textContent = "You can show up to " + MAXC + " cities. Remove one first."; return; }
                        slugs.push(c.slug); persist(); input.value = ""; list.textContent = ""; draw();
                    };
                    list.appendChild(b);
                });
            if (!list.children.length) list.textContent = "No matching city. Try a country or time zone name.";
        }
        input.addEventListener("input", search);

        el("mcSave").onclick = () => { persist(); el("mcNote").textContent = "Saved on this device."; };
        el("mcShare").onclick = async () => {
            const url = location.origin + location.pathname + "?c=" + slugs.join(",");
            const r = await E.share(url, "My world clock");
            el("mcNote").textContent = r === "copied" ? "Link copied. It opens this clock with the same cities." : r === "shared" ? "Shared." : "Couldn't copy. The link is: " + url;
        };
        UTL.bindFormatToggle(el("btn24"), el("btn12"), tick);
        draw();
        setInterval(tick, 1000);
    }

    if (MODE === "list") listPage();
    else if (MODE === "clock") clockPage();
    else countdownPage();

})();
