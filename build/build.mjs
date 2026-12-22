/* Production build: readable source in the repository root -> protected site in dist/.

       npm run build

   Only the files listed in config.mjs, the pages, and the scripts and styles that
   the pages load are written. No source maps are produced. The output is the same
   every time for the same source (fixed obfuscation seeds). */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { minify as minifyHtml } from "html-minifier-terser";
import JavaScriptObfuscator from "javascript-obfuscator";
import { transform as transformCss } from "lightningcss";
import { minify as terser } from "terser";
import { DIST, NOTICE, ROOT, STATIC_FILES, VERIFICATION_FILE, csp, read } from "./config.mjs";

const OBFUSCATION = {
    target: "browser",
    compact: true,
    sourceMap: false,
    identifierNamesGenerator: "mangled-shuffled",
    renameGlobals: false,       // scripts share UTL, UTL_DATE and so on between files
    renameProperties: false,    // would break DOM, Intl and saved localStorage data
    simplify: true,
    stringArray: true,
    stringArrayThreshold: 0.75,
    stringArrayEncoding: [],    // base64 made the converter's scripts 80% slower on a slow phone for little gain
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayIndexShift: true,
    stringArrayCallsTransform: false,
    stringArrayWrappersCount: 1,
    // Left off on purpose: they slow the page down, break debugging tools for
    // everyone, or make security scanners flag the site.
    controlFlowFlattening: false,
    deadCodeInjection: false,
    selfDefending: false,
    debugProtection: false,
    disableConsoleOutput: false
};

/* Keeps the minified CSS readable by older phones: without this, the minifier
   rewrites media queries into a newer form that they ignore. (major << 16 | minor << 8) */
const OLDEST_BROWSERS = { chrome: 80 << 16, edge: 80 << 16, firefox: 78 << 16, safari: 13 << 16, ios_saf: 13 << 16, samsung: 13 << 16 };

const seedOf = text => crypto.createHash("sha256").update(text).digest().readUInt32BE(0) & 0x7fffffff;

async function shrink(code, name) {
    const out = await terser(code, {
        ecma: 2020, compress: { passes: 2 }, mangle: true, sourceMap: false, format: { comments: false }
    });
    if (out.code === undefined) throw new Error("terser failed on " + name);
    return out.code;
}

async function protectScript(code, name) {
    // A file that defines a shared helper (const UTL... = ...) hands out only that name.
    const shared = [...code.matchAll(/^const (UTL\w*) =/gm)].map(m => m[1]);
    if (shared.length > 1) throw new Error(name + ": expected at most one shared UTL global, found " + shared.join(", "));
    const exports = shared.length ? `\nreturn ${shared[0]}` : "";
    const wrap = js => (shared.length ? `const ${shared[0]}=` : "") + `(function(){${js}${exports}\n})();`;
    // Wrapped twice: first so the file's own top-level names are renamed too, then
    // so that the string table added by the obfuscator stays out of the page's globals.
    const small = await shrink(wrap(code + "\n"), name);
    const hidden = JavaScriptObfuscator.obfuscate(small, { ...OBFUSCATION, seed: seedOf(name) }).getObfuscatedCode();
    return wrap(hidden);
}

const inlineCache = new Map();

/* Inline scripts: data blocks are only compacted; the tiny theme/redirect one-liners
   in <head> are minified (they must stay fast); page logic is fully protected. */
async function inlineScript(attrs, code, page) {
    if (/ld\+json/.test(attrs)) return JSON.stringify(JSON.parse(code)).replace(/</g, "\\u003c");
    if (!inlineCache.has(code)) {
        const out = code.length < 300 ? await shrink(code, page) : await protectScript(code, page);
        if (/<\/script|<!--/i.test(out)) throw new Error(page + ": inline script would end its own tag");
        inlineCache.set(code, out);
    }
    return inlineCache.get(code);
}

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;

async function buildPage(name, assets) {
    const src = read(name);
    let html = "", last = 0;
    for (const m of src.matchAll(SCRIPT)) {
        const [all, attrs, code] = m;
        const file = /\bsrc="([^"?]+)/.exec(attrs);
        if (file) assets.add(file[1]);
        html += src.slice(last, m.index) + (file ? all : `<script${attrs}>${await inlineScript(attrs, code, name)}</script>`);
        last = m.index + all.length;
    }
    html += src.slice(last);
    for (const m of html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)) assets.add(/href="([^"?]+)/.exec(m[0])[1]);

    html = await minifyHtml(html, {
        collapseWhitespace: true,
        conservativeCollapse: true,   // keeps one space where the source had any, so layout can't shift
        removeComments: true,
        caseSensitive: true,
        keepClosingSlash: true,
        minifyJS: false,
        minifyCSS: false
    });

    const hashes = new Set();
    for (const [, attrs, code] of html.matchAll(SCRIPT)) {
        if (/\bsrc=|ld\+json/.test(attrs)) continue;
        hashes.add("sha256-" + crypto.createHash("sha256").update(code).digest("base64"));
    }
    const head = `<meta http-equiv="Content-Security-Policy" content="${csp([...hashes])}">` +
        '<meta name="referrer" content="strict-origin-when-cross-origin">';
    const charset = /<meta charset="UTF-8">/i;
    if (!charset.test(html)) throw new Error(name + ": no charset meta tag");
    return html
        .replace(charset, m => m + head)
        .replace(/^<!DOCTYPE html>/i, m => `${m}<!-- ${NOTICE} -->`);
}

function write(file, data) {
    const to = path.join(DIST, file);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, data);
}

const started = Date.now();
fs.rmSync(DIST, { recursive: true, force: true });

const pages = fs.readdirSync(ROOT).filter(f => f.endsWith(".html") && f !== VERIFICATION_FILE);
const assets = new Set();
for (const page of pages) write(page, await buildPage(page, assets));

const banner = `/*! ${NOTICE} */\n`;
for (const file of assets) {
    if (file.includes("..") || /^(\w+:|\/)/.test(file)) throw new Error("Page loads a script or style from outside the site: " + file);
    if (file.endsWith(".js")) {
        write(file, banner + await protectScript(read(file), file) + "\n");
    } else if (file.endsWith(".css")) {
        const css = read(file);
        const out = transformCss({ filename: file, code: Buffer.from(css), minify: true, sourceMap: false, targets: OLDEST_BROWSERS });
        if (out.warnings.length) throw new Error(file + ": " + JSON.stringify(out.warnings));
        write(file, banner + out.code.toString() + "\n");
        // artwork the stylesheet uses
        for (const [, url] of css.matchAll(/url\("([^":]+\.svg)"\)/g)) {
            write(url, read(url).replace(/<!--[\s\S]*?-->/g, "").replace(/^(<svg\b[^>]*>)/, (m) => `${m}<!-- ${NOTICE} -->`));
        }
    } else throw new Error("Unexpected asset type: " + file);
}
for (const file of STATIC_FILES) write(file, fs.readFileSync(path.join(ROOT, file)));
for (const file of fs.readdirSync(path.join(ROOT, "holidays")).filter(f => /^[A-Z]{2}\.json$/.test(f))) {
    write("holidays/" + file, JSON.stringify(JSON.parse(read("holidays/" + file))));
}

console.log(`Built ${pages.length} pages and ${assets.size} scripts and styles into dist/ in ${((Date.now() - started) / 1000).toFixed(1)}s`);
