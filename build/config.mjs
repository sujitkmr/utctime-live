/* Settings shared by the production build and its verification. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DIST = path.join(ROOT, "dist");
export const NOTICE = "© 2026 UTCTime.live. All rights reserved. Proprietary: copying or reuse without permission is not allowed. https://utctime.live/LICENSE.txt";

/* Google Search Console proof of ownership: must be published byte for byte. */
export const VERIFICATION_FILE = "googled7b01f298d68b93d.html";

/* Copied unchanged. Anything not listed here, not a page, and not a script or
   stylesheet that a page loads is never published. */
export const STATIC_FILES = [
    "CNAME", "LICENSE.txt", "robots.txt", "sitemap.xml",
    "favicon.svg", "favicon-48.png", "apple-touch-icon.png", "og-image.png",
    VERIFICATION_FILE
];

export const read = file => fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\r\n?/g, "\n");

/* AdSense does not support a host allowlist: its scripts load and run code from
   hosts that change. Once real ad IDs are in ads.js the script rules must be open. */
export const adsEnabled = () => /client:\s*"ca-pub-\d{16}"/.test(read("ads.js"));

/* Content Security Policy for one page. `hashes` are the page's own inline scripts. */
export function csp(hashes, ads = adsEnabled()) {
    const rules = {
        "default-src": ["'self'"],
        "script-src": ads
            ? ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https:"]
            : ["'self'", ...hashes.map(h => `'${h}'`), "https://www.googletagmanager.com"],
        // style="" attributes position the converter's bars, so inline styles stay allowed
        "style-src": ["'self'", "'unsafe-inline'"],
        // https: because Google's measurement pixels use a different domain per country
        "img-src": ["'self'", "data:", "https:"],
        "connect-src": ads ? ["'self'", "https:"] : [
            "'self'",
            "https://api.met.no",
            "https://en.wikipedia.org", "https://api.wikimedia.org",
            "https://www.googletagmanager.com", "https://*.google-analytics.com", "https://*.analytics.google.com",
            "https://*.google.com", "https://*.google.co.in", "https://*.g.doubleclick.net", "https://pagead2.googlesyndication.com"
        ],
        "frame-src": ads ? ["https:"] : ["https://www.googletagmanager.com"],
        "object-src": ["'none'"],
        "base-uri": ["'none'"],
        "form-action": ["'self'"],
        "upgrade-insecure-requests": []
    };
    return Object.entries(rules).map(([k, v]) => [k, ...v].join(" ")).join("; ");
}
