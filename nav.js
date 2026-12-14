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
    window.addEventListener("resize", () => { if (window.innerWidth > 1100) setOpen(false); });
})();
