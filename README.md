<div align="center">

# Dropby

**See who drops by your homepage: a live map, daily chart and visit log.**<br>
Runs on your own free Cloudflare account, so no shared counter site can break it.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VVeiCao/dropby)

[中文](README.zh.md) · [Set up](#set-up) · [FAQ](#faq) · MIT license

<img src="docs/dashboard.png" width="820" alt="Dashboard with visit counts, daily chart, world map, sources and visit log">

<sub>Demo data</sub>

</div>

> [!NOTE]
> **Testing.** All local tests pass. The one-click deploy is still being tried out on a live account.

## Set up

**1. Click the button above.** Sign in to [Cloudflare](https://dash.cloudflare.com/sign-up) and GitHub (both free), then choose an `ADMIN_PASSWORD` of at least 8 characters. Everything else can stay as it is.

**2. Paste one line into your website**, before `</body>`:

```html
<script defer src="https://YOUR-WORKER.workers.dev/t.js"></script>
```

**3. Open `https://YOUR-WORKER.workers.dev`** and sign in with your password.

`YOUR-WORKER.workers.dev` is the address Cloudflare shows after step 1.

## Put the map on your page

<img src="docs/map.png" width="420" alt="World map with dots and a total visit count">

```html
<img src="https://YOUR-WORKER.workers.dev/map.svg" width="400" alt="Visitor map" onerror="this.remove()">
```

Optional. Everyone can see it, but it only shows totals. For dark pages, add `?theme=dark` to the address.

## Don't count yourself

Open `your-website/?notrack=1` once in each browser you use. To undo, open `your-website/?notrack=0`.

## FAQ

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
| `ADMIN_PASSWORD` | Cloudflare → your Worker → Settings → Variables and Secrets | Dashboard password. Changing it signs everyone out. |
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

<sub>Map outline: [Natural Earth](https://www.naturalearthdata.com/), public domain.</sub>
