/* ApexDaily Blog - shared script. No dependencies.
   Header menu + Categories dropdown, homepage sections built from posts.json
   (stats, spotlight, latest grid with search and category filter, topics),
   footer lists, FAQ accordion, back-to-top, and the post.html template. */
(function () {
  "use strict";

  /* ---------- Category helpers ---------- */

  var CATEGORY_COLORS = {
    productivity: ["#e1f2ef", "#0f766e"],
    money: ["#dcfce7", "#166534"],
    technology: ["#dbeafe", "#1e40af"],
    health: ["#ffe4e6", "#9f1239"],
    lifestyle: ["#ede9fe", "#5b21b6"],
  };

  var CATEGORY_ICONS = {
    productivity: '<path d="M32 16v18l12 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="4"/>',
    money: '<circle cx="32" cy="32" r="19" fill="none" stroke="currentColor" stroke-width="4"/><path d="M32 20v24M39 26c0-4-3-6-7-6s-7 2-7 6 3 5 7 6 8 2 8 7-4 6-8 6-8-2-8-7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
    technology: '<rect x="16" y="20" width="32" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 48h16M32 42v6" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
    health: '<path d="M32 48S16 38 16 27a9 9 0 0 1 16-6 9 9 0 0 1 16 6c0 11-16 21-16 21z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>',
    lifestyle: '<path d="M16 46V28l16-11 16 11v18" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M26 46V35h12v11" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>',
  };

  /* Short topic descriptions, taken from the About page. */
  var CATEGORY_DESC = {
    productivity: "Focus, planning and routines that fit a real day.",
    money: "Budgets, bills and small habits that keep more money.",
    technology: "Free tools, backups and everyday digital setup.",
    health: "Sleep, movement and habits that are easy to keep.",
    lifestyle: "Home, workspace and daily life on a normal budget.",
  };

  /* ---------- Languages ---------- */
  /* To add a language: add one line here and create i18n/<code>.json. */
  var LANGUAGES = [
    { code: "en", name: "English", dir: "ltr" },
    { code: "es", name: "Espa\u00f1ol", dir: "ltr" },
    { code: "fr", name: "Fran\u00e7ais", dir: "ltr" },
    { code: "pt", name: "Portugu\u00eas", dir: "ltr" },
    { code: "de", name: "Deutsch", dir: "ltr" },
    { code: "ar", name: "\u0627\u0644\u0639\u0631\u0628\u064a\u0629", dir: "rtl" },
    { code: "hi", name: "\u0939\u093f\u0928\u094d\u0926\u0940", dir: "ltr" },
    { code: "id", name: "Bahasa Indonesia", dir: "ltr" },
  ];
  var LANG_STORE = "apexdaily-lang";

  var ARROW_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  var BASE = document.body.getAttribute("data-base") || "";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function catKey(category) {
    return String(category || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  }

  function catLabel(category) {
    var key = catKey(category);
    var translated = t("cat." + key, "");
    if (translated) return translated;
    return ts(category);
  }

  function catDesc(category) {
    var key = catKey(category);
    var translated = t("catDesc." + key, "");
    if (translated) return translated;
    return CATEGORY_DESC[key] || "Short, practical guides on " + catLabel(category) + ".";
  }

  function iconSvg(category) {
    var key = catKey(category);
    var icon = CATEGORY_ICONS[key] || CATEGORY_ICONS.lifestyle;
    return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + icon + "</svg>";
  }

  function postHref(post) {
    return BASE + "posts/" + encodeURIComponent(post.slug || "") + ".html";
  }

  function dateLocale() {
    var code = (langState && langState.code) || "en";
    return code === "en" ? "en-US" : code + "-u-nu-latn";
  }

  function formatDate(iso) {
    var date = new Date(String(iso) + "T00:00:00");
    if (isNaN(date.getTime())) return String(iso || "");
    try {
      return date.toLocaleDateString(dateLocale(), { month: "short", day: "numeric", year: "numeric" });
    } catch (error) {
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }
  }

  function shortDate(iso) {
    var date = new Date(String(iso) + "T00:00:00");
    if (isNaN(date.getTime())) return String(iso || "");
    try {
      return date.toLocaleDateString(dateLocale(), { month: "short", day: "numeric" });
    } catch (error) {
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
  }

  function relativeDate(iso) {
    var date = new Date(String(iso) + "T00:00:00");
    if (isNaN(date.getTime())) return String(iso || "");
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((today - date) / 86400000);
    if (days === 0) return t("ui.today", "Today");
    if (days === 1) return t("ui.yesterday", "Yesterday");
    if (days > 1 && days < 7) return tfmt("ui.daysAgo", { n: days });
    if (days >= 7 && days < 14) return t("ui.weekAgo", "1 week ago");
    if (days >= 14 && days < 31) return tfmt("ui.weeksAgo", { n: Math.round(days / 7) });
    return formatDate(iso);
  }

  function minutesOf(readTime) {
    var match = String(readTime || "").match(/\d+(\.\d+)?/);
    return match ? parseFloat(match[0]) : 0;
  }

  function formatMinutes(value) {
    var rounded = Math.round(value * 10) / 10;
    var amount = rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1);
    return tfmt("ui.minutesShort", { n: amount });
  }

  function localizeReadTime(readTime) {
    var raw = String(readTime || "");
    var match = raw.match(/^(\d+)\s*min\s+read$/i);
    if (match) {
      var pattern = t("ui.minRead", "{n} min read");
      if (pattern && pattern !== "{n} min read") return pattern.replace("\{n\}", match[1]);
    }
    return ts(raw);
  }

  function localizePost(post) {
    if (!post || typeof post !== "object") return post;
    var out = Object.assign({}, post);
    out.title = ts(post.title);
    out.excerpt = ts(post.excerpt);
    out.categoryLabel = catLabel(post.category);
    out.readTime = localizeReadTime(post.readTime);
    out.author = ts(post.author || "ApexDaily Editors");
    out.tags = (post.tags || []).map(function (tag) { return ts(tag); });
    return out;
  }

  function loadPosts() {
    return fetch(BASE + "posts.json", { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error(tfmt("ui.couldNotLoadPosts", { status: response.status }));
      return response.json();
    }).then(function (posts) {
      return (window.apexLangReady || Promise.resolve()).then(function () {
        return Array.isArray(posts) ? posts.map(localizePost) : posts;
      });
    });
  }

  function splitPosts(posts) {
    var sorted = (Array.isArray(posts) ? posts : []).slice().sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date));
    });
    var categories = [];
    sorted.forEach(function (post) {
      if (categories.indexOf(post.category) === -1) categories.push(post.category);
    });
    return { sorted: sorted, categories: categories };
  }

  /* ---------- Header: Categories dropdown and mobile drawer ---------- */

  var toggle = $("#nav-toggle");
  var drawer = $("#nav-drawer");
  var overlay = $("#nav-overlay");
  var closeBtn = $("#nav-close");
  var dropdowns = $$(".nav-dropdown").map(function (wrap) {
    var btn = $(".nav-drop-toggle", wrap);
    var menu = $(".nav-drop-menu", wrap);
    if (!btn || !menu) return null;
    return { wrap: wrap, btn: btn, menu: menu, openedByHover: false, hoverTimer: null };
  }).filter(Boolean);

  function setDropdown(item, open, restoreFocus) {
    if (!item) return;
    if (!open) item.openedByHover = false;
    item.btn.setAttribute("aria-expanded", open ? "true" : "false");
    item.menu.hidden = !open;
    if (!open && restoreFocus) item.btn.focus();
  }

  function closeAllDropdowns(except) {
    dropdowns.forEach(function (item) {
      if (item === except || item.menu.hidden) return;
      setDropdown(item, false);
    });
  }

  /* While the drawer is open, the rest of the page cannot be reached (inert). */
  function setBackgroundInert(on) {
    $$("body > *").forEach(function (el) {
      if (el === drawer || el === overlay) return;
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
  }

  function setMenu(open, restoreFocus) {
    if (!toggle || !drawer) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    drawer.setAttribute("aria-hidden", open ? "false" : "true");
    drawer.classList.toggle("is-open", open);
    if (overlay) overlay.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
    setBackgroundInert(open);
    if (open) {
      closeAllDropdowns(null);
      closeLangMenu(false);
      if (closeBtn) closeBtn.focus();
    } else if (restoreFocus !== false) {
      toggle.focus();
    }
  }

  if (toggle && drawer) {
    toggle.addEventListener("click", function () {
      setMenu(!drawer.classList.contains("is-open"));
    });
    if (overlay) overlay.addEventListener("click", function () { setMenu(false); });
    if (closeBtn) closeBtn.addEventListener("click", function () { setMenu(false); });
    $$("a", drawer).forEach(function (link) {
      link.addEventListener("click", function () { setMenu(false, false); });
    });
    document.addEventListener("click", function (event) {
      if (!drawer.classList.contains("is-open")) return;
      if (drawer.contains(event.target) || toggle.contains(event.target)) return;
      setMenu(false, false);
    });
    /* Keep Tab and Shift+Tab inside the open drawer. */
    drawer.addEventListener("keydown", function (event) {
      if (event.key !== "Tab" || !drawer.classList.contains("is-open")) return;
      var items = $$("a[href], button", drawer).filter(function (el) {
        return el.offsetWidth > 0 || el.offsetHeight > 0;
      });
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  var canHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
  dropdowns.forEach(function (item) {
    var menuLinks = function () { return $$("a[href]", item.menu); };
    var focusItem = function (index) {
      var links = menuLinks();
      if (!links.length) return;
      links[(index + links.length) % links.length].focus();
    };

    item.btn.addEventListener("click", function (event) {
      event.stopPropagation();
      closeLangMenu(false);
      /* If hover already opened the menu, the first click keeps it open. */
      if (!item.menu.hidden && item.openedByHover) { item.openedByHover = false; return; }
      item.openedByHover = false;
      var willOpen = item.btn.getAttribute("aria-expanded") !== "true";
      closeAllDropdowns(item);
      setDropdown(item, willOpen);
    });
    item.menu.addEventListener("click", function (event) {
      if (event.target.closest("a")) setDropdown(item, false);
    });

    /* Open on hover with a mouse; a short delay lets the pointer reach the menu. */
    if (canHover) {
      item.wrap.addEventListener("mouseenter", function () {
        clearTimeout(item.hoverTimer);
        if (item.menu.hidden) { closeAllDropdowns(item); setDropdown(item, true); item.openedByHover = true; }
      });
      item.wrap.addEventListener("mouseleave", function () {
        clearTimeout(item.hoverTimer);
        item.hoverTimer = setTimeout(function () { setDropdown(item, false); }, 180);
      });
    }
    /* Close the menu when keyboard focus moves out of the dropdown. */
    item.wrap.addEventListener("focusout", function (event) {
      if (item.menu.hidden) return;
      var next = event.relatedTarget;
      if (next && item.wrap.contains(next)) return;
      setDropdown(item, false);
    });
    /* Keyboard: ArrowDown/ArrowUp open and move through the links; Home/End jump. */
    item.wrap.addEventListener("keydown", function (event) {
      var key = event.key;
      var links = menuLinks();
      var current = links.indexOf(document.activeElement);
      if (event.target === item.btn) {
        if (key === "ArrowDown" || key === "ArrowUp") {
          event.preventDefault();
          closeAllDropdowns(item);
          setDropdown(item, true);
          focusItem(key === "ArrowDown" ? 0 : -1);
        }
        return;
      }
      if (item.menu.hidden) return;
      if (key === "ArrowDown") { event.preventDefault(); focusItem(current + 1); }
      else if (key === "ArrowUp") { event.preventDefault(); focusItem(current - 1); }
      else if (key === "Home") { event.preventDefault(); focusItem(0); }
      else if (key === "End") { event.preventDefault(); focusItem(-1); }
    });
  });

  /* A click outside any dropdown closes the open menu. */
  document.addEventListener("click", function (event) {
    dropdowns.forEach(function (item) {
      if (item.menu.hidden) return;
      if (item.wrap.contains(event.target)) return;
      setDropdown(item, false);
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    var openDrop = dropdowns.filter(function (item) { return !item.menu.hidden; })[0];
    if (openDrop) {
      setDropdown(openDrop, false);
      openDrop.btn.focus();
      return;
    }
    if (langMenu && !langMenu.hidden) {
      closeLangMenu(true);
      return;
    }
    if (drawer && drawer.classList.contains("is-open")) {
      if (drawerLangList && !drawerLangList.hidden) {
        closeDrawerLang(true);
        return;
      }
      setMenu(false);
    }
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth >= 1200 && drawer && drawer.classList.contains("is-open")) setMenu(false, false);
  });

  /* ---------- Drawer: Tools expandable group ---------- */

  var drawerToolsToggle = $("#tools-drawer-toggle");
  var drawerToolsList = $("#tools-drawer-list");
  if (drawerToolsToggle && drawerToolsList) {
    drawerToolsToggle.addEventListener("click", function () {
      var isOpen = drawerToolsToggle.getAttribute("aria-expanded") === "true";
      drawerToolsToggle.setAttribute("aria-expanded", isOpen ? "false" : "true");
      drawerToolsList.hidden = isOpen;
    });
  }

  /* ---------- Language switcher ---------- */
  /* The strings come from i18n/<code>.json and are applied to [data-i18n] nodes. */

  var langToggle = $("#lang-toggle");
  var langMenu = $("#lang-menu");
  var langWrap = $("#lang-switch");
  var langCodeEl = $("#lang-code");
  var drawerLangToggle = $("#drawer-lang-toggle");
  var drawerLangList = $("#drawer-lang-list");
  var langCache = {};
  var pageDictCache = {};
  var langState = { code: "en", strings: {}, en: {}, page: {}, articleSlug: "" };

  function cleanKey(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function detectPageId() {
    var forced = document.body && document.body.getAttribute("data-page-id");
    if (forced) return forced;
    var p = "";
    try { p = decodeURIComponent(window.location.pathname || ""); } catch (error) { p = window.location.pathname || ""; }
    p = p.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!p || /\/$/.test(p)) p += "index.html";
    if (!/\.html$/i.test(p)) return p;
    if (p === "index.html") return "index";
    if (p === "tools/index.html") return "tools/index";
    return p.replace(/\.html$/i, "");
  }

  var PAGE_ID = detectPageId();

  function langInfo(code) {
    for (var i = 0; i < LANGUAGES.length; i++) {
      if (LANGUAGES[i].code === code) return LANGUAGES[i];
    }
    return LANGUAGES[0];
  }

  /* Set lang and dir as early as possible, before the dictionaries arrive. */
  (function () {
    var early = langInfo(readLang());
    document.documentElement.setAttribute("lang", early.code);
    document.documentElement.setAttribute("dir", early.dir);
  })();

  function readLang() {
    try {
      var saved = window.localStorage.getItem(LANG_STORE);
      return LANGUAGES.some(function (l) { return l.code === saved; }) ? saved : "en";
    } catch (error) {
      return "en";
    }
  }

  function saveLang(code) {
    try { window.localStorage.setItem(LANG_STORE, code); } catch (error) { /* storage blocked */ }
  }

  function t(key, fallback) {
    var value = langState.strings[key];
    if (typeof value === "string" && value !== "") return value;
    value = langState.en[key];
    if (typeof value === "string") return value;
    return fallback != null ? fallback : key;
  }
  window.apexT = t;
  window.apexTs = function (value) { return ts(value); };

  function tfmt(key, vars) {
    var text = t(key, "");
    if (!text) text = key;
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        text = text.split("{" + name + "}").join(String(vars[name]));
      });
    }
    return text;
  }

  window.apexTf = function (key, vars) { return tfmt(key, vars); };

  function stripHtml(value) {
    var text = String(value == null ? "" : value);
    if (text.indexOf("<") === -1) return text;
    var box = document.createElement("div");
    box.innerHTML = text;
    return cleanKey(box.textContent || "");
  }

  function sourceValue(key) {
    if (langState.code === "en") return null;
    if (langState.page && Object.prototype.hasOwnProperty.call(langState.page, key)) return langState.page[key];
    if (langState.strings && Object.prototype.hasOwnProperty.call(langState.strings, key)) return langState.strings[key];
    return null;
  }

  /* Translate a plain English text from a dictionary. Missing keys fall back
   * to the English text. Used for text built by script.js. */
  function ts(value) {
    var text = cleanKey(value);
    if (!text || langState.code === "en") return value;
    var translated = sourceValue(text);
    return typeof translated === "string" ? stripHtml(translated) : value;
  }
  window.apexTranslate = function (value, fallback) {
    var text = cleanKey(value);
    var translated = sourceValue(text);
    if (typeof translated === "string") return stripHtml(translated);
    return fallback != null ? fallback : value;
  };

  window.apexApplyI18n = function (root) {
    $$("[data-i18n]", root || document).forEach(function (el) {
      var value = t(el.getAttribute("data-i18n"), "");
      if (value !== "") el.textContent = value;
    });
  };

  function loadLangStrings(code) {
    if (langCache[code]) return Promise.resolve(langCache[code]);
    return fetch(BASE + "i18n/" + code + ".json", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load " + code);
        return response.json();
      })
      .then(function (data) {
        langCache[code] = data && typeof data === "object" ? data : {};
        return langCache[code];
      });
  }

  function loadPageStrings(code, id) {
    if (!id || code === "en") return Promise.resolve({});
    var cacheKey = code + ":" + id;
    if (pageDictCache[cacheKey]) return Promise.resolve(pageDictCache[cacheKey]);
    return fetch(BASE + "i18n/pages/" + code + "/" + id + ".json", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("missing page dictionary");
        return response.json();
      })
      .then(function (data) {
        pageDictCache[cacheKey] = data && typeof data === "object" ? data : {};
        return pageDictCache[cacheKey];
      })
      .catch(function () {
        pageDictCache[cacheKey] = {};
        return {};
      });
  }

  function langOptionMarkup(lang, inMenu) {
    var attrs = 'type="button" class="lang-option' + (inMenu ? "" : " drawer-lang-option") + '" data-lang="' + lang.code + '" lang="' + lang.code + '"';
    attrs += inMenu ? ' role="menuitemradio" aria-checked="false"' : ' aria-pressed="false"';
    return '<button ' + attrs + '><span class="lang-name">' + escapeHtml(lang.name) + '</span><span class="lang-check" aria-hidden="true" hidden>&#10003;</span></button>';
  }

  function buildLangLists() {
    if (langMenu) {
      langMenu.innerHTML = LANGUAGES.map(function (lang) {
        return '<li role="none">' + langOptionMarkup(lang, true) + "</li>";
      }).join("");
    }
    if (drawerLangList) {
      drawerLangList.innerHTML = LANGUAGES.map(function (lang) {
        return langOptionMarkup(lang, false);
      }).join("");
    }
  }

  function syncLangOptions() {
    var info = langInfo(langState.code);
    if (langCodeEl) langCodeEl.textContent = info.code.toUpperCase();
    var current = $("#drawer-lang-current");
    if (current) current.textContent = info.name;
    if (langMenu) {
      $$(".lang-option", langMenu).forEach(function (btn) {
        var active = btn.getAttribute("data-lang") === info.code;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-checked", active ? "true" : "false");
        btn.setAttribute("tabindex", active ? "0" : "-1");
        var mark = $(".lang-check", btn);
        if (mark) mark.hidden = !active;
      });
    }
    if (drawerLangList) {
      $$(".lang-option", drawerLangList).forEach(function (btn) {
        var active = btn.getAttribute("data-lang") === info.code;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        var mark = $(".lang-check", btn);
        if (mark) mark.hidden = !active;
      });
    }
  }

  /* ---------- Page text translation (all pages, articles, tools) ---------- */

  var I18N_TEXT_ATTRS = ["aria-label", "title", "placeholder", "alt"];
  var I18N_SKIP_TAGS = { script: 1, style: 1, noscript: 1, pre: 1, svg: 1, template: 1, head: 1, code: 1, kbd: 1, samp: 1 };
  var I18N_ATOM_TAGS = { code: 1, kbd: 1, samp: 1, svg: 1, img: 1, input: 1, select: 1, textarea: 1, br: 1, button: 1 };
  var I18N_INLINE_TAGS = { a: 1, abbr: 1, b: 1, bdi: 1, bdo: 1, br: 1, button: 1, cite: 1, code: 1, data: 1, del: 1, dfn: 1, em: 1, i: 1, ins: 1, kbd: 1, label: 1, mark: 1, q: 1, rp: 1, rt: 1, ruby: 1, s: 1, samp: 1, small: 1, span: 1, strong: 1, sub: 1, sup: 1, time: 1, u: 1, var: 1, wbr: 1, img: 1, input: 1, select: 1, textarea: 1, option: 1, svg: 1 };
  var I18N_BLOCK_TAGS = { address: 1, article: 1, aside: 1, blockquote: 1, details: 1, dialog: 1, dd: 1, div: 1, dl: 1, dt: 1, fieldset: 1, figcaption: 1, figure: 1, footer: 1, form: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, header: 1, hgroup: 1, hr: 1, li: 1, main: 1, nav: 1, ol: 1, p: 1, pre: 1, section: 1, summary: 1, table: 1, tbody: 1, td: 1, tfoot: 1, th: 1, thead: 1, tr: 1, ul: 1 };
  var I18N_UNIT_TAGS = { p: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, li: 1, blockquote: 1, figcaption: 1, summary: 1, dt: 1, dd: 1, td: 1, th: 1, caption: 1, legend: 1, option: 1, button: 1, a: 1, label: 1, strong: 1, em: 1, b: 1, i: 1, small: 1, mark: 1, time: 1, span: 1, cite: 1, q: 1 };
  var I18N_SKIP_CLASSES = { brand: 1, "brand-word": 1, "brand-apex": 1, "brand-daily": 1, "brand-logo": 1, "lang-switch": 1, "lang-menu": 1, "drawer-lang": 1, "drawer-lang-list": 1, "lang-name": 1, "lang-code": 1, "drawer-lang-current": 1, "footer-copy": 1, "footer-brand": 1, "no-translate": 1 };
  var I18N_SKIP_SELECTOR = "script,style,noscript,pre,svg,template,[data-no-i18n],[data-no-translate],[data-i18n],.brand,.brand-word,.brand-apex,.brand-daily,.brand-logo,.lang-switch,.lang-menu,.drawer-lang,.drawer-lang-list,.lang-name,.lang-code,.drawer-lang-current,.footer-copy,.footer-brand,.no-translate";
  var sourceObserver = null;
  var suppressSourceObserver = false;

  function isTranslatableKey(value) {
    var text = cleanKey(value);
    if (text.length < 2) return false;
    if (!/[A-Za-z]/.test(text)) return false;
    if (/^(https?:|mailto:|www\.)/i.test(text)) return false;
    if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(text)) return false;
    if (/^[a-z0-9-]+\.(html|json|css|js|xml|txt|webp|png|svg|jpe?g)$/i.test(text)) return false;
    return true;
  }

  function isI18nSkipped(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName.toLowerCase();
    if (I18N_SKIP_TAGS[tag]) return true;
    if (el.hasAttribute("data-no-i18n") || el.hasAttribute("data-no-translate") || el.hasAttribute("data-i18n")) return true;
    var cls = typeof el.className === "string" ? el.className.split(/\s+/) : [];
    for (var i = 0; i < cls.length; i += 1) {
      if (I18N_SKIP_CLASSES[cls[i]]) return true;
    }
    return false;
  }

  function hasI18nBlockDescendant(el) {
    var kids = el.children || [];
    for (var i = 0; i < kids.length; i += 1) {
      var child = kids[i];
      var tag = child.tagName.toLowerCase();
      if (I18N_BLOCK_TAGS[tag] && !I18N_ATOM_TAGS[tag]) return true;
      if (hasI18nBlockDescendant(child)) return true;
    }
    return false;
  }

  function hasI18nControlOrIdDescendant(el) {
    var kids = el.children || [];
    for (var i = 0; i < kids.length; i += 1) {
      var child = kids[i];
      var tag = child.tagName.toLowerCase();
      if (tag === "input" || tag === "select" || tag === "textarea" || tag === "button") return true;
      if (child.id) return true;
      if (child.hasAttribute("data-i18n")) return true;
      if (hasI18nControlOrIdDescendant(child)) return true;
    }
    return false;
  }

  function isI18nSingleWrapper(el) {
    var elems = [];
    for (var i = 0; i < el.children.length; i += 1) elems.push(el.children[i]);
    if (elems.length !== 1) return false;
    var only = elems[0];
    var tag = only.tagName.toLowerCase();
    if (I18N_ATOM_TAGS[tag]) return false;
    if (!I18N_INLINE_TAGS[tag] && tag !== "p" && tag !== "li" && tag !== "div") return false;
    return cleanKey(only.textContent) === cleanKey(el.textContent);
  }

  function isI18nElementGroup(el) {
    if (!el.children || el.children.length < 2) return false;
    for (var i = 0; i < el.childNodes.length; i += 1) {
      var child = el.childNodes[i];
      if (child.nodeType === 3 && cleanKey(child.nodeValue).length > 0) return false;
    }
    return true;
  }

  function canBeI18nUnit(el) {
    if (!el || el.nodeType !== 1) return false;
    if (isI18nSkipped(el)) return false;
    var tag = el.tagName.toLowerCase();
    if (!I18N_UNIT_TAGS[tag]) return false;
    if (isI18nSingleWrapper(el)) return false;
    if (isI18nElementGroup(el)) return false;
    if (hasI18nBlockDescendant(el)) return false;
    if (hasI18nControlOrIdDescendant(el)) return false;
    return isTranslatableKey(el.textContent);
  }

  function translateI18nUnit(el) {
    if (el.__apexEnHtml == null) {
      el.__apexEnHtml = el.innerHTML;
      el.__apexEnKey = cleanKey(el.textContent);
    }
    var key = el.__apexEnKey;
    if (!isTranslatableKey(key)) return;
    var enHtml = el.__apexEnHtml;
    var translated = sourceValue(key);
    if (langState.code === "en" || typeof translated !== "string") {
      if (el.innerHTML !== enHtml) el.innerHTML = enHtml;
      return;
    }
    var enHasTags = /<[a-zA-Z]/.test(enHtml);
    var valHasTags = /<[a-zA-Z]/.test(translated);
    if (enHasTags && !valHasTags) {
      // Keep the original links and marks rather than drop them.
      if (el.innerHTML !== enHtml) el.innerHTML = enHtml;
      return;
    }
    if (!enHasTags && valHasTags) translated = stripHtml(translated);
    if (el.innerHTML !== translated) el.innerHTML = translated;
  }

  function translateI18nTextNode(node) {
    if (node.__apexEnRaw === undefined) node.__apexEnRaw = node.nodeValue;
    var raw = node.__apexEnRaw;
    var key = cleanKey(raw);
    var next = raw;
    if (isTranslatableKey(key) && langState.code !== "en") {
      var translated = sourceValue(key);
      if (typeof translated === "string") {
        var lead = raw.match(/^\s*/)[0];
        var tail = raw.match(/\s*$/)[0];
        next = lead + stripHtml(translated) + tail;
      }
    }
    if (node.nodeValue !== next) node.nodeValue = next;
  }

  function translateI18nNode(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateI18nTextNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (isI18nSkipped(root)) return;
      if (canBeI18nUnit(root)) { translateI18nUnit(root); return; }
    }
    var child = root.firstChild;
    while (child) {
      var next = child.nextSibling;
      if (child.nodeType === 1) {
        if (!isI18nSkipped(child)) {
          if (canBeI18nUnit(child)) translateI18nUnit(child);
          else translateI18nNode(child);
        }
      } else if (child.nodeType === 3) {
        translateI18nTextNode(child);
      }
      child = next;
    }
  }

  function translateI18nAttr(el, name) {
    if (!el.hasAttribute || !el.hasAttribute(name)) return;
    if (!el.__apexEnAttrs) el.__apexEnAttrs = {};
    var orig = Object.prototype.hasOwnProperty.call(el.__apexEnAttrs, name) ? el.__apexEnAttrs[name] : el.getAttribute(name);
    el.__apexEnAttrs[name] = orig;
    var key = cleanKey(orig);
    var next = orig;
    if (isTranslatableKey(key) && langState.code !== "en") {
      var translated = sourceValue(key);
      if (typeof translated === "string") next = stripHtml(translated);
    }
    if (el.getAttribute(name) !== next) el.setAttribute(name, next);
  }

  function translateI18nAttributes(root) {
    if (!root) return;
    var scope = [];
    if (root.nodeType === 1) scope.push(root);
    if (root.querySelectorAll) {
      var found = root.querySelectorAll("*");
      for (var i = 0; i < found.length; i += 1) scope.push(found[i]);
    }
    for (var j = 0; j < scope.length; j += 1) {
      var el = scope[j];
      if (el.closest && el.closest(I18N_SKIP_SELECTOR)) continue;
      for (var a = 0; a < I18N_TEXT_ATTRS.length; a += 1) {
        var name = I18N_TEXT_ATTRS[a];
        if (name === "alt" && !el.getAttribute("alt")) continue;
        translateI18nAttr(el, name);
      }
      if (el.tagName === "INPUT" && /^(submit|button|reset)$/i.test(el.getAttribute("type") || "") && el.hasAttribute("value")) {
        translateI18nAttr(el, "value");
      }
    }
  }

  function applySourceTranslations(root) {
    var target = root || document;
    suppressSourceObserver = true;
    try {
      translateI18nNode(target);
      translateI18nAttributes(target);
    } finally {
      suppressSourceObserver = false;
    }
    if (sourceObserver) sourceObserver.takeRecords();
  }
  window.apexApplySourceI18n = function (root) { applySourceTranslations(root || document); };

  var headOriginalsReady = false;
  function refreshHeadTranslations(force) {
    var titleEl = document.head ? document.head.querySelector("title") : null;
    if (titleEl) {
      if (force || titleEl.__apexEn === undefined) titleEl.__apexEn = cleanKey(titleEl.textContent);
      var enTitle = titleEl.__apexEn;
      var titleValue = langState.code !== "en" ? sourceValue(enTitle) : null;
      var nextTitle = typeof titleValue === "string" ? stripHtml(titleValue) : enTitle;
      if (titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;
    }
    var metas = [
      ['meta[name="description"]', "name", "description"],
      ['meta[property="og:title"]', "property", "og:title"],
      ['meta[property="og:description"]', "property", "og:description"],
      ['meta[name="twitter:title"]', "name", "twitter:title"],
      ['meta[name="twitter:description"]', "name", "twitter:description"]
    ];
    metas.forEach(function (entry) {
      var el = document.head ? document.head.querySelector(entry[0]) : null;
      if (!el) return;
      if (force || el.__apexEn === undefined) el.__apexEn = cleanKey(el.getAttribute("content") || "");
      var enValue = el.__apexEn;
      if (!isTranslatableKey(enValue)) return;
      var value = langState.code !== "en" ? sourceValue(enValue) : null;
      var next = typeof value === "string" ? stripHtml(value) : enValue;
      if (el.getAttribute("content") !== next) el.setAttribute("content", next);
    });
    headOriginalsReady = true;
  }
  window.apexRefreshHead = refreshHeadTranslations;

  function updateAutoNotice() {
    var existing = document.querySelector(".auto-translate-note");
    if (langState.code === "en") {
      if (existing) existing.remove();
      return;
    }
    var key = PAGE_ID === "privacy" ? "notice.officialPrivacy" : PAGE_ID === "terms" ? "notice.officialTerms" : "notice.auto";
    var fallback = PAGE_ID === "privacy"
      ? "This is an automatic translation. The English Privacy Policy is the official version."
      : PAGE_ID === "terms"
        ? "This is an automatic translation. The English Terms of Use are the official version."
        : "This page was translated automatically. English is the original.";
    var text = t(key, "");
    if (!text) text = fallback;
    if (!existing) {
      existing = document.createElement("p");
      existing.className = "auto-translate-note";
      existing.setAttribute("data-auto-translation", "");
      existing.setAttribute("data-no-i18n", "");
      existing.setAttribute("role", "note");
      var main = document.getElementById("main") || document.querySelector("main");
      if (main) main.insertBefore(existing, main.firstChild);
      else document.body.insertBefore(existing, document.body.firstChild);
    }
    existing.textContent = text;
    existing.setAttribute("lang", langState.code);
  }

  function clearI18nMemo(root) {
    if (!root) return;
    if (root.nodeType === 3) { delete root.__apexEnRaw; return; }
    if (root.nodeType !== 1) return;
    delete root.__apexEnHtml;
    delete root.__apexEnKey;
    delete root.__apexEnAttrs;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) delete node.__apexEnRaw;
    var all = root.querySelectorAll ? root.querySelectorAll("*") : [];
    for (var i = 0; i < all.length; i += 1) {
      delete all[i].__apexEnHtml;
      delete all[i].__apexEnKey;
      delete all[i].__apexEnAttrs;
    }
  }

  function setupSourceObserver() {
    if (sourceObserver || !window.MutationObserver || !document.body) return;
    sourceObserver = new MutationObserver(function (mutations) {
      if (suppressSourceObserver) return;
      var roots = [];
      mutations.forEach(function (m) {
        if (m.type === "childList") {
          var host = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          if (m.addedNodes) {
            for (var i = 0; i < m.addedNodes.length; i += 1) {
              var added = m.addedNodes[i];
              if (added.nodeType === 1) { clearI18nMemo(added); roots.push(added); }
              else if (added.nodeType === 3) { delete added.__apexEnRaw; if (added.parentElement) roots.push(added.parentElement); }
            }
          }
          if (host) { clearI18nMemo(host); roots.push(host); }
        } else if (m.type === "characterData") {
          delete m.target.__apexEnRaw;
          var parent = m.target.parentElement;
          if (parent) { clearI18nMemo(parent); roots.push(parent); } else roots.push(m.target);
        } else if (m.type === "attributes") {
          var el = m.target;
          if (el.__apexEnAttrs) delete el.__apexEnAttrs[m.attributeName];
          roots.push(el);
        }
      });
      if (!roots.length) return;
      suppressSourceObserver = true;
      try {
        var seen = [];
        roots.forEach(function (root) {
          if (!root || !root.isConnected) return;
          if (seen.some(function (other) { return other === root || (other.contains && other.contains(root)); })) return;
          seen.push(root);
          translateI18nNode(root);
          translateI18nAttributes(root);
        });
      } finally {
        suppressSourceObserver = false;
      }
      if (sourceObserver) sourceObserver.takeRecords();
    });
    sourceObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-label", "title", "placeholder", "alt", "value"]
    });
  }

  window.apexLoadArticleDict = function (slug) {
    if (!slug || langState.code === "en") return Promise.resolve({});
    langState.articleSlug = slug;
    return loadPageStrings(langState.code, "posts/" + slug).then(function (dict) {
      langState.page = Object.assign({}, langState.page, dict);
      applySourceTranslations(document);
      return dict;
    });
  };

  function applyLanguage(code) {
    var info = langInfo(code);
    langState.code = info.code;
    document.documentElement.setAttribute("lang", info.code);
    document.documentElement.setAttribute("dir", info.dir);
    syncLangOptions();
    return Promise.all([
      loadLangStrings("en").catch(function () { return {}; }),
      info.code === "en" ? Promise.resolve({}) : loadLangStrings(info.code).catch(function () { return {}; }),
      info.code === "en" ? Promise.resolve({}) : loadPageStrings(info.code, PAGE_ID),
      info.code !== "en" && langState.articleSlug ? loadPageStrings(info.code, "posts/" + langState.articleSlug) : Promise.resolve({})
    ]).then(function (loaded) {
      langState.en = loaded[0] || {};
      langState.page = Object.assign({}, loaded[2] || {}, loaded[3] || {});
      langState.strings = info.code === "en" ? langState.en : (loaded[1] && Object.keys(loaded[1]).length ? loaded[1] : {});
      window.apexApplyI18n(document);
      applySourceTranslations(document);
      var langLabel = t("nav.language", "Language");
      if (langToggle) langToggle.setAttribute("aria-label", langLabel);
      if (langMenu) langMenu.setAttribute("aria-label", langLabel);
      if (drawerLangList) drawerLangList.setAttribute("aria-label", langLabel);
      refreshHeadTranslations(false);
      updateAutoNotice();
      document.documentElement.setAttribute("data-lang-ready", info.code);
      document.dispatchEvent(new CustomEvent("apexdaily:lang", { detail: { code: info.code } }));
    });
  }

  function closeLangMenu(restoreFocus) {
    if (!langMenu || langMenu.hidden) return;
    langMenu.hidden = true;
    if (langToggle) {
      langToggle.setAttribute("aria-expanded", "false");
      if (restoreFocus) langToggle.focus();
    }
  }

  function openLangMenu() {
    if (!langMenu || !langToggle) return;
    closeAllDropdowns(null);
    langMenu.hidden = false;
    langToggle.setAttribute("aria-expanded", "true");
  }

  function closeDrawerLang(restoreFocus) {
    if (!drawerLangList || drawerLangList.hidden) return;
    drawerLangList.hidden = true;
    if (drawerLangToggle) {
      drawerLangToggle.setAttribute("aria-expanded", "false");
      if (restoreFocus) drawerLangToggle.focus();
    }
  }

  function setLanguage(code, save) {
    var active = document.activeElement;
    var fromHeader = !!(langMenu && active && langMenu.contains(active));
    var fromDrawer = !!(drawerLangList && active && drawerLangList.contains(active));
    closeLangMenu(false);
    closeDrawerLang(false);
    if (save) {
      var previous = readLang();
      saveLang(langInfo(code).code);
      if (langInfo(code).code !== previous) {
        // Reload so every generated list, tool and article starts in the new
        // language. Drop the one-time ?lang= override first, so the saved
        // choice is the one read again on load.
        try {
          var nextUrl = new URL(window.location.href);
          if (nextUrl.searchParams.has("lang")) {
            nextUrl.searchParams.delete("lang");
            window.history.replaceState(null, "", nextUrl.pathname + (nextUrl.search || "") + nextUrl.hash);
          }
        } catch (error) { /* old browser: reload still keeps the saved language */ }
        window.location.reload();
        return;
      }
    }
    if (fromHeader && langToggle) langToggle.focus();
    else if (fromDrawer && drawerLangToggle) drawerLangToggle.focus();
    applyLanguage(code);
  }

  function initialLanguage() {
    var query = "";
    try { query = new URLSearchParams(window.location.search).get("lang") || ""; } catch (error) { query = ""; }
    if (query && LANGUAGES.some(function (lang) { return lang.code === query; })) {
      saveLang(query);
      return query;
    }
    return readLang();
  }

  buildLangLists();
  setupSourceObserver();
  window.apexLangReady = applyLanguage(initialLanguage());

  if (langToggle && langMenu) {
    langToggle.addEventListener("click", function (event) {
      event.stopPropagation();
      if (langMenu.hidden) openLangMenu();
      else closeLangMenu(false);
    });
    langToggle.addEventListener("keydown", function (event) {
      var key = event.key;
      if (key !== "ArrowDown" && key !== "ArrowUp" && key !== "Home" && key !== "End") return;
      event.preventDefault();
      openLangMenu();
      var items = $$(".lang-option", langMenu);
      if (!items.length) return;
      if (key === "ArrowDown" || key === "Home") items[0].focus();
      else items[items.length - 1].focus();
    });
    langMenu.addEventListener("click", function (event) {
      var btn = event.target.closest(".lang-option");
      if (btn) setLanguage(btn.getAttribute("data-lang"), true);
    });
    langMenu.addEventListener("keydown", function (event) {
      var keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];
      if (keys.indexOf(event.key) === -1) return;
      var items = $$(".lang-option", langMenu);
      var current = items.indexOf(document.activeElement);
      if (current === -1) return;
      var cols = 2;
      try {
        var colsText = window.getComputedStyle(langMenu).gridTemplateColumns;
        if (colsText && colsText !== "none") cols = colsText.split(" ").filter(Boolean).length || 2;
      } catch (error) { cols = 2; }
      var count = items.length;
      var next = current;
      if (event.key === "ArrowDown") next = (current + cols) % count;
      else if (event.key === "ArrowUp") next = (current - cols + count * 2) % count;
      else if (event.key === "ArrowRight") next = (current + 1) % count;
      else if (event.key === "ArrowLeft") next = (current - 1 + count) % count;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = count - 1;
      event.preventDefault();
      items[next].focus();
    });
    if (langWrap) {
      langWrap.addEventListener("focusout", function (event) {
        if (langMenu.hidden) return;
        var next = event.relatedTarget;
        if (next && langWrap.contains(next)) return;
        closeLangMenu(false);
      });
    }
    document.addEventListener("click", function (event) {
      if (langMenu.hidden) return;
      if (langWrap && langWrap.contains(event.target)) return;
      closeLangMenu(false);
    });
  }

  if (drawerLangToggle && drawerLangList) {
    drawerLangToggle.addEventListener("click", function () {
      var open = drawerLangList.hidden;
      drawerLangList.hidden = !open;
      drawerLangToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    drawerLangList.addEventListener("click", function (event) {
      var btn = event.target.closest(".lang-option");
      if (btn) setLanguage(btn.getAttribute("data-lang"), true);
    });
  }

  /* ---------- Sticky header (shrinks a little after 40px of scroll) ---------- */

  var siteHeader = $(".site-header");
  if (siteHeader) {
    var syncHeader = function () {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 40);
    };
    window.addEventListener("scroll", syncHeader, { passive: true });
    syncHeader();
  }

  /* ---------- FAQ accordion (one open at a time) ---------- */

  var faqItems = $$(".faq-item");
  faqItems.forEach(function (item) {
    var btn = $(".faq-toggle", item);
    if (!btn) return;
    btn.addEventListener("click", function () {
      var wasOpen = item.classList.contains("is-open");
      faqItems.forEach(function (other) {
        if (other === item) return;
        other.classList.remove("is-open");
        var otherBtn = $(".faq-toggle", other);
        if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
      });
      item.classList.toggle("is-open", !wasOpen);
      btn.setAttribute("aria-expanded", !wasOpen ? "true" : "false");
    });
  });

  /* ---------- Back to top ---------- */

  var toTop = $("#to-top");
  if (toTop) {
    var syncToTop = function () {
      toTop.classList.toggle("is-visible", window.scrollY > 480);
    };
    window.addEventListener("scroll", syncToTop, { passive: true });
    syncToTop();
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      /* The button hides at the top, so move focus to the first link on the page. */
      var brand = $(".site-header .brand");
      if (brand) brand.focus({ preventScroll: true });
    });
  }

  /* ---------- Shared thumbnail placeholder (inline SVG) ---------- */

  function thumbSvg(category) {
    var key = catKey(category);
    var colors = CATEGORY_COLORS[key] || ["#e8f1ef", "#0f766e"];
    var icon = CATEGORY_ICONS[key] || CATEGORY_ICONS.lifestyle;
    var label = escapeHtml(catLabel(category) || t("ui.articleFallback", "Article"));
    return (
      '<svg viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + escapeHtml(tfmt("ui.illustration", { cat: catLabel(category) })) + '" focusable="false">' +
      '<defs>' +
      '<linearGradient id="g-' + key + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + colors[0] + '"/><stop offset="1" stop-color="#faf6ea"/>' +
      "</linearGradient>" +
      '<pattern id="p-' + key + '" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">' +
      '<rect width="36" height="36" fill="none"/><circle cx="4" cy="4" r="1.6" fill="' + colors[1] + '" opacity="0.18"/>' +
      "</pattern>" +
      "</defs>" +
      '<rect width="480" height="270" fill="url(#g-' + key + ')"/>' +
      '<rect width="480" height="270" fill="url(#p-' + key + ')"/>' +
      '<circle cx="410" cy="40" r="92" fill="' + colors[1] + '" opacity="0.10"/>' +
      '<circle cx="410" cy="40" r="60" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2"/>' +
      '<circle cx="70" cy="238" r="70" fill="' + colors[1] + '" opacity="0.08"/>' +
      '<g transform="translate(176 67) scale(2)" color="' + colors[1] + '" opacity="0.82">' + icon + "</g>" +
      '<rect x="0" y="246" width="480" height="24" fill="' + colors[1] + '" opacity="0.12"/>' +
      "</svg>"
    );
  }

  /* Card used on post pages (related posts, sidebar lists). */
  function cardMarkup(post) {
    var key = catKey(post.category);
    var href = postHref(post);
    return (
      '<article class="card">' +
      '<a class="card-link" href="' + escapeHtml(href) + '">' +
      '<div class="card-thumb" aria-hidden="true">' + thumbSvg(post.category) + "</div>" +
      '<div class="card-body">' +
      '<span class="badge" data-cat="' + escapeHtml(key) + '">' + escapeHtml(post.categoryLabel || catLabel(post.category)) + "</span>" +
      '<h3 class="card-title">' + escapeHtml(post.title) + "</h3>" +
      '<p class="card-excerpt">' + escapeHtml(post.excerpt) + "</p>" +
      '<div class="card-meta">' +
      '<time datetime="' + escapeHtml(post.date) + '">' + escapeHtml(formatDate(post.date)) + "</time>" +
      '<span class="dot" aria-hidden="true"></span>' +
      "<span>" + escapeHtml(post.readTime) + "</span>" +
      "</div>" +
      "</div>" +
      "</a>" +
      "</article>"
    );
  }

  /* ---------- Footer lists (all pages) ---------- */

  function fillSharedLists(sorted, categories) {
    var footerTopics = $("#footer-topics");
    if (footerTopics) {
      footerTopics.innerHTML = categories
        .map(function (cat) {
          return (
            '<li><a href="' + escapeHtml(BASE + "index.html?category=" + encodeURIComponent(cat)) +
            '" data-category="' + escapeHtml(cat) + '">' + escapeHtml(catLabel(cat)) + "</a></li>"
          );
        })
        .join("");
    }
    var popular = $("#footer-popular");
    if (popular) {
      popular.innerHTML = sorted
        .slice(0, 3)
        .map(function (post) {
          return '<li><a href="' + escapeHtml(postHref(post)) + '">' + escapeHtml(post.title) + "</a></li>";
        })
        .join("");
    }
  }

  /* ---------- Homepage ---------- */

  var grid = $("#post-grid");

  function homeCard(post) {
    var key = catKey(post.category);
    var href = postHref(post);
    var author = post.author || ts("ApexDaily Editors");
    var initial = author.trim().charAt(0).toUpperCase() || "A";
    return (
      '<article class="post-card">' +
      '<div class="post-card-top">' +
      '<div class="post-author">' +
      '<span class="avatar" aria-hidden="true">' + escapeHtml(initial) + "</span>" +
      '<span class="author-meta">' +
      '<span class="author-name">' + escapeHtml(author) + "</span>" +
      '<time datetime="' + escapeHtml(post.date) + '" title="' + escapeHtml(formatDate(post.date)) + '">' + escapeHtml(relativeDate(post.date)) + "</time>" +
      "</span>" +
      "</div>" +
      '<span class="cat-pill" data-cat="' + escapeHtml(key) + '">' + escapeHtml(post.categoryLabel || catLabel(post.category)) + "</span>" +
      "</div>" +
      '<h3 class="post-card-title"><a href="' + escapeHtml(href) + '">' + escapeHtml(post.title) + "</a></h3>" +
      '<p class="post-card-excerpt">' + escapeHtml(post.excerpt) + "</p>" +
      '<div class="post-card-foot">' +
      '<span class="read-time">' + escapeHtml(post.readTime) + "</span>" +
      '<a class="btn btn-dark btn-sm" href="' + escapeHtml(href) + '" aria-label="' + escapeHtml(tfmt("ui.readAria", { title: post.title })) + '">' + escapeHtml(t("ui.read", "Read")) + ' <span aria-hidden="true">&rarr;</span></a>' +
      "</div>" +
      "</article>"
    );
  }

  function highlightTitle(title) {
    var words = String(title || "").split(" ");
    if (words.length < 3) return escapeHtml(title);
    var tail = words.slice(-2).join(" ");
    var head = words.slice(0, -2).join(" ");
    return escapeHtml(head) + ' <mark class="hl">' + escapeHtml(tail) + "</mark>";
  }

  function fillHeroCats(categories) {
    var box = $("#hero-cats");
    if (!box) return;
    box.innerHTML = categories
      .map(function (cat) {
        var key = catKey(cat);
        return (
          '<a class="hero-cat" href="' + escapeHtml(BASE + "index.html?category=" + encodeURIComponent(cat)) +
          '" data-cat="' + key + '" data-category="' + escapeHtml(cat) + '">' +
          '<span class="hero-cat-icon">' + iconSvg(cat) + "</span>" +
          "<span>" + escapeHtml(catLabel(cat)) + "</span>" +
          "</a>"
        );
      })
      .join("");
  }

  function fillStats(sorted, categories) {
    var totalMin = 0;
    sorted.forEach(function (post) { totalMin += minutesOf(post.readTime); });
    var latest = sorted[0];
    var setStat = function (id, text, title) {
      var el = $(id);
      if (!el) return;
      el.textContent = text;
      if (title) el.setAttribute("title", title);
    };
    setStat("#stat-articles", String(sorted.length));
    setStat("#stat-topics", String(categories.length));
    setStat("#stat-avg", sorted.length ? formatMinutes(totalMin / sorted.length) : "0 min");
    setStat("#stat-total", formatMinutes(totalMin));
    setStat("#stat-latest", latest ? shortDate(latest.date) : "-", latest ? formatDate(latest.date) : "");
    var heroCount = $("#hero-count");
    if (heroCount) heroCount.textContent = tfmt(sorted.length === 1 ? "ui.practicalGuide" : "ui.practicalGuides", { n: sorted.length });
  }

  function fillSpotlight(sorted, categories) {
    var featured = sorted[0];
    if (!featured) return;
    var href = postHref(featured);
    var titleEl = $("#featured-title");
    var excerptEl = $("#featured-excerpt");
    var linkEl = $("#featured-link");
    var pillText = $("#featured-pill-text");
    if (titleEl) {
      titleEl.innerHTML = highlightTitle(featured.title);
      titleEl.setAttribute("href", href);
    }
    if (excerptEl) excerptEl.textContent = featured.excerpt;
    if (linkEl) linkEl.setAttribute("href", href);
    if (pillText) pillText.textContent = tfmt("ui.featured", { cat: catLabel(featured.category) });

    var hubBtn = $("#hub-btn");
    if (hubBtn) hubBtn.setAttribute("href", href);
    var thumb = $("#hub-thumb");
    if (thumb) {
      thumb.innerHTML =
        thumbSvg(featured.category) +
        '<span class="hub-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>';
    }

    var nodesBox = $("#hub-nodes");
    if (nodesBox) {
      var count = categories.length;
      nodesBox.innerHTML = categories
        .map(function (cat, index) {
          var angle = (-90 + (360 / count) * index) * (Math.PI / 180);
          var x = 50 + 43 * Math.cos(angle);
          var y = 50 + 43 * Math.sin(angle);
          return (
            '<a class="hub-node" href="' + escapeHtml(BASE + "index.html?category=" + encodeURIComponent(cat)) +
            '" data-category="' + escapeHtml(cat) + '" data-cat="' + catKey(cat) + '"' +
            ' style="left:' + x.toFixed(2) + "%;top:" + y.toFixed(2) + '%"' +
            ' aria-label="' + escapeHtml(tfmt("ui.categoryGuides", { cat: catLabel(cat) })) + '">' +
            iconSvg(cat) +
            '<span class="hub-check" aria-hidden="true"></span>' +
            "</a>"
          );
        })
        .join("");
    }
  }

  function fillTopics(sorted, categories) {
    var box = $("#topic-groups");
    if (!box) return;
    box.innerHTML = categories
      .map(function (cat) {
        var key = catKey(cat);
        var list = sorted.filter(function (post) { return post.category === cat; });
        var cards = list
          .map(function (post) {
            var href = postHref(post);
            return (
              '<a class="topic-card" href="' + escapeHtml(href) + '">' +
              '<span class="topic-tile" aria-hidden="true">' + iconSvg(cat) + "</span>" +
              '<span class="topic-text">' +
              '<span class="topic-card-title">' + escapeHtml(post.title) + "</span>" +
              '<span class="topic-card-desc">' + escapeHtml(post.excerpt) + "</span>" +
              "</span>" +
              '<span class="topic-arrow" aria-hidden="true">' + ARROW_SVG + "</span>" +
              "</a>"
            );
          })
          .join("");
        return (
          '<section class="topic" id="topic-' + key + '" data-cat="' + key + '" aria-labelledby="topic-title-' + key + '">' +
          '<div class="topic-head">' +
          '<div class="topic-head-top">' +
          '<h3 class="topic-title" id="topic-title-' + key + '"><a href="' +
          escapeHtml(BASE + "index.html?category=" + encodeURIComponent(cat)) +
          '" data-category="' + escapeHtml(cat) + '">' + escapeHtml(catLabel(cat)) + "</a></h3>" +
          '<span class="count-pill">' + escapeHtml(tfmt(list.length === 1 ? "ui.article" : "ui.articles", { n: list.length })) + "</span>" +
          "</div>" +
          '<p class="topic-desc">' + escapeHtml(catDesc(cat)) + "</p>" +
          "</div>" +
          '<div class="topic-grid">' + cards + "</div>" +
          "</section>"
        );
      })
      .join("");
  }

  if (grid) {
    var filtersBox = $("#category-filters");
    var searchInput = $("#search-input");
    var resultCount = $("#result-count");
    var seeAll = $("#see-all");
    var state = { category: "All", query: "" };
    var allPosts = [];

    var renderGrid = function () {
      var query = state.query.trim().toLowerCase();
      var visible = allPosts.filter(function (post) {
        var matchCategory = state.category === "All" || post.category === state.category;
        if (!matchCategory) return false;
        if (!query) return true;
        var haystack = [post.title, post.excerpt, post.category, (post.tags || []).join(" "), post.slug].join(" ").toLowerCase();
        return haystack.indexOf(query) !== -1;
      });

      if (visible.length === 0) {
        grid.innerHTML =
          '<div class="empty-state"><strong>' + escapeHtml(t("ui.noArticlesTitle", "No articles found")) + "</strong>" +
          escapeHtml(t("ui.noArticlesText", "No guide matches that search and category. Try another word, or clear the filters to see all guides.")) +
          '<br><button type="button" id="clear-filters">' + escapeHtml(t("ui.clearFilters", "Clear filters")) + "</button></div>";
        var clearBtn = $("#clear-filters");
        if (clearBtn) {
          clearBtn.addEventListener("click", function () {
            resetFilters();
          });
        }
      } else {
        grid.innerHTML = visible.map(homeCard).join("");
      }

      if (resultCount) {
        if (visible.length === allPosts.length) {
          resultCount.textContent = tfmt("ui.showingAll", { n: allPosts.length });
        } else if (state.category !== "All" && !state.query.trim()) {
          resultCount.textContent = tfmt(visible.length === 1 ? "ui.showingCatOne" : "ui.showingCat", { n: visible.length, category: catLabel(state.category) });
        } else {
          resultCount.textContent = tfmt("ui.showingOf", { n: visible.length, total: allPosts.length });
        }
      }
    };

    var syncPills = function () {
      if (!filtersBox) return;
      $$(".filter-pill", filtersBox).forEach(function (pill) {
        pill.setAttribute("aria-pressed", pill.getAttribute("data-category") === state.category ? "true" : "false");
      });
    };

    var scrollToPosts = function () {
      var target = $("#posts");
      if (target) target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    };

    /* The top of the grid sits just below the sticky header (html scroll-padding-top). */
    var scrollToGrid = function (smooth) {
      grid.scrollIntoView({ behavior: smooth && !reduceMotion ? "smooth" : "auto", block: "start" });
    };

    var updateUrl = function () {
      if (!window.history || !window.history.replaceState) return;
      var url = window.location.pathname + (state.category === "All" ? "" : "?category=" + encodeURIComponent(state.category));
      window.history.replaceState(null, "", url);
    };

    var applyCategory = function (name, smoothScroll) {
      if (allPosts.length === 0) return;
      var known = name === "All" || allPosts.some(function (post) { return post.category === name; });
      state.category = known ? name : "All";
      syncPills();
      renderGrid();
      updateUrl();
      scrollToGrid(smoothScroll !== false);
    };

    var resetFilters = function () {
      state.category = "All";
      state.query = "";
      if (searchInput) searchInput.value = "";
      syncPills();
      renderGrid();
      updateUrl();
    };

    var renderFilters = function () {
      if (!filtersBox) return;
      var categories = ["All"];
      allPosts.forEach(function (post) {
        if (categories.indexOf(post.category) === -1) categories.push(post.category);
      });
      filtersBox.innerHTML = categories
        .map(function (name) {
          return (
            '<button type="button" class="filter-pill" data-category="' + escapeHtml(name) +
            '" aria-pressed="' + (name === state.category ? "true" : "false") + '">' + escapeHtml(name === "All" ? t("ui.all", "All") : catLabel(name)) + "</button>"
          );
        })
        .join("");
      $$(".filter-pill", filtersBox).forEach(function (pill) {
        pill.addEventListener("click", function () {
          applyCategory(pill.getAttribute("data-category") || "All");
        });
      });
    };

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value || "";
        renderGrid();
      });
    }

    if (seeAll) {
      seeAll.addEventListener("click", function (event) {
        event.preventDefault();
        resetFilters();
        scrollToPosts();
      });
    }

    loadPosts()
      .then(function (posts) {
        var lists = splitPosts(posts);
        var sorted = lists.sorted;
        var categories = lists.categories;
        allPosts = sorted;

        fillSharedLists(sorted, categories);
        fillHeroCats(categories);
        fillStats(sorted, categories);
        fillSpotlight(sorted, categories);
        fillTopics(sorted, categories);

        // Deep link from another page: index.html?category=Money or index.html#category=Money.
        var wanted = new URLSearchParams(window.location.search).get("category");
        if (!wanted) {
          var hashMatch = window.location.hash.match(/^#category=(.+)$/);
          if (hashMatch) {
            try { wanted = decodeURIComponent(hashMatch[1]); } catch (e) { wanted = hashMatch[1]; }
          }
        }
        if (wanted) {
          var known = categories.filter(function (cat) { return cat.toLowerCase() === String(wanted).toLowerCase(); })[0];
          if (known) state.category = known;
        }

        renderFilters();
        renderGrid();

        if (state.category !== "All") {
          updateUrl();
          scrollToGrid(false);
        }

        // Category links (header menu, hero icons, topic headings, footer topics) filter in place on this page.
        document.addEventListener("click", function (event) {
          var link = event.target.closest ? event.target.closest("a[data-category]") : null;
          if (!link) return;
          event.preventDefault();
          applyCategory(link.getAttribute("data-category") || "All");
        });
      })
      .catch(function (error) {
        grid.innerHTML =
          '<div class="empty-state"><strong>' + escapeHtml(t("ui.loadErrorTitle", "Articles could not load")) + "</strong>" +
          escapeHtml(t("ui.loadErrorText", "Check your connection, then reload the page.")) + "<br>" +
          '<span class="sr-only">' + escapeHtml(error.message) + "</span></div>";
        if (resultCount) resultCount.textContent = tfmt("ui.articles", { n: 0 });
      });
  } else {
    // All other pages: fill the header Categories menu and the footer lists.
    loadPosts()
      .then(function (posts) {
        var lists = splitPosts(posts);
        fillSharedLists(lists.sorted, lists.categories);
      })
      .catch(function () { /* Lists keep their fallback links. */ });
  }

  /* ---------- post.html dynamic template ---------- */

  var postView = $("#post-view");
  if (postView) {
    var params = new URLSearchParams(window.location.search);
    var wantedSlug = params.get("slug");

    var siteUrl = "https://apexdaily.work/";
    var setMeta = function (selector, attr, value) {
      var el = document.head.querySelector(selector);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, selector.replace(/^meta\[(?:name|property)="([^"]+)"\]$/, "$1"));
        document.head.appendChild(el);
      }
      el.setAttribute("content", value);
    };

    loadPosts()
      .then(function (posts) {
        if (!posts.length) throw new Error(t("ui.noPostsYet", "No posts yet"));
        var post = posts.filter(function (p) { return p.slug === wantedSlug; })[0] || posts[0];
        var file = post.file || ("posts/" + post.slug + ".html");
        return fetch(file, { cache: "no-store" }).then(function (response) {
          if (!response.ok) throw new Error(t("ui.couldNotLoadArticle", "Could not load the article"));
          return response.text();
        }).then(function (html) {
          var doc = new DOMParser().parseFromString(html, "text/html");
          var body = doc.querySelector(".post-body");
          if (!body) throw new Error(t("ui.noContent", "The article file has no content"));

          // Inside posts/, cross links point at sibling files (slug.html). On post.html
          // (site root) those files live under posts/, so add the folder.
          $$("a[href]", body).forEach(function (link) {
            var href = link.getAttribute("href") || "";
            if (/^[a-z0-9][a-z0-9-]*\.html$/.test(href)) link.setAttribute("href", "posts/" + href);
          });

          document.title = post.title + " | ApexDaily Blog";
          var desc = doc.querySelector('meta[name="description"]');
          var description = desc ? desc.getAttribute("content") : post.excerpt;
          var canonical = siteUrl + (post.file || ("posts/" + post.slug + ".html"));
          var canonicalLink = document.getElementById("canonical-link");
          if (canonicalLink) canonicalLink.setAttribute("href", canonical);
          setMeta('meta[name="description"]', "name", description);
          setMeta('meta[property="og:title"]', "property", post.title + " | ApexDaily Blog");
          setMeta('meta[property="og:description"]', "property", description);
          setMeta('meta[property="og:url"]', "property", canonical);
          setMeta('meta[name="twitter:title"]', "name", post.title + " | ApexDaily Blog");
          setMeta('meta[name="twitter:description"]', "name", description);

          $("#template-category").textContent = post.categoryLabel || catLabel(post.category);
          $("#template-category").setAttribute("data-cat", catKey(post.category));
          $("#template-title").textContent = post.title;
          $("#template-date").textContent = formatDate(post.date);
          $("#template-date").setAttribute("datetime", post.date);
          $("#template-readtime").textContent = post.readTime;
          var crumbTitle = $("#crumb-title");
          if (crumbTitle) crumbTitle.textContent = post.title;
          var crumbCat = $("#crumb-cat");
          if (crumbCat) {
            crumbCat.textContent = post.categoryLabel || catLabel(post.category);
            crumbCat.setAttribute("href", "index.html?category=" + encodeURIComponent(post.category));
          }
          $("#template-body").innerHTML = body.innerHTML;
          $("#template-tags").innerHTML = (post.tags || [])
            .map(function (tag) { return '<span class="tag">#' + escapeHtml(tag) + "</span>"; })
            .join("");

          var related = posts.filter(function (p) { return p.slug !== post.slug; });
          related.sort(function (a, b) {
            var sameA = a.category === post.category ? 0 : 1;
            var sameB = b.category === post.category ? 0 : 1;
            if (sameA !== sameB) return sameA - sameB;
            return String(b.date).localeCompare(String(a.date));
          });
          var relatedGrid = $("#template-related");
          relatedGrid.innerHTML = related.slice(0, 3).map(cardMarkup).join("");
          $("#template-sidebar").innerHTML = related
            .slice(0, 4)
            .map(function (p) {
              var href = postHref(p);
              return '<li><a href="' + escapeHtml(href) + '">' + escapeHtml(p.title) + "</a><span>" + escapeHtml(p.categoryLabel || catLabel(p.category)) + " &middot; " + escapeHtml(p.readTime) + "</span></li>";
            })
            .join("");

          return window.apexLoadArticleDict(post.slug).then(function () {
            refreshHeadTranslations(true);
            applySourceTranslations(postView);
            updateAutoNotice();
            initShareBlocks();
            $("#post-status").hidden = true;
            postView.hidden = false;
          });
        });
      })
      .catch(function (error) {
        var status = $("#post-status");
        if (status) {
          status.innerHTML =
            "<strong>" + escapeHtml(t("ui.loadArticleErrorTitle", "Could not load this article")) + "</strong> " + escapeHtml(error.message) +
            '. <a href="index.html">' + escapeHtml(t("ui.backToAll", "Go back to all articles")) + "</a>.";
        }
      });
  }

  /* ---------- Phase 1: share buttons, copy link, hand-picked trending ---------- */

  function shareTarget(network, url, title) {
    var u = encodeURIComponent(url);
    var t = encodeURIComponent(title);
    if (network === "facebook") return "https://www.facebook.com/sharer/sharer.php?u=" + u;
    if (network === "x") return "https://x.com/intent/post?url=" + u + "&text=" + t;
    if (network === "linkedin") return "https://www.linkedin.com/sharing/share-offsite/?url=" + u;
    if (network === "whatsapp") return "https://wa.me/?text=" + encodeURIComponent(title + " " + url);
    return url;
  }

  function initShareBlocks() {
    var links = $$("[data-share]");
    if (!links.length) return;
    var canonical = $('link[rel="canonical"]');
    var url = (canonical && canonical.getAttribute("href")) || window.location.href;
    var og = $('meta[property="og:title"]');
    var title = (og && og.getAttribute("content")) || document.title;
    links.forEach(function (link) {
      link.setAttribute("href", shareTarget(link.getAttribute("data-share"), url, title));
    });
  }

  function initCopyLinks() {
    $$("[data-share-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var block = btn.closest(".share-block");
        var status = block ? block.querySelector("[data-share-status]") : null;
        var canonical = $('link[rel="canonical"]');
        var url = btn.getAttribute("data-share-url") || (canonical && canonical.getAttribute("href")) || window.location.href;
        var report = function (ok) {
          if (!status) return;
          status.textContent = ok ? t("ui.copied", "Link copied to your clipboard.") : tfmt("ui.copyLink", { url: url });
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () { report(true); }, function () { report(false); });
          return;
        }
        try {
          var ta = document.createElement("textarea");
          ta.value = url;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          report(document.execCommand("copy"));
          document.body.removeChild(ta);
        } catch (error) {
          report(false);
        }
      });
    });
  }

  function trendingMeta(post) {
    var meta =
      '<span class="badge" data-cat="' + escapeHtml(catKey(post.category)) + '">' + escapeHtml(post.categoryLabel || catLabel(post.category)) + "</span> " +
      escapeHtml(post.readTime);
    if (typeof post.views === "number") {
      meta += " &middot; " + post.views.toLocaleString("en-US") + " " + escapeHtml(tfmt(post.views === 1 ? "ui.readCountOne" : "ui.readCount", { n: post.views.toLocaleString("en-US") }));
    }
    return meta;
  }

  function fillTrending() {
    var boxes = $$("#trending-list, [data-trending-list]");
    if (!boxes.length) return;
    // Real most-read list from the ApexDaily backend (last 30 days) when a
    // backend URL is configured and it has counted views. Otherwise fall back
    // to the hand-picked list in trending.json.
    var livePromise = BACKEND
      ? fetch(BACKEND + "/api/trending?limit=6", { cache: "no-store" })
          .then(function (response) { if (!response.ok) throw new Error("trending"); return response.json(); })
          .catch(function () { return null; })
      : Promise.resolve(null);
    Promise.all([
      livePromise,
      fetch(BASE + "trending.json", { cache: "no-store" }).then(function (response) {
        if (!response.ok) throw new Error("Could not load trending.json");
        return response.json();
      }),
      loadPosts()
    ]).then(function (results) {
      var live = results[0];
      var picks = Array.isArray(results[1]) ? results[1] : [];
      var sorted = splitPosts(results[2]).sorted;
      var bySlug = {};
      sorted.forEach(function (post) { bySlug[post.slug] = post; });
      var liveItems = live && Array.isArray(live.items) ? live.items : [];
      var posts;
      if (liveItems.length > 0) {
        posts = liveItems
          .map(function (item) {
            var post = bySlug[item.slug];
            if (!post) return null;
            return {
              slug: post.slug,
              title: post.title,
              category: post.category,
              readTime: post.readTime,
              file: post.file,
              views: typeof item.views === "number" ? item.views : undefined,
            };
          })
          .filter(Boolean);
      } else {
        posts = picks
          .map(function (slug) { return typeof slug === "string" ? bySlug[slug] : null; })
          .filter(Boolean);
      }
      if (liveItems.length > 0) {
        $$("[data-trending-sub]").forEach(function (el) {
          el.textContent = t("ui.trendingNote", "Most-read guides on ApexDaily in the last 30 days. Counted from real page reads.");
        });
      }
      boxes.forEach(function (box) {
        if (box.id === "trending-list") {
          box.innerHTML = posts.length
            ? posts
                .map(function (post, index) {
                  return (
                    '<li class="trending-item">' +
                    '<span class="trending-rank" aria-hidden="true">' + (index + 1) + "</span>" +
                    '<div class="trending-body">' +
                    '<a class="trending-title" href="' + escapeHtml(postHref(post)) + '">' + escapeHtml(post.title) + "</a>" +
                    '<span class="trending-meta">' + trendingMeta(post) + "</span>" +
                    "</div>" +
                    "</li>"
                  );
                })
                .join("")
            : '<li class="trending-empty">' + escapeHtml(t("ui.trendingEmpty", "No trending guides picked yet.")) + "</li>";
        } else {
          box.innerHTML = posts
            .map(function (post) {
              return (
                '<li><a href="' + escapeHtml(postHref(post)) + '">' + escapeHtml(post.title) + "</a><span>" +
                escapeHtml(post.categoryLabel || catLabel(post.category)) + " &middot; " + escapeHtml(post.readTime) +
                (typeof post.views === "number" ? " &middot; " + post.views.toLocaleString("en-US") + " " + escapeHtml(tfmt(post.views === 1 ? "ui.readCountOne" : "ui.readCount", { n: post.views.toLocaleString("en-US") })) : "") +
                "</span></li>"
              );
            })
            .join("");
        }
      });
    }).catch(function () {
      boxes.forEach(function (box) {
        if (box.id === "trending-list") {
          box.innerHTML = '<li class="trending-empty">' + escapeHtml(t("ui.trendingError", "Trending guides could not load. Open the latest guides instead.")) + "</li>";
        } else {
          var card = box.closest(".side-card");
          if (card) card.hidden = true;
        }
      });
    });
  }

  /* ---------- Phase 2: live counters, guide view beacon, community links ---------- */

  var BACKEND = (typeof window !== "undefined" && typeof window.APEX_BACKEND_URL === "string" ? window.APEX_BACKEND_URL : "").replace(/\/+$/, "");

  function initViewBeacon() {
    if (!BACKEND) return;
    var match = /^\/posts\/([a-z0-9-]+)\.html$/i.exec(window.location.pathname);
    var slug = match ? match[1] : "";
    if (!slug && /post\.html$/i.test(window.location.pathname)) {
      slug = new URLSearchParams(window.location.search).get("slug") || "";
    }
    if (!slug) return;
    try {
      fetch(BACKEND + "/api/views", {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ slug: slug }),
        keepalive: true
      }).catch(function () {});
    } catch (error) {
      /* Counting must never break the page. */
    }
  }

  function initLiveStats() {
    if (!BACKEND) return;
    var boxes = $$("[data-live-stats]");
    if (!boxes.length) return;
    fetch(BACKEND + "/api/stats/public", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("stats");
        return response.json();
      })
      .then(function (data) {
        $$("[data-live-counter]").forEach(function (el) {
          var key = el.getAttribute("data-live-counter");
          var value = data && typeof data[key] === "number" ? data[key] : null;
          if (value === null) return;
          el.textContent = value.toLocaleString("en-US");
        });
        boxes.forEach(function (box) { box.hidden = false; });
      })
      .catch(function () {
        /* Keep the block hidden. Never show made-up numbers. */
      });
  }

  function initCommunityLinks() {
    if (!BACKEND) return;
    $$("[data-community-link]").forEach(function (link) {
      link.setAttribute("href", BACKEND + "/community");
      link.hidden = false;
    });
    $$("[data-community-fallback]").forEach(function (el) { el.hidden = true; });
    $$("[data-community-link-wrap]").forEach(function (el) { el.hidden = false; });
  }

  initShareBlocks();
  initCopyLinks();
  fillTrending();
  initViewBeacon();
  initLiveStats();
  initCommunityLinks();
})();
