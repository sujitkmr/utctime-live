/* Checks the published site from the outside: source files must not be reachable,
   and pages must be the protected build. Needs no packages.

       node build/check-live.mjs [https://utctime.live] */
const SITE = (process.argv[2] || "https://utctime.live").replace(/\/$/, "");
const PRIVATE = ["package.json", "package-lock.json", "CHANGELOG.md", "SECURITY.md", "scripts/layout.py", "scripts/sitemap-history.json",
    "tests/load.js", "build/build.mjs", ".github/workflows/deploy.yml", ".git/config", ".gitignore", "tools.js.map", "style.css.map"];
const ATTEMPTS = 10;

const get = (path, options) => fetch(`${SITE}/${path}${path.includes("?") ? "&" : "?"}check=${Date.now()}`, options);

async function problemsNow() {
    const bad = [];
    await Promise.all(PRIVATE.map(async f => {
        const { status } = await get(f);
        if (status !== 404) bad.push(`${f} is reachable (HTTP ${status})`);
    }));
    for (const page of ["", "world-time-converter.html", "unix-timestamp.html"]) {
        const r = await get(page);
        const html = await r.text();
        if (!r.ok) bad.push(`/${page} answers HTTP ${r.status}`);
        else if (!html.includes('http-equiv="Content-Security-Policy"')) bad.push(`/${page} is not the protected build`);
    }
    for (const f of ["tools.js", "worldconv.js"]) {
        const code = await (await get(f)).text();
        if (!code.startsWith("/*! ©") || /sourceMappingURL/.test(code)) bad.push(`${f} is not the protected build`);
    }
    return bad;
}

let bad;
for (let i = 1; i <= ATTEMPTS; i++) {
    bad = await problemsNow().catch(e => [String(e.cause || e)]);
    if (!bad.length) break;
    if (i < ATTEMPTS) await new Promise(r => setTimeout(r, 30000)); // the CDN can take a few minutes to refresh
}
if (bad.length) {
    console.error("LIVE CHECK FAILED\n" + bad.map(b => "  - " + b).join("\n"));
    process.exit(1);
}
const http = await fetch(SITE.replace("https:", "http:") + "/", { redirect: "manual" });
const secure = (http.headers.get("location") || "").startsWith("https://");
if (!secure) console.log("::warning title=HTTPS is not enforced::Tick Settings > Pages > Enforce HTTPS.");
console.log(`Live check passed: ${PRIVATE.length} private files are not reachable, pages and scripts are the protected build${secure ? ", http redirects to https" : ""}.`);
