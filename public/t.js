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
    // It is drawn in the page's own text color, so it blends in. data-theme="dark" gives it a dark card, data-theme="light" fixes the light version.
    var showMap = function () {
      if ((el.getAttribute("data-map") || "").toLowerCase() === "off" || document.querySelector("img[data-dropby]")) return;
      var theme = el.getAttribute("data-theme"), box = document.getElementById("dropby-map"), home = box || document.body, img = new Image(), last;
      var rgb = function (v) { var m = (v || "").match(/^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/); return m && (m[4] === undefined || +m[4] > 0.5) ? [+m[1], +m[2], +m[3]] : null; };
      var light = function (c) { return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140; };
      var paint = function () {
        var query = "?theme=" + encodeURIComponent(theme || "");
        if (!theme) {
          var ink = rgb(getComputedStyle(home).color) || [16, 38, 46], back = null;
          for (var n = home; n && !back; n = n.parentElement) back = rgb(getComputedStyle(n).backgroundColor);
          if (back && light(back) === light(ink)) ink = light(back) ? [16, 38, 46] : [240, 235, 228]; // unreadable text color: use a safe one
          query = "?ink=" + ink.map(function (v) { return ("0" + Math.round(v).toString(16)).slice(-2); }).join("");
        }
        if (query !== last) { last = query; img.src = base + "/map.svg" + query; }
      };
      img.alt = "Visitor map"; img.setAttribute("data-dropby", "");
      img.style.cssText = "display:block;width:100%;max-width:" + (box ? "100%" : "520px") + ";height:auto;margin:" + (box ? "0" : "48px auto 28px") + ";padding:0;border:0;background:none;box-shadow:none;clear:both";
      img.onerror = function () { img.remove(); };
      paint(); home.appendChild(img);
      if (!theme) { // follow the page when it switches between light and dark
        var later = function () { setTimeout(paint, 350); };
        try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", later); } catch (e) {}
        var watch = new MutationObserver(later), opt = { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-mode", "data-color-mode"] };
        watch.observe(document.documentElement, opt); watch.observe(document.body, opt);
      }
    };
    var ready = function () { try { document.body ? showMap() : addEventListener("DOMContentLoaded", showMap); } catch (e) {} };

    var local = /^(localhost|127\.|\[::1\]|.*\.local$)/.test(location.hostname) || location.protocol === "file:";
    if (off || navigator.webdriver || (local && !el.hasAttribute("data-allow-local"))) return ready();
    var body = JSON.stringify({ h: location.hostname, p: location.pathname, r: document.referrer, s: q.get("utm_source") || "" });
    fetch(base + "/hit", { method: "POST", body: body, keepalive: true, credentials: "omit" }).then(ready, ready);
  } catch (e) {}
})();
