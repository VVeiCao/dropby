<div align="center">

<img src="public/logo.svg" width="96" alt="">

# Dropby

**See who drops by your homepage: a live map, daily chart and visit log.**<br>
Runs on your own free Cloudflare account, so no shared counter site can break it.

[中文](README.zh.md) · [Set up](#set-up) · [FAQ](#faq) · MIT license

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/dashboard-dark.png"><img src="docs/dashboard.png" width="820" alt="Dashboard with visit counts, daily chart, world map, sources and visit log"></picture>

<sub>Demo data</sub>

</div>

## Set up

About 5 minutes, no coding. You need a website whose HTML you can edit, such as GitHub Pages.

### 1. Create two free accounts

[GitHub](https://github.com/signup) and [Cloudflare](https://dash.cloudflare.com/sign-up). Skip this if you have them.

### 2. Deploy your own copy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VVeiCao/dropby)

Click the button.

**First time only: connect GitHub.** Click **New GitHub connection**, pick **your own account** (not an organization), then click **Install & Authorize**. Cloudflare needs this to save your copy of Dropby on your GitHub. You then land on a "Select a repository" page. Ignore it and **click the Deploy to Cloudflare button above again**.

Now fill in the form:

1. **Git account:** choose your account.
2. **ADMIN_PASSWORD:** make up a password of at least 8 characters. You need it to open your dashboard.
3. **SITES:** type your website without `https://`, for example `yourname.github.io`.
4. Leave everything else as it is and click **Deploy**. Wait until it finishes.

Cloudflare then shows your address. It looks like `https://dropby.yourname.workers.dev`. Copy it.

### 3. Add one line to your website

Open your site's HTML file (usually `index.html`), paste this just before `</body>`, and put in your own address:

```html
<script defer src="https://dropby.yourname.workers.dev/t.js"></script>
```

Save and publish your site.

### 4. Check that it works

Visit your website, then click the map, or open your address from step 2, and enter your password. Your own visit should be at the top of the list, and the map should be at the bottom of your website. After that, [stop counting yourself](#dont-count-yourself).

Nothing there? Turn off your ad blocker, check that the address in step 3 is yours, and check that `SITES` matches your website.

## The map on your page

<div align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/map-dark.svg"><img src="docs/map.svg" width="560" alt="World map with a warm light for each visitor location"></picture></div>

It appears at the bottom of your page by itself and takes on your page's own colors, light or dark. Each light is a place someone visited from, and the brighter side of the world is where it is daytime right now. It shows totals and rough locations only.

**To change how it looks:** open your dashboard, click **Settings** and enter your password. Pick the size, colors and position with a live preview. Your website shows the change the next time it loads, with no code to edit.

<details>
<summary>Prefer to set it in code?</summary><br>

Options on the script line win over the ones in Settings, e.g. `<script defer data-size="400" src="..."></script>`:

| Option | Values |
|---|---|
| `data-size` | Width, e.g. `400` (pixels) or `60%` |
| `data-color` | Color of the lights, any CSS color |
| `data-ink` | Color of the map and text. By default it matches your page. |
| `data-theme` | `light`, or `dark` for a dark card |
| `data-align` | `left`, `center`, `right` |
| `data-count` | `off` hides the visit count |
| `data-link` | `off` stops the map from opening your dashboard |
| `data-map` | `off` hides the map and only counts visits |

To place the map yourself, add `<div id="dropby-map"></div>` where you want it. To use it as a picture, e.g. in a GitHub profile: `![Visitors](https://dropby.yourname.workers.dev/map.svg)`, or `map.svg?theme=dark`.
</details>

## Don't count yourself

Open `your-website/?notrack=1` once in each browser you use. To undo, open `your-website/?notrack=0`.

## FAQ

<details>
<summary><b>Who can see my dashboard?</b></summary><br>

Only you. Clicking the map opens your dashboard, but it asks for your password. Visitors only see the map on your page, with totals and rough locations. To let everyone look, turn on "Let anyone see this dashboard without a password" in **Settings**. Changing settings and exporting always need the password.
</details>

<details>
<summary><b>Is it really free?</b></summary><br>

For a personal site, yes. Cloudflare's free plan has daily limits ([Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/)) far above normal homepage traffic. If you ever pass them, counting pauses until 00:00 UTC. Your website keeps working.
</details>

<details>
<summary><b>What does it store about visitors?</b></summary><br>

Time, estimated city, the site they came from, the first page and the number of pages. It sets no cookies on your website and never stores IP addresses. Visitors are told apart by an ID that changes every day. Check whether your local rules ask for a privacy notice.
</details>

<details>
<summary><b>Why is a city wrong, or a visit missing?</b></summary><br>

Cities are estimated from the IP address, and a VPN shows the VPN's city. Some ad blockers stop the script. Common bots are skipped on purpose. Pages opened within 30 minutes of each other count as one visit.
</details>

<details>
<summary><b>I keep being counted</b></summary><br>

Private windows forget the opt-out, and Safari may forget it after about a week without a visit. Open `?notrack=1` again.
</details>

<details>
<summary><b>How do I change the settings?</b></summary><br>

| Setting | Where | What it does |
|---|---|---|
| `ADMIN_PASSWORD` | Cloudflare → your Worker → Settings → Variables and Secrets | Password for your dashboard. Changing it signs you out everywhere. |
| `SITES` | `wrangler.jsonc` in your copy of this repo | Only accept visits from these sites, e.g. `yourname.github.io`. Separate with commas. Empty accepts any site. |
| `PUBLIC_MAP` | `wrangler.jsonc` in your copy of this repo | `off` hides the public map. |
</details>

<details>
<summary><b>How do I run it on my computer?</b></summary><br>

```sh
npm install
echo 'ADMIN_PASSWORD="local-password"' > .dev.vars
npm run dev
npm test
```

`scripts/demo-data.mjs` explains how to load demo visits.
</details>

<sub>Map outline: [Natural Earth](https://www.naturalearthdata.com/), public domain. Typeface: [Geist](https://github.com/vercel/geist-font), SIL Open Font License.</sub>
