/* ApexDaily Blog - theme choice (Auto, Light, Dark).
   Loaded in <head> before the stylesheet, so the saved choice shows with no
   flash. Auto follows the device setting (prefers-color-scheme), the same as
   the site did before the switch existed. */
(function () {
  "use strict";
  var KEY = "apexdaily-theme";
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  var mode = "auto";

  try {
    var saved = window.localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark" || saved === "auto") mode = saved;
  } catch (error) { /* storage blocked */ }

  function resolved() {
    if (mode === "dark") return "dark";
    if (mode === "light") return "light";
    return media && media.matches ? "dark" : "light";
  }

  /* Both theme-color tags get the theme that is on screen, so the browser bar
     matches even when the visitor chose the theme that differs from the device. */
  function paintMeta(theme) {
    var color = theme === "dark" ? "#0b1724" : "#0f766e";
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) metas[i].setAttribute("content", color);
  }

  function paint() {
    var theme = resolved();
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-theme-mode", mode);
    paintMeta(theme);
    document.dispatchEvent(new CustomEvent("apexdaily:theme", { detail: { mode: mode, theme: theme } }));
  }

  function setMode(next) {
    mode = next === "light" || next === "dark" ? next : "auto";
    try { window.localStorage.setItem(KEY, mode); } catch (error) { /* storage blocked */ }
    paint();
  }

  if (media) {
    var onChange = function () { if (mode === "auto") paint(); };
    if (media.addEventListener) media.addEventListener("change", onChange);
    else if (media.addListener) media.addListener(onChange);
  }

  paint();

  window.apexTheme = {
    KEY: KEY,
    getMode: function () { return mode; },
    getResolved: resolved,
    setMode: setMode
  };
})();
