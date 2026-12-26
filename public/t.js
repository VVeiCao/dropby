/* dropby: records one page view and shows the visitor map. No cookies. Never throws into your page. */
(function () {
  try {
    var el = document.currentScript, base = new URL(el.src).origin, KEY = "hv-notrack";
    var q = new URLSearchParams(location.search), flag = q.get("notrack"), off = false;
    try {
      if (flag === "1") localStorage.setItem(KEY, "1");
      if (flag === "0") localStorage.removeItem(KEY);
      off = localStorage.getItem(KEY) === "1";
    } catch (e) { off = flag === "1"; }
    if (flag === "1" || flag === "0") {
      document.title = (off ? "[Not tracked] " : "[Tracked] ") + document.title;
    }

    // The map goes into <div id="dropby-map"></div> if the page has one, otherwise to the end of the page.
    // Its look comes from the settings page (/embed). data-... options on the script tag win over those.
    // In the default look it is drawn in the page's own text color, so it blends in.
    var showMap = function (st) {
      st = st || {};
      var opt = function (k) { return (el.getAttribute("data-" + k) || "").trim(); };
      var on = function (k, saved) { return el.hasAttribute("data-" + k) ? opt(k).toLowerCase() !== "off" : saved !== false; };
      if (!on("map", st.show) || document.querySelector("img[data-dropby]")) return;
      var box = document.getElementById("dropby-map"), home = box || document.body, img = new Image(), last;
      var theme = opt("theme") || (st.look === "light" || st.look === "dark" ? st.look : ""), align = opt("align") || st.align;
      var size = /^\d+$/.test(opt("size")) ? opt("size") + "px" : /^\d+(\.\d+)?(px|%|em|rem|vw)$/.test(opt("size")) ? opt("size") : (st.size || 320) + "px";
      var hex = function (v) { // any CSS color to rrggbb
        if (!v) return "";
        var x = document.createElement("canvas").getContext("2d"); x.fillStyle = "#010203"; x.fillStyle = v;
        return /^#[0-9a-f]{6}$/i.test(x.fillStyle) && x.fillStyle !== "#010203" ? x.fillStyle.slice(1) : "";
      };
      var accent = hex(opt("color") || st.color), chosen = hex(opt("ink") || st.ink);
      var extra = (accent ? "&accent=" + accent : "") + (on("count", st.count) ? "" : "&count=off");
      var rgb = function (v) { var m = (v || "").match(/^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/); return m && (m[4] === undefined || +m[4] > 0.5) ? [+m[1], +m[2], +m[3]] : null; };
      var light = function (c) { return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140; };
      var paint = function () {
        var query = "?theme=" + encodeURIComponent(theme || "");
        if (chosen && !theme) query = "?ink=" + chosen;
        else if (!theme) {
          var ink = rgb(getComputedStyle(home).color) || [16, 38, 46], back = null;
          for (var n = home; n && !back; n = n.parentElement) back = rgb(getComputedStyle(n).backgroundColor);
          if (back && light(back) === light(ink)) ink = light(back) ? [16, 38, 46] : [240, 235, 228]; // unreadable text color: use a safe one
          query = "?ink=" + ink.map(function (v) { return ("0" + Math.round(v).toString(16)).slice(-2); }).join("");
        }
        query += extra;
        if (query !== last) { last = query; img.src = base + "/map.svg" + query; }
      };
      img.alt = "Visitor map"; img.setAttribute("data-dropby", "");
      var side = align === "left" ? "0 auto 0 0" : align === "right" ? "0 0 0 auto" : "0 auto";
      img.style.cssText = "display:block;width:100%;max-width:" + size + ";height:auto;margin:" + side + ";padding:0;border:0;background:none;box-shadow:none;clear:both";
      var part = img;
      if (st.link && on("link", true)) {
        part = document.createElement("a"); part.href = base + "/"; part.target = "_blank"; part.rel = "noopener"; part.style.cssText = "display:block;border:0;text-decoration:none"; part.appendChild(img);
      }
      if (!box) { img.style.marginTop = "48px"; img.style.marginBottom = "28px"; }
      img.onerror = function () { part.remove(); };
      paint(); home.appendChild(part);
      if (!theme && !chosen) { // follow the page when it switches between light and dark
        var later = function () { setTimeout(paint, 350); };
        try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", later); } catch (e) {}
        var watch = new MutationObserver(later), what = { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-mode", "data-color-mode"] };
        watch.observe(document.documentElement, what); watch.observe(document.body, what);
      }
    };
    var place = function (st) { try { document.body ? showMap(st) : addEventListener("DOMContentLoaded", function () { showMap(st); }); } catch (e) {} };
    var settings = function () { fetch(base + "/style.json").then(function (r) { return r.json(); }).then(place, function () { place(); }); };
    var ready = function (r) { r && r.status === 200 ? r.json().then(place, settings) : settings(); };

    var local = /^(localhost|127\.|\[::1\]|.*\.local$)/.test(location.hostname) || location.protocol === "file:";
    if (off || navigator.webdriver || (local && !el.hasAttribute("data-allow-local"))) return ready();
    var body = JSON.stringify({ h: location.hostname, p: location.pathname, r: document.referrer, s: q.get("utm_source") || "" });
    fetch(base + "/hit", { method: "POST", body: body, keepalive: true, credentials: "omit" }).then(ready, function () { place(); });
  } catch (e) {}
})();
