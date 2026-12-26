/* dropby: records one page view. No cookies. Never throws into your page. */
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
    var local = /^(localhost|127\.|\[::1\]|.*\.local$)/.test(location.hostname) || location.protocol === "file:";
    if (off || navigator.webdriver || (local && !el.hasAttribute("data-allow-local"))) return;
    var body = JSON.stringify({ h: location.hostname, p: location.pathname, r: document.referrer, s: q.get("utm_source") || "" });
    fetch(base + "/hit", { method: "POST", body: body, keepalive: true, credentials: "omit" }).catch(function () {});
  } catch (e) {}
})();
