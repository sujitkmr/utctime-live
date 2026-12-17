/* =========================
   CITY LIST shared by the Meeting Planner and World Time Converter (v1.15.0)
   slug, name, country, IANA zone. Slugs match the city-to-city pages
   (e.g. india-to-london.html) where one exists (pair: true).
========================= */

const UTL_CITIES = (function () {

    const list = [
        // [slug, name, country, zone, has city-to-city pages]
        ["auckland", "Auckland", "New Zealand", "Pacific/Auckland", 1],
        ["sydney", "Sydney", "Australia", "Australia/Sydney", 1],
        ["melbourne", "Melbourne", "Australia", "Australia/Melbourne", 1],
        ["brisbane", "Brisbane", "Australia", "Australia/Brisbane", 0],
        ["perth", "Perth", "Australia", "Australia/Perth", 0],
        ["tokyo", "Tokyo", "Japan", "Asia/Tokyo", 1],
        ["seoul", "Seoul", "South Korea", "Asia/Seoul", 1],
        ["beijing", "Beijing", "China", "Asia/Shanghai", 1],
        ["hong-kong", "Hong Kong", "China", "Asia/Hong_Kong", 1],
        ["taipei", "Taipei", "Taiwan", "Asia/Taipei", 0],
        ["manila", "Manila", "Philippines", "Asia/Manila", 1],
        ["singapore", "Singapore", "Singapore", "Asia/Singapore", 1],
        ["kuala-lumpur", "Kuala Lumpur", "Malaysia", "Asia/Kuala_Lumpur", 1],
        ["jakarta", "Jakarta", "Indonesia", "Asia/Jakarta", 1],
        ["bangkok", "Bangkok", "Thailand", "Asia/Bangkok", 1],
        ["ho-chi-minh", "Ho Chi Minh City", "Vietnam", "Asia/Ho_Chi_Minh", 0],
        ["bangladesh", "Dhaka", "Bangladesh", "Asia/Dhaka", 1],
        ["nepal", "Kathmandu", "Nepal", "Asia/Kathmandu", 1],
        ["india", "India (New Delhi)", "India", "Asia/Kolkata", 1],
        ["bengaluru", "Bengaluru", "India", "Asia/Kolkata", 0],
        ["mumbai", "Mumbai", "India", "Asia/Kolkata", 0],
        ["sri-lanka", "Colombo", "Sri Lanka", "Asia/Colombo", 1],
        ["pakistan", "Karachi", "Pakistan", "Asia/Karachi", 1],
        ["dubai", "Dubai", "UAE", "Asia/Dubai", 1],
        ["doha", "Doha", "Qatar", "Asia/Qatar", 0],
        ["riyadh", "Riyadh", "Saudi Arabia", "Asia/Riyadh", 1],
        ["tehran", "Tehran", "Iran", "Asia/Tehran", 0],
        ["moscow", "Moscow", "Russia", "Europe/Moscow", 1],
        ["istanbul", "Istanbul", "Turkey", "Europe/Istanbul", 1],
        ["nairobi", "Nairobi", "Kenya", "Africa/Nairobi", 1],
        ["cairo", "Cairo", "Egypt", "Africa/Cairo", 1],
        ["johannesburg", "Johannesburg", "South Africa", "Africa/Johannesburg", 1],
        ["athens", "Athens", "Greece", "Europe/Athens", 0],
        ["berlin", "Berlin", "Germany", "Europe/Berlin", 1],
        ["paris", "Paris", "France", "Europe/Paris", 1],
        ["amsterdam", "Amsterdam", "Netherlands", "Europe/Amsterdam", 0],
        ["madrid", "Madrid", "Spain", "Europe/Madrid", 0],
        ["rome", "Rome", "Italy", "Europe/Rome", 0],
        ["zurich", "Zurich", "Switzerland", "Europe/Zurich", 0],
        ["lagos", "Lagos", "Nigeria", "Africa/Lagos", 1],
        ["london", "London", "United Kingdom", "Europe/London", 1],
        ["dublin", "Dublin", "Ireland", "Europe/Dublin", 0],
        ["lisbon", "Lisbon", "Portugal", "Europe/Lisbon", 0],
        ["utc", "UTC", "Coordinated Universal Time", "UTC", 0],
        ["sao-paulo", "Sao Paulo", "Brazil", "America/Sao_Paulo", 1],
        ["buenos-aires", "Buenos Aires", "Argentina", "America/Argentina/Buenos_Aires", 0],
        ["new-york", "New York", "USA (Eastern)", "America/New_York", 1],
        ["toronto", "Toronto", "Canada", "America/Toronto", 1],
        ["bogota", "Bogota", "Colombia", "America/Bogota", 0],
        ["chicago", "Chicago", "USA (Central)", "America/Chicago", 1],
        ["dallas", "Dallas", "USA (Central)", "America/Chicago", 0],
        ["mexico-city", "Mexico City", "Mexico", "America/Mexico_City", 1],
        ["denver", "Denver", "USA (Mountain)", "America/Denver", 1],
        ["phoenix", "Phoenix", "USA (Arizona)", "America/Phoenix", 0],
        ["los-angeles", "Los Angeles", "USA (Pacific)", "America/Los_Angeles", 1],
        ["san-francisco", "San Francisco", "USA (Pacific)", "America/Los_Angeles", 0],
        ["seattle", "Seattle", "USA (Pacific)", "America/Los_Angeles", 0],
        ["vancouver", "Vancouver", "Canada", "America/Vancouver", 1],
        ["anchorage", "Anchorage", "USA (Alaska)", "America/Anchorage", 0],
        ["honolulu", "Honolulu", "USA (Hawaii)", "Pacific/Honolulu", 0]
    ];

    const cities = list.map(([slug, name, country, zone, pair]) => ({ slug, name, country, zone, pair: !!pair }));
    const bySlug = new Map(cities.map(c => [c.slug, c]));

    /* City for a time zone (the visitor's own zone), or a made-up entry for zones not in the list */
    function forZone(zone) {
        const c = cities.find(x => x.zone === zone);
        if (c) return c;
        const name = zone.split("/").pop().replace(/_/g, " ");
        return { slug: "tz-" + zone.replace(/\//g, "~"), name, country: zone, zone, pair: false };
    }

    function get(slug) {
        if (bySlug.has(slug)) return bySlug.get(slug);
        if (/^tz-/.test(slug)) {
            const zone = slug.slice(3).replace(/~/g, "/");
            try {
                new Intl.DateTimeFormat("en-US", { timeZone: zone });
                return forZone(zone);
            } catch (e) { return null; }
        }
        return null;
    }

    /* Fills a <select> with every city, A to Z */
    function fillSelect(sel, chosen) {
        const sorted = cities.slice().sort((a, b) => a.name.localeCompare(b.name));
        sel.innerHTML = "";
        sorted.forEach(c => {
            const o = document.createElement("option");
            o.value = c.slug;
            o.textContent = c.name + (c.country && c.name.indexOf(c.country) !== 0 ? ", " + c.country : "");
            if (c.slug === chosen) o.selected = true;
            sel.appendChild(o);
        });
    }

    /* "+5:30" style difference between two zones at an instant */
    function diffLabel(mins) {
        if (mins === 0) return "same time";
        const sign = mins > 0 ? "+" : "−";
        const a = Math.abs(mins), h = Math.floor(a / 60), m = a % 60;
        return sign + h + (m ? ":" + String(m).padStart(2, "0") : "") + "h";
    }

    /* Wall-clock parts of an instant in a zone */
    function parts(date, zone) {
        const p = {};
        UTL.dtf({ timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" })
            .formatToParts(date).forEach(x => { p[x.type] = x.value; });
        return { ymd: p.year + "-" + p.month + "-" + p.day, h: +p.hour % 24, m: +p.minute, wd: p.weekday };
    }

    return { cities, get, forZone, fillSelect, diffLabel, parts };

})();
