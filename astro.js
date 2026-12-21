/* =========================
   SUN AND MOON CALCULATIONS (v1.20.0)
   Sunrise, sunset, twilight, golden hour, moonrise, moonset and moon phase
   for any place and date, worked out in the browser. No outside service.

   Formulas are the standard low-precision ones from Jean Meeus'
   "Astronomical Algorithms" and the astronomy.ru approximations (also used by
   the BSD-licensed SunCalc library). Accurate to about a minute for sun times
   and a few minutes for moon times, away from the poles.
   Tested in tests/astro.unit.test.js against independent results.
========================= */

const UTL_ASTRO = (function () {

    const PI = Math.PI, rad = PI / 180, DAY = 86400000, J1970 = 2440588, J2000 = 2451545;
    const e = rad * 23.4397; // obliquity of the Earth

    const toJulian = date => date.valueOf() / DAY - 0.5 + J1970;
    const fromJulian = j => new Date((j + 0.5 - J1970) * DAY);
    const toDays = date => toJulian(date) - J2000;

    const rightAscension = (l, b) => Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
    const declination = (l, b) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
    const altitude = (H, phi, dec) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    const siderealTime = (d, lw) => rad * (280.16 + 360.9856235 * d) - lw;

    function refraction(h) {
        if (h < 0) h = 0;
        return 0.0002967 / Math.tan(h + 0.00312536 / (h + 0.08901179));
    }

    /* ---------- SUN ---------- */

    const solarMeanAnomaly = d => rad * (357.5291 + 0.98560028 * d);

    function eclipticLongitude(M) {
        const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
        return M + C + rad * 102.9372 + PI;
    }

    /* Sun longitude measured from the equinox of the date (adds precession since 2000) */
    const sunLongitude = d => eclipticLongitude(solarMeanAnomaly(d)) + rad * 1.397 * d / 36525;

    function sunCoords(d) {
        const L = sunLongitude(d);
        return { dec: declination(L, 0), ra: rightAscension(L, 0) };
    }

    function sunAltitude(date, lat, lng) {
        const lw = rad * -lng, phi = rad * lat, d = toDays(date), c = sunCoords(d);
        return altitude(siderealTime(d, lw) - c.ra, phi, c.dec) / rad;
    }

    const J0 = 0.0009;
    const julianCycle = (d, lw) => Math.round(d - J0 - lw / (2 * PI));
    const approxTransit = (Ht, lw, n) => J0 + (Ht + lw) / (2 * PI) + n;
    const solarTransitJ = (ds, M, L) => J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    const hourAngle = (h, phi, d) => Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d)));

    /* Sun altitudes (degrees) that name each moment */
    const ANGLES = {
        sunrise: -0.833,        // top of the sun on the horizon, with refraction
        civil: -6,              // civil twilight (dawn / dusk)
        nautical: -12,
        astronomical: -18,
        blue: -4,               // blue hour: sun between -6 and -4 degrees
        golden: 6               // golden hour: sun below 6 degrees
    };

    /* Sun times for the solar day around `noonish` (an instant near local noon).
       Each pair is { rise, set } as Dates, or null if the sun never crosses that angle. */
    function sunTimes(noonish, lat, lng) {
        const lw = rad * -lng, phi = rad * lat, d = toDays(noonish);
        const n = julianCycle(d, lw), ds = approxTransit(0, lw, n);
        const M = solarMeanAnomaly(ds), L = eclipticLongitude(M), dec = declination(L, 0);
        const Jnoon = solarTransitJ(ds, M, L);
        const out = { noon: fromJulian(Jnoon), declination: dec / rad };
        for (const [name, deg] of Object.entries(ANGLES)) {
            const w = hourAngle(deg * rad, phi, dec);
            if (isNaN(w)) {
                out[name] = null;
            } else {
                const Jset = solarTransitJ(approxTransit(w, lw, n), M, L);
                out[name] = { rise: fromJulian(Jnoon - (Jset - Jnoon)), set: fromJulian(Jset) };
            }
        }
        // Whole day above or below the horizon (polar day or night)
        out.polar = out.sunrise ? null : (altitude(0, phi, dec) > ANGLES.sunrise * rad ? "day" : "night");
        out.dayLength = out.sunrise ? out.sunrise.set - out.sunrise.rise : (out.polar === "day" ? DAY : 0);
        return out;
    }

    /* ---------- MOON ---------- */

    /* Moon position with the largest periodic terms from Meeus, chapter 47 */
    function moonCoords(d) {
        const D = rad * (297.8502 + 12.190749 * d), Ms = rad * (357.5291 + 0.98560028 * d);
        const M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.229350 * d);
        const L = rad * (218.316 + 13.176396 * d);
        const l = L + rad * (6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) +
            0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F) +
            0.0588 * Math.sin(2 * D - 2 * M) + 0.0572 * Math.sin(2 * D - Ms - M) + 0.0533 * Math.sin(2 * D + M) +
            0.0458 * Math.sin(2 * D - Ms) + 0.041 * Math.sin(M - Ms) - 0.0347 * Math.sin(D) - 0.0305 * Math.sin(Ms + M));
        const b = rad * (5.128 * Math.sin(F) + 0.281 * Math.sin(M + F) + 0.278 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F));
        const dt = 385001 - 20905 * Math.cos(M) - 3699 * Math.cos(2 * D - M) - 2956 * Math.cos(2 * D) - 570 * Math.cos(2 * M);
        return { ra: rightAscension(l, b), dec: declination(l, b), dist: dt, lon: l };
    }

    /* Moon's age as a fraction of the cycle, from the gap in ecliptic longitude
       between moon and sun: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter */
    function moonPhaseAngle(date) {
        const d = toDays(date);
        let x = (moonCoords(d).lon - sunLongitude(d)) / (2 * PI);
        return x - Math.floor(x);
    }

    /* Geometric altitude (radians) and the altitude at which the moon's upper
       edge touches the horizon (Meeus: 0.7275 x parallax - 0.5667 degrees) */
    function moonAlt(date, lat, lng) {
        const lw = rad * -lng, phi = rad * lat, d = toDays(date), c = moonCoords(d);
        const h = altitude(siderealTime(d, lw) - c.ra, phi, c.dec);
        const parallax = Math.asin(6378.14 / c.dist);
        return h - (0.7275 * parallax - 0.5667 * rad);
    }

    function moonAltitude(date, lat, lng) {
        const lw = rad * -lng, phi = rad * lat, d = toDays(date), c = moonCoords(d);
        const h = altitude(siderealTime(d, lw) - c.ra, phi, c.dec);
        return (h + refraction(h)) / rad;
    }

    /* Fraction lit (0-1) and phase (0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter) */
    function moonIllumination(date) {
        const d = toDays(date), s = sunCoords(d), m = moonCoords(d), sdist = 149598000;
        const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
        const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
        const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra),
            Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
        return { fraction: (1 + Math.cos(inc)) / 2, phase: moonPhaseAngle(date), distance: m.dist };
    }

    const PHASES = [
        [0.0333, "New Moon", "🌑"], [0.2167, "Waxing Crescent", "🌒"], [0.2833, "First Quarter", "🌓"],
        [0.4667, "Waxing Gibbous", "🌔"], [0.5333, "Full Moon", "🌕"], [0.7167, "Waning Gibbous", "🌖"],
        [0.7833, "Last Quarter", "🌗"], [0.9667, "Waning Crescent", "🌘"], [1.0001, "New Moon", "🌑"]
    ];

    function phaseName(phase) {
        const p = PHASES.find(x => phase < x[0]);
        return { name: p[1], icon: p[2] };
    }

    /* Moonrise and moonset in the 24 hours from `start` (local midnight as an instant).
       Hour-by-hour search with quadratic interpolation. */
    function moonTimes(start, lat, lng) {
        const t0 = start.getTime();
        const H = h => new Date(t0 + h * 3600000);
        let h0 = moonAlt(H(0), lat, lng), rise = null, set = null, ye = 0;
        for (let i = 1; i <= 24; i += 2) {
            const h1 = moonAlt(H(i), lat, lng), h2 = moonAlt(H(i + 1), lat, lng);
            const a = (h0 + h2) / 2 - h1, b = (h2 - h0) / 2, xe = -b / (2 * a);
            ye = (a * xe + b) * xe + h1;
            const d = b * b - 4 * a * h1;
            let roots = 0, x1 = 0, x2 = 0;
            if (d >= 0) {
                const dx = Math.sqrt(d) / (Math.abs(a) * 2);
                x1 = xe - dx; x2 = xe + dx;
                if (Math.abs(x1) <= 1) roots++;
                if (Math.abs(x2) <= 1) roots++;
                if (x1 < -1) x1 = x2;
            }
            if (roots === 1) {
                if (h0 < 0) rise = rise || i + x1; else set = set || i + x1;
            } else if (roots === 2) {
                rise = rise || i + (ye < 0 ? x2 : x1);
                set = set || i + (ye < 0 ? x1 : x2);
            }
            if (rise !== null && set !== null) break;
            h0 = h2;
        }
        const out = { rise: rise !== null && rise <= 24 ? H(rise) : null, set: set !== null && set <= 24 ? H(set) : null };
        if (!out.rise && !out.set) out.always = ye > 0 ? "up" : "down";
        return out;
    }

    /* Next time the moon reaches a phase (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter) */
    function nextPhase(from, target) {
        const step = 6 * 3600000;
        const dist = t => { let x = moonPhaseAngle(new Date(t)) - target; x -= Math.round(x); return x; };
        let t = from.getTime(), prev = dist(t);
        for (let i = 0; i < 4 * 31; i++) {
            const t2 = t + step, cur = dist(t2);
            if (prev < 0 && cur >= 0) {
                let a = t, b = t2;
                while (b - a > 60000) {
                    const m = (a + b) / 2;
                    if (dist(m) < 0) a = m; else b = m;
                }
                return new Date(b);
            }
            t = t2; prev = cur;
        }
        return null;
    }

    return { sunTimes, sunAltitude, moonTimes, moonAltitude, moonIllumination, phaseName, nextPhase, ANGLES };

})();
