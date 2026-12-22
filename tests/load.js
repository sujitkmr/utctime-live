/* Loads the site's browser scripts (tools.js, cities.js, worldconv.js) into a Node VM.
   Time maths use Node's real Intl / IANA time zone data, nothing is mocked. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function load() {
    const ctx = { console, Intl, Date, Math, JSON, String, Number, Array, Map, Set, Object, RegExp, Error, localStorage: undefined };
    vm.createContext(ctx);
    const root = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : path.join(__dirname, "..");
    const code = ["tools.js", "cities.js", "worldconv.js"].map(f => fs.readFileSync(path.join(root, f), "utf8")).join("\n;\n") +
        "\n;this.UTL = UTL; this.UTL_CITIES = UTL_CITIES; this.UTL_WTC = UTL_WTC;";
    vm.runInContext(code, ctx);
    return ctx;
}

module.exports = { load };
