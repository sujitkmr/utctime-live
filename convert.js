/* =========================
   TWO-ZONE CONVERTER PAGES (UTC to IST, IST to UTC, UTC to EST, GMT vs UTC)
   The page's <main> carries data-from / data-to (IANA zones) and labels.
   Live clocks: [data-clock="from|to"]. Converter: #cvDate, #cvTime, #cvNow, #cvOut.
========================= */

(function () {

    const main = document.querySelector("main[data-from]");
    if (!main) return;

    const from = main.dataset.from, to = main.dataset.to;
    const fromLabel = main.dataset.fromLabel || from, toLabel = main.dataset.toLabel || to;
    const el = id => document.getElementById(id);
    let format = UTL.getFormat();

    function dateLine(d, tz) {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: tz, weekday: "short", month: "short", day: "numeric", year: "numeric"
        }).format(d);
    }

    function tick() {
        const now = new Date();
        document.querySelectorAll("[data-clock]").forEach(node => {
            const tz = node.dataset.clock === "from" ? from : to;
            node.textContent = UTL.timeString(now, tz, format);
        });
        document.querySelectorAll("[data-date]").forEach(node => {
            const tz = node.dataset.date === "from" ? from : to;
            node.textContent = dateLine(now, tz) + " · " + UTL.formatOffset(UTL.offsetMinutes(tz, now));
        });
    }

    function setNow() {
        const now = new Date();
        const local = new Date(now.getTime() + UTL.offsetMinutes(from, now) * 60000).toISOString();
        el("cvDate").value = local.slice(0, 10);
        el("cvTime").value = local.slice(11, 16);
        convert();
    }

    function convert() {
        const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(el("cvDate").value);
        const t = /^(\d{2}):(\d{2})/.exec(el("cvTime").value);
        if (!d || !t) {
            el("cvOut").textContent = "Enter a date and time.";
            return;
        }
        const date = UTL.zonedToDate(+d[1], +d[2], +d[3], +t[1], +t[2], from);
        const show = tz => UTL.timeString(date, tz, format, false) + " on " + dateLine(date, tz);
        el("cvOut").textContent = show(from) + " " + fromLabel + " = " + show(to) + " " + toLabel;
    }

    if (el("btn24") && el("btn12")) {
        UTL.bindFormatToggle(el("btn24"), el("btn12"), f => {
            format = f;
            tick();
            if (el("cvDate")) convert();
        });
    }

    if (el("cvDate")) {
        ["cvDate", "cvTime"].forEach(id => el(id).addEventListener("input", convert));
        el("cvNow").addEventListener("click", setNow);
        setNow();
    }

    tick();
    setInterval(tick, 250);

})();
