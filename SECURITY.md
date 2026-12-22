# Protection, security and deployment

How the UTCTime.live code is protected, what that can and can't do, and how to publish it.

## Read this first

Code that runs in a browser has to be sent to the browser. It can be made hard and slow to reuse, but never impossible to copy or study. Nothing here is encryption, and it isn't described as such.

Two things decide how well the original source is hidden:

1. **What the website serves.** Solved by the build in this repository, once Pages publishes from GitHub Actions.
2. **Who can open the repository.** While the repository is public, anyone can read the original source there, whatever the website serves. It has to be **private** for the source to be private. Copies made while it was public can't be recalled.

## How it works

```
readable source (repository root)
   -> npm run build     minify + obfuscate into dist/
   -> npm run verify    stop if anything is wrong with dist/
   -> npm test          every tool, desktop and phone, on dist/
   -> GitHub Pages      only dist/ is uploaded
   -> check-live.mjs    source files must answer 404 on the live site
```

The site is still plain HTML, CSS and JavaScript. Edit the files in the root as before; never edit `dist/`, which is rebuilt each time and not committed.

| File | Purpose |
| --- | --- |
| `build/build.mjs` | The build |
| `build/config.mjs` | Files that may be published, copyright text, security policy |
| `build/verify.mjs` | Checks on the build |
| `build/check-live.mjs` | Checks on the live site |
| `.github/workflows/deploy.yml` | Runs all of it on pull requests and on `main`, and publishes from `main` |
| `tests/site.ui.test.js` | Loads every tool page and compares the build with the source |

## Protections and their limits

| Protection | What it does | What it doesn't do |
| --- | --- | --- |
| Allowlist | Only pages, the scripts and styles they load, and listed files are published | Hide anything in a public repository |
| JavaScript obfuscation | Shortens names, moves most text into a shuffled table, removes comments | Stop a determined person with a formatter and time. Shared helper names such as `UTL.pad` stay, because files call each other by them |
| HTML and CSS minification | Removes comments and spacing | Hide page text and structure, which Google and screen readers need |
| No source maps | Browser tools can't show the original files | |
| Content Security Policy | Blocks injected scripts, plugins, foreign forms and `<base>` tricks | Inline styles are allowed, because the converter positions its bars with them. Images may load from any https address, because Google's measurement pixels differ by country |
| Copyright notices and licence | State ownership clearly, which helps with takedown requests | Prevent copying by themselves. This is not legal advice |
| Map deterrent | No right-click or drag on the world map | Stop screenshots or browser tools. Text, links, fields and the keyboard are untouched on purpose |

Left out on purpose: blocking right-click or shortcuts everywhere, crashing or freezing developer tools, "self-defending" code, fake encryption, and heavy control-flow scrambling. They harm real visitors, slow the page, or make security scanners flag the site, and they don't stop copying.

### Google Tag Manager

The policy allows Tag Manager and Google Analytics 4. A **Custom HTML** tag or a **Custom JavaScript** variable added in Tag Manager will be blocked. Other vendors' tags need their address added in `build/config.mjs`.

### When ads are switched on

AdSense loads code from addresses that change, so it can't run under a fixed list. When a real publisher ID is put in `ads.js`, the build opens the script rules by itself. The policy then no longer blocks injected scripts, though its other rules stay.

### Secrets

The site has no secrets, and the verification looks for common key formats in both the source and the build. The Tag Manager ID is public by design. Never put a password or private key in this project: anything a browser uses can be read.

## Going live from GitHub (works on a phone browser)

Merging alone changes nothing about how the site is published. Until step 1 is done, GitHub keeps serving the readable files and the workflow shows a warning instead of publishing.

1. Open the repository's **Settings > Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**. Keep the custom domain `utctime.live`. The current site stays up.
2. Open **Actions > Build, verify and deploy > Run workflow**, choose `main`, and run it. It takes several minutes. The last step, "Check the live site", confirms that the source files are gone.
3. Back in **Settings > Pages**, make sure **Enforce HTTPS** is ticked.

After that, every merge to `main` builds, checks and publishes by itself. A failed check publishes nothing, and the last good version stays up.

### Making the source private

**On GitHub Free, making this repository private takes the website offline.** GitHub Pages works from a private repository only on a paid plan such as GitHub Pro.

1. Do the three steps above first.
2. Upgrade the account to GitHub Pro (**Settings > Billing and plans**).
3. In the repository: **Settings > General > Danger Zone > Change visibility > Private**.
4. Open **Settings > Pages**. Check that the source is still **GitHub Actions**, the domain is `utctime.live` and HTTPS is enforced, then run the workflow once more.

### Going back

- **One bad release:** revert its pull request on GitHub and merge. The previous version is published again.
- **Back to the readable site:** set **Settings > Pages > Source** to **Deploy from a branch**, `main`, `/ (root)`. The source files work without a build.
- **Last version before the protected build:** v1.21.0, commit `9081f0a`.

## Security headers (optional, needs Cloudflare)

GitHub Pages can't send custom headers, so the policy is set inside each page. That covers everything except clickjacking protection and a few extras. They need Cloudflare in front of the site, which means moving the domain's nameservers to Cloudflare. Then add these under **Rules > Transform Rules > Modify response header**, for all requests, as **Set static**:

| Header | Value |
| --- | --- |
| `Strict-Transport-Security` | `max-age=31536000` |
| `X-Content-Type-Options` | `nosniff` |
| `Content-Security-Policy` | `frame-ancestors 'self'` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `geolocation=(self), camera=(), microphone=(), payment=(), usb=()` |

Set **SSL/TLS** to **Full (strict)**. Leave Rocket Loader, Email Obfuscation and automatic Web Analytics off: they add scripts that the policy blocks. Don't move the site to *Cloudflare Pages* without care: it redirects `/page.html` to `/page`, which would change every address Google knows.

## Working on the site

```
npm ci              # once
npm test            # tests on the readable source
npm run build
npm run verify
SITE_ROOT=dist npm test   # the same tests on the protected build
```

- A new script or style needs no setup: the build finds what the pages load.
- A new kind of static file must be added to `STATIC_FILES` in `build/config.mjs`.
- A new outside service must be added to `connect-src` there, or browsers will block it.
- `onclick="..."` attributes don't work under the policy. Use `addEventListener`.
- To debug the live site, reproduce the problem on the readable source, which behaves the same.
