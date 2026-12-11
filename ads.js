/* =========================
   GOOGLE ADSENSE CONFIG
   Fill in your publisher ID and the three ad unit slot IDs
   from AdSense > Ads > By ad unit. Until these are real values,
   the ad boxes stay hidden and no AdSense script is loaded.
========================= */

const ADSENSE_CONFIG = {
    client: "ca-pub-XXXXXXXXXXXXXXXX",
    slots: {
        slot1: "0000000000", // below main clocks
        slot2: "0000000000", // between world clocks and info
        slot3: "0000000000"  // above footer
    }
};

(function () {

    const slots = document.querySelectorAll(".ad-slot");

    const configured =
        /^ca-pub-\d{16}$/.test(ADSENSE_CONFIG.client);

    if (!configured) {
        slots.forEach(el => el.remove());
        return;
    }

    const loader = document.createElement("script");
    loader.async = true;
    loader.crossOrigin = "anonymous";
    loader.src =
        "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
        ADSENSE_CONFIG.client;
    document.head.appendChild(loader);

    slots.forEach(el => {

        const slotId =
            ADSENSE_CONFIG.slots[el.dataset.adSlotKey];

        if (!slotId || /^0+$/.test(slotId)) {
            el.remove();
            return;
        }

        const ins = document.createElement("ins");
        ins.className = "adsbygoogle";
        ins.style.display = "block";
        ins.dataset.adClient = ADSENSE_CONFIG.client;
        ins.dataset.adSlot = slotId;
        ins.dataset.adFormat = "auto";
        ins.dataset.fullWidthResponsive = "true";
        el.appendChild(ins);

        (window.adsbygoogle = window.adsbygoogle || []).push({});
    });

})();
