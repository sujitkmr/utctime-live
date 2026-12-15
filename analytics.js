/* =========================
   GOOGLE ANALYTICS CONFIG
   Paste the tag ID Google gave for your web stream
   (Google Analytics > Admin > Data streams > utctime.live).
   Either form works:
     GTM-XXXXXXX  (Google tag container, loads gtm.js)
     G-XXXXXXXXXX (Measurement ID, loads gtag.js)
   With an empty or placeholder ID, nothing is loaded and nothing is tracked.
========================= */

const GA_TAG_ID = "GTM-TPLN4K45";

(function () {

    const id = GA_TAG_ID;
    const isGtm = /^GTM-[A-Z0-9]{4,}$/.test(id);
    const isGa = /^G-[A-Z0-9]{4,}$/.test(id) && id !== "G-XXXXXXXXXX";

    if (!isGtm && !isGa) {
        return;
    }

    // Only count visits on the real site, not local copies or previews.
    if (!/(^|\.)utctime\.live$/.test(location.hostname)) {
        return;
    }

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());

    const loader = document.createElement("script");
    loader.async = true;

    if (isGtm) {
        // Same as the snippet Google gives for this stream
        loader.src = "https://www.googletagmanager.com/gtm.js?id=" + id;
    } else {
        loader.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
        window.gtag("config", id);
    }

    document.head.appendChild(loader);

})();
