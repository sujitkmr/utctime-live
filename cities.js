/* =========================
   CITY LIST shared by the Meeting Planner and World Time Converter (v1.15.0)
   slug, name, country, IANA zone. Slugs match the city-to-city pages
   (e.g. india-to-london.html) where one exists (pair: true).
========================= */

const UTL_CITIES = (function () {

    const list = [
        // [slug, name, country, zone, has city-to-city pages, ISO country code for the flag]
        ["auckland", "Auckland", "New Zealand", "Pacific/Auckland", 1, "NZ"],
        ["sydney", "Sydney", "Australia", "Australia/Sydney", 1, "AU"],
        ["melbourne", "Melbourne", "Australia", "Australia/Melbourne", 1, "AU"],
        ["brisbane", "Brisbane", "Australia", "Australia/Brisbane", 0, "AU"],
        ["perth", "Perth", "Australia", "Australia/Perth", 0, "AU"],
        ["tokyo", "Tokyo", "Japan", "Asia/Tokyo", 1, "JP"],
        ["seoul", "Seoul", "South Korea", "Asia/Seoul", 1, "KR"],
        ["beijing", "Beijing", "China", "Asia/Shanghai", 1, "CN"],
        ["hong-kong", "Hong Kong", "China", "Asia/Hong_Kong", 1, "CN"],
        ["taipei", "Taipei", "Taiwan", "Asia/Taipei", 0, "TW"],
        ["manila", "Manila", "Philippines", "Asia/Manila", 1, "PH"],
        ["singapore", "Singapore", "Singapore", "Asia/Singapore", 1, "SG"],
        ["kuala-lumpur", "Kuala Lumpur", "Malaysia", "Asia/Kuala_Lumpur", 1, "MY"],
        ["jakarta", "Jakarta", "Indonesia", "Asia/Jakarta", 1, "ID"],
        ["bangkok", "Bangkok", "Thailand", "Asia/Bangkok", 1, "TH"],
        ["ho-chi-minh", "Ho Chi Minh City", "Vietnam", "Asia/Ho_Chi_Minh", 0, "VN"],
        ["bangladesh", "Dhaka", "Bangladesh", "Asia/Dhaka", 1, "BD"],
        ["nepal", "Kathmandu", "Nepal", "Asia/Kathmandu", 1, "NP"],
        ["india", "India (New Delhi)", "India", "Asia/Kolkata", 1, "IN"],
        ["bengaluru", "Bengaluru", "India", "Asia/Kolkata", 0, "IN"],
        ["mumbai", "Mumbai", "India", "Asia/Kolkata", 0, "IN"],
        ["sri-lanka", "Colombo", "Sri Lanka", "Asia/Colombo", 1, "LK"],
        ["pakistan", "Karachi", "Pakistan", "Asia/Karachi", 1, "PK"],
        ["dubai", "Dubai", "UAE", "Asia/Dubai", 1, "AE"],
        ["doha", "Doha", "Qatar", "Asia/Qatar", 0, "QA"],
        ["riyadh", "Riyadh", "Saudi Arabia", "Asia/Riyadh", 1, "SA"],
        ["tehran", "Tehran", "Iran", "Asia/Tehran", 0, "IR"],
        ["moscow", "Moscow", "Russia", "Europe/Moscow", 1, "RU"],
        ["istanbul", "Istanbul", "Turkey", "Europe/Istanbul", 1, "TR"],
        ["nairobi", "Nairobi", "Kenya", "Africa/Nairobi", 1, "KE"],
        ["cairo", "Cairo", "Egypt", "Africa/Cairo", 1, "EG"],
        ["johannesburg", "Johannesburg", "South Africa", "Africa/Johannesburg", 1, "ZA"],
        ["athens", "Athens", "Greece", "Europe/Athens", 0, "GR"],
        ["berlin", "Berlin", "Germany", "Europe/Berlin", 1, "DE"],
        ["paris", "Paris", "France", "Europe/Paris", 1, "FR"],
        ["amsterdam", "Amsterdam", "Netherlands", "Europe/Amsterdam", 0, "NL"],
        ["madrid", "Madrid", "Spain", "Europe/Madrid", 0, "ES"],
        ["rome", "Rome", "Italy", "Europe/Rome", 0, "IT"],
        ["zurich", "Zurich", "Switzerland", "Europe/Zurich", 0, "CH"],
        ["lagos", "Lagos", "Nigeria", "Africa/Lagos", 1, "NG"],
        ["london", "London", "United Kingdom", "Europe/London", 1, "GB"],
        ["dublin", "Dublin", "Ireland", "Europe/Dublin", 0, "IE"],
        ["lisbon", "Lisbon", "Portugal", "Europe/Lisbon", 0, "PT"],
        ["utc", "UTC", "Coordinated Universal Time", "UTC", 0, ""],
        ["sao-paulo", "Sao Paulo", "Brazil", "America/Sao_Paulo", 1, "BR"],
        ["buenos-aires", "Buenos Aires", "Argentina", "America/Argentina/Buenos_Aires", 0, "AR"],
        ["new-york", "New York", "USA (Eastern)", "America/New_York", 1, "US"],
        ["toronto", "Toronto", "Canada", "America/Toronto", 1, "CA"],
        ["bogota", "Bogota", "Colombia", "America/Bogota", 0, "CO"],
        ["chicago", "Chicago", "USA (Central)", "America/Chicago", 1, "US"],
        ["dallas", "Dallas", "USA (Central)", "America/Chicago", 0, "US"],
        ["mexico-city", "Mexico City", "Mexico", "America/Mexico_City", 1, "MX"],
        ["denver", "Denver", "USA (Mountain)", "America/Denver", 1, "US"],
        ["phoenix", "Phoenix", "USA (Arizona)", "America/Phoenix", 0, "US"],
        ["los-angeles", "Los Angeles", "USA (Pacific)", "America/Los_Angeles", 1, "US"],
        ["san-francisco", "San Francisco", "USA (Pacific)", "America/Los_Angeles", 0, "US"],
        ["seattle", "Seattle", "USA (Pacific)", "America/Los_Angeles", 0, "US"],
        ["vancouver", "Vancouver", "Canada", "America/Vancouver", 1, "CA"],
        ["anchorage", "Anchorage", "USA (Alaska)", "America/Anchorage", 0, "US"],
        ["honolulu", "Honolulu", "USA (Hawaii)", "Pacific/Honolulu", 0, "US"],
        // v1.17.0: more cities for the World Time Converter search (no city-to-city pages)
        ["wellington", "Wellington", "New Zealand", "Pacific/Auckland", 0, "NZ"],
        ["fiji", "Suva", "Fiji", "Pacific/Fiji", 0, "FJ"],
        ["adelaide", "Adelaide", "Australia", "Australia/Adelaide", 0, "AU"],
        ["darwin", "Darwin", "Australia", "Australia/Darwin", 0, "AU"],
        ["canberra", "Canberra", "Australia", "Australia/Sydney", 0, "AU"],
        ["guam", "Guam", "Guam (USA)", "Pacific/Guam", 0, "GU"],
        ["osaka", "Osaka", "Japan", "Asia/Tokyo", 0, "JP"],
        ["busan", "Busan", "South Korea", "Asia/Seoul", 0, "KR"],
        ["shanghai", "Shanghai", "China", "Asia/Shanghai", 0, "CN"],
        ["shenzhen", "Shenzhen", "China", "Asia/Shanghai", 0, "CN"],
        ["macau", "Macau", "China", "Asia/Macau", 0, "MO"],
        ["ulaanbaatar", "Ulaanbaatar", "Mongolia", "Asia/Ulaanbaatar", 0, "MN"],
        ["cebu", "Cebu", "Philippines", "Asia/Manila", 0, "PH"],
        ["bali", "Bali (Denpasar)", "Indonesia", "Asia/Makassar", 0, "ID"],
        ["hanoi", "Hanoi", "Vietnam", "Asia/Bangkok", 0, "VN"],
        ["phnom-penh", "Phnom Penh", "Cambodia", "Asia/Phnom_Penh", 0, "KH"],
        ["yangon", "Yangon", "Myanmar", "Asia/Yangon", 0, "MM"],
        ["chennai", "Chennai", "India", "Asia/Kolkata", 0, "IN"],
        ["hyderabad", "Hyderabad", "India", "Asia/Kolkata", 0, "IN"],
        ["kolkata", "Kolkata", "India", "Asia/Kolkata", 0, "IN"],
        ["pune", "Pune", "India", "Asia/Kolkata", 0, "IN"],
        ["ahmedabad", "Ahmedabad", "India", "Asia/Kolkata", 0, "IN"],
        ["thimphu", "Thimphu", "Bhutan", "Asia/Thimphu", 0, "BT"],
        ["male", "Male", "Maldives", "Indian/Maldives", 0, "MV"],
        ["lahore", "Lahore", "Pakistan", "Asia/Karachi", 0, "PK"],
        ["islamabad", "Islamabad", "Pakistan", "Asia/Karachi", 0, "PK"],
        ["kabul", "Kabul", "Afghanistan", "Asia/Kabul", 0, "AF"],
        ["tashkent", "Tashkent", "Uzbekistan", "Asia/Tashkent", 0, "UZ"],
        ["almaty", "Almaty", "Kazakhstan", "Asia/Almaty", 0, "KZ"],
        ["abu-dhabi", "Abu Dhabi", "UAE", "Asia/Dubai", 0, "AE"],
        ["muscat", "Muscat", "Oman", "Asia/Muscat", 0, "OM"],
        ["kuwait", "Kuwait City", "Kuwait", "Asia/Kuwait", 0, "KW"],
        ["bahrain", "Manama", "Bahrain", "Asia/Bahrain", 0, "BH"],
        ["jeddah", "Jeddah", "Saudi Arabia", "Asia/Riyadh", 0, "SA"],
        ["baghdad", "Baghdad", "Iraq", "Asia/Baghdad", 0, "IQ"],
        ["baku", "Baku", "Azerbaijan", "Asia/Baku", 0, "AZ"],
        ["tbilisi", "Tbilisi", "Georgia", "Asia/Tbilisi", 0, "GE"],
        ["yerevan", "Yerevan", "Armenia", "Asia/Yerevan", 0, "AM"],
        ["jerusalem", "Jerusalem", "Israel", "Asia/Jerusalem", 0, "IL"],
        ["tel-aviv", "Tel Aviv", "Israel", "Asia/Jerusalem", 0, "IL"],
        ["amman", "Amman", "Jordan", "Asia/Amman", 0, "JO"],
        ["beirut", "Beirut", "Lebanon", "Asia/Beirut", 0, "LB"],
        ["kyiv", "Kyiv", "Ukraine", "Europe/Kyiv", 0, "UA"],
        ["helsinki", "Helsinki", "Finland", "Europe/Helsinki", 0, "FI"],
        ["bucharest", "Bucharest", "Romania", "Europe/Bucharest", 0, "RO"],
        ["sofia", "Sofia", "Bulgaria", "Europe/Sofia", 0, "BG"],
        ["warsaw", "Warsaw", "Poland", "Europe/Warsaw", 0, "PL"],
        ["prague", "Prague", "Czechia", "Europe/Prague", 0, "CZ"],
        ["vienna", "Vienna", "Austria", "Europe/Vienna", 0, "AT"],
        ["budapest", "Budapest", "Hungary", "Europe/Budapest", 0, "HU"],
        ["stockholm", "Stockholm", "Sweden", "Europe/Stockholm", 0, "SE"],
        ["oslo", "Oslo", "Norway", "Europe/Oslo", 0, "NO"],
        ["copenhagen", "Copenhagen", "Denmark", "Europe/Copenhagen", 0, "DK"],
        ["brussels", "Brussels", "Belgium", "Europe/Brussels", 0, "BE"],
        ["frankfurt", "Frankfurt", "Germany", "Europe/Berlin", 0, "DE"],
        ["munich", "Munich", "Germany", "Europe/Berlin", 0, "DE"],
        ["milan", "Milan", "Italy", "Europe/Rome", 0, "IT"],
        ["barcelona", "Barcelona", "Spain", "Europe/Madrid", 0, "ES"],
        ["geneva", "Geneva", "Switzerland", "Europe/Zurich", 0, "CH"],
        ["manchester", "Manchester", "United Kingdom", "Europe/London", 0, "GB"],
        ["edinburgh", "Edinburgh", "United Kingdom", "Europe/London", 0, "GB"],
        ["reykjavik", "Reykjavik", "Iceland", "Atlantic/Reykjavik", 0, "IS"],
        ["casablanca", "Casablanca", "Morocco", "Africa/Casablanca", 0, "MA"],
        ["accra", "Accra", "Ghana", "Africa/Accra", 0, "GH"],
        ["addis-ababa", "Addis Ababa", "Ethiopia", "Africa/Addis_Ababa", 0, "ET"],
        ["dar-es-salaam", "Dar es Salaam", "Tanzania", "Africa/Dar_es_Salaam", 0, "TZ"],
        ["kampala", "Kampala", "Uganda", "Africa/Kampala", 0, "UG"],
        ["kinshasa", "Kinshasa", "DR Congo", "Africa/Kinshasa", 0, "CD"],
        ["cape-town", "Cape Town", "South Africa", "Africa/Johannesburg", 0, "ZA"],
        ["mauritius", "Port Louis", "Mauritius", "Indian/Mauritius", 0, "MU"],
        ["azores", "Azores", "Portugal", "Atlantic/Azores", 0, "PT"],
        ["rio-de-janeiro", "Rio de Janeiro", "Brazil", "America/Sao_Paulo", 0, "BR"],
        ["santiago", "Santiago", "Chile", "America/Santiago", 0, "CL"],
        ["lima", "Lima", "Peru", "America/Lima", 0, "PE"],
        ["caracas", "Caracas", "Venezuela", "America/Caracas", 0, "VE"],
        ["halifax", "Halifax", "Canada", "America/Halifax", 0, "CA"],
        ["st-johns", "St. John's", "Canada", "America/St_Johns", 0, "CA"],
        ["montreal", "Montreal", "Canada", "America/Toronto", 0, "CA"],
        ["boston", "Boston", "USA (Eastern)", "America/New_York", 0, "US"],
        ["washington-dc", "Washington, D.C.", "USA (Eastern)", "America/New_York", 0, "US"],
        ["miami", "Miami", "USA (Eastern)", "America/New_York", 0, "US"],
        ["atlanta", "Atlanta", "USA (Eastern)", "America/New_York", 0, "US"],
        ["houston", "Houston", "USA (Central)", "America/Chicago", 0, "US"],
        ["austin", "Austin", "USA (Central)", "America/Chicago", 0, "US"],
        ["winnipeg", "Winnipeg", "Canada", "America/Winnipeg", 0, "CA"],
        ["calgary", "Calgary", "Canada", "America/Edmonton", 0, "CA"],
        ["salt-lake-city", "Salt Lake City", "USA (Mountain)", "America/Denver", 0, "US"],
        ["las-vegas", "Las Vegas", "USA (Pacific)", "America/Los_Angeles", 0, "US"],
        ["san-diego", "San Diego", "USA (Pacific)", "America/Los_Angeles", 0, "US"],
        ["guadalajara", "Guadalajara", "Mexico", "America/Mexico_City", 0, "MX"],
        ["panama", "Panama City", "Panama", "America/Panama", 0, "PA"],
        ["san-jose-cr", "San Jose", "Costa Rica", "America/Costa_Rica", 0, "CR"],
        ["havana", "Havana", "Cuba", "America/Havana", 0, "CU"],
        ["santo-domingo", "Santo Domingo", "Dominican Republic", "America/Santo_Domingo", 0, "DO"],
        ["puerto-rico", "San Juan", "Puerto Rico (USA)", "America/Puerto_Rico", 0, "PR"],
        ["jamaica", "Kingston", "Jamaica", "America/Jamaica", 0, "JM"],
        ["tahiti", "Tahiti", "French Polynesia", "Pacific/Tahiti", 0, "PF"],
        ["samoa", "Apia", "Samoa", "Pacific/Apia", 0, "WS"]
    ];

    const cities = list.map(([slug, name, country, zone, pair, cc]) => ({ slug, name, country, zone, pair: !!pair, cc: cc || "" }));
    const bySlug = new Map(cities.map(c => [c.slug, c]));

    /* City for a time zone (the visitor's own zone), or a made-up entry for zones not in the list */
    function forZone(zone) {
        const c = cities.find(x => x.zone === zone);
        if (c) return c;
        const name = zone.split("/").pop().replace(/_/g, " ");
        return { slug: "tz-" + zone.replace(/\//g, "~"), name, country: zone, zone, pair: false, cc: "" };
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
