/* =========================
   SUNRISE & SUNSET and MOON pages (v1.20.0)
   Uses UTL (tools.js), UTL_CITIES (cities.js) and UTL_ASTRO (astro.js).
   The page sets <main data-sunmoon="sun"> or "moon". Location: a city from
   the list (?city=slug), or the visitor's own location (asked only when they
   tap the button; never sent anywhere). Chosen city saved as "utl.sunmoon".
========================= */

(function () {

    const main = document.querySelector("[data-sunmoon]");
    if (!main) return;
    const MODE = main.dataset.sunmoon;
    const A = UTL_ASTRO, C = UTL_CITIES;
    const el = id => document.getElementById(id);
    const KEY = "utl.sunmoon";
    const DAYMS = 86400000;

    /* ---------- location ---------- */

    const withCoords = C.cities.filter(c => c.ll && c.slug !== "utc");
    let place = null;

    function cityPlace(c) {
        return { slug: c.slug, name: c.name, country: c.country, zone: c.zone, lat: c.ll[0], lng: c.ll[1] };
    }

    function pickDefault() {
        const q = new URLSearchParams(location.search).get("city");
        const byQ = q && withCoords.find(c => c.slug === q);
        if (byQ) return cityPlace(byQ);
        try {
            const saved = JSON.parse(localStorage.getItem(KEY) || "null");
            if (saved && saved.slug === "here" && isFinite(saved.lat) && isFinite(saved.lng)) return saved;
            const c = saved && withCoords.find(x => x.slug === saved.slug);
            if (c) return cityPlace(c);
        } catch (e) { /* storage blocked */ }
        const mine = UTL.userTimeZone();
        const c = withCoords.find(x => x.zone === mine) || withCoords.find(x => x.slug === "london");
        return cityPlace(c);
    }

    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(place.slug === "here" ? place : { slug: place.slug }));
        } catch (e) { /* storage blocked */ }
    }

    function fillCities() {
        const sel = el("smCity");
        const sorted = withCoords.slice().sort((a, b) => a.name.localeCompare(b.name));
        sel.textContent = "";
        const here = document.createElement("option");
        here.value = "here";
        here.textContent = "My location";
        here.hidden = place.slug !== "here";
        sel.appendChild(here);
        sorted.forEach(c => {
            const o = document.createElement("option");
            o.value = c.slug;
            o.textContent = c.name + (c.country && c.name.indexOf(c.country) !== 0 ? ", " + c.country : "");
            sel.appendChild(o);
        });
        sel.value = place.slug;
    }

    /* ---------- dates in the place's time zone ---------- */

    function todayIn(zone) {
        const p = {};
        UTL.dtf({ timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date())
            .forEach(x => { p[x.type] = x.value; });
        return { y: +p.year, m: +p.month, d: +p.day };
    }

    const iso = p => p.y + "-" + UTL.pad(p.m) + "-" + UTL.pad(p.d);
    const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
    const shift = (p, n) => { const t = new Date(Date.UTC(p.y, p.m - 1, p.d) + n * DAYMS); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
    const noonOf = p => UTL.zonedToDate(p.y, p.m, p.d, 12, 0, place.zone);
    const midnightOf = p => UTL.zonedToDate(p.y, p.m, p.d, 0, 0, place.zone);

    function time(d) {
        return d ? UTL.timeString(d, place.zone, UTL.getFormat(), false) : "–";
    }

    function dur(ms) {
        const m = Math.round(ms / 60000);
        return Math.floor(m / 60) + "h " + UTL.pad(m % 60) + "m";
    }

    function shortDate(p) {
        return UTL.dtf({ timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(Date.UTC(p.y, p.m - 1, p.d, 12)));
    }

    function longDate(p) {
        return UTL.dateString(new Date(Date.UTC(p.y, p.m - 1, p.d, 12)), "UTC");
    }

    /* ---------- SUN ---------- */

    function sunRow(label, value, note) {
        const tr = document.createElement("tr");
        [label, value, note || ""].forEach((v, i) => {
            const td = document.createElement("td");
            td.textContent = v;
            if (i === 0) td.className = "zone";
            tr.appendChild(td);
        });
        return tr;
    }

    function renderSun(day) {
        const t = A.sunTimes(noonOf(day), place.lat, place.lng);
        const y = A.sunTimes(noonOf(shift(day, -1)), place.lat, place.lng);
        el("sunRise").textContent = t.sunrise ? time(t.sunrise.rise) : t.polar === "day" ? "Up all day" : "Doesn't rise";
        el("sunSet").textContent = t.sunrise ? time(t.sunrise.set) : t.polar === "day" ? "Doesn't set" : "Down all day";
        el("sunLen").textContent = dur(t.dayLength);
        const diff = Math.round((t.dayLength - y.dayLength) / 60000);
        el("sunLenDiff").textContent = diff === 0 ? "same as the day before" : (diff > 0 ? "+" : "−") + Math.abs(diff) + " min vs the day before";
        el("sunNoon").textContent = time(t.noon);

        const rows = el("sunRows");
        rows.textContent = "";
        const pair = (k, which) => t[k] ? time(t[k][which]) : "–";
        rows.appendChild(sunRow("Astronomical dawn", pair("astronomical", "rise"), "Sun 18° below the horizon: the sky starts to lighten"));
        rows.appendChild(sunRow("Nautical dawn", pair("nautical", "rise"), "Sun 12° below: the horizon becomes visible at sea"));
        rows.appendChild(sunRow("Civil dawn", pair("civil", "rise"), "Sun 6° below: enough light to be outdoors"));
        rows.appendChild(sunRow("Morning blue hour", t.civil && t.blue ? time(t.civil.rise) + " – " + time(t.blue.rise) : "–", "Sun 6° to 4° below: deep blue sky"));
        rows.appendChild(sunRow("Sunrise", pair("sunrise", "rise"), "Top of the sun appears"));
        rows.appendChild(sunRow("Morning golden hour", t.blue && t.golden ? time(t.blue.rise) + " – " + time(t.golden.rise) : "–", "Sun 4° below to 6° above: soft, warm light"));
        rows.appendChild(sunRow("Solar noon", time(t.noon), "Sun at its highest"));
        rows.appendChild(sunRow("Evening golden hour", t.blue && t.golden ? time(t.golden.set) + " – " + time(t.blue.set) : "–", "Sun 6° above to 4° below"));
        rows.appendChild(sunRow("Sunset", pair("sunrise", "set"), "Top of the sun disappears"));
        rows.appendChild(sunRow("Evening blue hour", t.civil && t.blue ? time(t.blue.set) + " – " + time(t.civil.set) : "–", "Sun 4° to 6° below"));
        rows.appendChild(sunRow("Civil dusk", pair("civil", "set"), "Sun 6° below: street lights needed"));
        rows.appendChild(sunRow("Nautical dusk", pair("nautical", "set"), "Sun 12° below"));
        rows.appendChild(sunRow("Astronomical dusk", pair("astronomical", "set"), "Sun 18° below: fully dark"));

        const week = el("sunWeek");
        week.textContent = "";
        for (let i = 0; i < 7; i++) {
            const p = shift(day, i), s = A.sunTimes(noonOf(p), place.lat, place.lng);
            const tr = document.createElement("tr");
            [shortDate(p), s.sunrise ? time(s.sunrise.rise) : "–", s.sunrise ? time(s.sunrise.set) : "–", dur(s.dayLength)]
                .forEach((v, j) => { const td = document.createElement("td"); td.textContent = v; if (j === 0) td.className = "zone"; tr.appendChild(td); });
            week.appendChild(tr);
        }
        renderNowSun();
    }

    function renderNowSun() {
        const box = el("sunNow");
        if (!box) return;
        const alt = A.sunAltitude(new Date(), place.lat, place.lng);
        const state = alt > 6 ? "Daylight" : alt > -0.833 ? "Golden hour" : alt > -4 ? "Golden hour (sun just below the horizon)" :
            alt > -6 ? "Blue hour" : alt > -12 ? "Civil twilight is over, nautical twilight" : alt > -18 ? "Astronomical twilight" : "Night";
        box.innerHTML = "<strong></strong><span></span>";
        box.firstChild.textContent = "Now in " + place.name + ": " + state;
        box.lastChild.textContent = "Local time " + UTL.timeString(new Date(), place.zone, UTL.getFormat(), false) +
            " · sun " + (alt >= 0 ? alt.toFixed(1) + "° above" : (-alt).toFixed(1) + "° below") + " the horizon";
    }

    /* ---------- MOON ---------- */

    function renderMoon(day) {
        const start = midnightOf(day);
        const mt = A.moonTimes(start, place.lat, place.lng);
        const ill = A.moonIllumination(new Date(start.getTime() + DAYMS / 2));
        const ph = A.phaseName(ill.phase);
        el("moonRise").textContent = mt.rise ? time(mt.rise) : mt.always === "up" ? "Up all day" : "No moonrise";
        el("moonSet").textContent = mt.set ? time(mt.set) : mt.always === "down" ? "Down all day" : "No moonset";
        el("moonIcon").textContent = ph.icon;
        el("moonPhase").textContent = ph.name;
        el("moonLit").textContent = Math.round(ill.fraction * 100) + "%";
        el("moonAge").textContent = (ill.phase * 29.53).toFixed(1) + " days";
        el("moonDist").textContent = Math.round(ill.distance).toLocaleString("en-US") + " km";

        const next = el("moonNext");
        next.textContent = "";
        [[0, "New Moon", "🌑"], [0.25, "First Quarter", "🌓"], [0.5, "Full Moon", "🌕"], [0.75, "Last Quarter", "🌗"]]
            .map(([f, n, i]) => ({ at: A.nextPhase(start, f), n, i }))
            .filter(x => x.at)
            .sort((a, b) => a.at - b.at)
            .forEach(x => {
                const s = document.createElement("div");
                s.className = "stat";
                s.innerHTML = '<div class="stat-label"></div><div class="stat-value"></div><div class="stat-label"></div>';
                s.children[0].textContent = x.i + " " + x.n;
                s.children[1].textContent = UTL.dtf({ timeZone: place.zone, weekday: "short", day: "numeric", month: "short" }).format(x.at);
                s.children[2].textContent = "around " + time(x.at);
                next.appendChild(s);
            });

        /* month of phases */
        const grid = el("moonMonth");
        grid.textContent = "";
        el("moonMonthTitle").textContent = "Moon phases in " + UTL.dtf({ timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(Date.UTC(day.y, day.m - 1, 15)));
        const days = new Date(Date.UTC(day.y, day.m, 0)).getUTCDate();
        for (let d = 1; d <= days; d++) {
            const p = { y: day.y, m: day.m, d };
            const il = A.moonIllumination(UTL.zonedToDate(p.y, p.m, p.d, 21, 0, place.zone));
            const n = A.phaseName(il.phase);
            const cell = document.createElement("div");
            cell.className = "moon-day" + (d === day.d ? " selected" : "");
            cell.title = n.name + ", " + Math.round(il.fraction * 100) + "% lit";
            cell.innerHTML = "<b></b><span></span><small></small>";
            cell.children[0].textContent = d;
            cell.children[1].textContent = n.icon;
            cell.children[2].textContent = Math.round(il.fraction * 100) + "%";
            grid.appendChild(cell);
        }
    }

    /* ---------- page ---------- */

    function render() {
        const day = parse(el("smDate").value) || todayIn(place.zone);
        el("smWhere").textContent = place.name + (place.slug === "here" ? " (" + place.lat.toFixed(2) + ", " + place.lng.toFixed(2) + ")" : "") +
            " · " + longDate(day) + " · times in " + UTL.zoneName(place.zone, "short", noonOf(day)) + " (" + place.zone + ")";
        if (MODE === "sun") renderSun(day); else renderMoon(day);
        const url = new URL(location.href);
        if (place.slug !== "here") url.searchParams.set("city", place.slug); else url.searchParams.delete("city");
        history.replaceState(null, "", url.pathname + url.search);
    }

    place = pickDefault();
    fillCities();
    el("smDate").value = iso(todayIn(place.zone));

    el("smCity").addEventListener("change", e => {
        if (e.target.value === "here") return;
        const c = withCoords.find(x => x.slug === e.target.value);
        if (!c) return;
        place = cityPlace(c);
        el("smCity").querySelector('option[value="here"]').hidden = true;
        save();
        render();
    });
    el("smDate").addEventListener("change", render);
    el("smToday").addEventListener("click", () => { el("smDate").value = iso(todayIn(place.zone)); render(); });
    el("smHere").addEventListener("click", () => {
        const msg = el("smGeoMsg");
        if (!navigator.geolocation) { msg.textContent = "Your browser can't share your location. Pick a city instead."; return; }
        msg.textContent = "Finding your location…";
        navigator.geolocation.getCurrentPosition(pos => {
            place = { slug: "here", name: "My location", zone: UTL.userTimeZone(),
                lat: Math.round(pos.coords.latitude * 100) / 100, lng: Math.round(pos.coords.longitude * 100) / 100 };
            const o = el("smCity").querySelector('option[value="here"]');
            o.hidden = false;
            el("smCity").value = "here";
            msg.textContent = "Using your location. It stays on this device.";
            save();
            render();
        }, () => { msg.textContent = "Location wasn't shared. Pick a city instead."; }, { timeout: 15000, maximumAge: 600000 });
    });

    render();
    if (MODE === "sun") setInterval(renderNowSun, 60000);

})();
