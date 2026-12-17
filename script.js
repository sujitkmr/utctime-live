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

function detectLocalZone() {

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

function updateWorldClock(
    id,
    timezone
) {

    const now = new Date();

    const formatter =
        new Intl.DateTimeFormat(
            "en-US",
            {
                timeZone: timezone,

                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",

                hour12: format === "12"
            }
        );

    document.getElementById(id)
        .textContent =
            formatter.format(now);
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

    updateWorldClock(
        "tokyoClock",
        "Asia/Tokyo"
    );

    updateWorldClock(
        "beijingClock",
        "Asia/Shanghai"
    );

    updateWorldClock(
        "parisClock",
        "Europe/Paris"
    );

    updateWorldClock(
        "londonClock",
        "Europe/London"
    );

    updateWorldClock(
        "newyorkClock",
        "America/New_York"
    );

    updateWorldClock(
        "losangelesClock",
        "America/Los_Angeles"
    );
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

/* ---------- INITIAL LOAD ---------- */

updateTime();

/* ---------- UPDATE EVERY SECOND ---------- */

setInterval(updateTime, 1000);