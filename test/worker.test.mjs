import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const MODULES = ["src/index.js", "public/world.js"].map((path) => ({ type: "ESModule", path, contents: readFileSync(path, "utf8") }));
const PW = "correct horse battery";
const PLACES = {
  sf: { country: "US", region: "California", city: "San Francisco", latitude: "37.77490", longitude: "-122.41940" },
  sh: { country: "CN", region: "Shanghai", city: "Shanghai", latitude: "31.22222", longitude: "121.45806" },
  tor: { country: "T1", region: "", city: "", latitude: "", longitude: "" },
};
async function start(bindings = {}) {
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: MODULES,
    compatibilityDate: "2026-10-01", d1Databases: ["DB"], bindings: { ADMIN_PASSWORD: PW, SITES: "", PUBLIC_MAP: "on", ...bindings } }));
  const f = (p, o) => mf.dispatchFetch("https://v.example" + p, o);
  const hit = (o = {}) => f("/hit", { method: "POST", cf: o.cf ?? PLACES.sf, body: o.raw ?? JSON.stringify({ h: "me.github.io", p: "/", r: "", s: "", ...o.body }),
    headers: { origin: "https://me.github.io", "user-agent": "Mozilla/5.0 Chrome/140", "cf-connecting-ip": o.ip ?? "1.1.1.1", ...o.headers } });
  const login = async (password = PW, ip = "9.9.9.9") => f("/api/login", { method: "POST", body: JSON.stringify({ password }), headers: { "cf-connecting-ip": ip } });
  const cookie = async () => (await login()).headers.get("set-cookie").split(";")[0];
  const stats = async (q = "") => (await f("/api/stats?since=0&today=0&week=0&month=0&chart=0" + q, { headers: { cookie: await cookie() } })).json();
  return { mf, f, hit, login, cookie, stats, db: await mf.getD1Database("DB") };
}
const run = (name, fn, bindings) => test(name, async () => { const s = await start(bindings); try { await fn(s); } finally { await s.mf.dispose(); } });

run("records place, source and page; empty database works", async ({ hit, stats }) => {
  assert.equal((await stats()).totals.total, 0);
  const r = await hit({ body: { p: "/pub/", r: "https://www.google.com/search?q=secret" } });
  assert.equal(r.status, 200); assert.equal((await r.json()).look, "auto"); assert.equal(r.headers.get("access-control-allow-origin"), "*");
  await hit({ ip: "2.2.2.2", cf: PLACES.sh, body: { r: "https://me.github.io/x" } });
  await hit({ ip: "3.3.3.3", cf: PLACES.tor, body: { s: "newsletter", r: "https://t.co/a" } });
  const s = await stats();
  assert.equal(s.totals.total, 3);
  assert.deepEqual(s.list.map((x) => [x.city, x.country, x.source, x.path]), [["", "", "newsletter", "/"], ["Shanghai", "CN", "", "/"], ["San Francisco", "US", "google.com", "/pub/"]]);
  assert.equal(s.places.length, 3); assert.equal(s.buckets.reduce((a, b) => a + b.n, 0), 3);
});

run("page views within 30 minutes are one visit; later is a new one", async ({ hit, stats, db }) => {
  await hit(); await hit({ body: { p: "/b" } });
  let s = await stats(); assert.equal(s.totals.total, 1); assert.equal(s.list[0].views, 2); assert.equal(s.list[0].path, "/");
  await db.prepare("UPDATE visits SET last = last - 1801").run();
  await hit(); s = await stats(); assert.equal(s.totals.total, 2);
  await hit({ headers: { "user-agent": "Mozilla/5.0 Firefox/140" } }); assert.equal((await stats()).totals.total, 3);
});

run("ignores bots and broken or hostile input", async ({ hit, stats, f }) => {
  await hit({ headers: { "user-agent": "Googlebot/2.1" } });
  await hit({ headers: { origin: "null" } });
  for (const raw of ["", "{", "null", "[]x", "5", "x".repeat(9000)]) assert.equal((await hit({ raw })).status, 204);
  assert.equal((await f("/hit")).status, 405);
  assert.equal((await stats()).totals.total, 0);
  await hit({ body: { p: "/" + "a".repeat(900), r: "not a url", s: "'); DROP TABLE visits;--\n<script>" } });
  await hit({ ip: "8.8.8.8", body: { p: { a: 1 }, r: 5, s: ["x"] } });
  const s = await stats(); assert.equal(s.totals.total, 2); assert.equal(s.list[1].path.length, 300); assert.ok(!s.list[1].source.includes("\n"));
});

run("never stores the IP address", async ({ hit, db }) => {
  await hit({ ip: "203.0.113.77" });
  assert.ok(!JSON.stringify((await db.prepare("SELECT * FROM visits").all()).results).includes("203.0.113"));
});

run("SITES limits who can write", async ({ hit, stats }) => {
  await hit(); await hit({ ip: "2.2.2.2", headers: { origin: "https://evil.example" } }); await hit({ ip: "4.4.4.4", headers: { origin: "https://www.other.org" } });
  assert.equal((await stats()).totals.total, 2);
}, { SITES: "https://me.github.io/, other.org" });

run("data needs the password; cookies cannot be forged", async ({ f, login, hit }) => {
  await hit();
  for (const p of ["/api/stats", "/api/export.csv"]) {
    assert.equal((await f(p)).status, 401);
    assert.equal((await f(p, { headers: { cookie: "hv_session=9999999999." + "a".repeat(64) } })).status, 401);
  }
  assert.equal((await login("nope")).status, 401);
  const c = (await login()).headers.get("set-cookie"); assert.match(c, /HttpOnly/); assert.match(c, /Secure/); assert.match(c, /SameSite=Strict/);
  const later = c.split(";")[0].replace(/=(\d+)/, (_, n) => "=" + (+n + 5));
  assert.equal((await f("/api/stats", { headers: { cookie: later } })).status, 401);
});

run("password guessing is slowed, per address", async ({ login }) => {
  for (let i = 0; i < 10; i++) assert.equal((await login("x" + i)).status, 401);
  assert.equal((await login()).status, 429); assert.equal((await login(PW, "5.5.5.5")).status, 200);
});

for (const pw of ["short", "publi", "public1"]) run(`too short a password never opens the dashboard: ${pw}`, async ({ f, login }) => {
  assert.equal((await login(pw)).status, 503); assert.equal((await f("/api/stats")).status, 503);
}, { ADMIN_PASSWORD: pw });

for (const pw of ["", "public", " Public "]) run(`"${pw}" as password: anyone can read, nobody can export, IDs still use a random secret`, async ({ hit, f, db, login }) => {
  await hit();
  const r = await f("/api/stats?since=0"); assert.equal(r.status, 200);
  const j = await r.json(); assert.equal(j.totals.total, 1); assert.equal(j.open, true); assert.ok(!("visitor" in j.list[0]));
  assert.equal((await f("/api/export.csv")).status, 503); assert.equal((await login(pw)).status, 503);
  assert.ok((await db.prepare("SELECT v FROM meta WHERE k = 'salt'").first()).v.length > 60);
}, { ADMIN_PASSWORD: pw });

run("filters, ranges and paging", async ({ hit, stats, db }) => {
  await hit({ body: { r: "https://google.com/" } }); await hit({ ip: "2.2.2.2", cf: PLACES.sh });
  let s = await stats("&source=google.com"); assert.equal(s.totals.total, 1); assert.equal(s.places.length, 1); assert.equal(s.sources.length, 2);
  s = await stats("&source="); assert.equal(s.list[0].city, "Shanghai");
  s = await stats("&country=US&region=California&city=San+Francisco"); assert.equal(s.totals.total, 1); assert.equal(s.places.length, 2);
  await db.prepare("WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM c WHERE i < 250) INSERT INTO visits (ts,last,visitor,source,country,region,city) SELECT 1000+i,1000+i,'z','','','','' FROM c").run();
  let page = await stats(), ids = page.list.map((r) => r.id); assert.equal(ids.length, 100);
  while (page.more) { page = await stats("&before=" + ids.at(-1)); ids.push(...page.list.map((r) => r.id)); }
  assert.equal(new Set(ids).size, 252);
  assert.equal((await stats()).totals.total, 252);
});

run("CSV cannot smuggle spreadsheet formulas", async ({ hit, f, cookie }) => {
  await hit({ body: { s: '=HYPERLINK("x"),1' } });
  const t = await (await f("/api/export.csv", { headers: { cookie: await cookie() } })).text();
  assert.match(t, /"'=HYPERLINK\(""x""\),1"/);
});

run("public map shows totals only", async ({ hit, f }) => {
  assert.match(await (await f("/map.svg")).text(), /Be the first to drop by/); // an empty map must not stick
  await hit({ body: { p: "/private-page", r: "https://ref.example/" } }); await hit({ ip: "2.2.2.2", cf: PLACES.sh });
  const r = await f("/map.svg"), t = await r.text();
  assert.match(r.headers.get("content-type"), /svg/); assert.match(t, /2 visits from 2 countries/);
  assert.equal((t.match(/class="v"/g) || []).length, 2); assert.ok(!/private-page|ref\.example|San Francisco|37\.77/.test(t));
});
run("map takes the page's color and ignores bad ones", async ({ hit, f }) => {
  await hit();
  const get = async (q) => (await f("/map.svg" + q)).text();
  assert.match(await get("?ink=3a2f2a"), /stroke="#3a2f2a"/); assert.ok(!(await get("?ink=3a2f2a")).includes('fill="url(#b)"'));
  assert.ok((await get("?theme=dark")).includes('fill="url(#b)"'));
  for (const q of ["", "?theme=light", "?theme=constructor", '?ink="><script>', "?ink=zzzzzz"]) { const t = await get(q); assert.match(t, /stroke="#10262e"/, q); assert.ok(!t.includes("<script")); }
});
run("map color and count can be changed", async ({ hit, f }) => {
  await hit();
  const get = async (q) => (await f("/map.svg" + q)).text();
  assert.match(await get("?accent=7048e8"), /fill="#7048e8"/); assert.match(await get("?theme=dark&accent=7048e8"), /fill="#7048e8"/);
  assert.ok(!(await get("?count=off")).includes("<text")); assert.ok(!(await get('?accent="onload=x')).includes("onload"));
});
const post = (f, p, body, cookie = "") => f(p, { method: "POST", body: JSON.stringify(body), headers: { cookie } });
run("open dashboard: first to save owns the settings, others cannot change them", async ({ f, hit }) => {
  let j = await (await f("/api/style")).json(); assert.equal(j.free, true); assert.equal(j.can, false); assert.equal(j.key, undefined);
  const first = await post(f, "/api/style", { look: "dark", size: 400, color: "#7048e8" }); assert.equal(first.status, 200);
  const cookie = first.headers.get("set-cookie").split(";")[0]; assert.match(first.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
  const { key } = await first.json(); assert.equal(key.length, 72);
  j = await (await f("/api/style")).json(); assert.equal(j.can, false); assert.equal(j.free, false); assert.ok(!JSON.stringify(j).includes(key));
  for (const c of ["", "hv_owner=" + "a".repeat(72)]) assert.equal((await post(f, "/api/style", { look: "light" }, c)).status, 403);
  assert.equal((await post(f, "/api/owner", { key: "b".repeat(72) })).status, 403); assert.equal((await post(f, "/api/owner", { key: "" })).status, 403);
  const other = await post(f, "/api/owner", { key }); assert.equal(other.status, 200);
  assert.equal((await post(f, "/api/style", { size: 300 }, other.headers.get("set-cookie").split(";")[0])).status, 200);
  assert.equal((await post(f, "/api/style", { look: "dark", size: 640 }, cookie)).status, 200);
  const st = await (await f("/style.json")).json(); assert.equal(st.size, 640); assert.equal(st.link, true);
  const h = await hit(); assert.equal((await h.json()).size, 640);
}, { ADMIN_PASSWORD: "public" });
run("private dashboard: only the password holder can change settings; the map never links to it", async ({ f, cookie }) => {
  assert.equal((await post(f, "/api/style", { size: 300 })).status, 403); assert.equal((await post(f, "/api/owner", { key: "" })).status, 403);
  const r = await post(f, "/api/style", { size: 300 }, await cookie()); assert.equal(r.status, 200); assert.equal((await r.json()).key, undefined);
  const st = await (await f("/style.json")).json(); assert.equal(st.size, 300); assert.equal(st.link, false);
});
run("bad settings fall back to safe values", async ({ f, cookie }) => {
  const c = await cookie();
  for (const b of [null, [], 5, { look: "<script>", color: 'red"', ink: {}, size: "huge", align: 1, count: "x", extra: "y".repeat(500) }])
    { const { style } = await (await post(f, "/api/style", b, c)).json(); assert.deepEqual(style, { look: "auto", color: "", ink: "", size: 520, align: "center", count: true, link: true, show: true }); }
  assert.equal((await post(f, "/api/style", { size: 99999 }, c).then((r) => r.json())).style.size, 1200);
  assert.equal((await f("/api/style", { method: "POST", body: "{", headers: { cookie: c } })).status, 400);
});
run("public map can be turned off", async ({ f }) => assert.equal((await f("/map.svg")).status, 404), { PUBLIC_MAP: "off" });

run("a broken database never breaks the visited site", async ({ hit, db, stats }) => {
  await stats(); await db.prepare("DROP TABLE visits").run();
  assert.equal((await hit()).status, 204);
});
