// Runs before the first paint, on the app and on the static pages: the visitor's theme, or the device's when they chose neither.
// A file, not an inline script: the site's Content-Security-Policy allows scripts from this origin only.
(function () {
  var root = document.documentElement;
  function saved() {
    try { return localStorage.getItem("knx.theme"); } catch (e) { return null; }
  }
  function dark() {
    var theme = saved();
    return theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function apply() {
    if (dark()) root.dataset.theme = "dark";
    else delete root.dataset.theme;
  }
  apply();
  // The static pages' theme button; the app has its own menu.
  document.addEventListener("DOMContentLoaded", function () {
    var button = document.querySelector("[data-theme-button]");
    if (!button) return;
    button.hidden = false;
    button.setAttribute("aria-pressed", String(dark()));
    button.addEventListener("click", function () {
      try { localStorage.setItem("knx.theme", dark() ? "light" : "dark"); } catch (e) { return; }
      apply();
      button.setAttribute("aria-pressed", String(dark()));
    });
  });
})();
