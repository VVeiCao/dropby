const T = {
  en: { title: "Map on my site", other: "中文", look: "Style", auto: "Blend in", light: "Light", dark: "Dark card", color: "Light color", ink: "Map and text color", match: "Match my page", size: "Width", align: "Position", left: "Left", center: "Center", right: "Right", count: "Show the visit count", link: "Clicking the map opens this dashboard", show: "Show the map on my site",
    save: "Save", saving: "Saving…", saved: "Saved. Reload your website to see it.", failed: "Could not save. Try again.", share: "Copy link for my other browsers", shared: "Copied. Open it once in the other browser, and keep it private.", signin: "Sign in to save",
    own: "Changes save automatically", ownText: "Your website uses these settings the next time it loads. No need to touch its code.",
    free: "Save these settings", freeText: "Nobody has saved here yet. The first browser to save becomes the owner, and only the owner can change your map. Save once now, even if you like the defaults.",
    guest: "Only the owner can save", guestText: "You can still try the options here.", login: "Sign in to save", loginText: "Sign in with your dashboard password, then come back to this page.",
    paste: "First time? Paste this into your website, before </body>", copy: "Copy", copied: "Copied", hint: "You only do this once. To choose where the map goes, add <div id=\"dropby-map\"></div> there." },
  zh: { title: "主页上的地图", other: "English", look: "样式", auto: "融入页面", light: "浅色", dark: "深色卡片", color: "灯光颜色", ink: "地图和文字颜色", match: "跟随我的网页", size: "宽度", align: "位置", left: "靠左", center: "居中", right: "靠右", count: "显示访问次数", link: "点击地图打开这个仪表盘", show: "在我的网站上显示地图",
    save: "保存", saving: "正在保存…", saved: "已保存，刷新你的网站就能看到。", failed: "没有保存成功，请重试。", share: "复制给我其他浏览器用的链接", shared: "已复制。在另一个浏览器里打开一次即可，不要发给别人。", signin: "登录后保存",
    own: "修改会自动保存", ownText: "你的网站下次加载时就会用上新样式，不用再改代码。",
    free: "保存这些设置", freeText: "还没有人保存过。第一个保存的浏览器会成为管理员，只有管理员能改你的地图。就算喜欢默认样式，也请现在点一次保存。",
    guest: "只有管理员能保存", guestText: "你可以在这里随意试各种样式。", login: "登录后才能保存", loginText: "先用仪表盘密码登录，再回到这个页面。",
    paste: "第一次使用？把这行粘贴到你的网站 </body> 前面", copy: "复制", copied: "已复制", hint: "只需要做一次。想指定地图的位置，就在那里加 <div id=\"dropby-map\"></div>。" },
};
const $ = (id) => document.getElementById(id);
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
let lang = get("hv-lang") || (navigator.language.startsWith("zh") ? "zh" : "en"), me = {}, s = null, timer, saves = 0;
const t = (k) => T[lang][k];
document.documentElement.dataset.theme = get("hv-theme") === "dark" ? "dark" : "light";
const ORANGE = "#e8692a", COLORS = [ORANGE, "#d6336c", "#7048e8", "#1c7ed6", "#0ca678", "#e0a100", "#333333"];
const api = async (path, body) => { const r = await fetch(path, body && { method: "POST", body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
const code = () => `<script defer src="${location.origin}/t.js"></script>`;

function change(k, v) { s[k] = v; draw(); if (me.can) { clearTimeout(timer); $("note").textContent = t("saving"); timer = setTimeout(save, 500); } }
async function save() {
  clearTimeout(timer); const mine = ++saves; $("note").textContent = t("saving");
  try { const r = await api("/api/style", s); me = r; draw(); if (mine === saves) $("note").textContent = t("saved"); }
  catch (e) { if (e.message === "not_owner" || e.message === "login") { me = await api("/api/style").catch(() => me); draw(); $("note").textContent = ""; } else $("note").textContent = t("failed"); }
}
function seg(id, options) {
  $(id).replaceChildren(...options.map((o) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t(o); b.setAttribute("aria-pressed", s[id] === o); b.onclick = () => change(id, o); return b; }));
}
function draw() {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  $("lang").textContent = t("other"); $("code").textContent = code();
  if (!s) return;
  seg("look", ["auto", "light", "dark"]); seg("align", ["left", "center", "right"]);
  const color = s.color || ORANGE;
  $("swatches").replaceChildren(...COLORS.map((c) => { const b = document.createElement("button"); b.type = "button"; b.className = "swatch"; b.style.background = c; b.setAttribute("aria-label", c); b.setAttribute("aria-pressed", color === c); b.onclick = (e) => { e.preventDefault(); change("color", c === ORANGE ? "" : c); }; return b; }));
  $("color").value = color; $("ink").value = s.ink || "#10262e"; $("ink-row").hidden = s.look !== "auto"; $("ink-auto").setAttribute("aria-pressed", !s.ink);
  $("size").value = s.size; $("size-out").textContent = s.size + " px";
  for (const k of ["count", "link", "show"]) $(k).checked = s[k];
  $("link-row").hidden = !me.open;
  const q = new URLSearchParams();
  if (s.look === "dark") q.set("theme", "dark"); else q.set("ink", (s.look === "auto" && s.ink ? s.ink : "#10262e").slice(1));
  if (s.color) q.set("accent", s.color.slice(1));
  if (!s.count) q.set("count", "off");
  const src = "/map.svg?" + q; if ($("map").getAttribute("src") !== src) $("map").src = src;
  $("map").style.cssText = `max-width:${s.size}px;opacity:${s.show ? 1 : 0.2};margin:${{ left: "0 auto 0 0", center: "0 auto", right: "0 0 0 auto" }[s.align]}`;
  const mode = me.can ? "own" : me.free ? "free" : me.open ? "guest" : "login";
  $("save-title").textContent = t(mode); $("save-text").textContent = t(mode + "Text");
  $("save").hidden = mode !== "free"; $("share").hidden = !(me.can && me.key); $("signin").hidden = mode !== "login";
}
$("color").oninput = (e) => change("color", e.target.value); $("ink").oninput = (e) => change("ink", e.target.value);
$("ink-auto").onclick = (e) => { e.preventDefault(); change("ink", ""); };
$("size").oninput = (e) => change("size", +e.target.value);
for (const k of ["count", "link", "show"]) $(k).onchange = (e) => change(k, e.target.checked);
$("save").onclick = save;
$("lang").onclick = () => { lang = lang === "zh" ? "en" : "zh"; try { localStorage.setItem("hv-lang", lang); } catch {} draw(); };
const copy = async (text, done) => { try { await navigator.clipboard.writeText(text); done(); } catch { prompt("", text); } };
$("copy").onclick = () => copy(code(), () => { $("copy").textContent = t("copied"); setTimeout(() => ($("copy").textContent = t("copy")), 1500); });
$("share").onclick = () => copy(`${location.origin}/embed#owner=${me.key}`, () => { $("note").textContent = t("shared"); });

draw();
const link = location.hash.match(/^#owner=([0-9a-f-]{72})$/);
if (link) { history.replaceState(null, "", location.pathname); await api("/api/owner", { key: link[1] }).catch(() => {}); }
try { me = await api("/api/style"); s = me.style; draw(); } catch { $("save-title").textContent = t("failed"); $("save").hidden = $("share").hidden = $("signin").hidden = true; }
