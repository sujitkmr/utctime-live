/* =========================
   WEATHER PAGE (v1.21.0)
   Forecast data: MET Norway Locationforecast 2.0 (api.met.no), free under
   CC BY 4.0 with credit. No API key. The browser identifies the site with its
   normal Origin/Referer headers, as MET Norway asks of web clients. Each place's
   forecast is cached in localStorage until the "Expires" time MET Norway sends
   (at least 30 minutes), to stay well inside their fair-use limits.
   Uses UTL (tools.js) and UTL_CITIES (cities.js).
========================= */

const UTL_WEATHER = (function () {

    const API = "https://api.met.no/weatherapi/locationforecast/2.0/compact";
    const CACHE = "utl.wx.";
    const MIN_CACHE = 30 * 60000;

    /* MET Norway symbol codes (without _day/_night/_polartwilight) -> label and emoji */
    const SYMBOLS = {
        clearsky: ["Clear sky", "☀️", "🌙"], fair: ["Fair", "🌤️", "🌙"], partlycloudy: ["Partly cloudy", "⛅", "☁️"],
        cloudy: ["Cloudy", "☁️"], fog: ["Fog", "🌫️"],
        lightrainshowers: ["Light rain showers", "🌦️"], rainshowers: ["Rain showers", "🌦️"], heavyrainshowers: ["Heavy rain showers", "🌧️"],
        lightrain: ["Light rain", "🌦️"], rain: ["Rain", "🌧️"], heavyrain: ["Heavy rain", "🌧️"],
        lightsleetshowers: ["Light sleet showers", "🌨️"], sleetshowers: ["Sleet showers", "🌨️"], heavysleetshowers: ["Heavy sleet showers", "🌨️"],
        lightsleet: ["Light sleet", "🌨️"], sleet: ["Sleet", "🌨️"], heavysleet: ["Heavy sleet", "🌨️"],
        lightsnowshowers: ["Light snow showers", "🌨️"], snowshowers: ["Snow showers", "🌨️"], heavysnowshowers: ["Heavy snow showers", "❄️"],
        lightsnow: ["Light snow", "🌨️"], snow: ["Snow", "❄️"], heavysnow: ["Heavy snow", "❄️"]
    };

    function symbol(code) {
        if (!code) return { label: "–", icon: "" };
        const night = /_night$/.test(code);
        const base = code.replace(/_(day|night|polartwilight)$/, "");
        const thunder = /andthunder$/.test(base);
        const s = SYMBOLS[base.replace(/andthunder$/, "")];
        if (!s) return { label: code, icon: "🌡️" };
        return { label: s[0] + (thunder ? " and thunder" : ""), icon: thunder ? "⛈️" : (night && s[2] ? s[2] : s[1]) };
    }

    const round = (x, n) => Math.round(x * Math.pow(10, n)) / Math.pow(10, n);

    function key(lat, lon) {
        return CACHE + round(lat, 2) + "," + round(lon, 2);
    }

    async function fetchForecast(lat, lon) {
        const k = key(lat, lon);
        try {
            const c = JSON.parse(localStorage.getItem(k) || "null");
            if (c && c.until > Date.now()) return c.data;
        } catch (e) { /* storage blocked */ }
        const url = API + "?lat=" + round(lat, 2) + "&lon=" + round(lon, 2);
        const r = await fetch(url, { referrerPolicy: "strict-origin-when-cross-origin" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const data = await r.json();
        const exp = Date.parse(r.headers.get("Expires") || "");
        const until = Math.max(Date.now() + MIN_CACHE, isNaN(exp) ? 0 : exp);
        try {
            // keep only a few places cached
            Object.keys(localStorage).filter(x => x.startsWith(CACHE) && x !== k).slice(5).forEach(x => localStorage.removeItem(x));
            localStorage.setItem(k, JSON.stringify({ until, data }));
        } catch (e) { /* storage full or blocked */ }
        return data;
    }

    /* Turns the MET Norway timeseries into: now, next 24 hours, and daily summaries in `zone` */
    function summarise(data, zone, now = new Date()) {
        const ts = (data && data.properties && data.properties.timeseries) || [];
        const rows = ts.map(t => ({ at: new Date(t.time), d: t.data })).filter(x => x.d && x.d.instant);
        const cur = rows.filter(x => x.at <= now).pop() || rows[0];
        if (!cur) return null;
        const det = cur.d.instant.details;
        const n1 = cur.d.next_1_hours, n6 = cur.d.next_6_hours;
        const current = {
            at: cur.at, temp: det.air_temperature, wind: det.wind_speed, windDir: det.wind_from_direction,
            humidity: det.relative_humidity, pressure: det.air_pressure_at_sea_level, cloud: det.cloud_area_fraction,
            symbol: symbol((n1 || n6 || {}).summary && (n1 || n6).summary.symbol_code),
            rain: n1 && n1.details ? n1.details.precipitation_amount : null
        };
        const hourly = rows.filter(x => x.at > now - 3600000 && x.d.next_1_hours).slice(0, 24).map(x => ({
            at: x.at, temp: x.d.instant.details.air_temperature, wind: x.d.instant.details.wind_speed,
            rain: x.d.next_1_hours.details ? x.d.next_1_hours.details.precipitation_amount : 0,
            symbol: symbol(x.d.next_1_hours.summary.symbol_code)
        }));
        const dayKey = d => UTL.dtf({ timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
        const hourIn = d => +UTL.dtf({ timeZone: zone, hour: "2-digit", hourCycle: "h23" }).format(d) % 24;
        const days = new Map();
        let coveredUntil = 0;
        rows.forEach(x => {
            const k = dayKey(x.at);
            if (!days.has(k)) days.set(k, { key: k, date: x.at, min: Infinity, max: -Infinity, rain: 0, symbol: null, symbolScore: 99 });
            const day = days.get(k), t = x.d.instant.details.air_temperature;
            day.min = Math.min(day.min, t); day.max = Math.max(day.max, t);
            const t0 = x.at.getTime();
            if (x.d.next_1_hours && t0 >= coveredUntil) {
                day.rain += (x.d.next_1_hours.details || {}).precipitation_amount || 0; coveredUntil = t0 + 3600000;
            } else if (x.d.next_6_hours && t0 >= coveredUntil) {
                day.rain += (x.d.next_6_hours.details || {}).precipitation_amount || 0; coveredUntil = t0 + 6 * 3600000;
            }
            const sc = (x.d.next_6_hours || x.d.next_1_hours || {}).summary;
            const score = Math.abs(hourIn(x.at) - 12); // the forecast closest to midday describes the day
            if (sc && score < day.symbolScore) { day.symbol = symbol(sc.symbol_code); day.symbolScore = score; }
        });
        const daily = Array.from(days.values()).filter(d => isFinite(d.min)).slice(0, 8);
        return { current, hourly, daily, updated: data.properties.meta && data.properties.meta.updated_at };
    }

    const toF = c => c * 9 / 5 + 32;

    function temp(c, unit) {
        if (c === null || c === undefined || isNaN(c)) return "–";
        return Math.round(unit === "F" ? toF(c) : c) + "°" + unit;
    }

    function compass(deg) {
        if (deg === undefined || deg === null) return "";
        return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
    }

    return { fetchForecast, summarise, symbol, temp, compass, toF };

})();

/* ---------- page ---------- */
(function () {

    const main = typeof document !== "undefined" && document.querySelector("[data-weather]");
    if (!main) return;
    const W = UTL_WEATHER, C = UTL_CITIES;
    const el = id => document.getElementById(id);
    const KEY = "utl.weather.place", UNIT = "utl-temp-unit";
    const withCoords = C.cities.filter(c => c.ll && c.slug !== "utc");
    let place, unit = "C", last = null, ticket = 0;
    try { unit = localStorage.getItem(UNIT) === "F" ? "F" : "C"; } catch (e) { /* default */ }

    const cityPlace = c => ({ slug: c.slug, name: c.name + (c.country && c.name.indexOf(c.country) !== 0 ? ", " + c.country : ""), zone: c.zone, lat: c.ll[0], lng: c.ll[1] });

    function pick() {
        const q = new URLSearchParams(location.search).get("city");
        const byQ = q && withCoords.find(c => c.slug === q);
        if (byQ) return cityPlace(byQ);
        try {
            const s = JSON.parse(localStorage.getItem(KEY) || "null");
            if (s && s.slug === "here" && isFinite(s.lat)) return s;
            const c = s && withCoords.find(x => x.slug === s.slug);
            if (c) return cityPlace(c);
        } catch (e) { /* storage blocked */ }
        const c = withCoords.find(x => x.zone === UTL.userTimeZone()) || withCoords.find(x => x.slug === "london");
        return cityPlace(c);
    }

    function fill() {
        const sel = el("wxCity");
        const here = document.createElement("option");
        here.value = "here"; here.textContent = "My location"; here.hidden = place.slug !== "here";
        sel.appendChild(here);
        withCoords.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
            const o = document.createElement("option");
            o.value = c.slug;
            o.textContent = cityPlace(c).name;
            sel.appendChild(o);
        });
        sel.value = place.slug;
    }

    function hhmm(d) { return UTL.timeString(d, place.zone, UTL.getFormat(), false); }

    function draw() {
        if (!last) return;
        const s = last, c = s.current;
        el("wxIcon").textContent = c.symbol.icon;
        el("wxTemp").textContent = W.temp(c.temp, unit);
        el("wxLabel").textContent = c.symbol.label;
        el("wxWind").textContent = c.wind === undefined ? "–" : Math.round(c.wind * 3.6) + " km/h " + W.compass(c.windDir);
        el("wxHum").textContent = c.humidity === undefined ? "–" : Math.round(c.humidity) + "%";
        el("wxRain").textContent = c.rain === null ? "–" : c.rain + " mm";
        el("wxPress").textContent = c.pressure === undefined ? "–" : Math.round(c.pressure) + " hPa";
        el("wxUpdated").textContent = s.updated ? "Forecast updated " + UTL.dtf({ timeZone: place.zone, day: "numeric", month: "short" }).format(new Date(s.updated)) + ", " + hhmm(new Date(s.updated)) + " local time" : "";
        const hb = el("wxHours");
        hb.textContent = "";
        s.hourly.forEach(h => {
            const tr = document.createElement("tr");
            [hhmm(h.at), h.symbol.icon + " " + h.symbol.label, W.temp(h.temp, unit), h.rain + " mm", Math.round(h.wind * 3.6) + " km/h"]
                .forEach((v, i) => { const td = document.createElement("td"); td.textContent = v; if (i === 0) td.className = "zone"; tr.appendChild(td); });
            hb.appendChild(tr);
        });
        const db = el("wxDays");
        db.textContent = "";
        s.daily.forEach(d => {
            const tr = document.createElement("tr");
            [UTL.dtf({ timeZone: place.zone, weekday: "short", day: "numeric", month: "short" }).format(d.date),
             d.symbol ? d.symbol.icon + " " + d.symbol.label : "–", W.temp(d.max, unit), W.temp(d.min, unit), Math.round(d.rain * 10) / 10 + " mm"]
                .forEach((v, i) => { const td = document.createElement("td"); td.textContent = v; if (i === 0) td.className = "zone"; tr.appendChild(td); });
            db.appendChild(tr);
        });
        el("wxC").classList.toggle("active", unit === "C");
        el("wxF").classList.toggle("active", unit === "F");
    }

    async function load() {
        const mine = ++ticket;
        el("wxWhere").textContent = place.name + (place.slug === "here" ? " (" + place.lat.toFixed(2) + ", " + place.lng.toFixed(2) + ")" : "") +
            " · local time " + UTL.timeString(new Date(), place.zone, UTL.getFormat(), false) + " (" + UTL.zoneName(place.zone, "short") + ")";
        el("wxStatus").textContent = "Loading the forecast…";
        el("wxBody").hidden = true;
        try {
            const data = await W.fetchForecast(place.lat, place.lng);
            if (mine !== ticket) return;
            last = W.summarise(data, place.zone);
            if (!last) throw new Error("empty");
            el("wxStatus").textContent = "";
            el("wxBody").hidden = false;
            draw();
        } catch (e) {
            if (mine !== ticket) return;
            el("wxStatus").textContent = "The weather service couldn't be reached right now. Please check your connection and try again in a few minutes.";
        }
        const url = new URL(location.href);
        if (place.slug !== "here") url.searchParams.set("city", place.slug); else url.searchParams.delete("city");
        history.replaceState(null, "", url.pathname + url.search);
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(place.slug === "here" ? place : { slug: place.slug })); } catch (e) { /* blocked */ }
    }

    place = pick();
    fill();
    el("wxCity").addEventListener("change", e => {
        const c = withCoords.find(x => x.slug === e.target.value);
        if (!c) return;
        place = cityPlace(c);
        el("wxCity").querySelector('option[value="here"]').hidden = true;
        save(); load();
    });
    el("wxHere").addEventListener("click", () => {
        if (!navigator.geolocation) { el("wxStatus").textContent = "Your browser can't share your location. Pick a city instead."; return; }
        el("wxStatus").textContent = "Finding your location…";
        navigator.geolocation.getCurrentPosition(pos => {
            place = { slug: "here", name: "My location", zone: UTL.userTimeZone(), lat: Math.round(pos.coords.latitude * 100) / 100, lng: Math.round(pos.coords.longitude * 100) / 100 };
            const o = el("wxCity").querySelector('option[value="here"]');
            o.hidden = false; el("wxCity").value = "here";
            save(); load();
        }, () => { el("wxStatus").textContent = "Location wasn't shared. Pick a city instead."; }, { timeout: 15000, maximumAge: 600000 });
    });
    const setUnit = u => { unit = u; try { localStorage.setItem(UNIT, u); } catch (e) { /* blocked */ } draw(); };
    el("wxC").addEventListener("click", () => setUnit("C"));
    el("wxF").addEventListener("click", () => setUnit("F"));
    load();

})();
