let format = "24";

/* ---------- UTC ELEMENTS ---------- */

const utcClockEl =
    document.getElementById("utcClock");

const utcTimeTextEl =
    document.getElementById("utcTimeText");

const utcDateTextEl =
    document.getElementById("utcDateText");

/* ---------- IST ELEMENTS ---------- */

const istClockEl =
    document.getElementById("istClock");

const istTimeTextEl =
    document.getElementById("istTimeText");

const istDateTextEl =
    document.getElementById("istDateText");

/* ---------- VISITOR'S TIME ZONE ----------
   The second card shows IST by default. If the visitor's browser is in
   another time zone (for example Nepal), it shows that zone instead.
   Search engine bots keep the IST card so the page text stays the same. */

const ZONE_ALIASES = {
    "Asia/Calcutta": "Asia/Kolkata",
    "Asia/Katmandu": "Asia/Kathmandu"
};

const zonePartsCache = {};

function zoneParts(date, tz) {

    if (!zonePartsCache[tz]) {
        zonePartsCache[tz] = new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            hourCycle: "h23",
            year: "numeric",
            month: "long",
            day: "numeric",
            weekday: "long",
            hour: "numeric",
            minute: "numeric",
            second: "numeric"
        });
    }

    const out = {};

    zonePartsCache[tz].formatToParts(date).forEach(function (part) {
        out[part.type] = part.value;
    });

    return {
        year: Number(out.year),
        month: out.month,
        day: Number(out.day),
        weekday: out.weekday,
        hour: Number(out.hour) % 24,
        minute: Number(out.minute),
        second: Number(out.second)
    };
}

function utcOffsetText(date, tz) {

    const p = zoneParts(date, tz);

    const monthIndex =
        new Date(`${p.month} 1, 2000`).getMonth();

    const asUtc =
        Date.UTC(p.year, monthIndex, p.day, p.hour, p.minute, p.second);

    const mins =
        Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);

    const sign = mins < 0 ? "-" : "+";

    const abs = Math.abs(mins);

    return `UTC ${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
}

/* Tapped a city clock: home page opens with ?city=tokyo and the big
   second clock shows that city next to UTC. */
function chosenCityZone() {

    let slug = "";

    try {
        slug = new URLSearchParams(window.location.search).get("city") || "";
    } catch (e) {
        return null;
    }

    if (!slug) return null;

    const card =
        document.querySelector('.world-card[data-city="' + slug.replace(/[^a-z-]/g, "") + '"]');

    if (!card) return null;

    const tz = card.querySelector("[data-tz]").getAttribute("data-tz");
    const city = card.querySelector("h3").textContent.trim();
    const country = card.querySelector(".world-top p").textContent.trim();
    const flag = card.querySelector(".world-flag").textContent.trim();

    card.classList.add("is-selected");
    card.setAttribute("aria-current", "true");

    document.getElementById("localIcon").textContent = flag;
    document.getElementById("localTitle").textContent = `${city} Time Now`;
    document.getElementById("localSubtitle").textContent = country;
    document.getElementById("localLabel").textContent = `${city}:`;
    document.getElementById("localOffset").textContent = utcOffsetText(new Date(), tz);
    document.getElementById("localBack").hidden = false;
    document.getElementById("localBack").href = window.location.pathname;

    document.title = `${city} Time Now vs UTC | UTC Time Live`;

    return {
        tz: tz,
        short: `${city}`,
        lastOffset: null,
        fixedLabel: true
    };
}

function detectLocalZone() {

    const chosen = chosenCityZone();

    if (chosen) return chosen;


    const ist = {
        tz: "Asia/Kolkata",
        short: "IST",
        lastOffset: null
    };

    let tz = "";

    try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) {
        return ist;
    }

    tz = ZONE_ALIASES[tz] || tz;

    const isBot =
        /bot|crawl|spider|slurp|lighthouse|headless/i.test(navigator.userAgent);

    if (
        isBot ||
        !tz ||
        tz === "Asia/Kolkata" ||
        tz === "UTC" ||
        tz.indexOf("Etc/") === 0
    ) {
        return ist;
    }

    let longName = "";

    try {
        const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            timeZoneName: "long"
        }).formatToParts(new Date());
        parts.forEach(function (part) {
            if (part.type === "timeZoneName") longName = part.value;
        });
    } catch (e) {
        return ist;
    }

    const city =
        tz.split("/").pop().replace(/_/g, " ");

    /* "Nepal Time" -> title "Nepal Time Now"; when the browser only
       knows "GMT+05:45", use the city name instead. */
    const named =
        longName && !/^GMT[+-]/.test(longName);

    const title =
        named ? longName : `${city} Time`;

    document.getElementById("localIcon").textContent = "📍";
    document.getElementById("localTitle").textContent = `${title} Now`;
    document.getElementById("localSubtitle").textContent = `Your local time · ${city}`;
    document.getElementById("localLabel").textContent = `${title}:`;

    return {
        tz: tz,
        short: title,
        lastOffset: null
    };
}

const localZone = detectLocalZone();

/* ---------- TOGGLE BUTTONS ---------- */

const btn24 =
    document.getElementById("btn24");

const btn12 =
    document.getElementById("btn12");

/* ---------- ORDINAL DATE ---------- */

function ordinal(n) {

    if (n > 3 && n < 21) {
        return n + "th";
    }

    switch (n % 10) {

        case 1:
            return n + "st";

        case 2:
            return n + "nd";

        case 3:
            return n + "rd";

        default:
            return n + "th";
    }
}

/* ---------- FORMAT CLOCK ---------- */

function formatClock(
    hours,
    minutes,
    seconds
) {

    hours = Number(hours);

    // 12 HOUR
    if (format === "12") {

        const ampm =
            hours >= 12
                ? " PM"
                : " AM";

        const displayHours =
            hours % 12 || 12;

        return `${displayHours}:${minutes}:${seconds}${ampm}`;
    }

    // 24 HOUR
    const displayHours =
        String(hours).padStart(2, "0");

    return `${displayHours}:${minutes}:${seconds}`;
}

/* ---------- WORLD CLOCK ---------- */

/* 24 city clocks: every element with data-tz="Area/City" */

const worldClockEls =
    Array.prototype.slice.call(
        document.querySelectorAll("[data-tz]")
    );

const worldFormatters = {};

function updateWorldClocks(now) {

    worldClockEls.forEach(function (el) {

        const tz = el.getAttribute("data-tz");

        const key = tz + "|" + format;

        if (!worldFormatters[key]) {
            worldFormatters[key] =
                new Intl.DateTimeFormat(
                    "en-US",
                    {
                        timeZone: tz,
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                        hourCycle: format === "12" ? "h12" : "h23"
                    }
                );
        }

        el.textContent = worldFormatters[key].format(now);
    });
}

/* ---------- UPDATE TIME ---------- */

function updateTime() {

    const now = new Date();

    /* =========================
       UTC TIME
    ========================= */

    const utcHours =
        now.getUTCHours();

    const utcMinutes =
        String(
            now.getUTCMinutes()
        ).padStart(2, "0");

    const utcSeconds =
        String(
            now.getUTCSeconds()
        ).padStart(2, "0");

    const utcTime =
        formatClock(
            utcHours,
            utcMinutes,
            utcSeconds
        );

    utcClockEl.textContent =
        utcTime;

    utcTimeTextEl.textContent =
        `UTC current time is ${utcTime}`;

    const utcDay =
        ordinal(
            now.getUTCDate()
        );

    const utcWeekday =
        now.toLocaleString(
            "en-US",
            {
                weekday: "long",
                timeZone: "UTC"
            }
        );

    const utcMonth =
        now.toLocaleString(
            "en-US",
            {
                month: "long",
                timeZone: "UTC"
            }
        );

    const utcYear =
        now.getUTCFullYear();

    utcDateTextEl.textContent =
        `UTC current date is ${utcDay} ${utcWeekday} ${utcMonth} ${utcYear}.`;

    /* =========================
       LOCAL TIME (visitor's zone, IST by default)
    ========================= */

    const p = zoneParts(now, localZone.tz);

    const localTime =
        formatClock(
            p.hour,
            String(p.minute).padStart(2, "0"),
            String(p.second).padStart(2, "0")
        );

    istClockEl.textContent =
        localTime;

    istTimeTextEl.textContent =
        `${localZone.short} current time is ${localTime}`;

    istDateTextEl.textContent =
        `${localZone.short} current date is ${ordinal(p.day)} ${p.weekday} ${p.month} ${p.year}.`;

    if (localZone.tz !== "Asia/Kolkata") {
        const off = utcOffsetText(now, localZone.tz);
        if (off !== localZone.lastOffset) {
            localZone.lastOffset = off;
            document.getElementById("localOffset").textContent = off;
        }
    }

    /* =========================
       WORLD CLOCKS
    ========================= */

    updateWorldClocks(now);
}

/* ---------- TOGGLE FORMAT ---------- */

function setFormat(type) {

    format = type;

    btn24.classList.remove("active");

    btn12.classList.remove("active");

    btn24.setAttribute(
        "aria-pressed",
        type === "24"
    );

    btn12.setAttribute(
        "aria-pressed",
        type === "12"
    );

    (
        type === "24"
            ? btn24
            : btn12
    ).classList.add("active");

    updateTime();
}

btn24.addEventListener("click", () => setFormat("24"));

btn12.addEventListener("click", () => setFormat("12"));

/* ---------- INITIAL LOAD ---------- */

updateTime();

/* ---------- UPDATE EVERY SECOND ---------- */

setInterval(updateTime, 1000);
/* ---------- UNIX EPOCH CARD (full tools on unix-timestamp.html) ---------- */

(function () {

    const live = document.getElementById("homeEpoch");
    if (!live) return;

    const input = document.getElementById("homeEpochInput");
    const out = document.getElementById("homeEpochOut");
    const copy = document.getElementById("homeEpochCopy");

    function tick() {
        live.textContent = Math.floor(Date.now() / 1000);
    }

    tick();
    setInterval(tick, 250);

    copy.addEventListener("click", () => {
        const text = live.textContent;
        const done = () => {
            copy.textContent = "Copied ✓";
            copy.classList.add("copied");
            setTimeout(() => {
                copy.textContent = "Copy";
                copy.classList.remove("copied");
            }, 1500);
        };
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(done, () => {});
        }
    });

    function fmt(d, tz) {
        return d.toLocaleString("en-GB", {
            timeZone: tz,
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false
        });
    }

    input.addEventListener("input", () => {
        const raw = input.value.trim().replace(/[,\s]/g, "");
        if (!raw) {
            out.textContent = "Seconds or milliseconds both work.";
            return;
        }
        if (!/^-?\d+$/.test(raw)) {
            out.textContent = "Enter a whole number, like 1797487112.";
            return;
        }
        const digits = raw.replace("-", "").length;
        const isMs = digits >= 12;
        const ms = isMs ? Number(raw) : Number(raw) * 1000;
        const d = new Date(ms);
        if (isNaN(d.getTime()) || digits > 14) {
            out.innerHTML = 'That looks like micro- or nanoseconds. <a href="unix-timestamp.html?ts=' +
                encodeURIComponent(raw) + '">Convert it on the full page</a>.';
            return;
        }
        let local = "";
        try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
            if (tz && tz !== "UTC" && tz !== "Etc/UTC") local = "<br>Your time: <strong>" + fmt(d, tz) + "</strong>";
        } catch (e) { /* no Intl time zones */ }
        out.innerHTML = "UTC: <strong>" + fmt(d, "UTC") + "</strong>" + local +
            '<br><span class="muted">Read as ' + (isMs ? "milliseconds" : "seconds") + "</span>";
    });

})();
