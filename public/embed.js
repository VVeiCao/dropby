const T = {
  en: { title: "Map for my site", other: "中文", look: "Style", auto_: "Blend in", light: "Light", dark: "Dark card", color: "Light color", ink: "Map and text color", auto: "Match my page", size: "Width", align: "Position", left: "Left", center: "Center", right: "Right", count: "Show the visit count", paste: "Paste this before </body>", copy: "Copy", copied: "Copied", hint: "Already have a Dropby line on your page? Replace it with this one. To place the map somewhere else, add <div id=\"dropby-map\"></div> there." },
  zh: { title: "放到我的主页", other: "English", look: "样式", auto_: "融入页面", light: "浅色", dark: "深色卡片", color: "灯光颜色", ink: "地图和文字颜色", auto: "跟随我的网页", size: "宽度", align: "位置", left: "靠左", center: "居中", right: "靠右", count: "显示访问次数", paste: "粘贴到 </body> 前面", copy: "复制", copied: "已复制", hint: "网页里已经有 Dropby 那一行的话，用这行替换它。想放在别的位置，在那里加 <div id=\"dropby-map\"></div>。" },
};
const $ = (id) => document.getElementById(id);
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
let lang = get("hv-lang") || (navigator.language.startsWith("zh") ? "zh" : "en");
document.documentElement.dataset.theme = get("hv-theme") === "dark" ? "dark" : "light";
const DEF = { look: "auto_", color: "#e8692a", ink: "", size: 520, align: "center", count: true };
const s = { ...DEF };
const COLORS = ["#e8692a", "#d6336c", "#7048e8", "#1c7ed6", "#0ca678", "#e0a100", "#333333"];

function seg(id, options) {
  $(id).replaceChildren(...options.map((o) => { const b = document.createElement("button"); b.type = "button"; b.textContent = T[lang][o]; b.setAttribute("aria-pressed", s[id] === o); b.onclick = () => { s[id] = o; draw(); }; return b; }));
}
function snippet() {
  const a = [];
  if (s.look !== "auto_") a.push(`data-theme="${s.look}"`);
  if (s.color !== DEF.color) a.push(`data-color="${s.color}"`);
  if (s.ink && s.look === "auto_") a.push(`data-ink="${s.ink}"`);
  if (s.size !== DEF.size) a.push(`data-size="${s.size}"`);
  if (s.align !== "center") a.push(`data-align="${s.align}"`);
  if (!s.count) a.push(`data-count="off"`);
  return `<script defer ${a.concat(`src="${location.origin}/t.js"`).join(" ")}></script>`;
}
function draw() {
  const t = T[lang];
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t[e.dataset.t];
  $("lang").textContent = t.other;
  seg("look", ["auto_", "light", "dark"]); seg("align", ["left", "center", "right"]);
  $("swatches").replaceChildren(...COLORS.map((c) => { const b = document.createElement("button"); b.type = "button"; b.className = "swatch"; b.style.background = c; b.setAttribute("aria-label", c); b.setAttribute("aria-pressed", s.color === c); b.onclick = (e) => { e.preventDefault(); s.color = c; draw(); }; return b; }));
  $("color").value = s.color; $("ink").value = s.ink || "#10262e"; $("ink-row").hidden = s.look !== "auto_"; $("ink-auto").setAttribute("aria-pressed", !s.ink);
  $("size").value = s.size; $("size-out").textContent = s.size + " px"; $("count").checked = s.count;
  const q = new URLSearchParams();
  if (s.look === "dark") q.set("theme", "dark"); else q.set("ink", (s.look === "auto_" && s.ink ? s.ink : "#10262e").slice(1));
  if (s.color !== DEF.color) q.set("accent", s.color.slice(1));
  if (!s.count) q.set("count", "off");
  const src = "/map.svg?" + q; if ($("map").getAttribute("src") !== src) $("map").src = src;
  $("map").style.cssText = `max-width:${s.size}px;margin:${{ left: "0 auto 0 0", center: "0 auto", right: "0 0 0 auto" }[s.align]}`;
  $("code").textContent = snippet();
}
$("color").oninput = (e) => { s.color = e.target.value; draw(); };
$("ink").oninput = (e) => { s.ink = e.target.value; draw(); };
$("ink-auto").onclick = (e) => { e.preventDefault(); s.ink = ""; draw(); };
$("size").oninput = (e) => { s.size = +e.target.value; draw(); };
$("count").onchange = (e) => { s.count = e.target.checked; draw(); };
$("lang").onclick = () => { lang = lang === "zh" ? "en" : "zh"; try { localStorage.setItem("hv-lang", lang); } catch {} draw(); };
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(snippet()); $("copy").textContent = T[lang].copied; setTimeout(draw, 1500); }
  catch { getSelection().selectAllChildren($("code")); }
};
draw();
