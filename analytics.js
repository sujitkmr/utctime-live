/* =========================
   GOOGLE ANALYTICS (GA4) CONFIG
   Paste your Measurement ID from Google Analytics >
   Admin > Data streams > (your web stream). It looks like G-XXXXXXXXXX.
   Until a real ID is set here, nothing is loaded and nothing is tracked.
========================= */

const GA_MEASUREMENT_ID = "G-XXXXXXXXXX";

(function () {

    const id = GA_MEASUREMENT_ID;

    if (!/^G-[A-Z0-9]{4,}$/.test(id) || id === "G-XXXXXXXXXX") {
        return;
    }

    // Only count visits on the real site, not local copies or previews.
    if (!/(^|\.)utctime\.live$/.test(location.hostname)) {
        return;
    }

    const loader = document.createElement("script");
    loader.async = true;
    loader.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(loader);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", id);

})();
