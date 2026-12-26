// Runs before the first paint, on the app and on the static pages: the visitor's theme, or the device's when they chose neither.
// A file, not an inline script: the site's Content-Security-Policy allows scripts from this origin only.
(function () {
  var root = document.documentElement;
  var device = matchMedia("(prefers-color-scheme: dark)");
  function saved(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* Storage is blocked: the choice lasts for this page only. */ }
  }
  var theme = saved("knx.theme");
  function apply() {
    if (theme === "dark" || (theme !== "light" && device.matches)) root.dataset.theme = "dark";
    else delete root.dataset.theme;
  }
  apply();

  // The static pages' header (scripts/prerender.mjs); the app draws its own and has none of these elements.
  document.addEventListener("DOMContentLoaded", function () {
    var choices = document.querySelectorAll("[data-theme-choice]");
    if (!choices.length) return;
    var menus = document.querySelectorAll("header details");
    // The browser bar takes the page's colour, as App.tsx does for the app.
    function show() {
      apply();
      document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue("--k-page").trim();
    }
    function mark() {
      show();
      choices.forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === (theme === "light" || theme === "dark" ? theme : "device"))); });
    }
    function shut(menu, focus) {
      if (!menu.open) return;
      menu.open = false;
      if (focus) menu.querySelector("summary").focus();
    }
    mark();
    device.addEventListener("change", show);
    // The theme was changed on another page: this one is back from the browser's memory, or open in another tab.
    function reread() { theme = saved("knx.theme") || theme; mark(); }
    addEventListener("pageshow", function (e) { if (e.persisted) { reread(); menus.forEach(function (menu) { menu.open = false; }); } });
    addEventListener("storage", reread);
    document.querySelectorAll("[data-themes]").forEach(function (el) { el.hidden = false; });
    choices.forEach(function (b) {
      b.addEventListener("click", function () {
        theme = b.value;
        save("knx.theme", theme);
        mark();
        menus.forEach(function (menu) { if (menu.hasAttribute("data-themes") && menu.contains(b)) shut(menu, true); });
      });
    });
    // The app opens in the language chosen here, or in this page's own when none was ever chosen.
    document.addEventListener("click", function (e) {
      var link = e.target.closest("a[href^='/']");
      if (link && (link.hreflang || !saved("knx.lang"))) save("knx.lang", link.hreflang || root.lang);
    });
    function outside(e) { menus.forEach(function (menu) { if (!menu.contains(e.target)) shut(menu); }); }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") menus.forEach(function (menu) { shut(menu, true); }); });
  });
})();
