/* ApexDaily Blog - Google Tag Manager loader with Google Consent Mode.
 *
 * The GTM container GTM-WRWJLS34 holds Google Analytics 4 (G-6V4MSKTC44).
 * Consent for visitors in the EEA, the UK and Switzerland comes from Google's
 * certified Consent Management Platform (CMP): the consent message served
 * through the AdSense tag. This file uses "advanced consent mode" as described
 * in Google's Tag Manager documentation:
 *
 *   1. Consent Mode defaults are set in the data layer before GTM loads:
 *      denied for visitors in the EEA, the UK and Switzerland, granted for
 *      visitors everywhere else. Google decides the visitor's region.
 *   2. Google Tag Manager then loads on every page. For EEA/UK/CH visitors
 *      the Google tags stay in the denied state, so they set no cookies and
 *      send only cookieless pings, until the visitor makes a choice.
 *   3. This file listens to the consent message through the IAB TCF API
 *      (__tcfapi) and sends a consent update when the visitor accepts,
 *      refuses, or later changes the choice with the "Ad settings" button:
 *      purpose 1 (store and/or access information on a device) covers
 *      analytics_storage and ad_storage; purposes 1 and 7 (measure ad
 *      performance, legitimate interest by default) cover ad_user_data;
 *      purposes 3 and 4 (create/select personalized ads) cover
 *      ad_personalization.
 *   4. If the consent message never loads (for example, a blocker hides it),
 *      the denied region defaults stay in place and Google Analytics stays
 *      cookieless for EEA/UK/CH visitors.
 *
 * Load this file in <head> on every page. Do not add the usual inline GTM
 * snippet or the GTM <noscript> iframe: this file loads GTM itself, after the
 * consent defaults. The GTM <noscript> iframe would skip the defaults.
 */
(function () {
  "use strict";

  var GTM_ID = "GTM-WRWJLS34";
  var WAIT_MS = 10000;
  var POLL_MS = 200;

  // EEA (EU 27 + Iceland, Liechtenstein, Norway), UK and Switzerland.
  var CONSENT_REGIONS = [
    "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
    "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
    "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH"
  ];

  var loaded = false;
  var listening = false;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  // Region defaults first, before GTM loads. A default without a region covers
  // every visitor not listed in CONSENT_REGIONS.
  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    region: CONSENT_REGIONS,
    wait_for_update: 500
  });
  window.gtag("consent", "default", {
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
    analytics_storage: "granted"
  });

  // Start Google Tag Manager (after the defaults are in the data layer).
  window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
  var firstScript = document.getElementsByTagName("script")[0];
  var gtmScript = document.createElement("script");
  gtmScript.async = true;
  gtmScript.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(GTM_ID);
  firstScript.parentNode.insertBefore(gtmScript, firstScript);
  loaded = true;

  function onTcData(tcData) {
    if (!tcData || typeof tcData.eventStatus !== "string") return;
    if (tcData.gdprApplies !== true) return;

    // Act on a saved choice (tcloaded) or a fresh choice from the message.
    if (tcData.eventStatus !== "tcloaded" && tcData.eventStatus !== "useractioncomplete") return;

    var consents = (tcData.purpose && tcData.purpose.consents) || {};
    var legitimate = (tcData.purpose && tcData.purpose.legitimateInterests) || {};
    // Purpose 1 (store/access information) needs consent, not legitimate interest.
    var storage = consents[1] === true;
    // Google's TCF mapping: ad_user_data follows purposes 1 and 7 (measure ad
    // performance), where purpose 7 is established by legitimate interest by
    // default. ad_personalization follows purposes 3 and 4 (consent).
    var adUserData = storage && (consents[7] === true || legitimate[7] === true);
    var adPersonalization = storage && consents[3] === true && consents[4] === true;

    window.gtag("consent", "update", {
      analytics_storage: storage ? "granted" : "denied",
      ad_storage: storage ? "granted" : "denied",
      ad_user_data: adUserData ? "granted" : "denied",
      ad_personalization: adPersonalization ? "granted" : "denied"
    });
  }

  function listen() {
    if (listening || typeof window.__tcfapi !== "function") return listening;
    listening = true;
    try {
      window.__tcfapi("addEventListener", 2, function (tcData, success) {
        if (success === false) return;
        onTcData(tcData);
      });
    } catch (error) {
      listening = false;
    }
    return listening;
  }

  // Google's CMP registers __tcfapi once the consent message script loads (for
  // visitors in the regions where a message is shown). Poll briefly for it.
  var waited = 0;
  if (!listen()) {
    var timer = window.setInterval(function () {
      waited += POLL_MS;
      if (listen() || waited >= WAIT_MS) window.clearInterval(timer);
    }, POLL_MS);
  }
})();
