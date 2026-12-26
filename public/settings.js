// The settings window: how the map looks on the website, and who may see the dashboard. Needs the password.
export const SETTINGS_TEXT = {
  en: { ask: "Enter your password to change settings", look: "Map style", auto: "Blend in", light: "Light", dark: "Dark card", align: "Position", left: "Left", center: "Center", right: "Right", color: "Light color", ink: "Map and text color", match: "Match my page", size: "Width",
    show: "Show the map on my website", count: "Show the visit count", open: "Anyone with the address can see this dashboard", link: "Clicking the map opens this dashboard", paste: "Code for your website", copy: "Copy", copied: "Copied",
    saving: "Saving…", saved: "Saved. Reload your website to see it.", failed: "Could not save. Try again." },
  zh: { ask: "输入密码后修改设置", look: "地图样式", auto: "融入页面", light: "浅色", dark: "深色卡片", align: "位置", left: "靠左", center: "居中", right: "靠右", color: "灯光颜色", ink: "地图和文字颜色", match: "跟随我的网页", size: "宽度",
    show: "在我的网站上显示地图", count: "显示访问次数", open: "知道网址的人都能看这个仪表盘", link: "点击地图打开这个仪表盘", paste: "放到网站里的代码", copy: "复制", copied: "已复制",
    saving: "正在保存…", saved: "已保存，刷新你的网站就能看到。", failed: "没有保存成功，请重试。" },
};
const $ = (id) => document.getElementById(id);
const ORANGE = "#e8692a", COLORS = [ORANGE, "#d6336c", "#7048e8", "#1c7ed6", "#0ca678", "#e0a100", "#333333"];

export function setupSettings({ t, onClose, signedOut }) {
  const box = $("dialog"), code = `<script defer src="${location.origin}/t.js"></script>`;
  let s = null, timer = 0, turn = 0;
  const api = async (path, body) => { const r = await fetch(path, body && { method: "POST", body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
  const lock = (why = "") => { s = null; $("panel").hidden = true; $("unlock").hidden = false; $("note").textContent = ""; $("unlock-msg").textContent = why && t(why); $("pw2").focus(); };
  const start = async () => {
    try { s = (await api("/api/settings")).settings; $("unlock").hidden = true; $("panel").hidden = false; $("note").textContent = ""; draw(); }
    catch (e) { lock(e.message === "login" ? "" : e.message === "no_password" ? "no_password" : "server"); }
  };
  async function save() {
    const mine = ++turn; timer = 0;
    try { await api("/api/settings", s); if (mine === turn && s) $("note").textContent = t("saved"); }
    catch (e) { e.message === "login" ? lock("login") : mine === turn && ($("note").textContent = t("failed")); }
  }
  const change = (k, v) => { s[k] = v; draw(); $("note").textContent = t("saving"); clearTimeout(timer); timer = setTimeout(save, 400); };
  const button = (text, on, run, cls) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; if (cls) b.className = cls; b.setAttribute("aria-pressed", on); b.onclick = (e) => { e.preventDefault(); run(); }; return b; };
  const seg = (id, options) => $(id).replaceChildren(...options.map((o) => button(t(o), s[id] === o, () => change(id, o))));
  function draw() {
    if (!s) return;
    seg("look", ["auto", "light", "dark"]); seg("align", ["left", "center", "right"]);
    const color = s.color || ORANGE;
    $("swatches").replaceChildren(...COLORS.map((c) => { const b = button("", color === c, () => change("color", c === ORANGE ? "" : c), "swatch"); b.style.background = c; b.setAttribute("aria-label", c); return b; }));
    $("color").value = color; $("ink").value = s.ink || "#10262e"; $("ink-row").hidden = s.look !== "auto"; $("ink-auto").setAttribute("aria-pressed", !s.ink);
    $("size").value = s.size; $("size-out").textContent = s.size + " px"; $("code").textContent = code; $("export").href = "/api/export.csv";
    for (const k of ["count", "link", "show", "open"]) $(k).checked = s[k];
    $("link-row").hidden = !s.open;
    const q = new URLSearchParams();
    if (s.look === "dark") q.set("theme", "dark"); else q.set("ink", (s.look === "auto" && s.ink ? s.ink : "#10262e").slice(1));
    if (s.color) q.set("accent", s.color.slice(1));
    if (!s.count) q.set("count", "off");
    const src = "/map.svg?" + q; if ($("preview").getAttribute("src") !== src) $("preview").src = src;
    $("preview").style.cssText = `max-width:${s.size}px;opacity:${s.show ? 1 : 0.2};margin:${{ left: "0 auto 0 0", center: "0 auto", right: "0 0 0 auto" }[s.align]}`;
  }
  $("color").oninput = (e) => change("color", e.target.value); $("ink").oninput = (e) => change("ink", e.target.value);
  $("ink-auto").onclick = (e) => { e.preventDefault(); change("ink", ""); };
  $("size").oninput = (e) => change("size", +e.target.value);
  for (const k of ["count", "link", "show", "open"]) $(k).onchange = (e) => change(k, e.target.checked);
  $("unlock").onsubmit = async (e) => {
    e.preventDefault(); $("unlock-msg").textContent = "";
    try { await api("/api/login", { password: $("pw2").value }); $("pw2").value = ""; await start(); }
    catch (x) { $("unlock-msg").textContent = t(["wrong", "too_many", "no_password", "limit"].includes(x.message) ? x.message : "server"); }
  };
  $("logout").onclick = async () => { await fetch("/api/logout", { method: "POST" }).catch(() => {}); s = null; box.close(); signedOut(); };
  $("copy").onclick = async () => { try { await navigator.clipboard.writeText(code); $("copy").textContent = t("copied"); setTimeout(() => ($("copy").textContent = t("copy")), 1500); } catch { getSelection().selectAllChildren($("code")); } };
  $("close").onclick = () => box.close();
  box.onclick = (e) => { if (e.target === box) box.close(); };
  box.onclose = () => { if (timer) { clearTimeout(timer); save(); } if (s) onClose(); s = null; if (location.hash) history.replaceState(null, "", location.pathname); };
  return { draw, open(owner) { $("panel").hidden = true; $("unlock").hidden = owner; $("unlock-msg").textContent = ""; box.showModal(); owner ? start() : $("pw2").focus(); } };
}
