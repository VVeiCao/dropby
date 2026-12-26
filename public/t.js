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
    var showMap = function () {
      if ((el.getAttribute("data-map") || "").toLowerCase() === "off" || document.querySelector("img[data-dropby]")) return;
      var theme = el.getAttribute("data-theme"), box = document.getElementById("dropby-map"), img = new Image();
      img.alt = "Visitor map"; img.setAttribute("data-dropby", "");
      img.style.cssText = "display:block;width:100%;max-width:" + (box ? "100%" : "420px") + ";height:auto;margin:" + (box ? "0" : "40px auto 24px") + ";border:0;clear:both";
      img.onerror = function () { img.remove(); };
      img.src = base + "/map.svg" + (theme ? "?theme=" + encodeURIComponent(theme) : "");
      (box || document.body).appendChild(img);
    };
    var ready = function () { try { document.body ? showMap() : addEventListener("DOMContentLoaded", showMap); } catch (e) {} };

    var local = /^(localhost|127\.|\[::1\]|.*\.local$)/.test(location.hostname) || location.protocol === "file:";
    if (off || navigator.webdriver || (local && !el.hasAttribute("data-allow-local"))) return ready();
    var body = JSON.stringify({ h: location.hostname, p: location.pathname, r: document.referrer, s: q.get("utm_source") || "" });
    fetch(base + "/hit", { method: "POST", body: body, keepalive: true, credentials: "omit" }).then(ready, ready);
  } catch (e) {}
})();
