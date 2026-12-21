/* ApexDaily Blog - ad consent notice, Google AdSense and Adsterra banner loader.
 *
 * No ad script loads until the visitor presses "Accept ads". The choice is
 * saved in this browser (localStorage key: apexdaily-ads-consent) and can be
 * changed at any time with the "Ad settings" button in the footer.
 *
 * How the ad slots work:
 *   - Each .ad-box in the HTML holds an AdSense <ins class="adsbygoogle"> unit
 *     with data-ad-client="ca-pub-5783852883880667".
 *   - Put the numeric AdSense ad unit ID (data-ad-slot) for each placement in
 *     AD_UNITS below, or set data-ad-slot directly on the <ins> in the HTML.
 *   - Put an Adsterra banner key for a placement in ADSTERRA_BANNERS below.
 *     When a key is set, that slot shows the Adsterra banner instead of the
 *     AdSense unit (the AdSense <ins> is removed from that slot).
 *   - A slot with no AdSense unit ID and no Adsterra key stays hidden.
 *   - With Auto ads turned on in AdSense, the script this file loads after
 *     consent is enough on its own (the publisher ID is all Auto ads needs).
 */
(function () {
  "use strict";

  // AdSense publisher ID. Keep this in sync with ads.txt (google.com, pub-..., DIRECT, ...).
  var ADSENSE_CLIENT = "ca-pub-5783852883880667";

  // Numeric AdSense ad unit IDs: Ads > By ad unit > Display ads > create a
  // responsive unit, then copy its data-ad-slot number here. Leave "" to keep
  // that slot on Adsterra or hidden.
  var AD_UNITS = {
    "top-banner": "",
    "in-content": "",
    "sidebar": "",
    "bottom": "",
    "home-bottom": "",
  };

  // Adsterra banners. Paste the key from each Adsterra banner code, and set
  // width and height to the banner size shown in that code (for example
  // 728 x 90 or 300 x 250). Leave key "" to keep that slot on AdSense or
  // hidden. "domain" is the invoke.js host from the Adsterra code.
  var ADSTERRA_BANNERS = {
    "top-banner": { key: "", width: 728, height: 90, format: "iframe", domain: "www.highperformanceformat.com" },
    "in-content": { key: "", width: 728, height: 90, format: "iframe", domain: "www.highperformanceformat.com" },
    "sidebar": { key: "", width: 300, height: 250, format: "iframe", domain: "www.highperformanceformat.com" },
    "bottom": { key: "", width: 728, height: 90, format: "iframe", domain: "www.highperformanceformat.com" },
    "home-bottom": { key: "", width: 728, height: 90, format: "iframe", domain: "www.highperformanceformat.com" },
  };

  var STORAGE_KEY = "apexdaily-ads-consent";
  var config = window.APEX_ADS_CONFIG || {};
  var client = config.client || ADSENSE_CLIENT;
  var units = config.units || AD_UNITS;
  var adsterraBanners = config.adsterra || ADSTERRA_BANNERS;

  // Resolve the privacy page from this script's own location so the same file
  // works at the site root and inside /posts/.
  var currentScript = document.currentScript;
  var scriptBase = currentScript && currentScript.src ? new URL(".", currentScript.src) : new URL("./", window.location.href);
  var privacyUrl = new URL("privacy.html", scriptBase).href;

  var banner = null;
  var scriptLoaded = false;
  var adBoxes = [];
  var liveUnits = [];
  var liveAdsterra = [];
  var adsterraFrames = [];

  function readChoice() {
    try {
      var value = window.localStorage.getItem(STORAGE_KEY);
      return value === "accepted" || value === "rejected" ? value : "";
    } catch (error) {
      return "";
    }
  }

  function saveChoice(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      // Private mode or storage blocked: the choice lasts for this page only.
    }
  }

  function buildBanner() {
    banner = document.createElement("div");
    banner.className = "consent";
    banner.id = "ad-consent";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Ad and cookie consent");
    banner.hidden = true;
    banner.innerHTML =
      '<div class="consent-inner">' +
      '<p class="consent-title" data-i18n="consent.title">Cookies for ads</p>' +
      '<p class="consent-text"><span data-i18n="consent.text">ApexDaily Blog is free because of ads. If you accept, Google AdSense and our ad partners may set cookies to show and measure ads. If you decline, no ad script loads. Read our </span><a href="' +
      privacyUrl +
      '" data-i18n="consent.link">Privacy Policy</a>.</p>' +
      '<div class="consent-actions">' +
      '<button type="button" class="consent-btn consent-btn--primary" data-consent="accepted" data-i18n="consent.accept">Accept ads</button>' +
      '<button type="button" class="consent-btn" data-consent="rejected" data-i18n="consent.decline">Decline, necessary only</button>' +
      "</div>" +
      "</div>";

    banner.addEventListener("click", function (event) {
      var button = event.target.closest("[data-consent]");
      if (!button) return;
      choose(button.getAttribute("data-consent"));
    });
    document.body.appendChild(banner);
    if (window.apexApplyI18n) window.apexApplyI18n(banner);
  }

  function showBanner() {
    if (!banner) return;
    banner.hidden = false;
    var first = banner.querySelector(".consent-btn");
    if (first) first.focus();
  }

  function hideBanner() {
    if (banner) banner.hidden = true;
  }

  function slotOf(box) {
    return box.closest(".ad-slot") || box.parentElement;
  }

  function setSlotVisible(box, visible) {
    var slot = slotOf(box);
    if (slot) slot.classList.toggle("ad-slot--idle", !visible);
  }

  function isUnitId(value) {
    return /^[0-9]{6,}$/.test(String(value || "").trim());
  }

  function isBannerKey(value) {
    return /^[A-Za-z0-9_-]{8,}$/.test(String(value || "").trim());
  }

  function createUnit(box, unitId) {
    var ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.display = "block";
    ins.setAttribute("data-ad-client", client);
    ins.setAttribute("data-ad-slot", unitId);
    ins.setAttribute("data-ad-format", "auto");
    ins.setAttribute("data-full-width-responsive", "true");
    box.appendChild(ins);
    return ins;
  }

  // Build the Adsterra banner document. It runs in its own iframe so each
  // banner keeps its own atOptions object (the Adsterra code uses a global).
  function adsterraDocument(bannerConfig) {
    var key = bannerConfig.key;
    var domain = bannerConfig.domain || "www.highperformanceformat.com";
    var options = {
      key: key,
      format: bannerConfig.format || "iframe",
      height: Number(bannerConfig.height) || 90,
      width: Number(bannerConfig.width) || 728,
      params: {},
    };
    var src = "//" + domain + "/" + encodeURIComponent(key) + "/invoke.js";
    var optionsJson = JSON.stringify(options);
    return (
      "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
      "<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>" +
      "<script type=\"text/javascript\">atOptions = " + optionsJson + ";<\/script>" +
      "<script type=\"text/javascript\" src=\"" + src + "\"><\/script>" +
      "</body></html>"
    );
  }

  function createAdsterraFrame(box, bannerConfig) {
    var width = Number(bannerConfig.width) || 728;
    var height = Number(bannerConfig.height) || 90;

    var wrap = document.createElement("div");
    wrap.className = "adsterra-frame";
    wrap.style.width = width + "px";
    wrap.style.height = height + "px";

    var frame = document.createElement("iframe");
    frame.className = "adsterra-banner";
    frame.title = "Advertisement";
    frame.width = String(width);
    frame.height = String(height);
    frame.setAttribute("scrolling", "no");
    frame.setAttribute("frameborder", "0");
    frame.srcdoc = adsterraDocument(bannerConfig);

    wrap.appendChild(frame);
    box.appendChild(wrap);
    adsterraFrames.push({ wrap: wrap, width: width, height: height });
    return wrap;
  }

  // Shrink a fixed-size banner (for example 728 x 90) to fit narrow screens.
  function fitAdsterraFrames() {
    adsterraFrames.forEach(function (item) {
      var parent = item.wrap.parentElement;
      if (!parent) return;
      var available = parent.clientWidth || item.width;
      var scale = Math.min(1, available / item.width);
      var frame = item.wrap.firstChild;
      item.wrap.style.width = Math.round(item.width * scale) + "px";
      item.wrap.style.height = Math.round(item.height * scale) + "px";
      if (frame) {
        frame.style.width = item.width + "px";
        frame.style.height = item.height + "px";
        frame.style.transform = scale < 1 ? "scale(" + scale + ")" : "";
        frame.style.transformOrigin = "top left";
      }
    });
  }

  // For each box: an Adsterra banner key wins; else use the <ins> already in
  // the HTML (AdSense unit code) with its numeric data-ad-slot from AD_UNITS
  // or the attribute itself; else hide the slot.
  function prepareBoxes() {
    adBoxes.forEach(function (box) {
      var placement = box.getAttribute("data-ad-slot");
      var bannerConfig = adsterraBanners[placement];
      var ins = box.querySelector("ins.adsbygoogle");

      if (bannerConfig && isBannerKey(bannerConfig.key)) {
        if (ins) ins.parentNode.removeChild(ins);
        liveAdsterra.push({ box: box, banner: bannerConfig });
        setSlotVisible(box, false);
        return;
      }

      var ownSlot = ins ? (ins.getAttribute("data-ad-slot") || "").trim() : "";
      var unitId = isUnitId(ownSlot) ? ownSlot : units[placement];

      if (!isUnitId(unitId)) {
        if (ins) ins.parentNode.removeChild(ins);
        setSlotVisible(box, false);
        return;
      }

      if (!ins) ins = createUnit(box, unitId);
      ins.setAttribute("data-ad-slot", unitId);
      liveUnits.push(ins);
      setSlotVisible(box, false);
    });
  }

  function applyAds() {
    if (scriptLoaded) return;
    scriptLoaded = true;

    window.adsbygoogle = window.adsbygoogle || [];

    // Adsterra banners first. They use their own invoke.js script.
    liveAdsterra.forEach(function (item) {
      createAdsterraFrame(item.box, item.banner);
      setSlotVisible(item.box, true);
    });
    fitAdsterraFrames();

    liveUnits.forEach(function (ins) {
      var box = ins.closest(".ad-box");
      if (box) setSlotVisible(box, true);
    });

    var script = document.createElement("script");
    script.id = "adsense-script";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client);
    script.onload = function () {
      liveUnits.forEach(function () {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (error) {
          // AdSense throws if a unit is already filled; ignore and keep the page working.
        }
      });
    };
    script.onerror = function () {
      // Hide the empty slots again if the ad script cannot load.
      adBoxes.forEach(function (box) {
        setSlotVisible(box, false);
      });
    };
    document.head.appendChild(script);
  }

  function choose(choice) {
    if (choice !== "accepted" && choice !== "rejected") return;
    var previous = readChoice();
    saveChoice(choice);
    hideBanner();

    if (choice === "accepted") {
      applyAds();
    } else if (previous === "accepted" && scriptLoaded) {
      // Ad code is already on the page; reload so no ad code stays loaded.
      window.location.reload();
    }
  }

  function addSettingsButton() {
    var footerNav = document.querySelector(".site-footer .footer-nav");
    if (!footerNav || document.getElementById("ad-settings-button")) return;
    var button = document.createElement("button");
    button.type = "button";
    button.id = "ad-settings-button";
    button.className = "footer-link-button";
    button.setAttribute("data-i18n", "ad.settings");
    button.textContent = window.apexT ? window.apexT("ad.settings", "Ad settings") : "Ad settings";
    button.addEventListener("click", showBanner);
    footerNav.appendChild(button);
  }

  function init() {
    adBoxes = Array.prototype.slice.call(document.querySelectorAll(".ad-box[data-ad-slot]"));
    if (adBoxes.length === 0) return;

    buildBanner();
    addSettingsButton();
    prepareBoxes();

    var choice = readChoice();
    if (choice === "accepted") {
      applyAds();
    } else if (choice === "") {
      showBanner();
    }
    // "rejected": keep the page ad-free and do not show the banner again.

    window.addEventListener("resize", fitAdsterraFrames);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
