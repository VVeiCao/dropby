import { daylight, DOTS, MAP_W, MAP_H, project } from "/world.js";
const T = {
  en: { title: "Visitors", password: "Password", signin: "Sign in", refresh: "Refresh", embed: "Map for my site", export: "Export CSV", signout: "Sign out", dark: "Dark", light: "Light", other: "中文",
    today: "Today", week: "This week", month: "This month", all: "All time", map: "Where visitors are", sources: "Where they came from", more: "Show more",
    list: "Visits", chart: (n) => `Visits per day, last ${n} days`, time: "Time", country: "Country", city: "City", region: "Region", source: "Source", page: "First page", views: "Pages",
    direct: "Direct or unknown", unknown: "Unknown", none: "No visits in this period yet.", clear: "Show all", visits: (n) => `${n.toLocaleString("en")} visit${n === 1 ? "" : "s"}`, updated: "Updated",
    no_password: "ADMIN_PASSWORD is too short. Use at least 8 characters in your Cloudflare Worker settings, then reload this page.", open: "Anyone with this address can see this page. To make it private, change ADMIN_PASSWORD from \"public\" to a password in your Cloudflare Worker settings.", wrong: "Wrong password.", too_many: "Too many tries. Wait 15 minutes.",
    limit: "Today's free Cloudflare quota is used up. It resets at 00:00 UTC.", server: "Could not load the data. Try Refresh.", login: "Please sign in again." },
  zh: { title: "访客", password: "密码", signin: "登录", refresh: "刷新", embed: "放到主页", export: "导出 CSV", signout: "退出", dark: "深色", light: "浅色", other: "English",
    today: "今天", week: "本周", month: "本月", all: "全部", map: "访客在哪里", sources: "从哪里来", more: "显示更多",
    list: "访问记录", chart: (n) => `每日访问量（最近 ${n} 天）`, time: "时间", country: "国家/地区", city: "城市", region: "区域", source: "来源", page: "进入页面", views: "浏览页数",
    direct: "直接访问或未知", unknown: "未知", none: "这段时间还没有访问。", clear: "显示全部", visits: (n) => `${n.toLocaleString("zh")} 次访问`, updated: "更新于",
    no_password: "ADMIN_PASSWORD 太短。请在 Cloudflare 的 Worker 设置里改成至少 8 位，再刷新本页。", open: "知道网址的人都能看到这个页面。想设为私密，请在 Cloudflare 的 Worker 设置里把 ADMIN_PASSWORD 从 public 改成密码。", wrong: "密码不对。", too_many: "尝试次数太多，请 15 分钟后再试。",
    limit: "今天的 Cloudflare 免费额度用完了，UTC 零点恢复。", server: "数据没有加载出来，请点刷新重试。", login: "请重新登录。" },
};
const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let lang = store.get("hv-lang") || (navigator.language.startsWith("zh") ? "zh" : "en");
let range = "today", source = null, place = null, data = null, rows = [], more = false, view = [0, 0, MAP_W, MAP_H], seq = 0, gate = "";
const t = (k) => T[lang][k];
let dark = store.get("hv-theme") === "dark"; // light unless you chose dark
const paintTheme = () => { document.documentElement.dataset.theme = dark ? "dark" : "light"; };
paintTheme();
const RANGES = ["today", "week", "month", "all"];

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : v != null && e.setAttribute(k, v);
  e.append(...kids); return e;
};
const svg = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v);
  e.append(...kids); return e;
};
const flag = (c) => (/^[A-Z]{2}$/.test(c || "") ? String.fromCodePoint(...[...c].map((x) => 127397 + x.charCodeAt(0))) : "");
const country = (c) => { if (!c) return t("unknown"); try { return new Intl.DisplayNames([lang === "zh" ? "zh-CN" : "en"], { type: "region" }).of(c); } catch { return c; } };
const srcName = (s) => s || t("direct");
const placeName = (p) => p.city || p.region || country(p.country);
const same = (a, b) => a && b && a.city === b.city && a.region === b.region && a.country === b.country;
const secs = (d) => Math.floor(d / 1000);
const two = (n) => String(n).padStart(2, "0");
const day = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const stamp = (ts) => { const d = new Date(ts * 1000); return `${day(d)} ${two(d.getHours())}:${two(d.getMinutes())}`; };
function starts() { // boundaries in the viewer's own time zone, weeks start on Monday
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), d = n.getDate();
  return { today: secs(new Date(y, m, d)), week: secs(new Date(y, m, d - ((n.getDay() + 6) % 7))), month: secs(new Date(y, m, 1)), all: 0 };
}
function daysShown() {
  if (range !== "all" || !data?.totals.first) return 30;
  return Math.min(365, Math.max(30, Math.ceil((Date.now() / 1000 - data.totals.first) / 86400) + 1));
}
function query(extra = {}) {
  const s = starts(), n = new Date();
  const q = new URLSearchParams({ today: s.today, week: s.week, month: s.month, since: s[range],
    chart: secs(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 364)), ...extra });
  if (source !== null) q.set("source", source);
  if (place) { q.set("country", place.country); q.set("region", place.region); q.set("city", place.city); }
  return q;
}

function tip(ev, strong, sub) {
  const b = $("tip"); b.replaceChildren(el("b", {}, strong), sub); b.hidden = false;
  const r = ev.type === "focus" ? ev.target.getBoundingClientRect() : null;
  const x = r ? r.left + r.width / 2 : ev.clientX, y = r ? r.top : ev.clientY;
  b.style.left = Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, x + 12)) + "px";
  b.style.top = Math.max(8, y - b.offsetHeight - 10) + "px";
}
const untip = () => ($("tip").hidden = true);
const tips = (a, b) => ({ onpointermove: (e) => tip(e, a, b), onpointerleave: untip, onfocus: (e) => tip(e, a, b), onblur: untip });

function drawTiles() {
  $("tiles").replaceChildren(...RANGES.map((r) => el("button", { class: "tile", "aria-pressed": r === range, onclick: () => { range = r; load(); } },
    el("span", {}, t(r)), el("b", {}, (r === "all" ? data.totals.total : data.totals[r]).toLocaleString()))));
}
function drawChips() {
  const c = [];
  if (source !== null) c.push(el("button", { onclick: () => { source = null; load(); } }, `${t("source")}: ${srcName(source)}  ✕`));
  if (place) c.push(el("button", { onclick: () => { place = null; load(); } }, `${t("city")}: ${placeName(place)}  ✕`));
  $("chips").replaceChildren(...c); $("chips").hidden = !c.length;
}
function drawChart() {
  const n = daysShown(), now = new Date(), by = new Map();
  for (const b of data.buckets) { const k = day(new Date(b.t * 1000)); by.set(k, (by.get(k) || 0) + b.n); }
  const pts = Array.from({ length: n }, (_, i) => { const k = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n + 1 + i)); return [k, by.get(k) || 0]; });
  $("chart-title").textContent = t("chart")(n);
  const W = Math.max(300, $("chart").clientWidth || 1100), H = 262, L = 40, B = 24, top = 10, h = H - B - top;
  const peak = Math.max(...pts.map((p) => p[1]), 1), mag = 10 ** Math.floor(Math.log10(peak));
  const step = Math.max(1, [0.5, 1, 2, 5].map((k) => k * mag).find((s) => peak / s <= 4) || 5 * mag), max = Math.ceil(peak / step) * step;
  const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": t("chart")(n) }), slot = (W - L) / n, w = Math.max(1, Math.min(24, slot - 2));
  for (let v = 0; v <= max; v += step) {
    const y = top + h - (v / max) * h;
    g.append(svg("line", { class: v ? "grid" : "base", x1: L, x2: W, y1: y, y2: y }), svg("text", { x: L - 8, y: y + 4, "text-anchor": "end" }, v.toLocaleString()));
  }
  const every = Math.ceil(56 / slot);
  pts.forEach(([k, v], i) => {
    const x = L + slot * i + (slot - w) / 2, bh = (v / max) * h, r = Math.min(4, w / 2, bh), y = top + h - bh;
    g.append(svg("rect", { class: "hit", x: L + slot * i, y: 0, width: slot, height: top + h, tabindex: n <= 60 ? 0 : -1, role: "img", "aria-label": `${k}: ${v}`, ...tips(t("visits")(v), k) }));
    g.append(svg("path", { class: "bar" + (i === n - 1 ? " now" : ""), "pointer-events": "none", d: v ? `M${x} ${top + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${top + h}z` : "" }));
    if ((n - 1 - i) % every === 0 && L + slot * (i + .5) > L + 14) g.append(svg("text", { x: Math.min(W - 16, L + slot * (i + .5)), y: H - 6, "text-anchor": "middle" }, k.slice(5)));
  });
  $("chart").replaceChildren(g);
}
let drag = null;
function drawMap() {
  const z = view[2] / MAP_W, max = Math.max(1, ...data.places.map((p) => p.n));
  const m = svg("svg", { viewBox: view.join(" "), class: "drag", role: "group", "aria-label": t("map") }, svg("defs", {},
      svg("radialGradient", { id: "glow" }, svg("stop", { class: "glow", "stop-opacity": .85 }), svg("stop", { offset: .35, class: "glow", "stop-opacity": .28 }), svg("stop", { offset: 1, class: "glow", "stop-opacity": 0 })),
      svg("filter", { id: "soft", x: "-10%", y: "-10%", width: "120%", height: "120%" }, svg("feGaussianBlur", { stdDeviation: 26 })),
      svg("mask", { id: "sun", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: MAP_W, height: MAP_H }, svg("path", { d: daylight(Date.now()), fill: "#fff", filter: "url(#soft)" }))),
    svg("path", { class: "land", d: DOTS }), svg("g", { mask: "url(#sun)" }, svg("path", { class: "land day", d: DOTS })));
  for (const p of data.places) {
    if (p.lat == null || p.lon == null) continue;
    const [x, y] = project(p.lat, p.lon);
    const pick = () => { if (drag?.moved) return; place = same(place, p) ? null : { country: p.country, region: p.region, city: p.city }; load(); };
    const r = (3 + 4 * Math.sqrt(p.n / max)) * Math.sqrt(z);
    m.append(svg("g", { class: "dot" + (place && !same(place, p) ? " off" : ""), tabindex: 0, role: "button", transform: `translate(${x} ${y})`,
      "aria-label": `${placeName(p)}, ${country(p.country)}: ${p.n}`, onclick: pick, onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } },
      ...tips(t("visits")(p.n), [placeName(p), country(p.country)].filter((v, i, a) => a.indexOf(v) === i).join(", ")) },
      svg("circle", { r: r * 5, fill: "url(#glow)", "pointer-events": "none" }), svg("circle", { class: "core", r }), svg("circle", { r: Math.max(r, 11 * z), fill: "transparent" })));
  }
  m.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, v: [...view], moved: false }; });
  $("map").replaceChildren(m);
}
addEventListener("pointermove", (e) => {
  if (!drag?.v || !e.buttons) return;
  const m = $("map").firstChild, k = view[2] / m.clientWidth, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) < 5 && !drag.moved) return;
  drag.moved = true; untip(); setView(drag.v[0] - dx * k, drag.v[1] - dy * k, view[2]); m.setAttribute("viewBox", view.join(" "));
});
addEventListener("pointerup", () => { if (drag) drag.v = null; });
function setView(x, y, w) {
  const h = (w * MAP_H) / MAP_W;
  view = [Math.min(MAP_W - w, Math.max(0, x)), Math.min(MAP_H - h, Math.max(0, y)), w, h];
}
function zoom(f) {
  const w = Math.min(MAP_W, Math.max(MAP_W / 16, view[2] * f)); let cx = view[0] + view[2] / 2, cy = view[1] + view[3] / 2;
  if (view[2] === MAP_W && f < 1) { const p = data.places.find((q) => q.lat != null); if (p) [cx, cy] = project(p.lat, p.lon); } // first zoom goes to the busiest place
  setView(cx - w / 2, cy - (w * MAP_H) / MAP_W / 2, w); drawMap();
}
function drawSources() {
  const max = Math.max(1, ...data.sources.map((s) => s.n));
  $("sources").replaceChildren(...(data.sources.length ? data.sources.map((s) => el("button", { class: "src", title: srcName(s.source), "aria-pressed": source === s.source, onclick: () => { source = source === s.source ? null : s.source; load(); } },
    el("span", {}, srcName(s.source)), el("b", {}, s.n.toLocaleString()), Object.assign(el("i"), { style: `width:${(s.n / max) * 100}%` }))) : [t("none")]));
}
function drawList() {
  $("list-title").replaceChildren(t("list"), el("small", {}, t(range)));
  $("cols").replaceChildren(...["time", "country", "city", "region", "source", "page", "views"].map((k) => el("th", { class: k === "views" ? "n" : null, scope: "col" }, t(k))));
  const hosts = new Set(rows.map((r) => r.host));
  $("rows").replaceChildren(...rows.map((r) => el("tr", {}, el("td", { class: "t" }, stamp(r.ts)),
    el("td", {}, el("span", { class: "flag", "aria-hidden": "true" }, flag(r.country)), country(r.country)), el("td", {}, r.city || "–"), el("td", {}, r.region || "–"),
    el("td", { title: srcName(r.source) }, srcName(r.source)), el("td", { title: r.host + r.path }, (hosts.size > 1 ? r.host : "") + r.path), el("td", { class: "n" }, String(r.views)))));
  $("empty").hidden = rows.length > 0; $("empty").textContent = t("none"); $("more").hidden = !more;
}
function draw() {
  labels(); if (!data) return;
  $("export").hidden = $("logout").hidden = !!data.open; $("open-note").hidden = !data.open;
  drawTiles(); drawChips(); drawChart(); drawMap(); drawSources(); drawList();
}
function labels() {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en"; document.title = "Dropby";
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  $("lang").textContent = t("other"); $("theme").textContent = t(dark ? "light" : "dark"); $("gate-msg").textContent = gate ? t(gate) : "";
}
function showGate(why) { gate = why; data = null; rows = []; $("app").hidden = true; $("gate").hidden = false; labels(); $("pw").focus(); }

async function get(extra) {
  const r = await fetch("/api/stats?" + query(extra));
  const j = await r.json().catch(() => ({ error: "server" }));
  if (!r.ok) throw Object.assign(new Error(), { code: j.error || "server" });
  return j;
}
function fail(e) {
  if (e.code === "login") return showGate(data ? "login" : "");
  if (e.code === "no_password") return showGate("no_password");
  $("gate").hidden = true; $("app").hidden = false; $("status").textContent = t(e.code === "limit" ? "limit" : "server");
}
async function load() {
  const mine = ++seq; $("app").classList.add("busy"); untip();
  try {
    const d = await get(); if (mine !== seq) return;
    data = d; rows = d.list; more = d.more;
    $("gate").hidden = true; $("app").hidden = false; draw();
    $("status").textContent = `${t("updated")} ${stamp(Date.now() / 1000).slice(11)}`;
    $("export").href = "/api/export.csv?" + query();
  } catch (e) { if (mine === seq) { labels(); fail(e); } }
  finally { if (mine === seq) $("app").classList.remove("busy"); }
}
$("login").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const r = await fetch("/api/login", { method: "POST", body: JSON.stringify({ password: $("pw").value }) });
    if (r.ok) { $("pw").value = ""; gate = ""; return load(); }
    showGate((await r.json()).error || "server");
  } catch { showGate("server"); }
});
$("logout").onclick = async () => { await fetch("/api/logout", { method: "POST" }).catch(() => {}); seq++; showGate(""); };
$("refresh").onclick = load;
$("lang").onclick = () => { lang = lang === "zh" ? "en" : "zh"; store.set("hv-lang", lang); draw(); };
$("theme").onclick = () => { dark = !dark; store.set("hv-theme", dark ? "dark" : "light"); paintTheme(); labels(); };
$("zin").onclick = () => zoom(0.5); $("zout").onclick = () => zoom(2);
$("more").onclick = async () => {
  const mine = seq; $("more").disabled = true;
  try { const d = await get({ before: rows.at(-1).id }); if (mine === seq) { rows = rows.concat(d.list); more = d.more; drawList(); } } catch (e) { fail(e); }
  $("more").disabled = false;
};
let rs; addEventListener("resize", () => { clearTimeout(rs); rs = setTimeout(() => data && drawChart(), 150); });
setInterval(() => { if (data && !document.hidden && rows.length <= 100 && document.activeElement?.closest("#map,#chart,#sources") == null) load(); }, 60000);
load();
