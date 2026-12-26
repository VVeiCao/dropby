import { DOTS, daylight, MAP_W, MAP_H, project } from "../public/world.js";

const SESSION_GAP = 30 * 60;        // seconds without a page view before a new visit starts
const LOGIN_DAYS = 30;
const PAGE_SIZE = 100;
const MAX_CSV = 50000;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|scrapy|httpclient|facebookexternalhit|embedly/i;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS visits (
    id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, last INTEGER NOT NULL, visitor TEXT NOT NULL,
    host TEXT, path TEXT, source TEXT NOT NULL, country TEXT, region TEXT, city TEXT,
    lat REAL, lon REAL, views INTEGER NOT NULL DEFAULT 1)`,
  `CREATE INDEX IF NOT EXISTS visits_ts ON visits (ts)`,
  `CREATE INDEX IF NOT EXISTS visits_visitor ON visits (visitor, last)`,
  // Running totals, so the public map never has to scan the visits table.
  `CREATE TABLE IF NOT EXISTS places (
    country TEXT NOT NULL, region TEXT NOT NULL, city TEXT NOT NULL,
    lat REAL, lon REAL, n INTEGER NOT NULL, PRIMARY KEY (country, region, city)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS logins (who TEXT NOT NULL, ts INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
];
let ready;
// Creates the tables on first use and returns this install's random secret, used to make visitor IDs.
const setup = (db) => (ready ??= db.batch([
  ...SCHEMA.map((s) => db.prepare(s)),
  db.prepare("INSERT OR IGNORE INTO meta VALUES ('salt', ?)").bind(crypto.randomUUID() + crypto.randomUUID()),
  db.prepare("SELECT v FROM meta WHERE k = 'salt'"),
]).then((r) => r.at(-1).results[0].v).catch((e) => { ready = undefined; throw e; }));

const now = () => Math.floor(Date.now() / 1000);
const clip = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, n) : "");
const enc = new TextEncoder();
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const out = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
  return [...out].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function sameText(a, b) { // both are fixed-length digests
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

const hasPassword = (env) => !isOpen(env) && String(env.ADMIN_PASSWORD).length >= 8;

// "public" (or nothing) means the dashboard is open to anyone with the address.
const isOpen = (env) => /^\s*(public)?\s*$/i.test(env.ADMIN_PASSWORD || "");

const allowedSites = (env) => String(env.SITES || "").toLowerCase().split(/[\s,]+/).filter(Boolean)
  .map((s) => s.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, ""));

// ---------- how the map looks on the owner's website ----------
const HEX = /^#[0-9a-f]{6}$/i, pick = (v, list) => (list.includes(v) ? v : list[0]);
const cleanStyle = (o) => {
  o = o && typeof o === "object" ? o : {};
  return {
    look: pick(o.look, ["auto", "light", "dark"]), color: HEX.test(o.color) ? o.color : "", ink: HEX.test(o.ink) ? o.ink : "",
    size: Math.min(1200, Math.max(160, Math.round(Number(o.size)) || 520)), align: pick(o.align, ["center", "left", "right"]),
    count: o.count !== false, link: o.link !== false, show: o.show !== false,
  };
};
let styleMemo = { at: 0, style: null };
async function getStyle(env) {
  if (!styleMemo.style || now() - styleMemo.at > 20) {
    await setup(env.DB);
    const row = await env.DB.prepare("SELECT v FROM meta WHERE k = 'style'").first();
    let saved = null; try { saved = JSON.parse(row.v); } catch {}
    styleMemo = { at: now(), style: cleanStyle(saved) };
  }
  return styleMemo.style;
}
// What the website gets: the map links to the dashboard only if the dashboard is open to everyone.
const siteStyle = async (env) => { const s = await getStyle(env); return { ...s, link: s.link && isOpen(env), show: s.show && mapOn(env) }; };
const mapOn = (env) => String(env.PUBLIC_MAP).toLowerCase() !== "off";
const CORS = { "access-control-allow-origin": "*" };

// With a password, the owner is whoever signed in. On an open dashboard, the first browser to save becomes the owner.
const ownerKey = async (env) => { await setup(env.DB); return (await env.DB.prepare("SELECT v FROM meta WHERE k = 'owner'").first())?.v || ""; };
const ownerCookie = (key, url) => ({ "set-cookie": setCookie(key, 400 * 86400, url, "hv_owner") });
async function owner(req, env) {
  if (!isOpen(env)) return { can: await signedIn(req, env), free: false };
  const key = await ownerKey(env), m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)hv_owner=([0-9a-f-]{72})/);
  return { can: !!key && !!m && sameText(m[1], key), free: !key, key };
}
async function styleApi(req, env, url) {
  let who = await owner(req, env), headers = {};
  if (req.method === "POST") {
    let body; try { body = JSON.parse((await req.text()).slice(0, 2000)); } catch { return json({ error: "bad" }, 400); }
    if (!who.can && who.free) {
      const mine = crypto.randomUUID() + crypto.randomUUID();
      await env.DB.prepare("INSERT OR IGNORE INTO meta VALUES ('owner', ?)").bind(mine).run();
      const key = await ownerKey(env);
      if (key === mine) { who = { can: true, free: false, key }; headers = ownerCookie(key, url); }
    }
    if (!who.can) return json({ error: isOpen(env) ? "not_owner" : "login" }, 403);
    const style = cleanStyle(body);
    await env.DB.prepare("INSERT INTO meta VALUES ('style', ?1) ON CONFLICT DO UPDATE SET v = ?1").bind(JSON.stringify(style)).run();
    styleMemo = { at: now(), style };
  }
  return json({ style: await getStyle(env), can: who.can, free: who.free, open: isOpen(env), key: who.can && isOpen(env) ? who.key : undefined }, 200, headers);
}
async function claim(req, env, url) {
  let given = ""; try { given = String((await req.json()).key || ""); } catch {}
  const key = isOpen(env) ? await ownerKey(env) : "";
  return key && sameText(given, key) ? json({ ok: true }, 200, ownerCookie(key, url)) : json({ error: "wrong" }, 403);
}

// ---------- recording ----------
async function hit(req, env) {
  const done = new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
  if (Number(req.headers.get("content-length") || 0) > 4096) return done;
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua)) return done;
  let b;
  try { b = JSON.parse((await req.text()).slice(0, 4096)); } catch { return done; }
  if (!b || typeof b !== "object") return done;

  const strip = (h) => h.toLowerCase().replace(/^www\./, "");
  let host = "";
  try { host = strip(new URL(req.headers.get("origin")).hostname); } catch { return done; }
  const sites = allowedSites(env);
  if (sites.length && !sites.includes(host)) return done;

  let source = clip(b.s, 100);
  if (!source && b.r) {
    try { const r = strip(new URL(b.r).hostname); if (r !== host) source = clip(r, 100); } catch {}
  }
  const cf = req.cf || {}, t = now();
  const country = /^[A-Z]{2}$/.test(cf.country || "") ? cf.country : "";
  const region = clip(cf.region, 100), city = clip(cf.city, 100);
  const num = (v) => (v != null && v !== "" && Number.isFinite(+v) ? Math.round(+v * 100) / 100 : null);
  const lat = num(cf.latitude), lon = num(cf.longitude);
  // The IP address is only used here, to tell visitors apart for one day. It is never stored.
  const ip = req.headers.get("cf-connecting-ip") || "";
  const salt = await setup(env.DB);
  const visitor = (await hmac(salt, `v|${new Date().toISOString().slice(0, 10)}|${ip}|${ua}`)).slice(0, 24);

  const cont = await env.DB.prepare(
    `UPDATE visits SET last = ?1, views = views + 1 WHERE id =
     (SELECT id FROM visits WHERE visitor = ?2 AND last > ?3 ORDER BY last DESC LIMIT 1)`
  ).bind(t, visitor, t - SESSION_GAP).run();
  const answer = async () => { try { return json(await siteStyle(env), 200, CORS); } catch { return done; } };
  if (cont.meta.changes) return answer();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO visits (ts, last, visitor, host, path, source, country, region, city, lat, lon)
      VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`)
      .bind(t, visitor, host, clip(b.p, 300), source, country, region, city, lat, lon),
    env.DB.prepare(`INSERT INTO places (country, region, city, lat, lon, n) VALUES (?1, ?2, ?3, ?4, ?5, 1)
      ON CONFLICT DO UPDATE SET n = n + 1`).bind(country, region, city, lat, lon),
  ]);
  return answer();
}

// ---------- login ----------
const cookieName = "hv_session";
async function signedIn(req, env) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${cookieName}=(\\d+)\\.([0-9a-f]{64})`));
  if (!m || !hasPassword(env) || +m[1] < now()) return false;
  return sameText(m[2], await hmac(env.ADMIN_PASSWORD, `s|${m[1]}`));
}
async function login(req, env, url) {
  if (!hasPassword(env)) return json({ error: "no_password" }, 503);
  await setup(env.DB);
  const t = now();
  const who = (await hmac(env.ADMIN_PASSWORD, `l|${req.headers.get("cf-connecting-ip") || ""}`)).slice(0, 24);
  const { n } = await env.DB.prepare("SELECT count(*) AS n FROM logins WHERE who = ? AND ts > ?").bind(who, t - 900).first();
  if (n >= 10) return json({ error: "too_many" }, 429);
  let given = "";
  try { given = String((await req.json()).password ?? ""); } catch {}
  if (!sameText(await hmac("cmp", given), await hmac("cmp", env.ADMIN_PASSWORD))) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM logins WHERE ts <= ?").bind(t - 900),
      env.DB.prepare("INSERT INTO logins VALUES (?, ?)").bind(who, t),
    ]);
    return json({ error: "wrong" }, 401);
  }
  const exp = t + LOGIN_DAYS * 86400;
  return json({ ok: true }, 200, { "set-cookie": setCookie(`${exp}.${await hmac(env.ADMIN_PASSWORD, `s|${exp}`)}`, LOGIN_DAYS * 86400, url) });
}
const setCookie = (v, age, url, name = cookieName) =>
  `${name}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol === "https:" ? "; Secure" : ""}`;

// ---------- reading ----------
function filters(q) {
  const where = [], args = [];
  const add = (sql, ...v) => { where.push(sql); args.push(...v); };
  if (q.has("source")) add("source = ?", q.get("source"));
  if (q.has("city")) add("country = ? AND region = ? AND city = ?", q.get("country") || "", q.get("region") || "", q.get("city"));
  return { where, args, add, sql: () => (where.length ? " WHERE " + where.join(" AND ") : "") };
}
const int = (q, k) => { const v = Math.floor(Number(q.get(k))); return Number.isFinite(v) && v > 0 ? v : 0; };

async function stats(env, q) {
  await setup(env.DB);
  const since = int(q, "since"), chartSince = int(q, "chart");
  const all = filters(q);
  const ranged = filters(q); ranged.add("ts >= ?", since);
  const chart = filters(q); chart.add("ts >= ?", chartSince);
  const list = filters(q); list.add("ts >= ?", since);
  if (int(q, "before")) list.add("id < ?", int(q, "before"));
  const run = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  const listQ = run(`SELECT id, ts, city, region, country, source, host, path, views FROM visits${list.sql()} ORDER BY id DESC LIMIT ${PAGE_SIZE + 1}`, ...list.args);
  const page = (rows) => ({ list: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE });
  if (int(q, "before")) return page((await listQ.all()).results);

  // When a row is selected, its own panel keeps showing the other rows.
  const only = (drop) => { const p = new URLSearchParams(q); drop.forEach((k) => p.delete(k)); const f = filters(p); f.add("ts >= ?", since); return f; };
  const src = only(["source"]), plc = only(["city", "region", "country"]);
  const [totals, buckets, sources, places, rows] = await env.DB.batch([
    run(`SELECT count(*) AS total, coalesce(sum(ts >= ?), 0) AS today, coalesce(sum(ts >= ?), 0) AS week, coalesce(sum(ts >= ?), 0) AS month, min(ts) AS first FROM visits${all.sql()}`,
      int(q, "today"), int(q, "week"), int(q, "month"), ...all.args),
    run(`SELECT ts / 900 * 900 AS t, count(*) AS n FROM visits${chart.sql()} GROUP BY 1`, ...chart.args),
    run(`SELECT source, count(*) AS n FROM visits${src.sql()} GROUP BY 1 ORDER BY n DESC, source LIMIT 50`, ...src.args),
    run(`SELECT country, region, city, avg(lat) AS lat, avg(lon) AS lon, count(*) AS n FROM visits${plc.sql()} GROUP BY 1, 2, 3 ORDER BY n DESC LIMIT 1000`, ...plc.args),
    listQ,
  ]);
  return { totals: totals.results[0], buckets: buckets.results, sources: sources.results, places: places.results, ...page(rows.results) };
}

async function csv(env, q) {
  await setup(env.DB);
  const f = filters(q); f.add("ts >= ?", int(q, "since"));
  const { results } = await env.DB.prepare(
    `SELECT ts, city, region, country, source, host, path, views FROM visits${f.sql()} ORDER BY id DESC LIMIT ${MAX_CSV}`).bind(...f.args).all();
  const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = results.map((r) => [new Date(r.ts * 1000).toISOString(), r.city, r.region, r.country, r.source || "direct", r.host, r.path, r.views].map(cell).join(","));
  return new Response("\ufeff" + ["time_utc,city,region,country,source,site,page,views", ...lines].join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="visitors.csv"', "cache-control": "no-store" },
  });
}

// ---------- public map: totals only, never single visits ----------
let memo = { at: 0, rows: [] };
async function mapSvg(env, q) {
  if (!memo.rows.length || now() - memo.at > 60) {
    await setup(env.DB);
    const { results } = await env.DB.prepare("SELECT country, lat, lon, n FROM places ORDER BY n DESC LIMIT 3000").all();
    memo = { at: now(), rows: results };
  }
  // Light by default, on a transparent background. ?theme=dark is a dark card. ?ink=rrggbb (a page's text color) takes on that page's tone.
  const given = q.get("ink") || "";
  const ink = /^[0-9a-f]{6}$/i.test(given) ? "#" + given : q.get("theme") === "dark" ? "" : "#10262e";
  const onDark = !ink || [1, 3, 5].reduce((sum, i, k) => sum + parseInt(ink.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0) > 140;
  const c = ink
    ? { land: ink, landO: onDark ? 0.24 : 0.2, day: ink, dayO: onDark ? 0.36 : 0.34, text: ink, sub: ink, subO: 0.62 }
    : { land: "#2f6069", landO: 1, day: "#6fa3a8", dayO: 1, text: "#f4e9dc", sub: "#8fb0b3", subO: 1 };
  const accent = /^[0-9a-f]{6}$/i.test(q.get("accent") || "") ? "#" + q.get("accent") : "";
  c.glow = accent || (onDark ? "#ff9a55" : "#f07f3c"); c.core = accent || (onDark ? "#ffd3a3" : "#e8692a");
  const bins = new Map();
  let total = 0; const countries = new Set();
  for (const r of memo.rows) {
    total += r.n; if (r.country) countries.add(r.country);
    if (r.lat == null || r.lon == null) continue;
    const key = `${Math.round(r.lat / 2) * 2},${Math.round(r.lon / 2) * 2}`; // about 200 km, so nobody can be singled out
    bins.set(key, (bins.get(key) || 0) + r.n);
  }
  const top = [...bins].sort((x, y) => y[1] - x[1]), max = Math.max(1, top[0]?.[1] || 1);
  const spots = top.map(([k, n], i) => {
    const [x, y] = project(...k.split(",").map(Number)).map((v) => v.toFixed(1)), r = 2.6 + 3.6 * Math.sqrt(n / max);
    return `<g class="v" transform="translate(${x} ${y})"><circle${i < 16 ? ` class="g" style="animation-delay:-${((i * 1.3) % 5).toFixed(1)}s"` : ""} r="${(r * 5.5).toFixed(1)}" fill="url(#g)"/><circle r="${r.toFixed(1)}" fill="${c.core}"/></g>`;
  }).reverse().join("");
  const num = (n) => n.toLocaleString("en-US");
  const label = total ? `${num(total)} ${total === 1 ? "visit" : "visits"} from ${num(countries.size)} ${countries.size === 1 ? "country" : "countries"}` : "Be the first to drop by";
  const pad = ink ? 12 : 44, w = MAP_W + pad * 2, count = q.get("count") !== "off", base = MAP_H + pad + (ink ? 50 : 62), h = count ? base + (ink ? 16 : 38) : MAP_H + pad * 2;
  const visits = total === 1 ? "visit" : "visits", places = `${num(countries.size)} ${countries.size === 1 ? "country" : "countries"}`, soft = `fill="${c.sub}" fill-opacity="${c.subO}"`;
  const caption = !count ? "" : !total ? `<text x="${w / 2}" y="${base}" text-anchor="middle" font-size="27" ${soft}>${label}</text>`
    : ink ? `<text x="${w / 2}" y="${base}" text-anchor="middle" font-size="26" ${soft}><tspan font-weight="600" fill="${c.text}" fill-opacity=".9">${num(total)}</tspan> ${visits} from ${places}</text>`
    : `<text x="${pad + 6}" y="${base}" font-size="36" font-weight="600" fill="${c.text}">${num(total)}<tspan dx="12" font-size="25" font-weight="400" fill="${c.sub}">${visits}</tspan></text><text x="${w - pad - 6}" y="${base}" text-anchor="end" font-size="25" ${soft}>${places}</text>`;
  const back = !ink ? `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0f3a43"/><stop offset="1" stop-color="#071d24"/></linearGradient>` : "";
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><defs>${back}<radialGradient id="g"><stop stop-color="${c.glow}" stop-opacity=".85"/><stop offset=".35" stop-color="${c.glow}" stop-opacity=".28"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient><filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="26"/></filter><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${MAP_W}" height="${MAP_H}"><path d="${daylight(Date.now())}" fill="#fff" filter="url(#s)"/></mask><path id="d" d="${DOTS}" fill="none" stroke-width="3.5" stroke-linecap="round"/></defs><style>text{font-family:Geist,Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.2px}.g{animation:g 5s ease-in-out infinite}@keyframes g{50%{opacity:.45}}@media(prefers-reduced-motion:reduce){.g{animation:none}}</style>${back && `<rect width="${w}" height="${h}" rx="36" fill="url(#b)"/>`}<g transform="translate(${pad} ${pad})"><use href="#d" stroke="${c.land}" stroke-opacity="${c.landO}"/><g mask="url(#m)"><use href="#d" stroke="${c.day}" stroke-opacity="${c.dayO}"/></g>${spots}</g>${caption}</svg>`, {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": total ? "public, max-age=300" : "no-store", "access-control-allow-origin": "*", "x-content-type-options": "nosniff" },
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, m = req.method;
    if (p === "/hit") {
      if (m !== "POST") return new Response(null, { status: 405 });
      try { return await hit(req, env); } catch (e) { console.error("hit", e); return new Response(null, { status: 204 }); }
    }
    try {
      if (p === "/map.svg" && m === "GET") {
        if (!mapOn(env)) return new Response("Not found", { status: 404 });
        return await mapSvg(env, url.searchParams);
      }
      if (p === "/style.json" && m === "GET") return json(await siteStyle(env), 200, CORS);
      if (p === "/api/style" && (m === "GET" || m === "POST")) return await styleApi(req, env, url);
      if (p === "/api/owner" && m === "POST") return await claim(req, env, url);
      if (p === "/api/login" && m === "POST") return await login(req, env, url);
      if (p === "/api/logout" && m === "POST") return json({ ok: true }, 200, { "set-cookie": setCookie("", 0, url) });
      if (p === "/api/stats" || p === "/api/export.csv") {
        const open = isOpen(env) && p === "/api/stats";
        if (!open && !hasPassword(env)) return json({ error: "no_password" }, 503);
        if (!open && !(await signedIn(req, env))) return json({ error: "login" }, 401);
        return p === "/api/stats" ? json({ ...(await stats(env, url.searchParams)), open }) : await csv(env, url.searchParams);
      }
    } catch (e) {
      console.error(p, e);
      return json({ error: /limit/i.test(String(e)) ? "limit" : "server" }, 500);
    }
    return new Response("Not found", { status: 404 });
  },
};
