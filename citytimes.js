/* =========================
   CITY TO CITY TIME HUB (city-times.html)
   Searches every pair linked on the page. Runs on the Search button or Enter;
   emptying the box brings the normal lists back.
========================= */

(function () {

    const form = document.getElementById("pairSearch");
    if (!form) return;

    const input = document.getElementById("pairQuery");
    const results = document.getElementById("pairResults");
    const title = document.getElementById("pairResultsTitle");
    const list = document.getElementById("pairResultsList");
    const none = document.getElementById("pairNone");
    const all = document.getElementById("pairAll");

    // Other words people use for a place: country, main cities, time zone letters
    const ALSO = {
        "London": "uk united kingdom england britain gmt bst",
        "New York": "usa us united states america nyc est edt",
        "Los Angeles": "usa us united states america california la pst pdt",
        "Chicago": "usa us united states america cst cdt",
        "Denver": "usa us united states america mst mdt",
        "Toronto": "canada est edt",
        "Vancouver": "canada pst pdt",
        "India": "ist delhi mumbai bangalore bengaluru kolkata chennai hyderabad pune",
        "Dubai": "uae united arab emirates gst abu dhabi",
        "Singapore": "sgt",
        "Tokyo": "japan jst",
        "Sydney": "australia aest aedt",
        "Melbourne": "australia aest aedt",
        "Paris": "france cet cest",
        "Berlin": "germany cet cest",
        "Hong Kong": "hkt",
        "Moscow": "russia msk",
        "Johannesburg": "south africa sast",
        "Sao Paulo": "brazil brt",
        "Mexico City": "mexico cst",
        "Seoul": "south korea kst",
        "Bangkok": "thailand ict",
        "Pakistan": "pkt karachi lahore islamabad",
        "Bangladesh": "dhaka",
        "Nepal": "npt kathmandu",
        "Auckland": "new zealand nz nzst nzdt",
        "Riyadh": "saudi arabia ksa",
        "Manila": "philippines pht",
        "Jakarta": "indonesia wib",
        "Kuala Lumpur": "malaysia myt",
        "Beijing": "china shanghai",
        "Sri Lanka": "colombo",
        "Nairobi": "kenya eat",
        "Lagos": "nigeria wat",
        "Cairo": "egypt",
        "Istanbul": "turkey turkiye",
        "IST": "india",
        "PST": "california los angeles usa us pdt",
        "EST": "new york usa us edt",
        "CST": "chicago usa us cdt",
        "GMT": "london uk",
        "AEST": "sydney australia"
    };

    // "IST to PST time difference" means "IST to PST"
    const FILLER = ["time", "times", "zone", "zones", "difference", "converter"];

    const words = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+/g) || [];

    const place = name => ({ name: words(name), also: words(ALSO[name] || "") });

    // UTC pages are not in the lists on this page, but people search for them
    const pairs = [["utc-to-ist.html", "UTC to IST"], ["ist-to-utc.html", "IST to UTC"], ["utc-to-est.html", "UTC to EST"]]
        .concat(Array.from(all.querySelectorAll(".pair-list a"), a => [a.getAttribute("href"), a.textContent]))
        .map(([href, text]) => {
            const [from, to] = text.split(" to ").map(place);
            return { href, text, from, to };
        });

    // How well a typed word fits a place: its name, then its other words, then the start of either
    function fit(word, p) {
        if (p.name.includes(word)) return 4;
        if (p.also.includes(word)) return 3;
        if (p.name.some(w => w.startsWith(word))) return 2;
        return p.also.some(w => w.startsWith(word)) ? 1 : 0;
    }

    // Every word must fit one of the two places. Whole words beat word starts ("ist" is IST, not Istanbul)
    function score(typed, x) {
        let exact = true, total = 0;
        for (const word of typed) {
            const a = fit(word, x.from), b = fit(word, x.to), best = Math.max(a, b);
            if (!best) return null;
            if (best < 3) exact = false;
            total += best;
        }
        return { exact, total };
    }

    function rank(x, first, second) {
        const s = score(first.concat(second), x);
        if (!s) return null;
        // "india to london" (or just "india"): pairs that start there come first
        const starts = first.every(w => fit(w, x.from)) && second.every(w => fit(w, x.to));
        // two places typed: both ends must be used, so "london to india" never lists London to Nepal
        const back = first.every(w => fit(w, x.to)) && second.every(w => fit(w, x.from));
        if (second.length && !starts && !back) return null;
        // no "to" between them ("india london"): the order typed still decides which comes first
        const order = !second.length && fit(first[0], x.from) && fit(first[first.length - 1], x.to);
        return { x, exact: s.exact, points: s.total + (starts || order ? 0.5 : 0) };
    }

    function find(text) {
        const parts = text.toLowerCase().split(/\s+(?:to|and|vs|from)\s+|\s*[-–→,/]\s*/)
            .map(p => words(p).filter(w => !FILLER.includes(w))).filter(p => p.length);
        if (!parts.length) return [];
        const first = parts[0], second = parts.slice(1).flat();
        let hits = pairs.map(x => rank(x, first, second)).filter(Boolean);
        if (hits.some(h => h.exact)) hits = hits.filter(h => h.exact);
        return hits.sort((a, b) => b.points - a.points).map(h => h.x);
    }

    function showAll() {
        results.hidden = true;
        all.hidden = false;
    }

    function search() {
        const text = input.value.trim();
        if (!text) {
            showAll();
            input.focus();
            return;
        }
        const hits = find(text);
        list.replaceChildren(...hits.map(x => {
            const li = document.createElement("li"), a = document.createElement("a");
            a.href = x.href;
            a.textContent = x.text;
            li.append(a);
            return li;
        }));
        title.textContent = hits.length + (hits.length === 1 ? " result" : " results") + " for “" + text + "”";
        list.hidden = !hits.length;
        none.hidden = hits.length > 0;
        results.hidden = false;
        all.hidden = true;
    }

    form.addEventListener("submit", e => {
        e.preventDefault();
        search();
    });

    input.addEventListener("input", () => {
        if (!input.value.trim()) showAll();
    });

    // the browser can refill the box after Back: show the same results again
    window.addEventListener("pageshow", () => {
        if (input.value.trim()) search();
    });

})();
