/* Mobile menu toggle for the site header */
(function () {
    const btn = document.querySelector(".nav-toggle");
    const nav = document.getElementById("siteNav");
    if (!btn || !nav) return;

    function setOpen(open) {
        nav.classList.toggle("open", open);
        btn.setAttribute("aria-expanded", open);
        btn.textContent = open ? "✕" : "☰";
    }

    btn.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
    document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    window.addEventListener("resize", () => { if (window.innerWidth > 768) setOpen(false); });
})();

/* Light / dark theme switch (v1.16.0). Dark is the default; the choice is
   saved in localStorage "utl-theme" and applied early by a tiny script in <head>. */
(function () {
    const btn = document.querySelector(".theme-toggle");
    if (!btn) return;
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');

    function current() {
        return root.getAttribute("data-theme") === "light" ? "light" : "dark";
    }

    function paint() {
        const light = current() === "light";
        const next = light ? "dark" : "light";
        btn.querySelector(".theme-icon").textContent = light ? "☾" : "☀";
        btn.querySelector(".theme-text").textContent = light ? "Dark" : "Light";
        btn.setAttribute("aria-label", "Switch to " + next + " theme");
        btn.title = "Switch to " + next + " theme";
        if (meta) meta.setAttribute("content", light ? "#f1f5f9" : "#020617");
    }

    btn.addEventListener("click", () => {
        const next = current() === "light" ? "dark" : "light";
        root.setAttribute("data-theme", next);
        try { localStorage.setItem("utl-theme", next); } catch (e) { /* storage blocked */ }
        paint();
    });

    paint();
})();

/* Ownership notice and a light deterrent against casual image saving (v1.22.0).
   Only the right-click menu and dragging on the site's own artwork are affected.
   Text selection, copying, links, form fields and every keyboard shortcut are left alone. */
(function () {
    const ART = "img, .wtc-map";

    function ownArt(e) {
        const el = e.target instanceof Element && !e.target.closest("a, button, input, select, textarea") && e.target.closest(ART);
        return el && (el.tagName !== "IMG" || el.src.startsWith(location.origin));
    }

    ["contextmenu", "dragstart"].forEach(type =>
        document.addEventListener(type, e => { if (ownArt(e)) e.preventDefault(); }));

    console.info("© 2026 UTCTime.live. All rights reserved. This code is proprietary: https://utctime.live/terms.html#copyright");
})();
