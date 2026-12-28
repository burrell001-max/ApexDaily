/* ApexDaily Blog - Google AdSense and Adsterra banner loader.
 *
 * Consent for EEA/UK/CH users is handled by Google's certified Consent
 * Management Platform (CMP), served through the AdSense tag and configured in
 * the AdSense account under Privacy & messaging (European regulations
 * message). This file no longer shows a custom consent banner: Google's CMP
 * collects and signals consent (IAB TCF v2) and AdSense serves ads
 * accordingly. For users outside those regions, ads load normally.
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
 *   - With Auto ads turned on in AdSense, the script this file loads is enough
 *     on its own (the publisher ID is all Auto ads needs).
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

  var config = window.APEX_ADS_CONFIG || {};
  var client = config.client || ADSENSE_CLIENT;
  var units = config.units || AD_UNITS;
  var adsterraBanners = config.adsterra || ADSTERRA_BANNERS;

  var currentScript = document.currentScript;
  var scriptBase = currentScript && currentScript.src ? new URL(".", currentScript.src) : new URL("./", window.location.href);
  var privacyUrl = new URL("privacy.html", scriptBase).href;

  var scriptLoaded = false;
  var adBoxes = [];
  var liveUnits = [];
  var liveAdsterra = [];
  var adsterraFrames = [];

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

    liveAdsterra.forEach(function (item) {
      createAdsterraFrame(item.box, item.banner);
      setSlotVisible(item.box, true);
    });
    fitAdsterraFrames();

    liveUnits.forEach(function (ins) {
      var box = ins.closest(".ad-box");
      if (box) setSlotVisible(box, true);
    });

    function pushUnits() {
      liveUnits.forEach(function () {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (error) {
          // AdSense throws if a unit is already filled; ignore and keep the page working.
        }
      });
    }

    // Every page already loads adsbygoogle.js in the head. Use that script
    // instead of adding a second copy; the queue push works once it loads.
    var existingScript = document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]');
    if (existingScript) {
      pushUnits();
      return;
    }

    var script = document.createElement("script");
    script.id = "adsense-script";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client);
    script.onload = pushUnits;
    script.onerror = function () {
      adBoxes.forEach(function (box) {
        setSlotVisible(box, false);
      });
    };
    document.head.appendChild(script);
  }

  // Re-open Google's consent UI so visitors can change their choice. Google's
  // certified CMP exposes the IAB TCF API; fall back to googlefc if present.
  function openConsentSettings() {
    if (typeof window.__tcfapi === "function") {
      try {
        window.__tcfapi("showConsentTool", 2, function () {});
        return;
      } catch (error) {
        // Fall through to the googlefc fallback below.
      }
    }
    if (window.googlefc && typeof window.googlefc.showRevocationMessage === "function") {
      try {
        window.googlefc.showRevocationMessage();
      } catch (error) {
        // Ignore; the CMP may not be configured for this visitor.
      }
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
    button.addEventListener("click", openConsentSettings);
    footerNav.appendChild(button);
  }

  function init() {
    adBoxes = Array.prototype.slice.call(document.querySelectorAll(".ad-box[data-ad-slot]"));
    if (adBoxes.length === 0) return;

    addSettingsButton();
    prepareBoxes();
    applyAds();

    window.addEventListener("resize", fitAdsterraFrames);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
