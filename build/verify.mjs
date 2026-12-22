/* Checks that dist/ is safe to publish and says the same thing as the source.

       npm run verify

   Exits with an error, which stops the deployment, if any check fails. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { parse } from "parse5";
import { DIST, ROOT, STATIC_FILES, VERIFICATION_FILE, adsEnabled, csp, read } from "./config.mjs";

const problems = [];
const fail = (check, detail) => problems.push(`${check}: ${detail}`);

function walkFiles(dir, base = "") {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
        e.isDirectory() ? walkFiles(path.join(dir, e.name), base + e.name + "/") : [base + e.name]);
}
const files = walkFiles(DIST);
const published = new Set(files);
const dist = file => fs.readFileSync(path.join(DIST, file), "utf8");

/* ---------- 1. Only production files ---------- */
const ALLOWED = [/^[\w-]+\.(html|js|css|svg)$/, /^holidays\/[A-Z]{2}\.json$/];
for (const f of files) {
    if (!STATIC_FILES.includes(f) && !ALLOWED.some(r => r.test(f))) fail("Unexpected file", f);
    if (/\.map$/.test(f)) fail("Source map", f);
}

/* ---------- 2. No secrets, source maps, notes or plain-http resources ---------- */
const SECRETS = {
    "Google API key": /AIza[0-9A-Za-z_-]{35}/, "GitHub token": /\bgh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{40,}/,
    "AWS key": /\bA(KIA|SIA)[0-9A-Z]{16}\b/, "Private key": /-----BEGIN [A-Z ]*PRIVATE KEY/, "Slack token": /\bxox[abprs]-[\w-]{10,}/,
    "Stripe key": /\b[sr]k_(live|test)_\w{16,}/, "Google OAuth secret": /GOCSPX-[\w-]{20,}/, "JWT": /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\./,
    "Password": /\b(password|passwd|secret|api_?key|access_?token)["']?\s*[:=]\s*["'][^"']{6,}["']/i
};
const TEXT = /\.(html|js|css|svg|json|txt|xml)$/;
const scan = (name, text) => Object.entries(SECRETS).forEach(([k, r]) => r.test(text) && fail(k, name));
for (const f of files.filter(f => TEXT.test(f))) {
    const text = dist(f);
    scan("dist/" + f, text);
    if (/sourceMappingURL|sourceURL=/.test(text)) fail("Source map reference", f);
    if (/\b(TODO|FIXME|HACK|XXX)\b/.test(text.replace(/X{4,}/g, ""))) fail("Developer note", f);
}
// Strings are encoded in the published scripts, so look for secrets in the source as well.
for (const f of fs.readdirSync(ROOT).filter(f => /\.(js|html|json|css)$/.test(f))) scan(f, read(f));

/* ---------- 3. Scripts and styles are minified, obfuscated and valid ---------- */
for (const f of files.filter(f => /\.(js|css)$/.test(f))) {
    const [banner, ...rest] = dist(f).split("\n");
    const body = rest.join("\n");
    if (!/^\/\*! © \d{4} UTCTime\.live\. All rights reserved/.test(banner)) fail("Copyright notice missing", f);
    if (f.endsWith(".css")) {
        if (/\/\*/.test(body)) fail("Comment left in", f);
        if (body.trim().split("\n").length > 3) fail("Not minified", f);
        continue;
    }
    try { new vm.Script(body); } catch (e) { fail("Script does not parse", `${f} (${e.message})`); }
    if (!/parseInt\(/.test(body) || body.split("\n").length > 4) fail("Not obfuscated", f);
    // names of five letters or more from the source must be gone (UTL... helpers are shared between files)
    const src = read(f);
    const locals = new Set([...src.matchAll(/^[ \t]*(?:const|let|function)\s+([A-Za-z]\w{4,})\b/gm)].map(m => m[1]).filter(n => !/^UTL/.test(n)));
    for (const name of locals) {
        if (new RegExp(`\\b(?:const|let|var|function)\\s+${name}\\b`).test(body)) fail("Readable name left in", `${f}: ${name}`);
    }
}

/* ---------- 4. Pages: security policy, and same content and SEO as the source ---------- */
function readPage(html) {
    const page = { title: "", text: "", meta: [], links: [], scripts: [], data: [], ids: [], handlers: [], blank: [], resources: [], lang: "", first: "", comments: [] };
    const attr = (n, k) => n.attrs.find(a => a.name === k)?.value;
    const text = [];
    (function walk(n, hidden) {
        if (n.nodeName === "#comment") page.comments.push(n.data);
        if (n.nodeName === "#text" && !hidden) text.push(n.value);
        if (n.attrs) {
            for (const a of n.attrs) if (/^on/.test(a.name) || /^\s*javascript:/i.test(a.value)) page.handlers.push(`${n.tagName} ${a.name}`);
            if (attr(n, "id")) page.ids.push(attr(n, "id"));
            if (n.tagName === "html") page.lang = attr(n, "lang");
            if (n.tagName === "meta") page.meta.push(Object.fromEntries(n.attrs.map(a => [a.name, a.value.replace(/\s+/g, " ").replace(/, /g, ",").replace(/=1\.0$/, "=1")])));
            if (n.tagName === "link") page.links.push(n.attrs.map(a => a.name + "=" + a.value).join(" "));
            if (n.tagName === "a") {
                page.links.push("a " + attr(n, "href"));
                if (attr(n, "target") === "_blank" && !/noopener|noreferrer/.test(attr(n, "rel") || "")) page.blank.push(attr(n, "href"));
            }
            if (n.tagName === "script") {
                const code = n.childNodes.map(c => c.value).join("");
                if (attr(n, "type") === "application/ld+json") page.data.push(JSON.stringify(JSON.parse(code)));
                else page.scripts.push({ src: attr(n, "src"), code });
            }
            for (const k of ["src", "href"]) if (attr(n, k) !== undefined) page.resources.push({ tag: n.tagName, url: attr(n, k) });
        }
        if (n.tagName === "title") page.title = n.childNodes.map(c => c.value).join("").trim();
        for (const c of n.childNodes || []) walk(c, hidden || ["script", "style", "title"].includes(n.tagName));
    })(parse(html), false);
    page.text = text.join("").replace(/\s+/g, " ").trim();
    return page;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pages = files.filter(f => f.endsWith(".html") && f !== VERIFICATION_FILE);
const idsOf = new Map(), anchors = [];
for (const f of pages) {
    const out = readPage(dist(f)), src = readPage(read(f));
    idsOf.set(f, new Set(out.ids));

    const policy = out.meta.findIndex(m => m["http-equiv"] === "Content-Security-Policy");
    const inline = out.scripts.filter(s => s.src === undefined);
    const hashes = [...new Set(inline.map(s => "sha256-" + crypto.createHash("sha256").update(s.code).digest("base64")))];
    if (policy !== 1) fail("Security policy is not first in <head>", f);
    else if (out.meta[1].content !== csp(hashes).replace(/, /g, ",")) fail("Security policy does not match the page's scripts", f);
    if (out.handlers.length) fail("Inline event handler (blocked by the policy)", `${f}: ${out.handlers}`);
    if (out.blank.length) fail("New-tab link without rel=noopener", `${f}: ${out.blank}`);
    if (out.comments.length !== 1 || !out.comments[0].includes("All rights reserved")) fail("Comments", f);
    for (const s of inline) if (s.code.length > 400 && !/parseInt\(/.test(s.code)) fail("Readable inline script", f);

    for (const { tag, url } of out.resources) {
        const loads = !["a"].includes(tag);
        if (/^http:/i.test(url)) fail("Insecure http address", `${f}: ${url}`);
        if (loads && tag !== "link" && /^(https:)?\/\//.test(url)) fail("Third-party resource in the page", `${f}: ${url}`);
        if (/^(\w+:|\/\/)/.test(url)) continue;
        const [target, hash] = url.split("#");
        const file = target.split("?")[0].replace(/^\.\/$/, "index.html") || f;
        if (!published.has(file)) fail("Broken link", `${f}: ${url}`);
        else if (hash) anchors.push([f, file, hash]);
    }

    // SEO and content must be exactly what the source says
    const meta = p => p.meta.filter(m => m["http-equiv"] !== "Content-Security-Policy" && m.name !== "referrer");
    for (const k of ["title", "lang", "text", "links", "data", "ids"]) if (!same(out[k], src[k])) fail(`Different ${k} from the source`, f);
    if (!same(meta(out), meta(src))) fail("Different meta tags from the source", f);
    if (!out.title || !out.links.some(l => l.startsWith("rel=canonical"))) fail("Missing title or canonical link", f);
}
for (const [from, file, hash] of anchors) {
    if (idsOf.has(file) && !idsOf.get(file).has(hash)) fail("Broken #link", `${from}: ${file}#${hash}`);
}

/* ---------- 5. Files that must be published unchanged ---------- */
for (const f of STATIC_FILES) {
    if (!published.has(f) || !fs.readFileSync(path.join(ROOT, f)).equals(fs.readFileSync(path.join(DIST, f)))) fail("Missing or changed", f);
}
const urls = [...dist("sitemap.xml").matchAll(/<loc>https:\/\/utctime\.live\/(.*?)<\/loc>/g)].map(m => m[1] || "index.html");
for (const u of urls) if (!published.has(u)) fail("In the sitemap but not published", u);

if (problems.length) {
    console.error(`FAILED: ${problems.length} problem(s)\n` + problems.slice(0, 40).map(p => "  - " + p).join("\n"));
    process.exit(1);
}
console.log(`Verified ${files.length} files (${pages.length} pages, ${urls.length} in the sitemap): no source files, source maps, secrets or ` +
    `readable scripts; security policy matches every page; content, links and SEO identical to the source.`);
if (adsEnabled()) console.log("Note: ads are on, so the script rules in the security policy are open (see SECURITY.md).");
